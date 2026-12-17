// ENV agent: menu/loading backgrounds, pixel bitmap font, logo, cursor.
import { mkCanvas } from '../core/canvas.js';
import { rng } from '../core/rng.js';
import { C, mix, shade, hsl, pickRamp, lerpRamp, noise2, fbm2, hash2, bayer, Pix, SIN_HEX, SINS } from './env-color.js';

export const BG_KINDS = ['menu', 'loading', 'hell', 'heaven', 'forest', 'crypt'];

// ---- 5x7 bitmap font
const F = {
  A: '.###./#...#/#...#/#####/#...#/#...#/#...#', B: '####./#...#/#...#/####./#...#/#...#/####.', C: '.###./#...#/#..../#..../#..../#...#/.###.',
  D: '####./#...#/#...#/#...#/#...#/#...#/####.', E: '#####/#..../#..../####./#..../#..../#####', F: '#####/#..../#..../####./#..../#..../#....',
  G: '.###./#...#/#..../#.###/#...#/#...#/.###.', H: '#...#/#...#/#...#/#####/#...#/#...#/#...#', I: '.###./..#../..#../..#../..#../..#../.###.',
  J: '..###/...#./...#./...#./...#./#..#./.##..', K: '#...#/#..#./#.#../##.../#.#../#..#./#...#', L: '#..../#..../#..../#..../#..../#..../#####',
  M: '#...#/##.##/#.#.#/#.#.#/#...#/#...#/#...#', N: '#...#/##..#/#.#.#/#..##/#...#/#...#/#...#', O: '.###./#...#/#...#/#...#/#...#/#...#/.###.',
  P: '####./#...#/#...#/####./#..../#..../#....', Q: '.###./#...#/#...#/#...#/#.#.#/#..#./.##.#', R: '####./#...#/#...#/####./#.#../#..#./#...#',
  S: '.####/#..../#..../.###./....#/....#/####.', T: '#####/..#../..#../..#../..#../..#../..#..', U: '#...#/#...#/#...#/#...#/#...#/#...#/.###.',
  V: '#...#/#...#/#...#/#...#/#...#/.#.#./..#..', W: '#...#/#...#/#...#/#.#.#/#.#.#/##.##/#...#', X: '#...#/#...#/.#.#./..#../.#.#./#...#/#...#',
  Y: '#...#/#...#/.#.#./..#../..#../..#../..#..', Z: '#####/....#/...#./..#../.#.../#..../#####',
  0: '.###./#...#/#..##/#.#.#/##..#/#...#/.###.', 1: '..#../.##../..#../..#../..#../..#../.###.', 2: '.###./#...#/....#/...#./..#../.#.../#####',
  3: '#####/...#./..#../...#./....#/#...#/.###.', 4: '...#./..##./.#.#./#..#./#####/...#./...#.', 5: '#####/#..../####./....#/....#/#...#/.###.',
  6: '..##./.#.../#..../####./#...#/#...#/.###.', 7: '#####/....#/...#./..#../.#.../.#.../.#...', 8: '.###./#...#/#...#/.###./#...#/#...#/.###.',
  9: '.###./#...#/#...#/.####/....#/...#./.##..', ' ': '...../...../...../...../...../...../.....', '-': '...../...../...../#####/...../...../.....',
  '.': '...../...../...../...../...../.##../.##..', ':': '...../.##../.##../...../.##../.##../.....', '!': '..#../..#../..#../..#../..#../...../..#..',
  '?': '.###./#...#/....#/...#./..#../...../..#..', "'": '..#../..#../...../...../...../...../.....', '/': '....#/....#/...#./..#../.#.../#..../#....', '+': '...../..#../..#../#####/..#../..#../.....',
};
export function textMask(text, scale = 1, spacing = 1) {
  text = String(text).toUpperCase();
  const cw = 5 + spacing, w = Math.max(1, text.length * cw - spacing) * scale, h = 7 * scale, P = new Pix(w, h);
  for (let i = 0; i < text.length; i++) {
    const g = (F[text[i]] || F['?']).split('/');
    for (let y = 0; y < 7; y++) for (let x = 0; x < 5; x++) if (g[y][x] === '#') P.rect((i * cw + x) * scale, y * scale, scale, scale, [255, 255, 255]);
  }
  return P;
}
export const FONT_GLYPHS = Object.keys(F);

