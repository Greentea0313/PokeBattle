import { describe, expect, it } from 'vitest';
import dictionary from '@/data/dictionary.json';
import sets from '@/data/sets.json';
import type { Dictionary, PokemonSets } from '@/lib/core/types';
import { clientSets, TOP_ITEMS, TOP_MOVES } from './publish.mjs';

const all = sets as unknown as Record<string, PokemonSets>;
const dict = dictionary as unknown as Dictionary;

describe('publish: per-Pokémon set files', () => {
  it('keeps the ranked sets and adds move types', () => {
    const file = clientSets(all.garchomp, dict);
    expect(file.sets).toHaveLength(all.garchomp.sets.length);
    expect(file.sets[0].moves[0]).toMatchObject({ name: 'Earthquake', ko: '지진', type: 'ground' });
    expect(file.sets[0].nature).toEqual(all.garchomp.sets[0].nature);
  });

  it('keeps top moves and items for thin data, and every file stays small', () => {
    const ditto = clientSets(all.ditto, dict);
    expect(ditto.sets).toEqual([]);
    expect(ditto.moves[0].ko).toBe('변신');
    for (const entry of Object.values(all)) {
      const file = clientSets(entry, dict);
      expect(file.moves.length).toBeLessThanOrEqual(TOP_MOVES);
      expect(file.items.length).toBeLessThanOrEqual(TOP_ITEMS);
      expect(JSON.stringify(file).length).toBeLessThan(8 * 1024);
    }
  });
});
