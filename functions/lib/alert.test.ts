import { describe, expect, it, vi } from 'vitest';
import { ALERT_COOLDOWN_MS, ALERT_WINDOW_MS, recordGeminiOutcome } from './alert';
import { MemoryKv } from './kv';

const WEBHOOK = 'https://discord.test/api/webhooks/1/secret';

describe('AlertNotifier (FR-13-02, IF-07)', () => {
  it('does zero KV operations when no webhook URL is configured', async () => {
    const kv = new MemoryKv();
    const getSpy = vi.spyOn(kv, 'get');
    const putSpy = vi.spyOn(kv, 'put');
    const res = await recordGeminiOutcome(kv, { ok: false, reason: 'server_error' }, { nowMs: 1_000_000 });
    expect(res.notified).toBe(false);
    expect(getSpy).not.toHaveBeenCalled();
    expect(putSpy).not.toHaveBeenCalled();
  });

  it('sends a Discord alert on the 5th consecutive failure within 5 minutes and respects the 30-minute cooldown', async () => {
    let clock = Date.UTC(2026, 11, 13, 12, 0, 0);
    const kv = new MemoryKv(() => clock);
    const fetchImpl = vi.fn(async () => new Response(null, { status: 204 }));

    for (let i = 0; i < 4; i += 1) {
      clock += 10_000;
      const res = await recordGeminiOutcome(kv, { ok: false, reason: 'server_error' }, { webhookUrl: WEBHOOK, nowMs: clock, fetchImpl: fetchImpl as unknown as typeof fetch });
      expect(res.notified).toBe(false);
    }
    expect(fetchImpl).not.toHaveBeenCalled();

    clock += 10_000;
    const fifth = await recordGeminiOutcome(kv, { ok: false, reason: 'timeout' }, { webhookUrl: WEBHOOK, nowMs: clock, fetchImpl: fetchImpl as unknown as typeof fetch });
    expect(fifth.notified).toBe(true);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(String(init.body)).toContain('5회 연속 실패');
    expect(String(init.body)).toContain('timeout');

    // Another 5 failures inside the 30-minute cooldown must not re-alert.
    clock += 60_000;
    for (let i = 0; i < 5; i += 1) {
      clock += 5_000;
      const res = await recordGeminiOutcome(kv, { ok: false, reason: 'server_error' }, { webhookUrl: WEBHOOK, nowMs: clock, fetchImpl: fetchImpl as unknown as typeof fetch });
      expect(res.notified).toBe(false);
    }
    expect(fetchImpl).toHaveBeenCalledTimes(1);

    // After 30 minutes, 5 fresh failures alert again.
    clock += ALERT_COOLDOWN_MS;
    for (let i = 0; i < 4; i += 1) {
      clock += 5_000;
      await recordGeminiOutcome(kv, { ok: false, reason: 'rate_limited' }, { webhookUrl: WEBHOOK, nowMs: clock, fetchImpl: fetchImpl as unknown as typeof fetch });
    }
    clock += 5_000;
    const again = await recordGeminiOutcome(kv, { ok: false, reason: 'rate_limited' }, { webhookUrl: WEBHOOK, nowMs: clock, fetchImpl: fetchImpl as unknown as typeof fetch });
    expect(again.notified).toBe(true);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it('resets streak on success without writing KV on healthy steady-state successes', async () => {
    let clock = Date.UTC(2026, 11, 13, 12, 0, 0);
    const kv = new MemoryKv(() => clock);
    const putSpy = vi.spyOn(kv, 'put');
    const fetchImpl = vi.fn(async () => new Response(null, { status: 204 }));

    // Healthy success with no prior streak → 0 writes.
    await recordGeminiOutcome(kv, { ok: true }, { webhookUrl: WEBHOOK, nowMs: clock, fetchImpl: fetchImpl as unknown as typeof fetch });
    expect(putSpy).not.toHaveBeenCalled();

    // 3 failures, then 1 success resets streak, so 4 more failures do not alert.
    for (let i = 0; i < 3; i += 1) {
      clock += 5_000;
      await recordGeminiOutcome(kv, { ok: false, reason: 'server_error' }, { webhookUrl: WEBHOOK, nowMs: clock, fetchImpl: fetchImpl as unknown as typeof fetch });
    }
    clock += 5_000;
    await recordGeminiOutcome(kv, { ok: true }, { webhookUrl: WEBHOOK, nowMs: clock, fetchImpl: fetchImpl as unknown as typeof fetch });
    for (let i = 0; i < 4; i += 1) {
      clock += 5_000;
      const res = await recordGeminiOutcome(kv, { ok: false, reason: 'server_error' }, { webhookUrl: WEBHOOK, nowMs: clock, fetchImpl: fetchImpl as unknown as typeof fetch });
      expect(res.notified).toBe(false);
    }
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('ignores failures older than 5 minutes and never throws when webhook or KV fails', async () => {
    let clock = Date.UTC(2026, 11, 13, 12, 0, 0);
    const kv = new MemoryKv(() => clock);
    const fetchImpl = vi.fn(async () => {
      throw new Error('discord down');
    });

    for (let i = 0; i < 4; i += 1) {
      clock += 1_000;
      await recordGeminiOutcome(kv, { ok: false, reason: 'server_error' }, { webhookUrl: WEBHOOK, nowMs: clock, fetchImpl: fetchImpl as unknown as typeof fetch });
    }
    // Jump past 5-minute window: old 4 failures expire.
    clock += ALERT_WINDOW_MS + 10_000;
    const expired = await recordGeminiOutcome(kv, { ok: false, reason: 'server_error' }, { webhookUrl: WEBHOOK, nowMs: clock, fetchImpl: fetchImpl as unknown as typeof fetch });
    expect(expired.notified).toBe(false);
    expect(fetchImpl).not.toHaveBeenCalled();

    // 4 more failures trigger webhook attempt; network error is swallowed cleanly.
    for (let i = 0; i < 4; i += 1) {
      clock += 1_000;
      await recordGeminiOutcome(kv, { ok: false, reason: 'server_error' }, { webhookUrl: WEBHOOK, nowMs: clock, fetchImpl: fetchImpl as unknown as typeof fetch });
    }
    expect(fetchImpl).toHaveBeenCalledTimes(1);

    kv.get = async () => {
      throw new Error('kv down');
    };
    const kvErr = await recordGeminiOutcome(kv, { ok: false, reason: 'server_error' }, { webhookUrl: WEBHOOK, nowMs: clock + 1_000, fetchImpl: fetchImpl as unknown as typeof fetch });
    expect(kvErr.notified).toBe(false);
  });
});
