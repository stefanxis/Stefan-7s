// Procedural vector icon set (SVG path data rendered with Path2D onto canvas). Replaces every emoji / unicode glyph in the UI.
// Icons are drawn white-on-transparent and applied with CSS mask so they inherit `currentColor` (gold / white).
const f = (d, rule) => (c) => c.fill(new Path2D(d), rule || 'nonzero');
const s = (d, w = 2) => (c) => { c.lineWidth = w; c.stroke(new Path2D(d)); };
const all = (...fns) => (c) => fns.forEach((fn) => fn(c));
const rot = (deg, fn) => (c) => { c.save(); c.translate(12, 12); c.rotate(deg * Math.PI / 180); c.translate(-12, -12); fn(c); c.restore(); };
const flipX = (fn) => (c) => { c.save(); c.translate(24, 0); c.scale(-1, 1); fn(c); c.restore(); };
const SWORD = all(f('M12 1l2.2 2.2V15h-4.4V3.2z'), f('M6.5 15h11v2h-11z'), f('M11 17h2v4h-2z'), f('M12 23.2a1.4 1.4 0 1 1 0-2.8a1.4 1.4 0 0 1 0 2.8z'));
const HAMMER = all(f('M5 2h14v6H5z'), f('M10.8 8h2.4v14h-2.4z'));
const STAR = 'M12 2l3 6.5 7 .9-5.2 4.8 1.4 7L12 17.6 5.8 21.2l1.4-7L2 9.4l7-.9z';
const SPARK = 'M12 1c.8 6 2.5 8.7 9 11-6.5 2.3-8.2 5-9 11-.8-6-2.5-8.7-9-11 6.5-2.3 8.2-5 9-11z';
const GEM = 'M12 2l8 10-8 10L4 12z';
const REFRESH = all(s('M5.5 14a7 7 0 1 0 1.5-7', 2.4), f('M2.5 2.5v7h7z'));
export const ICONS = {
  coin: f('M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20zM12 5a7 7 0 1 1 0 14a7 7 0 1 1 0-14zM12 8l1.4 2.9 3.2.5-2.3 2.2.5 3.2-2.8-1.5-2.8 1.5.5-3.2-2.3-2.2 3.2-.5z', 'evenodd'),
  star: f(STAR), starO: s(STAR, 1.8), spark: f(SPARK), sparkO: s(SPARK, 1.8), gem: f(GEM), gemO: s(GEM, 1.8),
  right: f('M3 10h12V5l7 7-7 7v-5H3z'), left: f('M21 10H9V5l-7 7 7 7v-5h12z'), up: f('M10 21V9H5l7-7 7 7h-5v12z'), down: f('M10 3v12H5l7 7 7-7h-5V3z'),
  check: f('M3 12.5l3-3 4 4 8-8 3 3-11 11z'), cross: f('M5 3l7 7 7-7 2 2-7 7 7 7-2 2-7-7-7 7-2-2 7-7-7-7z'),
  swords: all(rot(45, SWORD), rot(-45, SWORD)), dagger: rot(45, all(f('M12 1l2 3v12h-4V4z'), f('M8 16h8v2H8z'), f('M11 18h2v4h-2z'))),
  flag: all(f('M5 2h2v20H5z'), f('M7 3h13l-3 5 3 5H7z')),
  skull: f('M12 2C7 2 4 5.5 4 10c0 3 1.5 4.5 3 5.5V20h2v-2h2v2h2v-2h2v2h2v-4.5c1.5-1 3-2.5 3-5.5 0-4.5-3-8-8-8zM8.5 8.5a2 2 0 1 1 0 4a2 2 0 1 1 0-4zM15.5 8.5a2 2 0 1 1 0 4a2 2 0 1 1 0-4zM12 12.5l1.2 2.5h-2.4z', 'evenodd'),
  triUp: f('M12 4l9 16H3z'), triDown: f('M12 20L3 4h18z'), triLeft: f('M16 4l-10 8 10 8z'), triRight: f('M8 4l10 8-10 8z'),
  trophy: all(f('M6 2h12v6c0 3.3-2.7 6-6 6s-6-2.7-6-6z'), f('M11 14h2v4h-2z'), f('M7 19h10v3H7z'), s('M6 4H3v3c0 2 1.5 3 3 3M18 4h3v3c0 2-1.5 3-3 3', 1.8)),
  lock: f('M7 10V7a5 5 0 0 1 10 0v3h2v12H5V10zM9 10h6V7a3 3 0 0 0-6 0zM11 14h2v4h-2z', 'evenodd'),
  dot: f('M12 8a4 4 0 1 1 0 8a4 4 0 0 1 0-8z'), ring: s('M12 4a8 8 0 1 0 0 16a8 8 0 0 0 0-16z', 2.2), disc: f('M12 3a9 9 0 1 1 0 18a9 9 0 0 1 0-18z'),
  half: all(s('M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18z', 2), f('M12 3a9 9 0 0 0 0 18z')),
  target: all(s('M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18z', 2), f('M12 8a4 4 0 1 1 0 8a4 4 0 0 1 0-8z')),
  target2: all(s('M12 2.5a9.5 9.5 0 1 0 0 19a9.5 9.5 0 0 0 0-19z', 1.8), s('M12 7a5 5 0 1 0 0 10a5 5 0 0 0 0-10z', 1.8)),
  flame: f('M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-4.5 3-7 1 1 1.5 2 1.5 3 1.5-2 1.5-5 1.5-8z'),
  warn: f('M12 2l11 20H1zM11 9h2v7h-2zM11 18h2v2h-2z', 'evenodd'), refresh: REFRESH, refreshR: flipX(REFRESH),
  trash: f('M9 2h6v2h6v2H3V4h6zM5 7h14l-1 15H6zM9 10h2v9H9zM13 10h2v9h-2z', 'evenodd'),
  house: f('M12 3l10 9h-3v9h-5v-6h-4v6H5v-9H2z'), link: s('M3 12a4 4 0 0 1 4-4h5M21 12a4 4 0 0 1-4 4h-5M8 12h8', 2.4),
  crown: f('M2 18l1-11 5 5 4-8 4 8 5-5 1 11zM3 20h18v2H3z'), cloud: f('M7 19a5 5 0 0 1 0-10 6 6 0 0 1 11 1.5A4.2 4.2 0 0 1 17.5 19z'),
  gate: f('M2 4h20v3H2zM5 9h14v2H5zM6 7h2v15H6zM16 7h2v15h-2zM11 7h2v4h-2z'),
  disk: f('M3 3h15l3 3v15H3zM7 5h10v4H7zM13 6h2.500v2H13zM6 13h12v6H6zM8 15h8v1.500H8z', 'evenodd'),
  bag: f('M9 2h6l1.2 3H7.8zM6 7h12l2 14H4zM9.5 12h5v2.4h-5z', 'evenodd'),
  map: f('M2 5l6-2 8 2 6-2v16l-6 2-8-2-6 2zM7.5 5v14h1.6V5zM14.9 5.5v14h1.6v-14z', 'evenodd'),
  scroll: f('M5 2h14v20H5zM8 6h8v2H8zM8 10h8v2H8zM8 14h5v2H8z', 'evenodd'),
  book: f('M3 4c3-1 6-1 9 1 3-2 6-2 9-1v15c-3-1-6-1-9 1-3-2-6-2-9-1zM11.2 6v14h1.6V6z', 'evenodd'),
  hammers: all(rot(45, HAMMER), rot(-45, HAMMER)), hammer: rot(30, HAMMER),
  shield: f('M12 2l9 3v7c0 5-4 8.5-9 10-5-1.5-9-5-9-10V5zM12 6l5 1.7V12c0 3-2.5 5-5 6-2.5-1-5-3-5-6V7.7z', 'evenodd'),
  menu: f('M3 4h18v3H3zM3 10.5h18v3H3zM3 17h18v3H3z'), grid: f('M3 3h8v8H3zM13 3h8v8h-8zM3 13h8v8H3zM13 13h8v8h-8z'),
  pen: f('M3 21l1-5L16 4l4 4L8 20zM17.5 2.5l2-.5 2.5 2.5-.5 2z'),
  ban: all(s('M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18z', 2.2), s('M5.6 5.6l12.8 12.8', 2.2)),
  inf: s('M12 12c-2-4-4-5-6-5a5 5 0 0 0 0 10c2 0 4-1 6-5s4-5 6-5a5 5 0 0 1 0 10c-2 0-4-1-6-5', 2.2),
  gear: f('M12 2l2 3 3-1 1 3 3 1-1 3 3 2-3 2 1 3-3 1-1 3-3-1-2 3-2-3-3 1-1-3-3-1 1-3-3-2 3-2-1-3 3-1 1-3 3 1zM12 8a4 4 0 1 0 0 8a4 4 0 0 0 0-8z', 'evenodd'),
  person: f('M12 3a4.5 4.5 0 1 1 0 9a4.5 4.5 0 0 1 0-9zM3 22c0-5 4-8 9-8s9 3 9 8z'),
  chest: f('M3 8a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4v3H3zM3 12h7v2h4v-2h7v8H3z'),
  scale: all(f('M11 3h2v16h-2zM6 20h12v2H6z'), s('M4 7h16M4 7l-2 7a3 3 0 0 0 4 0zM20 7l-2 7a3 3 0 0 0 4 0z', 1.6)),
  heart: f('M12 21C4 14 2 10 2 7a5 5 0 0 1 10-1 5 5 0 0 1 10 1c0 3-2 7-10 14z'),
  bolt: f('M13 2L4 14h7l-1 8 9-12h-7z'), drop: f('M12 2c4 5 7 8.5 7 12a7 7 0 0 1-14 0c0-3.500 3-7 7-12z'),
  eye: all(s('M2 12c3-5 6-7 10-7s7 2 10 7c-3 5-6 7-10 7s-7-2-10-7z', 2), f('M12 8.5a3.500 3.500 0 1 0 0 7a3.500 3.500 0 0 0 0-7z')),
  bow: all(s('M6 3c8 3 8 15 0 18', 2.2), s('M6 12h15M17 8l4 4-4 4', 1.8)),
  staff: all(s('M6 21L17 8', 2.4), f('M18 3a4 4 0 1 1 0 8a4 4 0 0 1 0-8z')),
  // equipment-slot silhouettes (24x24, filled; evenodd for cut-outs)
  eqWeapon: rot(45, all(f('M12 1l2.2 2.2V15h-4.4V3.2z'), f('M6.5 15h11v2.2h-11z'), f('M10.8 17h2.4v4h-2.4z'), f('M12 23.4a1.6 1.6 0 1 1 0-3.2a1.6 1.6 0 0 1 0 3.2z'))),
  eqHelm: f('M12 2.5c-5 0-8 3.6-8 8.5v5c0 .8.6 1.5 1.5 1.5H8v-4h8v4h2.5c.9 0 1.5-.7 1.5-1.5v-5c0-4.900-3-8.500-8-8.500zM8 11.500h8v2H8z M10.800 3.500h2.400v3h-2.400z M6 19h12v2.500H6z', 'evenodd'),
  eqArmor: f('M8 3l-6 3.500 2.200 5L7 10v11h10V10l2.800 1.500 2.200-5L16 3c-.5 1.800-2 3-4 3s-3.500-1.200-4-3zM11 9h2v10h-2z', 'evenodd'),
  eqGloves: f('M6 9V4.500a1.500 1.500 0 0 1 3 0V8h.500V3a1.500 1.500 0 0 1 3 0v5h.500V3.500a1.500 1.500 0 0 1 3 0V9h.500V6a1.500 1.500 0 0 1 3 0v8c0 3-1.500 5-3 6v2H8v-2c-3-2-4-4-5-7l-.5-2c-.3-1.200 1-2 2-1l1.500 2z'),
  eqBoots: f('M7 2h7v9l5 2.500c2 1 3 2 3 4.500V21H4v-3c0-1 .5-1.500 1.500-1.500H7z'),
  eqBelt: f('M2 8h20v8H2zM9.500 6h5v12h-5zM11 8.500v7h2v-7z', 'evenodd'),
  eqRing: all(s('M12 8.500a6.500 6.500 0 1 0 0 13a6.500 6.500 0 0 0 0-13z', 2.600), f('M12 1.500l3 3.500-3 3.500L9 5z')),
  eqAmulet: all(s('M4 2c0 9 3 11 8 11s8-2 8-11', 1.800), f('M12 12.500l4.500 4.500-4.500 5-4.500-5z')),
  eqCape: f('M7 2h10l1.500 3L22 21H2L5.500 5zM9 5v2h6V5z', 'evenodd'),
  eqShield: f('M12 2l9 3v7c0 5-4 8.500-9 10-5-1.500-9-5-9-10V5z'),
  pause: f('M6 4h4v16H6zM14 4h4v16h-4z'), plus: f('M10 3h4v7h7v4h-7v7h-4v-7H3v-4h7z'), minus: f('M3 10h18v4H3z'),
  bell: f('M12 2a6 6 0 0 0-6 6v5l-2 3h16l-2-3V8a6 6 0 0 0-6-6zM9.500 19a2.500 2.500 0 0 0 5 0z'),
  note: all(f('M9 3l11-2v14.500a3 3 0 1 1-2-2.800V6L11 7.200V18.500a3 3 0 1 1-2-2.800z')),
  globe: all(s('M12 2.500a9.500 9.500 0 1 0 0 19a9.500 9.500 0 0 0 0-19z', 1.8), s('M2.500 12h19M12 2.500c-5 5-5 14 0 19M12 2.500c5 5 5 14 0 19', 1.5)),
};
export const GLYPH = {
  '◈': 'coin', '★': 'star', '☆': 'starO', '→': 'right', '➜': 'right', '⇠': 'left', '←': 'left', '↑': 'up', '↓': 'down', '✔': 'check', '✓': 'check', '✖': 'cross', '✕': 'cross',
  '⚔': 'swords', '🗡': 'dagger', '⚑': 'flag', '☠': 'skull', '✦': 'spark', '✧': 'sparkO', '◆': 'gem', '◇': 'gemO', '▲': 'triUp', '▼': 'triDown', '◂': 'triLeft', '▸': 'triRight', '▶': 'triRight', '◀': 'triLeft',
  '🏆': 'trophy', '🔒': 'lock', '•': 'dot', '○': 'ring', '●': 'disc', '◐': 'half', '◉': 'target', '◎': 'target2', '🔥': 'flame', '⚠': 'warn', '↺': 'refresh', '⟲': 'refresh', '⟳': 'refreshR',
  '🗑': 'trash', '⌂': 'house', '🤝': 'link', '♛': 'crown', '☁': 'cloud', '⛩': 'gate', '💾': 'disk', '🎒': 'bag', '🗺': 'map', '📜': 'scroll', '📖': 'book', '⚒': 'hammers',
  '🛡': 'shield', '☷': 'grid', '☰': 'menu', '✎': 'pen', '⛔': 'ban', '∞': 'inf',
};
// ASCII icon tokens (":lock:" ...) are what source strings use instead of literal emoji; installGlyphIcons turns them (and any stray emoji) into mask icons.
for (const n of ['dagger', 'trophy', 'lock', 'flame', 'link', 'trash', 'disk', 'bag', 'map', 'scroll', 'book', 'shield', 'ban', 'gate', 'swords', 'skull', 'warn', 'hammers', 'cloud', 'check', 'cross']) GLYPH[':' + n + ':'] = n;
/** plain-text fallback for sinks that cannot hold an icon element (title / aria-label / placeholder / <option> / canvas text): pictographs and icon tokens are dropped */
const PICT = /(?::[a-z]+:|[\u{1F000}-\u{1FAFF}\u2600-\u26FF\u2700-\u27BF\u2B50\u2B55\u231A-\u23FF]\uFE0F?)/gu;
export const stripEmoji = (t) => (typeof t === 'string' && t ? t.replace(PICT, (m) => (m[0] === ':' && !GLYPH[m] ? m : '')).replace(/\s{2,}/g, ' ').trim() : t);
const TINT = { coin: '#ffd04a', star: '#ffd04a', starO: '#ffd04a', spark: '#ffd04a', sparkO: '#ffd04a', gem: '#ffd04a', gemO: '#ffd04a', trophy: '#ffd04a', crown: '#ffd04a', check: '#ffd04a', flame: '#ffb02e', warn: '#ffd04a', lock: '#d8d2c0' };
const cache = {};
export function iconCanvas(name, size = 48, color = '#fff') {
  const cv = document.createElement('canvas'); cv.width = cv.height = size; const c = cv.getContext('2d');
  c.scale(size / 24, size / 24); c.fillStyle = color; c.strokeStyle = color; c.lineCap = 'round'; c.lineJoin = 'round';
  (ICONS[name] || ICONS.dot)(c); return cv;
}
export const iconURL = (name) => cache[name] || (cache[name] = iconCanvas(name, 48).toDataURL());
const RX = new RegExp('(' + Object.keys(GLYPH).map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')\\uFE0F?', 'u');
const RXG = new RegExp(RX.source, 'gu');
let installed = false;
export function installGlyphIcons(root) {
  if (installed || typeof document === 'undefined') return; installed = true;
  const st = document.createElement('style'); st.id = 'ds-glyph-icons';
  st.textContent = '.gi{display:inline-block;width:1.05em;height:1.05em;vertical-align:-.17em;background:currentColor;-webkit-mask:var(--gi) center/contain no-repeat;mask:var(--gi) center/contain no-repeat}\n' +
    Object.keys(ICONS).map((n) => `.gi-${n}{--gi:url(${iconURL(n)});${TINT[n] ? `color:${TINT[n]};` : ''}}`).join('\n') +
    '\n:root{' + Object.keys(ICONS).map((n) => `--ic-${n}:url(${iconURL(n)})`).join(';') + '}';
  document.head.append(st);
  const fix = (node) => {
    if (node.nodeType === 3) {
      const t = node.nodeValue; if (!t || !RX.test(t)) return;
      const frag = document.createDocumentFragment(); let last = 0; RXG.lastIndex = 0; let m;
      while ((m = RXG.exec(t))) { if (m.index > last) frag.append(t.slice(last, m.index)); const i = document.createElement('i'); i.className = 'gi gi-' + GLYPH[m[1]]; i.setAttribute('aria-hidden', 'true'); frag.append(i); last = m.index + m[0].length; }
      if (last < t.length) frag.append(t.slice(last)); node.replaceWith(frag);
    } else if (node.nodeType === 1 && node.tagName !== 'SCRIPT' && node.tagName !== 'STYLE' && node.tagName !== 'TEXTAREA' && node.tagName !== 'INPUT') { for (const c of [...node.childNodes]) fix(c); }
  };
  const mo = new MutationObserver((ms) => { for (const m of ms) { if (m.type === 'characterData') fix(m.target); else for (const n of m.addedNodes) fix(n); } });
  fix(root); mo.observe(root, { childList: true, subtree: true, characterData: true });
  document.body && fix(document.body.querySelector('#ui-layer') || root);
}
