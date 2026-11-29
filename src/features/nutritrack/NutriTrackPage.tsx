import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { db } from '../../db/db';
import type { JournalEntry } from '../../db/schema';
import { useFoods, useProfile } from '../../state/app';
import { CoverageNote, Empty, Icon, InsightCard, NutrientValue, formatAmount } from '../../ui/components';
import { addDays, averageOver, isoDate } from '../../engine/averages';
import { MEAL_LABEL, type MealSlot } from '../../engine/types';
import { NUTRIENTS, type NutrientId } from '../../engine/nutrients';
import { formatQuantity, PORTION_LABEL } from '../../engine/units';
import { analyzeMeal, type MealFood } from '../../engine/analysis';
import { primaryReference, REF_KIND_LABEL } from '../../references/referenceValues';
import { AddToJournalSheet } from './AddToJournalSheet';
import { useDayTotals, useJournalRange, entriesToItems, useRecipesMap } from './journal';
import type { RefFood } from '../../data/foods';

export const VIEWS = [
  { id: 'journal', label: 'Journal' },
  { id: 'proteines', label: 'Protéines et fibres', nutrients: ['protein', 'fiber', 'carbs', 'sugars', 'fat'] as NutrientId[] },
  { id: 'mineraux', label: 'Minéraux', nutrients: ['iron', 'calcium', 'magnesium', 'zinc', 'iodine', 'selenium', 'potassium', 'phosphorus', 'copper', 'manganese'] as NutrientId[] },
  { id: 'vitamines', label: 'Vitamines', nutrients: ['b12', 'vitD', 'vitC', 'vitA', 'vitE', 'vitK1', 'b1', 'b2', 'b3', 'b5', 'b6', 'b9'] as NutrientId[] },
  { id: 'acides-gras', label: 'Acides gras', nutrients: ['ala', 'epa', 'dha', 'la', 'aa', 'sfa', 'mufa', 'pufa'] as NutrientId[] },
];

export function NutriTrackPage() {
  const [params, setParams] = useSearchParams();
  const view = params.get('vue') ?? 'journal';
  const current = VIEWS.find((v) => v.id === view) ?? VIEWS[0];
  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Nutri Track</h1>
          <p>Comprendre la diversité de tes apports : des nutriments et leurs sources, sans objectif ni comptage.</p>
        </div>
        <Link to="/apprendre" className="btn"><Icon name="info" size={18} /> Biodisponibilité</Link>
      </div>
      <div className="tabs" role="tablist">
        {VIEWS.map((v) => (
          <button key={v.id} role="tab" aria-selected={v.id === current.id} className={v.id === current.id ? 'active' : ''} onClick={() => setParams({ vue: v.id }, { replace: true })}>
            {v.label}
          </button>
        ))}
      </div>
      {current.id === 'journal' ? <JournalView /> : <OverviewView nutrients={current.nutrients!} />}
    </div>
  );
}

