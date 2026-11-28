/**
 * Caractérisation qualitative des aliments pour l'analyse des repas.
 *
 * Deux types de critères, toujours explicités :
 *  1. Critères chiffrés réglementaires : « source de » au sens du règlement
 *     (CE) 1924/2006, soit au moins 15 % de la valeur nutritionnelle de référence
 *     (VNR, règlement (UE) 1169/2011, annexe XIII) pour 100 g ; 0,3 g d'ALA pour
 *     100 g pour « source d'oméga-3 » ; 3 g pour 100 g pour « source de fibres ».
 *     Appliqués à la teneur CIQUAL de l'aliment.
 *  2. Familles d'aliments reconnues dans la littérature (riches en phytates,
 *     en oxalates, boissons riches en polyphénols, aliments fermentés…).
 *     Les tables de composition ne donnent pas ces teneurs : il s'agit d'une
 *     caractérisation qualitative, non d'une quantification.
 */
import type { NutrientId } from './nutrients';
import type { FoodComposition } from './types';
import { decodeValue } from './values';
import { normalize } from '../data/foods';

/** VNR adultes (règlement UE 1169/2011, annexe XIII). */
export const NRV: Partial<Record<NutrientId, number>> = {
  vitA: 800, vitD: 5, vitE: 12, vitK1: 75, vitC: 80, b1: 1.1, b2: 1.4, b3: 16, b6: 1.4, b9: 200, b12: 2.5, b5: 6,
  potassium: 2000, calcium: 800, phosphorus: 700, magnesium: 375, iron: 14, zinc: 10, copper: 1, manganese: 2, selenium: 55, iodine: 150,
};

export const SOURCE_THRESHOLD_RATIO = 0.15;

export type FoodTag =
  | 'source-vitC' | 'source-iron' | 'source-zinc' | 'source-calcium' | 'source-magnesium' | 'source-iodine' | 'source-selenium'
  | 'source-vitA' | 'source-b9' | 'source-b12' | 'source-vitD' | 'source-omega3' | 'source-fiber'
  | 'protein-family' | 'phytate-rich' | 'fermented' | 'sprouted' | 'polyphenol-drink' | 'oxalate-rich' | 'low-oxalate-greens'
  | 'fortified' | 'calcium-fortified' | 'calcium-tofu' | 'fat-source' | 'algae' | 'brazil-nut' | 'direct-epa-dha' | 'iodized-salt';

const has = (food: FoodComposition, id: NutrientId): number | null => {
  const v = decodeValue(food.n[id]);
  return v.kind === 'value' ? v.v : null;
};

export function isSourceOf(food: FoodComposition, id: NutrientId): boolean {
  const v = has(food, id);
  if (v === null) return false;
  if (id === 'ala') return v >= 0.3;
  if (id === 'fiber') return v >= 3;
  const nrv = NRV[id];
  return nrv !== undefined && v >= nrv * SOURCE_THRESHOLD_RATIO;
}

const PROTEIN_FAMILY = /\b(lentille|pois chiche|haricot|feve|flageolet|pois casse|soja|tofu|tempeh|seitan|edamame|lupin|proteine de soja|arachide|cacahuete|amande|noix|noisette|cajou|pistache|graine|sesame|tahin|chanvre|houmous|falafel|quinoa)/;
const WHOLE_GRAIN = /\b(complet|complete|integral|son |son d|germe|avoine|flocon|sarrasin|quinoa|amarante|seigle|epeautre|orge|mil |millet|boulgour|sorgho)/;
const FERMENTED = /\b(tempeh|miso|levain|natto|kimchi|choucroute|kombucha|fermente|tamari|sauce soja)/;
const POLYPHENOL_DRINK = /\b(the |the$|the,|thé|cafe|café|cacao|chicoree|tisane|infusion)/;
const OXALATE = /\b(epinard|blette|bette|oseille|rhubarbe|pourpier|feuille de betterave|amarante feuille)/;
const LOW_OXALATE_GREENS = /\b(chou kale|kale|chou frise|brocoli|pak choi|pe tsai|chou chinois|chou vert|feuille de navet|moutarde feuille|cresson|roquette)/;

export function foodTags(food: FoodComposition): Set<FoodTag> {
  const tags = new Set<FoodTag>();
  const name = ` ${normalize(food.name)} `;
  const sg = food.subgroup ?? '';
  const checks: [NutrientId, FoodTag][] = [
    ['vitC', 'source-vitC'], ['iron', 'source-iron'], ['zinc', 'source-zinc'], ['calcium', 'source-calcium'], ['magnesium', 'source-magnesium'],
    ['iodine', 'source-iodine'], ['selenium', 'source-selenium'], ['vitA', 'source-vitA'], ['b9', 'source-b9'], ['b12', 'source-b12'], ['vitD', 'source-vitD'],
    ['ala', 'source-omega3'], ['fiber', 'source-fiber'],
  ];
  for (const [id, tag] of checks) if (isSourceOf(food, id)) tags.add(tag);

  if (sg === 'légumineuses' || sg === 'ingrédients pour végétariens' || sg === 'fruits à coque et graines oléagineuses' || PROTEIN_FAMILY.test(name)) tags.add('protein-family');
  if (sg === 'légumineuses' || sg === 'fruits à coque et graines oléagineuses' || WHOLE_GRAIN.test(name) || /\b(lentille|pois chiche|haricot|feve|soja)\b/.test(name)) tags.add('phytate-rich');
  if (FERMENTED.test(name)) tags.add('fermented');
  if (/\b(germe|germee|germees|pousse)\b/.test(name)) tags.add('sprouted');
  if (POLYPHENOL_DRINK.test(name) && (sg === 'boissons sans alcool' || /infus|boisson|pret a boire|soluble|feuille/.test(name))) tags.add('polyphenol-drink');
  if (OXALATE.test(name)) tags.add('oxalate-rich');
  if (LOW_OXALATE_GREENS.test(name)) tags.add('low-oxalate-greens');
  if (/\benrichi/.test(name)) tags.add('fortified');
  if (/\benrichi/.test(name) && /calcium|vitamines et mineraux|mineraux/.test(name)) tags.add('calcium-fortified');
  if (/\btofu\b/.test(name) && isSourceOf(food, 'calcium')) tags.add('calcium-tofu');
  const fat = has(food, 'fat');
  if ((fat !== null && fat >= 10) || sg === 'huiles et graisses végétales') tags.add('fat-source');
  if (sg === 'algues' || /\b(algue|spiruline|wakame|kombu|nori|dulse)\b/.test(name)) tags.add('algae');
  if (/noix du bresil/.test(name)) tags.add('brazil-nut');
  const epa = has(food, 'epa');
  const dha = has(food, 'dha');
  if ((epa ?? 0) > 0 || (dha ?? 0) > 0) tags.add('direct-epa-dha');
  if (/sel.*iode|iode.*sel/.test(name)) tags.add('iodized-salt');
  // Les feuilles de thé, le café moulu, etc. ne sont pas des sources de minéraux pour le repas.
  if (tags.has('polyphenol-drink')) { tags.delete('source-iron'); tags.delete('source-zinc'); tags.delete('source-calcium'); }
  return tags;
}
