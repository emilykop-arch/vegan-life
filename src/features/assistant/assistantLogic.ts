/**
 * Assistant culinaire local : règles déterministes, sans IA.
 * - recettes réalisables avec les ingrédients disponibles ;
 * - substitutions avec leurs conséquences culinaires et nutritionnelles (qualitatives) ;
 * - vérification d'une recette au regard du profil (allergies, exclusions, équipement) ;
 * - composition d'un bol à partir de ce qu'on a sous la main.
 */
import type { Profile, Recipe } from '../../db/schema';
import { normalize } from '../../data/foods';
import type { RecipeIngredient } from '../../engine/recipe';

export interface Substitution {
  /** Mots-clés (normalisés) qui déclenchent la règle. */
  match: string[];
  from: string;
  options: { to: string; culinary: string; nutrition: string; bestFor?: string; allergens?: string[] }[];
}

/**
 * Table de substitutions. Les conséquences nutritionnelles restent qualitatives
 * et ne mentionnent que des différences bien établies ; aucun chiffre n'est donné ici,
 * les apports réels sont calculés par le moteur à partir des aliments liés.
 */
export const SUBSTITUTIONS: Substitution[] = [
  {
    match: ['oeuf', 'oeufs'],
    from: 'Œuf',
    options: [
      { to: 'Graines de lin moulues + eau (1 c. à soupe + 3 c. à soupe par œuf, 10 min de repos)', culinary: 'Liant pour gâteaux denses, cookies, galettes. Ne monte pas.', nutrition: 'Apporte des fibres et de l’acide alpha-linolénique (oméga-3 végétal).', bestFor: 'pâtisserie, galettes' },
      { to: 'Aquafaba (3 c. à soupe de jus de pois chiches par œuf)', culinary: 'Se monte en neige ferme : mousses, meringues, macarons.', nutrition: 'Très peu de nutriments : n’apporte pas les protéines de l’œuf.', bestFor: 'blancs en neige, mousses' },
      { to: 'Tofu soyeux mixé (60 g par œuf)', culinary: 'Texture fondante : quiches, flans, crèmes.', nutrition: 'Apporte des protéines ; calcium variable selon le coagulant (voir l’étiquette).', bestFor: 'quiches, flans', allergens: ['soja'] },
      { to: 'Farine de pois chiche + eau (3 c. à soupe + 3 c. à soupe)', culinary: 'Omelettes, frittatas, pâtes à beignets. Bien cuire pour éviter le goût cru.', nutrition: 'Apporte des protéines et des fibres de légumineuse.', bestFor: 'omelettes, beignets' },
      { to: 'Compote de pomme ou banane écrasée (60 g par œuf)', culinary: 'Moelleux et humidité, goût fruité. Pour gâteaux et muffins.', nutrition: 'Apporte des sucres et un peu de fibres.', bestFor: 'gâteaux, muffins' },
    ],
  },
  {
    match: ['beurre'],
    from: 'Beurre',
    options: [
      { to: 'Huile neutre (colza, tournesol) : environ 80 % de la quantité', culinary: 'Gâteaux moelleux, cuissons. Pas pour les pâtes feuilletées.', nutrition: 'Le colza apporte de l’acide alpha-linolénique ; profil en acides gras différent du beurre.' },
      { to: 'Margarine végétale ou bloc végétal', culinary: 'Remplacement 1:1 en pâtisserie, pâtes brisées et feuilletées.', nutrition: 'Profil variable selon la marque : vérifier l’étiquette.' },
      { to: 'Purée d’oléagineux (amande, cajou)', culinary: 'Tartines, cookies, sauces. Goût marqué.', nutrition: 'Apporte des protéines, des fibres et des minéraux des oléagineux.', allergens: ['fruits à coque'] },
    ],
  },
  {
    match: ['creme', 'creme fraiche', 'creme liquide'],
    from: 'Crème',
    options: [
      { to: 'Crème de soja ou d’avoine', culinary: 'Remplacement 1:1 dans les sauces et gratins. L’avoine est plus douce.', nutrition: 'Généralement moins riche en matières grasses saturées que la crème de coco.', allergens: ['soja', 'gluten'] },
      { to: 'Crème ou lait de coco', culinary: 'Onctueux, goût exotique : currys, desserts.', nutrition: 'Riche en acides gras saturés.' },
      { to: 'Noix de cajou trempées et mixées avec de l’eau', culinary: 'Crème épaisse et neutre, idéale pour sauces blanches et desserts crus.', nutrition: 'Apporte des protéines, du magnésium et du zinc des oléagineux.', allergens: ['fruits à coque'] },
    ],
  },
  {
    match: ['lait'],
    from: 'Lait',
    options: [
      { to: 'Boisson de soja enrichie en calcium', culinary: 'La plus polyvalente, y compris en pâtisserie et béchamel.', nutrition: 'Apporte des protéines ; le calcium n’est présent que si elle est enrichie.', allergens: ['soja'] },
      { to: 'Boisson d’avoine', culinary: 'Douce, mousse bien pour les boissons chaudes.', nutrition: 'Moins de protéines que le soja ; calcium seulement si enrichie.', allergens: ['gluten'] },
      { to: 'Boisson d’amande', culinary: 'Goût léger, plutôt pour les desserts.', nutrition: 'Pauvre en protéines ; calcium seulement si enrichie.', allergens: ['fruits à coque'] },
    ],
  },
  {
    match: ['fromage', 'parmesan', 'emmental', 'gruyere', 'mozzarella', 'feta'],
    from: 'Fromage',
    options: [
      { to: 'Levure maltée ou levure nutritionnelle en paillettes', culinary: 'Goût umami et « fromager » sur pâtes, gratins, sauces.', nutrition: 'Apporte des vitamines du groupe B ; la vitamine B12 seulement si l’étiquette indique un enrichissement.' },
      { to: 'Parmesan végétal maison (cajou + levure + sel, mixés)', culinary: 'À saupoudrer sur pâtes et salades.', nutrition: 'Apporte les minéraux des noix de cajou.', allergens: ['fruits à coque'] },
      { to: 'Tofu lactofermenté ou tofu mariné (pour la feta)', culinary: 'Émietté dans les salades.', nutrition: 'Apporte des protéines.', allergens: ['soja'] },
    ],
  },
  {
    match: ['miel'],
    from: 'Miel',
    options: [
      { to: 'Sirop d’érable', culinary: 'Goût boisé, remplacement 1:1.', nutrition: 'Sucres, comme le miel.' },
      { to: 'Sirop d’agave ou de riz', culinary: 'Goût neutre, remplacement 1:1.', nutrition: 'Sucres, comme le miel.' },
    ],
  },
  {
    match: ['gelatine'],
    from: 'Gélatine',
    options: [{ to: 'Agar-agar (environ 2 g pour 500 ml, à faire bouillir 1 à 2 min)', culinary: 'Gélifie plus ferme et prend à température ambiante. Ne supporte pas bien la congélation.', nutrition: 'Négligeable dans les quantités utilisées.' }],
  },
  {
    match: ['lardon', 'lardons', 'bacon', 'jambon'],
    from: 'Lardons / jambon',
    options: [
      { to: 'Tofu fumé en dés, poêlé', culinary: 'Goût fumé, texture ferme : quiches, pâtes, salades.', nutrition: 'Apporte des protéines.', allergens: ['soja'] },
      { to: 'Tempeh fumé ou mariné', culinary: 'Plus ferme et plus goûteux.', nutrition: 'Aliment fermenté qui apporte protéines et fibres.', allergens: ['soja'] },
      { to: 'Champignons de Paris poêlés + paprika fumé', culinary: 'Sans soja, goût fumé et umami.', nutrition: 'Peu de protéines : penser à une légumineuse dans le repas.' },
    ],
  },
  {
    match: ['viande hachee', 'boeuf hache', 'steak hache', 'hache'],
    from: 'Viande hachée',
    options: [
      { to: 'Protéines de soja texturées réhydratées', culinary: 'Bolognaise, chili, farces. Réhydrater dans un bouillon chaud.', nutrition: 'Riches en protéines et en fer non héminique.', allergens: ['soja'] },
      { to: 'Lentilles vertes ou brunes cuites', culinary: 'Bolognaise, hachis, boulettes (avec un liant).', nutrition: 'Apportent protéines, fibres et fer non héminique ; associer une source de vitamine C aide son absorption.' },
      { to: 'Mélange champignons + noix hachés', culinary: 'Texture et goût de « haché » pour les farces.', nutrition: 'Apporte des acides gras des noix.', allergens: ['fruits à coque'] },
    ],
  },
  {
    match: ['poulet', 'dinde'],
    from: 'Poulet',
    options: [
      { to: 'Tofu ferme pressé et mariné', culinary: 'Sautés, brochettes, currys.', nutrition: 'Apporte des protéines ; calcium si coagulé au sulfate de calcium.', allergens: ['soja'] },
      { to: 'Seitan', culinary: 'Texture fibreuse : émincés, panés.', nutrition: 'Très riche en protéines de blé.', allergens: ['gluten'] },
      { to: 'Pois chiches rôtis', culinary: 'Salades, bowls, currys.', nutrition: 'Apportent protéines, fibres et fer non héminique.' },
    ],
  },
  {
    match: ['thon', 'saumon', 'poisson'],
    from: 'Poisson',
    options: [
      { to: '« Thon » de pois chiches (écrasés + mayonnaise végétale + algue nori)', culinary: 'Sandwichs, salades.', nutrition: 'Ne remplace pas les oméga-3 EPA et DHA du poisson : voir la fiche Oméga-3.' },
      { to: 'Tofu mariné aux algues', culinary: 'Goût iodé, poêlé ou au four.', nutrition: 'Les algues peuvent contenir beaucoup d’iode : consommation modérée (voir la fiche Iode).', allergens: ['soja'] },
    ],
  },
  {
    match: ['bouillon de volaille', 'bouillon de boeuf', 'fond de veau', 'bouillon'],
    from: 'Bouillon animal',
    options: [{ to: 'Bouillon de légumes (ou eau + sauce soja + champignons séchés)', culinary: 'Remplacement 1:1.', nutrition: 'Souvent salé : goûter avant d’ajouter du sel.' }],
  },
  // Substitutions végétales entre elles
  {
    match: ['pois chiche', 'pois chiches'],
    from: 'Pois chiches',
    options: [
      { to: 'Haricots blancs', culinary: 'Plus fondants : houmous plus crémeux, ragoûts.', nutrition: 'Profil proche de légumineuse (protéines, fibres, fer non héminique).' },
      { to: 'Lentilles cuites', culinary: 'Plus petites, cuisent plus vite à partir du sec.', nutrition: 'Profil proche de légumineuse.' },
    ],
  },
  {
    match: ['tofu'],
    from: 'Tofu',
    options: [
      { to: 'Tempeh', culinary: 'Plus ferme, goût de noisette. Cuire à la vapeur 10 min pour l’adoucir.', nutrition: 'Fermenté, plus riche en fibres.', allergens: ['soja'] },
      { to: 'Pois chiches ou haricots blancs', culinary: 'Sans soja. Texture différente : mieux dans les sautés et bowls.', nutrition: 'Apportent protéines et fibres ; le calcium du tofu au sulfate de calcium n’est pas retrouvé.' },
      { to: 'Seitan', culinary: 'Sans soja, très ferme.', nutrition: 'Riche en protéines de blé.', allergens: ['gluten'] },
    ],
  },
  {
    match: ['lentille corail', 'lentilles corail'],
    from: 'Lentilles corail',
    options: [{ to: 'Lentilles vertes ou blondes', culinary: 'Gardent leur forme : cuisson plus longue (25 à 30 min), dahl moins fondant.', nutrition: 'Profil proche.' }],
  },
  {
    match: ['quinoa'],
    from: 'Quinoa',
    options: [
      { to: 'Boulgour ou couscous complet', culinary: 'Cuisson rapide, goût de blé.', nutrition: 'Céréale complète riche en fibres.', allergens: ['gluten'] },
      { to: 'Sarrasin', culinary: 'Sans gluten, goût prononcé.', nutrition: 'Apporte fibres et magnésium.' },
      { to: 'Riz complet', culinary: 'Sans gluten, cuisson plus longue.', nutrition: 'Apporte fibres et magnésium.' },
    ],
  },
  {
    match: ['noix de cajou', 'cajou', 'amande', 'amandes', 'noisette', 'noisettes', 'noix'],
    from: 'Fruits à coque',
    options: [
      { to: 'Graines de tournesol trempées', culinary: 'Crèmes et sauces : texture proche, goût un peu plus marqué.', nutrition: 'Apportent vitamine E et magnésium.' },
      { to: 'Graines de courge', culinary: 'Pestos, toppings croquants.', nutrition: 'Apportent magnésium, zinc et fer non héminique.' },
    ],
  },
  {
    match: ['tahini', 'puree de sesame'],
    from: 'Tahini',
    options: [
      { to: 'Purée de cacahuète', culinary: 'Plus sucrée, sauces type satay.', nutrition: 'Apporte protéines et matières grasses insaturées.', allergens: ['arachide'] },
      { to: 'Purée de graines de tournesol', culinary: 'Sans sésame ni arachide, goût proche.', nutrition: 'Apporte vitamine E.' },
    ],
  },
  {
    match: ['sauce soja', 'tamari'],
    from: 'Sauce soja',
    options: [{ to: 'Aminos de coco', culinary: 'Plus douce et moins salée, sans soja.', nutrition: 'Généralement moins salée.' }],
  },
  {
    match: ['farine de ble', 'farine'],
    from: 'Farine de blé',
    options: [
      { to: 'Mélange sans gluten (riz + fécule)', culinary: 'Ajouter un liant (psyllium, graines de lin) en pâtisserie.', nutrition: 'Souvent moins de fibres que la farine complète.' },
      { to: 'Farine de pois chiche', culinary: 'Galettes, socca, sauces liées. Goût marqué.', nutrition: 'Plus riche en protéines et fibres.' },
    ],
  },
];

