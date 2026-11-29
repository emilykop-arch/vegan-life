/**
 * Semaines thématiques : sélection déterministe de recettes du carnet.
 */
import type { PlannedMeal, Recipe } from '../../db/schema';
import type { FoodLookup } from '../../engine/compute';
import { dateRange } from '../../engine/averages';
import type { MealSlot } from '../../engine/types';

export type ThemeId = 'cheap' | 'quick' | 'discovery' | 'batch' | 'diversity';

export const THEMES: { id: ThemeId; label: string; description: string }[] = [
  { id: 'cheap', label: 'Économique', description: 'Des recettes notées « économiques » dans ton carnet.' },
  { id: 'quick', label: 'Rapide', description: 'Des recettes prêtes en 30 minutes ou moins.' },
  { id: 'discovery', label: 'Découvertes', description: 'Des recettes jamais planifiées, pour sortir de tes habitudes.' },
  { id: 'batch', label: 'Batch cooking', description: 'Des plats à préparer en grande quantité : chacun couvre deux dîners.' },
  { id: 'diversity', label: 'Diversité végétale', description: 'Une combinaison de recettes qui maximise le nombre d’aliments végétaux différents sur la semaine.' },
];

const time = (r: Recipe) => (r.prepMinutes ?? 0) + (r.cookMinutes ?? 0);
const isMain = (r: Recipe) => r.categories.some((c) => c === 'lunch' || c === 'dinner' || c === 'batch');

/** Mélange déterministe (graine = date de début), pour éviter de toujours proposer les mêmes recettes. */
function seededShuffle<T>(arr: T[], seed: string): T[] {
  let h = [...seed].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    h = (h * 1103515245 + 12345) >>> 0;
    const j = h % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Sélection gloutonne maximisant le nombre d'aliments distincts. */
export function pickForDiversity(recipes: Recipe[], count: number, lookup: FoodLookup): Recipe[] {
  const chosen: Recipe[] = [];
  const seen = new Set<string>();
  const pool = [...recipes];
  const key = (i: Recipe['ingredients'][number]) => (i.foodId ? lookup(i.foodId)?.name.split(',')[0].toLowerCase() ?? i.foodId : i.name.toLowerCase());
  while (chosen.length < count && pool.length) {
    let best = 0;
    let bestGain = -1;
    pool.forEach((r, idx) => {
      const gain = new Set(r.ingredients.map(key).filter((k) => !seen.has(k))).size;
      if (gain > bestGain) { bestGain = gain; best = idx; }
    });
    const [r] = pool.splice(best, 1);
    chosen.push(r);
    r.ingredients.forEach((i) => seen.add(key(i)));
  }
  return chosen;
}

export function buildThemedWeek(theme: ThemeId, recipes: Recipe[], start: string, lookup: FoodLookup, plannedRecipeIds: Set<string> = new Set()): PlannedMeal[] {
  const days = dateRange(start, 7);
  const mains = seededShuffle(recipes.filter(isMain), start);
  let pool: Recipe[];
  switch (theme) {
    case 'cheap': pool = mains.filter((r) => r.cost === 1); break;
    case 'quick': pool = mains.filter((r) => time(r) > 0 && time(r) <= 30); break;
    case 'discovery': pool = mains.filter((r) => !plannedRecipeIds.has(r.id) && !r.favorite); break;
    case 'batch': pool = mains.filter((r) => r.categories.includes('batch')); break;
    case 'diversity': pool = pickForDiversity(mains, 7, lookup); break;
  }
  const meals: PlannedMeal[] = [];
  const add = (date: string, meal: MealSlot, r: Recipe, note?: string) => meals.push({ id: `p${start}${meal}${date}${r.id}`.replace(/[^a-z0-9]/gi, ''), date, meal, recipeId: r.id, label: r.name, servings: r.servings, note });
  if (theme === 'batch') {
    pool.slice(0, 4).forEach((r, i) => {
      const d1 = days[i * 2];
      const d2 = days[i * 2 + 1];
      if (d1) add(d1, 'dinner', r);
      if (d2) add(d2, 'dinner', r, 'Restes du batch');
    });
    return meals;
  }
  pool.slice(0, 7).forEach((r, i) => add(days[i], 'dinner', r));
  return meals;
}
