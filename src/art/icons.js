// ENV agent: 32px pixel-art icons (items, skills, statuses, UI, sins). Deterministic; auto-outlined; rarity frame + glow.
import { mkCanvas } from '../core/canvas.js';
import { rng } from '../core/rng.js';
import { C, mix, shade, hsl, ramp, pickRamp, bayer, hash2, Pix, RARITY_HEX, SIN_HEX, SINS, ELEMENT_HEX, ELEMENTS, STATUS_IDS } from './env-color.js';

export const WEAPON_ICONS = ['sword', 'greatsword', 'dagger', 'bow', 'crossbow', 'staff', 'wand', 'mace', 'hammer', 'spear', 'scythe', 'tome', 'shield-sword', 'claws'];
export const ITEM_ICONS = [...WEAPON_ICONS, 'weapon', 'armor', 'helm', 'gloves', 'boots', 'belt', 'ring', 'amulet', 'potion', 'food', 'ore', 'hide', 'bone', 'herb', 'crystal', 'rune', 'gem', 'card', 'scroll', 'key', 'orb', 'book', 'coin'];
export const SKILL_STYLES = ['slash', 'thrust', 'arrow', 'orb', 'nova', 'ground', 'dash', 'buff', 'heal', 'summon', 'beam', 'passive', 'shield', 'drain', 'ultimate', 'movement'];
export const STATUS_ICONS = STATUS_IDS.map((s) => 'status-' + s);
export const UI_ICONS = ['gear', 'bag', 'map', 'sword', 'skills', 'quest', 'shield', 'heart', 'mana', 'close', 'lock', 'chat', 'character', 'coin', 'star', 'arrow-up', 'arrow-down', 'check', 'trash', 'plus', 'minus', 'search', 'sound', 'save'].map((s) => 'ui-' + s);
export const SIN_ICONS = SINS.map((s) => 'sin-' + s);
export const ELEMENT_ICONS = ELEMENTS.map((e) => 'element-' + e);
export const CLASS_ICONS = ['swordsman', 'archer', 'mage', 'assassin', 'paladin', 'necromancer'].map((c) => 'class-' + c);
export const SKILL_ICONS = SKILL_STYLES.map((s) => 'skill-' + s);
export const ICON_KINDS = [...ITEM_ICONS, ...SKILL_ICONS, ...ELEMENTS.map((e) => 'skill-' + e), ...STATUS_ICONS, ...UI_ICONS, ...SIN_ICONS, ...ELEMENT_ICONS, ...CLASS_ICONS];

const METAL_BASE = ['#8c909c', '#80ac94', '#7ea0d0', '#ac8cd4', '#dcb454', '#dc6e80', '#faf2c8'];
const WOODR = ['#241408', '#42291a', '#62402a', '#845a3a', '#a87c52'];
const LEATHER = ['#2a160e', '#4a2a1a', '#6e4228', '#8f5c38', '#b07a4c'];
const GOLDR = ['#5a3a08', '#8a5e10', '#c28c1a', '#f0c030', '#fff0a0'];
const edgeShade = (rp, hi = 0.92) => (t, s) => pickRamp(rp, hi - ((s + 1) / 2) * 0.86 + (Math.abs(s) < 0.15 ? 0.08 : 0));

// ---------------------------------------------------------------- helpers
function lineFx(P, x0, y0, x1, y1, w, rp, taper = 0) {
  P.tline(x0, y0, x1, y1, w, (t, s) => { if (taper && Math.abs(s) > 1 - (t - (1 - taper)) / taper * 0.95 && t > 1 - taper) return null; return edgeShade(rp)(t, s); });
}
function perp(P, cx, cy, ux, uy, len, w, rp) { P.tline(cx - uy * len / 2, cy + ux * len / 2, cx + uy * len / 2, cy - ux * len / 2, w, edgeShade(rp)); }
function dirv(x0, y0, x1, y1) { const l = Math.hypot(x1 - x0, y1 - y0); return [(x1 - x0) / l, (y1 - y0) / l]; }
function glowBlob(P, cx, cy, r, col, a = 0.35) {
  for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) { const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / r; if (d < 1 && !P.alpha(x, y)) P.blend(x, y, col, a * (1 - d) * (1 - d) + (d < 0.5 ? 0.05 : 0)); }
}
function gemAt(P, cx, cy, rad, col) { P.sphere(cx, cy, rad, rad, ramp(col, 5), {}); P.set(cx - Math.floor(rad / 2), cy - Math.floor(rad / 2), '#ffffff'); }
function sparkle(P, x, y, c = '#ffffff', big = false) { P.set(x, y, c); P.set(x - 1, y, mix(c, '#000000', 0.35)); P.set(x + 1, y, mix(c, '#000000', 0.35)); P.set(x, y - 1, mix(c, '#000000', 0.35)); P.set(x, y + 1, mix(c, '#000000', 0.35)); if (big) { P.set(x - 2, y, mix(c, '#000000', 0.6)); P.set(x + 2, y, mix(c, '#000000', 0.6)); P.set(x, y - 2, mix(c, '#000000', 0.6)); P.set(x, y + 2, mix(c, '#000000', 0.6)); } }

