import { describe, expect, it, vi } from 'vitest';
import type { Recommendation, RecommendError } from '../../lib/core/recommendation';
import { FALLBACK_NOTICE } from '../../lib/core/recommendation';
import { onRequest } from '../api/recommend';
import { loadSnapshot } from './data';
import { MemoryKv } from './kv';
import type { OpsEvent } from './ops';
import { handleRecommend, MAX_RESPONSE_BYTES } from './recommend';
import { geminiBody, validAnswer } from './testing';

const snapshot = loadSnapshot();
const dataVersion = snapshot.version.dataVersion;
const KEY = 'test-key-not-real';

function post(body: unknown, ip = '203.0.113.7'): Request {
  return new Request('https://example.test/api/recommend', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'cf-connecting-ip': ip },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

function setup(
  options: {
    reply?: (init: RequestInit, url: string) => Promise<Response> | Response;
    key?: string | undefined;
    env?: Partial<import('./recommend').RecommendEnv>;
  } = {},
) {
  let clock = Date.UTC(2026, 11, 13, 3, 0, 0);
  const kv = new MemoryKv(() => clock);
  const fallbackKv = new MemoryKv(() => clock);
  const events: OpsEvent[] = [];
  const fetchImpl = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    if (!options.reply) throw new Error('no reply');
    return options.reply(init ?? {}, String(url));
  });
  const env = { GEMINI_API_KEY: 'key' in options ? options.key : KEY, RECOMMEND_KV: kv, ...options.env };
  const call = async (body: unknown, ip?: string) => {
    const response = await handleRecommend(post(body, ip), env, {
      snapshot,
      fetchImpl: fetchImpl as unknown as typeof fetch,
      now: () => clock,
      log: (e) => events.push(e),
      geminiTimeoutMs: 50,
      fallbackKv,
    });
    const text = await response.text();
    return { status: response.status, text, body: JSON.parse(text) as Recommendation & RecommendError, headers: response.headers };
  };
  return { call, kv, fallbackKv, events, fetchImpl, advance: (ms: number) => { clock += ms; } };
}

const ok = (answer: unknown) => () => new Response(geminiBody(answer), { status: 200 });

