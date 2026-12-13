import { describe, expect, it, vi } from 'vitest';
import { requestRecommendation } from './recommendClient';

const base = { pokemon: ['garchomp'], dataVersion: 'v1', isOnline: () => true };
const respond = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  vi.fn(async () => new Response(JSON.stringify(body), { status, headers })) as unknown as typeof fetch;

describe('requestRecommendation', () => {
  it('posts ids and the data version', async () => {
    const fetchImpl = respond(200, { status: 'ai', team: [], summary: '' });
    const outcome = await requestRecommendation({ ...base, retry: true, fetchImpl });
    expect(outcome.kind).toBe('ok');
    const [, init] = (fetchImpl as unknown as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(JSON.parse(init.body)).toEqual({ pokemon: ['garchomp'], dataVersion: 'v1', retry: true });
  });

  it('maps 429, 409 and 400 to their outcomes (EX-08, EX-09)', async () => {
    expect(await requestRecommendation({ ...base, fetchImpl: respond(429, { error: 'rate_limited', message: 'm', retryAfter: 42 }) })).toEqual({ kind: 'rate_limited', retryAfter: 42, message: 'm' });
    expect((await requestRecommendation({ ...base, fetchImpl: respond(409, { message: 'x' }) })).kind).toBe('version_mismatch');
    expect((await requestRecommendation({ ...base, fetchImpl: respond(400, { message: 'x' }) })).kind).toBe('bad_request');
    expect((await requestRecommendation({ ...base, fetchImpl: respond(500, {}) })).kind).toBe('error');
  });

  it('reports offline without calling the server (EX-03)', async () => {
    const fetchImpl = respond(200, {});
    expect(await requestRecommendation({ ...base, isOnline: () => false, fetchImpl })).toEqual({ kind: 'offline' });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('times out after the limit (EX-12)', async () => {
    const fetchImpl = vi.fn(
      (_: unknown, init?: RequestInit) =>
        new Promise<Response>((_, reject) => init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')))),
    ) as unknown as typeof fetch;
    expect(await requestRecommendation({ ...base, fetchImpl, timeoutMs: 20 })).toEqual({ kind: 'timeout' });
  });
});
