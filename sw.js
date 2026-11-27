// Optional service worker for offline use of the Klassenbuch.
// Deploy next to index.html. Strategy: network first (so updates show up immediately),
// falling back to the cached copy when offline or when the network takes longer than 3 seconds.
const CACHE = 'klassenbuch-v1';
const TIMEOUT_MS = 3000;

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => Promise.allSettled([cache.add('./'), cache.add('./index.html')]))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;

  const network = fetch(req).then(async res => {
    if (res.ok) {
      const cache = await caches.open(CACHE);
      await cache.put(req, res.clone());
    }
    return res;
  });
  event.waitUntil(network.then(() => {}, () => {}));

  event.respondWith((async () => {
    const timeout = new Promise(resolve => setTimeout(resolve, TIMEOUT_MS));
    try {
      const res = await Promise.race([network, timeout]);
      if (res) return res;
    } catch { /* offline – fall through to cache */ }
    const cached = await caches.match(req, { ignoreSearch: true });
    return cached || network;
  })());
});
