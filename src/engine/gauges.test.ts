import { describe, expect, it } from 'vitest';
import { computeGauge, referenceContextFromProfile } from './gauges';
import type { NutrientTotal } from './compute';
import type { NutrientId } from './nutrients';

const total = (nutrient: NutrientId, amount: number, extra: Partial<NutrientTotal> = {}): NutrientTotal => ({
  nutrient, amount, upper: amount, contributions: [], missing: [], belowLimit: [], trace: [], unquantifiedSources: [], approximate: false, coverage: 'complete', ...extra,
});

describe('jauges du jour', () => {
  const woman = referenceContextFromProfile({ referenceSex: 'female', ageBand: '25+', ironProfile: 'low-losses', weightKg: 60 });

  it('calcule le repère protéines à partir du poids', () => {
    const g = computeGauge(total('protein', 25), woman);
    expect(g.reference?.value).toBe(50);
    expect(g.ratio).toBeCloseTo(0.5);
    expect(g.state).toBe('in-progress');
  });

  it('sans poids, pas de jauge protéines mais une explication', () => {
    const g = computeGauge(total('protein', 25), { ...woman, weightKg: undefined });
    expect(g.state).toBe('no-reference');
    expect(g.missingReason).toMatch(/poids/);
  });

  it('plafonne la jauge à 100 % et marque le repère atteint', () => {
    const g = computeGauge(total('fiber', 40), woman);
    expect(g.reference?.value).toBe(25);
    expect(g.ratio).toBe(1);
    expect(g.state).toBe('reached');
  });

  it('n’affiche jamais de jauge pour les glucides (repère en part d’énergie)', () => {
    const g = computeGauge(total('carbs', 200), woman);
    expect(g.state).toBe('no-reference');
    expect(g.missingReason).toMatch(/énergie/);
  });

  it('utilise le niveau de phytates élevé par défaut pour le zinc', () => {
    expect(computeGauge(total('zinc', 5.5), woman).reference?.value).toBe(11);
  });

  it('signale une couverture partielle', () => {
    expect(computeGauge(total('iron', 5, { coverage: 'partial', missing: ['Tofu'] }), woman).partial).toBe(true);
  });

  it('signale un dépassement de la limite supérieure', () => {
    const g = computeGauge(total('vitD', 150), woman);
    expect(g.aboveUpperLimit?.value).toBe(100);
  });
});
