/* KATHAYEIN service worker.
   - "kathayein-shell-<VERSION>": the app shell + universal config, cached at install (network-first
     so updates arrive, cache as offline fallback). Old shell caches are deleted on activate.
   - "kathayein-stories-v1": story packs, written ONLY when the player taps Download. Never deleted
     on update; removing a download never touches saves (saves live in IndexedDB). */
const VERSION = '4.0.0';
const SHELL = 'kathayein-shell-' + VERSION, STORIES = 'kathayein-stories-v1';
const FILES = ['./', 'index.html', 'css/style.css', 'icon.svg', 'manifest.webmanifest', 'firebase-config.js',
  'src/engine/core.js', 'src/engine/store.js', 'src/engine/migrate.js', 'src/engine/loader.js', 'src/engine/cloud.js', 'src/ui/i18n.js', 'src/ui/art.js', 'src/ui/portraits.js', 'src/ui/audio.js', 'src/minigames/games.js', 'src/minigames/war.js', 'src/app.js',
  'content/catalogue.json', 'content/universal/progression.json', 'content/universal/difficulty.json', 'content/universal/currency.json', 'content/universal/achievements.json', 'content/universal/master-story.json', 'content/eternal-archive/archive.json'];
self.addEventListener('install', e => e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('kathayein-shell-') && k !== SHELL).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url); if (url.origin !== location.origin) return;
  if (url.pathname.includes('/content/stories/')) { // downloaded packs first, then network
    e.respondWith(caches.open(STORIES).then(c => c.match(req, { ignoreSearch: true })).then(hit => hit || fetch(req)));
    return;
  }
  e.respondWith(fetch(req).then(r => { if (r.ok) { const copy = r.clone(); caches.open(SHELL).then(c => c.put(req, copy)); } return r; }).catch(() => caches.match(req, { ignoreSearch: true }).then(h => h || caches.match('index.html'))));
});
