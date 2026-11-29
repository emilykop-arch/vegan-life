import { describe, expect, it } from 'vitest';
import { parseIngredientLine, parseRecipeHtml, parseRecipeText } from './recipeParser';

describe('analyse des lignes d’ingrédients', () => {
  it.each([
    ['200 g de lentilles corail', 'Lentilles corail', { amount: 200, unit: 'g' }],
    ['1,5 kg de pommes de terre', 'Pommes de terre', { amount: 1.5, unit: 'kg' }],
    ['2 c. à soupe d’huile d’olive', 'Huile d’olive', { amount: 2, unit: 'tbsp' }],
    ['1 cuillère à café de cumin', 'Cumin', { amount: 1, unit: 'tsp' }],
    ['25 cl de lait de coco', 'Lait de coco', { amount: 25, unit: 'cl' }],
    ['½ tasse de flocons d’avoine', 'Flocons d’avoine', { amount: 0.5, unit: 'cup' }],
    ['- 3 cs sauce soja', 'Sauce soja', { amount: 3, unit: 'tbsp' }],
  ])('%s', (line, name, quantity) => {
    expect(parseIngredientLine(line)).toMatchObject({ name, quantity });
  });
  it('garde les quantités en pièces sans inventer de masse', () => {
    expect(parseIngredientLine('2 oignons')).toEqual({ raw: '2 oignons', name: 'Oignons', countHint: 2 });
  });
  it('accepte une ligne sans quantité', () => {
    expect(parseIngredientLine('Sel, poivre')).toEqual({ raw: 'Sel, poivre', name: 'Sel, poivre' });
  });
  it('gère fractions et intervalles', () => {
    expect(parseIngredientLine('1/2 citron').countHint).toBe(0.5);
    expect(parseIngredientLine('2-3 g de sel').quantity).toEqual({ amount: 2.5, unit: 'g' });
  });
});

describe('analyse d’un texte de recette', () => {
  const text = `Curry de pois chiches
Un curry doux et rapide.
Pour 4 personnes
Préparation : 10 min
Cuisson : 25 min

Ingrédients
400 g de pois chiches cuits
20 cl de lait de coco
1 oignon

Préparation
1. Émincer l’oignon.
2. Ajouter le reste et mijoter.`;
  it('repère titre, portions, temps, ingrédients et étapes', () => {
    const r = parseRecipeText(text);
    expect(r.name).toBe('Curry de pois chiches');
    expect(r.description).toBe('Un curry doux et rapide.');
    expect(r.servings).toBe(4);
    expect(r.prepMinutes).toBe(10);
    expect(r.cookMinutes).toBe(25);
    expect(r.ingredients).toHaveLength(3);
    expect(r.steps).toEqual(['Émincer l’oignon.', 'Ajouter le reste et mijoter.']);
  });
  it('fonctionne sans titres de section', () => {
    const r = parseRecipeText('Salade\n200 g de quinoa\n1 concombre\nMélanger le tout.');
    expect(r.ingredients.map((i) => i.name)).toEqual(['Quinoa', 'Concombre']);
    expect(r.steps).toEqual(['Mélanger le tout.']);
  });
});

describe('import depuis le HTML (schema.org)', () => {
  it('lit les données JSON-LD', () => {
    const html = `<html><head><script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"WebPage"},{"@type":"Recipe","name":"Soupe &amp; pain","recipeYield":"4 portions","prepTime":"PT15M","cookTime":"PT1H10M","recipeIngredient":["300 g de carottes","1 oignon"],"recipeInstructions":[{"@type":"HowToStep","text":"Couper."},{"@type":"HowToStep","text":"Cuire."}]}]}</script></head></html>`;
    const r = parseRecipeHtml(html, 'https://exemple.fr/soupe');
    expect(r).toMatchObject({ name: 'Soupe & pain', servings: 4, prepMinutes: 15, cookMinutes: 70, steps: ['Couper.', 'Cuire.'], sourceUrl: 'https://exemple.fr/soupe' });
    expect(r!.ingredients[0].quantity).toEqual({ amount: 300, unit: 'g' });
  });
  it('renvoie null sans données structurées', () => {
    expect(parseRecipeHtml('<html><body>rien</body></html>')).toBeNull();
  });
});
