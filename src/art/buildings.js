// Town buildings & street furniture drawn by code (top-down 3/4 view, 16px tiles).
// Every building is a prop sprite: front facade + tiled roof above it, anchored at the bottom centre of its footprint.
// Footprint (tw x th tiles) is chosen by the town planner (game/townplan.js); sprite width = tw*16 + 8 (eaves), height = th*16 + 8 + headroom.
import { mkCanvas } from '../core/canvas.js';
import { rng } from '../core/rng.js';
import { mix, shade, ramp, pickRamp, hash2, pnoise, bayer, Pix } from './env-color.js';

const WOOD = ['#241408', '#42291a', '#62402a', '#845a3a', '#a87c52'];
const IRON = ['#14141c', '#2a2a36', '#44445a', '#6a6a84', '#9a9ab8'];
const GOLD = ['#5a3a08', '#8a5e10', '#c28c1a', '#f0c030', '#fff0a0'];
const ROOF_O = ['#5a1c10', '#8a3018', '#b84a1c', '#da6a28', '#f4924a'];
const ROOF_S = ['#1a1c2a', '#2c3048', '#42486a', '#5c6690', '#8490b8'];
const ROOF_T = ['#0e3a3a', '#16585a', '#228078', '#38a894', '#78d8c0'];
const ROOF_R = ['#4a1018', '#781a24', '#a22a34', '#c84a4a', '#e88078'];
const ROOF_G = ['#2a2418', '#463c28', '#66583a', '#887650', '#b09c6c'];
const PLASTER = ramp('#e2d2a6', 5), CREAM = ramp('#f0e6c8', 5), PINK = ramp('#e4b8a8', 5), STONEW = ramp('#a09c92', 5), SAND = ramp('#d8b878', 5);
const DARKW = ramp('#5a4634', 5), BRICK = ramp('#a05a42', 5), GREYBLUE = ramp('#8a96aa', 5);
export const ROOFS = { orange: ROOF_O, slate: ROOF_S, teal: ROOF_T, red: ROOF_R, grey: ROOF_G };
const AWN = [['#c8283a', '#f4ecd8'], ['#2a5ac0', '#f4ecd8'], ['#2a9a4a', '#f4e8a8'], ['#8a3ab0', '#f4ecd8'], ['#e08a1c', '#f4ecd8'], ['#18a0a8', '#f4ecd8']];

// ---------------------------------------------------------------- 9x8 sign pictograms ('a' main, 'b' light)
const ICONS = {
  anvil: ['.aaaaaaa.', 'aabbbaaaa', '.aaaaaaa.', '..aaaaa..', '...aaa...', '...aaa...', '..aaaaa..', '.aaaaaaa.'],
  flask: ['...aaa...', '...aba...', '...aba...', '..abbba..', '.abbbbba.', '.abbbbba.', '.aaaaaaa.', '..aaaaa..'],
  mask: ['..aaaaa..', '.aaaaaaa.', 'a..aaa..a', 'a.baaab.a', 'aaaaaaaaa', '.aa.a.aa.', '..aaaaa..', '...a.a...'],
  shield: ['aaaaaaaaa', 'abbbabbba', 'abbbabbba', 'aaaaaaaaa', '.abbabba.', '..abbba..', '...aba...', '....a....'],
  swords: ['b.......b', '.b.....b.', '..b...b..', '...b.b...', '....a....', '...a.a...', '..a...a..', '.a.....a.'],
  coin: ['..aaaaa..', '.abbbbba.', 'abbaabbba', 'abbbaabba', 'abbbbaaba', 'abbaabbba', '.abbbbba.', '..aaaaa..'],
  scroll: ['.aaaaaaa.', 'abbbbbbba', '.abaaabb.', '.abbbbba.', '.abaaabb.', '.abbbbba.', 'abbbbbbba', '.aaaaaaa.'],
  crate: ['aaaaaaaaa', 'abbbabbba', 'abbbabbba', 'aaaaaaaaa', 'abbbabbba', 'abbbabbba', 'abbbabbba', 'aaaaaaaaa'],
  cross: ['....a....', '....a....', '..aaaaa..', '....a....', '....a....', '....a....', '....a....', '....a....'],
  scissors: ['a.......a', 'aa.....aa', '.aa...aa.', '..aa.aa..', '...aaa...', '..aa.aa..', '.aaa.aaa.', '.a.a.a.a.'],
  mug: ['.aaaaaaa.', 'abbbbbbaa', 'abbbbbbaa', 'abbbbbba.a', 'abbbbbba.a', 'abbbbbbaa', '.abbbbba.', '..aaaaa..'],
  book: ['.aaaaaaaa', 'abbbabbba', 'abbbabbba', 'abbbabbba', 'abbbabbba', 'abbbabbba', 'aaaaaaaaa', '.aaaaaaa.'],
  arch: ['.aaaaaaa.', 'aabbbbbaa', 'ab.....ba', 'ab.....ba', 'ab.....ba', 'ab.....ba', 'ab.....ba', 'aaa...aaa'],
  portal: ['..aaaaa..', '.abbbbba.', 'abb...bba', 'ab.....ba', 'ab.....ba', 'abb...bba', '.abbbbba.', '..aaaaa..'],
};
function sign(P, cx, y, icon, a = '#f6e6b0', b = '#ffffff', plaque = '#3a2414') {
  const x = Math.round(cx) - 8;
  P.rect(x, y, 17, 13, plaque); P.hline(x, y, 17, '#c8962a'); P.hline(x, y + 12, 17, '#7a5412'); P.vline(x, y, 13, '#c8962a'); P.vline(x + 16, y, 13, '#7a5412');
  P.set(x + 1, y + 1, '#fff0a0'); P.set(x + 15, y + 1, '#c8962a'); P.set(x + 1, y + 11, '#a87818'); P.set(x + 15, y + 11, '#7a5412');
  const rows = ICONS[icon]; if (!rows) return;
  for (let j = 0; j < rows.length; j++) for (let i = 0; i < rows[j].length; i++) { const ch = rows[j][i]; if (ch === 'a') P.set(x + 4 + i, y + 2 + j, a); else if (ch === 'b') P.set(x + 4 + i, y + 2 + j, b); }
}

