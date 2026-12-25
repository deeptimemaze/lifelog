// Offline cache for the app shell. Your data is in IndexedDB, not here.
const CACHE = 'lifelog-v166';
const SHELL = ['./', 'index.html', 'style.css', 'app.js', 'sync.js', 'manifest.json', 'icon.svg',
  'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css',
  'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js',
  'https://cdn.jsdelivr.net/npm/exifr@7.1.3/dist/full.umd.js'];
// GitHub Pages lets browsers reuse files for 10 minutes: always ask the server, so a new version is never mixed with old files
const fresh = u => new Request(u, {cache: u.startsWith('http') ? 'default' : 'reload'});
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(fresh))).catch(() => {})); self.skipWaiting(); });
// Crate and Drift share this address, so only Lifelog's own old caches are deleted: never theirs (Crate's album covers)
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('lifelog-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  const isShell = u.origin === location.origin || u.hostname === 'cdn.jsdelivr.net';
  if (!isShell) return; // map tiles & lookups go straight to the network
  // network first (so updates show up), cache as fallback when offline
  e.respondWith(fetch(e.request, u.origin === location.origin ? {cache: 'no-cache'} : {}).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(ca => ca.put(e.request, c)); } return r; })
    .catch(() => caches.match(e.request, {ignoreSearch: true})));
});
