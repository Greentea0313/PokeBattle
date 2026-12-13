// RecommendHandler (SW-04 그림 2-8·2-15): input → rate limit → cache → candidates → Gemini → validation → response.
import { FALLBACK_NOTICE, type Recommendation, type RecommendError, type TeamMember } from '../../lib/core/recommendation';
import { recordGeminiOutcome } from './alert';
import { cacheKey, readCache, writeCache } from './cache';
import { scoreCandidates, type Candidate } from './candidates';
import { loadSnapshot, type Snapshot } from './data';
import { buildFallback } from './fallback';
import { callGemini, parseGeminiTuning, type GeminiResult } from './gemini';
import { checkInput } from './input';
import { MemoryKv, type KvStore } from './kv';
import { consoleSink, type OpsEvent, type OpsSink } from './ops';
import { buildPrompt } from './prompt';
import { checkRateLimit, clientKey } from './rateLimit';
import { setAbility, setItem } from './sets';
import { validateAnswer } from './validator';

export interface RecommendEnv {
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
  /** Optional override for output token cap (default 4096, AR2-P3-1). */
  GEMINI_MAX_OUTPUT_TOKENS?: string;
  /** Optional override for thinkingBudget (default '0', or 'off' to omit thinkingConfig, AR2-P3-1). */
  GEMINI_THINKING_BUDGET?: string;
  /** Secret Discord webhook URL for consecutive Gemini failure alerts (FR-13-02). */
  DISCORD_WEBHOOK_URL?: string;
  /** Salt for hashing client addresses in the rate limiter. */
  RATE_LIMIT_SALT?: string;
  /** Workers KV binding for the rate limiter and the response cache. */
  RECOMMEND_KV?: KvStore;
}

export interface RecommendDeps {
  snapshot?: Snapshot;
  fetchImpl?: typeof fetch;
  now?: () => number;
  log?: OpsSink;
  geminiTimeoutMs?: number;
  /** Optional isolate fallback KV for tests when RECOMMEND_KV errors. */
  fallbackKv?: KvStore;
  /** Cloudflare Pages waitUntil hook for non-blocking webhook alerts. */
  waitUntil?: (promise: Promise<unknown>) => void;
}

export const MAX_RESPONSE_BYTES = 20 * 1024;
export const SPARSE_NOTICE = '고른 포켓몬은 상위권 팀 데이터가 적어서, 함께 자주 쓰이는 포켓몬 순위로 계산했어요.';

// Without a KV binding (local preview) each isolate keeps its own counters and cache.
const isolateKv = new MemoryKv();

function json(body: Recommendation | RecommendError, status: number, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...extra },
  });
}

function fromFallback(inputIds: string[], candidates: Candidate[], snapshot: Snapshot): Recommendation {
  const { team, summary } = buildFallback(inputIds, candidates, snapshot);
  return { status: 'fallback', dataVersion: snapshot.version.dataVersion, team, summary, notice: FALLBACK_NOTICE };
}

function withSparseNotice(result: Recommendation, candidates: Candidate[]): Recommendation {
  if (!candidates.some((c) => c.sparse)) return result;
  return { ...result, notice: result.notice ? `${result.notice} ${SPARSE_NOTICE}` : SPARSE_NOTICE };
}

