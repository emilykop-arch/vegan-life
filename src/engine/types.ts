import type { NutrientId } from './nutrients';
import type { EncodedValue } from './values';

export type FoodSource = 'ciqual' | 'usda' | 'off' | 'custom';

/** Composition d'un aliment pour 100 g de partie comestible. */
export interface FoodComposition {
  id: string;
  name: string;
  source: FoodSource;
  group?: string;
  subgroup?: string;
  /** Valeurs pour 100 g. Une clé absente signifie « donnée manquante ». */
  n: Partial<Record<NutrientId, EncodedValue>>;
  /** Masse volumique en g/mL si connue (permet les conversions depuis un volume). */
  densityGPerMl?: number;
  /** Masse moyenne d'une pièce, en g, si connue. */
  pieceGrams?: number;
}

export const MASS_UNITS = ['g', 'kg', 'mg'] as const;
export const VOLUME_UNITS = ['ml', 'cl', 'dl', 'l', 'tsp', 'tbsp', 'cup'] as const;
export const COUNT_UNITS = ['piece'] as const;

export type MassUnit = (typeof MASS_UNITS)[number];
export type VolumeUnit = (typeof VOLUME_UNITS)[number];
export type QuantityUnit = MassUnit | VolumeUnit | 'piece';

export interface Quantity {
  amount: number;
  unit: QuantityUnit;
}

export type PortionSize = 'small' | 'medium' | 'large';

export type MealSlot = 'breakfast' | 'lunch' | 'snack' | 'dinner' | 'other';

export const MEAL_LABEL: Record<MealSlot, string> = {
  breakfast: 'Petit-déjeuner',
  lunch: 'Déjeuner',
  snack: 'Goûter / collation',
  dinner: 'Dîner',
  other: 'Autre',
};

/** Élément consommé ou prévu : un aliment, avec une quantité facultative. */
export interface IntakeItem {
  foodId?: string;
  /** Libellé libre (ex. ingrédient de recette non relié à un aliment). */
  label: string;
  quantity?: Quantity;
  portion?: PortionSize;
  meal?: MealSlot;
  /** Identifiant de la recette d'origine si l'élément vient d'une recette. */
  fromRecipeId?: string;
}

export type GramsMethod = 'mass' | 'density' | 'assumed-density' | 'piece' | 'portion';

export type GramsResult =
  | { ok: true; grams: number; approximate: boolean; method: GramsMethod }
  | { ok: false; reason: 'no-quantity' | 'no-density' | 'no-piece-weight' | 'invalid' | 'no-food' };

export interface ResolvedItem {
  item: IntakeItem;
  food?: FoodComposition;
  grams: GramsResult;
}
