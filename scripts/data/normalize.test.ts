import { describe, expect, it } from 'vitest';
import type { PokeApiTables } from './adapters/pokeapi.mts';
import { parseCsv } from './adapters/pokeapi.mts';
import type { CbdBattleRow, CbdMetadataRow } from './adapters/cbd.mts';
import { NameIndex, slugify, toId } from './names.mts';
import {
  buildSets,
  cbdDateToIso,
  megaSuffix,
  natureForSpread,
  pickFormRow,
  rankWeight,
  selectMovesForSet,
  spreadFocus,
} from './normalize.mts';

const csv = (text: string) => parseCsv(text.trim());

// Tiny PokeAPI fixture: two moves, two items (one mega stone), one ability, two natures.
function fixtureTables(): PokeApiTables {
  const empty = csv('id\n');
  return {
    languages: empty,
    pokemon: csv('id,identifier,species_id,is_default\n445,garchomp,445,1\n10309,garchomp-mega-z,445,0'),
    pokemon_species: csv('id,identifier\n445,garchomp'),
    pokemon_species_names: csv('pokemon_species_id,local_language_id,name\n445,3,한카리아스'),
    pokemon_forms: csv('id,identifier,form_identifier,pokemon_id,is_default\n445,garchomp,,445,1\n10534,garchomp-mega-z,mega-z,10309,1'),
    pokemon_form_names: csv('pokemon_form_id,local_language_id,form_name,pokemon_name\n10534,9,Mega Garchomp Z,Mega Garchomp Z'),
    pokemon_types: empty,
    types: csv('id,identifier\n5,ground\n16,dragon'),
    type_names: empty,
    moves: csv('id,identifier,type_id,damage_class_id\n89,earthquake,5,2\n446,stealth-rock,6,1'),
    move_names: csv('move_id,local_language_id,name\n89,9,Earthquake\n89,3,지진\n446,9,Stealth Rock\n446,3,스텔스록'),
    items: csv('id,identifier,category_id\n2267,garchompite-z,44\n275,choice-scarf,13'),
    item_names: csv(
      'item_id,local_language_id,name\n2267,9,Garchompite Z\n2267,3,한카리아스나이트Z\n2267,11,ガブリアスナイトZ\n275,9,Choice Scarf\n275,3,구애스카프',
    ),
    abilities: csv('id,identifier\n24,rough-skin'),
    ability_names: csv('ability_id,local_language_id,name\n24,9,Rough Skin\n24,3,까칠한피부'),
    natures: csv('id,identifier,decreased_stat_id,increased_stat_id\n6,jolly,4,6\n7,adamant,4,2\n1,hardy,2,2'),
    nature_names: csv('nature_id,local_language_id,name\n6,9,Jolly\n6,3,명랑\n7,9,Adamant\n7,3,고집\n1,9,Hardy\n1,3,노력'),
  };
}

const manual = { pokemon: { 'Mega Garchomp Z': { ko: '메가한카리아스Z' } }, moves: {}, items: {}, abilities: {} };

function row(category: CbdBattleRow['category'], rank: number, name: string, pct: number, points?: number[]): CbdBattleRow {
  const [hp, atk, def, spa, spd, spe] = points ?? ['', '', '', '', '', ''];
  return {
    category,
    rank,
    name,
    percentage_value: pct,
    stat_up: '',
    stat_down: '',
    hp_points: hp as number | '',
    attack_points: atk as number | '',
    defense_points: def as number | '',
    sp_atk_points: spa as number | '',
    sp_def_points: spd as number | '',
    speed_points: spe as number | '',
  };
}

const garchompRows: CbdBattleRow[] = [
  row('move', 1, 'Earthquake', 75.2),
  row('move', 2, 'Stealth Rock', 40.3),
  row('move', 3, 'Earthquake', 1),
  row('move', 4, 'Stealth Rock', 1),
  row('held_item', 1, 'Garchompite Z', 31.9),
  row('held_item', 2, 'Choice Scarf', 21.1),
  row('ability', 1, 'Rough Skin', 99.1),
  row('stat_alignment', 1, 'Jolly', 30.7),
  row('stat_alignment', 2, 'Adamant', 23.1),
  row('stat_points', 1, '', 32.2, [2, 32, 0, 0, 0, 32]),
  row('stat_points', 2, '', 18.0, [32, 32, 2, 0, 0, 0]),
];

