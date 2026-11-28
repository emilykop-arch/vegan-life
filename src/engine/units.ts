/**
 * Conversions d'unités et portions approximatives.
 *
 * - Masse : conversions exactes.
 * - Volume : nécessite une masse volumique. Pour les boissons, une masse volumique
 *   de 1 g/mL est supposée et signalée comme approximation. Sinon, la conversion
 *   est refusée plutôt qu'inventée.
 * - Cuillères et tasse : mesures ménagères conventionnelles (5 mL, 15 mL, 250 mL).
 * - Portions « petite / moyenne / grande » : repères indicatifs définis par
 *   l'application (pas issus d'une base officielle), modifiables par aliment.
 */
import type { FoodComposition, GramsResult, PortionSize, Quantity, QuantityUnit } from './types';

export const UNIT_LABEL: Record<QuantityUnit, string> = {
  g: 'g',
  kg: 'kg',
  mg: 'mg',
  ml: 'mL',
  cl: 'cL',
  dl: 'dL',
  l: 'L',
  tsp: 'c. à café',
  tbsp: 'c. à soupe',
  cup: 'tasse',
  piece: 'pièce(s)',
};

const MASS_TO_G: Record<string, number> = { g: 1, kg: 1000, mg: 0.001 };
/** Volumes en mL. tsp = 5 mL, tbsp = 15 mL, cup = 250 mL (conventions culinaires métriques). */
export const VOLUME_TO_ML: Record<string, number> = { ml: 1, cl: 10, dl: 100, l: 1000, tsp: 5, tbsp: 15, cup: 250 };

export const isMassUnit = (u: QuantityUnit) => u in MASS_TO_G;
export const isVolumeUnit = (u: QuantityUnit) => u in VOLUME_TO_ML;

/** Groupes CIQUAL pour lesquels une masse volumique proche de l'eau est une approximation raisonnable. */
const WATER_LIKE_SUBGROUPS = new Set(['eaux', 'boissons sans alcool', 'soupes']);

export function toGrams(quantity: Quantity | undefined, food: FoodComposition | undefined, portion?: PortionSize, portionGramsOverride?: Partial<Record<PortionSize, number>>): GramsResult {
  if (!food) return { ok: false, reason: 'no-food' };
  if (!quantity) {
    if (portion) {
      const grams = portionGramsOverride?.[portion] ?? portionGrams(food)[portion];
      return { ok: true, grams, approximate: true, method: 'portion' };
    }
    return { ok: false, reason: 'no-quantity' };
  }
  const { amount, unit } = quantity;
  if (!Number.isFinite(amount) || amount < 0) return { ok: false, reason: 'invalid' };
  if (isMassUnit(unit)) return { ok: true, grams: amount * MASS_TO_G[unit], approximate: false, method: 'mass' };
  if (isVolumeUnit(unit)) {
    const ml = amount * VOLUME_TO_ML[unit];
    // Les mesures ménagères sont par nature approximatives.
    const household = unit === 'tsp' || unit === 'tbsp' || unit === 'cup';
    if (food.densityGPerMl && food.densityGPerMl > 0) return { ok: true, grams: ml * food.densityGPerMl, approximate: household, method: 'density' };
    if (food.subgroup && WATER_LIKE_SUBGROUPS.has(food.subgroup)) return { ok: true, grams: ml, approximate: true, method: 'assumed-density' };
    return { ok: false, reason: 'no-density' };
  }
  if (unit === 'piece') {
    if (food.pieceGrams && food.pieceGrams > 0) return { ok: true, grams: amount * food.pieceGrams, approximate: true, method: 'piece' };
    return { ok: false, reason: 'no-piece-weight' };
  }
  return { ok: false, reason: 'invalid' };
}

export type PortionClass =
  | 'vegetable' | 'fruit' | 'legume' | 'grain-cooked' | 'grain-dry' | 'bread' | 'nuts' | 'oil' | 'herb' | 'drink'
  | 'condiment' | 'dessert' | 'protein-alt' | 'soup' | 'dish' | 'sweet' | 'breakfast-cereal' | 'default';

