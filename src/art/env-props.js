// ENV agent: world props (trees, rocks, structures...). Per-pixel, top-left lighting, auto sel-outline + contact shadow.
import { mkCanvas } from '../core/canvas.js';
import { rng } from '../core/rng.js';
import { C, mix, shade, hsl, toHSL, ramp, pickRamp, hash2, pnoise, bayer, Pix } from './env-color.js';

const WOOD = ['#241408', '#42291a', '#62402a', '#845a3a', '#a87c52'];
const STONE = ['#26262f', '#3e3e4c', '#585868', '#78788a', '#9c9cb0'];
const LEAF = ['#123a1a', '#1c5426', '#2a7432', '#3e9442', '#64b858'];
const IRON = ['#1c1c26', '#34343f', '#50505e', '#74748a', '#a4a4bc'];
const GOLD = ['#5a3a08', '#8a5e10', '#c28c1a', '#f0c030', '#fff0a0'];
const SAND = ['#8a6a3a', '#b08a50', '#cca868', '#e4c888', '#f8e6b0'];
const BONE = ['#6a6250', '#9a9078', '#c8bea4', '#e4dcc4', '#f8f4e4'];
const ICE = ['#3a6a9a', '#5a9aca', '#8accea', '#bce8fa', '#f2fcff'];
const FLAME = ['#8a1c06', '#e04a0c', '#ff8c1a', '#ffd040', '#fff6b0'];
const tint = (rp, hue, sat = null) => rp.map((c) => { const [, s, l] = toHSL(c); return hsl(hue, sat ?? s, l); });
const jit = (rp, r, a = 0.06) => rp.map((c) => shade(c, r.range(-a, a)));

// ---- shape helpers
function cyl(P, x, y, w, h, rp, tex = 0.3, s = 0) { // vertical lit cylinder
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const n = (i + 0.5) / w; let l = 0.88 - n * 0.8;
    l += (pnoise((x + i) / 8, (y + j) / 14, 8, s) - 0.5) * tex + (bayer(x + i, y + j) - 0.5) * 0.1;
    P.set(x + i, y + j, pickRamp(rp, l));
  }
}
function box(P, x, y, w, h, d, rp, side = true) { // y = top of top-face; top face height d, front face height h
  P.rect(x, y, w, d, (i, j) => pickRamp(rp, 0.78 + (bayer(x + i, y + j) - 0.5) * 0.1 - (i / w) * 0.08));
  P.rect(x, y + d, w, h, (i, j) => pickRamp(rp, 0.5 - (i / w) * 0.22 - (j / h) * 0.18 + (bayer(x + i, y + j) - 0.5) * 0.1));
  P.hline(x, y, w, rp[4]); P.hline(x, y + d, w, rp[3]); P.vline(x, y + d, h, rp[3]);
  P.hline(x, y + d + h - 1, w, rp[0]);
  if (side) P.vline(x + w - 1, y + d, h, rp[1]);
}
function planksV(P, x, y, w, h, rp, r) {
  for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) {
    const k = (i / 3) | 0, edge = i % 3 === 2;
    let l = 0.52 + hash2(k, 0, 5) * 0.28 + (i % 3 === 0 ? 0.12 : 0) - (edge ? 0.34 : 0) - (j / h) * 0.15;
    P.set(x + i, y + j, pickRamp(rp, l));
  }
}
const leafTex = (s) => (x, y) => pnoise(x / 3, y / 3, 16, s);

// ---- trees
function treeTrunk(P, cx, base, top, w, rp, s) {
  for (let y = top; y <= base; y++) {
    const rw = w + (y > base - 5 ? Math.floor((y - (base - 5)) / 1.5) : 0);
    cyl(P, cx - Math.floor(rw / 2), y, rw, 1, rp, 0.5, s);
  }
  for (let y = top; y < base - 2; y += 4) { P.set(cx - 1 + (y % 3), y, rp[0]); }
}
const TREE_H = 64;
function treeOak(P, r, s) {
  const rp = jit(tint(LEAF, r.range(95, 125)), r), wd = jit(WOOD, r);
  treeTrunk(P, 24, 58, 34, 6, wd, s);
  P.line(24, 40, 16, 33, wd[1]); P.line(25, 40, 33, 32, wd[2]);
  const blobs = [[24, 20, 15, 13, 0], [12, 30, 11, 9, 0], [36, 30, 11, 9, 0], [17, 15, 10, 9, 1], [32, 15, 10, 9, 1], [24, 11, 9, 8, 1], [22, 30, 12, 8, 0]];
  const dark = rp.map((c) => shade(c, -0.12));
  for (const [x, y, rx, ry, hi] of blobs) P.sphere(x, y, rx, ry, hi ? rp : dark, { tex: leafTex(s) });
  for (let i = 0; i < 14; i++) { const x = r.int(8, 40), y = r.int(5, 30); if (P.alpha(x, y) && bayer(x, y) < 0.6) P.set(x, y, rp[4]); }
  P.outline();
  P.shadow(24, 58, 14, 4, 0.35);
}
function treePine(P, r, s, snow = false) {
  const rp = jit(tint(LEAF, r.range(130, 150), 0.5), r, 0.03).map((c) => shade(c, -0.18)), wd = WOOD;
  treeTrunk(P, 24, 59, 48, 5, wd, s);
  const tiers = [[8, 20, 10], [16, 26, 14], [24, 32, 17], [34, 40, 21]];
  for (const [ty, by, hw] of tiers.reverse()) { // draw bottom tier first
    P.poly([[24, ty - 6], [24 + hw, by], [24 - hw, by]], (x, y) => {
      const t = (y - (ty - 6)) / (by - ty + 6), edge = Math.abs(x - 24) / (hw * t + 0.01);
      let l = 0.62 - (x - 24) / (hw * 2.4) - edge * 0.12 + (bayer(x, y) - 0.5) * 0.18 + (y > by - 3 ? -0.2 : 0);
      if (snow && y < ty + (by - ty) * 0.5 + Math.abs(x - 24) * -0.3 + 4 && edge < 0.8 + pnoise(x / 4, y / 4, 8, s) * 0.2) return pickRamp(['#9ab4d0', '#c8dcf0', '#ffffff'], l + 0.2);
      return pickRamp(rp, l);
    });
  }
  P.outline(); P.shadow(24, 59, 12, 3.5, 0.35);
}
function treeBirch(P, r, s) {
  const rp = jit(tint(LEAF, r.range(70, 90), 0.6), r, 0.05).map((c) => shade(c, 0.08));
  for (let y = 30; y <= 58; y++) { const rw = 4 + (y > 54 ? 1 : 0); for (let i = 0; i < rw; i++) P.set(22 + i, y, pickRamp(['#8a8a90', '#d8d8d8', '#f4f4f0'], 0.9 - (i / rw) * 0.85 + (bayer(22 + i, y) - 0.5) * 0.1)); }
  for (let y = 33; y < 58; y += 5) { const o = r.int(0, 2); P.hline(22 + o, y, 3, '#2a2a30'); P.set(23 + o, y + 1, '#2a2a30'); }
  P.line(24, 38, 17, 28, '#d8d8d0'); P.line(25, 36, 32, 27, '#b8b8b8');
  for (const [x, y, rx, ry] of [[24, 18, 11, 10], [14, 25, 8, 7], [34, 25, 8, 7], [20, 12, 8, 7], [30, 13, 8, 7]]) P.sphere(x, y, rx, ry, rp, { tex: leafTex(s) });
  P.outline(); P.shadow(24, 58, 11, 3.5, 0.35);
}
function treeWillow(P, r, s) {
  const rp = jit(tint(LEAF, 105, 0.45), r, 0.04), wd = WOOD;
  treeTrunk(P, 24, 58, 30, 7, wd, s); P.line(24, 34, 14, 26, wd[2]); P.line(26, 34, 34, 26, wd[1]);
  for (const [x, y, rx, ry] of [[24, 18, 16, 10], [12, 24, 9, 7], [36, 24, 9, 7]]) P.sphere(x, y, rx, ry, rp, { tex: leafTex(s) });
  for (let x = 6; x < 43; x += 2) { const len = r.int(10, 24), c = x % 4 === 0 ? rp[2] : rp[1]; for (let k = 0; k < len; k++) { const y = 22 + k; if (P.alpha(x, y) < 255 || k > 6) P.set(x + Math.round(Math.sin(k / 4 + x) * 0.8), y, k % 3 === 2 ? rp[3] : c); } }
  P.outline(); P.shadow(24, 58, 14, 4, 0.35);
}
function treeDead(P, r, s) {
  const wd = ['#1a1412', '#2e2420', '#4a3c34', '#6a5a4c', '#8a7a68'];
  treeTrunk(P, 24, 58, 30, 6, wd, s);
  const br = (x, y, ang, len, w) => { if (len < 4) return; const x2 = x + Math.cos(ang) * len, y2 = y + Math.sin(ang) * len; P.tline(x, y, x2, y2, w, (t, sd) => pickRamp(wd, 0.7 - sd * 0.4 + (bayer(x, y) - 0.5) * 0.1)); br(x2, y2, ang - r.range(0.3, 0.8), len * 0.7, Math.max(1, w - 1)); br(x2, y2, ang + r.range(0.3, 0.8), len * 0.65, Math.max(1, w - 1)); };
  br(24, 34, -Math.PI / 2 - 0.5, 14, 3); br(25, 36, -Math.PI / 2 + 0.6, 13, 3); br(24, 30, -Math.PI / 2, 12, 2);
  P.outline(); P.shadow(24, 58, 11, 3.5, 0.35);
}
function treePalm(P, r, s) {
  const wd = ['#4a3420', '#6a4c2e', '#8a6a42', '#a88a58', '#c8a870'];
  for (let t = 0; t <= 1; t += 0.03) { const x = 22 + Math.sin(t * 2.2) * 6, y = 58 - t * 34; P.rect(Math.round(x), Math.round(y), 5, 2, (i, j) => (i < 2 ? wd[3] : i < 4 ? wd[2] : wd[1])); if (Math.round(t * 33) % 4 === 0) P.hline(Math.round(x), Math.round(y), 5, wd[0]); }
  const cx = 28, cy = 24, lf = ['#143a1c', '#1e5a26', '#2e7c32', '#48a444', '#80d060'];
  for (let k = 0; k < 7; k++) { const a = -Math.PI + (k / 6) * Math.PI * 1.1 - 0.05, len = r.int(14, 19); P.tline(cx, cy, cx + Math.cos(a) * len, cy + Math.sin(a) * len * 0.55 + len * 0.45, 4, (t, sd) => pickRamp(lf, 0.85 - t * 0.35 - sd * 0.35 - (Math.abs(sd) > 0.7 ? 0.2 : 0))); }
  P.sphere(cx, cy, 3, 3, ['#4a3216', '#6a4c26', '#8a6a3a'], {});
  P.outline(); P.shadow(24, 58, 10, 3, 0.35);
}
function stump(P, r, s) {
  const wd = jit(WOOD, r); cyl(P, 5, 8, 14, 9, wd, 0.5, s); P.ellipse(12, 8, 7, 3.5, (nx, ny) => { const d = Math.hypot(nx, ny * 1.0); return d > 0.9 ? wd[3] : Math.floor(d * 5) % 2 ? wd[4] : mix(wd[4], wd[3], 0.5); }); P.outline(); P.shadow(12, 17, 8, 2, 0.35);
}
function logProp(P, r, s) {
  const wd = jit(WOOD, r); for (let y = 6; y < 16; y++) for (let x = 4; x < 28; x++) { const n = (y - 6) / 10; P.set(x, y, pickRamp(wd, 0.9 - n * 0.85 + (pnoise(x / 4, y / 1.5, 8, s) - 0.5) * 0.3 + (bayer(x, y) - 0.5) * 0.08)); }
  P.ellipse(5, 11, 2.5, 5, (nx, ny) => Math.hypot(nx, ny) > 0.55 ? wd[4] : wd[3]); P.outline(); P.shadow(16, 16, 12, 2, 0.35);
}

