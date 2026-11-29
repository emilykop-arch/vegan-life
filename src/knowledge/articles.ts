/**
 * Articles généraux de l'encyclopédie (biodisponibilité, préparations, limites).
 * Contenu qualitatif ; chaque article renvoie aux références de knowledge/references.ts.
 */
export interface Article {
  id: string;
  title: string;
  summary: string;
  sections: { heading: string; text: string }[];
  refs: string[];
}

export const ARTICLES: Article[] = [
  {
    id: 'biodisponibilite',
    title: 'Qu’est-ce que la biodisponibilité ?',
    summary: 'Pourquoi la teneur d’un aliment ne dit pas tout, et pourquoi l’application n’affiche jamais de taux d’absorption personnel.',
    sections: [
      { heading: 'Teneur et absorption', text: 'La table CIQUAL indique la quantité d’un nutriment présente dans 100 g d’aliment. La part réellement absorbée puis utilisée par l’organisme dépend de la forme chimique du nutriment, du reste du repas, des préparations culinaires et de l’état de la personne (réserves, besoins, santé digestive).' },
      { heading: 'Ce que l’application fait', text: 'Elle calcule les apports à partir des teneurs, de façon déterministe, et signale qualitativement les associations connues pour favoriser ou limiter l’absorption (par exemple vitamine C et fer non héminique). Ces repères reposent sur des études en population : ils indiquent une tendance, pas un résultat individuel.' },
      { heading: 'Ce qu’elle ne fait pas', text: 'Elle n’estime jamais un taux d’absorption individuel : il varie fortement d’une personne à l’autre et d’un repas à l’autre, et ne peut pas être déduit d’un journal alimentaire. Seuls des examens biologiques prescrits par un professionnel de santé renseignent sur le statut réel (par exemple ferritine, vitamine B12).' },
    ],
    refs: ['hurrell2010', 'hunt2003', 'melina2016'],
  },
  {
    id: 'preparations',
    title: 'Trempage, germination, fermentation',
    summary: 'Des gestes de cuisine qui réduisent les phytates des légumineuses et céréales.',
    sections: [
      { heading: 'Les phytates', text: 'Présents dans les légumineuses, céréales complètes, oléagineux et graines, les phytates se lient au fer, au zinc et, dans une moindre mesure, au calcium, et diminuent leur absorption.' },
      { heading: 'Ce qui les réduit', text: 'Le trempage (puis rinçage), la germination, la fermentation (levain, tempeh, miso) et la cuisson réduisent la teneur en phytates, à des degrés variables selon l’aliment et la durée. Le pain au levain en contient généralement moins qu’un pain à la levure rapide.' },
      { heading: 'En pratique', text: 'Faire tremper les légumineuses sèches une nuit, jeter l’eau de trempage, privilégier parfois le levain et les aliments fermentés. Inutile de supprimer les aliments riches en phytates : ils apportent aussi fibres, protéines et minéraux.' },
    ],
    refs: ['gibson2018', 'hunt2003', 'lonnerdal2000'],
  },
  {
    id: 'associations',
    title: 'Les associations qui comptent',
    summary: 'Fer et vitamine C, thé et café, calcium et oxalates, caroténoïdes et matières grasses.',
    sections: [
      { heading: 'Fer non héminique et vitamine C', text: 'Une source de vitamine C dans le même repas (poivron, agrumes, kiwi, chou, persil) augmente l’absorption du fer d’origine végétale.' },
      { heading: 'Thé, café, cacao', text: 'Leurs polyphénols diminuent l’absorption du fer non héminique lorsqu’ils sont pris pendant le repas. Les décaler d’une heure environ limite cet effet.' },
      { heading: 'Calcium et oxalates', text: 'Le calcium des épinards, de la blette ou de la rhubarbe est peu absorbé à cause des oxalates. Celui des choux pauvres en oxalates (chou kale, chou chinois, brocoli) est bien absorbé ; celui du tofu au sulfate de calcium et des boissons enrichies (bien agitées) également.' },
      { heading: 'Caroténoïdes et matières grasses', text: 'Les caroténoïdes (carotte, patate douce, courge, légumes verts) sont mieux absorbés en présence d’un peu de matières grasses dans le repas.' },
    ],
    refs: ['hallberg1989', 'hurrell1999', 'heaney1988', 'weaver1999', 'zhao2005', 'heaney2006', 'brown2004'],
  },
  {
    id: 'b12',
    title: 'Vitamine B12 : le seul supplément indispensable',
    summary: 'Pourquoi aucun aliment végétal non enrichi ne peut être considéré comme une source fiable.',
    sections: [
      { heading: 'Le constat', text: 'La vitamine B12 est produite par des bactéries. Les aliments végétaux non enrichis (algues, spiruline, aliments fermentés) n’en apportent pas de façon fiable sous une forme active : certains contiennent des analogues inactifs.' },
      { heading: 'Ce qui est recommandé', text: 'Les sociétés savantes recommandent aux personnes végétaliennes une supplémentation en B12 ou la consommation régulière d’aliments enrichis. Le choix de la dose et de la forme se fait avec un professionnel de santé ou selon les recommandations officielles.' },
      { heading: 'Dans l’application', text: 'Les apports de B12 issus des aliments enrichis sont comptés s’ils figurent dans la base. Un supplément peut être noté dans le journal comme aliment personnalisé si tu le souhaites.' },
    ],
    refs: ['watanabe2007', 'melina2016'],
  },
  {
    id: 'omega3',
    title: 'Oméga-3 en alimentation végétale',
    summary: 'ALA, EPA, DHA : ce que les végétaux apportent et ce qu’ils n’apportent pas.',
    sections: [
      { heading: 'L’ALA', text: 'L’acide alpha-linolénique se trouve dans les graines de lin, de chia, de chanvre, les noix et l’huile de colza. L’organisme en convertit une petite partie, variable, en EPA et encore moins en DHA.' },
      { heading: 'EPA et DHA', text: 'Ils sont quasi absents des végétaux. Les huiles de micro-algues en apportent et sont une option végétale ; leur utilité dépend de la situation (grossesse, allaitement…) et se discute avec un professionnel de santé.' },
    ],
    refs: ['burdge2005', 'davis2003', 'arterburn2008'],
  },
  {
    id: 'donnees',
    title: 'D’où viennent les données ?',
    summary: 'CIQUAL 2025, Open Food Facts, références ANSES et EFSA, et la façon dont l’application traite les données manquantes.',
    sections: [
      { heading: 'Composition des aliments', text: 'Les teneurs viennent de la table CIQUAL 2025 de l’Anses (aliments végétaux uniquement) et, pour les produits scannés, d’Open Food Facts, base collaborative dont la qualité varie selon les fiches.' },
      { heading: 'Données manquantes', text: 'Une teneur absente n’est jamais remplacée par zéro ni estimée : le total est alors signalé comme partiel. Les valeurs « traces » ou « inférieures à » sont gardées comme telles et présentées sous forme de fourchette.' },
      { heading: 'Références nutritionnelles', text: 'Les repères affichés sont ceux de l’Anses (2021) et de l’EFSA (2017) pour des adultes en bonne santé. Ils concernent des populations, s’apprécient sur plusieurs semaines et ne remplacent pas un avis médical.' },
    ],
    refs: ['ciqual2025', 'anses2021', 'efsa2017', 'reg1924', 'reg1169'],
  },
];