// ---------------------------------------------------------------- weapons
function swordLike(P, ctx, opt) {
  const { m, a, r } = ctx; const [x0, y0, x1, y1] = opt.pts; const [ux, uy] = dirv(x0, y0, x1, y1);
  const bx = x0 + ux * opt.guardAt, by = y0 + uy * opt.guardAt;
  // grip + pommel
  P.tline(x0 - ux * 4, y0 - uy * 4, bx, by, 2.4, edgeShade(LEATHER)); P.sphere(x0 - ux * 4.5, y0 - uy * 4.5, 2, 2, GOLDR, {});
  lineFx(P, bx, by, x1, y1, opt.w, m, 0.22);
  // fuller line
  P.tline(bx + ux * 2, by + uy * 2, x1 - ux * 5, y1 - uy * 5, 0.9, () => shade(m[2], -0.2));
  perp(P, bx, by, ux, uy, opt.guard, 2.2, a.length ? a : GOLDR);
  if (opt.gem) gemAt(P, bx, by, 1, ctx.hueCol);
}
function drawSword(P, c) { swordLike(P, c, { pts: [7, 26, 26, 7], w: 4.2, guardAt: 6, guard: 10, gem: true }); }
function drawGreatsword(P, c) { swordLike(P, c, { pts: [6, 27, 27, 6], w: 6, guardAt: 6, guard: 13, gem: true }); P.line(17, 15, 20, 12, '#ffffff'); }
function drawDagger(P, c) { swordLike(P, c, { pts: [9, 24, 24, 9], w: 3.4, guardAt: 4, guard: 7, gem: false }); }
function bez(x0, y0, cx, cy, x1, y1, t) { const u = 1 - t; return [u * u * x0 + 2 * u * t * cx + t * t * x1, u * u * y0 + 2 * u * t * cy + t * t * y1]; }
function drawBow(P, c) {
  let prev = bez(24, 3, 3, 16, 24, 29, 0);
  for (let i = 1; i <= 24; i++) { const p = bez(24, 3, 3, 16, 24, 29, i / 24); P.tline(prev[0], prev[1], p[0], p[1], 2.4, edgeShade(WOODR)); prev = p; }
  P.line(24, 3, 24, 29, '#e8e4d0'); P.line(23, 3, 21, 4, GOLDR[3]);
  // arrow
  P.tline(10, 16, 28, 16, 1.4, () => WOODR[4]); P.poly([[28, 14], [31, 16], [28, 18]], c.m[3]); P.poly([[9, 14], [12, 16], [9, 18]], '#c83040'); P.set(12, 15, '#e8e4d0');
}
function drawCrossbow(P, c) {
  P.tline(4, 25, 25, 12, 3, edgeShade(WOODR)); P.tline(8, 28, 12, 22, 3, edgeShade(WOODR));
  let prev = bez(14, 4, 26, 14, 14, 25, 0); // limbs
  for (let i = 1; i <= 16; i++) { const p = bez(21, 4, 29, 17, 15, 28, i / 16); P.tline(prev[0], prev[1], p[0], p[1], 2, edgeShade(c.m)); prev = p; }
  P.line(21, 5, 16, 27, '#e8e4d0'); P.tline(8, 22, 24, 13, 1.2, () => c.m[3]); P.poly([[25, 11], [29, 12], [26, 15]], c.m[4]);
}
function drawStaff(P, c) {
  P.tline(5, 28, 22, 11, 2.4, edgeShade(WOODR)); P.tline(7, 26, 9, 24, 3.2, edgeShade(GOLDR)); P.tline(19, 14, 22, 11, 3.2, edgeShade(GOLDR));
  glowBlob(P, 24, 8, 9, c.hueCol, 0.4); gemAt(P, 24, 8, 4, c.hueCol); sparkle(P, 28, 4, '#ffffff'); P.line(21, 11, 19, 6, GOLDR[3]); P.line(23, 12, 28, 12, GOLDR[3]);
}
function drawWand(P, c) {
  P.tline(7, 26, 21, 12, 2.2, edgeShade(c.r.chance(0.5) ? WOODR : LEATHER)); P.tline(7, 26, 10, 23, 3, edgeShade(GOLDR));
  glowBlob(P, 23, 9, 8, c.hueCol, 0.4); const sx = 23, sy = 9;
  P.poly([[sx, sy - 5], [sx + 1.5, sy - 1.5], [sx + 5, sy], [sx + 1.5, sy + 1.5], [sx, sy + 5], [sx - 1.5, sy + 1.5], [sx - 5, sy], [sx - 1.5, sy - 1.5]], (x, y) => pickRamp(ramp(c.hueCol, 5), 0.95 - (x + y - 28) * 0.05)); sparkle(P, sx, sy, '#fff'); sparkle(P, 28, 15, c.hueCol); sparkle(P, 17, 5, c.hueCol);
}
function drawMace(P, c) {
  P.tline(6, 27, 20, 13, 2.6, edgeShade(WOODR)); P.sphere(7, 26, 2, 2, GOLDR, {});
  for (let k = 0; k < 8; k++) { const a = (k / 8) * 6.283 + 0.4, x = 22 + Math.cos(a) * 6, y = 10 + Math.sin(a) * 6; P.tline(22 + Math.cos(a) * 3, 10 + Math.sin(a) * 3, x, y, 2.6, edgeShade(c.m)); }
  P.sphere(22, 10, 5.5, 5.5, c.m, {}); gemAt(P, 21, 9, 1.5, c.hueCol);
}
function drawHammer(P, c) {
  P.tline(6, 27, 21, 12, 2.8, edgeShade(WOODR)); P.sphere(6, 27, 2, 2, GOLDR, {});
  const cx = 21, cy = 11, ux = 0.7071, uy = -0.7071;
  P.poly([[cx - 8 * ux - 6 * uy * -1 + 0, cy - 8 * uy], [cx + 0, cy + 0]].length ? [[13, 5], [26, 18], [31, 13], [18, 0]].map(([x, y]) => [x - 2, y + 3]) : [], (x, y) => pickRamp(c.m, 0.92 - ((x - 13) + (y - 3)) * 0.018));
  P.tline(13, 5, 26, 18, 1, () => c.m[4]); P.tline(16, 3, 29, 16, 1, () => c.m[0]); P.set(21, 12, GOLDR[4]);
}
function drawSpear(P, c) {
  P.tline(4, 28, 22, 10, 2.2, edgeShade(WOODR)); P.tline(21, 11, 27, 5, 4.5, (t, s) => (t > 0.7 && Math.abs(s) > (1 - t) * 2.4 ? null : edgeShade(c.m)(t, s))); P.poly([[26, 6], [30, 2], [28, 7]].slice(0, 3), c.m[4]);
  P.tline(19, 13, 23, 9, 3.4, edgeShade(c.hueRp)); P.line(9, 23, 12, 26, c.hueRp[3]);
}
function drawScythe(P, c) {
  P.tline(7, 29, 21, 9, 2.2, edgeShade(WOODR));
  let prev = bez(21, 9, 25, 1, 30, 10, 0);
  for (let i = 1; i <= 14; i++) { const p = bez(21, 9, 24, 0, 30, 11, i / 14), w = 4.5 * (1 - i / 16); P.tline(prev[0], prev[1], p[0], p[1], Math.max(1.4, w), edgeShade(c.m)); prev = p; }
  P.tline(21, 9, 14, 5, 2, edgeShade(c.m)); P.sphere(21, 9, 2, 2, GOLDR, {});
}
function drawClaws(P, c) {
  for (let i = 0; i < 3; i++) { let prev = [8 + i * 5, 27]; for (let k = 1; k <= 14; k++) { const t = k / 14, p = bez(8 + i * 5, 27, 10 + i * 5, 12, 20 + i * 4, 3, t); P.tline(prev[0], prev[1], p[0], p[1], 3.4 * (1 - t * 0.8), edgeShade(c.m)); prev = p; } }
  P.tline(6, 26, 25, 29, 4, edgeShade(LEATHER)); P.hline(7, 27, 18, LEATHER[4]);
}
function drawTome(P, c, kind = 'tome') {
  const col = c.hueRp; P.rect(7, 5, 19, 24, (i, j) => pickRamp(col, 0.65 - i / 40 - j / 100 + (bayer(i, j) - 0.5) * 0.1)); P.rect(6, 6, 2, 22, col[0]); P.rect(24, 6, 2, 22, shade(col[1], -0.1));
  P.rect(9, 7, 16, 20, (i, j) => (i < 1 || j < 1 ? col[4] : null)); P.rect(7, 27, 18, 2, '#e8e0c4'); P.hline(8, 28, 17, '#b8b09c');
  for (const [x, y] of [[8, 6], [24, 6], [8, 27], [24, 27]]) P.rect(x - 1, y - 1, 2, 2, GOLDR[3]);
  if (kind === 'tome') { gemAt(P, 16, 14, 4, c.metCol); P.hline(10, 21, 12, GOLDR[3]); P.hline(11, 23, 10, GOLDR[2]); for (let a = 0; a < 6; a++) P.set(16 + Math.cos(a) * 6.5, 14 + Math.sin(a) * 6.5, GOLDR[3]); } else { P.hline(10, 10, 12, GOLDR[3]); P.hline(10, 13, 12, GOLDR[2]); P.rect(14, 17, 4, 6, GOLDR[3]); P.rect(15, 18, 2, 4, col[1]); }
}
function drawShieldSword(P, c) {
  P.tline(21, 27, 29, 3, 3, edgeShade(c.m)); P.tline(24, 20, 29, 22, 1.5, () => GOLDR[3]); P.tline(26, 7, 29, 3, 3, edgeShade(c.m));
  P.poly([[5, 6], [21, 6], [21, 17], [13, 28], [5, 17]], (x, y) => pickRamp(c.m, 0.88 - (x - 5) / 24 - (y - 6) / 60 + (bayer(x, y) - 0.5) * 0.08));
  P.poly([[7, 8], [19, 8], [19, 16], [13, 25], [7, 16]], (x, y) => pickRamp(c.hueRp, 0.72 - (x - 7) / 22 - (y - 8) / 50));
  P.line(13, 8, 13, 24, c.hueRp[4]); P.line(7, 14, 19, 14, c.hueRp[4]); gemAt(P, 13, 14, 2, '#ffd040'); P.hline(5, 6, 16, c.m[4]);
}

