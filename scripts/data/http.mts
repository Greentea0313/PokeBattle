// Polite HTTP access for the data CLI: one request at a time, a fixed gap between requests
// to the same host, and an on-disk cache under data/raw/ so re-runs do not hit the sources again.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

export const USER_AGENT = 'pokemon-battle-helper-data-cli/0.1 (student project; once-per-season snapshot)';

export interface RawRecord {
  url: string;
  file: string;
  fetchedAt: string;
  sha256: string;
  bytes: number;
}

const lastRequestAt = new Map<string, number>();

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export interface FetchOptions {
  /** Minimum gap between two requests to the same host. */
  spacingMs: number;
  /** Ignore the cached file and download again. */
  refresh?: boolean;
}

export class RawStore {
  readonly records: RawRecord[] = [];
  private readonly rootDir: string;
  private readonly previous: Map<string, RawRecord>;

  /** previousRecords: the last raw-manifest, so cached files keep their original fetch time. */
  constructor(rootDir: string, previousRecords: RawRecord[] = []) {
    this.rootDir = rootDir;
    this.previous = new Map(previousRecords.map((item) => [item.file, item]));
  }

  async getText(url: string, relativeFile: string, options: FetchOptions): Promise<string> {
    const file = path.join(this.rootDir, relativeFile);
    if (!options.refresh && existsSync(file)) {
      const text = readFileSync(file, 'utf8');
      this.records.push(record(url, relativeFile, text, this.previous.get(toPosix(relativeFile))?.fetchedAt ?? null));
      return text;
    }
    const host = new URL(url).host;
    const wait = (lastRequestAt.get(host) ?? 0) + options.spacingMs - Date.now();
    if (wait > 0) await sleep(wait);
    lastRequestAt.set(host, Date.now());
    const response = await fetch(url, { headers: { 'User-Agent': USER_AGENT, Accept: 'application/json,text/csv,*/*' } });
    if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
    const text = await response.text();
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, text, 'utf8');
    this.records.push(record(url, relativeFile, text, new Date().toISOString()));
    return text;
  }

  async getJson<T>(url: string, relativeFile: string, options: FetchOptions): Promise<T> {
    return JSON.parse(await this.getText(url, relativeFile, options)) as T;
  }

  async getBinary(url: string, file: string, options: FetchOptions): Promise<boolean> {
    if (!options.refresh && existsSync(file)) return true;
    const host = new URL(url).host;
    const wait = (lastRequestAt.get(host) ?? 0) + options.spacingMs - Date.now();
    if (wait > 0) await sleep(wait);
    lastRequestAt.set(host, Date.now());
    const response = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
    if (!response.ok) return false;
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, Buffer.from(await response.arrayBuffer()));
    return true;
  }
}

function toPosix(file: string): string {
  return file.split(path.sep).join('/');
}

function record(url: string, file: string, text: string, fetchedAt: string | null): RawRecord {
  return {
    url,
    file: toPosix(file),
    fetchedAt: fetchedAt ?? 'unknown',
    sha256: createHash('sha256').update(text).digest('hex'),
    bytes: Buffer.byteLength(text),
  };
}