// ---- rocks & plants
function rock(P, r, s, w, h, hue = null, moss = false, rp0 = STONE) {
  const rp = hue === null ? jit(rp0, r) : tint(rp0, hue, 0.15);
  const cx = w / 2, cy = h * 0.58;
  const pts = []; const n = 9; for (let i = 0; i < n; i++) { const a = (i / n) * 6.283, k = r.range(0.82, 1.08); pts.push([cx + Math.cos(a) * (w / 2 - 1) * k, cy + Math.sin(a) * (h * 0.5) * k * (Math.sin(a) < 0 ? 1.1 : 0.9)]); }
  P.poly(pts, (x, y) => { const nx = (x - cx) / (w / 2), ny = (y - cy) / (h / 2); let l = 0.55 - nx * 0.3 - ny * 0.4 + (pnoise(x / 4, y / 4, 8, s) - 0.5) * 0.55 + (bayer(x, y) - 0.5) * 0.12; return pickRamp(rp, l); });
  for (let i = 0; i < Math.max(1, w / 12); i++) { const x = r.int(3, w - 4), y = r.int(2, h - 4); P.line(x, y, x + r.int(-2, 2), y + 3, rp[0]); P.set(x + 1, y, rp[4]); }
  if (moss) for (let x = 2; x < w - 2; x++) for (let y = 0; y < h * 0.5; y++) if (P.alpha(x, y) && pnoise(x / 3, y / 3, 8, s + 3) > 0.58) P.set(x, y, pickRamp(['#2a5a28', '#3e7e34', '#64a84a'], 0.6 + (bayer(x, y) - 0.5) * 0.8));
  P.outline(); P.shadow(cx, h - 1, w * 0.42, 2, 0.35);
}
function bush(P, r, s, berry = false, w = 24, h = 20) {
  const rp = jit(tint(LEAF, r.range(100, 130)), r);
  for (const [x, y, rx, ry] of [[w * 0.3, h * 0.62, w * 0.3, h * 0.3], [w * 0.7, h * 0.62, w * 0.3, h * 0.3], [w * 0.5, h * 0.4, w * 0.34, h * 0.34]]) P.sphere(x, y, rx, ry, rp, { tex: leafTex(s) });
  if (berry) for (let i = 0; i < 7; i++) { const x = r.int(4, w - 5), y = r.int(5, h - 5); if (P.alpha(x, y)) { P.set(x, y, '#e8304a'); P.set(x + 1, y, '#a01a30'); P.set(x, y - 1, '#ff8a9a'); } }
  P.outline(); P.shadow(w / 2, h - 1, w * 0.4, 2.2, 0.35);
}
function flowers(P, r, s) {
  for (let i = 0; i < 9; i++) { const x = r.int(2, 21), y = r.int(5, 13), c = r.pick(['#e8304a', '#f6d23a', '#f4f4ff', '#6a8aff', '#ff8ad0']); P.vline(x, y, 4, '#2e6e2a'); P.set(x - 1, y + 2, '#4a9a3a'); P.set(x, y - 1, c); P.set(x - 1, y, c); P.set(x + 1, y, c); P.set(x, y, '#ffe066'); }
  P.outline();
}
function mushroomBig(P, r, s) {
  const c = r.pick(['#c8302a', '#7a4ac8', '#d8782a']); const rp = ramp(c, 5);
  cyl(P, 12, 16, 7, 14, ['#6a5a48', '#9a8a70', '#c8bca0', '#e8dcc0', '#f8f0dc'], 0.2, s);
  P.ellipse(15, 14, 13, 9, (nx, ny, x, y) => { if (ny > 0.55) return null; const l = 0.55 - nx * 0.3 - ny * 0.5 + (bayer(x, y) - 0.5) * 0.1; return pickRamp(rp, l); });
  for (const [x, y] of [[9, 8], [16, 6], [21, 11], [12, 12]]) { P.set(x, y, '#fff'); P.set(x + 1, y, '#fff'); P.set(x, y + 1, '#e8e0d0'); }
  P.hline(3, 18, 24, shade(c, -0.5)); P.outline(); P.shadow(15, 31, 9, 2, 0.35);
}
function mushrooms(P, r, s) {
  for (const [x, y, k] of [[6, 18, 1], [14, 20, 1.3], [21, 17, 0.9]]) {
    const c = r.pick(['#c8302a', '#d8a02a', '#a04ac8']); const rp = ramp(c, 5); const cw = Math.round(4 * k);
    P.rect(x - 1, y - 3, 3, 6, (i) => (i === 0 ? '#f0e8d4' : '#b8ac90'));
    P.ellipse(x, y - 4, cw + 1, cw, (nx, ny, X, Y) => ny > 0.4 ? null : pickRamp(rp, 0.6 - nx * 0.3 - ny * 0.4 + (bayer(X, Y) - 0.5) * 0.1)); P.set(x - 1, y - 6, '#fff');
  }
  P.outline(); P.shadow(14, 24, 11, 2, 0.35);
}
function cactus(P, r, s) {
  const rp = ['#14422a', '#1e6a3a', '#2e8c46', '#52b05a', '#8cd878'];
  const arm = (x0, y0, x1, y1) => { P.tline(x0, y0, x1, y0, 4, (t, sd) => pickRamp(rp, 0.7 - sd * 0.4)); P.tline(x1, y0, x1, y1, 4, (t, sd) => pickRamp(rp, 0.75 - sd * 0.4)); };
  cyl(P, 12, 6, 8, 34, rp, 0.1, s); arm(12, 22, 6, 12); arm(20, 18, 27, 10);
  for (let y = 8; y < 38; y += 3) { P.set(13 + (y % 6 === 2 ? 1 : 0), y, '#e8f0b0'); P.set(18, y + 1, rp[0]); } P.set(13, 6, '#ff6a8a');
  P.outline(); P.shadow(16, 40, 9, 2.5, 0.35);
}
function drybush(P, r) { for (let i = 0; i < 9; i++) P.line(12, 18, 12 - 9 + i * 2 + r.int(-1, 1), 4 + r.int(0, 8), i % 2 ? '#8a6a34' : '#5a4220'); P.shadow(12, 19, 8, 2, 0.35); }
function iceSpike(P, r, s) {
  for (const [x, w, h] of [[14, 9, 34], [6, 6, 20], [23, 6, 24]]) {
    P.poly([[x - w / 2, 38], [x - 1, 38 - h], [x + 1, 38 - h], [x + w / 2, 38]], (X, Y) => { const t = (X - (x - w / 2)) / w; let l = 0.95 - t * 0.75 + (bayer(X, Y) - 0.5) * 0.1; if (Math.abs(t - 0.5) < 0.06) l += 0.15; return pickRamp(ICE, l); });
    P.set(x - 1, 38 - h + 3, '#fff');
  }
  P.outline(); P.shadow(14, 39, 12, 2.5, 0.35);
}
function lavaRock(P, r, s) {
  const rp = ['#0e080c', '#1c1218', '#2c2028', '#443540', '#5c4a56'];
  rock(P, r, s, 28, 24, null, false, rp);
  for (let i = 0; i < 4; i++) { let x = r.int(5, 22), y = r.int(5, 10); for (let k = 0; k < 7; k++) { if (P.alpha(x, y)) P.set(x, y, k % 2 ? '#ffb030' : '#ff6a1a'); y++; x += r.int(-1, 1); } }
}
function crystal(P, r, s, f = 0, hue = null) {
  const c = hue === null ? r.pick(['#5ad8ff', '#c070ff', '#ff6a9a', '#6aff9a']) : hsl(hue, 0.9, 0.6), rp = ramp(c, 5);
  for (const [x, w, h, tilt] of [[16, 10, 30, 0], [7, 7, 18, -3], [25, 7, 22, 3]]) {
    P.poly([[x - w / 2, 38], [x - w / 2 + 1 + tilt, 38 - h + 4], [x + tilt, 38 - h], [x + w / 2 + tilt - 1, 38 - h + 4], [x + w / 2, 38]], (X, Y) => { const t = (X - (x - w / 2)) / w; return pickRamp(rp, 0.95 - t * 0.9 + (bayer(X, Y) - 0.5) * 0.12 + (t > 0.45 && t < 0.55 ? 0.12 : 0)); });
    P.set(x - 1 + tilt, 38 - h + 5, '#fff');
  }
  P.outline(); const g = 0.25 + 0.15 * Math.sin(f * 1.57); for (let y = 0; y < P.h; y++) for (let x = 0; x < P.w; x++) if (!P.alpha(x, y)) { const d = Math.min(...[[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]].map(([a, b]) => P.alpha(a, b) ? 0 : 9)); if (d === 0) P.blend(x, y, c, 0.0); }
  P.shadow(16, 39, 12, 2.5, 0.35);
}
function bones(P, r) {
  for (let i = 0; i < 4; i++) { const x = r.int(4, 18), y = r.int(8, 15), a = r.range(-0.6, 0.6); const x2 = x + Math.cos(a) * 10, y2 = y + Math.sin(a) * 4; P.tline(x, y, x2, y2, 2, (t, sd) => pickRamp(BONE, 0.9 - sd * 0.5)); P.sphere(x, y, 2, 2, BONE, {}); P.sphere(x2, y2, 2, 2, BONE, {}); }
  P.sphere(14, 11, 5, 4.5, BONE, {}); P.rect(11, 11, 2, 2, '#1c1620'); P.rect(15, 11, 2, 2, '#1c1620'); P.hline(12, 15, 4, BONE[1]); P.outline(); P.shadow(14, 17, 12, 2, 0.35);
}
function skullPile(P, r) {
  for (const [x, y, k] of [[8, 15, 4.5], [20, 15, 4.5], [14, 9, 5], [14, 18, 4.5], [5, 20, 4], [23, 21, 4]]) { P.sphere(x, y, k, k * 0.9, BONE, {}); P.rect(x - 2, y, 2, 2, '#1c1620'); P.rect(x + 1, y, 2, 2, '#1c1620'); P.set(x, y + 2, '#1c1620'); }
  P.outline(); P.shadow(14, 25, 13, 2.5, 0.35);
}

