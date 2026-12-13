// ResponseCache (FR-02-02, PR-02): validated AI answers for 24 hours, keyed by sorted inputs + data version.
import type { Recommendation } from '../../lib/core/recommendation';
import type { KvStore } from './kv';

export const CACHE_TTL_SECONDS = 24 * 3600;

export function cacheKey(sortedIds: readonly string[], dataVersion: string): string {
  return `rec:${dataVersion}:${sortedIds.join('+')}`;
}

export async function readCache(kv: KvStore, key: string): Promise<Recommendation | null> {
  const value = await kv.get(key);
  if (!value) return null;
  try {
    const parsed = JSON.parse(value) as Recommendation;
    return parsed.status === 'ai' ? parsed : null;
  } catch {
    return null;
  }
}

/** Only AI answers are cached, so a fallback never hides a later successful AI call. */
export async function writeCache(kv: KvStore, key: string, value: Recommendation): Promise<void> {
  if (value.status !== 'ai') return;
  await kv.put(key, JSON.stringify(value), { expirationTtl: CACHE_TTL_SECONDS });
}
