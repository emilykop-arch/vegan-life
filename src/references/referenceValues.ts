/**
 * Références nutritionnelles pour les adultes.
 *
 * Valeurs relevées le 28/11/2026 sur les pages publiques suivantes
 * (lecture directe, aucune valeur complétée de mémoire) :
 *
 *  - ANSES : « Dietary reference values for vitamins and minerals »
 *    https://www.anses.fr/en/content/dietary-reference-values-vitamins-and-minerals
 *    (article daté du 07/05/2021, actualisation des références nutritionnelles
 *    en vitamines et minéraux pour la population française)
 *  - EFSA (2017). Dietary reference values for nutrients: Summary report.
 *    EFSA supporting publication 2017:e15121. doi:10.2903/sp.efsa.2017.e15121
 *    (utilisé pour les protéines et les fibres, absentes de la page ANSES).
 *
 * Types de références :
 *  - BNM (AR)  : besoin nutritionnel moyen
 *  - RNP (PRI) : référence nutritionnelle pour la population
 *  - AS (AI)   : apport satisfaisant (données insuffisantes pour un BNM)
 *  - LSS (UL)  : limite supérieure de sécurité
 *
 * Ces références s'appliquent à des populations en bonne santé et s'entendent
 * en moyenne sur une période prolongée. Ce ne sont ni des objectifs
 * journaliers à atteindre exactement, ni des besoins individuels.
 */
import type { NutrientId } from '../engine/nutrients';

export type Sex = 'female' | 'male' | 'unspecified';
export type RefKind = 'AR' | 'PRI' | 'AI' | 'UL';

export const REF_KIND_LABEL: Record<RefKind, string> = {
  AR: 'Besoin nutritionnel moyen (BNM)',
  PRI: 'Référence nutritionnelle pour la population (RNP)',
  AI: 'Apport satisfaisant (AS)',
  UL: 'Limite supérieure de sécurité (LSS)',
};

export interface RefSource {
  id: 'anses2021' | 'efsa2017';
  citation: string;
  url: string;
}

export const SOURCES: Record<RefSource['id'], RefSource> = {
  anses2021: {
    id: 'anses2021',
    citation: 'Anses (2021). Références nutritionnelles en vitamines et minéraux pour la population française (page « Dietary reference values for vitamins and minerals », 07/05/2021).',
    url: 'https://www.anses.fr/en/content/dietary-reference-values-vitamins-and-minerals',
  },
  efsa2017: {
    id: 'efsa2017',
    citation: 'EFSA (2017). Dietary reference values for nutrients: Summary report. EFSA supporting publication 2017:e15121.',
    url: 'https://www.efsa.europa.eu/en/supporting/pub/e15121',
  },
};

export interface RefValue {
  kind: RefKind;
  value: number;
  /** Unité de la valeur ; peut différer de l'unité du nutriment (ex. mg/MJ, g/kg). */
  unit: string;
  /** true si la valeur est directement comparable à l'apport estimé (même unité, par jour). */
  comparable: boolean;
  appliesTo?: string;
  note?: string;
}

export interface NutrientReference {
  nutrient: NutrientId;
  source: RefSource['id'];
  /** Valeurs par profil. 'unspecified' = valeur commune ou la plus prudente non choisie. */
  bySex: Partial<Record<Sex, RefValue[]>>;
  note?: string;
}

const both = (values: RefValue[]): Partial<Record<Sex, RefValue[]>> => ({ female: values, male: values, unspecified: values });