// ---- structures
function pillar(P, r, s, broken = false) {
  const rp = jit(STONE, r), top = broken ? 18 : 6;
  box(P, 2, 40, 18, 5, 2, rp); cyl(P, 5, top, 12, 38 - top, rp, 0.2, s);
  for (let x = 7; x < 16; x += 3) for (let y = top + 2; y < 38; y++) if (P.alpha(x, y)) P.set(x, y, shade(P.get(x, y), -0.12));
  if (!broken) { box(P, 2, 2, 18, 3, 2, rp); } else { for (let x = 5; x < 17; x++) { const h = r.int(0, 3); for (let y = top; y < top + h; y++) P.set(x, y, [0, 0, 0], 0); } P.rect(2, 44, 6, 3, rp[3]); }
  P.outline(); P.shadow(11, 46, 11, 2.5, 0.35);
}
function statue(P, r, s, angel = false) {
  const rp = jit(angel ? tint(STONE, 230, 0.12).map((c) => shade(c, 0.2)) : STONE, r);
  box(P, 4, 44, 24, 5, 3, rp); box(P, 7, 40, 18, 4, 2, rp);
  const body = (x, y, w, h) => cyl(P, x, y, w, h, rp, 0.15, s);
  body(11, 22, 10, 18); P.sphere(16, 15, 4.5, 5, rp, {});
  if (angel) { for (const sg of [-1, 1]) for (let k = 0; k < 5; k++) { P.tline(16 + sg * 5, 24, 16 + sg * (11 + k * 1.2), 8 + k * 4, 3, (t, sd) => pickRamp(rp, 0.85 - sd * 0.3 - k * 0.04 - (sg > 0 ? 0.2 : 0))); } P.ellipse(16, 8, 5, 1.6, null || ((nx, ny) => nx * nx + ny * ny > 0.5 ? '#ffe680' : null)); }
  else { P.tline(11, 24, 7, 36, 3, (t, sd) => pickRamp(rp, 0.75 - sd * 0.4)); P.tline(21, 24, 24, 30, 3, (t, sd) => pickRamp(rp, 0.6 - sd * 0.4)); P.tline(25, 30, 25, 16, 2, (t) => IRON[3]); P.set(25, 15, IRON[4]); P.rect(14, 38, 4, 2, rp[1]); P.hline(13, 22, 6, rp[4]); }
  P.outline(); P.shadow(16, 50, 14, 3, 0.35);
}
function obelisk(P, r, s) {
  const rp = ['#14141e', '#22222e', '#343446', '#4c4c64', '#6c6c88'];
  P.poly([[3, 56], [5, 10], [11, 2], [17, 10], [19, 56]], (x, y) => pickRamp(rp, 0.85 - (x - 3) / 20 + (bayer(x, y) - 0.5) * 0.1));
  box(P, 0, 52, 22, 5, 3, rp);
  for (let y = 14; y < 48; y += 7) { P.set(11, y, '#8af'); P.set(10, y + 1, '#6ad'); P.set(12, y + 1, '#6ad'); P.set(11, y + 2, '#8af'); P.set(11, y + 3, '#4ac'); }
  P.outline(); P.shadow(11, 58, 12, 3, 0.35);
}
function gravestone(P, r, s, kind = 'round') {
  const rp = jit(STONE, r);
  if (kind === 'cross') { box(P, 6, 14, 6, 16, 1, rp); box(P, 1, 17, 16, 5, 1, rp); box(P, 2, 28, 14, 4, 2, rp); }
  else { P.poly([[3, 28], [3, 10], [5, 6], [9, 4], [13, 6], [15, 10], [15, 28]], (x, y) => pickRamp(rp, 0.8 - (x - 3) / 14 + (bayer(x, y) - 0.5) * 0.1 - (y > 24 ? 0.1 : 0))); box(P, 1, 28, 16, 3, 2, rp); P.vline(9, 10, 6, rp[1]); P.hline(7, 12, 5, rp[1]); }
  if (r.chance(0.5)) for (let x = 3; x < 15; x++) if (P.alpha(x, 29) && r.chance(0.5)) P.set(x, 29, '#3e7e34');
  P.outline(); P.shadow(9, 33, 9, 2, 0.35);
}
function coffin(P, r, s) {
  const rp = jit(WOOD, r); P.poly([[10, 4], [22, 4], [27, 12], [22, 38], [10, 38], [5, 12]], (x, y) => pickRamp(rp, 0.78 - (x - 5) / 26 + (bayer(x, y) - 0.5) * 0.1));
  P.poly([[10, 7], [22, 7], [24, 12], [21, 34], [11, 34], [8, 12]], (x, y) => pickRamp(rp, 0.55 - (x - 8) / 40)); P.line(16, 10, 16, 26, GOLD[3]); P.line(12, 15, 20, 15, GOLD[3]);
  P.outline(); P.shadow(16, 39, 12, 2.5, 0.35);
}
function altar(P, r, s) {
  const rp = ['#241e34', '#3a3052', '#524470', '#6e5e92', '#9486b8'];
  box(P, 2, 10, 38, 14, 6, rp); box(P, 6, 6, 30, 4, 4, rp);
  P.rect(8, 6, 26, 2, '#7a0c18'); P.hline(8, 6, 26, '#c02030');
  for (const x of [14, 28]) { P.rect(x, 0, 2, 6, '#e8e0c4'); P.set(x, -1 < 0 ? 0 : 0, '#fff'); P.set(x + 1, 0, '#ffd060'); }
  P.hline(2, 33, 38, rp[0]); P.outline(); P.shadow(21, 35, 20, 3, 0.35);
}
function throne(P, r, s) {
  const rp = jit(['#2a0a10', '#4e1220', '#781c30', '#a02a44', '#cc4a62'], r, 0.03);
  box(P, 6, 36, 28, 10, 3, STONE);
  P.poly([[8, 38], [8, 8], [12, 2], [20, 0], [28, 2], [32, 8], [32, 38]], (x, y) => pickRamp(IRON, 0.7 - (x - 8) / 40 + (bayer(x, y) - 0.5) * 0.1));
  P.rect(11, 8, 18, 28, (i, j) => pickRamp(rp, 0.55 - i / 40 + (bayer(i, j) - 0.5) * 0.1)); box(P, 6, 26, 28, 8, 4, GOLD.map((c) => shade(c, -0.1)));
  P.rect(8, 22, 4, 14, IRON[3]); P.rect(28, 22, 4, 14, IRON[2]); for (const x of [10, 30]) { P.set(x, 0, '#ffd040'); P.set(x, 1, GOLD[3]); }
  P.sphere(20, 6, 2, 2, GOLD, {}); P.outline(); P.shadow(20, 47, 16, 3, 0.35);
}
function well(P, r, s) {
  const rp = jit(STONE, r); P.ellipse(12, 24, 12, 7, (nx, ny) => pickRamp(rp, 0.5 - nx * 0.25 - ny * 0.3));
  P.ellipse(12, 22, 12, 7, (nx, ny, x, y) => (nx * nx + ny * ny > 0.55 ? pickRamp(rp, 0.75 - nx * 0.25 + (bayer(x, y) - 0.5) * 0.1) : '#101826'));
  P.ellipse(12, 23, 7, 3.5, (nx, ny) => (ny < -0.3 ? '#2a4a78' : '#162842'));
  for (const x of [1, 21]) P.rect(x, 4, 3, 22, (i) => pickRamp(WOOD, 0.8 - i * 0.25)); P.rect(1, 2, 23, 4, (i, j) => pickRamp(WOOD, 0.7 - j * 0.15));
  P.poly([[0, 2], [12, -3 < 0 ? 0 : 0], [25, 2]], '#7a2a1a'); P.line(12, 6, 12, 18, '#c8b890'); P.rect(10, 18, 5, 4, WOOD[3]);
  P.outline(); P.shadow(12, 31, 13, 3, 0.35);
}
function fountain(P, r, s, f = 0) {
  const rp = jit(STONE, r), w = ['#2a6aa0', '#4a96cc', '#8accea', '#d8f4ff'];
  P.ellipse(24, 34, 22, 11, (nx, ny, x, y) => pickRamp(rp, 0.38 - nx * 0.2 - ny * 0.2 + (bayer(x, y) - 0.5) * 0.1));
  P.ellipse(24, 32, 22, 11, (nx, ny, x, y) => (nx * nx + ny * ny > 0.62 ? pickRamp(rp, 0.8 - nx * 0.2) : pickRamp(w, 0.35 + Math.sin((x + y * 1.4) * 0.9 + f * 1.57) * 0.3)));
  cyl(P, 21, 12, 7, 20, rp, 0.15, s); P.ellipse(24, 14, 10, 4, (nx, ny) => (nx * nx + ny * ny > 0.5 ? rp[4] : w[1]));
  for (let k = 0; k < 6; k++) { const a = (k / 6) * 6.28 + f * 0.6; for (let t = 0; t < 6; t++) P.set(24 + Math.cos(a) * t * 1.6, 12 - t * 1.4 + t * t * 0.34, w[3 - (t > 3 ? 1 : 0)]); }
  P.set(24, 5 + (f % 2), '#fff'); P.set(23, 8, w[3]); P.set(25, 8 + (f % 2), w[3]);
  P.outline(); P.shadow(24, 43, 24, 3, 0.35);
}
function chest(P, r, s, open = false) {
  const rp = jit(WOOD, r, 0.04);
  P.rect(1, 6, 14, 9, (i, j) => pickRamp(rp, 0.6 - i / 30 - j / 30 + (i % 4 === 0 ? 0.12 : 0)));
  P.hline(1, 14, 14, rp[0]);
  if (!open) { P.rect(1, 2, 14, 5, (i, j) => pickRamp(rp, 0.8 - i / 30 - j / 12)); P.hline(1, 2, 14, rp[4]); P.hline(2, 1, 12, rp[3]); }
  else { P.rect(2, 0, 12, 4, (i, j) => pickRamp(rp, 0.35 - j / 12)); P.hline(2, 0, 12, rp[2]); P.rect(2, 5, 12, 3, '#120a06'); P.rect(3, 4, 10, 2, '#ffd060'); P.hline(4, 4, 3, '#fff6b0'); P.set(8, 3, '#fff'); }
  for (const x of [3, 12]) { P.vline(x, open ? 6 : 1, open ? 9 : 14, IRON[3]); P.vline(x + 1, open ? 6 : 1, open ? 9 : 14, IRON[1]); }
  P.rect(7, open ? 8 : 5, 3, 4, GOLD[3]); P.set(8, open ? 9 : 6, GOLD[0]); P.set(7, open ? 8 : 5, GOLD[4]);
  P.hline(1, 6, 14, IRON[3]);
  P.outline(); P.shadow(8, 15, 8, 1.8, 0.35);
}
function barrel(P, r, s) {
  const rp = jit(WOOD, r); for (let y = 2; y < 24; y++) { const bulge = Math.sin(((y - 2) / 22) * Math.PI), hw = 6 + Math.round(bulge * 2); for (let x = 8 - hw; x < 8 + hw; x++) { const n = (x - (8 - hw)) / (hw * 2); P.set(x, y, pickRamp(rp, 0.9 - n * 0.85 + (x % 3 === 0 ? -0.08 : 0) + (bayer(x, y) - 0.5) * 0.08)); } }
  for (const y of [6, 18]) for (let x = 0; x < 16; x++) if (P.alpha(x, y)) P.set(x, y, IRON[Math.max(1, 3 - (x > 9 ? 2 : 0))]);
  P.ellipse(8, 3, 6.5, 2.2, (nx, ny) => (nx * nx + ny * ny > 0.7 ? rp[2] : rp[4])); P.outline(); P.shadow(8, 24, 8, 2, 0.35);
}
function crate(P, r, s) {
  const rp = jit(WOOD, r); box(P, 1, 2, 18, 15, 3, rp);
  for (let k = 0; k < 15; k++) { P.set(2 + k, 5 + k % 15, shade(rp[0], 0.05)); }
  P.rect(1, 5, 18, 2, rp[1]); P.rect(1, 15, 18, 2, rp[1]); P.vline(1, 5, 15, rp[4]); P.outline(); P.shadow(10, 22, 10, 2, 0.35);
}
function anvil(P, r, s) {
  P.rect(5, 15, 14, 5, (i, j) => pickRamp(IRON, 0.55 - i / 30)); P.poly([[2, 8], [22, 8], [18, 14], [6, 14]], (x, y) => pickRamp(IRON, 0.9 - (x - 2) / 25 - (y - 8) / 16)); P.poly([[22, 8], [30, 9], [22, 12]], IRON[3]); P.hline(2, 8, 20, IRON[4]);
  box(P, 4, 20, 16, 4, 2, WOOD); P.outline(); P.shadow(16, 27, 12, 2.5, 0.35);
}
function stall(P, r, s) {
  const c = r.pick([['#a8242e', '#f0e8d4'], ['#2a5aa8', '#f0e8d4'], ['#2a8a4a', '#f0e8d4']]);
  box(P, 4, 26, 36, 8, 4, WOOD); P.rect(4, 14, 3, 22, (i) => WOOD[3 - i]); P.rect(37, 14, 3, 22, (i) => WOOD[2 - i]);
  for (let i = 0; i < 9; i++) P.poly([[2 + i * 4.5, 4], [2 + (i + 1) * 4.5, 4], [4 + (i + 1) * 4.2, 15], [4 + i * 4.2, 15]], (x, y) => pickRamp(ramp(i % 2 ? c[1] : c[0], 5), 0.8 - (x / 50) - (y - 4) / 30));
  for (let i = 0; i < 9; i++) { P.set(Math.round(4 + i * 4.2 + 2), 16, i % 2 ? c[1] : c[0]); }
  for (let i = 0; i < 5; i++) P.sphere(10 + i * 6, 25, 2.2, 2.2, ramp(r.pick(['#e8304a', '#f6c030', '#58b848', '#e87a2a']), 5), {});
  P.outline(); P.shadow(22, 36, 21, 3, 0.35);
}
function signpost(P, r) {
  const rp = jit(WOOD, r); P.rect(7, 8, 3, 18, (i) => pickRamp(rp, 0.8 - i * 0.3)); P.poly([[1, 4], [14, 4], [17, 8], [14, 12], [1, 12]], (x, y) => pickRamp(rp, 0.85 - (x / 24) - (y - 4) / 16)); P.hline(2, 6, 10, rp[1]); P.hline(2, 9, 8, rp[1]); P.outline(); P.shadow(8, 26, 6, 1.5, 0.35);
}
function banner(P, r, s, hue = null) {
  const c = hue === null ? r.pick(['#a8242e', '#2a4aa8', '#6a2aa8', '#b8861c']) : hsl(hue, 0.6, 0.38), rp = ramp(c, 5);
  P.rect(7, 0, 2, 40, (i) => pickRamp(WOOD, 0.7 - i * 0.3)); P.hline(2, 3, 12, GOLD[3]); P.set(1, 3, GOLD[4]); P.set(14, 3, GOLD[4]);
  P.poly([[3, 4], [13, 4], [13, 26], [8, 22], [3, 26]], (x, y) => pickRamp(rp, 0.78 - (x - 3) / 14 + Math.sin(y * 0.5) * 0.05 - (y - 4) / 50));
  P.sphere(8, 12, 2.5, 2.5, GOLD, {}); P.line(8, 15, 8, 20, GOLD[3]); P.outline(); P.shadow(8, 40, 5, 1.5, 0.35);
}
function lamp(P, r, s, f = 0) {
  P.rect(5, 12, 3, 26, (i) => pickRamp(IRON, 0.8 - i * 0.3)); box(P, 2, 36, 9, 3, 1, IRON);
  P.rect(2, 4, 9, 9, (i, j) => (i === 0 || i === 8 || j === 0 || j === 8 ? IRON[2] : pickRamp(FLAME, 0.7 + Math.sin(f) * 0.1 - Math.hypot(i - 4, j - 4) * 0.1))); P.poly([[1, 4], [12, 4], [6, 0]], IRON[3]);
  for (let y = 0; y < 20; y++) for (let x = -2; x < 16; x++) { const d = Math.hypot(x - 6.5, y - 7); if (d < 9 && !P.alpha(x, y)) P.blend(x, y, '#ffd060', 0.16 * (1 - d / 9)); }
  P.outline(); P.shadow(6, 39, 6, 1.5, 0.35);
}
function torch(P, r, s, f = 0) {
  P.rect(5, 12, 3, 12, (i) => pickRamp(WOOD, 0.8 - i * 0.3)); P.rect(4, 11, 5, 3, IRON[3]); P.hline(4, 11, 5, IRON[4]);
  const o = [0, -1, 0, 1][f % 4], h = [7, 8, 7, 6][f % 4];
  P.ellipse(6.5, 8, 4, h, (nx, ny) => pickRamp(FLAME, 0.72 - Math.hypot(nx, ny + 0.2) * 0.7 + (ny < -0.5 ? 0.1 : 0))); P.set(6 + o, 8 - h - 1 > 0 ? 8 - h : 1, FLAME[3]);
  for (let y = 0; y < 20; y++) for (let x = -2; x < 14; x++) { const d = Math.hypot(x - 6.5, y - 7); if (d < 9 && !P.alpha(x, y)) P.blend(x, y, '#ff9a30', 0.15 * (1 - d / 9)); }
  P.outline(); P.shadow(6, 24, 4, 1.2, 0.3);
}
function brazier(P, r, s, f = 0) {
  box(P, 2, 12, 16, 6, 3, IRON); P.rect(7, 18, 6, 8, (i) => IRON[3 - (i > 3 ? 2 : 0)]); box(P, 4, 26, 12, 2, 1, IRON);
  const h = [8, 10, 9, 7][f % 4]; P.ellipse(10, 10, 6, h, (nx, ny) => pickRamp(FLAME, 0.7 - Math.hypot(nx, ny + 0.1) * 0.6)); P.set(10 + (f % 2), 10 - h, FLAME[3]);
  P.outline(); P.shadow(10, 29, 9, 2, 0.35);
}
function campfire(P, r, s, f = 0) {
  for (const [a, y] of [[-0.4, 0], [0.4, 0]]) P.tline(8 - 7 * Math.cos(a), 14 + y - 3, 8 + 7 * Math.cos(a), 14 + y + 2, 3, (t, sd) => pickRamp(WOOD, 0.75 - sd * 0.35));
  for (let i = 0; i < 7; i++) P.sphere(2 + i * 2 + (i % 2), 16, 2, 1.6, STONE, {});
  const h = [9, 11, 10, 8][f % 4], w = [4.5, 4, 5, 4][f % 4];
  P.ellipse(8, 10, w, h, (nx, ny) => pickRamp(FLAME, 0.7 - Math.hypot(nx, ny + 0.05) * 0.75 + (ny > 0.4 ? -0.1 : 0.05)));
  P.set(8 + (f % 3) - 1, 10 - h - 1, FLAME[2]); P.set(5 + f % 2, 2 + f % 3, FLAME[3]);
  for (let y = 0; y < 22; y++) for (let x = -4; x < 20; x++) { const d = Math.hypot(x - 8, (y - 10) * 0.9); if (d < 11 && !P.alpha(x, y)) P.blend(x, y, '#ff8a2a', 0.16 * (1 - d / 11)); }
  P.outline(); P.shadow(8, 18, 9, 2, 0.35);
}
function portal(P, r, s, f = 0, hue = 270) {
  const rp = ramp(hsl(hue, 0.8, 0.5), 5);
  P.ellipse(16, 24, 16, 22, (nx, ny, x, y) => { const d = Math.hypot(nx, ny); if (d > 0.82) return pickRamp(STONE, 0.7 - nx * 0.3 + (bayer(x, y) - 0.5) * 0.1); const sw = Math.sin(d * 14 - f * 1.57 + Math.atan2(ny, nx) * 2); return pickRamp(rp, 0.4 + sw * 0.28 + (1 - d) * 0.35); });
  for (let k = 0; k < 6; k++) { const a = f * 0.5 + k * 1.05, d = 0.2 + (k % 3) * 0.2; P.set(16 + Math.cos(a) * d * 14, 24 + Math.sin(a) * d * 20, '#fff'); }
  for (let a = 0; a < 20; a++) { const t = (a / 20) * 6.28; P.set(16 + Math.cos(t) * 13.5, 24 + Math.sin(t) * 19.5, hsl(hue, 0.9, a % 2 ? 0.75 : 0.5)); }
  P.outline(); P.shadow(16, 45, 14, 2.5, 0.4);
  for (let y = 0; y < 48; y++) for (let x = 0; x < 32; x++) { if (!P.alpha(x, y)) { const d = Math.hypot((x - 16) / 18, (y - 24) / 25); if (d < 1.15 && d > 0.9) P.blend(x, y, hsl(hue, 0.9, 0.6), 0.14); } }
}
function gate(P, r, s) {
  const rp = jit(STONE, r); box(P, 0, 8, 12, 34, 5, rp); box(P, 36, 8, 12, 34, 5, rp); box(P, 0, 2, 48, 7, 5, rp);
  P.rect(12, 14, 24, 32, (i, j) => (j < 0 ? 0 : '#0a0810')); P.poly([[12, 14], [36, 14], [36, 12], [12, 12]], rp[2]);
  for (let x = 13; x < 36; x += 3) { P.vline(x, 14, 30, IRON[3]); P.vline(x + 1, 14, 30, IRON[1]); } for (const y of [20, 34]) P.hline(12, y, 24, IRON[2]);
  P.outline(); P.shadow(24, 46, 24, 3, 0.35);
}
function fence(P, r) {
  const rp = jit(WOOD, r); for (const x of [1, 13]) { P.rect(x, 2, 3, 12, (i) => pickRamp(rp, 0.85 - i * 0.3)); P.set(x + 1, 1, rp[4]); } for (const y of [5, 10]) P.rect(0, y, 16, 2, (i, j) => pickRamp(rp, 0.75 - j * 0.3)); P.outline(); P.shadow(8, 14, 8, 1.5, 0.3);
}
function bridge(P, r) {
  for (let y = 0; y < 16; y++) for (let x = 0; x < 32; x++) { const pl = (x / 4) | 0, ex = x % 4 === 3; P.set(x, y, ex ? WOOD[0] : pickRamp(WOOD, 0.5 + hash2(pl, 0, 3) * 0.3 + (x % 4 === 0 ? 0.1 : 0) + (bayer(x, y) - 0.5) * 0.05)); }
  P.hline(0, 0, 32, WOOD[4]); P.rect(0, 14, 32, 2, WOOD[1]); for (const x of [2, 29]) { P.rect(x, 0, 2, 16, WOOD[3]); }
  P.outline(); P.shadow(16, 16, 15, 1.5, 0.2);
}
function haystack(P, r) { const hy = ['#8a6a1a', '#b08a24', '#d4aa3a', '#ecc85a', '#fce488']; P.ellipse(16, 20, 14, 16, (nx, ny, x, y) => { if (ny < -0.6 && Math.abs(nx) > 0.6) return null; return pickRamp(hy, 0.6 - nx * 0.28 - ny * 0.25 + (Math.sin(x * 1.7 + y * 0.9) > 0.4 ? 0.12 : -0.05)); }); P.outline(); P.shadow(16, 34, 15, 3, 0.35); }
function tent(P, r) { const c = r.pick(['#a82a2a', '#2a6aa8', '#8a6a2a']), rp = ramp(c, 5); P.poly([[2, 40], [24, 4], [46, 40]], (x, y) => pickRamp(rp, 0.8 - Math.abs(x - 24) / 40 * (x < 24 ? -1 : 1) * 0.9 - (y - 4) / 60 + (x < 24 ? 0.12 : -0.12))); P.poly([[18, 40], [24, 20], [30, 40]], '#140c10'); P.line(24, 4, 24, 0, WOOD[3]); P.set(25, 0, '#ffd040'); P.outline(); P.shadow(24, 41, 23, 3, 0.35); }
function cauldron(P, r, s, f = 0) {
  P.ellipse(12, 16, 11, 10, (nx, ny, x, y) => (ny < -0.45 ? null : pickRamp(IRON, 0.7 - nx * 0.4 - ny * 0.3 + (bayer(x, y) - 0.5) * 0.1))); P.ellipse(12, 9, 10, 3.5, (nx, ny) => (nx * nx + ny * ny > 0.65 ? IRON[4] : pickRamp(['#2a6a2a', '#4aa83a', '#8ae860'], 0.5 + Math.sin(nx * 5 + f) * 0.3)));
  for (const x of [5, 18]) P.rect(x, 25, 2, 4, IRON[1]); for (let k = 0; k < 3; k++) { const x = 8 + ((k * 4 + f * 2) % 10), y = 7 - ((f + k) % 3); P.set(x, y, '#c8ff90'); } P.outline(); P.shadow(12, 29, 11, 2, 0.35);
}
function bookshelf(P, r) {
  box(P, 0, 0, 28, 36, 3, WOOD); for (const y of [4, 15, 26]) { P.rect(2, y + 3, 24, 8, '#120a06'); let x = 3; while (x < 25) { const w = r.int(2, 4), h = r.int(5, 8), c = r.pick(['#a8242e', '#2a4aa8', '#2a7a4a', '#b8861c', '#6a2aa8', '#e8e0c4']); P.rect(x, y + 11 - h, w, h, (i) => (i === 0 ? shade(c, 0.2) : c)); x += w; } P.hline(2, y + 11, 24, WOOD[1]); }
  P.outline(); P.shadow(14, 39, 14, 2, 0.35);
}
function house(P, r, s, kind) {
  const W = [48, 56, 64][kind], H = [56, 64, 70][kind];
  const roofC = [['#8a2a22', '#b4402e'], ['#2a4a7a', '#4a6aa0'], ['#4a6a2a', '#6a8a3a']][kind], wallC = [['#c8b48a'], ['#8a8a96'], ['#b89a6a']][kind][0];
  const wr = ramp(wallC, 5), rr = ramp(roofC[0], 5), x0 = 4, x1 = W - 4, wy = H - 28, by = H - 6;
  // walls
  P.rect(x0, wy, x1 - x0, by - wy, (i, j, x, y) => { const row = Math.floor(j / 4); if (kind === 1) { const ls = (j % 4 === 3) || ((i + (row & 1) * 4) % 8 === 7); return ls ? wr[1] : pickRamp(wr, 0.58 + hash2(row, Math.floor((i + (row & 1) * 4) / 8), s) * 0.25 - i / (x1 - x0) * 0.18); } const beam = i % 12 === 0 || j === 0; return beam ? WOOD[2] : pickRamp(wr, 0.7 - i / (x1 - x0) * 0.3 + (bayer(i, j) - 0.5) * 0.06); });
  if (kind !== 1) { P.hline(x0, wy + 11, x1 - x0, WOOD[2]); }
  P.vline(x0, wy, by - wy, wr[4]); P.hline(x0, by - 1, x1 - x0, wr[0]);
  // roof
  const rt = 4;
  P.poly([[0, wy + 3], [W / 2, rt], [W, wy + 3], [W - 3, wy + 6], [3, wy + 6]], (x, y) => { const row = Math.floor((y - rt) / 4), sh = (x + (row & 1) * 3) % 6; let l = 0.62 - (x / W) * 0.42 - (y - rt) / 80 + hash2(row, Math.floor((x + (row & 1) * 3) / 6), s) * 0.12; if ((y - rt) % 4 === 3) l -= 0.25; if (sh === 5) l -= 0.1; if ((y - rt) % 4 === 0) l += 0.08; return pickRamp(rr, l); });
  P.hline(2, wy + 5, W - 4, shade(roofC[0], -0.5));
  // chimney
  P.rect(W - 18, 0, 6, 14, (i, j) => pickRamp(STONE, 0.7 - i * 0.12 + (j % 4 === 3 ? -0.2 : 0))); P.hline(W - 19, 0, 8, STONE[4]);
  // door
  const dx = Math.floor(W / 2) - 4; P.rect(dx, by - 17, 9, 17, (i, j) => (j < 1 && (i === 0 || i === 8) ? null : pickRamp(WOOD, 0.55 + (i % 3 === 0 ? 0.12 : 0) - j / 50))); P.rect(dx - 1, by - 18, 11, 2, STONE[3]); P.set(dx + 6, by - 8, '#f0c030'); P.vline(dx - 1, by - 17, 17, STONE[3]); P.vline(dx + 9, by - 17, 17, STONE[1]);
  // windows
  for (const wx of [x0 + 5, x1 - 13]) { P.rect(wx, wy + 6, 8, 8, '#e8b84a'); P.rect(wx + 1, wy + 7, 6, 6, (i, j) => pickRamp(FLAME, 0.55 + (6 - i - j) * 0.03)); P.vline(wx + 4, wy + 6, 8, WOOD[1]); P.hline(wx, wy + 10, 8, WOOD[1]); P.rect(wx - 1, wy + 5, 10, 1, WOOD[3]); P.rect(wx - 1, wy + 14, 10, 1, WOOD[0]); }
  if (kind === 2) { P.rect(x1 - 6, by - 6, 8, 6, WOOD[3]); P.sphere(x0 + 6, by - 4, 4, 4, tint(LEAF, 110), {}); }
  P.outline(); P.shadow(W / 2, by + 1, W / 2 - 2, 3, 0.35);
  return { W, H };
}
function ruinWall(P, r, s) { const rp = jit(STONE, r); for (let y = 0; y < 24; y++) for (let x = 0; x < 32; x++) { const top = 6 + Math.round(pnoise(x / 8, 0.5, 4, s) * 12); if (y < top) continue; const row = (y / 6) | 0, off = (row & 1) * 5, lx = (x + off) % 10; P.set(x, y, lx === 9 || y % 6 === 5 ? rp[0] : pickRamp(rp, 0.5 + hash2(row, ((x + off) / 10) | 0, s) * 0.3 + (y % 6 === 0 ? 0.15 : 0))); } for (let x = 1; x < 31; x++) { if (r.chance(0.3)) for (let y = 0; y < 24; y++) if (P.alpha(x, y)) { P.set(x, y, '#3e7e34'); break; } } P.outline(); P.shadow(16, 24, 16, 2.5, 0.35); }
function tableProp(P, r) { box(P, 2, 8, 28, 4, 5, WOOD); P.rect(4, 17, 3, 8, WOOD[1]); P.rect(25, 17, 3, 8, WOOD[2]); P.sphere(10, 9, 3, 2, ramp('#e8e0c4', 5), {}); P.rect(18, 6, 3, 4, '#a8242e'); P.outline(); P.shadow(16, 26, 14, 2, 0.35); }
function sarcophagus(P, r, s) { const rp = jit(STONE, r); box(P, 2, 6, 28, 18, 14, rp); P.rect(5, 8, 22, 10, (i, j) => pickRamp(rp, 0.85 - j * 0.03 - i * 0.01)); P.ellipse(16, 11, 5, 4, (nx, ny) => pickRamp(rp, 0.5 - nx * 0.2)); P.sphere(16, 10, 3, 3, BONE, {}); P.outline(); P.shadow(16, 40, 15, 2.5, 0.35); }
function webProp(P) { const c = '#d8d8e8'; for (let i = 0; i < 7; i++) P.line(0, 0, 20, i * 3.4, i % 2 ? '#b0b0c4' : c); for (let k = 1; k < 5; k++) for (let i = 0; i < 6; i++) { const a0 = (i / 6) * 1.57, a1 = ((i + 1) / 6) * 1.57; P.line(Math.cos(a0) * k * 4, Math.sin(a0) * k * 4, Math.cos(a1) * k * 4, Math.sin(a1) * k * 4, '#a8a8bc'); } }
function sinkhole(P, r, s) { P.ellipse(16, 14, 15, 10, (nx, ny, x, y) => { const d = Math.hypot(nx, ny); return d > 0.82 ? pickRamp(SAND, 0.4 - nx * 0.3 + (bayer(x, y) - 0.5) * 0.1) : pickRamp(['#04020a', '#140a1c', '#241430'], 1 - d + 0.2); }); P.outline(); }
function ribcage(P, r) { cyl(P, 14, 4, 4, 22, BONE, 0.1, 1); for (let i = 0; i < 5; i++) { P.tline(16, 8 + i * 4, 3 + i, 14 + i * 4, 2, (t, sd) => pickRamp(BONE, 0.85 - sd * 0.4)); P.tline(16, 8 + i * 4, 29 - i, 14 + i * 4, 2, (t, sd) => pickRamp(BONE, 0.7 - sd * 0.4)); } P.outline(); P.shadow(16, 30, 13, 2, 0.35); }
function totem(P, r, s) { const rp = jit(WOOD, r); cyl(P, 6, 4, 12, 44, rp, 0.3, s); for (const [y, c] of [[8, '#a8242e'], [22, '#2a7a8a'], [36, '#d8a02a']]) { P.rect(6, y, 12, 10, (i, j) => (j === 0 || j === 9 ? rp[0] : pickRamp(ramp(c, 5), 0.7 - i / 20))); P.rect(8, y + 3, 3, 2, '#fff'); P.rect(13, y + 3, 3, 2, '#fff'); P.rect(9, y + 3, 1, 2, '#000'); P.rect(14, y + 3, 1, 2, '#000'); P.hline(9, y + 7, 6, '#200'); } P.outline(); P.shadow(12, 48, 9, 2, 0.35); }

