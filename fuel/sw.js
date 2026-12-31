// Fuel Calculator offline cache. Bump V when any file in this folder changes.
const V = 'fuel-calculator-2.4';
const FILES = ['./', 'index.html', 'app.css', 'app.js', 'calc.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png', 'favicon-32.png',
  'fonts/sofia-sans-latin-400-normal.woff2', 'fonts/sofia-sans-latin-600-normal.woff2', 'fonts/sofia-sans-extra-condensed-latin-600-normal.woff2', 'fonts/sofia-sans-extra-condensed-latin-800-normal.woff2'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  // Other apps on this address keep their own caches, so only clear old ones of ours.
  e.waitUntil((async () => {
    const old = (await caches.keys()).filter(k => k.startsWith('fuel-calculator-') && k !== V);
    await Promise.all(old.map(k => caches.delete(k))); await self.clients.claim();
    // This was an update: refresh the open page, or it would show the old version until next time. What you typed is saved.
    if (old.length) for (const c of await self.clients.matchAll({ type: 'window' })) if (c.url.startsWith(self.registration.scope)) c.navigate(c.url).catch(() => {});
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  // The page, the sums and the styles belong together, so they all come from the saved set. A new version arrives when V changes.
  e.respondWith(caches.open(V).then(c => c.match(req.mode === 'navigate' ? 'index.html' : req, { ignoreSearch: true })).then(hit => hit || fetch(req)));
});
