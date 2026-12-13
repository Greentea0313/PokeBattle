import { describe, expect, it } from 'vitest';
import scoring from '@/config/scoring.json';

// FR-03-03: weights and candidate count are the design-review values, kept in a config file.
describe('config/scoring.json', () => {
  it('keeps the confirmed weights 0.6 / 0.3 / 0.1 and N = 15', () => {
    expect(scoring.weights).toEqual({ coOccurrence: 0.6, typeComplement: 0.3, roleAdjustment: 0.1 });
    expect(scoring.candidateCount).toBe(15);
  });

  it('uses the stepped rank weights 3.0 / 2.0 / 1.0 (FR-03-01)', () => {
    expect(scoring.rankWeights.map((step) => step.weight)).toEqual([3, 2, 1]);
    expect(scoring.rankWeights.map((step) => step.maxRank)).toEqual([100, 500, null]);
  });
});
