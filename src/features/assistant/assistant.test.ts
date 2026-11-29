import { describe, expect, it } from 'vitest';
import { checkRecipe, compatibleOptions, composeBowl, detectIntent, findSubstitutions, suggestFromIngredients } from './assistantLogic';
import { DEFAULT_PROFILE, type Recipe } from '../../db/schema';
import { SYSTEM_PROMPT, profileContext } from '../../ai/provider';

const r = (id: string, ings: string[], steps: string[] = []): Recipe => ({ id, name: id, servings: 2, ingredients: ings.map((name) => ({ name })), steps, categories: ['dinner'], tags: [], favorite: false, origin: 'user', createdAt: '', updatedAt: '' });
const profile = { ...DEFAULT_PROFILE };

describe('substitutions', () => {
  it('trouve les substitutions de l’œuf et de la crème', () => {
    expect(findSubstitutions('2 œufs')[0].from).toBe('Œuf');
    expect(findSubstitutions('Crème fraîche')[0].from).toBe('Crème');
    expect(findSubstitutions('carotte')).toEqual([]);
  });
  it('écarte les options incompatibles avec une allergie', () => {
    const egg = findSubstitutions('oeuf')[0];
    const opts = compatibleOptions(egg, { allergies: ['soja'], intolerances: [], avoid: [] });
    expect(opts.some((o) => o.to.includes('Tofu'))).toBe(false);
    expect(opts.length).toBe(egg.options.length - 1);
  });
  it('ne donne aucun chiffre nutritionnel dans les conséquences', () => {
    const all = findSubstitutions('oeuf beurre lait fromage').flatMap((s) => s.options.map((o) => o.nutrition));
    for (const text of all) expect(text).not.toMatch(/\d+\s?(mg|µg|g|%|kcal)/);
  });
});

describe('vérification d’une recette', () => {
  it('signale une allergie, avec substitutions compatibles', () => {
    const c = checkRecipe(r('x', ['200 g tofu ferme', 'riz']), { ...profile, allergies: ['soja'] });
    expect(c.conflicts).toHaveLength(1);
    expect(c.conflicts[0].reason).toBe('allergie : soja');
    expect(c.conflicts[0].substitutions.every((s) => !(s.allergens ?? []).includes('soja'))).toBe(true);
    expect(c.conflicts[0].substitutions.length).toBeGreaterThan(0);
  });
  it('repère le gluten via les ingrédients associés', () => {
    expect(checkRecipe(r('x', ['seitan', 'boulgour']), { ...profile, intolerances: ['gluten'] }).conflicts).toHaveLength(2);
  });
  it('détecte l’équipement manquant', () => {
    const c = checkRecipe(r('x', ['butternut'], ['Enfourner 30 minutes.', 'Mixer la soupe.']), { ...profile, equipment: ['plaques', 'four'] });
    expect(c.missingEquipment).toEqual(['mixeur']);
  });
});

describe('que cuisiner avec ce que j’ai', () => {
  const recipes = [r('dahl', ['lentilles corail', 'lait de coco', 'oignon', 'sel']), r('tofu', ['tofu', 'brocoli', 'riz']), r('salade', ['concombre', 'tomates', 'feta', 'olives', 'basilic'])];
  it('classe les recettes par ingrédients manquants', () => {
    const s = suggestFromIngredients(recipes, ['lentilles', 'oignon', 'lait de coco'], profile);
    expect(s[0].recipe.id).toBe('dahl');
    expect(s[0].missing).toEqual([]);
  });
  it('écarte les recettes en conflit avec le profil', () => {
    const s = suggestFromIngredients(recipes, ['tofu', 'brocoli', 'riz'], { ...profile, allergies: ['soja'] });
    expect(s.find((x) => x.recipe.id === 'tofu')).toBeUndefined();
  });
  it('ne propose rien sans ingrédient', () => {
    expect(suggestFromIngredients(recipes, [], profile)).toEqual([]);
  });
});

describe('composition d’un bol', () => {
  it('assemble base, protéine, légumes et graines', () => {
    const b = composeBowl(['riz', 'pois chiches', 'carottes', 'épinards', 'graines de courge', 'citron'], profile)!;
    expect(b).toMatchObject({ base: 'riz', protein: 'pois chiches', veg: ['carottes', 'épinards'], topping: 'graines de courge' });
    expect(b.recipeText).toMatch(/^Bol pois chiches et carottes\nPour 2 personnes\nIngrédients/);
  });
  it('respecte les allergies (pas de tahini si sésame)', () => {
    const b = composeBowl(['quinoa', 'tofu', 'courgette'], { ...profile, allergies: ['sésame'] })!;
    expect(b.sauce).not.toMatch(/tahini/i);
    expect(composeBowl(['tofu'], { ...profile, allergies: ['soja'] })).toBeNull();
  });
});

describe('intentions', () => {
  it('reconnaît une demande de substitution ou une liste d’ingrédients', () => {
    expect(detectIntent('Par quoi remplacer les œufs ?')).toEqual({ kind: 'substitute', ingredient: 'œufs' });
    expect(detectIntent('J’ai des lentilles, une carotte et du riz')).toEqual({ kind: 'cook-with', ingredients: ['lentilles', 'carotte', 'riz'] });
    expect(detectIntent('bonjour')).toEqual({ kind: 'unknown' });
  });
});

describe('consignes pour un fournisseur d’IA', () => {
  it('interdisent calories, poids et jugements', () => {
    expect(SYSTEM_PROMPT).toMatch(/calories/);
    expect(SYSTEM_PROMPT).toMatch(/poids/);
    expect(SYSTEM_PROMPT).toMatch(/Ne juge jamais/);
    expect(profileContext({ ...profile, allergies: ['soja'] })).toContain('Allergies : soja.');
  });
});