// ---- logo
export function makeLogo(text = 'DIVINE SINS', opts = {}) {
  const sc = opts.scale || 6, pad = 12 + sc;
  const m = textMask(text, sc, 1), W = m.w + pad * 2, H = m.h + pad * 2 + 18, P = new Pix(W, H);
  const ox = pad, oy = pad, solid = (x, y) => m.alpha(x - ox, y - oy) > 0;
  // crimson drop shadow + dark outline
  const out = Math.max(2, Math.round(sc / 2));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let near = false, nearS = false;
    for (let dy = -out; dy <= out && !near; dy++) for (let dx = -out; dx <= out; dx++) { if (dx * dx + dy * dy <= out * out + 1 && solid(x + dx, y + dy)) { near = true; break; } }
    if (near) { P.set(x, y, '#12060c'); continue; }
    for (let k = 1; k <= out + 3 && !nearS; k++) if (solid(x - k, y - k) || solid(x - k - 1, y - k)) nearS = true;
    if (nearS) P.set(x, y, mix('#3a0612', '#7a0c1c', 0.5));
  }
  const gold = ['#fffbd0', '#fbe488', '#f2c030', '#d89a1c', '#a8680e', '#6a3c08'];
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
    if (!m.alpha(x, y)) continue;
    const t = y / m.h; let c = lerpRamp(gold, t * 0.95);
    const up = m.alpha(x, y - sc), dn = m.alpha(x, y + sc), lf = m.alpha(x - sc, y), rt = m.alpha(x + sc, y);
    const inY = y % sc;
    if (!up && inY < Math.max(1, sc / 4)) c = shade(c, 0.45); else if (!lf && x % sc < Math.max(1, sc / 4)) c = shade(c, 0.28);
    if (!dn && inY >= sc - Math.max(1, sc / 4)) c = shade(c, -0.4); else if (!rt && x % sc >= sc - Math.max(1, sc / 4)) c = shade(c, -0.28);
    if (hash2(x, y, 7) > 0.93) c = shade(c, 0.12);
    P.set(x + ox, y + oy, c);
  }
  // sin-coloured gem dots under letters + underline ornament
  const uy = oy + m.h + 10, cx = W / 2;
  for (let x = pad; x < W - pad; x++) { const d = Math.abs(x - cx) / ((W - pad * 2) / 2); P.set(x, uy, mix('#f2c030', '#7a0c1c', d)); P.set(x, uy + 1, mix('#8a5e10', '#2a0610', d)); }
  P.poly([[cx, uy - 5], [cx + 6, uy + 1], [cx, uy + 7], [cx - 6, uy + 1]], (x, y) => pickRamp(['#5a0c18', '#a01c2c', '#d83a4c', '#ff8a96'], 0.95 - (x - cx + 6) * 0.05 - (y - uy + 5) * 0.04));
  SINS.forEach((s, i) => { const x = Math.round(cx + (i - 3) * 22 + (i < 3 ? -12 : i > 3 ? 12 : 0)); if (i !== 3) { P.set(x, uy + 1, SIN_HEX[s]); P.set(x - 1, uy + 1, shade(SIN_HEX[s], -0.3)); P.set(x + 1, uy + 1, shade(SIN_HEX[s], -0.3)); P.set(x, uy, shade(SIN_HEX[s], 0.4)); P.set(x, uy + 2, shade(SIN_HEX[s], -0.4)); } });
  return P.toCanvas();
}

// ---- cursor (24x24 gauntlet-style arrow)
export function makeCursor(kind = 'arrow') {
  const P = new Pix(24, 24);
  const rows = ['#............', '##...........', '#o#..........', '#ooo#........', '#ooooo#......', '#oooooo#.....', '#ooooooo#....', '#oooooooo#...', '#ooooooooo#..', '#oooooo#####.', '#ooo#oo#.....', '#oo#.#oo#....', '#o#..#oo#....', '##....#oo#...', '#.....#oo#...', '......##.....'];
  const pal = { '#': '#1a0a10', o: '#f0c050' };
  P.stamp(0, 0, rows, pal);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 13; x++) if (P.get(x, y)[0] === 240 && P.get(x, y)[1] === 192) { const c = shade('#f0c050', 0.35 - (x + y) * 0.03); P.set(x, y, c); }
  P.set(3, 4, '#ffffff'); P.set(2, 3, '#fff0b0');
  if (kind === 'attack') P.mapPx((c) => (c[0] > 150 ? [Math.min(255, c[0] * 0.6 + 120), c[1] * 0.35, c[2] * 0.35] : c));
  return P.toCanvas();
}

