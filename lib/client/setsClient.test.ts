import { describe, expect, it, vi } from 'vitest';
import { loadSetFile, setFileUrl } from './setsClient';

describe('setsClient', () => {
  it('puts the data version in the URL and fetches each file once', async () => {
    expect(setFileUrl('garchomp', 'M-C.M8')).toBe('/data/sets/garchomp.json?v=M-C.M8');
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify({ id: 'garchomp', sparse: false, sets: [], moves: [], items: [] }))) as unknown as typeof fetch;
    const [a, b] = await Promise.all([loadSetFile('garchomp', 'once', fetchImpl), loadSetFile('garchomp', 'once', fetchImpl)]);
    expect(a?.id).toBe('garchomp');
    expect(b).toBe(a);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('returns null on failure and tries again next time', async () => {
    const fetchImpl = vi.fn(async () => new Response('', { status: 404 })) as unknown as typeof fetch;
    expect(await loadSetFile('missing', 'retry', fetchImpl)).toBeNull();
    await Promise.resolve();
    await loadSetFile('missing', 'retry', fetchImpl);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });
});