describe('POST /api/recommend', () => {
  it('returns a validated AI team and caches it (UC-02, AT-10)', async () => {
    const { answer } = validAnswer(['garchomp']);
    const t = setup({ reply: ok(answer) });
    const first = await t.call({ pokemon: ['garchomp'], dataVersion });
    expect(first.status).toBe(200);
    expect(first.body.status).toBe('ai');
    expect(first.body.team).toHaveLength(6);
    expect(first.body.team[0]).toMatchObject({ id: 'garchomp', isInput: true, setRank: 1, ability: { name: 'Rough Skin', ko: '까칠한피부' }, item: { name: 'Choice Scarf', ko: '구애스카프' } });
    const items = first.body.team.map((m) => m.item?.name).filter(Boolean);
    expect(new Set(items).size).toBe(items.length);
    expect(first.body.team[1].evidence).toBeDefined();
    expect(first.body.tactics?.threats.length).toBeGreaterThanOrEqual(2);
    expect(first.text.length).toBeLessThan(MAX_RESPONSE_BYTES);
    expect(first.text).not.toContain(KEY);

    const second = await t.call({ pokemon: ['garchomp'], dataVersion });
    expect(second.body).toEqual(first.body);
    expect(t.fetchImpl).toHaveBeenCalledTimes(1);
    expect(t.events.map((e) => e.outcome)).toEqual(['ai', 'cache_hit']);

    await t.call({ pokemon: ['garchomp'], dataVersion, retry: true });
    expect(t.fetchImpl).toHaveBeenCalledTimes(2);
  });

  it('sends the key only in the header and limits ids with an enum schema (FR-04-01, FR-04-08)', async () => {
    const { answer, candidates } = validAnswer(['garchomp', 'primarina']);
    let sent: RequestInit = {};
    const t = setup({ reply: (init) => { sent = init; return ok(answer)(); } });
    await t.call({ pokemon: ['primarina', 'garchomp'], dataVersion });
    expect((sent.headers as Record<string, string>)['x-goog-api-key']).toBe(KEY);
    const body = JSON.parse(String(sent.body));
    expect(String(sent.body)).not.toContain(KEY);
    const ids = body.generationConfig.responseSchema.properties.team.items.properties.id.enum;
    expect(ids).toEqual(['primarina', 'garchomp', ...candidates.map((c) => c.id)]);
    expect(body.generationConfig.thinkingConfig).toEqual({ thinkingBudget: 0 });
    expect(body.generationConfig.maxOutputTokens).toBe(4096);
    expect(body.systemInstruction.parts[0].text).toContain('opponent 30자 이내');
    expect(body.systemInstruction.parts[0].text).toContain('항목당 120자 이내');
  });

  it('supports GEMINI_THINKING_BUDGET=off and custom GEMINI_MAX_OUTPUT_TOKENS overrides (AR2-P3-1)', async () => {
    const { answer } = validAnswer(['garchomp']);
    let sent: RequestInit = {};
    const t = setup({
      reply: (init) => { sent = init; return ok(answer)(); },
      env: { GEMINI_THINKING_BUDGET: 'off', GEMINI_MAX_OUTPUT_TOKENS: '3072' },
    });
    const res = await t.call({ pokemon: ['garchomp'], dataVersion });
    expect(res.status).toBe(200);
    const body = JSON.parse(String(sent.body));
    expect(body.generationConfig.thinkingConfig).toBeUndefined();
    expect(body.generationConfig.maxOutputTokens).toBe(3072);
  });

  it('ignores thought parts returned by thinking-enabled Gemini models (AR-P2-2)', async () => {
    const { answer } = validAnswer(['garchomp']);
    const withThought = JSON.stringify({
      candidates: [
        {
          content: {
            parts: [
              { text: '먼저 후보의 타입 상성을 생각해 보자...', thought: true },
              { text: JSON.stringify(answer) },
            ],
          },
        },
      ],
    });
    const t = setup({ reply: () => new Response(withThought, { status: 200 }) });
    const res = await t.call({ pokemon: ['garchomp'], dataVersion });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ai');
    expect(res.body.team).toHaveLength(6);
  });

  it('keeps the cached answer for either input order', async () => {
    const { answer } = validAnswer(['garchomp', 'primarina']);
    const t = setup({ reply: ok(answer) });
    await t.call({ pokemon: ['garchomp', 'primarina'], dataVersion });
    const swapped = await t.call({ pokemon: ['primarina', 'garchomp'], dataVersion });
    expect(swapped.body.status).toBe('ai');
    expect(swapped.body.team.slice(0, 2).map((m) => m.id)).toEqual(['primarina', 'garchomp']);
    expect(t.fetchImpl).toHaveBeenCalledTimes(1);
  });

  const fallbackCases: [string, Parameters<typeof setup>[0], string][] = [
    ['no API key', { key: undefined }, 'no_key'],
    ['Gemini 429', { reply: () => new Response('{}', { status: 429 }) }, 'rate_limited'],
    ['Gemini 500', { reply: () => new Response('{}', { status: 500 }) }, 'server_error'],
    [
      'timeout',
      {
        reply: (init) =>
          new Promise<Response>((_, reject) => init.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')))),
      },
      'timeout',
    ],
  ];
  for (const [name, options, reason] of fallbackCases) {
    it(`falls back without caching on ${name} (AT-05)`, async () => {
      const t = setup(options);
      const res = await t.call({ pokemon: ['garchomp'], dataVersion });
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('fallback');
      expect(res.body.notice).toBe(FALLBACK_NOTICE);
      expect(res.body.team).toHaveLength(6);
      expect(res.body.tactics).toBeUndefined();
      expect(t.events[0]).toMatchObject({ outcome: 'fallback', gemini: reason });
      await t.call({ pokemon: ['garchomp'], dataVersion });
      expect(t.events[1].outcome).toBe('fallback');
    });
  }

  it('falls back and logs the failed rules when the AI answer breaks a rule (FR-05-05)', async () => {
    const { answer } = validAnswer(['garchomp']);
    (answer.team[3] as { role: string }).role = 'tank';
    const t = setup({ reply: ok(answer) });
    const res = await t.call({ pokemon: ['garchomp'], dataVersion });
    expect(res.body.status).toBe('fallback');
    expect(t.events[0]).toMatchObject({ outcome: 'fallback', gemini: 'ok', failedRules: ['V-08'] });
  });

  it('rejects bad input with 400 and an old data version with 409 (FR-02-01, FR-02-06)', async () => {
    const t = setup();
    for (const body of ['not json', { pokemon: [], dataVersion }, { pokemon: ['a', 'b', 'c'], dataVersion }, { pokemon: ['missingno'], dataVersion }, { pokemon: ['garchomp', 'garchomp'], dataVersion }, { pokemon: ['garchomp', 'garchompmegaz'], dataVersion }, { pokemon: ['garchomp'] }]) {
      expect((await t.call(body)).status).toBe(400);
    }
    const old = await t.call({ pokemon: ['garchomp'], dataVersion: 'M-C.M7.old' });
    expect(old.status).toBe(409);
    expect(old.body).toMatchObject({ error: 'data_version_mismatch', dataVersion });
    expect(t.fetchImpl).not.toHaveBeenCalled();
  });

  it('limits a client to 5 requests a minute and 50 a day with retryAfter (FR-02-03, EX-08)', async () => {
    const t = setup({ key: undefined });
    for (let i = 0; i < 5; i += 1) expect((await t.call({ pokemon: ['garchomp'], dataVersion })).status).toBe(200);
    const limited = await t.call({ pokemon: ['garchomp'], dataVersion });
    expect(limited.status).toBe(429);
    expect(limited.body.retryAfter).toBe(60);
    expect(limited.headers.get('retry-after')).toBe('60');
    expect((await t.call({ pokemon: ['garchomp'], dataVersion }, '198.51.100.1')).status).toBe(200);

    for (let minute = 1; minute < 10; minute += 1) {
      t.advance(60_000);
      for (let i = 0; i < 5; i += 1) await t.call({ pokemon: ['garchomp'], dataVersion });
    }
    t.advance(60_000);
    const daily = await t.call({ pokemon: ['garchomp'], dataVersion });
    expect(daily.status).toBe(429);
    // 03:10 UTC is 12:10 KST, so the day resets in 11 h 50 min.
    expect(daily.body.retryAfter).toBe(11 * 3600 + 50 * 60);
  });

  it('uses a single KV write per request for rate limiting and falls back to isolate memory on KV errors (R4-P4-2)', async () => {
    const { answer } = validAnswer(['garchomp']);
    const t = setup({ key: undefined });
    const putSpy = vi.spyOn(t.kv, 'put');
    expect((await t.call({ pokemon: ['garchomp'], dataVersion })).status).toBe(200);
    expect(putSpy).toHaveBeenCalledTimes(1);

    const tFail = setup({ reply: ok(answer) });
    tFail.kv.get = async () => { throw new Error('KV get failed'); };
    tFail.kv.put = async () => { throw new Error('KV put limit exceeded'); };
    for (let i = 0; i < 5; i += 1) {
      const res = await tFail.call({ pokemon: ['garchomp'], dataVersion });
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('ai');
    }
    expect(tFail.events[0].kvFallback).toBe(true);
    // 6th request in the same minute is still rate-limited by isolate fallback memory.
    const limited = await tFail.call({ pokemon: ['garchomp'], dataVersion });
    expect(limited.status).toBe(429);
    expect(tFail.events[5].kvFallback).toBe(true);
  });

  it('notifies Discord webhook after 5 consecutive Gemini failures without breaking fallback responses (FR-13-02)', async () => {
    const webhookUrl = 'https://discord.test/api/webhooks/1/tok';
    const webhookCalls: string[] = [];
    const t = setup({
      env: { DISCORD_WEBHOOK_URL: webhookUrl },
      reply: (_init, url) => {
        if (url === webhookUrl) {
          webhookCalls.push(url);
          return new Response(null, { status: 204 });
        }
        return new Response('{}', { status: 500 });
      },
    });
    for (let i = 0; i < 5; i += 1) {
      const res = await t.call({ pokemon: ['garchomp'], dataVersion }, `203.0.113.${i + 1}`);
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('fallback');
    }
    expect(webhookCalls).toEqual([webhookUrl]);
  });

  it('logs no IP address or key (FR-13-03)', async () => {
    const t = setup({ key: undefined });
    await t.call({ pokemon: ['garchomp'], dataVersion }, '203.0.113.99');
    const logged = JSON.stringify(t.events);
    expect(logged).not.toContain('203.0.113.99');
    expect(logged).not.toContain(KEY);
    expect(t.events[0].inputs).toEqual(['garchomp']);
  });

  it('answers other methods with 405', async () => {
    const response = await onRequest({ request: new Request('https://example.test/api/recommend'), env: {} });
    expect(response.status).toBe(405);
  });
});
