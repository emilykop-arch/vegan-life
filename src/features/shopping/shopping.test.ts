import { describe, expect, it } from 'vitest';
import { aggregate, aisleFor, deductPantry } from './shoppingLogic';
import { estimateRecipeCost, formatUnitPrice, spendingByMonth, unitPrice } from '../budget/costLogic';
import type { FoodComposition } from '../../engine/types';
import type { PantryItem, PriceRecord } from '../../db/schema';

const foods: Record<string, FoodComposition> = {
  'c:lentil': { id: 'c:lentil', name: 'Lentille corail, sèche', source: 'ciqual', subgroup: 'légumineuses', n: {} },
  'c:coco': { id: 'c:coco', name: 'Lait de coco', source: 'ciqual', subgroup: 'aides culinaires', n: {} },
};
const lookup = (id: string) => foods[id];

describe('liste de courses', () => {
  it('regroupe et additionne les ingrédients identiques', () => {
    const res = aggregate(
      [
        { name: 'lentilles', foodId: 'c:lentil', quantity: { amount: 250, unit: 'g' } },
        { name: 'lentilles corail', foodId: 'c:lentil', quantity: { amount: 1, unit: 'kg' } },
        { name: 'Sel' },
        { name: 'sel', quantity: { amount: 1, unit: 'tsp' } },
      ],
      lookup,
    );
    const lentil = res.find((r) => r.foodId === 'c:lentil')!;
    expect(lentil.quantities).toEqual([{ amount: 1.25, unit: 'kg' }]);
    expect(lentil.aisle).toBe('Légumineuses et céréales');
    const salt = res.find((r) => r.key === 'name:sel')!;
    expect(salt.unquantified).toBe(true);
    expect(salt.quantities).toEqual([{ amount: 5, unit: 'ml' }]);
  });
  it('n’additionne pas des unités incompatibles', () => {
    const res = aggregate([{ name: 'Oignon', quantity: { amount: 2, unit: 'piece' } }, { name: 'oignon', quantity: { amount: 100, unit: 'g' } }], lookup);
    expect(res).toHaveLength(1);
    expect(res[0].quantities).toEqual(expect.arrayContaining([{ amount: 100, unit: 'g' }, { amount: 2, unit: 'piece' }]));
    expect(res[0].quantities).toHaveLength(2);
  });
  it('déduit les stocks disponibles', () => {
    const needed = aggregate([{ name: 'lentilles', foodId: 'c:lentil', quantity: { amount: 500, unit: 'g' } }, { name: 'Lait de coco', foodId: 'c:coco', quantity: { amount: 200, unit: 'ml' } }], lookup);
    const pantry: PantryItem[] = [
      { id: 'p1', name: 'Lentilles', foodId: 'c:lentil', location: 'pantry', quantity: { amount: 300, unit: 'g' }, createdAt: '' },
      { id: 'p2', name: 'Lait de coco', foodId: 'c:coco', location: 'pantry', quantity: { amount: 40, unit: 'cl' }, createdAt: '' },
    ];
    const { toBuy, covered } = deductPantry(needed, pantry);
    expect(toBuy).toHaveLength(1);
    expect(toBuy[0].quantities).toEqual([{ amount: 200, unit: 'g' }]);
    expect(covered.map((c) => c.foodId)).toEqual(['c:coco']);
  });
  it('laisse à acheter un produit en stock sans quantité connue', () => {
    const needed = aggregate([{ name: 'riz', quantity: { amount: 200, unit: 'g' } }], lookup);
    const { toBuy } = deductPantry(needed, [{ id: 'p', name: 'Riz', location: 'pantry', approxLevel: 'low', createdAt: '' }]);
    expect(toBuy).toHaveLength(1);
  });
  it('classe par rayon', () => {
    expect(aisleFor('fruits')).toBe('Fruits et légumes');
    expect(aisleFor('herbes', 'Persil, frais')).toBe('Fruits et légumes');
    expect(aisleFor(undefined, 'Petits pois surgelés')).toBe('Surgelés');
  });
});

describe('budget', () => {
  const prices: PriceRecord[] = [
    { id: '1', productName: 'Lentilles corail', foodId: 'c:lentil', price: 3, quantity: { amount: 1, unit: 'kg' }, date: '2026-10-01' },
    { id: '2', productName: 'Lentilles corail', foodId: 'c:lentil', price: 2.5, quantity: { amount: 500, unit: 'g' }, date: '2026-11-01' },
    { id: '3', productName: 'Lait de coco', foodId: 'c:coco', price: 1.2, quantity: { amount: 40, unit: 'cl' }, date: '2026-11-01' },
  ];
  it('calcule le prix unitaire', () => {
    expect(unitPrice(prices[0])).toEqual({ perUnit: 0.003, base: 'g' });
    expect(formatUnitPrice(prices[2])).toBe('3.00 €/L');
    expect(unitPrice({ price: 1, quantity: undefined })).toBeNull();
  });
  it('estime le coût d’une recette avec le prix le plus récent', () => {
    const cost = estimateRecipeCost(
      { id: 'r', name: 'r', servings: 2, ingredients: [{ name: 'lentilles', foodId: 'c:lentil', quantity: { amount: 200, unit: 'g' } }, { name: 'coco', foodId: 'c:coco', quantity: { amount: 20, unit: 'cl' } }, { name: 'sel' }] },
      prices,
    );
    expect(cost).toEqual({ total: 1.6, priced: 2, count: 3 });
  });
  it('totalise les dépenses par mois', () => {
    expect(spendingByMonth([{ id: 'a', date: '2026-11-03', amount: 20.5 }, { id: 'b', date: '2026-11-20', amount: 10 }, { id: 'c', date: '2026-10-02', amount: 5 }])).toEqual([
      { month: '2026-11', total: 30.5 },
      { month: '2026-10', total: 5 },
    ]);
  });
});

import { expiringSoon, recipesForPantry } from './antiWaste';
import type { Recipe } from '../../db/schema';

describe('anti-gaspillage', () => {
  const pantry: PantryItem[] = [
    { id: '1', name: 'Épinards', location: 'fridge', bestBefore: '2026-11-29', createdAt: '' },
    { id: '2', name: 'Tofu', foodId: 'c:tofu', location: 'fridge', bestBefore: '2026-12-10', createdAt: '' },
    { id: '3', name: 'Riz', location: 'pantry', createdAt: '' },
    { id: '4', name: 'Champignons', location: 'fridge', bestBefore: '2026-11-27', createdAt: '' },
  ];
  it('repère les produits à utiliser prochainement, dates dépassées comprises', () => {
    expect(expiringSoon(pantry, '2026-11-28').map((p) => p.name)).toEqual(['Champignons', 'Épinards']);
  });
  it('propose les recettes utilisant d’abord les produits urgents', () => {
    const r = (id: string, ings: string[], foodIds: (string | undefined)[] = []): Recipe => ({ id, name: id, servings: 2, ingredients: ings.map((name, i) => ({ name, foodId: foodIds[i] })), steps: [], categories: [], tags: [], favorite: false, origin: 'user', createdAt: '', updatedAt: '' });
    const recipes = [r('a', ['Tofu ferme', 'Riz basmati'], ['c:tofu']), r('b', ['Épinards frais', 'Pâtes']), r('c', ['Carottes'])];
    const res = recipesForPantry(recipes, pantry, expiringSoon(pantry, '2026-11-28'));
    expect(res.map((x) => x.recipe.id)).toEqual(['b', 'a']);
    expect(res[1].uses).toEqual(['Tofu', 'Riz']);
  });
});
