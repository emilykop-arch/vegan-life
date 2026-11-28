/**
 * Catalogue des nutriments suivis par Vegan Life.
 *
 * Source unique de vérité : identifiants, libellés, unités et correspondance
 * avec les colonnes de la table CIQUAL (Anses).
 *
 * Les colonnes d'énergie (kJ / kcal) de CIQUAL sont volontairement ignorées :
 * l'application n'affiche ni ne calcule aucune donnée énergétique.
 */

export type NutrientUnit = 'g' | 'mg' | 'µg';

export type NutrientCategory = 'macro' | 'fatty-acid' | 'mineral' | 'vitamin';

export interface NutrientDef {
  id: NutrientId;
  label: string;
  short: string;
  unit: NutrientUnit;
  category: NutrientCategory;
  /** En-tête exact de la colonne dans CIQUAL 2025 (version française). */
  ciqualColumn: string;
  /** Précision d'affichage (nombre de décimales). */
  decimals: number;
  note?: string;
}

export const NUTRIENT_IDS = [
  'protein',
  'carbs',
  'sugars',
  'fat',
  'fiber',
  'sfa',
  'mufa',
  'pufa',
  'ala',
  'la',
  'aa',
  'epa',
  'dha',
  'calcium',
  'iron',
  'magnesium',
  'zinc',
  'iodine',
  'selenium',
  'potassium',
  'phosphorus',
  'copper',
  'manganese',
  'sodium',
  'vitA',
  'betaCarotene',
  'vitD',
  'vitE',
  'vitK1',
  'vitK2',
  'vitC',
  'b1',
  'b2',
  'b3',
  'b5',
  'b6',
  'b9',
  'folicAcid',
  'b12',
] as const;

export type NutrientId = (typeof NUTRIENT_IDS)[number];

