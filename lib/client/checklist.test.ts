import { describe, expect, it } from 'vitest';
import { checklistKey, readChecklist, writeChecklist, type StorageLike } from './checklist';

function memoryStore(): StorageLike & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
}

describe('ChecklistStore (FR-07-08)', () => {
  it('keys by data version, input combination (any order), member and set rank', () => {
    expect(checklistKey('v1', ['primarina', 'garchomp'], 'mimikyu', 1)).toBe(checklistKey('v1', ['garchomp', 'primarina'], 'mimikyu', 1));
    expect(checklistKey('v1', ['garchomp'], 'mimikyu', 1)).not.toBe(checklistKey('v2', ['garchomp'], 'mimikyu', 1));
    expect(checklistKey('v1', ['garchomp'], 'mimikyu', 1)).not.toBe(checklistKey('v1', ['garchomp'], 'mimikyu', 2));
  });

  it('round-trips checked items and clears empty lists', () => {
    const store = memoryStore();
    writeChecklist('k', new Set(['item', 'ability']), store);
    expect(store.data.get('k')).toBe('["ability","item"]');
    expect(readChecklist('k', store)).toEqual(new Set(['ability', 'item']));
    writeChecklist('k', new Set(), store);
    expect(store.data.has('k')).toBe(false);
  });

  it('ignores broken or missing storage', () => {
    const store = memoryStore();
    store.data.set('k', '{not json');
    expect(readChecklist('k', store)).toEqual(new Set());
    expect(readChecklist('k', null)).toEqual(new Set());
    const throwing: StorageLike = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('quota'); }, removeItem: () => {} };
    expect(readChecklist('k', throwing)).toEqual(new Set());
    expect(() => writeChecklist('k', new Set(['a']), throwing)).not.toThrow();
  });
});
