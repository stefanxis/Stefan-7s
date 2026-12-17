// Shared drawing helpers for the assassin group. Each skill composes these differently; no skill is a template of another.
import { Fx, TAU, clamp, lerp, ease, ramp, px, pline, pdisc, pring } from '../../engine.js';
import { rampAt as col } from '../../shapes.js';
export { Fx, TAU, clamp, lerp, ease, ramp, px, pline, pdisc, pring, col };

// extra palettes
export const PAL = {
  steel: ['#2a2e3c', '#6a7488', '#b4bccc', '#e8eef8', '#ffffff'],
  smoke: ['#1c1a22', '#3a3844', '#5c5a68', '#8a8896', '#b8b6c4'],
  powder: ['#6a6a78', '#a8a8b8', '#d8d8e4', '#f4f4fa', '#ffffff'],
  blood: ['#2a0408', '#7a0c18', '#c01830', '#ff4860', '#ffc0c8'],
  ink: ['#05020a', '#120824', '#2a1048', '#5a2a98', '#a070e0'],
  moon: ['#1a1038', '#3a2a78', '#7a68c8', '#c8c0ff', '#ffffff'],
  bone: ['#2a2018', '#6a5c48', '#b8a888', '#e8dcc0', '#fffbe8'],
  venom: ['#0a2008', '#1e6a18', '#58d030', '#b8ff50', '#f4ffc0'],
};

/** generic custom effect: o = {x,y,dur,draw(ctx,x,y,k,t,fx),tick(fx,dt),follow,dy,layer,seed} (x,y are screen-space inside draw) */
export class Anim extends Fx {
  constructor(o) { super(o, o.dur); if (o.follow) this.o_dy = o.dy || 0; }
  tick(dt) { this.options.tick?.(this, dt); }
  draw(ctx, ox, oy) { const o = this.options; ctx.save(); o.draw(ctx, o.x - ox, o.y - oy, this.k, this.t, this); ctx.restore(); }
}
export const fx = (m, o) => m.add(new Anim(o));
/** run fx after delay (sec) */
export const at = (m, d, o) => { if (d > 0) m.later(d, () => m.add(new Anim(o))); else m.add(new Anim(o)); };
export const later = (m, d, fn) => { if (d > 0) m.later(d, fn); else fn(); };

