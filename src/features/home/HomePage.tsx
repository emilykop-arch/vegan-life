import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import type { PantryItem, PlannedMeal, Recipe, ShoppingItem } from '../../db/schema';
import { useProfile, useSetting } from '../../state/app';
import { LAST_BACKUP_KEY } from '../../db/backup';
import { Icon, RecipeCover } from '../../ui/components';
import { addDays, isoDate } from '../../engine/averages';
import { MEAL_LABEL } from '../../engine/types';
import { useDayTotals, useJournalRange } from '../nutritrack/journal';
import { DailyGauges } from '../nutritrack/DailyGauges';
import { HOME_GAUGE_NUTRIENTS } from '../../engine/gauges';
import { expiringSoon } from '../shopping/antiWaste';
import { checkRecipe } from '../assistant/assistantLogic';
import { ARTICLES } from '../../knowledge/articles';
import { RecipeCard, totalTime } from '../recipes/RecipesPage';

const TIPS = [
  'Un poivron, un kiwi ou quelques quartiers d’agrume dans le repas aident à absorber le fer des lentilles et des légumes verts.',
  'Faire tremper les légumineuses sèches une nuit, puis jeter l’eau, réduit leurs phytates et raccourcit la cuisson.',
  'Le thé et le café pris un peu à distance des repas limitent leur effet sur l’absorption du fer.',
  'Une boisson végétale enrichie en calcium s’agite avant de servir : le calcium a tendance à se déposer au fond.',
  'Une cuillère d’huile de colza ou quelques noix apportent de l’acide alpha-linolénique (oméga-3 végétal).',
  'Un filet d’huile sur les carottes ou la courge aide à absorber leurs caroténoïdes.',
  'Le tofu préparé avec du sulfate de calcium (indiqué sur l’étiquette) est une source de calcium bien absorbé.',
  'La vitamine B12 ne se trouve pas de façon fiable dans les végétaux non enrichis : une supplémentation est recommandée.',
];

const dayIndex = (iso: string) => Math.floor(new Date(iso + 'T12:00').getTime() / 86400000);

