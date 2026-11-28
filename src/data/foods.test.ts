import { describe, expect, it } from 'vitest';
import { loadCiqual, searchFoods, bestMatch, normalize } from './foods';
import { classifyPlant, mentionsAnimalIngredient } from '../../scripts/plantClassifier';

describe('données CIQUAL générées', async () => {
  const idx = await loadCiqual();
  it('contient la provenance et la citation', () => {
    expect(idx.meta.publisher).toBe('Anses');
    expect(idx.meta.version).toBe('2025');
    expect(idx.meta.sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(idx.foods.length).toBe(idx.meta.plantFoods);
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
