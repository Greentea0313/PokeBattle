// 배틀 데이터베이스 챔피언스 adapter (IF-05). Only the published open-data JSON is downloaded;
// HTML pages are never scraped (project-plan §3.2). One download per season.
import type { RawStore } from '../http.mts';

export interface PokedbMember {
  id: string; // "0445-00": national dex + form index
  pokemon: string;
  form: string;
  type1: string;
  type2: string;
  item: string;
}

export interface PokedbTeams {
  season: string;
  season_number: number;
  rule: string;
  updated_at: string;
  teams: { rank: number; rating_value: number; team: PokedbMember[] }[];
}

export async function fetchPokedbTeams(store: RawStore, seasonNumber: number, refresh: boolean): Promise<PokedbTeams> {
  const file = `s${seasonNumber}_single_ranked_teams.json`;
  const data = await store.getJson<PokedbTeams>(`https://champs.pokedb.tokyo/opendata/${file}`, `pokedb/${file}`, {
    spacingMs: 2000,
    refresh,
  });
  if (data.season_number !== seasonNumber) throw new Error(`pokedb returned season ${data.season_number}`);
  return data;
}
