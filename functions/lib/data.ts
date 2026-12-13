// SnapshotRepository for the Pages Function: the normalized JSON is bundled with the function.
import cooccurrence from '../../data/cooccurrence.json';
import dictionary from '../../data/dictionary.json';
import pokemon from '../../data/pokemon.json';
import sets from '../../data/sets.json';
import version from '../../data/version.json';
import scoring from '../../config/scoring.json';
import type { CoOccurrence, DataVersion, Dictionary, Pokemon, PokemonSets } from '../../lib/core/types';
import type { ScoringConfig, ScoringData } from './candidates';

export interface Snapshot extends ScoringData {
  version: DataVersion;
  byId: Map<string, Pokemon>;
  scoring: ScoringConfig;
}

let cached: Snapshot | null = null;

export function loadSnapshot(): Snapshot {
  if (cached) return cached;
  const list = pokemon as unknown as Pokemon[];
  cached = {
    pokemon: list,
    sets: sets as unknown as Record<string, PokemonSets>,
    dictionary: dictionary as unknown as Dictionary,
    cooccurrence: cooccurrence as unknown as CoOccurrence,
    version: version as DataVersion,
    byId: new Map(list.map((entry) => [entry.id, entry])),
    scoring: scoring as ScoringConfig,
  };
  return cached;
}
