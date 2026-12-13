// RecommendHandler (SW-04 그림 2-8·2-15): input → rate limit → cache → candidates → Gemini → validation → response.
import { FALLBACK_NOTICE, type Recommendation, type RecommendError, type TeamMember } from '../../lib/core/recommendation';
import { cacheKey, readCache, writeCache } from './cache';
import { scoreCandidates, type Candidate } from './candidates';
import { loadSnapshot, type Snapshot } from './data';
import { buildFallback } from './fallback';
import { callGemini, type GeminiResult } from './gemini';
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
  // KV errors (for example the free plan's daily write limit) must not break recommendations: let the request through.
  const rate = await checkRateLimit(kv, await clientKey(ip, env.RATE_LIMIT_SALT ?? 'pokemon-helper'), now()).catch(
    () => ({ allowed: true }) as const,
  );
  if (!rate.allowed) {
    finish({ outcome: 'rate_limited', inputs: inputIds });
    return json(
      { error: 'rate_limited', message: `요청이 많아요. ${rate.retryAfter}초 뒤에 다시 시도해 주세요.`, retryAfter: rate.retryAfter },
      429,
      { 'retry-after': String(rate.retryAfter) },
    );
  }

  const key = cacheKey(input.ids, snapshot.version.dataVersion);
  if (!input.request.retry) {
    const cached = await readCache(kv, key).catch(() => null);
    if (cached) {
      finish({ outcome: 'cache_hit', inputs: inputIds });
      return json(reorder(cached, inputIds), 200);
    }
  }

  try {
    const candidates = scoreCandidates(inputIds, snapshot, snapshot.scoring);
    const prompt = buildPrompt(inputIds, candidates, snapshot);
    const gemini: GeminiResult = await callGemini(prompt, {
      apiKey: env.GEMINI_API_KEY,
      model: env.GEMINI_MODEL,
      fetchImpl: deps.fetchImpl,
      timeoutMs: deps.geminiTimeoutMs,
    });
    if (!gemini.ok) {
      finish({ outcome: 'fallback', inputs: inputIds, gemini: gemini.reason });
      return json(withSparseNotice(fromFallback(inputIds, candidates, snapshot), candidates), 200);
    }
    const checked = validateAnswer(gemini.text, inputIds, candidates, snapshot);
    if (!checked.ok) {
      finish({ outcome: 'fallback', inputs: inputIds, gemini: 'ok', failedRules: checked.failed });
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
      finish({ outcome: 'fallback', inputs: inputIds, gemini: 'ok', failedRules: ['V-01'] });
      return json(withSparseNotice(fromFallback(inputIds, candidates, snapshot), candidates), 200);
    }
    await writeCache(kv, key, result).catch(() => undefined);
    finish({ outcome: 'ai', inputs: inputIds, gemini: 'ok', failedRules: checked.failed, removedSentences: answer.removed });
    return json(result, 200);
  } catch {
    finish({ outcome: 'error', inputs: inputIds });
    return json({ error: 'internal', message: '추천을 만들지 못했어요. 잠시 뒤에 다시 시도해 주세요.' }, 500);
  }
}

/** The cache key ignores input order; put the inputs back in the order this request sent them. */
function reorder(result: Recommendation, inputIds: string[]): Recommendation {
  const inputs = inputIds.map((id) => result.team.find((m) => m.id === id)).filter((m): m is TeamMember => Boolean(m));
  return { ...result, team: [...inputs, ...result.team.filter((m) => !m.isInput)] };
}
