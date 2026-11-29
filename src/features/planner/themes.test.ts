import { describe, expect, it } from 'vitest';
import { buildThemedWeek, pickForDiversity } from './themes';
import type { Recipe } from '../../db/schema';

const r = (id: string, o: Partial<Recipe>): Recipe => ({ id, name: id, servings: 2, ingredients: [], steps: [], categories: ['dinner'], tags: [], favorite: false, origin: 'user', createdAt: '', updatedAt: '', ...o });
const lookup = () => undefined;

describe('semaines thématiques', () => {
  const recipes = [
    r('cheap-quick', { cost: 1, prepMinutes: 10, cookMinutes: 10 }),
    r('cheap-slow', { cost: 1, prepMinutes: 20, cookMinutes: 60, categories: ['dinner', 'batch'] }),
    r('pricey', { cost: 3, prepMinutes: 5 }),
    r('dessert', { cost: 1, categories: ['dessert'] }),
  ];
  it('filtre selon le thème et ignore les desserts', () => {
    expect(buildThemedWeek('cheap', recipes, '2026-11-23', lookup).map((m) => m.recipeId).sort()).toEqual(['cheap-quick', 'cheap-slow']);
    expect(buildThemedWeek('quick', recipes, '2026-11-23', lookup).map((m) => m.recipeId).sort()).toEqual(['cheap-quick', 'pricey']);
  });
  it('fait couvrir deux dîners à chaque plat en batch cooking', () => {
    const w = buildThemedWeek('batch', recipes, '2026-11-23', lookup);
    expect(w.map((m) => [m.date, m.recipeId])).toEqual([['2026-11-23', 'cheap-slow'], ['2026-11-24', 'cheap-slow']]);
    expect(w[1].note).toBe('Restes du batch');
  });
  it('propose des recettes jamais planifiées en mode découverte', () => {
    const w = buildThemedWeek('discovery', recipes, '2026-11-23', lookup, new Set(['cheap-quick', 'pricey']));
    expect(w.map((m) => m.recipeId)).toEqual(['cheap-slow']);
  });
  it('est déterministe pour une même semaine', () => {
    expect(buildThemedWeek('quick', recipes, '2026-11-23', lookup)).toEqual(buildThemedWeek('quick', recipes, '2026-11-23', lookup));
  });
  it('maximise la diversité des ingrédients', () => {
    const ing = (...names: string[]) => names.map((name) => ({ name }));
    const res = pickForDiversity([r('a', { ingredients: ing('riz', 'tofu') }), r('b', { ingredients: ing('riz', 'tofu', 'brocoli') }), r('c', { ingredients: ing('lentille', 'carotte') })], 2, lookup);
    expect(res.map((x) => x.id)).toEqual(['b', 'c']);
  });
});