// ---- registry
// each: [w,h, ax,ay, solid|null, interactive, frames, drawFn(P,r,s,f)]
const REG = {};
const def = (name, w, h, ax, ay, solid, inter, fn, frames = 1) => { REG[name] = { w, h, ax, ay, solid, interactive: inter, frames, fn }; };
def('tree-oak', 48, 64, 24, 58, { w: 6, h: 4 }, false, (P, r, s) => treeOak(P, r, s));
def('tree-pine', 48, 64, 24, 59, { w: 6, h: 4 }, false, (P, r, s) => treePine(P, r, s));
def('tree-pine-snow', 48, 64, 24, 59, { w: 6, h: 4 }, false, (P, r, s) => treePine(P, r, s, true));
def('tree-birch', 48, 64, 24, 58, { w: 6, h: 4 }, false, (P, r, s) => treeBirch(P, r, s));
def('tree-willow', 48, 64, 24, 58, { w: 8, h: 4 }, false, (P, r, s) => treeWillow(P, r, s));
def('tree-dead', 48, 64, 24, 58, { w: 6, h: 4 }, false, (P, r, s) => treeDead(P, r, s));
def('tree-palm', 48, 64, 24, 58, { w: 6, h: 4 }, false, (P, r, s) => treePalm(P, r, s));
def('stump', 24, 20, 12, 17, { w: 12, h: 6 }, false, (P, r, s) => stump(P, r, s));
def('log', 32, 20, 16, 16, { w: 22, h: 6 }, false, (P, r, s) => logProp(P, r, s));
def('rock-small', 16, 12, 8, 11, null, false, (P, r, s) => rock(P, r, s, 16, 12));
def('rock-large', 32, 28, 16, 26, { w: 24, h: 8 }, false, (P, r, s) => rock(P, r, s, 32, 28));
def('rock-mossy', 28, 24, 14, 22, { w: 20, h: 7 }, false, (P, r, s) => rock(P, r, s, 28, 24, null, true));
def('boulder', 40, 36, 20, 34, { w: 30, h: 10 }, false, (P, r, s) => rock(P, r, s, 40, 36, 30));
def('bush', 24, 20, 12, 19, { w: 14, h: 5 }, false, (P, r, s) => bush(P, r, s));
def('bush-berry', 24, 20, 12, 19, { w: 14, h: 5 }, true, (P, r, s) => bush(P, r, s, true));
def('flowers', 24, 18, 12, 16, null, false, (P, r, s) => flowers(P, r, s));
def('mushroom-big', 30, 34, 15, 31, { w: 8, h: 4 }, false, (P, r, s) => mushroomBig(P, r, s));
def('mushroom', 28, 26, 14, 24, null, false, (P, r, s) => mushrooms(P, r, s));
def('cactus', 32, 44, 16, 40, { w: 8, h: 4 }, false, (P, r, s) => cactus(P, r, s));
def('dry-bush', 24, 22, 12, 19, null, false, (P, r) => drybush(P, r));
def('ice-spike', 28, 40, 14, 39, { w: 14, h: 5 }, false, (P, r, s) => iceSpike(P, r, s));
def('lava-rock', 28, 24, 14, 23, { w: 20, h: 7 }, false, (P, r, s) => lavaRock(P, r, s));
def('crystal', 32, 40, 16, 39, { w: 14, h: 5 }, false, (P, r, s, f) => crystal(P, r, s, f));
def('bones', 28, 20, 14, 18, null, false, (P, r) => bones(P, r));
def('skull-pile', 28, 28, 14, 25, { w: 18, h: 6 }, false, (P, r) => skullPile(P, r));
def('ribcage', 32, 32, 16, 30, null, false, (P, r) => ribcage(P, r));
def('pillar', 22, 48, 11, 46, { w: 14, h: 5 }, false, (P, r, s) => pillar(P, r, s));
def('pillar-broken', 22, 48, 11, 46, { w: 14, h: 5 }, false, (P, r, s) => pillar(P, r, s, true));
def('statue', 32, 52, 16, 50, { w: 20, h: 6 }, false, (P, r, s) => statue(P, r, s));
def('statue-angel', 32, 52, 16, 50, { w: 20, h: 6 }, false, (P, r, s) => statue(P, r, s, true));
def('obelisk', 22, 60, 11, 58, { w: 14, h: 5 }, true, (P, r, s) => obelisk(P, r, s));
def('tombstone', 18, 34, 9, 33, { w: 12, h: 4 }, true, (P, r, s) => gravestone(P, r, s));
def('gravestone-cross', 18, 34, 9, 33, { w: 12, h: 4 }, true, (P, r, s) => gravestone(P, r, s, 'cross'));
def('coffin', 32, 42, 16, 39, { w: 22, h: 8 }, true, (P, r, s) => coffin(P, r, s));
def('sarcophagus', 32, 44, 16, 40, { w: 26, h: 10 }, true, (P, r, s) => sarcophagus(P, r, s));
def('altar', 42, 38, 21, 36, { w: 36, h: 10 }, true, (P, r, s) => altar(P, r, s));
def('throne', 40, 50, 20, 47, { w: 28, h: 8 }, true, (P, r, s) => throne(P, r, s));
def('well', 26, 34, 13, 31, { w: 22, h: 8 }, true, (P, r, s) => well(P, r, s));
def('fountain', 48, 46, 24, 43, { w: 40, h: 12 }, true, (P, r, s, f) => fountain(P, r, s, f), 4);
def('chest-closed', 16, 18, 8, 16, { w: 14, h: 5 }, true, (P, r, s) => chest(P, r, s, false));
def('chest-open', 16, 18, 8, 16, { w: 14, h: 5 }, false, (P, r, s) => chest(P, r, s, true));
def('barrel', 16, 28, 8, 25, { w: 12, h: 5 }, true, (P, r, s) => barrel(P, r, s));
def('crate', 22, 26, 11, 23, { w: 18, h: 6 }, true, (P, r, s) => crate(P, r, s));
def('anvil', 32, 30, 16, 28, { w: 22, h: 6 }, true, (P, r, s) => anvil(P, r, s));
def('stall', 44, 40, 22, 37, { w: 38, h: 8 }, true, (P, r, s) => stall(P, r, s));
def('signpost', 18, 28, 8, 27, { w: 4, h: 3 }, true, (P, r) => signpost(P, r));
def('banner', 16, 42, 8, 41, null, false, (P, r, s) => banner(P, r, s));
def('lamp', 14, 42, 7, 40, { w: 4, h: 3 }, false, (P, r, s, f) => lamp(P, r, s, f), 4);
def('torch', 14, 26, 7, 24, null, false, (P, r, s, f) => torch(P, r, s, f), 4);
def('brazier', 20, 32, 10, 30, { w: 12, h: 5 }, false, (P, r, s, f) => brazier(P, r, s, f), 4);
def('campfire', 20, 22, 10, 19, { w: 12, h: 5 }, true, (P, r, s, f) => campfire(P, r, s, f), 4);
def('portal', 32, 48, 16, 46, null, true, (P, r, s, f) => portal(P, r, s, f), 4);
def('gate', 48, 50, 24, 48, { w: 48, h: 8 }, true, (P, r, s) => gate(P, r, s));
def('fence', 16, 16, 8, 15, { w: 16, h: 4 }, false, (P, r) => fence(P, r));
def('bridge', 32, 18, 16, 17, null, false, (P, r) => bridge(P, r));
def('haystack', 32, 38, 16, 36, { w: 26, h: 8 }, false, (P, r) => haystack(P, r));
def('tent', 48, 44, 24, 42, { w: 38, h: 8 }, true, (P, r) => tent(P, r));
def('cauldron', 26, 32, 13, 30, { w: 20, h: 6 }, true, (P, r, s, f) => cauldron(P, r, s, f), 4);
def('bookshelf', 30, 42, 15, 40, { w: 28, h: 6 }, true, (P, r) => bookshelf(P, r));
def('table', 32, 30, 16, 27, { w: 28, h: 8 }, false, (P, r) => tableProp(P, r));
def('ruin-wall', 32, 28, 16, 26, { w: 30, h: 8 }, false, (P, r, s) => ruinWall(P, r, s));
def('totem', 24, 52, 12, 50, { w: 12, h: 5 }, false, (P, r, s) => totem(P, r, s));
def('web', 24, 20, 0, 0, null, false, (P) => webProp(P));
def('sinkhole', 32, 28, 16, 24, { w: 26, h: 12 }, false, (P, r, s) => sinkhole(P, r, s));
def('house-1', 48, 56, 24, 50, { w: 40, h: 12 }, true, (P, r, s) => house(P, r, s, 0));
def('house-2', 56, 64, 28, 58, { w: 48, h: 12 }, true, (P, r, s) => house(P, r, s, 1));
def('house-3', 64, 70, 32, 64, { w: 56, h: 12 }, true, (P, r, s) => house(P, r, s, 2));
def('banner-blue', 16, 42, 8, 41, null, false, (P, r, s) => banner(P, r, s, 220));
def('crystal-red', 32, 40, 16, 39, { w: 14, h: 5 }, false, (P, r, s, f) => crystal(P, r, s, f, 350), 4);

