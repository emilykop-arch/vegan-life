import { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import type { JournalEntry, Recipe } from '../../db/schema';
import { useFoods } from '../../state/app';
import { computeTotals, resolveItems, type Totals } from '../../engine/compute';
import { recipeItems } from '../../engine/recipe';
import type { IntakeItem } from '../../engine/types';
import type { DayTotals } from '../../engine/averages';

/** Transforme des entrées de journal en éléments calculables (les recettes sont développées en ingrédients). */
export function entriesToItems(entries: JournalEntry[], recipes: Map<string, Recipe>): IntakeItem[] {
  const items: IntakeItem[] = [];
  for (const e of entries) {
    if (e.kind === 'recipe') {
      const r = e.recipeId ? recipes.get(e.recipeId) : undefined;
      if (r) items.push(...recipeItems(r, e.servings ?? 1, e.meal));
      else items.push({ label: `${e.label} (recette supprimée)`, meal: e.meal });
    } else {
      items.push({ foodId: e.foodId, label: e.label, quantity: e.quantity, portion: e.portion, meal: e.meal });
    }
  }
  return items;
}

export function useRecipesMap() {
  const recipes = useLiveQuery(() => db.recipes.toArray(), [], [] as Recipe[]);
  return useMemo(() => new Map(recipes.map((r) => [r.id, r])), [recipes]);
}

export function useJournalRange(from: string, to: string) {
  const entries = useLiveQuery(() => db.journal.where('date').between(from, to, true, true).toArray(), [from, to], [] as JournalEntry[]);
  const recipes = useRecipesMap();
  const { lookup, overrides, ready } = useFoods();
  const days = useMemo<DayTotals[]>(() => {
    if (!ready) return [];
    const byDate = new Map<string, JournalEntry[]>();
    for (const e of entries) byDate.set(e.date, [...(byDate.get(e.date) ?? []), e]);
    return [...byDate.entries()].map(([date, list]) => ({
      date,
      entryCount: list.length,
      totals: computeTotals(resolveItems(entriesToItems(list, recipes), lookup, overrides)),
    }));
  }, [entries, recipes, lookup, overrides, ready]);
  return { entries, days, recipes, ready };
}

export function useDayTotals(entries: JournalEntry[]): { totals: Totals | null; items: IntakeItem[] } {
  const recipes = useRecipesMap();
  const { lookup, overrides, ready } = useFoods();
  return useMemo(() => {
    const items = entriesToItems(entries, recipes);
    return { items, totals: ready ? computeTotals(resolveItems(items, lookup, overrides)) : null };
  }, [entries, recipes, lookup, overrides, ready]);
}
