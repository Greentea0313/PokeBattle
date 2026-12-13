// ResponseValidator (SW-03 표 2-18, FR-05-01·02): checks a Gemini answer with V-01~V-08.
import { ROLES, type Role } from '../../lib/core/types';
import type { Tactics } from '../../lib/core/recommendation';
import type { Candidate } from './candidates';
import type { Snapshot } from './data';
import { assignSets } from './sets';

export type RuleId = 'V-01' | 'V-02' | 'V-03' | 'V-04' | 'V-05' | 'V-06' | 'V-07' | 'V-08';

export const LIMITS = { reason: 150, summary: 300, opponent: 30, plan: 150, lead: 120 } as const;

export interface AiMember {
  id: string;
  role: Role;
  reason: string;
}

export interface ValidatedAnswer {
  team: AiMember[];
  summary: string;
  tactics: Tactics;
  setRanks: Map<string, number | null>;
  /** Sentences removed by V-07 (logged, never shown). */
  removed: number;
}

export type ValidationResult = { ok: true; answer: ValidatedAnswer; failed: RuleId[] } | { ok: false; failed: RuleId[] };

function isString(value: unknown, max: number): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= max;
}

/** V-01: required fields, types and lengths. Returns the typed answer or null. */
export function parseAnswer(raw: unknown): { team: { id: string; role: string; reason: string }[]; summary: string; tactics: Tactics } | null {
  let value = raw;
  if (typeof value === 'string') {
    try {
      value = JSON.parse(value);
    } catch {
      return null;
    }
  }
  if (!value || typeof value !== 'object') return null;
  const { team, summary, tactics } = value as Record<string, unknown>;
  if (!Array.isArray(team) || !isString(summary, LIMITS.summary)) return null;
  for (const member of team) {
    if (!member || typeof member !== 'object') return null;
    const { id, role, reason } = member as Record<string, unknown>;
    if (typeof id !== 'string' || typeof role !== 'string' || !isString(reason, LIMITS.reason)) return null;
  }
  if (!tactics || typeof tactics !== 'object') return null;
  const { threats, leads } = tactics as Record<string, unknown>;
  if (!Array.isArray(threats) || threats.length > 3 || !Array.isArray(leads) || leads.length > 2) return null;
  for (const threat of threats) {
    if (!threat || typeof threat !== 'object') return null;
    const { opponent, plan } = threat as Record<string, unknown>;
    if (!isString(opponent, LIMITS.opponent) || !isString(plan, LIMITS.plan)) return null;
  }
  if (!leads.every((lead) => isString(lead, LIMITS.lead))) return null;
  return {
    team: team.map((m) => ({ id: m.id, role: m.role, reason: m.reason.trim() })),
    summary: summary.trim(),
    tactics: {
      threats: threats.map((t) => ({ opponent: t.opponent.trim(), plan: t.plan.trim() })),
      leads: leads.map((l: string) => l.trim()),
    },
  };
}

export function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?。])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

interface Lookup {
  /** Korean or lower-case English name → English name, for moves, items and abilities. */
  exact: Map<string, string>;
  /** Unbracketed names checked as a safety net: only long Korean names, which are not everyday words. */
  long: { term: string; name: string }[];
  pokemon: string[];
}

const lookupCache = new WeakMap<Snapshot, Lookup>();

/** Korean names shorter than this ("방어", "위협", "도발") are everyday words, so only 「…」 marks them. */
export const UNMARKED_MIN_LENGTH = 4;

function lookup(snapshot: Snapshot): Lookup {
  const hit = lookupCache.get(snapshot);
  if (hit) return hit;
  const exact = new Map<string, string>();
  const long: Lookup['long'] = [];
  const { moves, items, abilities } = snapshot.dictionary;
  for (const table of [moves, items, abilities] as Record<string, { ko: string }>[]) {
    for (const [name, info] of Object.entries(table)) {
      exact.set(compact(info.ko.toLowerCase()), name);
      exact.set(compact(name.toLowerCase()), name);
      if (info.ko.length >= UNMARKED_MIN_LENGTH) long.push({ term: info.ko, name });
    }
  }
  long.sort((a, b) => b.term.length - a.term.length);
  const pokemon = snapshot.pokemon.map((p) => p.nameKo).sort((a, b) => b.length - a.length);
  const built = { exact, long, pokemon };
  lookupCache.set(snapshot, built);
  return built;
}

function compact(text: string): string {
  return text.replace(/\s+/g, '');
}

const MARKED = /「([^」]{1,30})」/g;

/**
 * Names a sentence mentions. The prompt asks Gemini to mark every move, item and ability as 「이름」;
 * a marked name missing from the snapshot dictionary comes back as null (an invented name).
 * Long unmarked Korean names are also caught. Pokémon names are masked first.
 */