const has = (text: string, word: string) => ` ${normalize(text)} `.includes(` ${normalize(word)} `);

/** Substitutions correspondant à un ingrédient (correspondance du mot ou de l'expression la plus longue). */
export function findSubstitutions(ingredient: string): Substitution[] {
  return SUBSTITUTIONS.filter((s) => s.match.some((m) => has(ingredient, m)));
}

/** Les options compatibles avec le profil (allergies, intolérances, exclusions). */
export function compatibleOptions(sub: Substitution, profile: Pick<Profile, 'allergies' | 'intolerances' | 'avoid'>): Substitution['options'] {
  const banned = [...profile.allergies, ...profile.intolerances, ...profile.avoid].map(normalize);
  return sub.options.filter((o) => !(o.allergens ?? []).some((a) => banned.some((b) => normalize(a).includes(b) || b.includes(normalize(a)))) && !banned.some((b) => b && has(o.to, b)));
}

/** Mots associés aux allergènes courants, pour repérer les ingrédients concernés. */
const ALLERGEN_WORDS: Record<string, string[]> = {
  soja: ['soja', 'tofu', 'tempeh', 'edamame', 'miso', 'tamari', 'sauce soja'],
  gluten: ['ble', 'farine', 'seitan', 'boulgour', 'couscous', 'semoule', 'pates', 'orge', 'seigle', 'epeautre', 'pain', 'avoine', 'chapelure'],
  'fruits a coque': ['noix', 'noisette', 'noisettes', 'amande', 'amandes', 'cajou', 'pistache', 'pistaches', 'pecan', 'macadamia', 'noix du bresil'],
  arachide: ['arachide', 'cacahuete', 'cacahuetes'],
  sesame: ['sesame', 'tahini', 'gomasio'],
  celeri: ['celeri'],
  moutarde: ['moutarde'],
  lupin: ['lupin'],
  sulfites: ['vin', 'vinaigre de vin'],
};