// ---------------------------------------------------------------- surfaces
function plaster(P, x, y, w, h, rp, s, beams = false, dark = false) {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    let l = 0.64 + (pnoise((x + i) / 40, (y + j) / 40, 8, s) - 0.5) * 0.28 + (bayer(x + i, y + j) - 0.5) * 0.08 - (i / w) * 0.1 - (j / h) * 0.08;
    if (dark) l -= 0.1; P.set(x + i, y + j, pickRamp(rp, l));
  }
  P.vline(x, y, h, rp[4]);
  if (beams) {
    P.hline(x, y + (h * 0.45 | 0), w, WOOD[2]); P.hline(x, y + (h * 0.45 | 0) + 1, w, WOOD[1]); P.hline(x, y, w, WOOD[2]);
    for (const bx of [x + 1, x + w - 3, x + (w >> 1) - 1]) { P.rect(bx, y, 2, h, (i) => (i ? WOOD[1] : WOOD[3])); }
    P.line(x + 3, y + (h * 0.45 | 0), x + 9, y + 1, WOOD[2]); P.line(x + w - 4, y + (h * 0.45 | 0), x + w - 10, y + 1, WOOD[2]);
  }
}
function stoneWall(P, x, y, w, h, rp, s) {
  for (let j = 0; j < h; j++) {
    const row = (j / 5) | 0, off = (row & 1) * 5;
    for (let i = 0; i < w; i++) {
      const bi = ((i + off) / 10) | 0, mortar = (j % 5 === 4) || ((i + off) % 10 === 9);
      const l = mortar ? 0.14 : 0.52 + hash2(bi, row, s) * 0.3 + (j % 5 === 0 ? 0.1 : 0) - (i / w) * 0.1 + (bayer(x + i, y + j) - 0.5) * 0.06;
      P.set(x + i, y + j, pickRamp(rp, l));
    }
  }
  P.vline(x, y, h, rp[4]);
}
function planks(P, x, y, w, h, rp, s) {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const k = (i / 4) | 0, edge = i % 4 === 3;
    let l = 0.5 + hash2(k, 0, s) * 0.26 + (i % 4 === 0 ? 0.1 : 0) - (edge ? 0.32 : 0) - (j / h) * 0.1 + (pnoise((x + i) / 6, (y + j) / 30, 8, s) - 0.5) * 0.12;
    P.set(x + i, y + j, pickRamp(rp, l));
  }
  P.vline(x, y, h, rp[4]);
}
function brickWall(P, x, y, w, h, rp, s) {
  for (let j = 0; j < h; j++) { const row = (j / 4) | 0, off = (row & 1) * 3; for (let i = 0; i < w; i++) {
    const mortar = (j % 4 === 3) || ((i + off) % 7 === 6); const l = mortar ? 0.2 : 0.55 + hash2(((i + off) / 7) | 0, row, s) * 0.28 - (i / w) * 0.1;
    P.set(x + i, y + j, pickRamp(rp, l)); } }
  P.vline(x, y, h, rp[4]);
}
const WALLS = { plaster: (P, x, y, w, h, c, s) => plaster(P, x, y, w, h, c, s, true), cream: (P, x, y, w, h, c, s) => plaster(P, x, y, w, h, c, s, false), stone: stoneWall, wood: planks, brick: brickWall };

function roof(P, x0, x1, yTop, yBot, inset, rp, s, style = 'tile') {
  const h = yBot - yTop;
  for (let y = yTop; y < yBot; y++) {
    const t = (y - yTop) / h, xl = Math.round(x0 + inset * (1 - t)), xr = Math.round(x1 - inset * (1 - t)), rr = ((y - yTop) / 3) | 0, j = (y - yTop) % 3, off = (rr & 1) * 2;
    for (let x = xl; x < xr; x++) {
      const ti = ((x + off) / 4) | 0, gap = (x + off) % 4 === 3;
      let l = 0.56 + hash2(ti, rr, s) * 0.22 - t * 0.12 - ((x - x0) / (x1 - x0)) * 0.14 + (bayer(x, y) - 0.5) * 0.05;
      if (style === 'slab') l = 0.5 + hash2((x / 6) | 0, rr, s) * 0.16 - ((x - x0) / (x1 - x0)) * 0.1;
      let c = pickRamp(rp, l); if (gap) c = rp[1]; else if (j === 2) c = rp[1]; else if (j === 0 && hash2(ti, rr, s + 9) > 0.3) c = rp[Math.min(4, 2 + ((l * 5) | 0 > 2 ? 2 : 1))];
      P.set(x, y, c);
    }
    P.set(xl, y, rp[0]); P.set(xr - 1, y, rp[0]);
  }
  P.hline(Math.round(x0 + inset), yTop, Math.round(x1 - x0 - inset * 2), rp[4]); P.hline(Math.round(x0 + inset), yTop + 1, Math.round(x1 - x0 - inset * 2), rp[3]);
  P.hline(x0, yBot - 1, x1 - x0, rp[0]);
  // eave shadow on the wall below
}
function eaveShadow(P, x0, x1, y) { for (let i = x0 + 1; i < x1 - 1; i++) { P.blend(i, y, [10, 6, 20], 0.5); P.blend(i, y + 1, [10, 6, 20], 0.25); } }

