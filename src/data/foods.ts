/**
 * Accès aux données alimentaires : référence CIQUAL (lecture seule, livrée avec
 * l'application) + aliments personnalisés de l'utilisateur.
 */
import type { FoodComposition } from '../engine/types';
import type { EncodedValue } from '../engine/values';
import type { NutrientId } from '../engine/nutrients';
import type { CustomFood, FoodOverride } from '../db/schema';

export interface RefFood extends FoodComposition {
  sci?: string;
  subsubgroup?: string;
  /** Végétal probable mais composition à vérifier (produit transformé). */
  check?: boolean;
}

export interface CiqualMeta {
  source: string;
  publisher: string;
  version: string;
  file: string;
  sha256: string;
  retrievedFrom: string;
  officialSite: string;
  retrievedAt: string;
  citation: string;
  notes: string;
  plantFoods: number;
}

interface RawFood {
  id: string;
  name: string;
  sci?: string;
  group: string;
  subgroup: string;
  subsubgroup?: string;
  check?: boolean;
  n: Partial<Record<NutrientId, EncodedValue>>;
}

export interface FoodIndex {
  meta: CiqualMeta;
  foods: RefFood[];
  byId: Map<string, RefFood>;
}

let cache: Promise<FoodIndex> | null = null;

export function loadCiqual(): Promise<FoodIndex> {
  if (!cache) {
    cache = Promise.all([import('./generated/ciqual-plant.json'), import('./generated/usda-complement.json')]).then(([mod, usdaMod]) => {
      const data = (mod.default ?? mod) as unknown as { meta: CiqualMeta; foods: RawFood[] };
      const usda = (usdaMod.default ?? usdaMod) as unknown as { foods: RawFood[] };
      const foods: RefFood[] = [
        ...data.foods.map((f) => ({ ...f, source: 'ciqual' as const })),
        ...usda.foods.map((f) => ({ ...f, source: 'usda' as const })),
      ];
      return { meta: data.meta, foods, byId: new Map(foods.map((f) => [f.id, f])) };
    });
  }
  return cache;
}

export function customToComposition(c: CustomFood): RefFood {
  return { id: c.id, name: c.brand ? `${c.name} (${c.brand})` : c.name, source: c.source, n: c.n, densityGPerMl: c.densityGPerMl, pieceGrams: c.pieceGrams, group: c.source === 'off' ? 'Produits du commerce' : 'Mes aliments', subgroup: c.source === 'off' ? 'Open Food Facts' : 'Personnalisé' };
}

export function applyOverride(food: RefFood, o?: FoodOverride): RefFood {
  if (!o) return food;
  return { ...food, pieceGrams: o.pieceGrams ?? food.pieceGrams, densityGPerMl: o.densityGPerMl ?? food.densityGPerMl };
}

export const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/œ/g, 'oe')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const STOPWORDS = new Set(['de', 'd', 'du', 'des', 'la', 'le', 'les', 'l', 'un', 'une', 'au', 'aux', 'et', 'a', 'en']);

/**
 * Noms courants en cuisine → libellé de la table. Une simple correspondance de vocabulaire :
 * aucune valeur nutritionnelle n'est créée ni modifiée.
 */
export const ALIASES: [string, string][] = [
  ['lait de soja', 'Boisson au soja, nature, non enrichie'],
  ['lait d avoine', "Boisson à l'avoine, nature"],
  ['lait d amande', "Boisson à l'amande, nature, sans sucres ajoutés"],
  ['lait de riz', 'Boisson au riz, nature'],
  ['yaourt soja', 'Dessert au soja, nature, sans sucres ajoutés, non enrichi, fermenté'],
  ['yaourt vegetal', 'Dessert au soja, nature, sans sucres ajoutés, non enrichi, fermenté'],
  ['poudre d amande', 'Amande, émondée, sans sel ajouté'],
  ['amande en poudre', 'Amande, émondée, sans sel ajouté'],
  ['farine d amande', 'Amande, émondée, sans sel ajouté'],
  ['levure maltee', 'Levure de bière en paillettes'],
  ['levure nutritionnelle', 'Levure de bière en paillettes'],
  ['puree de sesame', 'Tahin ou purée de sésame'],
  ['tahini', 'Tahin ou purée de sésame'],
  ['puree de cacahuete', "Beurre de cacahuète ou pâte d'arachide"],
  ['beurre d amande', "Purée d'amande (beurre d'amande), sans sel ajouté"],
  ['couscous', 'Semoule de blé dur, crue'],
  ['maizena', 'Amidon de maïs ou fécule de maïs'],
  ['cacao en poudre', 'Cacao, sans sucres ajoutés, poudre soluble'],
  ['seitan maison', 'Gluten de blé (gluten vital, pour seitan maison)'],
  ['proteines de soja texturees', 'Protéine de soja texturée, réhydratée'],
  ['pst', 'Protéine de soja texturée, réhydratée'],
  ['huile d olive', "Huile d'olive vierge extra"],
];

