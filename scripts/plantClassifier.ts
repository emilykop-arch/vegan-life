/**
 * Classement végétal automatique des aliments CIQUAL, à partir du groupe et du nom.
 *
 * CIQUAL ne contient pas d'indicateur « végétalien ». Ce classement est une
 * heuristique documentée : l'application l'affiche comme tel et invite à
 * vérifier la composition des produits du commerce.
 */

/** plant : végétal brut ou peu transformé ; check : végétal probable, composition à vérifier ; excluded : écarté. */
export type PlantStatus = 'plant' | 'check' | 'excluded';

export interface ClassifyInput {
  group: string;
  subgroup: string;
  name: string;
}

const EXCLUDED_SUBGROUPS = new Set([
  'beurres',
  'huiles de poissons',
  'crèmes et spécialités à base de crème',
  'laits',
  'viennoiseries',
  'gâteaux et pâtisseries',
  'glaces',
  'desserts glacés',
  'boisson alcoolisées',
  'oeufs',
  'poissons crus',
  'poissons cuits',
  'viandes crues',
  'viandes cuites',
  'mollusques et crustacés crus',
  'mollusques et crustacés cuits',
  'produits à base de poissons et produits de la mer',
  'autres produits à base de viande',
  'margarines',
  'biscuits sucrés',
  'pâtes à tarte',
  'barres céréalières',
  'sandwichs',
  'feuilletées et autres entrées',
  'pizzas, tartes et crêpes salées',
]);

/** Sous-groupes de produits transformés : retenus mais marqués « composition à vérifier ». */
const CHECK_SUBGROUPS = new Set([
  'plats composés', 'soupes', 'salades composées et crudités', 'sauces', 'condiments', 'aides culinaires', 'pains et assimilés', 'biscuits apéritifs',
  'céréales de petit-déjeuner', 'chocolats et produits à base de chocolat', 'confiseries non chocolatées', 'confitures et assimilés', 'sorbets',
  'boissons sans alcool', 'charcuteries et alternatives végétales', 'produits laitiers frais et alternatives végétales', 'fromages et alternatives végétales',
  'ingrédients pour végétariens', 'tartinables végétariens', 'denrées destinées à une alimentation particulière', 'sucres, miels et assimilés', 'autres matières grasses',
]);

const EXCLUDED_GROUPS = new Set(['aliments infantiles']);

/** Groupes où un aliment n'est retenu que si son nom signale explicitement une alternative végétale. */
const OPT_IN_SUBGROUPS = new Set([
  'fromages et alternatives végétales',
  'produits laitiers frais et alternatives végétales',
  'charcuteries et alternatives végétales',
]);

const PLANT_SIGNAL = /(végétal|végétale|végétaux|soja|tofu|tempeh|seitan|convient aux véganes)/i;

