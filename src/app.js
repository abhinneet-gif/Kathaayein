/* KATHAYEIN — application: boot, routing, screens and the stage-execution flow.
   Story rules live in content packs; this file only interprets them through IT.cond / IT.fx / IT.prog. */
(() => {
  const IT = window.IT, t = k => IT.t(k);
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const app = $('#app');
  let U, CAT, P, L, ST = {}, SET, readOnly = false, view = 'home';
  const PACKS = {};
  const SKEY = 'kathayein.settings.v1';
  const DEF = { lang: 'en', narrate: true, music: true, vol: .5, sfx: true, sfxVol: .6, rate: .95, voice: '', muted: false, textSize: 1, reveal: true, confirm: true, reduceMotion: false };

  /* ───────── settings (device-local, localStorage) ───────── */
  function loadSettings() { try { SET = Object.assign({}, DEF, JSON.parse(localStorage.getItem(SKEY) || '{}')); } catch (e) { SET = Object.assign({}, DEF); } }
  function saveSettings() { try { localStorage.setItem(SKEY, JSON.stringify(SET)); } catch (e) { } applySettings(); }
  function applySettings() {
    IT.i18n.set(SET.lang);
    document.documentElement.style.setProperty('--ts', SET.textSize);
    document.documentElement.classList.toggle('rm', !!SET.reduceMotion);
    IT.audio && IT.audio.configure(SET);
  }

  /* ───────── timers (cleared on every navigation) ───────── */
  let cleanups = [];
  const clearAll = () => { cleanups.forEach(f => f()); cleanups = []; IT.audio.stop(); };
  const every = (fn, ms) => { const id = setInterval(fn, ms); cleanups.push(() => clearInterval(id)); return id; };
  const after = (fn, ms) => { const id = setTimeout(fn, ms); cleanups.push(() => clearTimeout(id)); return id; };

  function toast(msg, kind = '') {
    let box = $('#toasts');
    if (!box) { box = document.createElement('div'); box.id = 'toasts'; box.setAttribute('aria-live', 'polite'); document.body.appendChild(box); }
    while (box.children.length >= 3) box.firstChild.remove();
    const el = document.createElement('div'); el.className = 'toast ' + kind; el.innerHTML = msg; box.appendChild(el);
    setTimeout(() => el.classList.add('out'), 3400); setTimeout(() => el.remove(), 4000);
  }
  const M = (n = 18) => IT.icon('mudra', n, 'mud-ic');

  /* ───────── profile, ledger, story states ───────── */
  const catEntry = id => CAT.stories.find(s => s.id === id);
  // Stories still in development are listed only in preview mode (?preview=1 turns it on, ?preview=0 off).
  const PREVIEW = (() => { try { const q = new URLSearchParams(location.search).get('preview'); if (q === '1' || q === '0') localStorage.setItem('kathayein.preview', q); return localStorage.getItem('kathayein.preview') === '1'; } catch (e) { return false; } })();
  const playable = () => CAT.stories.filter(s => s.status === 'playable' || (PREVIEW && s.status === 'preview'));
  function newProfile() {
    const start = U.currency.universal.start;
    return { schema: 3, id: 'p' + IT.rng.newSeed().toString(36), name: 'Pathik', avatar: null, title: null, createdAt: Date.now(), updatedAt: Date.now(), xp: 0, level: 1, mudras: start, chakra: { last: null, extra: 0, streak: 0, rot: 0 }, counters: { firstTry: 0, retries: 0, timeouts: 0, spins: 0, hit10: 0, hitAgain: 0, maxMudras: start, exceptional: 0 }, daily: { last: null, day: 0, streak: 0, best: 0 }, ach: {}, discoveries: {}, unlocks: {}, completed: {}, peaks: {}, multiverse: {}, master: {}, lastStory: null };
  }
  function normalizeProfile() {
    const d = newProfile();
    for (const k in d) if (P[k] === undefined) P[k] = d[k];
    P.counters = Object.assign(d.counters, P.counters); P.chakra = Object.assign(d.chakra, P.chakra); P.daily = Object.assign(d.daily, P.daily);
    P.level = IT.prog.levelFor(P.xp);
  }
  function newStoryState(pack, difficulty, prev, originId) {
    const attrs = {}; for (const [k, a] of Object.entries(pack.attributes)) attrs[k] = a.start || 0;
    const origin = (pack.origins || []).find(o => o.id === originId) || null, dcfg = (pack.difficulty || {})[difficulty] || {};
    if (origin) Object.assign(attrs, origin.attrs || {}, origin.world || {});
    if (origin && dcfg.attrShift) for (const k of Object.keys(origin.attrs || {})) attrs[k] = Math.max(0, Math.min(100, attrs[k] + dcfg.attrShift));
    return { schema: 3, story: pack.id, packVersion: pack.version, seed: IT.rng.newSeed(), difficulty, playthrough: (prev ? prev.playthrough : 0) + 1, startedAt: Date.now(), updatedAt: Date.now(), ch: origin ? origin.start : pack.chapters[0].id, node: null, origin: origin ? origin.id : null, skipped: {}, chronicle: {}, locations: {}, phase: 'intro', attempt: null, timerLeft: null, attrs, flags: {}, items: {}, itemStates: {}, missions: {}, knowledge: {}, currencies: {}, fate: {}, location: null, time: 0, picks: {}, fails: {}, outcomes: {}, done: {}, ending: null, finished: false, history: [], pov: origin ? origin.char : null, ...(origin && origin.flags ? { flags: Object.assign({}, origin.flags) } : {}), ...(origin || dcfg.startItems ? { items: Object.assign({}, dcfg.startItems || {}, (origin || {}).items || {}) } : {}) };
  }
  let saveErrShown = false;
  function storageError(kind) { if (saveErrShown) return; saveErrShown = true; toast(kind === 'quota' ? 'Storage is full — progress could not be saved. Export your progress from Settings.' : 'Progress could not be saved on this device. Export your progress from Settings to keep it safe.', 'down'); }
  function save(sid) {
    if (readOnly) return Promise.resolve(false);
    P.updatedAt = Date.now(); if (sid && ST[sid]) ST[sid].updatedAt = Date.now();
    const p = IT.store.commit({ profile: P, ledger: L, storyId: sid, story: sid ? ST[sid] : undefined });
    cloudSchedule(); return p;
  }

  /* ───────── universal rewards ───────── */
  const xpTable = () => U.progression.xp;
  function giveXP(rewardId, kind, difficulty, perDifficulty = true) {
    const r = IT.prog.award(P, L, rewardId, xpTable()[kind], difficulty, perDifficulty);
    if (r.xp) { floatXP(r.xp); }
    r.levels.forEach(Lv => { IT.audio.sfx('level'); toast(`${IT.icon('crown', 18)} Level ${Lv} — ${IT.prog.classFor(Lv)}`, 'relic'); });
    updateChips();
  }
  let xpAcc = 0, xpTimer;
  function floatXP(n) { xpAcc += n; clearTimeout(xpTimer); xpTimer = setTimeout(() => { toast(`+${xpAcc} XP`, 'xp'); xpAcc = 0; }, 350); }
  const totals = sid => (catEntry(sid) || {}).totals?.discoverables || 0;
  const completion = sid => IT.prog.completion(P, sid, totals(sid));
  function discover(sid, key) { return IT.prog.discover(P, sid, key); }
  function checkMastery(sid) { if (completion(sid) >= 100) giveXP(`mastery:${sid}`, 'storyMastery', null, false); }
  function checkAch() {
    const got = IT.prog.checkAchievements(P, U.achievements.list, { completion });
    got.slice(0, 2).forEach(a => toast(`${IT.icon('trophy', 18)} ${t('achievements').replace(/s$/, '')}: <b>${esc(a.n)}</b>`, 'hidden'));
    if (got.length) { IT.audio.sfx('reward'); updateChips(); }
    return got.length;
  }

  /* ───────── chrome: top bar + bottom nav ───────── */
  const spinsLeft = () => (P.chakra.last !== istDay() ? 1 : 0) + P.chakra.extra;
  function top(backLabel, title) {
    return `<header class="top">${backLabel ? `<button class="btn ghost" id="back">← ${esc(backLabel)}</button>` : `<span class="brand">KATHAYEIN</span>`}${title ? `<span class="brand sub">${esc(title)}</span>` : '<span></span>'}<div class="tools"><button class="chip-btn" id="mud" aria-label="${t('karmaChakra')}">${M(20)}<span class="mud-n">${P.mudras}</span><i class="spin-dot" ${spinsLeft() ? '' : 'hidden'}></i></button><button class="btn ghost ic" id="tnar" aria-pressed="${SET.narrate && !SET.muted}" aria-label="${t('narration')}" title="${t('narration')}">${IT.icon(SET.narrate && !SET.muted ? 'narrate' : 'narrate-off', 20)}</button><button class="btn ghost ic" id="tmus" aria-pressed="${SET.music && !SET.muted}" aria-label="${t('music')}" title="${t('music')}">${IT.icon(SET.music && !SET.muted ? 'music' : 'music-off', 20)}</button><button class="btn ghost ic" id="tset" aria-label="${t('settings')}">${IT.icon('gear', 20)}</button></div></header>`;
  }
  const NAV = [['home', 'home'], ['library', 'library'], ['collection', 'gem'], ['achievements', 'trophy'], ['profile', 'user']];
  const nav = () => `<nav class="bnav" aria-label="Main">${NAV.map(([k, i]) => `<button class="${view === k ? 'on' : ''}" data-nav="${k}" aria-current="${view === k ? 'page' : 'false'}">${IT.icon(i, 22)}<span>${t(k)}</span>${k === 'achievements' ? '<i class="ach-dot" hidden></i>' : k === 'home' ? '<i class="ach-dot day-dot" hidden></i>' : ''}</button>`).join('')}</nav>`;
  function bindChrome(onBack) {
    const b = $('#back'); if (b) b.onclick = onBack;
    $('#mud').onclick = chakra; $('#tset').onclick = () => go('settings');
    $('#tnar').onclick = () => { if (SET.muted) SET.muted = false; SET.narrate = !SET.narrate; saveSettings(); if (!SET.narrate) IT.audio.stop(); refreshToggles(); toast(SET.narrate ? 'Narration on' : 'Narration off'); };
    $('#tmus').onclick = () => { if (SET.muted) SET.muted = false; SET.music = !SET.music; saveSettings(); IT.audio.unlock(SET); refreshToggles(); toast(SET.music ? 'Music on' : 'Music off'); };
    $$('[data-nav]').forEach(x => x.onclick = () => go(x.dataset.nav));
    updateChips();
  }
  function refreshToggles() {
    const n = $('#tnar'), m = $('#tmus');
    if (n) { n.innerHTML = IT.icon(SET.narrate && !SET.muted ? 'narrate' : 'narrate-off', 20); n.setAttribute('aria-pressed', SET.narrate && !SET.muted); }
    if (m) { m.innerHTML = IT.icon(SET.music && !SET.muted ? 'music' : 'music-off', 20); m.setAttribute('aria-pressed', SET.music && !SET.muted); }
  }
  function updateChips() {
    $$('.mud-n').forEach(e => e.textContent = P.mudras);
    $$('.spin-dot').forEach(e => e.hidden = !spinsLeft());
    $$('.ach-dot:not(.day-dot)').forEach(e => e.hidden = !Object.values(P.ach).some(a => !a.claimed));
    $$('.day-dot').forEach(e => e.hidden = !dailyState().available);
  }
  function go(name, arg) {
    clearAll(); view = name; window.scrollTo(0, 0);
    ({ home, library, collection, achievements, profile, settings })[name](arg);
  }

  /* ───────── art helpers ───────── */
  function charDef(sid, cid) { const p = PACKS[sid]; return p && p.characters[cid]; }
  function portraitOf(sid, cid, size = 96, cls = '') {
    const c = charDef(sid, cid); if (c) return IT.portrait(c.portrait, { size, cls, label: c.n });
    const e = catEntry(sid); if (e && e.coverPortraits && e.coverPortraits[cid]) return IT.portrait(e.coverPortraits[cid], { size, cls });
    return IT.silhouette({ size, cls });
  }
  const coverRow = (e, size = 64) => `<div class="cover-row">${(e.cover || []).map(c => IT.portrait(e.coverPortraits[c], { size })).join('')}</div>`;
  async function ensurePack(sid) { if (PACKS[sid]) return PACKS[sid]; const e = catEntry(sid); PACKS[sid] = await IT.load.story(e); return PACKS[sid]; }

  /* ───────── HOME ───────── */
  async function home() {
    const active = playable().filter(e => ST[e.id]);
    const last = P.lastStory && ST[P.lastStory] ? P.lastStory : (active[0] || {}).id;
    const { lo, hi } = IT.prog.bounds(P.level);
    await Promise.all(active.map(e => ensurePack(e.id).catch(() => null)));
    const avatar = P.avatar ? portraitOf(P.avatar.story, P.avatar.char, 72) : IT.silhouette({ size: 72 });
    const contCard = last ? (() => { const s = ST[last], p = PACKS[last], ch = p && p.chapters.find(c => c.id === s.ch); return `<button class="cont-card" id="cont">${coverRow(catEntry(last), 54)}<span class="cc-t"><small>${t('continue')}</small><b>${esc(catEntry(last).title)}</b><span>${s.finished ? t('completed') : ch ? `${esc(ch.title)} · ${diffName(s.difficulty)}` : ''}</span></span></button>`; })() : '';
    app.innerHTML = `${top()}<main class="wrap home"><section class="hero-band">${IT.scene('title')}<div class="hero-copy"><h1 class="wordmark">KATHAYEIN</h1><div class="pcard">${avatar}<div><b>${esc(P.name)}</b>${P.title ? `<small class="ptitle">${esc(P.title)}</small>` : ''}<span class="lvl">${t('level')} ${P.level} · ${esc(IT.prog.classFor(P.level))}</span><span class="m-bar"><i style="width:${hi > lo ? (P.xp - lo) / (hi - lo) * 100 : 100}%"></i></span><small>${P.xp.toLocaleString()} XP</small></div></div></div></section>
      ${contCard}
      ${IT.cloud.available && !IT.cloud.user ? `<button class="guest-band" id="gsu">${IT.icon('cloud', 22)}<span><b>Playing as a guest</b><small>Progress is saved on this device only. Sign up to keep it on every device.</small></span><span class="btn primary sm">Sign up</span></button>` : IT.cloud.user ? `<p class="fine-m signed">${IT.icon('cloud', 16)} Signed in as <b>${esc(IT.cloud.user.username)}</b> — progress saves to your account.</p>` : ''}
      <section><h2 class="h3">${t('activeStories')}</h2>${active.length ? `<div class="active-list">${active.map(e => { const s = ST[e.id], p = PACKS[e.id], ch = p && p.chapters.find(c => c.id === s.ch); return `<button class="act-row" data-story="${e.id}">${portraitOf(e.id, (p && ch && ch.pov.chars[0]) || e.cover[0], 52)}<span><b>${esc(e.title)}</b><small>${s.finished ? t('completed') : `${t('chapter')} ${p ? p.chapters.indexOf(ch) + 1 : ''}: ${esc(ch ? ch.title : '')}`} · ${diffName(s.difficulty)}</small></span><span class="pct">${completion(e.id)}%</span></button>`; }).join('')}</div>` : `<p class="lede">${t('noActive')}</p>${P.ach.welcome && !P.ach.welcome.claimed ? `<p class="note">${M()} A welcome gift of <b>3 mudras</b> is waiting in <b>Achievements</b> — enough to open your first chapter.</p>` : ''}<div class="g-actions">${P.ach.welcome && !P.ach.welcome.claimed ? `<button class="btn primary" data-nav2="achievements">Claim in Achievements</button><button class="btn" data-nav2="library">${t('library')}</button>` : `<button class="btn primary" data-nav2="library">${t('library')}</button>`}</div>`}</section>
      <button class="chakra-card daily-card ${dailyState().available ? 'ready' : ''}" id="hdr">${IT.icon('sun', 34)}<span><b>Daily Reward</b><small>${dailyState().available ? `Day ${dailyState().nextDay} is ready to claim: ${mudN(DR().days[dailyState().nextDay - 1].mudras)}${DR().days[dailyState().nextDay - 1].spins ? ' + a spin' : ''}` : `Claimed · next at 12:00 AM IST · streak ${P.daily.streak}`}</small></span>${dailyState().available ? '<span class="btn primary sm">Claim</span>' : ''}</button>
      <button class="chakra-card" id="hch">${IT.icon('chakra', 34)}<span><b>${t('karmaChakra')}</b><small>${spinsLeft() ? t('spinReady') : `${t('spinLater')}: 12:00 AM IST`}</small></span>${M(22)}<b class="mud-n">${P.mudras}</b></button>
      <section class="strip">${playable().map(e => (e.cover || []).map(c => `<figure>${IT.portrait(e.coverPortraits[c], { size: 80 })}</figure>`).join('')).join('')}</section>
    </main>${nav()}`;
    bindChrome();
    const cb = $('#cont'); if (cb) cb.onclick = () => openStory(last);
    $$('[data-story]').forEach(b => b.onclick = () => openStory(b.dataset.story));
    $$('[data-nav2]').forEach(b => b.onclick = () => go(b.dataset.nav2));
    $('#hch').onclick = chakra; $('#hdr').onclick = dailyView;
    const gsu = $('#gsu'); if (gsu) gsu.onclick = () => { authTab = 'signup'; go('profile'); };
  }
  const diffName = d => (U.difficulty.levels[d] || {}).n || d;

  /* ───────── LIBRARY ───────── */
  async function library() {
    const cats = CAT.categories; // a category appears only once it contains a story that is in the game
    const dl = {}; if (IT.load.offlineCapable()) await Promise.all(playable().map(async e => dl[e.id] = await IT.load.isDownloaded(e)));
    const card = e => {
      const s = ST[e.id];
      const done = P.discoveries[e.id] && P.discoveries[e.id]['story-done'];
      const ends = Object.keys(P.discoveries[e.id] || {}).filter(k => k.startsWith('ending:')).length;
      return `<div class="scard"><div class="sc-art">${IT.scene(e.coverScene || 'title')}${coverRow(e, 70)}</div><div class="sc-body"><span class="b-dev">${esc(e.dev)}${e.status === 'preview' ? ' · <b class="pv">In development — preview</b>' : ''}</span><b>${esc(e.title)}${e.titleHi ? ` <span class="hi">${esc(e.titleHi)}</span>` : ''}</b><span class="sc-meta">${esc(e.primaryGenre)} · ${e.totals.chapters} ${t('chapters').toLowerCase()} · <span class="badge ${done ? 'ok' : ''}">${done ? t('completed') : t('available')}</span></span><span class="sc-b">${esc(e.blurb)}</span><span class="sc-prog"><span class="m-bar"><i style="width:${completion(e.id)}%"></i></span>${completion(e.id)}% ${t('discovered')} · ${ends}/${e.totals.endings} ${t('endings').toLowerCase()}${s ? ` · ${diffName(s.difficulty)}` : ''}</span><div class="g-actions">${s ? `<button class="btn primary" data-open="${e.id}">${t('continue')}</button><button class="btn" data-restart="${e.id}">${t('restart')}</button>` : `<button class="btn primary" data-open="${e.id}">${t('start')}</button>`}${IT.load.offlineCapable() ? (dl[e.id] ? `<button class="btn ghost" data-undl="${e.id}">${IT.icon('download', 16)} ${t('downloaded')} · ${t('removeDownload')}</button>` : `<button class="btn ghost" data-dl="${e.id}">${IT.icon('download', 16)} ${t('download')} (${e.sizeKB} KB)</button>`) : ''}</div></div></div>`;
    };
    app.innerHTML = `${top()}<main class="wrap"><h2 class="h2">${t('library')}</h2>${cats.map(c => { const list = playable().filter(s => s.category === c.id && s.availability.type !== 'hidden'); return list.length ? `<section><h3 class="cat-h">${esc(c.n)}</h3><div class="slist">${list.map(card).join('')}</div></section>` : ''; }).join('')}</main>${nav()}`;
    bindChrome();
    $$('[data-open]').forEach(b => b.onclick = () => openStory(b.dataset.open));
    $$('[data-restart]').forEach(b => b.onclick = () => confirmRestart(b.dataset.restart));
    $$('[data-dl]').forEach(b => b.onclick = async () => { b.disabled = true; b.textContent = 'Downloading…'; try { await IT.load.download(catEntry(b.dataset.dl)); toast('Downloaded — this story now plays offline.', 'up'); } catch (e) { toast(esc(e.message), 'down'); } library(); });
    $$('[data-undl]').forEach(b => b.onclick = async () => { await IT.load.remove(catEntry(b.dataset.undl)); toast('Download removed. Your progress is untouched.'); library(); });
  }

  /* A playthrough begun on an older version that the new pack cannot carry safely: the player decides.
     Nothing is lost either way — universal XP, achievements, discoveries and Mudras are profile-wide. */
  function legacyChoice(sid, m) {
    const e = catEntry(sid), s = ST[sid];
    app.innerHTML = `${top("Library", e.title)}<main class="wrap narrow setup"><h2 class="h2">${esc(e.title)} has been expanded</h2><p class="lede">Your playthrough began on version ${esc(s.packVersion)}. The new version ${esc(PACKS[sid].version)} reshapes the story, so your place in it cannot be carried over exactly.</p><p>Your level, XP, achievements, discoveries and Mudras are kept whichever you choose.</p><div class="g-actions"><button class="btn primary" id="lg-new">Start the expanded story</button><button class="btn" id="lg-keep">Keep my old playthrough for now</button></div><p class="fine-m">${esc(m.notes.join(' · '))}</p></main>${nav()}`;
    $('#lg-new').onclick = () => setupStory(sid);
    $('#lg-keep').onclick = () => { toast('Your old playthrough is kept. It will continue once its original version is available offline or you choose to start the new one.'); go('library'); };
  }
  async function openStory(sid) {
    clearAll();
    app.innerHTML = `${top('Library')}<main class="wrap"><p class="lede">Opening the story…</p></main>`;
    bindChrome(() => go('library'));
    try { await ensurePack(sid); } catch (e) { app.querySelector('main').innerHTML = `<p class="lede">${esc(e.message)}</p>`; return; }
    if (!ST[sid]) return setupStory(sid);
    const s = ST[sid];
    if (s.packVersion !== PACKS[sid].version) { // a newer pack: carry the save only where it is exact (src/engine/migrate.js)
      const m = IT.migrate.story(s, PACKS[sid]);
      if (m.status === 'compatible' || m.status === 'mapped') { ST[sid] = m.st; save(sid); }
      else if (m.status === 'legacy') return legacyChoice(sid, m);
    }
    storyHub(sid);
  }

  /* ───────── NEW STORY SETUP ───────── */
  function setupStory(sid, restart) {
    clearAll(); view = 'setup';
    const p = PACKS[sid], e = catEntry(sid); let diff = null;
    const origins = (p.origins || []).filter(o => originOpen(sid, o)); let origin = origins.length === 1 ? origins[0].id : null;
    app.innerHTML = `${top(restart ? p.title : 'Library', p.title)}<main class="wrap narrow setup"><div class="setup-head">${coverRow(e, 84)}<p class="dev">${esc(p.dev)}</p><h2 class="h2">${esc(p.title)}</h2><p class="lede">${esc(p.blurb)}</p></div>
      <div class="note"><b>Source.</b> ${esc(p.source.note)}</div>
      <div class="note"><b>Who you play.</b> ${esc(p.control.note)}</div>
      ${restart ? `<div class="note warn"><b>${t('restart')}.</b> Your current playthrough will be permanently replaced. Your level, XP, mudras, achievements, discoveries and chapter unlocks stay.</div>` : ''}
      ${origins.length ? `<h3 class="h3">Choose who you are</h3><div class="origins">${origins.map(o => `<button class="origin" data-o="${o.id}" aria-pressed="false">${portraitOf(sid, o.char, 84)}<span><b>${esc(o.n)}</b><small>${esc(o.role)} · begins in ${esc(o.location)}</small><span class="fine-m">${esc(o.d)}</span><span class="abil">${o.abilities.map(a => `<i>${esc(a.n)}</i>`).join('')}</span></span></button>`).join('')}</div>${(p.origins || []).length > origins.length ? '<p class="fine-m">Other paths may open as you explore.</p>' : ''}` : ''}
      <h3 class="h3">${t('chooseDifficulty')}</h3><div class="diffs">${U.difficulty.order.map(k => { const d = U.difficulty.levels[k]; return `<button class="diff" data-d="${k}" aria-pressed="false"><b>${d.n}</b><span class="xpm">${d.xp}× XP</span><ul>${d.rules.map(r => `<li>${esc(r)}</li>`).join('')}</ul></button>`; }).join('')}</div>
      <p class="fine-m">Difficulty is fixed for the whole playthrough. To change it you must restart the story.</p>
      <label class="row commit"><input type="checkbox" id="cm"> ${t('commitment')}</label>
      <div class="g-actions"><button class="btn primary big" id="go" disabled>${t('startStory')}</button></div></main>`;
    bindChrome(() => restart ? storyHub(sid) : go('library'));
    const upd = () => { $('#go').disabled = !(diff && $('#cm').checked && (!origins.length || origin)); };
    $$('.origin').forEach(b => b.onclick = () => { origin = b.dataset.o; $$('.origin').forEach(x => x.setAttribute('aria-pressed', x === b)); IT.audio.sfx('select'); upd(); });
    $$('.diff').forEach(b => b.onclick = () => { diff = b.dataset.d; $$('.diff').forEach(x => x.setAttribute('aria-pressed', x === b)); IT.audio.sfx('select'); upd(); });
    $('#cm').onchange = upd;
    $('#go').onclick = () => {
      ST[sid] = newStoryState(p, diff, ST[sid], origin); P.lastStory = sid;
      if (origin) discover(sid, `origin:${origin}`);
      save(sid); IT.audio.sfx('confirm'); play(sid);
    };
  }
  const originOpen = (sid, o) => o.available !== 'unlock' || (o.unlockedBy || []).some(k => (P.discoveries[sid] || {})[k]);
  function confirmRestart(sid) {
    dialog(`<h3>${t('restart')}?</h3><p>Your current playthrough of <b>${esc(catEntry(sid).title)}</b> will be permanently replaced. Decisions cannot be recovered. Universal progress stays.</p>`, [[t('cancel'), null], [t('restart'), async () => { await ensurePack(sid); setupStory(sid, true); }, 'danger']]);
  }
  function confirmAbandon(sid) {
    dialog(`<h3>${t('abandon')}?</h3><p>The active playthrough of <b>${esc(catEntry(sid).title)}</b> will be deleted. Your level, XP, mudras, achievements and discoveries stay.</p>`, [[t('cancel'), null], [t('abandon'), () => { delete ST[sid]; if (P.lastStory === sid) P.lastStory = null; IT.store.commit({ profile: P, ledger: L, storyId: sid, deleteStory: true }); go('library'); }, 'danger']]);
  }
  function dialog(html, buttons) {
    const m = document.createElement('div'); m.className = 'modal';
    m.innerHTML = `<div class="sheet" role="dialog" aria-modal="true">${html}<div class="g-actions">${buttons.map(([l, , k], i) => `<button class="btn ${k === 'danger' ? 'danger' : i === buttons.length - 1 ? 'primary' : ''}" data-i="${i}">${esc(l)}</button>`).join('')}</div></div>`;
    document.body.appendChild(m);
    $$('[data-i]', m).forEach(b => b.onclick = () => { m.remove(); const f = buttons[+b.dataset.i][1]; f && f(); });
    m.onclick = e => { if (e.target === m) m.remove(); };
    const first = $('[data-i]', m); first && first.focus();
    return m;
  }

  /* ───────── STORY HUB ───────── */
  const chapterCost = sid => ((PACKS[sid] || {}).structure || {}).chapterUnlock?.cost ?? U.currency.universal.spend.chapterUnlock;
  const chapUnlocked = (sid, cid) => !!((P.unlocks[sid] || {}).chapters || {})[cid];
  function storyHub(sid) {
    clearAll(); view = 'hub';
    const p = PACKS[sid], s = ST[sid], e = catEntry(sid);
    const curIdx = p.chapters.findIndex(c => c.id === s.ch);
    const items = Object.keys(s.items).filter(k => s.items[k] > 0);
    const found = Object.keys(s.missions).filter(k => p.missions[k] && p.missions[k].type === 'hidden' && s.missions[k] === 'complete');
    let lastAct = '';
    const rows = p.chapters.map((c, i) => {
      const done = !!s.done[c.id], isCur = !s.finished && i === curIdx, act = p.acts.find(a => a.id === c.act);
      const head = act.id !== lastAct ? `<li class="book-h"><h3>${esc(act.n)}</h3></li>` : ''; lastAct = act.id;
      const skipped = !!(s.skipped || {})[c.id] || (s.origin && i < p.chapters.findIndex(x => x.id === ((p.origins || []).find(o => o.id === s.origin) || {}).start));
      const state = done ? 'done' : isCur ? 'next' : skipped ? 'skipped' : 'locked';
      const prev = i ? p.items[p.chapters[i - 1].key] : null;
      return `${head}<li class="ch ${state}"><span class="ch-th">${portraitOf(sid, s.pov || c.pov.chars[0] || p.cover[0], 46)}</span><div class="ch-body"><span class="ch-k">${i + 1} · ${esc(c.genre)} · ${esc(c.pov.label)}</span><b>${esc(c.title)}</b><span class="ch-i">${done ? `${IT.icon(p.items[c.key].i || c.key, 14)} ${esc(p.items[c.key].n)}` : isCur ? esc(c.intro) : skipped ? 'Not on this path' : `${IT.icon('lock', 14)} ${prev ? `Needs ${esc(prev.n)}` : ''}${chapUnlocked(sid, c.id) ? '' : ` · ${chapterCost(sid)} mudras to open`}`}</span></div><div class="ch-act">${done ? `<button class="btn ghost" data-flow="${c.id}">Path</button>` : isCur ? `<button class="btn primary" data-play>${t('continue')}</button>` : ''}</div></li>`;
    }).join('');
    app.innerHTML = `${top('Library', p.title)}<main class="wrap"><div class="hub-head"><div>${coverRow(e, 72)}<p class="dev">${esc(p.dev)}</p><h2 class="h2">${esc(p.title)}</h2><p class="prog-line">${diffName(s.difficulty)} · playthrough ${s.playthrough} · ${Object.keys(s.done).length}/${p.chapters.length} ${t('chapters').toLowerCase()} · ${completion(sid)}% ${t('discovered')}</p>${s.finished ? `<div class="note">This playthrough has ended${s.ending ? `: <b>${esc(p.endings[s.ending].n)}</b>` : ''}. Begin a new one to walk another path.</div><button class="btn primary big" id="again">Begin a new playthrough</button>` : `<button class="btn primary big" data-play>${t('continue')}: ${esc(p.chapters[curIdx].title)}</button>`}</div><div class="karma">${karmaRows(p, s)}</div></div>
      <ol class="path">${rows}</ol>
      <section class="vault"><h3>${t('satchel')}</h3><div class="items">${items.length ? items.map(k => `<div class="item">${IT.icon(p.items[k].i || k, 28)}<span><b>${esc(p.items[k].n)}</b><small>${esc(p.items[k].d)}</small></span></div>`).join('') : '<p class="fine-m">Nothing yet.</p>'}</div>
      <h3>Hidden missions found</h3>${found.length ? `<div class="items">${found.map(k => `<div class="item relic">${IT.icon(p.items[p.missions[k].reward.item].i, 28)}<span><b>${esc(p.missions[k].n)}</b><small>${esc(p.items[p.missions[k].reward.item].d)}</small></span></div>`).join('')}</div>` : `<p class="fine-m">None in this playthrough yet. Some paths only open to those who look.</p>`}
      <div class="g-actions danger-zone"><button class="btn" id="rst">${t('restart')}</button><button class="btn" id="abd">${t('abandon')}</button></div></section></main>`;
    bindChrome(() => go('library'));
    $$('[data-play]').forEach(b => b.onclick = () => play(sid));
    $$('[data-flow]').forEach(b => b.onclick = () => flowScreen(sid, b.dataset.flow));
    const ag = $('#again'); if (ag) ag.onclick = () => setupStory(sid, true);
    $('#rst').onclick = () => confirmRestart(sid); $('#abd').onclick = () => confirmAbandon(sid);
  }
  function karmaRows(p, s) {
    return Object.entries(p.attributes).filter(([, a]) => a.visible).map(([k, a]) => {
      const v = s.attrs[k] || 0, w = Math.min(50, Math.abs(v) * 3);
      return `<div class="k-row"><span>${esc(a.n)}</span><span class="k-bar"><i class="${v < 0 ? 'neg' : ''}" style="width:${w}%;${v < 0 ? 'right:50%' : 'left:50%'}"></i></span><span class="k-v">${v > 0 ? '+' : ''}${v}</span></div>`;
    }).join('');
  }

  /* ───────── FLOWCHART (spoiler-free, informational only) ───────── */
  function flowHTML(sid, ch) {
    const s = ST[sid], d = P.discoveries[sid] || {}, p = PACKS[sid];
    const decs = Object.entries(ch.stages).filter(([, n]) => n.choices);
    const got = Object.values(p.missions).length && Object.entries(s.missions).filter(([k, v]) => v === 'complete' && (k.startsWith(ch.id + ':') || ch.stages && Object.values(ch.stages).some(n => n.mission === k))).map(([k]) => p.missions[k]);
    return `<ol class="flow">${decs.map(([nid, n]) => {
      const visitedNow = (`${ch.id}:${nid}` in s.picks), seenEver = d[`stage:${ch.id}:${nid}`];
      return `<li class="${seenEver ? '' : 'unseen'}"><span class="f-l">${seenEver ? esc(n.label || 'A choice') : 'An unidentified moment'}</span><div class="f-c">${n.choices.map((c, i) => {
        if (c.req) return seenEver ? `<span class="pill lockp">${IT.icon('lock', 12)} ${esc(c.t)}</span>` : '';
        const picked = visitedNow && s.picks[`${ch.id}:${nid}`] === i, ex = d[`choice:${ch.id}:${nid}:${i}`];
        return `<span class="pill ${picked ? 'picked' : ex ? 'ex' : 'q'}">${ex ? esc(c.t) : '?'}</span>`;
      }).join('')}</div></li>`;
    }).join('')}</ol>${got && got.length ? `<p class="fine-m">Missions completed: ${got.map(m => esc(m.n)).join(', ')}</p>` : ''}${s.done[ch.id] ? `<p class="fine-m">Key obtained: ${esc(p.items[ch.key].n)}</p>` : ''}`;
  }
  function flowScreen(sid, cid) {
    clearAll();
    const p = PACKS[sid], ch = p.chapters.find(c => c.id === cid);
    app.innerHTML = `${top(p.title, 'Path')}<main class="wrap narrow"><p class="ch-k">${esc(p.acts.find(a => a.id === ch.act).n)}</p><h2 class="h2">${esc(ch.title)}</h2><p class="lede">Gold is the choice you made in this playthrough; outlined choices you have discovered before; “?” is a road not yet taken. This map is a record — the past cannot be replayed.</p>${flowHTML(sid, ch)}</main>`;
    bindChrome(() => storyHub(sid));
  }

  /* ───────── PLAY: stage execution ───────── */
  let cur = null;
  const stage = id => cur.ch.stages[id];
  const X = () => ({ st: cur.st, profile: P, pov: cur.st.pov || cur.ch.pov.chars[0] });
  const test = c => IT.cond.test(c, X());
  const diffCfg = () => { const base = U.difficulty.levels[cur.st.difficulty]; const o = (cur.pack.difficulty || {})[cur.st.difficulty] || {}; return Object.assign({}, base, o, { minigame: Object.assign({}, base.minigame, o.minigame || {}) }); };

  function play(sid) {
    clearAll(); view = 'play';
    const pack = PACKS[sid], st = ST[sid];
    if (st.finished) return storyHub(sid);
    const ch = pack.chapters.find(c => c.id === st.ch);
    cur = { sid, pack, st, ch, idx: pack.chapters.indexOf(ch) };
    P.lastStory = sid;
    app.innerHTML = `${top(pack.title, pack.title)}<main class="stage"><div class="scene">${IT.scene(ch.scene)}<div class="cap"><span class="ch-k">${t('chapter')} ${cur.idx + 1} · ${esc(pack.acts.find(a => a.id === ch.act).n)} · ${esc(ch.genre)}</span><b>${esc(ch.title)}</b></div><div class="stage-tools"><button class="btn ghost ic" id="hist" aria-label="${t('history')}" title="${t('history')}">${IT.icon('history', 20)}</button><button class="btn ghost ic" id="bag" aria-label="${t('satchel')}" title="${t('satchel')}">${IT.icon('bag', 20)}</button>${pack.dashboard ? `<button class="btn ghost ic" id="dash" aria-label="Cosmic Balance" title="Cosmic Balance">${IT.icon('balance', 20)}</button>` : ''}</div></div><div class="panel" id="panel"></div></main>`;
    bindChrome(() => storyHub(sid));
    $('#hist').onclick = historyView; $('#bag').onclick = satchelView; const db = $('#dash'); if (db) db.onclick = () => dashboardView();
    if (st.phase === 'intro' || !st.node) return chapterIntro();
    enterNode(st.node, { resume: true });
  }
  function chapterIntro() {
    const { pack, ch, st, sid } = cur, panel = $('#panel');
    st.phase = 'intro'; st.node = null;
    discover(sid, `chapter:${ch.id}`); giveXP(`chapter-discover:${sid}:${ch.id}`, 'discoverChapter', st.difficulty);
    const unlocked = chapUnlocked(sid, ch.id);
    const povs = st.pov ? [st.pov] : ch.pov.chars.length ? ch.pov.chars : [pack.cover[0]];
    panel.innerHTML = `<div class="dlg intro"><div class="intro-povs">${povs.map(c => `<figure>${portraitOf(sid, c, 110)}<figcaption>${esc((charDef(sid, c) || {}).n || '')}</figcaption></figure>`).join('')}</div><p class="txt">${esc(ch.intro)}</p><p class="key">You play as <b>${esc(st.pov ? (charDef(sid, st.pov) || {}).n : ch.pov.label)}</b></p>${ch.location && pack.locations ? `<p class="key">${IT.icon('map', 18)} ${esc(pack.locations[ch.location].n)}</p>` : ''}<p class="key">${IT.icon(pack.items[ch.key].i || ch.key, 22)} ${t('objective')}: earn <b>${esc(pack.items[ch.key].n)}</b></p><div class="g-actions">${unlocked ? `<button class="btn primary" id="begin">${t('begin')}</button>` : `<button class="btn primary pay" id="unlock">Open this chapter · ${chapterCost(sid)} ${M(16)}</button><span class="fine-m">You have ${P.mudras} ${t('mudras').toLowerCase()}.</span>`}</div></div>`;
    save(sid);
    narrate(`${t('chapter')} ${cur.idx + 1}. ${ch.title}. ${ch.intro}`, null);
    const b = $('#begin'); if (b) b.onclick = () => { IT.audio.sfx('page'); enterNode(ch.start); };
    const u = $('#unlock'); if (u) u.onclick = () => {
      const cost = chapterCost(sid);
      if (P.mudras < cost) { toast(`You need ${cost} mudras to open a chapter (you have ${P.mudras}). Claim your Daily Reward on Home, spin the ${t('karmaChakra')}, or claim achievements.`, 'down'); return; }
      P.mudras -= cost; (P.unlocks[sid] = P.unlocks[sid] || { chapters: {} }).chapters = Object.assign(P.unlocks[sid].chapters || {}, { [ch.id]: Date.now() });
      IT.audio.sfx('confirm'); toast(`${M()} ${cost} mudras offered — <b>${esc(ch.title)}</b> is open.`, 'relic'); save(sid); checkAch(); updateChips(); chapterIntro();
    };
  }
  /* narration: quoted speech is read in the speaker's voice, the rest by the narrator */
  function narrate(text, n, onend) {
    const plain = String(text).replace(/<[^>]+>/g, '').replace(/\s*—\s*/g, ', ').replace(/…/g, '...');
    const who = n && n.char ? charDef(cur.sid, n.char) : null;
    const vo = who ? (who.portrait.fem ? 'f' : 'm') : 'narrator';
    const pitch = who ? (who.portrait.fem ? 1.08 : (who.portrait.extra || []).includes('old') ? .86 : .95) : 1;
    const segs = []; const re = /[“"]([^”"]+)[”"]/g; let last = 0, m;
    while ((m = re.exec(plain))) { if (m.index > last) segs.push({ text: plain.slice(last, m.index), voice: 'narrator' }); segs.push({ text: m[1], voice: n && n.who ? vo : 'narrator', pitch: n && n.who ? pitch : .97 }); last = re.lastIndex; }
    if (last < plain.length) segs.push({ text: plain.slice(last), voice: 'narrator' });
    IT.audio.speak(segs.map(s => Object.assign(s, { text: s.text.replace(/[“”"]/g, '').replace(/[‘’]/g, "'") })), onend);
  }
  function revealHTML(text) {
    if (!SET.reveal || SET.reduceMotion) return text;
    let i = 0; return text.split(/(\s+)/).map(w => /^\s+$/.test(w) ? w : `<span class="w" style="--i:${i++}">${w}</span>`).join('');
  }
  function recordStage(nid, n) {
    const { sid, ch, st } = cur;
    discover(sid, `stage:${ch.id}:${nid}`);
    const chars = [n.char, ...(st.pov ? [st.pov] : ch.pov.chars || [])].filter(Boolean);
    chars.forEach(c => { if (charDef(sid, c)) { discover(sid, `char:${c}`); giveXP(`char:${sid}:${c}`, 'discoverCharacter', st.difficulty); } });
    if (n.whatIf) { if (discover(sid, `whatif:${ch.id}:${nid}`)) toast(`${IT.icon('star', 16)} ${t('whatIf')}`, 'hidden'); giveXP(`whatif:${sid}:${ch.id}:${nid}`, 'discoverWhatIf', st.difficulty); }
  }
  function enterNode(nid, opts = {}) {
    clearAll();
    const { st, sid } = cur, n = stage(nid);
    if (!n) { toast('This part of the story is missing. Returning to the chapter list.', 'down'); console.error('missing stage', nid); return storyHub(sid); }
    $('.stage').classList.toggle('gaming', !!n.game);
    if (n.if) return enterNode(test(n.if) ? n.then : n.else, opts);
    if (n.end) return finishChapter(n);
    const newEntry = st.node !== nid || st.phase === 'intro';
    st.node = nid;
    if (newEntry) { st.timerLeft = null; }
    if (n.game) { st.phase = 'game'; save(sid); return runGame(nid, n); }
    if (n.churn) { st.phase = 'churn'; save(sid); recordStage(nid, n); return runChurn(nid, n); }
    st.phase = 'node';
    if (n.effects && newEntry && !opts.resume) { // narration that changes the world: applied once, in the same save as arriving here
      const r = IT.fx.apply(n.effects, st, cur.pack);
      if (r.ok) { Object.assign(st, r.st); handleEvents(r.events, r.universal); } else console.error('stage effects failed', nid, r.error);
    }
    let text = n.text; (n.alt || []).some(a => test(a.if) && (text = a.text));
    recordStage(nid, n);
    if (newEntry && !opts.resume) { st.history.push({ ch: cur.ch.id, who: n.who || '', text }); if (st.history.length > 300) st.history.splice(0, st.history.length - 300); }
    save(sid); checkAch(); checkMastery(sid);
    renderDialogue(nid, n, text);
  }
  function choiceInfo(c, nid, i) {
    const d = cur.st.difficulty, A = cur.pack.attributes, I = cur.pack.items, st = cur.st;
    const stats = (c.effects || []).filter(e => e.op === 'stat' && e.add), costs = (c.effects || []).filter(e => e.op === 'item' && e.remove);
    const time = (c.effects || []).find(e => e.op === 'time');
    const req = [...costs.map(e => `${e.remove} ${esc(I[e.id].n)}`), ...(time && time.advance ? [`${time.advance} ${time.advance === 1 ? 'turn' : 'turns'}`] : [])];
    const out = req.length ? [`Costs ${req.join(', ')}`] : [];
    if (!stats.length) return out.join(' · ');
    const kindOf = id => A[id].kind || 'legacy', big = id => (A[id].max || 10) > 30;
    if (d === 'guided') return [...out, ...stats.map(e => `${esc(A[e.id].n)} ${e.add > 0 ? '+' : ''}${e.add}`)].join(' · ');
    if (d === 'assisted') return [...out, ...stats.map(e => e.id === 'dharma' ? (e.add > 0 ? 'A dharmic path' : 'Your dharma may waver') : kindOf(e.id) === 'relationship' || kindOf(e.id) === 'legacy' ? (e.add > 0 ? `${esc(A[e.id].n)} will approve` : `${esc(A[e.id].n)} may be hurt`) : `${e.add > 0 ? 'Raises' : 'Lowers'} ${esc(A[e.id].n)}`)].join(' · ');
    if (d === 'immersive') {
      const r = IT.rng.seeded(`${st.seed}:${cur.ch.id}:${nid}:${i}`), aw = st.attrs.awareness ?? 0;
      return [...out, ...stats.map(e => {
        const v = st.attrs[e.id] || 0, k = kindOf(e.id), scale = big(e.id) ? 10 : 1;
        if (e.id === 'dharma') return v >= 5 ? (e.add > 0 ? 'Your conscience approves' : 'Your conscience is uneasy') : '';
        if (k === 'relationship' || k === 'legacy') {
          if (k === 'legacy' || v < 2 * scale) return '';
          let pos = e.add > 0; if (v < 4 * scale && r() < .2) pos = !pos; // a weak bond can misread
          return pos ? `You sense ${esc(A[e.id].n)} would welcome this` : `You sense ${esc(A[e.id].n)} would resent this`;
        }
        if (k === 'world' && aw >= 75) { let pos = e.add > 0; if (aw < 90 && r() < .2) pos = !pos; return `You sense this ${pos ? 'helps' : 'harms'} ${esc(A[e.id].n)}`; }
        return '';
      })].filter(Boolean).join(' · ');
    }
    return out.join(' · ');
  }
  function renderDialogue(nid, n, text) {
    const { sid, st, ch } = cur, panel = $('#panel');
    const speaker = n.char || (n.who ? null : st.pov || ch.pov.chars[0]);
    const avail = (n.choices || []).map((c, i) => ({ c, i, ok: !c.req || test(c.req) })).filter(x => !x.c.show || test(x.c.show));
    const timed = !!n.timed, conf = SET.confirm && !timed;
    panel.innerHTML = `<div class="dlg ${n.whatIf ? 'whatif' : ''}">${n.whatIf ? `<p class="wi">${IT.icon('star', 14)} ${t('whatIf')}</p>` : ''}<div class="dlg-h">${speaker ? `<span class="spk">${portraitOf(sid, speaker, 64)}</span>` : ''}${n.who ? `<span class="who">${esc(n.who)}</span>` : speaker ? `<span class="who mute">${esc((charDef(sid, speaker) || {}).n || '')}</span>` : '<span></span>'}<button class="btn ghost ic say" aria-label="Read aloud again" title="Read aloud again">${IT.icon('narrate', 18)}</button></div><p class="txt" tabindex="0">${revealHTML(text)}</p>${n.choices ? `${timed ? '<span class="m-bar timer waiting"><i></i></span>' : ''}<div class="choices">${avail.map(x => { const inf = x.ok ? choiceInfo(x.c, nid, x.i) : ''; return `<button class="choice" data-i="${x.i}" ${x.ok ? '' : 'disabled'}>${x.ok ? '' : IT.icon('lock', 16)} <span>${esc(x.c.t)}</span>${x.ok ? (inf ? `<small class="cinf">${inf}</small>` : '') : `<small>${esc(x.c.lockText || 'Requirements not met')}</small>`}</button>`; }).join('')}</div>${conf ? `<div class="g-actions"><button class="btn primary" id="cfm" hidden>${t('confirm')}</button></div>` : ''}` : `<div class="g-actions"><button class="btn primary" id="next">${t('continue')}</button></div>`}</div>`;
    const line = text, txt = $('.txt', panel);
    txt.onclick = () => txt.classList.add('all');
    $('.say', panel).onclick = () => narrate(line, n);
    if (!n.choices) { narrate(line, n); $('#next').onclick = () => { IT.audio.sfx('page'); enterNode(n.next); }; return; }
    let sel = null;
    const commit = i => { if (readOnly) return; IT.audio.sfx('confirm'); choose(nid, n, i); };
    $$('.choice', panel).forEach(b => b.onclick = () => {
      const i = +b.dataset.i;
      if (!conf || sel === i) return commit(i);
      sel = i; IT.audio.sfx('select'); $$('.choice', panel).forEach(x => x.classList.toggle('sel', x === b));
      const c = $('#cfm'); c.hidden = false; c.textContent = `${t('confirm')}: ${n.choices[i].t.length > 42 ? n.choices[i].t.slice(0, 40) + '…' : n.choices[i].t}`; c.onclick = () => commit(i);
    });
    if (!timed) return narrate(line, n);
    const bar = $('.timer i', panel), T = n.timed * 1000 * (diffCfg().timedChoiceMul || 1);
    const startTimer = () => {
      if (!bar.isConnected) return;
      bar.parentElement.classList.remove('waiting');
      let left = st.timerLeft != null ? st.timerLeft : T, lastSave = 0, t0 = performance.now(), base = left;
      every(() => {
        left = base - (performance.now() - t0); bar.style.width = Math.max(0, left / T * 100) + '%';
        if (performance.now() - lastSave > 1000) { st.timerLeft = Math.max(0, left); save(cur.sid); lastSave = performance.now(); }
        if (left <= 0) { clearAll(); P.counters.timeouts++; toast('Time ran out — silence is a choice too.'); choose(nid, n, n.def ?? n.choices.length - 1); }
      }, 50);
    };
    if (st.timerLeft != null) { narrate(line, n); startTimer(); } else narrate(line, n, startTimer); // the clock starts after the narrator finishes
  }
  /* commit a decision: validate → apply effects transactionally → record → advance (one atomic save) */
  function choose(nid, n, i) {
    const { st, sid, ch, pack } = cur, c = n.choices[i];
    if (c.req && !test(c.req)) return toast('You cannot choose that now.', 'down');
    const r = IT.fx.apply(c.effects || [], st, pack);
    if (!r.ok) { toast('That choice cannot be completed: ' + esc(r.error), 'down'); return; }
    Object.assign(st, r.st); st.picks[`${ch.id}:${nid}`] = i; st.timerLeft = null;
    discover(sid, `choice:${ch.id}:${nid}:${i}`);
    handleEvents(r.events, r.universal);
    enterNode(c.to);
  }
  function handleEvents(events, universal) {
    const { st, sid, pack } = cur, statBuf = [];
    for (const e of events) {
      if (e.type === 'chronicle') { IT.audio.sfx('conch'); if (discover(sid, `chronicle:${e.id}`)) { const c = (pack.chronicle || {})[e.id]; if (c) toast(`${IT.icon('star', 16)} Emergence Chronicle: <b>${esc(c.n)}</b>`, 'hidden'); } }
      if (e.type === 'location') discover(sid, `location:${e.id}`);
      if (e.type === 'stat' && pack.attributes[e.id].kind && pack.attributes[e.id].kind !== 'relationship') { (P.peaks[sid] = P.peaks[sid] || {})[e.id] = Math.max(P.peaks[sid][e.id] || -999, st.attrs[e.id]); statBuf.push(e); continue; }
      if (e.type === 'stat') {
        const a = pack.attributes[e.id]; (P.peaks[sid] = P.peaks[sid] || {})[e.id] = Math.max(P.peaks[sid][e.id] || -999, st.attrs[e.id]);
        if (e.id === 'dharma') toast(e.delta > 0 ? 'Your dharma deepens.' : 'Your dharma wavers.', e.delta > 0 ? 'up' : 'down');
        else toast(e.id === 'brothers' ? (e.delta > 0 ? 'The brothers grow closer.' : 'A rift opens between the brothers.') : `${esc(a.n)} will remember that${e.delta > 0 ? '.' : '…'}`, e.delta > 0 ? 'up' : 'down');
      }
      if (e.type === 'item' && e.delta > 0) {
        const it = pack.items[e.id]; discover(sid, `item:${e.id}`);
        giveXP(`item:${sid}:${e.id}`, it.rarity === 'rare' ? 'discoverRareItem' : 'discoverItem', st.difficulty);
        if (it.rarity === 'rare') { IT.audio.sfx('reward'); toast(`${IT.icon(it.i || e.id, 18)} Relic gained: <b>${esc(it.n)}</b>`, 'relic'); }
      }
      if (e.type === 'mission' && e.status === 'complete') {
        const m = pack.missions[e.id]; if (!m) continue;
        discover(sid, `mission:${e.id}`);
        giveXP(`mission:${sid}:${e.id}`, m.type === 'hidden' ? 'completeHiddenMission' : m.type === 'optional' ? 'completeOptionalMission' : 'completeMandatoryMission', st.difficulty);
        if (m.type === 'hidden') toast(`Hidden mission complete: <b>${esc(m.n)}</b>`, 'hidden');
      }
    }
    if (statBuf.length) { const ex = st.difficulty === 'guided'; toast(statBuf.slice(0, 5).map(e => `${esc(pack.attributes[e.id].n)} ${ex ? (e.delta > 0 ? '+' : '') + e.delta : e.delta > 0 ? '▲' : '▼'}`).join(' · '), statBuf.reduce((a, e) => a + Math.sign(e.delta) * (pack.attributes[e.id].bad ? -1 : 1), 0) >= 0 ? 'up' : 'down'); }
    for (const u of universal || []) {
      if (u.op === 'xp') giveXP(u.id, u.kind || 'completeOptionalMission', st.difficulty);
      if (u.op === 'mudras') console.warn('Ignored: stories cannot award mudras', u.id); // only achievements, Daily Reward, Karma Chakra
      if (u.op === 'multiverse') P.multiverse[u.id] = Date.now();
      if (u.op === 'unlockStory') (P.unlocks[u.id] = P.unlocks[u.id] || { chapters: {} }).story = true;
    }
  }
  function runGame(nid, n) {
    const { st, sid, ch, pack } = cur, panel = $('#panel'), key = `${ch.id}:${nid}`;
    const fails = st.fails[key] || 0;
    if (!st.attempt || st.attempt.key !== key) { st.attempt = { key, n: fails + 1 }; save(sid); } // a refresh resumes the SAME attempt, with the same random seed
    const mission = n.mission && pack.missions[n.mission];
    if (mission && mission.type === 'hidden' && !(P.discoveries[sid] || {})[`mission-seen:${n.mission}`]) { discover(sid, `mission-seen:${n.mission}`); toast(`Hidden mission discovered: <b>${esc(mission.n)}</b>`, 'hidden'); }
    const D = diffCfg().minigame;
    const ctx = { difficulty: st.difficulty, easy: D.easyAfterFails != null && fails >= D.easyAfterFails, hard: !!D.hard, timeMul: D.timeMul || 1, rng: IT.rng.seeded(`${st.seed}:${key}:${st.attempt.n}`), has: r => (st.items[r] || 0) > 0, flag: f => !!st.flags[f], item: i => (st.items[i] || 0) > 0, test: c => test(c), stats: st.attrs, cfg: n.cfg || {}, every, after };
    IT.GAMES[n.game](panel, ctx, res => {
      clearAll();
      st.outcomes[key] = res.outcome; st.attempt = null;
      if (res.outcome === 'exceptional') P.counters.exceptional++;
      if (res.win) {
        if (!fails) P.counters.firstTry++;
        const eff = [...Object.entries(res.fx || {}).filter(([, v]) => v).map(([k, v]) => ({ op: 'stat', id: k, add: v })), ...(res.set || []).map(f => ({ op: 'flag', id: f, value: true })), ...(n.onWin || [])];
        if (mission && mission.type !== 'hidden') eff.push({ op: 'mission', id: n.mission, status: 'complete' });
        const r = IT.fx.apply(eff, st, pack);
        if (r.ok) { Object.assign(st, r.st); handleEvents(r.events, r.universal); }
        toast(`${IT.OUTCOME_NAMES[res.outcome]}`, 'up');
        enterNode(n.win);
      } else {
        st.fails[key] = fails + 1; IT.audio.sfx('fail'); save(sid);
        const easier = D.easyAfterFails != null && st.fails[key] >= D.easyAfterFails;
        panel.innerHTML = `<div class="dlg"><p class="ch-k">${IT.OUTCOME_NAMES[res.outcome]}</p><p class="txt">${n.mission && mission && mission.type === 'hidden' ? 'The moment passes.' : 'The path closes — for now.'}</p>${easier ? '<p class="key">Your guru will guide you: the next attempt is gentler.</p>' : ''}<p class="fine-m">A new attempt is a new attempt — the last one stays in your story.</p><div class="g-actions"><button class="btn primary" id="retry">Try again</button>${n.lose ? '<button class="btn" id="leave">Let it go</button>' : ''}</div></div>`;
        $('#retry').onclick = () => { P.counters.retries++; save(sid); checkAch(); runGame(nid, n); };
        // leaving by the losing path keeps what the defeat cost (an army's losses carry forward); retrying costs nothing
        if (n.lose) $('#leave').onclick = () => { const lossFx = Object.entries(res.fx || {}).filter(([, v]) => v < 0).map(([k, v]) => ({ op: 'stat', id: k, add: v })); if (lossFx.length) { const r = IT.fx.apply(lossFx, st, pack); if (r.ok) { Object.assign(st, r.st); handleEvents(r.events, r.universal); } } enterNode(n.lose); };
      }
    });
  }
  /* the next chapter on this path: chapters whose skipIf holds are passed over (and remembered as "not on this path") */
  function nextChapter(idx) {
    const { pack, st } = cur;
    for (let i = idx + 1; i < pack.chapters.length; i++) { const c = pack.chapters[i]; if (c.skipIf && test(c.skipIf)) { st.skipped = st.skipped || {}; st.skipped[c.id] = true; continue; } return c; }
    return null;
  }
  function finishChapter(n) {
    const { st, sid, ch, pack, idx } = cur;
    if (!st.items[ch.key]) { const r = IT.fx.apply([{ op: 'item', id: ch.key, add: 1 }], st, pack); if (r.ok) { Object.assign(st, r.st); handleEvents(r.events, r.universal); } }
    st.done[ch.id] = Date.now();
    discover(sid, `chapter-done:${ch.id}`); giveXP(`chapter:${sid}:${ch.id}`, 'completeChapter', st.difficulty);
    let ending = null;
    if (n.ending) {
      ending = pack.endings[n.ending]; st.ending = n.ending;
      discover(sid, `ending:${n.ending}`); giveXP(`ending:${sid}:${n.ending}`, ending.secret ? 'discoverSecretEnding' : 'discoverEnding', st.difficulty);
    }
    const last = !nextChapter(idx) || !!n.ending;
    if (last) {
      st.finished = true; discover(sid, 'story-done'); if (st.origin) discover(sid, `origin-done:${st.origin}`);
      giveXP(`story:${sid}`, 'completeStoryFirstTime', st.difficulty);
      ((P.completed[sid] = P.completed[sid] || { difficulties: {} }).difficulties)[st.difficulty] = Date.now();
      st.phase = 'finished';
    } else { st.ch = nextChapter(idx).id; st.phase = 'intro'; st.node = null; }
    st.attempt = null; st.timerLeft = null;
    save(sid); checkMastery(sid); checkAch(); save(sid);
    nudgeSignUp();
    IT.audio.sfx('reward');
    $('.stage').classList.remove('gaming');
    const it = pack.items[ch.key], panel = $('#panel'), nextC = last ? null : pack.chapters.find(c => c.id === st.ch);
    panel.innerHTML = `<div class="dlg done-card"><div class="reveal">${IT.icon(it.i || ch.key, 64)}</div><span class="ch-k">${t('chapter')} ${idx + 1} ${t('complete')}</span><h3>${esc(it.n)}</h3><p class="txt">${esc(it.d)}${nextC ? ` It opens the way to <b>${esc(nextC.title)}</b>.` : ''}</p>${ending ? `<div class="ending ${ending.canon ? '' : 'alt'}"><span class="ch-k">Ending · ${ending.canon ? 'Traditional' : 'What-if (a fictional path)'}</span><b>${esc(ending.n)}</b><small>${esc(ending.d)}${st.flags.golden ? ' Your reign is remembered as the golden age.' : ''}</small></div>` : ''}<div class="karma">${karmaRows(pack, st)}</div><h4>Your path</h4>${flowHTML(sid, ch)}<div class="g-actions">${nextC ? `<button class="btn primary" id="nx">${chapUnlocked(sid, nextC.id) ? 'Next chapter' : `Next chapter · ${chapterCost(sid)} ${M(16)}`}</button>` : ''}<button class="btn" id="hub">${t('chapters')}</button></div></div>`;
    narrate(`${it.n}. ${it.d}${ending ? ` Ending: ${ending.n}.` : ''}`, null);
    const nx = $('#nx'); if (nx) nx.onclick = () => play(sid);
    $('#hub').onclick = () => storyHub(sid);
    panel.scrollIntoView({ block: 'start', behavior: SET.reduceMotion ? 'auto' : 'smooth' });
  }
  function historyView() {
    const h = cur.st.history.slice(-80).reverse();
    overlay(`<h3>${t('history')}</h3><p class="fine-m">A record of what has happened. It cannot be changed.</p><ol class="hist">${h.map(x => `<li>${x.who ? `<b>${esc(x.who)}</b> ` : ''}${esc(x.text)}</li>`).join('')}</ol>`);
  }
  function satchelView() {
    const { pack, st, ch, sid } = cur;
    const items = Object.keys(st.items).filter(k => st.items[k] > 0), pov = st.pov || ch.pov.chars[0];
    const CAT_N = { 'progression-key': 'Progression key', knowledge: 'Knowledge', collectible: 'Collectible', 'relationship-item': 'Relationship item' };
    overlay(`<div class="sat-h">${portraitOf(sid, pov, 72)}<div><h3>${t('satchel')}</h3><p class="fine-m">${esc((charDef(sid, pov) || {}).n || '')} · ${diffName(st.difficulty)}</p></div></div><p class="key">${t('objective')}: earn <b>${esc(pack.items[ch.key].n)}</b></p><div class="karma">${karmaRows(pack, st)}</div><h4>Shared story inventory</h4><div class="items">${items.length ? items.map(k => { const it = pack.items[k]; return `<div class="item">${IT.icon(it.i || k, 26)}<span><b>${esc(it.n)}</b><small>${esc(it.d)}</small><small class="tags">${(it.categories || []).map(c => CAT_N[c] || c).join(' · ')}</small></span></div>`; }).join('') : '<p class="fine-m">Empty.</p>'}</div>`);
  }
  function overlay(html, cls = '') {
    const m = document.createElement('div'); m.className = 'modal ' + cls;
    m.innerHTML = `<div class="sheet big" role="dialog" aria-modal="true" tabindex="-1"><button class="btn ghost x" data-close aria-label="${t('close')}">✕</button>${html}</div>`;
    document.body.appendChild(m);
    const timers = [];
    const close = () => { timers.forEach(clearInterval); m.remove(); updateChips(); document.removeEventListener('keydown', esc_); };
    const esc_ = e => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', esc_);
    m.addEventListener('click', e => { if (e.target === m || e.target.closest('[data-close]')) close(); });
    $('.sheet', m).focus();
    return { m, timers, close };
  }

  /* ───────── COSMIC CHURNING (persistent simulator stage) ─────────
     Stage: { churn: { phase: 'pre'|'post', target, sinkAt? }, next, sink?, exhausted, unstable?, collapse? }
     Every cycle is one atomic commit (world values, supplies, time); the random ocean event of a cycle is seeded by
     the playthrough seed and the cycle number, so a refresh can never reroll it. */
  const BAND = (v, max = 100, bad) => { const f = v / max; if (bad) return f < .15 ? 'Calm' : f < .35 ? 'Stirring' : f < .65 ? 'Rough' : f < .85 ? 'Wild' : 'Raging'; return f < .15 ? 'Critical' : f < .35 ? 'Low' : f < .65 ? 'Steady' : f < .85 ? 'Strong' : 'Excellent'; };
  const BADK = { ocean: 1, halahala: 1 };
  function worldVal(k, v, max = 100) { // how much this player is told, by difficulty
    const d = cur.st.difficulty;
    if (d === 'guided') return String(Math.round(v));
    if (d === 'immersive' && (cur.st.attrs.awareness ?? 100) < 70 && k !== 'progress') { const r = IT.rng.seeded(`${cur.st.seed}:${k}:${cur.st.time || 0}`)(); return BAND(Math.max(0, Math.min(max, v + (r < .5 ? -12 : 12))), max, BADK[k]); }
    return k === 'progress' && d !== 'unassisted' ? `${Math.round(v / 10)}%` : BAND(v, max, BADK[k]);
  }
  function churnScene(w, pace, phase, arr) {
    const sp = { gentle: 9, balanced: 6, intense: 3.5 }[pace] || 6, glow = Math.min(1, w.progress / 1000), tilt = Math.max(0, 60 - w.mandara) / 4;
    const devaSide = arr === 'devaHead' ? 'head' : 'tail';
    const dots = (x0, col, n) => Array.from({ length: n }, (_, i) => `<circle cx="${x0 + (i % 4) * 9 * (x0 < 180 ? 1 : -1)}" cy="${150 + Math.floor(i / 4) * 9}" r="3.4" fill="${col}"/>`).join('');
    return `<svg class="churn-svg" viewBox="0 0 360 220" role="img" aria-label="The churning of the ocean" style="--sp:${sp}s">
      <defs><linearGradient id="csky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b1533"/><stop offset="1" stop-color="#22356b"/></linearGradient>
      <linearGradient id="csea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c9d4ee"/><stop offset="1" stop-color="#5a6fa8"/></linearGradient>
      <radialGradient id="cglow"><stop offset="0" stop-color="#ffe6a0" stop-opacity="${(.15 + glow * .65).toFixed(2)}"/><stop offset="1" stop-color="#ffe6a0" stop-opacity="0"/></radialGradient>
      <clipPath id="cmt"><path d="M180 28L214 140H146Z"/></clipPath></defs>
      <rect width="360" height="220" fill="url(#csky)"/>${Array.from({ length: 18 }, (_, i) => `<circle cx="${(i * 47) % 360}" cy="${(i * 29) % 90}" r="${i % 3 ? .8 : 1.3}" fill="#e8ecff" opacity=".7"/>`).join('')}
      <circle cx="180" cy="150" r="140" fill="url(#cglow)"/>
      <path class="sea" d="M0 140Q45 130 90 140T180 140T270 140T360 140V220H0Z" fill="url(#csea)"/>
      <path class="wave w1" d="M-40 160Q0 152 40 160T120 160T200 160T280 160T360 160T440 160" stroke="#eef2ff" stroke-opacity=".5" fill="none"/>
      <path class="wave w2" d="M-40 180Q0 172 40 180T120 180T200 180T280 180T360 180T440 180" stroke="#eef2ff" stroke-opacity=".35" fill="none"/>
      ${phase === 'post' ? '<ellipse cx="180" cy="152" rx="48" ry="13" fill="#2f5a3e" stroke="#9fd0a0" stroke-width="1.5"/><path d="M150 150Q180 136 210 150" stroke="#9fd0a0" fill="none" stroke-width="1.2"/>' : ''}
      <g transform="rotate(${tilt.toFixed(1)} 180 140)"><path d="M180 28L214 140H146Z" fill="#6b5a3d"/><g clip-path="url(#cmt)"><g class="mt-bands">${Array.from({ length: 14 }, (_, i) => `<rect x="${120 + i * 12}" y="20" width="5" height="130" fill="#8a7650" opacity=".6"/>`).join('')}</g></g>
      <path class="vasuki" d="M60 128C110 120 150 112 214 104C170 96 150 92 146 86C190 80 210 76 206 70C180 64 166 60 170 56" stroke="#2e8a6a" stroke-width="5" fill="none" stroke-linecap="round"/>
      <path d="M60 128C140 128 220 128 300 126" stroke="#2e8a6a" stroke-width="5" fill="none" stroke-linecap="round"/></g>
      <circle cx="${devaSide === 'head' ? 62 : 298}" cy="127" r="5" fill="#2e8a6a"/>
      ${dots(28, '#f2c14e', Math.max(2, Math.round(w.devaEnd / 9)))}${dots(332, '#d0453a', Math.max(2, Math.round(w.asuraEnd / 9)))}
      <text x="40" y="212" fill="#f2c14e" font-size="10">Devas</text><text x="290" y="212" fill="#ff9c8a" font-size="10">Asuras</text></svg>`;
  }
  function runChurn(nid, n) {
    const { st, sid, pack } = cur, C = pack.churn, panel = $('#panel'), origin = (pack.origins || []).find(o => o.id === st.origin) || {};
    const ctrl = origin.ctrl || 'none';
    st.churnUI = st.churnUI || { deva: 50, asura: 50, pace: 'balanced' };
    const W = () => Object.fromEntries(IT.churn.WORLD.map(k => [k, st.attrs[k] ?? 0]));
    const gate = () => { // transitions that the story requires, checked before every render
      const w = W();
      if (n.churn.sinkAt != null && w.progress >= n.churn.sinkAt) return enterNode(n.sink), true;
      if (w.progress >= n.churn.target) return enterNode(n.next), true;
      if (w.devaEnd <= 0 || w.asuraEnd <= 0 || w.vasukiEnd <= 0) { if (n.exhausted && !canRecover()) return enterNode(n.exhausted), true; }
      return false;
    };
    const canRecover = () => Object.values(C.recovery).some(r => Object.entries(r.cost).every(([k, v]) => (st.items[k] || 0) >= v));
    const commit = (setW, extra = []) => {
      const eff = [...Object.entries(setW).filter(([k]) => st.attrs[k] !== setW[k]).map(([k, v]) => ({ op: 'stat', id: k, set: v })), ...extra];
      const r = IT.fx.apply(eff, st, pack); if (!r.ok) { toast(esc(r.error), 'down'); return false; }
      Object.assign(st, r.st); const pk = (P.peaks[sid] = P.peaks[sid] || {}); for (const k of Object.keys(setW)) pk[k] = Math.max(pk[k] ?? -999, st.attrs[k] ?? 0);
      handleEvents(r.events.filter(e => e.type !== 'stat'), r.universal); save(sid); checkAch(); return true;
    };
    const log = m => { st.churnLog = [m, ...(st.churnLog || [])].slice(0, 4); };
    function render() {
      if (gate()) return;
      const w = W(), u = st.churnUI, d = st.difficulty, ex = d === 'guided';
      const inp = { deva: u.deva, asura: u.asura, pace: u.pace, ctrl, influence: st.attrs.influence ?? 50, phase: n.churn.phase, difficulty: d };
      const capD = IT.churn.cap(w, 'deva', inp, C), capA = IT.churn.cap(w, 'asura', inp, C);
      const will = (cap, req) => ex ? `accepts up to ${cap}` : cap >= req ? 'seems willing' : cap >= req - 15 ? 'looks hesitant' : 'is unwilling';
      const slider = (f, label, own) => `<label class="cf"><span>${label} <small>${own ? 'you command' : 'you propose'} · ${f === 'deva' ? will(capD, u.deva) : will(capA, u.asura)}</small></span><input type="range" min="0" max="100" step="5" value="${u[f]}" data-f="${f}"><b class="cv" data-v="${f}">${u[f]}</b></label>`;
      const rec = Object.entries(C.recovery).map(([k, r]) => { const ok = Object.entries(r.cost).every(([i, v]) => (st.items[i] || 0) >= v); return `<button class="btn sm" data-r="${k}" ${ok ? '' : 'disabled'}>${esc(r.n)} <small>(${Object.entries(r.cost).map(([i, v]) => `${v} ${esc(pack.items[i].n)}`).join(', ')})</small></button>`; }).join('');
      const bar = (k, label, max = 100) => `<div class="meter ${BADK[k] ? 'bad' : ''}"><span class="m-l">${label}</span><span class="m-bar"><i style="width:${Math.min(100, w[k] / max * 100)}%"></i></span><span class="m-v">${worldVal(k, w[k], max)}</span></div>`;
      const exhaustedNow = w.devaEnd <= 0 || w.asuraEnd <= 0 || w.vasukiEnd <= 0;
      panel.innerHTML = `<div class="dlg churn ${'pace-' + u.pace}"><div class="churn-scene">${churnScene(w, u.pace, n.churn.phase, st.flags.devaHead ? 'devaHead' : 'asuraHead')}</div>
        <p class="ch-k">${esc(n.churn.title || 'The churning')} · cycle ${st.attrs.cycles || 0} · goal ${worldVal('progress', n.churn.target, 1000)}</p>
        <div class="meters">${bar('progress', 'Churning progress', 1000)}${bar('mandara', 'Mandara stability')}${bar('coop', 'Alliance cooperation')}${bar('vasukiEnd', 'Vasuki’s endurance')}${bar('devaEnd', 'Deva endurance')}${bar('asuraEnd', 'Asura endurance')}${bar('ocean', 'Ocean activity')}</div>
        ${(st.churnLog || []).length ? `<ul class="clog">${st.churnLog.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
        ${exhaustedNow ? `<p class="note warn">Someone has nothing left to give. Rest before the next cycle.</p>` : ''}
        <div class="cctl">${slider('deva', 'Deva effort', ctrl === 'deva')}${slider('asura', 'Asura effort', ctrl === 'asura')}
        <div class="pace" role="group" aria-label="Pace">${Object.entries(C.pace).map(([k, p]) => `<button class="chip ${u.pace === k ? 'on' : ''}" data-p="${k}">${esc(p.n)}${ex ? ` <small>×${p.prog} progress · ×${p.end} strain</small>` : ''}</button>`).join('')}</div></div>
        <div class="g-actions"><button class="btn primary big" id="cyc" ${exhaustedNow ? 'disabled' : ''}>Churn one cycle</button><button class="btn" id="parley">Hold a parley</button></div>
        <div class="g-actions rec">${rec}</div><p class="fine-m">Each cycle and each rest takes time. Supplies do not come back on their own.</p></div>`;
      $$('input[data-f]', panel).forEach(r => r.oninput = () => { u[r.dataset.f] = +r.value; $(`[data-v="${r.dataset.f}"]`, panel).textContent = r.value; });
      $$('input[data-f]', panel).forEach(r => r.onchange = () => { save(sid); render(); });
      $$('[data-p]', panel).forEach(b => b.onclick = () => { u.pace = b.dataset.p; save(sid); render(); });
      $('#cyc', panel).onclick = cycle;
      $('#parley', panel).onclick = parley;
      $$('[data-r]', panel).forEach(b => b.onclick = () => recover(b.dataset.r));
    }
    function cycle() {
      if (readOnly) return;
      const w = W(), u = st.churnUI, t = (st.attrs.cycles || 0) + 1;
      IT.audio.sfx('wave');
      const res = IT.churn.cycle(w, { deva: u.deva, asura: u.asura, pace: u.pace, ctrl, influence: st.attrs.influence ?? 50, phase: n.churn.phase, difficulty: st.difficulty, rng: IT.rng.seeded(`${st.seed}:churn:${t}`) }, C);
      const extra = [{ op: 'stat', id: 'cycles', set: t }, { op: 'time', advance: 1 }];
      // hidden missions that watch the rhythm of the churning
      const perfect = res.flags.productive && res.imb <= 10 && !res.flags.exhausted && res.w.mandara >= 80 && n.churn.phase === 'post';
      const pr = perfect ? (st.flags.perfectRun || 0) + 1 : 0, cr = res.w.coop > 85 ? (st.flags.coopRun || 0) + 1 : 0;
      extra.push({ op: 'flag', id: 'perfectRun', value: pr }, { op: 'flag', id: 'coopRun', value: cr });
      if (pr >= 5 && st.missions.sm_perfect !== 'complete') extra.push({ op: 'mission', id: 'sm_perfect', status: 'complete' });
      const broken = Object.keys(pack.promises || {}).some(p => st.flags['p_' + p] === 'broken');
      if (cr >= 5 && !broken && st.missions.sm_beyond !== 'complete') extra.push({ op: 'mission', id: 'sm_beyond', status: 'complete' });
      if (res.flags.exhausted) extra.push({ op: 'flag', id: 'everExhausted', value: true });
      if (!commit(res.w, extra)) return;
      IT.audio.sfx('tick');
      log(`Cycle ${t}: ${res.prog ? (st.difficulty === 'guided' ? `progress +${res.prog}` : res.prog >= 25 ? 'strong progress' : res.prog >= 12 ? 'steady progress' : 'a little progress') : 'no progress'}${res.report.length ? ' — ' + res.report.join(' ') : ''}`);
      save(sid);
      if (n.churn.sinkAt != null && res.w.progress >= n.churn.sinkAt) return enterNode(n.sink);
      if (res.flags.collapse && n.collapse) return enterNode(n.collapse);
      if (res.flags.unstable && n.unstable && st.flags.lastUnstable !== t) { st.flags.lastUnstable = t; save(sid); return enterNode(n.unstable); }
      if (res.flags.exhausted && !canRecover() && n.exhausted) return enterNode(n.exhausted);
      render();
    }
    function recover(kind) {
      const R = C.recovery[kind], w2 = IT.churn.recover(W(), kind, C, st.difficulty);
      if (!commit(w2, [...Object.entries(R.cost).map(([i, v]) => ({ op: 'item', id: i, remove: v })), { op: 'time', advance: 1 }, { op: 'stat', id: 'cycles', set: (st.attrs.cycles || 0) + 1 }])) return;
      log(`${R.n}: the line rests for a cycle.`); IT.audio.sfx('select'); render();
    }
    function parley() {
      const last = st.flags.lastParley ?? -99, now = st.attrs.cycles || 0;
      if (now - last < 3) { toast('Tempers need time — another parley so soon would change nothing.'); return; }
      const gain = (st.attrs.influence ?? 50) >= 80 ? 4 : (st.attrs.influence ?? 50) >= 60 ? 3 : 2;
      const w = W(); w.coop = Math.min(100, w.coop + gain);
      if (!commit(w, [{ op: 'flag', id: 'lastParley', value: now + 1 }, { op: 'time', advance: 1 }, { op: 'stat', id: 'cycles', set: now + 1 }])) return;
      log(`A parley on the shore: tempers cool a little.`); render();
    }
    if (gate()) return;
    render();
  }

  /* ───────── STORY DASHBOARD (Cosmic Balance, bonds, supplies, promises, map) ───────── */
  function dashboardView(tab = 'balance') {
    const { pack, st, sid } = cur, A = pack.attributes, ov = overlay('', 'dash-m');
    const tabs = [['balance', 'Cosmic Balance'], ['self', 'You'], ['bonds', 'Bonds'], ['supplies', 'Supplies'], ['promises', 'Promises'], ['map', 'Map']];
    const row = (k) => { const a = A[k]; const v = st.attrs[k] ?? 0; return `<div class="meter ${a.bad ? 'bad' : ''}"><span class="m-l">${esc(a.n)}</span><span class="m-bar"><i style="width:${Math.min(100, (v - (a.min || 0)) / ((a.max || 100) - (a.min || 0)) * 100)}%"></i></span><span class="m-v">${worldVal(k, v, a.max || 100)}</span></div>`; };
    const draw = () => {
      let body = '';
      if (tab === 'balance') body = `<div class="meters">${Object.keys(A).filter(k => A[k].kind === 'world' && (!A[k].activeIf || test(A[k].activeIf))).map(row).join('')}</div><p class="fine-m">These are game measurements of the expedition, not judgements of anyone.</p>`;
      if (tab === 'self') body = `<div class="sat-h">${portraitOf(sid, st.pov, 64)}<div><b>${esc((charDef(sid, st.pov) || {}).n || '')}</b><p class="fine-m">${esc(((pack.origins || []).find(o => o.id === st.origin) || {}).role || '')}</p></div></div><div class="meters">${Object.keys(A).filter(k => A[k].kind === 'character').map(row).join('')}</div><p class="fine-m">Dharma Alignment is a game measurement of choices in this story, not a religious judgement.</p><h4>Abilities</h4><ul class="abl">${(((pack.origins || []).find(o => o.id === st.origin) || {}).abilities || []).map(a => `<li><b>${esc(a.n)}</b> — ${esc(a.d)}</li>`).join('')}</ul>`;
      if (tab === 'bonds') body = `<div class="meters">${Object.keys(A).filter(k => A[k].kind === 'relationship').map(row).join('')}</div><p class="fine-m">Faction morale and alliance cooperation are separate from these personal bonds.</p>`;
      if (tab === 'supplies') { const its = Object.keys(st.items).filter(k => st.items[k] > 0 && (pack.items[k].categories || []).includes('resource')); body = its.length ? `<div class="items">${its.map(k => `<div class="item">${IT.icon(pack.items[k].i || 'bag', 26)}<span><b>${esc(pack.items[k].n)} × ${st.items[k]}</b><small>${esc(pack.items[k].d)}</small></span></div>`).join('')}</div>` : '<p class="fine-m">No supplies left.</p>'; }
      if (tab === 'promises') { const ps = Object.entries(pack.promises || {}).filter(([k]) => st.flags['p_' + k]); body = ps.length ? `<ul class="prom">${ps.map(([k, p]) => { const v = st.flags['p_' + k]; return `<li class="${v}"><b>${esc(p.n)}</b><small>${esc(p.d)}</small><em>${v === 'made' ? 'Given — not yet fulfilled' : v === 'kept' ? 'Kept' : v === 'renegotiated' ? 'Renegotiated' : 'Broken'}</em></li>`; }).join('')}</ul>` : '<p class="fine-m">You have made no promises yet. Those you make will wait here — and so will those who trust them.</p>'; }
      if (tab === 'map') body = mapSVG();
      ov.m.querySelector('.sheet').innerHTML = `<button class="btn ghost x" data-close aria-label="${t('close')}">✕</button><h3>${esc(pack.title)}</h3><div class="chips filt">${tabs.map(([k, n]) => `<button class="chip ${tab === k ? 'on' : ''}" data-dt="${k}">${n}</button>`).join('')}</div>${body}`;
      $$('[data-dt]', ov.m).forEach(b => b.onclick = () => { tab = b.dataset.dt; draw(); });
    };
    draw();
  }
  function mapSVG() {
    const { pack, st, sid } = cur, L = pack.locations || {}, d = P.discoveries[sid] || {};
    const seen = id => st.location === id || (st.locations || {})[id] || d['location:' + id];
    const ids = Object.keys(L).filter(id => !L[id].hidden || seen(id));
    return `<svg class="cmap" viewBox="0 0 360 300" role="img" aria-label="Celestial navigation map"><rect width="360" height="300" rx="14" fill="#0d1a30"/>${Array.from({ length: 30 }, (_, i) => `<circle cx="${(i * 53) % 360}" cy="${(i * 37) % 300}" r=".9" fill="#cfd8ff" opacity=".5"/>`).join('')}
      ${(pack.routes || []).filter(([a, b]) => ids.includes(a) && ids.includes(b)).map(([a, b]) => `<line x1="${L[a].x}" y1="${L[a].y}" x2="${L[b].x}" y2="${L[b].y}" stroke="#f2b33d" stroke-opacity=".35" stroke-dasharray="4 4"/>`).join('')}
      ${ids.map(id => { const l = L[id], here = st.location === id, v = seen(id); return `<g><circle cx="${l.x}" cy="${l.y}" r="${here ? 13 : 9}" fill="${v ? l.c : '#2a3550'}" stroke="${here ? '#fff' : '#f2b33d'}" stroke-width="${here ? 2.5 : 1}"/><text x="${l.x}" y="${l.y + 24}" text-anchor="middle" fill="${v ? '#f4ecd8' : '#8a93ad'}" font-size="10">${esc(v ? l.n : '?')}</text></g>`; }).join('')}</svg>
      <p class="fine-m">A stylized game map of the places in this story — not a depiction of Hindu cosmology. Travel follows the story.</p>`;
  }

  /* ───────── KARMA CHAKRA (12:00 AM IST daily) ───────── */
  const C = () => U.currency.chakra, DAY = 864e5, OFF = () => C().resetUtcOffsetMinutes * 60000;
  const istDay = (ts = Date.now()) => new Date(ts + OFF()).toISOString().slice(0, 10);
  const msToReset = () => { const n = Date.now() + OFF(); return (Math.floor(n / DAY) + 1) * DAY - n; };
  const fmt = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map(x => String(x).padStart(2, '0')).join(':'); };
  const SLOT_COL = { 1: '#1f6f68', 2: '#2b8a5e', 3: '#b9587a', 4: '#d98c2b', 5: '#e8452c', 10: '#f2b33d', again: '#f2ead9' };
  function wheelSVG(rot) {
    const SL = C().slots, R = 150, seg = 360 / SL.length, pt = (a, r) => [r * Math.sin(a * Math.PI / 180), -r * Math.cos(a * Math.PI / 180)];
    const slices = SL.map((v, i) => { const [x0, y0] = pt(i * seg, R), [x1, y1] = pt((i + 1) * seg, R), light = v === 'again' || v === 10; return `<path d="M0 0L${x0.toFixed(1)} ${y0.toFixed(1)}A${R} ${R} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}Z" fill="${SLOT_COL[v]}" stroke="#0b1d1f" stroke-width="2"/><g transform="rotate(${i * seg + seg / 2})"><text x="0" y="-116" text-anchor="middle" class="w-t" fill="${light ? '#1a1205' : '#fff'}" font-size="${v === 'again' ? 15 : 22}">${v === 'again' ? '↻' : v}</text>${v === 'again' ? `<text x="0" y="-98" text-anchor="middle" fill="#1a1205" font-size="10" font-weight="700">+${C().againReward}</text>` : ''}</g>`; }).join('');
    return `<svg viewBox="-170 -176 340 346" class="wheel-svg" role="img" aria-label="Karma Chakra wheel with ${SL.length} slots"><g class="wheel" style="transform:rotate(${rot}deg)">${slices}<circle r="${R}" fill="none" stroke="#f2b33d" stroke-width="5"/><circle r="38" fill="#0b1d1f" stroke="#f2b33d" stroke-width="4"/>${Array.from({ length: 12 }, (_, i) => `<path d="M0 0L0 -30" transform="rotate(${i * 30})" stroke="#f2b33d" stroke-width="2.4"/>`).join('')}<circle r="9" fill="#f2b33d"/></g><path d="M0 -146L-14 -174H14Z" fill="#e8452c" stroke="#fff" stroke-width="2"/></svg>`;
  }
  function chakra() {
    const counts = {}; C().slots.forEach(v => counts[v] = (counts[v] || 0) + 1);
    const ov = overlay(`<h2 class="h2">${t('karmaChakra')}</h2><p class="lede">One free spin every day, renewed at ${C().resetLabel}. Each chapter opens for 3 mudras.</p><div class="chakra-grid"><div class="wheel-box">${wheelSVG(P.chakra.rot)}</div><div class="chakra-side"><div class="bal">${M(34)}<span><b class="mud-n">${P.mudras}</b> ${t('mudras').toLowerCase()}</span></div><button class="btn primary big" id="spin"></button><p class="next" id="nxt"></p><p class="g-msg" id="res" aria-live="polite"></p><details class="odds"><summary>What is on the wheel</summary><ul>${Object.entries(counts).map(([v, n]) => `<li><b>${v === 'again' ? `Spin again + ${C().againReward} mudras` : `${v} mudra${v == 1 ? '' : 's'}`}</b> · ${n} slot${n > 1 ? 's' : ''}</li>`).join('')}</ul><p class="fine-m">Every slot is equally likely: 1 in ${C().slots.length}. Streak: ${P.chakra.streak} day${P.chakra.streak === 1 ? '' : 's'}. Mudras are a game currency with no real-money value.</p></details></div></div>`, 'chakra-m');
    const btn = $('#spin', ov.m), nxt = $('#nxt', ov.m), res = $('#res', ov.m), wheel = $('.wheel', ov.m);
    let busy = false;
    const refresh = () => { const n = spinsLeft(); btn.disabled = busy || !n || readOnly; btn.textContent = busy ? 'Turning…' : n ? (n > 1 ? `Spin (${n} spins)` : 'Spin the Chakra') : 'Come back tomorrow'; nxt.textContent = `Next free spin in ${fmt(msToReset())} · ${C().resetLabel}`; };
    refresh(); ov.timers.push(setInterval(refresh, 1000));
    btn.onclick = () => {
      if (busy || !spinsLeft() || readOnly) return;
      if (P.chakra.extra > 0) P.chakra.extra--;
      else { const y = istDay(Date.now() - DAY); P.chakra.streak = P.chakra.last === y ? P.chakra.streak + 1 : 1; P.chakra.last = istDay(); }
      const k = IT.rng.newSeed() % C().slots.length, v = C().slots[k], seg = 360 / C().slots.length;
      P.chakra.rot = P.chakra.rot - (P.chakra.rot % 360) + 360 * 6 + (360 - (k * seg + seg / 2)) + (Math.random() - .5) * seg * .7;
      P.counters.spins++;
      if (v === 'again') { P.mudras += C().againReward; P.chakra.extra++; P.counters.hitAgain++; } else { P.mudras += v; if (v === 10) P.counters.hit10++; }
      P.counters.maxMudras = Math.max(P.counters.maxMudras, P.mudras);
      save(); // the result is committed before the wheel even starts to turn
      busy = true; refresh(); res.textContent = '';
      const reduce = SET.reduceMotion || matchMedia('(prefers-reduced-motion: reduce)').matches;
      wheel.style.transition = `transform ${reduce ? .6 : 4.6}s cubic-bezier(.15,.7,.1,1)`;
      requestAnimationFrame(() => wheel.style.transform = `rotate(${P.chakra.rot}deg)`);
      const ticks = reduce ? [] : Array.from({ length: 14 }, (_, i) => setTimeout(() => IT.audio.sfx('tick'), 120 + i * i * 22)); ov.timers.push(...ticks);
      setTimeout(() => { busy = false; updateChips(); refresh(); res.innerHTML = v === 'again' ? `Spin again! <b>+${C().againReward} mudras</b>, and the wheel is yours once more.` : `<b>+${v} mudra${v > 1 ? 's' : ''}</b>${v === 10 ? ' — the gods smile on you.' : '.'}`; IT.audio.sfx('reward'); checkAch(); save(); }, reduce ? 700 : 4700);
    };
  }

  /* ───────── DAILY REWARD (claimed on Home, renews at 12:00 AM IST) ─────────
     Day 1–6: 1–6 mudras; day 7: 6 mudras + one Karma Chakra spin. Missing a day restarts at day 1;
     after day 7 the day-7 reward repeats every day while the streak lasts. */
  const DR = () => U.currency.dailyReward;
  const mudN = n => `${n} mudra${n === 1 ? '' : 's'}`;
  function dailyState() {
    const d = P.daily, today = istDay(), yest = istDay(Date.now() - DAY);
    const available = d.last !== today && !readOnly;
    const cont = d.last === yest || d.last === today;
    const nextDay = d.last === today ? d.day : cont ? Math.min(d.day + 1, 7) : 1;
    const streakNext = d.last === today ? d.streak : cont ? d.streak + 1 : 1;
    return { available, nextDay, streakNext, broken: !!d.last && !cont && d.day > 0 };
  }
  function claimDaily() {
    const s = dailyState(); if (!s.available) return null;
    const r = DR().days[s.nextDay - 1], id = `daily:${istDay()}`;
    if (L[id]) return null; // ledger: one claim per IST day, even across tabs or restores
    P.daily = { last: istDay(), day: s.nextDay, streak: s.streakNext, best: Math.max(P.daily.best || 0, s.streakNext) };
    IT.prog.grantMudras(P, L, id, r.mudras);
    if (r.spins) P.chakra.extra += r.spins;
    save(); IT.audio.sfx('reward'); checkAch(); updateChips();
    return r;
  }
  function dailyView() {
    const ov = overlay('', 'daily-m');
    const draw = () => {
      const s = dailyState(), cur = s.available ? s.nextDay : P.daily.day;
      ov.m.querySelector('.sheet').innerHTML = `<button class="btn ghost x" data-close aria-label="${t('close')}">✕</button><h2 class="h2">Daily Reward</h2><p class="lede">Claim once a day — it renews at ${DR().resetLabel}. Come back every day to climb to day 7; miss a day and it starts again at day 1. From day 7 on, the day-7 reward is yours every day.</p>${s.broken && s.available ? '<p class="note warn">Your streak was broken, so the reward is back to day 1.</p>' : ''}
        <ol class="daily">${DR().days.map((r, i) => { const n = i + 1, done = s.available ? n < cur : n <= cur, here = n === cur; return `<li class="${done ? 'got' : ''} ${here ? 'now' : ''}"><small>Day ${n}${n === 7 ? '+' : ''}</small>${M(26)}<b>${r.mudras}</b>${r.spins ? `<span class="plus">+ ${IT.icon('chakra', 14)} spin</span>` : ''}${done ? `<em>${IT.icon('check', 14)}</em>` : ''}</li>`; }).join('')}</ol>
        <div class="g-actions center">${s.available ? `<button class="btn primary big" id="claimd">Claim day ${cur}: ${mudN(DR().days[cur - 1].mudras)}${DR().days[cur - 1].spins ? ' + 1 Chakra spin' : ''}</button>` : `<p class="next">Claimed today. Next reward in ${fmt(msToReset())}.</p>`}</div>
        <p class="fine-m center">Streak: ${P.daily.streak || 0} day${P.daily.streak === 1 ? '' : 's'} · best ${P.daily.best || 0}</p>`;
      const b = $('#claimd', ov.m); if (b) b.onclick = () => { const r = claimDaily(); if (r) { toast(`${M()} +${mudN(r.mudras)}${r.spins ? ' and a free Chakra spin' : ''}`, 'relic'); draw(); if (view === 'home') home(); } };
    };
    draw(); ov.timers.push(setInterval(() => { if (!$('#claimd', ov.m)) { const n = $('.next', ov.m); if (n) n.textContent = `Claimed today. Next reward in ${fmt(msToReset())}.`; } }, 1000));
  }

  /* ───────── ACHIEVEMENTS (gallery) ───────── */
  const RARITY_N = { common: 'Common', uncommon: 'Uncommon', rare: 'Rare', epic: 'Epic', legendary: 'Legendary', mythic: 'Mythic', transcendent: 'Transcendent' };
  function achArt(a, got) {
    const art = a.art || {};
    let fg = '';
    if (art.char && art.story) fg = `<div class="aa-fg">${portraitOf(art.story, art.char, 120)}</div>`;
    else if (art.chakra) fg = `<div class="aa-fg mini-wheel">${wheelSVG(37)}</div>`;
    else fg = `<div class="aa-fg emblem">${IT.icon(art.icon || 'star', 64)}</div>`;
    return `<div class="aa ${got ? '' : 'veiled'}">${IT.scene(art.scene || 'title')}${fg}${got ? '' : `<span class="aa-lock">${IT.icon('lock', 26)}</span>`}</div>`;
  }
  let achFilter = 'all';
  async function achievements() {
    await Promise.all(playable().map(e => ensurePack(e.id).catch(() => null)));
    const list = U.achievements.list, got = list.filter(a => P.ach[a.id]).length;
    const due = list.filter(a => P.ach[a.id] && !P.ach[a.id].claimed);
    const reward = a => a.reward ?? U.currency.universal.earn.achievement[a.rarity] ?? 1;
    const cats = ['all', ...U.achievements.categories];
    const shown = list.filter(a => achFilter === 'all' || a.cat === achFilter);
    app.innerHTML = `${top()}<main class="wrap"><h2 class="h2">${t('achievements')}</h2><p class="lede">${got} of ${list.length} unlocked. Each unlock reveals its painting and carries mudras to claim.</p>${due.length ? `<button class="btn primary" id="all">${t('claim')} all · ${due.reduce((n, a) => n + reward(a), 0)} ${M()}</button>` : ''}<div class="chips filt">${cats.map(c => `<button class="chip ${achFilter === c ? 'on' : ''}" data-f="${esc(c)}">${c === 'all' ? 'All' : esc(c)}</button>`).join('')}</div>
      <div class="gallery">${shown.map(a => { const s = P.ach[a.id]; return `<figure class="gcard r-${a.rarity} ${s ? 'got' : ''}">${achArt(a, !!s)}<figcaption><span class="rar">${RARITY_N[a.rarity]}${a.title ? ' · title' : ''}</span><b>${esc(a.n)}</b><small>${esc(a.d)}</small>${s ? (s.claimed ? `<em class="claimed">+${reward(a)} ${t('claimed').toLowerCase()}</em>` : `<button class="btn primary sm" data-claim="${a.id}">${t('claim')} +${reward(a)} ${M(14)}</button>`) : `<em>+${reward(a)} ${M(14)}</em>`}</figcaption></figure>`; }).join('')}</div></main>${nav()}`;
    bindChrome();
    const claim = ids => { let n = 0; ids.forEach(id => { const a = list.find(x => x.id === id); if (P.ach[id] && !P.ach[id].claimed) { P.ach[id].claimed = true; n += IT.prog.grantMudras(P, L, `ach:${id}`, reward(a)); } }); save(); IT.audio.sfx('reward'); toast(`${M()} +${n} ${t('mudras').toLowerCase()}`, 'relic'); checkAch(); const y = scrollY; achievements().then(() => scrollTo(0, y)); };
    $$('[data-claim]').forEach(b => b.onclick = () => claim([b.dataset.claim]));
    const all = $('#all'); if (all) all.onclick = () => claim(due.map(a => a.id));
    $$('[data-f]').forEach(b => b.onclick = () => { achFilter = b.dataset.f; achievements(); });
  }

  /* ───────── COLLECTION ───────── */
  let colTab = 'archive';
  async function collection() {
    await Promise.all(playable().map(e => ensurePack(e.id).catch(() => null)));
    if (colTab === 'archive') return archiveView();
    const tabs = ['archive', 'characters', 'items', 'endings']; if (playable().some(e => PACKS[e.id] && PACKS[e.id].chronicle)) tabs.push('chronicle');
    if (Object.keys(P.multiverse).length) tabs.push('multiverse');
    let body = '';
    for (const e of playable()) {
      const p = PACKS[e.id]; if (!p) continue; const d = P.discoveries[e.id] || {};
      if (colTab === 'characters') { const ids = Object.keys(p.characters); const n = ids.filter(c => d['char:' + c]).length; body += `<h3 class="cat-h">${esc(p.title)} · ${n}/${ids.length}</h3><div class="cgrid">${ids.map(c => d['char:' + c] ? `<figure>${portraitOf(e.id, c, 110)}<figcaption><b>${esc(p.characters[c].n)}</b><small>${esc(p.characters[c].role)}</small></figcaption></figure>` : `<figure class="undisc">${IT.silhouette({ size: 110 })}<figcaption><b>?</b><small>Not yet met</small></figcaption></figure>`).join('')}</div>`; }
      if (colTab === 'items') { const ids = Object.keys(p.items); const n = ids.filter(k => d['item:' + k]).length; body += `<h3 class="cat-h">${esc(p.title)} · ${n}/${ids.length}</h3><div class="items">${ids.map(k => d['item:' + k] ? `<div class="item ${p.items[k].rarity === 'rare' ? 'relic' : ''}">${IT.icon(p.items[k].i || k, 28)}<span><b>${esc(p.items[k].n)}</b><small>${esc(p.items[k].d)}</small></span></div>` : `<div class="item missing">${IT.icon('lock', 28)}<span>?</span></div>`).join('')}</div>`; }
      if (colTab === 'chronicle' && p.chronicle) { const ids = Object.keys(p.chronicle); const n = ids.filter(k => d['chronicle:' + k]).length; body += `<h3 class="cat-h">Emergence Chronicle · ${esc(p.title)} · ${n}/${ids.length}</h3><p class="fine-m">A game collection of what rose from the ocean in the accounts this story follows — not a single canonical list of fourteen ratnas.</p><div class="gallery">${ids.map(k => { const c = p.chronicle[k]; return d['chronicle:' + k] ? `<figure class="gcard got r-${c.rarity || 'rare'}"><div class="aa">${IT.scene(c.scene || 'kshira')}<div class="aa-fg emblem">${IT.icon(c.i || 'star', 60)}</div></div><figcaption><span class="rar">${esc(c.source)}</span><b>${esc(c.n)}</b><small>${esc(c.d)}</small><small class="tags">Chapter: ${esc(c.chapter)} · ${esc(c.related)}</small></figcaption></figure>` : `<figure class="gcard"><div class="aa veiled">${IT.scene('kshira')}<span class="aa-lock">${IT.icon('lock', 26)}</span></div><figcaption><b>Not yet risen</b><small>Something still waits beneath the ocean.</small></figcaption></figure>`; }).join('')}</div>`; 
        if (colTab === 'chronicle' && p.connections) { const open = p.connections.filter(c => d[c.when]); if (open.length) body += `<h3 class="cat-h">Across the stories · ${open.length}/${p.connections.length}</h3><p class="fine-m">Notes only — nothing carries between stories.</p><div class="conn">${open.map(c => `<p><b>${esc(c.n)}</b> ${esc(c.d)}</p>`).join('')}</div>`; }
      }
      if (colTab === 'endings') { const ids = Object.keys(p.endings); body += `<h3 class="cat-h">${esc(p.title)}</h3><div class="items wide">${ids.map(k => d['ending:' + k] ? `<div class="item">${IT.icon('crown', 28)}<span><b>${esc(p.endings[k].n)}</b><small>${p.endings[k].canon ? 'Traditional ending' : 'What-if ending — a fictional path'}</small></span></div>` : `<div class="item missing">${IT.icon('lock', 28)}<span>An undiscovered ending</span></div>`).join('')}</div>`; }
    }
    if (colTab === 'multiverse') body = `<div class="items">${Object.keys(P.multiverse).map(k => `<div class="item">${IT.icon('gem', 28)}<span><b>${esc(k)}</b></span></div>`).join('')}</div>`;
    app.innerHTML = `${top()}<main class="wrap"><h2 class="h2">${t('collection')}</h2><p class="lede">Everything you have discovered stays here forever — even when you restart a story.</p><div class="chips filt">${tabs.map(x => `<button class="chip ${colTab === x ? 'on' : ''}" data-tab="${x}">${tabLabel(x)}</button>`).join('')}</div>${body}</main>${nav()}`;
    bindChrome();
    $$('[data-tab]').forEach(b => b.onclick = () => { colTab = b.dataset.tab; collection(); });
  }
  const tabLabel = x => x === 'multiverse' ? 'Multiverse' : x === 'chronicle' ? 'Emergence Chronicle' : x === 'archive' ? 'Eternal Archive' : t(x);

  /* ───────── THE ETERNAL ARCHIVE ─────────
     One entry per universal identity (content/eternal-archive/archive.json, built by tools/build-archive.mjs).
     Nothing is stored for it: an entry opens when any of its appearances has been discovered in a story,
     facts open one by one with their own discoveries, and family ties open only when both people are known
     (and, for secrets, when the chapter that reveals them is done). Undiscovered entries are counted, never named. */
  let ARCH = null, archCat = 'characters', archQ = '';
  const archDisc = (story, key) => !!(P.discoveries[story] && P.discoveries[story][key]);
  const archOpen = e => e.appear.some(a => playable().some(x => x.id === a.story) && archDisc(a.story, a.unlock));
  async function archiveView() {
    if (!ARCH) try { ARCH = await IT.load.archive(); } catch (e) { app.innerHTML = `${top()}<main class="wrap"><p class="lede">The Eternal Archive could not be loaded. ${esc(e.message)}</p></main>${nav()}`; bindChrome(); return; }
    const live = ARCH.entries.filter(e => e.appear.some(a => playable().some(x => x.id === a.story)));
    const open = live.filter(archOpen), cats = ARCH.categories.filter(c => live.some(e => e.cat === c.id) || (c.id === 'lineages' && Object.keys(ARCH.lineages).length));
    if (!cats.some(c => c.id === archCat)) archCat = cats[0] ? cats[0].id : 'characters';
    const q = archQ.trim().toLowerCase(), match = e => !q || [e.n, e.hi, ...(e.alt || [])].some(x => x && x.toLowerCase().includes(q));
    const inCat = live.filter(e => e.cat === archCat), shown = (q ? open : open.filter(e => e.cat === archCat)).filter(match);
    const tabs = ['archive', 'characters', 'items', 'endings'].concat(playable().some(e => PACKS[e.id] && PACKS[e.id].chronicle) ? ['chronicle'] : [], Object.keys(P.multiverse).length ? ['multiverse'] : []);
    let body;
    if (archCat === 'lineages' && !q) {
      body = `<div class="items wide">${Object.entries(ARCH.lineages).filter(([, L]) => playable().some(x => x.id === L.story)).map(([id, L]) => { const known = lineagePeople(L).length; return known ? `<button class="item arch-l" data-lin="${id}">${IT.icon('scroll', 28)}<span><b>${esc(L.n)}</b><small>${known} ${known === 1 ? 'person' : 'people'} known</small></span></button>` : `<div class="item locked">${IT.icon('lock', 28)}<span><b>Undiscovered lineage</b></span></div>`; }).join('')}</div>`;
    } else {
      body = `<div class="cgrid arch">${shown.map(archCard).join('')}</div>${!q && inCat.length - inCat.filter(archOpen).length > 0 ? `<p class="fine-m">${inCat.length - inCat.filter(archOpen).length} more ${inCat.length - inCat.filter(archOpen).length === 1 ? 'entry waits' : 'entries wait'} to be discovered here.</p>` : ''}${q && !shown.length ? '<p class="fine-m">Nothing you have discovered matches.</p>' : ''}`;
    }
    app.innerHTML = `${top()}<main class="wrap"><h2 class="h2">${t('collection')}</h2><div class="chips filt">${tabs.map(x => `<button class="chip ${colTab === x ? 'on' : ''}" data-tab="${x}">${tabLabel(x)}</button>`).join('')}</div>
      <h3 class="cat-h">The Eternal Archive · ${open.length}/${live.length}</h3><p class="fine-m">One record for every person, place and power across the stories. Entries open as you discover them, and reveal more as you play — never ahead of the story.</p>
      <input class="arch-q" id="aq" type="search" placeholder="Search what you have discovered" value="${esc(archQ)}" aria-label="Search the archive">
      ${q ? '' : `<div class="chips filt">${cats.map(c => { const all = live.filter(e => e.cat === c.id), got = all.filter(archOpen).length; return `<button class="chip ${archCat === c.id ? 'on' : ''}" data-acat="${c.id}">${esc(c.n)}${c.id === 'lineages' ? '' : ` · ${got}/${all.length}`}</button>`; }).join('')}</div>`}
      ${body}</main>${nav()}`;
    bindChrome();
    $$('[data-tab]').forEach(b => b.onclick = () => { colTab = b.dataset.tab; collection(); });
    $$('[data-acat]').forEach(b => b.onclick = () => { archCat = b.dataset.acat; archiveView(); });
    $$('[data-ae]').forEach(b => b.onclick = () => archEntry(b.dataset.ae));
    $$('[data-lin]').forEach(b => b.onclick = () => lineageView(b.dataset.lin));
    const aq = $('#aq'); aq.oninput = () => { archQ = aq.value; clearTimeout(aq._t); aq._t = setTimeout(() => { archiveView(); const x = $('#aq'); x.focus(); x.setSelectionRange(x.value.length, x.value.length); }, 250); };
  }
  function archFace(e, size) { const a = e.appear.find(x => x.portrait && archDisc(x.story, x.unlock)); return a ? portraitOf(a.portrait.story, a.portrait.char, size) : `<span class="arch-ic">${IT.icon({ characters: 'user', places: 'map', kingdoms: 'crown', treasures: 'gem', astras: 'bow', shastras: 'key', vows: 'scroll', sources: 'book', realities: 'star', artefacts: 'gem', manifestations: 'sun', battles: 'flag' }[e.cat] || 'star', size * .45)}</span>`; }
  function archCard(e) { return `<button class="ccard" data-ae="${esc(e.id)}">${archFace(e, 72)}<b>${esc(e.n)}</b>${e.hi ? `<small class="hi">${esc(e.hi)}</small>` : ''}${e.fiction ? '<small class="tag-f">Game-only</small>' : e.variant ? '<small class="tag-v">Variant tradition</small>' : ''}</button>`; }
  function archEntry(id) {
    const e = ARCH.entries.find(x => x.id === id); if (!e || !archOpen(e)) return;
    const seen = e.appear.filter(a => archDisc(a.story, a.unlock) && playable().some(x => x.id === a.story));
    const facts = e.facts.filter(f => archDisc(f.story, f.unlock)), hiddenFacts = e.facts.length - facts.length;
    const kin = Object.values(ARCH.lineages).flatMap(L => L.edges.filter(ed => (ed.a === id || ed.b === id) && edgeOpen(ed)).map(ed => ed.a === id ? ed.b : ed.a));
    const rel = [...new Set([...(e.related || []), ...kin])].map(r => ARCH.entries.find(x => x.id === r)).filter(x => x && archOpen(x));
    const lin = Object.entries(ARCH.lineages).filter(([, L]) => L.edges.some(ed => ed.a === id || ed.b === id) && playable().some(x => x.id === L.story));
    overlay(`<div class="sat-h">${archFace(e, 84)}<div><h3>${esc(e.n)}${e.hi ? ` <span class="hi">${esc(e.hi)}</span>` : ''}</h3><p class="fine-m">${esc((ARCH.categories.find(c => c.id === e.cat) || {}).n || '')}${e.alt && e.alt.length ? ' · also ' + e.alt.map(esc).join(', ') : ''}</p></div></div>
      <p>${esc(e.d)}</p>
      ${e.fiction ? '<p class="note"><b>Game-only.</b> This is fictional material created for Kathayein, not part of any traditional text.</p>' : ''}${e.variant ? '<p class="note"><b>Variant tradition.</b> This comes from a later, regional or devotional telling rather than the principal text.</p>' : ''}
      ${e.src ? `<p class="fine-m"><b>Source:</b> ${esc(e.src)}</p>` : ''}
      <h4>In the stories</h4><ul class="arch-list">${seen.map(a => `<li><b>${esc(a.storyTitle)}</b>${a.role ? ` — ${esc(a.role)}` : ''}${a.as !== e.n ? ` (as ${esc(a.as)})` : ''}</li>`).join('')}</ul>
      ${facts.length ? `<h4>What you have learned</h4><ul class="arch-list">${facts.map(f => `<li>${esc(f.t)}</li>`).join('')}</ul>` : ''}${hiddenFacts ? `<p class="fine-m">${hiddenFacts} more ${hiddenFacts === 1 ? 'record' : 'records'} will open as you play.</p>` : ''}
      ${rel.length ? `<h4>Related</h4><div class="chips">${rel.map(r => `<button class="chip" data-ae2="${esc(r.id)}">${esc(r.n)}</button>`).join('')}</div>` : ''}
      ${lin.length ? `<div class="g-actions">${lin.map(([lid, L]) => `<button class="btn" data-lin2="${lid}">${IT.icon('scroll', 16)} ${esc(L.n)}</button>`).join('')}</div>` : ''}`);
    $$('[data-ae2]').forEach(b => b.onclick = () => { closeOverlays(); archEntry(b.dataset.ae2); });
    $$('[data-lin2]').forEach(b => b.onclick = () => { closeOverlays(); lineageView(b.dataset.lin2); });
  }
  const closeOverlays = () => $$('.modal').forEach(m => m.remove());
  const edgeOpen = ed => { const a = ARCH.entries.find(x => x.id === ed.a), b = ARCH.entries.find(x => x.id === ed.b); return a && b && archOpen(a) && archOpen(b) && (!ed.reveal || archDisc(ed.story, ed.reveal)); };
  function lineagePeople(L) { const ids = new Set(); for (const ed of L.edges) if (edgeOpen(ed)) { ids.add(ed.a); ids.add(ed.b); } return [...ids]; }
  // A family tree drawn only from what the player knows: generations from parent links, spouses and siblings side by side.
  function lineageView(lid) {
    const L = ARCH.lineages[lid], edges = L.edges.filter(edgeOpen), ids = lineagePeople(L);
    if (!ids.length) { toast('You have not met anyone of this line yet.'); return; }
    const gen = Object.fromEntries(ids.map(i => [i, 0]));
    for (let k = 0; k < 8; k++) for (const ed of edges) { if (ed.rel === 'parent' || ed.rel === 'ancestor') gen[ed.b] = Math.max(gen[ed.b], gen[ed.a] + 1); if (ed.rel === 'spouse' || ed.rel === 'sibling') gen[ed.a] = gen[ed.b] = Math.max(gen[ed.a], gen[ed.b]); }
    const rows = {}; ids.forEach(i => (rows[gen[i]] = rows[gen[i]] || []).push(i));
    const W = 120, H = 112, cols = Math.max(...Object.values(rows).map(r => r.length)), width = Math.max(320, cols * W), pos = {};
    Object.entries(rows).forEach(([g, r]) => r.forEach((i, k) => pos[i] = { x: (width - r.length * W) / 2 + k * W + W / 2, y: +g * H + 46 }));
    const height = (Math.max(...Object.keys(rows).map(Number)) + 1) * H + 10;
    const lines = edges.map(ed => { const a = pos[ed.a], b = pos[ed.b]; const dash = ed.rel === 'spouse' ? '' : ed.rel === 'sibling' ? 'stroke-dasharray="2 4"' : ed.rel === 'ancestor' ? 'stroke-dasharray="8 5"' : ''; return `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="${ed.rel === 'spouse' ? 'var(--tur)' : 'currentColor'}" stroke-width="2" opacity=".55" ${dash}/>`; }).join('');
    const nodes = ids.map(i => { const e = ARCH.entries.find(x => x.id === i), p = pos[i]; return `<g class="ln" data-ae3="${i}" tabindex="0" role="button" aria-label="${esc(e.n)}"><circle cx="${p.x}" cy="${p.y}" r="30" stroke-width="2"/><text x="${p.x}" y="${p.y + 48}" text-anchor="middle" font-size="13" fill="currentColor">${esc(e.n)}</text><text x="${p.x}" y="${p.y + 6}" text-anchor="middle" font-size="18" fill="currentColor">${esc((e.hi || e.n).slice(0, 1))}</text></g>`; }).join('');
    const hidden = L.edges.length - edges.length;
    overlay(`<h3>${esc(L.n)}</h3><p class="fine-m">Only the people and ties you have discovered. Solid gold: married · solid: parent and child · dotted: siblings · dashed: distant ancestor.</p><div class="lin-wrap"><svg viewBox="0 0 ${width} ${height}" width="100%" style="max-width:${width}px" role="img" aria-label="Family tree of ${esc(L.n)}">${lines}${nodes}</svg></div>${hidden ? `<p class="fine-m">${hidden} ${hidden === 1 ? 'tie is' : 'ties are'} still unknown to you.</p>` : ''}`);
    $$('[data-ae3]').forEach(g => { const f = () => { closeOverlays(); archEntry(g.dataset.ae3); }; g.onclick = f; g.onkeydown = ev => { if (ev.key === 'Enter') f(); }; });
  }

  /* ───────── PROFILE ───────── */
  async function profile() {
    await Promise.all(playable().map(e => ensurePack(e.id).catch(() => null)));
    const { lo, hi } = IT.prog.bounds(P.level);
    const titles = U.achievements.list.filter(a => a.title && P.ach[a.id]).map(a => a.title);
    const met = []; for (const e of playable()) { const p = PACKS[e.id]; if (!p) continue; for (const c of Object.keys(p.characters)) if ((P.discoveries[e.id] || {})['char:' + c]) met.push([e.id, c]); }
    const rc = {}; U.achievements.list.forEach(a => { if (P.ach[a.id]) rc[a.rarity] = (rc[a.rarity] || 0) + 1; });
    const cloud = accountHTML();
    app.innerHTML = `${top()}<main class="wrap narrow"><h2 class="h2">${t('profile')}</h2><div class="prof"><div class="prof-av">${P.avatar ? portraitOf(P.avatar.story, P.avatar.char, 120) : IT.silhouette({ size: 120 })}</div><div><label class="field">Name<input id="nm" maxlength="24" value="${esc(P.name)}"></label><label class="field">${t('title')}<select id="ti"><option value="">None</option>${titles.map(x => `<option ${x === P.title ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label></div></div>
      <section class="acct-box"><h3 class="h3">${t('account')}</h3>${cloud}</section>
      <div class="stats"><div><b>${P.level}</b><small>${t('level')}</small></div><div><b>${esc(IT.prog.classFor(P.level))}</b><small>${t('class')}</small></div><div><b>${P.xp.toLocaleString()}</b><small>XP</small></div><div><b>${P.mudras}</b><small>${t('mudras')}</small></div></div>
      <span class="m-bar"><i style="width:${hi > lo ? (P.xp - lo) / (hi - lo) * 100 : 100}%"></i></span><p class="fine-m">${hi > lo ? `${(hi - P.xp).toLocaleString()} XP to level ${P.level + 1}` : 'Highest level reached'}. Levels never make story characters stronger.</p>
      <h3 class="h3">Badges</h3><div class="badges">${Object.keys(RARITY_N).map(r => `<span class="bdg r-${r} ${rc[r] ? '' : 'off'}">${IT.icon('star', 16)} ${RARITY_N[r]} · ${rc[r] || 0}</span>`).join('')}</div>
      <h3 class="h3">Avatar</h3>${met.length ? `<div class="avs">${met.map(([s, c]) => `<button class="av ${P.avatar && P.avatar.char === c && P.avatar.story === s ? 'on' : ''}" data-av="${s}:${c}" aria-label="${esc(PACKS[s].characters[c].n)}">${portraitOf(s, c, 56)}</button>`).join('')}</div>` : '<p class="fine-m">Meet characters in the stories to use them as your avatar.</p>'}
      <h3 class="h3">Move your progress</h3><div class="g-actions"><button class="btn" id="ex">${t('exportSave')}</button><label class="btn" for="imf">${t('importSave')}</label><input type="file" id="imf" accept="application/json,.json" hidden></div><p class="fine" id="iom"></p></main>${nav()}`;
    bindChrome();
    $('#nm').onchange = e => { P.name = e.target.value.trim().slice(0, 24) || 'Pathik'; save(); };
    $('#ti').onchange = e => { P.title = e.target.value || null; save(); };
    $$('[data-av]').forEach(b => b.onclick = () => { const [s, c] = b.dataset.av.split(':'); P.avatar = { story: s, char: c }; save(); profile(); });
    $('#ex').onclick = exportProgress;
    $('#imf').onchange = e => importProgress(e.target.files[0]);
    bindAccount();
  }

  /* ───────── account (optional, username + password) ───────── */
  let authTab = 'signup', acctMsg = '';
  const ago = ts => { if (!ts) return 'not yet'; const m = Math.round((Date.now() - ts) / 60000); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : new Date(ts).toLocaleDateString(); };
  function accountHTML() {
    const C = IT.cloud;
    if (!C.checked) return `<p class="fine-m">Checking the account service…</p>`;
    if (!C.available) return `<p class="fine-m">${t('guest')}. ${C.configured ? 'Accounts could not be reached right now (are you offline?). Your progress is safe on this device — try again later, or move it with Export and Import below.' : 'Accounts are not switched on in this copy of Kathayein. You can still move your progress with Export and Import below.'}</p>`;
    if (C.user) return `<div class="acct"><p>${IT.icon('cloud', 18)} Signed in as <b>${esc(C.user.username)}</b> · last synced ${ago(syncInfo.at)}</p><p class="fine-m">Your progress is saved to your account automatically. Log in with the same username on any device to continue.</p><div class="g-actions"><button class="btn" id="sync">Sync now</button><button class="btn" id="cpw">Change password</button><button class="btn" id="so">Log out</button><button class="btn ghost" id="del">Delete account</button></div><form id="pwf" class="auth" hidden><input type="password" id="pw0" autocomplete="current-password" placeholder="Current password" required><input type="password" id="pw1" autocomplete="new-password" placeholder="New password (8+ characters)" minlength="8" required><div class="g-actions"><button class="btn primary" type="submit">Save new password</button></div></form><p class="fine" id="aerr">${esc(acctMsg)}</p></div>`;
    const su = authTab === 'signup';
    return `<div class="acct"><p class="fine-m">You are playing as a guest — everything is saved on this device. <b>Sign up</b> to save your progress to an account and continue on any device. The progress you already have comes with you.</p><div class="chips"><button class="chip ${su ? 'on' : ''}" data-at="signup">Sign up</button><button class="chip ${su ? '' : 'on'}" data-at="login">Log in</button></div><form id="auth" class="auth"><input id="un" autocomplete="username" placeholder="Username" minlength="3" maxlength="20" pattern="[A-Za-z0-9_.]{3,20}" required autocapitalize="none" spellcheck="false"><input type="password" id="pw" autocomplete="${su ? 'new-password' : 'current-password'}" placeholder="${su ? 'Password (8+ characters)' : 'Password'}" ${su ? 'minlength="8"' : ''} required>${su ? '<input type="password" id="pw2" autocomplete="new-password" placeholder="Repeat password" required>' : ''}<div class="g-actions"><button class="btn primary" type="submit">${su ? 'Sign up' : 'Log in'}</button></div><p class="fine-m">${su ? 'Usernames: 3–20 letters, numbers, dot or underscore. No email needed — so keep your password safe: it cannot be recovered.' : 'Log in to continue the progress saved in your account.'}</p></form><p class="fine" id="aerr">${esc(acctMsg)}</p></div>`;
  }
  function bindAccount() {
    acctMsg = '';
    const err = m => { const el = $('#aerr'); if (el) el.textContent = m; };
    $$('[data-at]').forEach(b => b.onclick = () => { authTab = b.dataset.at; profile(); });
    const f = $('#auth');
    if (f) f.onsubmit = async ev => {
      ev.preventDefault(); const un = $('#un').value.trim(), pw = $('#pw').value;
      if (authTab === 'signup' && pw !== $('#pw2').value) return err('The two passwords are different.');
      const btn = $('button[type=submit]', f); btn.disabled = true; err(authTab === 'signup' ? 'Creating your account…' : 'Logging in…');
      try { authTab === 'signup' ? await IT.cloud.signUp(un, pw) : await IT.cloud.signIn(un, pw); } catch (e) { btn.disabled = false; err(e.message); }
    };
    const so = $('#so'); if (so) so.onclick = () => dialog(`<h3>Log out?</h3><p>Your account keeps everything saved so far. This device keeps a copy and carries on as a guest.</p>`, [[t('cancel'), null], ['Log out', async () => { await cloudPush(); await IT.cloud.signOut(); toast('Logged out. Playing as a guest on this device.'); }]]);
    const sy = $('#sync'); if (sy) sy.onclick = () => cloudReconcile(true);
    const cp = $('#cpw'); if (cp) cp.onclick = () => { $('#pwf').hidden = !$('#pwf').hidden; };
    const pf = $('#pwf'); if (pf) pf.onsubmit = async ev => { ev.preventDefault(); try { await IT.cloud.changePassword($('#pw0').value, $('#pw1').value); pf.hidden = true; err('Password changed. Other devices will need to log in again.'); } catch (e) { err(e.message); } };
    const del = $('#del'); if (del) del.onclick = () => {
      const m = dialog(`<h3>Delete your account?</h3><p>The account and the progress saved in it are erased for good. This device keeps its own copy as a guest. Enter your password to confirm.</p><input type="password" class="field-in" id="dpw" autocomplete="current-password"><p class="fine" id="derr"></p>`, [[t('cancel'), null], ['Delete account', null, 'danger']]);
      const b = $$('[data-i]', m)[1];
      b.onclick = async () => { try { await IT.cloud.deleteAccount($('#dpw', m).value); m.remove(); await IT.store.meta('sync:' + syncInfo.user, null); toast('Account deleted. Your progress stays on this device.'); } catch (e) { $('#derr', m).textContent = e.message; } };
    };
  }
  function nudgeSignUp() {
    if (IT.cloud.user || !IT.cloud.available || P.nudged || readOnly) return;
    P.nudged = Date.now(); save();
    after(() => dialog(`<h3>Keep your journey safe</h3><p>You are playing as a guest, so your progress lives only on this device. Sign up with a username and password to save it to an account and continue on any phone or computer.</p>`, [['Not now', null], ['Sign up', () => { authTab = 'signup'; go('profile'); after(() => { const u = $('#un'); u && u.focus(); }, 50); }]]), 1400);
  }
  const ioMsg = m => { const el = $('#iom'); if (el) el.textContent = m; else toast(esc(m)); };
  function exportProgress() {
    const blob = IT.store.exportBlob(P, ST, L), text = JSON.stringify(blob);
    const name = `kathayein-${P.name.replace(/\W+/g, '-').toLowerCase()}-${new Date().toISOString().slice(0, 10)}.json`;
    const embedded = window.top !== window.self;
    if (!embedded) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); ioMsg('Saved ' + name); return; }
    navigator.clipboard && navigator.clipboard.writeText(text).then(() => { ioMsg('Your progress was copied to the clipboard (downloads are blocked in this preview). Paste it into a .json file to keep it.'); }, () => { ioMsg('Copying was blocked here. Open Kathayein in its own tab to export.'); });
  }
  async function importProgress(file) {
    if (!file) return;
    const known = { stories: playable().map(e => e.id), difficulties: U.difficulty.order };
    let data; try { data = IT.store.validateImport(await file.text(), known); } catch (e) { ioMsg(e.message); return; }
    data.profile.level = IT.prog.levelFor(data.profile.xp);
    dialog(`<h3>${t('importSave')}?</h3><p>This replaces everything on this device with the imported progress: level ${data.profile.level}, ${data.profile.mudras} mudras, ${Object.keys(data.stories).length} active stor${Object.keys(data.stories).length === 1 ? 'y' : 'ies'}. This cannot be undone.</p>`, [[t('cancel'), null], ['Replace my progress', async () => { await IT.store.replaceAll(data); P = data.profile; L = data.ledger; ST = data.stories; normalizeProfile(); toast('Progress imported.', 'up'); go('home'); }, 'danger']]);
  }

  /* ───────── SETTINGS ───────── */
  async function settings() {
    view = 'settings';
    const voices = IT.audio.voices(), dl = [];
    if (IT.load.offlineCapable()) for (const e of playable()) if (await IT.load.isDownloaded(e)) dl.push(e);
    await Promise.all(playable().map(e => ensurePack(e.id).catch(() => null)));
    const narrators = playable().map(e => PACKS[e.id] && (PACKS[e.id].characters.valmiki ? ['valmiki', e.id] : PACKS[e.id].characters.vyasa ? ['vyasa', e.id] : null)).filter(Boolean);
    app.innerHTML = `${top()}<main class="wrap narrow"><div class="set-head"><h2 class="h2">${t('settings')}</h2><div class="cover-row">${narrators.map(([c, s]) => portraitOf(s, c, 64)).join('')}</div></div>
      <fieldset class="setf"><legend>${t('narration')}</legend>${IT.audio.canSpeak() ? `<label class="row"><input type="checkbox" id="nr" ${SET.narrate ? 'checked' : ''}> Read the story aloud (choices are never read)</label><label class="field">Narrator voice<select id="vc"><option value="">Best available (natural Indian English first)</option>${voices.map(v => `<option value="${esc(v.name)}" ${v.name === SET.voice ? 'selected' : ''}>${v.natural ? '★ ' : ''}${esc(v.name)} · ${esc(v.lang)}</option>`).join('')}</select></label><label class="field">Speed <input type="range" id="rt" min="0.7" max="1.3" step="0.05" value="${SET.rate}"></label><button class="btn sm" id="tv">Test the voice</button><p class="fine-m">Quoted speech is read in a separate character voice. ${IT.audio.hasNatural() ? 'Voices marked ★ are natural-sounding.' : 'This device has no natural-sounding voices. On Windows, Microsoft Edge offers natural Indian English voices; on Android, install Google’s speech voices.'}</p>` : '<p class="fine-m">This browser has no speech voices, so narration is unavailable here.</p>'}</fieldset>
      <fieldset class="setf"><legend>${t('music')} &amp; ${t('sfx')}</legend><label class="row"><input type="checkbox" id="mu" ${SET.music ? 'checked' : ''}> Bansuri and tanpura in the background</label><label class="field">${t('music')} volume <input type="range" id="vl" min="0" max="1" step="0.05" value="${SET.vol}"></label><label class="row"><input type="checkbox" id="sx" ${SET.sfx ? 'checked' : ''}> ${t('sfx')}</label><label class="field">${t('sfx')} volume <input type="range" id="sv" min="0" max="1" step="0.05" value="${SET.sfxVol}"></label></fieldset>
      <fieldset class="setf"><legend>Reading &amp; accessibility</legend><label class="field">${t('textSize')} <input type="range" id="ts" min="0.85" max="1.4" step="0.05" value="${SET.textSize}"></label><label class="row"><input type="checkbox" id="rv" ${SET.reveal ? 'checked' : ''}> ${t('textReveal')}</label><label class="row"><input type="checkbox" id="cf" ${SET.confirm ? 'checked' : ''}> ${t('confirmChoices')} (timed choices commit on one tap)</label><label class="row"><input type="checkbox" id="rm" ${SET.reduceMotion ? 'checked' : ''}> ${t('reduceMotion')}</label><label class="field">${t('language')}<select id="lg">${Object.entries(IT.i18n.langs).map(([k, v]) => `<option value="${k}" ${SET.lang === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label><p class="fine-m">The interface switches language; story text is in English for now.</p></fieldset>
      <fieldset class="setf"><legend>${t('storage')}</legend><p class="fine-m">Saved with ${IT.store.mode === 'idb' ? 'IndexedDB on this device' : IT.store.mode === 'ls' ? 'browser storage on this device' : 'temporary memory only — export to keep your progress'}.</p>${dl.length ? `<p>${t('downloaded')}: ${dl.map(e => `<button class="btn sm" data-undl="${e.id}">${esc(e.title)} · ${t('removeDownload')}</button>`).join(' ')}</p>` : ''}<div class="g-actions"><button class="btn" id="ex2">${t('exportSave')}</button><button class="btn" id="rss">${t('resetSettings')}</button><button class="btn danger" id="rsp">${t('resetProfile')}</button></div></fieldset>
      <p class="fine-m">Kathayein · stories ${playable().map(e => `${esc(e.title)} v${e.version}`).join(', ')}</p></main>${nav()}`;
    bindChrome();
    const q = s => $(s), upd = () => { saveSettings(); refreshToggles(); };
    if (q('#nr')) { q('#nr').onchange = e => { SET.narrate = e.target.checked; if (SET.narrate) SET.muted = false; upd(); }; q('#vc').onchange = e => { SET.voice = e.target.value; upd(); }; q('#rt').oninput = e => { SET.rate = +e.target.value; upd(); }; q('#tv').onclick = () => { SET.muted = false; SET.narrate = true; upd(); IT.audio.speak([{ text: 'Long ago, by the river Tamasa, a sage heard a bird cry.', voice: 'narrator' }, { text: 'Where you are, Ayodhya is.', voice: 'f', pitch: 1.08 }]); }; }
    q('#mu').onchange = e => { SET.music = e.target.checked; if (SET.music) SET.muted = false; upd(); IT.audio.unlock(SET); };
    q('#vl').oninput = e => { SET.vol = +e.target.value; upd(); };
    q('#sx').onchange = e => { SET.sfx = e.target.checked; upd(); IT.audio.sfx('select'); };
    q('#sv').oninput = e => { SET.sfxVol = +e.target.value; upd(); };
    q('#ts').oninput = e => { SET.textSize = +e.target.value; upd(); };
    q('#rv').onchange = e => { SET.reveal = e.target.checked; upd(); };
    q('#cf').onchange = e => { SET.confirm = e.target.checked; upd(); };
    q('#rm').onchange = e => { SET.reduceMotion = e.target.checked; upd(); };
    q('#lg').onchange = e => { SET.lang = e.target.value; upd(); settings(); };
    q('#ex2').onclick = () => { go('profile'); setTimeout(exportProgress, 50); };
    $$('[data-undl]').forEach(b => b.onclick = async () => { await IT.load.remove(catEntry(b.dataset.undl)); settings(); });
    q('#rss').onclick = () => dialog(`<h3>${t('resetSettings')}?</h3><p>Sound, reading and language settings return to their defaults. Progress is not touched.</p>`, [[t('cancel'), null], [t('resetSettings'), () => { SET = Object.assign({}, DEF); saveSettings(); settings(); }]]);
    q('#rsp').onclick = () => {
      const m = dialog(`<h3>${t('resetProfile')}?</h3><p>Every story, level, XP point, mudra, achievement and discovery on this device will be permanently erased. Type <b>ERASE</b> to confirm.</p><input class="field-in" id="cfmtxt" autocomplete="off">`, [[t('cancel'), null], [t('resetProfile'), null, 'danger']]);
      const btn = $$('[data-i]', m)[1]; btn.disabled = true;
      $('#cfmtxt', m).oninput = e => btn.disabled = e.target.value.trim() !== 'ERASE';
      btn.onclick = async () => { m.remove(); await IT.store.wipe(); P = newProfile(); L = {}; ST = {}; await save(); toast('Profile erased.'); go('home'); };
    };
  }

  /* ───────── cloud sync (optional) ─────────
     The account holds one save with a version number. This device remembers, per username, the version it
     last synced and its own updatedAt at that moment. Pushes name that version; if another device saved
     in between the server answers 409 and the player chooses which progress continues. */
  let pushT = null, syncing = false;
  const syncInfo = { user: null, version: null, at: 0 };
  async function loadSyncInfo() { const u = IT.cloud.user && IT.cloud.user.username.toLowerCase(); Object.assign(syncInfo, { user: u, version: null, at: 0 }, u ? (await IT.store.meta('sync:' + u)) || {} : {}); }
  async function saveSyncInfo(version) { syncInfo.version = version; syncInfo.at = Date.now(); syncInfo.localAt = P.updatedAt; await IT.store.meta('sync:' + syncInfo.user, { version, at: syncInfo.at, localAt: P.updatedAt }); }
  function cloudSchedule() { if (!IT.cloud.user || readOnly || syncInfo.version == null) return; clearTimeout(pushT); pushT = setTimeout(cloudPush, 4000); }
  async function cloudPush(force) {
    if (!IT.cloud.user || syncInfo.version == null && !force) return false;
    try { const r = await IT.cloud.push(IT.store.exportBlob(P, ST, L), P.level, syncInfo.version ?? 0, force); await saveSyncInfo(r.version); return true; }
    catch (e) { if (e.status === 409) cloudReconcile(false); return false; } // offline: the next save retries
  }
  const isEmptyProfile = () => !P.xp && !Object.keys(ST).length && !Object.values(P.ach).some(a => a.claimed) && !P.daily.last && !P.chakra.last; // nothing worth keeping on this device
  async function cloudReconcile(manual) {
    if (!IT.cloud.user || syncing) return; syncing = true;
    try {
      await loadSyncInfo();
      let remote; try { remote = await IT.cloud.pull(); } catch (e) { if (manual) toast(esc(e.message), 'down'); return; }
      if (!remote) { if (await cloudPush(true)) toast(manual ? 'Progress saved to your account.' : 'Your progress is now saved to your account.', 'up'); return; }
      const localChanged = syncInfo.localAt == null || (P.updatedAt || 0) > syncInfo.localAt;
      const useRemote = async () => { const known = { stories: playable().map(e => e.id), difficulties: U.difficulty.order }; try { const d = IT.store.validateImport(remote.data, known); d.profile.level = IT.prog.levelFor(d.profile.xp); await IT.store.replaceAll(d); P = d.profile; L = d.ledger; ST = d.stories; normalizeProfile(); await saveSyncInfo(remote.version); toast('Progress loaded from your account.', 'up'); go(view === 'profile' ? 'profile' : 'home'); } catch (e) { toast('The saved progress could not be read: ' + esc(e.message), 'down'); } };
      if (remote.version === syncInfo.version) { if (localChanged) { await cloudPush(); if (manual) toast('Synced.', 'up'); } else if (manual) toast('Already up to date.'); return; }
      if (!localChanged || isEmptyProfile()) return useRemote();
      dialog(`<h3>Which progress should continue?</h3><p>Your account has progress at <b>level ${remote.level}</b>, saved ${new Date(remote.updatedAt).toLocaleString()}. This device has <b>level ${P.level}</b>. The one you don’t choose will be replaced.</p>`, [['Keep this device’s progress', async () => { if (await cloudPush(true)) toast('This device’s progress is now in your account.', 'up'); }], ['Use my account’s progress', useRemote]]);
    } finally { syncing = false; if (view === 'profile' && !$('.modal')) profile(); }
  }
  /* ───────── multi-tab guard ───────── */
  function tabGuard() {
    if (!('BroadcastChannel' in window)) return;
    const bc = new BroadcastChannel('kathayein'), me = IT.rng.newSeed(); let probing = true;
    bc.onmessage = async e => {
      const m = e.data || {};
      if (m.t === 'hello' && !readOnly) bc.postMessage({ t: 'here' });
      if (m.t === 'here' && probing) { probing = false; block('Kathayein is already open in another tab.', 'Use it here'); }
      if (m.t === 'takeover' && m.id !== me) { readOnly = true; clearAll(); block('Kathayein is now open in another tab, so this one is paused to keep your saves safe.', 'Use it here instead'); }
    };
    function block(msg, label) {
      readOnly = true;
      const m = document.createElement('div'); m.className = 'modal tabblock';
      m.innerHTML = `<div class="sheet" role="alertdialog" aria-modal="true"><h3>One tab at a time</h3><p>${msg}</p><div class="g-actions"><button class="btn primary">${label}</button></div></div>`;
      document.body.appendChild(m);
      $('button', m).onclick = async () => { bc.postMessage({ t: 'takeover', id: me }); m.remove(); const d = await IT.store.loadAll(); if (d.profile) { P = d.profile; L = d.ledger || {}; ST = d.stories || {}; normalizeProfile(); } readOnly = false; go('home'); };
    }
    bc.postMessage({ t: 'hello' }); setTimeout(() => probing = false, 500);
  }

  /* ───────── migration from ITIHĀSA (previous version) ───────── */
  async function migrateOrCreate() {
    const pf = newProfile(), ledger = {}, stories = {}, old = IT.store.readLegacy();
    if (old && old.epics) {
      await IT.store.meta('backup:itihasa-v2', old);
      pf.mudras = Number.isFinite(old.mudras) ? old.mudras : pf.mudras;
      pf.chakra = Object.assign(pf.chakra, old.chakra || {}); pf.counters = Object.assign(pf.counters, old.counters || {});
      const ACH_MAP = { whatif: 'altend' };
      for (const [id, a] of Object.entries(old.ach || {})) {
        if (id === 'itihasa') continue; let nid = ACH_MAP[id] || id;
        const m = id.match(/^(ramayana|mahabharata)-b(\d+)$/); if (m) nid = `${m[1]}-act${+m[2] + 1}`;
        if (a.claimed) { pf.ach[nid] = { at: a.at || Date.now(), claimed: true }; ledger[`ach:${nid}`] = { at: Date.now(), mudras: 0, migrated: true }; }
      }
      for (const [sid, E] of Object.entries(old.epics)) {
        const entry = catEntry(sid); if (!entry) continue;
        const pack = await ensurePack(sid).catch(() => null); if (!pack) continue;
        const st = newStoryState(pack, 'assisted');
        Object.assign(st.attrs, E.stats || {}); st.flags = E.flags || {}; st.picks = E.picks || {};
        [...(E.items || []), ...(E.relics || [])].forEach(k => { if (pack.items[k]) st.items[k] = 1; });
        Object.keys(E.hidden || {}).forEach(k => st.missions[k] = 'complete');
        const D = (pf.discoveries[sid] = {});
        Object.keys(E.done || {}).forEach(c => { st.done[c] = Date.now(); D[`chapter-done:${c}`] = Date.now(); IT.prog.award(pf, ledger, `chapter:${sid}:${c}`, U.progression.xp.completeChapter, 'assisted'); });
        Object.keys(E.explored || {}).forEach(k => D[`choice:${k}`] = Date.now());
        Object.keys(st.items).forEach(k => D[`item:${k}`] = Date.now());
        Object.keys(E.endings || {}).forEach(k => { D[`ending:${k}`] = Date.now(); IT.prog.award(pf, ledger, `ending:${sid}:${k}`, U.progression.xp.discoverEnding, 'assisted'); });
        Object.keys(E.hidden || {}).forEach(k => D[`mission:${k}`] = Date.now());
        const unl = (pf.unlocks[sid] = { chapters: {} }); [...Object.keys(E.paid || {}), ...Object.keys(E.done || {})].forEach(c => unl.chapters[c] = Date.now());
        const next = pack.chapters.find(c => !E.done[c.id]);
        if (next) { st.ch = next.id; st.phase = 'intro'; } else { st.finished = true; D['story-done'] = Date.now(); }
        stories[sid] = st; pf.lastStory = sid;
      }
      pf.migratedFrom = 'itihasa-v2'; pf.welcome = false;
    }
    pf.level = IT.prog.levelFor(pf.xp);
    await IT.store.replaceAll({ profile: pf, stories, ledger });
    if (old && old.epics) setTimeout(() => toast('Your ITIHĀSA progress was carried over. A backup of the old save is kept on this device.', 'relic'), 800);
    return { profile: pf, stories, ledger };
  }

  /* ───────── boot ───────── */
  async function boot() {
    loadSettings(); applySettings();
    app.innerHTML = `<main class="boot"><h1 class="wordmark">KATHAYEIN</h1><p class="lede">Loading…</p></main>`;
    try { U = await IT.load.universal(); } catch (e) { app.innerHTML = `<main class="boot"><h1 class="wordmark">KATHAYEIN</h1><p class="lede">Kathayein could not load. Check your connection and reload.</p></main>`; return; }
    CAT = U.catalogue; IT.prog.configure(U);
    await IT.store.init(storageError);
    let d; try { d = await IT.store.loadAll(); } catch (e) { d = {}; storageError('corrupt'); }
    if (!d.profile) d = await migrateOrCreate();
    P = d.profile; L = d.ledger || {}; ST = d.stories || {}; normalizeProfile();
    tabGuard();
    IT.audio.configure(SET);
    document.addEventListener('pointerdown', () => IT.audio.unlock(SET), { capture: true });
    document.addEventListener('keydown', () => IT.audio.unlock(SET), { capture: true, once: true });
    document.addEventListener('click', e => { if (e.target.closest('button')) IT.audio.sfx('tap'); }, { capture: true });
    let lastUser = IT.cloud.user && IT.cloud.user.username;
    IT.cloud.onChange(async u => { const name = u && u.username; if (name && (name !== lastUser || !syncInfo.user)) { lastUser = name; cloudReconcile(); } else if (!u) { lastUser = null; Object.assign(syncInfo, { user: null, version: null, at: 0 }); } if (view === 'profile') profile(); if (view === 'home' && !$('.modal')) home(); });
    IT.cloud.init().then(() => { if (IT.cloud.user && IT.cloud.available) cloudReconcile(); });
    window.addEventListener('online', () => { if (IT.cloud.user) cloudReconcile(); });
    checkAch(); save();
    go('home');
    if (!IT.load.bundled && 'serviceWorker' in navigator && window.top === window.self && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch(() => { });
  }
  IT._debug = { syncInfo, cloudReconcile, claimDaily, get CAT() { return CAT; }, get L() { return L; }, get P() { return P; }, get ST() { return ST; }, get U() { return U; }, go, openStory, play, istDay, msToReset, spinsLeft, packs: PACKS, setReadOnly: v => readOnly = v };
  boot();
})();
