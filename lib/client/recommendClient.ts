// RecommendController's network part (IF-02, EX-03, EX-08, EX-09, EX-12): one POST with a 15 s limit.
import type { Recommendation, RecommendError } from '@/lib/core/recommendation';

export const CLIENT_TIMEOUT_MS = 15_000;
export const RETRY_COOLDOWN_MS = 3_000;

export type RecommendOutcome =
  | { kind: 'ok'; result: Recommendation }
  | { kind: 'rate_limited'; retryAfter: number; message: string }
  | { kind: 'version_mismatch'; message: string }
  | { kind: 'bad_request'; message: string }
  | { kind: 'offline' }
  | { kind: 'timeout' }
  | { kind: 'error'; message: string };

export interface RecommendCall {
  pokemon: string[];
  dataVersion: string;
  retry?: boolean;
  signal?: AbortSignal;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  isOnline?: () => boolean;
}

export async function requestRecommendation(call: RecommendCall): Promise<RecommendOutcome> {
  const online = call.isOnline ?? (() => (typeof navigator === 'undefined' ? true : navigator.onLine));
  if (!online()) return { kind: 'offline' };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort('timeout'), call.timeoutMs ?? CLIENT_TIMEOUT_MS);
  const cancel = () => controller.abort('cancel');
  call.signal?.addEventListener('abort', cancel);
  try {
    const response = await (call.fetchImpl ?? fetch)('/api/recommend', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ pokemon: call.pokemon, dataVersion: call.dataVersion, ...(call.retry ? { retry: true } : {}) }),
      signal: controller.signal,
    });
    const body = (await response.json().catch(() => null)) as (Recommendation & RecommendError) | null;
    if (response.ok && body && Array.isArray(body.team)) return { kind: 'ok', result: body };
    const message = body?.message ?? '추천을 받지 못했어요. 잠시 뒤에 다시 시도해 주세요.';
    if (response.status === 429) return { kind: 'rate_limited', retryAfter: body?.retryAfter ?? Number(response.headers.get('retry-after') ?? 60), message };
    if (response.status === 409) return { kind: 'version_mismatch', message };
    if (response.status === 400) return { kind: 'bad_request', message };
    return { kind: 'error', message };
  } catch {
    if (controller.signal.reason === 'timeout') return { kind: 'timeout' };
    if (!online()) return { kind: 'offline' };
    return { kind: 'error', message: '서버에 연결하지 못했어요. 잠시 뒤에 다시 시도해 주세요.' };
  } finally {
    clearTimeout(timer);
    call.signal?.removeEventListener('abort', cancel);
  }
}
