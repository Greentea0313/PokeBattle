// Normalizer (SW-04 그림 2-6): source snapshots → data/*.json. Pure functions, no I/O, so Vitest can drive them.
import { toChosung } from '../../lib/core/hangul.ts';
import {
  STAT_KEYS,
  TYPES,
  type CoOccurrence,
  type DataVersion,
  type Dictionary,
  type NatureUsage,
  type Pokemon,
  type PokemonSet,
  type PokemonSets,
  type SpreadUsage,
  type StatKey,
  type StatTable,
  type TopTeam,
  type TypeName,
  type Usage,
} from '../../lib/core/types.ts';
import type { CbdBattleRow, CbdMetadataRow, CbdSnapshot } from './adapters/cbd.mts';
import type { PokedbTeams } from './adapters/pokedb.mts';
import { NameIndex, statFromCbdLabel, toId, type PokemonRef } from './names.mts';

/** A mega stone below this share of a Pokémon's held items does not get its own entry. */
export const MEGA_MIN_PCT = 3;
/** Points at or above this count as a 투자 방향 (stat max is 32). */
export const FOCUS_MIN_POINTS = 16;
export const SETS_PER_POKEMON = 3;

export interface RankWeightStep {
  maxRank: number | null;
  weight: number;
}

export interface NormalizeInput {
  cbd: CbdSnapshot;
  pokedb: PokedbTeams;
  names: NameIndex;
  regulation: string;
  season: string;
  rankWeights: RankWeightStep[];
  collectedAt: string;
}

export interface MappingReportData {
  missing: Record<'pokemon' | 'moves' | 'items' | 'abilities' | 'natures', string[]>;
  manualUsed: string[];
  generated: string[];
  noMetadata: string[];
  megaWithoutForm: string[];
  pokedbUnmapped: Record<string, number>;
  pokedbOutsideRanking: Record<string, number>;
}

export interface NormalizeResult {
  version: DataVersion;
  pokemon: Pokemon[];
  sets: Record<string, PokemonSets>;
  dictionary: Dictionary;
  cooccurrence: CoOccurrence;
  teams: TopTeam[];
  /** PokeAPI pokemon id per entry, used by the CLI to download sprites. */
  spriteIds: Record<string, number>;
  report: MappingReportData;
}

// ---------------------------------------------------------------------------
// Small helpers

export function rankWeight(rank: number, steps: RankWeightStep[]): number {
  for (const step of steps) if (step.maxRank === null || rank <= step.maxRank) return step.weight;
  return steps[steps.length - 1]?.weight ?? 1;
}

/** CBD date "01_12_2026" (DD_MM_YYYY) → "2026-12-01". */
export function cbdDateToIso(date: string): string {
  const [day, month, year] = date.split('_');
  return `${year}-${month}-${day}`;
}

function parseTypes(text: string): TypeName[] {
  return text
    .split('/')
    .map((part) => part.trim().toLowerCase())
    .filter((part): part is TypeName => (TYPES as readonly string[]).includes(part));
}

function statsOf(row: CbdMetadataRow): StatTable {
  return { hp: row.hp, atk: row.atk, def: row.def, spa: row.spa, spd: row.spd, spe: row.spe };
}

/** Stats that received most points, strongest first; HP is listed last (FR-07-04 투자 방향). */
export function spreadFocus(points: StatTable): StatKey[] {
  return STAT_KEYS.filter((key) => points[key] >= FOCUS_MIN_POINTS).sort(
    (a, b) => points[b] - points[a] || STAT_KEYS.indexOf(a) - STAT_KEYS.indexOf(b),
  );
}

function pointsOf(row: CbdBattleRow): StatTable {
  const value = (v: number | '') => (typeof v === 'number' ? v : 0);
  return {
    hp: value(row.hp_points),
    atk: value(row.attack_points),
    def: value(row.defense_points),
    spa: value(row.sp_atk_points),
    spd: value(row.sp_def_points),
    spe: value(row.speed_points),
  };
}

/**
 * Pick the metadata row for a ranking entry. "Rotom-Wash" → form "Wash", "Ninetales-Alola" → "Alolan",
 * "Basculegion-F" → "Female"; a plain name takes the row without a form.
 */