function wordsFor(term: string): string[] {
  const t = normalize(term);
  const key = Object.keys(ALLERGEN_WORDS).find((k) => t.includes(k) || k.includes(t));
  return key ? [t, ...ALLERGEN_WORDS[key]] : [t];
}

export interface RecipeCheck {
  conflicts: { ingredient: string; reason: string; substitutions: Substitution['options'] }[];
  dislikes: string[];
  missingEquipment: string[];
}

const EQUIPMENT_WORDS: Record<string, string[]> = {
  four: ['four', 'enfourner', 'au four', 'gratiner'],
  mixeur: ['mixer', 'mixez', 'mixe', 'blender', 'mixeur'],
  robot: ['robot'],
  'cuiseur vapeur': ['vapeur'],
  'micro-ondes': ['micro-ondes', 'micro ondes'],
  'autocuiseur': ['autocuiseur', 'cocotte-minute'],
};

/** Vérifie une recette par rapport au profil : allergies, exclusions, aliments non aimés, équipement. */
export function checkRecipe(recipe: Pick<Recipe, 'ingredients' | 'steps' | 'equipment'>, profile: Pick<Profile, 'allergies' | 'intolerances' | 'avoid' | 'disliked' | 'equipment'>): RecipeCheck {
  const conflicts: RecipeCheck['conflicts'] = [];
  const terms: { term: string; reason: string }[] = [
    ...profile.allergies.map((t) => ({ term: t, reason: `allergie : ${t}` })),
    ...profile.intolerances.map((t) => ({ term: t, reason: `intolérance : ${t}` })),
    ...profile.avoid.map((t) => ({ term: t, reason: `exclu : ${t}` })),
  ];
  for (const ing of recipe.ingredients) {
    const hit = terms.find((t) => wordsFor(t.term).some((w) => has(ing.name, w)));
    if (hit) {
      const subs = findSubstitutions(ing.name).flatMap((s) => compatibleOptions(s, profile));
      conflicts.push({ ingredient: ing.name, reason: hit.reason, substitutions: subs });
    }
  }
  const dislikes = recipe.ingredients.filter((i) => profile.disliked.some((d) => has(i.name, d))).map((i) => i.name);
  const owned = profile.equipment.map(normalize);
  const text = normalize(recipe.steps.join(' '));
  const needed = new Set<string>(recipe.equipment?.map(normalize) ?? []);
  for (const [eq, words] of Object.entries(EQUIPMENT_WORDS)) if (words.some((w) => ` ${text} `.includes(` ${normalize(w)}`))) needed.add(normalize(eq));
  const missingEquipment = [...needed].filter((e) => !owned.some((o) => o.includes(e) || e.includes(o)));
  return { conflicts, dislikes, missingEquipment };
}

