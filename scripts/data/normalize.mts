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
// Sets (item / spread / nature / form-stats coherent combinations from CBD usage)

const CHOICE_ITEMS = new Set(['Choice Band', 'Choice Specs', 'Choice Scarf']);
const BULKY_ITEMS = new Set([
  'Leftovers', 'Rocky Helmet', 'Sitrus Berry', 'Eviolite', 'Heavy-Duty Boots', 'Black Sludge',
  'Red Card', 'Eject Button', 'Big Root', 'Light Clay', 'Smooth Rock', 'Damp Rock', 'Heat Rock', 'Icy Rock',
]);
const OFFENSIVE_ITEMS = new Set([
  'Choice Band', 'Choice Specs', 'Choice Scarf', 'Life Orb', 'Expert Belt', 'Focus Sash',
  'Scope Lens', 'Wide Lens', 'White Herb', 'Power Herb', 'Loaded Dice', 'Razor Claw', 'Weakness Policy', 'Throat Spray',
]);
const CHOICE_OK_STATUS = new Set(['Trick', 'Switcheroo']);
const ATTACKING_PIVOTS = new Set(['U-turn', 'Volt Switch', 'Flip Turn']);
const UTILITY_PHYSICAL_FOR_SPECIAL = new Set(['U-turn', 'Flip Turn', 'Rapid Spin', 'Fake Out', 'Nuzzle', 'Endeavor', 'Feint']);
const PHAZING_MOVES = new Set(['Dragon Tail', 'Circle Throw', 'Whirlwind', 'Roar']);
const SCREEN_MOVES = new Set(['Reflect', 'Light Screen', 'Aurora Veil']);
const MULTI_HIT_MOVES = new Set(['Scale Shot', 'Icicle Spear', 'Rock Blast', 'Bullet Seed', 'Pin Missile', 'Bone Rush', 'Water Shuriken', 'Population Bomb', 'Dual Wingbeat', 'Triple Axel']);
const SASH_SYNERGY_MOVES = new Set([
  'Stealth Rock', 'Spikes', 'Toxic Spikes', 'Sticky Web', 'Taunt', 'Encore', 'Destiny Bond',
  'Endeavor', 'Counter', 'Mirror Coat', 'Swords Dance', 'Nasty Plot', 'Shell Smash', 'Quiver Dance', 'Dragon Dance',
]);
const BULKY_SYNERGY_MOVES = new Set([
  'Recover', 'Roost', 'Slack Off', 'Synthesis', 'Moonlight', 'Morning Sun', 'Soft-Boiled', 'Wish', 'Rest',
  'Shore Up', 'Strength Sap', 'Pain Split', 'Protect', 'Substitute', 'Will-O-Wisp', 'Thunder Wave', 'Toxic',
  'Encore', 'Stealth Rock', 'Spikes', 'Toxic Spikes', 'Yawn', 'Haze', 'Defog', 'Calm Mind', 'Bulk Up', 'Iron Defense', 'Curse',
]);

type OffenseLean = 'physical' | 'special' | 'mixed';

function usageList(rows: CbdBattleRow[], category: CbdBattleRow['category'], ko: (name: string) => string | null): Usage[] {
  return rows
    .filter((row) => row.category === category && row.name)
    .sort((a, b) => a.rank - b.rank)
    .map((row) => ({ name: row.name, ko: ko(row.name) ?? row.name, pct: row.percentage_value ?? 0 }));
}

function formLean(stats?: StatTable): OffenseLean {
  if (!stats) return 'mixed';
  if (stats.atk - stats.spa >= 20) return 'physical';
  if (stats.spa - stats.atk >= 20) return 'special';
  return 'mixed';
}

function spreadOffenseLean(spread: SpreadUsage): OffenseLean {
  const hasAtk = spread.focus.includes('atk');
  const hasSpa = spread.focus.includes('spa');
  if (hasAtk && !hasSpa) return 'physical';
  if (hasSpa && !hasAtk) return 'special';
  return 'mixed';
}

/** Choose the most used nature that fits a spread, item and form stats. */
export function natureForSpread(
  natures: NatureUsage[],
  spread: SpreadUsage,
  options: { item?: string; stats?: StatTable } = {},
): NatureUsage | null {
  const focus = new Set<StatKey>(spread.focus.filter((key) => key !== 'hp'));
  const wantedStat: StatKey | null =
    options.item === 'Choice Band'
      ? 'atk'
      : options.item === 'Choice Specs'
        ? 'spa'
        : focus.size === 0
          ? formLean(options.stats) === 'physical'
            ? 'atk'
            : formLean(options.stats) === 'special'
              ? 'spa'
              : null
          : null;
  const avoidLower = new Set<StatKey>(focus);
  if (wantedStat) avoidLower.add(wantedStat);

  return (
    natures.find((n) => n.up !== null && focus.has(n.up) && (n.down === null || !avoidLower.has(n.down))) ??
    (wantedStat
      ? natures.find((n) => n.up === wantedStat && (n.down === null || !avoidLower.has(n.down)))
      : undefined) ??
    natures.find((n) => n.down === null || !avoidLower.has(n.down)) ??
    natures[0] ??
    null
  );
}

