// Always tries the network first so updates arrive, and falls back to the saved copy when offline.
const CACHE = 'battleships-v3';
const FILES = ['./', 'manifest.webmanifest', 'fonts/saira.woff2', 'fonts/saira-stencil-one.woff2', 'icons/icon-180.png', 'icons/icon-192.png', 'img/sea.jpg'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(ks => Promise.all(ks.filter(k => k.startsWith('battleships-') && k !== CACHE).map(k => caches.delete(k))))
  .then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith(fetch(r.mode === 'navigate' ? r.url : r, { cache: 'no-cache' }).then(res => {
    if (res.ok) { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(r, copy))); }
    return res;
  }).catch(async () => (await caches.match(r, { ignoreSearch: true })) || (r.mode === 'navigate' && await caches.match('./')) || Response.error()));
});
