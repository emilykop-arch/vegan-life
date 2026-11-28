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
    cache = import('./generated/ciqual-plant.json').then((mod) => {
      const data = (mod.default ?? mod) as unknown as { meta: CiqualMeta; foods: RawFood[] };
      const foods: RefFood[] = data.foods.map((f) => ({ ...f, source: 'ciqual' as const }));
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

/** Recherche par mots (tous requis, préfixes acceptés, pluriel simple toléré). */
export function searchFoods(foods: RefFood[], query: string, limit = 40): RefFood[] {
  const tokens = normalize(query)
    .split(' ')
    .filter((t) => t.length > 0 && !STOPWORDS.has(t))
    .map((t) => (t.length > 3 ? t.replace(/(s|x)$/, '') : t));
  if (tokens.length === 0) return [];
  const scored: { f: RefFood; score: number }[] = [];
  for (const f of foods) {
    const name = normalize(f.name);
    const words = name.split(' ');
    let score = 0;
    let all = true;
    for (const t of tokens) {
      const idx = words.findIndex((w) => w.startsWith(t));
      if (idx < 0) {
        if (!name.includes(t)) { all = false; break; }
        score += 1;
      } else score += idx === 0 ? 10 : 4;
    }
    if (!all) continue;
    score -= name.length / 40;
    if (f.check) score -= 2;
    if (/aliment moyen/.test(name)) score -= 1;
    if (f.source !== 'ciqual') score += 3;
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
