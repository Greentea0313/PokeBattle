// AlertNotifier (FR-13-02, IF-07, UC-13): notify Discord webhook after 5 consecutive Gemini failures within 5 min (30 min cooldown).
import type { GeminiFailure } from './gemini';
import type { KvStore } from './kv';

export const ALERT_WINDOW_MS = 5 * 60 * 1000;
export const ALERT_THRESHOLD = 5;
export const ALERT_COOLDOWN_MS = 30 * 60 * 1000;
export const ALERT_STATE_KEY = 'ops:gemini-alert';
export const ALERT_TIMEOUT_MS = 3000;
const ALERT_STATE_TTL_SECONDS = 3600;

interface AlertState {
  failures: number[];
  lastAlertAt: number;
}

export interface AlertOptions {
  webhookUrl?: string;
  nowMs: number;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

function parseState(raw: string | null): AlertState {
  if (!raw) return { failures: [], lastAlertAt: 0 };
  try {
    const parsed = JSON.parse(raw) as Partial<AlertState>;
    return {
      failures: Array.isArray(parsed.failures) ? parsed.failures.filter((v): v is number => typeof v === 'number') : [],
      lastAlertAt: typeof parsed.lastAlertAt === 'number' ? parsed.lastAlertAt : 0,
    };
  } catch {
    return { failures: [], lastAlertAt: 0 };
  }
}

async function sendDiscordWebhook(webhookUrl: string, reason: GeminiFailure, options: AlertOptions): Promise<boolean> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? ALERT_TIMEOUT_MS);
  try {
    const response = await fetchImpl(webhookUrl, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        content: `[포켓몬 배틀 도우미] 5분 내 Gemini 호출이 ${ALERT_THRESHOLD}회 연속 실패했어요. (최근 사유: ${reason})`,
      }),
      signal: controller.signal,
    });
    return response.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Tracks consecutive Gemini failures in KV and posts a short Discord webhook alert on threshold.
 * Zero KV operations when no webhook is configured; zero KV writes on healthy successes.
 * Never throws so alert or KV failures cannot break recommendation handling (UC-13).
 */
export async function recordGeminiOutcome(
  kv: KvStore,
  outcome: { ok: true } | { ok: false; reason: GeminiFailure },
  options: AlertOptions,
): Promise<{ notified: boolean }> {
  if (!options.webhookUrl) return { notified: false };
  try {
    const state = parseState(await kv.get(ALERT_STATE_KEY));
    if (outcome.ok) {
      if (state.failures.length > 0) {
        await kv.put(ALERT_STATE_KEY, JSON.stringify({ failures: [], lastAlertAt: state.lastAlertAt }), {
          expirationTtl: ALERT_STATE_TTL_SECONDS,
        });
      }
      return { notified: false };
    }

    const recent = state.failures.filter((at) => at <= options.nowMs && options.nowMs - at <= ALERT_WINDOW_MS);
    recent.push(options.nowMs);
    const readyToAlert = recent.length >= ALERT_THRESHOLD && options.nowMs - state.lastAlertAt >= ALERT_COOLDOWN_MS;

    if (readyToAlert) {
      const notified = await sendDiscordWebhook(options.webhookUrl, outcome.reason, options);
      const next: AlertState = notified
        ? { failures: [], lastAlertAt: options.nowMs }
        : { failures: recent.slice(-ALERT_THRESHOLD), lastAlertAt: state.lastAlertAt };
      await kv.put(ALERT_STATE_KEY, JSON.stringify(next), { expirationTtl: ALERT_STATE_TTL_SECONDS });
      return { notified };
    }

    await kv.put(
      ALERT_STATE_KEY,
      JSON.stringify({ failures: recent.slice(-ALERT_THRESHOLD), lastAlertAt: state.lastAlertAt }),
      { expirationTtl: ALERT_STATE_TTL_SECONDS },
    );
    return { notified: false };
  } catch {
    return { notified: false };
  }
}
