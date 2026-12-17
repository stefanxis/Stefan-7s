// Shared building blocks for the necromancer group: palettes, tiny bitmaps and a callback-driven Fx.
// Each skill composes its own look from these; nothing here is a finished skill effect.
import { Fx, TAU, clamp, ease, ramp, px, pline, pdisc, pring } from '../../engine.js';
import { rampAt as col } from '../../shapes.js';

export { TAU, clamp, ease, ramp, px, pline, pdisc, pring, col };

export const RP = {
  bone: ['#2a2418', '#8a7c5c', '#c8bc98', '#ece4c8', '#fff8e8'],
  soul: ['#04201c', '#0e6a58', '#2ee0b0', '#9affdc', '#eafff8'],
  ghost: ['#16284a', '#4a6aa8', '#9ab8e8', '#d0e4ff', '#ffffff'],
  blood: ['#2a0408', '#7a0c18', '#c01830', '#ff4860', '#ffc0c8'],
  rot: ['#1a2008', '#4a5a14', '#8aa42a', '#c4d850', '#f0f8a0'],
  void: ['#050208', '#1a0a2c', '#3a1468', '#7a38c8', '#c8a0ff'],
  ember: ['#2a0a18', '#7a1030', '#d0302a', '#ff8a30', '#ffe8a0'],
};

/** callback-driven Fx: o = { x,y,dur,layer,el|ramp,follow, fn(ctx,ox,oy,fx), tick(fx,dt) } */
export class D extends Fx {
  constructor(m, o) { super(o, o.dur ?? 0.6); this.m = m; this.rp = o.ramp || ramp(o.el || 'dark'); }
  tick(dt) { this.options.tick?.(this, dt); }
  draw(ctx, ox, oy) { this.options.fn(ctx, ox, oy, this); }
}
export const fx = (m, o) => m.add(new D(m, o));

// bitmaps: 'o' = ramp[0] outline, '1'-'4' ramp index, 'e' = eye colour, '.' empty
export const SKULL = ['..ooooo..', '.o33333o.', 'o3333333o', 'o3ee3ee3o', 'o3ee3ee3o', '.o33o33o.', '..o3333o.', '..o3o3o3o', '...ooooo.'];
export const HAND = ['.o.o.o.o..', 'o3o3o3o3o.', 'o3o3o3o3o.', 'o333333o.o', '.o33333o3o', '..o33333o.', '...o333o..', '...o3o3o..', '...o3o3o..', '...o3o3o..'];
export const CLAW = ['o...o...o.', 'o3..o3..o3', 'o3o.o3o.o3', '.o3o3o3o3o', '.o33333o3o', '..o33333o.', '...o333o..', '...o3o3o..', '...o333o..', '...o333o..'];
export const GHOST = ['...ooo...', '..o333o..', '.o33333o.', '.o3e3e3o.', '.o33333o.', '.o3ooo3o.', '.o33333o.', '.o33333o.', '.o3o33o3o', '.o.o3o.o.'];
export const WOLF = ['..............oo..', '.............o33o.', '.o..........o333oo', '.o3ooooooooo3e33oo', 'o3333333333333333o', 'o33333333333oooo..', '.o333333333o......', '.o3o.o3o.o3o......', '.o3o.o3o.o3o......', '.oo..oo..oo.......'];
export const WRAITH = ['...ooooo...', '..o33333o..', '.o3333333o.', '.o3ooooo3o.', '.o3oeoeo3o.', '.o3ooooo3o.', '..o33333o..', '.o3333333o.', 'o333333333o', 'o333333333o', 'o33333o3333', '.o333.o33o.', '..o3o..o3o.', '...o....o..'];
export const TOMB = ['..ooooooo..', '.o3333333o.', 'o333o3o333o', 'o33333o3333', 'o333ooooo3o', 'o33333o3333', 'o3333333333', 'o3333333333', 'o3333333333', 'ooooooooooo'];
export const HUMAN = ['..ooo..', '.o333o.', '.o3e3o.', '..o3o..', '.ooooo.', 'o3o3o3o', 'o3o3o3o', '.o333o.', '..o3o..', '.o3.3o.', '.o3.3o.', '.oo.oo.'];

/** draw bitmap anchored at bottom-centre (cx,by). rise 0..1 reveals rows from the top (emerging from ground). */
export function spr(ctx, rows, cx, by, sc, rp, eye, alpha = 1, rise = 1, flip = 1) {
  const h = rows.length, w = rows[0].length, n = Math.ceil(h * clamp(rise)); if (n <= 0 || alpha <= 0) return;
  ctx.globalAlpha = clamp(alpha); const top = by - n * sc;
  for (let j = 0; j < n; j++) for (let i = 0; i < w; i++) {
    const c = rows[j][flip > 0 ? i : w - 1 - i]; if (c === '.') continue;
    ctx.fillStyle = c === 'o' ? rp[0] : c === 'e' ? eye : rp[Math.min(4, +c)];
    ctx.fillRect(Math.round(cx + (i - w / 2) * sc), Math.round(top + j * sc), sc, sc);
  }
  ctx.globalAlpha = 1;
}
/** bone segment with knobbed ends */
export function boneSeg(ctx, x0, y0, x1, y1, rp, w = 2) {
  pline(ctx, x0, y0, x1, y1, w + 1, rp[1]); pline(ctx, x0, y0, x1, y1, w, rp[3]);
  pdisc(ctx, x0, y0, Math.max(1, Math.round(w * 0.8)), rp[3]); pdisc(ctx, x1, y1, Math.max(1, Math.round(w * 0.8)), rp[3]);
}
/** triangular shard from (x,y) pointing at angle a */
export function shard(ctx, x, y, a, len, wid, rp) {
  const ca = Math.cos(a), sa = Math.sin(a);
  for (let i = 0; i < len; i++) { const u = i / len, w = Math.round(wid * (1 - u)); for (let j = -w; j <= w; j++) { ctx.fillStyle = Math.abs(j) < w * 0.4 + 0.1 ? rp[3] : rp[1]; ctx.fillRect(Math.round(x + ca * i - sa * j), Math.round(y + sa * i + ca * j), 1, 1); } }
}
/** small pale soul wisp: head disc + tapering tail toward angle `back` */
export function wisp(ctx, x, y, back, rp, s = 2, tail = 7) {
  for (let i = tail; i > 0; i--) { const u = i / tail; ctx.globalAlpha = (1 - u) * 0.8; pdisc(ctx, x + Math.cos(back) * i * 1.3, y + Math.sin(back) * i * 1.3, Math.max(1, Math.round(s * (1 - u * 0.7))), rp[Math.min(3, 1 + Math.round((1 - u) * 2))]); }
  ctx.globalAlpha = 1; pdisc(ctx, x, y, s, rp[3]); px(ctx, x - 1, y - 1, 1, rp[4]);
}
export const arcPt = (x0, y0, x1, y1, t, bend) => { const mx = (x0 + x1) / 2 + (y1 - y0) * bend, my = (y0 + y1) / 2 - (x1 - x0) * bend, a = (1 - t) ** 2, b = 2 * (1 - t) * t, c = t * t; return [a * x0 + b * mx + c * x1, a * y0 + b * my + c * y1]; };
export const grow = (k, a, b) => clamp((k - a) / (b - a));
