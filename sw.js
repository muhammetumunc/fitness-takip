/* Çevrimdışı kullanım: bağlantı varsa her zaman güncel dosyayı getir, yoksa önbellekten göster.
   Dosyalar tarayıcının kendi önbelleği atlanarak istenir; yoksa yeni sürüm dakikalarca gecikir. */
const CACHE = 'fitness-takip-v3';
const CORE = [
  './', 'index.html', 'style.css', 'nutrition.js', 'app.js', 'manifest.webmanifest',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
];
const TIMEOUT_MS = 3000;

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(CORE.map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;

  const answer = (async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(req, { ignoreSearch: true });
    const network = fetch(req.url, { cache: 'no-cache' }).then(async (res) => {
      if (res.ok) await cache.put(req, res.clone());
      return res;
    });
    /* Yanıt gecikse de önbellek arka planda yenilensin. */
    e.waitUntil(network.catch(() => {}));
    if (!cached) return network.catch(() => cache.match('index.html'));
    const slow = new Promise((resolve) => { setTimeout(() => resolve(cached), TIMEOUT_MS); });
    return Promise.race([network.catch(() => cached), slow]);
  })();
  e.respondWith(answer);
});
