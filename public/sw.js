// Service worker (FR-11-02, FR-11-03). Bump VERSION when the caching rules change.
const VERSION = '0.1.0-M-C.M8.20261201.p8-20261211-7b9f3e21';
const SHELL_CACHE = `shell-${VERSION}`;
const STATIC_CACHE = `static-${VERSION}`;
const SPRITE_CACHE = 'sprites-v1';
// Set files carry ?v=<dataVersion> in the URL, so a new data version never reads an old file.
const DATA_CACHE = `data-${VERSION}`;
const SHELL_URLS = ['/', '/about/', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png'];
const KEEP = [SHELL_CACHE, STATIC_CACHE, SPRITE_CACHE, DATA_CACHE];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll(SHELL_URLS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => !KEEP.includes(key)).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

async function cacheFirst(cacheName, request) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(request);
  if (hit) return hit;
  const response = await fetch(request);
  if (response.ok) cache.put(request, response.clone());
  return response;
}

async function networkFirst(request) {
  const cache = await caches.open(SHELL_CACHE);
  try {
    const response = await fetch(request);
    if (response.ok) cache.put(request, response.clone());
    return response;
  } catch {
    return (await cache.match(request)) || (await cache.match('/'));
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;
  // Hashed build files (JS chunks carry the normalized Pokémon data) never change, so cache them for good.
  if (url.pathname.startsWith('/_next/static/')) {
    event.respondWith(cacheFirst(STATIC_CACHE, request));
  } else if (url.pathname.startsWith('/data/')) {
    event.respondWith(cacheFirst(DATA_CACHE, request));
  } else if (url.pathname.startsWith('/sprites/') || url.pathname.startsWith('/icons/')) {
    event.respondWith(cacheFirst(SPRITE_CACHE, request));
  } else {
    // Pages: newest when online, cached shell when offline (SCR-06 is drawn by the app itself).
    event.respondWith(networkFirst(request));
  }
});