export async function handleRecommend(request: Request, env: RecommendEnv, deps: RecommendDeps = {}): Promise<Response> {
  const now = deps.now ?? Date.now;
  const started = now();
  const log = deps.log ?? consoleSink;
  const finish = (event: Omit<OpsEvent, 'event' | 'ms'>) => log({ event: 'recommend', ...event, ms: now() - started });
  const snapshot = deps.snapshot ?? loadSnapshot();
  const kv = env.RECOMMEND_KV ?? isolateKv;

  const input = checkInput(await request.text(), snapshot);
  if (!input.ok) {
    finish({ outcome: input.status === 409 ? 'version_mismatch' : 'bad_request' });
    const error = input.status === 409 ? 'data_version_mismatch' : 'bad_request';
    return json({ error, message: input.message, dataVersion: snapshot.version.dataVersion }, input.status);
  }
  const inputIds = input.request.pokemon;

  const ip = request.headers.get('cf-connecting-ip') ?? 'local';
  const client = await clientKey(ip, env.RATE_LIMIT_SALT ?? 'pokemon-helper');
  let kvFallback = false;
  // KV errors (for example the free plan's daily write limit) fall back to per-isolate memory so recommendations keep working (R4-P4-2).
  const rate = await checkRateLimit(kv, client, now()).catch(async () => {
    kvFallback = true;
    return checkRateLimit(deps.fallbackKv ?? isolateKv, client, now());
  });
  if (!rate.allowed) {
    finish({ outcome: 'rate_limited', inputs: inputIds, ...(kvFallback ? { kvFallback: true } : {}) });
    return json(
      { error: 'rate_limited', message: `요청이 많아요. ${rate.retryAfter}초 뒤에 다시 시도해 주세요.`, retryAfter: rate.retryAfter },
      429,
      { 'retry-after': String(rate.retryAfter) },
    );
  }

  const key = cacheKey(input.ids, snapshot.version.dataVersion);
  if (!input.request.retry) {
    const cached = await readCache(kv, key).catch(() => {
      kvFallback = true;
      return null;
    });
    if (cached) {
      finish({ outcome: 'cache_hit', inputs: inputIds, ...(kvFallback ? { kvFallback: true } : {}) });
      return json(reorder(cached, inputIds), 200);
    }
  }

  try {
    const candidates = scoreCandidates(inputIds, snapshot, snapshot.scoring);
    const prompt = buildPrompt(inputIds, candidates, snapshot);
    const tuning = parseGeminiTuning(env);
    const gemini: GeminiResult = await callGemini(prompt, {
      apiKey: env.GEMINI_API_KEY,
      model: env.GEMINI_MODEL,
      fetchImpl: deps.fetchImpl,
      timeoutMs: deps.geminiTimeoutMs,
      ...tuning,
    });
    const alertPromise = recordGeminiOutcome(kv, gemini.ok ? { ok: true } : { ok: false, reason: gemini.reason }, {
      webhookUrl: env.DISCORD_WEBHOOK_URL,
      nowMs: now(),
      fetchImpl: deps.fetchImpl,
    });
    if (deps.waitUntil) deps.waitUntil(alertPromise);
    else await alertPromise;

    if (!gemini.ok) {
      finish({ outcome: 'fallback', inputs: inputIds, gemini: gemini.reason, ...(kvFallback ? { kvFallback: true } : {}) });
      return json(withSparseNotice(fromFallback(inputIds, candidates, snapshot), candidates), 200);
    }
    const checked = validateAnswer(gemini.text, inputIds, candidates, snapshot);
    if (!checked.ok) {
      finish({ outcome: 'fallback', inputs: inputIds, gemini: 'ok', failedRules: checked.failed, ...(kvFallback ? { kvFallback: true } : {}) });
      return json(withSparseNotice(fromFallback(inputIds, candidates, snapshot), candidates), 200);
    }
    const { answer } = checked;
    const byId = new Map(candidates.map((c) => [c.id, c]));
    const team: TeamMember[] = answer.team.map((member) => {
      const candidate = byId.get(member.id);
      return {
        id: member.id,
        isInput: inputIds.includes(member.id),
        role: member.role,
        reason: member.reason,
        setRank: answer.setRanks.get(member.id) ?? null,
        ability: setAbility(member.id, answer.setRanks.get(member.id) ?? null, snapshot),
        item: setItem(member.id, answer.setRanks.get(member.id) ?? null, snapshot),
        ...(candidate ? { evidence: { coOccurrence: candidate.coOccurrence, covers: candidate.covers, sparse: candidate.sparse } } : {}),
      };
    });
    const result = withSparseNotice(
      { status: 'ai', dataVersion: snapshot.version.dataVersion, team, summary: answer.summary, tactics: answer.tactics },
      candidates,
    );
    if (new TextEncoder().encode(JSON.stringify(result)).length > MAX_RESPONSE_BYTES) {
      finish({ outcome: 'fallback', inputs: inputIds, gemini: 'ok', failedRules: ['V-01'], ...(kvFallback ? { kvFallback: true } : {}) });
      return json(withSparseNotice(fromFallback(inputIds, candidates, snapshot), candidates), 200);
    }
    await writeCache(kv, key, result).catch(() => {
      kvFallback = true;
    });
    finish({
      outcome: 'ai',
      inputs: inputIds,
      gemini: 'ok',
      failedRules: checked.failed,
      removedSentences: answer.removed,
      ...(kvFallback ? { kvFallback: true } : {}),
    });
    return json(result, 200);
  } catch {
    finish({ outcome: 'error', inputs: inputIds, ...(kvFallback ? { kvFallback: true } : {}) });
    return json({ error: 'internal', message: '추천을 만들지 못했어요. 잠시 뒤에 다시 시도해 주세요.' }, 500);
  }
}

/** The cache key ignores input order; put the inputs back in the order this request sent them. */
function reorder(result: Recommendation, inputIds: string[]): Recommendation {
  const inputs = inputIds.map((id) => result.team.find((m) => m.id === id)).filter((m): m is TeamMember => Boolean(m));
  return { ...result, team: [...inputs, ...result.team.filter((m) => !m.isInput)] };
}