/** Onglet Safari sur iPhone/iPad (et non l'app installée sur l'écran d'accueil). */
function isIosSafariTab(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
  const standalone = window.matchMedia?.('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
  return ios && !standalone;
}

export function HomePage() {
  const inSafariTab = useMemo(isIosSafariTab, []);
  const [profile] = useProfile();
  const today = isoDate(new Date());
  const recipes = useLiveQuery(() => db.recipes.toArray(), [], [] as Recipe[]);
  const plan = useLiveQuery(() => db.planner.where('date').between(today, addDays(today, 2), true, true).toArray(), [today], [] as PlannedMeal[]);
  const pantry = useLiveQuery(() => db.pantry.toArray(), [], [] as PantryItem[]);
  const shopping = useLiveQuery(() => db.shopping.filter((s) => !s.checked).toArray(), [], [] as ShoppingItem[]);
  const planned = useLiveQuery(async () => new Set((await db.planner.toArray()).map((p) => p.recipeId).filter(Boolean) as string[]), [], new Set<string>());
  const { entries } = useJournalRange(today, today);
  const { totals } = useDayTotals(entries);
  const [pick, setPick] = useState<Recipe | null>(null);
  const [lastBackup] = useSetting<string | null>(LAST_BACKUP_KEY, null);
  const hasOwnData = recipes.some((r) => r.origin !== 'seed') || entries.length > 0;
  const backupDue = hasOwnData && (!lastBackup || Date.now() - new Date(lastBackup).getTime() > 30 * 86400000);

  const compatible = useMemo(() => recipes.filter((r) => checkRecipe(r, profile).conflicts.length === 0), [recipes, profile]);
  const favorites = compatible.filter((r) => r.favorite);
  const discovery = useMemo(() => {
    const pool = compatible.filter((r) => !r.favorite && !planned.has(r.id) && r.categories.some((c) => c !== 'sauce' && c !== 'base'));
    return pool.length ? pool[dayIndex(today) % pool.length] : undefined;
  }, [compatible, planned, today]);
  const urgent = expiringSoon(pantry, today);
  const tip = TIPS[dayIndex(today) % TIPS.length];
  const article = ARTICLES[dayIndex(today) % ARTICLES.length];
  const hour = new Date().getHours();
  const greeting = hour < 5 ? 'Bonsoir' : hour < 18 ? 'Bonjour' : 'Bonsoir';

  const whatToEat = () => {
    const mains = compatible.filter((r) => r.categories.some((c) => c === 'lunch' || c === 'dinner' || c === 'batch'));
    const quick = profile.cookTime === 'express' || profile.cookTime === 'short' ? mains.filter((r) => totalTime(r) > 0 && totalTime(r) <= 35) : mains;
    const pool = quick.length ? quick : mains;
    if (pool.length) setPick(pool[Math.floor(Math.random() * pool.length)]);
  };

  return (
    <div className="stack" style={{ gap: 20 }}>
      <section className="hero">
        <h1>{greeting}{profile.displayName ? ` ${profile.displayName}` : ''} 🌿</h1>
        <p className="muted" style={{ margin: '0 0 12px' }}>Que veux-tu cuisiner aujourd’hui ?</p>
        <div className="row">
          <button className="btn btn-primary" onClick={whatToEat} disabled={!compatible.length}><Icon name="pot" size={18} /> Qu’est-ce qu’on mange ?</button>
          <Link to="/assistant" className="btn"><Icon name="spark" size={18} /> Avec ce que j’ai</Link>
        </div>
        {pick && (
          <Link to={`/recettes/${pick.id}`} className="card card-link row" style={{ marginTop: 12, flexWrap: 'nowrap' }}>
            <div style={{ width: 64, flexShrink: 0 }}><RecipeCover name={pick.name} photo={pick.photo} categories={pick.categories} /></div>
            <div><strong>{pick.name}</strong><div className="muted" style={{ fontSize: '0.85rem' }}>{totalTime(pick) ? `${totalTime(pick)} min · ` : ''}{pick.servings} pers. · Touche pour voir la recette</div></div>
          </Link>
        )}
      </section>

      {inSafariTab && (
        <p className="notice warn" style={{ margin: 0 }} data-testid="safari-notice">
          Tu utilises Vegan Life dans un onglet Safari. Sur iPhone, Safari et l’app ajoutée à l’écran d’accueil gardent chacun leurs propres données : ce que tu notes ici n’apparaît pas dans l’app, et inversement. Utilise toujours l’icône de l’écran d’accueil (Partager › Sur l’écran d’accueil).
        </p>
      )}
      {backupDue && <p className="notice warn" style={{ margin: 0 }}>Tes données ne sont que sur cet appareil. <Link to="/profil">Exporter une sauvegarde</Link></p>}

      <div className="grid grid-4">
        {[
          { to: '/nutritrack?vue=journal', icon: 'plus', label: 'Noter un repas' },
          { to: '/recettes/nouvelle', icon: 'book', label: 'Nouvelle recette' },
          { to: '/planning', icon: 'calendar', label: 'Planning' },
          { to: '/courses', icon: 'cart', label: `Courses${shopping.length ? ` (${shopping.length})` : ''}` },
        ].map((s) => (
          <Link key={s.to} to={s.to} className="card card-link" style={{ textAlign: 'center', padding: 14 }}>
            <Icon name={s.icon} /><div style={{ fontSize: '0.88rem', marginTop: 4 }}>{s.label}</div>
          </Link>
        ))}
      </div>

      {plan.length > 0 && (
        <section>
          <div className="section-title"><h2>Prochains repas prévus</h2><Link to="/planning">Planning</Link></div>
          <ul className="list">
            {[...plan].sort((a, b) => a.date.localeCompare(b.date) || ['breakfast', 'lunch', 'dinner', 'snack'].indexOf(a.meal) - ['breakfast', 'lunch', 'dinner', 'snack'].indexOf(b.meal)).slice(0, 5).map((p) => (
              <li key={p.id} className="list-item">
                <span className="muted" style={{ minWidth: 110, textTransform: 'capitalize' }}>{p.date === today ? 'Aujourd’hui' : new Date(p.date + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'long' })} · {MEAL_LABEL[p.meal]}</span>
                {p.recipeId ? <Link to={`/recettes/${p.recipeId}`} className="grow">{p.label}</Link> : <span className="grow">{p.label}</span>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {urgent.length > 0 && (
        <section className="card">
          <div className="section-title"><h2>À utiliser prochainement</h2><Link to="/courses?vue=anti-gaspi">Anti-gaspi</Link></div>
          <div className="chips">{urgent.map((p) => <span key={p.id} className="chip chip-sun">{p.name}{p.bestBefore ? ` · ${new Date(p.bestBefore + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}` : ''}</span>)}</div>
          <Link to="/assistant?mode=restes" className="btn btn-sm" style={{ marginTop: 10 }}>Des idées pour les cuisiner</Link>
        </section>
      )}

      {favorites.length > 0 && (
        <section>
          <div className="section-title"><h2>Tes favoris</h2><Link to="/recettes?favoris=1">Tout voir</Link></div>
          <div className="grid grid-3">{favorites.slice(0, 3).map((r) => <RecipeCard key={r.id} r={r} />)}</div>
        </section>
      )}

      {discovery && (
        <section>
          <div className="section-title"><h2>À découvrir</h2><small className="muted">Jamais planifiée</small></div>
          <div className="grid grid-3"><RecipeCard r={discovery} /></div>
        </section>
      )}

      {profile.showNutritionSummary && (
        <section className="card">
          <div className="section-title"><h2>Aujourd’hui dans ton journal</h2><Link to="/nutritrack?vue=journal">Journal</Link></div>
          {entries.length === 0 || !totals ? <p className="muted" style={{ margin: 0 }}>Rien de noté pour l’instant. Le journal est facultatif.</p> : (
            <>
              <p className="muted" style={{ fontSize: '0.88rem', marginTop: 0 }}>{entries.length} élément{entries.length > 1 ? 's' : ''} noté{entries.length > 1 ? 's' : ''}. Estimations à titre informatif.</p>
              <DailyGauges totals={totals} profile={profile} nutrients={HOME_GAUGE_NUTRIENTS} compact />
            </>
          )}
          <small className="muted">Ces jauges peuvent être masquées dans Profil. Le détail est dans le journal.</small>
        </section>
      )}

      <div className="grid grid-2">
        <section className="card">
          <h2 style={{ marginTop: 0 }}>Astuce du jour</h2>
          <p style={{ margin: 0 }}>{tip}</p>
        </section>
        <Link to={`/apprendre/${article.id}`} className="card card-link">
          <h2 style={{ marginTop: 0 }}>À lire</h2>
          <strong>{article.title}</strong>
          <p className="muted" style={{ fontSize: '0.88rem', margin: '6px 0 0' }}>{article.summary}</p>
        </Link>
      </div>
    </div>
  );
}
