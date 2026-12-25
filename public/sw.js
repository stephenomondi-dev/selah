const CACHE_NAME = 'selah-v6';
const STATIC_CACHE = 'selah-static-v6';
const DYNAMIC_CACHE = 'selah-dynamic-v6';

const urlsToCache = [
  '/',
  '/index.html',
  '/manifest.json',
  '/favicon.svg',
  '/icon-192.png',
  '/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) => cache.addAll(urlsToCache))
  );
  // Don't use skipWaiting() to prevent immediate activation on iOS PWA
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // Cache-first for index.html to prevent flicker on iOS PWA
  if (url.pathname === '/' || url.pathname === '/index.html') {
    event.respondWith(
      caches.match(event.request).then((response) => {
        if (response) {
          // Update cache in background
          fetch(event.request).then((networkResponse) => {
            if (networkResponse && networkResponse.ok) {
              caches.open(DYNAMIC_CACHE).then((cache) => {
                cache.put(event.request, networkResponse.clone());
              });
            }
          });
          return response;
        }
        // Network fallback if not in cache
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

  // Cache-first for static assets (JS, CSS, images)
  if (url.pathname.startsWith('/assets/') || 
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
  // Don't use clients.claim() to prevent immediate takeover on iOS PWA
});

