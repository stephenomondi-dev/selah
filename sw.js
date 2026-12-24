const CACHE_NAME = 'selah-v5';
const STATIC_CACHE = 'selah-static-v5';
const DYNAMIC_CACHE = 'selah-dynamic-v5';

const urlsToCache = [
  '/selah/',
  '/selah/index.html',
  '/selah/manifest.json',
  '/selah/favicon.svg',
  '/selah/icon-192.png',
  '/selah/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) => cache.addAll(urlsToCache))
  );
  self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // Network-first for index.html to ensure live updates
  if (url.pathname === '/selah/' || url.pathname === '/selah/index.html') {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          const responseClone = response.clone();
          caches.open(DYNAMIC_CACHE).then((cache) => {
            if (event.request.url.startsWith('http')) {
              cache.put(event.request, responseClone);
            }
          });
          return response;
        })
        .catch(() => caches.match(event.request))
    );
    return;
  }

  // Cache-first for static assets (JS, CSS, images)
  if (url.pathname.startsWith('/selah/assets/') || 
      url.pathname.includes('favicon') || 
      url.pathname.includes('manifest') ||
      url.pathname.includes('icon-')) {
    event.respondWith(
      caches.match(event.request).then((response) => {
        if (response) {
          return response;
        }
        return fetch(event.request).then((response) => {
          const responseClone = response.clone();
          caches.open(DYNAMIC_CACHE).then((cache) => {
            if (event.request.url.startsWith('http')) {
              cache.put(event.request, responseClone);
            }
          });
          return response;
        });
      })
    );
    return;
  }

  // Network-only for other requests
  event.respondWith(fetch(event.request));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== STATIC_CACHE && cacheName !== DYNAMIC_CACHE) {
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
  self.clients.claim();
});
