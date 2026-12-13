// Splits data/sets.json into one small file per Pokémon under public/data/sets/ for the set panel (SCR-04).
// Runs before `next dev` and `next build`; the output is generated, so it is git-ignored.
// Plain JavaScript so it runs on any Node version the hosting build uses.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (file) => JSON.parse(readFileSync(join(root, 'data', file), 'utf8'));

export const TOP_MOVES = 6;
export const TOP_ITEMS = 4;

/** Client view of one Pokémon's sets: ranked sets plus top moves and items for thin data (UC-07 2a). */
export function clientSets(entry, dictionary) {
  const move = (usage) => ({ ...usage, type: dictionary.moves[usage.name]?.type ?? null });
  return {
    id: entry.id,
    sparse: entry.sparse,
    sets: entry.sets.map((set) => ({ ...set, moves: set.moves.map(move) })),
    moves: entry.moves.slice(0, TOP_MOVES).map(move),
    items: entry.items.slice(0, TOP_ITEMS),
  };
}

function main() {
  const sets = read('sets.json');
  const dictionary = read('dictionary.json');
  const out = join(root, 'public', 'data', 'sets');
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  let count = 0;
  for (const entry of Object.values(sets)) {
    writeFileSync(join(out, `${entry.id}.json`), JSON.stringify(clientSets(entry, dictionary)));
    count += 1;
  }
  console.log(`[publish] ${count} set files → public/data/sets/`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
