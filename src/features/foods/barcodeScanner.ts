/**
 * Lecture de codes-barres (EAN/UPC) depuis la caméra ou une photo.
 *
 * Safari sur iPhone n'a pas de BarcodeDetector natif : on utilise alors le
 * lecteur ZXing compilé en WebAssembly (paquet barcode-detector), chargé à la
 * demande et servi par l'application elle-même (aucun CDN tiers).
 */
export const BARCODE_FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e'] as const;

export interface Detector {
  detect: (src: ImageBitmapSource | HTMLVideoElement | HTMLCanvasElement) => Promise<{ rawValue: string }[]>;
}

let detectorPromise: Promise<Detector> | null = null;

export function getDetector(): Promise<Detector> {
  if (detectorPromise) return detectorPromise;
  detectorPromise = (async () => {
    const Native = (window as unknown as { BarcodeDetector?: { new (o: { formats: string[] }): Detector; getSupportedFormats?: () => Promise<string[]> } }).BarcodeDetector;
    if (Native) {
      try {
        const supported = (await Native.getSupportedFormats?.()) ?? [];
        if (supported.includes('ean_13')) return new Native({ formats: [...BARCODE_FORMATS] });
      } catch { /* on passe au lecteur WebAssembly */ }
    }
    const [{ BarcodeDetector, prepareZXingModule }, wasm] = await Promise.all([
      import('barcode-detector/ponyfill'),
      import('zxing-wasm/reader/zxing_reader.wasm?url'),
    ]);
    prepareZXingModule({ overrides: { locateFile: (path: string, prefix: string) => (path.endsWith('.wasm') ? wasm.default : prefix + path) } });
    return new BarcodeDetector({ formats: [...BARCODE_FORMATS] }) as unknown as Detector;
  })();
  detectorPromise.catch(() => { detectorPromise = null; });
  return detectorPromise;
}

/** Garde uniquement un code numérique plausible (8, 12 ou 13 chiffres). */
export function cleanBarcode(raw: string): string | null {
  const d = raw.replace(/\D/g, '');
  return [8, 12, 13, 14].includes(d.length) ? d : null;
}

/** Décode un code-barres sur une photo (fichier). */
export async function detectInFile(file: Blob): Promise<string | null> {
  const detector = await getDetector();
  const bitmap = await createImageBitmap(file);
  try {
    const found = await detector.detect(bitmap);
    for (const f of found) { const c = cleanBarcode(f.rawValue); if (c) return c; }
    return null;
  } finally {
    bitmap.close?.();
  }
}
