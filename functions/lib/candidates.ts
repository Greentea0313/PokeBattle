// CandidateScorer + CoOccurrenceIndex (SW-04 그림 2-4, FR-03-01~07).
// score = α·co-occurrence + β·type complement + γ·role adjustment, top N by score.
import { memberMultiplier, type WeaknessMember } from '../../lib/core/weakness';
import { classifyRole, type AttackStyle } from '../../lib/core/roles';
import { TYPES } from '../../lib/core/types';
import type { CoOccurrence, Dictionary, Pokemon, PokemonSets, Role, TypeName } from '../../lib/core/types';

export interface ScoringConfig {
  weights: { coOccurrence: number; typeComplement: number; roleAdjustment: number };
  candidateCount: number;
}

export interface Candidate {
  id: string;
  score: number;
  /** Rank-weighted share of top teams with the input(s) that also use this Pokémon (0..1, FR-06-04). */
  coOccurrence: number;
  /** Normalized co-occurrence term used in the score (0..1). */
  coScore: number;
  typeComplement: number;
  roleAdjustment: number;
  /** Input weaknesses this candidate takes at 0.5× or less. */
  covers: TypeName[];
  role: Role;
  style: AttackStyle;
  /** True when the input had too little top-team data and CBD teammate ranks were used (EX-07). */
  sparse: boolean;
  /** Input with the highest normalized co-occurrence for this candidate; null when unseen with all inputs. */
  bestPartner?: { inputId: string; sparse: boolean } | null;
}

export interface ScoringData {
  pokemon: readonly Pokemon[];
  sets: Readonly<Record<string, PokemonSets>>;
  dictionary: Dictionary;
  cooccurrence: CoOccurrence;
}

/** Below this rank-weighted appearance total the input counts as sparse (≈ two top-100 teams). */
export const MIN_INPUT_WEIGHT = 6;

function memberOf(pokemon: Pokemon, sets: ScoringData['sets']): WeaknessMember {
  return { id: pokemon.id, types: pokemon.types, ability: sets[pokemon.id]?.sets[0]?.ability.name ?? pokemon.abilities[0] ?? null };
}

/** Co-occurrence of a candidate with one input: pokedb ratio, or CBD teammate rank when data is thin. */
export function coOccurrenceWith(inputId: string, candidateId: string, data: ScoringData): { ratio: number; teammate: number; sparse: boolean } {
  const weight = data.cooccurrence.weight[inputId] ?? 0;
  const ratio = weight > 0 ? (data.cooccurrence.partners[inputId]?.[candidateId] ?? 0) / weight : 0;
  const teammates = data.sets[inputId]?.teammates ?? [];
  const index = teammates.indexOf(candidateId);
  const teammate = index >= 0 ? (teammates.length - index) / teammates.length : 0;
  return { ratio, teammate, sparse: weight < MIN_INPUT_WEIGHT };
}

