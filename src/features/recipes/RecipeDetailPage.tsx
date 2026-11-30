import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, nowIso, uid } from '../../db/db';
import { COST_LABEL, DIFFICULTY_LABEL, RECIPE_CATEGORY_LABEL } from '../../db/schema';
import { useFoods, useProfile } from '../../state/app';
import { CoverageNote, Icon, InsightCard, NutrientValue, RecipeCover, Sheet } from '../../ui/components';
import { recipeDataQuality, recipePerServing, scaleRecipe } from '../../engine/recipe';
import { formatQuantity } from '../../engine/units';
import { analyzeMeal } from '../../engine/analysis';
import { NUTRIENTS, type NutrientId } from '../../engine/nutrients';
import { AddToJournalSheet, defaultMeal } from '../nutritrack/AddToJournalSheet';
import { totalTime } from './RecipesPage';
import { MEAL_LABEL, type MealSlot } from '../../engine/types';
import { isoDate } from '../../engine/averages';
import { addRecipesToShopping } from '../shopping/shoppingLogic';
import { estimateRecipeCost } from '../budget/costLogic';

const SHOWN: NutrientId[] = ['protein', 'fiber', 'carbs', 'fat', 'iron', 'calcium', 'zinc', 'magnesium', 'potassium', 'vitC', 'b9', 'vitA', 'vitE', 'vitK1', 'ala', 'iodine', 'selenium', 'b12'];

