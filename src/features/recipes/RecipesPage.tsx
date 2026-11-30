import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, nowIso, uid } from '../../db/db';
import { COST_LABEL, DIFFICULTY_LABEL, RECIPE_CATEGORY_LABEL, type Collection, type CostLevel, type Difficulty, type Recipe, type RecipeCategory } from '../../db/schema';
import { Empty, Icon, RecipeCover, Sheet } from '../../ui/components';
import { normalize } from '../../data/foods';
import { ImportRecipeSheet } from './ImportRecipeSheet';

export const totalTime = (r: Recipe) => (r.prepMinutes ?? 0) + (r.cookMinutes ?? 0);

export function filterRecipes(recipes: Recipe[], f: { q?: string; ingredient?: string; category?: RecipeCategory | ''; maxTime?: number; maxCost?: CostLevel; difficulty?: Difficulty | ''; favorites?: boolean; collection?: Collection }) {
  const q = normalize(f.q ?? '');
  const ings = normalize(f.ingredient ?? '').split(' ').filter((x) => x.length > 2);
  return recipes.filter((r) => {
    if (f.favorites && !r.favorite) return false;
    if (f.collection && !f.collection.recipeIds.includes(r.id)) return false;
    if (f.category && !r.categories.includes(f.category)) return false;
    if (f.maxTime && totalTime(r) > f.maxTime) return false;
    if (f.maxCost && (r.cost ?? 2) > f.maxCost) return false;
    if (f.difficulty && r.difficulty !== f.difficulty) return false;
    if (q && !normalize([r.name, r.description ?? '', ...r.tags].join(' ')).includes(q)) return false;
    if (ings.length) {
      const text = normalize(r.ingredients.map((i) => i.name).join(' '));
      if (!ings.every((i) => text.includes(i.replace(/s$/, '')))) return false;
    }
    return true;
  });
}

export function RecipeCard({ r }: { r: Recipe }) {
  return (
    <Link to={`/recettes/${r.id}`} className="card card-link">
      <div style={{ position: 'relative' }}>
        <RecipeCover name={r.name} photo={r.photo} categories={r.categories} />
        {r.favorite && <span className="fav-badge chip chip-accent">♥</span>}
      </div>
      <h3 style={{ marginBottom: 4 }}>{r.name}</h3>
      <div className="meta">
        {totalTime(r) > 0 && <span><Icon name="clock" size={14} /> {totalTime(r)} min</span>}
        <span><Icon name="users" size={14} /> {r.servings}</span>
        {r.cost && <span>{'€'.repeat(r.cost)}</span>}
        {r.difficulty && <span>{DIFFICULTY_LABEL[r.difficulty]}</span>}
      </div>
    </Link>
  );
}

