// Local drawing helpers for the Gluttony / Wrath / Sloth skill VFX (sins2.js).
import { Fx, TAU, clamp, ease, RAMPS, px, pline, pdisc, pring } from '../../engine.js';
export { rampAt as col } from '../../shapes.js';

// sin identity palettes (dark -> bright)
export const GL = ['#14040e', '#4a0e3c', '#9a2470', '#e0589c', '#ffc8e4'];       // maw flesh
export const BONE = ['#4a3a30', '#a89a82', '#d8ccb0', '#f2ead4', '#ffffff'];     // teeth
export const ACID = RAMPS.poison;
export const WR = RAMPS.blood, FIRE = RAMPS.fire;
export const SL = ['#0a0a26', '#252468', '#4e4cb0', '#8f8ee6', '#dcdcff'];       // sleepy blue-purple
export const IRON = ['#14142a', '#3a3a5e', '#7a7aa0', '#b8b8d8', '#f0f0ff'];

/** free-form effect: fn(ctx, camX, camY, t, k, fx) */
export class Fn extends Fx {
  constructor(o, dur, fn) { super(o, dur); this.fn = fn; }
  draw(ctx, ox, oy) { this.fn(ctx, ox, oy, this.t, this.k, this); }
}
export const F = (c, o, dur, fn) => c.m.add(new Fn({ seed: c.seed, ...o }, dur, fn));

