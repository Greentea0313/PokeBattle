import { describe, expect, it } from 'vitest';
import { loadSnapshot, type Snapshot } from './data';
import { buildFallback } from './fallback';
import { scoreCandidates } from './candidates';
import { validAnswer } from './testing';
import { mentionedNames, validateAnswer } from './validator';

const snapshot = loadSnapshot();
const inputs = ['garchomp', 'primarina'];
const base = () => structuredClone(validAnswer(inputs, snapshot));

describe('ResponseValidator V-01~V-08 (AT-04)', () => {
  it('accepts a valid answer and assigns sets with the inputs first', () => {
    const { answer, candidates } = base();
    const result = validateAnswer(JSON.stringify(answer), inputs, candidates, snapshot);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.failed).toEqual([]);
    expect(result.answer.team.map((m) => m.id).slice(0, 2)).toEqual(inputs);
    expect(result.answer.setRanks.get('garchomp')).toBe(1);
    expect(result.answer.team[0].reason).not.toContain('「');
  });

  const reject = (mutate: (a: ReturnType<typeof base>['answer']) => unknown, rule: string, ids = inputs) => {
    const { answer, candidates } = base();
    const raw = mutate(answer) ?? answer;
    const result = validateAnswer(typeof raw === 'string' ? raw : JSON.stringify(raw), ids, candidates, snapshot);
    expect(result.ok).toBe(false);
    expect(result.failed).toContain(rule);
  };

  it('V-01 rejects broken JSON, missing fields and over-long text', () => {
    reject(() => '{"team": [', 'V-01');
    reject((a) => ({ ...a, summary: undefined }), 'V-01');
    reject((a) => { a.team[2].reason = '가'.repeat(151); }, 'V-01');
    reject((a) => { a.tactics.leads = ['a', 'b', 'c']; }, 'V-01');
  });

  it('V-02 rejects a Pokémon outside the candidates', () => {
    const { candidates } = base();
    const outside = snapshot.pokemon.find((p) => !candidates.some((c) => c.id === p.id) && !inputs.includes(p.id) && p.dex !== 445 && p.dex !== 730)!;
    reject((a) => { a.team[5].id = outside.id; }, 'V-02');
  });

  it('V-03 rejects duplicates, a missing input and two forms of one species', () => {
    reject((a) => { a.team[5].id = a.team[4].id; }, 'V-03');
    reject((a) => { a.team[0].id = a.team[5].id; }, 'V-03');
    const { candidates } = base();
    const sameSpecies = candidates.find((c) => snapshot.byId.get(c.id)!.dex === snapshot.byId.get('garchompmegaz')!.dex);
    reject((a) => { a.team[5].id = sameSpecies?.id ?? 'garchompmegaz'; }, sameSpecies ? 'V-03' : 'V-02');
  });

  it('V-04 rejects a team that is not exactly six', () => {
    reject((a) => { a.team.pop(); }, 'V-04');
  });

  it('V-05 rejects an id outside regulation M-C', () => {
    reject((a) => { a.team[5].id = 'missingno'; }, 'V-05');
  });

  it('V-06 rejects held-item clashes that no lower-ranked set can solve', () => {
    const { answer, candidates } = base();
    const [x, y] = [answer.team[2].id, answer.team[3].id];
    const sets: Record<string, Snapshot['sets'][string]> = { ...snapshot.sets };
    const clash: Snapshot = { ...snapshot, sets };
    const item = snapshot.sets[x].sets[0].item;
    sets[y] = { ...snapshot.sets[y], sets: snapshot.sets[y].sets.map((s) => ({ ...s, item })) };
    sets[x] = { ...snapshot.sets[x], sets: snapshot.sets[x].sets.map((s) => ({ ...s, item })) };
    const result = validateAnswer(JSON.stringify(answer), inputs, candidates, clash);
    expect(result).toEqual({ ok: false, failed: ['V-06'] });
  });

  it('V-07 removes sentences with invented or foreign names, and rejects when a reason empties', () => {
    const { answer, candidates } = base();
    answer.team[2].reason = `${answer.team[2].reason} 「하이퍼블레이드」를 써요.`;
    const result = validateAnswer(JSON.stringify(answer), inputs, candidates, snapshot);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.failed).toEqual(['V-07']);
      expect(result.answer.team[2].reason).not.toContain('하이퍼블레이드');
      expect(result.answer.removed).toBe(1);
    }
    // A move the member does not carry: Garchomp's reason mentions 「문포스」.
    reject((a) => { a.team[0].reason = '「문포스」로 공격해요.'; }, 'V-07');
  });

  it('V-07 catches long unmarked names but not everyday short words', () => {
    expect(mentionedNames('상대의 방어를 위협해요.', snapshot)).toEqual([]);
    expect(mentionedNames('구애스카프로 빠르게 움직여요.', snapshot)).toEqual(['Choice Scarf']);
    expect(mentionedNames('「지진」과 「Stealth Rock」을 써요.', snapshot)).toEqual(['Earthquake', 'Stealth Rock']);
    expect(mentionedNames('한카리아스가 먼저 나가요.', snapshot)).toEqual([]);
  });

  it('V-08 rejects an unknown role and a mega without its stone', () => {
    reject((a) => { (a.team[1] as { role: string }).role = 'tank'; }, 'V-08');
    const mega = snapshot.pokemon.find((p) => p.mega && snapshot.sets[p.id]?.sets.length)!;
    const noStone: Snapshot = { ...snapshot, sets: { ...snapshot.sets, [mega.id]: { ...snapshot.sets[mega.id], sets: snapshot.sets[mega.id].sets.map((s) => ({ ...s, item: { name: 'Leftovers', ko: '먹다남은음식', pct: 1 } })) } } };
    const candidates = scoreCandidates([mega.id], noStone, noStone.scoring);
    const team = [mega.id, ...candidates.slice(0, 5).map((c) => c.id)];
    const answer = { ...base().answer, team: team.map((id) => ({ id, role: 'ace', reason: '좋은 포켓몬이에요.' })) };
    const result = validateAnswer(JSON.stringify(answer), [mega.id], candidates, noStone);
    expect(result.ok).toBe(false);
    expect(result.failed).toContain('V-08');
  });
});