function JournalView() {
  const [date, setDate] = useState(isoDate(new Date()));
  const [adding, setAdding] = useState<{ meal?: MealSlot } | null>(null);
  const [editing, setEditing] = useState<JournalEntry | null>(null);
  const { entries } = useJournalRange(date, date);
  const { totals } = useDayTotals(entries);
  const recipes = useRecipesMap();
  const { lookup, foods } = useFoods();
  const [profile] = useProfile();
  const today = isoDate(new Date());

  const byMeal = useMemo(() => {
    const m = new Map<MealSlot, JournalEntry[]>();
    for (const e of [...entries].sort((a, b) => a.createdAt.localeCompare(b.createdAt))) m.set(e.meal, [...(m.get(e.meal) ?? []), e]);
    return m;
  }, [entries]);

  const avoid = [...profile.disliked, ...profile.allergies, ...profile.avoid];
  const suggestionPool = useMemo(() => {
    const preferred = ['Kiwi', 'Poivron rouge, cru', 'Orange, chair', 'Brocoli, cru', 'Persil, frais', 'Fraise, crue', 'Citron, chair'];
    return preferred.map((p) => foods.find((f) => f.name.startsWith(p))).filter(Boolean) as RefFood[];
  }, [foods]);

  const label = date === today ? 'Aujourd’hui' : date === addDays(today, -1) ? 'Hier' : new Date(date + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <div className="stack">
      <div className="row-between">
        <div className="row">
          <button className="icon-btn" onClick={() => setDate(addDays(date, -1))} aria-label="Jour précédent"><Icon name="arrowLeft" size={18} /></button>
          <strong style={{ minWidth: 150, textAlign: 'center', textTransform: 'capitalize' }}>{label}</strong>
          <button className="icon-btn" onClick={() => setDate(addDays(date, 1))} aria-label="Jour suivant" style={{ transform: 'scaleX(-1)' }}><Icon name="arrowLeft" size={18} /></button>
        </div>
        <button className="btn btn-primary" onClick={() => setAdding({})}><Icon name="plus" size={18} /> Ajouter</button>
      </div>
      <p className="muted" style={{ fontSize: '0.88rem', margin: 0 }}>Le journal est facultatif : note ce que tu veux, avec ou sans quantité. Un jour non renseigné n’est pas compté dans les moyennes.</p>

      {entries.length === 0 && <div className="card"><Empty emoji="🥗" title="Rien de noté pour ce jour">Ajoute un aliment ou une recette pour voir les nutriments apportés et les associations du repas.</Empty></div>}

      {(Object.keys(MEAL_LABEL) as MealSlot[]).filter((m) => byMeal.has(m)).map((meal) => {
        const list = byMeal.get(meal)!;
        const items = entriesToItems(list, recipes);
        const mealFoods: MealFood[] = items.map((i) => (i.foodId ? lookup(i.foodId) : undefined)).filter(Boolean).map((food) => ({ food: food! }));
        const insights = analyzeMeal(mealFoods, { suggestionPool, avoid });
        return (
          <section key={meal} className="card">
            <div className="row-between">
              <h2 style={{ margin: 0 }}>{MEAL_LABEL[meal]}</h2>
              <button className="btn btn-sm" onClick={() => setAdding({ meal })}><Icon name="plus" size={16} /> Ajouter</button>
            </div>
            <ul className="list">
              {list.map((e) => (
                <li key={e.id} className="list-item">
                  <div className="grow">
                    <div>{e.label}</div>
                    <small className="muted">
                      {e.kind === 'recipe' ? `Recette · ${e.servings ?? 1} part${(e.servings ?? 1) > 1 ? 's' : ''}` : e.quantity ? formatQuantity(e.quantity) : e.portion ? `${PORTION_LABEL[e.portion]} (estimation)` : 'Sans quantité'}
                    </small>
                  </div>
                  <button className="icon-btn" onClick={() => setEditing(e)} aria-label={`Modifier ${e.label}`}><Icon name="edit" size={16} /></button>
                  <button className="icon-btn" onClick={() => db.journal.delete(e.id)} aria-label={`Supprimer ${e.label}`}><Icon name="trash" size={16} /></button>
                </li>
              ))}
            </ul>
            {insights.length > 0 && (
              <details style={{ marginTop: 8 }} open={insights.some((i) => i.kind !== 'info')}>
                <summary style={{ cursor: 'pointer', fontWeight: 500 }}>Associations du repas ({insights.length})</summary>
                <div className="stack" style={{ marginTop: 10 }}>
                  {insights.map((i) => <InsightCard key={i.id} insight={i} />)}
                </div>
              </details>
            )}
          </section>
        );
      })}

      {totals && entries.length > 0 && (
        <section className="card">
          <h2>Nutriments notés ce jour</h2>
          <p className="muted" style={{ fontSize: '0.88rem' }}>Estimations à partir de la table CIQUAL. Une seule journée ne dit pas grand-chose : les vues par nutriment montrent les moyennes sur plusieurs jours.</p>
          {(['protein', 'fiber', 'iron', 'calcium', 'zinc', 'vitC', 'b9', 'ala', 'iodine', 'b12'] as NutrientId[]).map((id) => (
            <Link key={id} to={`/nutritrack/${id}`} className="nutrient-row" style={{ gridTemplateColumns: '1fr auto' }}>
              <div>
                <div>{NUTRIENTS[id].label}</div>
                <CoverageNote total={totals[id]} />
              </div>
              <span className="value"><NutrientValue total={totals[id]} /></span>
            </Link>
          ))}
        </section>
      )}

      {adding && <AddToJournalSheet onClose={() => setAdding(null)} date={date} meal={adding.meal} />}
      {editing && <AddToJournalSheet onClose={() => setEditing(null)} editing={editing} />}
    </div>
  );
}

