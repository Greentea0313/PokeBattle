// Minimal app-shell service worker (FR-11-02). R5 extends it with data/sprite caching,
// the update notice (FR-11-03) and the offline screen (SCR-06).
const SHELL_CACHE = 'shell-v1';
const SHELL_URLS = ['/', '/manifest.webmanifest', '/icons/icon-192.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(SHELL_CACHE).then((cache) => cache.addAll(SHELL_URLS)));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== SHELL_CACHE).map((key) => caches.delete(key)))),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  if (request.url.includes('/api/')) return;
  // Network first, cache as offline fallback.
  event.respondWith(fetch(request).catch(() => caches.match(request).then((hit) => hit || caches.match('/'))));
});
