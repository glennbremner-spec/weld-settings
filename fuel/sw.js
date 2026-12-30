// Fuel Calculator offline cache. Bump V when any file in this folder changes.
const V = 'fuel-calculator-1.0';
const FILES = ['./', 'index.html', 'app.css', 'app.js', 'calc.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png', 'favicon-32.png',
  'fonts/sofia-sans-latin-400-normal.woff2', 'fonts/sofia-sans-latin-600-normal.woff2', 'fonts/sofia-sans-extra-condensed-latin-600-normal.woff2', 'fonts/sofia-sans-extra-condensed-latin-800-normal.woff2'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  // Other apps on this address keep their own caches, so only clear old ones of ours.
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('fuel-calculator-') && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  // The page, the sums and the styles belong together, so they all come from the saved set. A new version arrives when V changes.
  e.respondWith(caches.open(V).then(c => c.match(req.mode === 'navigate' ? 'index.html' : req, { ignoreSearch: true })).then(hit => hit || fetch(req)));
});