/** Ingrédients de base supposés disponibles (non comptés comme manquants). */
export const STAPLES = ['sel', 'poivre', 'eau', 'huile', 'huile d olive', 'huile de colza', 'vinaigre', 'sucre', 'epices', 'ail', 'herbes'];

function ingredientCovered(ing: RecipeIngredient, available: string[]): boolean {
  const n = normalize(ing.name);
  if (STAPLES.some((s) => n === normalize(s) || n.startsWith(normalize(s) + ' '))) return true;
  return available.some((a) => {
    const an = normalize(a);
    if (!an) return false;
    const first = an.split(' ')[0];
    return has(ing.name, an) || (first.length > 3 && has(ing.name, first)) || (first.length > 4 && n.includes(first.replace(/s$/, '')));
  });
}

export interface Suggestion {
  recipe: Recipe;
  have: string[];
  missing: string[];
  check: RecipeCheck;
}

/**
 * Classe les recettes du carnet selon la part d'ingrédients disponibles.
 * Les recettes en conflit avec une allergie ou une exclusion sont écartées.
 */
export function suggestFromIngredients(recipes: Recipe[], available: string[], profile: Pick<Profile, 'allergies' | 'intolerances' | 'avoid' | 'disliked' | 'equipment'>, maxMissing = 3): Suggestion[] {
  const avail = available.map((a) => a.trim()).filter(Boolean);
  if (!avail.length) return [];
  return recipes
    .map((recipe) => {
      const required = recipe.ingredients.filter((i) => !i.optional);
      const have = required.filter((i) => ingredientCovered(i, avail)).map((i) => i.name);
      const missing = required.filter((i) => !ingredientCovered(i, avail)).map((i) => i.name);
      return { recipe, have, missing, check: checkRecipe(recipe, profile) };
    })
    .filter((s) => s.check.conflicts.length === 0 && s.missing.length <= maxMissing && s.have.some((h) => !STAPLES.some((st) => normalize(h).startsWith(normalize(st)))))
    .sort((a, b) => a.missing.length - b.missing.length || b.have.length - a.have.length || a.recipe.name.localeCompare(b.recipe.name, 'fr'));
}