function spreadScore(
  spread: SpreadUsage,
  item: string,
  stats: StatTable | undefined,
  usedSpreads: Set<number>,
  index: number,
  moveCounts: { physical: number; special: number },
): number {
  let score = Math.max(spread.pct, 0.1);
  const fLean = formLean(stats);
  const sLean = spreadOffenseLean(spread);
  const hasHp = spread.focus.includes('hp');
  const hasDef = spread.focus.includes('def') || spread.focus.includes('spd');
  const hasSpe = spread.focus.includes('spe');

  // Guard against Pure Power / Huge Power forms whose raw Atk looks low but whose real move pool is all physical (or vice versa).
  if (sLean === 'special' && moveCounts.special < 2) score *= 0.05;
  else if (sLean === 'physical' && moveCounts.physical < 2) score *= 0.05;
  else {
    if (fLean === 'physical' && sLean === 'special') score *= 0.15;
    if (fLean === 'special' && sLean === 'physical') score *= 0.15;
  }

  if (item === 'Choice Band') {
    if (sLean === 'physical') score *= 2.2;
    else if (sLean === 'special') score *= 0.05;
  } else if (item === 'Choice Specs') {
    if (sLean === 'special') score *= 2.2;
    else if (sLean === 'physical') score *= 0.05;
  } else if (OFFENSIVE_ITEMS.has(item)) {
    if (hasSpe || sLean !== 'mixed') score *= 1.4;
    if (hasHp && hasDef && !hasSpe && sLean === 'mixed') score *= 0.55;
  } else if (BULKY_ITEMS.has(item)) {
    if (hasHp || hasDef) score *= 1.5;
  }

  if (usedSpreads.has(index)) score *= 0.55;
  return score;
}

function resolveSetLean(item: string, spread: SpreadUsage, nature: NatureUsage, stats?: StatTable): OffenseLean {
  if (item === 'Choice Band') return 'physical';
  if (item === 'Choice Specs') return 'special';
  const sLean = spreadOffenseLean(spread);
  if (sLean !== 'mixed') return sLean;
  if (nature.up === 'atk' || (nature.down === 'spa' && nature.up !== 'spa')) return 'physical';
  if (nature.up === 'spa' || nature.down === 'atk') return 'special';
  return formLean(stats);
}

/**
 * Select 4 moves from the Pokémon's real CBD move pool that fit the set's item, spread, nature and form stats,
 * and differentiate alternative sets when they would otherwise duplicate an earlier set's 4 moves.
 */