function windowW(P, x, y, w, h, o = {}) {
  const lit = o.lit ?? 0.3, glass = o.glass || '#3a5a82';
  P.rect(x - 1, y - 1, w + 2, h + 2, o.frame || WOOD[1]);
  const warm = hash2(x, y, 11) < lit, gr = ramp(warm ? '#e8b440' : glass, 5);
  P.rect(x, y, w, h, (i, j) => pickRamp(gr, (warm ? 0.8 : 0.66) - j / h * 0.3 - i / w * 0.1));
  P.vline(x + (w >> 1), y, h, o.frame || WOOD[1]); P.hline(x, y + (h >> 1), w, o.frame || WOOD[1]);
  P.set(x + 1, y + 1, warm ? '#fff6c0' : '#d8ecff'); P.hline(x - 2, y + h + 1, w + 4, o.sill || '#b8b0a0');
  if (o.shut) { P.rect(x - 3, y - 1, 2, h + 2, o.shut); P.rect(x + w + 1, y - 1, 2, h + 2, o.shut); }
  if (o.flowers) { P.hline(x - 1, y + h + 2, w + 2, WOOD[2]); for (let i = 0; i < w; i += 2) { P.set(x + i, y + h + 1, '#2e7a3a'); P.set(x + i, y + h, i % 4 ? '#e8486a' : '#f4d438'); } }
}
function doorW(P, cx, bot, w, h, o = {}) {
  const x = cx - (w >> 1), y = bot - h; const wr = o.wood || WOOD;
  P.rect(x - 2, y - 2, w + 4, h + 2, o.frame || '#8a8478'); P.rect(x - 2, y - 2, w + 4, 1, '#c8c2b0');
  P.rect(x, y, w, h, (i, j) => { if (o.arch && j < 3 && (i < 2 - j || i >= w - 2 + j)) return o.frame || '#8a8478'; if (o.glow) return pickRamp(['#a02a08', '#e04a0c', '#ff8c1a', '#ffd040', '#fff6b0'], 0.7 - j / h * 0.3 - Math.abs(i - w / 2) / w * 0.5); return pickRamp(wr, 0.52 + (i % 4 === 0 ? 0.12 : 0) - (i % 4 === 3 ? 0.2 : 0) - j / h * 0.2); });
  if (!o.glow) { if (o.double) P.vline(cx, y, h, wr[0]); P.rect(x + 1, y + (h * 0.5 | 0), w - 2, 1, wr[1]); P.set(x + w - 3, y + (h * 0.55 | 0), '#f0c030'); if (o.double) P.set(x + 2, y + (h * 0.55 | 0), '#f0c030'); }
  P.rect(x - 3, bot - 1, w + 6, 2, '#b4ae9c'); P.hline(x - 3, bot - 1, w + 6, '#dcd6c4');
}
function awning(P, x, y, w, c, drop = 7) {
  const n = Math.ceil(w / 5);
  for (let i = 0; i < n; i++) {
    const rp = ramp(i % 2 ? c[1] : c[0], 5), x0 = x + i * 5;
    for (let j = 0; j < drop; j++) for (let k = 0; k < 5; k++) { if (x0 + k >= x + w) continue; const scallop = j >= drop - 2 && ((k === 0 || k === 4) ? j >= drop - 1 : false); if (scallop) continue; P.set(x0 + k, y + j, pickRamp(rp, 0.78 - j / drop * 0.3 - (x0 + k - x) / w * 0.18)); }
  }
  P.hline(x, y, w, shade(c[0], -0.4));
  for (let i = x + 1; i < x + w - 1; i++) P.blend(i, y + drop, [10, 6, 20], 0.35);
}
function banner(P, cx, y, h, c) { const rp = ramp(c, 5); P.rect(cx - 3, y, 7, h, (i, j) => pickRamp(rp, 0.8 - i * 0.07)); for (let i = 0; i < 7; i++) if (i % 2 === 0) P.set(cx - 3 + i, y + h, rp[1]); P.hline(cx - 4, y - 1, 9, WOOD[3]); P.rect(cx - 1, y + 3, 3, 3, '#f0c030'); }
function lantern(P, x, y) { P.vline(x, y - 3, 3, IRON[3]); P.rect(x - 1, y, 3, 4, '#f6c858'); P.set(x, y + 1, '#fff6c0'); P.hline(x - 1, y - 1, 3, IRON[2]); P.hline(x - 1, y + 4, 3, IRON[2]); }
function chimneyStack(P, x, yTop, yBot, rp = ramp('#8a8490', 5)) { P.rect(x, yTop, 7, yBot - yTop, (i, j) => pickRamp(rp, 0.7 - i * 0.1 + (j % 4 === 3 ? -0.22 : 0))); P.hline(x - 1, yTop, 9, rp[4]); P.hline(x - 1, yTop + 1, 9, rp[2]); P.rect(x + 2, yTop - 1, 3, 1, '#14101a'); }
function smoke(P, cx, y0, f, col = '#c8c8d4', n = 4) {
  for (let k = 0; k < n; k++) {
    const t = ((k + f / 4) % n) / n, yy = y0 - t * 18, rr = 1.5 + t * 3, a = 0.8 * (1 - t), xx = cx + Math.sin(t * 5 + k) * 2.4 + t * 3;
    for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const d = Math.hypot(x, y) / rr; if (d <= 1) P.blend(xx + x, yy + y, col, a * (1 - d * 0.4)); }
  }
}
function dormer(P, cx, bot, s, rp = ROOF_O) {
  P.rect(cx - 5, bot - 9, 11, 9, (i, j) => pickRamp(PLASTER, 0.62 - i * 0.02)); windowW(P, cx - 2, bot - 7, 5, 5, { lit: 0.4 });
  P.poly([[cx - 7, bot - 8], [cx, bot - 17], [cx + 8, bot - 8]], (x, y) => pickRamp(rp, 0.7 - (x - cx + 7) / 40 - (y - bot + 17) / 30)); P.line(cx - 7, bot - 8, cx, bot - 17, rp[0]); P.line(cx + 7, bot - 8, cx, bot - 17, rp[0]);
}

