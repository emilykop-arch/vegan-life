/**
 * Analyse des associations alimentaires d'un repas.
 *
 * Le moteur identifie des associations décrites dans la littérature et les
 * explique de façon qualitative. Il ne calcule JAMAIS de taux d'absorption :
 * aucun pourcentage fiable et applicable à une personne n'existe pour un repas
 * donné. Chaque observation précise : facteurs favorables / défavorables,
 * niveau de preuve, incertitudes, références.
 *
 * Les suggestions sont facultatives et formulées comme telles.
 */
import type { FoodComposition } from './types';
import { foodTags, type FoodTag } from './foodTags';
import type { EvidenceLevel } from '../knowledge/references';
import type { NutrientId } from './nutrients';

export type InsightKind = 'favorable' | 'attention' | 'info' | 'suggestion';

export interface MealInsight {
  id: string;
  kind: InsightKind;
  nutrients: NutrientId[];
  title: string;
  text: string;
  foods: string[];
  evidence: EvidenceLevel;
  uncertainty?: string;
  refs: string[];
}

export interface MealFood {
  food: FoodComposition;
  /** Masse en g si connue (n'influence que l'affichage, pas la détection). */
  grams?: number;
}

export interface AnalysisOptions {
  /** Aliments disponibles pour formuler des suggestions (ex. aliments appréciés). */
  suggestionPool?: FoodComposition[];
  /** Mots à éviter dans les suggestions (aliments détestés, allergies). */
  avoid?: string[];
  includeSuggestions?: boolean;
}

const list = (names: string[]) => {
  const uniq = [...new Set(names)];
  if (uniq.length <= 1) return uniq.join('');
  return `${uniq.slice(0, -1).join(', ')} et ${uniq[uniq.length - 1]}`;
};

const shortName = (name: string) => name.split(',')[0].trim();

