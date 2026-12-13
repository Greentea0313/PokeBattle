import { describe, expect, it, vi } from 'vitest';
import { registerServiceWorker } from './registerServiceWorker';

describe('registerServiceWorker', () => {
  it('registers /sw.js in production', () => {
    const register = vi.fn().mockResolvedValue({});
    const nav = { serviceWorker: { register } } as unknown as Pick<Navigator, 'serviceWorker'>;
    expect(registerServiceWorker(nav, true)).toBe(true);
    expect(register).toHaveBeenCalledWith('/sw.js');
  });

  it('does nothing outside production or without service worker support', () => {
    const register = vi.fn().mockResolvedValue({});
    const nav = { serviceWorker: { register } } as unknown as Pick<Navigator, 'serviceWorker'>;
    expect(registerServiceWorker(nav, false)).toBe(false);
    expect(registerServiceWorker({} as Pick<Navigator, 'serviceWorker'>, true)).toBe(false);
    expect(registerServiceWorker(undefined, true)).toBe(false);
    expect(register).not.toHaveBeenCalled();
  });
});