const ALIAS = { tree: 'tree-oak', rocks: 'rock-large', rock: 'rock-large', bushes: 'bush', chest: 'chest-closed', house: 'house-1', 'ice spike': 'ice-spike', 'lava rock': 'lava-rock', 'dead tree': 'tree-dead', 'gravestone cross': 'gravestone-cross', gravestone: 'tombstone', pine: 'tree-pine', birch: 'tree-birch', willow: 'tree-willow', palm: 'tree-palm', mushrooms: 'mushroom', 'cross-grave': 'gravestone-cross', cross: 'gravestone-cross', statue2: 'statue-angel', waypoint: 'portal' };
export const PROP_KINDS = Object.keys(REG);

export function makePropImpl(kind, seed = 1) {
  const key = REG[kind] ? kind : ALIAS[kind];
  const d = REG[key];
  if (!d) throw new Error('unknown prop kind: ' + kind);
  const nameHash = [...key].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  const s = ((seed >>> 0) * 2654435761 + nameHash) >>> 0;
  const sheet = mkCanvas(d.w * d.frames, d.h), ctx = sheet.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  for (let f = 0; f < d.frames; f++) {
    const P = new Pix(d.w, d.h), r = rng(s);
    d.fn(P, r, s & 0xffff, f);
    ctx.drawImage(P.toCanvas(), f * d.w, 0);
  }
  return { canvas: sheet, kind: key, ax: d.ax, ay: d.ay, solid: d.solid ? { ...d.solid } : null, interactive: d.interactive, frames: d.frames, fw: d.w, fh: d.h, fps: d.frames > 1 ? 8 : 0 };
}
