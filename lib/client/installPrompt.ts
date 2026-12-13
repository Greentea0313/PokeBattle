// PWA install prompt state helpers (FR-11-04, UC-11, SW-04 표 2-7).
export const INSTALL_DISMISS_KEY = 'pwa-install-dismissed-at';
export const INSTALL_DISMISS_MS = 7 * 24 * 60 * 60 * 1000;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function isStandalone(win: Pick<Window, 'matchMedia' | 'navigator'> | undefined = typeof window === 'undefined' ? undefined : window): boolean {
  if (!win) return false;
  const media = typeof win.matchMedia === 'function' && win.matchMedia('(display-mode: standalone)').matches;
  const navStandalone = (win.navigator as { standalone?: boolean } | undefined)?.standalone === true;
  return media || navStandalone;
}

export function isIosSafari(ua: string = typeof navigator === 'undefined' ? '' : navigator.userAgent): boolean {
  const ios = /iP(hone|ad|od)/i.test(ua);
  const webkit = /WebKit/i.test(ua);
  const otherBrowser = /(CriOS|FxiOS|EdgiOS|OPiOS)/i.test(ua);
  return ios && webkit && !otherBrowser;
}

export function isInstallDismissed(
  nowMs: number = Date.now(),
  storage: StorageLike | undefined = typeof localStorage === 'undefined' ? undefined : localStorage,
): boolean {
  if (!storage) return false;
  try {
    const raw = storage.getItem(INSTALL_DISMISS_KEY);
    if (!raw) return false;
    const at = Number(raw);
    return Number.isFinite(at) && nowMs - at >= 0 && nowMs - at < INSTALL_DISMISS_MS;
  } catch {
    return false;
  }
}

export function recordInstallDismiss(
  nowMs: number = Date.now(),
  storage: StorageLike | undefined = typeof localStorage === 'undefined' ? undefined : localStorage,
): void {
  if (!storage) return;
  try {
    storage.setItem(INSTALL_DISMISS_KEY, String(nowMs));
  } catch {
    // Ignore storage quota or private-mode errors.
  }
}