function OverviewView({ nutrients }: { nutrients: NutrientId[] }) {
  const [period, setPeriod] = useState<7 | 30 | 90>(7);
  const today = isoDate(new Date());
  const from = addDays(today, -(period - 1));
  const { days, ready } = useJournalRange(from, today);
  const [profile] = useProfile();
  const ctx = { sex: profile.referenceSex, ageBand: profile.ageBand, ironProfile: profile.ironProfile };
  const loggedDays = days.filter((d) => d.entryCount > 0).length;

  return (
    <div className="stack">
      <div className="row-between">
        <div className="tabs" style={{ marginBottom: 0 }}>
          {([7, 30, 90] as const).map((p) => (
            <button key={p} className={period === p ? 'active' : ''} onClick={() => setPeriod(p)}>{p} jours</button>
          ))}
        </div>
        <small className="muted">{loggedDays} jour{loggedDays > 1 ? 's' : ''} renseigné{loggedDays > 1 ? 's' : ''} sur {period}</small>
      </div>
      {ready && loggedDays === 0 ? (
        <div className="card"><Empty emoji="📒" title="Pas encore de journal sur cette période">Les moyennes apparaîtront dès que tu auras noté quelques repas.</Empty></div>
      ) : (
        <section className="card">
          <p className="muted" style={{ fontSize: '0.88rem' }}>Moyenne quotidienne sur les jours renseignés. Le repère indique la référence nutritionnelle de la population (Anses, EFSA) : ce n’est pas un objectif à atteindre chaque jour.</p>
          {nutrients.map((id) => {
            const avg = averageOver(days, id);
            const ref = primaryReference(id, ctx);
            const pct = ref ? Math.min(100, (avg.average / ref.value) * 100) : null;
            return (
              <Link key={id} to={`/nutritrack/${id}`} className="nutrient-row">
                <div>
                  <div>{NUTRIENTS[id].label}</div>
                  <small className="muted">{avg.coverage === 'partial' ? 'données partielles' : avg.coverage === 'none' ? 'pas de donnée quantifiée' : `${avg.daysUsed} j`}</small>
                </div>
                <div>
                  {pct !== null ? (
                    <div className="bar" title={`Référence : ${ref!.value} ${ref!.unit}`}>
                      <span style={{ width: `${pct}%` }} />
                    </div>
                  ) : (
                    <small className="muted">{id === 'zinc' ? 'Référence selon l’apport en phytates' : id === 'protein' ? 'Référence exprimée par kg' : 'Pas de repère chiffré'}</small>
                  )}
                  {ref && <small className="muted">Repère : {ref.value.toLocaleString('fr-FR')} {ref.unit} ({REF_KIND_LABEL[ref.kind].split(' (')[1]?.replace(')', '')})</small>}
                </div>
                <span className="value">{avg.coverage === 'none' ? '—' : `≈ ${formatAmount(avg.average, id)}`}</span>
              </Link>
            );
          })}
        </section>
      )}
    </div>
  );
}
