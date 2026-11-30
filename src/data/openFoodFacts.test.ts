import { describe, expect, it } from 'vitest';
import { mapOffProduct, offVeganStatus } from './openFoodFacts';

describe('Open Food Facts', () => {
  // Structure de réponse OFF ; valeurs arbitraires pour tester les conversions.
  const product = {
    code: '1234567890123',
    product_name_fr: 'Boisson test',
    brands: 'MarqueA, MarqueB',
    nutriments: { proteins_100g: 3.3, calcium_100g: 0.12, 'vitamin-b12_100g': 0.00000038, 'vitamin-d_100g': '0.00000075', 'energy-kcal_100g': 39, iron_100g: -1 },
    allergens_tags: ['en:soybeans'],
    last_modified_t: 1700000000,
    ingredients_analysis_tags: ['en:vegan'],
  };
  it('convertit les grammes OFF dans les unités de l’application', () => {
    const f = mapOffProduct(product);
    expect(f.n.protein).toBe(3.3);
    expect(f.n.calcium).toBe(120);
    expect(f.n.b12).toBeCloseTo(0.38);
    expect(f.n.vitD).toBeCloseTo(0.75);
  });
  it('ignore l’énergie et les valeurs invalides', () => {
    const f = mapOffProduct(product);
    expect(Object.keys(f.n).some((k) => /energ|kcal/.test(k))).toBe(false);
    expect(f.n.iron).toBeUndefined();
  });
  it('conserve la provenance et la date de mise à jour', () => {
    const f = mapOffProduct(product);
    expect(f.id).toBe('off:1234567890123');
    expect(f.brand).toBe('MarqueA');
    expect(f.sourceRef).toContain('openfoodfacts.org/product/1234567890123');
    expect(f.sourceUpdatedAt).toBe(new Date(1700000000 * 1000).toISOString());
    expect(f.allergens).toEqual(['soybeans']);
  });
  it('lit le statut végétalien déclaré', () => {
    expect(offVeganStatus(product)).toBe('vegan');
    expect(offVeganStatus({ code: '1' })).toBe('unknown');
  });
});

import { rankVeganResults } from './openFoodFacts';
describe('recherche de produits de marque', () => {
  it('écarte les produits non végétaliens et classe les labellisés en premier', () => {
    const res = rankVeganResults([
      { code: '1', product_name: 'Yaourt au lait', ingredients_analysis_tags: ['en:non-vegan'] },
      { code: '2', product_name: 'Tofu fumé', ingredients_analysis_tags: ['en:vegan'] },
      { code: '3', product_name: 'Galettes', ingredients_analysis_tags: ['en:maybe-vegan'] },
      { code: '4', product_name: 'Steak végétal', labels_tags: ['en:vegan'], ingredients_analysis_tags: ['en:maybe-vegan'] },
      { code: '5', product_name: '' },
    ]);
    expect(res.map((r) => [r.product.code, r.status])).toEqual([['4', 'label'], ['2', 'vegan'], ['3', 'maybe']]);
  });
});

import { hitToProduct } from './openFoodFacts';
describe('résultats du moteur de recherche OFF', () => {
  it('normalise les marques préfixées', () => {
    expect(hitToProduct({ code: '1', product_name: 'Tofu', brands: ['xx:la-vie-claire', 'xx:Bjorg'] }).brands).toBe('la vie claire, Bjorg');
  });
});

import { hitToProduct as _hit, soldIn as _soldIn, OFF_COUNTRY_FILTER as _filter } from './openFoodFacts';
describe('produits allemands', () => {
  it('garde le nom allemand et les pays de vente', () => {
    const p = _hit({ code: '400', product_name_de: 'Räuchertofu', brands: ['xx:tofu-town'], countries: 'en:france,en:germany' } as never);
    expect(p.product_name_de).toBe('Räuchertofu');
    expect(p.brands).toBe('tofu town');
    expect(_soldIn(p)).toEqual(['FR', 'DE']);
    expect(_filter).toContain('en:germany');
  });
});