// ---- backgrounds
const BGCFG = {
  menu: { sky: ['#0a0614', '#1c0c2a', '#4a1430', '#8a2a38', '#d8603c'], orb: { x: 0.7, y: 0.32, r: 0.1, c: '#ff5a4a', glow: '#ff2a3a' }, stars: 0.9, ranges: [['#241230', 0.62, 0.2, 3], ['#180c22', 0.7, 0.16, 5], ['#0e0816', 0.8, 0.12, 8]], extra: 'castle', fog: '#6a2038', embers: '#ff8a3a' },
  loading: { sky: ['#05030a', '#0c0818', '#150c28', '#1e1236', '#2a1a48'], orb: null, stars: 0.5, ranges: [['#0e0818', 0.86, 0.05, 6]], extra: 'sigil', fog: '#2a1a48', embers: '#c89aff' },
  hell: { sky: ['#1a0406', '#3a0a0c', '#6a1410', '#b02c14', '#ff6a1c'], orb: { x: 0.3, y: 0.38, r: 0.12, c: '#ffb040', glow: '#ff5a1a' }, stars: 0, ranges: [['#3a0c10', 0.6, 0.22, 3], ['#200608', 0.72, 0.16, 5]], extra: 'lava', fog: '#8a1c10', embers: '#ffb030' },
  heaven: { sky: ['#4a6ab8', '#7a9ae0', '#b4c8f4', '#f0e4c8', '#fff4c0'], orb: { x: 0.5, y: 0.35, r: 0.13, c: '#fffbe0', glow: '#fff0a0' }, stars: 0, ranges: [['#c8d4f0', 0.7, 0.1, 3]], extra: 'clouds', fog: '#ffffff', embers: '#fff0a0' },
  forest: { sky: ['#0a1a24', '#12303a', '#1e4a48', '#3a7a58', '#8ab86a'], orb: { x: 0.25, y: 0.3, r: 0.07, c: '#e8f4c0', glow: '#a8d890' }, stars: 0.3, ranges: [['#1a3a34', 0.6, 0.18, 3], ['#0e2a24', 0.7, 0.14, 5]], extra: 'trees', fog: '#4a8a6a', embers: '#d8ff7a' },
  crypt: { sky: ['#06060e', '#0e0e1c', '#18182c', '#242440', '#34345a'], orb: { x: 0.78, y: 0.28, r: 0.08, c: '#d8e4ff', glow: '#7a8ad8' }, stars: 0.6, ranges: [['#16162a', 0.66, 0.14, 4], ['#0c0c1a', 0.76, 0.1, 6]], extra: 'tombs', fog: '#3a3a6a', embers: '#8ad8ff' },
};
export function makeBackground(kind = 'menu', w = 640, h = 360, seed = 1) {
  const cfg = BGCFG[kind] || BGCFG.menu;
  const ps = Math.max(1, Math.round(h / 270)), W = Math.ceil(w / ps), H = Math.ceil(h / ps), P = new Pix(W, H), r = rng(seed * 131 + 7), s = seed + 11;
  // sky
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const t = y / H; let c = lerpRamp(cfg.sky, Math.pow(t, 1.3) * 0.98);
    c = pickRamp([c], 0); const d = (bayer(x, y) - 0.5) * 0.04; c = shade(c, d + (fbm2(x / 40, y / 24, 3, s) - 0.5) * 0.08); P.set(x, y, c);
  }
  // stars
  if (cfg.stars) for (let i = 0; i < W * H * 0.0016 * cfg.stars * 4; i++) { const x = r.int(0, W - 1), y = r.int(0, Math.floor(H * 0.55)), b = r.range(0.4, 1); P.set(x, y, mix(P.get(x, y).slice(0, 3), '#ffffff', b)); if (r.chance(0.08)) { P.set(x + 1, y, mix('#6a6a9a', '#ffffff', b)); P.set(x, y + 1, mix('#6a6a9a', '#ffffff', b)); } }
  // orb with glow
  if (cfg.orb) {
    const o = cfg.orb, cx = o.x * W, cy = o.y * H, R = o.r * H;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const d = Math.hypot(x - cx, y - cy); if (d < R * 3.2) { const k = Math.pow(1 - d / (R * 3.2), 2.2) * 0.55; P.blend(x, y, o.glow, k); } }
    for (let y = Math.floor(cy - R); y <= cy + R; y++) for (let x = Math.floor(cx - R); x <= cx + R; x++) { const nx = (x - cx) / R, ny = (y - cy) / R; if (nx * nx + ny * ny <= 1) { const n = fbm2(x / 5, y / 5, 3, s + 4); let c = mix(o.c, shade(o.c, -0.3), Math.max(0, nx * 0.4 + ny * 0.4 + 0.2) + n * 0.25); P.set(x, y, c); } }
  }
  // mountain ranges
  cfg.ranges.forEach(([col, base, amp, fq], i) => {
    for (let x = 0; x < W; x++) { const top = (base - amp * fbm2(x / (W / fq / 2) + i * 9, i * 5, 4, s + i) + 0.05 * Math.sin(x / 40 + i)) * H; for (let y = Math.max(0, Math.floor(top)); y < H; y++) { const edge = y - top; let c = mix(col, cfg.fog, Math.max(0, 0.22 - (y / H - base) * 1.2 - i * 0.07)); if (edge < 1.5) c = shade(c, 0.1); else c = shade(c, (bayer(x, y) - 0.5) * 0.05); P.set(x, y, c); } }
  });
  // extras
  const sil = '#08040c';
  if (cfg.extra === 'castle') {
    const bx = Math.floor(W * 0.62), by = Math.floor(H * 0.74);
    const tower = (x, w2, top, c) => { P.rect(x, top, w2, by - top + 10, c); P.poly([[x - 2, top], [x + w2 / 2, top - w2 * 1.2], [x + w2 + 2, top]], c); };
    P.poly([[bx - 50, by + 14], [bx - 34, by - 4], [bx + 60, by - 4], [bx + 90, by + 14]], '#0a050e');
    tower(bx - 22, 12, by - 52, sil); tower(bx + 2, 16, by - 70, sil); tower(bx + 30, 10, by - 44, sil); P.rect(bx - 22, by - 24, 62, 26, sil); tower(bx - 40, 8, by - 30, sil);
    for (let i = 0; i < 14; i++) { const x = bx - 18 + r.int(0, 56), y = by - r.int(8, 56); if (P.get(x, y)[0] < 16) { P.set(x, y, '#ffb040'); P.set(x, y + 1, '#c86a20'); } }
    for (let x = bx - 22; x < bx + 40; x += 4) P.rect(x, by - 27, 2, 3, sil);
  } else if (cfg.extra === 'trees') {
    for (let i = 0; i < 26; i++) { const x = r.int(0, W), hh = r.int(H * 0.25, H * 0.5), base = H * 0.92, w2 = r.int(10, 22); for (let k = 0; k < 5; k++) { const yy = base - hh + k * (hh / 5.5), hw = (k + 1) * (w2 / 5); P.poly([[x, yy - 8], [x + hw, yy + hh / 5], [x - hw, yy + hh / 5]], mix('#06140f', '#0e2a20', (i % 3) / 3)); } P.rect(x - 1, base - 6, 3, 12, '#05100c'); }
  } else if (cfg.extra === 'lava') {
    for (let y = Math.floor(H * 0.78); y < H; y++) for (let x = 0; x < W; x++) { const n = fbm2(x / 18 + y * 0.01, y / 6, 4, s + 3), v = Math.sin(x / 30 + n * 6 + y * 0.2); let c = n > 0.52 ? lerpRamp(['#3a0408', '#9a1408', '#e03a0a', '#ff9a1c', '#ffe060'], (n - 0.45) * 2.2 + (v > 0.7 ? 0.1 : 0)) : '#12060a'; P.set(x, y, c); }
  } else if (cfg.extra === 'clouds') {
    for (let k = 0; k < 4; k++) for (let y = Math.floor(H * (0.5 + k * 0.1)); y < H; y++) for (let x = 0; x < W; x++) { const n = fbm2(x / 30 + k * 7, y / 8 + k * 3, 4, s + k), top = (0.55 + k * 0.1) * H + (n - 0.5) * 24; if (y > top) { const c = mix('#ffffff', '#c8d4f0', Math.min(1, (y - top) / 20 + k * 0.1)); P.set(x, y, mix(c, '#ffe8b0', (bayer(x, y) < 0.15 ? 0.3 : 0))); } }
    for (let i = 0; i < 6; i++) { const a = -0.5 + i * 0.2, x0 = W * 0.5, y0 = H * 0.35; for (let t = 0; t < H; t++) { const x = x0 + Math.sin(a) * t, y = y0 + Math.cos(a) * t; if (y < H && y > y0 && bayer(x | 0, y | 0) < 0.35) P.blend(x | 0, y | 0, '#fff4c0', 0.18); } }
  } else if (cfg.extra === 'tombs') {
    for (let i = 0; i < 18; i++) { const x = r.int(0, W), y = H - r.int(4, 30), w2 = r.int(7, 11), hh = r.int(10, 18); P.poly([[x, y], [x, y - hh + 4], [x + w2 / 2, y - hh], [x + w2, y - hh + 4], [x + w2, y]], '#07070f'); if (i % 3 === 0) { P.rect(x + w2 / 2 - 1, y - hh - 6, 2, 8, '#07070f'); P.rect(x + w2 / 2 - 3, y - hh - 3, 6, 2, '#07070f'); } }
    P.rect(0, H - 5, W, 5, '#050509');
  } else if (cfg.extra === 'sigil') {
    const cx = W / 2, cy = H / 2, R = Math.min(W, H) * 0.34, gold = '#c89a3a', dim = '#5a3a8a';
    const ring = (rad, col, step = 1, a0 = 0) => { for (let a = 0; a < 720; a += step) { const t = (a / 720) * 6.283 + a0; P.blend(cx + Math.cos(t) * rad, cy + Math.sin(t) * rad, col, 0.9); } };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const d = Math.hypot(x - cx, y - cy) / R; if (d < 1.6) P.blend(x, y, '#5a2a9a', Math.pow(1 - d / 1.6, 2) * 0.35); }
    ring(R, gold); ring(R * 0.96, dim); ring(R * 0.62, gold); ring(R * 1.12, dim, 4);
    for (let k = 0; k < 7; k++) { const a = (k / 7) * 6.283 - 1.5708, a2 = ((k + 3) / 7) * 6.283 - 1.5708; const x1 = cx + Math.cos(a) * R * 0.96, y1 = cy + Math.sin(a) * R * 0.96, x2 = cx + Math.cos(a2) * R * 0.96, y2 = cy + Math.sin(a2) * R * 0.96; P.line(x1, y1, x2, y2, gold); const sinc = SIN_HEX[SINS[k]]; P.ellipse(x1, y1, 3.5, 3.5, sinc); P.ellipse(x1, y1, 1.5, 1.5, '#ffffff'); for (let q = 0; q < 6; q++) { const t = a + (q - 3) * 0.05; P.set(cx + Math.cos(t) * R * 1.12, cy + Math.sin(t) * R * 1.12, sinc); } }
    for (let k = 0; k < 28; k++) { const t = (k / 28) * 6.283; P.line(cx + Math.cos(t) * R * 0.98, cy + Math.sin(t) * R * 0.98, cx + Math.cos(t) * R * 1.04, cy + Math.sin(t) * R * 1.04, dim); }
  }
  // fog bands
  for (let y = Math.floor(H * 0.5); y < H; y++) for (let x = 0; x < W; x++) { const n = fbm2(x / 60, y / 10 + 3, 3, s + 21); const a = Math.max(0, n - 0.42) * (0.8 - Math.abs((y / H) - 0.82) * 2) * 0.9; if (a > 0.02 && bayer(x, y) < a * 2.2) P.blend(x, y, cfg.fog, Math.min(0.5, a)); }
  // embers
  for (let i = 0; i < 70; i++) { const x = r.int(0, W - 1), y = r.int(0, H - 1); P.set(x, y, cfg.embers); if (r.chance(0.3)) P.set(x, y + 1, mix(cfg.embers, '#000000', 0.5)); }
  // vignette
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const d = Math.hypot((x / W - 0.5) * 1.25, (y / H - 0.5) * 1.1); const k = Math.max(0, d - 0.45) * 1.25; if (k > 0) P.blend(x, y, '#000000', Math.min(0.7, k) * (0.85 + (bayer(x, y) - 0.5) * 0.3)); }
  const small = P.toCanvas();
  if (ps === 1) return small;
  const out = mkCanvas(W * ps, H * ps), ctx = out.getContext('2d'); ctx.imageSmoothingEnabled = false; ctx.drawImage(small, 0, 0, W * ps, H * ps); return out;
}
