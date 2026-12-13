// R6: representative inputs through the whole recommend flow (AT-02~05, HR-03, PR-01).
import { describe, expect, it } from 'vitest';
import { scoreCandidates } from '@/functions/lib/candidates';
import { loadSnapshot } from '@/functions/lib/data';
import { MemoryKv } from '@/functions/lib/kv';
import { handleRecommend, MAX_RESPONSE_BYTES } from '@/functions/lib/recommend';
import { geminiBody, validAnswer } from '@/functions/lib/testing';
import { validateAnswer } from '@/functions/lib/validator';
import type { Recommendation } from '@/lib/core/recommendation';

const snapshot = loadSnapshot();
const dataVersion = snapshot.version.dataVersion;
const byUsage = [...snapshot.pokemon].sort((a, b) => a.usageRank - b.usageRank);

/** 30 inputs: top singles, megas, regional or gendered forms, thin-data Pokémon and pairs. */
function representativeInputs(): string[][] {
  const singles = byUsage.filter((p) => !p.mega).slice(0, 10).map((p) => [p.id]);
  const megas = byUsage.filter((p) => p.mega).slice(0, 5).map((p) => [p.id]);
  const forms = byUsage.filter((p) => !p.mega && p.nameKo.includes('(')).slice(0, 5).map((p) => [p.id]);
  const thin = byUsage.filter((p) => (snapshot.cooccurrence.weight[p.id] ?? 0) === 0).slice(-3).map((p) => [p.id]);
  const top = byUsage.filter((p) => !p.mega).slice(0, 14);
  const pairs: string[][] = [];
  for (let i = 0; pairs.length < 7; i += 2) pairs.push([top[i].id, top[i + 1].id]);
  return [...singles, ...megas, ...forms, ...thin, ...pairs];
}

async function run(ids: string[], fetchImpl?: typeof fetch): Promise<{ result: Recommendation; bytes: number; ms: number }> {
  const request = new Request('https://example.test/api/recommend', { method: 'POST', body: JSON.stringify({ pokemon: ids, dataVersion }) });
  const started = performance.now();
  const response = await handleRecommend(request, { GEMINI_API_KEY: fetchImpl ? 'test' : undefined, RECOMMEND_KV: new MemoryKv() }, { snapshot, fetchImpl, log: () => {} });
  const text = await response.text();
  expect(response.status).toBe(200);
  return { result: JSON.parse(text), bytes: new TextEncoder().encode(text).length, ms: performance.now() - started };
}

describe('representative inputs (R6)', () => {
  const inputs = representativeInputs();

  it('covers 30 distinct inputs', () => {
    expect(inputs).toHaveLength(30);
    expect(new Set(inputs.map((ids) => ids.join('+'))).size).toBe(30);
  });

  it('fallback teams keep every rule, stay under 20 KB and answer within 1 s', async () => {
    for (const ids of inputs) {
      const { result, bytes, ms } = await run(ids);
      expect(result.status).toBe('fallback');
      expect(result.team.map((m) => m.id).slice(0, ids.length)).toEqual(ids);
      const candidates = scoreCandidates(ids, snapshot, snapshot.scoring);
      const answer = { team: result.team.map(({ id, role, reason }) => ({ id, role, reason })), summary: result.summary, tactics: { threats: [], leads: [] } };
      const check = validateAnswer(JSON.stringify(answer), ids, candidates, snapshot);
      expect(check.ok, `${ids.join('+')}: ${check.failed.join(',')}`).toBe(true);
      expect(bytes).toBeLessThan(MAX_RESPONSE_BYTES);
      expect(ms).toBeLessThan(1000);
    }
  });

  it('valid AI answers pass through with ai status for every input', async () => {
    for (const ids of inputs) {
      const { answer } = validAnswer(ids, snapshot);
      const fetchImpl = (async () => new Response(geminiBody(answer))) as unknown as typeof fetch;
      const { result, bytes } = await run(ids, fetchImpl);
      expect(result.status, ids.join('+')).toBe('ai');
      expect(result.team).toHaveLength(6);
      expect(new Set(result.team.map((m) => snapshot.byId.get(m.id)!.dex)).size).toBe(6);
      expect(bytes).toBeLessThan(MAX_RESPONSE_BYTES);
    }
  });
});
