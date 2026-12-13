// ChecklistStore (FR-07-08): checked set items per data version, input combination and member, in localStorage only.

export type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

const PREFIX = 'pbh:checklist';

export function checklistKey(dataVersion: string, inputIds: readonly string[], memberId: string, setRank: number): string {
  return `${PREFIX}:${dataVersion}:${[...inputIds].sort().join('+')}:${memberId}:${setRank}`;
}

function storage(): StorageLike | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    // Private mode or blocked storage: the checklist still works, it just is not remembered.
    return null;
  }
}

export function readChecklist(key: string, store: StorageLike | null = storage()): Set<string> {
  try {
    const raw = store?.getItem(key);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : []);
  } catch {
    return new Set();
  }
}

export function writeChecklist(key: string, checked: ReadonlySet<string>, store: StorageLike | null = storage()): void {
  try {
    if (checked.size === 0) store?.removeItem(key);
    else store?.setItem(key, JSON.stringify([...checked].sort()));
  } catch {
    // Quota or blocked storage: keep the in-memory state only.
  }
}
