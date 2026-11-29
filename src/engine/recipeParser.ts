/**
 * Import de recettes depuis du texte libre ou du HTML (données structurées schema.org).
 * Analyse déterministe ; le résultat est toujours présenté pour vérification.
 */
import type { Quantity, QuantityUnit } from './types';

export interface ParsedIngredient {
  raw: string;
  name: string;
  quantity?: Quantity;
  /** Quantité non convertible (ex. « 1 oignon ») conservée telle quelle. */
  countHint?: number;
}

export interface ParsedRecipe {
  name: string;
  description?: string;
  servings?: number;
  prepMinutes?: number;
  cookMinutes?: number;
  ingredients: ParsedIngredient[];
  steps: string[];
  sourceUrl?: string;
}

const END = '(?=[\\s,.]|$)';
const U = (src: string) => new RegExp(`^(?:${src})${END}\\.?`, 'i');
const UNIT_PATTERNS: [RegExp, QuantityUnit][] = [
  [U('kg|kilos?|kilogrammes?'), 'kg'],
  [U('mg|milligrammes?'), 'mg'],
  [U('g|gr|grammes?'), 'g'],
  [U('ml|millilitres?'), 'ml'],
  [U('cl|centilitres?'), 'cl'],
  [U('dl|d[ée]cilitres?'), 'dl'],
  [U('l|litres?'), 'l'],
  [U('c(?:uill?(?:è|e)res?|uil)?\\.?\\s*(?:à|a)\\s*(?:soupe|s)|c\\.\\s?s|càs|cas|cs|tbsp'), 'tbsp'],
  [U('c(?:uill?(?:è|e)res?|uil)?\\.?\\s*(?:à|a)\\s*(?:café|cafe|c)|c\\.\\s?c|càc|cac|cc|tsp'), 'tsp'],
  [U('tasses?|cups?|verres?'), 'cup'],
];

const FRACTIONS: Record<string, number> = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3 };

function parseNumber(s: string): number | undefined {
  const t = s.trim().replace(',', '.');
  if (FRACTIONS[t] !== undefined) return FRACTIONS[t];
  const mixed = /^(\d+)\s*([½¼¾⅓⅔])$/.exec(t);
  if (mixed) return Number(mixed[1]) + FRACTIONS[mixed[2]];
  const frac = /^(\d+)\/(\d+)$/.exec(t);
  if (frac) return Number(frac[2]) ? Number(frac[1]) / Number(frac[2]) : undefined;
  const range = /^(\d+(?:\.\d+)?)\s*[-à]\s*(\d+(?:\.\d+)?)$/.exec(t);
  if (range) return (Number(range[1]) + Number(range[2])) / 2;
  const n = Number(t);
  return Number.isFinite(n) ? n : undefined;
}

export function parseIngredientLine(line: string): ParsedIngredient {
  const raw = line.trim().replace(/^[-•*·▪︎◦]\s*/, '').trim();
  const m = /^(\d+\/\d+|(?:\d+(?:[.,]\d+)?\s*[-à]\s*)?\d+(?:[.,]\d+)?(?:\s*[½¼¾⅓⅔])?|[½¼¾⅓⅔])\s*(.*)$/.exec(raw);
  if (!m) return { raw, name: cleanName(raw) };
  const amount = parseNumber(m[1]);
  let rest = m[2].trim();
  if (amount === undefined) return { raw, name: cleanName(raw) };
  for (const [re, unit] of UNIT_PATTERNS) {
    const um = re.exec(rest);
    if (um) {
      rest = rest.slice(um[0].length).trim();
      return { raw, name: cleanName(rest), quantity: { amount, unit } };
    }
  }
  return { raw, name: cleanName(rest), countHint: amount };
}

