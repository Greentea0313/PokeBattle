// FallbackBuilder (FR-05-03, FR-05-06): a rule-checked team from the candidate scores, with fixed sentence patterns.
import { josa } from '../../lib/core/hangul';
import { ROLE_LABELS, TYPE_LABELS, type TeamMember } from '../../lib/core/recommendation';
import { classifyRole } from '../../lib/core/roles';
import type { Role, TypeName } from '../../lib/core/types';
import { analyzeWeakness, memberMultiplier, type WeaknessMember } from '../../lib/core/weakness';
import type { Candidate } from './candidates';
import type { Snapshot } from './data';
import { assignSets, setAbility, setItem } from './sets';

export interface FallbackTeam {
  team: TeamMember[];
  summary: string;
}

export function weaknessMember(id: string, snapshot: Snapshot): WeaknessMember {
  const entry = snapshot.byId.get(id)!;
  const ability = snapshot.sets[id]?.sets[0]?.ability.name ?? entry.abilities[0] ?? null;
  return { id, types: entry.types, ability };
}

export function roleOf(id: string, snapshot: Snapshot): Role {
  return classifyRole(snapshot.byId.get(id)!, snapshot.sets[id]?.sets[0], snapshot.dictionary).role;
}

/** "에이스(빠르게 상대를 쓰러뜨리는 주력 공격수)를" */
function roleText(role: Role): string {
  const label = ROLE_LABELS[role];
  return `${label.ko}(${label.description})${josa(label.ko, '를', '을')}`;
}

function inputReason(id: string, role: Role, snapshot: Snapshot): string {
  const name = snapshot.byId.get(id)!.nameKo;
  return `직접 고른 ${name}${josa(name, '예요', '이에요')}. 이 팀에서는 ${roleText(role)} 맡아요.`;
}

function candidateReason(candidate: Candidate, inputIds: readonly string[], snapshot: Snapshot): string {
  const name = (id: string) => snapshot.byId.get(id)!.nameKo;
  const sentences: string[] = [];
  const partner = inputIds[0];
  if (candidate.sparse) {
    sentences.push(`${name(partner)}${josa(name(partner), '와', '과')} 같은 팀에 자주 들어가는 포켓몬이에요.`);
  } else if (candidate.coOccurrence > 0) {
    const best = [...inputIds].sort((a, b) => coShare(b, candidate.id, snapshot) - coShare(a, candidate.id, snapshot))[0];
    sentences.push(`상위권 팀에서 ${name(best)}${josa(name(best), '와', '과')} 자주 함께 쓰여요.`);
  }
  const covered = firstCovered(candidate, inputIds, snapshot);
  if (covered) {
    const type = TYPE_LABELS[covered.type];
    sentences.push(`${name(covered.input)}의 약점인 ${type} 타입 공격을 막아 줘요.`);
  }
  sentences.push(`팀에서 ${roleText(candidate.role)} 맡아요.`);
  return sentences.slice(0, 3).join(' ');
}

function coShare(inputId: string, candidateId: string, snapshot: Snapshot): number {
  const weight = snapshot.cooccurrence.weight[inputId] ?? 0;
  return weight > 0 ? (snapshot.cooccurrence.partners[inputId]?.[candidateId] ?? 0) / weight : 0;
}

function firstCovered(candidate: Candidate, inputIds: readonly string[], snapshot: Snapshot): { input: string; type: TypeName } | null {
  for (const type of candidate.covers) {
    const input = inputIds.find((id) => memberMultiplier(type, weaknessMember(id, snapshot)).multiplier >= 2);
    if (input) return { input, type };
  }
  return null;
}

export function teamSummary(memberIds: readonly string[], inputIds: readonly string[], snapshot: Snapshot): string {
  const names = inputIds.map((id) => snapshot.byId.get(id)!.nameKo);
  const lead = names.join('·');
  const summary = analyzeWeakness(memberIds.map((id) => weaknessMember(id, snapshot)));
  const parts = [`${lead}${josa(names[names.length - 1], '를', '을')} 중심으로, 상위권 팀에서 함께 많이 쓰인 포켓몬과 약점을 메워 주는 포켓몬을 모았어요.`];
  if (summary.warnings.length) parts.push(`팀 전체로는 ${summary.warnings.map((t) => TYPE_LABELS[t]).join('·')} 타입 공격을 조심해야 해요.`);
  if (summary.solid.length) parts.push(`${summary.solid.map((t) => TYPE_LABELS[t]).join('·')} 타입 공격에는 든든해요.`);
  return parts.join(' ');
}

/**
 * Pick 4~5 candidates in score order, skipping a role the team already has while another choice remains,
 * and skipping candidates whose sets would clash on held items (V-06) or lack their mega stone (V-08).
 */
export function buildFallback(inputIds: readonly string[], candidates: readonly Candidate[], snapshot: Snapshot): FallbackTeam {
  const need = 6 - inputIds.length;
  const inputRoles = inputIds.map((id) => roleOf(id, snapshot));
  const picked: Candidate[] = [];
  const fits = (c: Candidate) => {
    const dex = new Set([...inputIds, ...picked.map((p) => p.id)].map((id) => snapshot.byId.get(id)!.dex));
    return !dex.has(snapshot.byId.get(c.id)!.dex) && assignSets([...inputIds, ...picked.map((p) => p.id), c.id], snapshot).ok;
  };
  for (const avoidRoles of [true, false]) {
    for (const candidate of candidates) {
      if (picked.length >= need) break;
      if (picked.includes(candidate) || !fits(candidate)) continue;
      const roles = new Set([...inputRoles, ...picked.map((p) => p.role)]);
      if (avoidRoles && roles.has(candidate.role)) continue;
      picked.push(candidate);
    }
  }
  if (picked.length < need) throw new Error('not enough candidates for a fallback team');
  const order = [...inputIds, ...picked.map((p) => p.id)];
  const assignment = assignSets(order, snapshot);
  if (!assignment.ok) throw new Error('fallback set assignment failed');
  const team: TeamMember[] = [
    ...inputIds.map((id, i) => ({ id, isInput: true, role: inputRoles[i], reason: inputReason(id, inputRoles[i], snapshot), setRank: assignment.ranks.get(id) ?? null, ability: setAbility(id, assignment.ranks.get(id) ?? null, snapshot), item: setItem(id, assignment.ranks.get(id) ?? null, snapshot) })),
    ...picked.map((c) => ({
      id: c.id,
      isInput: false,
      role: c.role,
      reason: candidateReason(c, inputIds, snapshot),
      setRank: assignment.ranks.get(c.id) ?? null,
      ability: setAbility(c.id, assignment.ranks.get(c.id) ?? null, snapshot),
      item: setItem(c.id, assignment.ranks.get(c.id) ?? null, snapshot),
      evidence: { coOccurrence: c.coOccurrence, covers: c.covers, sparse: c.sparse },
    })),
  ];
  return { team, summary: teamSummary(order, inputIds, snapshot) };
}