export const NUTRIENTS: Record<NutrientId, NutrientDef> = {
  protein: { id: 'protein', label: 'Protéines', short: 'Protéines', unit: 'g', category: 'macro', ciqualColumn: 'Protéines, N x facteur de Jones (g 100 g)', decimals: 1 },
  carbs: { id: 'carbs', label: 'Glucides', short: 'Glucides', unit: 'g', category: 'macro', ciqualColumn: 'Glucides (g 100 g)', decimals: 1 },
  sugars: { id: 'sugars', label: 'dont sucres', short: 'Sucres', unit: 'g', category: 'macro', ciqualColumn: 'Sucres (g 100 g)', decimals: 1 },
  fat: { id: 'fat', label: 'Lipides', short: 'Lipides', unit: 'g', category: 'macro', ciqualColumn: 'Lipides (g 100 g)', decimals: 1 },
  fiber: { id: 'fiber', label: 'Fibres alimentaires', short: 'Fibres', unit: 'g', category: 'macro', ciqualColumn: 'Fibres alimentaires (g 100 g)', decimals: 1 },
  sfa: { id: 'sfa', label: 'Acides gras saturés', short: 'AG saturés', unit: 'g', category: 'fatty-acid', ciqualColumn: 'AG saturés (g 100 g)', decimals: 1 },
  mufa: { id: 'mufa', label: 'Acides gras monoinsaturés', short: 'AG mono', unit: 'g', category: 'fatty-acid', ciqualColumn: 'AG monoinsaturés (g 100 g)', decimals: 1 },
  pufa: { id: 'pufa', label: 'Acides gras polyinsaturés', short: 'AG poly', unit: 'g', category: 'fatty-acid', ciqualColumn: 'AG polyinsaturés (g 100 g)', decimals: 1 },
  ala: { id: 'ala', label: 'Oméga-3 ALA (acide alpha-linolénique)', short: 'ALA', unit: 'g', category: 'fatty-acid', ciqualColumn: 'AG 18:3 c9,c12,c15 (n-3), alpha-linolénique (g 100 g)', decimals: 2 },
  la: { id: 'la', label: 'Oméga-6 LA (acide linoléique)', short: 'LA (oméga-6)', unit: 'g', category: 'fatty-acid', ciqualColumn: 'AG 18:2 9c,12c (n-6), linoléique (g 100 g)', decimals: 2, note: 'Principal oméga-6 alimentaire. CIQUAL ne fournit pas de total oméga-6.' },
  aa: { id: 'aa', label: 'Oméga-6 AA (acide arachidonique)', short: 'AA', unit: 'g', category: 'fatty-acid', ciqualColumn: 'AG 20:4 5c,8c,11c,14c (n-6), arachidonique (g 100 g)', decimals: 3 },
  epa: { id: 'epa', label: 'Oméga-3 EPA', short: 'EPA', unit: 'g', category: 'fatty-acid', ciqualColumn: 'AG 20:5 5c,8c,11c,14c,17c (n-3) EPA (g 100 g)', decimals: 3, note: 'Apport direct uniquement. Les conversions physiologiques depuis l’ALA ne sont pas additionnées.' },
  dha: { id: 'dha', label: 'Oméga-3 DHA', short: 'DHA', unit: 'g', category: 'fatty-acid', ciqualColumn: 'AG 22:6 4c,7c,10c,13c,16c,19c (n-3) DHA (g 100 g)', decimals: 3, note: 'Apport direct uniquement (ex. huile de microalgues).' },
  calcium: { id: 'calcium', label: 'Calcium', short: 'Calcium', unit: 'mg', category: 'mineral', ciqualColumn: 'Calcium (mg 100 g)', decimals: 0 },
  iron: { id: 'iron', label: 'Fer', short: 'Fer', unit: 'mg', category: 'mineral', ciqualColumn: 'Fer (mg 100 g)', decimals: 1, note: 'Dans une alimentation végétale, il s’agit de fer non héminique.' },
  magnesium: { id: 'magnesium', label: 'Magnésium', short: 'Magnésium', unit: 'mg', category: 'mineral', ciqualColumn: 'Magnésium (mg 100 g)', decimals: 0 },
  zinc: { id: 'zinc', label: 'Zinc', short: 'Zinc', unit: 'mg', category: 'mineral', ciqualColumn: 'Zinc (mg 100 g)', decimals: 1 },
  iodine: { id: 'iodine', label: 'Iode', short: 'Iode', unit: 'µg', category: 'mineral', ciqualColumn: 'Iode (µg 100 g)', decimals: 0 },
  selenium: { id: 'selenium', label: 'Sélénium', short: 'Sélénium', unit: 'µg', category: 'mineral', ciqualColumn: 'Sélénium (µg 100 g)', decimals: 0 },
  potassium: { id: 'potassium', label: 'Potassium', short: 'Potassium', unit: 'mg', category: 'mineral', ciqualColumn: 'Potassium (mg 100 g)', decimals: 0 },
  phosphorus: { id: 'phosphorus', label: 'Phosphore', short: 'Phosphore', unit: 'mg', category: 'mineral', ciqualColumn: 'Phosphore (mg 100 g)', decimals: 0 },
  copper: { id: 'copper', label: 'Cuivre', short: 'Cuivre', unit: 'mg', category: 'mineral', ciqualColumn: 'Cuivre (mg 100 g)', decimals: 2 },
  manganese: { id: 'manganese', label: 'Manganèse', short: 'Manganèse', unit: 'mg', category: 'mineral', ciqualColumn: 'Manganèse (mg 100 g)', decimals: 2 },
  sodium: { id: 'sodium', label: 'Sodium', short: 'Sodium', unit: 'mg', category: 'mineral', ciqualColumn: 'Sodium (mg 100 g)', decimals: 0 },
  vitA: { id: 'vitA', label: 'Vitamine A (équivalents rétinol)', short: 'Vit. A', unit: 'µg', category: 'vitamin', ciqualColumn: 'Activité vitaminique A, équivalents rétinol (µg 100 g)', decimals: 0 },
  betaCarotene: { id: 'betaCarotene', label: 'Bêta-carotène', short: 'Bêta-carotène', unit: 'µg', category: 'vitamin', ciqualColumn: 'Beta-Carotène (µg 100 g)', decimals: 0 },
  vitD: { id: 'vitD', label: 'Vitamine D', short: 'Vit. D', unit: 'µg', category: 'vitamin', ciqualColumn: 'Vitamine D (µg 100 g)', decimals: 1 },
  vitE: { id: 'vitE', label: 'Vitamine E', short: 'Vit. E', unit: 'mg', category: 'vitamin', ciqualColumn: 'Vitamine E (mg 100 g)', decimals: 1 },
  vitK1: { id: 'vitK1', label: 'Vitamine K1', short: 'Vit. K1', unit: 'µg', category: 'vitamin', ciqualColumn: 'Vitamine K1 (µg 100 g)', decimals: 0 },
  vitK2: { id: 'vitK2', label: 'Vitamine K2', short: 'Vit. K2', unit: 'µg', category: 'vitamin', ciqualColumn: 'Vitamine K2 (µg 100 g)', decimals: 1 },
  vitC: { id: 'vitC', label: 'Vitamine C', short: 'Vit. C', unit: 'mg', category: 'vitamin', ciqualColumn: 'Vitamine C (mg 100 g)', decimals: 0 },
  b1: { id: 'b1', label: 'Vitamine B1 (thiamine)', short: 'B1', unit: 'mg', category: 'vitamin', ciqualColumn: 'Vitamine B1 ou Thiamine (mg 100 g)', decimals: 2 },
  b2: { id: 'b2', label: 'Vitamine B2 (riboflavine)', short: 'B2', unit: 'mg', category: 'vitamin', ciqualColumn: 'Vitamine B2 ou Riboflavine (mg 100 g)', decimals: 2 },
  b3: { id: 'b3', label: 'Vitamine B3 (niacine)', short: 'B3', unit: 'mg', category: 'vitamin', ciqualColumn: 'Vitamine B3 ou PP ou Niacine (mg 100 g)', decimals: 1, note: 'Niacine préformée. CIQUAL n’inclut pas la part issue du tryptophane.' },
  b5: { id: 'b5', label: 'Vitamine B5 (acide pantothénique)', short: 'B5', unit: 'mg', category: 'vitamin', ciqualColumn: 'Vitamine B5 ou Acide pantothénique (mg 100 g)', decimals: 2 },
  b6: { id: 'b6', label: 'Vitamine B6', short: 'B6', unit: 'mg', category: 'vitamin', ciqualColumn: 'Vitamine B6 (mg 100 g)', decimals: 2 },
  b9: { id: 'b9', label: 'Vitamine B9 (folates, équivalents DFE)', short: 'B9', unit: 'µg', category: 'vitamin', ciqualColumn: 'Vitamine B9 ou Folates totaux, équivalents folates alimentaires, DFE (µg 100 g)', decimals: 0 },
  folicAcid: { id: 'folicAcid', label: 'Acide folique (enrichissement)', short: 'Acide folique', unit: 'µg', category: 'vitamin', ciqualColumn: 'Acide folique (enrichissement) (µg 100 g)', decimals: 0 },
  b12: { id: 'b12', label: 'Vitamine B12', short: 'B12', unit: 'µg', category: 'vitamin', ciqualColumn: 'Vitamine B12 (µg 100 g)', decimals: 2, note: 'Les sources végétales non enrichies n’apportent pas de B12 active fiable : une supplémentation est recommandée en alimentation végétalienne.' },
};

export const nutrientsByCategory = (cat: NutrientCategory): NutrientDef[] =>
  NUTRIENT_IDS.map((id) => NUTRIENTS[id]).filter((n) => n.category === cat);

/** Colonnes CIQUAL d'énergie, explicitement exclues de l'import. */
export const EXCLUDED_ENERGY_COLUMNS_PREFIX = 'Energie';
