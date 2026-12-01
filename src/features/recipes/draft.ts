/**
 * Brouillon de recette enregistré en continu pendant la saisie.
 *
 * Sur iPhone, une app installée sur l'écran d'accueil est souvent fermée par le
 * système quand on passe à une autre app (par exemple pour copier une recette) :
 * sans brouillon, tout ce qui n'avait pas été « Enregistré » était perdu.
 */
import { db } from '../../db/db';
import type { Recipe } from '../../db/schema';

export const DRAFT_KEY = 'recipe-draft';

export interface RecipeDraft {
  recipe: Recipe;
  /** La recette n'existe pas encore dans le carnet. */
  isNew: boolean;
  savedAt: string;
}

export async function saveDraft(recipe: Recipe, isNew: boolean): Promise<void> {
  await db.settings.put({ key: DRAFT_KEY, value: { recipe, isNew, savedAt: new Date().toISOString() } satisfies RecipeDraft });
}

export async function loadDraft(): Promise<RecipeDraft | undefined> {
  const row = await db.settings.get(DRAFT_KEY);
  return row?.value as RecipeDraft | undefined;
}

export async function clearDraft(): Promise<void> {
  await db.settings.delete(DRAFT_KEY);
}

/** Un brouillon vaut la peine d'être proposé s'il contient autre chose qu'une fiche vide. */
export function draftHasContent(r: Recipe): boolean {
  return !!(r.name.trim() || r.ingredients.some((i) => i.name.trim()) || r.steps.some((s) => s.trim()) || r.photo);
}