describe('name helpers', () => {
  it('slugifies source names the way PokeAPI identifiers are written', () => {
    expect(slugify('Sirfetch’d')).toBe('sirfetchd');
    expect(slugify("King's Rock")).toBe('kings-rock');
    expect(slugify('Mr. Rime')).toBe('mr-rime');
    expect(slugify('Flabébé')).toBe('flabebe');
    expect(slugify('U-turn')).toBe('u-turn');
    expect(toId('Tauros-Paldea-Blaze')).toBe('taurospaldeablaze');
  });

  it('maps English names to Korean, flags mega stones and records misses', () => {
    const names = new NameIndex(fixtureTables(), manual);
    expect(names.move('Earthquake')).toEqual({ ko: '지진', type: 'ground', category: 'physical' });
    expect(names.item('Garchompite Z')).toEqual({ ko: '한카리아스나이트Z', isMegaStone: true });
    expect(names.item('Choice Scarf').isMegaStone).toBe(false);
    expect(names.nature('Jolly')).toEqual({ ko: '명랑', up: 'spe', down: 'spa' });
    expect(names.nature('Hardy')).toEqual({ ko: '노력', up: null, down: null });
    expect(names.itemEnglishFromJapanese('ガブリアスナイトＺ')).toBe('Garchompite Z');
    expect(names.move('Unknown Move').ko).toBeNull();
    expect([...names.missing.moves]).toEqual(['Unknown Move']);
  });

  it('uses the manual table for a form PokeAPI has no Korean name for', () => {
    const names = new NameIndex(fixtureTables(), manual);
    const ref = names.resolvePokemon('Mega Garchomp Z', { baseIdentifier: 'garchomp', speciesId: 445, suffix: 'Z' });
    expect(ref?.pokeapiId).toBe(10309);
    expect(names.pokemonKo('Mega Garchomp Z', ref)).toBe('메가한카리아스Z');
    expect(names.pokemonKo('Garchomp', names.resolvePokemon('Garchomp'))).toBe('한카리아스');
  });
});

describe('normalize helpers', () => {
  it('weights top-team ranks 3.0 / 2.0 / 1.0 (FR-03-01)', () => {
    const steps = [
      { maxRank: 100, weight: 3 },
      { maxRank: 500, weight: 2 },
      { maxRank: null, weight: 1 },
    ];
    expect([1, 100, 101, 500, 501, 998].map((rank) => rankWeight(rank, steps))).toEqual([3, 3, 2, 2, 1, 1]);
  });

  it('parses CBD dates and mega stone suffixes', () => {
    expect(cbdDateToIso('01_12_2026')).toBe('2026-12-01');
    expect(megaSuffix('Garchompite Z')).toBe('Z');
    expect(megaSuffix('Charizardite X')).toBe('X');
    expect(megaSuffix('Garchompite')).toBe('');
  });

  it('describes a spread by its heavy stats and pairs a fitting nature', () => {
    expect(spreadFocus({ hp: 2, atk: 32, def: 0, spa: 0, spd: 0, spe: 32 })).toEqual(['atk', 'spe']);
    const natures = [
      { name: 'Timid', ko: '겁쟁이', pct: 40, up: 'spe' as const, down: 'atk' as const },
      { name: 'Jolly', ko: '명랑', pct: 30, up: 'spe' as const, down: 'spa' as const },
    ];
    const spread = { points: { hp: 2, atk: 32, def: 0, spa: 0, spd: 0, spe: 32 }, pct: 30, focus: ['atk', 'spe'] as ('atk' | 'spe')[] };
    // Timid is more used but lowers Attack, which this spread invests in.
    expect(natureForSpread(natures, spread)?.name).toBe('Jolly');
  });

  it('picks the metadata row for regional forms, female forms and plain names', () => {
    const meta = (form: string, title: string) => ({ form, title }) as CbdMetadataRow;
    const ninetales = [meta('', 'Ninetales'), meta('Alolan', 'Ninetales [Alolan Form]')];
    expect(pickFormRow('Ninetales-Alola', ninetales)?.form).toBe('Alolan');
    expect(pickFormRow('Ninetales', ninetales)?.form).toBe('');
    const basculegion = [meta('Male', 'Basculegion [Male]'), meta('Female', 'Basculegion [Female]')];
    expect(pickFormRow('Basculegion-F', basculegion)?.form).toBe('Female');
    expect(pickFormRow('Kommo-o', [meta('', 'Kommo-o'), meta('Mega', 'Mega Kommo-o')])?.title).toBe('Kommo-o');
  });
});

