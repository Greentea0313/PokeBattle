// Helpers shared by the recommend API tests.
import { scoreCandidates } from './candidates';
import { loadSnapshot, type Snapshot } from './data';
import { buildFallback } from './fallback';

/** A Gemini-style answer that passes every rule: the fallback team with set names marked 「」. */
export function validAnswer(inputIds: string[], snapshot: Snapshot = loadSnapshot()) {
  const candidates = scoreCandidates(inputIds, snapshot, snapshot.scoring);
  const { team } = buildFallback(inputIds, candidates, snapshot);
  return {
    candidates,
    answer: {
      team: team.map((m) => {
        const set = snapshot.sets[m.id]?.sets[0];
        const move = set ? ` 「${set.moves[0].ko}」로 상대를 압박해요.` : '';
        return { id: m.id, role: m.role, reason: `${snapshot.byId.get(m.id)!.nameKo}${'는'} 팀을 받쳐 줘요.${move}` };
      }),
      summary: '균형 잡힌 팀이에요. 서로 약점을 덮어 줘요.',
      tactics: {
        threats: [
          { opponent: '누리레느', plan: '전기 타입 기술로 먼저 공격해요.' },
          { opponent: '아머까오', plan: '불꽃 타입 기술로 맞서요.' },
        ],
        leads: ['선봉 둘과 에이스 하나를 내보내요.'],
      },
    },
  };
}

export function geminiBody(answer: unknown): string {
  return JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(answer) }] } }] });
}
