// Shared drawing helpers for the mage group. Each skill still builds its own composition from these low-level pieces.
import { Fx, TAU, clamp, lerp, ease, ramp, px, pline, pdisc, pring } from '../../engine.js';
export { Fx, TAU, clamp, lerp, ease, ramp, px, pline, pdisc, pring };
/** colour from ramp by 0..1 */
export const C = (rp, k) => rp[Math.max(0, Math.min(rp.length - 1, Math.floor(k * rp.length)))];
/** generic procedural Fx: o.draw(ctx,ox,oy,fx,layer), o.tick(fx,dt) */
export class Live extends Fx {
  constructor(m, o) { super(o, o.dur ?? 1); this.m = m; this.rp = o.ramp || ramp(o.el); this.st = {}; o.init?.(this); }
  tick(dt) { this.options.tick?.(this, dt); }
  draw(ctx, ox, oy, layer) { this.options.draw(ctx, ox, oy, this, layer); }
}
export const live = (m, o) => m.add(new Live(m, o));
/** jagged polyline from a to b */
export function jag(ctx, R, x0, y0, x1, y1, seg, amp, w, col) {
  const L = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / L, ny = (x1 - x0) / L, n = Math.max(2, Math.round(L / seg)); let px_ = x0, py_ = y0;
  for (let i = 1; i <= n; i++) { const t = i / n, j = i === n ? 0 : (R() - .5) * amp * 2; const X = x0 + (x1 - x0) * t + nx * j, Y = y0 + (y1 - y0) * t + ny * j; pline(ctx, px_, py_, X, Y, w, col); px_ = X; py_ = Y; }
}
/** 4-point twinkle star */
export function star4(ctx, x, y, r, col, core) {
  x = Math.round(x); y = Math.round(y); ctx.fillStyle = col; ctx.fillRect(x - r, y, r * 2 + 1, 1); ctx.fillRect(x, y - r, 1, r * 2 + 1);
  if (r > 2) { ctx.fillRect(x - 1, y - 1, 3, 3); } if (core) { ctx.fillStyle = core; ctx.fillRect(x, y, 1, 1); }
}
/** flame tongue rising from (x,y) of height h */
export function flame(ctx, x, y, h, w, t, rp, ph = 0, heat = 1) {
  for (let i = 0; i < h; i++) { const u = i / h, taper = Math.pow(1 - u, 0.75), wob = Math.sin(i * 0.5 - t * 16 + ph) * (0.5 + u * 1.5), ww = Math.max(0, w * taper * (1 + .25 * Math.sin(i * .3 + ph)));
    if (ww < 0.5) continue; ctx.fillStyle = C(rp, 0.3 * heat + u * 0.1); ctx.fillRect(Math.round(x + wob - ww), Math.round(y - i), Math.round(ww * 2) + 1, 1);
    if (u < 0.82) { ctx.fillStyle = C(rp, 0.62 * heat); const w2 = ww * 0.62; ctx.fillRect(Math.round(x + wob - w2), Math.round(y - i), Math.round(w2 * 2) + 1, 1); }
    if (u < 0.5) { ctx.fillStyle = C(rp, 0.95); const w3 = ww * 0.3; ctx.fillRect(Math.round(x + wob - w3), Math.round(y - i), Math.max(1, Math.round(w3 * 2)), 1); } }
}
/** faceted spike (triangle, lit left side) */
export function spike(ctx, x, y, h, w, lit, dark, tip, edge) {
  for (let i = 0; i < h; i++) { const ww = Math.max(0, w * (1 - i / h)), L = Math.round(ww), yy = Math.round(y - i);
    ctx.fillStyle = dark; ctx.fillRect(Math.round(x), yy, L + 1, 1); ctx.fillStyle = lit; ctx.fillRect(Math.round(x - L), yy, L, 1);
    if (edge) { ctx.fillStyle = edge; ctx.fillRect(Math.round(x - L), yy, 1, 1); ctx.fillRect(Math.round(x + L), yy, 1, 1); } }
  ctx.fillStyle = tip; ctx.fillRect(Math.round(x - 1), Math.round(y - h), 2, Math.max(1, Math.min(3, h)));
}
/** dithered ground disc (checker/bayer) */
export function dither(ctx, x, y, r, col, a, ry) {
  ctx.fillStyle = col; ry = ry ?? r; const per = Math.max(2, Math.round(1 / Math.max(0.12, a)));
  for (let j = -ry; j <= ry; j++) { const hw = Math.floor(r * Math.sqrt(Math.max(0, 1 - (j * j) / (ry * ry)))); for (let i = -hw; i <= hw; i++) if (((i + j) & 1) === 0 && ((i >> 1) + (j >> 1)) % per === 0 || a >= 0.85) ctx.fillRect(Math.round(x + i), Math.round(y + j), 1, 1); }
}
export const rnd = (R, a, b) => a + (b - a) * R();
/** world->local helper */
export const tipOf = (c, d = 8) => ({ x: c.ox + Math.cos(c.a) * d, y: c.oy + Math.sin(c.a) * d });
/** nearest living monsters to a point */
export function near(g, x, y, r, n, skip) {
  const out = []; for (const m of g.monsters) { if (m.dead || m === skip || m.ally) continue; const d = Math.hypot(m.x - x, m.y - y); if (d <= r) out.push([d, m]); }
  out.sort((a, b) => a[0] - b[0]); return out.slice(0, n).map(q => q[1]);
}
export const prng = (s) => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const hs = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
/** orbiting stun stars over a point (x,y world), dur seconds */
export function stunStars(m, x, y, dur = .9, el = 'lightning') { const rp = ramp(el); live(m, { el, dur, draw(ctx, ox, oy, f) { const k = f.k, X = x - ox, Y = y - oy - 13; ctx.globalAlpha = 1 - ease.in(clamp((k - .6) / .4)); for (let i = 0; i < 3; i++) { const a = f.t * 7 + i * TAU / 3; star4(ctx, X + Math.cos(a) * 7, Y + Math.sin(a) * 2.5, Math.sin(a) > 0 ? 2 : 1, rp[3], '#fff'); } ctx.globalAlpha = 1; } }); }
