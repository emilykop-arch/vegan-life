import { describe, expect, it } from 'vitest';
import { parseCiqualValue, decodeValue, encodeValue } from './values';
import { toGrams, portionGrams, portionClass } from './units';
import { computeItems, computeTotals, resolveItems, byMeal, topSources, scaleTotals } from './compute';
import { averageOver, weeklyAverages, weekStart, addDays, type DayTotals } from './averages';
import { recipeItems, recipePerServing, recipeWhole, recipeDataQuality, scaleRecipe, type RecipeLike } from './recipe';
import type { FoodComposition, IntakeItem } from './types';

// Aliments de test : valeurs FICTIVES, choisies pour vérifier l'arithmétique.
const lentils: FoodComposition = { id: 't:lentil', name: 'Lentille test', source: 'custom', subgroup: 'légumineuses', n: { iron: 3, protein: 9, vitC: 't', b12: '<0.1' } };
const kiwi: FoodComposition = { id: 't:kiwi', name: 'Kiwi test', source: 'custom', subgroup: 'fruits', n: { vitC: 80, iron: 0.3 }, pieceGrams: 75 };
const soyDrink: FoodComposition = { id: 't:soy', name: 'Boisson soja test', source: 'custom', subgroup: 'boissons sans alcool', n: { calcium: 120, protein: 3 } };
const oil: FoodComposition = { id: 't:oil', name: 'Huile test', source: 'custom', subgroup: 'huiles et graisses végétales', n: { ala: 9 }, densityGPerMl: 0.92 };
const flour: FoodComposition = { id: 't:flour', name: 'Farine test', source: 'custom', subgroup: 'farines', n: { iron: 1 } };
const db = new Map([lentils, kiwi, soyDrink, oil, flour].map((f) => [f.id, f]));
const lookup = (id: string) => db.get(id);

describe('valeurs CIQUAL', () => {
  it('interprète nombres à virgule, traces, inférieur à, manquant', () => {
    expect(parseCiqualValue('12,5')).toEqual({ kind: 'value', v: 12.5 });
    expect(parseCiqualValue('traces')).toEqual({ kind: 'trace' });
    expect(parseCiqualValue('< 0,2')).toEqual({ kind: 'lt', limit: 0.2 });
    expect(parseCiqualValue('-')).toEqual({ kind: 'missing' });
    expect(parseCiqualValue('')).toEqual({ kind: 'missing' });
    expect(parseCiqualValue('abc')).toEqual({ kind: 'missing' });
  });
  it('encode et décode sans perte', () => {
    for (const raw of ['3,4', 'traces', '< 0,05', '-']) {
      const v = parseCiqualValue(raw);
      expect(decodeValue(encodeValue(v))).toEqual(v);
    }
  });
  it('refuse les valeurs négatives', () => {
    expect(decodeValue(-1)).toEqual({ kind: 'missing' });
  });
});

describe('conversions d’unités', () => {
  it('convertit les masses exactement', () => {
    expect(toGrams({ amount: 1.5, unit: 'kg' }, lentils)).toEqual({ ok: true, grams: 1500, approximate: false, method: 'mass' });
    expect(toGrams({ amount: 500, unit: 'mg' }, lentils)).toMatchObject({ ok: true, grams: 0.5 });
  });
  it('utilise la masse volumique connue', () => {
    expect(toGrams({ amount: 100, unit: 'ml' }, oil)).toMatchObject({ ok: true, grams: 92, approximate: false, method: 'density' });
    expect(toGrams({ amount: 1, unit: 'tbsp' }, oil)).toMatchObject({ ok: true, grams: 15 * 0.92, approximate: true });
  });
  it('suppose 1 g/mL pour les boissons et le signale', () => {
    expect(toGrams({ amount: 25, unit: 'cl' }, soyDrink)).toEqual({ ok: true, grams: 250, approximate: true, method: 'assumed-density' });
  });
  it('refuse de convertir un volume de solide sans masse volumique', () => {
    expect(toGrams({ amount: 1, unit: 'cup' }, flour)).toEqual({ ok: false, reason: 'no-density' });
  });
  it('gère les pièces seulement si leur masse est connue', () => {
    expect(toGrams({ amount: 2, unit: 'piece' }, kiwi)).toMatchObject({ ok: true, grams: 150, approximate: true });
    expect(toGrams({ amount: 2, unit: 'piece' }, lentils)).toEqual({ ok: false, reason: 'no-piece-weight' });
  });
  it('signale l’absence de quantité', () => {
    expect(toGrams(undefined, lentils)).toEqual({ ok: false, reason: 'no-quantity' });
    expect(toGrams({ amount: -3, unit: 'g' }, lentils)).toEqual({ ok: false, reason: 'invalid' });
    expect(toGrams({ amount: 3, unit: 'g' }, undefined)).toEqual({ ok: false, reason: 'no-food' });
  });
});