export function scoreCandidates(inputIds: readonly string[], data: ScoringData, config: ScoringConfig): Candidate[] {
  const byId = new Map(data.pokemon.map((p) => [p.id, p]));
  const inputs = inputIds.map((id) => byId.get(id)).filter((p): p is Pokemon => Boolean(p));
  if (inputs.length !== inputIds.length) throw new Error('unknown input id');
  const inputDex = new Set(inputs.map((p) => p.dex));
  const inputMembers = inputs.map((p) => memberOf(p, data.sets));
  const inputRoles = inputs.map((p) => classifyRole(p, data.sets[p.id]?.sets[0], data.dictionary));

  // Weakness weights of the inputs: 1 per weak input, 2 for a 4× weakness (FR-03-02).
  const weakWeight = new Map<TypeName, number>();
  for (const type of TYPES) {
    const w = inputMembers.reduce((sum, member) => {
      const m = memberMultiplier(type, member).multiplier;
      return sum + (m >= 4 ? 2 : m >= 2 ? 1 : 0);
    }, 0);
    if (w > 0) weakWeight.set(type, w);
  }
  const totalWeak = [...weakWeight.values()].reduce((a, b) => a + b, 0) || 1;
  const styles = new Set(inputRoles.map((r) => r.style));
  const skewedStyle: 'physical' | 'special' | null =
    styles.size === 1 && (styles.has('physical') || styles.has('special'))
      ? styles.has('physical')
        ? 'physical'
        : 'special'
      : null;

  const pool = data.pokemon.filter((p) => !inputDex.has(p.dex));
  // Normalize each input's co-occurrence vector by its max across the pool before averaging across inputs.
  const perInput = inputs.map((input) => {
    const parts = pool.map((candidate) => coOccurrenceWith(input.id, candidate.id, data));
    const maxRaw = Math.max(0, ...parts.map((part) => (part.sparse ? part.teammate : part.ratio)));
    return { input, parts, maxRaw };
  });
  const raw = pool.map((candidate, idx) => {
    const entries = perInput.map(({ input, parts, maxRaw }) => {
      const part = parts[idx];
      const value = part.sparse ? part.teammate : part.ratio;
      const norm = maxRaw > 0 ? value / maxRaw : 0;
      return { inputId: input.id, part, norm };
    });
    const sparse = entries.some((entry) => entry.part.sparse);
    const coOccurrence = entries.reduce((sum, entry) => sum + entry.part.ratio, 0) / entries.length;
    const coRaw = entries.reduce((sum, entry) => sum + entry.norm, 0) / entries.length;
    const topPartner = [...entries]
      .filter((entry) => entry.norm > 0)
      .sort((a, b) => b.norm - a.norm || a.inputId.localeCompare(b.inputId))[0];
    const bestPartner = topPartner ? { inputId: topPartner.inputId, sparse: topPartner.part.sparse } : null;
    const member = memberOf(candidate, data.sets);
    let cover = 0;
    let stack = 0;
    const covers: TypeName[] = [];
    for (const [type, w] of weakWeight) {
      const m = memberMultiplier(type, member).multiplier;
      if (m === 0) cover += w;
      else if (m <= 0.25) cover += w * 0.9;
      else if (m <= 0.5) cover += w * 0.75;
      else if (m >= 2) stack += w;
      if (m <= 0.5) covers.push(type);
    }
    const typeComplement = (cover - stack) / totalWeak;
    const { role, style } = classifyRole(candidate, data.sets[candidate.id]?.sets[0], data.dictionary);
    let roleAdjustment = inputRoles.some((r) => r.role === role) ? -1 : 0.5;
    // FR-03-07: add +0.5 for the opposite attack style only when inputs lean to one style.
    if ((skewedStyle === 'physical' && style === 'special') || (skewedStyle === 'special' && style === 'physical')) {
      roleAdjustment += 0.5;
    }
    return { candidate, coRaw, coOccurrence, typeComplement, roleAdjustment, covers, role, style, sparse, bestPartner };
  });

  const maxCo = Math.max(0, ...raw.map((r) => r.coRaw));
  const { weights } = config;
  const scored: Candidate[] = raw.map((r) => {
    const coScore = maxCo > 0 ? r.coRaw / maxCo : 0;
    const score = weights.coOccurrence * coScore + weights.typeComplement * r.typeComplement + weights.roleAdjustment * r.roleAdjustment;
    return {
      id: r.candidate.id,
      score: Math.round(score * 10000) / 10000,
      coOccurrence: Math.round(r.coOccurrence * 1000) / 1000,
      coScore: Math.round(coScore * 1000) / 1000,
      typeComplement: Math.round(r.typeComplement * 1000) / 1000,
      roleAdjustment: r.roleAdjustment,
      covers: r.covers,
      role: r.role,
      style: r.style,
      sparse: r.sparse,
      bestPartner: r.bestPartner,
    };
  });
  const usage = new Map(data.pokemon.map((p) => [p.id, p.usageRank]));
  const order = (a: Candidate, b: Candidate) => b.score - a.score || (usage.get(a.id) ?? 0) - (usage.get(b.id) ?? 0) || a.id.localeCompare(b.id);

  // Candidates seen with the input first; EX-07 fills the rest from the usage ranking.
  const seen = scored.filter((c) => c.coScore > 0).sort(order);
  const picked: Candidate[] = [];
  const usedDex = new Set<number>();
  const take = (c: Candidate) => {
    const dex = byId.get(c.id)!.dex;
    if (usedDex.has(dex) || picked.length >= config.candidateCount) return;
    usedDex.add(dex);
    picked.push(c);
  };
  seen.forEach(take);
  if (picked.length < config.candidateCount) {
    scored
      .filter((c) => c.coScore === 0)
      .sort((a, b) => (usage.get(a.id) ?? 0) - (usage.get(b.id) ?? 0) || a.id.localeCompare(b.id))
      .forEach(take);
  }
  return picked;
}
