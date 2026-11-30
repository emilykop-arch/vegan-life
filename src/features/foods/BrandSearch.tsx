import { useRef, useState } from 'react';
import { fetchOffProduct, searchOffProducts, mapOffProduct, offVeganStatus, hasVeganLabel, soldIn, type OffProduct, type rankVeganResults } from '../../data/openFoodFacts';
import { BarcodeScanner } from './BarcodeScanner';
import { Icon } from '../../ui/components';
import { LABEL_FIELDS, labelToCustomFood, type LabelInput } from '../../data/customFood';
import { db } from '../../db/db';

const STATUS_LABEL = { label: 'Label vegan', vegan: 'Végétalien (analyse des ingrédients)', maybe: 'À vérifier', unknown: 'Statut non renseigné' } as const;
const STATUS_CHIP = { label: 'chip-green', vegan: 'chip-green', maybe: 'chip-sun', unknown: '' } as const;

/**
 * Recherche de produits de marque (Open Food Facts, produits vendus en France ou en Allemagne,
 * produits non végétaliens écartés) et saisie manuelle depuis l'étiquette.
 * Un paquet peut aussi être scanné (caméra ou photo du code-barres).
 * onPicked reçoit l'identifiant de l'aliment enregistré dans « mes aliments ».
 */
export function BrandSearch({ onPicked, initialQuery = '' }: { onPicked: (foodId: string) => void; initialQuery?: string }) {
  const [q, setQ] = useState(initialQuery);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<ReturnType<typeof rankVeganResults> | null>(null);
  const [manual, setManual] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [scanned, setScanned] = useState<{ code: string; product?: OffProduct; error?: string } | null>(null);
  const abort = useRef<AbortController | null>(null);

  const run = async () => {
    abort.current?.abort();
    abort.current = new AbortController();
    setBusy(true);
    setError(null);
    const res = await searchOffProducts(q, abort.current.signal);
    setBusy(false);
    if (res.ok) setResults(res.results);
    else setError(res.error);
  };

  const pick = async (p: ReturnType<typeof rankVeganResults>[number]['product']) => {
    // La recherche ne renvoie pas les nutriments : on charge la fiche complète du produit.
    setBusy(true);
    setError(null);
    const full = await fetchOffProduct(p.code);
    setBusy(false);
    if (!full.ok) return setError(full.error);
    const food = mapOffProduct({ ...full.product, brands: full.product.brands || p.brands });
    await db.customFoods.put(food);
    onPicked(food.id);
  };

  const onScanned = async (code: string) => {
    setScanning(false);
    setScanned({ code });
    setBusy(true);
    const res = await fetchOffProduct(code);
    setBusy(false);
    setScanned(res.ok ? { code, product: res.product } : { code, error: res.error });
  };

  const addScanned = async (p: OffProduct) => {
    const food = mapOffProduct(p);
    await db.customFoods.put(food);
    onPicked(food.id);
  };

  if (manual) return <ManualForm initialName={q} onCancel={() => setManual(false)} onSaved={onPicked} />;

  return (
    <div className="stack">
      <form className="row" style={{ flexWrap: 'nowrap' }} onSubmit={(e) => { e.preventDefault(); run(); }}>
        <input className="input" style={{ flex: 1 }} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nom ou marque (ex. tofu fumé, Alpro…)" aria-label="Produit de marque" />
        <button className="btn btn-primary" disabled={busy || q.trim().length < 2}>{busy ? '…' : 'Chercher'}</button>
      </form>
      <button className="btn" onClick={() => { setScanned(null); setScanning(true); }} disabled={scanning}><Icon name="camera" size={18} /> Scanner un paquet</button>
      {scanning && <BarcodeScanner onCode={onScanned} onCancel={() => setScanning(false)} />}
      {scanned && <ScannedProduct scanned={scanned} busy={busy} onAdd={addScanned} onManual={() => setManual(true)} onRescan={() => { setScanned(null); setScanning(true); }} />}
      <small className="muted">Produits vendus en France ou en Allemagne, issus d’Open Food Facts (base collaborative). Les produits contenant des ingrédients d’origine animale sont écartés ; vérifie toujours l’étiquette.</small>
      {error && <p className="notice warn">{error}</p>}
      {results && results.length === 0 && <p className="muted">Aucun produit végétal trouvé pour « {q} ».</p>}
      {results && results.length > 0 && (
        <ul className="list">
          {results.map(({ product, status }) => (
            <li key={product.code} className="list-item" style={{ cursor: busy ? 'wait' : 'pointer' }} onClick={() => !busy && pick(product)}>
              <div className="grow">
                <div>{product.product_name_fr || product.product_name || product.product_name_de}</div>
                <small className="muted">{product.brands?.split(',')[0] || 'Marque inconnue'}{soldIn(product).length > 0 && ` · ${soldIn(product).map((c) => (c === 'FR' ? 'France' : 'Allemagne')).join(', ')}`}</small>
              </div>
              <span className={`chip ${STATUS_CHIP[status]}`} style={{ fontSize: '0.72rem' }}>{STATUS_LABEL[status]}</span>
            </li>
          ))}
        </ul>
      )}
      <button className="btn btn-sm" onClick={() => setManual(true)}>Produit introuvable ? Le saisir depuis l’étiquette</button>
    </div>
  );
}