export function pickFormRow(entryName: string, rows: CbdMetadataRow[]): CbdMetadataRow | null {
  const nonMega = rows.filter((row) => !row.form.startsWith('Mega'));
  const dash = entryName.indexOf('-');
  // Names such as "Kommo-o" or "Ho-Oh" keep their dash but have no form suffix.
  const tokens =
    dash > 0
      ? entryName
          .slice(dash + 1)
          .split('-')
          .map((token) => token.toLowerCase())
      : [];
  // A single battle form (e.g. Vivillon, whose wing patterns do not matter in battle) needs no matching.
  if (nonMega.length === 1) return nonMega[0];
  if (tokens.length === 0 || nonMega.every((row) => row.form === '')) {
    return nonMega.find((row) => row.form === '') ?? nonMega[0] ?? null;
  }
  const matches = (row: CbdMetadataRow) => {
    const form = `${row.form} ${row.title}`.toLowerCase();
    return tokens.every((token) => (token === 'f' ? /female/.test(form) : form.includes(token.slice(0, 4))));
  };
  return nonMega.find(matches) ?? nonMega.find((row) => row.form === '') ?? null;
}

/** "Garchompite Z" → "Z", "Charizardite X" → "X", "Garchompite" → "". */
export function megaSuffix(stone: string): string {
  const match = / ([XYZ])$/.exec(stone);
  return match ? match[1] : '';
}

function pickMegaRow(stone: string, rows: CbdMetadataRow[]): CbdMetadataRow | null {
  const suffix = megaSuffix(stone);
  const megas = rows.filter((row) => row.form.startsWith('Mega'));
  return megas.find((row) => row.form.trim() === (suffix ? `Mega ${suffix}` : 'Mega')) ?? null;
}

// ---------------------------------------------------------------------------
// Sets

function usageList(rows: CbdBattleRow[], category: CbdBattleRow['category'], ko: (name: string) => string | null): Usage[] {
  return rows
    .filter((row) => row.category === category && row.name)
    .sort((a, b) => a.rank - b.rank)
    .map((row) => ({ name: row.name, ko: ko(row.name) ?? row.name, pct: row.percentage_value ?? 0 }));
}

/** Choose the most used nature that fits a spread: raises a focused stat and does not lower one. */
export function natureForSpread(natures: NatureUsage[], spread: SpreadUsage): NatureUsage | null {
  const focus = new Set<StatKey>(spread.focus.filter((key) => key !== 'hp'));
  return (
    natures.find((n) => n.up !== null && focus.has(n.up) && (n.down === null || !focus.has(n.down))) ??
    natures.find((n) => n.down === null || !focus.has(n.down)) ??
    natures[0] ??
    null
  );
}

/**
 * Build up to three ranked sets from CBD's per-category usage. CBD has no joint distribution,
 * so set k uses the k-th item (base forms) or the k-th spread (megas, whose item is fixed),
 * the nature that fits that spread, the top ability and the four most used moves.
 */
export function buildSets(
  battleRows: CbdBattleRow[],
  names: NameIndex,
  options: { megaStone: string | null; excludeItems: Set<string> },
): Omit<PokemonSets, 'id' | 'teammates'> {
  const moves = usageList(battleRows, 'move', (name) => names.move(name).ko);
  const abilities = usageList(battleRows, 'ability', (name) => names.ability(name));
  let items = usageList(battleRows, 'held_item', (name) => names.item(name).ko);
  items = options.megaStone
    ? items.filter((item) => item.name === options.megaStone)
    : items.filter((item) => !options.excludeItems.has(item.name));
  const natures: NatureUsage[] = battleRows
    .filter((row) => row.category === 'stat_alignment' && row.name)
    .sort((a, b) => a.rank - b.rank)
    .map((row) => {
      const info = names.nature(row.name);
      return {
        name: row.name,
        ko: info.ko ?? row.name,
        pct: row.percentage_value ?? 0,
        up: info.up ?? statFromCbdLabel(row.stat_up),
        down: info.down ?? statFromCbdLabel(row.stat_down),
      };
    });
  const spreads: SpreadUsage[] = battleRows
    .filter((row) => row.category === 'stat_points')
    .sort((a, b) => a.rank - b.rank)
    .map((row) => {
      const points = pointsOf(row);
      return { points, pct: row.percentage_value ?? 0, focus: spreadFocus(points) };
    });

  const sparse = moves.length < 4 || items.length === 0 || spreads.length === 0 || natures.length === 0 || abilities.length === 0;
  const sets: PokemonSet[] = [];
  if (!sparse) {
    const count = options.megaStone ? Math.min(SETS_PER_POKEMON, spreads.length) : Math.min(SETS_PER_POKEMON, items.length);
    for (let k = 0; k < count; k += 1) {
      const spread = options.megaStone ? spreads[k] : (spreads[k] ?? spreads[0]);
      const nature = natureForSpread(natures, spread) ?? natures[0];
      sets.push({
        rank: k + 1,
        ability: abilities[0],
        nature,
        spread,
        item: options.megaStone ? items[0] : items[k],
        moves: moves.slice(0, 4),
      });
    }
  }
  return { sets, moves, items, abilities, natures, spreads, sparse };
}

// ---------------------------------------------------------------------------
// Entries

