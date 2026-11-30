import { useEffect, useRef, useState } from 'react';
import { Icon } from '../../ui/components';
import { cleanBarcode, detectInFile, getDetector } from './barcodeScanner';

/**
 * Scanner de code-barres : caméra arrière en direct, ou photo du paquet en secours.
 * Fonctionne sur Safari iPhone (lecteur WebAssembly) comme sur Chrome (lecteur natif).
 */
export function BarcodeScanner({ onCode, onCancel }: { onCode: (code: string) => void; onCancel: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<'starting' | 'live' | 'no-camera' | 'reading-photo'>('starting');
  const [message, setMessage] = useState<string | null>(null);
  const done = useRef(false);

  const finish = (code: string) => {
    if (done.current) return;
    done.current = true;
    navigator.vibrate?.(60);
    onCode(code);
  };

  useEffect(() => {
    let stream: MediaStream | null = null;
    let stop = false;
    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) { setStatus('no-camera'); return; }
      try {
        const detectorP = getDetector();
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
        if (stop) return;
        const video = videoRef.current!;
        video.srcObject = stream;
        await video.play();
        setStatus('live');
        const detector = await detectorP;
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        while (!stop && !done.current) {
          if (video.videoWidth && ctx) {
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            ctx.drawImage(video, 0, 0);
            const found = await detector.detect(canvas).catch(() => []);
            for (const f of found) { const c = cleanBarcode(f.rawValue); if (c) { finish(c); break; } }
          }
          await new Promise((r) => setTimeout(r, 250));
        }
      } catch (e) {
        if (stop) return;
        const name = (e as Error).name;
        setMessage(name === 'NotAllowedError'
          ? 'L’accès à la caméra a été refusé. Tu peux l’autoriser dans Réglages > Safari > Caméra, ou prendre une photo du code-barres.'
          : 'Caméra indisponible. Prends plutôt une photo du code-barres.');
        setStatus('no-camera');
      }
    })();
    return () => { stop = true; stream?.getTracks().forEach((t) => t.stop()); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onPhoto = async (file?: File) => {
    if (!file) return;
    setStatus('reading-photo');
    setMessage(null);
    try {
      const code = await detectInFile(file);
      if (code) finish(code);
      else { setMessage('Aucun code-barres lisible sur cette photo. Rapproche-toi, évite les reflets, et réessaie.'); setStatus('no-camera'); }
    } catch {
      setMessage('Impossible de lire cette photo.');
      setStatus('no-camera');
    }
  };

  return (
    <div className="stack" data-testid="barcode-scanner">
      {status !== 'no-camera' && status !== 'reading-photo' && (
        <div className="scanner-frame">
          <video ref={videoRef} muted playsInline autoPlay />
          <div className="scanner-target" aria-hidden />
          <small className="scanner-hint">{status === 'starting' ? 'Ouverture de la caméra…' : 'Place le code-barres dans le cadre'}</small>
        </div>
      )}
      {status === 'reading-photo' && <p className="muted">Lecture de la photo…</p>}
      {message && <p className="notice warn" style={{ margin: 0 }}>{message}</p>}
      <div className="row" style={{ flexWrap: 'wrap' }}>
        <button className="btn" onClick={() => fileRef.current?.click()}><Icon name="camera" size={18} /> Prendre une photo du code-barres</button>
        <button className="btn btn-ghost" onClick={onCancel}>Annuler</button>
      </div>
      <input ref={fileRef} type="file" accept="image/*" capture="environment" hidden aria-label="Photo du code-barres" onChange={(e) => onPhoto(e.target.files?.[0])} />
    </div>
  );
}
