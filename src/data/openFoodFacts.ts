/**
 * Intégration Open Food Facts (base collaborative, licence ODbL).
 * L'appel est fait depuis le navigateur de l'utilisateur ; aucune donnée
 * personnelle n'est transmise (seulement le code-barres).
 *
 * Les valeurs OFF « _100g » sont exprimées en grammes pour 100 g ; elles sont
 * converties dans l'unité du nutriment. Les champs d'énergie sont ignorés.
 */
import type { NutrientId } from '../engine/nutrients';
import { NUTRIENTS } from '../engine/nutrients';
import type { CustomFood } from '../db/schema';

const OFF_FIELDS: Partial<Record<NutrientId, string>> = {
  protein: 'proteins_100g',
  carbs: 'carbohydrates_100g',
  sugars: 'sugars_100g',
  fat: 'fat_100g',
  sfa: 'saturated-fat_100g',
  fiber: 'fiber_100g',
  sodium: 'sodium_100g',
  calcium: 'calcium_100g',
  iron: 'iron_100g',
  magnesium: 'magnesium_100g',
  zinc: 'zinc_100g',
  iodine: 'iodine_100g',
  selenium: 'selenium_100g',
  potassium: 'potassium_100g',
  phosphorus: 'phosphorus_100g',
  vitA: 'vitamin-a_100g',
  vitD: 'vitamin-d_100g',
  vitE: 'vitamin-e_100g',
  vitK1: 'vitamin-k_100g',
  vitC: 'vitamin-c_100g',
  b1: 'vitamin-b1_100g',
  b2: 'vitamin-b2_100g',
  b3: 'vitamin-pp_100g',
  b5: 'pantothenic-acid_100g',
  b6: 'vitamin-b6_100g',
  b9: 'vitamin-b9_100g',
  b12: 'vitamin-b12_100g',
  ala: 'alpha-linolenic-acid_100g',
  dha: 'docosahexaenoic-acid_100g',
  epa: 'eicosapentaenoic-acid_100g',
  la: 'linoleic-acid_100g',
};

const FROM_GRAMS: Record<string, number> = { g: 1, mg: 1000, 'µg': 1_000_000 };

export interface OffProduct {
  code: string;
  product_name?: string;
  product_name_fr?: string;
  product_name_de?: string;
  countries_tags?: string[];
  brands?: string;
  nutriments?: Record<string, number | string>;
  allergens_tags?: string[];
  ingredients_text_fr?: string;
  ingredients_text_de?: string;
  ingredients_text?: string;
  last_modified_t?: number;
  ingredients_analysis_tags?: string[];
}

export function mapOffProduct(p: OffProduct): CustomFood {
  const n: CustomFood['n'] = {};
  for (const [id, field] of Object.entries(OFF_FIELDS) as [NutrientId, string][]) {
    const raw = p.nutriments?.[field];
    const v = typeof raw === 'string' ? Number(raw) : raw;
    if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
      const factor = FROM_GRAMS[NUTRIENTS[id].unit];
      n[id] = Math.round(v * factor * 1e4) / 1e4;
    }
  }
  return {
    id: `off:${p.code}`,
    name: (p.product_name_fr || p.product_name || p.product_name_de || `Produit ${p.code}`).trim(),
    brand: p.brands?.split(',')[0]?.trim() || undefined,
    source: 'off',
    barcode: p.code,
    n,
    allergens: (p.allergens_tags ?? []).map((t) => t.replace(/^[a-z]{2}:/, '')),
    ingredientsText: p.ingredients_text_fr || p.ingredients_text || p.ingredients_text_de,
    sourceRef: `https://world.openfoodfacts.org/product/${p.code}`,
    sourceUpdatedAt: p.last_modified_t ? new Date(p.last_modified_t * 1000).toISOString() : undefined,
    createdAt: new Date().toISOString(),
  };
}

/** Statut végétalien déclaré par l'analyse des ingrédients d'OFF (automatique, à vérifier). */
export function offVeganStatus(p: OffProduct): 'vegan' | 'non-vegan' | 'maybe' | 'unknown' {
  const tags = p.ingredients_analysis_tags ?? [];
  if (tags.includes('en:vegan')) return 'vegan';
  if (tags.includes('en:non-vegan')) return 'non-vegan';
  if (tags.includes('en:maybe-vegan')) return 'maybe';
  return 'unknown';
}