interface EntryDraft {
  pokemon: Pokemon;
  ref: PokemonRef | null;
  battleRows: CbdBattleRow[];
  teammateNames: string[];
  megaStone: string | null;
}

export function normalize(input: NormalizeInput): NormalizeResult {
  const { cbd, pokedb, names } = input;
  const report: MappingReportData = {
    missing: { pokemon: [], moves: [], items: [], abilities: [], natures: [] },
    manualUsed: [],
    generated: [],
    noMetadata: [],
    megaWithoutForm: [],
    pokedbUnmapped: {},
    pokedbOutsideRanking: {},
  };

  const drafts: EntryDraft[] = [];
  const idByCbdName = new Map<string, string>();
  const megaStonesByBase = new Map<string, Set<string>>();

  for (const entry of cbd.rankings.rankings) {
    const battle = cbd.battle.get(entry.showdownId);
    const meta = cbd.metadata.get(entry.showdownId);
    if (!battle || !meta) continue;
    const row = pickFormRow(entry.name, meta.rows);
    if (!row) {
      report.noMetadata.push(entry.name);
      continue;
    }
    idByCbdName.set(entry.name, entry.showdownId);
    const ref = names.resolvePokemon(entry.name);
    const nameKo = names.pokemonKo(entry.name, ref);
    if (!nameKo) names.missing.pokemon.add(entry.name);
    const teammateNames = battle.rows
      .filter((r) => r.category === 'teammate')
      .sort((a, b) => a.rank - b.rank)
      .map((r) => r.name);
    const base: Pokemon = {
      id: entry.showdownId,
      name: entry.name,
      nameKo: nameKo ?? entry.name,
      dex: ref?.speciesId ?? 0,
      types: parseTypes(row.types),
      abilities: row.abilities.split('|').filter(Boolean),
      stats: statsOf(row),
      usageRank: entry.position,
      mega: null,
      sprite: null,
      chosung: toChosung(nameKo ?? ''),
    };
    drafts.push({ pokemon: base, ref, battleRows: battle.rows, teammateNames, megaStone: null });

    // Mega forms (FR-01-04, V-08): one entry per mega stone that is actually used.
    const stones = new Set<string>();
    for (const item of battle.rows.filter((r) => r.category === 'held_item')) {
      if (!names.item(item.name).isMegaStone) continue;
      stones.add(item.name);
      if ((item.percentage_value ?? 0) < MEGA_MIN_PCT) continue;
      const megaRow = pickMegaRow(item.name, meta.rows);
      if (!megaRow) {
        report.megaWithoutForm.push(`${entry.name}: ${item.name}`);
        continue;
      }
      const megaName = megaRow.saved_name || megaRow.title;
      const suffix = megaSuffix(item.name);
      const megaRef = ref ? names.resolvePokemon(megaName, { baseIdentifier: ref.identifier, speciesId: ref.speciesId, suffix }) : null;
      // Mega forms share an English name across genders ("Mega Meowstic"), so the manual table is keyed by entry id.
      const megaKo = names.pokemonKo(megaName, megaRef);
      if (!megaKo) names.missing.pokemon.add(megaName);
      drafts.push({
        pokemon: {
          ...base,
          id: `${entry.showdownId}mega${suffix.toLowerCase()}`,
          name: megaName,
          nameKo: megaKo ?? megaName,
          types: parseTypes(megaRow.types),
          abilities: megaRow.abilities.split('|').filter(Boolean),
          stats: statsOf(megaRow),
          mega: { item: item.name, baseId: entry.showdownId },
          chosung: toChosung(megaKo ?? ''),
        },
        ref: megaRef ?? ref,
        battleRows: battle.rows,
        teammateNames,
        megaStone: item.name,
      });
    }
    megaStonesByBase.set(entry.showdownId, stones);
  }

  // Sets and dictionary.
  const sets: Record<string, PokemonSets> = {};
  const dictionary: Dictionary = { moves: {}, items: {}, abilities: {} };
  const spriteIds: Record<string, number> = {};
  for (const draft of drafts) {
    const baseId = draft.pokemon.mega?.baseId ?? draft.pokemon.id;
    const built = buildSets(draft.battleRows, names, {
      megaStone: draft.megaStone,
      excludeItems: megaStonesByBase.get(baseId) ?? new Set(),
    });
    sets[draft.pokemon.id] = {
      id: draft.pokemon.id,
      ...built,
      teammates: draft.teammateNames.map((name) => idByCbdName.get(name)).filter((id): id is string => Boolean(id)),
    };
    for (const move of built.moves) {
      const info = names.move(move.name);
      dictionary.moves[move.name] = { ko: move.ko, type: info.type, category: info.category };
    }
    for (const item of built.items) dictionary.items[item.name] = { ko: item.ko };
    for (const ability of built.abilities) dictionary.abilities[ability.name] = { ko: ability.ko };
    for (const ability of draft.pokemon.abilities) {
      const ko = names.ability(ability);
      dictionary.abilities[ability] = { ko: ko ?? ability };
    }
    if (draft.ref) spriteIds[draft.pokemon.id] = draft.ref.pokeapiId;
  }

  const pokemon = drafts.map((draft) => draft.pokemon);
  const { cooccurrence, teams } = buildCoOccurrence(pokedb, pokemon, drafts, names, input.rankWeights, report);

  const sourceDate = cbdDateToIso([...cbd.battle.values()][0]?.date ?? '01_01_1970');
  const pokedbDate = pokedb.updated_at.slice(0, 10);
  const version: DataVersion = {
    regulation: input.regulation,
    season: input.season,
    coOccurrenceSeason: `M${pokedb.season_number}`,
    sourceDate,
    collectedAt: input.collectedAt,
    dataVersion: `${input.regulation}.${input.season}.${sourceDate.replace(/-/g, '')}.p${pokedb.season_number}-${pokedbDate.replace(/-/g, '')}`,
  };

  for (const kind of Object.keys(report.missing) as (keyof MappingReportData['missing'])[]) {
    report.missing[kind] = [...names.missing[kind]].sort();
  }
  report.manualUsed = [...names.manualUsed].sort();
  report.generated = [...names.generated].sort();
  return { version, pokemon, sets, dictionary, cooccurrence, teams, spriteIds, report };
}

