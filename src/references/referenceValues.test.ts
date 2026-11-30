import { describe, expect, it } from 'vitest';
import { primaryReference, upperLimit, REFERENCES, referenceValuesFor } from './referenceValues';

describe('références nutritionnelles', () => {
  it('choisit la RNP adaptée au profil', () => {
    expect(primaryReference('iron', { sex: 'male' })?.value).toBe(11);
    expect(primaryReference('iron', { sex: 'female', ironProfile: 'high-losses' })?.value).toBe(16);
    expect(primaryReference('calcium', { sex: 'female', ageBand: '18-24' })?.value).toBe(1000);
    expect(primaryReference('calcium', { sex: 'male', ageBand: '25+' })?.value).toBe(950);
  });
  it('utilise l’AS quand il n’y a pas de RNP', () => {
    expect(primaryReference('b12', { sex: 'unspecified' })).toMatchObject({ kind: 'AI', value: 4 });
    expect(primaryReference('fiber', { sex: 'unspecified' })).toMatchObject({ kind: 'AI', value: 25 });
  });
  it('ne compare pas les références exprimées par kg ou par MJ', () => {
    expect(primaryReference('protein', { sex: 'female' })).toBeUndefined();
    expect(primaryReference('protein', { sex: 'female', weightKg: 60 })).toMatchObject({ kind: 'PRI', value: 50, unit: 'g/j', comparable: true });
    expect(primaryReference('b1', { sex: 'female' })).toBeUndefined();
    expect(primaryReference('b3', { sex: 'female' })).toBeUndefined();
  });
  it('ne choisit pas de référence de zinc sans connaître les phytates', () => {
    expect(primaryReference('zinc', { sex: 'female' })).toBeUndefined();
    expect(primaryReference('zinc', { sex: 'female', zincPhytates: 900 })?.value).toBe(11);
    expect(primaryReference('zinc', { sex: 'male', zincPhytates: 600 })?.value).toBe(11.7);
    expect(primaryReference('zinc', { sex: 'unspecified', zincPhytates: 900 })).toBeUndefined();
  });
  it('déduit la tranche d’âge de l’âge', async () => {
    const { ageBandFor } = await import('./referenceValues');
    expect([ageBandFor(17), ageBandFor(18), ageBandFor(24), ageBandFor(25), ageBandFor(undefined)]).toEqual(['unspecified', '18-24', '18-24', '25+', 'unspecified']);
  });
  it('ne mélange pas les sexes quand le profil n’est pas précisé', () => {
    expect(primaryReference('magnesium', { sex: 'unspecified' })).toBeUndefined();
    expect(primaryReference('vitC', { sex: 'unspecified' })?.value).toBe(110);
  });
  it('renvoie les limites supérieures comparables', () => {
    expect(upperLimit('calcium', 'female')?.value).toBe(2500);
    expect(upperLimit('vitA', 'female')).toBeUndefined(); // porte sur le rétinol préformé
  });
  it('chaque référence cite une source', () => {
    for (const r of REFERENCES) expect(['anses2021', 'efsa2017']).toContain(r.source);
    expect(referenceValuesFor('selenium', 'female').find((v) => v.kind === 'UL')?.value).toBe(300);
  });
});
