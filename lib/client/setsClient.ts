// SnapshotRepository (browser side): per-Pokémon set files built by scripts/data/publish.mjs.
import type { ClientSetFile } from '@/lib/core/types';

const memory = new Map<string, Promise<ClientSetFile | null>>();

/** The data version in the URL lets the service worker cache each file for good and drop it on the next version. */
export function setFileUrl(id: string, dataVersion: string): string {
  return `/data/sets/${encodeURIComponent(id)}.json?v=${encodeURIComponent(dataVersion)}`;
}

export function loadSetFile(id: string, dataVersion: string, fetchImpl: typeof fetch = fetch): Promise<ClientSetFile | null> {
  const url = setFileUrl(id, dataVersion);
  let pending = memory.get(url);
  if (!pending) {
    pending = fetchImpl(url)
      .then((response) => (response.ok ? (response.json() as Promise<ClientSetFile>) : null))
      .catch(() => null);
    pending.then((file) => {
      if (!file) memory.delete(url);
    });
    memory.set(url, pending);
  }
  return pending;
}