describe('portions approximatives', () => {
  it('associe une classe de portion au sous-groupe', () => {
    expect(portionClass({ subgroup: 'fruits', name: 'Pomme' })).toBe('fruit');
    expect(portionClass({ subgroup: 'légumineuses', name: 'Lentille verte, cuite' })).toBe('legume');
    expect(portionClass({ subgroup: 'légumineuses', name: 'Lentille verte, sèche' })).toBe('grain-dry');
    expect(portionClass({ subgroup: 'inconnu', name: 'x' })).toBe('default');
  });
  it('convertit une portion en grammes et la marque approximative', () => {
    expect(toGrams(undefined, kiwi, 'medium')).toEqual({ ok: true, grams: portionGrams(kiwi).medium, approximate: true, method: 'portion' });
  });
  it('respecte une portion personnalisée', () => {
    expect(toGrams(undefined, kiwi, 'small', { small: 42 })).toMatchObject({ grams: 42 });
  });
});

describe('calculs nutritionnels', () => {
  it('additionne les apports proportionnellement à la masse', () => {
    const t = computeItems(
      [
        { foodId: lentils.id, label: 'lentilles', quantity: { amount: 200, unit: 'g' } },
        { foodId: kiwi.id, label: 'kiwi', quantity: { amount: 100, unit: 'g' } },
      ],
      lookup,
    );
    expect(t.iron.amount).toBeCloseTo(6.3);
    expect(t.iron.coverage).toBe('complete');
    expect(t.iron.contributions[0]).toMatchObject({ label: 'Lentille test', amount: 6 });
    expect(t.vitC.amount).toBeCloseTo(80);
    expect(t.vitC.trace).toEqual(['Lentille test']);
  });
  it('ne remplace jamais une donnée manquante par zéro sans le signaler', () => {
    const t = computeItems([{ foodId: kiwi.id, label: 'kiwi', quantity: { amount: 100, unit: 'g' } }], lookup);
    expect(t.calcium.amount).toBe(0);
    expect(t.calcium.missing).toEqual(['Kiwi test']);
    expect(t.calcium.coverage).toBe('none');
  });
  it('distingue borne basse et borne haute pour « < x »', () => {
    const t = computeItems([{ foodId: lentils.id, label: 'l', quantity: { amount: 300, unit: 'g' } }], lookup);
    expect(t.b12.amount).toBe(0);
    expect(t.b12.upper).toBeCloseTo(0.3);
    expect(t.b12.belowLimit).toEqual(['Lentille test']);
    expect(t.b12.coverage).toBe('partial');
  });
  it('garde les aliments sans quantité comme sources non quantifiées', () => {
    const t = computeItems(
      [
        { foodId: lentils.id, label: 'lentilles' },
        { foodId: kiwi.id, label: 'kiwi', quantity: { amount: 100, unit: 'g' } },
      ],
      lookup,
    );
    expect(t.iron.amount).toBeCloseTo(0.3);
    expect(t.iron.unquantifiedSources).toEqual(['Lentille test']);
    expect(t.iron.coverage).toBe('partial');
  });
  it('signale les ingrédients non reliés à un aliment', () => {
    const t = computeItems([{ label: 'épices maison', quantity: { amount: 5, unit: 'g' } }], lookup);
    expect(t.iron.missing).toEqual(['épices maison']);
  });
  it('marque le résultat approximatif quand une portion est utilisée', () => {
    const t = computeItems([{ foodId: kiwi.id, label: 'kiwi', portion: 'medium' }], lookup);
    expect(t.vitC.approximate).toBe(true);
    expect(t.vitC.amount).toBeCloseTo((80 * portionGrams(kiwi).medium) / 100);
  });
  it('répartit par repas et agrège les sources', () => {
    const items: IntakeItem[] = [
      { foodId: lentils.id, label: 'l', quantity: { amount: 100, unit: 'g' }, meal: 'lunch' },
      { foodId: lentils.id, label: 'l', quantity: { amount: 50, unit: 'g' }, meal: 'dinner' },
      { foodId: kiwi.id, label: 'k', quantity: { amount: 100, unit: 'g' }, meal: 'dinner' },
    ];
    const t = computeTotals(resolveItems(items, lookup));
    expect(byMeal(t.iron)).toEqual({ lunch: 3, dinner: 1.8 });
    expect(topSources(t.iron)).toEqual([
      { label: 'Lentille test', foodId: lentils.id, amount: 4.5 },
      { label: 'Kiwi test', foodId: kiwi.id, amount: 0.3 },
    ]);
  });
  it('met à l’échelle des totaux', () => {
    const t = computeItems([{ foodId: kiwi.id, label: 'k', quantity: { amount: 100, unit: 'g' } }], lookup);
    expect(scaleTotals(t, 0.5).vitC.amount).toBe(40);
  });
  it('ne produit aucune donnée énergétique', () => {
    const t = computeItems([{ foodId: kiwi.id, label: 'k', quantity: { amount: 100, unit: 'g' } }], lookup);
    expect(Object.keys(t).some((k) => /energ|kcal|kj|calor/i.test(k))).toBe(false);
  });
});

