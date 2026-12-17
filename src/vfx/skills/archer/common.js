// Shared helpers for the archer group (low-level only; every skill composes its own look).
import { Fx, TAU, clamp, ease, ramp, px, pline, pdisc, pring } from '../../engine.js';
export { TAU, clamp, ease, ramp, px, pline, pdisc, pring };
export const DEG = Math.PI / 180;
export const C = (r, k) => r[Math.max(0, Math.min(r.length - 1, Math.floor(k * r.length)))];
/** closure-driven effect: draw(ctx, sx, sy, fx, ctx) with sx,sy = screen pos of o.x,o.y ; tick(dt, fx) */
export class Fn extends Fx {
  constructor(m, o) { super(o, o.dur); this.m = m; this.rp = o.ramp || ramp(o.el); this.fo = o.draw; this.ft = o.tick; }
  tick(dt) { this.ft?.(dt, this); }
  draw(ctx, ox, oy) { const o = this.options; this.fo(ctx, Math.round(o.x - ox), Math.round(o.y - oy), this, ox, oy); }
}
export const fn = (m, o) => m.add(new Fn(m, o));
/** pixel arrow: tip at (x,y) pointing at angle a */
export function arrow(ctx, x, y, a, o = {}) {
  const L = o.len || 12, c = Math.cos(a), s = Math.sin(a), nx = -s, ny = c, sh = o.shaft || '#b88a58', hd = o.head || '#f0f0f8', fl = o.fl || '#e8e8f0', w = o.w || 1;
  pline(ctx, x - c * L, y - s * L, x, y, w, sh);
  const hl = o.hl || 4; pline(ctx, x - c * hl + nx * 2, y - s * hl + ny * 2, x + c, y + s, 1, hd); pline(ctx, x - c * hl - nx * 2, y - s * hl - ny * 2, x + c, y + s, 1, hd); px(ctx, x - c * 2 - 0.5, y - s * 2 - 0.5, 2, hd);
  for (const q of [-1, 1]) { pline(ctx, x - c * L, y - s * L, x - c * (L - 3) + nx * q * 2, y - s * (L - 3) + ny * q * 2, 1, fl); pline(ctx, x - c * (L - 2), y - s * (L - 2), x - c * (L - 5) + nx * q * 2, y - s * (L - 5) + ny * q * 2, 1, fl); }
}
/** n firing angles of a projectile skill */
export const angs = (c) => { const n = Math.max(1, c.P.count || 1), sp = (c.P.spread ?? (n > 1 ? 30 : 0)) * DEG; return Array.from({ length: n }, (_, i) => c.a + (n > 1 ? (i / (n - 1) - 0.5) * sp : 0)); };
/** fires `fn(mon)` once for every monster the projectile is about to touch (hit visuals live in trail since impact is only called for walls/aoe) */
export function touch(g, pr, f, key = '_tc') {
  const S = pr[key] = pr[key] || new Set();
  for (const mo of g.monsters) { if (mo.dead || mo.ally || S.has(mo)) continue; if (Math.hypot(mo.x - pr.x, mo.y - pr.y) < mo.r + (pr.size || 3) + 2 + pr.speed * 0.02) { S.add(mo); f(mo); } }
}
/** throttled particle trail helper */
export function every(pr, key, dt, sec, f) { pr[key] = (pr[key] || 0) + dt; if (pr[key] >= sec) { pr[key] = 0; f(); } }
/** monsters sorted by distance from (x,y) within r (excluding `not`) */
export const nearMons = (g, x, y, r, not) => g.monsters.filter(o => !o.dead && !o.ally && o !== not && Math.hypot(o.x - x, o.y - y) < r).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y));
/** flat-ground ellipse ring */
export const gring = (ctx, x, y, r, col, o = {}) => pring(ctx, x, y, r, col, o.step || 1.3, o.w || 1, r * (o.flat ?? 0.6), o.a0 || 0, o.a1 || TAU, o.skip || 0);
/** small 4/5/6-point star */
export function star(ctx, x, y, r, col, pts = 4, rot = 0) { for (let i = 0; i < pts; i++) { const a = rot + i / pts * TAU; pline(ctx, x, y, x + Math.cos(a) * r, y + Math.sin(a) * r, 1, col); } px(ctx, x, y, 1, col); }