export function RecipesPage() {
  const recipes = useLiveQuery(() => db.recipes.orderBy('updatedAt').reverse().toArray(), [], [] as Recipe[]);
  const collections = useLiveQuery(() => db.collections.toArray(), [], [] as Collection[]);
  const [params, setParams] = useSearchParams();
  const [showFilters, setShowFilters] = useState(false);
  const [importing, setImporting] = useState(false);
  const [newCollection, setNewCollection] = useState(false);
  const nav = useNavigate();
  const get = (k: string) => params.get(k) ?? '';
  const set = (k: string, v: string) => {
    const p = new URLSearchParams(params);
    if (v) p.set(k, v);
    else p.delete(k);
    setParams(p, { replace: true });
  };
  const collection = collections.find((c) => c.id === get('collection'));
  const filtered = useMemo(
    () =>
      filterRecipes(recipes, {
        q: get('q'),
        ingredient: get('ingredient'),
        category: get('categorie') as RecipeCategory | '',
        maxTime: Number(get('temps')) || undefined,
        maxCost: (Number(get('budget')) || undefined) as CostLevel | undefined,
        difficulty: get('difficulte') as Difficulty | '',
        favorites: get('favoris') === '1',
        collection,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [recipes, params, collection],
  );

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Carnet de recettes</h1>
          <p>{recipes.length} recette{recipes.length > 1 ? 's' : ''}</p>
        </div>
        <div className="row">
          <button className="btn" onClick={() => setImporting(true)}><Icon name="download" size={18} /> Importer</button>
          <button className="btn btn-primary" onClick={() => nav('/recettes/nouvelle')}><Icon name="plus" size={18} /> Nouvelle</button>
        </div>
      </div>

      <div className="stack" style={{ marginBottom: 16 }}>
        <div className="search">
          <Icon name="search" size={18} />
          <input className="input" type="search" placeholder="Rechercher une recette" value={get('q')} onChange={(e) => set('q', e.target.value)} aria-label="Rechercher une recette" />
        </div>
        <div className="chips-scroll">
          <button className={`chip${get('favoris') === '1' ? ' selected' : ''}`} onClick={() => set('favoris', get('favoris') === '1' ? '' : '1')}>♥ Favoris</button>
          {(Object.keys(RECIPE_CATEGORY_LABEL) as RecipeCategory[]).map((c) => (
            <button key={c} className={`chip${get('categorie') === c ? ' selected' : ''}`} onClick={() => set('categorie', get('categorie') === c ? '' : c)}>{RECIPE_CATEGORY_LABEL[c]}</button>
          ))}
          <button className="chip" onClick={() => setShowFilters((s) => !s)}>Filtres {showFilters ? '▲' : '▼'}</button>
        </div>
        {showFilters && (
          <div className="card grid grid-3">
            <label className="field"><span>Avec l’ingrédient</span><input className="input" placeholder="ex. tofu épinards" value={get('ingredient')} onChange={(e) => set('ingredient', e.target.value)} /></label>
            <label className="field"><span>Temps total maximum</span>
              <select className="input" value={get('temps')} onChange={(e) => set('temps', e.target.value)}>
                <option value="">Peu importe</option><option value="15">15 min</option><option value="30">30 min</option><option value="45">45 min</option><option value="60">1 h</option>
              </select>
            </label>
            <label className="field"><span>Budget</span>
              <select className="input" value={get('budget')} onChange={(e) => set('budget', e.target.value)}>
                <option value="">Peu importe</option>
                {([1, 2, 3] as CostLevel[]).map((c) => <option key={c} value={c}>{COST_LABEL[c]}{c < 3 ? ' ou moins' : ''}</option>)}
              </select>
            </label>
            <label className="field"><span>Difficulté</span>
              <select className="input" value={get('difficulte')} onChange={(e) => set('difficulte', e.target.value)}>
                <option value="">Toutes</option>
                {(Object.keys(DIFFICULTY_LABEL) as Difficulty[]).map((d) => <option key={d} value={d}>{DIFFICULTY_LABEL[d]}</option>)}
              </select>
            </label>
          </div>
        )}
        <div className="chips-scroll">
          {collections.map((c) => (
            <button key={c.id} className={`chip chip-sun${get('collection') === c.id ? ' selected' : ''}`} onClick={() => set('collection', get('collection') === c.id ? '' : c.id)}>📁 {c.name} ({c.recipeIds.length})</button>
          ))}
          <button className="chip" onClick={() => setNewCollection(true)}>+ Collection</button>
        </div>
      </div>

      {recipes.length === 0 ? (
        <Empty emoji="📖" title="Ton carnet est vide">
          Ajoute tes propres recettes : saisis-les, ou colle le texte ou l’adresse d’une recette pour l’importer. Relie chaque ingrédient à un aliment ou un produit de marque pour que ses nutriments soient calculés et ajoutés à ton journal en un geste.
          <div className="row" style={{ justifyContent: 'center', marginTop: 12 }}>
            <button className="btn btn-primary" onClick={() => nav('/recettes/nouvelle')}><Icon name="plus" size={18} /> Créer ma recette</button>
            <button className="btn" onClick={() => setImporting(true)}><Icon name="download" size={18} /> Importer</button>
          </div>
        </Empty>
      ) : filtered.length === 0 ? (
        <Empty emoji="🔍" title="Aucune recette ne correspond">Modifie les filtres ou crée une nouvelle recette.</Empty>
      ) : (
        <div className="grid grid-3">{filtered.map((r) => <RecipeCard key={r.id} r={r} />)}</div>
      )}
      {importing && <ImportRecipeSheet onClose={() => setImporting(false)} />}
      <NewCollectionSheet open={newCollection} onClose={() => setNewCollection(false)} />
    </div>
  );
}

function NewCollectionSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [name, setName] = useState('');
  return (
    <Sheet open={open} onClose={onClose} title="Nouvelle collection">
      <input className="input" placeholder="ex. Repas du dimanche" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
      <button className="btn btn-primary" style={{ marginTop: 12 }} disabled={!name.trim()} onClick={async () => { await db.collections.put({ id: uid('c'), name: name.trim(), recipeIds: [], createdAt: nowIso() }); setName(''); onClose(); }}>Créer</button>
      <p className="muted" style={{ marginTop: 8, fontSize: '0.88rem' }}>Ajoute ensuite des recettes depuis leur fiche.</p>
    </Sheet>
  );
}