/** Familles reconnues pour composer un bol. */
const BOWL_FAMILIES: { role: 'base' | 'protein' | 'veg' | 'topping'; words: string[] }[] = [
  { role: 'base', words: ['riz', 'quinoa', 'boulgour', 'couscous', 'semoule', 'pates', 'sarrasin', 'millet', 'pomme de terre', 'patate douce', 'orge', 'epeautre', 'nouilles'] },
  { role: 'protein', words: ['tofu', 'tempeh', 'seitan', 'lentille', 'lentilles', 'pois chiche', 'pois chiches', 'haricot rouge', 'haricots rouges', 'haricot blanc', 'haricots blancs', 'haricots noirs', 'edamame', 'feves', 'pois casses'] },
  { role: 'veg', words: ['brocoli', 'carotte', 'carottes', 'courgette', 'courgettes', 'poivron', 'poivrons', 'epinard', 'epinards', 'chou', 'tomate', 'tomates', 'concombre', 'champignon', 'champignons', 'aubergine', 'potiron', 'butternut', 'betterave', 'salade', 'avocat', 'poireau', 'haricots verts', 'petits pois', 'mais', 'radis', 'fenouil', 'kale', 'chou-fleur', 'blette', 'blettes'] },
  { role: 'topping', words: ['graines de courge', 'graines de tournesol', 'sesame', 'noix', 'amandes', 'noix de cajou', 'graines de lin', 'graines de chia', 'cacahuetes', 'noisettes'] },
];

