/* KATHAYEIN — reusable mini-game plugins (templates). Every chapter supplies its own content through cfg.
   IT.GAMES[name](root, ctx, done)
   ctx: { easy, has(relic), flag(f), item(id), test(cond), stats, cfg, every(fn,ms), after(fn,ms) }
   done({ win, fx?, set?[] })
   Relic boosts: cfg.boost = [{ relic, ...template-specific numbers }] */
(() => {
  const G = IT.GAMES = IT.GAMES || {};
  let R = Math.random; // replaced per attempt by a seeded generator, so a refresh can never reroll an attempt
  const rnd = (a, b) => a + Math.floor(R() * (b - a + 1));
  const pick = a => a[Math.floor(R() * a.length)];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const meter = (label, v, max, cls = '') => `<div class="meter ${cls}"><span class="m-l">${label}</span><span class="m-bar"><i style="width:${clamp(v / max * 100, 0, 100)}%"></i></span><span class="m-v">${Math.round(v)}</span></div>`;
  const frame = (root, title, rule) => { root.innerHTML = `<section class="game"><header class="g-head"><h3>${title}</h3><p class="g-rule">${rule}</p></header><div class="g-body"></div></section>`; return root.querySelector('.g-body'); };
  const sgn = n => (n > 0 ? '+' : '') + n;
  const fxText = (fx, names) => Object.entries(fx || {}).filter(([, v]) => v).map(([k, v]) => `${sgn(v)} ${names[k] || k}`).join(', ');
  const boost = (ctx, key) => [].concat(ctx.cfg.boost || []).filter(b => ctx.has(b.relic)).reduce((s, b) => s + (b[key] || 0), 0);
  const endCard = (body, text, ok, done, extra = {}, more = '') => {
    body.innerHTML = `<div class="event"><p>${text}</p>${more}<div class="g-actions"><button class="btn primary" id="fin">Continue</button></div></div>`;
    body.querySelector('#fin').onclick = () => done(Object.assign({ win: ok }, extra));
  };
  const log3 = log => log.length ? `<ol class="log">${log.slice(-3).reverse().map(l => `<li>${l}</li>`).join('')}</ol>` : '';

  /* ── LIFE SIMULATION ── cfg: unit, turns, picks, stats{k:label}, energy, start{}, acts[{n,fx}], events[{t,a[{n,fx}]}], need{}, cap{}, judge, pass, fail, bonus[{stat,min,fx}] */
  G.lifesim = (root, ctx, done) => {
    const c = ctx.cfg, E = ctx.easy ? 2 : 0;
    const need = {}; for (const k in c.need || {}) need[k] = Math.max(1, c.need[k] - E);
    const cap = {}; for (const k in c.cap || {}) cap[k] = c.cap[k] + E;
    const names = Object.assign({}, c.stats, c.energy ? { energy: 'Energy' } : {});
    const s = {}; Object.keys(names).forEach(k => s[k] = (c.start || {})[k] || 0); if (c.energy) s.energy = c.start?.energy ?? 8;
    const goal = [...Object.entries(need).map(([k, v]) => `${names[k]} ${v}+`), ...Object.entries(cap).map(([k, v]) => `${names[k]} at most ${v}`)].join(', ');
    const body = frame(root, c.title, `${c.rule} Goal: ${goal}.`);
    const T = c.turns || 8, P = c.picks || 2, ev = shuffle(c.events.slice());
    let turn = 1, sel = [];
    const apply = fx => { for (const k in fx) if (k in s) s[k] = clamp(s[k] + fx[k], 0, k === 'energy' ? 10 : 16); };
    const enAfter = list => list.reduce((e, i) => e + (c.acts[i].fx.energy || 0), s.energy);
    const stats = () => `<div class="meters">${Object.keys(names).map(k => meter(names[k], s[k], k === 'energy' ? 10 : 16, k === 'energy' ? 'en' : (need[k] && s[k] >= need[k]) ? 'ok' : (cap[k] && s[k] >= cap[k] - 1) ? 'warn' : '')).join('')}</div>`;
    function render() {
      body.innerHTML = `${stats()}<p class="g-step">${c.unit || 'Season'} ${turn} of ${T} — pick ${P}</p><div class="opts">${c.acts.map((a, i) => {
        const on = sel.includes(i), can = on || (sel.length < P && (!c.energy || enAfter([...sel, i]) >= 0));
        return `<button class="opt ${on ? 'on' : ''}" data-a="${i}" ${can ? '' : 'disabled'}><b>${a.n}</b><small>${fxText(a.fx, names)}</small></button>`;
      }).join('')}</div><div class="g-actions"><button class="btn primary" id="go" ${sel.length === P ? '' : 'disabled'}>End ${(c.unit || 'season').toLowerCase()}</button></div>`;
      body.querySelectorAll('[data-a]').forEach(b => b.onclick = () => { const i = +b.dataset.a; sel = sel.includes(i) ? sel.filter(x => x !== i) : [...sel, i]; render(); });
      body.querySelector('#go').onclick = endTurn;
    }
    const capBroken = () => Object.keys(cap).find(k => s[k] > cap[k]);
    function endTurn() {
      sel.forEach(i => apply(c.acts[i].fx)); sel = []; if (c.energy) apply({ energy: 1 });
      if (capBroken()) return judge();
      const e = ev[(turn - 1) % ev.length];
      if (e && R() < .85) {
        body.innerHTML = `${stats()}<div class="event"><p>${e.t}</p><div class="opts">${e.a.map((a, i) => `<button class="opt" data-e="${i}"><b>${a.n}</b><small>${fxText(a.fx, names)}</small></button>`).join('')}</div></div>`;
        body.querySelectorAll('[data-e]').forEach(b => b.onclick = () => { apply(e.a[+b.dataset.e].fx); next(); });
      } else next();
    }
    function next() { if (capBroken()) return judge(); turn++; turn > T ? judge() : render(); }
    function judge() {
      const broke = capBroken();
      const ok = !broke && Object.keys(need).every(k => s[k] >= need[k]);
      const rows = [...Object.keys(need).map(k => `<li class="${s[k] >= need[k] ? 'pass' : 'fail'}">${names[k]}: ${s[k]} / ${need[k]}</li>`), ...Object.keys(cap).map(k => `<li class="${s[k] <= cap[k] ? 'pass' : 'fail'}">${names[k]}: ${s[k]} (limit ${cap[k]})</li>`)].join('');
      const fx = {}; (c.bonus || []).forEach(b => { if (s[b.stat] >= b.min) for (const k in b.fx) fx[k] = (fx[k] || 0) + b.fx[k]; });
      endCard(body, ok ? c.pass : (broke && c.broke) ? c.broke : c.fail, ok, done, { fx }, `<ul class="checks">${rows}</ul>`);
    }
    render();
  };

  /* ── COMPETITIVE PUZZLE: channel paths ── cfg: rounds[{n,t}], rival, others[], src, dst, near, winText */
  G.pipes = (root, ctx, done) => {
    const c = ctx.cfg;
    const body = frame(root, c.title, c.rule);
    let slow = 1 + boost(ctx, 'slow'); if (ctx.easy) slow *= 1.6; if (c.fastIf && ctx.test(c.fastIf)) slow *= .9;
    const rot = m => ((m << 1) | (m >> 3)) & 15;
    let round = 0, grid, n, r0, rv, kings;
    const RD = c.rounds || [{ n: 5, t: 70 }, { n: 6, t: 95 }];
    function build() {
      n = RD[round].n; grid = Array.from({ length: n }, () => Array(n).fill(0));
      r0 = rnd(0, n - 1); let r = r0, from = 8;
      for (let col = 0; col < n; col++) {
        let target = col === n - 1 ? r : rnd(0, n - 1); const dir = Math.sign(target - r);
        while (true) { if (r === target) { grid[r][col] = from | 2; from = 8; break; } const out = dir > 0 ? 4 : 1; grid[r][col] = from | out; from = dir > 0 ? 1 : 4; r += dir; }
      }
      for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) { if (!grid[a][b]) grid[a][b] = pick([5, 3, 7, 3, 5]); let m = grid[a][b]; for (let k = rnd(1, 3); k > 0; k--) m = rot(m); grid[a][b] = m; }
      while (lit().win) grid[r0][0] = rot(grid[r0][0]);
      rv = 0; kings = (c.others || []).map(nm => ({ n: nm, v: 0, fail: rnd(25, 60) }));
    }
    function lit() {
      const on = new Set(), q = []; let win = false;
      if (grid[r0][0] & 8) { q.push([r0, 0]); on.add(r0 + ',0'); }
      while (q.length) {
        const [r, col] = q.shift(), m = grid[r][col];
        if (col === n - 1 && (m & 2)) win = true;
        [[1, -1, 0, 4], [2, 0, 1, 8], [4, 1, 0, 1], [8, 0, -1, 2]].forEach(([b, dr, dc, back]) => { const nr = r + dr, nc = col + dc; if ((m & b) && nr >= 0 && nr < n && nc >= 0 && nc < n && (grid[nr][nc] & back) && !on.has(nr + ',' + nc)) { on.add(nr + ',' + nc); q.push([nr, nc]); } });
      }
      return { on, win };
    }
    const tile = (m, o) => { const L = { 1: 'M20 20V0', 2: 'M20 20H40', 4: 'M20 20V40', 8: 'M20 20H0' }, col = o ? (c.lit || '#ffcf5a') : '#6f8e88'; return `<svg viewBox="0 0 40 40"><path d="${[1, 2, 4, 8].filter(b => m & b).map(b => L[b]).join('')}" stroke="${col}" stroke-width="${o ? 7 : 6}" stroke-linecap="round" fill="none"/><circle cx="20" cy="20" r="${o ? 5 : 4}" fill="${col}"/></svg>`; };
    const render = () => { const { on } = lit(); const pz = body.querySelector('.pz'); pz.style.setProperty('--n', n); pz.innerHTML = grid.map((row, r) => row.map((m, col) => `<button class="tl ${on.has(r + ',' + col) ? 'lit' : ''}" data-r="${r}" data-c="${col}" aria-label="Rotate tile ${r + 1}, ${col + 1}">${tile(m, on.has(r + ',' + col))}</button>`).join('')).join(''); body.querySelector('.src').style.top = `calc(${(r0 + .5) / n * 100}% - 14px)`; };
    const bars = () => body.querySelector('.rivals').innerHTML = kings.map(k => meter(k.n, k.v, 100, k.out ? 'out' : '')).join('') + meter(c.rival, rv, 100, 'foe');
    function startRound() {
      build();
      body.innerHTML = `<p class="g-step">Trial ${round + 1} of ${RD.length}</p><div class="rivals"></div><div class="pz-wrap"><span class="src">${IT.icon(c.src || 'star', 22)}</span><div class="pz"></div><span class="bowend">${IT.icon(c.dst || 'bow', 26)}</span></div><p class="g-msg" aria-live="polite">Tap a tile to turn it.</p>`;
      render(); bars();
      let timer;
      body.querySelector('.pz').onclick = e => { const b = e.target.closest('.tl'); if (!b) return; grid[+b.dataset.r][+b.dataset.c] = rot(grid[+b.dataset.r][+b.dataset.c]); render(); if (lit().win) { clearInterval(timer); win(); } };
      const total = RD[round].t * slow * 10; let ticks = 0;
      timer = ctx.every(() => {
        ticks++; rv = ticks / total * 100;
        kings.forEach(k => { if (!k.out) { k.v += 130 / total; if (k.v >= k.fail) { k.out = 1; body.querySelector('.g-msg').textContent = `${k.n} falters and falls back.`; } } });
        bars();
        if (rv >= 100) { clearInterval(timer); body.querySelector('.g-msg').textContent = c.near || 'Too late…'; ctx.after(() => done({ win: false }), 900); }
      }, 100);
    }
    function win() { round++; body.querySelector('.g-msg').textContent = round < RD.length ? 'Yes! Once more.' : (c.winText || 'Done!'); ctx.after(() => round < RD.length ? startRound() : done({ win: true }), 1000); }
    startRound();
  };

  /* ── PSYCHOLOGICAL STRATEGY ── cfg: target, meters[resolve,anguish], start{resolve,anguish}, turns, tells{mood:[...]}, moodNames{}, approaches[{id,n,s}], eff{mood:{id:0-2}}, mods[{if,resolve,anguish}], replies[[bad],[mid],[good]], winText, loseText, breakText */
  G.persuade = (root, ctx, done) => {
    const c = ctx.cfg;
    const body = frame(root, c.title, c.rule);
    const REPLY = c.replies || [['They flinch as though struck.', 'The wrong words. A door closes.', '“Do not speak to me of that!”'], ['The words only half reach them.', '“Perhaps,” comes the answer, without belief.'], ['Something loosens. A long breath.', 'The words land true.', 'A slow nod. “Go on.”']];
    let resolve = c.start?.resolve ?? 100, anguish = c.start?.anguish ?? 30;
    (c.mods || []).forEach(m => { if (ctx.test(m.if)) { resolve += m.resolve || 0; anguish += m.anguish || 0; } });
    const moods = Object.keys(c.tells), T = (c.turns || 7) + (ctx.easy ? 2 : 0);
    let turn = 1, last = null, mood = pick(moods), log = '';
    const head = () => `<div class="meters">${meter(c.meters[0], resolve, 100, 'foe')}${meter(c.meters[1], anguish, 100, anguish > 70 ? 'warn' : '')}</div>`;
    function render() {
      body.innerHTML = `${head()}<p class="g-step">Exchange ${turn} of ${T}</p>${log ? `<p class="g-reply">${log}</p>` : ''}<blockquote class="tell">${pick(c.tells[mood])}${ctx.easy ? ` <em>(${c.moodNames[mood]})</em>` : ''}</blockquote><div class="opts">${c.approaches.map(a => `<button class="opt" data-p="${a.id}"><b>${a.n}</b><small>${a.s}${a.id === last ? ' · just used' : ''}</small></button>`).join('')}</div>`;
      body.querySelectorAll('[data-p]').forEach(b => b.onclick = () => act(b.dataset.p));
    }
    function act(p) {
      let e = c.eff[mood][p] ?? 0; if (p === last) e = Math.max(0, e - 1); last = p;
      resolve = clamp(resolve - [4, 13, 29][e] - rnd(-2, 3), 0, 100); anguish = clamp(anguish + [16, 5, -9][e], 0, 100);
      log = pick(REPLY[e]);
      if (e === 2) mood = pick(moods.filter(m => m !== mood)); else if (e === 0) mood = pick(moods.slice(0, 2));
      turn++;
      if (resolve <= 0) return end(true);
      if (anguish >= 100 || turn > T) return end(false);
      render();
    }
    function end(ok) { body.innerHTML = head(); const d = document.createElement('div'); body.appendChild(d); endCard(d, ok ? c.winText : anguish >= 100 ? c.breakText : c.loseText, ok, done, { fx: c.winFx && ok && anguish < 50 ? c.winFx : {} }); }
    render();
  };

  /* ── SURVIVAL ── cfg: days, unit, actors[], res[{k,n,start,max}], life (key that ends the game at 0), spirit, drain{}, starve{k:msg}, acts[{id,n,d,fx,guard,alt:{actorIndex:fx}}], events[{t,fx,g}], fixed{day:{t,fx,g}}, win, lose, winFx */
  G.survival = (root, ctx, done) => {
    const c = ctx.cfg;
    const body = frame(root, c.title, c.rule);
    const r = {}; c.res.forEach(x => r[x.k] = x.start + (ctx.easy ? (x.k === c.life ? 2 : 3) : 0));
    [].concat(c.boost || []).filter(b => ctx.has(b.relic)).forEach(b => { for (const k in b.res || {}) r[k] += b.res[k]; });
    const max = {}; c.res.forEach(x => max[x.k] = x.max || 12);
    const D = c.days || 10; let day = 1, picks = c.actors.map(() => null), log = [];
    const cap = () => { for (const k in r) r[k] = clamp(r[k], 0, max[k]); };
    const apply = fx => { for (const k in fx || {}) if (k in r) r[k] += fx[k]; };
    function render() {
      body.innerHTML = `<div class="meters">${c.res.map(x => meter(x.n, r[x.k], max[x.k], r[x.k] <= 2 ? 'warn' : x.k === c.life ? 'ok' : '')).join('')}</div><p class="g-step">${c.unit || 'Day'} ${day} of ${D}</p><div class="duo">${c.actors.map((who, ai) => `<div><h4>${who}</h4><div class="opts sm">${c.acts.map(a => `<button class="opt ${picks[ai] === a.id ? 'on' : ''}" data-w="${ai}" data-a="${a.id}"><b>${a.n}</b><small>${(a.alt && a.alt[ai] && a.altD) ? a.altD : a.d}</small></button>`).join('')}</div></div>`).join('')}</div><div class="g-actions"><button class="btn primary" id="go" ${picks.every(Boolean) ? '' : 'disabled'}>${c.endBtn || 'Night falls'}</button></div>${log3(log)}`;
      body.querySelectorAll('[data-a]').forEach(b => b.onclick = () => { picks[+b.dataset.w] = b.dataset.a; render(); });
      body.querySelector('#go').onclick = night;
    }
    function night() {
      let guard = 0; const notes = [];
      picks.forEach((id, ai) => { const a = c.acts.find(x => x.id === id); apply((a.alt && a.alt[ai]) || a.fx); if (a.guard) guard++; });
      for (const k in c.drain) { r[k] -= c.drain[k]; if (r[k] < 0 && c.starve && c.starve[k]) { r[c.life] -= 3; notes.push(c.starve[k]); r[k] = 0; } }
      if (c.spirit && r[c.spirit] <= 0) { r[c.life] -= 2; notes.push(c.spiritMsg || 'Despair weighs on everyone.'); }
      const e = (c.fixed || {})[day] || pick(c.events);
      apply(guard && e.g ? e.g : e.fx); cap();
      log.push(`${c.unit || 'Day'} ${day}: ${e.t} ${notes.join(' ')}`);
      picks = c.actors.map(() => null);
      if (r[c.life] <= 0) return endCard(body, c.lose, false, done, {}, log3(log));
      day++; if (day > D) return endCard(body, c.win, true, done, { fx: c.winFx || {} }, log3(log));
      render();
    }
    render();
  };

  /* ── MYSTERY & INVESTIGATION ── cfg: time, bg{sky,ground,deco}, spots[{id,x,y,n,c,clue}], qs[{q,a[],k}], need, setIf[{q,flag}], okText, failText */
  G.investigate = (root, ctx, done) => {
    const c = ctx.cfg;
    let time = (c.time || 6) + (ctx.easy ? 2 : 0) + boost(ctx, 'time');
    const need = c.need || c.qs.length - 1;
    const body = frame(root, c.title, `${c.rule} You have ${time} ${c.unitName || 'ghadis'}. Then answer ${c.qs.length} questions — ${need} right answers and you have it.`);
    const bg = c.bg || {}, seen = new Set(), ans = {};
    const deco = () => bg.deco === 'pillars' ? [80, 220, 360, 500, 640].map(x => `<rect x="${x}" y="40" width="26" height="200" fill="${bg.dark || '#3a2a20'}"/>`).join('') + `<rect y="30" width="800" height="18" fill="${bg.dark || '#3a2a20'}"/>`
      : `<g fill="${bg.dark || '#1f3a2b'}">${[60, 230, 400, 560, 740].map(x => `<ellipse cx="${x}" cy="110" rx="50" ry="40"/>`).join('')}</g>`;
    const clues = () => seen.size ? `<ul class="clues">${c.spots.filter(p => seen.has(p.id)).map(p => `<li><b>${p.n}.</b> ${p.clue}</li>`).join('')}</ul>` : '';
    function render() {
      body.innerHTML = `<p class="g-step">${c.unitName ? c.unitName[0].toUpperCase() + c.unitName.slice(1) : 'Ghadis'} left: <b>${time}</b></p><div class="mys"><svg viewBox="0 0 800 340" class="mys-svg" role="img" aria-label="The scene"><rect width="800" height="340" fill="${bg.ground || '#2c4b3a'}"/><path d="M0 120C200 90 400 140 800 100V0H0Z" fill="${bg.sky || '#3d6a54'}"/>${deco()}${c.spots.map((p, i) => `<g class="spot ${seen.has(p.id) ? 'seen' : ''}" data-s="${p.id}" role="button" tabindex="0" aria-label="${p.n}"><circle cx="${p.x}" cy="${p.y}" r="18"/><text x="${p.x}" y="${p.y + 5}" text-anchor="middle">${i + 1}</text></g>`).join('')}</svg></div><div class="spots">${c.spots.map((p, i) => `<button class="opt ${seen.has(p.id) ? 'on' : ''}" data-s="${p.id}" ${seen.has(p.id) || time < p.c ? 'disabled' : ''}><b>${i + 1}. ${p.n}</b><small>${p.c} ${(c.unitName || 'ghadis').replace(/s$/, '')}${p.c > 1 ? 's' : ''}</small></button>`).join('')}</div>${clues()}<div class="g-actions"><button class="btn primary" id="ded">${time ? 'Stop and deduce' : 'Deduce'}</button></div>`;
      body.querySelectorAll('[data-s]').forEach(el => { el.onclick = () => look(el.dataset.s); el.onkeydown = e => { if (e.key === 'Enter') look(el.dataset.s); }; });
      body.querySelector('#ded').onclick = deduce;
    }
    function look(id) { const p = c.spots.find(x => x.id === id); if (seen.has(id) || time < p.c) return; seen.add(id); time -= p.c; render(); }
    function deduce() {
      body.innerHTML = `<div class="deduce">${c.qs.map((q, i) => `<fieldset><legend>${q.q}</legend><div class="chips">${q.a.map((a, j) => `<button class="chip ${ans[i] === j ? 'on' : ''}" data-q="${i}" data-a="${j}">${a}</button>`).join('')}</div></fieldset>`).join('')}</div>${clues()}<div class="g-actions"><button class="btn primary" id="sub" ${Object.keys(ans).length === c.qs.length ? '' : 'disabled'}>Name the truth</button></div>`;
      body.querySelectorAll('[data-q]').forEach(b => b.onclick = () => { ans[b.dataset.q] = +b.dataset.a; deduce(); });
      body.querySelector('#sub').onclick = verdict;
    }
    function verdict() {
      const right = c.qs.filter((q, i) => ans[i] === q.k).length, ok = right >= need;
      const set = (c.setIf || []).filter(s => ans[s.q] === c.qs[s.q].k).map(s => s.flag);
      endCard(body, `${right} of ${c.qs.length} correct. ${ok ? c.okText : c.failText}`, ok, done, { set: ok ? set : [], score: Math.round(right / c.qs.length * (ok ? 100 : 55)) }, `<ul class="checks">${c.qs.map((q, i) => `<li class="${ans[i] === q.k ? 'pass' : 'fail'}">${q.q} ${ans[i] === q.k ? q.a[q.k] : '—'}</li>`).join('')}</ul>`);
    }
    render();
  };

  /* ── LUCK & STRATEGY: dice and armies ── cfg: turns, mode 'main'|'all', tracks[{id,n,lead,len,main}], lenIf{if,len}, bonusText, mid{at,gain,itemGain{item,gain},text}, gift, labels{main,done,un}, knowIf, win, lose */
  G.dicetrack = (root, ctx, done) => {
    const c = ctx.cfg, all = c.mode === 'all';
    const T = c.tracks.map(t => Object.assign({}, t, { p: 0 }));
    const main = T.find(t => t.main); if (main && c.lenIf && ctx.test(c.lenIf.if)) main.len = c.lenIf.len;
    const TURNS = (c.turns || 8) + (ctx.easy ? 2 : 0), RR = 1 + boost(ctx, 'rerolls'), know = c.knowIf ? ctx.test(c.knowIf) : true;
    const body = frame(root, c.title, `${c.rule} Roll three dice each turn; send each die to a different column — every die must go. 1 = setback, 2–3 = +1, 4–5 = +2, 6 = +3.`);
    let turn = 1, dice = [], assign = {}, sel = 0, rr = RR, midDone = false, msg = c.startMsg || '';
    const step = v => v === 1 ? -1 : v <= 3 ? 1 : v <= 5 ? 2 : 3;
    const roll = () => { dice = [rnd(1, 6), rnd(1, 6), rnd(1, 6)]; assign = {}; sel = 0; };
    const face = v => `<svg viewBox="0 0 30 30" width="38" height="38"><rect x="1" y="1" width="28" height="28" rx="6"/>${({ 1: [[15, 15]], 2: [[9, 9], [21, 21]], 3: [[8, 8], [15, 15], [22, 22]], 4: [[9, 9], [21, 9], [9, 21], [21, 21]], 5: [[8, 8], [22, 8], [15, 15], [8, 22], [22, 22]], 6: [[9, 7], [21, 7], [9, 15], [21, 15], [9, 23], [21, 23]] })[v].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.6"/>`).join('')}</svg>`;
    const closed = t => t.p >= t.len && !(t.main && !all);
    function render() {
      const used = Object.values(assign), open = T.filter(t => !closed(t)).length;
      body.innerHTML = `<p class="g-step">${c.unit || 'Turn'} ${turn} of ${TURNS} · rerolls left ${rr}</p><p class="g-msg">${msg}</p><div class="dice">${dice.map((v, i) => `<button class="die ${sel === i ? 'on' : ''} ${used.includes(i) ? 'used' : ''}" data-d="${i}" aria-label="Die showing ${v}">${face(v)}</button>`).join('')}<button class="btn" id="rr" ${rr && !used.length ? '' : 'disabled'}>Reroll all</button></div><div class="tracks">${T.map(t => {
        const a = assign[t.id], lab = t.p >= t.len ? (c.labels?.done || 'Done') : t.main ? (know ? (c.labels?.main || 'The goal') : (c.labels?.un || 'Unknown')) : (c.labels?.side || (all ? 'In progress' : 'Searching'));
        return `<button class="track ${closed(t) ? 'done' : ''} ${t.main ? 'south' : ''}" data-t="${t.id}" ${closed(t) ? 'disabled' : ''}><span class="t-h"><b>${t.n}</b> · ${t.lead}</span><span class="t-s">${lab} · ${t.p}/${t.len}</span><span class="m-bar"><i style="width:${t.p / t.len * 100}%"></i></span><span class="t-a">${a !== undefined ? face(dice[a]) : ''}</span></button>`;
      }).join('')}</div><div class="g-actions"><button class="btn primary" id="go" ${used.length === Math.min(3, open) ? '' : 'disabled'}>${c.goBtn || 'March'}</button></div>`;
      body.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { const i = +b.dataset.d; for (const k in assign) if (assign[k] === i) delete assign[k]; sel = i; render(); });
      body.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { if (sel === null) return; assign[b.dataset.t] = sel; const f = [0, 1, 2].find(i => !Object.values(assign).includes(i)); sel = f === undefined ? null : f; render(); });
      body.querySelector('#rr').onclick = () => { rr--; roll(); render(); };
      body.querySelector('#go').onclick = march;
    }
    function march() {
      const notes = [];
      T.forEach(t => {
        const i = assign[t.id]; if (i === undefined) return;
        const v = dice[i]; let s = step(v); if (t.main && v >= 5 && c.mainBonus) s += 1;
        const before = t.p; t.p = clamp(t.p + s, 0, t.len);
        if (s < 0) notes.push(`${t.n}: a setback.`);
        if (!all && !t.main && before < t.len && t.p >= t.len && main) { main.p = clamp(main.p + (c.gift || 2), 0, main.len); notes.push(c.giftText ? c.giftText.replace('{n}', t.n) : `${t.n} is done — they join the main thrust (+${c.gift || 2}).`); }
        if (all && before < t.len && t.p >= t.len) notes.push(`${t.n}: ${c.labels?.done || 'done'}!`);
      });
      if (c.mid && main && !midDone && main.p >= c.mid.at) { midDone = true; const g = c.mid.itemGain && ctx.item(c.mid.itemGain.item) ? c.mid.itemGain.gain : c.mid.gain; main.p = clamp(main.p + g, 0, main.len); notes.push(`${(c.mid.itemGain && ctx.item(c.mid.itemGain.item) && c.mid.itemText) || c.mid.text} (+${g})`); }
      msg = notes.join(' ') || (c.quietMsg || 'They press on.');
      if (all ? T.every(t => t.p >= t.len) : main.p >= main.len) return endCard(body, c.win, true, done, { fx: c.winFx || {} });
      turn++; if (turn > TURNS) return endCard(body, c.lose, false, done);
      rr = RR; roll(); render();
    }
    roll(); render();
  };

  /* ── RESOURCE MANAGEMENT ── cfg: days, squads, goal, unit, res{k:[name,start]}, food key, jobs[{id,n,d,give{}}], build{id,n,d,cost{},gain}, events[{t,fx{},prog,boost,calm}], calmIf, eat, win, lose */
  G.build = (root, ctx, done) => {
    const c = ctx.cfg, GOAL = ctx.easy ? Math.round(c.goal * .8) : c.goal, D = c.days || 5;
    const body = frame(root, c.title, `${c.rule} Reach ${GOAL} ${c.unit} by the end of ${c.dayName || 'day'} ${D}.`);
    const r = {}; for (const k in c.res) r[k] = c.res[k][1]; let prog = 0, day = 1, squads = c.squads || 12, nextBoost = 0, log = [];
    const jobs = [...c.jobs, c.build], a = {}; jobs.forEach(j => a[j.id] = 0); Object.assign(a, c.startAlloc || {});
    const used = () => Object.values(a).reduce((x, y) => x + y, 0);
    const daily = boost(ctx, 'daily');
    function forecast() {
      const st = Object.assign({}, r); c.jobs.forEach(j => { for (const k in j.give) st[k] += j.give[k] * a[j.id]; });
      let b = a[c.build.id]; for (const k in c.build.cost) b = Math.min(b, Math.floor(st[k] / c.build.cost[k]));
      return { b, p: b * (c.build.gain + nextBoost) + daily };
    }
    const eat = () => Math.ceil(squads / (c.eatPer || 2));
    function render() {
      const f = forecast();
      body.innerHTML = `<div class="meters">${meter(c.progName || 'Progress', prog, GOAL, prog >= GOAL ? 'ok' : '')}</div><div class="res">${Object.keys(c.res).map(k => `<span>${c.res[k][0]} <b>${r[k]}</b></span>`).join('')}<span>${c.squadName || 'Squads'} <b>${squads}</b></span></div><p class="g-step">${c.dayName ? c.dayName[0].toUpperCase() + c.dayName.slice(1) : 'Day'} ${day} of ${D} · ${squads - used()} idle</p><div class="jobs">${jobs.map(j => `<div class="job"><span><b>${j.n}</b><small>${j.d}</small></span><span class="step"><button class="btn sq" data-j="${j.id}" data-v="-1" aria-label="Fewer on ${j.n}">−</button><output>${a[j.id]}</output><button class="btn sq" data-j="${j.id}" data-v="1" aria-label="More on ${j.n}" ${used() >= squads ? 'disabled' : ''}>+</button></span></div>`).join('')}</div><p class="g-msg">Today: ${f.b} can ${c.build.verb || 'build'} → about +${f.p} ${c.unit}${f.b < a[c.build.id] ? ` (${a[c.build.id] - f.b} short of materials)` : ''}. ${c.res[c.food][0]} after meals: ${r[c.food] + (c.jobs.find(j => j.give[c.food])?.give[c.food] || 0) * (a[c.jobs.find(j => j.give[c.food])?.id] || 0) - eat()}.</p><div class="g-actions"><button class="btn primary" id="go">End ${c.dayName || 'day'} ${day}</button></div>${log3(log)}`;
      body.querySelectorAll('[data-j]').forEach(b => b.onclick = () => { const v = +b.dataset.v; if (v > 0 && used() >= squads) return; a[b.dataset.j] = clamp(a[b.dataset.j] + v, 0, squads); render(); });
      body.querySelector('#go').onclick = endDay;
    }
    function endDay() {
      const f = forecast();
      c.jobs.forEach(j => { for (const k in j.give) r[k] += j.give[k] * a[j.id]; });
      for (const k in c.build.cost) r[k] -= c.build.cost[k] * f.b;
      prog += f.p; nextBoost = 0;
      r[c.food] -= eat(); let short = 0; if (r[c.food] < 0) { short = -r[c.food] * (c.eatPer || 2); r[c.food] = 0; }
      let e = pick(c.events); if (e.storm && c.calmIf && ctx.test(c.calmIf)) e = c.calmEvent || { t: 'A calm day.' };
      for (const k in e.fx || {}) r[k] = Math.max(0, r[k] + e.fx[k]);
      if (e.prog) prog = Math.max(0, prog + e.prog); if (e.boost) nextBoost = e.boost;
      log.push(`${c.dayName ? c.dayName[0].toUpperCase() + c.dayName.slice(1) : 'Day'} ${day}: +${f.p}. ${e.t}${short ? ` ${short} hungry ${(c.squadName || 'squads').toLowerCase()} sit out tomorrow.` : ''}`);
      if (prog >= GOAL) return endCard(body, c.win, true, done, {}, log3(log));
      day++; if (day > D) return endCard(body, c.lose, false, done, {}, log3(log));
      squads = Math.max(4, (c.squads || 12) - short); if (used() > squads) jobs.forEach(j => a[j.id] = 0);
      render();
    }
    render();
  };

  /* ── DUEL OF ASTRAS ── cfg: foe, attacks[{n,d,c}], counters[{id,n,d}], need, needIf{if,need}, armour, time, hits[], finale{btn,text,textIf{if,text}}, intro, lose */
  G.astra = (root, ctx, done) => {
    const c = ctx.cfg, NEED = c.needIf && ctx.test(c.needIf.if) ? c.needIf.need : c.need;
    let armour = (c.armour || 3) + boost(ctx, 'armour') + (ctx.easy ? 1 : 0), hits = 0, round = 0, tmr, t0, limit, cur;
    const body = frame(root, c.title, `${c.rule} ${NEED} true answers open the way.`);
    function next(msg) {
      round++; cur = pick(c.attacks); limit = (c.time || 7) + (ctx.easy ? 3 : 0) - Math.min(3, Math.floor(round / 3));
      body.innerHTML = `<div class="meters">${meter('Openings', hits, NEED, 'ok')}${meter(c.armourName || 'Armour', armour, 6, armour <= 1 ? 'warn' : '')}</div>${msg ? `<p class="g-msg">${msg}</p>` : ''}<div class="astra"><span class="a-n">${cur.n}</span><span class="a-d">${cur.d}</span><span class="m-bar timer"><i></i></span></div><div class="opts">${shuffle(c.counters.slice()).map(k => `<button class="opt" data-c="${k.id}"><b>${k.n}</b><small>${k.d}</small></button>`).join('')}</div>`;
      body.querySelectorAll('[data-c]').forEach(b => b.onclick = () => answer(b.dataset.c));
      t0 = performance.now(); clearInterval(tmr); const bar = body.querySelector('.timer i');
      tmr = ctx.every(() => { const f = 1 - (performance.now() - t0) / (limit * 1000); bar.style.width = Math.max(0, f * 100) + '%'; if (f <= 0) answer(null); }, 50);
    }
    function answer(id) {
      clearInterval(tmr);
      if (id === cur.c) { hits++; if (hits >= NEED) return finale(); next(pick(c.hits || ['A true answer. An opening!'])); }
      else { armour--; if (armour <= 0) return endCard(body, c.lose, false, done, { score: Math.round(hits / NEED * 45) }); next(id ? 'The wrong answer — it strikes home.' : 'Too slow — it strikes home.'); }
    }
    function finale() {
      const t = c.finale.textIf && ctx.test(c.finale.textIf.if) ? c.finale.textIf.text : c.finale.text;
      body.innerHTML = `<div class="meters">${meter('Openings', hits, NEED, 'ok')}</div><div class="astra big"><span class="a-n">The opening!</span><span class="a-d">${t}</span></div><div class="g-actions"><button class="btn primary" id="b">${c.finale.btn}</button></div>`;
      body.querySelector('#b').onclick = () => done({ win: true, score: Math.min(100, 78 + armour * 6) });
    }
    body.innerHTML = `<div class="event"><p>${c.intro || 'Ready?'}</p><div class="g-actions"><button class="btn primary" id="st">${c.startBtn || 'Begin'}</button></div></div>`;
    body.querySelector('#st').onclick = () => next();
  };

  /* ── EMPIRE BUILDING ── cfg: years, goal, start{}, builds[{id,n,c,d,y{}}], own{}, events[{t,a[{n,fx}],ifOwn,okA}], pass, good, fail */
  G.kingdom = (root, ctx, done) => {
    const c = ctx.cfg, GOAL = c.goal - (ctx.easy ? 10 : 0), Y = c.years || 12;
    const L = Object.assign({ pros: 'Prosperity', dharma: 'Dharma', happy: 'Happiness', gold: 'Gold', grain: 'Grain', pop: 'People', popUnit: 'k', year: 'Year', tax: 'Tax' }, c.labels || {});
    const body = frame(root, c.title, `${c.rule} After ${L.year.toLowerCase()} ${Y}, ${L.pros}, ${L.dharma} and ${L.happy} should all reach ${GOAL}.`);
    const s = Object.assign({ gold: 20, grain: 20, pop: 10, pros: 30, dharma: 40, happy: 50 }, c.start || {});
    const own = {}; c.builds.forEach(b => own[b.id] = (c.own || {})[b.id] || 0);
    let year = 1, tax = 'fair', log = [];
    const TAX = c.taxes || { low: { n: 'Light (1/10)', g: .6, h: 3, d: 0 }, fair: { n: 'Fair (1/6)', g: 1, h: 0, d: 1 }, high: { n: 'Heavy (1/3)', g: 1.6, h: -6, d: -2 } };
    const cap = () => { ['pros', 'dharma', 'happy'].forEach(k => s[k] = clamp(s[k], 0, 100)); s.gold = Math.max(0, s.gold); s.grain = Math.max(0, s.grain); };
    const head = () => `<div class="meters">${['pros', 'dharma', 'happy'].map(k => meter(L[k], s[k], 100, s[k] >= GOAL ? 'ok' : '')).join('')}</div>`;
    function render() {
      body.innerHTML = `${head()}<div class="res"><span>${L.gold} <b>${s.gold}</b></span><span>${L.grain} <b>${s.grain}</b></span><span>${L.pop} <b>${s.pop}${L.popUnit}</b></span></div><p class="g-step">${L.year} ${year} of ${Y}</p><div class="builds">${c.builds.map(b => `<button class="opt" data-b="${b.id}" ${s.gold >= b.c ? '' : 'disabled'}><b>${b.n} <span class="own">×${own[b.id]}</span></b><small>${b.c} ${L.gold.toLowerCase()} · ${b.d}</small></button>`).join('')}</div><div class="taxes" role="group" aria-label="${L.tax}">${Object.entries(TAX).map(([k, v]) => `<button class="chip ${tax === k ? 'on' : ''}" data-x="${k}">${v.n}</button>`).join('')}</div><div class="g-actions"><button class="btn primary" id="go">End ${L.year.toLowerCase()} ${year}</button></div>${log3(log)}`;
      body.querySelectorAll('[data-b]').forEach(b => b.onclick = () => { const x = c.builds.find(y => y.id === b.dataset.b); if (s.gold < x.c) return; s.gold -= x.c; own[x.id]++; render(); });
      body.querySelectorAll('[data-x]').forEach(b => b.onclick = () => { tax = b.dataset.x; render(); });
      body.querySelector('#go').onclick = endYear;
    }
    function endYear() {
      const t = TAX[tax];
      s.gold += Math.round(s.pop * .4 * t.g); s.happy += t.h - 3; s.dharma += t.d - 3; s.pros -= 2; s.grain += 6 - Math.round(s.pop * .8);
      c.builds.forEach(b => { for (const k in b.y || {}) s[k] += (b.y[k]) * own[b.id]; });
      if (s.grain <= 0) { s.happy -= 8; s.pop = Math.max(6, s.pop - 1); log.push(`${L.year} ${year}: ${c.dryMsg || 'the granaries ran dry.'}`); } else s.pop += s.grain > 10 ? 2 : 1;
      cap();
      const e = c.events[(year * 5 + rnd(0, 7)) % c.events.length], opts = e.ifOwn && own[e.ifOwn] ? e.okA : e.a;
      body.innerHTML = `${head()}<div class="event"><p><b>${L.year} ${year}.</b> ${e.t}</p><div class="opts">${opts.map((o, i) => `<button class="opt" data-o="${i}"><b>${o.n}</b></button>`).join('')}</div></div>`;
      body.querySelectorAll('[data-o]').forEach(b => b.onclick = () => { const o = opts[+b.dataset.o]; for (const k in o.fx) s[k] += o.fx[k]; cap(); log.push(`${L.year} ${year}: ${o.n}`); year++; year > Y ? finish() : render(); });
    }
    function finish() {
      const ok3 = s.pros >= GOAL && s.dharma >= GOAL && s.happy >= GOAL, ok = ok3 || (s.pros + s.dharma + s.happy) / 3 >= GOAL - 5;
      body.innerHTML = head(); const d = document.createElement('div'); body.appendChild(d);
      endCard(d, ok3 ? c.pass : ok ? c.good : c.fail, ok, done, { set: ok3 ? [c.goldenFlag || 'golden'] : [], fx: ok3 ? { dharma: 1 } : {} });
    }
    render();
  };

  /* ── MEMORY: mantra / directions ── cfg: tokens[], len */
  G.simon = (root, ctx, done) => {
    const c = ctx.cfg, len = ctx.easy ? Math.max(3, c.len - 1) : c.len;
    const body = frame(root, c.title, c.rule);
    const seq = []; let lives = ctx.easy ? 3 : 2, inp = 0, busy = true;
    body.innerHTML = `<p class="g-step"></p><div class="simon">${c.tokens.map((t, i) => `<button class="sim" data-i="${i}" disabled>${t}</button>`).join('')}</div><p class="g-msg" aria-live="polite"></p>`;
    const btns = [...body.querySelectorAll('.sim')], step = body.querySelector('.g-step'), msg = body.querySelector('.g-msg');
    const flash = (i, d = 520) => new Promise(res => { btns[i].classList.add('glow'); ctx.after(() => { btns[i].classList.remove('glow'); ctx.after(res, 160); }, d); });
    async function play() {
      busy = true; btns.forEach(b => b.disabled = true); msg.textContent = 'Watch…';
      step.textContent = `Length ${seq.length} of ${len} · ${lives} ${lives === 1 ? 'chance' : 'chances'} left`;
      await new Promise(r => ctx.after(r, 500));
      for (const i of seq) await flash(i);
      busy = false; inp = 0; btns.forEach(b => b.disabled = false); msg.textContent = 'Your turn.';
    }
    btns.forEach((b, i) => b.onclick = () => {
      if (busy) return; flash(i, 220);
      if (i !== seq[inp]) { lives--; if (lives <= 0) { busy = true; msg.textContent = 'It slips away.'; return ctx.after(() => done({ win: false }), 900); } msg.textContent = 'Not quite. Again.'; busy = true; return ctx.after(play, 700); }
      inp++;
      if (inp === seq.length) { if (seq.length >= len) { busy = true; msg.textContent = 'Perfect.'; return ctx.after(() => done({ win: true }), 800); } seq.push(rnd(0, c.tokens.length - 1)); busy = true; ctx.after(play, 600); }
    });
    seq.push(rnd(0, c.tokens.length - 1), rnd(0, c.tokens.length - 1));
    play();
  };

  /* ── SEEK: the one true thing ── cfg: tries, found, hintShape, hintGlow */
  G.seek = (root, ctx, done) => {
    const c = ctx.cfg; const body = frame(root, c.title, c.rule);
    let tries = (c.tries || 3) + (ctx.easy ? 2 : 0);
    const N = 30, cells = []; for (let i = 0; i < N; i++) cells.push({ shape: pick(['round', 'lance', 'five']), glow: R() < .3 });
    const T = rnd(0, N - 1); cells[T] = { shape: 'five', glow: true };
    cells.forEach((x, i) => { if (i !== T && x.shape === 'five' && x.glow) x.glow = false; });
    const leaf = s => s === 'round' ? '<ellipse cx="20" cy="20" rx="11" ry="15"/>' : s === 'lance' ? '<path d="M20 3C28 14 28 26 20 37 12 26 12 14 20 3z"/>' : '<path d="M20 36V22M20 22L8 10M20 22L32 10M20 22L20 4M20 22L5 22M20 22L35 22" stroke-width="5" stroke-linecap="round"/>';
    body.innerHTML = `<p class="g-step">Tries left: <b>${tries}</b></p><div class="herbs ${c.tint || ''}">${cells.map((x, i) => `<button class="herb ${x.glow ? 'fl' : ''}" style="--d:${(R() * 3).toFixed(2)}s;--r:${rnd(-30, 30)}deg" data-i="${i}" aria-label="Plant ${i + 1}"><svg viewBox="0 0 40 40">${leaf(x.shape)}</svg></button>`).join('')}</div><p class="g-msg" aria-live="polite">${c.wait || 'The light drifts in and out…'}</p>`;
    body.querySelectorAll('.herb').forEach(b => b.onclick = () => {
      const i = +b.dataset.i;
      if (i === T) { b.classList.add('found'); body.querySelector('.g-msg').textContent = c.found || 'This is it!'; return ctx.after(() => done({ win: true }), 900); }
      tries--; b.disabled = true; b.classList.add('wrong');
      body.querySelector('.g-step').innerHTML = `Tries left: <b>${tries}</b>`;
      body.querySelector('.g-msg').textContent = cells[i].shape === 'five' ? 'The right shape — but it never glowed.' : cells[i].glow ? 'It glows — but the shape is wrong.' : 'Not this one.';
      if (tries <= 0) ctx.after(() => done({ win: false }), 900);
    });
  };

  /* ── ARCHERY: timing ── cfg: arrows, need, speed, zone, pattern 'swing'|'circle'|'fish'|'line', target, shrink */
  G.aim = (root, ctx, done) => {
    const c = ctx.cfg;
    let arrows = (c.arrows || 6) + boost(ctx, 'arrows') + (ctx.easy ? 2 : 0), hits = 0, zone = (c.zone || .12) * (ctx.easy ? 1.5 : 1), speed = (c.speed || 1) * (ctx.easy ? .8 : 1), t = 0, zc = .5, busy = false;
    const circ = c.pattern === 'circle' || c.pattern === 'fish';
    const body = frame(root, c.title, `${c.rule} Loose when the marker is inside the glowing mark — tap the target, the button, or press Space. ${c.need} hits with ${arrows} arrows.`);
    body.innerHTML = `<div class="meters">${meter('Hits', 0, c.need, 'ok')}${meter('Arrows', arrows, arrows)}</div><div class="aim ${circ ? 'circ' : ''}" tabindex="0" role="button" aria-label="Loose an arrow"><svg viewBox="0 0 400 ${circ ? 300 : 160}" class="aim-svg"></svg></div><p class="g-msg" aria-live="polite">${c.target}</p><div class="g-actions"><button class="btn primary big" id="loose">Loose</button></div>`;
    const svg = body.querySelector('.aim-svg'), msg = body.querySelector('.g-msg');
    const newZone = () => { zc = .15 + R() * .7; };
    newZone();
    const pos = () => c.pattern === 'swing' || c.pattern === 'line' ? .5 + .48 * Math.sin(t * speed * 2.1) : (t * speed * .32) % 1;
    function draw() {
      const p = pos(), inZ = Math.abs(p - zc) < zone / 2 || Math.abs(p - zc) > 1 - zone / 2;
      if (circ) {
        const R = 110, cx = 200, cy = 150, ang = a => a * Math.PI * 2 - Math.PI / 2;
        const a0 = ang(zc - zone / 2), a1 = ang(zc + zone / 2), pa = ang(p);
        svg.innerHTML = `<circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="#2c4d4b" stroke-width="18"/><path d="M${cx + R * Math.cos(a0)} ${cy + R * Math.sin(a0)}A${R} ${R} 0 0 1 ${cx + R * Math.cos(a1)} ${cy + R * Math.sin(a1)}" fill="none" stroke="#f2b33d" stroke-width="18" stroke-linecap="round" opacity=".85"/>${c.pattern === 'fish' ? `<g transform="translate(${cx + R * Math.cos(pa)} ${cy + R * Math.sin(pa)}) rotate(${p * 360})"><path d="M-16 0Q0 -11 14 0Q0 11 -16 0ZM14 0l9 -7v14z" fill="${inZ ? '#ffcf5a' : '#e9eef0'}"/><circle cx="-6" cy="-2" r="2" fill="#123"/></g>` : `<circle cx="${cx + R * Math.cos(pa)}" cy="${cy + R * Math.sin(pa)}" r="13" fill="${inZ ? '#ffcf5a' : '#e9eef0'}"/>`}<circle cx="${cx}" cy="${cy}" r="8" fill="#e8452c"/>`;
      } else {
        const x = 20 + p * 360, z0 = 20 + (zc - zone / 2) * 360, zw = zone * 360;
        const trees = c.pattern === 'line' ? Array.from({ length: 7 }, (_, i) => `<rect x="${30 + i * 52}" y="22" width="10" height="70" fill="#4f7d5a"/><ellipse cx="${35 + i * 52}" cy="26" rx="16" ry="14" fill="#355e43"/>`).join('') : '';
        svg.innerHTML = `${trees}<rect x="20" y="104" width="360" height="22" rx="11" fill="#0a1a1b" stroke="#2c4d4b"/><rect x="${z0}" y="104" width="${zw}" height="22" rx="11" fill="#f2b33d" opacity=".85"/><path d="M${x} 96l-10 -16h20z" fill="${inZ ? '#ffcf5a' : '#e9eef0'}"/><rect x="${x - 2}" y="100" width="4" height="30" fill="${inZ ? '#ffcf5a' : '#e9eef0'}"/>`;
      }
      return inZ;
    }
    let last = performance.now();
    ctx.every(() => { const now = performance.now(); t += (now - last) / 1000; last = now; draw(); }, 16);
    function loose() {
      if (busy || arrows <= 0) return;
      arrows--; const hit = draw();
      if (hit) { hits++; msg.textContent = pick(c.hitMsgs || ['A true shot!', 'Straight to the mark!', 'The arrow sings home.']); zone *= (c.shrink || .9); speed *= 1.08; newZone(); }
      else msg.textContent = pick(c.missMsgs || ['Wide.', 'A hair too early.', 'A hair too late.']);
      body.querySelector('.meters').innerHTML = meter('Hits', hits, c.need, 'ok') + meter('Arrows', arrows, arrows + hits + 1);
      if (hits >= c.need) { busy = true; return ctx.after(() => done({ win: true, score: Math.min(100, 80 + arrows * 6) }), 700); }
      if (arrows <= 0 || arrows + hits < c.need) { busy = true; return ctx.after(() => done({ win: false, score: Math.round(hits / c.need * 50) }), 900); }
    }
    body.querySelector('#loose').onclick = loose;
    body.querySelector('.aim').onclick = loose;
    body.querySelector('.aim').onkeydown = e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); loose(); } };
    draw();
  };

  /* ── COMPETITIVE PUZZLE: rings ── cfg: rings, slack, ringNames[], centre */
  G.rings = (root, ctx, done) => {
    const c = ctx.cfg, N = c.rings || 5, S = 8;
    const g = Array.from({ length: N }, () => rnd(0, S - 1));
    if (g.every(x => x === 0)) g[0] = 3;
    const need = (() => { let prev = 0, tot = 0; for (let i = 0; i < N; i++) { const x = (((-g[i] - prev) % S) + S) % S; tot += Math.min(x, S - x); prev = x; } return tot; })();
    let moves = need + (c.slack || 6) + (ctx.easy ? 8 : 0) + boost(ctx, 'moves');
    const body = frame(root, c.title, `${c.rule} Turning a ring also turns the ring just inside it. Line up every gap with the path at the top.`);
    function spin(i, d) { g[i] = (g[i] + d + S) % S; if (i + 1 < N) g[i + 1] = (g[i + 1] + d + S) % S; moves--; render(); if (g.every(x => x === 0)) return ctx.after(() => done({ win: true }), 700); if (moves <= 0) ctx.after(() => done({ win: false }), 800); }
    function render() {
      const cx = 160, cy = 160;
      const arcs = g.map((gp, i) => {
        const R = 30 + (N - 1 - i) * (120 / N) + 12, a = gp * (Math.PI * 2 / S) - Math.PI / 2, w = Math.PI * 2 / S * .55;
        const x0 = cx + R * Math.cos(a + w / 2), y0 = cy + R * Math.sin(a + w / 2), x1 = cx + R * Math.cos(a - w / 2 + Math.PI * 2), y1 = cy + R * Math.sin(a - w / 2 + Math.PI * 2);
        return `<path d="M${x0.toFixed(1)} ${y0.toFixed(1)}A${R} ${R} 0 1 1 ${x1.toFixed(1)} ${y1.toFixed(1)}" fill="none" stroke="${gp === 0 ? '#f2b33d' : '#6f8e88'}" stroke-width="${Math.max(6, 70 / N)}" stroke-linecap="round"/>`;
      }).join('');
      body.innerHTML = `<p class="g-step">Turns left: <b>${moves}</b> · aligned ${g.filter(x => x === 0).length} of ${N}</p><div class="rings-wrap"><svg viewBox="0 0 320 320" class="rings-svg" role="img" aria-label="${N} rings"><path d="M160 0V160" stroke="#e8452c" stroke-width="3" stroke-dasharray="6 6"/>${arcs}<circle cx="160" cy="160" r="20" fill="#e8452c"/><text x="160" y="166" text-anchor="middle" font-size="14" fill="#fff">${c.centre || '★'}</text></svg><div class="ring-ctl">${g.map((gp, i) => `<div class="rc ${gp === 0 ? 'ok' : ''}"><span>${(c.ringNames || [])[i] || `Ring ${i + 1}`}</span><button class="btn sq" data-i="${i}" data-d="-1" aria-label="Turn left">↺</button><button class="btn sq" data-i="${i}" data-d="1" aria-label="Turn right">↻</button></div>`).join('')}</div></div>`;
      body.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { if (moves > 0) spin(+b.dataset.i, +b.dataset.d); });
    }
    render();
  };

  /* ── RIDDLES / DEBATE ── cfg: qs[{who,q,a[],k,why}], lives, okText, failText */
  G.riddles = (root, ctx, done) => {
    const c = ctx.cfg; let lives = (c.lives || 2) + (ctx.easy ? 1 : 0) + boost(ctx, 'lives'), i = 0, right = 0;
    const body = frame(root, c.title, c.rule);
    function ask(note) {
      const q = c.qs[i], order = shuffle(q.a.map((_, j) => j));
      body.innerHTML = `<p class="g-step">${c.unit || 'Question'} ${i + 1} of ${c.qs.length} · ${lives} ${lives === 1 ? 'mistake' : 'mistakes'} allowed</p>${note ? `<p class="g-reply">${note}</p>` : ''}<blockquote class="tell">${q.who ? `<b>${q.who}:</b> ` : ''}${q.q}</blockquote><div class="opts sm">${order.map(j => `<button class="opt" data-j="${j}"><b>${q.a[j]}</b></button>`).join('')}</div>`;
      body.querySelectorAll('[data-j]').forEach(b => b.onclick = () => answer(+b.dataset.j));
    }
    function answer(j) {
      const q = c.qs[i], ok = j === q.k;
      if (ok) right++; else lives--;
      if (lives < 0) return endCard(body, `${c.failText} <br><small>${q.why || ''}</small>`, false, done, { score: Math.round(right / c.qs.length * 40) });
      i++;
      const note = `${ok ? 'Yes.' : 'Not so.'} ${q.why || ''}`;
      if (i >= c.qs.length) return endCard(body, `${note}<br><br>${c.okText}`, true, done, { score: Math.round(60 + right / c.qs.length * 40) });
      ask(note);
    }
    ask();
  };

  /* ── STEALTH ── cfg: map[strings: # wall, . floor, S start, E exit, ~ water/obstacle], guards[{r,c,m}], alerts, turns, you, guardName, exitName */
  G.stealth = (root, ctx, done) => {
    const c = ctx.cfg, H = c.map.length, W = c.map[0].length;
    let me, ex; c.map.forEach((row, r) => [...row].forEach((ch, col) => { if (ch === 'S') me = [r, col]; if (ch === 'E') ex = [r, col]; }));
    const wall = (r, col) => r < 0 || col < 0 || r >= H || col >= W || '#~'.includes(c.map[r][col]);
    const D = { N: [-1, 0], S: [1, 0], E: [0, 1], W: [0, -1] };
    const guards = c.guards.map(gd => { const path = [[gd.r, gd.c]]; for (const m of gd.m) { const [r, col] = path[path.length - 1]; path.push([r + D[m][0], col + D[m][1]]); } return { path, i: 0, n: gd.n || c.guardName || 'Guard' }; });
    let over = false, alerts = (c.alerts ?? 2) + boost(ctx, 'alerts') + (ctx.easy ? 2 : 0), turn = 0, maxT = c.turns || 60, msg = c.startMsg || 'Move one step at a time. Red cells are watched right now; amber cells will be watched next.';
    const at = gd => gd.path[gd.i % gd.path.length], nxt = gd => gd.path[(gd.i + 1) % gd.path.length];
    const key = p => p[0] + ',' + p[1];
    const watched = () => new Set(guards.map(g => key(at(g))));
    const soon = () => new Set(guards.map(g => key(nxt(g))));
    const body = frame(root, c.title, `${c.rule} Reach ${c.exitName || 'the exit'}. Being seen ${alerts + 1} times ends the attempt.`);
    function render() {
      const w = watched(), s = soon();
      body.innerHTML = `<p class="g-step">Moves ${turn} of ${maxT} · ${alerts} ${alerts === 1 ? 'mistake' : 'mistakes'} left</p><p class="g-msg" aria-live="polite">${msg}</p><div class="sgrid" style="--w:${W}">${c.map.map((row, r) => [...row].map((ch, col) => { const k = r + ',' + col; const g = guards.find(gd => key(at(gd)) === k); const isMe = me[0] === r && me[1] === col; return `<div class="sc ${ch === '#' ? 'wall' : ch === '~' ? 'water' : ''} ${w.has(k) ? 'seen' : s.has(k) ? 'soon' : ''} ${ch === 'E' ? 'exit' : ''}">${isMe ? '<span class="me" title="You">●</span>' : g ? '<span class="gd" title="' + g.n + '">◆</span>' : ''}</div>`; }).join('')).join('')}</div><div class="pad"><span></span><button class="btn sq" data-m="N" aria-label="Up">↑</button><span></span><button class="btn sq" data-m="W" aria-label="Left">←</button><button class="btn sq" data-m="X" aria-label="Wait">·</button><button class="btn sq" data-m="E" aria-label="Right">→</button><span></span><button class="btn sq" data-m="S" aria-label="Down">↓</button><span></span></div>`;
      body.querySelectorAll('[data-m]').forEach(b => b.onclick = () => move(b.dataset.m));
    }
    function move(m) {
      if (over) return;
      if (m !== 'X') { const nr = me[0] + D[m][0], nc = me[1] + D[m][1]; if (wall(nr, nc)) { msg = 'That way is blocked.'; return render(); } me = [nr, nc]; }
      turn++; guards.forEach(g => g.i++);
      if (me[0] === ex[0] && me[1] === ex[1]) { over = true; return endCard(body, c.win, true, done); }
      if (watched().has(key(me))) { alerts--; msg = pick(c.seenMsgs || ['A guard turns — you freeze in the shadows, heart pounding.']); if (alerts < 0) { over = true; return endCard(body, c.lose, false, done); } }
      else msg = '';
      if (turn >= maxT) { over = true; return endCard(body, c.dawn || 'Dawn breaks before you get through.', false, done); }
      render();
    }
    document.addEventListener('keydown', function kd(e) { if (!body.isConnected) return document.removeEventListener('keydown', kd); const m = { ArrowUp: 'N', ArrowDown: 'S', ArrowLeft: 'W', ArrowRight: 'E' }[e.key]; if (m) { e.preventDefault(); move(m); } });
    render();
  };

  /* ── TRACK: keep your eye on one figure ── cfg: figures[] names, mark, rounds, need, swaps, speed */
  G.track = (root, ctx, done) => {
    const c = ctx.cfg, F = c.figures.length, R_ = c.rounds || 3, NEED = c.need || 2;
    const body = frame(root, c.title, `${c.rule} ${NEED} of ${R_} right.`);
    let round = 0, right = 0;
    function play() {
      const pos = c.figures.map((_, i) => i); const target = rnd(0, F - 1);
      const swaps = (c.swaps || 5) + round * 2 - (ctx.easy ? 2 : 0), dur = Math.max(260, (c.speed || 520) - round * 80 + (ctx.easy ? 200 : 0));
      body.innerHTML = `<p class="g-step">Round ${round + 1} of ${R_} · right so far ${right}</p><div class="trk" style="--f:${F}">${c.figures.map((n, i) => `<button class="fig ${i === target ? 'marked' : ''}" data-i="${i}" disabled style="left:${pos[i] / F * 100}%;transition-duration:${dur}ms"><span class="fig-b">${IT.icon(c.icon || 'mace', 40)}</span><span class="fig-n">${i === target ? c.mark : '?'}</span></button>`).join('')}</div><p class="g-msg" aria-live="polite">Watch ${c.markName || 'the marked one'}…</p>`;
      const els = [...body.querySelectorAll('.fig')];
      ctx.after(() => { els.forEach(e => { e.classList.remove('marked'); e.querySelector('.fig-n').textContent = ''; }); let k = 0;
        const step = () => { if (k++ >= swaps) { body.querySelector('.g-msg').textContent = c.ask || 'Which one?'; els.forEach(e => e.disabled = false); return; }
          const a = rnd(0, F - 1); let b = rnd(0, F - 2); if (b >= a) b++; const ia = pos.indexOf(a), ib = pos.indexOf(b); pos[ia] = b; pos[ib] = a;
          els[ia].style.left = b / F * 100 + '%'; els[ib].style.left = a / F * 100 + '%'; ctx.after(step, dur + 60); };
        step(); }, 1300);
      els.forEach((e, i) => e.onclick = () => {
        els.forEach(x => x.disabled = true); const ok = i === target; if (ok) right++;
        els[target].classList.add('marked'); els[target].querySelector('.fig-n').textContent = c.mark;
        body.querySelector('.g-msg').textContent = ok ? (c.okMsg || 'Yes!') : (c.badMsg || 'No — that was the other one.');
        round++;
        ctx.after(() => { if (right >= NEED) return done({ win: true, score: Math.round(right / R_ * 100) }); if (round >= R_ || right + (R_ - round) < NEED) return done({ win: false, score: Math.round(right / R_ * 50) }); play(); }, 1200);
      });
    }
    play();
  };

  /* ── plugin wrapper: seeded randomness, difficulty modifiers, structured results ── */
  const DEFAULT_ROUNDS = [{ n: 5, t: 70 }, { n: 6, t: 95 }];
  function tune(name, c, tm, hard) {
    switch (name) {
      case 'astra': c.time = (c.time || 7) * tm; if (hard) c.armour = Math.max(2, (c.armour || 3) - 1); break;
      case 'pipes': c.rounds = (c.rounds || DEFAULT_ROUNDS).map(r => ({ n: r.n, t: r.t * tm })); break;
      case 'aim': c.speed = (c.speed || 1) / tm; if (hard) c.zone = (c.zone || .12) * .85; break;
      case 'track': c.speed = (c.speed || 520) * tm; if (hard) c.swaps = (c.swaps || 5) + 2; break;
      case 'persuade': if (hard) c.turns = (c.turns || 7) - 1; break;
      case 'survival': if (hard) c.res = c.res.map(x => x.k === c.life ? x : Object.assign({}, x, { start: Math.max(1, x.start - 1) })); break;
      case 'investigate': if (hard) c.time = Math.max(3, (c.time || 6) - 1); break;
      case 'build': if (hard) c.goal = Math.round(c.goal * 1.08); break;
      case 'kingdom': if (hard) c.goal = c.goal + 3; break;
      case 'riddles': if (hard) c.lives = Math.max(0, (c.lives ?? 2) - 1); break;
      case 'stealth': if (hard) c.alerts = Math.max(0, (c.alerts ?? 2) - 1); break;
      case 'rings': if (hard) c.slack = Math.max(2, (c.slack || 6) - 2); break;
      case 'simon': if (hard) c.len = (c.len || 5) + 1; break;
      case 'seek': if (hard) c.tries = Math.max(2, (c.tries || 3) - 1); break;
      case 'lifesim': if (hard) for (const k in c.need || {}) c.need[k] += 1; break;
    }
    return c;
  }
  /* Default scoring bands (0–100) → outcome tiers. Stories may override per stage. */
  IT.outcomeFor = (score, bands) => {
    const b = bands || [[95, 'exceptional'], [80, 'success'], [60, 'partial-success'], [40, 'neutral'], [20, 'partial-failure'], [1, 'failure'], [0, 'catastrophic']];
    for (const [min, t] of b) if (score >= min) return t;
    return 'catastrophic';
  };
  IT.OUTCOME_NAMES = { exceptional: 'Exceptional Success', success: 'Complete Success', 'partial-success': 'Partial Success', neutral: 'Neutral Outcome', 'partial-failure': 'Partial Failure', failure: 'Complete Failure', catastrophic: 'Catastrophic Failure' };
  for (const name of Object.keys(G)) {
    const run = G[name];
    G[name] = (root, ctx, done) => {
      R = ctx.rng || Math.random;
      const cfg = tune(name, JSON.parse(JSON.stringify(ctx.cfg || {})), ctx.timeMul || 1, !!ctx.hard);
      return run(root, Object.assign({}, ctx, { cfg }), res => {
        const score = Math.max(0, Math.min(100, Math.round(res.score ?? (res.win ? 85 : 20))));
        done(Object.assign({}, res, { score, outcome: IT.outcomeFor(score) }));
      });
    };
  }

  /* ── Celestial Risk Ladder (Luck & Strategy): bank what you have, or climb for more ── */
  G.ladder = (root, ctx, done) => {
    const c = ctx.cfg, body = frame(root, c.title, c.rule);
    const levels = c.levels[ctx.difficulty] || c.levels.unassisted || 5;
    const steps = c.steps.slice(0, levels); let at = 0, bank = 0, risk = 0;
    const show = () => {
      const st = steps[at];
      body.innerHTML = `<div class="meters">${meter(c.bankName || 'Secured', bank, steps.reduce((a, x) => a + x.gain, 0))}</div><p class="g-step">Stage ${at + 1} of ${steps.length}: <b>${st.n}</b></p><p>${st.d}</p>${ctx.difficulty === 'guided' || ctx.easy ? `<p class="fine-m">Chance of a setback here: ${Math.round(st.risk * 100)}%</p>` : `<p class="fine-m">${st.risk < .25 ? 'The way looks calm.' : st.risk < .45 ? 'The way is uncertain.' : 'The way looks dangerous.'}</p>`}<div class="opts"><button class="opt" id="up"><b>${at ? 'Press on' : 'Set out'}</b><small>Potential +${st.gain}</small></button>${at ? `<button class="opt" id="bank"><b>${c.bankBtn || 'Return with what you have'}</b><small>Keep ${bank}</small></button>` : ''}</div><p class="g-msg" aria-live="polite"></p>`;
      body.querySelector('#up').onclick = () => {
        if (R() < st.risk) { const lost = Math.ceil(bank * (c.lossShare ?? .5)); bank -= lost; body.querySelector('.g-msg').textContent = `${st.fail} (−${lost})`; return ctx.after(() => finish(false), 1200); }
        bank += st.gain; at++; if (at >= steps.length) return finish(true); show(); body.querySelector('.g-msg').textContent = st.ok;
      };
      const b = body.querySelector('#bank'); if (b) b.onclick = () => finish(true);
    };
    const finish = ok => { const max = steps.reduce((a, x) => a + x.gain, 0), pct = Math.round(bank / max * 100); body.innerHTML = `<p class="g-msg">${ok ? c.win : c.lose}</p><p>${c.bankName || 'Secured'}: <b>${bank}</b></p>`; ctx.after(() => done({ win: ok || bank > 0, score: Math.max(ok ? 60 : 20, pct), set: bank >= (c.goodAt || max) ? (c.goodSet || []) : [] }), 900); };
    show();
  };
  /* ── Ocean's Uncertainty (Luck & Strategy): read partial signs, prepare, then a seeded event resolves ── */
  G.forecast = (root, ctx, done) => {
    const c = ctx.cfg, body = frame(root, c.title, c.rule); let round = 0, score = 0;
    const R0 = c.rounds.slice(0, ctx.easy ? Math.max(2, c.rounds.length - 1) : c.rounds.length);
    const show = () => {
      const r = R0[round], ev = r.events, roll = R(); let acc = 0; const hit = ev.find(e => (acc += e.p) >= roll) || ev[ev.length - 1];
      const sign = ctx.difficulty === 'guided' || ctx.easy ? ev.map(e => `${e.n}: ${Math.round(e.p * 100)}%`).join(' · ') : (r.signs || []).join(' ');
      body.innerHTML = `<p class="g-step">${c.unit || 'Watch'} ${round + 1} of ${R0.length}</p><p>${r.t}</p><p class="fine-m">${sign}</p><div class="opts">${c.preps.map((p, i) => `<button class="opt" data-p="${i}"><b>${p.n}</b><small>${p.d}</small></button>`).join('')}</div>`;
      body.querySelectorAll('[data-p]').forEach(b => b.onclick = () => {
        const p = c.preps[+b.dataset.p], good = (hit.good || []).includes(p.id), pts = good ? 2 : p.id === 'none' ? 0 : (hit.ok || []).includes(p.id) ? 1 : 0; score += pts;
        body.innerHTML = `<p><b>${hit.n}.</b> ${hit.t}</p><p class="g-msg">${good ? (c.goodMsg || 'Your preparation was exactly right.') : pts ? 'Your preparation helped a little.' : 'Your preparation did not fit what came.'}</p><button class="btn primary" id="nx">Continue</button>`;
        body.querySelector('#nx').onclick = () => { round++; round >= R0.length ? finish() : show(); };
      });
    };
    const finish = () => { const max = R0.length * 2, pct = Math.round(score / max * 100), need = c.need ?? .5; done({ win: score / max >= need, score: pct }); };
    show();
  };
  /* ── Council of Rivals (Psychological Strategy): two factions' acceptance moved separately ── */
  G.council = (root, ctx, done) => {
    const c = ctx.cfg, body = frame(root, c.title, c.rule);
    const rounds = (c.rounds || {})[ctx.difficulty] || c.maxRounds || 5;
    const coop = (ctx.stats.coop || 0), infl = (ctx.stats.influence || 50);
    const a = { deva: clamp((c.start?.deva ?? 40) + Math.round(coop / 10), 0, 100), asura: clamp((c.start?.asura ?? 40) + Math.round(coop / 10), 0, 100) };
    const need = c.need ?? 70, names = c.names || { deva: 'Deva acceptance', asura: 'Asura acceptance' };
    let round = 0, used = new Set(); const log = [];
    const show = () => {
      const offers = c.offers.filter(o => !used.has(o.id) && (!o.if || ctx.test(o.if)));
      body.innerHTML = `<div class="meters">${meter(names.deva, a.deva, 100, a.deva >= need ? 'ok' : '')}${meter(names.asura, a.asura, 100, a.asura >= need ? 'ok' : '')}</div><p class="g-step">Round ${round + 1} of ${rounds} · both must reach ${need}</p>${log.length ? `<p class="fine-m">${log[log.length - 1]}</p>` : ''}<div class="opts">${offers.map(o => `<button class="opt" data-o="${o.id}"><b>${o.n}</b><small>${ctx.difficulty === 'guided' || ctx.easy ? `Devas ${o.deva >= 0 ? '+' : ''}${o.deva} · Asuras ${o.asura >= 0 ? '+' : ''}${o.asura}` : o.d || ''}</small></button>`).join('')}</div>`;
      body.querySelectorAll('[data-o]').forEach(b => b.onclick = () => {
        const o = c.offers.find(x => x.id === b.dataset.o); used.add(o.id);
        const sway = 1 + (infl - 60) / 200, jitter = () => (R() - .5) * (ctx.hard ? 10 : 6);
        a.deva = clamp(Math.round(a.deva + o.deva * sway + jitter()), 0, 100); a.asura = clamp(Math.round(a.asura + o.asura * sway + jitter()), 0, 100);
        log.push(o.say || ''); round++;
        if (a.deva >= need && a.asura >= need) return finish(true);
        if (round >= rounds || !c.offers.some(x => !used.has(x.id))) return finish(false);
        show();
      });
    };
    const finish = ok => { const sc = Math.round((Math.min(a.deva, a.asura) / 100) * 100); body.innerHTML = `<p class="g-msg">${ok ? c.win : c.lose}</p>`; ctx.after(() => done({ win: ok, score: ok ? Math.max(80, sc) : Math.min(59, sc), set: ok && Math.min(a.deva, a.asura) >= (c.exceptional || 90) ? (c.exceptionalSet || []) : [] }), 900); };
    show();
  };
  IT.GAME_GENRES = { lifesim: 'Life Simulation', pipes: 'Competitive Puzzle', persuade: 'Psychological Strategy', survival: 'Survival', investigate: 'Mystery & Investigation', dicetrack: 'Luck & Strategy', build: 'Resource Management', astra: 'Competitive Puzzle', kingdom: 'Empire Building', simon: 'Competitive Puzzle', seek: 'Mystery & Investigation', aim: 'Competitive Puzzle', rings: 'Competitive Puzzle', riddles: 'Psychological Strategy', stealth: 'Survival', track: 'Competitive Puzzle', ladder: 'Luck & Strategy', forecast: 'Luck & Strategy', council: 'Psychological Strategy' };
})();