function ScannedProduct({ scanned, busy, onAdd, onManual, onRescan }: { scanned: { code: string; product?: OffProduct; error?: string }; busy: boolean; onAdd: (p: OffProduct) => void; onManual: () => void; onRescan: () => void }) {
  const p = scanned.product;
  if (!p) {
    return (
      <div className="card" data-testid="scanned-product">
        <p style={{ marginTop: 0 }}>Code-barres <strong>{scanned.code}</strong></p>
        {busy ? <p className="muted">Recherche du produit…</p> : (
          <>
            <p className="notice warn">{scanned.error}</p>
            <div className="row" style={{ flexWrap: 'wrap' }}>
              <button className="btn btn-primary" onClick={onManual}>Le saisir depuis l’étiquette</button>
              <button className="btn" onClick={onRescan}>Scanner à nouveau</button>
            </div>
          </>
        )}
      </div>
    );
  }
  const status = hasVeganLabel(p) ? 'label' : offVeganStatus(p);
  const chip = { label: ['chip-green', 'Label vegan'], vegan: ['chip-green', 'Végétalien (analyse des ingrédients)'], maybe: ['chip-sun', 'À vérifier sur l’étiquette'], unknown: ['', 'Statut non renseigné'], 'non-vegan': ['chip-sun', 'Contient des ingrédients d’origine animale selon Open Food Facts'] }[status];
  const name = p.product_name_fr || p.product_name || p.product_name_de || `Produit ${p.code}`;
  return (
    <div className="card" data-testid="scanned-product">
      <h3 style={{ marginTop: 0 }}>{name}</h3>
      <p className="muted" style={{ margin: '0 0 8px' }}>{p.brands?.split(',')[0] || 'Marque inconnue'} · {scanned.code}</p>
      <span className={`chip ${chip[0]}`}>{chip[1]}</span>
      <div className="row" style={{ marginTop: 12, flexWrap: 'wrap' }}>
        <button className="btn btn-primary" onClick={() => onAdd(p)}>Ajouter ce produit</button>
        <button className="btn" onClick={onRescan}>Scanner un autre</button>
      </div>
    </div>
  );
}

function ManualForm({ initialName, onCancel, onSaved }: { initialName: string; onCancel: () => void; onSaved: (id: string) => void }) {
  const [input, setInput] = useState<LabelInput>({ name: initialName, brand: '', values: {} });
  const save = async () => {
    const food = labelToCustomFood(input);
    await db.customFoods.put(food);
    onSaved(food.id);
  };
  return (
    <div className="stack">
      <div className="grid grid-2">
        <label className="field"><span>Nom du produit</span><input className="input" value={input.name} onChange={(e) => setInput({ ...input, name: e.target.value })} /></label>
        <label className="field"><span>Marque</span><input className="input" value={input.brand} onChange={(e) => setInput({ ...input, brand: e.target.value })} /></label>
      </div>
      <p className="muted" style={{ fontSize: '0.85rem', margin: 0 }}>Valeurs pour 100 g (ou 100 ml), comme sur l’étiquette. Laisse vide ce qui n’est pas indiqué : ce ne sera pas compté comme zéro.</p>
      <div className="grid grid-2">
        {LABEL_FIELDS.map((f) => (
          <label key={f.id} className="field" style={{ marginBottom: 4 }}>
            <span>{f.label} ({f.unit})</span>
            <input className="input" inputMode="decimal" value={input.values[f.id] ?? ''} onChange={(e) => setInput({ ...input, values: { ...input.values, [f.id]: e.target.value } })} />
          </label>
        ))}
      </div>
      <div className="row">
        <button className="btn btn-primary" disabled={!input.name.trim()} onClick={save}>Enregistrer le produit</button>
        <button className="btn btn-ghost" onClick={onCancel}>Retour à la recherche</button>
      </div>
    </div>
  );
}
