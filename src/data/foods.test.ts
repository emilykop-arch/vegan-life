import { describe, expect, it } from 'vitest';
import { loadCiqual, searchFoods, bestMatch, normalize } from './foods';
import { classifyPlant, mentionsAnimalIngredient } from '../../scripts/plantClassifier';

describe('données CIQUAL générées', async () => {
  const idx = await loadCiqual();
  it('contient la provenance et la citation', () => {
    expect(idx.meta.publisher).toBe('Anses');
    expect(idx.meta.version).toBe('2025');
    expect(idx.meta.sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(idx.foods.filter((f) => f.source === 'ciqual').length).toBe(idx.meta.plantFoods);
  });
  it('ne contient aucune donnée énergétique', () => {
    for (const f of idx.foods) for (const k of Object.keys(f.n)) expect(k).not.toMatch(/energ|kcal|kj|calor/i);
  });
  it('ne contient pas d’aliments d’origine animale évidents', () => {
    const names = idx.foods.map((f) => f.name.toLowerCase());
    for (const bad of ['poulet', 'saumon', 'jambon', 'emmental', 'oeuf dur', 'miel', 'beurre doux', 'gélatine']) {
      expect(names.filter((n) => n.includes(bad) && !/végétal|soja|tofu/.test(n))).toEqual([]);
    }
  });
  it('contient les aliments végétaux de base', () => {
    for (const q of ['lentille corail', 'tofu', 'kiwi', 'pois chiche', 'graine de lin', 'boisson soja calcium']) {
      expect(searchFoods(idx.foods, q).length, q).toBeGreaterThan(0);
    }
  });
  it('conserve les valeurs réelles de la table (contrôle ponctuel)', () => {
    const tofu = idx.foods.find((f) => f.name === 'Tofu nature, préemballé');
    expect(tofu).toBeDefined();
    expect(typeof tofu!.n.protein).toBe('number');
  });
  it('relie un libellé d’ingrédient à un aliment', () => {
    expect(bestMatch(idx.foods, '200 g de lentilles corail')?.name.toLowerCase()).toContain('lentille corail');
  });
});

describe('classement végétal', () => {
  it('écarte les ingrédients animaux et accepte les expressions végétales', () => {
    expect(mentionsAnimalIngredient('Gratin au fromage')).toBe(true);
    expect(mentionsAnimalIngredient('Lait de coco')).toBe(false);
    expect(mentionsAnimalIngredient('Beurre de cacahuète')).toBe(false);
    expect(mentionsAnimalIngredient('Crème de soja')).toBe(false);
  });
  it('respecte les mentions explicites de CIQUAL', () => {
    expect(classifyPlant({ group: 'entrées et plats composés', subgroup: 'plats composés', name: 'Nuggets de soja (ne convient pas aux véganes ou végétaliens)' })).toBe('excluded');
    expect(classifyPlant({ group: 'entrées et plats composés', subgroup: 'plats composés', name: 'Bouchées au soja (convient aux véganes ou végétaliens)' })).toBe('plant');
  });
  it('marque les produits transformés à vérifier', () => {
    expect(classifyPlant({ group: 'produits céréaliers', subgroup: 'pains et assimilés', name: 'Pain de campagne' })).toBe('check');
    expect(classifyPlant({ group: 'fruits, légumes, légumineuses et oléagineux', subgroup: 'fruits', name: 'Kiwi, pulpe et graines, cru' })).toBe('plant');
  });
});

describe('normalisation', () => {
  it('supprime accents et ponctuation', () => {
    expect(normalize('Œuf, Épinard  cuit')).toBe('oeuf epinard cuit');
  });
});

describe('complément USDA et classement des ingrédients', () => {
  it('ajoute les ingrédients absents de CIQUAL, avec leur provenance', async () => {
    const { loadCiqual } = await import('./foods');
    const idx = await loadCiqual();
    const usda = idx.foods.filter((f) => f.source === 'usda');
    expect(usda.length).toBeGreaterThan(10);
    const almond = idx.byId.get('usda:12195')!;
    expect(almond.name).toMatch(/Purée d'amande/);
    expect(almond.n.protein).toBe(20.96);
    // Glucides comparables à CIQUAL : fibres retirées des glucides « par différence ».
    expect(almond.n.carbs).toBeCloseTo(18.82 - 10.3, 2);
    expect(almond.n.iodine).toBeUndefined();
  });
  it('propose la forme sèche avant la forme cuite', async () => {
    const { loadCiqual, searchFoods, bestMatch } = await import('./foods');
    const { foods } = await loadCiqual();
    expect(searchFoods(foods, "flocons d'avoine", 1)[0].name).toBe("Flocons d'avoine");
    expect(bestMatch(foods, "80 g de flocons d'avoine")?.name).toBe("Flocons d'avoine");
    expect(searchFoods(foods, 'haricots noirs', 1)[0].name).toBe('Haricot noir, sec');
    expect(searchFoods(foods, 'flocons d avoine bouillis', 1)[0].name).toMatch(/bouillis/);
    expect(searchFoods(foods, 'tomate', 1)[0].name).not.toMatch(/séchée/);
  });
  it('comprend les noms courants en cuisine', async () => {
    const { loadCiqual, searchFoods } = await import('./foods');
    const { foods } = await loadCiqual();
    expect(searchFoods(foods, 'lait de soja', 1)[0].name).toMatch(/^Boisson au soja/);
    expect(searchFoods(foods, "poudre d'amande", 1)[0].name).toMatch(/^Amande, émondée/);
    expect(searchFoods(foods, 'cacao maigre', 1)[0].name).toMatch(/Cacao maigre/);
    expect(searchFoods(foods, 'levure maltée', 1)[0].name).toMatch(/Levure de bière/);
    expect(searchFoods(foods, 'farine', 1)[0].name).toMatch(/^Farine/);
  });
});
