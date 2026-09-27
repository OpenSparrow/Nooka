const CACHE_NAME = 'nooka-mobile-v1';
const APP_SHELL = ['./mobile.html', './manifest.webmanifest', './icons/nooka-192.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    fetch('./mobile.html')
      .then(async (response) => {
        if (!response.ok) throw new Error(`Unable to cache Nooka mobile app shell: ${response.status}`);
        const html = await response.text();
        const assets = Array.from(html.matchAll(/(?:src|href)="([^"]+)"/g), (match) => match[1]);
        const cache = await caches.open(CACHE_NAME);
        await cache.addAll([...new Set([...APP_SHELL, ...assets])]);
      })
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith('nooka-mobile-') && key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);

  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(async () => {
        const cachedPage = await caches.match('./mobile.html');
        if (cachedPage) return cachedPage;
        throw new Error('Nooka mobile app shell is unavailable offline.');
      })
    );
    return;
  }

  if (!['script', 'style', 'image', 'font'].includes(request.destination)) return;

  event.respondWith(
    caches.match(request).then(async (cached) => {
      if (cached) return cached;
      const response = await fetch(request);
      if (response.ok && response.type === 'basic') {
        const cache = await caches.open(CACHE_NAME);
        await cache.put(request, response.clone());
      }
      return response;
    })
  );
});
