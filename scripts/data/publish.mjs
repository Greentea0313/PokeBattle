// Splits data/sets.json into one small file per Pokémon under public/data/sets/ for the set panel (SCR-04)
// and stamps public/sw.js with a deterministic cache version from package.json, data/version.json and the SW body.
// Runs before `next dev` and `next build`; the set files are generated and git-ignored.
// Plain JavaScript so it runs on any Node version the hosting build uses.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (file) => JSON.parse(readFileSync(join(root, 'data', file), 'utf8'));

export const TOP_MOVES = 6;
export const TOP_ITEMS = 4;

const SW_VERSION_RE = /^const VERSION = '[^']*';/m;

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

/** Deterministic service-worker cache version from app version, data version and SW code body. */
export function computeSwVersion(appVersion, dataVersion, swSource) {
  const body = swSource.replace(SW_VERSION_RE, "const VERSION = '';").replace(/\r\n/g, '\n');
  const hash = createHash('sha256').update(body).digest('hex').slice(0, 8);
  const safe = `${appVersion}-${dataVersion}`.replace(/[^a-zA-Z0-9._-]/g, '-');
  return `${safe}-${hash}`;
}

/** Updates `const VERSION = '...'` in sw.js only when the deterministic version changes. */
export function syncServiceWorkerVersion(swPath, appVersion, dataVersion) {
  const source = readFileSync(swPath, 'utf8');
  if (!SW_VERSION_RE.test(source)) throw new Error(`VERSION constant not found in ${swPath}`);
  const version = computeSwVersion(appVersion, dataVersion, source);
  const updated = source.replace(SW_VERSION_RE, `const VERSION = '${version}';`);
  const changed = updated !== source;
  if (changed) writeFileSync(swPath, updated, 'utf8');
  return { version, changed };
}

function main() {
  const sets = read('sets.json');
  const dictionary = read('dictionary.json');
  const versionInfo = read('version.json');
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  const out = join(root, 'public', 'data', 'sets');
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  let count = 0;
  for (const entry of Object.values(sets)) {
    writeFileSync(join(out, `${entry.id}.json`), JSON.stringify(clientSets(entry, dictionary)));
    count += 1;
  }
  const sw = syncServiceWorkerVersion(join(root, 'public', 'sw.js'), pkg.version, versionInfo.dataVersion);
  console.log(`[publish] ${count} set files → public/data/sets/ (sw ${sw.version}${sw.changed ? ', updated' : ''})`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
