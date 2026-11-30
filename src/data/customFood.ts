/**
 * Saisie manuelle d'un produit de marque à partir de son étiquette.
 * Seules les valeurs saisies sont enregistrées : un champ vide reste « inconnu ».
 */
import type { CustomFood } from '../db/schema';
import type { NutrientId } from '../engine/nutrients';
import { uid } from '../db/db';

/** Champs proposés, dans l'ordre d'une étiquette européenne (énergie exclue). */
export const LABEL_FIELDS: { id: NutrientId | 'salt'; label: string; unit: string }[] = [
  { id: 'fat', label: 'Matières grasses', unit: 'g' },
  { id: 'sfa', label: 'dont acides gras saturés', unit: 'g' },
  { id: 'carbs', label: 'Glucides', unit: 'g' },
  { id: 'sugars', label: 'dont sucres', unit: 'g' },
  { id: 'fiber', label: 'Fibres', unit: 'g' },
  { id: 'protein', label: 'Protéines', unit: 'g' },
  { id: 'salt', label: 'Sel', unit: 'g' },
  { id: 'calcium', label: 'Calcium', unit: 'mg' },
  { id: 'iron', label: 'Fer', unit: 'mg' },
  { id: 'vitD', label: 'Vitamine D', unit: 'µg' },
  { id: 'b12', label: 'Vitamine B12', unit: 'µg' },
  { id: 'iodine', label: 'Iode', unit: 'µg' },
  { id: 'ala', label: 'Oméga-3 (ALA)', unit: 'g' },
];

export interface LabelInput {
  name: string;
  brand?: string;
  barcode?: string;
  /** Valeurs pour 100 g ou 100 ml, telles qu'écrites sur l'étiquette (virgule acceptée). */
  values: Partial<Record<NutrientId | 'salt', string>>;
}

const num = (s?: string) => {
  if (s === undefined || s.trim() === '') return undefined;
  const v = Number(s.replace(',', '.').replace(/[<\s]/g, ''));
  return Number.isFinite(v) && v >= 0 ? v : undefined;
};

export function labelToCustomFood(input: LabelInput, id = `custom:${uid()}`): CustomFood {
  const n: CustomFood['n'] = {};
  for (const f of LABEL_FIELDS) {
    const v = num(input.values[f.id]);
    if (v === undefined) continue;
    // Le règlement 1169/2011 définit le sel comme sodium × 2,5 : sodium (mg) = sel (g) × 400.
    if (f.id === 'salt') n.sodium = Math.round(v * 400 * 100) / 100;
    else n[f.id] = v;
  }
  return {
    id,
    name: input.name.trim(),
    brand: input.brand?.trim() || undefined,
    barcode: input.barcode?.replace(/\D/g, '') || undefined,
    source: 'custom',
    n,
    sourceRef: 'Saisie manuelle depuis l’étiquette',
    createdAt: new Date().toISOString(),
  };
}
