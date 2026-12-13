/* KATHAYEIN — sound. Narration uses the device's own speech voices (ranked so natural/neural and
   Indian-English voices win; quoted dialogue is read in a separate character voice); the music is a
   playful generative bansuri (raga Bhupali, 96 bpm) with santoor, dholak and a soft tanpura,
   synthesised live with Web Audio — no audio files, nothing to download, and it never repeats exactly. */
(() => {
  const A = IT.audio = {};
  const synth = 'speechSynthesis' in window ? window.speechSynthesis : null;
  let ctx = null, musicGain, dry, rev, noiseBuf, sched = null;
  let deg = 0, lastF = 0, want = { music: true, vol: .5, muted: false }, ducked = false;
  const SA = 146.83; // D3 — tanpura Sa; the flute plays an octave or two above
  const SCALE = [0, 2, 4, 7, 9]; // Bhupali: Sa Re Ga Pa Dha
  const fluteF = d => { const o = Math.floor(d / 5), i = ((d % 5) + 5) % 5; return SA * 2 * Math.pow(2, (SCALE[i] + 12 * o) / 12); };
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = a => a[Math.floor(Math.random() * a.length)];

  function graph() {
    const comp = ctx.createDynamicsCompressor(); comp.connect(ctx.destination);
    musicGain = ctx.createGain(); musicGain.gain.value = 0; musicGain.connect(comp);
    const len = ctx.sampleRate * 3.4, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.8); }
    rev = ctx.createConvolver(); rev.buffer = ir; const wet = ctx.createGain(); wet.gain.value = .38; rev.connect(wet); wet.connect(musicGain);
    dry = ctx.createGain(); dry.gain.value = .8; dry.connect(musicGain);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const nd = noiseBuf.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  }
  function init() {
    if (ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
    try { ctx = new AC(); } catch (e) { return false; }
    graph();
    document.addEventListener('visibilitychange', () => { if (!ctx) return; document.hidden ? ctx.suspend() : (want.music && !want.muted && ctx.resume()); });
    return true;
  }
  const out = node => { node.connect(dry); node.connect(rev); };

  /* Playful bansuri: a light, bouncing melody in raag Bhupali (Sa Re Ga Pa Dha — a bright, major-sounding
     pentatonic) on a 96 bpm grid, with grace-note flicks, short staccato notes, a soft santoor-like
     pluck and a quiet dholak pulse over a gentle tanpura. Everything is generated — no audio files. */
  const BPM = 96, BEAT = 60 / BPM, E8 = BEAT / 2, BAR = BEAT * 4;
  function flute(t, f, dur, opt = {}) {
    const short = dur < .42, o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain(), g2 = ctx.createGain(), lp = ctx.createBiquadFilter();
    o.type = 'sine'; o2.type = 'triangle';
    const from = opt.grace || (opt.slide && lastF) || 0;
    if (from) { const gl = opt.grace ? .055 : .09; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(f, t + gl); o2.frequency.setValueAtTime(from * 2, t); o2.frequency.exponentialRampToValueAtTime(f * 2, t + gl); }
    else { o.frequency.setValueAtTime(f, t); o2.frequency.setValueAtTime(f * 2, t); }
    const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = rnd(5.2, 6.2);
    lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(short ? 0 : f * .006, t + Math.min(dur * .6, .5)); lfo.connect(lg); lg.connect(o.frequency);
    if (opt.trill) { const tr = ctx.createOscillator(), tg = ctx.createGain(); tr.type = 'square'; tr.frequency.value = 11; tg.gain.setValueAtTime(f * .045, t + .08); tg.gain.linearRampToValueAtTime(0, t + dur * .7); tr.connect(tg); tg.connect(o.frequency); tr.start(t); tr.stop(t + dur + .3); }
    g2.gain.value = .06; lp.type = 'lowpass'; lp.frequency.value = 3200;
    const peak = (opt.accent ? .2 : .16);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + (short ? .025 : .06));
    if (short) { g.gain.exponentialRampToValueAtTime(.02, t + dur * .95); g.gain.linearRampToValueAtTime(0, t + dur + .05); }
    else { g.gain.linearRampToValueAtTime(peak * .7, t + dur * .8); g.gain.linearRampToValueAtTime(0, t + dur + .18); }
    o.connect(g); o2.connect(g2); g2.connect(g); g.connect(lp); out(lp);
    const n = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), ng = ctx.createGain(); // breath
    n.buffer = noiseBuf; bp.type = 'bandpass'; bp.frequency.value = f * 2.2; bp.Q.value = 1.6;
    ng.gain.setValueAtTime(0, t); ng.gain.linearRampToValueAtTime(short ? .03 : .04, t + .02); ng.gain.linearRampToValueAtTime(0, t + Math.min(.18, dur));
    n.connect(bp); bp.connect(ng); out(ng);
    [o, o2, lfo, n].forEach(x => { x.start(t); x.stop(t + dur + .4); });
    lastF = f;
  }
  function pluck(t, f, vol = .03, decay = 1.6) { // santoor-like
    const o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'triangle'; o2.type = 'sine'; o.frequency.value = f; o2.frequency.value = f * 2.01; o.detune.value = rnd(-5, 5);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(.0005, t + decay);
    o.connect(g); o2.connect(g); out(g); [o, o2].forEach(x => { x.start(t); x.stop(t + decay + .1); });
  }
  function drone(t, f) { // tanpura, softer than before so the flute leads
    const o = ctx.createOscillator(), lp = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = rnd(-4, 4);
    lp.type = 'lowpass'; lp.frequency.setValueAtTime(1300, t); lp.frequency.exponentialRampToValueAtTime(300, t + 2.5);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.02, t + .02); g.gain.exponentialRampToValueAtTime(.0005, t + 3.5);
    o.connect(lp); lp.connect(g); out(g); o.start(t); o.stop(t + 3.6);
  }
  function drum(t, low, vol) { // dholak: a pitched thump (dha) or a light tap (na)
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(low ? 150 : 420, t); o.frequency.exponentialRampToValueAtTime(low ? 70 : 300, t + (low ? .18 : .06));
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .005); g.gain.exponentialRampToValueAtTime(.0005, t + (low ? .32 : .1));
    o.connect(g); g.connect(dry); o.start(t); o.stop(t + .35);
  }
  const TANPURA = [SA * Math.pow(2, -5 / 12), SA, SA, SA / 2]; // Pa, Sa, Sa, low Sa
  // rhythms in eighth notes; each fills one bar (8 eighths). Short-short-long figures give the bounce.
  const RHYTHMS = [[1, 1, 2, 1, 1, 2], [1, 1, 1, 1, 2, 2], [2, 1, 1, 2, 2], [1, 1, 2, 4], [3, 1, 2, 2], [1, 1, 1, 1, 1, 1, 2], [2, 2, 1, 1, 2]];
  let bar = 0, nextBar = 0;
  function melodyBar(t, cadence) {
    const r = cadence ? pick([[1, 1, 2, 4], [2, 2, 4], [1, 1, 1, 1, 4]]) : pick(RHYTHMS);
    let at = t;
    r.forEach((n, i) => {
      const last = i === r.length - 1;
      if (cadence && last) deg = pick([0, 5, 2]); // rest on Sa, high Sa or Ga
      else deg = Math.max(-1, Math.min(9, deg + pick([-1, -1, 1, 1, 1, 2, -2, 0])));
      const dur = n * E8 * (n === 1 ? .62 : .9); // eighth notes are detached and bouncy
      const grace = Math.random() < (n === 1 ? .12 : .3) ? fluteF(deg + 1) : 0;
      flute(at, fluteF(deg), dur, { grace, accent: i === 0, trill: cadence && last && Math.random() < .35, slide: n >= 2 && !grace && Math.random() < .4 });
      at += n * E8;
    });
  }
  function scheduleBar(t) {
    const pos = bar % 8; // an 8-bar cycle: play, play, answer, rest-ish, play, play, play, cadence
    if (pos === 0) deg = pick([0, 2, 3]);
    if (pos === 3 || pos === 7) { if (pos === 7) melodyBar(t, true); else { // the santoor answers the flute
        [0, 2, 3, 2].forEach((d, i) => pluck(t + i * BEAT, fluteF(d), .028, 1.1)); } }
    else melodyBar(t, false);
    // accompaniment: tanpura on beats 1 and 3, santoor chord tones on the off-beats, soft dholak
    drone(t, TANPURA[(bar * 2) % 4]); drone(t + 2 * BEAT, TANPURA[(bar * 2 + 1) % 4]);
    if (pos !== 3) [1.5, 3.5].forEach(b => pluck(t + b * BEAT, fluteF(pick([0, 2, 3]) - 5), .018, .9));
    drum(t, true, .07); drum(t + 1.5 * BEAT, false, .035); drum(t + 2 * BEAT, true, .045); drum(t + 3 * BEAT, false, .03); drum(t + 3.5 * BEAT, false, .025);
    bar++;
  }
  function tick() {
    const ahead = ctx.currentTime + 1.4;
    while (nextBar < ahead) { scheduleBar(Math.max(nextBar, ctx.currentTime + .05)); nextBar = Math.max(nextBar, ctx.currentTime + .05) + BAR; }
  }
  /* development helper: renders `secs` of the music offline (used to make preview recordings) */
  A._render = async (secs = 30) => {
    const saved = [ctx, musicGain, dry, rev, noiseBuf, bar, lastF, deg];
    ctx = new OfflineAudioContext(2, 44100 * secs, 44100); graph(); musicGain.gain.value = .5 * .55; bar = 0; lastF = 0;
    for (let t = .2; t < secs - 1; t += BAR) scheduleBar(t);
    const buf = await ctx.startRendering();
    [ctx, musicGain, dry, rev, noiseBuf, bar, lastF, deg] = saved;
    return buf;
  };
  function level() { return want.music && !want.muted ? want.vol * .55 * (ducked ? .4 : 1) : 0; }
  function apply() {
    if (!ctx) return;
    musicGain.gain.cancelScheduledValues(ctx.currentTime);
    musicGain.gain.setTargetAtTime(level(), ctx.currentTime, .8);
    if (level() > 0 && !sched) { ctx.resume(); nextBar = ctx.currentTime + .4; bar = 0; lastF = 0; sched = setInterval(tick, 200); tick(); }
    if (level() === 0 && sched && !ducked) { const s = sched; setTimeout(() => { if (level() === 0) { clearInterval(s); if (sched === s) sched = null; } }, 3000); }
  }
  /* call from a click or tap — browsers only allow sound after the person interacts */
  A.unlock = settings => { A.configure(settings); if (init()) { ctx.resume(); apply(); } };
  A.configure = s => { want = { music: s.music, vol: s.vol, muted: s.muted, narrate: s.narrate, rate: s.rate, voice: s.voice, sfx: s.sfx, sfxVol: s.sfxVol }; apply(); if (want.muted || !want.narrate) A.stop(); };
  A.hasMusic = () => !!(window.AudioContext || window.webkitAudioContext);
  A._state = () => ({ ctx: ctx && ctx.state, playing: !!sched, gain: musicGain && musicGain.gain.value, t: ctx && ctx.currentTime });

  /* ── sound effects (synthesised, separate volume) ── */
  let sfxGain = null;
  function sfxOut() { if (!sfxGain) { sfxGain = ctx.createGain(); sfxGain.connect(ctx.destination); } sfxGain.gain.value = want.sfx && !want.muted ? (want.sfxVol ?? .6) * .5 : 0; return sfxGain; }
  function tone(f, t, dur, type = 'sine', vol = .3, glide) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (glide) o.frequency.exponentialRampToValueAtTime(glide, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(.0005, t + dur);
    o.connect(g); g.connect(sfxOut()); o.start(t); o.stop(t + dur + .05);
  }
  const SFX = {
    tap: t => tone(660, t, .08, 'triangle', .12),
    select: t => tone(523, t, .12, 'sine', .15),
    confirm: t => { tone(587, t, .5, 'sine', .2); tone(880, t + .07, .6, 'sine', .12); },
    reward: t => [784, 988, 1175, 1568].forEach((f, i) => tone(f, t + i * .08, .7, 'sine', .14)),
    level: t => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, t + i * .11, .9, 'triangle', .14)),
    fail: t => tone(220, t, .6, 'sine', .2, 140),
    tick: t => tone(1200, t, .03, 'square', .05),
    page: t => tone(300, t, .18, 'sine', .06, 520),
    wave: t => noise(t, 1.6, .12, 500), // a swell of filtered noise for each churning cycle
    conch: t => { const o = ctx.createOscillator(), v = ctx.createOscillator(), vg = ctx.createGain(), g = ctx.createGain(), f = ctx.createBiquadFilter();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(220, t); o.frequency.linearRampToValueAtTime(233, t + .5); v.frequency.value = 5; vg.gain.value = 3; v.connect(vg); vg.connect(o.frequency);
      f.type = 'lowpass'; f.frequency.value = 900; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.12, t + .35); g.gain.setValueAtTime(.12, t + 1.3); g.gain.exponentialRampToValueAtTime(.0005, t + 2.2);
      o.connect(f); f.connect(g); g.connect(sfxOut()); o.start(t); v.start(t); o.stop(t + 2.3); v.stop(t + 2.3); }, // a conch call for each emergence
    bell: t => { tone(1318, t, 1.8, 'sine', .08); tone(1976, t, 1.2, 'sine', .04); }
  };
  function noise(t, dur, vol, freq) {
    const n = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); src.buffer = n; f.type = 'lowpass'; f.frequency.setValueAtTime(freq, t); f.frequency.linearRampToValueAtTime(freq * 2, t + dur / 2); f.frequency.linearRampToValueAtTime(freq, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + dur / 2); g.gain.linearRampToValueAtTime(0, t + dur); src.connect(f); f.connect(g); g.connect(sfxOut()); src.start(t); src.stop(t + dur);
  }
  A.sfx = name => { if (!want.sfx || want.muted || !init()) return; try { (SFX[name] || SFX.tap)(ctx.currentTime + .01); } catch (e) { } };

  /* ── narration ── */
  let voices = [], token = 0;
  const load = () => { voices = synth ? synth.getVoices() : []; };
  if (synth) { load(); synth.addEventListener?.('voiceschanged', load); }
  const FEMALE = /female|woman|neerja|swara|heera|kalpana|aditi|veena|lekha|raveena|priya|ananya|zira|samantha|susan|hazel|libby|sonia|aria|jenny|emma|serena|karen|moira|tessa|fiona|victoria|kajal|google hindi/i;
  const MALE = /\bmale\b|prabhat|madhur|ravi|hemant|rishi|kunal|aarav|david|daniel|george|ryan|guy|mark|thomas|oliver|arthur|rahul/i;
  const gender = v => FEMALE.test(v.name) ? 'f' : MALE.test(v.name) ? 'm' : '?';
  const quality = v => { const n = v.name + ' ' + v.lang; let s = 0; if (/natural|neural|online|premium|enhanced|wavenet|studio/i.test(n)) s += 60; if (/en[-_]IN/i.test(v.lang)) s += 35; else if (/^en[-_]GB/i.test(v.lang)) s += 12; else if (/^en/i.test(v.lang)) s += 8; else s -= 30; if (/google/i.test(v.name)) s += 15; if (/microsoft/i.test(v.name)) s += 5; if (/espeak|compact|novelty|whisper|bad news|bells|boing|bubbles|cellos|zarvox|trinoids|albert|jester|organ|superstar/i.test(n)) s -= 80; return s; };
  A.canSpeak = () => !!synth;
  A.voices = () => voices.filter(v => /^(en|hi)/i.test(v.lang)).sort((a, b) => quality(b) - quality(a)).map(v => ({ name: v.name, lang: v.lang, natural: quality(v) >= 60, gender: gender(v) }));
  A.hasNatural = () => voices.some(v => quality(v) >= 60);
  function cast() {
    const en = voices.filter(v => /^en/i.test(v.lang)).sort((a, b) => quality(b) - quality(a));
    const chosen = voices.find(v => v.name === want.voice);
    const narrator = chosen || en[0] || null;
    const f = en.find(v => gender(v) === 'f'), m = en.find(v => gender(v) === 'm');
    return { narrator, f: f || narrator, m: m || narrator };
  }
  A.narrating = () => !!(synth && want.narrate && !want.muted);
  /* segments: [{ text, voice: 'narrator'|'f'|'m', pitch, rate }] or a plain string */
  A.speak = (segs, onend) => {
    const my = ++token; let fired = false;
    const done = () => { if (fired || my !== token) return; fired = true; ducked = false; apply(); onend && onend(); };
    if (typeof segs === 'string') segs = [{ text: segs, voice: 'narrator' }];
    segs = (segs || []).filter(s => s.text && s.text.trim());
    if (!A.narrating() || !segs.length) { if (synth) synth.cancel(); return onend && onend(); }
    synth.cancel();
    const c = cast(), base = want.rate || .95; let total = 0, n = 0;
    const all = [];
    segs.forEach(sg => (sg.text.match(/[^.!?…]+[.!?…]*["'”’)\]]*\s*/g) || [sg.text]).map(x => x.trim()).filter(Boolean).forEach(t => all.push(Object.assign({}, sg, { text: t }))));
    all.forEach((sg, i) => {
      const u = new SpeechSynthesisUtterance(sg.text), v = c[sg.voice] || c.narrator;
      if (v) { u.voice = v; u.lang = v.lang; }
      u.rate = base * (sg.rate || 1); u.pitch = sg.pitch || 1; total += sg.text.length;
      if (i === all.length - 1) { u.onend = done; u.onerror = done; }
      synth.speak(u); n++;
    });
    ducked = true; apply();
    setTimeout(done, total * 85 / base + 1500 + n * 250); // fallback if the engine never reports the end
  };
  A.stop = () => { token++; if (synth) synth.cancel(); if (ducked) { ducked = false; apply(); } };
})();
