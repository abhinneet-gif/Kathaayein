/* KATHAYEIN — war engines (Kathayein 2.0): tactical warfare and duels.
   Abstract, non-graphic, turn-based. These are fictional game mechanics, not depictions of historical
   tactics: formations are gameplay reconstructions, never claimed as definitive.
   Shared with the other templates: IT.GAMES[name](root, ctx, done) → done({ win, score, outcome, fx?, set? }).
   ctx.rng is seeded per attempt (a refresh replays the same battle); ctx.stats are the story's attributes,
   so an army's condition carries from one battle to the next (cfg.forces / cfg.losses map units to attributes). */
(() => {
  const IT = window.IT, G = IT.GAMES = IT.GAMES || {};
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const frame = (root, title, rule) => { root.innerHTML = `<section class="game war"><header class="g-head"><h3>${esc(title)}</h3><p class="g-rule">${rule}</p></header><div class="g-body"></div></section>`; return root.querySelector('.g-body'); };
  const meter = (label, v, max, cls = '') => `<div class="meter ${cls}"><span class="m-l">${label}</span><span class="m-bar"><i style="width:${clamp(v / max * 100, 0, 100)}%"></i></span><span class="m-v">${Math.round(v)}</span></div>`;
  const reduced = () => document.documentElement.classList.contains('rm') || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wrap = (name, run) => G[name] = (root, ctx, done) => run(root, ctx, res => {
    const score = clamp(Math.round(res.score ?? (res.win ? 85 : 20)), 0, 100);
    done(Object.assign({}, res, { score, outcome: IT.outcomeFor ? IT.outcomeFor(score) : (res.win ? 'success' : 'failure') }));
  });
  const DIFF = { guided: { foe: .8, intel: 3, turns: 2 }, assisted: { foe: .95, intel: 2, turns: 1 }, unassisted: { foe: 1.1, intel: 1, turns: 0 }, immersive: { foe: 1.2, intel: 0, turns: 0 } };

  /* ── TACTICAL WARFARE ── cfg: title, rule, cols, rows, map[] ('.' open, 'f' forest, 'h' hill, '~' river, '=' ford, '#' blocked),
     units[{ id, side: 'p'|'e', type, n, x, y, str?, key? }], objective { type: rout|hold|escape|protect|survive, turns, zone[[x,y]], unit, row },
     ai: aggressive|cautious|pursue, forces { type: statKey } (player strength scaled by the story's attribute 0–100),
     losses { type: statKey } (strength lost → negative fx), formation { name, note }, winText, loseText, exceptionalIf */
  const TYPES = {
    inf: { n: 'Infantry', mv: 1, atk: 3, def: 3, rng: 1, g: '⬢' }, cav: { n: 'Cavalry', mv: 3, atk: 3, def: 2, rng: 1, g: '➶' },
    ele: { n: 'Elephants', mv: 1, atk: 5, def: 4, rng: 1, g: '◆' }, cha: { n: 'Chariots', mv: 2, atk: 4, def: 3, rng: 2, g: '◎' },
    hero: { n: 'Maharathi', mv: 2, atk: 7, def: 5, rng: 2, g: '★' }, arch: { n: 'Archers', mv: 1, atk: 3, def: 2, rng: 2, g: '➹' }
  };
  const TERR = { '.': { n: 'Open ground', cost: 1, def: 1 }, f: { n: 'Forest', cost: 2, def: 1.3 }, h: { n: 'Hill', cost: 2, def: 1.25, rng: 1 }, '~': { n: 'River', cost: 99, def: 1 }, '=': { n: 'Ford', cost: 2, def: .85 }, '#': { n: 'Impassable', cost: 99, def: 1 } };
  wrap('warfield', (root, ctx, done) => {
    const c = ctx.cfg, D = DIFF[ctx.difficulty] || DIFF.unassisted, R = ctx.rng || Math.random, easy = ctx.easy ? .85 : 1;
    const W = c.cols || 7, H = c.rows || 9, map = (c.map || []).map(r => r.padEnd(W, '.').slice(0, W)); while (map.length < H) map.push('.'.repeat(W));
    const T = (x, y) => TERR[map[y][x]] || TERR['.'];
    const units = c.units.map(u => { const t = TYPES[u.type] || TYPES.inf; let str = u.str || 10;
      if (u.side === 'p' && c.forces && c.forces[u.type] && ctx.stats && ctx.stats[c.forces[u.type]] != null) str = clamp(Math.round(str * (0.4 + ctx.stats[c.forces[u.type]] / 100 * 0.6)), 3, 10);
      if (u.side === 'e') str = clamp(Math.round(str * D.foe * easy), 2, 12);
      const o = { ...u, ...t, tn: t.n, str, start: str, moved: false, acted: false };
      // story conditions shape the battle: cfg.mods [{ if: 'flag' | '!flag', unit | side, mv, atk, def, str }]
      for (const m of c.mods || []) { const neg = m.if.startsWith('!'), on = ctx.flag ? !!ctx.flag(m.if.replace(/^!/, '')) !== neg : false; if (!on || (m.unit && m.unit !== u.id) || (m.side && m.side !== u.side)) continue; for (const k of ['mv', 'atk', 'def']) if (m[k]) o[k] = Math.max(1, o[k] + m[k]); if (m.str) { o.str = Math.max(1, o.str + m.str); o.start = o.str; } }
      return o; });
    const obj = c.objective || { type: 'rout' }, maxTurns = (obj.turns || 8) + D.turns + (ctx.easy ? 1 : 0);
    let turn = 1, sel = null, morale = { p: 70 + (ctx.stats && ctx.stats.morale != null ? Math.round((ctx.stats.morale - 50) / 2) : 0), e: 70 }, log = [], over = false;
    morale.p = clamp(morale.p, 30, 95);
    const body = frame(root, c.title, c.rule + ` <b>${objText()}</b>`);
    function objText() { const o = obj; return o.type === 'rout' ? 'Break the enemy’s will to fight.' : o.type === 'hold' ? `Hold the marked ground for ${maxTurns} turns.` : o.type === 'escape' ? `Bring ${unitName(o.unit)} off the field by the far edge within ${maxTurns} turns.` : o.type === 'protect' ? `Keep ${unitName(o.unit)} safe for ${maxTurns} turns.` : `Survive ${maxTurns} turns.`; }
    function unitName(id) { const u = c.units.find(x => x.id === id); return u ? u.n : 'your commander'; }
    const at = (x, y) => units.find(u => u.str > 0 && u.x === x && u.y === y);
    const alive = s => units.filter(u => u.side === s && u.str > 0);
    const dist = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
    function reach(u) { // movement by terrain cost (8 directions), cannot pass through units
      const best = { [`${u.x},${u.y}`]: 0 }, q = [[u.x, u.y]], out = new Set();
      while (q.length) { const [x, y] = q.shift(); for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) { if (!dx && !dy) continue; const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const cost = best[`${x},${y}`] + T(nx, ny).cost; if (cost > u.mv || at(nx, ny)) continue; if (best[`${nx},${ny}`] != null && best[`${nx},${ny}`] <= cost) continue; best[`${nx},${ny}`] = cost; out.add(`${nx},${ny}`); q.push([nx, ny]); } }
      return out;
    }
    const range = u => u.rng + (T(u.x, u.y).rng || 0);
    const targets = u => alive(u.side === 'p' ? 'e' : 'p').filter(v => dist(u, v) <= range(u));
    function integrity() { const ps = alive('p'); if (ps.length < 2) return 100; return Math.round(ps.filter(u => ps.some(v => v !== u && dist(u, v) === 1)).length / ps.length * 100); }
    function dmg(a, d, preview) {
      const mor = 0.75 + morale[a.side] / 200, terr = T(d.x, d.y).def, form = d.side === 'p' && integrity() >= 80 ? 1.15 : 1;
      const base = a.atk * (a.str / 10) * mor * 2.2 / (d.def * terr * form);
      return preview ? Math.max(1, Math.round(base)) : Math.max(1, Math.round(base * (0.85 + R() * 0.3)));
    }
    function hit(a, d) {
      const k = Math.min(d.str, dmg(a, d)); d.str -= k;
      morale[d.side] = clamp(morale[d.side] - k * 2 - (d.str <= 0 ? 8 : 0) - (d.str <= 0 && d.key ? 15 : 0), 0, 100);
      morale[a.side] = clamp(morale[a.side] + (d.str <= 0 ? 5 : 1), 0, 100);
      log.push(`${esc(a.n)} strikes ${esc(d.n)} (−${k})${d.str <= 0 ? ` — ${esc(d.n)} ${d.side === 'e' ? 'breaks and scatters' : 'is driven from the field'}.` : ''}`);
      if (d.type === 'ele' && d.str > 0 && d.str <= 3 && R() < .4) { morale[d.side] = clamp(morale[d.side] - 6, 0, 100); log.push(`${esc(d.n)} panic and turn on their own lines.`); }
    }
    function check() {
      if (obj.type === 'escape') { const u = units.find(x => x.id === obj.unit); if (u && u.str > 0 && u.y === (obj.row ?? 0)) return end(true, `${esc(u.n)} is clear of the field.`); if (!u || u.str <= 0) return end(false); }
      if (obj.type === 'protect') { const u = units.find(x => x.id === obj.unit); if (!u || u.str <= 0) return end(false); }
      if (morale.e <= 15 || !alive('e').length) return end(true, c.routText || 'The enemy’s will breaks. They fall back.');
      if (morale.p <= 10 || !alive('p').length) return end(false);
      return false;
    }
    function endOfTurn() {
      const integ = integrity(); if (integ < 50) { morale.p = clamp(morale.p - 5, 0, 100); log.push('Your lines are scattered — morale falls.'); } else if (integ >= 80) morale.p = clamp(morale.p + 2, 0, 100);
      if (obj.type === 'hold' && obj.zone && obj.zone.some(([x, y]) => { const u = at(x, y); return u && u.side === 'e'; })) morale.p = clamp(morale.p - 6, 0, 100);
      turn++;
      if (turn > maxTurns) { if (['hold', 'protect', 'survive'].includes(obj.type)) return end(true, c.holdText || 'The sun goes down on a line that did not break.'); return end(false); }
      units.forEach(u => { u.moved = u.acted = false; }); sel = null; render();
    }
    function aiTurn() { // rule-based opponents: close on the nearest (or objective) target, strike what is in reach; cautious foes hold when weak
      const es = alive('e'); let i = 0;
      const stepAI = () => {
        if (over) return; if (i >= es.length) { if (!check()) endOfTurn(); return; }
        const u = es[i++]; if (u.str <= 0) return stepAI();
        const ps = alive('p'); if (!ps.length) return check();
        const goal = obj.unit && ['escape', 'protect'].includes(obj.type) && c.ai !== 'cautious' ? (units.find(x => x.id === obj.unit && x.str > 0) || ps[0]) : null;
        const tgt = goal && dist(u, goal) <= 4 ? goal : ps.slice().sort((a, b) => dist(u, a) - dist(u, b) || a.str - b.str)[0];
        const weak = c.ai === 'cautious' && u.str < u.start * .5;
        if (dist(u, tgt) > range(u) && !weak) { let best = null, bd = dist(u, tgt); for (const k of reach(u)) { const [x, y] = k.split(',').map(Number), d = Math.max(Math.abs(x - tgt.x), Math.abs(y - tgt.y)); if (d < bd || (d === bd && best && T(x, y).def > T(best[0], best[1]).def)) { bd = d; best = [x, y]; } } if (best) { u.x = best[0]; u.y = best[1]; } }
        const inR = targets(u).sort((a, b) => (a.id === (goal && goal.id) ? -1 : 0) - (b.id === (goal && goal.id) ? -1 : 0) || a.str - b.str)[0];
        if (inR) hit(u, inR);
        render(true); if (check()) return; setTimeout(stepAI, reduced() ? 0 : 140);
      };
      stepAI();
    }
    function end(win, text) {
      if (over) return true; over = true;
      const lost = {}; for (const u of units.filter(x => x.side === 'p')) if (c.losses && c.losses[u.type]) lost[c.losses[u.type]] = (lost[c.losses[u.type]] || 0) - Math.round((u.start - Math.max(0, u.str)) * 1.5);
      const kept = alive('p').reduce((a, u) => a + u.str, 0) / Math.max(1, units.filter(u => u.side === 'p').reduce((a, u) => a + u.start, 0));
      const score = win ? Math.round(55 + kept * 35 + Math.max(0, maxTurns - turn) * 1.5) : Math.round(kept * 30);
      const exc = win && c.exceptionalIf === 'noLoss' && units.filter(u => u.side === 'p').every(u => u.str >= u.start);
      body.innerHTML = `<div class="event"><p>${win ? (text || c.winText || 'The field is yours.') : (c.loseText || 'Your army cannot hold.')}</p>${Object.keys(lost).length ? `<p class="fine-m">Losses carried forward: ${Object.entries(lost).filter(([, v]) => v).map(([k, v]) => `${v} ${esc((c.lossNames || {})[k] || k)}`).join(', ') || 'none'}.</p>` : ''}<div class="g-actions"><button class="btn primary" id="fin">Continue</button></div></div>`;
      body.querySelector('#fin').onclick = () => done({ win, score: exc ? 98 : score, fx: lost, set: win && c.winSet ? [c.winSet] : [] });
      return true;
    }
    function render(busy) {
      if (over) return;
      const s = sel && units.find(u => u.id === sel), mv = s && !s.moved && !s.acted ? reach(s) : new Set(), tg = s && !s.acted ? targets(s) : [];
      const zone = new Set((obj.zone || []).map(([x, y]) => `${x},${y}`));
      let cells = '';
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const u = at(x, y), k = `${x},${y}`, t = map[y][x], isT = u && tg.includes(u);
        const cls = ['wc', 't' + (t === '~' ? 'w' : t === '=' ? 'd' : t === '#' ? 'b' : t), mv.has(k) ? 'mv' : '', isT ? 'tg' : '', zone.has(k) ? 'zn' : '', obj.type === 'escape' && y === (obj.row ?? 0) ? 'ex' : '', u ? 'u-' + u.side : '', u && u.id === sel ? 'sel' : '', u && u.side === 'p' && u.moved && u.acted ? 'spent' : ''].filter(Boolean).join(' ');
        const label = u ? `${u.n}, ${u.tn}, strength ${D.intel || u.side === 'p' ? u.str : '?'}${isT ? `, can be struck for about ${dmg(s, u, true)}` : ''}` : `${TERR[t] ? TERR[t].n : 'Open ground'}${mv.has(k) ? ', reachable' : ''}`;
        cells += `<button class="${cls}" data-x="${x}" data-y="${y}" aria-label="${esc(label)}" ${busy ? 'disabled' : ''}>${u ? `<span class="ug">${u.g}</span><span class="us">${u.side === 'p' || D.intel ? u.str : ''}</span>${isT && D.intel >= 2 ? `<span class="up">−${dmg(s, u, true)}</span>` : ''}` : ''}</button>`;
      }
      const info = s ? `<p class="g-step"><b>${esc(s.n)}</b> · ${s.tn} · strength ${s.str}/${s.start} · move ${s.mv}, reach ${range(s)}${s.moved ? ' · has moved' : ''}${s.acted ? ' · has struck' : ''}</p>` : '<p class="g-step">Tap one of your units, then a highlighted square to move or a marked enemy to strike.</p>';
      const intents = D.intel >= 3 ? `<p class="fine-m">Enemy intent: ${alive('e').slice(0, 3).map(u => { const t = alive('p').sort((a, b) => dist(u, a) - dist(u, b))[0]; return t ? `${esc(u.n)} → ${esc(t.n)}` : ''; }).join(' · ')}</p>` : '';
      body.innerHTML = `<div class="meters">${meter('Your morale', morale.p, 100, morale.p < 30 ? 'warn' : 'ok')}${meter(D.intel ? 'Enemy morale' : 'Enemy morale (estimated)', D.intel ? morale.e : Math.round(morale.e / 20) * 20, 100)}${meter('Formation', integrity(), 100, integrity() < 50 ? 'warn' : '')}</div>
        <p class="g-step">Turn ${Math.min(turn, maxTurns)} of ${maxTurns}${c.formation ? ` · ${esc(c.formation.name)}` : ''}</p>
        <div class="wgrid" style="grid-template-columns:repeat(${W},1fr)" role="grid" aria-label="Battlefield">${cells}</div>${info}${intents}
        <div class="g-actions"><button class="btn" id="hold" ${busy || !s ? 'disabled' : ''}>Hold position</button><button class="btn primary" id="endt" ${busy ? 'disabled' : ''}>End turn</button></div>
        <ol class="log">${log.slice(-4).reverse().map(l => `<li>${l}</li>`).join('')}</ol>
        <details class="fine-m"><summary>Field guide</summary><p>${Object.values(TYPES).filter(t => units.some(u => u.tn === t.n)).map(t => `${t.g} ${t.n}: move ${t.mv}, reach ${t.rng}`).join(' · ')}. Forest and hills shelter defenders; rivers can be crossed only at fords. Units standing next to each other keep the formation whole — a whole formation defends better, a scattered one loses heart.${c.formation && c.formation.note ? ' ' + esc(c.formation.note) : ''}</p></details>`;
      if (busy) return;
      body.querySelectorAll('.wc').forEach(b => b.onclick = () => {
        const x = +b.dataset.x, y = +b.dataset.y, u = at(x, y);
        if (u && u.side === 'p') { sel = u.id; return render(); }
        if (!s) return;
        if (u && u.side === 'e' && tg.includes(u)) { hit(s, u); s.acted = true; s.moved = true; if (!check()) render(); return; }
        if (!u && mv.has(`${x},${y}`)) { s.x = x; s.y = y; s.moved = true; render(); }
      });
      const h = body.querySelector('#hold'); if (h) h.onclick = () => { if (s) { s.moved = s.acted = true; sel = null; render(); } };
      body.querySelector('#endt').onclick = () => { sel = null; render(true); aiTurn(); };
    }
    render();
  });

  /* ── DUEL ── one-to-one contest of reading and timing, not reflexes. cfg: title, rule, you{n,hp}, foe{n,hp,style,tells{intent:text}},
     actions[{id,n,d,beats[],dmg,cost}], rounds, goal: defeat|survive|spare, spareAt (foe hp %), spareText, winText, loseText.
     Each round the foe forms an intent (seeded, shaped by its style and by what you did before); its tell is shown
     more or less plainly by difficulty. Stamina limits how often you can strike hard. */
  const DEF_ACTIONS = [
    { id: 'strike', n: 'Strike', d: 'A full attack.', beats: ['feint', 'breathe'], dmg: 3, cost: 2 },
    { id: 'guard', n: 'Guard', d: 'Turn the blow and answer it.', beats: ['strike'], dmg: 1, cost: 0 },
    { id: 'feint', n: 'Feint', d: 'Draw out a guard and slip past it.', beats: ['guard'], dmg: 2, cost: 1 },
    { id: 'breathe', n: 'Recover', d: 'Steady your breath (+3 stamina).', beats: [], dmg: 0, cost: -3 }
  ];
  wrap('duel', (root, ctx, done) => {
    const c = ctx.cfg, D = DIFF[ctx.difficulty] || DIFF.unassisted, R = ctx.rng || Math.random;
    const A = c.actions || DEF_ACTIONS, byId = Object.fromEntries(A.map(a => [a.id, a]));
    const you = { n: c.you.n, hp: (c.you.hp || 12) + (ctx.easy ? 3 : 0), max: 0, st: 6 }, foe = { n: c.foe.n, hp: Math.round((c.foe.hp || 12) * D.foe), max: 0, st: 6 };
    you.max = you.hp; foe.max = foe.hp;
    const rounds = (c.rounds || 10) + D.turns, style = c.foe.style || 'balanced', hist = [], log = [];
    let round = 1, over = false, intent = null;
    const body = frame(root, c.title, c.rule);
    const W = { aggressive: { strike: 5, feint: 2, guard: 1, breathe: 1 }, patient: { strike: 2, feint: 1, guard: 5, breathe: 2 }, tricky: { strike: 2, feint: 5, guard: 2, breathe: 1 }, balanced: { strike: 3, feint: 2, guard: 3, breathe: 1 } }[style];
    function choose() { // the foe reads you: if you have guarded twice running, it feints; if you struck twice, it guards
      const w = Object.assign({}, W); const last = hist.slice(-2);
      if (last.length === 2 && last.every(h => h === 'guard')) w.feint = (w.feint || 0) + 4;
      if (last.length === 2 && last.every(h => h === 'strike')) w.guard = (w.guard || 0) + 4;
      if (foe.st < 2) { w.strike = 0; w.breathe = (w.breathe || 0) + 5; }
      const ids = A.map(a => a.id).filter(id => w[id] != null || !W[id]); const tot = ids.reduce((s, id) => s + (w[id] ?? 1), 0);
      let r = R() * tot; for (const id of ids) { r -= (w[id] ?? 1); if (r <= 0) return id; } return ids[0];
    }
    const tells = c.foe.tells || {};
    function tell() {
      if (D.intel >= 3) return `${esc(c.foe.n)} is about to <b>${esc(byId[intent].n.toLowerCase())}</b>.`;
      const t = tells[intent] || { strike: 'Weight shifts onto the front foot.', guard: 'The stance settles, low and still.', feint: 'The eyes go one way, the shoulders another.', breathe: 'A long breath, a half-step back.' }[intent] || 'You cannot read the stance.';
      if (D.intel === 2) { const other = A.filter(a => a.id !== intent)[Math.floor(R() * (A.length - 1))]; return `${esc(t)} <span class="fine-m">(${esc(byId[intent].n)} or ${esc(other.n)}?)</span>`; }
      if (D.intel === 1) return esc(t);
      return R() < .75 ? esc(t) : esc(Object.values(tells)[Math.floor(R() * Math.max(1, Object.values(tells).length))] || t); // Immersive: a tell can mislead
    }
    let tellText = '';
    function next() { intent = choose(); tellText = tell(); render(); }
    function resolve(pid) {
      const p = byId[pid], f = byId[intent]; hist.push(pid);
      you.st = clamp(you.st - p.cost, 0, 9); foe.st = clamp(foe.st - f.cost, 0, 9);
      let line;
      if (p.beats.includes(f.id)) { foe.hp -= p.dmg + (p.id === 'strike' && you.st >= 4 ? 1 : 0); line = `${esc(p.n)} against ${esc(f.n.toLowerCase())} — you have the better of it.`; }
      else if (f.beats.includes(p.id)) { you.hp -= f.dmg; line = `${esc(c.foe.n)}’s ${esc(f.n.toLowerCase())} beats your ${esc(p.n.toLowerCase())}.`; }
      else { const a = p.dmg > 1 && f.dmg > 1 ? 1 : 0; foe.hp -= a; you.hp -= a; line = `${esc(p.n)} meets ${esc(f.n.toLowerCase())} — neither gives way.`; }
      log.push(`Round ${round}: ${line}`); round++;
      if (c.goal === 'spare' && foe.hp <= foe.max * (c.spareAt || .3) && foe.hp > 0) return spare();
      if (foe.hp <= 0) return end(c.goal !== 'spare', c.goal === 'spare' ? (c.tooFar || 'You pressed too far. The moment for mercy has passed.') : c.winText);
      if (you.hp <= 0) return end(false, c.loseText);
      if (round > rounds) return end(c.goal === 'survive', c.goal === 'survive' ? (c.winText || 'You are still standing.') : (c.timeText || 'Neither can finish it.'));
      next();
    }
    function spare() {
      body.innerHTML = `<div class="event"><p>${esc(c.spareText || `${c.foe.n} is beaten and at your mercy.`)}</p><div class="opts"><button class="opt" id="sp"><b>${esc(c.spareN || 'Lower your weapon')}</b></button><button class="opt" id="ns"><b>${esc(c.pressN || 'Finish it')}</b></button></div></div>`;
      body.querySelector('#sp').onclick = () => end(true, c.winText, true);
      body.querySelector('#ns').onclick = () => c.pressWins ? end(true, c.pressText || c.tooFar, false, c.pressSet) : end(false, c.tooFar);
    }
    function end(win, text, spared, setFlag) {
      if (over) return; over = true;
      const score = win ? Math.round(60 + you.hp / you.max * 35 + (spared ? 5 : 0)) : Math.round(20 * (1 - foe.hp / foe.max));
      body.innerHTML = `<div class="event"><p>${esc(text || (win ? 'It is done.' : 'You cannot win this today.'))}</p><div class="g-actions"><button class="btn primary" id="fin">Continue</button></div></div>`;
      body.querySelector('#fin').onclick = () => done({ win, score, set: setFlag ? [setFlag] : spared && c.spareSet ? [c.spareSet] : win && c.winSet ? [c.winSet] : [] });
    }
    function render() {
      body.innerHTML = `<div class="meters">${meter(esc(you.n), you.hp, you.max, you.hp < you.max * .3 ? 'warn' : 'ok')}${meter('Your stamina', you.st, 9, 'en')}${meter(esc(c.foe.n), D.intel ? foe.hp : Math.ceil(foe.hp / foe.max * 4) / 4 * foe.max, foe.max)}</div>
        <p class="g-step">Exchange ${round} of ${rounds}</p><p class="tell">${tellText}</p>
        <div class="opts">${A.map(a => `<button class="opt" data-a="${a.id}" ${a.cost > you.st ? 'disabled' : ''}><b>${esc(a.n)}</b><small>${esc(a.d)}${a.cost > 0 ? ` · stamina ${a.cost}` : ''}</small></button>`).join('')}</div>
        <ol class="log">${log.slice(-3).reverse().map(l => `<li>${l}</li>`).join('')}</ol>`;
      body.querySelectorAll('[data-a]').forEach(b => b.onclick = () => resolve(b.dataset.a));
    }
    next();
  });

  Object.assign(IT.GAME_GENRES || (IT.GAME_GENRES = {}), { warfield: 'Competitive Puzzle', duel: 'Psychological Strategy' });
})();
