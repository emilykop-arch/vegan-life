import { describe, expect, it } from 'vitest';
import { labelToCustomFood } from './customFood';

describe('saisie d’un produit de marque', () => {
  it('enregistre seulement les valeurs saisies et convertit le sel en sodium', () => {
    const f = labelToCustomFood({ name: ' Tofu fumé ', brand: 'Marque X', values: { protein: '15,2', salt: '1,5', fiber: '', calcium: '120' } }, 'custom:t');
    expect(f).toMatchObject({ id: 'custom:t', name: 'Tofu fumé', brand: 'Marque X', source: 'custom' });
    expect(f.n).toEqual({ protein: 15.2, sodium: 600, calcium: 120 });
    expect('fiber' in f.n).toBe(false);
  });
  it('ignore les valeurs invalides au lieu de les inventer', () => {
    expect(labelToCustomFood({ name: 'x', values: { protein: 'abc', fat: '-2' } }).n).toEqual({});
  });
});
