import { describe, expect, it } from 'vitest';
import dictionary from '@/data/dictionary.json';
import { ABILITY_EFFECTS } from './abilityModifier';
import { analyzeWeakness, memberMultiplier } from './weakness';

describe('AbilityModifier', () => {
  it('applies type-changing abilities and marks the adjusted cell (FR-08-02)', () => {
    const rotom = { id: 'rotomwash', types: ['electric', 'water'] as const, ability: 'Levitate' };
    expect(memberMultiplier('ground', rotom)).toEqual({ id: 'rotomwash', multiplier: 0, adjusted: true });
    expect(memberMultiplier('grass', rotom)).toEqual({ id: 'rotomwash', multiplier: 2, adjusted: false });
    const snorlax = { id: 'snorlax', types: ['normal'] as const, ability: 'Thick Fat' };
    expect(memberMultiplier('fire', snorlax).multiplier).toBe(0.5);
    const heatran = { id: 'heatran', types: ['fire', 'steel'] as const, ability: 'Flash Fire' };
    expect(memberMultiplier('fire', heatran)).toEqual({ id: 'heatran', multiplier: 0, adjusted: true });
  });

  it('names each ability with its official Korean name from the snapshot dictionary', () => {
    const abilities = dictionary.abilities as Record<string, { ko: string }>;
    for (const [name, effect] of Object.entries(ABILITY_EFFECTS)) {
      if (abilities[name]) expect(effect.note.startsWith(`${abilities[name].ko}:`), name).toBe(true);
    }
  });
});

describe('analyzeWeakness', () => {
  const team = [
    { id: 'a', types: ['dragon', 'ground'] as const, ability: null }, // ice 4×
    { id: 'b', types: ['dragon', 'flying'] as const, ability: null }, // ice 4×
    { id: 'c', types: ['grass'] as const, ability: null }, // ice 2×
    { id: 'd', types: ['water'] as const, ability: 'Water Absorb' },
    { id: 'e', types: ['steel'] as const, ability: null },
    { id: 'f', types: ['ghost'] as const, ability: null },
  ];
  const summary = analyzeWeakness(team);
  const row = (type: string) => summary.rows.find((r) => r.type === type)!;

  it('counts 4×, 2×, ½, ¼ and immunities per attacking type (FR-08-01)', () => {
    expect(row('ice')).toMatchObject({ quad: 2, double: 1, half: 2, quarter: 0, immune: 0 });
    expect(row('ground')).toMatchObject({ immune: 1 });
    expect(row('water').immune).toBe(1);
    expect(summary.rows).toHaveLength(18);
  });

  it('highlights red for 3+ weak and no resist, yellow for 2+ weak (FR-08-03)', () => {
    // Ice: three weak but water and steel resist → yellow, not red.
    expect(row('ice').highlight).toBe('yellow');
    const glass = analyzeWeakness(team.slice(0, 3));
    expect(glass.rows.find((r) => r.type === 'ice')!.highlight).toBe('red');
  });

  it('summarizes warnings and solid types and lists who covers a weakness (FR-08-04, FR-08-06)', () => {
    expect(summary.warnings[0]).toBe('ice');
    expect(summary.warnings.length).toBeLessThanOrEqual(3);
    expect(row('ice').coveredBy).toEqual(['d', 'e']);
    for (const type of summary.solid) {
      expect(row(type).quad + row(type).double).toBe(0);
    }
  });

  it('ranks red (unresisted) warnings ahead of yellow warnings even when yellow has higher danger (AR-P3-5)', () => {
    // Rock: 3× double (a, b, c) + 0 resists → red, danger = 30.
    // Ice: 2× quad (a, b) + 2 resists (c, d) → yellow, danger = 38.
    const result = analyzeWeakness([
      { id: 'a', types: ['dragon', 'flying'], ability: null },
      { id: 'b', types: ['grass', 'flying'], ability: null },
      { id: 'c', types: ['fire'], ability: null },
      { id: 'd', types: ['water'], ability: null },
      { id: 'e', types: ['normal'], ability: null },
      { id: 'f', types: ['psychic'], ability: null },
    ]);
    const rock = result.rows.find((r) => r.type === 'rock')!;
    const ice = result.rows.find((r) => r.type === 'ice')!;
    expect(rock.highlight).toBe('red');
    expect(ice.highlight).toBe('yellow');
    expect(result.warnings[0]).toBe('rock');
    expect(result.warnings).toContain('ice');
  });
});
