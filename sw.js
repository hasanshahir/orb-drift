const CACHE_NAME = 'orb-drift-v7';
const ASSETS = [
  './',
  './index.html',
  './menu.css',
  './menu-scene.js',
  './manifest.json',
  './ship-data.js',
  './icon-192.png',
  './icon-512.png',
  './assets/orbital-citadel.png',
  './assets/ringed-planet.png',
  './assets/orb-emblem.png',
  './assets/astro-blue.png',
  './assets/astro-gold.png',
  './assets/astro-rose.png',
  './vendor/three.min.js',
  './vendor/press-start-2p.woff2',
  './vendor/operius-bold.ttf',
  './vendor/operius-regular.ttf',
  './vendor/bgm.mp3'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request).then((cached) => {
      const fetched = fetch(e.request).then((res) => {
        if (res && res.status === 200 && res.type === 'basic') {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(e.request, clone));
        }
        return res;
      }).catch(() => cached);
      return cached || fetched;
    })
  );
});
