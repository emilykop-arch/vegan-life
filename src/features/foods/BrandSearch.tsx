import { useRef, useState } from 'react';
import { fetchOffProduct, searchOffProducts, mapOffProduct, type rankVeganResults } from '../../data/openFoodFacts';
import { LABEL_FIELDS, labelToCustomFood, type LabelInput } from '../../data/customFood';
import { db } from '../../db/db';

const STATUS_LABEL = { label: 'Label vegan', vegan: 'Végétalien (analyse des ingrédients)', maybe: 'À vérifier', unknown: 'Statut non renseigné' } as const;
const STATUS_CHIP = { label: 'chip-green', vegan: 'chip-green', maybe: 'chip-sun', unknown: '' } as const;

/**
 * Recherche de produits de marque (Open Food Facts, produits vendus en France,
 * produits non végétaliens écartés) et saisie manuelle depuis l'étiquette.
 * onPicked reçoit l'identifiant de l'aliment enregistré dans « mes aliments ».
 */
export function BrandSearch({ onPicked, initialQuery = '' }: { onPicked: (foodId: string) => void; initialQuery?: string }) {
  const [q, setQ] = useState(initialQuery);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<ReturnType<typeof rankVeganResults> | null>(null);
  const [manual, setManual] = useState(false);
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

  if (manual) return <ManualForm initialName={q} onCancel={() => setManual(false)} onSaved={onPicked} />;

  return (
    <div className="stack">
      <form className="row" style={{ flexWrap: 'nowrap' }} onSubmit={(e) => { e.preventDefault(); run(); }}>
        <input className="input" style={{ flex: 1 }} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nom ou marque (ex. tofu fumé, Alpro…)" aria-label="Produit de marque" />
        <button className="btn btn-primary" disabled={busy || q.trim().length < 2}>{busy ? '…' : 'Chercher'}</button>
      </form>
      <small className="muted">Produits vendus en France, issus d’Open Food Facts (base collaborative). Les produits contenant des ingrédients d’origine animale sont écartés ; vérifie toujours l’étiquette.</small>
      {error && <p className="notice warn">{error}</p>}
      {results && results.length === 0 && <p className="muted">Aucun produit végétal trouvé pour « {q} ».</p>}
      {results && results.length > 0 && (
        <ul className="list">
          {results.map(({ product, status }) => (
            <li key={product.code} className="list-item" style={{ cursor: busy ? 'wait' : 'pointer' }} onClick={() => !busy && pick(product)}>
              <div className="grow">
                <div>{product.product_name_fr || product.product_name}</div>
                <small className="muted">{product.brands?.split(',')[0] || 'Marque inconnue'}</small>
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
