// PromptBuilder (FR-04-01~07): prompt text plus a response schema whose ids are limited to the candidates.
import { ROLE_LABELS, TYPE_LABELS } from '../../lib/core/recommendation';
import { ROLES } from '../../lib/core/types';
import type { Candidate } from './candidates';
import type { Snapshot } from './data';
import { roleOf } from './fallback';
import { LIMITS } from './validator';

export interface Prompt {
  system: string;
  user: string;
  schema: Record<string, unknown>;
}

function setLine(id: string, snapshot: Snapshot): string {
  const set = snapshot.sets[id]?.sets[0];
  if (!set) return '세트 데이터 없음';
  return `특성 ${set.ability.ko}, 지닌물건 ${set.item.ko}, 기술 ${set.moves.map((m) => m.ko).join('·')}`;
}

function pokemonLine(id: string, snapshot: Snapshot): string {
  const p = snapshot.byId.get(id)!;
  return `${p.nameKo} [id: ${id}] 타입 ${p.types.map((t) => TYPE_LABELS[t]).join('·')}`;
}

export function buildPrompt(inputIds: readonly string[], candidates: readonly Candidate[], snapshot: Snapshot): Prompt {
  const roleList = ROLES.map((r) => `${r}=${ROLE_LABELS[r].ko}(${ROLE_LABELS[r].description})`).join(', ');
  const system = [
    '너는 포켓몬 챔피언스 싱글 배틀 팀 짜기를 돕는 도우미야. 레귤레이션 M-C, 6마리 팀, 지닌물건은 팀 안에서 겹치지 않아.',
    '규칙:',
    `1. 팀원은 입력 포켓몬 ${inputIds.length}마리와 후보 목록에서 고른 ${6 - inputIds.length}마리, 모두 6마리. 후보 목록 밖의 포켓몬, 같은 종의 다른 모습은 넣지 않아.`,
    `2. 역할은 ${roleList} 중 하나.`,
    `3. reason은 포켓몬마다 2~3문장, ${LIMITS.reason}자 이내, 해요체. 입력 포켓몬과 어떻게 맞는지 쓰기.`,
    '4. 사이클·기점·확정 2타 같은 설명 없는 전문 용어와 H252 같은 능력치 약호는 쓰지 않아.',
    '5. 기술·지닌물건·특성은 새로 만들지 말고, 해당 포켓몬(팀원은 입력 포켓몬 포함)의 1순위 세트에 있는 이름만 써. 이름은 꼭 「지진」처럼 「」로 감싸.',
    `6. summary는 팀 요약 1문단(${LIMITS.summary}자 이내).`,
    `7. tactics.threats는 주요 상대 2~3마리(opponent ${LIMITS.opponent}자 이내)와 대응법(plan ${LIMITS.plan}자 이내), tactics.leads는 기본 3마리 선출 패턴 1~2개(항목당 ${LIMITS.lead}자 이내).`,
    '8. 근거 수치는 상위권 팀 데이터이니, 수치를 지어내지 말고 받은 값만 참고해.',
  ].join('\n');
  const user = [
    '입력 포켓몬:',
    ...inputIds.map((id) => `- ${pokemonLine(id, snapshot)}, 예상 역할 ${ROLE_LABELS[roleOf(id, snapshot)].ko}, 1순위 세트: ${setLine(id, snapshot)}`),
    '',
    '후보 목록(점수 순):',
    ...candidates.map((c) => {
      const evidence = c.sparse ? '입력 포켓몬의 동료 순위에 있음' : `상위권 팀 동시 등장 ${Math.round(c.coOccurrence * 100)}%`;
      const covers = c.covers.length ? `, 막아 주는 약점 ${c.covers.map((t) => TYPE_LABELS[t]).join('·')}` : '';
      return `- ${pokemonLine(c.id, snapshot)}, 예상 역할 ${ROLE_LABELS[c.role].ko}, ${evidence}${covers}, 1순위 세트: ${setLine(c.id, snapshot)}`;
    }),
  ].join('\n');
  const ids = [...inputIds, ...candidates.map((c) => c.id)];
  const schema = {
    type: 'OBJECT',
    properties: {
      team: {
        type: 'ARRAY',
        minItems: 6,
        maxItems: 6,
        items: {
          type: 'OBJECT',
          properties: {
            id: { type: 'STRING', enum: ids },
            role: { type: 'STRING', enum: [...ROLES] },
            reason: { type: 'STRING' },
          },
          required: ['id', 'role', 'reason'],
          propertyOrdering: ['id', 'role', 'reason'],
        },
      },
      summary: { type: 'STRING' },
      tactics: {
        type: 'OBJECT',
        properties: {
          threats: {
            type: 'ARRAY',
            minItems: 2,
            maxItems: 3,
            items: {
              type: 'OBJECT',
              properties: { opponent: { type: 'STRING' }, plan: { type: 'STRING' } },
              required: ['opponent', 'plan'],
            },
          },
          leads: { type: 'ARRAY', minItems: 1, maxItems: 2, items: { type: 'STRING' } },
        },
        required: ['threats', 'leads'],
      },
    },
    required: ['team', 'summary', 'tactics'],
    propertyOrdering: ['team', 'summary', 'tactics'],
  };
  return { system, user, schema };
}
