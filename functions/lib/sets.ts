// SetAssigner (SW-04 표 2-3, FR-07-06, V-06·V-08): rank-1 set per member, held-item clashes moved to the next rank.
import type { Snapshot } from './data';

export type SetAssignment =
  | { ok: true; ranks: Map<string, number | null>; items: Map<string, string | null> }
  | { ok: false; rule: 'V-06' | 'V-08'; id: string };

/** Ability of the member's assigned set (every ranked set uses the most common ability). */
export function setAbility(id: string, rank: number | null, snapshot: Snapshot): { name: string; ko: string } | null {
  const set = snapshot.sets[id]?.sets.find((s) => s.rank === rank);
  return set ? { name: set.ability.name, ko: set.ability.ko } : null;
}

/** Held item of the member's assigned set. */
export function setItem(id: string, rank: number | null, snapshot: Snapshot): { name: string; ko: string } | null {
  const set = snapshot.sets[id]?.sets.find((s) => s.rank === rank);
  return set ? { name: set.item.name, ko: set.item.ko } : null;
}

/**
 * Members are assigned in order (inputs first), so an earlier member keeps its preferred set.
 * A Pokémon without set data holds no known item (setRank null). A mega must end up holding its stone.
 */
export function assignSets(memberIds: readonly string[], snapshot: Snapshot): SetAssignment {
  const ranks = new Map<string, number | null>();
  const items = new Map<string, string | null>();
  const used = new Set<string>();
  for (const id of memberIds) {
    const entry = snapshot.byId.get(id);
    const sets = snapshot.sets[id]?.sets ?? [];
    if (sets.length === 0) {
      if (entry?.mega) return { ok: false, rule: 'V-08', id };
      ranks.set(id, null);
      items.set(id, null);
      continue;
    }
    const set = sets.find((candidate) => !used.has(candidate.item.name));
    if (!set) return { ok: false, rule: 'V-06', id };
    if (entry?.mega && set.item.name !== entry.mega.item) return { ok: false, rule: 'V-08', id };
    used.add(set.item.name);
    ranks.set(id, set.rank);
    items.set(id, set.item.name);
  }
  return { ok: true, ranks, items };
}
