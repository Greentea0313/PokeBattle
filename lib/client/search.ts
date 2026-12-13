// SearchBox logic (FR-01-01~07): partial match on the official Korean name, 초성 search, at most 8 results.
import { isChosungQuery, normalizeSearchText } from '@/lib/core/hangul';
import type { Pokemon } from '@/lib/core/types';

export const MAX_SUGGESTIONS = 8;

interface Indexed {
  pokemon: Pokemon;
  name: string;
  english: string;
}

const indexCache = new WeakMap<readonly Pokemon[], Indexed[]>();

function indexOf(list: readonly Pokemon[]): Indexed[] {
  const hit = indexCache.get(list);
  if (hit) return hit;
  const built = list.map((pokemon) => ({ pokemon, name: normalizeSearchText(pokemon.nameKo), english: normalizeSearchText(pokemon.name) }));
  indexCache.set(list, built);
  return built;
}

/**
 * Prefix matches come before matches inside the name, then the usage ranking decides.
 * Only entries of the regulation M-C snapshot exist in the list, so nothing else can be found (FR-01-03).
 */
export function searchPokemon(list: readonly Pokemon[], query: string, exclude: readonly string[] = []): Pokemon[] {
  const q = normalizeSearchText(query);
  if (!q) return [];
  const chosung = isChosungQuery(q);
  const scored: { pokemon: Pokemon; quality: number }[] = [];
  for (const entry of indexOf(list)) {
    if (exclude.includes(entry.pokemon.id)) continue;
    const target = chosung ? entry.pokemon.chosung : entry.name;
    let index = target.indexOf(q);
    if (index < 0 && !chosung) index = entry.english.indexOf(q);
    if (index < 0) continue;
    scored.push({ pokemon: entry.pokemon, quality: index === 0 ? 0 : 1 });
  }
  scored.sort((a, b) => a.quality - b.quality || a.pokemon.usageRank - b.pokemon.usageRank || a.pokemon.nameKo.localeCompare(b.pokemon.nameKo, 'ko'));
  return scored.slice(0, MAX_SUGGESTIONS).map((s) => s.pokemon);
}

/** True when the two picks are forms of one species, which the API rejects (V-03). */
export function sameSpecies(list: readonly Pokemon[], a: string, b: string): boolean {
  const dex = (id: string) => list.find((p) => p.id === id)?.dex;
  return dex(a) !== undefined && dex(a) === dex(b);
}
