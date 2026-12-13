import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import dictionary from '@/data/dictionary.json';
import sets from '@/data/sets.json';
import type { Dictionary, PokemonSets } from '@/lib/core/types';
import { clientSets, computeSwVersion, TOP_ITEMS, TOP_MOVES } from './publish.mjs';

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

  it('computes a deterministic SW cache version that reacts to app, data and SW body changes', () => {
    const sw = readFileSync(resolve(__dirname, '../../public/sw.js'), 'utf8');
    const a = computeSwVersion('0.1.0', 'M-C.M8.20261201.p8-20261211', sw);
    const b = computeSwVersion('0.1.0', 'M-C.M8.20261201.p8-20261211', sw.replace(/^const VERSION = '[^']*';/m, "const VERSION = 'other';"));
    const c = computeSwVersion('0.1.0', 'M-C.M9.20270101', sw);
    const d = computeSwVersion('0.1.0', 'M-C.M8.20261201.p8-20261211', `${sw}\n// changed`);
    expect(a).toBe(b);
    expect(a).not.toBe(c);
    expect(a).not.toBe(d);
    expect(a).toContain('0.1.0-M-C.M8.20261201.p8-20261211-');
  });
});