// ---------------------------------------------------------------- generic front-facing building
// spec: {tw,th,wall,wallC,roof,roofC?,chimney,top(headroom),door:{w,h,arch,double,glow},windows,sign,awning,dormers,banners,steeple,smoke,...}
function generic(P, r, s, f, sp) {
  const W = P.w, H = P.h, tw = sp.tw, th = sp.th, top = sp.top || 0;
  const fh = 30 + (th >= 4 ? 4 : 0) + (th >= 5 ? 6 : 0), botY = H - 2, facTop = botY - fh + 1, roofTop = top + 2, roofBot = facTop + 2;
  const x0 = 4, x1 = W - 4, wr = sp.wallR || WALLS_C[sp.wall] || PLASTER, rp = sp.roofR || ROOFS[sp.roof] || ROOF_O;
  // chimney first (the roof covers its foot)
  if (sp.chimney) { const cxp = x1 - 14; chimneyStack(P, cxp, roofTop - 1, roofTop + 24, sp.chimneyR); if (sp.smoke) smoke(P, cxp + 3, roofTop - 3, f, sp.smoke); }
  // facade
  (WALLS[sp.wall] || WALLS.plaster)(P, x0, facTop, x1 - x0, fh, wr, s);
  if (sp.plinth) { P.rect(x0, botY - 3, x1 - x0, 4, (i, j) => pickRamp(STONEW, 0.5 + (i % 9 < 1 ? -0.2 : 0) - j * 0.05)); }
  P.hline(x0, botY, x1 - x0, wr[0]);
  // roof
  roof(P, x0 - 3, x1 + 3, roofTop + (sp.steeple ? 8 : 0), roofBot, sp.inset ?? 8, rp, s, sp.roofStyle);
  eaveShadow(P, x0, x1, roofBot);
  if (sp.steeple) steeple(P, W >> 1, top - 6, roofBot, sp);
  if (sp.dormers) for (const dx of sp.dormers) dormer(P, dx < 0 ? W + dx : dx, roofBot - 4, s, rp);
  // door
  const dw = sp.door?.w || 10, dh = sp.door?.h || 19, cx = W >> 1;
  doorW(P, cx, botY - 1, dw, dh, { arch: sp.door?.arch, double: sp.door?.double, glow: sp.door?.glow, frame: sp.doorFrame });
  // windows
  const nWin = sp.windows ?? Math.max(0, ((x1 - x0 - dw - 16) / 22 | 0) * 2);
  const slots = []; for (let i = 0; i < nWin / 2; i++) { const off = 12 + dw / 2 + i * 21; slots.push(cx - off - 4, cx + off - 4); }
  slots.forEach((wx, i) => windowW(P, wx, botY - 21, 8, 9, { lit: 0.4, shut: sp.shut, flowers: sp.flowers && i % 3 === 0, glass: sp.glass }));
  if (sp.awning) awning(P, x0 + 4, facTop + 1, x1 - x0 - 8, sp.awning, 6);
  if (sp.banners) sp.banners.forEach(([bx, c]) => banner(P, bx < 0 ? W + bx : bx, facTop + 4, 16, c));
  if (sp.sign) sign(P, cx, sp.signY ?? (botY - dh - 17), sp.sign);
  if (sp.lanterns) { lantern(P, cx - dw / 2 - 6, botY - dh + 2); lantern(P, cx + dw / 2 + 6, botY - dh + 2); }
  if (sp.extra) sp.extra(P, r, s, f, { W, H, botY, facTop, roofTop, roofBot, x0, x1, cx, fh });
  P.outline(); P.shadow(W / 2, botY + 1, W / 2 - 1, 2, 0.35);
}
const WALLS_C = { plaster: PLASTER, cream: CREAM, stone: STONEW, wood: DARKW, brick: BRICK };
function steeple(P, cx, y, bot, sp) {
  const w = 24, bodyTop = y + 22;
  P.rect(cx - w / 2, bodyTop, w, bot - bodyTop - 2, (i, j) => pickRamp(STONEW, 0.74 - i * 0.015 - (j % 6 === 5 ? 0.22 : 0) + (i % 12 === 11 ? -0.12 : 0)));
  P.vline(cx - w / 2, bodyTop, bot - bodyTop - 2, STONEW[4]); P.hline(cx - w / 2 - 1, bodyTop, w + 2, STONEW[4]); P.hline(cx - w / 2 - 1, bodyTop + 1, w + 2, STONEW[2]);
  P.rect(cx - 5, bodyTop + 5, 10, 14, '#15121c'); P.rect(cx - 4, bodyTop + 6, 8, 12, '#2a2434'); P.ellipse(cx, bodyTop + 14, 2.6, 3, '#e0b030'); P.vline(cx, bodyTop + 10, 3, '#a07818');
  P.poly([[cx - w / 2 - 2, bodyTop], [cx, y - 4], [cx + w / 2 + 2, bodyTop]], (x, yy) => pickRamp(ROOF_S, 0.75 - (x - cx + 14) / 40 - (yy - y) / 50)); P.line(cx - w / 2 - 2, bodyTop, cx, y - 4, ROOF_S[0]); P.line(cx + w / 2 + 2, bodyTop, cx, y - 4, ROOF_S[0]);
  P.vline(cx, y - 12, 9, GOLD[3]); P.hline(cx - 3, y - 9, 7, GOLD[3]); P.set(cx, y - 12, GOLD[4]);
}