function cleanName(s: string): string {
  return s
    .replace(/^(de |d’|d'|du |des )/i, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^./, (c) => c.toUpperCase());
}

const ING_HEADER = /^(ingr[ée]dients?|il vous faut|liste des courses)\s*:?\s*$/i;
const STEP_HEADER = /^(pr[ée]paration|instructions?|[ée]tapes?|recette|m[ée]thode|r[ée]alisation)\s*:?\s*$/i;

export function parseRecipeText(text: string): ParsedRecipe {
  const lines = text.split(/\r?\n/).map((l) => l.trim());
  const nonEmpty = lines.filter(Boolean);
  let name = nonEmpty[0] ?? 'Recette importée';
  const ingredients: ParsedIngredient[] = [];
  const steps: string[] = [];
  let section: 'head' | 'ing' | 'steps' = 'head';
  let servings: number | undefined;
  let prep: number | undefined;
  let cook: number | undefined;
  const headLines: string[] = [];

  for (const line of lines) {
    if (!line) continue;
    if (ING_HEADER.test(line)) { section = 'ing'; continue; }
    if (STEP_HEADER.test(line)) { section = 'steps'; continue; }
    const serv = /(?:pour|portions?|personnes?|parts?)\D{0,12}(\d+)|(\d+)\s*(?:personnes?|portions?|parts?)/i.exec(line);
    if (serv && section !== 'steps' && line.length < 40) { servings = Number(serv[1] ?? serv[2]); continue; }
    const p = /pr[ée]paration\s*:?\s*(\d+)\s*min/i.exec(line);
    const c = /cuisson\s*:?\s*(\d+)\s*min/i.exec(line);
    const h = /cuisson\s*:?\s*(\d+)\s*h(?:eures?)?\s*(\d+)?/i.exec(line);
    if (p || c || h) {
      if (p) prep = Number(p[1]);
      if (c) cook = Number(c[1]);
      else if (h) cook = Number(h[1]) * 60 + Number(h[2] ?? 0);
      continue;
    }
    if (section === 'head') headLines.push(line);
    else if (section === 'ing') ingredients.push(parseIngredientLine(line));
    else steps.push(line.replace(/^(\d+[.)-]|étape\s*\d+\s*:?)\s*/i, '').trim());
  }

  // Sans titres de sections : heuristique — lignes commençant par une quantité = ingrédients.
  if (!ingredients.length && !steps.length) {
    headLines.length = 0;
    nonEmpty.slice(1).forEach((l) => {
      if (/^[-•*]?\s*(\d|[½¼¾])/.test(l) && l.length < 80 && !/^\d+[.)]\s+\p{Lu}/u.test(l)) ingredients.push(parseIngredientLine(l));
      else steps.push(l.replace(/^\d+[.)-]\s*/, ''));
    });
  } else {
    name = headLines[0] ?? name;
  }
  const description = headLines.slice(1).join(' ') || undefined;
  return { name, description, servings, prepMinutes: prep, cookMinutes: cook, ingredients, steps: steps.filter(Boolean) };
}

const isoMinutes = (d?: string): number | undefined => {
  if (!d) return undefined;
  const m = /P(?:T)?(?:(\d+)H)?(?:(\d+)M)?/i.exec(d);
  if (!m) return undefined;
  const v = Number(m[1] ?? 0) * 60 + Number(m[2] ?? 0);
  return v || undefined;
};

/** Extrait une recette des données structurées JSON-LD (schema.org/Recipe) d'une page HTML. */
export function parseRecipeHtml(html: string, url?: string): ParsedRecipe | null {
  const scripts = [...html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]);
  for (const s of scripts) {
    let data: unknown;
    try {
      data = JSON.parse(s.trim());
    } catch {
      continue;
    }
    const recipe = findRecipe(data);
    if (!recipe) continue;
    const r = recipe as Record<string, unknown>;
    const instr = r.recipeInstructions;
    const steps: string[] = Array.isArray(instr)
      ? instr.flatMap((x) => (typeof x === 'string' ? [x] : (x as Record<string, unknown>)['@type'] === 'HowToSection' ? ((x as Record<string, unknown>).itemListElement as Record<string, unknown>[] ?? []).map((y) => String(y.text ?? '')) : [String((x as Record<string, unknown>).text ?? '')]))
      : typeof instr === 'string' ? instr.split(/\n+/) : [];
    const yieldRaw = Array.isArray(r.recipeYield) ? r.recipeYield[0] : r.recipeYield;
    const servings = yieldRaw ? Number(/\d+/.exec(String(yieldRaw))?.[0]) || undefined : undefined;
    return {
      name: decode(String(r.name ?? 'Recette importée')),
      description: r.description ? decode(String(r.description)) : undefined,
      servings,
      prepMinutes: isoMinutes(r.prepTime as string),
      cookMinutes: isoMinutes(r.cookTime as string),
      ingredients: ((r.recipeIngredient as string[]) ?? []).map((l) => parseIngredientLine(decode(String(l)))),
      steps: steps.map((s) => decode(s.trim())).filter(Boolean),
      sourceUrl: url,
    };
  }
  return null;
}

function findRecipe(data: unknown): unknown {
  if (!data || typeof data !== 'object') return null;
  if (Array.isArray(data)) {
    for (const d of data) {
      const r = findRecipe(d);
      if (r) return r;
    }
    return null;
  }
  const o = data as Record<string, unknown>;
  const type = o['@type'];
  if (type === 'Recipe' || (Array.isArray(type) && type.includes('Recipe'))) return o;
  if (o['@graph']) return findRecipe(o['@graph']);
  return null;
}

function decode(s: string): string {
  return s.replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, '’').replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ').replace(/<[^>]+>/g, '').trim();
}
