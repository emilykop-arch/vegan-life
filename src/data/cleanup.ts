/**
 * Retrait des recettes de démarrage (version 1), à la demande de l'utilisatrice :
 * le carnet ne contient plus que ses propres recettes.
 * Une recette de démarrage modifiée par la personne était déjà devenue « user » et est conservée.
 * Les entrées de journal et du planning gardent leur libellé.
 */
import { db } from '../db/db';

const DONE_KEY = 'seed-removed-v1';

export async function removeSeedRecipes(): Promise<number> {
  if (await db.settings.get(DONE_KEY)) return 0;
  let removed = 0;
  await db.transaction('rw', [db.recipes, db.collections, db.planner, db.settings], async () => {
    const seeds = await db.recipes.where('id').startsWith('seed-').filter((r) => r.origin === 'seed').toArray();
    const ids = new Set(seeds.map((r) => r.id));
    removed = ids.size;
    if (removed) {
      await db.recipes.bulkDelete([...ids]);
      await db.collections.toCollection().modify((c) => { c.recipeIds = c.recipeIds.filter((id) => !ids.has(id)); });
      await db.planner.filter((p) => !!p.recipeId && ids.has(p.recipeId)).modify((p) => { delete p.recipeId; });
    }
    await db.settings.put({ key: DONE_KEY, value: new Date().toISOString() });
  });
  return removed;
}