// ---------------------------------------------------------------- equipment & items
function drawArmor(P, c) {
  const rp = c.m, ac = c.hueRp;
  P.poly([[10, 5], [22, 5], [27, 8], [28, 14], [24, 15], [24, 27], [8, 27], [8, 15], [4, 14], [5, 8]], (x, y) => pickRamp(rp, 0.86 - (x - 4) / 34 - (y - 5) / 70 + (bayer(x, y) - 0.5) * 0.1));
  P.poly([[12, 5], [20, 5], [16, 11]], '#120c14'); P.hline(10, 5, 12, rp[4]);
  P.rect(8, 22, 16, 2, (i) => pickRamp(ac, 0.8 - i / 30)); P.rect(14, 22, 4, 4, GOLDR[3]); P.set(14, 22, GOLDR[4]);
  P.line(16, 12, 16, 21, rp[1]); P.line(12, 13, 12, 20, rp[2]); P.line(20, 13, 20, 20, rp[1]); gemAt(P, 16, 16, 2, c.hueCol);
  P.hline(5, 8, 3, rp[4]); P.hline(24, 8, 3, rp[3]);
}
function drawHelm(P, c) {
  const rp = c.m;
  P.ellipse(16, 15, 11, 11, (nx, ny, x, y) => (ny > 0.7 && Math.abs(nx) < 0.85 ? null : pickRamp(rp, 0.9 - nx * 0.4 - ny * 0.35 + (bayer(x, y) - 0.5) * 0.1)));
  P.rect(5, 17, 22, 9, (i, j, ) => pickRamp(rp, 0.78 - i / 40 - j * 0.02)); P.rect(9, 17, 14, 3, '#0e0a12'); P.rect(15, 17, 2, 9, rp[1]); P.rect(10, 22, 12, 1, rp[1]);
  P.hline(6, 11, 20, rp[4]); P.tline(16, 3, 16, 12, 2, edgeShade(c.hueRp)); P.rect(13, 12, 6, 1, GOLDR[3]);
  P.rect(4, 17, 2, 9, rp[2]); P.rect(26, 17, 2, 9, rp[0]); P.hline(8, 26, 16, rp[0]);
}
function drawGloves(P, c) {
  const rp = c.leather ? LEATHER : c.m, ac = c.hueRp;
  P.rect(9, 3, 14, 6, (i, j) => pickRamp(rp, 0.8 - i / 30)); // cuff
  P.rect(9, 8, 14, 4, (i, j) => pickRamp(ac, 0.8 - i / 25));
  P.rect(8, 12, 16, 11, (i, j) => pickRamp(rp, 0.85 - i / 28 - j / 50 + (bayer(i, j) - 0.5) * 0.1));
  for (let k = 0; k < 4; k++) { P.rect(8 + k * 4, 22, 3, 6, (i, j) => pickRamp(rp, 0.8 - k * 0.07 - i * 0.12 - j * 0.03)); P.hline(8 + k * 4, 22, 3, rp[1]); }
  P.tline(6, 14, 10, 24, 4, edgeShade(rp)); P.hline(9, 16, 14, rp[4]); P.rect(13, 13, 6, 4, ac[3]); gemAt(P, 16, 15, 1, c.metCol);
}
function drawBoots(P, c) {
  const rp = c.leather ? LEATHER : c.m, ac = c.hueRp;
  P.poly([[9, 3], [20, 3], [21, 20], [29, 22], [29, 28], [6, 28], [6, 22], [9, 20]], (x, y) => pickRamp(rp, 0.86 - (x - 6) / 30 - (y - 3) / 60 + (bayer(x, y) - 0.5) * 0.1));
  P.rect(9, 3, 12, 4, (i) => pickRamp(ac, 0.85 - i / 22)); P.rect(6, 27, 23, 2, '#1a1014'); P.hline(7, 26, 22, rp[1]);
  for (let y = 11; y < 20; y += 3) P.hline(10, y, 9, rp[1]); P.rect(13, 12, 3, 2, GOLDR[3]); P.hline(9, 4, 12, ac[4]);
}
function drawBelt(P, c) {
  const rp = LEATHER; P.poly([[2, 12], [30, 8], [30, 20], [2, 24]], (x, y) => pickRamp(rp, 0.78 - (y - 8) / 28 + (bayer(x, y) - 0.5) * 0.1)); for (let x = 4; x < 28; x += 4) P.set(x, 16 + Math.round((x - 4) * -0.15), rp[1]);
  P.line(2, 13, 30, 9, rp[4]); P.line(2, 23, 30, 19, rp[0]);
  P.rect(11, 9, 11, 13, (i, j) => (i < 1 || i > 9 || j < 1 || j > 11 ? GOLDR[4 - (i > 5 ? 2 : 0)] : GOLDR[1])); P.rect(13, 12, 7, 7, (i, j) => pickRamp(c.hueRp, 0.6 + (3 - i - j) * 0.04)); gemAt(P, 16, 15, 2, c.hueCol);
}
function drawRing(P, c) {
  const col = c.m; for (let a = 0; a < 80; a++) { const t = (a / 80) * 6.283; const x = 16 + Math.cos(t) * 8, y = 19 + Math.sin(t) * 7; P.sphere(x, y, 2, 2, GOLDR, {}); }
  P.ellipse(16, 19, 5.5, 4.5, null); for (let y = 14; y < 24; y++) for (let x = 10; x < 22; x++) { const d = Math.hypot((x - 16) / 5.5, (y - 19) / 4.5); if (d < 1) P.set(x, y, [0, 0, 0], 0); }
  P.poly([[11, 12], [16, 3], [21, 12], [16, 15]], (x, y) => pickRamp(ramp(c.hueCol, 5), 0.95 - (x - 11) * 0.06 - (y - 3) * 0.03)); P.line(16, 3, 16, 14, ramp(c.hueCol, 5)[4]); P.line(12, 12, 20, 12, ramp(c.hueCol, 5)[1]); P.set(14, 7, '#fff');
  for (const [x, y] of [[10, 12], [22, 12]]) P.rect(x - 1, y - 1, 3, 3, GOLDR[3]);
}
function drawAmulet(P, c) {
  for (let t = 0; t <= 1; t += 0.04) { const [x, y] = bez(5, 3, 16, 24, 27, 3, t); P.set(x, y, t % 0.08 < 0.04 ? GOLDR[3] : GOLDR[1]); P.set(x, y + 1, GOLDR[0]); }
  const cx = 16, cy = 20; P.poly([[cx, cy - 8], [cx + 7, cy], [cx, cy + 9], [cx - 7, cy]], (x, y) => pickRamp(GOLDR, 0.95 - (x - cx + 7) * 0.05 - (y - cy + 8) * 0.03));
  P.poly([[cx, cy - 5], [cx + 4, cy], [cx, cy + 6], [cx - 4, cy]], (x, y) => pickRamp(ramp(c.hueCol, 5), 0.95 - (x - cx + 4) * 0.08 - (y - cy + 5) * 0.05)); P.set(cx - 1, cy - 2, '#fff'); P.rect(cx - 1, cy - 10, 3, 3, GOLDR[3]);
}
function drawPotion(P, c) {
  const r = c.r, shape = c.seed % 3, col = c.hueCol, lq = ramp(col, 5);
  const body = shape === 0 ? [[8, 14], [24, 14], [24, 22], [20, 28], [12, 28], [8, 22]] : shape === 1 ? [[10, 12], [22, 12], [24, 20], [22, 28], [10, 28], [8, 20]] : [[13, 11], [19, 11], [26, 28], [6, 28]];
  const glass = (x, y) => (pickRamp(['#1a2030', '#2a3a58', '#4a6a90', '#9ac4e4'], 0.3 + (x < 14 ? 0.12 : -0.1)));
  P.poly(body, (x, y) => { const lvl = 16; if (y < lvl) return glass(x, y); return pickRamp(lq, 0.85 - (x - 6) / 22 - (y - lvl) / 36 + (bayer(x, y) - 0.5) * 0.1); });
  P.rect(13, 6, 6, 7, (i, j) => glass(13 + i, 6 + j)); P.rect(13, 4, 6, 3, WOODR[3]); P.hline(13, 4, 6, WOODR[4]); P.hline(12, 8, 8, GOLDR[2]);
  P.set(11, 18, '#ffffff'); P.set(11, 19, '#ffffffaa'.slice(0, 7)); P.hline(9, 17, 12, lq[4]); P.set(15, 21, lq[4]); P.set(18, 24, lq[4]); glowBlob(P, 16, 22, 11, col, 0.18);
}
function drawFood(P, c) {
  const v = c.seed % 4;
  if (v === 0) { // bread
    P.ellipse(16, 18, 12, 8, (nx, ny, x, y) => pickRamp(['#6a3a10', '#9a5a1c', '#c88434', '#e8ac4c', '#fcd488'], 0.7 - nx * 0.3 - ny * 0.45 + (bayer(x, y) - 0.5) * 0.1)); for (let i = 0; i < 3; i++) P.tline(10 + i * 5, 13, 12 + i * 5, 19, 1.4, () => '#7a4414');
  } else if (v === 1) { // drumstick
    P.tline(8, 25, 17, 15, 2.5, () => '#e8e0c8'); P.sphere(7, 26, 2.5, 2.5, ['#a89e84', '#e8e0c8', '#fbf8ec'], {}); P.sphere(21, 12, 8, 7, ['#5a2a10', '#8a4a1c', '#c07a34', '#e8a04c', '#fcd080'], {});
  } else if (v === 2) { // apple
    P.sphere(16, 18, 9, 9, ramp('#d02a34', 5), {}); P.tline(16, 9, 17, 4, 1.6, () => WOODR[2]); P.poly([[17, 6], [23, 4], [20, 9]], '#4aa83a'); P.set(12, 13, '#fff');
  } else { // fish
    P.ellipse(15, 17, 11, 6, (nx, ny, x, y) => pickRamp(ramp('#5a8ab8', 5), 0.85 - ny * 0.5 - nx * 0.15 + (bayer(x, y) - 0.5) * 0.1)); P.poly([[24, 17], [31, 9], [31, 25]], ramp('#5a8ab8', 5)[2]); P.rect(8, 15, 2, 2, '#fff'); P.set(8, 16, '#000'); P.hline(11, 20, 10, '#e8f0f8');
  }
}
function drawOre(P, c) {
  const r = c.r; P.poly([[5, 24], [4, 14], [10, 7], [20, 6], [27, 13], [28, 24], [20, 28], [10, 28]], (x, y) => pickRamp(['#1e1e28', '#34343f', '#4c4c5c', '#6c6c80', '#9494a8'], 0.8 - (x - 4) / 28 - (y - 6) / 40 + (pnoise2(x, y) - 0.5) * 0.4));
  for (let i = 0; i < 6; i++) { const x = r.int(7, 24), y = r.int(9, 24); P.sphere(x, y, 2.2, 2, ramp(c.hueCol, 5), {}); P.set(x - 1, y - 1, '#fff'); }
}
const pnoise2 = (x, y) => hash2(x >> 1, y >> 1, 3);
function drawHide(P, c) {
  const rp = c.leather ? LEATHER : ramp(c.hueCol, 5);
  P.poly([[7, 5], [12, 8], [20, 8], [25, 5], [29, 12], [25, 16], [26, 24], [29, 28], [22, 26], [16, 29], [10, 26], [3, 28], [6, 24], [7, 16], [3, 12]], (x, y) => pickRamp(rp, 0.8 - (x - 3) / 34 - (y - 5) / 60 + (pnoise2(x, y) - 0.5) * 0.35 + (bayer(x, y) - 0.5) * 0.1));
  P.line(10, 14, 14, 20, shade(rp[0], 0.1)); P.line(21, 12, 19, 22, shade(rp[0], 0.1)); P.set(10, 10, rp[4]); P.set(22, 10, rp[4]);
}
function drawBoneItem(P, c) {
  const B = ['#6a6250', '#9a9078', '#c8bea4', '#e4dcc4', '#f8f4e4'];
  P.tline(7, 25, 25, 7, 3.2, edgeShade(B)); for (const [x, y] of [[6, 22], [10, 27], [22, 5], [27, 10]]) P.sphere(x, y, 3, 3, B, {});
  P.tline(7, 9, 25, 25, 2.6, edgeShade(B, 0.8)); for (const [x, y] of [[6, 6], [9, 5], [24, 26], [27, 24]]) P.sphere(x, y, 2.6, 2.6, B, {});
}
function drawHerb(P, c) {
  const g = ramp(c.r.pick(['#3a9a3a', '#4aa84a', '#2e8a4a']), 5);
  P.tline(16, 29, 16, 10, 2, edgeShade(['#1a3a1a', '#2a5a2a', '#3a7a3a', '#5aa04a', '#8ad060']));
  for (let i = 0; i < 4; i++) { const y = 26 - i * 5, sg = i % 2 ? 1 : -1; P.tline(16, y, 16 + sg * 9, y - 5, 4, (t, s) => (t > 0.75 && Math.abs(s) > (1 - t) * 3.6 ? null : pickRamp(g, 0.85 - (s + 1) / 2 * 0.7))); P.tline(16, y, 16 + sg * 7, y - 4, 0.8, () => g[4]); }
  P.sphere(16, 8, 3.2, 3.2, ramp(c.hueCol, 5), {}); P.set(15, 7, '#fff'); for (const [x, y] of [[12, 6], [20, 6], [16, 4]]) P.sphere(x, y, 1.6, 1.6, ramp(c.hueCol, 5), {});
}
function drawCrystalIcon(P, c) {
  const rp = ramp(c.hueCol, 5); glowBlob(P, 16, 16, 14, c.hueCol, 0.25);
  for (const [x, w, h, t] of [[16, 9, 23, 0], [8, 6, 14, -2], [24, 6, 16, 2]]) { P.poly([[x - w / 2, 28], [x - w / 2 + 1 + t, 28 - h + 3], [x + t, 28 - h], [x + w / 2 + t - 1, 28 - h + 3], [x + w / 2, 28]], (X, Y) => { const k = (X - (x - w / 2)) / w; return pickRamp(rp, 0.96 - k * 0.9 + (Math.abs(k - 0.5) < 0.07 ? 0.12 : 0) + (bayer(X, Y) - 0.5) * 0.1); }); P.set(x - 1 + t, 28 - h + 4, '#fff'); }
}
function drawRune(P, c) {
  P.poly([[6, 4], [26, 4], [28, 8], [28, 26], [24, 29], [8, 29], [4, 26], [4, 8]], (x, y) => pickRamp(['#1e1e28', '#34343f', '#4c4c5c', '#6c6c80', '#8a8aa0'], 0.74 - (x - 4) / 40 - (y - 4) / 60 + (bayer(x, y) - 0.5) * 0.1));
  const col = c.hueCol, gl = shade(col, 0.4), seed = c.seed; glowBlob(P, 16, 16, 12, col, 0.18);
  const g = seed % 4;
  if (g === 0) { P.line(16, 7, 16, 25, gl); P.line(16, 7, 10, 14, gl); P.line(16, 12, 22, 19, gl); P.line(10, 22, 22, 22, gl); }
  else if (g === 1) { P.line(10, 8, 22, 8, gl); P.line(10, 8, 22, 24, gl); P.line(22, 8, 10, 24, gl); P.line(10, 16, 22, 16, gl); }
  else if (g === 2) { P.line(16, 6, 9, 24, gl); P.line(16, 6, 23, 24, gl); P.line(10, 18, 22, 18, gl); P.line(16, 6, 16, 26, mix(gl, '#000', 0.3)); }
  else { P.line(10, 7, 10, 25, gl); P.line(10, 7, 22, 16, gl); P.line(22, 16, 10, 25, gl); P.line(22, 7, 22, 12, gl); }
  P.rect(15, 15, 2, 2, '#ffffff');
}
function drawGem(P, c) {
  const rp = ramp(c.hueCol, 5), cx = 16;
  glowBlob(P, 16, 17, 14, c.hueCol, 0.22);
  const pts = [[8, 10], [24, 10], [29, 16], [16, 29], [3, 16]];
  P.poly(pts, (x, y) => pickRamp(rp, 0.6 + (x - 16) * -0.02 + (y < 16 ? 0.14 : -0.1) + (bayer(x, y) - 0.5) * 0.08));
  P.poly([[8, 10], [24, 10], [20, 16], [12, 16]], (x, y) => pickRamp(rp, 0.9 - (x - 8) * 0.03)); P.poly([[3, 16], [8, 10], [12, 16]], rp[3]); P.poly([[24, 10], [29, 16], [20, 16]], rp[2]);
  P.poly([[3, 16], [12, 16], [16, 29]], rp[2]); P.poly([[29, 16], [20, 16], [16, 29]], rp[0]); P.poly([[12, 16], [20, 16], [16, 29]], rp[1]);
  P.line(8, 10, 12, 16, rp[4]); P.set(10, 12, '#fff'); P.set(11, 12, '#fff'); sparkle(P, 25, 6, '#fff');
}
function drawCard(P, c) {
  P.rect(7, 3, 18, 26, (i, j) => (i < 1 || j < 1 || i > 16 || j > 24 ? GOLDR[3 - (i > 8 ? 1 : 0)] : '#1e1428')); P.rect(9, 5, 14, 22, (i, j) => pickRamp(c.hueRp, 0.55 - j / 70 - i / 60));
  P.rect(10, 6, 12, 12, (i, j) => (i === 0 || j === 0 || i === 11 || j === 11 ? c.hueRp[4] : pickRamp(shade(c.hueRp[2], -0.2) ? c.hueRp : c.hueRp, 0.3 + Math.hypot(i - 6, j - 6) * -0.02)));
  const g = c.seed % 3; if (g === 0) { P.poly([[16, 8], [20, 14], [16, 17], [12, 14]], '#fff6c0'); } else if (g === 1) { P.sphere(16, 12, 4, 4, GOLDR, {}); } else { P.line(11, 7, 21, 17, '#fff6c0'); P.line(21, 7, 11, 17, '#fff6c0'); }
  P.hline(10, 21, 12, GOLDR[3]); P.hline(11, 23, 10, GOLDR[2]); P.set(9, 5, '#fff'); P.set(22, 26, GOLDR[3]);
}
function drawScroll(P, c) {
  const pr = ['#8a7a58', '#b8a67a', '#d8c898', '#ecdfb4', '#faf0d0'];
  P.rect(8, 6, 17, 20, (i, j) => pickRamp(pr, 0.85 - i / 25 + (bayer(i, j) - 0.5) * 0.08)); P.ellipse(16, 6, 10, 3, (nx, ny) => pickRamp(pr, 0.9 - ny * 0.5)); P.ellipse(16, 26, 10, 3, (nx, ny) => pickRamp(pr, 0.55 - ny * 0.3));
  for (let i = 0; i < 5; i++) P.hline(10, 11 + i * 3, 8 + ((i * 5 + c.seed) % 6), '#4a3a28'); P.tline(8, 6, 8, 26, 3, edgeShade(pr)); P.tline(25, 6, 25, 26, 2, edgeShade(pr, 0.5));
  P.rect(12, 20, 8, 3, c.hueRp[3]); P.sphere(16, 21, 3, 3, ramp('#c82a34', 5), {});
}
function drawKey(P, c) {
  P.sphere(9, 10, 6, 6, GOLDR, {}); P.ellipse(9, 10, 2.6, 2.6, () => [0, 0, 0, 0] && null); for (let y = 7; y < 14; y++) for (let x = 6; x < 13; x++) if (Math.hypot(x + 0.5 - 9, y + 0.5 - 10) < 2.6) P.set(x, y, [0, 0, 0], 0);
  P.tline(12, 13, 26, 27, 3, edgeShade(GOLDR)); P.tline(21, 22, 26, 17, 3, edgeShade(GOLDR)); P.tline(24, 25, 29, 20, 3, edgeShade(GOLDR)); gemAt(P, 9, 6, 1, c.hueCol);
}
function drawOrb(P, c) {
  const rp = ramp(c.hueCol, 5); glowBlob(P, 16, 16, 15, c.hueCol, 0.3);
  P.sphere(16, 16, 11, 11, rp, { tex: (x, y) => 0.5 + Math.sin((x + y) * 0.6 + c.seed) * 0.4 }); P.ellipse(12, 11, 4, 2.4, (nx, ny) => (nx * nx + ny * ny < 0.9 ? '#ffffffcc'.slice(0, 7) : null)); P.set(20, 21, shade(rp[4], 0.3));
  P.line(10, 18, 14, 22, shade(rp[3], 0.3)); P.line(15, 22, 21, 20, rp[4]);
}
function drawCoin(P, c) {
  for (let i = 0; i < 3; i++) P.ellipse(16, 22 - i * 3, 9, 4, (nx, ny, x, y) => (ny > 0.2 && i < 2 ? GOLDR[1] : pickRamp(GOLDR, 0.6 - ny * 0.4 + (Math.hypot(nx, ny) > 0.78 ? 0.25 : 0))));
  P.ellipse(16, 13, 9, 9, (nx, ny, x, y) => { const d = Math.hypot(nx, ny); return d > 0.82 ? pickRamp(GOLDR, 0.95 - nx * 0.4 - ny * 0.4) : pickRamp(GOLDR, 0.62 - nx * 0.2 - ny * 0.3 + (bayer(x, y) - 0.5) * 0.08); });
  P.line(14, 8, 14, 18, GOLDR[1]); P.line(18, 8, 18, 18, GOLDR[1]); P.hline(12, 10, 8, GOLDR[4]); P.hline(12, 15, 8, GOLDR[1]); P.set(11, 8, '#fff');
}

