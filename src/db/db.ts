import Dexie, { type Table } from 'dexie';
import type { Collection, CustomFood, Expense, FoodOverride, JournalEntry, PantryItem, PlannedMeal, PriceRecord, Profile, Recipe, Setting, ShoppingItem } from './schema';

export class VeganLifeDB extends Dexie {
  profile!: Table<Profile, string>;
  recipes!: Table<Recipe, string>;
  collections!: Table<Collection, string>;
  customFoods!: Table<CustomFood, string>;
  foodOverrides!: Table<FoodOverride, string>;
  journal!: Table<JournalEntry, string>;
  planner!: Table<PlannedMeal, string>;
  shopping!: Table<ShoppingItem, string>;
  pantry!: Table<PantryItem, string>;
  prices!: Table<PriceRecord, string>;
  expenses!: Table<Expense, string>;
  settings!: Table<Setting, string>;

  constructor(name = 'vegan-life') {
    super(name);
    this.version(1).stores({
      profile: 'id',
      recipes: 'id, name, favorite, *categories, *tags, updatedAt',
      collections: 'id, name',
      customFoods: 'id, name, barcode',
      foodOverrides: 'foodId',
      journal: 'id, date, [date+meal], recipeId, foodId',
      planner: 'id, date, recipeId',
      shopping: 'id, checked, aisle',
      pantry: 'id, location, bestBefore, foodId',
      prices: 'id, productName, foodId, date',
      expenses: 'id, date',
      settings: 'key',
    });
  }
}

export const db = new VeganLifeDB();

export const TABLE_NAMES = ['profile', 'recipes', 'collections', 'customFoods', 'foodOverrides', 'journal', 'planner', 'shopping', 'pantry', 'prices', 'expenses', 'settings'] as const;
export type TableName = (typeof TABLE_NAMES)[number];

export const uid = (prefix = ''): string => `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
export const nowIso = () => new Date().toISOString();
