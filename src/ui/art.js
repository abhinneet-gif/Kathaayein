/* KATHAYEIN — icons and painted scene backdrops (pure SVG, no image files) */
window.IT = window.IT || { EPICS: {}, GAMES: {} };
(() => {
  const P = {
    mantra: '<path d="M12 3c2.2 3 3.2 4.6 3.2 6.6a3.2 3.2 0 0 1-6.4 0C8.8 7.6 9.8 6 12 3z"/><path d="M3.5 14h17c0 3.4-3.8 6-8.5 6s-8.5-2.6-8.5-6z"/>',
    varmala: '<circle cx="12" cy="10.5" r="7" stroke-dasharray="1.6 2.2" stroke-width="2.6" stroke-linecap="round"/><path d="M12 17.5v4M10 21.5h4"/>',
    padukas: '<path d="M7.5 3.5c2 0 3 2 3 6s-1 10.5-3 10.5-3-6.5-3-10.5 1-6 3-6zM16.5 3.5c2 0 3 2 3 6s-1 10.5-3 10.5-3-6.5-3-10.5 1-6 3-6z"/><circle cx="7.5" cy="8" r="1.1"/><circle cx="16.5" cy="8" r="1.1"/>',
    quiver: '<path d="M8 21.5l4-13 4 13z"/><path d="M9.6 8.5L7 2.5M12 8.5V2M14.4 8.5L17 2.5"/>',
    feather: '<path d="M20 3.5C10 3.5 4.5 10 4.5 20.5"/><path d="M20 3.5c0 8.5-5.5 13.5-13.5 13.5"/><path d="M9 13h6.5M11.5 9.5h5"/>',
    chudamani: '<path d="M5.5 9l3.2-4.5h6.6L18.5 9 12 20.5z"/><path d="M5.5 9h13M10 9l2 11.5L14 9"/>',
    shila: '<path d="M4.5 15c0-5 3.4-8.5 7.5-8.5s7.5 3.5 7.5 8.5-3.4 5.5-7.5 5.5-7.5-.5-7.5-5.5z"/><path d="M2 21.5c2-1 4-1 6 0s4 1 6 0 4-1 6 0"/><path d="M9.5 13.5h5M12 11v5"/>',
    pushpaka: '<path d="M2.5 14h19l-3.5 4.5H6z"/><path d="M6 14l2.2-6h7.6L18 14"/><path d="M12 8V3.5M10 3.5h4"/>',
    crown: '<path d="M4 19h16"/><path d="M4 19L3 8.5l5 4 4-8 4 8 5-4-1 10.5"/><circle cx="12" cy="15" r="1.3"/>',
    ahalya: '<path d="M12 19.5c-4.2 0-7.5-3-7.5-7.5 3.2 0 5.5 1.2 7.5 4.2 2-3 4.3-4.2 7.5-4.2 0 4.5-3.3 7.5-7.5 7.5z"/><path d="M12 16.2c-2.3-3.4-2.3-7.6 0-11.7 2.3 4.1 2.3 8.3 0 11.7z"/>',
    kevat: '<path d="M4.5 19.5L15.5 8.5"/><path d="M15.5 8.5c.8-3 3-4.5 4.5-4.5.2 1.6-.6 3.8-1.6 4.8-1.2 1.2-3 .8-2.9-.3z"/><path d="M2 21.5c3-1.2 6-1.2 9 0"/>',
    shabari: '<circle cx="8" cy="15" r="3.2"/><circle cx="15.5" cy="16" r="3.2"/><circle cx="12" cy="9.5" r="3.2"/><path d="M12 6.3c0-2 1-3.3 3-3.8"/>',
    squirrel: '<path d="M5 8c4.2 2.2 9.8 2.2 14 0M5 12c4.2 2.2 9.8 2.2 14 0M5 16c4.2 2.2 9.8 2.2 14 0"/>',
    sanjeevani: '<path d="M4.5 19.5C4.5 10 10 4.5 19.5 4.5c0 9.5-5.5 15-15 15z"/><path d="M4.5 19.5l9.5-9.5"/>',
    bow: '<path d="M6 3c7 4 7 14 0 18"/><path d="M6 3v18"/><path d="M3 12h15M15 9l3 3-3 3"/>',
    scroll: '<path d="M6 4h11a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H7"/><path d="M6 4a2 2 0 0 0-2 2v1h4V6a2 2 0 0 0-2-2zM7 20a2 2 0 0 1-2-2v-1h4v1"/><path d="M10 9h6M10 12h6M10 15h4"/>',
    conch: '<path d="M5 16c-1-6 4-12 11-12 3 0 4 3 2 5-2 2-6 2-7 5s1 5 4 5H8c-1.6 0-2.7-1.2-3-3z"/><path d="M13 9c1 1 1 3-1 4"/>',
    mace: '<circle cx="15" cy="8" r="5"/><path d="M11.5 11.5L4 19"/><path d="M15 2.5v1.5M20.5 8H19M15 13.5V12M9.5 8H11"/>',
    chakra: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.2"/><path d="M12 4v5.8M12 14.2V20M4 12h5.8M14.2 12H20M6.4 6.4l4 4M13.6 13.6l4 4M17.6 6.4l-4 4M10.4 13.6l-4 4"/>',
    pot: '<path d="M8 4h8M9 4c0 2-4 3-4 8a7 7 0 0 0 14 0c0-5-4-6-4-8"/><path d="M6 12h12"/>',
    ring: '<circle cx="12" cy="14" r="6.5"/><path d="M9.5 8l2.5-4 2.5 4z"/>',
    eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
    arrow: '<path d="M3 21L19 5"/><path d="M13 5h6v6"/><path d="M3 17l2 0 0 2M6 14l2 0 0 2"/>',
    shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M12 7v10M8 11h8"/>',
    drop: '<path d="M12 3c3.5 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2.5-6 6-11z"/><path d="M9 14a3 3 0 0 0 3 3"/>',
    horse: '<path d="M5 20l2-6c-2-1-2-4 0-5l5-5 1 2 3 1 3 4-2 1-3-2-1 3 2 7"/><circle cx="14.5" cy="6.5" r=".6"/>',
    book: '<path d="M4 5a2 2 0 0 1 2-2h13v15H6a2 2 0 0 0-2 2z"/><path d="M4 20a2 2 0 0 0 2 1h13v-3"/><path d="M9 7h6M9 10h6"/>',
    flame: '<path d="M12 21c-4 0-6.5-2.6-6.5-6 0-4 3.5-5.5 4-10 3 2 4 4.5 4 6.5 1-1 1.5-2 1.5-3 2 2 3.5 4 3.5 6.5 0 3.4-2.5 6-6.5 6z"/>',
    tree: '<path d="M12 22v-6"/><path d="M12 2c-4 0-7 3-7 7 0 3 2 6 7 7 5-1 7-4 7-7 0-4-3-7-7-7z"/><path d="M12 16l-3-3M12 13l3-3"/>',
    mask: '<path d="M3 7c3-2 15-2 18 0 0 7-3 11-9 11S3 14 3 7z"/><path d="M7 11c1-1 3-1 4 0M13 11c1-1 3-1 4 0"/>',
    key: '<circle cx="8" cy="12" r="4"/><path d="M12 12h9M18 12v3M21 12v2"/>',
    lotus: '<path d="M12 20c-4 0-8-3-8-7 3 0 6 2 8 5 2-3 5-5 8-5 0 4-4 7-8 7z"/><path d="M12 18c-2-3-3-6-3-9 1 1 2 2 3 4 1-2 2-3 3-4 0 3-1 6-3 9z"/>',
    map: '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/>',
    balance: '<path d="M12 3v18M5 21h14M4 8h16"/><path d="M4 8l-2.5 6a3 3 0 0 0 5 0L4 8M20 8l-2.5 6a3 3 0 0 0 5 0L20 8"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
    sun: '<circle cx="12" cy="12" r="4.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
    mudra: '<circle cx="12" cy="12" r="9.2"/><path d="M12 6.8c1.7 2 1.7 4.6 0 6.8-1.7-2.2-1.7-4.8 0-6.8z"/><path d="M6.8 11.2c2.2.1 4 1.3 5.2 3.4-2.4.3-4.3-.8-5.2-3.4zM17.2 11.2c-2.2.1-4 1.3-5.2 3.4 2.4.3 4.3-.8 5.2-3.4z"/><path d="M8 17.2h8"/>',
    trophy: '<path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4c0 3 1.5 4.5 3.5 4.8M17 6h3c0 3-1.5 4.5-3.5 4.8"/><path d="M12 14v3.5M8.5 20.5h7M9.5 17.5h5v3h-5z"/>',
    gear: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1"/><circle cx="12" cy="12" r="6.4"/>',
    sound: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>',
    mute: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/>',
    narrate: '<path d="M4 5h16v10H9l-5 4z"/><path d="M8 9h8M8 12h5"/>',
    'narrate-off': '<path d="M4 5h16v10H9l-5 4z"/><path d="M3 3l18 18"/>',
    music: '<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>',
    'music-off': '<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/><path d="M3 3l18 18"/>',
    home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h5v-6h4v6h5V10"/>',
    library: '<path d="M4 4h4v16H4zM10 4h4v16h-4z"/><path d="M16 5l3.5-1 3 15.5-3.5 1z"/>',
    gem: '<path d="M6 4h12l4 5-10 12L2 9z"/><path d="M2 9h20M9 4l3 17 3-17"/>',
    flag: '<path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4.5 4.5-7 8-7s7 2.5 8 7"/>',
    history: '<path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4h4"/><path d="M12 8v4l3 2"/>',
    bag: '<path d="M5 8h14l-1.2 12H6.2z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
    cloud: '<path d="M7 18a4.5 4.5 0 0 1-.6-9A6 6 0 0 1 18 9.5a4.2 4.2 0 0 1-.5 8.5z"/>',
    download: '<path d="M12 4v11M7 10l5 5 5-5"/><path d="M5 20h14"/>',
    lock: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>',
    star: '<path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z"/>',
    dot: '<circle cx="12" cy="12" r="6"/>'
  };
  IT.icon = (id, size = 28, cls = '') =>
    `<svg class="ico ${cls}" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${P[id] || P.dot}</svg>`;

  function rng(seed) { let s = (seed >>> 0) || 7; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
  function hills(r, base, amp, n) {
    const pts = [];
    for (let i = 0; i <= n; i++) pts.push([i * 800 / n, base - amp * (0.35 + 0.65 * r())]);
    let d = `M0 320L0 ${pts[0][1].toFixed(0)}`;
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], mx = (x0 + x1) / 2;
      d += `C${mx.toFixed(0)} ${y0.toFixed(0)} ${mx.toFixed(0)} ${y1.toFixed(0)} ${x1.toFixed(0)} ${y1.toFixed(0)}`;
    }
    return d + 'L800 320Z';
  }
  const tree = (x, y, h, c) => `<g fill="${c}"><rect x="${x - 2}" y="${y - h * .35}" width="4" height="${h * .35}"/><ellipse cx="${x}" cy="${y - h * .62}" rx="${h * .3}" ry="${h * .38}"/><ellipse cx="${x - h * .18}" cy="${y - h * .45}" rx="${h * .2}" ry="${h * .22}"/><ellipse cx="${x + h * .18}" cy="${y - h * .47}" rx="${h * .2}" ry="${h * .22}"/></g>`;
  const palm = (x, y, h, c) => `<g stroke="${c}" stroke-width="3" fill="none" stroke-linecap="round"><path d="M${x} ${y}q${h * .1} ${-h * .5} 0 ${-h}"/><path d="M${x} ${y - h}q${-h * .3} ${-h * .1} ${-h * .45} ${h * .15}M${x} ${y - h}q${h * .3} ${-h * .1} ${h * .45} ${h * .15}M${x} ${y - h}q${-h * .15} ${-h * .25} ${-h * .35} ${-h * .1}M${x} ${y - h}q${h * .15} ${-h * .25} ${h * .35} ${-h * .1}"/></g>`;
  function palace(x, y, s, c, lamps) {
    let g = `<g fill="${c}"><rect x="${x - 110 * s}" y="${y - 34 * s}" width="${220 * s}" height="${34 * s}"/>`;
    [-80, -40, 0, 40, 80].forEach((dx, i) => {
      const h = i === 2 ? 90 : (i % 2 ? 62 : 48);
      const cx = x + dx * s, w = (i === 2 ? 26 : 18) * s;
      g += `<path d="M${cx - w} ${y - 34 * s}L${cx - w * .8} ${y - (34 + h * .55) * s}Q${cx} ${y - (34 + h) * s} ${cx + w * .8} ${y - (34 + h * .55) * s}L${cx + w} ${y - 34 * s}Z"/><rect x="${cx - 1}" y="${y - (34 + h + 12) * s}" width="2" height="${12 * s}"/>`;
    });
    g += '</g>';
    if (lamps) { for (let i = 0; i < 11; i++) g += `<circle class="lamp" cx="${x - 100 * s + i * 20 * s}" cy="${y - 38 * s}" r="${2.4 * s}" fill="#ffcf6a"/>`; }
    return g;
  }
  const hut = (x, y, c) => `<g fill="${c}"><path d="M${x - 46} ${y - 26}L${x} ${y - 66}L${x + 46} ${y - 26}Z"/><rect x="${x - 32}" y="${y - 27}" width="64" height="27"/><rect x="${x - 8}" y="${y - 20}" width="16" height="20" fill="#000" opacity=".35"/></g>`;

  const SCENES = {
    swarga: { sky: ['#2a3f6b', '#f3e3b0'], sun: [520, 120, 52, '#ffe9a8'], hills: ['#d9cba0', '#b8a676', '#8a7a52'], seed: 41, m: ['palace', 'mist'] },
    swargafall: { sky: ['#1c2338', '#8a8470'], sun: [520, 140, 40, '#b8ab80'], hills: ['#7a7260', '#5a5444', '#3a3628'], seed: 42, m: ['palace', 'mist'] },
    asura: { sky: ['#2a0f12', '#c4552a'], sun: [180, 150, 46, '#ffb35a'], hills: ['#6a2a1e', '#4a1a14', '#2a0e0c'], seed: 43, m: ['palace', 'banners', 'fire'] },
    naga: { sky: ['#06302e', '#2a8a7a'], sun: [600, 120, 36, '#bff0d8'], hills: ['#1f5a4a', '#154238', '#0b2a24'], seed: 44, m: ['river', 'mist', 'trees'] },
    brahma: { sky: ['#3a2a10', '#f5c26b'], sun: [400, 130, 60, '#fff0b8'], hills: ['#a8844a', '#7a5e32', '#4e3a1e'], seed: 45, m: ['ashram', 'mist'] },
    mandara: { sky: ['#2a3a2a', '#e0a860'], sun: [620, 150, 44, '#ffd27a'], hills: ['#4a5a3a', '#33402a', '#1e2618'], seed: 46, m: ['peaks', 'trees', 'birds'] },
    kshira: { sky: ['#0b1533', '#9fb0d8'], sun: [560, 110, 34, '#f4f1e6'], hills: ['#c9d4ee', '#9aa9d0', '#5a6fa8'], seed: 47, m: ['ocean', 'stars'] },
    halahala: { sky: ['#0b1410', '#3f6a3a'], sun: [560, 110, 30, '#a8c890'], hills: ['#2c4a30', '#1c3420', '#0e1e12'], seed: 48, m: ['ocean', 'mist'] },
    kailash: { sky: ['#1c1f4a', '#8a8fc8'], sun: [180, 110, 34, '#f4f1ff'], hills: ['#dfe6f5', '#a9b4d6', '#5d6699'], seed: 49, m: ['peaks', 'snow', 'stars', 'mist'] },
    battle: { sky: ['#2b1d2e', '#d07a4a'], sun: [380, 150, 50, '#ffb070'], hills: ['#5a3a3a', '#3e2828', '#241818'], seed: 50, m: ['banners'] },
    archive: { sky: ['#120c24', '#5a3d8a'], sun: [380, 120, 40, '#d8c8ff'], hills: ['#3e2e66', '#2a1f48', '#170f2c'], seed: 51, m: ['stars', 'mist'] },
    gurukul: { sky: ['#17414a', '#f0a35a'], sun: [610, 150, 44, '#ffd27a'], hills: ['#3e7062', '#285145', '#153229'], seed: 3, m: ['river', 'ashram', 'trees', 'birds'] },
    mithila: { sky: ['#35204a', '#e9785a'], sun: [190, 150, 48, '#ffc36e'], hills: ['#6a3c4f', '#4a2a3e', '#2a1828'], seed: 11, m: ['bow', 'palace'] },
    ayodhya: { sky: ['#0a1430', '#3b3f72'], moon: [640, 70, 26], hills: ['#2b3260', '#1d2247', '#11152e'], seed: 5, m: ['stars', 'palacelamps'] },
    dandaka: { sky: ['#0d2620', '#3d6a47'], moon: [140, 60, 18], hills: ['#2c5038', '#1b3826', '#0d2116'], seed: 21, m: ['stars', 'forest', 'mist'] },
    panchavati: { sky: ['#245955', '#eec46a'], sun: [660, 105, 32, '#fff0b3'], hills: ['#4f7d5a', '#355e43', '#1e3c2b'], seed: 9, m: ['river', 'hut', 'deer', 'trees'] },
    kishkindha: { sky: ['#243f58', '#dd8c5c'], sun: [520, 140, 40, '#ffc77a'], hills: ['#7a5a44', '#59402f', '#33251b'], seed: 33, m: ['peaks', 'palms'] },
    setu: { sky: ['#0f3a58', '#7cc0cc'], sun: [130, 110, 30, '#fff4c9'], hills: ['#3f6a73', '#2b4f58', '#183238'], seed: 41, m: ['ocean', 'bridge', 'birds'] },
    lanka: { sky: ['#270b0d', '#be4a2c'], moon: [120, 60, 20], hills: ['#5e1d1a', '#3e1312', '#210909'], seed: 17, m: ['ocean', 'lanka', 'fire'] },
    ramrajya: { sky: ['#21457a', '#ffd88e'], sun: [400, 118, 54, '#fff1c2'], hills: ['#4f6f8c', '#355470', '#1e344a'], seed: 29, m: ['palacelamps', 'birds'] },
    tamasa: { sky: ['#1b3d4a', '#e7a06a'], sun: [210, 140, 40, '#ffe0a0'], hills: ['#46745f', '#2f5546', '#18342b'], seed: 13, m: ['river', 'ashram', 'birds'] },
    ganga: { sky: ['#20476b', '#9fd0dc'], sun: [640, 90, 30, '#fff6d8'], hills: ['#e9f1f3', '#5b7f8a', '#2c4d55'], seed: 19, m: ['snow', 'river'] },
    hastinapura: { sky: ['#2f5480', '#f0c27a'], sun: [150, 120, 38, '#fff1c2'], hills: ['#7a6a52', '#57492f', '#33291a'], seed: 23, m: ['palace', 'banners', 'birds'] },
    court: { sky: ['#1a0f22', '#5a2a3a'], moon: [120, 60, 18], hills: ['#3a2234', '#2a1726', '#170c15'], seed: 27, m: ['stars', 'palacelamps'] },
    lac: { sky: ['#0d0f1e', '#4a2412'], moon: [640, 60, 16], hills: ['#262033', '#1a1424', '#0f0b15'], seed: 31, m: ['stars', 'forest', 'fire'] },
    kamyaka: { sky: ['#1f4b3d', '#bfd48a'], sun: [560, 110, 34, '#fff3c0'], hills: ['#4d7a4a', '#335a35', '#1b3a22'], seed: 37, m: ['forest', 'river', 'birds'] },
    virata: { sky: ['#3a2a52', '#e29b6b'], sun: [600, 150, 40, '#ffd29a'], hills: ['#6a4a5e', '#4a3044', '#2a1a28'], seed: 39, m: ['palace', 'banners'] },
    kurukshetra: { sky: ['#3a1a10', '#d9733a'], sun: [400, 160, 56, '#ffb35c'], hills: ['#6a3a22', '#4a2616', '#2a140b'], seed: 43, m: ['banners', 'chariots'] },
    kurunight: { sky: ['#0b0d1a', '#3a1d2a'], moon: [620, 60, 20], hills: ['#2a1a22', '#1c1018', '#0f080c'], seed: 47, m: ['stars', 'banners', 'fire'] },
    himalaya: { sky: ['#26436e', '#d9e6f2'], sun: [160, 90, 28, '#fffbe8'], hills: ['#f3f6f8', '#9fb3c4', '#5c7389'], seed: 53, m: ['snow', 'birds'] },
    lankanight: { sky: ['#120a1c', '#4a1e2c'], moon: [140, 56, 20], hills: ['#3a1c24', '#28121a', '#16090e'], seed: 59, m: ['stars', 'lanka', 'garden'] },
    title: { sky: ['#0b1d24', '#7a3b2e'], sun: [400, 178, 66, '#ffb45c'], hills: ['#2c4a49', '#1b3332', '#0c1d1e'], seed: 2, m: ['stars', 'bow', 'trees'] }
  };

  IT.scene = (key) => {
    const S = SCENES[key] || SCENES.title, r = rng(S.seed), id = 'sk' + key;
    let g = `<svg class="scene-svg" viewBox="0 0 800 320" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${key} landscape"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${S.sky[0]}"/><stop offset="1" stop-color="${S.sky[1]}"/></linearGradient><radialGradient id="${id}g"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs><rect width="800" height="320" fill="url(#${id})"/>`;
    if (S.m.includes('stars')) for (let i = 0; i < 46; i++) g += `<circle cx="${(r() * 800).toFixed(0)}" cy="${(r() * 150).toFixed(0)}" r="${(r() * 1.3 + .3).toFixed(1)}" fill="#fff" opacity="${(r() * .6 + .2).toFixed(2)}"/>`;
    if (S.sun) { const [x, y, rad, c] = S.sun; g += `<circle cx="${x}" cy="${y}" r="${rad * 2.2}" fill="url(#${id}g)" opacity=".6"/><circle class="sun" cx="${x}" cy="${y}" r="${rad}" fill="${c}"/>`; }
    if (S.moon) { const [x, y, rad] = S.moon; g += `<circle cx="${x}" cy="${y}" r="${rad * 2.5}" fill="url(#${id}g)" opacity=".35"/><circle cx="${x}" cy="${y}" r="${rad}" fill="#f6efd9"/><circle cx="${x + rad * .45}" cy="${y - rad * .2}" r="${rad * .9}" fill="${S.sky[0]}" opacity=".85"/>`; }
    if (S.m.includes('bow')) g += `<g opacity=".5" fill="none" stroke="#ffd27a" stroke-linecap="round"><path d="M150 212Q400 -40 650 212" stroke-width="7"/><path d="M150 212L650 212" stroke-width="1.4"/></g>`;
    S.hills.forEach((c, i) => {
      g += `<path d="${hills(r, 196 + i * 36, 52 - i * 11, 7 + i * 2)}" fill="${c}"/>`;
      if (i === 0 && S.m.includes('peaks')) g += `<path d="M90 320L250 60L330 170L420 90L560 320Z" fill="${c}" opacity=".9"/>`;
      if (i === 1 && S.m.includes('palace')) g += palace(560, 250, 1, c, false);
      if (i === 1 && S.m.includes('palacelamps')) g += palace(400, 262, 1.25, c, true);
      if (i === 1 && S.m.includes('forest')) for (let k = 0; k < 16; k++) g += tree(k * 52 + r() * 20, 262 + r() * 16, 80 + r() * 60, c);
      if (i === 1 && S.m.includes('lanka')) g += palace(560, 238, .8, '#d9a441', true);
      if (i === 2 && S.m.includes('trees')) for (let k = 0; k < 7; k++) g += tree(30 + k * 125 + r() * 30, 298, 70 + r() * 40, c);
      if (i === 2 && S.m.includes('palms')) for (let k = 0; k < 6; k++) g += palm(40 + k * 150 + r() * 30, 300, 70 + r() * 30, c);
      if (i === 2 && S.m.includes('ashram')) g += hut(240, 286, c) + `<path d="M232 214q-10-18 4-34t2-34" stroke="#fff" stroke-opacity=".25" stroke-width="5" fill="none"/>`;
      if (i === 2 && S.m.includes('hut')) g += hut(180, 286, c);
      if (i === 0 && S.m.includes('snow')) g += `<path d="M60 320L230 40L300 120L380 30L520 200L600 110L760 320Z" fill="${c}"/><path d="M230 40L205 82L230 72L252 88ZM380 30L352 76L380 64L405 80ZM600 110L585 136L602 130L618 142Z" fill="#fff"/>`;
      if (i === 1 && S.m.includes('banners')) for (let k = 0; k < 9; k++) { const x = 40 + k * 90 + r() * 30, h = 90 + r() * 50, col = ['#e8452c', '#f2b33d', '#ec8fab', '#7fc3c9'][k % 4]; g += `<path d="M${x} 300V${300 - h}" stroke="${c}" stroke-width="4"/><path d="M${x} ${300 - h}l34 10-34 12z" fill="${col}" opacity=".85"/>`; }
      if (i === 2 && S.m.includes('chariots')) for (let k = 0; k < 6; k++) { const x = 60 + k * 130 + r() * 30; g += `<g fill="${c}"><rect x="${x}" y="268" width="54" height="22"/><circle cx="${x + 14}" cy="294" r="13" fill="none" stroke="${c}" stroke-width="4"/><circle cx="${x + 42}" cy="294" r="13" fill="none" stroke="${c}" stroke-width="4"/><path d="M${x + 54} 270l40 -6 4 18-40 6z"/></g>`; }
      if (i === 2 && S.m.includes('garden')) for (let k = 0; k < 8; k++) g += tree(40 + k * 100 + r() * 30, 300, 60 + r() * 40, c) + `<circle cx="${50 + k * 100}" cy="${240 - r() * 30}" r="4" fill="#ff7a5f"/>`;
    });
    if (S.m.includes('river')) g += `<path d="M0 288C200 272 420 300 800 280L800 320L0 320Z" fill="#7fc3c9" opacity=".5"/>`;
    if (S.m.includes('ocean')) { g += `<rect y="262" width="800" height="58" fill="#1e5f78"/><g stroke="#bfe7ee" stroke-opacity=".45" fill="none" stroke-width="2">`; for (let k = 0; k < 12; k++) g += `<path d="M${k * 70 + r() * 20} ${276 + (k % 3) * 13}q10-6 20 0t20 0"/>`; g += '</g>'; }
    if (S.m.includes('bridge')) { g += '<g fill="#8b7f73">'; for (let k = 0; k < 20; k++) g += `<ellipse cx="${60 + k * 34}" cy="${272 - k * 1.2}" rx="17" ry="7"/>`; g += '</g>'; }
    if (S.m.includes('fire')) { g += '<g fill="#ff8a3d" opacity=".85">'; for (let k = 0; k < 9; k++) { const x = 470 + k * 26, h = 24 + r() * 34; g += `<path class="flame" d="M${x} 262q-12-${h * .5} 0-${h}q12 ${h * .5} 0 ${h}z"/>`; } g += '</g>'; }
    if (S.m.includes('deer')) g += `<g fill="#f3c74e"><ellipse cx="560" cy="272" rx="22" ry="11"/><rect x="545" y="278" width="3" height="20"/><rect x="571" y="278" width="3" height="20"/><path d="M578 266l12-16 6 4-10 15z"/><path d="M592 250l-4-12M592 250l8-9" stroke="#f3c74e" stroke-width="2"/><circle cx="552" cy="268" r="2" fill="#fff"/><circle cx="566" cy="273" r="2" fill="#fff"/></g>`;
    if (S.m.includes('mist')) g += `<rect y="230" width="800" height="90" fill="#cfe6d8" opacity=".08"/>`;
    if (S.m.includes('birds')) { g += '<g stroke="#1b2a2c" stroke-width="2" fill="none" opacity=".6">'; for (let k = 0; k < 5; k++) { const x = 280 + k * 38 + r() * 20, y = 60 + r() * 40; g += `<path d="M${x} ${y}q6-6 12 0q6-6 12 0"/>`; } g += '</g>'; }
    return g + '</svg>';
  };
})();