// ---------------------------------------------------------------- skills
function aura(P, col) { glowBlob(P, 16, 16, 15, col, 0.22); }
function drawSkill(P, style, col, c) {
  const rp = ramp(col, 5), lt = rp[4], md = rp[3], dk = rp[1];
  aura(P, col);
  switch (style) {
    case 'slash': for (let k = 0; k < 3; k++) { let prev = bez(5, 7 + k * 2, 14, 12 + k * 2, 27, 27, 0); for (let i = 1; i <= 20; i++) { const p = bez(5, 7 + k * 2, 14, 12 + k * 2, 27, 27, i / 20); const w = (5 - k * 1.4) * Math.sin((i / 20) * Math.PI) + 0.6; P.tline(prev[0], prev[1], p[0], p[1], Math.max(1, w), (t, s) => pickRamp(rp, 0.95 - k * 0.15 - (s + 1) * 0.3)); prev = p; } } sparkle(P, 26, 6, '#fff'); break;
    case 'thrust': P.tline(3, 29, 24, 8, 4, (t, s) => pickRamp(rp, 0.9 - (s + 1) * 0.35)); P.poly([[22, 6], [30, 2], [26, 10]], lt); P.poly([[20, 12], [27, 5], [28, 12]], md); for (const o of [-5, 5]) P.tline(8 + o, 30 - o * 0.4, 18 + o, 20 - o * 0.4, 1, () => shade(md, -0.2)); P.set(29, 3, '#fff'); break;
    case 'arrow': P.tline(5, 27, 25, 7, 2, () => WOODR[4]); P.poly([[24, 3], [30, 2], [29, 8], [26, 9]].slice(0, 4), lt); P.poly([[21, 11], [27, 5], [26, 11]], md); P.poly([[3, 25], [8, 24], [10, 22], [6, 20]].slice(0, 3), '#e8e4d0'); P.poly([[3, 29], [7, 28], [4, 25]], '#e8e4d0'); P.poly([[6, 30], [9, 28], [5, 26]], md); break;
    case 'orb': P.sphere(16, 16, 10, 10, rp, { tex: (x, y) => 0.5 + Math.sin(x * 0.7 + y * 0.4) * 0.3 }); P.ellipse(12, 11, 4, 2.5, (nx, ny) => (nx * nx + ny * ny < 0.8 ? '#ffffff' : null)); for (let i = 0; i < 5; i++) P.set(16 + Math.cos(i * 1.3) * 13, 16 + Math.sin(i * 1.3) * 13, md); break;
    case 'nova': for (let a = 0; a < 16; a++) { const t = (a / 16) * 6.283; P.tline(16 + Math.cos(t) * 6, 16 + Math.sin(t) * 6, 16 + Math.cos(t) * 14, 16 + Math.sin(t) * 14, a % 2 ? 2 : 3, (tt, s) => pickRamp(rp, 0.95 - tt * 0.6)); } P.sphere(16, 16, 5, 5, rp, {}); P.set(14, 14, '#fff'); break;
    case 'ground': P.ellipse(16, 22, 14, 7, (nx, ny) => (Math.hypot(nx, ny) > 0.78 ? md : pickRamp(rp, 0.3 + (1 - Math.hypot(nx, ny)) * 0.5))); P.line(6, 22, 12, 18, '#2a1a10'); P.line(26, 22, 20, 17, '#2a1a10'); for (let i = 0; i < 5; i++) P.tline(9 + i * 4, 21, 10 + i * 4, 9 - (i % 2) * 3 - (i === 2 ? 4 : 0), 3, (t, s) => pickRamp(rp, 0.95 - t * 0.5 - (s + 1) * 0.2)); break;
    case 'dash': for (let i = 0; i < 4; i++) P.tline(4, 8 + i * 6, 18 - i % 2 * 4, 8 + i * 6, 2, (t, s) => (t < 0.2 ? null : pickRamp(rp, 0.4 + t * 0.5))); P.poly([[18, 6], [29, 16], [18, 26], [21, 16]], (x, y) => pickRamp(rp, 0.95 - (y - 6) * 0.03)); P.poly([[18, 6], [29, 16], [21, 16]], lt); break;
    case 'buff': P.poly([[16, 3], [27, 15], [20, 15], [20, 28], [12, 28], [12, 15], [5, 15]], (x, y) => pickRamp(rp, 0.95 - (x - 5) * 0.035 - (y - 3) * 0.015)); P.poly([[16, 6], [24, 14], [18, 14]], lt); for (const [x, y] of [[4, 24], [27, 22], [8, 29]]) sparkle(P, x, y, md); break;
    case 'heal': P.poly([[12, 4], [20, 4], [20, 12], [28, 12], [28, 20], [20, 20], [20, 28], [12, 28], [12, 20], [4, 20], [4, 12], [12, 12]], (x, y) => pickRamp(rp, 0.92 - (x - 4) * 0.02 - (y - 4) * 0.02 + (bayer(x, y) - 0.5) * 0.08)); P.rect(14, 6, 4, 20, (i, j) => (i < 1 ? '#ffffff' : null)); sparkle(P, 26, 6, '#fff'); sparkle(P, 6, 26, md); break;
    case 'summon': for (let a = 0; a < 40; a++) { const t = (a / 40) * 6.283; P.set(16 + Math.cos(t) * 12, 20 + Math.sin(t) * 6, a % 3 ? md : lt); P.set(16 + Math.cos(t) * 8, 20 + Math.sin(t) * 4, dk); } P.line(10, 22, 16, 16, md); P.line(22, 22, 16, 16, md); P.line(10, 22, 22, 22, md); P.tline(16, 20, 16, 6, 5, (t, s) => pickRamp(rp, 0.9 - t * 0.5)); P.ellipse(16, 6, 3, 3, lt); break;
    case 'beam': P.tline(3, 27, 29, 5, 7, (t, s) => pickRamp(rp, 0.98 - Math.abs(s) * 0.7)); P.tline(3, 27, 29, 5, 2.4, () => '#ffffff'); P.sphere(5, 25, 4, 4, rp, {}); sparkle(P, 28, 8, '#fff', true); break;
    case 'passive': P.ellipse(16, 16, 12, 12, (nx, ny) => (Math.hypot(nx, ny) > 0.82 ? lt : pickRamp(rp, 0.3 + (1 - Math.hypot(nx, ny)) * 0.3))); P.poly([[16, 6], [19, 13], [26, 13], [20, 18], [23, 26], [16, 21], [9, 26], [12, 18], [6, 13], [13, 13]], (x, y) => pickRamp(rp, 0.95 - (y - 6) * 0.03)); break;
    case 'shield': P.poly([[5, 5], [27, 5], [27, 17], [16, 29], [5, 17]], (x, y) => pickRamp(rp, 0.92 - (x - 5) / 30 - (y - 5) / 60 + (bayer(x, y) - 0.5) * 0.08)); P.poly([[8, 8], [24, 8], [24, 16], [16, 25], [8, 16]], (x, y) => pickRamp(rp, 0.5 - (x - 8) / 40)); P.line(16, 8, 16, 24, md); P.line(8, 14, 24, 14, md); P.hline(5, 5, 22, '#fff'); break;
    case 'drain': for (let a = 0; a < 50; a++) { const t = a / 50, r2 = 13 * (1 - t), ang = t * 11; P.sphere(16 + Math.cos(ang) * r2, 16 + Math.sin(ang) * r2, 1.6 + t * 0.6, 1.6 + t * 0.6, rp, {}); } P.poly([[16, 8], [21, 17], [16, 24], [11, 17]], (x, y) => pickRamp(['#3a0610', '#8a1018', '#d02030', '#ff5060'], 0.9 - (x - 11) * 0.06)); P.set(14, 15, '#fff'); break;
    case 'ultimate': for (let a = 0; a < 12; a++) { const t = (a / 12) * 6.283; P.tline(16, 16, 16 + Math.cos(t) * 15, 16 + Math.sin(t) * 15, a % 2 ? 2 : 4, (tt, s) => pickRamp(rp, 0.95 - tt * 0.5)); } P.sphere(16, 16, 8, 8, rp, {}); P.poly([[16, 9], [18, 14], [23, 14], [19, 17], [21, 22], [16, 19], [11, 22], [13, 17], [9, 14], [14, 14]], '#ffffff'); break;
    case 'movement': P.poly([[10, 8], [20, 6], [22, 18], [29, 22], [29, 27], [8, 27], [8, 20]], (x, y) => pickRamp(LEATHER, 0.85 - (x - 8) * 0.03 - (y - 6) * 0.02)); P.rect(8, 26, 22, 2, '#1a1014'); for (let k = 0; k < 4; k++) P.tline(3, 12 + k * 4, 11, 10 + k * 4, 2, (t) => pickRamp(rp, 0.35 + t * 0.6)); for (let k = 0; k < 3; k++) P.tline(22, 8 - k, 29 + k, 2 + k * 0, 3, (t, s) => pickRamp(['#d8d8e8', '#f4f4ff', '#ffffff'], 0.8 - (s + 1) * 0.3)); break;
  }
}

