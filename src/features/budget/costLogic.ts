/**
 * Calculs de budget : prix unitaire, coût estimé d'une recette, comparaison de prix.
 * Tous les coûts sont dérivés des prix saisis par l'utilisateur ; rien n'est inventé.
 */
import type { PriceRecord, Expense } from '../../db/schema';
import type { RecipeLike } from '../../engine/recipe';
import type { Quantity } from '../../engine/types';
import { isMassUnit, isVolumeUnit, VOLUME_TO_ML } from '../../engine/units';
import { normalize } from '../../data/foods';

/** Prix pour 1 g, 1 mL ou 1 pièce selon l'unité. */
export function unitPrice(p: Pick<PriceRecord, 'price' | 'quantity'>): { perUnit: number; base: 'g' | 'ml' | 'piece' } | null {
  if (!p.quantity || p.quantity.amount <= 0 || p.price < 0) return null;
  const q = p.quantity;
  if (isMassUnit(q.unit)) return { perUnit: p.price / (q.unit === 'kg' ? q.amount * 1000 : q.unit === 'mg' ? q.amount / 1000 : q.amount), base: 'g' };
  if (isVolumeUnit(q.unit)) return { perUnit: p.price / (q.amount * VOLUME_TO_ML[q.unit]), base: 'ml' };
  return { perUnit: p.price / q.amount, base: 'piece' };
}

export function formatUnitPrice(p: Pick<PriceRecord, 'price' | 'quantity'>): string {
  const u = unitPrice(p);
  if (!u) return '—';
  if (u.base === 'g') return `${(u.perUnit * 1000).toFixed(2)} €/kg`;
  if (u.base === 'ml') return `${(u.perUnit * 1000).toFixed(2)} €/L`;
  return `${u.perUnit.toFixed(2)} €/pièce`;
}

const baseAmount = (q: Quantity): { v: number; base: 'g' | 'ml' | 'piece' } =>
  isMassUnit(q.unit) ? { v: q.unit === 'kg' ? q.amount * 1000 : q.unit === 'mg' ? q.amount / 1000 : q.amount, base: 'g' } : isVolumeUnit(q.unit) ? { v: q.amount * VOLUME_TO_ML[q.unit], base: 'ml' } : { v: q.amount, base: 'piece' };

/** Prix le plus récent pour un aliment (par identifiant, sinon par nom). */
export function latestPrice(prices: PriceRecord[], foodId: string | undefined, name: string): PriceRecord | undefined {
  const n = normalize(name);
  return prices
    .filter((p) => (foodId && p.foodId === foodId) || (!foodId && normalize(p.productName) === n) || (foodId && !p.foodId && normalize(p.productName) === n))
    .sort((a, b) => b.date.localeCompare(a.date))[0];
}

export function estimateRecipeCost(recipe: RecipeLike, prices: PriceRecord[]): { total: number | null; priced: number; count: number } {
  let total = 0;
  let priced = 0;
  const ings = recipe.ingredients.filter((i) => !i.optional);
  for (const i of ings) {
    if (!i.quantity) continue;
    const p = latestPrice(prices, i.foodId, i.name);
    const u = p && unitPrice(p);
    const need = baseAmount(i.quantity);
    if (u && u.base === need.base) {
      total += u.perUnit * need.v;
      priced++;
    }
  }
  return { total: priced ? Math.round(total * 100) / 100 : null, priced, count: ings.length };
}

export function monthKey(iso: string) {
  return iso.slice(0, 7);
}

export function spendingByMonth(expenses: Expense[]): { month: string; total: number }[] {
  const m = new Map<string, number>();
  for (const e of expenses) m.set(monthKey(e.date), (m.get(monthKey(e.date)) ?? 0) + e.amount);
  return [...m.entries()].sort(([a], [b]) => b.localeCompare(a)).map(([month, total]) => ({ month, total: Math.round(total * 100) / 100 }));
}