/** filled ellipse; d: 0 solid, 1 checker, 2 sparse */
export function pell(ctx, x, y, rx, ry, cl, d = 0) {
  ctx.fillStyle = cl; rx = Math.max(1, rx); ry = Math.max(1, ry); const R = Math.floor(ry), X = Math.round(x), Y = Math.round(y);
  for (let j = -R; j <= R; j++) { const hw = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (j * j) / (ry * ry))));
    if (!d) ctx.fillRect(X - hw, Y + j, hw * 2 + 1, 1);
    else for (let i = -hw; i <= hw; i++) if (d === 1 ? ((i + j) & 1) === 0 : ((i & 1) === 0 && (j & 1) === 0)) ctx.fillRect(X + i, Y + j, 1, 1); }
}
/** triangular tooth from (x,y) along unit (dx,dy) */
export function tooth(ctx, x, y, dx, dy, len, w, cl) {
  const nx = -dy, ny = dx; for (let i = 0; i < len; i++) { const h = w * (1 - i / len) / 2, cx = x + dx * i, cy = y + dy * i; pline(ctx, cx - nx * h, cy - ny * h, cx + nx * h, cy + ny * h, 1, cl); }
}
/** ring of inward-pointing teeth */
export function teethRing(ctx, x, y, r, flat, n, len, rot, cl, w = 4) {
  for (let i = 0; i < n; i++) { const a = rot + i / n * TAU, ca = Math.cos(a), sa = Math.sin(a), vx = -ca, vy = -sa * flat, L = Math.hypot(vx, vy); tooth(ctx, x + ca * r, y + sa * r * flat, vx / L, vy / L, len, w, cl); }
}
/** horizontal lens mouth: open 0..1, teeth on upper and lower lip */
export function mouthEll(ctx, x, y, rx, ry, open, n, len, fill, tcl, lip) {
  if (open > 0.04) pell(ctx, x, y, rx, ry * open, fill, 0);
  for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, ang = Math.PI * u, xx = x - rx * Math.cos(ang), s = Math.sin(ang);
    tooth(ctx, xx, y - ry * open * s, 0, 1, Math.min(len, ry * open * s + 1) | 0 || 1, 3, tcl); tooth(ctx, xx, y + ry * open * s, 0, -1, Math.min(len, ry * open * s + 1) | 0 || 1, 3, tcl); }
  for (let i = 0; i <= rx * 2; i += 1) { const u = i / (rx * 2), s = Math.sin(Math.PI * u); px(ctx, x - rx + i, y - ry * open * s, 1, lip); px(ctx, x - rx + i, y + ry * open * s, 1, lip); }
}
/** pac-man style jaws: sector fill + two toothed radial edges */
export function wedge(ctx, x, y, r, a, half, n, len, tcl, fill, lip) {
  if (fill) { ctx.fillStyle = fill; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { if (((i + j) & 1) || i * i + j * j > r * r) continue; let d = Math.atan2(j, i) - a; d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) <= half) ctx.fillRect(Math.round(x) + i, Math.round(y) + j, 1, 1); } }
  for (const s of [-1, 1]) { const aj = a + s * half, ca = Math.cos(aj), sa = Math.sin(aj); pline(ctx, x, y, x + ca * r, y + sa * r, 2, lip);
    const tx = s > 0 ? sa : -sa, ty = s > 0 ? -ca : ca; for (let i = 0; i < n; i++) { const d = 4 + (r - 4) * (i + 0.5) / n; tooth(ctx, x + ca * d, y + sa * d, tx, ty, len, 4, tcl); } }
}
export function mkCrack(R, a, len, jag, branch = 2) {
  const pts = [[0, 0]], n = Math.max(3, Math.round(len / 7)); let ca = a;
  for (let i = 1; i <= n; i++) { ca += (R() - 0.5) * jag; const p = pts[pts.length - 1], l = len / n; pts.push([p[0] + Math.cos(ca) * l, p[1] + Math.sin(ca) * l]); }
  const br = []; for (let b = 0; b < branch; b++) { const i = 1 + Math.floor(R() * (n - 1)), s = pts[i], ba = a + (R() < .5 ? -1 : 1) * (0.6 + R() * 0.5), l = len * (0.2 + R() * 0.25); br.push([s, [s[0] + Math.cos(ba) * l * 0.5 + (R() - .5) * 3, s[1] + Math.sin(ba) * l * 0.5], [s[0] + Math.cos(ba) * l, s[1] + Math.sin(ba) * l]]); }
  return { pts, br };
}
/** draw crack to progress prog (0..1) at x,y; squash y by flat */
export function drawCrack(ctx, x, y, cr, prog, c1, c2, flat = 1, w = 1) {
  const P = cr.pts, n = P.length - 1, upto = prog * n;
  for (let i = 0; i < n; i++) { if (i >= upto) break; const f = Math.min(1, upto - i), a = P[i], b = P[i + 1], bx = a[0] + (b[0] - a[0]) * f, by = a[1] + (b[1] - a[1]) * f;
    pline(ctx, x + a[0], y + a[1] * flat, x + bx, y + by * flat, w + 1, c1); pline(ctx, x + a[0], y + a[1] * flat, x + bx, y + by * flat, w, c2); }
  if (prog > 0.4) for (const b of cr.br) { const f = clamp((prog - 0.4) * 2); pline(ctx, x + b[0][0], y + b[0][1] * flat, x + b[0][0] + (b[2][0] - b[0][0]) * f, y + (b[0][1] + (b[2][1] - b[0][1]) * f) * flat, w, c1); }
}
export function zed(ctx, x, y, s, cl) { ctx.fillStyle = cl; x = Math.round(x); y = Math.round(y); ctx.fillRect(x, y, s + 1, 1); ctx.fillRect(x, y + s, s + 1, 1); pline(ctx, x + s, y, x, y + s, 1, cl); }
export function moon(ctx, x, y, r, cl, off = 0.55) {
  ctx.fillStyle = cl; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { if (i * i + j * j > r * r) continue; const ii = i - r * off, jj = j + r * 0.12; if (ii * ii + jj * jj <= r * r * 0.82) continue; ctx.fillRect(Math.round(x) + i, Math.round(y) + j, 1, 1); }
}
export function clock(ctx, x, y, r, flat, hand1, hand2, c1, c2) {
  pring(ctx, x, y, r, c1, 1.1, 1, r * flat); pring(ctx, x, y, r - 3, c1, 2.2, 1, (r - 3) * flat, 0, TAU, 2);
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU - Math.PI / 2, l = i % 3 ? 3 : 6; pline(ctx, x + Math.cos(a) * (r - l), y + Math.sin(a) * (r - l) * flat, x + Math.cos(a) * r, y + Math.sin(a) * r * flat, 1, i % 3 ? c1 : c2); }
  pline(ctx, x, y, x + Math.cos(hand1 - Math.PI / 2) * (r - 6), y + Math.sin(hand1 - Math.PI / 2) * (r - 6) * flat, 2, c2); pline(ctx, x, y, x + Math.cos(hand2 - Math.PI / 2) * (r * 0.55), y + Math.sin(hand2 - Math.PI / 2) * r * 0.55 * flat, 2, c1); pdisc(ctx, x, y, 2, c2);
}
export function anger(ctx, x, y, s, cl, cl2) {
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const bx = x + sx * s * 0.45, by = y + sy * s * 0.45; pline(ctx, bx, by, bx + sx * s, by, 2, cl); pline(ctx, bx, by, bx, by + sy * s, 2, cl); pline(ctx, bx, by, bx + sx * s * 0.8, by, 1, cl2); pline(ctx, bx, by, bx, by + sy * s * 0.8, 1, cl2); }
}
/** chain of links along a quadratic curve; prog 0..1 reveals */
export function chain(ctx, x0, y0, mx, my, x1, y1, n, prog, c1, c2) {
  for (let i = 0; i <= n * prog; i++) { const t = i / n, a = (1 - t) ** 2, b = 2 * (1 - t) * t, cc = t * t, x = Math.round(a * x0 + b * mx + cc * x1), y = Math.round(a * y0 + b * my + cc * y1);
    ctx.fillStyle = c1; if (i & 1) { ctx.fillRect(x - 1, y - 2, 3, 1); ctx.fillRect(x - 1, y + 2, 3, 1); ctx.fillRect(x - 1, y - 1, 1, 3); ctx.fillRect(x + 1, y - 1, 1, 3); } else { ctx.fillRect(x - 2, y - 1, 1, 3); ctx.fillRect(x + 2, y - 1, 1, 3); ctx.fillRect(x - 1, y - 1, 3, 1); ctx.fillRect(x - 1, y + 1, 3, 1); }
    px(ctx, x - 1, y - 1, 1, c2); }
}
export function drumstick(ctx, x, y, rot, s) {
  const c = Math.cos(rot), sn = Math.sin(rot); pline(ctx, x, y, x + c * s * 1.7, y + sn * s * 1.7, 2, '#f2ead4'); pdisc(ctx, x + c * s * 2, y + sn * s * 2, 1, '#ffffff');
  pdisc(ctx, x - c * s * 0.6, y - sn * s * 0.6, s, '#9a4a1c'); pdisc(ctx, x - c * s * 0.7, y - sn * s * 0.7, Math.max(1, s - 1), '#e08a3a'); px(ctx, x - c * s - 1, y - sn * s - 1, 1, '#ffd090');
}
export { Fx, TAU, clamp, ease, px, pline, pdisc, pring, RAMPS };