/** tapered lens-shaped slice from (x,y) along a for len px. head/tail 0..1 reveal progress */
export function lens(ctx, x, y, a, len, w, rp, head = 1, tail = 0, alpha = 1, bias = 0.5) {
  const ca = Math.cos(a), sa = Math.sin(a), nx = -sa, ny = ca, n = Math.ceil(len);
  for (let i = 0; i <= n; i++) {
    const u = i / n; if (u > head || u < tail) continue;
    const prof = u < bias ? Math.sin(u / bias * Math.PI / 2) : Math.cos((u - bias) / (1 - bias) * Math.PI / 2), hw = Math.max(0, w * prof);
    const cx = x + ca * len * u, cy = y + sa * len * u, h = Math.round(hw);
    ctx.globalAlpha = alpha;
    if (h >= 1) { ctx.fillStyle = col(rp, 0.3); for (let j = -h; j <= h; j++) ctx.fillRect(Math.round(cx + nx * j), Math.round(cy + ny * j), 1, 1); }
    if (h >= 2) { ctx.fillStyle = col(rp, 0.7); for (let j = -(h - 1); j <= h - 1; j += 1) ctx.fillRect(Math.round(cx + nx * j), Math.round(cy + ny * j), 1, 1); }
    ctx.fillStyle = col(rp, 0.99); ctx.fillRect(Math.round(cx), Math.round(cy), 1, 1);
  }
  ctx.globalAlpha = 1;
}
/** arc stroke with thickness profile. head/tail 0..1 */
export function arcBand(ctx, x, y, r, a0, a1, th, rp, head = 1, tail = 0, alpha = 1, flat = 1) {
  const L = Math.abs(a1 - a0) * r, n = Math.max(6, Math.ceil(L / 1.2));
  for (let i = 0; i <= n; i++) {
    const u = i / n; if (u > head || u < tail) continue; const a = a0 + (a1 - a0) * u, prof = Math.sin(Math.PI * Math.min(1, u * 0.92 + 0.04)), w = Math.max(1, Math.round(th * prof));
    for (let j = 0; j < w; j++) { const t = w === 1 ? 0.5 : j / (w - 1), rr = r + j - (w - 1) / 2; ctx.globalAlpha = alpha * (0.45 + 0.55 * (1 - Math.abs(t - 0.5) * 1.6)); ctx.fillStyle = col(rp, clamp(1 - Math.abs(t - 0.5) * 1.7, 0, 0.99)); ctx.fillRect(Math.round(x + Math.cos(a) * rr), Math.round(y + Math.sin(a) * rr * flat), 1, 1); }
  }
  ctx.globalAlpha = 1;
}
/** dotted outline of a sector = real hitbox hint. */
export function sector(ctx, x, y, a, arc, r, rp, alpha, c = 0.5, step = 3) {
  ctx.globalAlpha = alpha; ctx.fillStyle = col(rp, c);
  for (let d = 4; d <= r; d += step) { for (const s of [-1, 1]) ctx.fillRect(Math.round(x + Math.cos(a + s * arc / 2) * d), Math.round(y + Math.sin(a + s * arc / 2) * d), 1, 1); }
  const n = Math.ceil(r * arc / step); for (let i = 0; i <= n; i++) { const q = a - arc / 2 + arc * i / n; ctx.fillRect(Math.round(x + Math.cos(q) * r), Math.round(y + Math.sin(q) * r), 1, 1); }
  ctx.globalAlpha = 1;
}
/** pixel dagger centred at tip-forward: tip at (x,y) pointing a, length len */
export function dagger(ctx, x, y, a, len, rp, glow = 0) {
  const ca = Math.cos(a), sa = Math.sin(a), bl = len * 0.7, bx = x - ca * bl, by = y - sa * bl;
  pline(ctx, bx, by, x, y, 2, col(rp, 0.55)); pline(ctx, bx + ca * 1, by + sa * 1, x, y, 1, col(rp, 0.95));
  px(ctx, x, y, 1, col(rp, 0.99));
  const gx = bx, gy = by, nx = -sa, ny = ca; pline(ctx, gx + nx * 3, gy + ny * 3, gx - nx * 3, gy - ny * 3, 1, glow ? col(rp, 0.8) : '#6a4a2a');
  pline(ctx, gx, gy, gx - ca * len * 0.3, gy - sa * len * 0.3, 2, '#4a3220');
}
/** ghostly humanoid silhouette standing at feet (x,y) */
export function figure(ctx, x, y, rp, alpha = 1, lean = 0, eye = null) {
  x = Math.round(x); y = Math.round(y); ctx.globalAlpha = alpha;
  ctx.fillStyle = col(rp, 0.15); ctx.fillRect(x - 3 + lean, y - 10, 6, 7); ctx.fillRect(x - 2 + lean, y - 14, 5, 5); ctx.fillRect(x - 3, y - 3, 2, 4); ctx.fillRect(x + 1, y - 3, 2, 4);
  ctx.fillStyle = col(rp, 0.55); ctx.fillRect(x - 3 + lean, y - 10, 1, 7); ctx.fillRect(x - 2 + lean, y - 14, 5, 1); ctx.fillRect(x + 2 + lean, y - 13, 1, 4);
  if (eye) { ctx.fillStyle = eye; ctx.fillRect(x - 1 + lean, y - 12, 1, 1); ctx.fillRect(x + 1 + lean, y - 12, 1, 1); }
  ctx.globalAlpha = 1;
}
/** 7x7 skull bitmap (eye sockets are the zero cells in rows 2-3) */
const SKULL = ['0111110', '1111111', '1011101', '1011101', '0111110', '0101010', '0111110'];
export function skull(ctx, x, y, s, cFill, cEye) {
  for (let j = 0; j < 7; j++) for (let i = 0; i < 7; i++) if (SKULL[j][i] === '1') { ctx.fillStyle = cFill; ctx.fillRect(Math.round(x + (i - 3.5) * s), Math.round(y + (j - 3.5) * s), s, s); }
  ctx.fillStyle = cEye; for (const [i, j] of [[1, 2], [1, 3], [5, 2], [5, 3]]) ctx.fillRect(Math.round(x + (i - 3.5) * s), Math.round(y + (j - 3.5) * s), s, s);
}
export const dirOf = (a, l, ox, oy) => [ox + Math.cos(a) * l, oy + Math.sin(a) * l];
export const lensCuts = (list) => list;
export const TS = 16;
