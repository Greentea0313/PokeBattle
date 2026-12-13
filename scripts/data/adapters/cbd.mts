// Pokemon Champions Battle Data adapter (IF-04). Attribution is required and mirroring is not allowed:
// raw responses stay in the git-ignored data/raw/ cache, only normalized fields reach data/*.json.
import type { RawStore } from '../http.mts';

const API = 'https://championsbattledata.com/api';
/** CBD asks for moderate use; keep at least one second between requests. */
export const CBD_SPACING_MS = 1100;

export interface CbdRankingEntry {
  position: number;
  name: string;
  battleName: string;
  slug: string;
  showdownId: string;
}

export interface CbdRankings {
  generatedAt: string;
  dataVersion: string;
  season: string;
  format: string;
  total: number;
  rankings: CbdRankingEntry[];
}

export type CbdCategory = 'move' | 'held_item' | 'ability' | 'teammate' | 'stat_alignment' | 'stat_points';

export interface CbdBattleRow {
  category: CbdCategory;
  rank: number;
  name: string;
  percentage_value?: number;
  stat_up: string;
  stat_down: string;
  hp_points: number | '';
  attack_points: number | '';
  defense_points: number | '';
  sp_atk_points: number | '';
  sp_def_points: number | '';
  speed_points: number | '';
}

export interface CbdBattle {
  pokemon: string;
  showdownId: string;
  season: string;
  date: string;
  rows: CbdBattleRow[];
}

export interface CbdMetadataRow {
  title: string;
  base_name: string;
  saved_name: string;
  types: string;
  abilities: string;
  form: string;
  hp: number;
  atk: number;
  def: number;
  spa: number;
  spd: number;
  spe: number;
}

export interface CbdMetadata {
  pokemon: string;
  rows: CbdMetadataRow[];
}

export interface CbdSnapshot {
  rankings: CbdRankings;
  battle: Map<string, CbdBattle>;
  metadata: Map<string, CbdMetadata>;
}

function fileSafe(name: string): string {
  return encodeURIComponent(name).replace(/%/g, '_');
}

export async function fetchCbd(
  store: RawStore,
  season: string,
  options: { refresh: boolean; top?: number; log?: (message: string) => void },
): Promise<CbdSnapshot> {
  const spacing = { spacingMs: CBD_SPACING_MS, refresh: options.refresh };
  const rankings = await store.getJson<CbdRankings>(
    `${API}/rankings?format=Singles&season=${encodeURIComponent(season)}`,
    `cbd/${season}/rankings.json`,
    spacing,
  );
  if (rankings.season !== season) throw new Error(`CBD returned season ${rankings.season}, expected ${season}`);
  const entries = rankings.rankings.slice(0, options.top ?? rankings.rankings.length);
  const battle = new Map<string, CbdBattle>();
  const metadata = new Map<string, CbdMetadata>();
  for (const [index, entry] of entries.entries()) {
    options.log?.(`CBD ${index + 1}/${entries.length} ${entry.name}`);
    const name = encodeURIComponent(entry.battleName);
    battle.set(
      entry.showdownId,
      await store.getJson<CbdBattle>(
        `${API}/battle/Singles/${name}?season=${encodeURIComponent(season)}`,
        `cbd/${season}/battle/${fileSafe(entry.showdownId)}.json`,
        spacing,
      ),
    );
    metadata.set(
      entry.showdownId,
      await store.getJson<CbdMetadata>(`${API}/metadata/${name}`, `cbd/metadata/${fileSafe(entry.showdownId)}.json`, spacing),
    );
  }
  return { rankings, battle, metadata };
}
