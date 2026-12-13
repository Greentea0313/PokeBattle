import { describe, expect, it } from 'vitest';
import dictionary from '@/data/dictionary.json';
import pokemon from '@/data/pokemon.json';
import sets from '@/data/sets.json';
import type { Dictionary, Pokemon, PokemonSet, PokemonSets } from './types';
import { attackStyle, classifyRole } from './roles';

const dict = dictionary as unknown as Dictionary;
const allSets = sets as unknown as Record<string, PokemonSets>;
const byId = new Map((pokemon as unknown as Pokemon[]).map((p) => [p.id, p]));

function set(moves: string[], item: string, focus: PokemonSet['spread']['focus']): PokemonSet {
  const usage = (name: string) => ({ name, ko: name, pct: 50 });
  return {
    rank: 1,
    ability: usage('Rough Skin'),
    nature: { ...usage('Jolly'), up: 'spe', down: 'spa' },
    spread: { points: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 }, pct: 50, focus },
    item: usage(item),
    moves: moves.map(usage),
  };
}

describe('RoleClassifier', () => {
  const garchomp = byId.get('garchomp')!;

  it('applies the role rules in order and does not treat Taunt alone as lead (AR-P3-6)', () => {
    expect(classifyRole(garchomp, set(['Stealth Rock', 'Earthquake', 'Outrage', 'Fire Fang'], 'Choice Scarf', ['atk', 'spe']), dict).role).toBe('lead');
    expect(classifyRole(garchomp, set(['Taunt', 'Earthquake', 'Outrage', 'Iron Head'], 'Leftovers', ['hp', 'def']), dict).role).toBe('cushion');
    expect(classifyRole(garchomp, set(['Taunt', 'Will-O-Wisp', 'Earthquake', 'Iron Head'], 'Leftovers', ['atk', 'spe']), dict).role).toBe('support');
    expect(classifyRole(garchomp, set(['Earthquake', 'Outrage', 'Iron Head', 'Fire Fang'], 'Leftovers', ['hp', 'def']), dict).role).toBe('cushion');
    expect(classifyRole(garchomp, set(['Earthquake', 'Outrage', 'Iron Head', 'Fire Fang'], 'Choice Band', ['atk', 'spe']), dict).role).toBe('breaker');
    expect(classifyRole(garchomp, set(['Earthquake', 'Outrage', 'Swords Dance', 'Fire Fang'], 'Leftovers', ['atk', 'spe']), dict).role).toBe('ace');
  });

  it('reports physical, special or mixed attack style (FR-03-07)', () => {
    expect(attackStyle(set(['Earthquake', 'Outrage', 'Iron Head', 'Stealth Rock'], 'Leftovers', []), dict)).toBe('physical');
    expect(attackStyle(undefined, dict)).toBe('none');
  });

  it('gives every Pokémon in the snapshot one of the five roles', () => {
    for (const entry of byId.values()) {
      const { role } = classifyRole(entry, allSets[entry.id]?.sets[0], dict);
      expect(['lead', 'cushion', 'ace', 'breaker', 'support']).toContain(role);
    }
  });
});
