/* KATHAYEIN — versioned save migration between story-pack versions (Kathayein 2.0, spec §58).
   Rules: ids are never renamed in place; a newer pack either keeps every id the save uses (compatible),
   or declares a mapping here, or the save stays on the legacy pack. Nothing is ever chosen on the
   player's behalf: unmapped progress is never invented, only carried where the mapping is exact.
   Works in the browser (IT.migrate) and in Node (module.exports) for tests and tools. */
(function (root) {
  const IT = root.IT = root.IT || {};
  /* REGISTRY[storyId][fromVersion] = { to, chapters: {old: new}, items: {old: new}, flags: {old: new}, breaking }
     `breaking: true` means a 1.x playthrough cannot continue on the new pack; it stays on the legacy pack
     (content/stories/<dir>/legacy-<version>.json) unless the player chooses to start the expanded story. */
  const REGISTRY = {};

  function register(story, from, spec) { (REGISTRY[story] = REGISTRY[story] || {})[from] = spec; }

  // What a saved playthrough refers to — used to check whether a newer pack still contains all of it.
  function references(st) {
    const ch = new Set([st.ch, ...Object.keys(st.done || {}), ...Object.keys(st.skipped || {})].filter(Boolean));
    return { chapters: [...ch], items: Object.keys(st.items || {}), missions: Object.keys(st.missions || {}) };
  }
  function missing(st, pack) {
    const r = references(st), chapters = new Set((pack.chapters || []).map(c => c.id)), m = [];
    for (const c of r.chapters) if (!chapters.has(c)) m.push(`chapter ${c}`);
    for (const i of r.items) if (pack.items && !(i in pack.items)) m.push(`item ${i}`);
    for (const x of r.missions) if (pack.missions && !(x in pack.missions)) m.push(`mission ${x}`);
    const cur = (pack.chapters || []).find(c => c.id === st.ch);
    if (cur && st.node && cur.stages && !(st.node in cur.stages)) m.push(`stage ${st.ch}.${st.node}`);
    return m;
  }
  const mapKeys = (o, map) => { if (!o || !map) return o; const r = {}; for (const [k, v] of Object.entries(o)) r[map[k] || k] = v; return r; };

  /* Returns { status, st, notes }:
       'same'       — save already matches this pack version
       'compatible' — every id the save uses exists in the new pack; version bumped
       'mapped'     — a registered mapping was applied exactly
       'legacy'     — cannot be carried safely; keep playing on the legacy pack, or start the new version
     The input object is never modified; the caller saves `st` only if it accepts the result. */
  function story(st, pack) {
    if (!st || !pack) return { status: 'same', st, notes: [] };
    if (st.packVersion === pack.version) return { status: 'same', st, notes: [] };
    let s = JSON.parse(JSON.stringify(st)); const notes = [];
    const chain = REGISTRY[pack.id] || {}; let v = s.packVersion, guard = 0;
    while (v !== pack.version && chain[v] && guard++ < 20) {
      const m = chain[v];
      if (m.breaking) return { status: 'legacy', st, notes: [`version ${v} → ${m.to} changes the story's structure`] };
      if (m.chapters) { if (m.chapters[s.ch]) s.ch = m.chapters[s.ch]; s.done = mapKeys(s.done, m.chapters); s.skipped = mapKeys(s.skipped, m.chapters); if (m.chapters[s.ch] === undefined && s.node && m.stages && m.stages[`${st.ch}.${s.node}`]) s.node = m.stages[`${st.ch}.${s.node}`]; }
      if (m.items) s.items = mapKeys(s.items, m.items);
      if (m.flags) s.flags = mapKeys(s.flags, m.flags);
      notes.push(`mapped ${v} → ${m.to}`); v = s.packVersion = m.to;
    }
    const miss = missing(s, pack);
    if (miss.length) return { status: 'legacy', st, notes: notes.concat(`not in version ${pack.version}: ${miss.slice(0, 5).join(', ')}${miss.length > 5 ? '…' : ''}`) };
    s.packVersion = pack.version;
    return { status: notes.length ? 'mapped' : 'compatible', st: s, notes };
  }

  // Discovery keys follow a chapter rename too, so a player never earns the same discovery twice.
  function discoveryKey(storyId, key, fromVersion) {
    const m = (REGISTRY[storyId] || {})[fromVersion]; if (!m || !m.chapters) return key;
    return key.replace(/^(chapter-done:|choice:|stage:)([^:]+)/, (all, p, ch) => p + (m.chapters[ch] || ch));
  }

  IT.migrate = { story, missing, references, register, discoveryKey, REGISTRY };
  if (typeof module !== 'undefined' && module.exports) module.exports = IT.migrate;
})(typeof window !== 'undefined' ? window : globalThis);
