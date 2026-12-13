import { describe, expect, it } from 'vitest';
import { effectiveness, typeMultiplier } from './typeChart';
import { TYPES } from './types';

// Independent 18×18 encoding of the standard chart (rows = attacker, columns = defender, TYPES order:
// normal fire water electric grass ice fighting poison ground flying psychic bug rock ghost dragon dark steel fairy).
// 0 = no effect, h = ½, 1 = neutral, 2 = super effective. FR-08-05 / AT-07.
const MATRIX: Record<string, string> = {
  normal: '111111111111h011h1',
  fire: '1hh122111112h1h121',
  water: '12h1h111211121h111',
  electric: '112hh111021111h111',
  grass: '1h21h11h2h1h21h1h1',
  ice: '1hh12h1122111121h1',
  fighting: '2111121h1hhh20122h',
  poison: '1111211hh111hh1102',
  ground: '1212h112101h211121',
  flying: '111h21211112h111h1',
  psychic: '1111112211h11110h1',
  bug: '1h1121hh1h211h12hh',
  rock: '121112h1h2121111h1',
  ghost: '011111111121121h11',
  dragon: '1111111111111121h0',
  dark: '111111h11121121h1h',
  steel: '1hhh121111112111h2',
  fairy: '1h11112h11111122h1',
};
const VALUE: Record<string, number> = { '0': 0, h: 0.5, '1': 1, '2': 2 };

describe('TypeChart', () => {
  it('matches the full 18×18 chart', () => {
    for (const attack of TYPES) {
      const row = MATRIX[attack];
      expect(row, attack).toHaveLength(18);
      TYPES.forEach((defend, index) => {
        expect(effectiveness(attack, defend), `${attack} → ${defend}`).toBe(VALUE[row[index]]);
      });
    }
  });

  it('multiplies both defending types', () => {
    expect(typeMultiplier('ice', ['dragon', 'ground'])).toBe(4);
    expect(typeMultiplier('electric', ['water', 'ground'])).toBe(0);
    expect(typeMultiplier('fire', ['water', 'rock'])).toBe(0.25);
    expect(typeMultiplier('fighting', ['normal'])).toBe(2);
  });
});
