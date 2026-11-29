import { useEffect, useRef, useState } from 'react';
import { Sheet, formatAmount } from '../../ui/components';
import { fetchOffProduct, mapOffProduct, offVeganStatus, type OffProduct } from '../../data/openFoodFacts';
import { db } from '../../db/db';
import { NUTRIENTS, type NutrientId } from '../../engine/nutrients';
import { useNavigate } from 'react-router-dom';

declare global {
  interface Window {
    BarcodeDetector?: new (opts?: { formats: string[] }) => { detect: (src: CanvasImageSource) => Promise<{ rawValue: string }[]> };
  }
}

const VEGAN_LABEL = { vegan: 'Végétalien selon l’analyse automatique des ingrédients', 'non-vegan': 'Contient des ingrédients d’origine animale selon l’analyse automatique', maybe: 'Statut végétalien incertain', unknown: 'Statut végétalien non renseigné' };

export function BarcodeLookup({ onClose }: { onClose: () => void }) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [product, setProduct] = useState<OffProduct | null>(null);
  const [scanning, setScanning] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const nav = useNavigate();
  const canScan = typeof window !== 'undefined' && !!window.BarcodeDetector && !!navigator.mediaDevices?.getUserMedia;

  const lookup = async (c = code) => {
    setBusy(true);
    setError(null);
    setProduct(null);
    const res = await fetchOffProduct(c);
    setBusy(false);
    if (res.ok) setProduct(res.product);
    else setError(res.error);
  };

  useEffect(() => {
    if (!scanning) return;
    let stream: MediaStream | null = null;
    let stop = false;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        if (!videoRef.current) return;
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        const detector = new window.BarcodeDetector!({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] });
        while (!stop) {
          const found = await detector.detect(videoRef.current).catch(() => []);
          if (found[0]?.rawValue) {
            setCode(found[0].rawValue);
            setScanning(false);
            lookup(found[0].rawValue);
            break;
          }
          await new Promise((r) => setTimeout(r, 300));
        }
      } catch {
        setError('Caméra indisponible. Saisis le code-barres à la main.');
        setScanning(false);
      }
    })();
    return () => {
      stop = true;
      stream?.getTracks().forEach((t) => t.stop());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scanning]);

  const save = async () => {
    if (!product) return;
    const food = mapOffProduct(product);
    await db.customFoods.put(food);
    onClose();
    nav(`/aliments/${encodeURIComponent(food.id)}`);
  };

  const mapped = product ? mapOffProduct(product) : null;

  return (
    <Sheet open onClose={onClose} title="Produit du commerce">
      <p className="muted">Recherche dans Open Food Facts, base collaborative : vérifie toujours les valeurs avec l’étiquette du produit.</p>
      <div className="row" style={{ marginBottom: 12 }}>
        <input className="input" style={{ flex: 1 }} inputMode="numeric" placeholder="Code-barres (EAN)" value={code} onChange={(e) => setCode(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && lookup()} />
        <button className="btn btn-primary" disabled={busy || !code} onClick={() => lookup()}>{busy ? 'Recherche…' : 'Rechercher'}</button>
      </div>
      {canScan ? (
        <button className="btn btn-sm" onClick={() => setScanning((s) => !s)}>{scanning ? 'Arrêter la caméra' : 'Scanner avec la caméra'}</button>
      ) : (
        <small className="muted">Le scan par caméra n’est pas pris en charge par ce navigateur (c’est le cas de Safari sur iPhone) : saisis le code à la main.</small>
      )}
      {scanning && <video ref={videoRef} style={{ width: '100%', borderRadius: 12, marginTop: 12 }} muted playsInline />}
      {error && <p className="notice warn" style={{ marginTop: 12 }}>{error}</p>}
      {product && mapped && (
        <div className="card" style={{ marginTop: 12 }}>
          <h3>{mapped.name}{mapped.brand ? ` · ${mapped.brand}` : ''}</h3>
          <p className="chip chip-info">{VEGAN_LABEL[offVeganStatus(product)]}</p>
          {mapped.allergens && mapped.allergens.length > 0 && <p><strong>Allergènes déclarés :</strong> {mapped.allergens.join(', ')}</p>}
          <table className="table">
            <tbody>
              {(Object.entries(mapped.n) as [NutrientId, number][]).map(([id, v]) => (
                <tr key={id}>
                  <td>{NUTRIENTS[id].label}</td>
                  <td className="num">{formatAmount(v, id)} / 100 g</td>
                </tr>
              ))}
            </tbody>
          </table>
          {Object.keys(mapped.n).length === 0 && <p className="muted">Aucune valeur nutritionnelle renseignée pour ce produit.</p>}
          <small className="muted">Données Open Food Facts{mapped.sourceUpdatedAt ? `, mises à jour le ${new Date(mapped.sourceUpdatedAt).toLocaleDateString('fr-FR')}` : ''}. Les nutriments absents ne sont pas complétés.</small>
          <div className="row" style={{ marginTop: 12 }}>
            <button className="btn btn-primary" onClick={save}>Ajouter à mes aliments</button>
          </div>
        </div>
      )}
    </Sheet>
  );
}
