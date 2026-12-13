// PokeAPI adapter (IF-06). Uses the project's published CSV tables instead of ~1,000 REST calls:
// the same data, a handful of downloads. Only Korean/Japanese/English name columns are kept downstream.
import type { RawStore } from '../http.mts';

const CSV_BASE = 'https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv/';

export const POKEAPI_TABLES = [
  'languages',
  'pokemon',
  'pokemon_species',
  'pokemon_species_names',
  'pokemon_forms',
  'pokemon_form_names',
  'pokemon_types',
  'types',
  'type_names',
  'moves',
  'move_names',
  'items',
  'item_names',
  'abilities',
  'ability_names',
  'natures',
  'nature_names',
] as const;

export type PokeApiTable = (typeof POKEAPI_TABLES)[number];
export type CsvRow = Record<string, string>;
export type PokeApiTables = Record<PokeApiTable, CsvRow[]>;

/** Minimal RFC 4180 parser: quoted fields, doubled quotes, CRLF or LF line ends. */
export function parseCsv(text: string): CsvRow[] {
  const rows: string[][] = [];
  let field = '';
  let row: string[] = [];
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i += 1;
      } else if (ch === '"') {
        quoted = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      quoted = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field !== '' || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  const [header, ...body] = rows.filter((cells) => cells.length > 1 || cells[0] !== '');
  return body.map((cells) => Object.fromEntries(header.map((name, index) => [name, cells[index] ?? ''])));
}

export async function fetchPokeApiTables(store: RawStore, refresh: boolean): Promise<PokeApiTables> {
  const tables = {} as PokeApiTables;
  for (const name of POKEAPI_TABLES) {
    const text = await store.getText(`${CSV_BASE}${name}.csv`, `pokeapi/${name}.csv`, { spacingMs: 300, refresh });
    tables[name] = parseCsv(text);
  }
  return tables;
}

export function spriteUrl(pokemonId: number): string {
  return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${pokemonId}.png`;
}
