// Boss art toolkit: 3D-ish shaded primitives (light from top-left, dark bottom-right) on a Buf, 6-tone ramps.
import { mix } from './palette.js';
import { hash2 } from './sprite-buf.js';

const LL = Math.hypot(0.5, 0.62, 0.6);
const LX = -0.5 / LL, LY = -0.62 / LL, LZ = 0.6 / LL;
const clampI = (v, a, b) => (v < a ? a : v > b ? b : v);

/** 6-tone ramp [deep, dark, mid, light, hi, spec] from a 5-colour palette (dark->light). */
export function mkRamp(p) {
  return [mix(p[0], '#0a0612', 0.35), p[1], p[2], p[3], p[4], mix(p[4], '#ffffff', 0.65)];
}
/** Ramp from a single base colour. */
export function rampOf(base) {
  return [mix(base, '#0a0612', 0.7), mix(base, '#0a0612', 0.45), mix(base, '#0a0612', 0.15), mix(base, '#fff4dc', 0.2), mix(base, '#fff4dc', 0.45), mix(base, '#ffffff', 0.75)];
}
const band = (lum) => (lum < -0.5 ? 0 : lum < -0.12 ? 1 : lum < 0.3 ? 2 : lum < 0.62 ? 3 : lum < 0.86 ? 4 : 5);
const toneOf = (R, lum, bias, o, x, y) => {
  let l = lum + (bias || 0);
  if (o && o.dither) l += (hash2(x, y, 5) - 0.5) * o.dither;
  return band(l);
};
function put(B, x, y, R, i, o) {
  if (o && o.fn) i = o.fn(x, y, i);
  if (i < 0) return;
  B.px(x, y, R[clampI(i, 0, 5)]);
}

/** Shaded ellipsoid. o: {bias, dither, fn(x,y,i)=>i, min:[tone floor]} */
export function ball(B, cx, cy, rx, ry, R, o) {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
    const nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - cy) / ry, d2 = nx * nx + ny * ny;
    if (d2 > 1) continue;
    const nz = Math.sqrt(1 - d2);
    const lum = nx * LX + ny * LY + nz * LZ - d2 * 0.18;
    put(B, x, y, R, toneOf(R, lum, o && o.bias, o, x, y), o);
  }
}
/** Shaded tapered capsule from (x0,y0,r0) to (x1,y1,r1). */
export function cap(B, x0, y0, x1, y1, r0, r1, R, o) {
  const dx = x1 - x0, dy = y1 - y0, L2 = dx * dx + dy * dy || 1;
  const rm = Math.max(r0, r1);
  for (let y = Math.floor(Math.min(y0, y1) - rm); y <= Math.ceil(Math.max(y0, y1) + rm); y++) for (let x = Math.floor(Math.min(x0, x1) - rm); x <= Math.ceil(Math.max(x0, x1) + rm); x++) {
    const px = x + 0.5, py = y + 0.5;
    let t = ((px - x0) * dx + (py - y0) * dy) / L2; t = t < 0 ? 0 : t > 1 ? 1 : t;
    const qx = x0 + dx * t, qy = y0 + dy * t, r = r0 + (r1 - r0) * t;
    const ox = px - qx, oy = py - qy, d2 = (ox * ox + oy * oy) / (r * r);
    if (d2 > 1) continue;
    const nx = ox / r, ny = oy / r, nz = Math.sqrt(1 - d2);
    put(B, x, y, R, toneOf(R, nx * LX + ny * LY + nz * LZ - d2 * 0.15, o && o.bias, o, x, y), o);
  }
}
/** Curve of capsules through points [[x,y,r],...]. */
export function chain(B, pts, R, o) { for (let i = 0; i < pts.length - 1; i++) cap(B, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], pts[i][2], pts[i + 1][2], R, o); }
/** Bevelled box. */
export function box(B, x, y, w, h, R, o) {
  x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
  const base = (o && o.base != null) ? o.base : 2;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    let t = base;
    const k = (i / Math.max(1, w - 1)) * 0.5 + (j / Math.max(1, h - 1)) * 0.62;
    if (k > 0.75) t -= 1; else if (k < 0.3) t += 1;
    if (j === 0 || i === 0) t = base + 2; else if (j === h - 1 || i === w - 1) t = base - 2;
    put(B, x + i, y + j, R, t, o);
  }
}
/** Flat polygon shaded by diagonal gradient. o: {base, fn, bands} */
export function poly(B, pts, R, o) {
  let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
  for (const [x, y] of pts) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
  const base = (o && o.base != null) ? o.base : 2;
  const wd = Math.max(1, maxX - minX), ht = Math.max(1, maxY - minY);
  for (let y = Math.floor(minY); y <= Math.ceil(maxY); y++) for (let x = Math.floor(minX); x <= Math.ceil(maxX); x++) {
    const px = x + 0.5, py = y + 0.5; let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i], [xj, yj] = pts[j];
      if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
    }
    if (!inside) continue;
    const k = ((px - minX) / wd) * 0.5 + ((py - minY) / ht) * 0.62;
    put(B, x, y, R, k < 0.28 ? base + 1 : k < 0.72 ? base : base - 1, o);
  }
}
/** Outline-only polyline helper: thick line in single colour. */
export function stroke(B, pts, c, th = 1) { for (let i = 0; i < pts.length - 1; i++) B.line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], c, th); }

