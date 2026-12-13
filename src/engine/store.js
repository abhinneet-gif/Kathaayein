/* KATHAYEIN — persistence.
   IndexedDB database "kathayein" (schema v1) with stores: profile, stories, ledger, meta.
   Every consequential action calls IT.store.commit(), which writes the profile, the touched story
   state and the reward ledger in ONE readwrite transaction (all-or-nothing). Writes are queued so
   two actions can never interleave. Falls back to localStorage, then memory, if IndexedDB is
   unavailable (some private modes / sandboxes). Settings live separately in localStorage. */
(function () {
  const IT = window.IT = window.IT || {};
  const DB = 'kathayein', VER = 1, LS = 'kathayein.fallback.v1', JR = 'kathayein.journal.v1';
  let db = null, mode = 'memory', queue = Promise.resolve(), onError = () => { };
  const mem = { profile: null, stories: {}, ledger: {}, meta: {} };
  /* Write-ahead journal. IndexedDB writes finish asynchronously, so a refresh in the same instant as a
     decision could lose it — and a lost decision could be made again. Every commit is therefore also
     written synchronously to localStorage first; it is replayed on the next load if IndexedDB missed it,
     and removed once IndexedDB has caught up. */
  let seq = 0, jr = null;
  function journal(c) {
    if (mode !== 'idb') return;
    jr = jr || { stories: {} }; jr.seq = ++seq; jr.profile = c.profile; jr.ledger = c.ledger;
    if (c.storyId) jr.stories[c.storyId] = c.deleteStory ? null : c.story;
    try { localStorage.setItem(JR, JSON.stringify(jr)); } catch (e) { /* full: IndexedDB still has it moments later */ }
    return jr.seq;
  }
  function clearJournal(upTo) { if (upTo == null || upTo === seq) { jr = null; try { localStorage.removeItem(JR); } catch (e) { } } }

  function openDB() {
    return new Promise(res => {
      if (!('indexedDB' in window)) return res(null);
      let r; try { r = indexedDB.open(DB, VER); } catch (e) { return res(null); }
      r.onupgradeneeded = () => { const d = r.result; ['profile', 'stories', 'ledger', 'meta'].forEach(s => { if (!d.objectStoreNames.contains(s)) d.createObjectStore(s); }); };
      r.onsuccess = () => res(r.result);
      r.onerror = () => res(null);
      r.onblocked = () => res(null);
      setTimeout(() => res(null), 4000);
    });
  }
  const reqP = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });

  async function init(errorHandler) {
    onError = errorHandler || onError;
    db = await openDB();
    if (db) { mode = 'idb'; return; }
    try { localStorage.setItem(LS + '.probe', '1'); localStorage.removeItem(LS + '.probe'); mode = 'ls'; } catch (e) { mode = 'memory'; }
  }
  async function loadAll() {
    if (mode === 'idb') {
      const tx = db.transaction(['profile', 'stories', 'ledger', 'meta'], 'readonly');
      const profile = await reqP(tx.objectStore('profile').get('me'));
      const ledger = (await reqP(tx.objectStore('ledger').get('me'))) || {};
      const keys = await reqP(tx.objectStore('stories').getAllKeys()), vals = await reqP(tx.objectStore('stories').getAll());
      const stories = {}; keys.forEach((k, i) => stories[k] = vals[i]);
      let j = null; try { j = JSON.parse(localStorage.getItem(JR) || 'null'); } catch (e) { }
      if (j && j.profile && (!profile || (j.profile.updatedAt || 0) >= (profile.updatedAt || 0))) {
        for (const [k, v] of Object.entries(j.stories || {})) { if (v === null) delete stories[k]; else stories[k] = v; }
        const merged = { profile: j.profile, stories, ledger: j.ledger || ledger };
        await replaceAll(merged); // makes IndexedDB match and clears the journal
        return merged;
      }
      clearJournal();
      return { profile, stories, ledger };
    }
    if (mode === 'ls') { try { const v = JSON.parse(localStorage.getItem(LS) || 'null'); if (v) return v; } catch (e) { onError('corrupt'); } }
    return { profile: mem.profile, stories: mem.stories, ledger: mem.ledger };
  }
  /* atomic commit: profile + ledger + (optionally) one story state, or a story deletion */
  function commit({ profile, ledger, storyId, story, deleteStory }) {
    const my = journal({ profile, ledger, storyId, story, deleteStory });
    queue = queue.then(() => new Promise(res => {
      mem.profile = profile; mem.ledger = ledger; if (storyId) { if (deleteStory) delete mem.stories[storyId]; else mem.stories[storyId] = story; }
      if (mode === 'idb') {
        let tx; try { tx = db.transaction(['profile', 'stories', 'ledger'], 'readwrite'); } catch (e) { onError('write', e); return res(false); }
        tx.objectStore('profile').put(profile, 'me'); tx.objectStore('ledger').put(ledger, 'me');
        if (storyId) deleteStory ? tx.objectStore('stories').delete(storyId) : tx.objectStore('stories').put(story, storyId);
        tx.oncomplete = () => { clearJournal(my); res(true); };
        tx.onerror = tx.onabort = () => { onError(tx.error && tx.error.name === 'QuotaExceededError' ? 'quota' : 'write', tx.error); res(false); };
        return;
      }
      if (mode === 'ls') { try { localStorage.setItem(LS, JSON.stringify({ profile: mem.profile, stories: mem.stories, ledger: mem.ledger })); } catch (e) { onError(e && e.name === 'QuotaExceededError' ? 'quota' : 'write', e); return res(false); } }
      res(true);
    }));
    return queue;
  }
  async function replaceAll({ profile, stories, ledger }) {
    queue = queue.then(async () => {
      if (mode === 'idb') {
        const tx = db.transaction(['profile', 'stories', 'ledger'], 'readwrite');
        tx.objectStore('stories').clear(); tx.objectStore('profile').put(profile, 'me'); tx.objectStore('ledger').put(ledger, 'me');
        for (const [k, v] of Object.entries(stories)) tx.objectStore('stories').put(v, k);
        await new Promise((res, rej) => { tx.oncomplete = res; tx.onerror = tx.onabort = () => rej(tx.error); });
        seq++; clearJournal();
      } else if (mode === 'ls') localStorage.setItem(LS, JSON.stringify({ profile, stories, ledger }));
      Object.assign(mem, { profile, stories, ledger });
    });
    return queue;
  }
  async function meta(key, value) {
    if (mode !== 'idb') { if (value === undefined) return mem.meta[key]; mem.meta[key] = value; return; }
    const tx = db.transaction('meta', value === undefined ? 'readonly' : 'readwrite');
    if (value === undefined) return reqP(tx.objectStore('meta').get(key));
    tx.objectStore('meta').put(value, key); return new Promise(r => tx.oncomplete = r);
  }
  async function wipe() {
    queue = queue.then(async () => {
      if (mode === 'idb') { const tx = db.transaction(['profile', 'stories', 'ledger'], 'readwrite'); ['profile', 'stories', 'ledger'].forEach(s => tx.objectStore(s).clear()); await new Promise(r => tx.oncomplete = r); }
      if (mode === 'ls') localStorage.removeItem(LS);
      seq++; clearJournal();
      mem.profile = null; mem.stories = {}; mem.ledger = {};
    });
    return queue;
  }

  /* ── export / import ── */
  const MAX_IMPORT = 5 * 1024 * 1024;
  function exportBlob(profile, stories, ledger) { return { app: 'kathayein', schema: 3, exportedAt: new Date().toISOString(), profile, stories, ledger }; }
  function validateImport(text, known) {
    if (typeof text !== 'string' || text.length > MAX_IMPORT) throw new Error('The file is too large to be a Kathayein save.');
    let o; try { o = JSON.parse(text); } catch (e) { throw new Error('This is not a valid save file (it is not JSON).'); }
    if (!o || o.app !== 'kathayein' || typeof o.schema !== 'number') throw new Error('This file is not a Kathayein save.');
    if (o.schema > 3) throw new Error('This save comes from a newer version of Kathayein. Update the app first.');
    const p = o.profile; if (!p || typeof p !== 'object') throw new Error('The save has no player profile.');
    const num = (v, d = 0) => Number.isFinite(v) && v >= 0 ? Math.floor(v) : d;
    p.xp = num(p.xp); p.mudras = num(p.mudras); p.level = 1;
    ['discoveries', 'ach', 'unlocks', 'completed', 'counters', 'peaks', 'multiverse'].forEach(k => { if (typeof p[k] !== 'object' || !p[k] || Array.isArray(p[k])) p[k] = {}; });
    p.name = String(p.name || 'Pathik').slice(0, 24);
    const stories = {};
    for (const [id, s] of Object.entries(o.stories || {})) {
      if (!known.stories.includes(id)) continue;
      if (!s || typeof s !== 'object' || !known.difficulties.includes(s.difficulty)) throw new Error(`The saved ${id} playthrough is damaged.`);
      for (const k in s.items || {}) s.items[k] = num(s.items[k]);
      stories[id] = s;
    }
    return { profile: p, stories, ledger: (o.ledger && typeof o.ledger === 'object') ? o.ledger : {} };
  }

  /* ── migration from the previous ITIHĀSA save (localStorage 'itihasa.save.v2') ── */
  function readLegacy() { try { const v = localStorage.getItem('itihasa.save.v2'); return v ? JSON.parse(v) : null; } catch (e) { return null; } }

  IT.store = { init, loadAll, commit, replaceAll, meta, wipe, exportBlob, validateImport, readLegacy, get mode() { return mode; } };
})();