// ---------------------------------------------------------------------------
// Co-occurrence (FR-03-01)

function buildCoOccurrence(
  pokedb: PokedbTeams,
  pokemon: Pokemon[],
  drafts: EntryDraft[],
  names: NameIndex,
  steps: RankWeightStep[],
  report: MappingReportData,
): { cooccurrence: CoOccurrence; teams: TopTeam[] } {
  const byPokeapiId = new Map<number, string>();
  const byDex = new Map<number, Pokemon[]>();
  for (const draft of drafts) {
    if (draft.pokemon.mega) continue;
    if (draft.ref) byPokeapiId.set(draft.ref.pokeapiId, draft.pokemon.id);
    if (!byDex.has(draft.pokemon.dex)) byDex.set(draft.pokemon.dex, []);
    byDex.get(draft.pokemon.dex)!.push(draft.pokemon);
  }
  const megaByStone = new Map(pokemon.filter((p) => p.mega).map((p) => [`${p.dex}|${p.mega!.item.toLowerCase()}`, p.id]));
  const defaultByDex = new Map<number, string>();
  for (const draft of drafts) {
    // A member without a form label is the species' default form; a regional form never stands in for it.
    if (draft.pokemon.mega || !draft.ref || !draft.ref.isDefault) continue;
    defaultByDex.set(draft.pokemon.dex, draft.pokemon.id);
  }

  const resolve = (member: PokedbMemberLike): string | null => {
    const dex = Number(member.id.slice(0, 4));
    const stone = member.item ? names.itemEnglishFromJapanese(member.item) : null;
    if (stone) {
      const mega = megaByStone.get(`${dex}|${stone.toLowerCase()}`);
      if (mega) return mega;
    }
    if (member.form) {
      const pokeapiId = names.pokemonIdFromJapaneseForm(dex, member.form);
      const id = pokeapiId ? byPokeapiId.get(pokeapiId) : undefined;
      if (id) return id;
      return null;
    }
    return defaultByDex.get(dex) ?? null;
  };

  const weight: Record<string, number> = {};
  const partners: Record<string, Record<string, number>> = {};
  const teams: TopTeam[] = [];
  const known = new Set(pokemon.map((p) => p.id));
  for (const team of pokedb.teams) {
    const members: string[] = [];
    for (const member of team.team) {
      const id = resolve(member);
      const label = `${member.pokemon}${member.form ? `(${member.form})` : ''}`;
      if (!id) {
        const bucket = byDex.has(Number(member.id.slice(0, 4))) ? report.pokedbUnmapped : report.pokedbOutsideRanking;
        bucket[label] = (bucket[label] ?? 0) + 1;
        continue;
      }
      if (known.has(id) && !members.includes(id)) members.push(id);
    }
    teams.push({ rank: team.rank, members });
    const w = rankWeight(team.rank, steps);
    for (const a of members) {
      weight[a] = (weight[a] ?? 0) + w;
      partners[a] ??= {};
      for (const b of members) if (a !== b) partners[a][b] = (partners[a][b] ?? 0) + w;
    }
  }
  return {
    cooccurrence: { season: `M${pokedb.season_number}`, teamCount: pokedb.teams.length, weight, partners },
    teams,
  };
}

interface PokedbMemberLike {
  id: string;
  form: string;
  item: string;
}

export { toId };