export function mentionedNames(sentence: string, snapshot: Snapshot): (string | null)[] {
  const { exact, long, pokemon } = lookup(snapshot);
  const found: (string | null)[] = [];
  let rest = sentence.replace(MARKED, (_, term: string) => {
    found.push(exact.get(compact(term.toLowerCase())) ?? null);
    return '\u0000';
  });
  for (const name of pokemon) if (rest.includes(name)) rest = rest.split(name).join('\u0000');
  for (const { term, name } of long) {
    if (!rest.includes(term)) continue;
    found.push(name);
    rest = rest.split(term).join('\u0000');
  }
  return found;
}

/** Text shown to users: the 「」 marks are only for checking. */
export function unmark(text: string): string {
  return text.replace(MARKED, '$1');
}

function allowedNames(id: string, rank: number | null, snapshot: Snapshot): Set<string> {
  const sets = snapshot.sets[id]?.sets ?? [];
  const chosen = rank === null ? [] : sets.filter((set) => set.rank === rank);
  const names = new Set<string>();
  for (const set of chosen) {
    names.add(set.ability.name);
    names.add(set.item.name);
    for (const move of set.moves) names.add(move.name);
  }
  return names;
}

/** V-07: keep sentences whose move/item/ability names belong to the right sets. */
function keepValid(text: string, allowed: Set<string>, snapshot: Snapshot): { text: string; removed: number } {
  const sentences = splitSentences(text);
  const kept = sentences.filter((sentence) => mentionedNames(sentence, snapshot).every((name) => name !== null && allowed.has(name)));
  return { text: unmark(kept.join(' ')), removed: sentences.length - kept.length };
}

export function validateAnswer(raw: unknown, inputIds: readonly string[], candidates: readonly Candidate[], snapshot: Snapshot): ValidationResult {
  const parsed = parseAnswer(raw);
  if (!parsed) return { ok: false, failed: ['V-01'] };
  const failed = new Set<RuleId>();
  const candidateIds = new Set(candidates.map((c) => c.id));
  const ids = parsed.team.map((m) => m.id);
  const picks = ids.filter((id) => !inputIds.includes(id));

  if (!picks.every((id) => candidateIds.has(id))) failed.add('V-02');
  const dex = ids.map((id) => snapshot.byId.get(id)?.dex ?? -1);
  if (new Set(ids).size !== ids.length || new Set(dex).size !== dex.length || !inputIds.every((id) => ids.includes(id))) failed.add('V-03');
  if (ids.length !== 6) failed.add('V-04');
  if (!ids.every((id) => snapshot.byId.has(id))) failed.add('V-05');
  if (!parsed.team.every((m) => (ROLES as readonly string[]).includes(m.role))) failed.add('V-08');
  if (failed.size > 0) return { ok: false, failed: [...failed].sort() };

  // Inputs first so the user's own Pokémon keep their most used set.
  const order = [...inputIds, ...picks];
  const assignment = assignSets(order, snapshot);
  if (!assignment.ok) return { ok: false, failed: [assignment.rule] };

  const inputAllowed = new Set(
    inputIds.flatMap((id) => [...allowedNames(id, assignment.ranks.get(id) ?? null, snapshot)]),
  );
  let removed = 0;
  const team: AiMember[] = [];
  for (const id of order) {
    const member = parsed.team.find((m) => m.id === id)!;
    const memberAllowed = allowedNames(id, assignment.ranks.get(id) ?? null, snapshot);
    const allowed = inputIds.includes(id) ? memberAllowed : new Set([...memberAllowed, ...inputAllowed]);
    const result = keepValid(member.reason, allowed, snapshot);
    removed += result.removed;
    if (!result.text) return { ok: false, failed: ['V-07'] };
    team.push({ id, role: member.role as Role, reason: result.text });
  }
  const teamNames = new Set(order.flatMap((id) => [...allowedNames(id, assignment.ranks.get(id) ?? null, snapshot)]));
  // Tactics may name an opponent's moves, so there any snapshot name passes; the summary talks about the team.
  const anyName = new Set(Object.keys(snapshot.dictionary.moves).concat(Object.keys(snapshot.dictionary.items), Object.keys(snapshot.dictionary.abilities)));
  const summary = keepValid(parsed.summary, teamNames, snapshot);
  removed += summary.removed;
  if (!summary.text) return { ok: false, failed: ['V-07'] };
  const threats = parsed.tactics.threats
    .map((t) => {
      const plan = keepValid(t.plan, anyName, snapshot);
      removed += plan.removed;
      return { opponent: unmark(t.opponent), plan: plan.text };
    })
    .filter((t) => t.plan);
  const leads = parsed.tactics.leads
    .map((lead) => {
      const kept = keepValid(lead, teamNames, snapshot);
      removed += kept.removed;
      return kept.text;
    })
    .filter(Boolean);

  return {
    ok: true,
    answer: { team, summary: summary.text, tactics: { threats, leads }, setRanks: assignment.ranks, removed },
    failed: removed > 0 ? ['V-07'] : [],
  };
}