export function RecipeDetailPage() {
  const { id = '' } = useParams();
  const recipe = useLiveQuery(() => db.recipes.get(id), [id]);
  const collections = useLiveQuery(() => db.collections.toArray(), [], []);
  const prices = useLiveQuery(() => db.prices.toArray(), [], []);
  const { lookup, overrides, ready } = useFoods();
  const [profile] = useProfile();
  const [servings, setServings] = useState<number | null>(null);
  const [cook, setCook] = useState(false);
  const [done, setDone] = useState<Set<number>>(new Set());
  const [journal, setJournal] = useState(false);
  const [plan, setPlan] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [added, setAdded] = useState<{ id: string; meal: MealSlot } | null>(null);
  const nav = useNavigate();

  const scaled = useMemo(() => (recipe ? scaleRecipe(recipe, servings ?? recipe.servings) : null), [recipe, servings]);
  const perServing = useMemo(() => (recipe && ready ? recipePerServing(recipe, lookup, overrides) : null), [recipe, ready, lookup, overrides]);
  const insights = useMemo(() => {
    if (!recipe || !ready) return [];
    const foods = recipe.ingredients.filter((i) => i.foodId && !i.optional).map((i) => lookup(i.foodId!)).filter(Boolean).map((food) => ({ food: food! }));
    return analyzeMeal(foods, { includeSuggestions: true, avoid: [...profile.disliked, ...profile.allergies] });
  }, [recipe, ready, lookup, profile.disliked, profile.allergies]);

  if (recipe === undefined) return <p className="muted">Chargement…</p>;
  if (!recipe || !scaled) return <p>Recette introuvable. <Link to="/recettes">Retour</Link></p>;
  const quality = recipeDataQuality(recipe);
  const cost = estimateRecipeCost(scaled, prices);
  const flash = (m: string) => { setToast(m); setTimeout(() => setToast(null), 2500); };
  const addToday = async () => {
    const meal = defaultMeal();
    const id = uid('j');
    await db.journal.put({ id, date: isoDate(new Date()), meal, kind: 'recipe', recipeId: recipe.id, label: recipe.name, servings: 1, createdAt: nowIso() });
    setAdded({ id, meal });
  };

  const duplicate = async () => {
    const copy = { ...recipe, id: uid('r'), name: `${recipe.name} (copie)`, origin: 'user' as const, favorite: false, createdAt: nowIso(), updatedAt: nowIso() };
    await db.recipes.put(copy);
    nav(`/recettes/${copy.id}/modifier`);
  };

  if (cook) {
    return (
      <div className="cook">
        <div className="row-between" style={{ marginBottom: 12 }}>
          <h1 style={{ margin: 0 }}>{recipe.name}</h1>
          <button className="btn" onClick={() => setCook(false)}>Quitter</button>
        </div>
        <p className="muted">Touche une étape pour la marquer comme faite. L’écran reste lisible de loin.</p>
        <section className="card" style={{ marginBottom: 16 }}>
          <h2>Ingrédients · {scaled.servings} pers.</h2>
          <ul>{scaled.ingredients.map((i, k) => <li key={k}>{i.quantity ? <strong>{formatQuantity(i.quantity)} </strong> : null}{i.name}{i.optional ? ' (facultatif)' : ''}</li>)}</ul>
        </section>
        {recipe.steps.map((s, i) => (
          <div key={i} className={`cook-step${done.has(i) ? ' done' : ''}`} onClick={() => setDone((d) => { const n = new Set(d); if (n.has(i)) n.delete(i); else n.add(i); return n; })}>
            <span className="step-num">{i + 1}</span>{s}
          </div>
        ))}
      </div>
    );
  }

  return (
    <div>
      <Link to="/recettes" className="btn btn-ghost btn-sm"><Icon name="arrowLeft" size={16} /> Recettes</Link>
      <RecipeCover name={recipe.name} photo={recipe.photo} categories={recipe.categories} hero />
      <div className="page-header">
        <div>
          <h1>{recipe.name}</h1>
          {recipe.description && <p>{recipe.description}</p>}
          <div className="meta" style={{ marginTop: 8 }}>
            {recipe.prepMinutes ? <span>Préparation {recipe.prepMinutes} min</span> : null}
            {recipe.cookMinutes ? <span>Cuisson {recipe.cookMinutes} min</span> : null}
            {totalTime(recipe) > 0 && <span><Icon name="clock" size={14} /> {totalTime(recipe)} min au total</span>}
            {recipe.difficulty && <span>{DIFFICULTY_LABEL[recipe.difficulty]}</span>}
            {recipe.cost && <span>{COST_LABEL[recipe.cost]}</span>}
          </div>
          <div className="chips" style={{ marginTop: 8 }}>
            {recipe.categories.map((c) => <span key={c} className="chip chip-green">{RECIPE_CATEGORY_LABEL[c]}</span>)}
            {recipe.tags.map((t) => <span key={t} className="chip">{t}</span>)}
            {recipe.origin === 'seed' && <span className="chip chip-info">Recette proposée par Vegan Life</span>}
            {recipe.origin === 'assistant' && <span className="chip chip-info">Générée avec l’assistant</span>}
          </div>
        </div>
      </div>

      <div className="row" style={{ marginBottom: 16 }}>
        <button className="btn btn-primary" onClick={addToday}><Icon name="plus" size={18} /> Ajouter à aujourd’hui</button>
        <button className="btn" onClick={() => setCook(true)}><Icon name="pot" size={18} /> Mode cuisine</button>
        <button className={`icon-btn${recipe.favorite ? ' on' : ''}`} onClick={() => db.recipes.update(recipe.id, { favorite: !recipe.favorite })} aria-label={recipe.favorite ? 'Retirer des favoris' : 'Ajouter aux favoris'} aria-pressed={recipe.favorite}><Icon name="heart" size={18} /></button>
        <button className="btn btn-sm" onClick={() => setPlan(true)}><Icon name="calendar" size={16} /> Planifier</button>
        <button className="btn btn-sm" onClick={() => setJournal(true)}><Icon name="chart" size={16} /> Autre quantité ou date</button>
        <button className="btn btn-sm" onClick={async () => { const n = await addRecipesToShopping([{ recipe, servings: scaled.servings }], lookup); flash(`${n} article${n > 1 ? 's' : ''} ajouté${n > 1 ? 's' : ''} à la liste de courses`); }}><Icon name="cart" size={16} /> Courses</button>
        <Link className="btn btn-sm" to={`/recettes/${recipe.id}/modifier`}><Icon name="edit" size={16} /> Modifier</Link>
        <button className="btn btn-sm" onClick={duplicate}><Icon name="copy" size={16} /> Dupliquer</button>
        <Link className="btn btn-sm" to={`/assistant?recette=${recipe.id}`}><Icon name="spark" size={16} /> Adapter</Link>
        <button className="btn btn-sm btn-danger" onClick={async () => { if (confirm('Supprimer cette recette ?')) { await db.recipes.delete(recipe.id); nav('/recettes'); } }}><Icon name="trash" size={16} /></button>
      </div>
      {toast && <p className="notice" role="status">{toast}</p>}
      {added && (
        <p className="notice row-between" role="status">
          <span>1 part ajoutée à ton journal d’aujourd’hui ({MEAL_LABEL[added.meal].toLowerCase()}), tous ses nutriments sont comptés.</span>
          <span className="row" style={{ gap: 8 }}>
            <Link to="/nutritrack?vue=journal">Voir</Link>
            <button className="btn btn-sm btn-ghost" onClick={async () => { await db.journal.delete(added.id); setAdded(null); }}>Annuler</button>
          </span>
        </p>
      )}

      {collections.length > 0 && (
        <div className="chips" style={{ marginBottom: 16 }}>
          <span className="muted" style={{ fontSize: '0.85rem' }}>Collections :</span>
          {collections.map((c) => {
            const inside = c.recipeIds.includes(recipe.id);
            return <button key={c.id} className={`chip chip-sun${inside ? ' selected' : ''}`} onClick={() => db.collections.update(c.id, { recipeIds: inside ? c.recipeIds.filter((x) => x !== recipe.id) : [...c.recipeIds, recipe.id] })}>📁 {c.name}</button>;
          })}
        </div>
      )}

      <div className="grid grid-2">
        <section className="card">
          <div className="row-between">
            <h2>Ingrédients</h2>
            <div className="row">
              <button className="icon-btn" onClick={() => setServings(Math.max(1, (servings ?? recipe.servings) - 1))} aria-label="Moins de personnes">−</button>
              <span>{scaled.servings} pers.</span>
              <button className="icon-btn" onClick={() => setServings((servings ?? recipe.servings) + 1)} aria-label="Plus de personnes">+</button>
            </div>
          </div>
          <ul className="list">
            {scaled.ingredients.map((i, k) => (
              <li key={k} className="list-item">
                <span className="grow">{i.name}{i.optional ? <small className="muted"> (facultatif)</small> : null}</span>
                {i.quantity && <span className="value">{formatQuantity(i.quantity)}</span>}
              </li>
            ))}
          </ul>
          {cost.total !== null && <p className="muted" style={{ fontSize: '0.88rem' }}>Coût estimé d’après tes prix enregistrés : ≈ {cost.total.toFixed(2)} € ({cost.priced}/{cost.count} ingrédients chiffrés).</p>}
          <h2 style={{ marginTop: 16 }}>Préparation</h2>
          <ol style={{ paddingLeft: 20 }}>{recipe.steps.map((s, i) => <li key={i} style={{ marginBottom: 8 }}>{s}</li>)}</ol>
          {recipe.sourceUrl && <small className="muted">Source : <a href={recipe.sourceUrl} target="_blank" rel="noreferrer">{recipe.sourceUrl}</a></small>}
        </section>

        <div className="stack">
          <section className="card">
            <h2>Nutriments par portion</h2>
            <p className="muted" style={{ fontSize: '0.88rem' }}>Estimation à partir de CIQUAL : {quality.quantified} ingrédient{quality.quantified > 1 ? 's' : ''} sur {quality.total} relié{quality.quantified > 1 ? 's' : ''} et quantifié{quality.quantified > 1 ? 's' : ''}. Les nutriments des ingrédients non reliés ne sont pas comptés.</p>
            {perServing && SHOWN.map((id) => (
              <Link key={id} to={`/nutritrack/${id}`} className="nutrient-row" style={{ gridTemplateColumns: '1fr auto' }}>
                <div>
                  <div>{NUTRIENTS[id].label}</div>
                  <CoverageNote total={perServing[id]} />
                </div>
                <span className="value"><NutrientValue total={perServing[id]} /></span>
              </Link>
            ))}
          </section>
          {insights.length > 0 && (
            <section className="card stack">
              <h2>Associations alimentaires</h2>
              {insights.map((i) => <InsightCard key={i.id} insight={i} />)}
            </section>
          )}
        </div>
      </div>
      {journal && <AddToJournalSheet onClose={() => setJournal(false)} initialRecipeId={recipe.id} />}
      {plan && <PlanSheet recipeId={recipe.id} label={recipe.name} servings={scaled.servings} onClose={() => setPlan(false)} onDone={() => flash('Ajoutée au planning')} />}
    </div>
  );
}

export function PlanSheet({ recipeId, label, servings, onClose, onDone }: { recipeId: string; label: string; servings: number; onClose: () => void; onDone?: () => void }) {
  const [date, setDate] = useState(isoDate(new Date()));
  const [meal, setMeal] = useState<MealSlot>('dinner');
  return (
    <Sheet open onClose={onClose} title="Planifier">
      <label className="field"><span>Jour</span><input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
      <label className="field"><span>Repas</span>
        <select className="input" value={meal} onChange={(e) => setMeal(e.target.value as MealSlot)}>
          {(Object.keys(MEAL_LABEL) as MealSlot[]).map((m) => <option key={m} value={m}>{MEAL_LABEL[m]}</option>)}
        </select>
      </label>
      <button className="btn btn-primary" onClick={async () => { await db.planner.put({ id: uid('p'), date, meal, recipeId, label, servings }); onClose(); onDone?.(); }}>Ajouter au planning</button>
    </Sheet>
  );
}
