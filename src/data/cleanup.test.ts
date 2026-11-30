import { describe, expect, it, beforeEach, vi } from 'vitest';

describe('retrait des recettes de démarrage', () => {
  beforeEach(() => vi.resetModules());
  it('supprime les recettes de démarrage non modifiées et garde les autres', async () => {
    const { db } = await import('../db/db');
    const { removeSeedRecipes } = await import('./cleanup');
    const base = { servings: 2, ingredients: [], steps: [], categories: [], tags: [], favorite: false, createdAt: '', updatedAt: '' };
    await db.recipes.bulkPut([
      { ...base, id: 'seed-dahl', name: 'Dahl', origin: 'seed' },
      { ...base, id: 'seed-chili', name: 'Chili modifié', origin: 'user' },
      { ...base, id: 'r1', name: 'Ma recette', origin: 'user' },
    ]);
    await db.collections.put({ id: 'c', name: 'Soirs', recipeIds: ['seed-dahl', 'r1'], createdAt: '' });
    await db.planner.put({ id: 'p', date: '2026-12-01', meal: 'dinner', recipeId: 'seed-dahl', label: 'Dahl', servings: 2 });
    expect(await removeSeedRecipes()).toBe(1);
    expect((await db.recipes.toArray()).map((r) => r.id).sort()).toEqual(['r1', 'seed-chili']);
    expect((await db.collections.get('c'))!.recipeIds).toEqual(['r1']);
    expect(await db.planner.get('p')).toMatchObject({ label: 'Dahl' });
    expect((await db.planner.get('p'))!.recipeId).toBeUndefined();
    expect(await removeSeedRecipes()).toBe(0);
  });
});