export const REFERENCES: NutrientReference[] = [
  {
    nutrient: 'protein',
    source: 'efsa2017',
    bySex: both([
      { kind: 'AR', value: 0.66, unit: 'g/kg de masse corporelle/j', comparable: false },
      { kind: 'PRI', value: 0.83, unit: 'g/kg de masse corporelle/j', comparable: false },
    ]),
    note: 'La référence est exprimée par kilogramme de masse corporelle : elle est convertie seulement si tu indiques ton poids dans ton profil. L’EFSA n’a pas fixé de limite supérieure.',
  },
  {
    nutrient: 'fiber',
    source: 'efsa2017',
    bySex: both([{ kind: 'AI', value: 25, unit: 'g/j', comparable: true }]),
  },
  {
    nutrient: 'calcium',
    source: 'anses2021',
    bySex: both([
      { kind: 'AR', value: 860, unit: 'mg/j', comparable: true, appliesTo: '18–24 ans' },
      { kind: 'PRI', value: 1000, unit: 'mg/j', comparable: true, appliesTo: '18–24 ans' },
      { kind: 'AR', value: 750, unit: 'mg/j', comparable: true, appliesTo: '25 ans et plus' },
      { kind: 'PRI', value: 950, unit: 'mg/j', comparable: true, appliesTo: '25 ans et plus' },
      { kind: 'UL', value: 2500, unit: 'mg/j', comparable: true },
    ]),
  },
  {
    nutrient: 'iron',
    source: 'anses2021',
    bySex: {
      male: [
        { kind: 'AR', value: 6, unit: 'mg/j', comparable: true },
        { kind: 'PRI', value: 11, unit: 'mg/j', comparable: true },
      ],
      female: [
        { kind: 'AR', value: 7, unit: 'mg/j', comparable: true, appliesTo: 'pertes menstruelles faibles à modérées' },
        { kind: 'PRI', value: 11, unit: 'mg/j', comparable: true, appliesTo: 'pertes menstruelles faibles à modérées' },
        { kind: 'PRI', value: 16, unit: 'mg/j', comparable: true, appliesTo: 'pertes menstruelles élevées' },
        { kind: 'PRI', value: 11, unit: 'mg/j', comparable: true, appliesTo: 'après la ménopause' },
      ],
      unspecified: [{ kind: 'PRI', value: 11, unit: 'mg/j', comparable: true }],
    },
    note: 'Pas de limite supérieure indiquée sur la page consultée.',
  },
  {
    nutrient: 'magnesium',
    source: 'anses2021',
    bySex: {
      male: [{ kind: 'AI', value: 380, unit: 'mg/j', comparable: true }],
      female: [{ kind: 'AI', value: 300, unit: 'mg/j', comparable: true }],
      unspecified: [{ kind: 'AI', value: 300, unit: 'mg/j', comparable: true, appliesTo: 'femmes' }, { kind: 'AI', value: 380, unit: 'mg/j', comparable: true, appliesTo: 'hommes' }],
    },
    note: 'Limite supérieure de 250 mg/j concernant uniquement le magnésium des compléments et aliments enrichis, pas celui des aliments courants.',
  },
  {
    nutrient: 'zinc',
    source: 'anses2021',
    bySex: {
      male: [
        { kind: 'PRI', value: 9.4, unit: 'mg/j', comparable: true, appliesTo: 'apport en phytates de 300 mg/j' },
        { kind: 'PRI', value: 11.7, unit: 'mg/j', comparable: true, appliesTo: 'apport en phytates de 600 mg/j' },
        { kind: 'PRI', value: 14.0, unit: 'mg/j', comparable: true, appliesTo: 'apport en phytates de 900 mg/j' },
        { kind: 'UL', value: 25, unit: 'mg/j', comparable: true },
      ],
      female: [
        { kind: 'PRI', value: 7.5, unit: 'mg/j', comparable: true, appliesTo: 'apport en phytates de 300 mg/j' },
        { kind: 'PRI', value: 9.3, unit: 'mg/j', comparable: true, appliesTo: 'apport en phytates de 600 mg/j' },
        { kind: 'PRI', value: 11, unit: 'mg/j', comparable: true, appliesTo: 'apport en phytates de 900 mg/j' },
        { kind: 'UL', value: 25, unit: 'mg/j', comparable: true },
      ],
    },
    note: 'La référence augmente avec l’apport en phytates, qui réduisent l’absorption du zinc. Les tables de composition ne fournissent pas la teneur en phytates : Vegan Life ne peut pas calculer ton apport en phytates : le niveau retenu pour les jauges se choisit dans le profil.',
  },
  {
    nutrient: 'iodine',
    source: 'anses2021',
    bySex: both([
      { kind: 'AI', value: 150, unit: 'µg/j', comparable: true },
      { kind: 'UL', value: 600, unit: 'µg/j', comparable: true },
    ]),
    note: '200 µg/j pendant la grossesse et l’allaitement.',
  },
  {
    nutrient: 'selenium',
    source: 'anses2021',
    bySex: both([
      { kind: 'AI', value: 70, unit: 'µg/j', comparable: true },
      { kind: 'UL', value: 300, unit: 'µg/j', comparable: true },
    ]),
  },
  { nutrient: 'potassium', source: 'anses2021', bySex: both([{ kind: 'AI', value: 3500, unit: 'mg/j', comparable: true }]) },
  { nutrient: 'phosphorus', source: 'anses2021', bySex: both([{ kind: 'AI', value: 550, unit: 'mg/j', comparable: true }]) },
  {
    nutrient: 'copper',
    source: 'anses2021',
    bySex: {
      male: [{ kind: 'AI', value: 1.9, unit: 'mg/j', comparable: true }, { kind: 'UL', value: 5, unit: 'mg/j', comparable: true }],
      female: [{ kind: 'AI', value: 1.5, unit: 'mg/j', comparable: true }, { kind: 'UL', value: 5, unit: 'mg/j', comparable: true }],
    },
  },
  {
    nutrient: 'vitA',
    source: 'anses2021',
    bySex: {
      male: [{ kind: 'AR', value: 580, unit: 'µg ER/j', comparable: true }, { kind: 'PRI', value: 750, unit: 'µg ER/j', comparable: true }, { kind: 'UL', value: 3000, unit: 'µg/j', comparable: false, note: 'La limite porte sur le rétinol préformé, pas sur le bêta-carotène des végétaux.' }],
      female: [{ kind: 'AR', value: 490, unit: 'µg ER/j', comparable: true }, { kind: 'PRI', value: 650, unit: 'µg ER/j', comparable: true }, { kind: 'UL', value: 3000, unit: 'µg/j', comparable: false, note: 'La limite porte sur le rétinol préformé, pas sur le bêta-carotène des végétaux.' }],
    },
  },
  {
    nutrient: 'vitD',
    source: 'anses2021',
    bySex: both([{ kind: 'AI', value: 15, unit: 'µg/j', comparable: true }, { kind: 'UL', value: 100, unit: 'µg/j', comparable: true }]),
    note: 'La synthèse cutanée sous l’effet du soleil contribue fortement au statut en vitamine D et n’est pas mesurable par un journal alimentaire.',
  },
  {
    nutrient: 'vitE',
    source: 'anses2021',
    bySex: { male: [{ kind: 'AI', value: 10, unit: 'mg/j', comparable: true }], female: [{ kind: 'AI', value: 9, unit: 'mg/j', comparable: true }] },
  },
  { nutrient: 'vitK1', source: 'anses2021', bySex: both([{ kind: 'AI', value: 79, unit: 'µg/j', comparable: true }]) },
  { nutrient: 'vitC', source: 'anses2021', bySex: both([{ kind: 'AR', value: 90, unit: 'mg/j', comparable: true }, { kind: 'PRI', value: 110, unit: 'mg/j', comparable: true }]) },
  {
    nutrient: 'b1',
    source: 'anses2021',
    bySex: both([{ kind: 'AR', value: 0.072, unit: 'mg/MJ', comparable: false }, { kind: 'PRI', value: 0.1, unit: 'mg/MJ', comparable: false }]),
    note: 'Référence exprimée par mégajoule d’énergie. Vegan Life ne calcule pas l’énergie : aucune comparaison chiffrée n’est faite.',
  },
  { nutrient: 'b2', source: 'anses2021', bySex: both([{ kind: 'AR', value: 1.3, unit: 'mg/j', comparable: true }, { kind: 'PRI', value: 1.6, unit: 'mg/j', comparable: true }]) },
  {
    nutrient: 'b3',
    source: 'anses2021',
    bySex: both([{ kind: 'AR', value: 1.3, unit: 'mg EN/MJ', comparable: false }, { kind: 'PRI', value: 1.6, unit: 'mg EN/MJ', comparable: false }]),
    note: 'Référence exprimée en équivalents niacine par mégajoule : pas de comparaison chiffrée sans calcul énergétique. Limites supérieures : 10 mg/j pour l’acide nicotinique, 900 mg/j pour le nicotinamide (formes de compléments).',
  },
  {
    nutrient: 'b5',
    source: 'anses2021',
    bySex: { male: [{ kind: 'AI', value: 6, unit: 'mg/j', comparable: true }], female: [{ kind: 'AI', value: 5, unit: 'mg/j', comparable: true }] },
  },
  {
    nutrient: 'b6',
    source: 'anses2021',
    bySex: {
      male: [{ kind: 'AR', value: 1.5, unit: 'mg/j', comparable: true }, { kind: 'PRI', value: 1.7, unit: 'mg/j', comparable: true }, { kind: 'UL', value: 25, unit: 'mg/j', comparable: true }],
      female: [{ kind: 'AR', value: 1.3, unit: 'mg/j', comparable: true }, { kind: 'PRI', value: 1.6, unit: 'mg/j', comparable: true }, { kind: 'UL', value: 25, unit: 'mg/j', comparable: true }],
    },
  },
  {
    nutrient: 'b9',
    source: 'anses2021',
    bySex: both([{ kind: 'AR', value: 250, unit: 'µg EFA/j', comparable: true }, { kind: 'PRI', value: 330, unit: 'µg EFA/j', comparable: true }]),
    note: 'Femmes susceptibles de débuter une grossesse : AS de 600 µg EFA/j. Limite supérieure de 1000 µg/j pour l’acide folique (forme de synthèse) uniquement.',
  },
  {
    nutrient: 'b12',
    source: 'anses2021',
    bySex: both([{ kind: 'AI', value: 4, unit: 'µg/j', comparable: true }]),
    note: 'En alimentation végétalienne, une supplémentation en vitamine B12 est nécessaire ; le journal alimentaire ne reflète pas les compléments.',
  },
];

