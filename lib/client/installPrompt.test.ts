import { describe, expect, it } from 'vitest';
import {
  INSTALL_DISMISS_KEY,
  INSTALL_DISMISS_MS,
  isInstallDismissed,
  isIosSafari,
  isStandalone,
  recordInstallDismiss,
  type StorageLike,
} from './installPrompt';

function memoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => { map.set(k, v); },
  };
}

describe('installPrompt helpers (FR-11-04, UC-11)', () => {
  it('tracks the 7-day dismiss cooldown in localStorage', () => {
    const store = memoryStorage();
    const t0 = Date.UTC(2026, 11, 13, 0, 0, 0);
    expect(isInstallDismissed(t0, store)).toBe(false);

    recordInstallDismiss(t0, store);
    expect(store.getItem(INSTALL_DISMISS_KEY)).toBe(String(t0));
    expect(isInstallDismissed(t0 + INSTALL_DISMISS_MS - 1, store)).toBe(true);
    expect(isInstallDismissed(t0 + INSTALL_DISMISS_MS, store)).toBe(false);
  });

  it('detects iOS Safari and excludes Chrome/Firefox on iOS', () => {
    const safari = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
    const chrome = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/130.0.0.0 Mobile/15E148 Safari/604.1';
    const android = 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/130.0.0.0 Mobile Safari/537.36';
    expect(isIosSafari(safari)).toBe(true);
    expect(isIosSafari(chrome)).toBe(false);
    expect(isIosSafari(android)).toBe(false);
  });

  it('detects standalone mode via display-mode media query or navigator.standalone', () => {
    expect(isStandalone({ matchMedia: () => ({ matches: true }) as MediaQueryList, navigator: {} as Navigator })).toBe(true);
    expect(isStandalone({ matchMedia: () => ({ matches: false }) as MediaQueryList, navigator: { standalone: true } as unknown as Navigator })).toBe(true);
    expect(isStandalone({ matchMedia: () => ({ matches: false }) as MediaQueryList, navigator: {} as Navigator })).toBe(false);
  });
});