export function selectMovesForSet(
  moves: Usage[],
  names: NameIndex,
  context: {
    item: string;
    spread: SpreadUsage;
    nature: NatureUsage;
    stats?: StatTable;
    previousSignatures: Set<string>;
    variantIndex: number;
  },
): Usage[] {
  const uniqueCount = new Set(moves.map((m) => m.name)).size;
  if (uniqueCount < 4) return moves.slice(0, 4);

  const deduped: Usage[] = [];
  const seen = new Set<string>();
  for (const m of moves) {
    if (seen.has(m.name)) continue;
    seen.add(m.name);
    deduped.push(m);
  }

  const { item, spread, nature, stats, previousSignatures, variantIndex } = context;
  const lean = resolveSetLean(item, spread, nature, stats);
  const isChoice = CHOICE_ITEMS.has(item);
  const isVest = item === 'Assault Vest';

  const scored = deduped.map((move, index) => {
    const info = names.move(move.name);
    const cat = info.category;
    let forbidden = false;
    let score = Math.max(move.pct, 0.1);

    if (isVest && cat === 'status') {
      forbidden = true;
    } else if (isChoice && cat === 'status' && !CHOICE_OK_STATUS.has(move.name)) {
      forbidden = true;
    }

    if (!forbidden) {
      if (isChoice) {
        if (PHAZING_MOVES.has(move.name)) score *= 0.05;
        if (ATTACKING_PIVOTS.has(move.name)) score *= 1.3;
        if (CHOICE_OK_STATUS.has(move.name)) score *= 1.25;
      }
      if (item === 'Light Clay' && SCREEN_MOVES.has(move.name)) score *= 2.5;
      if (item === 'Loaded Dice' && MULTI_HIT_MOVES.has(move.name)) score *= 2.5;
      if (item === 'Focus Sash' && SASH_SYNERGY_MOVES.has(move.name)) score *= 1.35;
      if (BULKY_ITEMS.has(item) && BULKY_SYNERGY_MOVES.has(move.name)) score *= 1.35;

      if (lean === 'physical') {
        if (cat === 'physical') score *= 1.4;
        else if (cat === 'special') score *= item === 'Choice Band' ? 0.02 : 0.1;
      } else if (lean === 'special') {
        if (cat === 'special') score *= 1.4;
        else if (cat === 'physical') {
          if (item === 'Choice Specs') score *= ATTACKING_PIVOTS.has(move.name) ? 0.45 : 0.02;
          else score *= UTILITY_PHYSICAL_FOR_SPECIAL.has(move.name) ? 0.65 : 0.1;
        }
      }
    }

    return { move, index, cat, forbidden, score };
  });

  const order = (a: (typeof scored)[number], b: (typeof scored)[number]) =>
    Number(a.forbidden) - Number(b.forbidden) || b.score - a.score || a.index - b.index;
  const ranked = [...scored].sort(order);
  const chosen = ranked.slice(0, 4);

  // If this set would have the exact same 4 moves as an earlier set, swap the 4th slot with the next
  // real compatible move from the CBD pool so alternative sets show meaningful variations.
  const sig = (list: typeof chosen) => [...list].map((x) => x.move.name).sort().join('|');
  if (previousSignatures.has(sig(chosen))) {
    const eligibleBackups = ranked
      .slice(4)
      .filter((c) => !c.forbidden && c.move.pct >= 3 && !(lean === 'physical' && c.cat === 'special') && !(lean === 'special' && c.cat === 'physical' && !UTILITY_PHYSICAL_FOR_SPECIAL.has(c.move.name)));
    const targetPool = eligibleBackups.length > 0 ? eligibleBackups : ranked.slice(4).filter((c) => !c.forbidden);
    for (let offset = 0; offset < targetPool.length; offset += 1) {
      const replacement = targetPool[(variantIndex - 1 + offset) % targetPool.length];
      const candidate = [...chosen.slice(0, 3), replacement];
      if (!previousSignatures.has(sig(candidate))) {
        chosen[3] = replacement;
        break;
      }
    }
  }

  return chosen.sort((a, b) => b.move.pct - a.move.pct || a.index - b.index).map((x) => x.move);
}

/**
 * Build up to three ranked sets from CBD's per-category usage. Each set pairs an item (base forms)
 * or distinct spread (megas) with a compatible spread, nature and four moves from the Pokémon's real CBD pool.
 */
export function buildSets(
  battleRows: CbdBattleRow[],
  names: NameIndex,
  options: { megaStone: string | null; excludeItems: Set<string>; stats?: StatTable },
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
    const usedSpreads = new Set<number>();
    const usedMoveSignatures = new Set<string>();
    const moveCounts = {
      physical: moves.filter((m) => names.move(m.name).category === 'physical').length,
      special: moves.filter((m) => names.move(m.name).category === 'special').length,
    };
    const megaSpreadOrder = options.megaStone
      ? spreads
          .map((spread, index) => ({ spread, index, score: spreadScore(spread, items[0].name, options.stats, new Set(), index, moveCounts) }))
          .sort((a, b) => b.score - a.score || a.index - b.index)
      : [];

    for (let k = 0; k < count; k += 1) {
      const item = options.megaStone ? items[0] : items[k];
      let spreadIdx: number;
      if (options.megaStone) {
        spreadIdx = megaSpreadOrder[k].index;
      } else {
        spreadIdx = spreads
          .map((spread, index) => ({ index, score: spreadScore(spread, item.name, options.stats, usedSpreads, index, moveCounts) }))
          .sort((a, b) => b.score - a.score || a.index - b.index)[0].index;
      }
      usedSpreads.add(spreadIdx);
      const spread = spreads[spreadIdx];
      const nature = natureForSpread(natures, spread, { item: item.name, stats: options.stats }) ?? natures[0];
      const chosenMoves = selectMovesForSet(moves, names, {
        item: item.name,
        spread,
        nature,
        stats: options.stats,
        previousSignatures: usedMoveSignatures,
        variantIndex: k,
      });
      usedMoveSignatures.add([...chosenMoves].map((m) => m.name).sort().join('|'));
      sets.push({
        rank: k + 1,
        ability: abilities[0],
        nature,
        spread,
        item,
        moves: chosenMoves,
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
      stats: draft.pokemon.stats,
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