describe('recettes', () => {
  const recipe: RecipeLike = {
    id: 'r1',
    name: 'Dahl test',
    servings: 4,
    ingredients: [
      { name: 'lentilles', foodId: lentils.id, quantity: { amount: 400, unit: 'g' } },
      { name: 'kiwi', foodId: kiwi.id, quantity: { amount: 2, unit: 'piece' } },
      { name: 'sel', quantity: { amount: 1, unit: 'tsp' } },
      { name: 'coriandre', foodId: flour.id, optional: true, quantity: { amount: 10, unit: 'g' } },
    ],
  };
  it('calcule les apports par portion', () => {
    const t = recipePerServing(recipe, lookup);
    expect(t.iron.amount).toBeCloseTo((3 * 4 + 0.3 * 1.5) / 4);
    expect(t.protein.amount).toBeCloseTo(9);
    expect(t.iron.missing).toEqual(['sel']);
  });
  it('calcule la recette entière', () => {
    expect(recipeWhole(recipe, lookup).iron.amount).toBeCloseTo(3 * 4 + 0.3 * 1.5);
  });
  it('transforme une part en éléments de journal', () => {
    const items = recipeItems(recipe, 2, 'dinner');
    expect(items).toHaveLength(3);
    expect(items[0]).toMatchObject({ quantity: { amount: 200, unit: 'g' }, meal: 'dinner', fromRecipeId: 'r1' });
  });
  it('évalue la qualité des données', () => {
    expect(recipeDataQuality(recipe)).toEqual({ total: 3, linked: 2, quantified: 2 });
  });
  it('met à l’échelle les quantités', () => {
    expect(scaleRecipe(recipe, 2).ingredients[0].quantity).toEqual({ amount: 200, unit: 'g' });
  });
  it('traite un nombre de portions nul comme 1', () => {
    expect(recipePerServing({ ...recipe, servings: 0 }, lookup).protein.amount).toBeCloseTo(36);
  });
});

describe('moyennes', () => {
  const day = (date: string, iron: number, entries = 1, coverage: 'complete' | 'partial' | 'none' = 'complete'): DayTotals => {
    const totals = computeItems([], lookup);
    totals.iron = { ...totals.iron, amount: iron, coverage };
    return { date, totals, entryCount: entries };
  };
  it('moyenne sur les jours renseignés uniquement', () => {
    const avg = averageOver([day('2026-11-23', 10), day('2026-11-24', 0, 0, 'none'), day('2026-11-25', 14)], 'iron');
    expect(avg.average).toBe(12);
    expect(avg.daysUsed).toBe(2);
    expect(avg.coverage).toBe('complete');
  });
  it('propage la complétude partielle', () => {
    const avg = averageOver([day('2026-11-23', 10), day('2026-11-24', 6, 1, 'partial')], 'iron');
    expect(avg.coverage).toBe('partial');
    expect(avg.daysWithGaps).toBe(1);
  });
  it('renvoie zéro jour utilisé sans données', () => {
    expect(averageOver([], 'iron')).toMatchObject({ average: 0, daysUsed: 0, coverage: 'none' });
  });
  it('calcule les semaines ISO (lundi)', () => {
    expect(weekStart('2026-11-28')).toBe('2026-11-23'); // samedi → lundi
    expect(weekStart('2026-11-23')).toBe('2026-11-23');
    expect(weekStart('2026-11-29')).toBe('2026-11-23'); // dimanche
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });
  it('produit une moyenne par semaine', () => {
    const w = weeklyAverages([day('2026-11-23', 10), day('2026-11-24', 12), day('2026-11-30', 8)], 'iron');
    expect(w).toEqual([
      { week: '2026-11-23', average: 11, daysUsed: 2, coverage: 'complete' },
      { week: '2026-11-30', average: 8, daysUsed: 1, coverage: 'complete' },
    ]);
  });
});
