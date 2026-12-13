// FR-11-02: register the service worker in production builds only,
// so `next dev` hot reload is not served from a stale cache.
export function registerServiceWorker(
  nav: Pick<Navigator, 'serviceWorker'> | undefined = typeof navigator === 'undefined' ? undefined : navigator,
  isProduction: boolean = process.env.NODE_ENV === 'production',
): boolean {
  if (!isProduction || !nav || !('serviceWorker' in nav) || !nav.serviceWorker) return false;
  nav.serviceWorker.register('/sw.js').catch(() => {
    // Registration failure only disables offline support; the app keeps working online.
  });
  return true;
}
