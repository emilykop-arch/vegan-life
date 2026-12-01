import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { db, nowIso, uid } from '../../db/db';
import { COST_LABEL, DIFFICULTY_LABEL, RECIPE_CATEGORY_LABEL, type CostLevel, type Difficulty, type Recipe, type RecipeCategory } from '../../db/schema';
import type { RecipeIngredient } from '../../engine/recipe';
import type { QuantityUnit } from '../../engine/types';
import { UNIT_LABEL } from '../../engine/units';
import { BrandSearch } from '../foods/BrandSearch';
import { useFoods } from '../../state/app';
import { Icon, TagInput } from '../../ui/components';
import { parseIngredientLine } from '../../engine/recipeParser';
import { bestMatch } from '../../data/foods';
import { clearDraft, draftHasContent, loadDraft, saveDraft } from './draft';

const empty = (): Recipe => ({ id: uid('r'), name: '', servings: 2, ingredients: [], steps: [''], categories: [], tags: [], favorite: false, origin: 'user', createdAt: nowIso(), updatedAt: nowIso() });

async function compressImage(file: File, max = 1200): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = url;
    });
    const scale = Math.min(1, max / Math.max(img.width, img.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.8);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function RecipeEditPage() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const nav = useNavigate();
  const [r, setR] = useState<Recipe | null>(null);
  const [restored, setRestored] = useState<string | null>(null);
  const [quickAdd, setQuickAdd] = useState('');
  const { foods } = useFoods();
  const isNew = useRef(!id);
  const latest = useRef<Recipe | null>(null);

  // Chargement : la recette enregistrée, ou le brouillon plus récent laissé par une saisie interrompue.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [saved, draft] = await Promise.all([id ? db.recipes.get(id) : Promise.resolve(undefined), loadDraft().catch(() => undefined)]);
      if (cancelled) return;
      const draftFits = draft && draftHasContent(draft.recipe) && (id ? draft.recipe.id === id && (!saved || draft.savedAt > saved.updatedAt) : draft.isNew);
      if (draftFits) {
        isNew.current = draft!.isNew;
        setR(draft!.recipe);
        setRestored(draft!.savedAt);
      } else {
        isNew.current = !saved;
        setR(saved ?? empty());
      }
    })();
    return () => { cancelled = true; };
  }, [id]);

  // Enregistrement continu du brouillon (et immédiat quand l'app passe en arrière-plan).
  useEffect(() => {
    latest.current = r;
    if (!r || !draftHasContent(r)) return;
    const t = setTimeout(() => { saveDraft(r, isNew.current).catch(() => {}); }, 400);
    return () => clearTimeout(t);
  }, [r]);
  useEffect(() => {
    const flush = () => { const cur = latest.current; if (cur && draftHasContent(cur)) saveDraft(cur, isNew.current).catch(() => {}); };
    const onVis = () => { if (document.visibilityState === 'hidden') flush(); };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('pagehide', flush);
    return () => { document.removeEventListener('visibilitychange', onVis); window.removeEventListener('pagehide', flush); };
  }, []);

  if (!r) return <p className="muted">Chargement…</p>;
  const set = (patch: Partial<Recipe>) => setR({ ...r, ...patch });
  const setIng = (i: number, patch: Partial<RecipeIngredient>) => set({ ingredients: r.ingredients.map((x, j) => (j === i ? { ...x, ...patch } : x)) });

  const save = async () => {
    if (!r.name.trim()) return alert('Donne un nom à la recette.');
    const clean: Recipe = { ...r, name: r.name.trim(), steps: r.steps.map((s) => s.trim()).filter(Boolean), ingredients: r.ingredients.filter((i) => i.name.trim()), updatedAt: nowIso(), origin: r.origin === 'seed' ? 'user' : r.origin };
    await db.recipes.put(clean);
    latest.current = null;
    await clearDraft();
    nav(`/recettes/${clean.id}`, { replace: true });
  };

  const addFromLine = () => {
    if (!quickAdd.trim()) return;
    const lines = quickAdd.split('\n').filter((l) => l.trim());
    const added = lines.map((l) => {
      const p = parseIngredientLine(l);
      return { name: l.trim(), quantity: p.quantity, foodId: bestMatch(foods, p.name)?.id };
    });
    set({ ingredients: [...r.ingredients, ...added] });
    setQuickAdd('');
  };

  return (
    <div>
      <div className="page-header">
        <h1>{id ? 'Modifier la recette' : 'Nouvelle recette'}</h1>
        <div className="row">
          <button className="btn" onClick={async () => { if (draftHasContent(r) && !confirm('Abandonner les modifications non enregistrées ?')) return; latest.current = null; await clearDraft(); nav(-1); }}>Annuler</button>
          <button className="btn btn-primary" onClick={save}>Enregistrer</button>
        </div>
      </div>
      {restored && (
        <div className="notice" style={{ marginBottom: 12 }} data-testid="draft-restored">
          Ta saisie du {new Date(restored).toLocaleString('fr-FR', { weekday: 'long', hour: '2-digit', minute: '2-digit' })} a été retrouvée. Pense à appuyer sur « Enregistrer » pour la mettre dans ton carnet.
          {isNew.current && <> <button className="btn btn-sm btn-ghost" onClick={async () => { latest.current = null; await clearDraft(); setRestored(null); setR(empty()); }}>Repartir d’une fiche vide</button></>}
        </div>
      )}
      <p className="muted" style={{ fontSize: '0.85rem', marginTop: 0 }}>Ta saisie est gardée automatiquement, même si l’app se ferme.</p>
      {params.get('import') && <p className="notice" style={{ marginBottom: 12 }}>Recette importée : vérifie les ingrédients et leur correspondance avec un aliment de la base, puis enregistre.</p>}
      <div className="grid grid-2">
        <section className="card">
          <label className="field"><span>Nom</span><input className="input" value={r.name} onChange={(e) => set({ name: e.target.value })} /></label>
          <label className="field"><span>Description</span><textarea className="input" value={r.description ?? ''} onChange={(e) => set({ description: e.target.value })} /></label>
          <div className="field">
            <span>Photo</span>
            <div className="row">
              {r.photo && <img src={r.photo} alt="" style={{ width: 80, height: 60, objectFit: 'cover', borderRadius: 8 }} />}
              <label className="btn btn-sm"><Icon name="camera" size={16} /> {r.photo ? 'Changer' : 'Ajouter'}<input type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) set({ photo: await compressImage(f) }); }} /></label>
              {r.photo && <button className="btn btn-sm btn-ghost" onClick={() => set({ photo: undefined })}>Retirer</button>}
            </div>
          </div>
          <div className="grid grid-3">
            <label className="field"><span>Personnes</span><input className="input" type="number" min={1} value={r.servings} onChange={(e) => set({ servings: Math.max(1, Number(e.target.value) || 1) })} /></label>
            <label className="field"><span>Préparation (min)</span><input className="input" type="number" min={0} value={r.prepMinutes ?? ''} onChange={(e) => set({ prepMinutes: e.target.value ? Number(e.target.value) : undefined })} /></label>
            <label className="field"><span>Cuisson (min)</span><input className="input" type="number" min={0} value={r.cookMinutes ?? ''} onChange={(e) => set({ cookMinutes: e.target.value ? Number(e.target.value) : undefined })} /></label>
            <label className="field"><span>Difficulté</span>
              <select className="input" value={r.difficulty ?? ''} onChange={(e) => set({ difficulty: (e.target.value || undefined) as Difficulty | undefined })}>
                <option value="">—</option>
                {(Object.keys(DIFFICULTY_LABEL) as Difficulty[]).map((d) => <option key={d} value={d}>{DIFFICULTY_LABEL[d]}</option>)}
              </select>
            </label>
            <label className="field"><span>Coût estimé</span>
              <select className="input" value={r.cost ?? ''} onChange={(e) => set({ cost: (Number(e.target.value) || undefined) as CostLevel | undefined })}>
                <option value="">—</option>
                {([1, 2, 3] as CostLevel[]).map((c) => <option key={c} value={c}>{COST_LABEL[c]}</option>)}
              </select>
            </label>
          </div>
          <div className="field">
            <span>Catégories</span>
            <div className="chips">
              {(Object.keys(RECIPE_CATEGORY_LABEL) as RecipeCategory[]).map((c) => (
                <button type="button" key={c} className={`chip${r.categories.includes(c) ? ' selected' : ''}`} onClick={() => set({ categories: r.categories.includes(c) ? r.categories.filter((x) => x !== c) : [...r.categories, c] })}>{RECIPE_CATEGORY_LABEL[c]}</button>
              ))}
            </div>
          </div>
          <div className="field"><span>Étiquettes</span><TagInput value={r.tags} onChange={(tags) => set({ tags })} placeholder="ex. sans gluten, été" /></div>
        </section>

        <section className="card">
          <h2>Ingrédients</h2>
          <p className="muted" style={{ fontSize: '0.88rem' }}>La quantité est facultative. Relier l’ingrédient à un aliment permet de calculer les nutriments.</p>
          {r.ingredients.map((ing, i) => (
            <IngredientRow key={i} ing={ing} onChange={(p) => setIng(i, p)} onRemove={() => set({ ingredients: r.ingredients.filter((_, j) => j !== i) })} />
          ))}
          <label className="field" style={{ marginTop: 12 }}>
            <span>Ajouter un ou plusieurs ingrédients (une ligne chacun)</span>
            <textarea className="input" style={{ minHeight: 70 }} placeholder="200 g de lentilles corail" value={quickAdd} onChange={(e) => setQuickAdd(e.target.value)} />
          </label>
          <button className="btn btn-sm" onClick={addFromLine}><Icon name="plus" size={16} /> Ajouter</button>
        </section>

        <section className="card">
          <h2>Étapes</h2>
          {r.steps.map((s, i) => (
            <div key={i} className="row" style={{ alignItems: 'flex-start', marginBottom: 8 }}>
              <span className="step-num" style={{ paddingTop: 10 }}>{i + 1}</span>
              <textarea className="input" style={{ flex: 1, minHeight: 60 }} value={s} onChange={(e) => set({ steps: r.steps.map((x, j) => (j === i ? e.target.value : x)) })} />
              <button className="icon-btn" onClick={() => set({ steps: r.steps.filter((_, j) => j !== i) })} aria-label="Supprimer l’étape"><Icon name="trash" size={16} /></button>
            </div>
          ))}
          <button className="btn btn-sm" onClick={() => set({ steps: [...r.steps, ''] })}><Icon name="plus" size={16} /> Ajouter une étape</button>
        </section>
      </div>
    </div>
  );
}

