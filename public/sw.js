const CACHE_NAME = 'amphon-trading-v1';
const ASSETS_TO_CACHE = [
  '/',
  '/contact',
  '/evaluate-price',
  '/about',
  '/favicon.svg',
  '/site.webmanifest',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS_TO_CACHE);
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter((name) => name !== CACHE_NAME)
          .map((name) => caches.delete(name))
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  // The repair page must reflect the current release even for returning visitors.
  const url = new URL(event.request.url);
  if (event.request.mode === 'navigate' && url.origin === self.location.origin &&
      url.pathname === '/fixmobile-ubon/' && !url.search) {
    event.respondWith((async () => {
      let response;
      try {
        response = await fetch(event.request, { cache: 'no-cache' });
      } catch (error) {
        const saved = await caches.match(event.request);
        if (saved) return saved;
        throw error;
      }
      if (response.status === 200 && response.type === 'basic' && !response.redirected &&
          !/no-store|private/i.test(response.headers.get('Cache-Control') || '')) {
        try {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(event.request, response.clone());
        } catch { /* Storage may be disabled. Serve the network response. */ }
      }
      return response;
    })());
    return;
  }
  
  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      if (cachedResponse) {
        return cachedResponse;
      }
      return fetch(event.request).then((response) => {
        if (!response || response.status !== 200 || response.type !== 'basic') {
          return response;
        }
        const responseToCache = response.clone();
        caches.open(CACHE_NAME).then((cache) => {
          cache.put(event.request, responseToCache);
        });
        return response;
      });
    })
  );
});