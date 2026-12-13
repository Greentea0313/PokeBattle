// DataUpdateCli (SW-04 그림 2-6, 그림 2-12): collect → normalize → write → report.
//
//   node scripts/data/cli.mts [--regulation M-C] [--season M8] [--co-season 8] [--top N]
//                             [--refresh] [--skip-sprites]
//
// Raw responses are cached in data/raw/ (git-ignored; CBD forbids mirroring) and listed with their
// SHA-256 in data/raw-manifest.json. Re-running without --refresh reuses the cache and sends no requests.
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import scoring from '../../config/scoring.json' with { type: 'json' };
import { fetchCbd } from './adapters/cbd.mts';
import { fetchPokedbTeams } from './adapters/pokedb.mts';
import { fetchPokeApiTables, spriteUrl } from './adapters/pokeapi.mts';
import { RawStore, type RawRecord } from './http.mts';
import { NameIndex, type ManualMapping } from './names.mts';
import { normalize } from './normalize.mts';
import { formatReport, hasMissing } from './report.mts';
import { writeSnapshot } from './write.mts';

const root = path.resolve(import.meta.dirname, '..', '..');
const { values } = parseArgs({
  options: {
    regulation: { type: 'string', default: 'M-C' },
    season: { type: 'string', default: 'M8' },
    'co-season': { type: 'string', default: '8' },
    top: { type: 'string' },
    refresh: { type: 'boolean', default: false },
    'skip-sprites': { type: 'boolean', default: false },
  },
});

const log = (message: string) => console.log(`[data] ${message}`);
const manifestPath = path.join(root, 'data', 'raw-manifest.json');
const previous: RawRecord[] = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')).files : [];
const store = new RawStore(path.join(root, 'data', 'raw'), previous);
const refresh = values.refresh;

log('PokeAPI CSV tables');
const tables = await fetchPokeApiTables(store, refresh);
log(`CBD ${values.season} rankings, battle data and metadata`);
const cbd = await fetchCbd(store, values.season, {
  refresh,
  top: values.top ? Number(values.top) : undefined,
  log: (message) => {
    const index = Number(/CBD (\d+)\//.exec(message)?.[1]);
    if (index % 50 === 1) log(message);
  },
});
log(`pokedb season ${values['co-season']} top teams`);
const pokedb = await fetchPokedbTeams(store, Number(values['co-season']), refresh);

const manual = JSON.parse(readFileSync(path.join(root, 'mapping', 'manual.json'), 'utf8')) as ManualMapping;
const names = new NameIndex(tables, manual);
const result = normalize({
  cbd,
  pokedb,
  names,
  regulation: values.regulation,
  season: values.season,
  rankWeights: scoring.rankWeights,
  collectedAt: new Date().toISOString().slice(0, 10),
});

// Sprites (FR-11-02 caches them; EX-13 falls back to a type-colored circle when missing).
const spriteDir = path.join(root, 'public', 'sprites');
mkdirSync(spriteDir, { recursive: true });
const byId = new Map(result.pokemon.map((p) => [p.id, p]));
for (const entry of result.pokemon) {
  if (values['skip-sprites']) break;
  const candidates = [result.spriteIds[entry.id], entry.mega ? result.spriteIds[entry.mega.baseId] : undefined];
  for (const pokeapiId of candidates) {
    if (!pokeapiId) continue;
    const file = path.join(spriteDir, `${pokeapiId}.png`);
    if (await store.getBinary(spriteUrl(pokeapiId), file, { spacingMs: 150, refresh })) {
      entry.sprite = `/sprites/${pokeapiId}.png`;
      break;
    }
  }
}
if (values['skip-sprites']) {
  for (const entry of result.pokemon) {
    const pokeapiId = result.spriteIds[entry.id];
    if (pokeapiId && existsSync(path.join(spriteDir, `${pokeapiId}.png`))) entry.sprite = `/sprites/${pokeapiId}.png`;
    else if (entry.mega && byId.get(entry.mega.baseId)?.sprite) entry.sprite = byId.get(entry.mega.baseId)!.sprite;
  }
}

writeSnapshot(path.join(root, 'data'), result, store.records);
console.log(formatReport(result.report, result));
if (hasMissing(result.report)) {
  log('매핑 누락이 있어 실패로 끝냄(FR-12-04). mapping/manual.json을 보완한 뒤 다시 실행해야 함.');
  process.exitCode = 1;
}
