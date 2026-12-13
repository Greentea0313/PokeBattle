// NameMapper (SW-04 그림 2-6): English source names → PokeAPI rows → official Korean names.
// Lookup order: manual table (mapping/manual.json) → exact English name → identifier slug.
import type { MoveCategory, StatKey, TypeName } from '../../lib/core/types.ts';
import type { CsvRow, PokeApiTables } from './adapters/pokeapi.mts';

export const LANG = { jaHrkt: '1', ko: '3', en: '9', ja: '11' } as const;

export interface ManualMapping {
  /** Keyed by CBD English name (e.g. "Basculegion-F", "Mega Garchomp Z"). */
  pokemon: Record<string, { identifier?: string; ko?: string; note?: string }>;
  moves: Record<string, string>;
  items: Record<string, string>;
  abilities: Record<string, string>;
}

/** "Sirfetch’d" → "sirfetchd", "King's Rock" → "kings-rock", "Flabébé" → "flabebe", "Type: Null" → "type-null". */
export function slugify(name: string): string {
  return name
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[’'.:%]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** Showdown-style id: lowercase letters and digits only. */
export function toId(name: string): string {
  return slugify(name).replace(/-/g, '');
}

const STAT_BY_POKEAPI_ID: Record<string, StatKey> = { '1': 'hp', '2': 'atk', '3': 'def', '4': 'spa', '5': 'spd', '6': 'spe' };
const STAT_BY_CBD_LABEL: Record<string, StatKey> = {
  HP: 'hp',
  Attack: 'atk',
  Defense: 'def',
  'Sp. Atk': 'spa',
  'Sp. Def': 'spd',
  Speed: 'spe',
};
const MOVE_CATEGORY: Record<string, MoveCategory> = { '1': 'status', '2': 'physical', '3': 'special' };
const MEGA_STONE_CATEGORY = '44';

export function statFromCbdLabel(label: string): StatKey | null {
  return STAT_BY_CBD_LABEL[label.trim()] ?? null;
}

interface NamedTable {
  byEnglish: Map<string, CsvRow>;
  byIdentifier: Map<string, CsvRow>;
  ko: Map<string, string>;
  english: Map<string, string>;
}

function namedTable(rows: CsvRow[], names: CsvRow[], idColumn: string): NamedTable {
  const byId = new Map(rows.map((row) => [row.id, row]));
  const byEnglish = new Map<string, CsvRow>();
  const ko = new Map<string, string>();
  const english = new Map<string, string>();
  for (const name of names) {
    const row = byId.get(name[idColumn]);
    if (!row) continue;
    if (name.local_language_id === LANG.en) {
      byEnglish.set(name.name.toLowerCase(), row);
      english.set(row.id, name.name);
    }
    if (name.local_language_id === LANG.ko) ko.set(row.id, name.name);
  }
  return { byEnglish, byIdentifier: new Map(rows.map((row) => [row.identifier, row])), ko, english };
}

export interface PokemonRef {
  pokeapiId: number;
  identifier: string;
  speciesId: number;
  isDefault: boolean;
}

export class NameIndex {
  readonly manual: ManualMapping;
  readonly missing = {
    pokemon: new Set<string>(),
    moves: new Set<string>(),
    items: new Set<string>(),
    abilities: new Set<string>(),
    natures: new Set<string>(),
  };
  /** Korean names that came from the manual table rather than PokeAPI (shown in the report). */
  readonly manualUsed = new Set<string>();
  /** Korean names built from naming patterns because PokeAPI has none yet (shown in the report for review). */
  readonly generated = new Set<string>();

  private readonly moves: NamedTable;
  private readonly items: NamedTable;
  private readonly abilities: NamedTable;
  private readonly natures: NamedTable;
  private readonly natureRows: Map<string, CsvRow>;
  private readonly types: Map<string, TypeName>;
  private readonly pokemonByIdentifier: Map<string, CsvRow>;
  private readonly defaultPokemonBySpecies: Map<string, CsvRow>;
  private readonly speciesByIdentifier: Map<string, CsvRow>;
  private readonly speciesKo: Map<string, string>;
  private readonly speciesIdentifierById: Map<string, string>;
  private readonly defaultFormByPokemon: Map<string, CsvRow>;
  private readonly formNames: Map<string, Map<string, CsvRow>>;
  private readonly itemByJapanese: Map<string, CsvRow>;
  private readonly pokemonByJapaneseForm: Map<string, string>;

  constructor(tables: PokeApiTables, manual: ManualMapping) {
    this.manual = manual;
    this.moves = namedTable(tables.moves, tables.move_names, 'move_id');
    this.items = namedTable(tables.items, tables.item_names, 'item_id');
    this.abilities = namedTable(tables.abilities, tables.ability_names, 'ability_id');
    this.natures = namedTable(tables.natures, tables.nature_names, 'nature_id');
    this.natureRows = new Map(tables.natures.map((row) => [row.id, row]));
    this.types = new Map(tables.types.map((row) => [row.id, row.identifier as TypeName]));
    this.pokemonByIdentifier = new Map(tables.pokemon.map((row) => [row.identifier, row]));
    this.defaultPokemonBySpecies = new Map(
      tables.pokemon.filter((row) => row.is_default === '1').map((row) => [row.species_id, row]),
    );
    this.speciesByIdentifier = new Map(tables.pokemon_species.map((row) => [row.identifier, row]));
    this.speciesIdentifierById = new Map(tables.pokemon_species.map((row) => [row.id, row.identifier]));
    this.speciesKo = new Map(
      tables.pokemon_species_names
        .filter((row) => row.local_language_id === LANG.ko)
        .map((row) => [row.pokemon_species_id, row.name]),
    );
    this.defaultFormByPokemon = new Map(
      tables.pokemon_forms.filter((row) => row.is_default === '1').map((row) => [row.pokemon_id, row]),
    );
    this.formNames = new Map();
    for (const row of tables.pokemon_form_names) {
      if (!this.formNames.has(row.pokemon_form_id)) this.formNames.set(row.pokemon_form_id, new Map());
      this.formNames.get(row.pokemon_form_id)!.set(row.local_language_id, row);
    }
    this.itemByJapanese = new Map();
    const itemsById = new Map(tables.items.map((row) => [row.id, row]));
    for (const name of tables.item_names) {
      if (name.local_language_id !== LANG.ja && name.local_language_id !== LANG.jaHrkt) continue;
      const row = itemsById.get(name.item_id);
      if (row) this.itemByJapanese.set(name.name.normalize('NFKC'), row);
    }
    // pokedb writes regional forms as "<species ja>" + "<form ja>", e.g. "ヤドキング" + "ガラルのすがた".
    this.pokemonByJapaneseForm = new Map();
    const pokemonById = new Map(tables.pokemon.map((row) => [row.id, row]));
    for (const form of tables.pokemon_forms) {
      const names = this.formNames.get(form.id);
      const pokemon = pokemonById.get(form.pokemon_id);
      if (!names || !pokemon) continue;
      for (const lang of [LANG.ja, LANG.jaHrkt]) {
        const formName = names.get(lang)?.form_name;
        if (formName) this.pokemonByJapaneseForm.set(`${pokemon.species_id}|${formName.normalize('NFKC')}`, form.pokemon_id);
      }
    }
  }

  // ---- Pokémon ----

  /** Resolve a CBD/metadata English name ("Rotom-Wash", "Mega Garchomp Z") to a PokeAPI pokemon row. */
  resolvePokemon(name: string, megaOf?: { baseIdentifier: string; speciesId: number; suffix: string }): PokemonRef | null {
    const manual = megaOf ? undefined : this.manual.pokemon[name]?.identifier;
    const candidates = manual ? [manual] : [];
    if (megaOf) {
      const tail = `-mega${megaOf.suffix ? `-${megaOf.suffix.toLowerCase()}` : ''}`;
      const species = this.speciesIdentifierById.get(String(megaOf.speciesId));
      // "meowstic-female-mega" keeps the form; "floette-eternal" and "pyroar-male" megas use the species name.
      candidates.push(`${megaOf.baseIdentifier}${tail}`);
      if (species) candidates.push(`${species}${tail}`);
    } else {
      candidates.push(slugify(name));
    }
    for (const identifier of candidates) {
      const row = this.pokemonByIdentifier.get(identifier);
      if (row) return toRef(row);
      const species = this.speciesByIdentifier.get(identifier);
      const fallback = species && this.defaultPokemonBySpecies.get(species.id);
      if (fallback) return toRef(fallback);
    }
    return null;
  }

  /** Official Korean display name. Regional forms get "(알로라의 모습)" style suffixes when PokeAPI has no full name. */
  pokemonKo(name: string, ref: PokemonRef | null): string | null {
    const manual = this.manual.pokemon[name]?.ko;
    if (manual) {
      this.manualUsed.add(`pokemon:${name}`);
      return manual;
    }
    if (!ref) return null;
    const form = this.defaultFormByPokemon.get(String(ref.pokeapiId));
    const names = form ? this.formNames.get(form.id)?.get(LANG.ko) : undefined;
    if (names?.pokemon_name) return names.pokemon_name;
    const species = this.speciesKo.get(String(ref.speciesId));
    if (!species) return null;
    if (!form || !form.form_identifier || ref.isDefault) return species;
    // Some rows carry the full name in form_name ("메가루카리오"); others only the label ("알로라의 모습").
    if (names?.form_name) return names.form_name.includes(species) ? names.form_name : `${species}(${names.form_name})`;
    const english = form ? this.formNames.get(form.id)?.get(LANG.en)?.form_name : undefined;
    const generated = generatedFormKo(species, form.form_identifier, english ?? '');
    if (generated) this.generated.add(`${name} → ${generated}`);
    return generated;
  }

  /** pokedb member → PokeAPI pokemon id: species dex plus the Japanese form label. */
  pokemonIdFromJapaneseForm(dex: number, formJa: string): number | null {
    const id = this.pokemonByJapaneseForm.get(`${dex}|${formJa.normalize('NFKC')}`);
    return id ? Number(id) : null;
  }

  // ---- Moves, items, abilities, natures ----

  private lookup(table: NamedTable, manual: Record<string, string>, name: string, kind: keyof NameIndex['missing']) {
    const row = table.byEnglish.get(name.toLowerCase()) ?? table.byIdentifier.get(slugify(name)) ?? null;
    const ko = manual[name] ?? (row ? table.ko.get(row.id) : undefined) ?? null;
    if (manual[name]) this.manualUsed.add(`${kind}:${name}`);
    if (!ko) this.missing[kind].add(name);
    return { row, ko };
  }

  move(name: string): { ko: string | null; type: TypeName | null; category: MoveCategory | null } {
    const { row, ko } = this.lookup(this.moves, this.manual.moves, name, 'moves');
    return {
      ko,
      type: row ? (this.types.get(row.type_id) ?? null) : null,
      category: row ? (MOVE_CATEGORY[row.damage_class_id] ?? null) : null,
    };
  }

  item(name: string): { ko: string | null; isMegaStone: boolean } {
    const { row, ko } = this.lookup(this.items, this.manual.items, name, 'items');
    return { ko, isMegaStone: row ? row.category_id === MEGA_STONE_CATEGORY : /ite( [XYZ])?$/.test(name) };
  }

  ability(name: string): string | null {
    return this.lookup(this.abilities, this.manual.abilities, name, 'abilities').ko;
  }

  nature(name: string): { ko: string | null; up: StatKey | null; down: StatKey | null } {
    const { row, ko } = this.lookup(this.natures, {}, name, 'natures');
    const nature = row ? this.natureRows.get(row.id) : undefined;
    const up = nature ? STAT_BY_POKEAPI_ID[nature.increased_stat_id] : undefined;
    const down = nature ? STAT_BY_POKEAPI_ID[nature.decreased_stat_id] : undefined;
    // Neutral natures raise and lower the same stat.
    return { ko, up: up && up !== down ? up : null, down: down && up !== down ? down : null };
  }

  /** pokedb item (Japanese, sometimes full-width) → English item name, or null. */
  itemEnglishFromJapanese(nameJa: string): string | null {
    const row = this.itemByJapanese.get(nameJa.normalize('NFKC'));
    return row ? (this.items.english.get(row.id) ?? null) : null;
  }
}

const REGION_KO: Record<string, string> = { Alolan: '알로라', Galarian: '가라르', Hisuian: '히스이', Paldean: '팔데아' };
const BREED_KO: Record<string, string> = { 'Combat Breed': '컴뱃종', 'Blaze Breed': '블레이즈종', 'Aqua Breed': '워터종' };

/**
 * Korean name for a newer form PokeAPI has no Korean text for yet, following the official patterns:
 * 메가 + 종 이름 (+ X/Y/Z), "종 이름(히스이의 모습)", "종 이름(암컷의 모습)". The report lists every use.
 */
export function generatedFormKo(species: string, formIdentifier: string, englishForm: string): string | null {
  // PokeAPI writes gendered megas as "mega-female"; older rows use "female-mega".
  const mega = /^(?:(male|female)-)?mega(?:-([xyz]|male|female))?$/.exec(formIdentifier);
  if (mega) {
    const letter = mega[2] && mega[2].length === 1 ? mega[2].toUpperCase() : '';
    const female = mega[1] === 'female' || mega[2] === 'female';
    return `메가${species}${letter}${female ? '(암컷의 모습)' : ''}`;
  }
  if (formIdentifier === 'female') return `${species}(암컷의 모습)`;
  const region = Object.keys(REGION_KO).find((label) => englishForm.startsWith(label));
  if (region) {
    const breed = Object.keys(BREED_KO).find((label) => englishForm.includes(label));
    return `${species}(${REGION_KO[region]}의 모습${breed ? ` ${BREED_KO[breed]}` : ''})`;
  }
  return null;
}

function toRef(row: CsvRow): PokemonRef {
  return {
    pokeapiId: Number(row.id),
    identifier: row.identifier,
    speciesId: Number(row.species_id),
    isDefault: row.is_default === '1',
  };
}