export function referenceFor(nutrient: NutrientId): NutrientReference | undefined {
  return REFERENCES.find((r) => r.nutrient === nutrient);
}

export function referenceValuesFor(nutrient: NutrientId, sex: Sex): RefValue[] {
  const ref = referenceFor(nutrient);
  if (!ref) return [];
  return ref.bySex[sex] ?? ref.bySex.unspecified ?? [...(ref.bySex.female ?? []), ...(ref.bySex.male ?? [])];
}

/** Nutriments pour lesquels aucune référence n'a été retenue faute de source lue. */
export const NUTRIENTS_WITHOUT_REFERENCE: NutrientId[] = ['carbs', 'sugars', 'fat', 'sfa', 'mufa', 'pufa', 'ala', 'la', 'aa', 'epa', 'dha', 'manganese', 'sodium', 'betaCarotene', 'vitK2', 'folicAcid'];

export interface ReferenceContext {
  sex: Sex;
  ageBand?: '18-24' | '25+' | 'unspecified';
  ironProfile?: 'low-losses' | 'high-losses' | 'postmenopausal';
  /** Poids en kg, pour convertir la référence protéique exprimée par kg. */
  weightKg?: number;
  /** Niveau d'apport en phytates choisi pour le zinc. */
  zincPhytates?: 300 | 600 | 900;
}