describe('buildSets', () => {
  const names = new NameIndex(fixtureTables(), manual);

  it('keeps mega stones out of the base form and varies sets by item', () => {
    const built = buildSets(garchompRows, names, { megaStone: null, excludeItems: new Set(['Garchompite Z']) });
    expect(built.sparse).toBe(false);
    expect(built.items.map((item) => item.name)).toEqual(['Choice Scarf']);
    expect(built.sets).toHaveLength(1);
    const [set] = built.sets;
    expect(set.ability.ko).toBe('까칠한피부');
    expect(set.item.ko).toBe('구애스카프');
    expect(set.nature.ko).toBe('명랑');
    expect(set.spread.focus).toEqual(['atk', 'spe']);
    expect(set.moves.map((move) => move.ko)).toEqual(['지진', '스텔스록', '지진', '스텔스록']);
  });

  it('fixes the item to the stone for a mega entry and varies sets by spread (V-08)', () => {
    const built = buildSets(garchompRows, names, { megaStone: 'Garchompite Z', excludeItems: new Set() });
    expect(built.sets).toHaveLength(2);
    expect(built.sets.every((set) => set.item.name === 'Garchompite Z')).toBe(true);
    expect(built.sets[1].spread.focus).toEqual(['hp', 'atk']);
    expect(built.sets[1].nature.name).toBe('Adamant');
  });

  it('marks a Pokémon without enough data as sparse with no sets (UC-07 2a)', () => {
    const built = buildSets(garchompRows.slice(0, 2), names, { megaStone: null, excludeItems: new Set() });
    expect(built.sparse).toBe(true);
    expect(built.sets).toEqual([]);
  });

  it('filters out non-Trick status moves on Choice items and differentiates alternative sets', () => {
    const tables = fixtureTables();
    tables.moves = csv(
      'id,identifier,type_id,damage_class_id\n89,earthquake,5,2\n446,stealth-rock,6,1\n200,outrage,16,2\n799,scale-shot,16,2\n317,rock-tomb,6,2\n53,flamethrower,5,3\n434,draco-meteor,16,3\n414,earth-power,5,3',
    );
    tables.move_names = csv(
      'move_id,local_language_id,name\n89,9,Earthquake\n89,3,지진\n446,9,Stealth Rock\n446,3,스텔스록\n200,9,Outrage\n200,3,역린\n799,9,Scale Shot\n799,3,스케일샷\n317,9,Rock Tomb\n317,3,암석봉인\n53,9,Flamethrower\n53,3,화염방사\n434,9,Draco Meteor\n434,3,용성군\n414,9,Earth Power\n414,3,대지의힘',
    );
    const richNames = new NameIndex(tables, manual);
    const pool = [
      { name: 'Earthquake', ko: '지진', pct: 75 },
      { name: 'Stealth Rock', ko: '스텔스록', pct: 40 },
      { name: 'Outrage', ko: '역린', pct: 28 },
      { name: 'Flamethrower', ko: '화염방사', pct: 24 },
      { name: 'Rock Tomb', ko: '암석봉인', pct: 23 },
      { name: 'Scale Shot', ko: '스케일샷', pct: 22 },
      { name: 'Draco Meteor', ko: '용성군', pct: 19 },
      { name: 'Earth Power', ko: '대지의힘', pct: 17 },
    ];
    const physSpread = { points: { hp: 2, atk: 32, def: 0, spa: 0, spd: 0, spe: 32 }, pct: 32, focus: ['atk', 'spe'] as ('atk' | 'spe')[] };
    const specSpread = { points: { hp: 2, atk: 0, def: 0, spa: 32, spd: 0, spe: 32 }, pct: 18, focus: ['spa', 'spe'] as ('spa' | 'spe')[] };
    const jolly = { name: 'Jolly', ko: '명랑', pct: 30, up: 'spe' as const, down: 'spa' as const };
    const timid = { name: 'Timid', ko: '겁쟁이', pct: 20, up: 'spe' as const, down: 'atk' as const };

    const scarfMoves = selectMovesForSet(pool, richNames, {
      item: 'Choice Scarf',
      spread: physSpread,
      nature: jolly,
      previousSignatures: new Set(),
      variantIndex: 0,
    });
    expect(scarfMoves.map((m) => m.name)).not.toContain('Stealth Rock');
    expect(scarfMoves.every((m) => richNames.move(m.name).category === 'physical')).toBe(true);

    const specialMoves = selectMovesForSet(pool, richNames, {
      item: 'Garchompite Z',
      spread: specSpread,
      nature: timid,
      previousSignatures: new Set([[...scarfMoves].map((m) => m.name).sort().join('|')]),
      variantIndex: 1,
    });
    expect(specialMoves.map((m) => m.name)).toContain('Flamethrower');
    expect(specialMoves.map((m) => m.name)).toContain('Draco Meteor');
    expect(specialMoves.map((m) => m.name)).toContain('Earth Power');
  });
});

describe('generatedFormKo', () => {
  it('follows the official Korean naming patterns for forms PokeAPI has no Korean text for', async () => {
    const { generatedFormKo } = await import('./names.mts');
    expect(generatedFormKo('한카리아스', 'mega-z', 'Mega Garchomp Z')).toBe('메가한카리아스Z');
    expect(generatedFormKo('망나뇽', 'mega', 'Mega Dragonite')).toBe('메가망나뇽');
    expect(generatedFormKo('냐오닉스', 'mega-female', 'Mega Meowstic')).toBe('메가냐오닉스(암컷의 모습)');
    expect(generatedFormKo('냐오닉스', 'mega-male', 'Mega Meowstic')).toBe('메가냐오닉스');
    expect(generatedFormKo('윈디', 'hisui', 'Hisuian Form')).toBe('윈디(히스이의 모습)');
    expect(generatedFormKo('켄타로스', 'paldea-blaze-breed', 'Paldean Form (Blaze Breed)')).toBe('켄타로스(팔데아의 모습 블레이즈종)');
    expect(generatedFormKo('대쓰여너', 'female', 'Female')).toBe('대쓰여너(암컷의 모습)');
    expect(generatedFormKo('시비꼬', 'yellow-plumage', 'Yellow Plumage')).toBeNull();
  });
});
