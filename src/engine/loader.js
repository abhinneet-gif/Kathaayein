/* KATHAYEIN — content loading and offline story packs.
   The app shell and universal config are cached by the service worker at install. Story packs are
   fetched only when a story is opened, and cached for offline play only when the player taps
   "Download" (Cache Storage "kathayein-stories-v1"). Removing a download never touches saves. */
(function () {
  const IT = window.IT = window.IT || {};
  const STORY_CACHE = 'kathayein-stories-v1';
  const packs = {};
  const BUNDLE = window.KATHAYEIN_BUNDLE || null; // single-file build: every content file is inside the page
  async function json(path) {
    if (BUNDLE) { if (!(path in BUNDLE)) throw new Error(`Missing ${path} in this build`); return JSON.parse(JSON.stringify(BUNDLE[path])); }
    const r = await fetch(path, { cache: 'no-cache' });
    if (!r.ok) throw new Error(`Could not load ${path} (${r.status})`);
    return r.json();
  }
  async function universal() {
    const [catalogue, progression, difficulty, currency, achievements, master] = await Promise.all(['content/catalogue.json', 'content/universal/progression.json', 'content/universal/difficulty.json', 'content/universal/currency.json', 'content/universal/achievements.json', 'content/universal/master-story.json'].map(json));
    return { catalogue, progression, difficulty, currency, achievements, master };
  }
  /* A pack is one file, or an index plus act files: { parts: ["acts/a01.json", …] } (paths relative to the pack).
     Each part holds { chapters: [...] }. Parts load together when the story is opened — never at site start. */
  const filesOf = entry => entry.files && entry.files.length ? entry.files : [entry.pack];
  const rel = (entry, p) => entry.pack.replace(/[^/]*$/, '') + p;
  async function fetchOrCache(path) {
    try { return await json(path); }
    catch (e) {
      if ('caches' in window) { const c = await caches.open(STORY_CACHE); const r = await c.match(path); if (r) return r.json(); }
      throw new Error('This story is not downloaded and you are offline. Connect once and tap Download to play it offline.');
    }
  }
  async function story(entry) {
    if (packs[entry.id]) return packs[entry.id];
    const p = await fetchOrCache(entry.pack);
    if (p.schema !== 3) throw new Error(`${entry.title} needs a newer version of Kathayein.`);
    if (p.parts) {
      const parts = await Promise.all(p.parts.map(f => fetchOrCache(rel(entry, f))));
      p.chapters = (p.chapters || []).concat(...parts.map(x => x.chapters || []));
      for (const x of parts) for (const k of ['characters', 'items', 'missions']) if (x[k]) p[k] = Object.assign(p[k] || {}, x[k]);
      delete p.parts;
    }
    return (packs[entry.id] = p);
  }
  const offlineCapable = () => !BUNDLE && 'caches' in window && 'serviceWorker' in navigator && window.top === window.self && location.protocol !== 'file:';
  // "Downloaded" means every file of the story is in the cache — a half-finished download never counts.
  async function isDownloaded(entry) { if (!('caches' in window)) return false; try { const c = await caches.open(STORY_CACHE); for (const f of filesOf(entry)) if (!(await c.match(f))) return false; return true; } catch (e) { return false; } }
  async function download(entry, onProgress) {
    const c = await caches.open(STORY_CACHE), files = filesOf(entry), got = [];
    for (const f of files) { // fetch and verify everything first, then store — an interrupted download stores nothing
      const r = await fetch(f, { cache: 'reload' });
      if (!r.ok) throw new Error('Download failed (' + r.status + '). Nothing was stored — try again.');
      const body = await r.text(); JSON.parse(body);
      got.push([f, body]); if (onProgress) onProgress(got.length, files.length);
    }
    for (const [f, body] of got) await c.put(f, new Response(body, { headers: { 'Content-Type': 'application/json' } }));
    return true;
  }
  async function remove(entry) { const c = await caches.open(STORY_CACHE); for (const f of filesOf(entry)) await c.delete(f); }
  let archive = null; // the Eternal Archive loads only when it is opened
  const loadArchive = async () => archive || (archive = await json('content/eternal-archive/archive.json'));
  IT.load = { universal, story, filesOf, archive: loadArchive, isDownloaded, download, remove, offlineCapable, STORY_CACHE, bundled: !!BUNDLE };
})();