// ---------------------------------------------------------------- special buildings
function towerDome(P, r, s, f, sp) {
  const W = P.w, H = P.h, cx = W >> 1, botY = H - 2, bw = 36;
  for (let y = 24; y <= botY; y++) for (let x = cx - bw / 2; x < cx + bw / 2; x++) { const n = (x - (cx - bw / 2) + 0.5) / bw, row = (y / 5) | 0, off = (row & 1) * 4; const mortar = (y % 5 === 4) || ((x + off) % 8 === 7); P.set(x, y, pickRamp(STONEW, mortar ? 0.14 : (0.88 - n * 0.7 + hash2(((x + off) / 8) | 0, row, s) * 0.16))); }
  for (const [wx, wy] of [[cx - 3, 38], [cx - 3, 54]]) { P.rect(wx, wy, 6, 9, '#14101c'); P.rect(wx + 1, wy + 1, 4, 7, '#3a5a82'); P.set(wx + 1, wy + 1, '#d8ecff'); P.hline(wx - 1, wy - 1, 8, '#c8c2b0'); }
  P.rect(cx - 12, 22, 24, 3, STONEW[4]); P.hline(cx - 12, 25, 24, STONEW[1]);
  // dome
  P.ellipse(cx, 24, 20, 19, (nx, ny, x, y) => (ny > 0.05 ? null : pickRamp(ROOF_T, 0.62 - nx * 0.4 - ny * 0.25 + (((y + (x >> 1)) % 5 === 0) ? -0.16 : 0) + (bayer(x, y) - 0.5) * 0.06)));
  for (let k = -2; k <= 2; k++) P.line(cx + k * 4, 24, cx + k * 2, 8 + Math.abs(k) * 2, ROOF_T[0]);
  P.vline(cx, 2, 6, GOLD[3]); P.set(cx, 2, GOLD[4]); P.ellipse(cx, 7, 2, 2, GOLD[3]);
  doorW(P, cx, botY - 1, 9, 16, { arch: true });
  P.outline(); P.shadow(cx, botY + 1, bw / 2, 2, 0.35);
}
function stallB(P, r, s, f, sp) {
  const W = P.w, H = P.h, c = AWN[(s >> 3) % AWN.length], botY = H - 2;
  // table
  P.rect(5, botY - 12, W - 10, 5, (i, j) => pickRamp(WOOD, 0.8 - j * 0.12 - i / W * 0.1)); P.hline(5, botY - 12, W - 10, WOOD[4]);
  P.rect(5, botY - 7, W - 10, 7, (i, j) => pickRamp(WOOD, 0.45 + (i % 5 === 0 ? 0.1 : 0) - j * 0.04)); P.rect(4, botY - 28, 3, 28, (i) => pickRamp(WOOD, 0.7 - i * 0.2)); P.rect(W - 7, botY - 28, 3, 28, (i) => pickRamp(WOOD, 0.55 - i * 0.2));
  // goods
  const goods = [['#e8304a', '#f6c030', '#58b848'], ['#f6c030', '#e87a2a', '#c85aa8'], ['#58b848', '#e8304a', '#d8c8a0'], ['#a8c8f0', '#f0d8a8', '#e87a2a']][(s >> 5) & 3];
  for (let i = 0; i < Math.floor((W - 16) / 6); i++) P.sphere(11 + i * 6, botY - 14, 2.6, 2.6, ramp(goods[i % 3], 5), {});
  // awning
  awning(P, 1, 3, W - 2, c, 11);
  for (let i = 0; i < W - 2; i += 5) P.set(1 + i + 2, 14, c[i % 10 ? 1 : 0]);
  P.outline(); P.shadow(W / 2, botY + 1, W / 2 - 2, 2, 0.35);
}
function questBoard(P, r, s) {
  const W = P.w, H = P.h, botY = H - 2;
  P.rect(4, 8, 4, botY - 8, (i) => pickRamp(WOOD, 0.75 - i * 0.2)); P.rect(W - 8, 8, 4, botY - 8, (i) => pickRamp(WOOD, 0.6 - i * 0.2));
  P.rect(4, 8, W - 8, 24, (i, j) => pickRamp(WOOD, 0.5 + hash2(i >> 2, 0, s) * 0.2 - j * 0.01)); P.rect(7, 11, W - 14, 18, (i, j) => pickRamp(ramp('#c8a870', 5), 0.55 + hash2(i >> 3, j >> 3, s) * 0.2));
  const cs = ['#f4ecd8', '#e8d8a8', '#f0e0c8', '#dcd0b0'];
  for (let k = 0; k < 6; k++) { const px = 9 + (k % 3) * 11 + (k * 3 % 4), py = 12 + (k / 3 | 0) * 8; P.rect(px, py, 8, 7, cs[k % 4]); P.hline(px, py, 8, '#fff'); P.hline(px + 1, py + 2, 5, '#7a6a4a'); P.hline(px + 1, py + 4, 4, '#7a6a4a'); P.set(px + 3, py - 1, '#c8282a'); }
  P.poly([[1, 9], [W / 2, 0], [W - 1, 9]], (x, y) => pickRamp(ROOF_O, 0.7 - x / W * 0.4)); P.hline(1, 9, W - 2, ROOF_O[0]);
  P.outline(); P.shadow(W / 2, botY + 1, W / 2 - 2, 2, 0.35);
}
// monumental arch over a road. open = opening in tiles, iron: wrought-iron gate with scrollwork, else stone arch
function archGate(P, r, s, f, sp) {
  const W = P.w, H = P.h, cx = W >> 1, botY = H - 2, pw = 22, op = sp.open * 16, top = 4;
  const pil = (x) => { P.rect(x, top + 12, pw, botY - top - 11, (i, j) => pickRamp(STONEW, 0.74 - i / pw * 0.5 + (j % 7 === 6 ? -0.2 : 0) + (i % 11 === 10 ? -0.1 : 0) + hash2(i >> 2, j >> 2, s) * 0.08)); P.rect(x - 2, top + 8, pw + 4, 5, (i) => pickRamp(STONEW, 0.8 - i / (pw + 4) * 0.4)); P.rect(x - 2, botY - 4, pw + 4, 5, (i) => pickRamp(STONEW, 0.65 - i / (pw + 4) * 0.3)); P.rect(x + 6, top + 2, 10, 7, (i) => pickRamp(STONEW, 0.8 - i * 0.04)); P.poly([[x + 4, top + 3], [x + 11, top - 3], [x + 18, top + 3]], ROOF_S[3]); };
  const lx = cx - op / 2 - pw, rx = cx + op / 2;
  pil(lx); pil(rx);
  if (!sp.iron) {
    P.rect(lx + pw - 2, top + 8, op + 4, 14, (i, j) => pickRamp(STONEW, 0.78 - (j / 14) * 0.45 + ((i / 9) | 0) % 2 * 0.06));
    for (let i = 0; i < op + 4; i += 9) P.vline(lx + pw - 2 + i, top + 8, 14, STONEW[1]);
    for (let k = 0; k < 4; k++) for (let i = lx + pw; i < rx; i++) P.blend(i, top + 22 + k, [10, 6, 20], 0.35 - k * 0.08); P.hline(lx + pw, top + 21, op, STONEW[0]);
    banner(P, lx + 11, top + 24, 18, '#a8242e'); banner(P, rx + 11, top + 24, 18, '#a8242e');
    sign(P, cx, top + 11, sp.sign || 'arch');
  } else {
    // wrought iron arch: two bars bowed into a pointed arch with scrollwork, gold finials
    const ya = top + 18, gx0 = lx + pw, gx1 = rx;
    for (let t = 0; t <= 1; t += 0.01) { const x = gx0 + (gx1 - gx0) * t, y = ya + 6 - Math.sin(t * Math.PI) * 15; P.set(x, y, IRON[3]); P.set(x, y + 1, IRON[2]); P.set(x, y - 1, IRON[4]); }
    for (let t = 0.04; t <= 0.96; t += 0.045) { const x = gx0 + (gx1 - gx0) * t, y = ya + 6 - Math.sin(t * Math.PI) * 15; P.line(x, y + 2, x, y + 10, IRON[2]); P.set(x, y + 11, GOLD[3]); }
    for (let k = 0; k < 7; k++) { const t = 0.1 + k * 0.13, x = gx0 + (gx1 - gx0) * t, y = ya + 6 - Math.sin(t * Math.PI) * 15; for (let a = 0; a < 7; a += 0.5) P.set(x + Math.cos(a) * (3 - a * 0.2) * (k & 1 ? 1 : -1), y + 5 + Math.sin(a) * (3 - a * 0.2), GOLD[3]); }
    P.ellipse(cx, ya - 12, 7, 7, (nx, ny) => (nx * nx + ny * ny > 0.5 ? GOLD[3] : '#241a38')); P.set(cx, ya - 14, GOLD[4]); P.vline(cx, ya - 21, 6, GOLD[3]);
    sign(P, cx, top + 0, 'portal', '#9ad8ff', '#ffffff', '#1a1c34');
    banner(P, lx + 11, top + 24, 18, '#2a4ac0'); banner(P, rx + 11, top + 24, 18, '#2a4ac0');
    for (let a = 0; a < 3; a++) P.blend(cx + (a - 1) * 8, ya + 2, '#9ad8ff', 0.5 + Math.sin(f + a) * 0.2);
  }
  P.outline(); P.shadow(lx + pw / 2, botY + 1, pw / 2, 2, 0.35); P.shadow(rx + pw / 2, botY + 1, pw / 2, 2, 0.35);
}
function gatepost(P, r, s) {
  const W = P.w, H = P.h, cx = W >> 1, botY = H - 2;
  P.rect(cx - 8, 14, 16, botY - 13, (i, j) => pickRamp(STONEW, 0.76 - i / 16 * 0.5 + (j % 7 === 6 ? -0.2 : 0) + hash2(i >> 2, j >> 2, s) * 0.08));
  P.rect(cx - 10, 10, 20, 5, (i) => pickRamp(STONEW, 0.8 - i / 20 * 0.4)); P.rect(cx - 10, botY - 4, 20, 5, (i) => pickRamp(STONEW, 0.65 - i / 20 * 0.3));
  P.poly([[cx - 6, 10], [cx, 2], [cx + 6, 10]], ROOF_S[3]); lantern(P, cx, 20); P.rect(cx - 2, 33, 5, 9, '#a8242e'); P.outline(); P.shadow(cx, botY + 1, 10, 2, 0.35);
}
const WATER = ['#1a3a6a', '#2a62a0', '#4a8ac8', '#8ac4ec', '#d8f4ff'];
function grandFountain(P, r, s, f) {
  const W = P.w, cx = W >> 1, bot = P.h - 3;
  // outer basin: stone rim (front wall + top ring) around the water
  P.ellipse(cx, bot - 10, 44, 16, (nx, ny, x, y) => pickRamp(STONEW, ny > 0.2 ? 0.34 - nx * 0.08 : 0.5));
  P.ellipse(cx, bot - 15, 44, 16, (nx, ny, x, y) => pickRamp(STONEW, 0.82 - nx * 0.3 - ny * 0.18 + (bayer(x, y) - 0.5) * 0.08));
  P.ellipse(cx, bot - 15, 39, 12, (nx, ny, x, y) => pickRamp(WATER, 0.5 - ny * 0.2 + Math.sin((x + f * 5) * 0.5 + y * 0.7) * 0.12 + (bayer(x, y) - 0.5) * 0.1));
  for (let a = 0; a < 6.283; a += 0.07) { const x = cx + Math.cos(a) * 41.5, y = bot - 15 + Math.sin(a) * 14; P.set(x, y, a % 0.5 < 0.25 ? STONEW[4] : STONEW[3]); }
  for (let k = 0; k < 7; k++) { const a = (k / 7 + f * 0.02) * 6.283; P.set(cx + Math.cos(a) * 32, bot - 15 + Math.sin(a) * 9, WATER[4]); }
  // pedestal, upper bowl, spout
  P.rect(cx - 5, bot - 40, 10, 26, (i, j) => pickRamp(STONEW, 0.85 - i * 0.07 + (j % 7 === 6 ? -0.2 : 0)));
  P.ellipse(cx, bot - 38, 17, 6, (nx, ny) => pickRamp(STONEW, 0.8 - nx * 0.25 - ny * 0.2)); P.ellipse(cx, bot - 39, 14, 4, (nx, ny, x, y) => pickRamp(WATER, 0.55 - ny * 0.2 + Math.sin((x + f * 4) * 0.8) * 0.1));
  P.rect(cx - 3, bot - 54, 6, 16, (i) => pickRamp(STONEW, 0.85 - i * 0.1)); P.ellipse(cx, bot - 55, 5, 2.5, GOLD[3]); P.set(cx, bot - 57, GOLD[4]);
  // falling water arcs
  for (let k = 0; k < 8; k++) { const side = k < 4 ? -1 : 1, t = ((k % 4) / 4 + f / 16) % 1; for (let i = 0; i < 12; i++) { const u = i / 11, x = cx + side * (3 + u * (11 + (k % 4) * 1.5)), y = bot - 54 + u * (14 + (k % 4) * 3) + u * u * 8; P.set(x, y, (i + f) % 3 ? WATER[4] : WATER[3]); } }
  for (let k = 0; k < 8; k++) { const side = k < 4 ? -1 : 1; for (let i = 0; i < 6; i++) { const u = i / 5, x = cx + side * (10 + u * (6 + (k % 4) * 3)), y = bot - 40 + u * 9 + u * u * 4; P.blend(x, y, WATER[4], 0.8); } }
  P.outline(); P.shadow(cx, bot, 44, 4, 0.3);
}
function booth(P, r, s) {
  const W = P.w, H = P.h, cx = W >> 1, botY = H - 2;
  planks(P, 4, 22, W - 8, botY - 21, DARKW, s);
  P.rect(cx - 7, botY - 22, 14, 21, (i, j) => pickRamp(['#2a1038', '#4a2068', '#6a3090', '#8a4ab8', '#a868d8'], 0.6 - j / 22 * 0.2 + (i % 3 === 0 ? 0.12 : -0.05)));
  P.rect(cx - 8, botY - 24, 16, 3, WOOD[4]); P.poly([[1, 23], [W / 2, 4], [W - 1, 23]], (x, y) => pickRamp(ROOF_S, 0.7 - (x / W) * 0.4)); P.line(1, 23, cx, 4, ROOF_S[0]); P.line(W - 1, 23, cx, 4, ROOF_S[0]);
  P.vline(cx, 0, 5, GOLD[3]); P.hline(cx - 2, 2, 5, GOLD[3]); lantern(P, 7, 25); P.outline(); P.shadow(cx, botY + 1, W / 2 - 2, 2, 0.35);
}
function flowerbed(P, r, s) {
  const W = P.w, H = P.h; P.rect(1, 6, W - 2, H - 8, (i, j) => pickRamp(ramp('#6a4a2a', 5), 0.45 + (j < 2 ? 0.3 : 0)));
  P.rect(0, H - 4, W, 3, '#b4ae9c'); P.hline(0, H - 4, W, '#dcd6c4'); P.hline(0, 4, W, '#b4ae9c');
  const cs = ['#e8486a', '#f4d438', '#f4f4ff', '#c878f0', '#ff8a3a'];
  for (let i = 0; i < W - 4; i += 3) for (let j = 0; j < 2; j++) { const x = 3 + i + (j & 1), y = 6 + j * 4 + hash2(i, j, s) * 2 | 0; P.set(x, y + 2, '#2e7a3a'); P.set(x, y + 1, '#3e9a48'); P.set(x, y, cs[(i / 3 + j * 2 | 0) % 5]); P.set(x - 1, y + 1, cs[(i / 3 + j * 2 | 0) % 5]); }
  P.outline();
}
function bench(P, r, s) { const W = P.w, H = P.h; P.rect(2, 8, W - 4, 4, (i, j) => pickRamp(WOOD, 0.8 - j * 0.15)); P.rect(2, 4, W - 4, 3, (i, j) => pickRamp(WOOD, 0.6 - j * 0.1)); for (const x of [3, W - 6]) P.rect(x, 12, 3, H - 13, IRON[2]); P.outline(); P.shadow(W / 2, H - 1, W / 2 - 1, 1.5, 0.3); }
function planter(P, r, s) { const W = P.w, H = P.h; P.rect(2, 10, W - 4, H - 11, (i, j) => pickRamp(ramp('#b0a490', 5), 0.7 - j * 0.04 - i / W * 0.2)); P.hline(2, 10, W - 4, '#e0d8c4'); for (let i = 0; i < 4; i++) P.sphere(5 + i * 4, 8, 3, 3.5, ramp(i % 2 ? '#3e9a48' : '#2a7a38', 5), {}); const c = ['#e8486a', '#f4d438', '#f4f4ff']; for (let i = 0; i < 6; i++) P.set(4 + i * 2.5, 4 + (i % 3), c[i % 3]); P.outline(); P.shadow(W / 2, H - 1, W / 2 - 1, 1.5, 0.3); }
function picketFence(P, r, s) { const rp = ramp('#d8cdb0', 5); P.rect(0, 9, 16, 2, (i, j) => pickRamp(rp, 0.7 - j * 0.2)); P.rect(0, 6, 16, 2, (i, j) => pickRamp(rp, 0.7 - j * 0.2)); for (let x = 1; x < 16; x += 4) { P.rect(x, 3, 3, 10, (i) => pickRamp(rp, 0.85 - i * 0.2)); P.set(x + 1, 2, rp[4]); P.set(x, 3, rp[3]); P.set(x + 2, 3, rp[3]); } P.outline(); }
function hedge(P, r, s) { const W = P.w, H = P.h; for (let j = 0; j < H - 4; j++) for (let i = 0; i < W; i++) { const l = 0.5 + (pnoise(i / 16, j / 16, 8, s) - 0.5) * 0.5 + (bayer(i, j) - 0.5) * 0.2 - j / H * 0.2; P.set(i, 4 + j, pickRamp(ramp('#2e7a3a', 5), l)); } P.outline(); P.shadow(W / 2, H - 1, W / 2, 1.5, 0.3); }
function crateStack(P, r, s) { const W = P.w, H = P.h; const bx = (x, y, w, h) => { P.rect(x, y, w, h, (i, j) => pickRamp(WOOD, 0.62 - j / h * 0.2 + (i === 0 || j === 0 ? 0.15 : 0) + (i === w - 1 ? -0.2 : 0))); P.line(x, y, x + w - 1, y + h - 1, WOOD[1]); P.hline(x, y + h - 1, w, WOOD[0]); }; bx(2, H - 12, 14, 12); bx(17, H - 10, 11, 10); bx(6, H - 22, 12, 10); P.sphere(24, H - 13, 4, 3.5, ramp('#8a6a3a', 5), {}); P.outline(); P.shadow(W / 2, H - 1, W / 2 - 1, 2, 0.35); }
function waygateStone(P, r, s, f) { const W = P.w, H = P.h; P.ellipse(W / 2, H - 6, W / 2 - 2, 5, (nx, ny) => pickRamp(STONEW, 0.7 - nx * 0.2)); P.ellipse(W / 2, H - 7, W / 2 - 5, 3, (nx, ny) => { const c = ['#2a1a5a', '#5a2ac0', '#9a6af0', '#d8b8ff']; return pickRamp(c, 0.6 + Math.sin(f * 1.6 + nx * 4) * 0.2 - ny * 0.3); }); P.outline(); }