// Mots signalant un ingrédient d'origine animale. Les expressions végétales usuelles sont neutralisées avant le test.
const ANIMAL_WORDS = [
  'lait', 'laitier', 'lactosérum', 'babeurre', 'beurre', 'crème', 'fromage', 'yaourt', 'yogourt', 'skyr', 'kéfir', 'petit-suisse',
  'emmental', 'comté', 'parmesan', 'mozzarella', 'chèvre', 'brebis', 'feta', 'ricotta', 'mascarpone', 'raclette', 'gruyère', 'roquefort', 'camembert', 'chantilly',
  'oeuf', 'œuf', 'mayonnaise', 'béchamel', 'carbonara', 'quiche', 'flan', 'meringue', 'brioche', 'brioché', 'croissant', 'madeleine', 'quatre-quarts',
  'miel', 'gélatine', 'viande', 'boeuf', 'bœuf', 'veau', 'porc', 'agneau', 'mouton', 'poulet', 'dinde', 'canard', 'lapin', 'cheval', 'gibier', 'volaille',
  'jambon', 'lard', 'lardons', 'bacon', 'saucisse', 'saucisson', 'chorizo', 'merguez', 'pâté', 'rillettes', 'foie', 'andouille', 'boudin', 'salami', 'kebab', 'hamburger', 'cheeseburger',
  'poisson', 'thon', 'saumon', 'sardine', 'maquereau', 'anchois', 'cabillaud', 'colin', 'merlu', 'truite', 'hareng', 'crevette', 'moule', 'huître', 'crabe', 'homard',
  'langouste', 'calamar', 'seiche', 'poulpe', 'surimi', 'fruits de mer', 'nuoc', 'tarama', 'escargot', 'bolognaise', 'cassoulet', 'choucroute garnie', 'paëlla', 'pot-au-feu',
  'blanquette', 'lasagne', 'tripes', 'tartare', 'aïoli', 'rouille', 'burger', 'algérienne', 'andalouse', 'cocktail', 'samouraï', 'caesar', 'béarnaise', 'hollandaise',
  'armoricaine', 'américaine', 'bourguignonne', 'grand veneur', 'madère', 'chasseur', 'oie', 'gelée royale', 'pollen', 'propolis', 'blinis', 'pâtes fraîches', 'pâte à tartiner', 'barre chocolatée',
  'bouchée', 'rocher', 'confiserie au chocolat', 'chocolat, tablette', 'guimauve', 'nougat', 'cochenille', 'tandoori', 'tikka', 'pistou', 'pesto', 'gratin', 'hachis', 'tartiflette', 'croque', 'pizza', 'cordon bleu', 'nuggets de poulet', 'chocolat au lait', 'chocolat blanc', 'caramel', 'ghee', 'saindoux', 'suif',
];

const PLANT_EXPRESSIONS = [
  /lait de (coco|soja|riz|amande|avoine)/gi,
  /beurre de (cacahuète|cacahuètes|arachide|cacao|karité)/gi,
  /crème de (soja|riz|avoine|coco|marron|marrons|sésame)/gi,
  /crème (végétale|dessert végétale)/gi,
  /(sauce|spécialité|dessert|saucisse|pâté|fromage|haché|boulette|galette) végétal(e)?/gi,
  /(saucisse|quenelle) (végétale )?au tofu/gi,
  /type (fromage|pâté|bolognaise)/gi,
  /sans (lait|oeuf|œuf|lactose|beurre)/gi,
  /noix de coco/gi,
  /sauce végétale type bolognaise/gi,
  /pomme de terre/gi,
];

export function mentionsAnimalIngredient(name: string): boolean {
  let n = name.toLowerCase();
  for (const re of PLANT_EXPRESSIONS) n = n.replace(re, ' ');
  return ANIMAL_WORDS.some((w) => new RegExp(`(^|[^\\p{L}])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}s?([^\\p{L}]|$)`, 'iu').test(n));
}

export function classifyPlant({ group, subgroup, name }: ClassifyInput): PlantStatus {
  const n = name.toLowerCase();
  if (/ne convient pas aux véganes/.test(n)) return 'excluded';
  if (/convient aux véganes/.test(n)) return 'plant';
  if (EXCLUDED_GROUPS.has(group) || EXCLUDED_SUBGROUPS.has(subgroup)) return 'excluded';
  if (!group) return 'excluded';
  if (OPT_IN_SUBGROUPS.has(subgroup) || group === 'viandes, oeufs, poissons') {
    if (!PLANT_SIGNAL.test(n)) return 'excluded';
  }
  if (/\(aliment moyen\)/.test(n) && group === 'entrées et plats composés') return 'excluded';
  if (mentionsAnimalIngredient(name)) return 'excluded';
  // Plats composés : retenus seulement s'ils signalent un ingrédient végétal identifiable.
  if (group === 'entrées et plats composés' && !/(végétal|soja|tofu|seitan|légume|lentille|pois|falafel|haricot|quinoa|boulgour|taboulé|houmous|riz|semoule|tomate|crudité|gaspacho|soupe|velouté|ratatouille|dolmas)/i.test(n)) return 'excluded';
  return CHECK_SUBGROUPS.has(subgroup) ? 'check' : 'plant';
}
