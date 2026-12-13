/* KATHAYEIN — character portraits, drawn from data (story pack `characters[id].portrait`).
   Original SVG in a folk-painting idiom: flat colour, almond eyes, gold ornament, haloed bust.
   No external images. IT.portrait(spec, {size, id, frame}) → SVG string. */
(function () {
  const IT = window.IT = window.IT || {};
  const shade = (hex, f) => { const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = n >> 8 & 255, b = n & 255; const m = x => Math.max(0, Math.min(255, Math.round(f < 0 ? x * (1 + f) : x + (255 - x) * f))); return '#' + [m(r), m(g), m(b)].map(x => x.toString(16).padStart(2, '0')).join(''); };
  let uid = 0;
  const GOLD = '#f2b33d', GOLD_D = '#a8741a', INK = '#1a1208';

  function eyes(p, cx, cy, closed) {
    const E = (x, flip) => {
      const d = flip ? -1 : 1;
      if (closed) return `<path d="M${x - 9} ${cy} Q${x} ${cy + 5} ${x + 9} ${cy}" stroke="${INK}" stroke-width="2" fill="none"/>`;
      return `<path d="M${x - 9 * d} ${cy + 1} Q${x - 2 * d} ${cy - 7} ${x + 9 * d} ${cy - 1} Q${x + 1 * d} ${cy + 5} ${x - 9 * d} ${cy + 1}Z" fill="#fbf6ea" stroke="${INK}" stroke-width="1.4"/><circle cx="${x + d * .4}" cy="${cy - .6}" r="3.3" fill="${INK}"/><circle cx="${x + d * 1.3}" cy="${cy - 1.8}" r="1" fill="#fff"/><path d="M${x + 9 * d} ${cy - 1} l${d * 4.5} -2.2" stroke="${INK}" stroke-width="1.5" stroke-linecap="round"/>`;
    };
    const bcol = p.hair === '#ebe6dc' || p.hair === '#d8d2c6' || p.hair === '#cfc7b8' ? '#8a8478' : INK;
    const brow = p.extra.includes('fierce') ? (x, d) => `<path d="M${x - 9 * d} ${cy - 13} L${x + 10 * d} ${cy - 8}" stroke="${bcol}" stroke-width="2.6" stroke-linecap="round"/>`
      : (x, d) => `<path d="M${x - 10} ${cy - 9} Q${x} ${cy - 15} ${x + 10} ${cy - 10}" stroke="${bcol}" stroke-width="2" fill="none" stroke-linecap="round"/>`;
    return E(cx - 14, false) + E(cx + 14, true) + brow(cx - 14, -1) + brow(cx + 14, 1);
  }
  function crown(p, k) {
    const g = GOLD, gd = GOLD_D;
    switch (p.crown) {
      case 'mukut': return `<path d="M64 74 L67 38 L80 50 L88 18 L100 36 L112 18 L120 50 L133 38 L136 74Z" fill="${g}" stroke="${gd}" stroke-width="2"/><path d="M70 62h60" stroke="${gd}" stroke-width="2"/><rect x="63" y="66" width="74" height="11" rx="3" fill="${g}" stroke="${gd}" stroke-width="2"/><circle cx="100" cy="52" r="5" fill="#e8452c"/><circle cx="82" cy="71" r="2.6" fill="#7fd1a8"/><circle cx="100" cy="71" r="3" fill="#e8452c"/><circle cx="118" cy="71" r="2.6" fill="#7fd1a8"/>`;
      case 'mukut-low': return `<path d="M66 76 L70 52 L84 60 L100 40 L116 60 L130 52 L134 76Z" fill="${g}" stroke="${gd}" stroke-width="2"/><rect x="65" y="68" width="70" height="10" rx="3" fill="${g}" stroke="${gd}" stroke-width="2"/><circle cx="100" cy="58" r="4" fill="#e8452c"/>`;
      case 'jata': return `<ellipse cx="100" cy="44" rx="20" ry="18" fill="${p.hair}"/><path d="M84 40 Q100 30 116 40 M86 48 Q100 40 114 48" stroke="${shade(p.hair, .25)}" stroke-width="2" fill="none"/><path d="M80 58 Q100 50 120 58" stroke="#7a3a12" stroke-width="4" fill="none"/>${[86, 94, 102, 110].map(x => `<circle cx="${x}" cy="${55 - Math.abs(x - 98) * .12}" r="2" fill="#7a3a12"/>`).join('')}`;
      case 'tiara': return `<path d="M70 72 Q100 46 130 72" fill="none" stroke="${g}" stroke-width="6" stroke-linecap="round"/><circle cx="100" cy="56" r="5" fill="#e8452c" stroke="${g}" stroke-width="2"/><circle cx="84" cy="62" r="3" fill="${g}"/><circle cx="116" cy="62" r="3" fill="${g}"/><path d="M100 61 V78" stroke="${g}" stroke-width="1.6"/><circle cx="100" cy="80" r="3.4" fill="${g}" stroke="${gd}"/>`;
      case 'veil': return `<path d="M58 132 C52 70 72 40 100 40 C128 40 148 70 142 132 C136 96 122 70 100 68 C78 70 64 96 58 132Z" fill="#f4efe4" stroke="#cfc6b4" stroke-width="2"/>`;
      case 'cloth': return `<path d="M66 72 C70 52 86 44 100 44 C114 44 130 52 134 72 C122 64 110 62 100 62 C90 62 78 64 66 72Z" fill="#e8e1cf" stroke="#b9ae96" stroke-width="2"/><path d="M70 70 Q100 56 130 70" stroke="#3a6f9a" stroke-width="3" fill="none"/>`;
      case 'turban': return `<path d="M62 76 C60 46 82 34 100 34 C118 34 140 46 138 76 C126 66 114 62 100 62 C86 62 74 66 62 76Z" fill="#3a5a3a" stroke="#22361f" stroke-width="2"/><path d="M66 60 Q100 40 134 60 M64 70 Q100 50 136 70" stroke="#5a7a4a" stroke-width="3" fill="none"/><circle cx="100" cy="46" r="5" fill="#e8452c" stroke="${g}" stroke-width="2"/><path d="M100 41 q6 -14 2 -22" stroke="#c9a03d" stroke-width="3" fill="none"/>`;
      case 'feather': return `<path d="M70 70 Q100 58 130 70" stroke="#7a3a12" stroke-width="5" fill="none"/><path d="M112 64 C118 40 128 26 136 18 C134 34 126 50 116 66Z" fill="#2f7d6b" stroke="#1d5446" stroke-width="1.5"/><path d="M116 64 L134 20" stroke="#e9e3d2" stroke-width="1"/>`;
      default: return '';
    }
  }
  function item(p) {
    switch (p.item) {
      case 'bow': return `<path d="M156 128 Q192 176 158 236" stroke="#7a4a1a" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M156 128 L158 236" stroke="#e9e3d2" stroke-width="1.4"/><path d="M156 128 l-4 -6 M158 236 l-4 6" stroke="${GOLD}" stroke-width="4" stroke-linecap="round"/>`;
      case 'flute': return `<path d="M52 180 L160 150" stroke="#7a4a1a" stroke-width="7" stroke-linecap="round"/>${[0, 1, 2, 3, 4].map(i => `<circle cx="${92 + i * 12}" cy="${169 - i * 3.3}" r="1.8" fill="#2a1a0a"/>`).join('')}<path d="M52 180 L66 176" stroke="${GOLD}" stroke-width="7"/>`;
      case 'mace': return `<path d="M150 236 L166 160" stroke="#7a4a1a" stroke-width="6" stroke-linecap="round"/><circle cx="168" cy="150" r="17" fill="${GOLD}" stroke="${GOLD_D}" stroke-width="2.5"/><path d="M168 133v-5M168 167v5M151 150h-5M185 150h5" stroke="${GOLD_D}" stroke-width="3"/>`;
      case 'lotus': return `<g transform="translate(160 196)"><path d="M0 0 C-14 -8 -14 -26 0 -34 C14 -26 14 -8 0 0Z" fill="#f2a7bb" stroke="#c0607e" stroke-width="1.5"/><path d="M0 0 C-22 -2 -28 -18 -20 -26 C-10 -18 -4 -10 0 0ZM0 0 C22 -2 28 -18 20 -26 C10 -18 4 -10 0 0Z" fill="#f6c1cf" stroke="#c0607e" stroke-width="1.5"/></g>`;
      case 'axe': return `<path d="M152 236 L170 134" stroke="#7a4a1a" stroke-width="6" stroke-linecap="round"/><path d="M168 138 C190 132 196 152 184 166 C178 156 172 150 162 152Z" fill="#c9ccd2" stroke="#6a6e76" stroke-width="2"/>`;
      case 'sword': return `<path d="M150 236 L170 138" stroke="#c9ccd2" stroke-width="6" stroke-linecap="round"/><path d="M142 204 L166 210" stroke="${GOLD}" stroke-width="5" stroke-linecap="round"/>`;
      case 'scroll': return `<g transform="translate(150 190) rotate(-18)"><rect x="-22" y="-8" width="44" height="16" rx="3" fill="#e9d6a6" stroke="#9a7a3a" stroke-width="1.5"/><path d="M-16 -3h32M-16 2h26" stroke="#9a7a3a" stroke-width="1.2"/></g>`;
      case 'veena': return `<path d="M44 220 L150 140" stroke="#7a4a1a" stroke-width="5"/><circle cx="58" cy="210" r="16" fill="#c98a3a" stroke="#7a4a1a" stroke-width="2"/><circle cx="140" cy="148" r="10" fill="#c98a3a" stroke="#7a4a1a" stroke-width="2"/>`;
      case 'kamandalu': return `<g transform="translate(160 200)"><path d="M-14 -12 C-20 10 20 10 14 -12Z" fill="#8a5a2a" stroke="#4a2a10" stroke-width="2"/><path d="M14 -10 q12 -4 14 -14" stroke="#4a2a10" stroke-width="3" fill="none"/><path d="M-10 -14 h20" stroke="#4a2a10" stroke-width="3"/></g>`;
      case 'oar': return `<path d="M146 236 L172 132" stroke="#8a5a2a" stroke-width="6" stroke-linecap="round"/><path d="M168 140 C176 120 186 112 190 118 C190 130 180 142 172 146Z" fill="#a8743a" stroke="#6a4a1a" stroke-width="2"/>`;
      case 'garland': return `<path d="M70 172 Q100 236 130 172" fill="none" stroke="#f2b33d" stroke-width="7" stroke-dasharray="1 7" stroke-linecap="round"/><path d="M74 172 Q100 228 126 172" fill="none" stroke="#e8452c" stroke-width="5" stroke-dasharray="1 9" stroke-linecap="round"/>`;
      case 'berries': return `<g transform="translate(160 202)"><path d="M-20 0 Q0 16 20 0Z" fill="#a8763a" stroke="#6a4a1a" stroke-width="1.5"/>${[[-8, -4], [0, -7], [8, -4], [-4, -1], [4, -1]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4" fill="#b0283c"/>`).join('')}</g>`;
      case 'padukas': return `<g transform="translate(150 206)"><path d="M-14 -18 c8 0 10 6 10 18 s-4 16 -10 16 -8 -6 -8 -16 2 -18 8 -18z M8 -18 c8 0 10 6 10 18 s-4 16 -10 16 -8 -6 -8 -16 2 -18 8 -18z" fill="#a8743a" stroke="#6a4a1a" stroke-width="1.5"/><circle cx="-11" cy="-8" r="2" fill="${GOLD}"/><circle cx="11" cy="-8" r="2" fill="${GOLD}"/></g>`;
      case 'lamp': return `<g transform="translate(160 206)"><path d="M-16 0 Q0 12 16 0Z" fill="${GOLD}" stroke="${GOLD_D}" stroke-width="1.5"/><path d="M0 -2 C-5 -10 0 -18 2 -24 C6 -16 6 -8 0 -2Z" fill="#ffb84a"/></g>`;
      case 'spear': return `<path d="M150 236 L172 120" stroke="#7a4a1a" stroke-width="5" stroke-linecap="round"/><path d="M172 120 l-6 18 12 2z" fill="#c9ccd2" stroke="#6a6e76" stroke-width="1.5"/>`;
      case 'dice': return `<g transform="translate(156 204) rotate(-10)"><rect x="-26" y="-8" width="22" height="12" rx="3" fill="#f2ead9" stroke="#6a5a3a"/><rect x="2" y="-12" width="22" height="12" rx="3" fill="#f2ead9" stroke="#6a5a3a"/><circle cx="-20" cy="-2" r="1.6" fill="#9b2a18"/><circle cx="-10" cy="-2" r="1.6" fill="#9b2a18"/><circle cx="13" cy="-6" r="1.6" fill="#9b2a18"/></g>`;
      case 'wheel': return `<g transform="translate(160 196)"><circle r="24" fill="none" stroke="#7a4a1a" stroke-width="5"/><circle r="5" fill="#7a4a1a"/>${[0, 45, 90, 135].map(a => `<path d="M-22 0H22" transform="rotate(${a})" stroke="#7a4a1a" stroke-width="3"/>`).join('')}</g>`;
      case 'plough': return `<path d="M150 236 L170 136" stroke="#7a4a1a" stroke-width="6" stroke-linecap="round"/><path d="M170 136 q12 -2 14 10 l-10 4z" fill="#c9ccd2" stroke="#6a6e76" stroke-width="2"/>`;
      case 'trident': return `<path d="M156 236 L168 118" stroke="#6a6e76" stroke-width="5" stroke-linecap="round"/><path d="M152 132 Q156 112 168 118 Q180 112 184 132 M168 118 L170 100" stroke="#c9ccd2" stroke-width="4" fill="none" stroke-linecap="round"/><circle cx="160" cy="150" r="7" fill="#d9c9a0" stroke="#6a5a3a"/>`;
      default: return '';
    }
  }
  function face(p, opts) {
    const skin = p.skin, dark = shade(skin, -.22), lite = shade(skin, .18);
    const fem = !!p.fem, old = p.extra.includes('old'), young = p.extra.includes('young');
    const rx = fem ? 29 : young ? 29 : 31, ry = fem ? 38 : 39;
    let s = '';
    // hair behind
    if (p.hair && !['veil'].includes(p.crown)) {
      if (fem || p.extra.includes('loosehair')) s += `<path d="M66 96 C58 58 80 44 100 44 C120 44 142 58 134 96 L142 176 C130 168 124 150 122 132 L78 132 C76 150 70 168 58 176Z" fill="${p.hair}"/>`;
      else s += `<path d="M68 100 C62 62 82 48 100 48 C118 48 138 62 132 100 L136 138 C130 134 126 122 126 112 L74 112 C74 122 70 134 64 138Z" fill="${p.hair}"/>`;
    }
    // neck
    s += `<path d="M89 128 L89 158 Q100 165 111 158 L111 128Z" fill="${dark}"/>`;
    // ears + earrings
    s += `<ellipse cx="${100 - rx}" cy="104" rx="6" ry="10" fill="${dark}"/><ellipse cx="${100 + rx}" cy="104" rx="6" ry="10" fill="${dark}"/>`;
    if (p.extra.includes('kundala') || fem) s += `<circle cx="${100 - rx}" cy="122" r="${p.extra.includes('kundala') ? 7 : 5}" fill="none" stroke="${GOLD}" stroke-width="3"/><circle cx="${100 + rx}" cy="122" r="${p.extra.includes('kundala') ? 7 : 5}" fill="none" stroke="${GOLD}" stroke-width="3"/>`;
    // face
    s += `<ellipse cx="100" cy="100" rx="${rx}" ry="${ry}" fill="${skin}"/><ellipse cx="${100 - rx * .45}" cy="84" rx="${rx * .35}" ry="${ry * .3}" fill="${lite}" opacity=".35"/>`;
    // hairline in front
    if (p.hair && !['veil', 'cloth', 'turban'].includes(p.crown)) s += `<path d="M${100 - rx - 1} 90 C${100 - rx + 2} 66 88 58 100 58 C112 58 ${100 + rx - 2} 66 ${100 + rx + 1} 90 C${100 + rx - 10} 74 112 70 100 72 C88 70 ${100 - rx + 10} 74 ${100 - rx - 1} 90Z" fill="${p.hair}"/>`;
    s += eyes(p, 100, 100, p.extra.includes('closedeyes'));
    if (p.extra.includes('blindfold')) s += `<path d="M${100 - rx - 4} 94 Q100 88 ${100 + rx + 4} 94 L${100 + rx + 4} 108 Q100 102 ${100 - rx - 4} 108Z" fill="#efe6d4" stroke="#c9bda4" stroke-width="1.5"/>`;
    // nose & mouth
    s += `<path d="M100 104 Q96 117 100 121 Q104 122 106 119" stroke="${dark}" stroke-width="1.8" fill="none" stroke-linecap="round"/>`;
    s += p.extra.includes('fierce') ? `<path d="M90 130 Q100 127 110 130" stroke="#7a1f1f" stroke-width="3" fill="none" stroke-linecap="round"/>` : `<path d="M90 129 Q100 136 110 129 Q100 131 90 129Z" fill="#a8323a"/><path d="M90 129 Q95 126 100 128 Q105 126 110 129" stroke="#7a1f1f" stroke-width="1.2" fill="none"/>`;
    if (p.extra.includes('stern')) s += `<path d="M86 124 l-3 4 M114 124 l3 4" stroke="${dark}" stroke-width="1.4"/>`;
    if (old) s += `<path d="M76 112 q4 6 2 12 M124 112 q-4 6 -2 12 M88 78 q12 -4 24 0" stroke="${dark}" stroke-width="1.2" fill="none" opacity=".7"/>`;
    // beards
    const bc = p.hair === '#ebe6dc' || p.beard === 'short-white' ? '#ebe6dc' : p.beard === 'long-dark' ? p.hair : (p.hair || INK);
    if (p.beard === 'long' || p.beard === 'long-dark') s += `<path d="M${100 - rx + 2} 110 C${100 - rx + 4} 158 88 186 100 192 C112 186 ${100 + rx - 4} 158 ${100 + rx - 2} 110 C${100 + rx - 8} 134 114 140 100 140 C86 140 ${100 - rx + 8} 134 ${100 - rx + 2} 110Z" fill="${bc}"/><path d="M84 126 Q100 118 116 126" stroke="${bc}" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M92 129 Q100 133 108 129" stroke="#7a1f1f" stroke-width="1.8" fill="none"/>`;
    if (p.beard === 'short' || p.beard === 'short-white') s += `<path d="M${100 - rx + 3} 112 C${100 - rx + 6} 140 88 150 100 152 C112 150 ${100 + rx - 6} 140 ${100 + rx - 3} 112 C${100 + rx - 8} 132 114 138 100 138 C86 138 ${100 - rx + 8} 132 ${100 - rx + 3} 112Z" fill="${bc}"/><path d="M84 125 Q100 118 116 125" stroke="${bc}" stroke-width="5" fill="none" stroke-linecap="round"/>`;
    if (p.beard === 'mustache') s += `<path d="M84 126 Q92 120 100 124 Q108 120 116 126 Q120 130 124 124" stroke="${INK}" stroke-width="4" fill="none" stroke-linecap="round"/>`;
    if (p.beard === 'pointed') s += `<path d="M90 136 L100 160 L110 136Z" fill="${INK}"/><path d="M86 125 Q100 119 114 125" stroke="${INK}" stroke-width="3" fill="none"/>`;
    if (p.extra.includes('fangs')) s += `<path d="M92 130 l2 6 2 -6M104 130 l2 6 2 -6" fill="#fff"/>`;
    // tilak
    const tl = { namam: `<path d="M95 70 L100 88 L105 70" stroke="#fff" stroke-width="2.6" fill="none"/><path d="M100 73 V87" stroke="#d32f2f" stroke-width="2.4"/>`, tripundra: `<path d="M86 72h28M86 77h28M86 82h28" stroke="#f4efe4" stroke-width="2.2"/><circle cx="100" cy="77" r="2.6" fill="#d32f2f"/>`, bindi: `<circle cx="100" cy="82" r="3.4" fill="#d32f2f"/>`, dot: `<circle cx="100" cy="80" r="2.6" fill="#d32f2f"/>`, gem: `<path d="M100 72 l5 7 -5 7 -5 -7z" fill="#7fe0ff" stroke="#e9f6ff" stroke-width="1.2"/>` }[p.tilak] || '';
    s += tl;
    if (p.extra.includes('nath')) s += `<circle cx="108" cy="119" r="5.5" fill="none" stroke="${GOLD}" stroke-width="1.8"/>`;
    if (p.extra.includes('moon')) s += `<path d="M112 52 a10 10 0 1 0 6 16 a8 8 0 1 1 -6 -16z" fill="#f6efd9"/>`;
    return s;
  }
  function monkey(p) {
    const skin = p.skin, dark = shade(skin, -.25), muz = p.muzzle || shade(skin, .45);
    return `<path d="M89 128 L89 158 Q100 165 111 158 L111 128Z" fill="${dark}"/><circle cx="62" cy="98" r="14" fill="${skin}" stroke="${dark}" stroke-width="2"/><circle cx="138" cy="98" r="14" fill="${skin}" stroke="${dark}" stroke-width="2"/><circle cx="62" cy="98" r="7" fill="${muz}"/><circle cx="138" cy="98" r="7" fill="${muz}"/>
      <ellipse cx="100" cy="98" rx="34" ry="38" fill="${skin}"/><path d="M68 88 C70 64 86 56 100 56 C114 56 130 64 132 88 C120 74 110 70 100 72 C90 70 80 74 68 88Z" fill="${p.hair}"/>
      <ellipse cx="100" cy="120" rx="24" ry="18" fill="${muz}"/><path d="M76 98 Q88 86 100 96 Q112 86 124 98 Q112 108 100 104 Q88 108 76 98Z" fill="${muz}" opacity=".9"/>
      <circle cx="88" cy="96" r="5.6" fill="#fbf6ea" stroke="${INK}" stroke-width="1.6"/><circle cx="88.4" cy="96" r="3" fill="${INK}"/><circle cx="112" cy="96" r="5.6" fill="#fbf6ea" stroke="${INK}" stroke-width="1.6"/><circle cx="111.6" cy="96" r="3" fill="${INK}"/>
      <path d="M78 86 Q88 80 96 86 M104 86 Q112 80 122 86" stroke="${INK}" stroke-width="2.2" fill="none"/><circle cx="96" cy="114" r="1.8" fill="${INK}"/><circle cx="104" cy="114" r="1.8" fill="${INK}"/><path d="M88 126 Q100 134 112 126" stroke="#7a1f1f" stroke-width="2.4" fill="none" stroke-linecap="round"/>
      ${p.tilak === 'namam' ? `<path d="M96 66 L100 80 L104 66" stroke="#fff" stroke-width="2.4" fill="none"/><path d="M100 68V79" stroke="#d32f2f" stroke-width="2.2"/>` : `<circle cx="100" cy="72" r="2.6" fill="#d32f2f"/>`}
      ${p.extra.includes('kundala') ? `<circle cx="62" cy="116" r="6" fill="none" stroke="${GOLD}" stroke-width="3"/><circle cx="138" cy="116" r="6" fill="none" stroke="${GOLD}" stroke-width="3"/>` : ''}`;
  }
  function bird(p) {
    return `<path d="M60 240 C64 182 84 160 100 160 C116 160 136 182 140 240Z" fill="${p.garment}"/>${[0, 1, 2, 3, 4, 5].map(i => `<path d="M${64 + i * 13} ${176 + (i % 2) * 6} q6 20 -2 36" stroke="${shade(p.garment, .2)}" stroke-width="3" fill="none"/>`).join('')}
      <path d="M78 172 C72 140 80 118 100 118 C120 118 128 140 122 172Z" fill="#efe4cf"/><ellipse cx="100" cy="96" rx="28" ry="30" fill="${p.skin}"/><path d="M76 82 C80 60 96 54 108 58 C124 62 130 76 126 90 C116 78 100 74 76 82Z" fill="${shade(p.skin, -.3)}"/>
      <circle cx="90" cy="92" r="6" fill="#ffd86a" stroke="${INK}" stroke-width="1.8"/><circle cx="90" cy="92" r="2.8" fill="${INK}"/><circle cx="114" cy="92" r="6" fill="#ffd86a" stroke="${INK}" stroke-width="1.8"/><circle cx="114" cy="92" r="2.8" fill="${INK}"/>
      <path d="M92 104 C96 100 110 100 114 106 C116 120 108 132 98 140 C100 128 98 116 92 104Z" fill="#e9c27a" stroke="#8a6a2a" stroke-width="2"/><path d="M78 100 l-6 4 M122 100 l6 4" stroke="${GOLD}" stroke-width="3"/><path d="M82 70 Q100 58 118 70" stroke="${GOLD}" stroke-width="4" fill="none"/>`;
  }
  IT.portrait = (spec, o = {}) => {
    const p = Object.assign({ extra: [], item: 'none', crown: 'none', tilak: 'none', hair: '#19120d', garment: '#c9772f', accent: GOLD, halo: '#f0c27a', skin: '#e3b27c' }, spec || {});
    const id = 'pt' + (++uid), size = o.size || 120;
    let body = '';
    const sun = p.extra.includes('sunhalo');
    body += `<defs><radialGradient id="${id}h" cx="50%" cy="40%" r="60%"><stop offset="0" stop-color="${p.halo}" stop-opacity=".95"/><stop offset="1" stop-color="${p.halo}" stop-opacity=".25"/></radialGradient><linearGradient id="${id}b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${shade(p.halo, -.55)}"/><stop offset="1" stop-color="${shade(p.halo, -.78)}"/></linearGradient></defs>`;
    body += `<rect width="200" height="240" fill="url(#${id}b)"/>`;
    if (sun) body += `<g transform="translate(100 96)" opacity=".7">${Array.from({ length: 16 }, (_, i) => `<path d="M0 -92 L6 -70 L-6 -70Z" fill="#ffd86a" transform="rotate(${i * 22.5})"/>`).join('')}</g>`;
    body += `<circle cx="100" cy="96" r="74" fill="url(#${id}h)"/><circle cx="100" cy="96" r="74" fill="none" stroke="${GOLD}" stroke-width="2" stroke-dasharray="2 5" opacity=".8"/>`;
    if (p.extra.includes('tenheads')) { // four smaller crowned heads each side, behind the main head
      for (let i = 1; i <= 4; i++) for (const d of [-1, 1]) { const x = 100 + d * (26 + i * 15), y = 104 - i * 3, sc = .5 - i * .03; body += `<g transform="translate(${x} ${y}) scale(${sc}) translate(-100 -100)" opacity="${1 - i * .1}"><ellipse cx="100" cy="100" rx="31" ry="38" fill="${shade(p.skin, -.08 * i)}"/>${crown(p)}<path d="M84 126 Q92 120 100 124 Q108 120 116 126" stroke="${INK}" stroke-width="4" fill="none"/><circle cx="86" cy="100" r="4" fill="${INK}"/><circle cx="114" cy="100" r="4" fill="${INK}"/></g>`; }
    }
    // shoulders & garment
    const broad = p.extra.includes('broad');
    if (p.face !== 'bird') {
      body += `<path d="M${broad ? 8 : 18} 240 C${broad ? 14 : 24} 180 ${broad ? 54 : 60} 155 100 155 C${broad ? 146 : 140} 155 ${broad ? 186 : 176} 180 ${broad ? 192 : 182} 240Z" fill="${p.extra.includes('kavacha') ? GOLD : p.garment}"/>`;
      if (p.extra.includes('kavacha')) body += `<path d="M40 200 Q100 186 160 200 M36 218 Q100 204 164 218 M60 178 Q100 170 140 178" stroke="${GOLD_D}" stroke-width="2.5" fill="none"/>${[70, 100, 130].map(x => `<circle cx="${x}" cy="192" r="3" fill="#e8452c"/>`).join('')}`;
      else body += `<path d="M52 170 C78 196 124 200 152 166 L162 182 C128 220 72 216 42 186Z" fill="${p.accent}" opacity=".92"/>`;
      body += `<path d="M78 160 Q100 ${p.extra.includes('necklace-big') ? 200 : 188} 122 160" stroke="${GOLD}" stroke-width="5" fill="none"/><circle cx="100" cy="${p.extra.includes('necklace-big') ? 198 : 186}" r="5" fill="#e8452c" stroke="${GOLD}" stroke-width="2"/>`;
      if (p.extra.includes('serpent')) body += `<path d="M70 168 C84 180 96 160 110 172 C122 182 130 168 134 158" stroke="#4a7a5a" stroke-width="6" fill="none" stroke-linecap="round"/><circle cx="134" cy="156" r="5" fill="#4a7a5a"/>`;
    }
    if (p.face === 'monkey') body += monkey(p) + crown(Object.assign({}, p, { crown: p.crown === 'mukut' ? 'mukut' : p.crown }));
    else if (p.face === 'bird') body += bird(p);
    else body += face(p) + crown(p);
    if (p.extra.includes('feather')) body += `<path d="M118 40 C126 18 140 8 152 4 C148 20 136 34 122 46Z" fill="#2f7d6b" stroke="#1d5446" stroke-width="1.5"/><ellipse cx="146" cy="12" rx="5" ry="6" fill="#1b4f9a" stroke="#f2b33d" stroke-width="1.5"/><circle cx="146" cy="12" r="2" fill="#2fbf9a"/>`;
    body += item(p);
    const label = o.label ? ` role="img" aria-label="${o.label.replace(/"/g, '')}"` : ' aria-hidden="true"';
    return `<svg class="portrait ${o.cls || ''}" viewBox="0 0 200 240" width="${size}" height="${Math.round(size * 1.2)}"${label}>${body}</svg>`;
  };
  /* unknown / undiscovered character */
  IT.silhouette = (o = {}) => `<svg class="portrait sil ${o.cls || ''}" viewBox="0 0 200 240" width="${o.size || 120}" height="${Math.round((o.size || 120) * 1.2)}" aria-hidden="true"><rect width="200" height="240" fill="#0c1a1b"/><circle cx="100" cy="96" r="74" fill="#13292a"/><path d="M18 240 C24 186 60 164 100 164 C140 164 176 186 182 240Z" fill="#0a1415"/><ellipse cx="100" cy="100" rx="31" ry="39" fill="#0a1415"/><text x="100" y="114" text-anchor="middle" font-size="44" fill="#2c4d4b" font-family="serif">?</text></svg>`;
})();
