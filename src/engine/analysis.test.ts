import { describe, expect, it } from 'vitest';
import { analyzeMeal } from './analysis';
import { foodTags, isSourceOf } from './foodTags';
import { loadCiqual, searchFoods } from '../data/foods';
import type { FoodComposition } from './types';

const fake = (name: string, n: FoodComposition['n'], subgroup = 'légumes'): FoodComposition => ({ id: `t:${name}`, name, source: 'custom', subgroup, n });

describe('critères « source de » (règlement 1924/2006)', () => {
  it('applique 15 % de la VNR pour 100 g', () => {
    expect(isSourceOf(fake('a', { vitC: 12 }), 'vitC')).toBe(true); // 15 % de 80 mg
    expect(isSourceOf(fake('a', { vitC: 11.9 }), 'vitC')).toBe(false);
    expect(isSourceOf(fake('a', { iron: 2.1 }), 'iron')).toBe(true); // 15 % de 14 mg
    expect(isSourceOf(fake('a', { ala: 0.3 }), 'ala')).toBe(true);
    expect(isSourceOf(fake('a', { fiber: 3 }), 'fiber')).toBe(true);
  });
  it('ne considère jamais une donnée manquante ou « traces » comme une source', () => {
    expect(isSourceOf(fake('a', {}), 'vitC')).toBe(false);
    expect(isSourceOf(fake('a', { vitC: 't' }), 'vitC')).toBe(false);
    expect(isSourceOf(fake('a', { vitC: '<50' }), 'vitC')).toBe(false);
  });
});

describe('analyse des repas avec les aliments CIQUAL', async () => {
  const idx = await loadCiqual();
  const find = (q: string) => {
    const f = searchFoods(idx.foods, q)[0];
    if (!f) throw new Error(`introuvable : ${q}`);
    return f;
  };
  const lentils = find('lentille corail cuite');
  const kiwi = find('kiwi');
  const tea = find('thé noir infusé');
  const spinach = find('épinard cuit');
  const linseed = find('lin graine');

  it('identifie lentilles + kiwi comme association favorable fer / vitamine C', () => {
    expect(foodTags(lentils).has('source-iron')).toBe(true);
    expect(foodTags(kiwi).has('source-vitC')).toBe(true);
    const ids = analyzeMeal([{ food: lentils }, { food: kiwi }]).map((i) => i.id);
    expect(ids).toContain('iron-vitc');
    expect(ids).not.toContain('suggest-vitc');
  });

  it('propose (sans l’imposer) une source de vitamine C quand elle manque', () => {
    const res = analyzeMeal([{ food: lentils }], { suggestionPool: [kiwi] });
    const s = res.find((i) => i.id === 'suggest-vitc');
    expect(s?.kind).toBe('suggestion');
    expect(s?.text).toMatch(/peut favoriser/);
    expect(s?.text.toLowerCase()).toContain('kiwi');
  });

  it('respecte les aliments à éviter dans les suggestions', () => {
    const s = analyzeMeal([{ food: lentils }], { suggestionPool: [kiwi], avoid: ['kiwi'] }).find((i) => i.id === 'suggest-vitc');
    expect(s?.text.toLowerCase()).not.toContain('kiwi');
  });

  it('signale le thé pendant un repas riche en fer', () => {
    expect(foodTags(tea).has('polyphenol-drink')).toBe(true);
    expect(analyzeMeal([{ food: lentils }, { food: tea }]).map((i) => i.id)).toContain('iron-polyphenols');
  });

  it('signale les phytates des légumineuses et les oxalates des épinards', () => {
    const ids = analyzeMeal([{ food: lentils }, { food: spinach }]).map((i) => i.id);
    expect(ids).toContain('phytates');
    expect(ids).toContain('calcium-oxalates');
  });

  it('distingue l’ALA et ne présente aucune conversion chiffrée', () => {
    const o = analyzeMeal([{ food: linseed }]).find((i) => i.id === 'omega3');
    expect(o).toBeDefined();
    expect(o!.text).not.toMatch(/\d+\s?%/);
  });

  it('n’affiche jamais de pourcentage d’absorption', () => {
    const all = analyzeMeal([{ food: lentils }, { food: kiwi }, { food: tea }, { food: spinach }, { food: linseed }]);
    for (const i of all) {
      expect(i.text).not.toMatch(/\d+\s?%/);
      expect(i.refs.length).toBeGreaterThan(0);
    }
  });

  it('ne produit rien pour un repas vide', () => {
    expect(analyzeMeal([])).toEqual([]);
  });
});