/** Glowing eye. */
export function eye(B, x, y, col, w = 2, h = 2, dark = '#14081a') {
  B.rect(x - 1, y - 1, w + 2, h + 2, dark);
  B.rect(x, y, w, h, col);
  B.px(x, y, '#ffffff');
}
/** Soft dithered glow behind sprite (only on empty pixels). */
export function halo(B, cx, cy, r, col, amt = 0.5, seed = 1) {
  for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
    const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / r;
    if (d > 1 || B.get(x, y)) continue;
    if (hash2(x, y, seed) < (1 - d) * (1 - d) * amt * 1.6) B.px(x, y, col);
  }
}
/** Random-walk glowing cracks painted only where the buffer already has pixels. */
export function cracks(B, cx, cy, n, len, seed, col, hot, bounds) {
  for (let i = 0; i < n; i++) {
    let a = hash2(i, 1, seed) * 6.28, x = cx + (hash2(i, 2, seed) - 0.5) * bounds[0], y = cy + (hash2(i, 3, seed) - 0.5) * bounds[1];
    for (let s = 0; s < len; s++) {
      a += (hash2(i, s + 9, seed) - 0.5) * 1.3;
      x += Math.cos(a); y += Math.sin(a) * 0.9 + 0.2;
      const ix = Math.round(x), iy = Math.round(y);
      if (!B.get(ix, iy)) continue;
      B.px(ix, iy, col);
      if (hot && s % 3 === 0) B.px(ix, iy, hot);
    }
  }
}
/** Replace colours only on filled pixels with fn(x,y,value) (post-effects: stripes, noise). */
export function eachPx(B, fn) { for (let y = 0; y < B.h; y++) for (let x = 0; x < B.w; x++) { const v = B.d[y * B.w + x]; if (v) { const r = fn(x, y, v); if (r != null) B.px(x, y, r); } } }
export const leafR = mkRamp(['#0f2e14', '#1f6a2a', '#3a9a3a', '#78c850', '#d0f090']);
export const goldR = mkRamp(['#4a2e08', '#a07010', '#e8a81a', '#ffd23a', '#fff2a0']);
export const boneR = (R) => [mix(R[0], '#2a2230', 0.3), mix(R[1], '#8a7e70', 0.5), mix(R[2], '#c8bea0', 0.62), mix(R[3], '#e6dcc0', 0.7), mix(R[4], '#f6f0dc', 0.8), '#ffffff'];
export { clampI, hash2 };