// ---------------------------------------------------------------- catalogue
const R = (o) => o;
export const BUILDING_SPECS = {
  'bld-forge': R({ tw: 6, th: 4, top: 18, wall: 'stone', roof: 'slate', chimney: true, smoke: '#9a9aa8', chimneyR: ramp('#6a6470', 5), door: { w: 14, h: 19, glow: true, arch: true }, windows: 2, sign: 'anvil', lanterns: true, shut: '#5a3a28', extra(P, r, s, f, g) { P.rect(g.x0 + 3, g.botY - 9, 7, 6, '#2c2c34'); P.rect(g.x1 - 11, g.botY - 9, 7, 6, '#2c2c34'); P.rect(g.x0 + 4, g.botY - 14, 5, 5, '#e0a030'); } }),
  'bld-alchemy': R({ tw: 5, th: 4, top: 16, wall: 'cream', roof: 'teal', chimney: true, smoke: '#a8f0b8', door: { w: 10, h: 19, arch: true }, windows: 2, sign: 'flask', flowers: true, glass: '#3a8a6a', shut: '#5a2a8a', lanterns: true, awning: AWN[3], signY: 8 }),
  'bld-secret': R({ tw: 3, th: 3, wall: 'wood', roof: 'grey', roofR: ramp('#3a3230', 5), door: { w: 8, h: 16 }, windows: 0, sign: 'mask', glass: '#1a1a2a', inset: 6, extra(P, r, s, f, g) { P.rect(g.cx - 5, g.botY - 18, 10, 17, '#2a1a3a'); for (let k = 0; k < 5; k++) P.vline(g.cx - 4 + k * 2, g.botY - 17, 16, k & 1 ? '#4a2a6a' : '#3a2058'); P.rect(g.cx - 6, g.botY - 19, 12, 2, '#6a4a8a'); } }),
  'bld-guild': R({ tw: 8, th: 5, top: 4, wall: 'stone', roof: 'orange', door: { w: 16, h: 22, arch: true, double: true }, windows: 6, sign: 'shield', banners: [[16, '#a8242e'], [-16, '#a8242e']], dormers: [30, -30], plinth: true, lanterns: true, shut: '#3a2a18' }),
  'bld-merc': R({ tw: 6, th: 4, top: 10, wall: 'wood', roof: 'red', door: { w: 12, h: 19, double: true }, windows: 2, sign: 'swords', banners: [[14, '#8a1c1c'], [-14, '#8a1c1c']], lanterns: true, plinth: true, extra(P, r, s, f, g) { for (const x of [g.x0 + 6, g.x1 - 12]) { P.rect(x, g.botY - 14, 6, 14, WOOD[2]); P.hline(x, g.botY - 14, 6, WOOD[4]); } } }),
  'bld-stash': R({ tw: 6, th: 4, wall: 'wood', roof: 'grey', door: { w: 20, h: 21, double: true }, windows: 2, sign: 'crate', plinth: true, shut: '#42291a', signY: 6, extra(P, r, s, f, g) { P.hline(g.x0, g.facTop + 14, g.x1 - g.x0, WOOD[1]); } }),
  'bld-chapel': R({ tw: 5, th: 4, top: 34, wall: 'cream', roof: 'slate', door: { w: 11, h: 20, arch: true }, windows: 2, sign: 'cross', steeple: true, plinth: true, lanterns: true, glass: '#c8487a', extra(P, r, s, f, g) { P.ellipse(g.cx, g.facTop + 6, 5, 5, (nx, ny) => (nx * nx + ny * ny > 0.6 ? '#a8a090' : pickRamp(['#a8242e', '#e8c038', '#2a5ac0', '#2a9a4a'], 0.4 + nx * 0.4 + ny * 0.3))); } }),
  'bld-tailor': R({ tw: 4, th: 3, wall: 'cream', wallR: PINK, roof: 'red', door: { w: 10, h: 17 }, windows: 2, sign: 'scissors', awning: AWN[0], flowers: true, shut: '#a8242e', signY: 6 }),
  'bld-kitchen': R({ tw: 6, th: 4, top: 18, wall: 'plaster', roof: 'orange', chimney: true, smoke: '#d8d8e0', door: { w: 11, h: 19 }, windows: 4, sign: 'mug', flowers: true, lanterns: true, shut: '#2a5a3a', dormers: [26], awning: null }),
  'bld-library': R({ tw: 5, th: 4, top: 6, wall: 'brick', roof: 'teal', door: { w: 11, h: 20, arch: true }, windows: 4, sign: 'book', plinth: true, glass: '#5a7ab0', shut: '#1a4a6a', lanterns: true, dormers: [-20] }),
  'bld-arena': R({ tw: 7, th: 4, top: 8, wall: 'stone', wallR: SAND, roof: 'grey', roofStyle: 'slab', roofR: ramp('#c8a868', 5), inset: 0, door: { w: 20, h: 22, arch: true, double: true }, windows: 4, sign: 'swords', banners: [[14, '#e08a1c'], [-14, '#e08a1c']], plinth: true, lanterns: true, extra(P, r, s, f, g) { for (let x = g.x0 - 3; x < g.x1 + 3; x += 8) { P.rect(x, g.roofTop - 4, 5, 6, (i) => pickRamp(ramp('#c8a868', 5), 0.8 - i * 0.12)); } } }),
  'bld-house-a': R({ tw: 4, th: 3, wall: 'plaster', roof: 'orange', door: { w: 9, h: 17 }, windows: 2, flowers: true, shut: '#5a7a3a' }),
  'bld-house-b': R({ tw: 5, th: 3, wall: 'cream', roof: 'orange', chimney: true, top: 14, smoke: '#d8d8e0', door: { w: 9, h: 17 }, windows: 2, shut: '#2a4a7a', dormers: [-22] }),
  'bld-house-c': R({ tw: 3, th: 3, wall: 'plaster', roof: 'orange', door: { w: 8, h: 16 }, windows: 0, flowers: false, shut: '#8a3a2a' }),
  'bld-house-d': R({ tw: 4, th: 4, wall: 'cream', wallR: ramp('#d8c8b8', 5), roof: 'red', door: { w: 9, h: 18 }, windows: 2, top: 12, chimney: true, smoke: '#d8d8e0', shut: '#3a6a4a', flowers: true }),
  'bld-manor': R({ tw: 7, th: 5, top: 6, wall: 'stone', roof: 'orange', door: { w: 14, h: 22, arch: true, double: true }, windows: 4, dormers: [26, -26], plinth: true, lanterns: true, shut: '#3a2a18', flowers: true }),
  'bld-longhouse': R({ tw: 8, th: 4, top: 14, wall: 'plaster', roof: 'orange', chimney: true, smoke: '#d8d8e0', door: { w: 10, h: 18 }, windows: 6, dormers: [30, -30], shut: '#2a4a7a', flowers: true }),
  'bld-townhouse': R({ tw: 3, th: 4, wall: 'cream', wallR: ramp('#e8d0b0', 5), roof: 'red', door: { w: 9, h: 18 }, windows: 0, plinth: true, lanterns: true, inset: 5 }),
  'bld-house-e': R({ tw: 5, th: 4, wall: 'stone', roof: 'orange', door: { w: 10, h: 19, arch: true }, windows: 2, dormers: [24, -24], lanterns: true, shut: '#5a3a28' }),
};
const SPEC_NAMES = Object.keys(BUILDING_SPECS);
const SPECIAL = {
  'bld-tower': { w: 72, h: 96, fn: towerDome, tw: 4, th: 4 },
  'bld-stall': { w: 56, h: 44, fn: stallB, tw: 3, th: 1 },
  'bld-board': { w: 40, h: 42, fn: questBoard, tw: 2, th: 1 },
  'bld-gate-n': { w: 16 * 11, h: 60, fn: archGate, tw: 11, th: 1, sp: { open: 7 } },
  'bld-gate-s': { w: 16 * 11, h: 66, fn: archGate, tw: 11, th: 1, sp: { open: 7, iron: true } },
  'bld-gate-side': { w: 16 * 9, h: 60, fn: archGate, tw: 9, th: 1, sp: { open: 5, sign: 'arch' } },
  'bld-booth': { w: 40, h: 42, fn: booth, tw: 2, th: 1 },
  'bld-fountain': { w: 96, h: 72, fn: grandFountain, tw: 5, th: 2, frames: 4 },
  'bld-gatepost': { w: 24, h: 60, fn: gatepost, tw: 1, th: 1 },
  'bld-flowerbed': { w: 48, h: 16, fn: flowerbed, tw: 3, th: 1 },
  'bld-bench': { w: 24, h: 18, fn: bench, tw: 2, th: 1 },
  'bld-planter': { w: 22, h: 22, fn: planter, tw: 1, th: 1 },
  'bld-picket': { w: 16, h: 16, fn: picketFence, tw: 1, th: 1 },
  'bld-hedge': { w: 16, h: 18, fn: hedge, tw: 1, th: 1 },
  'bld-crates': { w: 30, h: 28, fn: crateStack, tw: 2, th: 1 },
  'bld-waystone': { w: 40, h: 20, fn: waygateStone, tw: 2, th: 1, frames: 4 },
};
const ANIM = new Set(['bld-forge', 'bld-alchemy', 'bld-kitchen', 'bld-house-b', 'bld-house-d']);
export const BUILDING_KINDS = [...SPEC_NAMES, ...Object.keys(SPECIAL)];
/** footprint (tiles) of a building kind: {tw, th} */
export function buildingSize(kind) { const sp = BUILDING_SPECS[kind] || SPECIAL[kind]; return sp ? { tw: sp.tw, th: sp.th } : null; }

