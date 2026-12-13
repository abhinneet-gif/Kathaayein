/* KATHAYEIN — core engines (pure logic, no DOM). Works in the browser (window.IT) and in Node
   (module.exports) so the validator and unit tests run the exact same code.
     IT.rng   — seeded, persistable randomness
     IT.cond  — safe structured condition evaluator (no eval, explicit operators only)
     IT.fx    — transactional consequence engine (validate everything, then apply in order)
     IT.prog  — universal XP, levels, classes, discoveries, completion, achievements */
(function (root) {
  const IT = root.IT = root.IT || {};

  /* ───────── RNG ───────── */
  function hash(str) { let h = 2166136261 >>> 0; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; }
  function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  IT.rng = { hash, seeded: key => mulberry32(hash(String(key))), newSeed: () => (typeof crypto !== 'undefined' && crypto.getRandomValues) ? crypto.getRandomValues(new Uint32Array(1))[0] : Math.floor(Math.random() * 4294967296) };

  /* ───────── Conditions ───────── */
  function legacy(s) {
    const parts = s.split('&').map(x => x.trim()).map(c => {
      const neg = c[0] === '!'; if (neg) c = c.slice(1);
      const [k, v] = c.split(':'); let o;
      if (k === 'f') o = v === 'never' ? { never: true } : { flag: v };
      else if (k === 'r' || k === 'i') o = { item: v, min: 1 };
      else if (k === 's') { const m = v.match(/^(\w+)(>=|<=|>|<|==|!=)(-?\d+)$/); if (!m) throw new Error('Bad stat condition ' + c); o = { stat: m[1], op: m[2], value: +m[3] }; }
      else throw new Error('Unknown condition ' + c);
      return neg ? { not: o } : o;
    });
    return parts.length === 1 ? parts[0] : { all: parts };
  }
  const OPS = ['>=', '<=', '>', '<', '==', '!='];
  function cmp(a, op, b) {
    switch (op || '>=') { case '>=': return a >= b; case '<=': return a <= b; case '>': return a > b; case '<': return a < b; case '==': return a === b; case '!=': return a !== b; }
    throw new Error('Unknown operator ' + op);
  }
  const KEYS = ['all', 'any', 'not', 'always', 'never', 'flag', 'item', 'stat', 'mission', 'choice', 'outcome', 'difficulty', 'char', 'knows', 'location', 'time', 'level', 'mudras', 'achievement', 'ending', 'multiverse', 'fate'];
  /* X = { st: story state, profile, pov } */
  function test(c, X) {
    if (c == null) return true;
    if (typeof c === 'string') c = legacy(c);
    if (Array.isArray(c)) return c.every(x => test(x, X));
    const st = X.st || {}, pf = X.profile || {};
    if ('all' in c) return c.all.every(x => test(x, X));
    if ('any' in c) return c.any.some(x => test(x, X));
    if ('not' in c) return !test(c.not, X);
    if (c.always) return true;
    if (c.never) return false;
    if ('flag' in c) { const raw = (st.flags || {})[c.flag]; if (!('eq' in c)) return !!raw; return typeof c.eq === 'boolean' ? !!raw === c.eq : raw === c.eq; }
    if ('item' in c) { const q = (st.items || {})[c.item] || 0; return q >= (c.min ?? 1) && (c.max == null || q <= c.max); }
    if ('stat' in c) return cmp((st.attrs || {})[c.stat] || 0, c.op, c.value);
    if ('mission' in c) return ((st.missions || {})[c.mission] || 'unknown') === (c.status || 'complete');
    if ('choice' in c) return (st.picks || {})[c.choice] === c.is;
    if ('outcome' in c) return [].concat(c.in || c.is).includes((st.outcomes || {})[c.outcome]);
    if ('difficulty' in c) return [].concat(c.difficulty).includes(st.difficulty);
    if ('char' in c) return X.pov === c.char;
    if ('knows' in c) return !!((st.knowledge || {})[c.who || X.pov] || {})[c.knows];
    if ('fate' in c) return ((st.fate || {})[c.fate] || 'well') === (c.is || 'well');
    if ('location' in c) return st.location === c.location;
    if ('time' in c) return cmp(st.time || 0, c.time.op, c.time.value);
    if ('level' in c) return cmp(pf.level || 1, c.level.op, c.level.value);
    if ('mudras' in c) return cmp(pf.mudras || 0, c.mudras.op, c.mudras.value);
    if ('achievement' in c) return !!(pf.ach || {})[c.achievement];
    if ('ending' in c) { const [s, e] = c.ending.split(':'); return !!((pf.discoveries || {})[s] || {})['ending:' + e]; }
    if ('multiverse' in c) return !!(pf.multiverse || {})[c.multiverse];
    throw new Error('Unknown condition: ' + JSON.stringify(c));
  }
  /* static check used by the validator */
  function lint(c, refs, path, out) {
    if (c == null) return;
    if (typeof c === 'string') { try { c = legacy(c); } catch (e) { out.push(`${path}: ${e.message}`); return; } }
    if (Array.isArray(c)) return c.forEach((x, i) => lint(x, refs, `${path}[${i}]`, out));
    const k = Object.keys(c).find(x => KEYS.includes(x));
    if (!k) return out.push(`${path}: no known condition operator in ${JSON.stringify(c)}`);
    if (k === 'all' || k === 'any') return c[k].forEach((x, i) => lint(x, refs, `${path}.${k}[${i}]`, out));
    if (k === 'not') return lint(c.not, refs, path + '.not', out);
    if (k === 'stat' && refs.attributes && !(c.stat in refs.attributes)) out.push(`${path}: unknown attribute ${c.stat}`);
    if (k === 'stat' && c.op && !OPS.includes(c.op)) out.push(`${path}: unknown operator ${c.op}`);
    if (k === 'item' && refs.items && !(c.item in refs.items)) out.push(`${path}: unknown item ${c.item}`);
    if (k === 'mission' && refs.missions && !(c.mission in refs.missions)) out.push(`${path}: unknown mission ${c.mission}`);
    if (k === 'flag' && refs.flagsSet && !refs.flagsSet.has(c.flag)) out.push(`${path}: flag "${c.flag}" is tested but never set (warning)`);
  }
  IT.cond = { test, legacy, lint, KEYS, OPS };

  /* ───────── Consequences ─────────
     Processing order is the array order. Pass 1 validates every effect against a scratch copy;
     if any fails, nothing is applied. Pass 2 is the commit on a deep copy that replaces the state.
     Story-local effects change the story state; universal effects (xp, mudras, multiverse,
     unlockStory, achievement) are returned as `universal` events for the progression engine,
     which grants them through the reward ledger exactly once. */
  const clone = o => JSON.parse(JSON.stringify(o));
  const UNIVERSAL = ['xp', 'mudras', 'multiverse', 'unlockStory', 'achievement'];
  const EFFECT_OPS = ['stat', 'flag', 'item', 'mission', 'knowledge', 'chronicle', 'currency', 'time', 'location', 'fate', 'switch', 'transfer', ...UNIVERSAL];
  function applyEffects(effects, st, def) {
    const s = clone(st), events = [], universal = [];
    for (const k of ['attrs', 'flags', 'items', 'missions', 'knowledge', 'currencies', 'fate', 'itemStates']) s[k] = s[k] || {};
    for (const [i, e] of (effects || []).entries()) {
      const fail = msg => ({ ok: false, error: `effect ${i} (${e.op}): ${msg}` });
      switch (e.op) {
        case 'stat': {
          const a = def && def.attributes && def.attributes[e.id]; if (def && !a) return fail('unknown attribute ' + e.id);
          const before = s.attrs[e.id] || 0; let v = 'set' in e ? e.set : before + (e.add || 0);
          if (a) v = Math.max(a.min ?? -Infinity, Math.min(a.max ?? Infinity, v));
          s.attrs[e.id] = v; if (v !== before) events.push({ type: 'stat', id: e.id, delta: v - before }); break;
        }
        case 'flag': s.flags[e.id] = e.value ?? true; events.push({ type: 'flag', id: e.id }); break;
        case 'item': {
          if (def && def.items && !def.items[e.id]) return fail('unknown item ' + e.id);
          const q = s.items[e.id] || 0, d = (e.add || 0) - (e.remove || 0);
          if (q + d < 0) return fail(`not enough ${e.id} (have ${q}, need ${-d})`);
          const cap = def && def.items && def.items[e.id] && def.items[e.id].max;
          if (cap && q + d > cap) return fail(`${e.id} is limited to ${cap}`);
          if (d > 0 && q > 0 && def && def.items && def.items[e.id] && def.items[e.id].unique) break; // never duplicate a unique item
          s.items[e.id] = q + d; if (!s.items[e.id]) delete s.items[e.id];
          s.itemStates[e.id] = d > 0 ? 'acquired' : (e.state || 'used');
          events.push({ type: 'item', id: e.id, delta: d }); break;
        }
        case 'transfer': { // move an item between owners inside one story; never duplicates
          const own = s.owners = s.owners || {}; const cur = own[e.id] || 'shared';
          if (e.from && cur !== e.from) return fail(`${e.id} is not owned by ${e.from}`);
          own[e.id] = e.to; events.push({ type: 'transfer', id: e.id, to: e.to }); break;
        }
        case 'mission': s.missions[e.id] = e.status || 'complete'; events.push({ type: 'mission', id: e.id, status: s.missions[e.id] }); break;
        case 'chronicle': (s.chronicle = s.chronicle || {})[e.id] = true; events.push({ type: 'chronicle', id: e.id }); break;
        case 'knowledge': { const who = e.who || s.pov || 'party'; (s.knowledge[who] = s.knowledge[who] || {})[e.id] = true; events.push({ type: 'knowledge', id: e.id, who }); break; }
        case 'currency': {
          const b = s.currencies[e.id] || 0, d = (e.add || 0) - (e.sub || 0);
          if (b + d < 0) return fail(`not enough ${e.id}`);
          s.currencies[e.id] = b + d; events.push({ type: 'currency', id: e.id, delta: d }); break;
        }
        case 'time': s.time = (s.time || 0) + (e.advance || 0); events.push({ type: 'time', advance: e.advance }); break;
        case 'location': s.location = e.id; (s.locations = s.locations || {})[e.id] = e.state || 'accessible'; events.push({ type: 'location', id: e.id }); break;
        case 'fate': s.fate[e.char] = e.state; events.push({ type: 'fate', char: e.char, state: e.state }); break;
        case 'switch': s.pov = e.char; events.push({ type: 'switch', char: e.char }); break;
        default:
          if (UNIVERSAL.includes(e.op)) { universal.push(e); break; }
          return fail('unknown operation');
      }
    }
    return { ok: true, st: s, events, universal };
  }
  IT.fx = { apply: applyEffects, OPS: EFFECT_OPS, UNIVERSAL };

  /* ───────── Progression ───────── */
  const P = { cfg: null };
  P.configure = cfg => { P.cfg = cfg; };
  P.levelFor = xp => { const t = P.cfg.progression.thresholds; let L = 1; for (let i = 0; i < t.length; i++) if (xp >= t[i]) L = i + 1; return L; };
  P.classFor = L => (P.cfg.progression.classes.find(c => L >= c.from && L <= c.to) || {}).n;
  P.bounds = L => { const t = P.cfg.progression.thresholds; return { lo: t[L - 1], hi: t[L] ?? t[L - 1] }; };
  P.mult = d => (P.cfg.difficulty.levels[d] || { xp: 1 }).xp;
  /* grant XP once per reward id (+difficulty). Returns the granted amount and any level-ups. */
  P.award = (pf, ledger, id, base, difficulty, perDifficulty = true) => {
    const key = perDifficulty && difficulty ? `${id}@${difficulty}` : id;
    if (ledger[key]) return { xp: 0, levels: [] };
    const xp = Math.round(base * (difficulty ? P.mult(difficulty) : 1));
    ledger[key] = { at: Date.now(), xp };
    const before = pf.level || 1; pf.xp = (pf.xp || 0) + xp; pf.level = P.levelFor(pf.xp);
    const levels = [];
    for (let L = before + 1; L <= pf.level; L++) {
      levels.push(L);
      const lk = `level:${L}`; if (!ledger[lk]) { const m = P.cfg.progression.levelUpReward.mudras || 0; ledger[lk] = { at: Date.now(), mudras: m }; pf.mudras += m; }
    }
    return { xp, levels };
  };
  P.grantMudras = (pf, ledger, id, n) => { if (ledger[id]) return 0; ledger[id] = { at: Date.now(), mudras: n }; pf.mudras += n; pf.counters.maxMudras = Math.max(pf.counters.maxMudras || 0, pf.mudras); return n; };
  P.discover = (pf, story, key) => { const d = (pf.discoveries[story] = pf.discoveries[story] || {}); if (d[key]) return false; d[key] = Date.now(); return true; };
  /* every uniquely discoverable thing in a pack */
  P.discoverables = pack => {
    const keys = [];
    const seenChars = new Set();
    for (const ch of pack.chapters) {
      keys.push(`chapter-done:${ch.id}`);
      (ch.pov.chars || []).forEach(c => seenChars.add(c));
      for (const [nid, n] of Object.entries(ch.stages)) {
        if (!n.if) keys.push(`stage:${ch.id}:${nid}`);
        if (n.char) seenChars.add(n.char);
        if (n.whatIf) keys.push(`whatif:${ch.id}:${nid}`);
        (n.choices || []).forEach((c, i) => { if (!c.req) keys.push(`choice:${ch.id}:${nid}:${i}`); });
      }
    }
    Object.keys(pack.items).forEach(k => keys.push(`item:${k}`));
    Object.keys(pack.missions).forEach(k => keys.push(`mission:${k}`));
    Object.keys(pack.endings).forEach(k => keys.push(`ending:${k}`));
    [...seenChars].filter(c => pack.characters[c]).forEach(c => keys.push(`char:${c}`));
    Object.keys(pack.chronicle || {}).forEach(k => keys.push(`chronicle:${k}`));
    (pack.origins || []).forEach(o => keys.push(`origin:${o.id}`));
    Object.keys(pack.locations || {}).forEach(k => keys.push(`location:${k}`));
    return keys;
  };
  P.completion = (pf, storyId, total) => { const d = pf.discoveries[storyId] || {}; const n = Object.keys(d).filter(k => !k.startsWith('chapter:') && !k.startsWith('story-done') && !k.startsWith('mission-seen:') && !k.startsWith('origin-done:')).length; return total ? Math.min(100, Math.floor(n / total * 1000) / 10) : 0; };
  /* achievement rules (data-driven, see content/universal/achievements.json) */
  function rule(r, pf, X) {
    if (r.any) return r.any.some(x => rule(x, pf, X));
    if (r.all) return r.all.every(x => rule(x, pf, X));
    if (r.disc) { const d = pf.discoveries[r.disc.story] || {}; return r.disc.keys.every(k => d[k]); }
    if (r.discAny) { const d = pf.discoveries[r.discAny.story] || {}; return r.discAny.keys.some(k => d[k]); }
    if (r.discCount) { let n = 0; for (const s in pf.discoveries) for (const k in pf.discoveries[s]) if (k.startsWith(r.discCount.prefix)) n++; return n >= r.discCount.gte; }
    if (r.counter) return (pf.counters[r.counter] || 0) >= r.gte;
    if (r.peak) return (((pf.peaks || {})[r.peak.story] || {})[r.peak.attr] || 0) >= r.peak.gte;
    if (r.completion) return X.completion(r.completion.story) >= r.completion.gte;
    if (r.storyOn) return !!((((pf.completed || {})[r.storyOn.story] || {}).difficulties || {})[r.storyOn.difficulty]);
    if (r.completedOn) return Object.values(pf.completed || {}).some(c => (c.difficulties || {})[r.completedOn]);
    if (r.level) return (pf.level || 1) >= r.level;
    if (r.streak) return (pf.chakra.streak || 0) >= r.streak;
    if (r.daily) return ((pf.daily || {}).best || 0) >= r.daily;
    if (r.always) return true;
    if (r.unlocks) return Object.values(pf.unlocks || {}).some(u => Object.keys(u.chapters || {}).length >= r.unlocks);
    return false;
  }
  P.checkAchievements = (pf, list, X) => list.filter(a => !pf.ach[a.id] && rule(a.rule, pf, X)).map(a => { pf.ach[a.id] = { at: Date.now(), claimed: false }; return a; });
  P.rule = rule;
  IT.prog = P;

  /* ───────── Cosmic Churning (Samudra Manthan) — pure calculation, shared by the game, the validator and simulations.
     w: world values {coop, devaMorale, asuraMorale, devaEnd, asuraEnd, vasukiEnd, mandara, ocean, progress, stability}
     inp: {deva, asura (requested 0–100), pace, ctrl: 'deva'|'asura'|'none', influence, phase: 'pre'|'post', difficulty, rng}
     cfg: pack.churn (all numbers configurable). Returns {w, acc, report, flags}. */
  const CH = {};
  const r5 = v => Math.round(v / 5) * 5, cl = (v, a, b) => Math.max(a, Math.min(b, v));
  CH.cap = (w, f, inp, cfg) => {
    const morale = f === 'deva' ? w.devaMorale : w.asuraMorale, end = f === 'deva' ? w.devaEnd : w.asuraEnd;
    if (end <= 0) return 0;
    const res = (cfg.resistance || {})[inp.difficulty] ?? 5, own = inp.ctrl === f;
    let cap = cfg.capBase + morale * cfg.capMorale + w.coop * cfg.capCoop + (own ? cfg.ownBonus : (inp.influence - 50) / 5) - res;
    if (inp.difficulty === 'immersive' && morale < 40) cap -= 5; // contextual resistance
    return cl(r5(cap), 0, 100);
  };
  CH.cycle = (w0, inp, cfg) => {
    const w = Object.assign({}, w0), P = cfg.pace[inp.pace] || cfg.pace.balanced, tol = (cfg.tolerance || {})[inp.difficulty] ?? 20, report = [];
    const req = { deva: cl(r5(inp.deva), 0, 100), asura: cl(r5(inp.asura), 0, 100) };
    const acc = { deva: Math.min(req.deva, CH.cap(w, 'deva', inp, cfg)), asura: Math.min(req.asura, CH.cap(w, 'asura', inp, cfg)) };
    for (const f of ['deva', 'asura']) if (acc[f] < req[f]) report.push(`${f === 'deva' ? 'The Devas' : 'The Asuras'} would give only ${acc[f]} of the ${req[f]} asked.`);
    const imb = Math.abs(acc.deva - acc.asura), avg = (acc.deva + acc.asura) / 2;
    const coordF = .40 + w.coop / 100 * .60, balF = Math.max(.20, 1 - imb / 100), stabF = .50 + w.mandara / 100 * .50, endF = .40 + w.vasukiEnd / 100 * .60;
    let prog = avg > 0 ? Math.max(1, Math.round(cfg.base * (avg / 100) * P.prog * coordF * balF * stabF * endF)) : 0;
    w.progress = Math.min(1000, w.progress + prog);
    w.devaEnd = cl(w.devaEnd - Math.ceil(acc.deva / 12 * P.end), 0, 100);
    w.asuraEnd = cl(w.asuraEnd - Math.ceil(acc.asura / 12 * P.end), 0, 100);
    w.vasukiEnd = cl(w.vasukiEnd - (avg > 0 ? Math.ceil(avg / 15 * P.end + imb / 20) : 0), 0, 100);
    let ds = imb <= tol ? P.steady : -Math.ceil((imb - tol) / cfg.imbalanceDivisor);
    if (inp.pace === 'intense' && w.mandara < 60) ds -= 2;
    if (w.ocean > 70) ds -= 2;
    if (inp.phase === 'pre') ds = Math.min(ds, 0) - cfg.preDecay; // nothing yet holds the mountain up
    w.mandara = cl(w.mandara + ds, 0, 100);
    w.ocean = cl(Math.round(w.progress / 10) + (inp.pace === 'intense' ? 10 : 0), 0, 100);
    if (imb > tol) { w.coop = cl(w.coop - 2, 0, 100); report.push('The uneven pull frays tempers on both sides.'); }
    else if (avg >= 40) w.coop = cl(w.coop + 1, 0, 100);
    for (const [f, m] of [['devaEnd', 'devaMorale'], ['asuraEnd', 'asuraMorale']]) w[m] = cl(w[m] + (w[f] < 30 ? -2 : imb <= tol && avg >= 40 ? 1 : 0), 0, 100);
    let event = null;
    const sev = (cfg.eventChance || {})[inp.difficulty] ?? .12, chance = inp.difficulty === 'immersive' ? sev * (.5 + w.ocean / 100) : sev;
    if (inp.rng && avg > 0 && inp.rng() < chance && cfg.events && cfg.events.length) {
      event = cfg.events[Math.floor(inp.rng() * cfg.events.length)];
      for (const [k, v] of Object.entries(event.fx || {})) if (k in w) w[k] = cl(w[k] + v, 0, k === 'progress' ? 1000 : 100);
      report.push(event.t);
    }
    w.stability = cl(Math.round((w.stability * 3 + (w.mandara + w.coop + (100 - w.ocean)) / 3) / 4), 0, 100);
    const flags = { exhausted: w.devaEnd <= 0 || w.asuraEnd <= 0 || w.vasukiEnd <= 0, unstable: inp.phase === 'post' && w.mandara < (cfg.unstableBelow ?? 15), collapse: w.coop <= (cfg.collapseAt ?? 0) && w0.coop > 0, productive: prog > 0, imbalance: imb, event: !!event };
    return { w, acc, req, prog, imb, avg, report, flags };
  };
  CH.recover = (w0, kind, cfg, difficulty) => {
    const w = Object.assign({}, w0), eff = (cfg.recoveryEfficiency || {})[difficulty] ?? 1, R = cfg.recovery[kind];
    for (const [k, v] of Object.entries(R.gain)) w[k] = cl(w[k] + Math.round(v * eff), 0, 100);
    return w;
  };
  CH.WORLD = ['coop', 'devaMorale', 'asuraMorale', 'devaEnd', 'asuraEnd', 'vasukiEnd', 'mandara', 'ocean', 'progress', 'stability'];
  IT.churn = CH;


  if (typeof module !== 'undefined') module.exports = IT;
})(typeof window !== 'undefined' ? window : globalThis);