describe('FallbackBuilder (FR-05-03, FR-05-06)', () => {
  const asAnswer = (team: { id: string; role: string; reason: string }[], summary: string) =>
    JSON.stringify({ team: team.map(({ id, role, reason }) => ({ id, role, reason })), summary, tactics: { threats: [], leads: [] } });

  it('builds a team that passes V-02~V-06 and V-08 for every single input', () => {
    for (const entry of snapshot.pokemon) {
      const ids = [entry.id];
      const candidates = scoreCandidates(ids, snapshot, snapshot.scoring);
      const { team, summary } = buildFallback(ids, candidates, snapshot);
      const result = validateAnswer(asAnswer(team, summary), ids, candidates, snapshot);
      expect(result.ok, `${entry.id}: ${result.failed.join(',')}`).toBe(true);
      expect(result.failed).toEqual([]);
    }
  });

  it('passes for pairs of top Pokémon and avoids repeated roles when it can', () => {
    const top = snapshot.pokemon.filter((p) => !p.mega).slice(0, 12);
    for (let i = 0; i < top.length; i += 1) {
      for (let j = i + 1; j < top.length; j += 3) {
        if (top[i].dex === top[j].dex) continue;
        const ids = [top[i].id, top[j].id];
        const candidates = scoreCandidates(ids, snapshot, snapshot.scoring);
        const { team, summary } = buildFallback(ids, candidates, snapshot);
        expect(validateAnswer(asAnswer(team, summary), ids, candidates, snapshot).ok).toBe(true);
        expect(team).toHaveLength(6);
      }
    }
    const { team } = buildFallback(['garchomp'], scoreCandidates(['garchomp'], snapshot, snapshot.scoring), snapshot);
    expect(new Set(team.map((m) => m.role)).size).toBeGreaterThanOrEqual(4);
  });

  it('writes reasons with the fixed sentence patterns, 2~3 sentences within 150 characters', () => {
    const ids = ['garchomp'];
    const { team, summary } = buildFallback(ids, scoreCandidates(ids, snapshot, snapshot.scoring), snapshot);
    expect(team[0].reason).toBe('직접 고른 한카리아스예요. 이 팀에서는 선봉(먼저 나가서 판을 깔아 주는 역할)을 맡아요.');
    const pick = team[1];
    expect(pick.reason).toMatch(/^상위권 팀에서 한카리아스와 자주 함께 쓰여요\./);
    for (const member of team) {
      expect(member.reason.length).toBeLessThanOrEqual(150);
      expect(member.reason.split(/(?<=요\.)\s/).length).toBeGreaterThanOrEqual(2);
    }
    expect(summary).toMatch(/^한카리아스를 중심으로/);
  });
});