export function makeBuildingImpl(kind, seed = 1) {
  const spec = BUILDING_SPECS[kind], spc = SPECIAL[kind]; if (!spec && !spc) return null;
  const nameHash = [...kind].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7), s = (((seed >>> 0) * 2654435761 + nameHash) >>> 0) & 0xffff;
  let w, h, frames = 1; let draw;
  if (spec) { w = spec.tw * 16 + 8; h = spec.th * 16 + 8 + (spec.top || 0); frames = ANIM.has(kind) && spec.smoke ? 4 : 1; draw = (P, r, f) => generic(P, r, s, f, spec); }
  else { w = spc.w; h = spc.h; frames = spc.frames || 1; draw = (P, r, f) => spc.fn(P, r, s, f, spc.sp || {}); }
  const sheet = mkCanvas(w * frames, h), ctx = sheet.getContext('2d'); ctx.imageSmoothingEnabled = false;
  for (let f = 0; f < frames; f++) { const P = new Pix(w, h), r = rng(s); draw(P, r, f); ctx.drawImage(P.toCanvas(), f * w, 0); }
  const sz = buildingSize(kind);
  return { canvas: sheet, kind, ax: w >> 1, ay: h - 1, solid: { w: sz.tw * 16, h: sz.th * 16 }, interactive: false, frames, fw: w, fh: h, fps: frames > 1 ? 6 : 0 };
}