// ---------------------------------------------------------------- status
function drawStatus(P, id) {
  switch (id) {
    case 'burn': { const f = ['#8a1c06', '#e04a0c', '#ff8c1a', '#ffd040', '#fff6b0']; P.poly([[16, 2], [22, 10], [25, 17], [22, 26], [16, 29], [10, 26], [7, 17], [10, 11], [12, 14], [13, 8]], (x, y) => pickRamp(f, 0.8 - (y - 2) * 0.025 - Math.abs(x - 16) * 0.025 + (bayer(x, y) - 0.5) * 0.1)); P.poly([[16, 14], [20, 21], [16, 27], [12, 21]], (x, y) => pickRamp(f, 0.95 - (y - 14) * 0.02)); break; }
    case 'freeze': { const c = ['#4a88b8', '#7ac8ee', '#bfeaff', '#ffffff']; for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI; P.tline(16 - Math.cos(a) * 13, 16 - Math.sin(a) * 13, 16 + Math.cos(a) * 13, 16 + Math.sin(a) * 13, 3, (t, s) => pickRamp(c, 0.9 - (s + 1) * 0.3)); for (const sg of [-1, 1]) { const bx = 16 + Math.cos(a) * 8 * sg, by = 16 + Math.sin(a) * 8 * sg; P.tline(bx, by, bx + Math.cos(a + 0.9) * 4 * sg, by + Math.sin(a + 0.9) * 4 * sg, 2, () => c[2]); P.tline(bx, by, bx + Math.cos(a - 0.9) * 4 * sg, by + Math.sin(a - 0.9) * 4 * sg, 2, () => c[2]); } } P.sphere(16, 16, 3, 3, c, {}); break; }
    case 'poison': { const g = ['#1c3a0a', '#2e5a10', '#4a8a1c', '#7ad23a', '#c4ff7a']; P.poly([[16, 3], [24, 16], [25, 22], [21, 28], [11, 28], [7, 22], [8, 16]], (x, y) => pickRamp(g, 0.9 - (x - 7) / 22 - (y - 3) * 0.008 + (bayer(x, y) - 0.5) * 0.08)); P.rect(13, 16, 2, 2, '#0e1a08'); P.rect(18, 16, 2, 2, '#0e1a08'); P.rect(14, 21, 5, 1, '#0e1a08'); P.set(12, 13, '#fff'); break; }
    case 'stun': { const y = ['#8a5e10', '#c28c1a', '#f0c030', '#fff0a0']; for (let k = 0; k < 3; k++) { const a = k * 2.1 + 0.4, cx = 16 + Math.cos(a) * 9, cy = 15 + Math.sin(a) * 5; P.poly([[cx, cy - 5], [cx + 1.5, cy - 1.5], [cx + 5, cy], [cx + 1.5, cy + 1.5], [cx, cy + 5], [cx - 1.5, cy + 1.5], [cx - 5, cy], [cx - 1.5, cy - 1.5]], (x, yy) => pickRamp(y, 0.95 - (x - cx + 5) * 0.05)); } P.sphere(16, 22, 7, 5, ['#2a3a58', '#4a6a90', '#7a9ac0'], {}); break; }
    case 'slow': { const b = ['#1e3a5e', '#2e5a8e', '#4a82c0', '#8ab8e8', '#d0e8ff']; P.ellipse(16, 16, 12, 12, (nx, ny) => (Math.hypot(nx, ny) > 0.82 ? b[4] : pickRamp(b, 0.4 - nx * 0.15))); P.line(16, 16, 16, 8, '#fff'); P.line(16, 16, 22, 19, '#fff'); for (const y of [24, 27]) P.hline(8, y, 16, b[3]); P.poly([[10, 24], [16, 30], [22, 24]], b[2]); break; }
    case 'bleed': { const r = ['#3a0610', '#7a0c18', '#c01c2c', '#ff4a5c', '#ffb0b8']; for (const [x, y, s] of [[11, 14, 1], [21, 11, 0.8], [17, 22, 0.9]]) { P.poly([[x, y - 8 * s], [x + 5 * s, y + 1 * s], [x + 4 * s, y + 5 * s], [x, y + 7 * s], [x - 4 * s, y + 5 * s], [x - 5 * s, y + 1 * s]], (X, Y) => pickRamp(r, 0.9 - (X - x + 5) * 0.06 - (Y - y + 8) * 0.012)); P.set(x - 2 * s, y + 1, '#fff'); } break; }
    case 'silence': { P.ellipse(16, 17, 12, 9, (nx, ny) => pickRamp(['#5a1a2a', '#8a2a42', '#c04a68', '#f088a0'], 0.8 - ny * 0.5)); P.hline(5, 17, 22, '#2a0a14'); P.tline(5, 28, 27, 5, 3.4, (t, s) => pickRamp(['#400808', '#a01818', '#e03030'], 0.8 - (s + 1) * 0.4)); P.set(13, 14, '#fff'); break; }
    case 'fear': { const g = ['#4a4a62', '#7a7a96', '#aeaec8', '#dcdcf0', '#ffffff']; P.poly([[7, 28], [6, 14], [10, 6], [16, 4], [22, 6], [26, 14], [25, 28], [21, 24], [16, 28], [11, 24]], (x, y) => pickRamp(g, 0.9 - (x - 6) / 22 + (bayer(x, y) - 0.5) * 0.08)); P.ellipse(12, 14, 2.5, 3.5, '#10101a'); P.ellipse(20, 14, 2.5, 3.5, '#10101a'); P.ellipse(16, 21, 2.5, 3, '#10101a'); P.set(11, 12, '#fff'); P.set(19, 12, '#fff'); break; }
    case 'blind': { P.ellipse(16, 16, 13, 7, (nx, ny) => (Math.abs(nx) > 0.9 ? null : '#e8e4f0')); P.ellipse(16, 16, 5, 5, (nx, ny) => pickRamp(['#1e3a6a', '#3a68b0', '#7ab0f0'], 0.6 - ny * 0.4)); P.ellipse(16, 16, 2, 2, '#06060a'); P.hline(3, 16, 0, '#000'); P.tline(5, 28, 27, 4, 3.4, (t, s) => pickRamp(['#400808', '#a01818', '#e03030'], 0.8 - (s + 1) * 0.4)); break; }
    case 'root': { const w = ['#1a2a10', '#2e4a1a', '#4a7a2a', '#76ac44', '#a8d870']; for (let k = 0; k < 4; k++) { let prev = [8 + k * 5, 4]; for (let i = 1; i <= 14; i++) { const t = i / 14, p = [8 + k * 5 + Math.sin(t * 5 + k) * 3, 4 + t * 24]; P.tline(prev[0], prev[1], p[0], p[1], 3 - t * 1.6, edgeShade(w)); prev = p; } } P.ellipse(16, 29, 12, 2.5, (nx, ny) => (ny > 0 ? '#2a1a10' : '#4a2e1a')); for (const [x, y] of [[8, 10], [20, 14], [14, 22]]) P.tline(x, y, x + 5, y - 2, 2, () => w[4]); break; }
  }
}

