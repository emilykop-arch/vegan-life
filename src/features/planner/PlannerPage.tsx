import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, uid } from '../../db/db';
import type { PlannedMeal, Recipe } from '../../db/schema';
import { Icon, NutrientValue, Sheet } from '../../ui/components';
import { addDays, dateRange, isoDate, weekStart } from '../../engine/averages';
import { MEAL_LABEL, type MealSlot } from '../../engine/types';
import { useFoods } from '../../state/app';
import { computeTotals, resolveItems } from '../../engine/compute';
import { recipeItems } from '../../engine/recipe';
import { NUTRIENTS, type NutrientId } from '../../engine/nutrients';
import { addRecipesToShopping } from '../shopping/shoppingLogic';
import { buildThemedWeek, THEMES, type ThemeId } from './themes';

const SLOTS: MealSlot[] = ['breakfast', 'lunch', 'dinner', 'snack'];

export function PlannerPage() {
  const [start, setStart] = useState(weekStart(isoDate(new Date())));
  const days = dateRange(start, 7);
  const end = days[6];
  const plan = useLiveQuery(() => db.planner.where('date').between(start, end, true, true).toArray(), [start, end], [] as PlannedMeal[]);
  const recipes = useLiveQuery(() => db.recipes.toArray(), [], [] as Recipe[]);
  const rMap = useMemo(() => new Map(recipes.map((r) => [r.id, r])), [recipes]);
  const { lookup, overrides, ready } = useFoods();
  const [adding, setAdding] = useState<{ date: string; meal: MealSlot } | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overDay, setOverDay] = useState<string | null>(null);
  const [theme, setTheme] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const today = isoDate(new Date());

  const weekTotals = useMemo(() => {
    if (!ready) return null;
    const items = plan.flatMap((p) => (p.recipeId && rMap.get(p.recipeId) ? recipeItems(rMap.get(p.recipeId)!, 1) : []));
    return computeTotals(resolveItems(items, lookup, overrides));
  }, [plan, rMap, lookup, overrides, ready]);
  const plannedRecipeServings = plan.filter((p) => p.recipeId && rMap.get(p.recipeId)).length;

  const move = async (id: string, date: string) => db.planner.update(id, { date });

  const toShopping = async () => {
    const entries = plan.filter((p) => p.recipeId && rMap.get(p.recipeId)).map((p) => ({ recipe: rMap.get(p.recipeId!)!, servings: p.servings }));
    const n = await addRecipesToShopping(entries, lookup, { fromPlan: true });
    setMsg(`${n} article${n > 1 ? 's' : ''} ajouté${n > 1 ? 's' : ''} à la liste de courses (stocks déduits).`);
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Planning des repas</h1>
          <p>Facultatif et flexible : glisse les repas d’un jour à l’autre.</p>
        </div>
        <div className="row">
          <button className="btn" onClick={() => setTheme(true)}><Icon name="spark" size={18} /> Semaine thématique</button>
          <button className="btn btn-primary" onClick={toShopping} disabled={!plan.length}><Icon name="cart" size={18} /> Liste de courses</button>
        </div>
      </div>
      <div className="row-between" style={{ marginBottom: 12 }}>
        <div className="row">
          <button className="icon-btn" onClick={() => setStart(addDays(start, -7))} aria-label="Semaine précédente"><Icon name="arrowLeft" size={18} /></button>
          <strong>Semaine du {new Date(start + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}</strong>
          <button className="icon-btn" onClick={() => setStart(addDays(start, 7))} aria-label="Semaine suivante" style={{ transform: 'scaleX(-1)' }}><Icon name="arrowLeft" size={18} /></button>
        </div>
        {plan.length > 0 && <button className="btn btn-sm btn-ghost" onClick={() => confirm('Vider le planning de cette semaine ?') && db.planner.bulkDelete(plan.map((p) => p.id))}>Vider la semaine</button>}
      </div>
      {msg && <p className="notice" role="status">{msg}</p>}

      <div className="week">
        {days.map((d) => (
          <div
            key={d}
            className={`day-col${d === today ? ' today' : ''}${overDay === d ? ' drop' : ''}`}
            onDragOver={(e) => { e.preventDefault(); setOverDay(d); }}
            onDragLeave={() => setOverDay(null)}
            onDrop={() => { if (dragId) move(dragId, d); setDragId(null); setOverDay(null); }}
          >
            <strong style={{ textTransform: 'capitalize' }}>{new Date(d + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric' })}</strong>
            {SLOTS.map((slot) => {
              const items = plan.filter((p) => p.date === d && p.meal === slot);
              return (
                <div key={slot} style={{ marginTop: 6 }}>
                  <div className="row-between"><small className="muted">{MEAL_LABEL[slot]}</small><button className="btn-ghost" style={{ border: 0, background: 'none', cursor: 'pointer', color: 'var(--primary)' }} onClick={() => setAdding({ date: d, meal: slot })} aria-label={`Ajouter un repas ${MEAL_LABEL[slot]} le ${d}`}>+</button></div>
                  {items.map((p) => (
                    <div key={p.id} className="plan-item" draggable onDragStart={() => setDragId(p.id)}>
                      <div className="row-between" style={{ flexWrap: 'nowrap' }}>
                        {p.recipeId ? <Link to={`/recettes/${p.recipeId}`} className="truncate">{p.label}</Link> : <span className="truncate">{p.label}</span>}
                        <button className="btn-ghost" style={{ border: 0, background: 'none', cursor: 'pointer' }} onClick={() => db.planner.delete(p.id)} aria-label={`Retirer ${p.label}`}>✕</button>
                      </div>
                      <div className="row" style={{ gap: 4 }}>
                        <small className="muted">{p.servings} pers.</small>
                        <select aria-label="Déplacer vers" style={{ fontSize: '0.75rem', border: 0, background: 'transparent', color: 'var(--muted)' }} value={p.date} onChange={(e) => move(p.id, e.target.value)}>
                          {days.map((x) => <option key={x} value={x}>{new Date(x + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'short' })}</option>)}
                        </select>
                      </div>
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        ))}
      </div>

      {weekTotals && plannedRecipeServings > 0 && (
        <section className="card section">
          <h2>Apports prévisionnels des recettes planifiées</h2>
          <p className="muted" style={{ fontSize: '0.88rem' }}>Somme d’une portion de chacune des {plannedRecipeServings} recettes prévues cette semaine, à titre informatif (pas d’objectif).</p>
          <div className="grid grid-3">
            {(['protein', 'fiber', 'iron', 'calcium', 'zinc', 'vitC', 'b9', 'ala'] as NutrientId[]).map((id) => (
              <div key={id} className="row-between"><span>{NUTRIENTS[id].short}</span><span className="value"><NutrientValue total={weekTotals[id]} /></span></div>
            ))}
          </div>
        </section>
      )}

      {adding && <AddPlanSheet {...adding} recipes={recipes} onClose={() => setAdding(null)} />}
      {theme && <ThemeSheet start={start} recipes={recipes} onClose={() => setTheme(false)} onDone={(n) => setMsg(`${n} repas ajoutés au planning.`)} />}
    </div>
  );
}

function AddPlanSheet({ date, meal, recipes, onClose }: { date: string; meal: MealSlot; recipes: Recipe[]; onClose: () => void }) {
  const [q, setQ] = useState('');
  const [free, setFree] = useState('');
  const sorted = [...recipes].sort((a, b) => Number(b.favorite) - Number(a.favorite) || a.name.localeCompare(b.name, 'fr'));
  const list = sorted.filter((r) => !q || r.name.toLowerCase().includes(q.toLowerCase()));
  return (
    <Sheet open onClose={onClose} title={`${MEAL_LABEL[meal]} · ${new Date(date + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric' })}`}>
      <input className="input" placeholder="Rechercher une recette (favoris en premier)" value={q} onChange={(e) => setQ(e.target.value)} />
      <ul className="list">
        {list.slice(0, 30).map((r) => (
          <li key={r.id} className="list-item" style={{ cursor: 'pointer' }} onClick={async () => { await db.planner.put({ id: uid('p'), date, meal, recipeId: r.id, label: r.name, servings: r.servings }); onClose(); }}>
            <span className="grow">{r.favorite ? '♥ ' : ''}{r.name}</span>
          </li>
        ))}
      </ul>
      <div className="row" style={{ marginTop: 12 }}>
        <input className="input" style={{ flex: 1 }} placeholder="Ou un repas libre (ex. restes, restaurant)" value={free} onChange={(e) => setFree(e.target.value)} />
        <button className="btn" disabled={!free.trim()} onClick={async () => { await db.planner.put({ id: uid('p'), date, meal, label: free.trim(), servings: 1 }); onClose(); }}>Ajouter</button>
      </div>
    </Sheet>
  );
}

function ThemeSheet({ start, recipes, onClose, onDone }: { start: string; recipes: Recipe[]; onClose: () => void; onDone: (n: number) => void }) {
  const [id, setId] = useState<ThemeId>('quick');
  const { lookup } = useFoods();
  const preview = buildThemedWeek(id, recipes, start, lookup);
  return (
    <Sheet open onClose={onClose} title="Semaine thématique">
      <div className="chips" style={{ marginBottom: 12 }}>
        {THEMES.map((t) => <button key={t.id} className={`chip${id === t.id ? ' selected' : ''}`} onClick={() => setId(t.id)}>{t.label}</button>)}
      </div>
      <p className="muted">{THEMES.find((t) => t.id === id)!.description}</p>
      {preview.length === 0 ? <p className="notice warn">Pas assez de recettes correspondantes dans ton carnet pour ce thème.</p> : (
        <ul className="list">{preview.map((p) => <li key={p.id} className="list-item"><span className="grow">{new Date(p.date + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'long' })} · {MEAL_LABEL[p.meal]}</span><span>{p.label}</span></li>)}</ul>
      )}
      <button className="btn btn-primary" style={{ marginTop: 12 }} disabled={!preview.length} onClick={async () => { await db.planner.bulkPut(preview); onDone(preview.length); onClose(); }}>Ajouter ces repas au planning</button>
    </Sheet>
  );
}