/** Repères indicatifs en grammes (petite / moyenne / grande). Conventions de l'application. */
export const PORTION_GRAMS: Record<PortionClass, Record<PortionSize, number>> = {
  vegetable: { small: 50, medium: 100, large: 200 },
  fruit: { small: 60, medium: 120, large: 200 },
  legume: { small: 60, medium: 120, large: 200 },
  'grain-cooked': { small: 80, medium: 150, large: 250 },
  'grain-dry': { small: 30, medium: 60, large: 90 },
  bread: { small: 20, medium: 40, large: 80 },
  nuts: { small: 10, medium: 20, large: 30 },
  oil: { small: 5, medium: 10, large: 15 },
  herb: { small: 0.5, medium: 1, large: 3 },
  drink: { small: 100, medium: 200, large: 300 },
  condiment: { small: 5, medium: 15, large: 30 },
  dessert: { small: 60, medium: 100, large: 125 },
  'protein-alt': { small: 50, medium: 100, large: 150 },
  soup: { small: 150, medium: 250, large: 350 },
  dish: { small: 150, medium: 250, large: 350 },
  sweet: { small: 10, medium: 20, large: 40 },
  'breakfast-cereal': { small: 20, medium: 40, large: 60 },
  default: { small: 50, medium: 100, large: 150 },
};

export const PORTION_LABEL: Record<PortionSize, string> = { small: 'Petite portion', medium: 'Portion moyenne', large: 'Grande portion' };

export function portionClass(food: Pick<FoodComposition, 'subgroup' | 'name'>): PortionClass {
  const sg = food.subgroup ?? '';
  const name = food.name.toLowerCase();
  const cooked = /cuit|bouilli|vapeur|appertis|égoutté/.test(name);
  switch (sg) {
    case 'légumes':
    case 'pommes de terre et autres tubercules':
    case 'salades composées et crudités':
      return 'vegetable';
    case 'fruits':
      return 'fruit';
    case 'légumineuses':
      return cooked ? 'legume' : 'grain-dry';
    case 'pâtes, riz et céréales':
      return cooked ? 'grain-cooked' : 'grain-dry';
    case 'farines':
      return 'grain-dry';
    case 'pains et assimilés':
    case 'biscuits apéritifs':
      return 'bread';
    case 'fruits à coque et graines oléagineuses':
      return 'nuts';
    case 'huiles et graisses végétales':
    case 'autres matières grasses':
      return 'oil';
    case 'herbes':
    case 'épices':
    case 'sels':
    case 'algues':
      return 'herb';
    case 'eaux':
    case 'boissons sans alcool':
      return 'drink';
    case 'sauces':
    case 'condiments':
    case 'aides culinaires':
    case 'tartinables végétariens':
      return 'condiment';
    case 'produits laitiers frais et alternatives végétales':
    case 'sorbets':
      return 'dessert';
    case 'ingrédients pour végétariens':
    case 'charcuteries et alternatives végétales':
    case 'fromages et alternatives végétales':
      return 'protein-alt';
    case 'soupes':
      return 'soup';
    case 'plats composés':
      return 'dish';
    case 'chocolats et produits à base de chocolat':
    case 'confiseries non chocolatées':
    case 'confitures et assimilés':
    case 'sucres, miels et assimilés':
      return 'sweet';
    case 'céréales de petit-déjeuner':
      return 'breakfast-cereal';
    default:
      return 'default';
  }
}

export const portionGrams = (food: Pick<FoodComposition, 'subgroup' | 'name'>) => PORTION_GRAMS[portionClass(food)];

export function formatQuantity(q: Quantity): string {
  const n = Number.isInteger(q.amount) ? String(q.amount) : q.amount.toLocaleString('fr-FR', { maximumFractionDigits: 2 });
  return `${n} ${UNIT_LABEL[q.unit]}`;
}
