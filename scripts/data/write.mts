// SnapshotWriter (SW-04 그림 2-6): data/*.json with one record per line, so diffs stay readable
// and files stay small (HR-01).
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import type { RawRecord } from './http.mts';
import type { NormalizeResult } from './normalize.mts';

export function lineJson(value: unknown): string {
  if (Array.isArray(value)) return `[\n${value.map((item) => JSON.stringify(item)).join(',\n')}\n]\n`;
  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>);
    return `{\n${entries.map(([key, item]) => `${JSON.stringify(key)}:${JSON.stringify(item)}`).join(',\n')}\n}\n`;
  }
  return `${JSON.stringify(value)}\n`;
}

export function writeSnapshot(dataDir: string, result: NormalizeResult, records: RawRecord[]): void {
  const write = (file: string, text: string) => writeFileSync(path.join(dataDir, file), text, 'utf8');
  write('version.json', `${JSON.stringify(result.version, null, 2)}\n`);
  write('pokemon.json', lineJson(result.pokemon));
  write('sets.json', lineJson(result.sets));
  write('dictionary.json', `{\n${(['moves', 'items', 'abilities'] as const)
    .map((kind) => `"${kind}":${lineJson(sortKeys(result.dictionary[kind])).trimEnd()}`)
    .join(',\n')}\n}\n`);
  write(
    'cooccurrence.json',
    `{\n"season":${JSON.stringify(result.cooccurrence.season)},\n"teamCount":${result.cooccurrence.teamCount},\n"weight":${JSON.stringify(
      sortKeys(result.cooccurrence.weight),
    )},\n"partners":${lineJson(sortKeys(result.cooccurrence.partners)).trimEnd()}\n}\n`,
  );
  write('teams.json', lineJson(result.teams));
  write('mapping-report.json', `${JSON.stringify(result.report, null, 2)}\n`);
  const unique = new Map(records.map((record) => [record.file, record]));
  write(
    'raw-manifest.json',
    `${JSON.stringify(
      {
        note: 'Raw source responses live in data/raw/ (git-ignored, not redistributed). This list records what was used.',
        files: [...unique.values()].sort((a, b) => a.file.localeCompare(b.file)),
      },
      null,
      1,
    )}\n`,
  );
}

function sortKeys<T>(record: Record<string, T>): Record<string, T> {
  return Object.fromEntries(Object.entries(record).sort(([a], [b]) => a.localeCompare(b)));
}
