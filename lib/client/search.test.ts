import { describe, expect, it } from 'vitest';
import pokemon from '@/data/pokemon.json';
import type { Pokemon } from '@/lib/core/types';
import { MAX_SUGGESTIONS, sameSpecies, searchPokemon } from './search';

const list = pokemon as unknown as Pokemon[];
const names = (q: string, exclude: string[] = []) => searchPokemon(list, q, exclude).map((p) => p.nameKo);

describe('searchPokemon (AT-01)', () => {
  it('matches part of the official Korean name, ignoring spaces', () => {
    expect(names('한카')[0]).toBe('한카리아스');
    expect(names(' 메가 한카리아스 ')).toEqual(['메가한카리아스Z']);
    expect(names('리아스')).toContain('한카리아스');
  });

  it('lists regional forms and megas as separate entries (FR-01-04)', () => {
    expect(names('윈디')).toEqual(expect.arrayContaining(['윈디(히스이의 모습)']));
    expect(names('리자몽')).toEqual(expect.arrayContaining(['리자몽', '메가리자몽X', '메가리자몽Y']));
  });

  it('supports 초성 search (FR-01-07)', () => {
    expect(names('ㅎㅋㄹㅇㅅ')[0]).toBe('한카리아스');
  });

  it('shows at most 8, prefix matches first, and skips picked ones', () => {
    expect(searchPokemon(list, '메가').length).toBe(MAX_SUGGESTIONS);
    expect(names('한카', ['garchomp'])).not.toContain('한카리아스');
    expect(names('')).toEqual([]);
    expect(names('뮤츠')).toEqual([]);
  });

  it('detects two forms of one species', () => {
    expect(sameSpecies(list, 'garchomp', 'garchompmegaz')).toBe(true);
    expect(sameSpecies(list, 'garchomp', 'primarina')).toBe(false);
  });
});