// ---------------------------------------------------------------- UI + sins + elements + classes
function drawUI(P, id, c) {
  const G = GOLDR, S = ['#2a2a36', '#44445a', '#6a6a86', '#9a9ab8', '#d0d0e8'];
  switch (id) {
    case 'gear': { for (let k = 0; k < 8; k++) { const a = (k / 8) * 6.283; P.tline(16 + Math.cos(a) * 8, 16 + Math.sin(a) * 8, 16 + Math.cos(a) * 13, 16 + Math.sin(a) * 13, 5, edgeShade(S)); } P.sphere(16, 16, 10, 10, S, {}); for (let y = 11; y < 22; y++) for (let x = 11; x < 22; x++) if (Math.hypot(x + 0.5 - 16, y + 0.5 - 16) < 4) P.set(x, y, [0, 0, 0], 0); break; }
    case 'bag': P.poly([[8, 12], [24, 12], [28, 28], [4, 28]], (x, y) => pickRamp(LEATHER, 0.85 - (x - 4) / 28 - (y - 12) / 50 + (bayer(x, y) - 0.5) * 0.1)); P.ellipse(16, 11, 6, 4, (nx, ny) => LEATHER[2 + (ny < 0 ? 1 : 0)]); P.tline(10, 11, 22, 11, 3, () => LEATHER[1]); P.rect(14, 16, 4, 5, G[3]); P.line(12, 6, 20, 6, LEATHER[3]); P.line(12, 6, 10, 10, LEATHER[2]); P.line(20, 6, 22, 10, LEATHER[1]); break;
    case 'map': { const pr = ['#8a7a58', '#b8a67a', '#d8c898', '#ecdfb4', '#faf0d0']; P.poly([[3, 7], [11, 5], [21, 8], [29, 5], [29, 25], [21, 28], [11, 25], [3, 27]], (x, y) => pickRamp(pr, 0.85 - (x / 40) + (Math.abs(((x - 3) % 9)) < 1 ? -0.2 : 0))); P.line(11, 5, 11, 25, pr[1]); P.line(21, 8, 21, 28, pr[1]); P.line(8, 20, 14, 14, '#a82a2a'); P.line(14, 14, 18, 18, '#a82a2a'); P.line(15, 10, 21, 16, '#a82a2a'); P.line(21, 16, 25, 12, '#a82a2a'); break; }
    case 'sword': P.tline(5, 27, 26, 6, 4, edgeShade(S)); P.tline(27, 27, 6, 6, 4, edgeShade(S, 0.8)); P.tline(5, 22, 11, 28, 2, () => G[3]); P.tline(26, 22, 20, 28, 2, () => G[2]); break;
    case 'skills': P.poly([[16, 3], [20, 12], [29, 12], [22, 18], [25, 28], [16, 22], [7, 28], [10, 18], [3, 12], [12, 12]], (x, y) => pickRamp(G, 0.95 - (x - 3) * 0.03 - (y - 3) * 0.02)); break;
    case 'quest': P.rect(8, 4, 16, 24, (i, j) => pickRamp(['#8a7a58', '#b8a67a', '#d8c898', '#ecdfb4'], 0.85 - i / 20)); P.rect(14, 8, 4, 9, '#c82a34'); P.rect(14, 20, 4, 4, '#c82a34'); P.rect(14, 8, 1, 9, '#ff6a74'); break;
    case 'shield': P.poly([[5, 5], [27, 5], [27, 17], [16, 29], [5, 17]], (x, y) => pickRamp(S, 0.92 - (x - 5) / 30 - (y - 5) / 60 + (bayer(x, y) - 0.5) * 0.08)); P.poly([[9, 9], [23, 9], [23, 16], [16, 24], [9, 16]], (x, y) => pickRamp(['#5a0c18', '#a01c2c', '#d83a4c'], 0.8 - (x - 9) / 24)); break;
    case 'heart': P.poly([[16, 28], [4, 15], [4, 9], [9, 5], [14, 6], [16, 9], [18, 6], [23, 5], [28, 9], [28, 15]], (x, y) => pickRamp(['#5a0c18', '#a01c2c', '#d83a4c', '#ff6a7a', '#ffc0c8'], 0.95 - (x - 4) / 28 - (y - 5) / 40)); P.set(9, 9, '#fff'); P.set(10, 8, '#fff'); break;
    case 'mana': P.poly([[16, 3], [25, 17], [25, 22], [21, 28], [11, 28], [7, 22], [7, 17]], (x, y) => pickRamp(['#0e2a6a', '#1a4ab0', '#3a7aea', '#7ab4ff', '#d0e8ff'], 0.95 - (x - 7) / 22 - (y - 3) / 50)); P.set(12, 15, '#fff'); break;
    case 'close': P.tline(6, 6, 26, 26, 5, edgeShade(['#5a0c18', '#a01c2c', '#d83a4c', '#ff6a7a'])); P.tline(26, 6, 6, 26, 5, edgeShade(['#5a0c18', '#a01c2c', '#d83a4c', '#ff6a7a'], 0.8)); break;
    case 'lock': P.rect(7, 14, 18, 14, (i, j) => pickRamp(G, 0.85 - i / 30 - j / 40)); for (let a = 0; a < 40; a++) { const t = Math.PI + (a / 39) * Math.PI; P.sphere(16 + Math.cos(t) * 6, 14 + Math.sin(t) * 7, 2, 2, S, {}); } P.rect(15, 18, 3, 6, '#1a1008'); break;
    case 'chat': P.poly([[4, 6], [28, 6], [28, 21], [18, 21], [10, 28], [11, 21], [4, 21]], (x, y) => pickRamp(S, 0.9 - (y - 6) / 30)); for (const x of [10, 16, 22]) P.rect(x - 1, 12, 3, 3, '#2a2a36'); break;
    case 'character': P.sphere(16, 10, 6, 6, ['#8a5a3a', '#b88050', '#e0a878'], {}); P.poly([[5, 29], [8, 19], [24, 19], [27, 29]], (x, y) => pickRamp(S, 0.9 - (x - 5) / 26)); break;
    case 'coin': drawCoin(P, c); break;
    case 'star': P.poly([[16, 3], [20, 12], [29, 12], [22, 18], [25, 28], [16, 22], [7, 28], [10, 18], [3, 12], [12, 12]], (x, y) => pickRamp(G, 0.95 - (x - 3) * 0.03 - (y - 3) * 0.02)); break;
    case 'arrow-up': P.poly([[16, 4], [28, 18], [20, 18], [20, 28], [12, 28], [12, 18], [4, 18]], (x, y) => pickRamp(['#1a5a2a', '#2a9a44', '#5ad06a', '#a8ffb0'], 0.9 - (x - 4) / 28)); break;
    case 'arrow-down': P.poly([[16, 28], [28, 14], [20, 14], [20, 4], [12, 4], [12, 14], [4, 14]], (x, y) => pickRamp(['#5a0c18', '#a01c2c', '#d83a4c', '#ff8a96'], 0.9 - (x - 4) / 28)); break;
    case 'check': P.tline(5, 16, 12, 24, 5, edgeShade(['#1a5a2a', '#2a9a44', '#5ad06a', '#a8ffb0'])); P.tline(12, 24, 27, 7, 5, edgeShade(['#1a5a2a', '#2a9a44', '#5ad06a', '#a8ffb0'])); break;
    case 'trash': P.poly([[7, 9], [25, 9], [23, 28], [9, 28]], (x, y) => pickRamp(S, 0.85 - (x - 7) / 22)); P.rect(5, 6, 22, 3, S[3]); P.rect(13, 3, 6, 3, S[2]); for (const x of [12, 16, 20]) P.vline(x, 12, 13, S[0]); break;
    case 'plus': P.rect(13, 5, 6, 22, (i) => pickRamp(G, 0.9 - i * 0.1)); P.rect(5, 13, 22, 6, (i, j) => pickRamp(G, 0.9 - j * 0.1)); break;
    case 'minus': P.rect(5, 13, 22, 6, (i, j) => pickRamp(G, 0.9 - j * 0.1)); break;
    case 'search': for (let a = 0; a < 40; a++) { const t = (a / 40) * 6.283; P.sphere(13 + Math.cos(t) * 8, 13 + Math.sin(t) * 8, 2, 2, S, {}); } P.tline(19, 19, 27, 27, 4, edgeShade(WOODR)); P.ellipse(13, 13, 6, 6, (nx, ny) => (nx + ny < -0.5 ? '#bfe8ff' : '#6aa8d8')); break;
    case 'sound': P.poly([[4, 12], [10, 12], [17, 6], [17, 26], [10, 20], [4, 20]], (x, y) => pickRamp(S, 0.9 - (x - 4) / 16)); for (const r of [6, 10]) for (let a = -0.8; a < 0.8; a += 0.1) P.set(17 + Math.cos(a) * r, 16 + Math.sin(a) * r * 1.2, S[4]); break;
    case 'save': P.rect(5, 5, 22, 22, (i, j) => pickRamp(S, 0.8 - j / 50 - i / 60)); P.rect(9, 5, 14, 8, '#d0d0e8'); P.rect(9, 18, 14, 9, '#1e1e28'); P.rect(19, 6, 3, 5, '#44445a'); break;
  }
}
function drawSin(P, sin) {
  const col = SIN_HEX[sin], rp = ramp(col, 5), lt = rp[4], md = rp[3], dk = rp[1], dd = rp[0];
  glowBlob(P, 16, 16, 15, col, 0.25);
  switch (sin) {
    case 'pride': // crown
      P.poly([[4, 25], [4, 10], [10, 17], [16, 6], [22, 17], [28, 10], [28, 25]], (x, y) => pickRamp(rp, 0.95 - (x - 4) / 28 - (y - 6) / 50 + (bayer(x, y) - 0.5) * 0.08)); P.rect(4, 22, 24, 4, (i) => pickRamp(rp, 0.8 - i / 40)); for (const [x, y] of [[4, 9], [16, 5], [28, 9]]) P.sphere(x, y, 2.2, 2.2, ['#fff', '#fff', '#fff'], {}); for (const x of [10, 16, 22]) P.set(x, 23, '#fff'); break;
    case 'greed': // coin stack / dollar
      P.ellipse(16, 16, 12, 12, (nx, ny) => (Math.hypot(nx, ny) > 0.8 ? pickRamp(rp, 0.95 - nx * 0.4 - ny * 0.4) : pickRamp(rp, 0.55 - nx * 0.2 - ny * 0.2))); P.tline(16, 6, 16, 26, 2, () => dd); P.line(21, 11, 11, 11, dd); P.line(11, 11, 11, 15, dd); P.line(11, 15, 21, 17, dd); P.line(21, 17, 21, 21, dd); P.line(21, 21, 11, 21, dd); P.set(9, 9, '#fff'); break;
    case 'lust': // heart with thorn vine & flame
      P.poly([[16, 29], [3, 15], [3, 9], [8, 4], [14, 5], [16, 8], [18, 5], [24, 4], [29, 9], [29, 15]], (x, y) => pickRamp(rp, 0.95 - (x - 3) / 28 - (y - 4) / 40 + (bayer(x, y) - 0.5) * 0.08)); P.tline(5, 26, 27, 8, 1.6, () => '#2a6a2a'); for (const [x, y] of [[10, 20], [16, 15], [22, 11]]) { P.poly([[x, y], [x + 2, y - 5], [x + 3, y]], '#4aa83a'); } P.set(9, 9, '#fff'); P.set(10, 8, '#fff'); break;
    case 'envy': // eye
      P.ellipse(16, 16, 14, 8, (nx, ny) => (Math.abs(nx) > 0.92 ? null : pickRamp(['#a0b8a8', '#d8ece0', '#f4fff8'], 0.75 - ny * 0.4))); P.ellipse(16, 16, 6, 6, (nx, ny) => pickRamp(rp, 0.75 - nx * 0.25 - ny * 0.3)); P.rect(15, 11, 2, 10, '#06180c'); P.set(13, 13, '#fff'); P.line(2, 16, 8, 11, dd); P.line(30, 16, 24, 11, dd); P.line(3, 17, 9, 22, dd); P.line(29, 17, 23, 22, dd); break;
    case 'gluttony': // maw with fangs
      P.ellipse(16, 17, 13, 11, (nx, ny) => (Math.hypot(nx, ny) > 0.85 ? pickRamp(rp, 0.8 - nx * 0.3 - ny * 0.3) : pickRamp(['#2a0606', '#5a1010', '#8a1c1c'], 0.5 - ny * 0.4))); for (let x = 7; x <= 23; x += 4) { P.poly([[x, 7], [x + 3, 7], [x + 1.5, 13]], '#fff8e8'); P.poly([[x + 1, 28], [x + 4, 28], [x + 2.5, 22]], '#f0e8d4'); } P.ellipse(16, 19, 5, 3.5, '#c83a4a'); break;
    case 'wrath': // flame / fist-fire
      P.poly([[16, 2], [23, 10], [27, 18], [24, 27], [16, 30], [8, 27], [5, 18], [9, 11], [12, 14], [12, 7]], (x, y) => pickRamp(rp, 0.8 - (y - 2) * 0.02 - Math.abs(x - 16) * 0.025 + (bayer(x, y) - 0.5) * 0.1)); P.poly([[16, 13], [20, 21], [16, 28], [12, 21]], (x, y) => pickRamp(['#ff8c1a', '#ffd040', '#fff6b0'], 0.9 - (y - 13) * 0.04)); P.line(11, 12, 14, 15, dd); P.line(21, 12, 18, 15, dd); break;
    case 'sloth': // crescent moon + zzz
      P.ellipse(14, 17, 11, 11, (nx, ny) => (Math.hypot(nx + 0.45, ny + 0.1) < 0.85 ? null : pickRamp(rp, 0.9 - nx * 0.4 - ny * 0.3))); for (const [x, y, s] of [[20, 5, 4], [24, 10, 5], [27, 17, 6]]) { P.hline(x, y, s, lt); P.line(x + s - 1, y, x, y + s - 1, lt); P.hline(x, y + s - 1, s, lt); } break;
  }
}
function drawElement(P, e) {
  const col = ELEMENT_HEX[e]; drawSkill(P, e === 'physical' ? 'slash' : e === 'lightning' ? 'beam' : e === 'earth' ? 'ground' : e === 'wind' ? 'dash' : e === 'holy' ? 'heal' : e === 'dark' ? 'drain' : e === 'arcane' ? 'orb' : e === 'ice' ? 'nova' : e === 'fire' ? 'nova' : 'orb', col, {});
}
function drawClass(P, cls) {
  const cols = { swordsman: '#d85a4a', archer: '#58b84a', mage: '#5a8aff', assassin: '#a060d8', paladin: '#f0c030', necromancer: '#5ad8a8' }, col = cols[cls], rp = ramp(col, 5);
  glowBlob(P, 16, 16, 15, col, 0.2);
  P.ellipse(16, 16, 13, 13, (nx, ny) => (Math.hypot(nx, ny) > 0.85 ? pickRamp(rp, 0.95 - nx * 0.4 - ny * 0.4) : pickRamp(['#14121c', '#201c2c'], 0.5 - ny * 0.3)));
  const w = { swordsman: () => P.tline(9, 23, 22, 10, 3, edgeShade(rp)), archer: () => { P.tline(8, 22, 23, 9, 1.6, () => rp[4]); P.poly([[22, 6], [26, 6], [24, 11]], rp[3]); P.tline(9, 9, 9, 22, 1, () => rp[2]); }, mage: () => { P.tline(9, 24, 21, 12, 2, () => rp[2]); P.sphere(22, 10, 4, 4, rp, {}); }, assassin: () => { P.tline(9, 23, 18, 14, 2.4, edgeShade(rp)); P.tline(23, 23, 14, 14, 2.4, edgeShade(rp, 0.7)); }, paladin: () => { P.rect(14, 8, 4, 16, rp[3]); P.rect(10, 12, 12, 4, rp[3]); P.set(14, 8, rp[4]); }, necromancer: () => { P.sphere(16, 15, 6, 6, ['#8a8270', '#c8c0a8', '#f0e8d4'], {}); P.rect(13, 15, 2, 3, '#101018'); P.rect(17, 15, 2, 3, '#101018'); P.hline(13, 21, 6, '#c8c0a8'); } };
  w[cls]();
}

