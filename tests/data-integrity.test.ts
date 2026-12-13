import { describe, expect, it } from 'vitest';
import { readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import type { CoOccurrence, DataVersion, Dictionary, Pokemon, PokemonSets, TopTeam } from '@/lib/core/types';

// Checks the committed snapshot in data/ (UC-12 step 5, EX-11): a failure here blocks deployment.
const dataDir = path.resolve(__dirname, '..', 'data');
const read = <T,>(file: string): T => JSON.parse(readFileSync(path.join(dataDir, file), 'utf8')) as T;

const version = read<DataVersion>('version.json');
const pokemon = read<Pokemon[]>('pokemon.json');
const sets = read<Record<string, PokemonSets>>('sets.json');
const dictionary = read<Dictionary>('dictionary.json');
const cooccurrence = read<CoOccurrence>('cooccurrence.json');
const teams = read<TopTeam[]>('teams.json');
const report = read<{ missing: Record<string, string[]>; noMetadata: string[] }>('mapping-report.json');
const hangul = /[가-힣]/;

describe('data snapshot', () => {
  it('is fixed to regulation M-C, season M8 (CR-05) with a data version (FR-12-05)', () => {
    expect(version.regulation).toBe('M-C');
    expect(version.season).toBe('M8');
    expect(version.coOccurrenceSeason).toBe('M8');
    expect(version.sourceDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(version.dataVersion).toContain('M-C.M8.');
  });

  it('has no missing Korean names (FR-12-04)', () => {
    expect(report.missing).toEqual({ pokemon: [], moves: [], items: [], abilities: [], natures: [] });
    expect(report.noMetadata).toEqual([]);
    for (const entry of pokemon) expect(entry.nameKo, entry.name).toMatch(hangul);
    for (const [kind, table] of Object.entries(dictionary)) {
      for (const [name, info] of Object.entries(table as Record<string, { ko: string }>)) {
        expect(info.ko, `${kind}: ${name}`).toMatch(hangul);
      }
    }
  });

  it('has unique ids, valid types and a set record for every entry', () => {
    const ids = pokemon.map((entry) => entry.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const entry of pokemon) {
      expect(entry.types.length, entry.id).toBeGreaterThanOrEqual(1);
      expect(sets[entry.id], entry.id).toBeDefined();
    }
  });

  it('gives every mega entry its own stone and keeps stones off base forms (V-08)', () => {
    const stones = new Set(pokemon.filter((entry) => entry.mega).map((entry) => entry.mega!.item));
    for (const entry of pokemon) {
      for (const set of sets[entry.id].sets) {
        if (entry.mega) expect(set.item.name, entry.id).toBe(entry.mega.item);
        else expect(stones.has(set.item.name), `${entry.id} holds ${set.item.name}`).toBe(false);
      }
    }
  });

  it('builds sets in game input order with four moves (FR-07-01)', () => {
    for (const record of Object.values(sets)) {
      for (const set of record.sets) {
        expect(set.moves).toHaveLength(4);
        expect(Object.keys(set)).toEqual(['rank', 'ability', 'nature', 'spread', 'item', 'moves']);
      }
    }
  });

  it('keeps every set coherent across item, spread, nature and moves, and differentiates alternative sets', () => {
    const choiceItems = new Set(['Choice Band', 'Choice Specs', 'Choice Scarf']);
    const choiceOkStatus = new Set(['Trick', 'Switcheroo']);
    for (const [id, record] of Object.entries(sets)) {
      if (record.sets.length >= 2) {
        const sig = (s: PokemonSets['sets'][number]) => [...s.moves].map((m) => m.name).sort().join('|');
        expect(sig(record.sets[0]), `${id} rank 1 vs 2`).not.toBe(sig(record.sets[1]));
      }
      for (const set of record.sets) {
        const cats = set.moves.map((m) => dictionary.moves[m.name]?.category);
        const physical = cats.filter((c) => c === 'physical').length;
        const special = cats.filter((c) => c === 'special').length;
        if (set.item.name === 'Assault Vest') {
          expect(cats.includes('status'), `${id}#${set.rank} Assault Vest status`).toBe(false);
        }
        if (choiceItems.has(set.item.name)) {
          const badStatus = set.moves.some((m) => dictionary.moves[m.name]?.category === 'status' && !choiceOkStatus.has(m.name));
          expect(badStatus, `${id}#${set.rank} ${set.item.name} status`).toBe(false);
        }
        if (set.spread.focus.includes('spa') && !set.spread.focus.includes('atk')) {
          expect(physical <= special, `${id}#${set.rank} spa spread with physical moves`).toBe(true);
        }
        if (set.spread.focus.includes('atk') && !set.spread.focus.includes('spa')) {
          expect(special <= physical, `${id}#${set.rank} atk spread with special moves`).toBe(true);
        }
      }
    }
  });

  it('only references known entries from co-occurrence and top teams', () => {
    const ids = new Set(pokemon.map((entry) => entry.id));
    for (const [id, partners] of Object.entries(cooccurrence.partners)) {
      expect(ids.has(id), id).toBe(true);
      for (const partner of Object.keys(partners)) expect(ids.has(partner), partner).toBe(true);
    }
    for (const team of teams) for (const id of team.members) expect(ids.has(id), id).toBe(true);
    expect(cooccurrence.teamCount).toBe(teams.length);
  });

  it('keeps browser data under 3 MB in total (HR-01)', () => {
    const files = ['pokemon.json', 'sets.json', 'dictionary.json', 'cooccurrence.json', 'teams.json', 'version.json'];
    const bytes = files.reduce((sum, file) => sum + statSync(path.join(dataDir, file)).size, 0);
    expect(bytes).toBeLessThan(3 * 1024 * 1024);
  });
});