export async function fetchOffProduct(barcode: string, signal?: AbortSignal): Promise<{ ok: true; product: OffProduct } | { ok: false; error: string }> {
  const code = barcode.replace(/\D/g, '');
  if (code.length < 8) return { ok: false, error: 'Code-barres invalide (8 chiffres minimum).' };
  const fields = ['code', 'product_name', 'product_name_fr', 'product_name_de', 'brands', 'nutriments', 'allergens_tags', 'ingredients_text_fr', 'ingredients_text_de', 'ingredients_text', 'last_modified_t', 'ingredients_analysis_tags', 'labels_tags', 'countries_tags'].join(',');
  try {
    const res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=${fields}`, { signal });
    if (!res.ok && res.status !== 404) return { ok: false, error: `Open Food Facts a répondu ${res.status}.` };
    const data = await res.json();
    if (data.status !== 1 || !data.product) return { ok: false, error: 'Produit absent d’Open Food Facts. Tu peux le saisir à la main.' };
    return { ok: true, product: { ...data.product, code } };
  } catch (e) {
    if ((e as Error).name === 'AbortError') return { ok: false, error: 'Recherche annulée.' };
    return { ok: false, error: networkError() };
  }
}


export interface OffSearchProduct extends OffProduct {
  labels_tags?: string[];
}

/** Produit étiqueté « vegan » par le fabricant (label), indépendamment de l'analyse automatique. */
export const hasVeganLabel = (p: OffSearchProduct) => (p.labels_tags ?? []).some((t) => t === 'en:vegan' || t === 'fr:vegan' || t === 'en:vegetalien');

/**
 * Garde les produits compatibles avec une alimentation végétale :
 * écarte ceux que l'analyse des ingrédients classe « non végétalien » (sauf label vegan explicite),
 * puis place d'abord les produits labellisés, ensuite ceux analysés végétaliens, enfin les incertains.
 */
export function rankVeganResults(products: OffSearchProduct[]): { product: OffSearchProduct; status: 'label' | 'vegan' | 'maybe' | 'unknown' }[] {
  const rank = { label: 0, vegan: 1, maybe: 2, unknown: 3 } as const;
  return products
    .filter((p) => p.code && (p.product_name_fr || p.product_name || p.product_name_de))
    .map((p) => {
      const s = offVeganStatus(p);
      const status = hasVeganLabel(p) ? 'label' : s === 'non-vegan' ? null : s;
      return status ? { product: p, status } : null;
    })
    .filter((x): x is { product: OffSearchProduct; status: 'label' | 'vegan' | 'maybe' | 'unknown' } => x !== null)
    .sort((a, b) => rank[a.status] - rank[b.status]);
}

/** Message d'échec réseau : distingue l'absence de connexion d'un service indisponible. */
export const networkError = () =>
  typeof navigator !== 'undefined' && navigator.onLine === false ? 'Pas de connexion Internet.' : 'Open Food Facts ne répond pas pour le moment. Réessaie dans un instant.';

interface SearchHit {
  code: string;
  product_name?: string;
  product_name_fr?: string;
  product_name_de?: string;
  countries?: string | string[];
  brands?: string[] | string;
  labels_tags?: string[];
  ingredients_analysis_tags?: string[];
}

/** Convertit un résultat du moteur de recherche OFF (marques en tableau préfixé « xx: ») au format produit. */
export function hitToProduct(h: SearchHit): OffSearchProduct {
  const brands = Array.isArray(h.brands) ? h.brands.map((b) => b.replace(/^[a-z]{2}:/, '').replace(/-/g, ' ')).join(', ') : h.brands;
  const countries = (Array.isArray(h.countries) ? h.countries : (h.countries ?? '').split(',')).map((c) => c.trim()).filter(Boolean);
  return { code: h.code, product_name: h.product_name, product_name_fr: h.product_name_fr, product_name_de: h.product_name_de, brands, countries_tags: countries, labels_tags: h.labels_tags, ingredients_analysis_tags: h.ingredients_analysis_tags };
}

/**
 * Recherche par nom ou marque (produits vendus en France ou en Allemagne) via le moteur de recherche
 * d'Open Food Facts (search.openfoodfacts.org, accessible depuis le navigateur).
 * Les résultats ne contiennent pas les nutriments : la fiche complète est chargée au choix du produit.
 */
/** Pays retenus pour la recherche : France et Allemagne (courses en zone frontalière). */
export const OFF_COUNTRY_FILTER = 'countries:("en:france" OR "en:germany")';

/** Pays de vente utiles à afficher (France, Allemagne). */
export function soldIn(p: { countries_tags?: string[] }): ('FR' | 'DE')[] {
  const c = p.countries_tags ?? [];
  return [...(c.includes('en:france') ? ['FR' as const] : []), ...(c.includes('en:germany') ? ['DE' as const] : [])];
}

export async function searchOffProducts(query: string, signal?: AbortSignal): Promise<{ ok: true; results: ReturnType<typeof rankVeganResults> } | { ok: false; error: string }> {
  const q = query.replace(/["':()\\]/g, ' ').replace(/\s+/g, ' ').trim();
  if (q.length < 2) return { ok: false, error: 'Tape au moins 2 caractères.' };
  const params = new URLSearchParams({ q: `${q} ${OFF_COUNTRY_FILTER}`, page_size: '40', langs: 'fr,de', fields: 'code,product_name,product_name_fr,product_name_de,brands,countries,labels_tags,ingredients_analysis_tags' });
  try {
    const res = await fetch(`https://search.openfoodfacts.org/search?${params}`, { signal });
    if (!res.ok) return { ok: false, error: `Open Food Facts a répondu ${res.status}. Réessaie dans un moment.` };
    const data = (await res.json()) as { hits?: SearchHit[] };
    return { ok: true, results: rankVeganResults((data.hits ?? []).map(hitToProduct)) };
  } catch (e) {
    if ((e as Error).name === 'AbortError') return { ok: false, error: 'Recherche annulée.' };
    return { ok: false, error: networkError() };
  }
}
