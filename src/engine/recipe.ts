/**
 * Calculs liés aux recettes : apports par portion, mise à l'échelle,
 * transformation en éléments de journal.
 */
import type { IntakeItem, MealSlot, Quantity } from './types';
import { computeItems, scaleTotals, type FoodLookup, type PortionOverrides, type Totals } from './compute';

export interface RecipeIngredient {
  /** Texte saisi par l'utilisateur, ex. « 200 g de lentilles corail ». */
  name: string;
  foodId?: string;
  quantity?: Quantity;
  note?: string;
  optional?: boolean;
}

export interface RecipeLike {
  id: string;
  name: string;
  servings: number;
  ingredients: RecipeIngredient[];
}

export function recipeItems(recipe: RecipeLike, servingsEaten = 1, meal?: MealSlot): IntakeItem[] {
  const servings = recipe.servings > 0 ? recipe.servings : 1;
  const factor = servingsEaten / servings;
  return recipe.ingredients
    .filter((ing) => !ing.optional)
    .map((ing) => ({
      foodId: ing.foodId,
      label: ing.name,
      quantity: ing.quantity ? { amount: ing.quantity.amount * factor, unit: ing.quantity.unit } : undefined,
      meal,
      fromRecipeId: recipe.id,
    }));
}

/** Apports d'une portion de recette. */
export function recipePerServing(recipe: RecipeLike, lookup: FoodLookup, overrides?: PortionOverrides): Totals {
  return computeItems(recipeItems(recipe, 1), lookup, overrides);
}

/** Apports de la recette entière. */
export function recipeWhole(recipe: RecipeLike, lookup: FoodLookup, overrides?: PortionOverrides): Totals {
  const perServing = recipePerServing(recipe, lookup, overrides);
  return scaleTotals(perServing, recipe.servings > 0 ? recipe.servings : 1);
}

/** Proportion des ingrédients reliés à un aliment ET quantifiés (indicateur de fiabilité). */
export function recipeDataQuality(recipe: RecipeLike): { linked: number; quantified: number; total: number } {
  const req = recipe.ingredients.filter((i) => !i.optional);
  return {
    total: req.length,
    linked: req.filter((i) => i.foodId).length,
    quantified: req.filter((i) => i.foodId && i.quantity).length,
  };
}

/** Met à l'échelle une recette pour un autre nombre de personnes (quantités seulement). */
export function scaleRecipe<T extends RecipeLike>(recipe: T, servings: number): T {
  const f = servings / (recipe.servings > 0 ? recipe.servings : 1);
  return {
    ...recipe,
    servings,
    ingredients: recipe.ingredients.map((i) => (i.quantity ? { ...i, quantity: { ...i.quantity, amount: Math.round(i.quantity.amount * f * 100) / 100 } } : i)),
  };
}