// ---------------------------------------------------------------- dispatch
const ITEM_DRAW = {
  sword: drawSword, weapon: drawSword, greatsword: drawGreatsword, dagger: drawDagger, bow: drawBow, crossbow: drawCrossbow, staff: drawStaff, wand: drawWand, mace: drawMace, hammer: drawHammer, spear: drawSpear, scythe: drawScythe,
  tome: (P, c) => drawTome(P, c, 'tome'), book: (P, c) => drawTome(P, c, 'book'), 'shield-sword': drawShieldSword, claws: drawClaws, armor: drawArmor, helm: drawHelm, gloves: drawGloves, boots: drawBoots, belt: drawBelt, ring: drawRing, amulet: drawAmulet, potion: drawPotion, food: drawFood,
  ore: drawOre, hide: drawHide, bone: drawBoneItem, herb: drawHerb, crystal: drawCrystalIcon, rune: drawRune, gem: drawGem, card: drawCard, scroll: drawScroll, key: drawKey, orb: drawOrb, coin: drawCoin,
};
const LEATHER_KINDS = new Set(['gloves', 'boots', 'hide']);

function frameIcon(P, rarity, framed = true) {
  const out = new Pix(32, 32), rc = RARITY_HEX[Math.max(0, Math.min(6, rarity | 0))], rr = rarity | 0;
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    const edge = Math.min(x, y, 31 - x, 31 - y);
    let base = mix('#1a1622', '#0c0a12', y / 31);
    if (rr >= 1 && edge < 6) base = mix(base, rc, (0.05 + rr * 0.03) * (1 - edge / 6) * 2.2);
    if (rr >= 4) base = mix(base, rc, 0.05 + 0.05 * Math.max(0, 1 - Math.hypot(x - 16, y - 16) / 16));
    out.set(x, y, base);
  }
  // radial inner glow behind glyph for higher rarities
  // border
  const dk = shade(rc, -0.55), lt = shade(rc, 0.18);
  for (let i = 0; i < 32; i++) { out.set(i, 0, dk); out.set(i, 31, dk); out.set(0, i, dk); out.set(31, i, dk); }
  for (let i = 1; i < 31; i++) { out.set(i, 1, i < 16 ? lt : rc); out.set(1, i, i < 16 ? lt : rc); out.set(i, 30, shade(rc, -0.25)); out.set(30, i, shade(rc, -0.25)); }
  for (const [x, y] of [[0, 0], [31, 0], [0, 31], [31, 31]]) out.set(x, y, [0, 0, 0], 0);
  for (const [x, y] of [[1, 1], [30, 1], [1, 30], [30, 30]]) out.set(x, y, shade(rc, 0.35));
  if (rr >= 3) for (let i = 2; i < 30; i++) { if (i % 3) { out.blend(i, 2, rc, 0.35); out.blend(2, i, rc, 0.35); } }
  if (rr >= 5) for (const [x, y] of [[3, 3], [28, 3], [3, 28], [28, 28]]) { out.set(x, y, '#ffffff'); out.set(x + (x < 16 ? 1 : -1), y, rc); out.set(x, y + (y < 16 ? 1 : -1), rc); }
  if (rr === 6) for (let i = 2; i < 30; i++) { out.blend(i, 31 - 2, mix('#ffe9a0', '#b0e8ff', (i % 8) / 8), 0.7); }
  out.draw(P, 0, 0);
  return out;
}
function shrink(P, size) {
  if (size === 32) return P;
  if (size > 32) { // whole-number scale only (uneven nearest-neighbour duplication looks like blur); the remainder becomes transparent padding
    const m = Math.floor(size / 32), big = m === 1 ? P : P.resize(32 * m, 32 * m); if (32 * m === size) return big;
    const out = new Pix(size, size), o = (size - 32 * m) >> 1; for (let y = 0; y < 32 * m; y++) for (let x = 0; x < 32 * m; x++) { const p = big.get(x, y); if (p[3]) out.set(x + o, y + o, [p[0], p[1], p[2]], p[3]); } return out;
  }
  const out = new Pix(size, size), k = 32 / size;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let r = 0, g = 0, b = 0, a = 0, n = 0;
    for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) { const p = P.get(Math.floor(x * k + i), Math.floor(y * k + j)); r += p[0] * p[3]; g += p[1] * p[3]; b += p[2] * p[3]; a += p[3]; n++; }
    if (a > 0 && a / n >= 110) out.set(x, y, [r / a, g / a, b / a], 255); } // hard alpha: no half-transparent fringe pixels
  return out;
}