function IngredientRow({ ing, onChange, onRemove }: { ing: RecipeIngredient; onChange: (p: Partial<RecipeIngredient>) => void; onRemove: () => void }) {
  const { lookup, search } = useFoods();
  const [picking, setPicking] = useState(false);
  const [brand, setBrand] = useState(false);
  const [q, setQ] = useState('');
  const food = ing.foodId ? lookup(ing.foodId) : undefined;
  const results = useMemo(() => (q.length >= 2 ? search(q, 8) : []), [q, search]);
  return (
    <div style={{ borderBottom: '1px solid var(--border)', padding: '10px 0' }}>
      <div className="row">
        <input className="input" style={{ flex: 2, minWidth: 160 }} value={ing.name} onChange={(e) => onChange({ name: e.target.value })} aria-label="Ingrédient" />
        <input className="input" style={{ width: 80 }} type="number" min={0} step="any" placeholder="Qté" value={ing.quantity?.amount ?? ''} onChange={(e) => onChange({ quantity: e.target.value ? { amount: Number(e.target.value), unit: ing.quantity?.unit ?? 'g' } : undefined })} aria-label="Quantité" />
        <select className="input" style={{ width: 'auto' }} value={ing.quantity?.unit ?? 'g'} disabled={!ing.quantity} onChange={(e) => ing.quantity && onChange({ quantity: { ...ing.quantity, unit: e.target.value as QuantityUnit } })} aria-label="Unité">
          {(Object.keys(UNIT_LABEL) as QuantityUnit[]).map((u) => <option key={u} value={u}>{UNIT_LABEL[u]}</option>)}
        </select>
        <button className="icon-btn" onClick={onRemove} aria-label="Retirer l’ingrédient"><Icon name="trash" size={16} /></button>
      </div>
      <div className="row" style={{ marginTop: 6 }}>
        <small className={food ? '' : 'muted'}>{food ? `↳ ${food.name}` : '↳ non relié à un aliment'}</small>
        <button className="chip" onClick={() => setPicking((p) => !p)}>{food ? 'Changer' : 'Relier'}</button>
        {food && <button className="chip" onClick={() => onChange({ foodId: undefined })}>Délier</button>}
        <label className="checkbox" style={{ minHeight: 0, fontSize: '0.85rem' }}><input type="checkbox" checked={!!ing.optional} onChange={(e) => onChange({ optional: e.target.checked })} /> facultatif</label>
      </div>
      {picking && brand && (
        <div style={{ marginTop: 6 }}>
          <BrandSearch initialQuery={q || ing.name} onPicked={(id) => { onChange({ foodId: id }); setPicking(false); setBrand(false); setQ(''); }} />
        </div>
      )}
      {picking && !brand && (
        <div style={{ marginTop: 6 }}>
          <input className="input" autoFocus placeholder="Chercher l’aliment correspondant" value={q} onChange={(e) => setQ(e.target.value)} />
          {q.length >= 2 && results.length === 0 && <p className="muted" style={{ fontSize: '0.85rem', margin: '6px 0 0' }}>Pas dans les tables de référence (CIQUAL, USDA). Cherche-le parmi les produits de marque : leurs valeurs viennent de l’étiquette.</p>}
          <button className="chip" style={{ marginTop: 6 }} onClick={() => setBrand(true)}>{q.length >= 2 ? `Chercher « ${q} » en produit de marque` : 'Produit de marque'}</button>
          {results.map((f) => (
            <button key={f.id} className="list-item" style={{ width: '100%', background: 'none', border: 0, borderBottom: '1px solid var(--border)', textAlign: 'left', cursor: 'pointer' }} onClick={() => { onChange({ foodId: f.id }); setPicking(false); setQ(''); }}>
              {f.name}{f.source === 'usda' && <small className="muted"> · USDA</small>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
