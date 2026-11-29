/**
 * Encyclopédie de nutrition végétale : rôle, sources, biodisponibilité, points
 * de vigilance. Contenu qualitatif, rédigé à partir des références citées.
 * Aucun taux d'absorption individuel n'est donné.
 */
import type { NutrientId } from '../engine/nutrients';
import type { EvidenceLevel } from './references';

export interface AbsorptionFactor {
  text: string;
  evidence: EvidenceLevel;
}

export interface NutrientInfo {
  id: NutrientId;
  role: string;
  plantSources: string;
  favorable?: AbsorptionFactor[];
  unfavorable?: AbsorptionFactor[];
  bioavailability?: string;
  vigilance?: string;
  uncertainty?: string;
  refs: string[];
}

export const NUTRIENT_INFO: Partial<Record<NutrientId, NutrientInfo>> = {
  protein: {
    id: 'protein',
    role: 'Les protéines fournissent les acides aminés nécessaires à la construction et au renouvellement des tissus, des enzymes, des hormones et des anticorps.',
    plantSources: 'Légumineuses (lentilles, pois chiches, haricots, pois), soja et dérivés (tofu, tempeh, boissons), seitan, oléagineux et graines, céréales (notamment complètes), quinoa.',
    bioavailability: 'La digestibilité des protéines végétales est un peu plus faible que celle des protéines animales et varie selon l’aliment et sa préparation (cuisson, trempage, fermentation). Les légumineuses sont relativement pauvres en méthionine, les céréales en lysine : varier les sources sur la journée suffit à couvrir l’ensemble des acides aminés indispensables.',
    favorable: [
      { text: 'Diversité des sources (légumineuses, céréales, oléagineux) au fil de la journée.', evidence: 'high' },
      { text: 'Cuisson, trempage et fermentation, qui améliorent la digestibilité.', evidence: 'moderate' },
    ],
    vigilance: 'La référence de l’EFSA est exprimée par kilogramme de masse corporelle ; Vegan Life ne demande pas ton poids et affiche donc les apports et leurs sources sans les comparer à un chiffre.',
    refs: ['young1994', 'melina2016', 'efsa2017'],
  },
  fiber: {
    id: 'fiber',
    role: 'Les fibres alimentaires contribuent au transit intestinal, nourrissent le microbiote et participent à la sensation de satiété.',
    plantSources: 'Légumineuses, céréales complètes, fruits, légumes, oléagineux et graines (lin, chia).',
    vigilance: 'Une alimentation végétale apporte souvent beaucoup de fibres. Une augmentation rapide peut s’accompagner d’inconfort digestif passager.',
    refs: ['efsa2017'],
  },
  iron: {
    id: 'iron',
    role: 'Le fer entre dans la composition de l’hémoglobine, qui transporte l’oxygène, et de nombreuses enzymes.',
    plantSources: 'Légumineuses, tofu et tempeh, graines de courge et de sésame, céréales complètes, quinoa, légumes à feuilles, fruits secs.',
    bioavailability: 'Les végétaux contiennent uniquement du fer non héminique, dont l’absorption dépend fortement de la composition du repas et du statut en fer de la personne : l’organisme absorbe davantage quand ses réserves sont basses.',
    favorable: [
      { text: 'Vitamine C consommée au même repas (agrumes, kiwi, poivron, brocoli, persil).', evidence: 'high' },
      { text: 'Fermentation, germination, trempage et levain, qui réduisent les phytates.', evidence: 'moderate' },
    ],
    unfavorable: [
      { text: 'Phytates (légumineuses, céréales complètes, oléagineux).', evidence: 'high' },
      { text: 'Polyphénols du thé, du café et du cacao consommés pendant le repas.', evidence: 'high' },
      { text: 'Fortes quantités de calcium au même repas (effet observé sur repas isolés, faible à long terme).', evidence: 'limited' },
    ],
    vigilance: 'Les besoins sont plus élevés en cas de pertes menstruelles importantes. Seule une analyse de sang interprétée par un·e professionnel·le permet de connaître ton statut en fer.',
    uncertainty: 'Aucun pourcentage d’absorption applicable à un repas ou à une personne ne peut être déduit du journal.',
    refs: ['hurrell2010', 'hallberg1989', 'hurrell1999', 'hunt2003', 'gibson2018', 'lonnerdal2010', 'anses2021'],
  },
  zinc: {
    id: 'zinc',
    role: 'Le zinc participe à l’activité de nombreuses enzymes, à l’immunité, à la cicatrisation et à la croissance.',
    plantSources: 'Graines de courge, sésame et tahin, légumineuses, tofu et tempeh, oléagineux (cajou), céréales complètes, avoine.',
    bioavailability: 'Les phytates réduisent nettement l’absorption du zinc. C’est pourquoi l’Anses fixe des références plus élevées lorsque l’apport en phytates est élevé.',
    favorable: [
      { text: 'Trempage des légumineuses et des céréales, puis rejet de l’eau de trempage.', evidence: 'moderate' },
      { text: 'Germination et fermentation (tempeh, miso, pain au levain).', evidence: 'moderate' },
      { text: 'Présence de protéines dans le repas.', evidence: 'moderate' },
    ],
    unfavorable: [{ text: 'Phytates des céréales complètes, légumineuses et oléagineux.', evidence: 'high' }],
    uncertainty: 'Les tables de composition ne donnent pas la teneur en phytates : l’application affiche les trois niveaux de référence plutôt que d’en choisir un.',
    refs: ['lonnerdal2000', 'gibson2018', 'hunt2003', 'anses2021'],
  },
  calcium: {
    id: 'calcium',
    role: 'Le calcium est le principal minéral des os et des dents ; il intervient aussi dans la contraction musculaire et la transmission nerveuse.',
    plantSources: 'Boissons et desserts végétaux enrichis, tofu préparé au sulfate de calcium, choux (kale, pak choï, brocoli), amandes, graines de sésame, figues sèches, certaines eaux minérales.',
    bioavailability: 'Toutes les sources ne se valent pas : le calcium des légumes riches en oxalates (épinards, blettes, oseille, rhubarbe) est très peu absorbé, alors que celui des choux pauvres en oxalates l’est relativement bien. Pour les produits enrichis, la forme du calcium ajouté compte, ainsi que l’agitation de la brique.',
    favorable: [
      { text: 'Choux et légumes verts pauvres en oxalates.', evidence: 'moderate' },
      { text: 'Boissons au soja enrichies en carbonate de calcium, bien agitées.', evidence: 'moderate' },
    ],
    unfavorable: [
      { text: 'Oxalates (épinards, blettes, oseille, rhubarbe).', evidence: 'high' },
      { text: 'Phytates en grande quantité.', evidence: 'moderate' },
    ],
    vigilance: 'La teneur en calcium du tofu varie fortement selon le coagulant : vérifie l’étiquette.',
    refs: ['weaver1999', 'heaney1988', 'zhao2005', 'heaney2006', 'anses2021'],
  },
  magnesium: {
    id: 'magnesium',
    role: 'Le magnésium intervient dans plus de 300 réactions enzymatiques, dans la production d’énergie cellulaire et le fonctionnement musculaire.',
    plantSources: 'Oléagineux et graines, légumineuses, céréales complètes, cacao, légumes verts, certaines eaux minérales.',
    bioavailability: 'Les phytates peuvent réduire un peu son absorption, mais les aliments végétaux en sont généralement riches.',
    refs: ['anses2021', 'hunt2003'],
  },
  iodine: {
    id: 'iodine',
    role: 'L’iode est indispensable à la fabrication des hormones thyroïdiennes.',
    plantSources: 'Sel iodé, algues (teneur très variable), certains produits enrichis. Les végétaux terrestres en contiennent peu et de façon dépendante du sol.',
    vigilance: 'En alimentation végétale, l’iode mérite une attention particulière : le sel iodé est une source simple. Les algues peuvent au contraire apporter des quantités excessives et très variables.',
    refs: ['anses2018algues', 'anses2021', 'melina2016'],
  },
  selenium: {
    id: 'selenium',
    role: 'Le sélénium entre dans la composition d’enzymes antioxydantes et participe au fonctionnement de la thyroïde.',
    plantSources: 'Noix du Brésil, céréales, légumineuses, champignons. La teneur des végétaux dépend beaucoup du sol de culture.',
    vigilance: 'Les noix du Brésil sont extrêmement riches et variables : quelques noix suffisent, et une consommation quotidienne importante peut dépasser la limite de sécurité.',
    refs: ['thomson2008', 'anses2021'],
  },
  potassium: {
    id: 'potassium',
    role: 'Le potassium participe à l’équilibre hydrique, à la transmission nerveuse et à la contraction musculaire, dont celle du cœur.',
    plantSources: 'Légumineuses, pommes de terre, légumes, fruits (banane, abricot sec), oléagineux.',
    refs: ['anses2021'],
  },
  phosphorus: {
    id: 'phosphorus',
    role: 'Le phosphore participe, avec le calcium, à la minéralisation osseuse et entre dans la composition de l’ADN et des membranes.',
    plantSources: 'Légumineuses, céréales complètes, oléagineux et graines.',
    bioavailability: 'Dans les graines, une grande partie du phosphore est stockée sous forme de phytates, moins bien absorbée.',
    refs: ['anses2021'],
  },
  vitC: {
    id: 'vitC',
    role: 'La vitamine C est antioxydante, participe à la synthèse du collagène et favorise l’absorption du fer non héminique.',
    plantSources: 'Poivron, kiwi, agrumes, fraises, choux, brocoli, persil.',
    bioavailability: 'Sensible à la chaleur, à l’oxydation et soluble dans l’eau de cuisson : les crudités et les cuissons courtes la préservent mieux.',
    refs: ['anses2021', 'hallberg1989'],
  },
  vitA: {
    id: 'vitA',
    role: 'La vitamine A intervient dans la vision, l’immunité et le renouvellement des cellules de la peau et des muqueuses.',
    plantSources: 'Les végétaux apportent des caroténoïdes précurseurs (bêta-carotène) : carotte, patate douce, courges, légumes verts, mangue, abricot.',
    bioavailability: 'La conversion du bêta-carotène en vitamine A varie selon les personnes. Son absorption est meilleure en présence de matières grasses et lorsque l’aliment est cuit ou mixé.',
    favorable: [{ text: 'Matières grasses dans le repas, cuisson, mixage.', evidence: 'moderate' }],
    refs: ['brown2004', 'anses2021'],
  },
  vitD: {
    id: 'vitD',
    role: 'La vitamine D permet l’absorption du calcium et participe à la santé osseuse et musculaire.',
    plantSources: 'Peu présente dans les végétaux : champignons exposés aux UV, produits enrichis. La principale source est la synthèse cutanée au soleil.',
    vigilance: 'Le journal alimentaire ne reflète pas l’exposition au soleil ni les compléments. En hiver, une supplémentation est souvent discutée avec un·e professionnel·le.',
    refs: ['anses2021', 'melina2016'],
  },
  vitE: {
    id: 'vitE',
    role: 'La vitamine E protège les membranes cellulaires de l’oxydation.',
    plantSources: 'Huiles végétales (tournesol, colza), amandes, noisettes, graines de tournesol, avocat.',
    bioavailability: 'Liposoluble : absorbée avec les matières grasses du repas.',
    refs: ['anses2021'],
  },
  vitK1: {
    id: 'vitK1',
    role: 'La vitamine K participe à la coagulation sanguine et au métabolisme osseux.',
    plantSources: 'Légumes à feuilles vertes (chou kale, épinards, persil, brocoli), huiles végétales.',
    vigilance: 'En cas de traitement anticoagulant de type antivitamine K, la régularité des apports compte : parles-en à ton médecin.',
    refs: ['anses2021'],
  },
  b12: {
    id: 'b12',
    role: 'La vitamine B12 est indispensable à la formation des globules rouges et au fonctionnement du système nerveux.',
    plantSources: 'Aucune source végétale non enrichie n’est fiable. Certains produits sont enrichis (boissons végétales, levures). Les algues comme la spiruline contiennent surtout des analogues inactifs.',
    vigilance: 'En alimentation végétalienne, une supplémentation en vitamine B12 est nécessaire. Le journal n’intègre pas les compléments.',
    refs: ['watanabe2007', 'melina2016', 'anses2021'],
  },
  b9: {
    id: 'b9',
    role: 'Les folates participent à la synthèse de l’ADN et à la division cellulaire ; ils sont essentiels en début de grossesse.',
    plantSources: 'Légumineuses, légumes à feuilles, asperges, avocat, agrumes, levure de bière.',
    bioavailability: 'Sensibles à la chaleur et à la lumière. L’acide folique de synthèse (enrichissement) est mieux absorbé que les folates naturels : c’est pourquoi CIQUAL exprime le total en équivalents folates alimentaires.',
    refs: ['anses2021'],
  },
  b1: { id: 'b1', role: 'La thiamine intervient dans l’utilisation des glucides pour produire de l’énergie.', plantSources: 'Céréales complètes, légumineuses, graines de tournesol, levure de bière.', refs: ['anses2021'] },
  b2: { id: 'b2', role: 'La riboflavine participe aux réactions de production d’énergie et au métabolisme du fer.', plantSources: 'Amandes, champignons, levure de bière, produits enrichis, légumes verts.', refs: ['anses2021'] },
  b3: { id: 'b3', role: 'La niacine intervient dans le métabolisme énergétique et la santé de la peau.', plantSources: 'Céréales complètes, légumineuses, arachides, champignons.', bioavailability: 'L’organisme fabrique aussi de la niacine à partir d’un acide aminé, le tryptophane, non comptabilisé ici.', refs: ['anses2021'] },
  b5: { id: 'b5', role: 'L’acide pantothénique participe au métabolisme des glucides, lipides et protéines.', plantSources: 'Présent dans la plupart des aliments : champignons, avocat, légumineuses, céréales complètes.', refs: ['anses2021'] },
  b6: { id: 'b6', role: 'La vitamine B6 intervient dans le métabolisme des acides aminés et le système nerveux.', plantSources: 'Pois chiches, pommes de terre, banane, céréales complètes, pistaches.', refs: ['anses2021'] },
  ala: {
    id: 'ala',
    role: 'L’acide alpha-linolénique (ALA) est l’acide gras oméga-3 indispensable : l’organisme ne sait pas le fabriquer.',
    plantSources: 'Graines de lin (moulues) et huile de lin, graines de chia, huile de colza, noix, graines de chanvre.',
    bioavailability: 'Une petite fraction, variable, de l’ALA est convertie en EPA, et une fraction encore plus faible en DHA. La conversion semble plus élevée chez les femmes et peut être limitée par un apport élevé en oméga-6. Les graines de lin entières sont mal digérées : mieux vaut les moudre.',
    favorable: [{ text: 'Graines de lin moulues plutôt qu’entières.', evidence: 'moderate' }],
    unfavorable: [{ text: 'Apport très élevé en acide linoléique (oméga-6), en compétition pour les mêmes enzymes.', evidence: 'limited' }],
    vigilance: 'Vegan Life distingue l’ALA apporté par l’alimentation et ne transforme jamais l’ALA en EPA ou DHA dans ses calculs.',
    uncertainty: 'Les taux de conversion publiés varient fortement selon les études et ne sont pas applicables à une personne.',
    refs: ['burdge2005', 'davis2003'],
  },
  epa: {
    id: 'epa',
    role: 'L’EPA est un oméga-3 à longue chaîne impliqué notamment dans la régulation de l’inflammation.',
    plantSources: 'Quasi absent des végétaux terrestres. Présent dans certaines huiles de microalgues (compléments, produits enrichis).',
    refs: ['davis2003', 'arterburn2008'],
  },
  dha: {
    id: 'dha',
    role: 'Le DHA est un oméga-3 à longue chaîne, constituant majeur du cerveau et de la rétine.',
    plantSources: 'Huile de microalgues (compléments, produits enrichis). Les capsules d’huile d’algue se sont montrées équivalentes au saumon cuit pour élever le DHA sanguin dans une étude.',
    refs: ['arterburn2008', 'davis2003'],
  },
  la: {
    id: 'la',
    role: 'L’acide linoléique (LA) est l’oméga-6 indispensable ; il participe à la structure des membranes cellulaires.',
    plantSources: 'Huiles de tournesol, de pépins de raisin, de maïs, de soja, graines de tournesol, noix.',
    refs: ['davis2003'],
  },
};