function parseSkill(kind) {
  const toks = kind.replace(/^skill-/, '').split('-');
  let style = null, elem = null; for (const t of toks) { if (SKILL_STYLES.includes(t)) style ||= t; else if (ELEMENT_HEX[t]) elem ||= t; }
  return { style: style || (elem ? ({ fire: 'nova', ice: 'nova', lightning: 'beam', poison: 'drain', holy: 'heal', dark: 'drain', arcane: 'orb', earth: 'ground', wind: 'dash', physical: 'slash' })[elem] : 'orb'), elem };
}

export function makeIcon(kind = 'sword', opts = {}, size = 32) {
  const { seed = 1, hue = 210, rarity } = opts || {};
  const s = (seed >>> 0) + 1, r = rng(s * 7919 + [...kind].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 3));
  const rar = Math.max(0, Math.min(6, (rarity ?? 0) | 0));
  const P = new Pix(32, 32);
  const metBase = METAL_BASE[rar], m = ramp(metBase, 5);
  const hueRp = ramp(hsl(hue, 0.62, 0.46), 5), hueCol = hsl(hue, 0.78, 0.55);
  const c = { m, r, seed: s, hueRp, hueCol, metCol: hsl((hue + 40) % 360, 0.7, 0.55), leather: LEATHER_KINDS.has(kind) && rar < 3, a: [] };
  let framed = opts.frame, group = 'item';
  if (kind.startsWith('skill-') || ELEMENTS.includes(kind)) {
    group = 'skill'; const { style, elem } = parseSkill(kind.startsWith('skill-') ? kind : 'skill-' + kind);
    drawSkill(P, style, elem ? ELEMENT_HEX[elem] : hsl(hue, 0.8, 0.58), c);
  } else if (kind.startsWith('status-') || STATUS_IDS.includes(kind)) { group = 'status'; drawStatus(P, kind.replace('status-', '')); }
  else if (kind.startsWith('ui-')) { group = 'ui'; drawUI(P, kind.slice(3), c); }
  else if (kind.startsWith('sin-')) { group = 'sin'; drawSin(P, kind.slice(4)); }
  else if (kind.startsWith('element-')) { group = 'skill'; drawElement(P, kind.slice(8)); }
  else if (kind.startsWith('class-')) { group = 'ui'; drawClass(P, kind.slice(6)); }
  else {
    const fn = ITEM_DRAW[kind]; if (!fn) throw new Error('unknown icon kind: ' + kind);
    fn(P, c);
  }
  P.outline(null, -0.75);
  let out = P;
  if (framed === undefined) framed = group === 'item' || group === 'skill';
  if (framed) out = frameIcon(P, group === 'skill' && rarity === undefined ? 0 : rar);
  return shrink(out, size).toCanvas();
}
