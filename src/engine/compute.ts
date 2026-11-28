/**
 * Moteur de calcul nutritionnel déterministe.
 *
 * Principes :
 *  - Les quantités connues sont additionnées ; une donnée manquante n'est jamais
 *    remplacée par zéro mais comptabilisée comme telle.
 *  - « traces » compte pour 0 dans la somme et est signalé.
 *  - « < x » compte pour 0 dans la borne basse et pour x dans la borne haute.
 *  - Un aliment sans quantité convertible est signalé comme « non quantifié » :
 *    il reste visible comme source mais n'entre pas dans les totaux.
 *  - Tout résultat porte un niveau de complétude.
 */
import { NUTRIENT_IDS, type NutrientId } from './nutrients';
import { decodeValue } from './values';
import type { FoodComposition, IntakeItem, PortionSize, ResolvedItem } from './types';
import { toGrams } from './units';

export type Coverage = 'complete' | 'partial' | 'none';

export interface Contribution {
  index: number;
  label: string;
  foodId?: string;
  amount: number;
  meal?: IntakeItem['meal'];
  approximate: boolean;
}

export interface NutrientTotal {
  nutrient: NutrientId;
  /** Somme des valeurs quantifiées (borne basse). */
  amount: number;
  /** Borne haute : ajoute les limites « < x ». */
  upper: number;
  contributions: Contribution[];
  /** Libellés des éléments dont la teneur est inconnue pour ce nutriment. */
  missing: string[];
  belowLimit: string[];
  trace: string[];
  /** Éléments sans quantité exploitable mais dont l'aliment contient ce nutriment. */
  unquantifiedSources: string[];
  /** Au moins une quantité est approximative (portion, mesure ménagère, densité supposée). */
  approximate: boolean;
  coverage: Coverage;
}

export type Totals = Record<NutrientId, NutrientTotal>;

export type FoodLookup = (id: string) => FoodComposition | undefined;
export type PortionOverrides = (foodId: string) => Partial<Record<PortionSize, number>> | undefined;

export function resolveItems(items: IntakeItem[], lookup: FoodLookup, overrides?: PortionOverrides): ResolvedItem[] {
  return items.map((item) => {
    const food = item.foodId ? lookup(item.foodId) : undefined;
    const grams = toGrams(item.quantity, food, item.portion, item.foodId ? overrides?.(item.foodId) : undefined);
    return { item, food, grams };
  });
}

const emptyTotal = (nutrient: NutrientId): NutrientTotal => ({
  nutrient,
  amount: 0,
  upper: 0,
  contributions: [],
  missing: [],
  belowLimit: [],
  trace: [],
  unquantifiedSources: [],
  approximate: false,
  coverage: 'none',
});

const round = (x: number) => Math.round(x * 1e6) / 1e6;

export function computeTotals(resolved: ResolvedItem[], nutrients: readonly NutrientId[] = NUTRIENT_IDS): Totals {
  const totals = {} as Totals;
  for (const id of nutrients) {
    const t = emptyTotal(id);
    let quantifiedWithData = 0;
    resolved.forEach(({ item, food, grams }, index) => {
      const label = food?.name ?? item.label;
      if (!food) {
        t.missing.push(label);
        return;
      }
      const value = decodeValue(food.n[id]);
      if (!grams.ok) {
        if (value.kind === 'value' && value.v > 0) t.unquantifiedSources.push(label);
        else if (value.kind === 'missing') t.missing.push(label);
        return;
      }
      const factor = grams.grams / 100;
      switch (value.kind) {
        case 'missing':
          t.missing.push(label);
          return;
        case 'trace':
          t.trace.push(label);
          quantifiedWithData++;
          return;
        case 'lt':
          t.belowLimit.push(label);
          t.upper += value.limit * factor;
          quantifiedWithData++;
          return;
        case 'value': {
          const amount = value.v * factor;
          t.amount += amount;
          t.upper += amount;
          quantifiedWithData++;
          if (grams.approximate) t.approximate = true;
          if (amount > 0) t.contributions.push({ index, label, foodId: food.id, amount: round(amount), meal: item.meal, approximate: grams.approximate });
        }
      }
    });
    t.amount = round(t.amount);
    t.upper = round(t.upper);
    t.contributions.sort((a, b) => b.amount - a.amount);
    const hasGaps = t.missing.length > 0 || t.unquantifiedSources.length > 0 || t.belowLimit.length > 0;
    t.coverage = quantifiedWithData === 0 ? 'none' : hasGaps ? 'partial' : 'complete';
    totals[id] = t;
  }
  return totals;
}

export function computeItems(items: IntakeItem[], lookup: FoodLookup, overrides?: PortionOverrides): Totals {
  return computeTotals(resolveItems(items, lookup, overrides));
}

/** Multiplie des totaux par un facteur (ex. part d'une recette). */
export function scaleTotals(totals: Totals, factor: number): Totals {
  const out = {} as Totals;
  for (const [id, t] of Object.entries(totals) as [NutrientId, NutrientTotal][]) {
    out[id] = {
      ...t,
      amount: round(t.amount * factor),
      upper: round(t.upper * factor),
      contributions: t.contributions.map((c) => ({ ...c, amount: round(c.amount * factor) })),
    };
  }
  return out;
}

/** Répartition d'un nutriment par repas (uniquement pour les quantités connues). */
export function byMeal(total: NutrientTotal): Partial<Record<NonNullable<IntakeItem['meal']>, number>> {
  const out: Partial<Record<NonNullable<IntakeItem['meal']>, number>> = {};
  for (const c of total.contributions) {
    const m = c.meal ?? 'other';
    out[m] = round((out[m] ?? 0) + c.amount);
  }
  return out;
}

/** Regroupe les contributions par aliment (un aliment peut apparaître plusieurs fois). */
export function topSources(total: NutrientTotal, limit = 5): { label: string; foodId?: string; amount: number }[] {
  const map = new Map<string, { label: string; foodId?: string; amount: number }>();
  for (const c of total.contributions) {
    const key = c.foodId ?? c.label;
    const prev = map.get(key);
    map.set(key, { label: c.label, foodId: c.foodId, amount: round((prev?.amount ?? 0) + c.amount) });
  }
  return [...map.values()].sort((a, b) => b.amount - a.amount).slice(0, limit);
}