export function analyzeMeal(foods: MealFood[], opts: AnalysisOptions = {}): MealInsight[] {
  const tagged = foods.map((f) => ({ ...f, tags: foodTags(f.food), short: shortName(f.food.name) }));
  const withTag = (t: FoodTag) => tagged.filter((f) => f.tags.has(t));
  const names = (t: FoodTag) => withTag(t).map((f) => f.short);
  const out: MealInsight[] = [];

  const ironSources = withTag('source-iron');
  const vitC = withTag('source-vitC');
  const polyDrinks = withTag('polyphenol-drink');
  const phytates = withTag('phytate-rich');
  const fermented = [...withTag('fermented'), ...withTag('sprouted')];

  // 1. Fer non héminique + vitamine C
  if (ironSources.length && vitC.length) {
    out.push({
      id: 'iron-vitc',
      kind: 'favorable',
      nutrients: ['iron', 'vitC'],
      title: 'Fer végétal et vitamine C dans le même repas',
      text: `${list(names('source-iron'))} apporte${ironSources.length > 1 ? 'nt' : ''} du fer non héminique. ${list(names('source-vitC'))} apporte${vitC.length > 1 ? 'nt' : ''} de la vitamine C, qui favorise l’absorption du fer non héminique lorsqu’elle est consommée au cours du même repas.`,
      foods: [...names('source-iron'), ...names('source-vitC')],
      evidence: 'high',
      uncertainty: 'L’effet est bien établi sur l’absorption d’un repas isolé ; son ampleur varie selon la composition du repas et le statut en fer de chacun. La cuisson prolongée réduit la teneur en vitamine C.',
      refs: ['hallberg1989', 'hurrell2010'],
    });
  }

  // 2. Fer + boissons riches en polyphénols
  if (ironSources.length && polyDrinks.length) {
    out.push({
      id: 'iron-polyphenols',
      kind: 'attention',
      nutrients: ['iron'],
      title: 'Thé, café ou cacao pendant le repas',
      text: `${list(names('polyphenol-drink'))} contient des polyphénols qui peuvent réduire l’absorption du fer non héminique apporté par ${list(names('source-iron'))}. Si tu le souhaites, les consommer à distance du repas (par exemple une heure avant ou après) limite cet effet.`,
      foods: [...names('polyphenol-drink'), ...names('source-iron')],
      evidence: 'high',
      uncertainty: 'L’inhibition est démontrée sur des repas tests ; l’effet à long terme sur le statut en fer est moins net et dépend de l’ensemble de l’alimentation.',
      refs: ['hurrell1999', 'hurrell2010'],
    });
  }

  // 3. Phytates (fer, zinc)
  if (phytates.length) {
    const zinc = withTag('source-zinc').map((f) => f.short);
    out.push({
      id: 'phytates',
      kind: 'info',
      nutrients: ['iron', 'zinc', 'calcium'],
      title: 'Aliments riches en phytates',
      text: `${list(phytates.map((f) => f.short))} ${phytates.length > 1 ? 'appartiennent' : 'appartient'} à des familles d’aliments (légumineuses, céréales complètes, oléagineux, graines) naturellement riches en phytates. Les phytates se lient au fer et au zinc${zinc.length ? ` (dont le zinc apporté par ${list(zinc)})` : ''} et peuvent réduire leur absorption. Le trempage, la germination, la fermentation et la panification au levain diminuent leur teneur.`,
      foods: phytates.map((f) => f.short),
      evidence: 'high',
      uncertainty: 'Les tables de composition ne fournissent pas la teneur en phytates des aliments : Vegan Life ne peut pas la quantifier. L’effet dépend de la préparation et de l’ensemble du repas.',
      refs: ['gibson2018', 'lonnerdal2000', 'hunt2003'],
    });
  }

  // 4. Aliments fermentés ou germés
  if (fermented.length) {
    out.push({
      id: 'fermented',
      kind: 'favorable',
      nutrients: ['iron', 'zinc'],
      title: 'Préparation fermentée ou germée',
      text: `${list(fermented.map((f) => f.short))} : la fermentation et la germination dégradent une partie des phytates, ce qui peut améliorer la biodisponibilité du fer et du zinc.`,
      foods: fermented.map((f) => f.short),
      evidence: 'moderate',
      uncertainty: 'L’ampleur de la réduction varie fortement selon le procédé, la durée et l’aliment.',
      refs: ['gibson2018', 'hurrell2010'],
    });
  }

  // 5. Calcium et oxalates
  const oxalates = withTag('oxalate-rich');
  if (oxalates.length) {
    out.push({
      id: 'calcium-oxalates',
      kind: 'info',
      nutrients: ['calcium'],
      title: 'Calcium et oxalates',
      text: `${list(oxalates.map((f) => f.short))} contient du calcium, mais aussi beaucoup d’oxalates, qui le rendent peu absorbable. Ce calcium ne doit pas être considéré comme équivalent à celui d’autres sources végétales.`,
      foods: oxalates.map((f) => f.short),
      evidence: 'high',
      uncertainty: 'Les oxalates affectent surtout le calcium du même aliment ; leur effet sur les autres aliments du repas est plus faible.',
      refs: ['heaney1988', 'weaver1999'],
    });
  }
  const lowOx = withTag('low-oxalate-greens').filter((f) => f.tags.has('source-calcium'));
  if (lowOx.length) {
    out.push({
      id: 'calcium-low-oxalate',
      kind: 'favorable',
      nutrients: ['calcium'],
      title: 'Légumes verts pauvres en oxalates',
      text: `${list(lowOx.map((f) => f.short))} : le calcium des choux et légumes verts pauvres en oxalates est relativement bien absorbé, mais leur teneur par portion reste modeste.`,
      foods: lowOx.map((f) => f.short),
      evidence: 'moderate',
      refs: ['weaver1999'],
    });
  }
  const fortified = withTag('calcium-fortified');
  if (fortified.length) {
    out.push({
      id: 'calcium-fortified',
      kind: 'info',
      nutrients: ['calcium'],
      title: 'Produit enrichi en calcium',
      text: `${list(fortified.map((f) => f.short))} est enrichi en calcium. La biodisponibilité dépend du sel de calcium utilisé (le carbonate de calcium dans une boisson au soja s’est montré équivalent au lait de vache dans une étude) et de l’agitation du produit : le calcium ajouté peut se déposer au fond de la brique.`,
      foods: fortified.map((f) => f.short),
      evidence: 'moderate',
      uncertainty: 'Vérifie l’étiquette : la forme et la quantité de calcium varient selon les marques.',
      refs: ['zhao2005', 'heaney2006'],
    });
  }
  const tofuCa = withTag('calcium-tofu');
  if (tofuCa.length) {
    out.push({
      id: 'calcium-tofu',
      kind: 'info',
      nutrients: ['calcium'],
      title: 'Tofu et calcium',
      text: `${list(tofuCa.map((f) => f.short))} : la teneur en calcium du tofu dépend surtout du coagulant. Un tofu préparé avec du sulfate de calcium en contient bien davantage qu’un tofu au nigari (chlorure de magnésium). La valeur CIQUAL est une moyenne : vérifie l’étiquette.`,
      foods: tofuCa.map((f) => f.short),
      evidence: 'moderate',
      refs: ['weaver1999', 'ciqual2025'],
    });
  }

  // 6. Calcium élevé et fer dans le même repas
  if (ironSources.length && fortified.length) {
    out.push({
      id: 'calcium-iron',
      kind: 'info',
      nutrients: ['calcium', 'iron'],
      title: 'Calcium et fer dans le même repas',
      text: 'Dans des études sur repas isolés, de fortes quantités de calcium réduisent l’absorption du fer. À long terme, cet effet semble faible sur le statut en fer.',
      foods: [...fortified.map((f) => f.short), ...ironSources.map((f) => f.short)],
      evidence: 'limited',
      uncertainty: 'Les résultats des études à long terme sont discordants.',
      refs: ['lonnerdal2010'],
    });
  }

  // 7. Complémentarité des protéines
  const proteins = withTag('protein-family');
  const grains = tagged.filter((f) => /(pâtes, riz et céréales|pains et assimilés|farines)/.test(f.food.subgroup ?? ''));
  const legumes = proteins.filter((f) => f.food.subgroup === 'légumineuses' || /soja|tofu|tempeh|lentille|pois chiche|haricot/.test(f.food.name.toLowerCase()));
  if (proteins.length >= 2 || (legumes.length && grains.length)) {
    const all = [...new Set([...proteins, ...grains].map((f) => f.short))];
    out.push({
      id: 'protein-diversity',
      kind: 'favorable',
      nutrients: ['protein'],
      title: 'Plusieurs sources de protéines végétales',
      text: `${list(all)} : associer légumineuses, céréales et oléagineux diversifie les acides aminés apportés. Il n’est pas nécessaire de les réunir dans le même repas : la variété sur la journée suffit.`,
      foods: all,
      evidence: 'high',
      refs: ['young1994', 'melina2016'],
    });
  }

  // 8. Oméga-3
  const omega3 = withTag('source-omega3');
  if (omega3.length) {
    out.push({
      id: 'omega3',
      kind: 'info',
      nutrients: ['ala', 'epa', 'dha'],
      title: 'Source d’oméga-3 ALA',
      text: `${list(omega3.map((f) => f.short))} apporte de l’acide alpha-linolénique (ALA). L’organisme n’en convertit qu’une petite fraction, variable, en EPA et encore moins en DHA. Vegan Life affiche l’ALA tel quel et n’ajoute aucune conversion estimée aux apports d’EPA et de DHA.`,
      foods: omega3.map((f) => f.short),
      evidence: 'moderate',
      uncertainty: 'Les taux de conversion publiés varient selon les études, le sexe et l’apport en oméga-6 ; ils ne sont pas applicables individuellement.',
      refs: ['burdge2005', 'davis2003'],
    });
  }

  // 9. Caroténoïdes et matières grasses
  const carotenoids = withTag('source-vitA');
  if (carotenoids.length) {
    const fats = withTag('fat-source');
    out.push(
      fats.length
        ? {
            id: 'carotenoids-fat',
            kind: 'favorable',
            nutrients: ['vitA', 'vitE', 'vitK1'],
            title: 'Vitamines liposolubles et matières grasses',
            text: `${list(carotenoids.map((f) => f.short))} apporte des caroténoïdes (précurseurs de vitamine A). La présence de matières grasses (${list(fats.map((f) => f.short))}) dans le repas favorise leur absorption.`,
            foods: [...carotenoids.map((f) => f.short), ...fats.map((f) => f.short)],
            evidence: 'moderate',
            refs: ['brown2004'],
          }
        : {
            id: 'carotenoids-nofat',
            kind: 'suggestion',
            nutrients: ['vitA'],
            title: 'Caroténoïdes sans matière grasse identifiée',
            text: `${list(carotenoids.map((f) => f.short))} apporte des caroténoïdes. Un filet d’huile, quelques oléagineux ou un avocat dans le repas peuvent favoriser leur absorption, si tu le souhaites.`,
            foods: carotenoids.map((f) => f.short),
            evidence: 'moderate',
            refs: ['brown2004'],
          },
    );
  }

  // 10. Algues et iode
  const algae = withTag('algae');
  if (algae.length) {
    out.push({
      id: 'algae-iodine',
      kind: 'attention',
      nutrients: ['iodine'],
      title: 'Algues : teneur en iode très variable',
      text: `${list(algae.map((f) => f.short))} : la teneur en iode des algues varie énormément selon l’espèce et la préparation. Certaines algues brunes (comme le kombu) peuvent en contenir de très grandes quantités.`,
      foods: algae.map((f) => f.short),
      evidence: 'high',
      refs: ['anses2018algues'],
    });
  }

  // 11. Noix du Brésil
  const brazil = withTag('brazil-nut');
  if (brazil.length) {
    out.push({
      id: 'brazil-selenium',
      kind: 'info',
      nutrients: ['selenium'],
      title: 'Noix du Brésil et sélénium',
      text: 'Les noix du Brésil sont très riches en sélénium, avec une teneur extrêmement variable selon leur origine. Quelques noix suffisent à fournir un apport important.',
      foods: brazil.map((f) => f.short),
      evidence: 'moderate',
      refs: ['thomson2008'],
    });
  }

  // 12. Suggestion facultative : vitamine C pour le fer
  if (opts.includeSuggestions !== false && ironSources.length && !vitC.length) {
    const avoid = (opts.avoid ?? []).map((a) => a.toLowerCase());
    const pool = (opts.suggestionPool ?? []).filter((f) => foodTags(f).has('source-vitC') && !avoid.some((a) => a && f.name.toLowerCase().includes(a)));
    const examples = pool.slice(0, 3).map((f) => shortName(f.name).toLowerCase());
    out.push({
      id: 'suggest-vitc',
      kind: 'suggestion',
      nutrients: ['iron', 'vitC'],
      title: 'Idée facultative pour le fer',
      text: `Ton repas contient ${list(names('source-iron').map((n) => n.toLowerCase()))}, qui apporte${ironSources.length > 1 ? 'nt' : ''} du fer non héminique. Ajouter une source de vitamine C${examples.length ? `, comme ${list(examples)},` : ''} peut favoriser son absorption.`,
      foods: names('source-iron'),
      evidence: 'high',
      refs: ['hallberg1989', 'hurrell2010'],
    });
  }

  // 13. Zinc et phytates (formulation dédiée quand un aliment est à la fois source de zinc et riche en phytates)
  const zincPhyt = tagged.filter((f) => f.tags.has('source-zinc') && f.tags.has('phytate-rich'));
  if (zincPhyt.length) {
    out.push({
      id: 'zinc-phytates',
      kind: 'info',
      nutrients: ['zinc'],
      title: 'Zinc et phytates',
      text: `${list(zincPhyt.map((f) => f.short))} apporte notamment du zinc. Sa teneur en phytates peut toutefois influencer sa biodisponibilité. C’est pourquoi les références en zinc sont plus élevées lorsque l’alimentation est riche en phytates.`,
      foods: zincPhyt.map((f) => f.short),
      evidence: 'high',
      refs: ['lonnerdal2000', 'anses2021'],
    });
  }

  return out;
}