/** Formes « prêtes à l'emploi » qu'on pèse rarement dans une recette. */
const PREPARED = /\b(bouilli|bouillie|cuit|cuite|cuits|cuites|appertise|appertisee|reconstitue|reconstituee|puree|soupe|salade|prepare|preparee|vente a emporter|prelevee?|farci|farcie|rechauffer)\b/;
/** Formes « brutes » : ce qu'on achète et qu'on pèse le plus souvent. */
const RAW = /\b(cru|crue|crus|crues|sec|seche|secs|seches|nature|graine)\b/;
/** Formes transformées à ne pas proposer en premier (séchée, surgelée…), sauf demande explicite. */
const PROCESSED = /\b(sechee|sechees|deshydrate|deshydratee|surgele|surgelee|a l huile|confit|confite)\b/;

const tokenize = (q: string) => normalize(q)
  .split(' ')
  .filter((t) => t.length > 0 && !STOPWORDS.has(t))
  .map((t) => (t.length > 3 ? t.replace(/(s|x)$/, '') : t));

/** Recherche par mots (tous requis, préfixes acceptés, pluriel simple toléré). */
export function searchFoods(foods: RefFood[], query: string, limit = 40): RefFood[] {
  const tokens = tokenize(query);
  if (tokens.length === 0) return [];
  const nq = normalize(query);
  const aliasTargets = new Set(ALIASES.filter(([a]) => nq.startsWith(a) || (a.startsWith(nq) && nq.length >= a.length - 3)).map(([, t]) => normalize(t)));
  const scored: { f: RefFood; score: number }[] = [];
  for (const f of foods) {
    const name = normalize(f.name);
    const words = name.split(' ');
    const isAlias = [...aliasTargets].some((t) => name.startsWith(t));
    let score = 0;
    let all = true;
    for (const t of tokens) {
      const idx = words.findIndex((w) => w.startsWith(t));
      if (idx < 0) {
        if (!name.includes(t)) { all = false; break; }
        score += 1;
      } else score += idx === 0 ? 10 : 4;
    }
    if (!all && !isAlias) continue;
    if (isAlias) score += 30;
    // Le nom exact (ou le nom avant la première virgule) correspond à la recherche.
    const head = normalize(f.name.split(',')[0]);
    const processed = !PROCESSED.test(nq) && PROCESSED.test(name);
    if (name === nq) score += 12;
    else if (head === nq && !processed) score += 8;
    // Dans une recette, on pèse surtout l'ingrédient brut (sec, cru) : on le place avant les formes préparées,
    // sauf si la recherche demande explicitement une forme préparée.
    const askedPrepared = PREPARED.test(nq);
    if (!askedPrepared && PREPARED.test(name)) score -= 5;
    if (!askedPrepared && RAW.test(name)) score += 2;
    if (processed) score -= 3;
    score -= name.length / 40;
    if (f.check) score -= 0.5;
    if (/aliment moyen/.test(name)) score -= 1;
    if (f.source === 'off' || f.source === 'custom') score += 3;
    scored.push({ f, score });
  }
  return scored.sort((a, b) => b.score - a.score).slice(0, limit).map((s) => s.f);
}

/** Tente de relier un libellé d'ingrédient (« 200 g de lentilles corail ») à un aliment. */
export function bestMatch(foods: RefFood[], label: string): RefFood | undefined {
  const cleaned = normalize(label)
    .replace(/\b(de|d|du|des|la|le|les|l|un|une|a|au|aux|et|en|pour|frais|fraiche|fraiches|gros|grosse|petit|petite|bio)\b/g, ' ')
    .replace(/\b\d+([.,]\d+)?\b/g, ' ')
    .replace(/\b(g|kg|mg|ml|cl|dl|l|cs|cc|cas|cac|cuillere|cuilleres|soupe|cafe|tasse|tasses|piece|pieces|pincee|gousse|gousses|boite|sachet|botte|tranche|tranches|feuille|feuilles)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return undefined;
  const res = searchFoods(foods, cleaned, 5);
  if (res.length) return res[0];
  // Repli : premier mot significatif.
  const first = cleaned.split(' ').find((w) => w.length > 2);
  return first ? searchFoods(foods, first, 1)[0] : undefined;
}
