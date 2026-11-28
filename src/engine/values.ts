/**
 * Représentation d'une teneur nutritionnelle en conservant son statut.
 * Une donnée manquante n'est jamais convertie en zéro.
 */

export type NutrientValue =
  | { kind: 'value'; v: number }
  /** Présent à l'état de traces (non quantifié). */
  | { kind: 'trace' }
  /** Inférieur à une limite de quantification. */
  | { kind: 'lt'; limit: number }
  | { kind: 'missing' };

/** Forme compacte stockée en JSON : nombre, "t", "<0.2" ; absent = manquant. */
export type EncodedValue = number | string;

export const MISSING: NutrientValue = { kind: 'missing' };

const toNumber = (s: string): number => Number(s.replace(/\s/g, '').replace(',', '.'));

export function parseCiqualValue(raw: string): NutrientValue {
  const s = raw.trim();
  if (s === '' || s === '-') return MISSING;
  if (/^traces?$/i.test(s)) return { kind: 'trace' };
  const lt = /^<\s*([\d.,]+)$/.exec(s);
  if (lt) {
    const limit = toNumber(lt[1]);
    return Number.isFinite(limit) ? { kind: 'lt', limit } : MISSING;
  }
  const v = toNumber(s);
  if (!Number.isFinite(v) || v < 0) return MISSING;
  return { kind: 'value', v };
}

export function encodeValue(value: NutrientValue): EncodedValue | undefined {
  switch (value.kind) {
    case 'value':
      return value.v;
    case 'trace':
      return 't';
    case 'lt':
      return `<${value.limit}`;
    case 'missing':
      return undefined;
  }
}

export function decodeValue(enc: EncodedValue | undefined | null): NutrientValue {
  if (enc === undefined || enc === null) return MISSING;
  if (typeof enc === 'number') return Number.isFinite(enc) && enc >= 0 ? { kind: 'value', v: enc } : MISSING;
  if (enc === 't') return { kind: 'trace' };
  if (enc.startsWith('<')) {
    const limit = Number(enc.slice(1));
    return Number.isFinite(limit) ? { kind: 'lt', limit } : MISSING;
  }
  const v = Number(enc);
  return Number.isFinite(v) && v >= 0 ? { kind: 'value', v } : MISSING;
}
