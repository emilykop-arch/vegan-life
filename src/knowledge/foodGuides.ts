/**
 * Fiches culinaires par famille d'aliments : utilisation, préparation,
 * conservation, substitutions. Conseils pratiques généraux (non nutritionnels).
 */
export interface FoodGuide {
  family: string;
  match: (subgroup: string, name: string) => boolean;
  kitchen: string;
  preparation: string;
  storage: string;
  substitutions: string;
}

export const FOOD_GUIDES: FoodGuide[] = [
  {
    family: 'Légumineuses',
    match: (sg) => sg === 'légumineuses',
    kitchen: 'Plats mijotés, dahls, houmous, salades, galettes, soupes. Les lentilles corail fondent à la cuisson ; les lentilles vertes et les pois chiches gardent leur forme.',
    preparation: 'Trempage de 8 à 12 heures pour les haricots et pois chiches secs (inutile pour les lentilles), puis rinçage et cuisson dans une eau nouvelle. Le trempage réduit le temps de cuisson, une partie des phytates et améliore souvent le confort digestif. Saler en fin de cuisson.',
    storage: 'Secs : un an et plus au sec, à l’abri de la lumière. Cuits : 3 à 4 jours au réfrigérateur, plusieurs mois au congélateur dans leur jus.',
    substitutions: 'Lentilles corail ↔ pois cassés ; pois chiches ↔ haricots blancs ; conserves égouttées et rincées à la place des légumineuses sèches cuites.',
  },
  {
    family: 'Céréales et pseudo-céréales',
    match: (sg) => ['pâtes, riz et céréales', 'farines'].includes(sg),
    kitchen: 'Base des repas : riz, quinoa, boulgour, sarrasin, avoine, millet, orge. Les versions complètes apportent davantage de fibres et de minéraux.',
    preparation: 'Rincer le quinoa (saponines amères). Un trempage préalable des céréales complètes raccourcit la cuisson. Cuire en grande quantité pour la semaine.',
    storage: 'Sèches : plusieurs mois dans un bocal fermé. Cuites : 3 à 4 jours au réfrigérateur ; refroidir rapidement le riz cuit.',
    substitutions: 'Boulgour ↔ quinoa ↔ couscous complet ; riz ↔ orge perlée ↔ sarrasin.',
  },
  {
    family: 'Oléagineux et graines',
    match: (sg) => sg === 'fruits à coque et graines oléagineuses',
    kitchen: 'En topping, pestos, crèmes végétales (cajou trempée et mixée), purées (tahin, purée d’amande), pâtisseries.',
    preparation: 'Torréfier à sec quelques minutes pour développer les arômes. Moudre les graines de lin juste avant usage. Le trempage des noix de cajou permet d’obtenir des sauces très lisses.',
    storage: 'Riches en matières grasses, ils rancissent : bocal fermé au frais, au réfrigérateur pour les graines moulues.',
    substitutions: 'Cajou ↔ amandes émondées (crèmes) ; tahin ↔ purée d’amande ou de cacahuète ; graines de chia ↔ lin moulu (liant).',
  },
  {
    family: 'Fruits',
    match: (sg) => sg === 'fruits',
    kitchen: 'Crus, en salade, compotes, smoothies, desserts, ou en touche acide dans les plats salés.',
    preparation: 'Laver juste avant consommation. Le jus de citron limite le brunissement des fruits coupés.',
    storage: 'Bananes, pommes et avocats dégagent de l’éthylène qui accélère le mûrissement des voisins. Les fruits très mûrs se congèlent en morceaux pour les smoothies.',
    substitutions: 'Fruits frais ↔ surgelés (souvent cueillis à maturité) ; banane écrasée ↔ compote dans les gâteaux.',
  },
  {
    family: 'Légumes',
    match: (sg) => ['légumes', 'pommes de terre et autres tubercules'].includes(sg),
    kitchen: 'Rôtis, sautés, en soupe, crus râpés, en purée, en gratin végétal.',
    preparation: 'Les cuissons courtes (vapeur, wok) et le peu d’eau préservent mieux les vitamines hydrosolubles. Les fanes et épluchures propres se valorisent en bouillon.',
    storage: 'Légumes-feuilles enveloppés dans un linge humide au réfrigérateur ; tubercules et oignons au frais, au sec et à l’obscurité.',
    substitutions: 'Kale ↔ chou vert ↔ blettes ; courge butternut ↔ potiron ↔ patate douce.',
  },
  {
    family: 'Produits végétaux transformés',
    match: (sg, name) => ['ingrédients pour végétariens', 'tartinables végétariens', 'charcuteries et alternatives végétales'].includes(sg) || /tofu|tempeh|seitan/i.test(name),
    kitchen: 'Tofu ferme (sautés, grillades), tofu soyeux (desserts, sauces), tempeh (marinades), seitan (émincés), protéines texturées (bolognaise).',
    preparation: 'Presser le tofu ferme pour qu’il dore et absorbe les marinades. Mariner le tempeh au moins 15 minutes ; une cuisson vapeur préalable adoucit son goût.',
    storage: 'Après ouverture, tofu immergé dans de l’eau renouvelée, 3 à 4 jours. Le tofu ferme se congèle (texture plus spongieuse, idéale pour les marinades).',
    substitutions: 'Tofu ↔ tempeh ↔ seitan selon la texture recherchée ; tofu soyeux ↔ crème de cajou dans les desserts.',
  },
  {
    family: 'Alternatives végétales',
    match: (sg, name) => /alternatives végétales/.test(sg) || /^boisson (à l|au|végétale)/i.test(name),
    kitchen: 'Boissons végétales pour le petit-déjeuner, les sauces et la pâtisserie ; desserts et yaourts végétaux.',
    preparation: 'Bien agiter les boissons enrichies : le calcium ajouté peut se déposer au fond. La boisson au soja est la plus riche en protéines et la plus polyvalente en cuisine.',
    storage: 'Fermées : à température ambiante. Ouvertes : 3 à 5 jours au réfrigérateur.',
    substitutions: 'Soja ↔ avoine (plus douce, moins protéinée) ↔ amande ; préférer une version enrichie en calcium pour remplacer le lait.',
  },
  {
    family: 'Épices et aromates',
    match: (sg) => ['épices', 'herbes', 'condiments'].includes(sg),
    kitchen: 'Ils donnent du caractère aux plats végétaux : cumin, curcuma, paprika fumé, gingembre, herbes fraîches, levure maltée, miso.',
    preparation: 'Torréfier les épices entières à sec ou dans l’huile chaude pour libérer leurs arômes. Ajouter les herbes fraîches en fin de cuisson.',
    storage: 'Épices moulues : à l’abri de la lumière, à renouveler chaque année. Herbes fraîches : en bouquet dans un verre d’eau ou hachées et congelées dans de l’huile.',
    substitutions: 'Coriandre ↔ persil plat ; paprika fumé ↔ piment chipotle ; herbes fraîches ↔ séchées (environ trois fois moins).',
  },
  {
    family: 'Algues',
    match: (sg) => sg === 'algues',
    kitchen: 'Nori (makis, chips), wakame (soupes miso, salades), kombu (cuisson des légumineuses, bouillon dashi).',
    preparation: 'Réhydrater quelques minutes. Utiliser avec modération : la teneur en iode des algues est très variable.',
    storage: 'Sèches, dans un bocal hermétique, plusieurs mois.',
    substitutions: 'Wakame ↔ dulse ; nori ↔ feuilles de riz pour les rouleaux.',
  },
  {
    family: 'Huiles',
    match: (sg) => sg === 'huiles et graisses végétales',
    kitchen: 'Colza, noix et lin pour l’assaisonnement (riches en oméga-3, à ne pas chauffer) ; olive et tournesol oléique pour la cuisson.',
    preparation: 'Les huiles riches en oméga-3 sont fragiles à la chaleur : les ajouter hors du feu.',
    storage: 'À l’abri de la lumière ; huiles de lin et de noix au réfrigérateur après ouverture.',
    substitutions: 'Huile de colza ↔ huile de noix en assaisonnement.',
  },
];

export function guideFor(subgroup = '', name = ''): FoodGuide | undefined {
  return FOOD_GUIDES.find((g) => g.match(subgroup, name));
}
