import { describe, expect, it } from 'vitest';
import scoring from '@/config/scoring.json';
import cooccurrence from '@/data/cooccurrence.json';
import dictionary from '@/data/dictionary.json';
import pokemon from '@/data/pokemon.json';
import sets from '@/data/sets.json';
import type { CoOccurrence, Dictionary, Pokemon, PokemonSets } from '../../lib/core/types';
import { coOccurrenceWith, scoreCandidates, type ScoringData } from './candidates';

const data: ScoringData = {
  pokemon: pokemon as unknown as Pokemon[],
  sets: sets as unknown as Record<string, PokemonSets>,
  dictionary: dictionary as unknown as Dictionary,
  cooccurrence: cooccurrence as unknown as CoOccurrence,
};
const byId = new Map(data.pokemon.map((p) => [p.id, p]));

describe('CandidateScorer', () => {
  it('returns N = 15 candidates without inputs or their species (FR-03-04)', () => {
    const result = scoreCandidates(['garchomp', 'primarina'], data, scoring);
    expect(result).toHaveLength(scoring.candidateCount);
    const dex = result.map((c) => byId.get(c.id)!.dex);
    expect(dex).not.toContain(byId.get('garchomp')!.dex);
    expect(dex).not.toContain(byId.get('primarina')!.dex);
    expect(new Set(dex).size).toBe(dex.length);
  });

  it('is deterministic and order-independent for two inputs (FR-03-05)', () => {
    const a = scoreCandidates(['garchomp', 'primarina'], data, scoring);
    const b = scoreCandidates(['primarina', 'garchomp'], data, scoring);
    expect(a).toEqual(b);
    expect(scoreCandidates(['garchomp', 'primarina'], data, scoring)).toEqual(a);
  });

  it('ranks by the weighted score and exposes the evidence numbers (FR-03-01~03)', () => {
    const result = scoreCandidates(['garchomp'], data, scoring);
    const { weights } = scoring;
    for (const c of result) {
      const expected = weights.coOccurrence * c.coScore + weights.typeComplement * c.typeComplement + weights.roleAdjustment * c.roleAdjustment;
      expect(c.score).toBeCloseTo(expected, 2);
      expect(c.coOccurrence).toBeGreaterThanOrEqual(0);
      expect(c.coOccurrence).toBeLessThanOrEqual(1);
    }
    const seen = result.filter((c) => c.coScore > 0);
    for (let i = 1; i < seen.length; i += 1) expect(seen[i - 1].score).toBeGreaterThanOrEqual(seen[i].score);
    // Garchomp is weak to ice, dragon and fairy; covering candidates should list those types.
    expect(result.some((c) => c.covers.includes('ice'))).toBe(true);
  });

  it('computes the rank-weighted ratio from the index', () => {
    const { ratio } = coOccurrenceWith('garchomp', 'primarina', data);
    const expected = data.cooccurrence.partners.garchomp.primarina / data.cooccurrence.weight.garchomp;
    expect(ratio).toBeCloseTo(expected, 6);
  });

  it('falls back to CBD teammate ranks for an input with little top-team data (EX-07)', () => {
    const thin = data.pokemon.find((p) => (data.cooccurrence.weight[p.id] ?? 0) === 0 && (data.sets[p.id]?.teammates.length ?? 0) > 0)!;
    expect(thin).toBeDefined();
    const result = scoreCandidates([thin.id], data, scoring);
    expect(result).toHaveLength(scoring.candidateCount);
    expect(result.every((c) => c.sparse)).toBe(true);
    const teammates = new Set(data.sets[thin.id].teammates);
    expect(result.slice(0, 3).some((c) => teammates.has(c.id))).toBe(true);
  });

  it('applies FR-03-07 style bonus only for skewed inputs and keeps headroom below +1 (AR-P3-2)', () => {
    // garchomp (Choice Scarf ace) is physical; primarina is special.
    const skewed = scoreCandidates(['garchomp'], data, scoring);
    const nonClashingPhysical = skewed.find((c) => c.role !== 'ace' && c.style === 'physical');
    const nonClashingSpecial = skewed.find((c) => c.role !== 'ace' && c.style === 'special');
    expect(nonClashingPhysical).toBeDefined();
    expect(nonClashingSpecial).toBeDefined();
    expect(nonClashingPhysical!.roleAdjustment).toBe(0.5);
    expect(nonClashingSpecial!.roleAdjustment).toBe(1);

    const balanced = scoreCandidates(['garchomp', 'primarina'], data, scoring);
    for (const c of balanced) {
      expect([-1, 0.5]).toContain(c.roleAdjustment);
    }
  });

  it('normalizes each input co-occurrence before averaging mixed [popular, sparse] pairs (AR-P3-3)', () => {
    const popular = data.pokemon.find((p) => (data.cooccurrence.weight[p.id] ?? 0) >= 50)!;
    const sparse = data.pokemon.find((p) => p.dex !== popular.dex && (data.cooccurrence.weight[p.id] ?? 0) === 0 && (data.sets[p.id]?.teammates.length ?? 0) >= 5)!;
    const a = scoreCandidates([popular.id, sparse.id], data, scoring);
    const b = scoreCandidates([sparse.id, popular.id], data, scoring);
    expect(a).toEqual(b);
    // Popular input's top pokedb partner should remain competitive after per-input normalization.
    const topPopularPartner = Object.entries(data.cooccurrence.partners[popular.id] ?? {}).sort((x, y) => y[1] - x[1])[0][0];
    expect(a.some((c) => c.id === topPopularPartner)).toBe(true);
    const popularPick = a.find((c) => c.id === topPopularPartner)!;
    expect(popularPick.bestPartner?.inputId).toBe(popular.id);
    expect(popularPick.bestPartner?.sparse).toBe(false);
  });

  it('finishes within 50 ms per request on warm data (PR-04)', () => {
    scoreCandidates(['garchomp'], data, scoring);
    const started = performance.now();
    for (let i = 0; i < 10; i += 1) scoreCandidates(['garchomp', 'primarina'], data, scoring);
    expect((performance.now() - started) / 10).toBeLessThan(50);
  });

  it('rejects unknown ids', () => {
    expect(() => scoreCandidates(['missingno'], data, scoring)).toThrow();
  });
});
