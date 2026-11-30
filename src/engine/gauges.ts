/**
 * Jauges du jour : compare, de façon déterministe, les apports notés d'une
 * journée aux repères de référence (ANSES / EFSA) du profil.
 *
 * Choix assumés :
 * - aucune énergie, aucun score, aucun classement de journée ;
 * - la jauge utilise la borne basse (valeurs connues uniquement) ;
 * - un nutriment sans repère comparable est affiché sans jauge, avec la raison.
 */
import type { NutrientId } from './nutrients';
import type { NutrientTotal, Totals } from './compute';
import { primaryReference, upperLimit, type ReferenceContext, type RefValue } from '../references/referenceValues';

export const GAUGE_NUTRIENTS: NutrientId[] = [
  'protein', 'fiber', 'carbs',
  'iron', 'calcium', 'magnesium', 'zinc', 'iodine', 'selenium', 'potassium',
  'vitC', 'vitD', 'b12', 'b9', 'vitA', 'vitE', 'b2', 'b6',
];

export const HOME_GAUGE_NUTRIENTS: NutrientId[] = ['protein', 'fiber', 'iron', 'calcium', 'vitC', 'b12'];

export type GaugeState = 'reached' | 'in-progress' | 'no-reference';

export interface Gauge {
  nutrient: NutrientId;
  amount: number;
  /** Repère comparé (RNP ou AS). */
  reference?: RefValue;
  /** Part du repère couverte par les valeurs connues, plafonnée à 1. */
  ratio: number;
  state: GaugeState;
  /** Raison de l'absence de jauge. */
  missingReason?: string;
  /** Les valeurs connues dépassent la limite supérieure de sécurité. */
  aboveUpperLimit?: RefValue;
  /** Certains aliments notés n'ont pas de valeur pour ce nutriment. */
  partial: boolean;
}

function missingReason(nutrient: NutrientId, ctx: ReferenceContext): string {
  if (nutrient === 'carbs') return 'Le repère des glucides est exprimé en part de l’énergie : sans calcul de calories, il n’y a pas de jauge.';
  if (nutrient === 'protein') return 'Indique ton poids dans Profil pour obtenir ce repère (0,83 g par kg et par jour).';
  if (nutrient === 'zinc' && ctx.sex === 'unspecified') return 'Le repère du zinc dépend du sexe : indique-le dans Profil.';
  if (ctx.sex === 'unspecified') return 'Indique ton sexe dans Profil pour obtenir ce repère.';
  return 'Pas de repère applicable à ton profil.';
}

export function computeGauge(total: NutrientTotal, ctx: ReferenceContext): Gauge {
  const nutrient = total.nutrient;
  const partial = total.coverage !== 'complete' || total.missing.length > 0 || total.unquantifiedSources.length > 0;
  const reference = nutrient === 'carbs' ? undefined : primaryReference(nutrient, ctx);
  const ul = ctx.sex === 'unspecified' ? undefined : upperLimit(nutrient, ctx.sex);
  const aboveUpperLimit = ul && ul.unit === reference?.unit && total.amount > ul.value ? ul : undefined;
  if (!reference || !reference.comparable || reference.value <= 0) {
    return { nutrient, amount: total.amount, ratio: 0, state: 'no-reference', missingReason: missingReason(nutrient, ctx), partial };
  }
  const ratio = Math.min(1, total.amount / reference.value);
  return { nutrient, amount: total.amount, reference, ratio, state: total.amount >= reference.value ? 'reached' : 'in-progress', aboveUpperLimit, partial };
}

export function computeGauges(totals: Totals, ctx: ReferenceContext, nutrients: NutrientId[] = GAUGE_NUTRIENTS): Gauge[] {
  return nutrients.filter((n) => totals[n]).map((n) => computeGauge(totals[n], ctx));
}

export function referenceContextFromProfile(p: { referenceSex: ReferenceContext['sex']; ageBand?: ReferenceContext['ageBand']; ironProfile?: ReferenceContext['ironProfile']; weightKg?: number; zincPhytates?: 300 | 600 | 900 }): ReferenceContext {
  return { sex: p.referenceSex, ageBand: p.ageBand, ironProfile: p.ironProfile, weightKg: p.weightKg, zincPhytates: p.zincPhytates ?? 900 };
}
