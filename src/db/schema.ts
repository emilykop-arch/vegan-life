/**
 * Modèle de données utilisateur (stocké localement dans IndexedDB).
 *
 * Les données de référence (CIQUAL, connaissances nutritionnelles) sont livrées
 * avec l'application en lecture seule et ne sont jamais mélangées à ces tables.
 */
import type { MealSlot, PortionSize, Quantity } from '../engine/types';
import type { RecipeIngredient } from '../engine/recipe';
import type { EncodedValue } from '../engine/values';
import type { NutrientId } from '../engine/nutrients';
import type { Sex } from '../references/referenceValues';

export const SCHEMA_VERSION = 1;

export type DietType = 'vegan' | 'vegetarian' | 'flexitarian' | 'other';
export type CookTime = 'express' | 'short' | 'medium' | 'long';
export type Budget = 'tight' | 'moderate' | 'comfortable';

export interface Profile {
  id: 'me';
  displayName?: string;
  diet: DietType;
  /** Sert uniquement à choisir les références nutritionnelles affichées. */
  referenceSex: Sex;
  ageBand: '18-24' | '25+' | 'unspecified';
  ironProfile?: 'low-losses' | 'high-losses' | 'postmenopausal';
  /** Âge en années : sert uniquement à choisir les références (pas d'historique). */
  age?: number;
  /** Poids actuel en kg : sert uniquement à calculer le repère en protéines (g/kg). Une seule valeur, jamais d'historique. */
  weightKg?: number;
  /** Niveau d'apport en phytates retenu pour le repère en zinc (mg/j). */
  zincPhytates?: 300 | 600 | 900;
  allergies: string[];
  intolerances: string[];
  liked: string[];
  disliked: string[];
  avoid: string[];
  cuisines: string[];
  budget: Budget;
  cookTime: CookTime;
  equipment: string[];
  household: number;
  showNutritionSummary: boolean;
  updatedAt: string;
}

export const DEFAULT_PROFILE: Profile = {
  id: 'me',
  diet: 'vegan',
  referenceSex: 'unspecified',
  ageBand: 'unspecified',
  allergies: [],
  intolerances: [],
  liked: [],
  disliked: [],
  avoid: [],
  cuisines: [],
  budget: 'moderate',
  cookTime: 'short',
  equipment: ['plaques', 'four'],
  household: 2,
  showNutritionSummary: true,
  updatedAt: new Date(0).toISOString(),
};

export type RecipeCategory = 'breakfast' | 'lunch' | 'dinner' | 'dessert' | 'gouter' | 'snack' | 'sauce' | 'base' | 'batch';

export const RECIPE_CATEGORY_LABEL: Record<RecipeCategory, string> = {
  breakfast: 'Petit-déjeuner',
  lunch: 'Déjeuner',
  dinner: 'Dîner',
  dessert: 'Dessert',
  gouter: 'Goûter',
  snack: 'Collation',
  sauce: 'Sauce',
  base: 'Préparation de base',
  batch: 'Batch cooking',
};

export type Difficulty = 'easy' | 'medium' | 'hard';
export const DIFFICULTY_LABEL: Record<Difficulty, string> = { easy: 'Facile', medium: 'Intermédiaire', hard: 'Avancée' };

export type CostLevel = 1 | 2 | 3;
export const COST_LABEL: Record<CostLevel, string> = { 1: 'Économique', 2: 'Moyen', 3: 'Plus coûteux' };

export interface Recipe {
  id: string;
  name: string;
  description?: string;
  /** Photo stockée localement (data URL compressée). */
  photo?: string;
  ingredients: RecipeIngredient[];
  steps: string[];
  prepMinutes?: number;
  cookMinutes?: number;
  difficulty?: Difficulty;
  servings: number;
  cost?: CostLevel;
  categories: RecipeCategory[];
  tags: string[];
  favorite: boolean;
  origin: 'seed' | 'user' | 'import' | 'assistant';
  sourceUrl?: string;
  equipment?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface Collection {
  id: string;
  name: string;
  recipeIds: string[];
  createdAt: string;
}

/** Aliment personnalisé ou importé (Open Food Facts, étiquette). */
export interface CustomFood {
  id: string; // 'custom:…' ou 'off:<code-barres>'
  name: string;
  brand?: string;
  source: 'custom' | 'off';
  barcode?: string;
  n: Partial<Record<NutrientId, EncodedValue>>;
  allergens?: string[];
  ingredientsText?: string;
  densityGPerMl?: number;
  pieceGrams?: number;
  /** Référence et date de la donnée d'origine. */
  sourceRef?: string;
  sourceUpdatedAt?: string;
  createdAt: string;
}

/** Ajustements personnels d'un aliment de référence (portions, masse d'une pièce). */
export interface FoodOverride {
  foodId: string;
  portions?: Partial<Record<PortionSize, number>>;
  pieceGrams?: number;
  densityGPerMl?: number;
}

export interface JournalEntry {
  id: string;
  date: string; // AAAA-MM-JJ
  meal: MealSlot;
  kind: 'food' | 'recipe';
  foodId?: string;
  recipeId?: string;
  /** Libellé figé au moment de l'ajout (affichage si l'élément est supprimé). */
  label: string;
  quantity?: Quantity;
  portion?: PortionSize;
  /** Nombre de parts pour une recette. */
  servings?: number;
  note?: string;
  createdAt: string;
}

export interface PlannedMeal {
  id: string;
  date: string;
  meal: MealSlot;
  recipeId?: string;
  label: string;
  servings: number;
  note?: string;
}

export interface ShoppingItem {
  id: string;
  name: string;
  foodId?: string;
  quantity?: Quantity;
  aisle: string;
  checked: boolean;
  price?: number;
  fromPlan?: boolean;
  createdAt: string;
}

export type StorageLocation = 'pantry' | 'fridge' | 'freezer';
export const STORAGE_LABEL: Record<StorageLocation, string> = { pantry: 'Placard', fridge: 'Réfrigérateur', freezer: 'Congélateur' };

export interface PantryItem {
  id: string;
  name: string;
  foodId?: string;
  location: StorageLocation;
  quantity?: Quantity;
  approxLevel?: 'plenty' | 'some' | 'low';
  purchasedAt?: string;
  bestBefore?: string;
  createdAt: string;
}

export interface PriceRecord {
  id: string;
  productName: string;
  foodId?: string;
  brand?: string;
  store?: string;
  price: number;
  /** Quantité achetée pour ce prix. */
  quantity?: Quantity;
  date: string;
}

export interface Expense {
  id: string;
  date: string;
  amount: number;
  store?: string;
  note?: string;
}

export interface Setting {
  key: string;
  value: unknown;
}