export interface BowlProposal {
  base?: string;
  protein?: string;
  veg: string[];
  topping?: string;
  sauce: string;
  recipeText: string;
}


/** Compose un bol équilibré (base + légumineuse/soja + légumes + graines) à partir des ingrédients disponibles. */
export function composeBowl(available: string[], profile: Pick<Profile, 'allergies' | 'intolerances' | 'avoid' | 'disliked'>): BowlProposal | null {
  const banned = [...profile.allergies, ...profile.intolerances, ...profile.avoid, ...profile.disliked].flatMap(wordsFor);
  const items = available.map((a) => a.trim()).filter((a) => a && !banned.some((b) => has(a, b)));
  const pick = (role: string) => items.filter((a) => BOWL_FAMILIES.find((f) => f.role === role)!.words.some((w) => has(a, w)));
  const base = pick('base')[0];
  const protein = pick('protein')[0];
  const veg = pick('veg').slice(0, 3);
  const topping = pick('topping')[0];
  if (!protein && !base) return null;
  if (!veg.length && !(base && protein)) return null;
  const sesameBanned = banned.some((b) => ['sesame', 'tahini'].includes(b));
  const citrus = items.find((a) => has(a, 'citron') || has(a, 'citron vert'));
  const sauce = sesameBanned ? `Huile d’olive, ${citrus ? 'jus de citron' : 'vinaigre'}, sel, poivre, herbes` : `Tahini, ${citrus ? 'jus de citron' : 'un filet de vinaigre'}, eau, ail, sel`;
  const lines = [
    `Bol ${[protein, ...veg.slice(0, 1)].filter(Boolean).join(' et ')}`.trim(),
    'Pour 2 personnes',
    'Ingrédients',
    base && `- 150 g ${base} (poids sec)`,
    protein && `- 250 g ${protein} (cuit ou égoutté)`,
    ...veg.map((v) => `- 150 g ${v}`),
    topping && `- 2 c. à soupe ${topping}`,
    `- ${sauce}`,
    'Préparation',
    base && `1. Cuire ${base} selon les indications du paquet.`,
    protein && `${base ? 2 : 1}. Faire revenir ${protein} à la poêle avec un peu d’huile et d’épices, 5 à 8 minutes.`,
    veg.length && `${(base ? 1 : 0) + (protein ? 1 : 0) + 1}. Préparer les légumes : crus et râpés, ou rôtis 20 minutes au four, ou sautés à la poêle.`,
    `${(base ? 1 : 0) + (protein ? 1 : 0) + (veg.length ? 1 : 0) + 1}. Mélanger la sauce (${sauce.toLowerCase()}) et assembler les bols${topping ? `, parsemer de ${topping}` : ''}.`,
  ].filter(Boolean) as string[];
  return { base, protein, veg, topping, sauce, recipeText: lines.join('\n').replace(/^Bol $/, 'Bol du jour') };
}

export type Intent =
  | { kind: 'substitute'; ingredient: string }
  | { kind: 'cook-with'; ingredients: string[] }
  | { kind: 'unknown' };

/** Détection d'intention simple pour les messages tapés librement. */
export function detectIntent(text: string): Intent {
  const t = text.trim();
  const sub = t.match(/(?:remplacer|substituer|sans|à la place d[eu']?|par quoi remplacer)\s+(?:les\s|des\s|du\s|de la\s|l[ea]\s|l['’])?(.+?)[?.!]*$/i);
  if (sub) return { kind: 'substitute', ingredient: sub[1].trim() };
  const cook = t.match(/(?:j'ai|j’ai|avec|il me reste|restes?\s*:?)\s+(.+?)[?.!]*$/i);
  if (cook) return { kind: 'cook-with', ingredients: splitList(cook[1]) };
  if (t.includes(',')) return { kind: 'cook-with', ingredients: splitList(t) };
  return { kind: 'unknown' };
}

export function splitList(s: string): string[] {
  return s
    .split(/,|;|\set\s|\n/i)
    .map((x) => x.trim().replace(/^(?:du|de la|des|de l'|de l’|un|une|le|la|les|l'|l’|quelques|un peu de|un reste de)\s+/i, '').trim())
    .filter(Boolean);
}
