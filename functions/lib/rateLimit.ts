// RateLimiter (FR-02-03, EX-08): 5 requests a minute and 50 a day per client, counted in KV.
import type { KvStore } from './kv';

export const LIMITS_PER_CLIENT = { minute: 5, day: 50 } as const;
const KST_OFFSET_MS = 9 * 3600 * 1000;

export type RateDecision = { allowed: true } | { allowed: false; retryAfter: number };

/**
 * Clients are keyed by a SHA-256 of the address and a salt, so no raw IP is stored (FR-13-03).
 * KV is eventually consistent, so a burst across edge locations may pass a request or two; that is acceptable here.
 */
export async function clientKey(ip: string, salt: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}:${ip}`));
  return [...new Uint8Array(digest)].slice(0, 12).map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function checkRateLimit(kv: KvStore, client: string, nowMs: number): Promise<RateDecision> {
  const minute = Math.floor(nowMs / 60000);
  const kstMs = nowMs + KST_OFFSET_MS;
  const day = Math.floor(kstMs / 86400000);
  const minuteKey = `rl:m:${client}:${minute}`;
  const dayKey = `rl:d:${client}:${day}`;
  const [minuteCount, dayCount] = (await Promise.all([kv.get(minuteKey), kv.get(dayKey)])).map((v) => Number(v ?? 0));
  if (dayCount >= LIMITS_PER_CLIENT.day) {
    return { allowed: false, retryAfter: Math.ceil(((day + 1) * 86400000 - kstMs) / 1000) };
  }
  if (minuteCount >= LIMITS_PER_CLIENT.minute) {
    return { allowed: false, retryAfter: Math.max(1, Math.ceil(((minute + 1) * 60000 - nowMs) / 1000)) };
  }
  // KV's shortest TTL is 60 s.
  await Promise.all([
    kv.put(minuteKey, String(minuteCount + 1), { expirationTtl: 120 }),
    kv.put(dayKey, String(dayCount + 1), { expirationTtl: 2 * 86400 }),
  ]);
  return { allowed: true };
}
