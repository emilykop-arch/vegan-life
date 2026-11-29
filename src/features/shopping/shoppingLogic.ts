/**
 * Génération de la liste de courses : regroupement des ingrédients identiques,
 * addition des quantités compatibles, déduction des stocks, rangement par rayon.
 */
import { db, nowIso, uid } from '../../db/db';
import type { PantryItem, Recipe, ShoppingItem } from '../../db/schema';
import type { FoodLookup } from '../../engine/compute';
import type { Quantity } from '../../engine/types';
import { VOLUME_TO_ML, isMassUnit, isVolumeUnit } from '../../engine/units';
import { normalize } from '../../data/foods';
import { recipeItems } from '../../engine/recipe';

export const AISLES = ['Fruits et légumes', 'Légumineuses et céréales', 'Épicerie', 'Frais végétal', 'Oléagineux et graines', 'Épices et condiments', 'Boissons', 'Surgelés', 'Autres'];

export function aisleFor(subgroup?: string, name = ''): string {
  const n = name.toLowerCase();
  if (/surgel/.test(n)) return 'Surgelés';
  switch (subgroup) {
    case 'fruits':
    case 'légumes':
    case 'pommes de terre et autres tubercules':
      return 'Fruits et légumes';
    case 'légumineuses':
    case 'pâtes, riz et céréales':
    case 'farines':
      return 'Légumineuses et céréales';
    case 'fruits à coque et graines oléagineuses':
      return 'Oléagineux et graines';
    case 'épices':
    case 'herbes':
    case 'condiments':
    case 'sauces':
    case 'sels':
      return /frais|fraîche/.test(n) ? 'Fruits et légumes' : 'Épices et condiments';
    case 'ingrédients pour végétariens':
    case 'produits laitiers frais et alternatives végétales':
    case 'charcuteries et alternatives végétales':
    case 'fromages et alternatives végétales':
    case 'tartinables végétariens':
      return 'Frais végétal';
    case 'eaux':
    case 'boissons sans alcool':
      return 'Boissons';
    case undefined:
    case '':
      return 'Autres';
    default:
      return 'Épicerie';
  }
}

type Family = 'mass' | 'volume' | 'piece';
const family = (q: Quantity): Family => (isMassUnit(q.unit) ? 'mass' : isVolumeUnit(q.unit) ? 'volume' : 'piece');
const toBase = (q: Quantity): number => (q.unit === 'kg' ? q.amount * 1000 : q.unit === 'mg' ? q.amount / 1000 : isVolumeUnit(q.unit) ? q.amount * VOLUME_TO_ML[q.unit] : q.amount);
const fromBase = (f: Family, v: number): Quantity => {
  const r = (x: number) => Math.round(x * 100) / 100;
  if (f === 'mass') return v >= 1000 ? { amount: r(v / 1000), unit: 'kg' } : { amount: r(v), unit: 'g' };
  if (f === 'volume') return v >= 1000 ? { amount: r(v / 1000), unit: 'l' } : { amount: r(v), unit: 'ml' };
  return { amount: r(v), unit: 'piece' };
};

export interface NeededLine {
  key: string;
  name: string;
  foodId?: string;
  /** Une quantité par famille d'unités ; les unités incompatibles ne sont pas additionnées. */
  quantities: Quantity[];
  unquantified: boolean;
  aisle: string;
}

export const keyFor = (name: string, foodId?: string) => foodId ?? `name:${normalize(name)}`;

/** Regroupe des ingrédients identiques et additionne les quantités compatibles. */
export function aggregate(lines: { name: string; foodId?: string; quantity?: Quantity }[], lookup: FoodLookup): NeededLine[] {
  const map = new Map<string, { name: string; foodId?: string; sums: Partial<Record<Family, number>>; unquantified: boolean }>();
  for (const l of lines) {
    const k = keyFor(l.name, l.foodId);
    const e = map.get(k) ?? { name: l.foodId ? lookup(l.foodId)?.name.split(',')[0] ?? l.name : l.name, foodId: l.foodId, sums: {}, unquantified: false };
    if (l.quantity && l.quantity.amount > 0) {
      const f = family(l.quantity);
      e.sums[f] = (e.sums[f] ?? 0) + toBase(l.quantity);
    } else e.unquantified = true;
    map.set(k, e);
  }
  return [...map.entries()].map(([key, e]) => ({
    key,
    name: e.name,
    foodId: e.foodId,
    quantities: (Object.entries(e.sums) as [Family, number][]).map(([f, v]) => fromBase(f, v)),
    unquantified: e.unquantified,
    aisle: aisleFor(e.foodId ? lookup(e.foodId)?.subgroup : undefined, e.name),
  }));
}

/** Déduit les stocks disponibles. Renvoie les lignes restant à acheter et celles couvertes par le stock. */
export function deductPantry(needed: NeededLine[], pantry: PantryItem[]): { toBuy: NeededLine[]; covered: NeededLine[] } {
  const toBuy: NeededLine[] = [];
  const covered: NeededLine[] = [];
  for (const line of needed) {
    const stock = pantry.filter((p) => keyFor(p.name, p.foodId) === line.key || (p.foodId && p.foodId === line.foodId));
    if (!stock.length) { toBuy.push(line); continue; }
    // Stock sans quantité précise mais marqué « en quantité » : considéré comme couvert.
    if (stock.some((s) => !s.quantity && s.approxLevel === 'plenty')) { covered.push(line); continue; }
    const remaining: Quantity[] = [];
    for (const q of line.quantities) {
      const f = family(q);
      const have = stock.filter((s) => s.quantity && family(s.quantity) === f).reduce((a, s) => a + toBase(s.quantity!), 0);
      const left = toBase(q) - have;
      if (left > 1e-9) remaining.push(fromBase(f, left));
    }
    const hasComparable = stock.some((s) => s.quantity);
    if (!hasComparable) toBuy.push({ ...line }); // présence en stock sans quantité : on laisse l'utilisateur décider
    else if (remaining.length || (line.unquantified && !line.quantities.length)) toBuy.push({ ...line, quantities: remaining });
    else covered.push(line);
  }
  return { toBuy, covered };
}

export async function addRecipesToShopping(entries: { recipe: Recipe; servings: number }[], lookup: FoodLookup, opts: { deductStock?: boolean; fromPlan?: boolean } = {}): Promise<number> {
  const lines = entries.flatMap(({ recipe, servings }) => recipeItems(recipe, servings).map((i) => ({ name: recipe.ingredients.find((x) => x.name === i.label)?.name ?? i.label, foodId: i.foodId, quantity: i.quantity })));
  let needed = aggregate(lines, lookup);
  if (opts.deductStock !== false) needed = deductPantry(needed, await db.pantry.toArray()).toBuy;
  const existing = await db.shopping.toArray();
  const now = nowIso();
  const items: ShoppingItem[] = [];
  for (const n of needed) {
    const prev = existing.find((e) => !e.checked && keyFor(e.name, e.foodId) === n.key);
    const qty = n.quantities[0];
    if (prev) {
      if (prev.quantity && qty && family(prev.quantity) === family(qty)) items.push({ ...prev, quantity: fromBase(family(qty), toBase(prev.quantity) + toBase(qty)) });
      continue;
    }
    items.push({ id: uid('s'), name: n.foodId ? n.name : n.name, foodId: n.foodId, quantity: qty, aisle: n.aisle, checked: false, fromPlan: opts.fromPlan, createdAt: now });
  }
  await db.shopping.bulkPut(items);
  return items.length;
}