/** Tranche d'âge des références à partir de l'âge (adultes uniquement). */
export function ageBandFor(age?: number): '18-24' | '25+' | 'unspecified' {
  if (!age || age < 18) return 'unspecified';
  return age < 25 ? '18-24' : '25+';
}

/**
 * Référence principale à afficher en repère : RNP si elle existe, sinon AS,
 * toujours dans une unité comparable à l'apport. Renvoie undefined si aucune
 * référence comparable n'existe ou si le profil ne permet pas de choisir
 * (ex. zinc : dépend de l'apport en phytates, non mesurable).
 */
export function primaryReference(nutrient: NutrientId, ctx: ReferenceContext): RefValue | undefined {
  if (nutrient === 'protein') {
    // RNP EFSA de 0,83 g/kg/j, convertie avec le poids indiqué par la personne.
    if (!ctx.weightKg || ctx.weightKg <= 0) return undefined;
    return { kind: 'PRI', value: Math.round(0.83 * ctx.weightKg), unit: 'g/j', comparable: true, appliesTo: `0,83 g/kg × ${ctx.weightKg} kg` };
  }
  if (nutrient === 'zinc') {
    if (!ctx.zincPhytates || ctx.sex === 'unspecified') return undefined;
    return referenceValuesFor('zinc', ctx.sex).find((v) => v.kind === 'PRI' && v.appliesTo === `apport en phytates de ${ctx.zincPhytates} mg/j`);
  }
  let values = referenceValuesFor(nutrient, ctx.sex).filter((v) => v.comparable && v.kind !== 'UL');
  if (nutrient === 'calcium') {
    const band = ctx.ageBand === '18-24' ? '18–24 ans' : '25 ans et plus';
    values = values.filter((v) => v.appliesTo === band);
  }
  if (nutrient === 'iron' && ctx.sex === 'female') {
    const label = ctx.ironProfile === 'high-losses' ? 'pertes menstruelles élevées' : ctx.ironProfile === 'postmenopausal' ? 'après la ménopause' : 'pertes menstruelles faibles à modérées';
    values = values.filter((v) => v.appliesTo === label);
  }
  if (ctx.sex === 'unspecified') {
    // Sans précision, on ne retient que les valeurs communes aux deux sexes.
    const ref = referenceFor(nutrient);
    const f = ref?.bySex.female;
    const m = ref?.bySex.male;
    if (f && m && f !== m) {
      const common = values.filter((v) => f.some((x) => x.kind === v.kind && x.value === v.value && x.appliesTo === v.appliesTo) && m.some((x) => x.kind === v.kind && x.value === v.value && x.appliesTo === v.appliesTo));
      values = common;
    }
  }
  return values.find((v) => v.kind === 'PRI') ?? values.find((v) => v.kind === 'AI');
}

export function upperLimit(nutrient: NutrientId, sex: Sex): RefValue | undefined {
  return referenceValuesFor(nutrient, sex).find((v) => v.kind === 'UL' && v.comparable);
}
