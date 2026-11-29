import type { PantryItem, Recipe } from '../../db/schema';
import { normalize } from '../../data/foods';
import { addDays } from '../../engine/averages';

/** Produits à utiliser prochainement : date limite dans les `days` jours (ou dépassée), triés par urgence. */
export function expiringSoon(pantry: PantryItem[], today: string, days = 3): PantryItem[] {
  const limit = addDays(today, days);
  return pantry.filter((p) => p.bestBefore && p.bestBefore <= limit).sort((a, b) => a.bestBefore!.localeCompare(b.bestBefore!));
}

const words = (s: string) => normalize(s).split(' ').filter((w) => w.length > 2).map((w) => w.replace(/s$/, ''));

export function recipeUses(recipe: Recipe, item: Pick<PantryItem, 'name' | 'foodId'>): boolean {
  if (item.foodId && recipe.ingredients.some((i) => i.foodId === item.foodId)) return true;
  const target = words(item.name)[0];
  if (!target) return false;
  return recipe.ingredients.some((i) => words(i.name).includes(target));
}

/** Recettes classées par nombre d'ingrédients disponibles utilisés (prioritairement ceux à consommer vite). */
export function recipesForPantry(recipes: Recipe[], pantry: Pick<PantryItem, 'name' | 'foodId'>[], priority: Pick<PantryItem, 'name' | 'foodId'>[] = []): { recipe: Recipe; uses: string[]; urgent: string[]; missing: number }[] {
  return recipes
    .map((recipe) => {
      const uses = pantry.filter((p) => recipeUses(recipe, p)).map((p) => p.name);
      const urgent = priority.filter((p) => recipeUses(recipe, p)).map((p) => p.name);
      const required = recipe.ingredients.filter((i) => !i.optional && !/\b(sel|poivre|eau)\b/i.test(i.name));
      const missing = required.filter((i) => !pantry.some((p) => (p.foodId && p.foodId === i.foodId) || words(i.name).includes(words(p.name)[0] ?? '§'))).length;
      return { recipe, uses, urgent, missing };
    })
    .filter((x) => x.uses.length > 0)
    .sort((a, b) => b.urgent.length - a.urgent.length || b.uses.length - a.uses.length || a.missing - b.missing);
}
