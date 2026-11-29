import { describe, expect, it } from 'vitest';
import { SEED_RECIPES } from './seed';
import { loadCiqual } from './foods';
import { recipePerServing } from '../engine/recipe';

describe('recettes de démarrage', async () => {
  const idx = await loadCiqual();
  it('relient chaque ingrédient à un aliment CIQUAL existant', () => {
    for (const r of SEED_RECIPES)
      for (const i of r.ingredients) if (i.foodId) expect(idx.byId.has(i.foodId), `${r.name} → ${i.name} (${i.foodId})`).toBe(true);
  });
  it('ont des identifiants uniques et au moins une étape', () => {
    expect(new Set(SEED_RECIPES.map((r) => r.id)).size).toBe(SEED_RECIPES.length);
    for (const r of SEED_RECIPES) expect(r.steps.length).toBeGreaterThan(0);
  });
  it('permettent un calcul des protéines par portion', () => {
    const dahl = SEED_RECIPES.find((r) => r.id === 'seed-dahl')!;
    const t = recipePerServing(dahl, (id) => idx.byId.get(id));
    expect(t.protein.amount).toBeGreaterThan(5);
    expect(t.protein.coverage).not.toBe('none');
  });
});
