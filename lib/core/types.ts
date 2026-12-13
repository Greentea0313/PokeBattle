// Shared domain model (SW-04 그림 2-3). Used by the browser, the Pages Function and the data CLI,
// so this file must not import DOM or Node APIs.

export const TYPES = [
  'normal', 'fire', 'water', 'electric', 'grass', 'ice', 'fighting', 'poison', 'ground',
  'flying', 'psychic', 'bug', 'rock', 'ghost', 'dragon', 'dark', 'steel', 'fairy',
] as const;
export type TypeName = (typeof TYPES)[number];

/** 선봉 · 쿠션 · 에이스 · 돌파 · 서포트 (FR-04-03). */
export const ROLES = ['lead', 'cushion', 'ace', 'breaker', 'support'] as const;
export type Role = (typeof ROLES)[number];

export const STAT_KEYS = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'] as const;
export type StatKey = (typeof STAT_KEYS)[number];
export type StatTable = Record<StatKey, number>;

export type MoveCategory = 'physical' | 'special' | 'status';

/** One normalized Pokémon entry. Regional forms and megas are separate entries (FR-01-04). */
export interface Pokemon {
  /** Showdown-style id, e.g. "garchomp", "ninetalesalola", "garchompmegaz". */
  id: string;
  /** English display name used by the sources, e.g. "Mega Garchomp Z". */
  name: string;
  nameKo: string;
  /** National Pokédex number; entries of the same species share it (FR-03-04). */
  dex: number;
  types: TypeName[];
  /** English ability names this form can have. */
  abilities: string[];
  /** Level-50 stats as CBD metadata lists them (31 IV, no points). Only relative values are used. */
  stats: StatTable;
  /** CBD M8 singles usage position (a mega shares its base form's rank). */
  usageRank: number;
  /** Set when this entry is a mega form: the stone it needs (V-08) and the base entry id. */
  mega: { item: string; baseId: string } | null;
  /** Path under public/, or null when no sprite was available (EX-13). */
  sprite: string | null;
  /** Initial consonants of nameKo for 초성 search (FR-01-07). */
  chosung: string;
}

export interface Usage {
  name: string;
  ko: string;
  pct: number;
}

export interface NatureUsage extends Usage {
  up: StatKey | null;
  down: StatKey | null;
}

export interface SpreadUsage {
  points: StatTable;
  pct: number;
  /** Stats that get most of the points, shown as the 투자 방향 (FR-07-04). */
  focus: StatKey[];
}

/** A ranked set built from CBD's per-category usage (특성 → 성격 → 능력 포인트 → 지닌물건 → 기술). */
export interface PokemonSet {
  rank: number;
  ability: Usage;
  nature: NatureUsage;
  spread: SpreadUsage;
  item: Usage;
  moves: Usage[];
}

export interface PokemonSets {
  id: string;
  sets: PokemonSet[];
  moves: Usage[];
  items: Usage[];
  abilities: Usage[];
  natures: NatureUsage[];
  spreads: SpreadUsage[];
  /** CBD teammate ranking mapped to entry ids (rank order, no ratio). */
  teammates: string[];
  /** True when CBD has too little data to build a full set (UC-07 2a). */
  sparse: boolean;
}

export interface DataVersion {
  regulation: string;
  season: string;
  coOccurrenceSeason: string;
  /** Date the CBD snapshot was built (YYYY-MM-DD). */
  sourceDate: string;
  /** Date this repository collected the data (YYYY-MM-DD). */
  collectedAt: string;
  /** Opaque key the client sends with each request (FR-02-06) and the cache key uses (FR-02-02). */
  dataVersion: string;
}

export interface MoveInfo {
  ko: string;
  type: TypeName | null;
  category: MoveCategory | null;
}

/** Snapshot dictionary for V-07: every move, item and ability name that appears in the data. */
export interface Dictionary {
  moves: Record<string, MoveInfo>;
  items: Record<string, { ko: string }>;
  abilities: Record<string, { ko: string }>;
}

/** Rank-weighted teammate counts from top teams (FR-03-01). ratio(A,B) = partners[A][B] / weight[A]. */
export interface CoOccurrence {
  season: string;
  teamCount: number;
  weight: Record<string, number>;
  partners: Record<string, Record<string, number>>;
}

export interface TopTeam {
  rank: number;
  members: string[];
}

/** A move usage with its type, for the set panel's type badges. */
export interface MoveUsage extends Usage {
  type: TypeName | null;
}

/** public/data/sets/<id>.json: what the set panel needs for one Pokémon (SCR-04, UC-07). */
export interface ClientSetFile {
  id: string;
  sparse: boolean;
  sets: (Omit<PokemonSet, 'moves'> & { moves: MoveUsage[] })[];
  /** Top moves and items, shown alone when the data is too thin for full sets (UC-07 2a). */
  moves: MoveUsage[];
  items: Usage[];
}
