// Paladin skill VFX: every skill has its own hand-composed look (see README.md). Helpers below are drawing tools only.
import { Fx, TAU, clamp, ease, ramp, px, pline, pdisc, pring } from '../engine.js';
import { Crescent, Ring, Bolt, Pillar, Spikes, Glyph, Flash, Emitter, Beam, Rays, Blast } from '../shapes.js';

const HP = ramp('holy'), PP = ramp('physical'), DP = ramp('dark');
const at = (rp, k) => rp[Math.max(0, Math.min(rp.length - 1, Math.floor(k * rp.length)))];
const PI = Math.PI;
/** generic custom-drawn effect. o: x,y,dur,el|rp,follow,dy,fn(ctx,x,y,fx),tick(fx,dt) */
class Anim extends Fx {
  constructor(m, o) { super(o, o.dur); this.m = m; this.rp = o.rp || ramp(o.el || 'holy'); if (o.follow) { this.o_dx = 0; this.o_dy = o.dy || 0; } }
  tick(dt) { this.options.tick?.(this, dt); }
  draw(ctx, ox, oy) { this.options.fn(ctx, this.options.x - ox, this.options.y - oy, this); }
}
const A = (m, o) => m.add(new Anim(m, o));
const env = (f, a = 6, b = 3) => clamp(Math.min(f.t * a, (f.dur - f.t) * b));
function poly(ctx, pts, col) { // convex scanline fill
  let y0 = 1e9, y1 = -1e9; for (const p of pts) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); } ctx.fillStyle = col; const n = pts.length;
  for (let y = Math.round(y0); y <= Math.round(y1); y++) { let lo = 1e9, hi = -1e9; for (let i = 0; i < n; i++) { const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % n]; if ((ay <= y && by > y) || (by <= y && ay > y)) { const x = ax + (y - ay) / (by - ay) * (bx - ax); lo = Math.min(lo, x); hi = Math.max(hi, x); } } if (hi >= lo) ctx.fillRect(Math.round(lo), y, Math.max(1, Math.round(hi - lo)), 1); }
}
const star4 = (ctx, x, y, r, col) => { ctx.fillStyle = col; ctx.fillRect(Math.round(x - r), Math.round(y), r * 2 + 1, 1); ctx.fillRect(Math.round(x), Math.round(y - r), 1, r * 2 + 1); const d = Math.max(1, r >> 1); ctx.fillRect(Math.round(x - d), Math.round(y - d), 1, 1); ctx.fillRect(Math.round(x + d), Math.round(y - d), 1, 1); ctx.fillRect(Math.round(x - d), Math.round(y + d), 1, 1); ctx.fillRect(Math.round(x + d), Math.round(y + d), 1, 1); };
const cross = (ctx, x, y, s, col) => { ctx.fillStyle = col; ctx.fillRect(Math.round(x), Math.round(y - s), 1, s * 2 + 2); ctx.fillRect(Math.round(x - Math.ceil(s * 0.6)), Math.round(y - s * 0.3), Math.ceil(s * 1.2) + 1, 1); };
const spokes = (ctx, x, y, n, r0, r1, rot, col, w = 1, ry = 1) => { for (let i = 0; i < n; i++) { const a = rot + i / n * TAU; pline(ctx, x + Math.cos(a) * r0, y + Math.sin(a) * r0 * ry, x + Math.cos(a) * r1, y + Math.sin(a) * r1 * ry, w, col); } };
const feather = (ctx, x, y, a, len, w, rp, k = 1) => { const ca = Math.cos(a), sa = Math.sin(a); pline(ctx, x, y, x + ca * len, y + sa * len, w, at(rp, 0.5 * k)); pline(ctx, x + ca * len * 0.15, y + sa * len * 0.15, x + ca * len * 0.9, y + sa * len * 0.9, Math.max(1, w - 2), at(rp, 0.8 * k)); px(ctx, x + ca * len, y + sa * len, 1, at(rp, 0.99)); };
const shieldShape = (ctx, x, y, s, rp, emblem = true, lit = 1) => { // heater shield, centred, half-height s
  const pts = [[x - s * 0.8, y - s], [x + s * 0.8, y - s], [x + s * 0.8, y - s * 0.1], [x, y + s], [x - s * 0.8, y - s * 0.1]]; poly(ctx, pts, at(rp, 0.2)); const q = s - 2; poly(ctx, [[x - q * 0.8, y - q], [x + q * 0.8, y - q], [x + q * 0.8, y - q * 0.1], [x, y + q], [x - q * 0.8, y - q * 0.1]], at(rp, 0.55 * lit + 0.1)); if (emblem) cross(ctx, x, y - s * 0.25, Math.max(2, s * 0.4), at(rp, 0.99)); };
const swordIcon = (ctx, x, y, a, len, rp) => { const ca = Math.cos(a), sa = Math.sin(a), nx = -sa, ny = ca; pline(ctx, x - ca * len * 0.4, y - sa * len * 0.4, x + ca * len * 0.6, y + sa * len * 0.6, 3, at(rp, 0.45)); pline(ctx, x - ca * len * 0.3, y - sa * len * 0.3, x + ca * len * 0.62, y + sa * len * 0.62, 1, at(rp, 0.99)); pline(ctx, x - ca * len * 0.4 + nx * 3, y - sa * len * 0.4 + ny * 3, x - ca * len * 0.4 - nx * 3, y - sa * len * 0.4 - ny * 3, 1, at(rp, 0.8)); px(ctx, x - ca * len * 0.5, y - sa * len * 0.5, 2, at(rp, 0.3)); };
const stars = (m, x, y, dur, n = 3, r = 9) => A(m, { x, y, dur, fn: (ctx, X, Y, f) => { const e = env(f, 8, 4); ctx.globalAlpha = e; for (let i = 0; i < n; i++) { const a = f.t * 7 + i / n * TAU; star4(ctx, X + Math.cos(a) * r, Y - 14 + Math.sin(a) * 3, 1 + (Math.sin(a) > 0 ? 1 : 0), at(f.rp, 0.9)); } ctx.globalAlpha = 1; } });
const motes = (m, x, y, o) => m.burst({ el: 'holy', size: 1, life: 0.7, glow: 0.5, ...o, x, y });
const groundDisc = (ctx, x, y, r, col, d = 0.35, flat = 0.55) => { for (let j = -Math.round(r * flat); j <= Math.round(r * flat); j++) { const hw = Math.floor(r * Math.sqrt(Math.max(0, 1 - (j / (r * flat)) ** 2))); for (let i = -hw; i <= hw; i += 2) if (((i + j * 3) & 3) / 4 < d * 2) ctx.fillRect(Math.round(x + i), Math.round(y + j), 2, 1); } ctx.fillStyle = col; };

export const cast = {}, ground = {}, proj = {};

// ---------------------------------------------------------------- ACTIVE: melee slashes
// Holy Strike: two full 180-degree sweeps (forward then back) with cross-shaped glints at the arc tips
cast.paladin_a01 = c => { const { m, ox, oy, a, T } = c, r = T(c.P.range), x = ox + Math.cos(a) * 4, y = oy + 6;
  m.add(new Crescent(m, { x, y: oy, el: 'holy', angle: a, r, arc: PI, thick: 8, dir: 1, dur: 0.24 }));
  m.later(0.12, () => m.add(new Crescent(m, { x, y: oy, el: 'holy', angle: a, r: r - 4, arc: PI, thick: 7, dir: -1, dur: 0.24 })));
  for (const [s, d] of [[1, 0.07], [-1, 0.07], [1, 0.19], [-1, 0.19]]) m.later(d, () => { const q = a + s * PI / 2, tx = x + Math.cos(q) * r * 0.9, ty = oy + Math.sin(q) * r * 0.9; A(m, { x: tx, y: ty, dur: 0.22, fn: (ctx, X, Y, f) => { ctx.globalAlpha = 1 - f.k; cross(ctx, X, Y, 4 - Math.floor(f.k * 3), at(HP, 0.99)); ctx.globalAlpha = 1; } }); }); };

// Rebuke: two crossing short chops (an X) with a stun-star halo where they cross
cast.paladin_a21 = c => { const { m, ox, oy, a, T } = c, r = T(c.P.range); m.add(new Crescent(m, { x: ox, y: oy, el: 'holy', angle: a - 0.35, r, arc: 1.9, thick: 8, dir: 1, dur: 0.18 }));
  m.later(0.1, () => { m.add(new Crescent(m, { x: ox, y: oy, el: 'holy', angle: a + 0.35, r, arc: 1.9, thick: 8, dir: -1, dur: 0.18 })); const fx = ox + Math.cos(a) * r * 0.85, fy = oy + Math.sin(a) * r * 0.85;
    m.add(new Ring(m, { x: fx, y: fy, el: 'holy', r: 16, dur: 0.25, thick: 2 })); A(m, { x: fx, y: fy, dur: 0.2, fn: (ctx, X, Y, f) => { ctx.globalAlpha = 1 - f.k; spokes(ctx, X, Y, 8, 3, 12 * (0.4 + f.k), 0.4, at(HP, 0.99)); ctx.globalAlpha = 1; } }); stars(m, fx, fy + 6, 0.8); }); };

// Crusader's Strike: one heavy steel chop, plus a crusader cross that burns onto the ground
cast.paladin_a22 = c => { const { m, ox, oy, a, T } = c, r = T(c.P.range); m.add(new Crescent(m, { x: ox, y: oy, el: 'physical', angle: a, r, arc: PI / 2, thick: 12, dir: 1, dur: 0.22, sparks: 0.9 }));
  const fx = ox + Math.cos(a) * (r - 4), fy = oy + 6 + Math.sin(a) * (r - 4) * 0.8;
  m.later(0.1, () => { A(m, { x: fx, y: fy, dur: 0.6, fn: (ctx, X, Y, f) => { const e = f.k < 0.2 ? f.k / 0.2 : 1 - (f.k - 0.2) / 0.8; ctx.globalAlpha = e; pdisc(ctx, X, Y - 4, 11, at(HP, 0.4), 0.3); cross(ctx, X, Y - 4, 13, at(HP, 0.5)); cross(ctx, X, Y - 4, 11, at(HP, 0.99)); ctx.globalAlpha = e * 0.6; ctx.fillStyle = at(HP, 0.3); ctx.fillRect(X - 10, Y + 5, 21, 1); ctx.globalAlpha = 1; } }); m.burst({ x: fx, y: fy, n: 7, speed: 70, a, spread: 2.2, el: 'physical', size: 2, shape: 'chunk', life: 0.4, up: 30 }); }); };

// Hallowed Cleave: one wide heavy sweep leaving a filled fan of light behind it
cast.paladin_a32 = c => { const { m, ox, oy, a, T } = c, r = T(c.P.range), arc = c.P.arc * PI / 180; m.add(new Crescent(m, { x: ox, y: oy, el: 'holy', angle: a, r, arc, thick: 13, dir: -1, dur: 0.3 }));
  A(m, { x: ox, y: oy + 6, dur: 0.34, fn: (ctx, X, Y, f) => { const k = f.k, head = ease.out4(clamp(k * 2)), a0 = a + arc / 2; ctx.globalAlpha = (1 - k) * 0.5; for (let i = 0; i < 26; i++) { const u = i / 26 * head, q = a0 - arc * u; for (let rr = 6; rr < r - 4; rr += 3) if (((rr / 3 + i) & 1) === 0) { ctx.fillStyle = at(HP, 0.2 + rr / r * 0.5); ctx.fillRect(Math.round(X + Math.cos(q) * rr), Math.round(Y - 6 + Math.sin(q) * rr), 2, 2); } } ctx.globalAlpha = 1; } });
  for (let i = 0; i < 6; i++) m.later(0.04 * i, () => { const q = a + arc / 2 - arc * (i / 6); motes(m, ox + Math.cos(q) * r, oy + Math.sin(q) * r, { n: 2, a: q, spread: 0.6, speed: 60, shape: 'star', life: 0.45 }); }); };

// Condemn: two parallel dark-gold strokes (a verdict "||") and a dragging curse sigil that clamps the ground (slow)
cast.paladin_a35 = c => { const { m, ox, oy, a, T } = c, r = T(c.P.range);
  m.add(new Crescent(m, { x: ox, y: oy, el: 'dark', angle: a - 0.25, r, arc: 1.6, thick: 12, dir: 1, dur: 0.22 }));
  m.later(0.12, () => { m.add(new Crescent(m, { x: ox, y: oy, el: 'dark', angle: a + 0.25, r: r + 4, arc: 1.6, thick: 12, dir: -1, dur: 0.22 }));
    const fx = ox + Math.cos(a) * r * 0.9, fy = oy + 6 + Math.sin(a) * r * 0.9;
    A(m, { x: fx, y: fy, dur: 0.9, fn: (ctx, X, Y, f) => { const e = env(f, 10, 2.5), rr = 10; ctx.globalAlpha = e; pring(ctx, X, Y, rr, at(DP, 0.7), 1.2, 1, rr * 0.5); for (let i = 0; i < 4; i++) { const q = f.t * 1.5 + i * PI / 2; pline(ctx, X + Math.cos(q) * rr, Y + Math.sin(q) * rr * 0.5, X + Math.cos(q) * (rr + 4), Y + Math.sin(q) * (rr + 4) * 0.5, 1, at(HP, 0.8)); } ctx.fillStyle = at(DP, 0.99); ctx.fillRect(X, Y - 5, 1, 9); ctx.fillRect(X - 2, Y - 1, 5, 1); ctx.globalAlpha = 1; } });
    m.burst({ x: fx, y: fy, n: 8, el: 'dark', shape: 'smoke', size: 2, s1: 4, speed: 18, g: -10, life: 0.7, glow: 0 }); }); };

// ---------------------------------------------------------------- PROJECTILES
// Smite: three needle-shaped bolts of faith; impact is a thin vertical strike of light
cast.paladin_a02 = c => { const { m, ox, oy, a, P } = c; const n = P.count || 3;
  A(m, { x: ox, y: oy, dur: 0.22, fn: (ctx, X, Y, f) => { ctx.globalAlpha = 1 - f.k; for (let i = 0; i < n; i++) { const q = a + (i - (n - 1) / 2) * P.spread * PI / 180 * 1.2; pline(ctx, X + Math.cos(q) * 4, Y + Math.sin(q) * 4, X + Math.cos(q) * (8 + f.k * 14), Y + Math.sin(q) * (8 + f.k * 14), 1, at(HP, 0.99)); } ctx.globalAlpha = 1; } }); m.add(new Flash(m, { x: ox + Math.cos(a) * 8, y: oy + Math.sin(a) * 8, el: 'holy', r: 4, dur: 0.1 })); };
proj.paladin_a02 = {
  draw(ctx, pr, x, y, t) { const a = pr.a || 0, ca = Math.cos(a), sa = Math.sin(a); x = Math.round(x); y = Math.round(y); pline(ctx, x - ca * 16, y - sa * 16, x + ca * 6, y + sa * 6, 5, at(HP, 0.3)); pline(ctx, x - ca * 13, y - sa * 13, x + ca * 7, y + sa * 7, 3, at(HP, 0.6)); pline(ctx, x - ca * 10, y - sa * 10, x + ca * 9, y + sa * 9, 1, at(HP, 0.99)); pdisc(ctx, x + ca * 8, y + sa * 8, 3, '#ffffff'); star4(ctx, x + ca * 8, y + sa * 8, 4, at(HP, 0.85)); if (((t * 20) | 0) & 1) star4(ctx, x - ca * 9, y - sa * 9, 2, at(HP, 0.8)); },
  trail(g, pr, dt) { pr._t = (pr._t || 0) + dt; if (pr._t < 0.035) return; pr._t = 0; g.fxm.burst({ x: pr.x, y: pr.y, n: 1, a: pr.a + PI, spread: 0.4, speed: 24, el: 'holy', shape: 'plus', life: 0.35, glow: 0.6 }); },
  impact(g, pr, x, y) { const m = g.fxm; A(m, { x, y, dur: 0.28, fn: (ctx, X, Y, f) => { const k = f.k, h = 34 * ease.out4(clamp(k * 4)), w = Math.max(0, 3 * (1 - k)); ctx.globalAlpha = 1 - k * k; ctx.fillStyle = at(HP, 0.5); ctx.fillRect(Math.round(X - w - 1), Math.round(Y - h), Math.round(w * 2 + 3), Math.round(h)); ctx.fillStyle = at(HP, 0.99); ctx.fillRect(Math.round(X - w * 0.4), Math.round(Y - h), Math.max(1, Math.round(w * 0.8)), Math.round(h)); ctx.globalAlpha = 1; star4(ctx, X, Y, 5 - Math.floor(k * 4), at(HP, 0.99)); } }); motes(m, x, y, { n: 4, speed: 50, up: 30, shape: 'plus' }); } };

// Hammer of Wrath: a spinning war hammer; impact = shock ring and orbiting stun stars
cast.paladin_a05 = c => { const { m, ox, oy, a } = c; A(m, { x: ox, y: oy, dur: 0.3, fn: (ctx, X, Y, f) => { ctx.globalAlpha = 1 - f.k; const q = a - PI * 0.5 + f.k * PI * 0.8, e = 10; pline(ctx, X + Math.cos(q) * 3, Y + Math.sin(q) * 3, X + Math.cos(q) * e, Y + Math.sin(q) * e, 2, at(HP, 0.5)); poly(ctx, [[X + Math.cos(q) * e - 3, Y + Math.sin(q) * e - 3], [X + Math.cos(q) * e + 3, Y + Math.sin(q) * e - 3], [X + Math.cos(q) * e + 3, Y + Math.sin(q) * e + 3], [X + Math.cos(q) * e - 3, Y + Math.sin(q) * e + 3]], at(HP, 0.9)); ctx.globalAlpha = 1; } }); };
proj.paladin_a05 = {
  draw(ctx, pr, x, y, t) { x = Math.round(x); y = Math.round(y); const q = t * 16, ca = Math.cos(q), sa = Math.sin(q), nx = -sa, ny = ca; pline(ctx, x - ca * 6, y - sa * 6, x + ca * 4, y + sa * 4, 2, at(HP, 0.2)); const hx = x + ca * 6, hy = y + sa * 6; poly(ctx, [[hx + nx * 5 - ca * 3, hy + ny * 5 - sa * 3], [hx + nx * 5 + ca * 3, hy + ny * 5 + sa * 3], [hx - nx * 5 + ca * 3, hy - ny * 5 + sa * 3], [hx - nx * 5 - ca * 3, hy - ny * 5 - sa * 3]], at(HP, 0.6)); pline(ctx, hx + nx * 4, hy + ny * 4, hx - nx * 4, hy - ny * 4, 1, at(HP, 0.99)); px(ctx, hx, hy, 1, '#ffffff'); },
  trail(g, pr, dt) { pr._t = (pr._t || 0) + dt; if (pr._t < 0.03) return; pr._t = 0; g.fxm.burst({ x: pr.x, y: pr.y, n: 2, a: pr.a + PI, spread: 1.2, speed: 45, el: 'holy', shape: 'spark', life: 0.3, glow: 0.4 }); },
  impact(g, pr, x, y) { const m = g.fxm; m.add(new Ring(m, { x, y, el: 'holy', r: 26, dur: 0.35, thick: 3, n: 2 })); m.add(new Flash(m, { x, y, el: 'holy', r: 8, dur: 0.2 })); m.add(new Rays(m, { x, y, el: 'holy', n: 10, r: 20, dur: 0.2 })); stars(m, x, y + 6, 1.2); m.burst({ x, y, n: 6, speed: 90, el: 'holy', shape: 'chunk', life: 0.35, up: 30, size: 1 }); } };

// Exorcism: consecrated white-gold fireballs; impact ignites a tongue-flame (burn)
cast.paladin_a28 = c => { const { m, ox, oy, a, P } = c, n = P.count || 3; A(m, { x: ox, y: oy, dur: 0.28, fn: (ctx, X, Y, f) => { ctx.globalAlpha = 1 - f.k; for (let i = 0; i < n; i++) { const q = a + (i - (n - 1) / 2) * 0.35, d = 6 + f.k * 10; pdisc(ctx, X + Math.cos(q) * d, Y + Math.sin(q) * d, 2 - (f.k > 0.5 ? 1 : 0), at(HP, 0.8)); } ctx.globalAlpha = 1; } }); m.burst({ x: ox + Math.cos(a) * 8, y: oy + Math.sin(a) * 8, n: 6, a, spread: 1, speed: 60, el: 'holy', up: 25, life: 0.35, shape: 'wisp' }); };
proj.paladin_a28 = {
  draw(ctx, pr, x, y, t) { const a = pr.a || 0, ca = Math.cos(a), sa = Math.sin(a); x = Math.round(x); y = Math.round(y); for (let i = 3; i >= 1; i--) pdisc(ctx, x - ca * i * 5 + Math.sin(t * 40 + i) * 1.8, y - sa * i * 5 - i * 2 + Math.cos(t * 33 + i) * 1.8, 7 - i * 1.5, at(HP, 0.25 + 0.15 * (3 - i))); pdisc(ctx, x, y, 7, at(HP, 0.45)); pdisc(ctx, x, y, 5, at(HP, 0.8)); pdisc(ctx, x, y, 2, '#ffffff'); pring(ctx, x, y, 9, at(HP, 0.9), 1.2, 1, 9, t * 8, t * 8 + 4); const tip = Math.sin(t * 30) * 1.5; px(ctx, x + ca * 5 + tip, y + sa * 5 - 2, 1, at(HP, 0.9)); },
  trail(g, pr, dt) { pr._t = (pr._t || 0) + dt; if (pr._t < 0.02) return; pr._t = 0; g.fxm.burst({ x: pr.x, y: pr.y, n: 2, a: -PI / 2, spread: 1.2, speed: 25, up: 20, el: 'holy', shape: 'wisp', life: 0.6, size: 3, glow: 0.6 }); },
  impact(g, pr, x, y) { const m = g.fxm; m.add(new Flash(m, { x, y, el: 'holy', r: 12, dur: 0.16 })); A(m, { x, y: y + 4, dur: 0.85, fn: (ctx, X, Y, f) => { const e = env(f, 10, 2.2); for (let i = -2; i <= 2; i++) { const h = (7 + Math.sin(f.t * 20 + i * 2.1) * 3) * e * (1 - Math.abs(i) * 0.18); ctx.fillStyle = at(HP, 0.35); ctx.fillRect(X + i * 3 - 1, Math.round(Y - h), 3, Math.round(h)); ctx.fillStyle = at(HP, 0.85); ctx.fillRect(X + i * 3, Math.round(Y - h * 0.7), 1, Math.round(h * 0.7)); } } }); } };

// ---------------------------------------------------------------- GROUND
// Judgment: scales-of-justice telegraph (ring + vertical sword of light lowering), then a single narrow column of verdict
cast.paladin_a03 = c => { const { m, tx, ty, P, T } = c, r = T(P.radius), d = P.delay;
  A(m, { x: tx, y: ty, dur: d, fn: (ctx, X, Y, f) => { const k = f.k; ctx.globalAlpha = 0.9; pring(ctx, X, Y, r, at(HP, 0.6), 2, 1, r * 0.5, 0, TAU, 3); pring(ctx, X, Y, r * (1 - k), at(HP, 0.99), 1.5, 1, r * (1 - k) * 0.5); cross(ctx, X, Y, 5, at(HP, 0.8)); const sh = 90 * (1 - ease.out(k)); pline(ctx, X, Y - sh - 40, X, Y - sh, 3, at(HP, 0.6)); pline(ctx, X, Y - sh - 40, X, Y - sh, 1, at(HP, 0.99)); pline(ctx, X - 5, Y - sh - 30, X + 5, Y - sh - 30, 1, at(HP, 0.9)); ctx.globalAlpha = 1; } }); };
ground.paladin_a03 = c => { const { m, tx, ty, P, T } = c, r = T(P.radius); m.add(new Pillar(m, { x: tx, y: ty, el: 'holy', h: 130, w: 9, dur: 0.5 })); m.add(new Ring(m, { x: tx, y: ty, el: 'holy', r, dur: 0.45, flat: 0.55, thick: 2 })); m.add(new Flash(m, { x: tx, y: ty, el: 'holy', r: 10, dur: 0.2 }));
  A(m, { x: tx, y: ty, dur: 0.5, fn: (ctx, X, Y, f) => { ctx.globalAlpha = 1 - f.k; cross(ctx, X, Y, 12 - Math.floor(f.k * 4), at(HP, 0.9)); ctx.globalAlpha = 1; } }); };

// Sacred Ground: a rune circle inscribes itself (8-point), then light spikes erupt along the rim and the floor glows
cast.paladin_a11 = c => { const { m, tx, ty, P, T } = c, r = T(P.radius), d = P.delay;
  A(m, { x: tx, y: ty, dur: d, fn: (ctx, X, Y, f) => { const k = f.k, fl = 0.55; ctx.globalAlpha = 0.85; pring(ctx, X, Y, r, at(HP, 0.7), 1.3, 1, r * fl, -PI / 2, -PI / 2 + TAU * ease.out(k)); for (let i = 0; i < 8; i++) { const q = i / 8 * TAU - PI / 2; if (i / 8 < k) { px(ctx, X + Math.cos(q) * r * 0.78, Y + Math.sin(q) * r * 0.78 * fl, 2, at(HP, 0.99)); const q2 = ((i + 3) % 8) / 8 * TAU - PI / 2; pline(ctx, X + Math.cos(q) * r * 0.78, Y + Math.sin(q) * r * 0.78 * fl, X + Math.cos(q2) * r * 0.78, Y + Math.sin(q2) * r * 0.78 * fl, 1, at(HP, 0.45)); } } ctx.globalAlpha = 1; } }); };
ground.paladin_a11 = c => { const { m, tx, ty, P, T } = c, r = T(P.radius); m.add(new Spikes(m, { x: tx, y: ty, el: 'holy', mode: 'ring', n: 16, r: r * 0.95, h: 26, dur: 0.7 })); m.add(new Spikes(m, { x: tx, y: ty, el: 'holy', mode: 'field', n: 8, r: r * 0.6, h: 14, dur: 0.6 })); m.add(new Ring(m, { x: tx, y: ty, el: 'holy', r, dur: 0.4, flat: 0.55 }));
  A(m, { x: tx, y: ty, dur: 1.1, fn: (ctx, X, Y, f) => { ctx.globalAlpha = 0.5 * env(f, 8, 2.5); ctx.fillStyle = at(HP, 0.35); groundDisc(ctx, X, Y, r, at(HP, 0.5), 0.3); ctx.globalAlpha = 1; } }); };

// Wrath of God: a big X-brace telegraph, then three heavy bolts out of the sky with scorch rays
cast.paladin_a23 = c => { const { m, tx, ty, P, T } = c, r = T(P.radius), d = P.delay;
  A(m, { x: tx, y: ty, dur: d, fn: (ctx, X, Y, f) => { const k = f.k, pu = 0.6 + 0.4 * Math.sin(f.t * 22); ctx.globalAlpha = pu; pring(ctx, X, Y, r, at(HP, 0.45 + k * 0.5), 1.4, 2, r * 0.55); pline(ctx, X - r * 0.7, Y - r * 0.4, X + r * 0.7, Y + r * 0.4, 1, at(HP, 0.5)); pline(ctx, X - r * 0.7, Y + r * 0.4, X + r * 0.7, Y - r * 0.4, 1, at(HP, 0.5)); ctx.globalAlpha = 1; const sy = Y - 150 + k * 40; spokes(ctx, X, sy, 10, 4, 8 + k * 24, f.t * 3, at(HP, 0.7)); pdisc(ctx, X, sy, 3 + Math.round(k * 5), at(HP, 0.99)); } }); };
ground.paladin_a23 = c => { const { m, tx, ty, P, T } = c, r = T(P.radius); const xs = [-0.55, 0.5, 0];
  xs.forEach((fx, i) => m.later(i * 0.07, () => { const x = tx + fx * r, y = ty + (i === 2 ? 0 : (i ? -1 : 1) * 6); m.add(new Bolt(m, { x: x + 10, y: y - 150, tx: x, ty: y, el: 'holy', jag: 18, w: 4, dur: 0.35, branches: 3 })); m.add(new Flash(m, { x, y, el: 'holy', r: 10, dur: 0.2 })); }));
  m.later(0.12, () => { m.add(new Pillar(m, { x: tx, y: ty, el: 'holy', h: 100, w: 22, dur: 0.55 })); m.add(new Ring(m, { x: tx, y: ty, el: 'holy', r, dur: 0.5, flat: 0.55, n: 2, thick: 3 })); m.add(new Rays(m, { x: tx, y: ty, el: 'holy', n: 16, r: r * 0.9, dur: 0.3 })); m.burst({ x: tx, y: ty, n: 14, speed: 120, el: 'holy', up: 60, shape: 'spark', life: 0.5 }); }); };

// Holy Chains: ring lock, then glowing chains arc in from the rim and bind the centre (root)
cast.paladin_a27 = c => { const { m, tx, ty, P, T } = c, r = T(P.radius), d = P.delay;
  A(m, { x: tx, y: ty, dur: d, fn: (ctx, X, Y, f) => { const k = f.k; ctx.globalAlpha = 0.85; pring(ctx, X, Y, r, at(HP, 0.6), 1.5, 1, r * 0.55, 0, TAU, 2); for (let i = 0; i < 6; i++) { const q = i / 6 * TAU + k, rr = r * (1 - k * 0.15); pdisc(ctx, X + Math.cos(q) * rr, Y + Math.sin(q) * rr * 0.55, 2, at(HP, 0.9)); } ctx.globalAlpha = 1; } }); };
ground.paladin_a27 = c => { const { m, tx, ty, P, T } = c, r = T(P.radius), R = c.R, n = 6, ang = R() * TAU;
  A(m, { x: tx, y: ty, dur: 1.5, fn: (ctx, X, Y, f) => { const t = f.t, fl = 0.55; for (let i = 0; i < n; i++) { const q = ang + i / n * TAU, sx = Math.cos(q) * r, sy = Math.sin(q) * r * fl, g = clamp((t - i * 0.03) / 0.22), e = env(f, 20, 2.2); if (g <= 0) continue; ctx.globalAlpha = e;
      const links = 9, og = ease.out(g); for (let j = 0; j <= links; j++) { if (j / links > og) break; const u = j / links, lx = Math.round(X + sx * (1 - u)), ly = Math.round(Y + sy * (1 - u) - Math.sin(u * PI) * 16); ctx.fillStyle = at(HP, 0.9); if (j % 2) { ctx.fillRect(lx - 1, ly - 2, 3, 5); ctx.fillStyle = at(HP, 0.25); ctx.fillRect(lx, ly - 1, 1, 3); } else { ctx.fillRect(lx - 2, ly - 1, 5, 3); ctx.fillStyle = at(HP, 0.25); ctx.fillRect(lx - 1, ly, 3, 1); } } ctx.globalAlpha = 1; }
    const e = env(f, 20, 2.2); ctx.globalAlpha = e * 0.9; pring(ctx, X, Y, 8, at(HP, 0.99), 1.2, 2, 5); pring(ctx, X, Y, r, at(HP, 0.4), 1.5, 1, r * fl, 0, TAU, 2); ctx.globalAlpha = 1; } });
  m.add(new Flash(m, { x: tx, y: ty, el: 'holy', r: 8, dur: 0.2 })); m.add(new Ring(m, { x: tx, y: ty, el: 'holy', r, dur: 0.4, flat: 0.55 })); m.burst({ x: tx, y: ty, n: 10, speed: 70, el: 'holy', shape: 'spark', life: 0.4, up: 20 }); };

// Banish: the sigil collapses inward to a point, then souls are sucked skyward; fear lines flare outward
cast.paladin_a29 = c => { const { m, tx, ty, P, T } = c, r = T(P.radius), d = P.delay;
  A(m, { x: tx, y: ty, dur: d, fn: (ctx, X, Y, f) => { const k = f.k, rr = r * (1 - 0.5 * ease.in(k)); ctx.globalAlpha = 0.9; pring(ctx, X, Y, rr, at(HP, 0.5 + k * 0.4), 1.3, 1, rr * 0.55); for (let i = 0; i < 3; i++) { const q = f.t * 4 + i / 3 * TAU, q2 = q + TAU / 3; pline(ctx, X + Math.cos(q) * rr, Y + Math.sin(q) * rr * 0.55, X + Math.cos(q2) * rr, Y + Math.sin(q2) * rr * 0.55, 1, at(HP, 0.7)); } ctx.globalAlpha = 1; } }); };
ground.paladin_a29 = c => { const { m, tx, ty, P, T } = c, r = T(P.radius), R = c.R;
  A(m, { x: tx, y: ty, dur: 0.7, fn: (ctx, X, Y, f) => { const k = f.k, rr = r * (1 - ease.out(clamp(k * 2.5))); ctx.globalAlpha = 1 - k; pring(ctx, X, Y, rr, at(HP, 0.99), 1.2, 2, rr * 0.55); pdisc(ctx, X, Y - 4, 3 + Math.round((1 - k) * 4), at(HP, 0.99)); if (k > 0.3) { const u = (k - 0.3) / 0.7; spokes(ctx, X, Y - 4, 12, 6 + u * 40, 14 + u * 80, 0.3, at(HP, 0.6)); ctx.fillStyle = at(HP, 0.8); ctx.fillRect(X - 3, Math.round(Y - 4 - 80 * u), 7, Math.round(80 * u)); ctx.fillStyle = '#ffffff'; ctx.fillRect(X, Math.round(Y - 4 - 80 * u), 1, Math.round(80 * u)); } ctx.globalAlpha = 1; } });
  for (let i = 0; i < 14; i++) { const q = R() * TAU, d = 6 + R() * (r - 6); m.later(R() * 0.15, () => m.emit({ x: tx + Math.cos(q) * d, y: ty + Math.sin(q) * d * 0.55, vx: -Math.cos(q) * 20, vy: -80 - R() * 70, g: -60, drag: 0.2, life: 0.7, s0: 2, s1: 0, ramp: R() < 0.4 ? DP : HP, shape: 'wisp', glow: 0.5, rot: 0, vr: 0, tw: 0 })); } };

// Heavens Descend: the sky opens (shafts converge on a huge rune ring), then eight pillars plus one giant column crash down
cast.paladin_u01 = c => { const { m, tx, ty, P, T } = c, r = T(P.radius), d = P.delay;
  A(m, { x: tx, y: ty, dur: d, fn: (ctx, X, Y, f) => { const k = f.k; ctx.globalAlpha = 0.9; pring(ctx, X, Y, r, at(HP, 0.6), 1.6, 2, r * 0.55, 0, TAU, 3); pring(ctx, X, Y, r * 0.55, at(HP, 0.45), 1.4, 1, r * 0.3); for (let i = 0; i < 8; i++) { const q = i / 8 * TAU + f.t * 0.6, x0 = X + Math.cos(q) * r, y0 = Y + Math.sin(q) * r * 0.55, g = ease.in(k); pline(ctx, x0, y0 - 150 * (1 - g * 0.3), x0, y0, 1, at(HP, 0.25 + k * 0.5)); } ctx.globalAlpha = k * 0.7; pline(ctx, X, Y - 150, X, Y, 3, at(HP, 0.5)); ctx.globalAlpha = 1; } }); };
ground.paladin_u01 = c => { const { m, tx, ty, P, T } = c, r = T(P.radius);
  for (let i = 0; i < 8; i++) { const q = i / 8 * TAU + 0.3, x = tx + Math.cos(q) * r * 0.78, y = ty + Math.sin(q) * r * 0.78 * 0.55; m.later(i * 0.04, () => { m.add(new Pillar(m, { x, y, el: 'holy', h: 110, w: 9, dur: 0.6 })); m.add(new Flash(m, { x, y, el: 'holy', r: 7, dur: 0.18 })); }); }
  m.later(0.25, () => { m.add(new Pillar(m, { x: tx, y: ty, el: 'holy', h: 190, w: 30, dur: 0.8 })); m.add(new Flash(m, { x: tx, y: ty, el: 'holy', r: 26, dur: 0.3 })); m.add(new Ring(m, { x: tx, y: ty, el: 'holy', r, dur: 0.7, flat: 0.55, n: 3, thick: 3 })); m.add(new Rays(m, { x: tx, y: ty, el: 'holy', n: 20, r, dur: 0.4 })); m.burst({ x: tx, y: ty, n: 24, speed: 140, el: 'holy', up: 90, shape: 'star', life: 0.8, rx: r, ry: r * 0.5 }); });
  A(m, { x: tx, y: ty, dur: 1.4, fn: (ctx, X, Y, f) => { ctx.globalAlpha = 0.6 * env(f, 10, 2); ctx.fillStyle = at(HP, 0.4); groundDisc(ctx, X, Y, r, at(HP, 0.5), 0.3); ctx.globalAlpha = 1; } }); };

// ---------------------------------------------------------------- NOVAS
// Consecration: the floor around you is sanctified: dithered golden disc, ward circle, motes rise for a moment
cast.paladin_a04 = c => { const { m, ox, oy, P, T } = c, r = T(P.radius), fy = oy + 6;
  A(m, { x: ox, y: fy, dur: 1.2, fn: (ctx, X, Y, f) => { const k = f.k, e = env(f, 10, 2.2), rr = r * ease.out4(clamp(k * 5)); ctx.globalAlpha = 0.55 * e; ctx.fillStyle = at(HP, 0.3); groundDisc(ctx, X, Y, rr, at(HP, 0.5), 0.4); ctx.globalAlpha = e; pring(ctx, X, Y, rr, at(HP, 0.9), 1.3, 1, rr * 0.55); pring(ctx, X, Y, rr * 0.5, at(HP, 0.6), 1.5, 1, rr * 0.27, 0, TAU, 2); cross(ctx, X, Y - 2, 4, at(HP, 0.9)); ctx.globalAlpha = 1; },
    tick: (f, dt) => { if (f.R() < 0.7) { const q = f.R() * TAU, d = Math.sqrt(f.R()) * r; m.emit({ x: ox + Math.cos(q) * d, y: fy + Math.sin(q) * d * 0.55, vx: 0, vy: -26 - f.R() * 20, g: -8, drag: 0.5, life: 0.8, s0: 1, s1: 0, ramp: HP, shape: 'plus', glow: 0.5, rot: 0, vr: 0, tw: 0 }); } } }); };

// Holy Nova: crisp expanding double ring with eight radiant spokes; clean and symmetrical
cast.paladin_a10 = c => { const { m, ox, oy, P, T } = c, r = T(P.radius), fy = oy + 6; m.add(new Flash(m, { x: ox, y: oy, el: 'holy', r: 10, dur: 0.18 }));
  A(m, { x: ox, y: fy, dur: 0.5, fn: (ctx, X, Y, f) => { const k = f.k, rr = r * ease.out4(k); ctx.globalAlpha = 1 - k * k; for (let i = 0; i < 8; i++) { const q = i / 8 * TAU + 0.2; pline(ctx, X + Math.cos(q) * rr * 0.4, Y + Math.sin(q) * rr * 0.4 * 0.7, X + Math.cos(q) * rr, Y + Math.sin(q) * rr * 0.7, i % 2 ? 1 : 2, at(HP, i % 2 ? 0.7 : 0.99)); } pring(ctx, X, Y, rr, at(HP, 0.99), 1.2, 2, rr * 0.7); pring(ctx, X, Y, rr * 0.7, at(HP, 0.55), 1.3, 1, rr * 0.5); ctx.globalAlpha = 1; } }); m.burst({ x: ox, y: oy, n: 14, speed: 100, el: 'holy', shape: 'star', life: 0.5 }); };

// Divine Storm: a whirlwind of three spinning blades of light sweeping around you, with a gust of motes
cast.paladin_a20 = c => { const { m, ox, oy, P, T } = c, r = T(P.radius), cy = oy;
  A(m, { x: ox, y: cy, dur: 0.6, fn: (ctx, X, Y, f) => { const k = f.k, e = clamp(Math.min(k * 8, (1 - k) * 2.2)); ctx.globalAlpha = e; for (let b = 0; b < 3; b++) { const base = f.t * 14 + b * TAU / 3; for (let i = 0; i < 24; i++) { const q = base - i * 0.07, rr = r * (0.55 + 0.45 * ease.out(clamp(k * 2.5))) * (0.85 + i * 0.012); const w = i < 6 ? 4 : i < 14 ? 3 : 2; ctx.fillStyle = at(HP, clamp(0.99 - i * 0.03)); ctx.fillRect(Math.round(X + Math.cos(q) * rr), Math.round(Y + 6 + Math.sin(q) * rr * 0.7 - 8 * (1 - e)), w, w); } } ctx.globalAlpha = e * 0.6; pring(ctx, X, Y + 6, r * ease.out(k), at(HP, 0.5), 1.4, 1, r * ease.out(k) * 0.7, 0, TAU, 3); ctx.globalAlpha = 1; },
    tick: f => { if (f.k < 0.7 && f.R() < 0.8) { const q = f.R() * TAU; m.emit({ x: ox + Math.cos(q) * 10, y: cy + 6 + Math.sin(q) * 6, vx: -Math.sin(q) * 90 + Math.cos(q) * 30, vy: Math.cos(q) * 45 - 15, g: 0, drag: 0.4, life: 0.5, s0: 2, s1: 0, ramp: HP, shape: 'wisp', glow: 0.4, rot: 0, vr: 0, tw: 0 }); } } }); };

// Blinding Light: a blast of white that whitens the whole radius, thin glare lines, glints over every enemy hit
cast.paladin_a34 = c => { const { m, g, ox, oy, P, T } = c, r = T(P.radius), cy = oy + 4;
  A(m, { x: ox, y: cy, dur: 0.6, fn: (ctx, X, Y, f) => { const k = f.k, rr = r * ease.out4(clamp(k * 3)), al = k < 0.15 ? 1 : 1 - (k - 0.15) / 0.85; ctx.globalAlpha = al * 0.85; pdisc(ctx, X, Y, Math.round(rr), '#ffffff', 0.85); ctx.globalAlpha = al; pdisc(ctx, X, Y, Math.round(rr * 0.6), '#ffffff'); pdisc(ctx, X, Y, Math.round(rr), at(HP, 0.8), 0.25); ctx.globalAlpha = al * 0.8; for (let i = 0; i < 6; i++) { const q = i / 6 * PI + 0.2; pline(ctx, X - Math.cos(q) * r * 1.15, Y - Math.sin(q) * r * 1.15 * 0.8, X + Math.cos(q) * r * 1.15, Y + Math.sin(q) * r * 1.15 * 0.8, 1, '#ffffff'); } ctx.globalAlpha = 1; } });
  const ms = g.monstersIn(ox, oy, r).slice(0, 6); for (const mo of ms) A(m, { x: mo.x, y: mo.y - 8, dur: 1, fn: (ctx, X, Y, f) => { const e = env(f, 15, 2); ctx.globalAlpha = e; star4(ctx, X, Y, 3 + Math.round(Math.sin(f.t * 25) * 1), '#ffffff'); pline(ctx, X - 5, Y + 7, X + 5, Y + 7, 1, at(HP, 0.9)); ctx.globalAlpha = 1; } }); };

// Sunburst: a miniature sun: bright core, long rotating coronal rays, then expanding fiery corona ring
cast.paladin_u04 = c => { const { m, ox, oy, P, T } = c, r = T(P.radius), cy = oy;
  m.add(new Blast(m, { x: ox, y: cy, el: 'holy', r: r * 0.7, dur: 0.7, lobes: 10 })); m.add(new Flash(m, { x: ox, y: cy, el: 'holy', r: 22, dur: 0.3 })); m.add(new Ring(m, { x: ox, y: cy + 6, el: 'holy', r, dur: 0.6, flat: 0.7, n: 3, thick: 3 }));
  A(m, { x: ox, y: cy, dur: 1.0, fn: (ctx, X, Y, f) => { const k = f.k, e = clamp(Math.min(k * 10, (1 - k) * 1.8)), L = r * ease.out4(clamp(k * 3)); ctx.globalAlpha = e; spokes(ctx, X, Y, 16, 8, L, f.t * 1.2, at(HP, 0.99), 1); spokes(ctx, X, Y, 16, 8, L * 0.8, f.t * 1.2 + TAU / 32, at(HP, 0.6), 2); spokes(ctx, X, Y, 8, 6, L * 0.5, -f.t * 2, '#ffffff', 2); pdisc(ctx, X, Y, Math.round(9 * (1 - k * 0.5)), '#ffffff'); ctx.globalAlpha = 1; } });
  m.burst({ x: ox, y: cy, n: 30, speed: 170, el: 'holy', shape: 'spark', life: 0.6 }); };

// ---------------------------------------------------------------- SHIELDS
// Divine Shield: a hex-latticed golden bubble with a travelling glint; lasts the full duration
cast.paladin_a06 = c => { const { m, p, P } = c, R = 19;
  m.add(new Ring(m, { x: p.x, y: p.y, el: 'holy', r: 28, dur: 0.35, flat: 0.5 }));
  A(m, { x: p.x, y: p.y, follow: p, dy: -6, dur: P.dur, fn: (ctx, X, Y, f) => { const t = f.t, e = env(f, 8, 2.5) * (f.dur - t < 2 ? 0.6 + 0.4 * Math.sin(t * 14) : 1), rr = R * ease.out(clamp(t * 6)); ctx.globalAlpha = 0.32 * e; pdisc(ctx, X, Y, Math.round(rr), at(HP, 0.5), 0.5); ctx.globalAlpha = 0.95 * e; pring(ctx, X, Y, rr, at(HP, 0.99), 1.1, 2, rr * 1.08); pring(ctx, X, Y, rr - 2, at(HP, 0.6), 1.1, 1, (rr - 2) * 1.08);
      ctx.globalAlpha = 0.45 * e; for (let i = 0; i < 6; i++) { const q = t * 0.7 + i / 6 * TAU; pline(ctx, X + Math.cos(q) * rr * 0.5, Y + Math.sin(q) * rr * 0.54, X + Math.cos(q + TAU / 6) * rr * 0.5, Y + Math.sin(q + TAU / 6) * rr * 0.54, 1, at(HP, 0.7)); pline(ctx, X + Math.cos(q) * rr * 0.5, Y + Math.sin(q) * rr * 0.54, X + Math.cos(q) * rr, Y + Math.sin(q) * rr * 1.08, 1, at(HP, 0.45)); }
      const gq = (t * 2.2) % TAU; ctx.globalAlpha = e; star4(ctx, X + Math.cos(gq) * rr, Y + Math.sin(gq) * rr * 1.08, 2, '#ffffff'); ctx.globalAlpha = 1; } }); };

// Shield of Faith: a heater shield with a cross hovers beside you (on the aim side), bobbing; flashes when cast
cast.paladin_a13 = c => { const { m, p, a, P } = c, sx = Math.cos(a) * 16, sy = -6 + Math.sin(a) * 6;
  m.add(new Flash(m, { x: p.x + sx, y: p.y + sy, el: 'holy', r: 8, dur: 0.2 }));
  A(m, { x: p.x, y: p.y, follow: p, dy: 0, dur: P.dur, fn: (ctx, X, Y, f) => { const t = f.t, e = env(f, 8, 2.5) * (f.dur - t < 1.5 ? 0.5 + 0.5 * Math.sin(t * 16) : 1), s = Math.round(11 * ease.back(clamp(t * 5))); ctx.globalAlpha = e; const bx = X + sx, by = Y + sy - 2 + Math.sin(t * 3) * 1.5; ctx.globalAlpha = e * 0.3; pdisc(ctx, bx, by, s + 4, at(HP, 0.5), 0.3); ctx.globalAlpha = e; shieldShape(ctx, bx, by, s, HP); const gl = (t * 1.3) % 1.6; if (gl < 1) { ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.round(bx - s * 0.6 + gl * s * 1.2), Math.round(by - s * 0.7 + gl * s), 1, 3); } ctx.globalAlpha = 1; } }); };

// Aegis Wall: five upright shield plates standing in an arc in front of you (aim direction), glinting
cast.paladin_a30 = c => { const { m, p, a, P } = c, base = a; const px0 = p.x, py0 = p.y; // wall is planted at the cast position
  A(m, { x: px0, y: py0, dur: P.dur, fn: (ctx, X, Y, f) => { const t = f.t, e = env(f, 8, 2.2) * (f.dur - t < 2 ? 0.6 + 0.4 * Math.sin(t * 14) : 1); for (let i = 0; i < 5; i++) { const q = base + (i - 2) * 0.5, rise = ease.out4(clamp((t - i * 0.05) / 0.2)), bx = X + Math.cos(q) * 34, by = Y - 4 + Math.sin(q) * 34 * 0.8, s = 9; ctx.globalAlpha = e * 0.28; pdisc(ctx, bx, by - 2, 8, at(HP, 0.5), 0.3); ctx.globalAlpha = e; ctx.save(); ctx.beginPath(); ctx.rect(bx - 12, by - 14, 24, Math.round(24 * rise) - 4); ctx.clip(); shieldShape(ctx, bx, by, s, HP, true, 0.9); ctx.restore(); }
      ctx.globalAlpha = e * 0.7; pring(ctx, X, Y + 2, 26, at(HP, 0.7), 1.5, 1, 18, base - 1.2, base + 1.2); ctx.globalAlpha = 1; } });
  m.add(new Ring(m, { x: px0, y: py0, el: 'holy', r: 30, dur: 0.3, flat: 0.55 })); };

// Divine Intervention: a pillar-shaped sanctuary: light walls, floor sigil, hovering cross. Large and grand.
cast.paladin_u03 = c => { const { m, p, P } = c;
  m.add(new Pillar(m, { x: p.x, y: p.y, el: 'holy', h: 140, w: 12, dur: 0.6 })); m.add(new Flash(m, { x: p.x, y: p.y - 6, el: 'holy', r: 18, dur: 0.3 }));
  A(m, { x: p.x, y: p.y, follow: p, dur: P.dur, fn: (ctx, X, Y, f) => { const t = f.t, e = env(f, 6, 2.2) * (f.dur - t < 2 ? 0.6 + 0.4 * Math.sin(t * 14) : 1), H = 38 * ease.out(clamp(t * 4)), W = 15; ctx.globalAlpha = 0.14 * e; ctx.fillStyle = at(HP, 0.6); ctx.fillRect(Math.round(X - W), Math.round(Y - H), W * 2, Math.round(H)); ctx.globalAlpha = e;
      pring(ctx, X, Y, W, at(HP, 0.9), 1.2, 1, 6); pring(ctx, X, Y - H, W, at(HP, 0.99), 1.2, 1, 6); ctx.fillStyle = at(HP, 0.8); ctx.fillRect(X - W, Math.round(Y - H), 1, Math.round(H)); ctx.fillRect(X + W, Math.round(Y - H), 1, Math.round(H));
      for (let i = 0; i < 4; i++) { const u = (t * 0.6 + i / 4) % 1; ctx.globalAlpha = e * (1 - u); ctx.fillStyle = at(HP, 0.6); ctx.fillRect(Math.round(X - W + 1 + ((i * 7) % (W * 2 - 2))), Math.round(Y - u * H), 1, 4); } ctx.globalAlpha = e; spokes(ctx, X, Y, 6, 5, 12, t * 1.5, at(HP, 0.7), 1, 0.4); cross(ctx, X, Y - H - 8 + Math.sin(t * 3), 5, at(HP, 0.99)); cross(ctx, X, Y - H - 8 + Math.sin(t * 3), 5, at(HP, 0.99)); ctx.globalAlpha = 1; } }); };

// ---------------------------------------------------------------- BUFFS
// Aura of Valor: a ring of planted pennant banners around your feet, fluttering; defence emblem
cast.paladin_a07 = c => { const { m, p, P } = c, n = 6, rr = 22;
  m.add(new Ring(m, { x: p.x, y: p.y, el: 'holy', r: rr + 6, dur: 0.4, flat: 0.5 }));
  A(m, { x: p.x, y: p.y, follow: p, dur: P.dur, fn: (ctx, X, Y, f) => { const t = f.t, e = env(f, 6, 2); for (let i = 0; i < n; i++) { const q = i / n * TAU + t * 0.25, bx = X + Math.cos(q) * rr, by = Y + Math.sin(q) * rr * 0.5, g = ease.out4(clamp((t - i * 0.06) / 0.3)), h = 13 * g; ctx.globalAlpha = e * (Math.sin(q) > 0 ? 1 : 0.7); ctx.fillStyle = at(HP, 0.3); ctx.fillRect(Math.round(bx), Math.round(by - h), 1, Math.round(h)); const fl = Math.sin(t * 6 + i) * 1.5; poly(ctx, [[bx + 1, by - h], [bx + 9 + fl, by - h + 2 + fl * 0.4], [bx + 1, by - h + 6]], at(HP, 0.6)); px(ctx, bx + 2, by - h + 2, 1, '#ffffff'); }
      ctx.globalAlpha = e * 0.45; pring(ctx, X, Y, rr, at(HP, 0.6), 1.5, 1, rr * 0.5, 0, TAU, 2); const pu = (t * 0.7) % 1; ctx.globalAlpha = e * (1 - pu) * 0.5; pring(ctx, X, Y, rr * (0.4 + pu * 0.7), at(HP, 0.9), 1.5, 1, rr * (0.4 + pu * 0.7) * 0.5); ctx.globalAlpha = 1; } }); };

// Righteous Fury: holy fire licks up from your whole body, a flaming silhouette
cast.paladin_a12 = c => { const { m, p, P } = c;
  A(m, { x: p.x, y: p.y, follow: p, dur: P.dur, fn: (ctx, X, Y, f) => { const t = f.t, e = env(f, 6, 2); ctx.globalAlpha = e * 0.9; for (let i = 0; i < 7; i++) { const bx = X - 9 + i * 3 + (i % 2), h = 12 + Math.sin(t * 13 + i * 1.9) * 4 + (i === 3 ? 6 : 0) - Math.abs(i - 3) * 1.5, sw = Math.sin(t * 7 + i) * 2; poly(ctx, [[bx - 3, Y + 2], [bx + 3, Y + 2], [bx + sw, Y + 2 - h]], at(HP, 0.35)); poly(ctx, [[bx - 2, Y + 2], [bx + 2, Y + 2], [bx + sw * 0.8, Y + 2 - h * 0.7]], at(HP, 0.7)); px(ctx, bx + sw * 0.5, Y - h * 0.35, 1, '#ffffff'); } ctx.globalAlpha = 1; } }); m.add(new Flash(m, { x: p.x, y: p.y - 6, el: 'holy', r: 12, dur: 0.25 })); m.add(new Rays(m, { x: p.x, y: p.y - 6, el: 'holy', n: 12, r: 28, dur: 0.25 }));
  m.add(new Emitter(m, { x: p.x, y: p.y, follow: p, dy: 4, dur: P.dur, rate: 36, fadeout: 0.1, el: 'holy', spawn: (mm, f) => { const x = f.options.x + (f.R() - 0.5) * 12; mm.emit({ x, y: f.options.y - f.R() * 10, vx: (f.R() - 0.5) * 12, vy: -34 - f.R() * 26, g: -20, drag: 0.6, life: 0.6, s0: 4, s1: 1, ramp: HP, shape: 'wisp', glow: 0.8, rot: 0, vr: 0, tw: 0 }); if (f.R() < 0.3) mm.emit({ x: x, y: f.options.y - 14, vx: 0, vy: -45, g: -10, drag: 0.5, life: 0.7, s0: 1, s1: 0, ramp: HP, shape: 'spark', glow: 0.5, rot: 0, vr: 0, tw: 0 }); } })); };

// Blessing of Might: stacks of rising up-chevrons on both flanks and a power ring at the waist
cast.paladin_a15 = c => { const { m, p, P } = c; m.add(new Ring(m, { x: p.x, y: p.y, el: 'holy', r: 22, dur: 0.4, flat: 0.45 }));
  A(m, { x: p.x, y: p.y, follow: p, dy: 0, dur: P.dur, fn: (ctx, X, Y, f) => { const t = f.t, e = env(f, 6, 2); for (const sd of [-1, 1]) for (let i = 0; i < 3; i++) { const u = (t * 0.9 + i / 3 + (sd > 0 ? 0.17 : 0)) % 1, cx = X + sd * 12, cy = Y - 2 - u * 22; ctx.globalAlpha = e * Math.sin(u * PI); ctx.fillStyle = at(HP, 0.5 + u * 0.4); for (let j = 0; j < 4; j++) { ctx.fillRect(Math.round(cx - 4 + j), Math.round(cy + (3 - j)), 1, 2); ctx.fillRect(Math.round(cx + 4 - j), Math.round(cy + (3 - j)), 1, 2); } } const w = (t * 1.2) % 1; ctx.globalAlpha = e * (1 - w) * 0.8; pring(ctx, X, Y - 4, 9 + w * 5, at(HP, 0.9), 1.4, 1, (9 + w * 5) * 0.4); ctx.globalAlpha = 1; } }); };

// Blessing of Warding: a tilted ring of runes orbits your torso with three guard orbs (magic defence)
cast.paladin_a16 = c => { const { m, p, P } = c; m.add(new Glyph(m, { x: p.x, y: p.y, el: 'holy', r: 18, sides: 6, dur: 0.6 }));
  A(m, { x: p.x, y: p.y, follow: p, dy: -6, dur: P.dur, fn: (ctx, X, Y, f) => { const t = f.t, e = env(f, 6, 2), rx = 17, ry = 6, tilt = -0.4; const pt = q => [X + Math.cos(q) * rx * Math.cos(tilt) - Math.sin(q) * ry * Math.sin(tilt), Y + Math.cos(q) * rx * Math.sin(tilt) + Math.sin(q) * ry * Math.cos(tilt)]; ctx.globalAlpha = e * 0.5; for (let i = 0; i < 60; i++) { const [a1, b1] = pt(i / 60 * TAU); px(ctx, a1, b1, 1, at(HP, 0.55)); }
      for (let i = 0; i < 6; i++) { const q = t * 1.6 + i / 6 * TAU, [x1, y1] = pt(q), front = Math.sin(q) > 0; ctx.globalAlpha = e * (front ? 1 : 0.55); ctx.fillStyle = at(HP, 0.99); ctx.fillRect(Math.round(x1), Math.round(y1 - 1), 1, 3); ctx.fillRect(Math.round(x1 - 1), Math.round(y1), 3, 1); if (i % 2) px(ctx, x1, y1 - 3, 1, at(HP, 0.7)); }
      for (let i = 0; i < 3; i++) { const q = -t * 2.1 + i / 3 * TAU, [x1, y1] = pt(q); ctx.globalAlpha = e; pdisc(ctx, x1, y1, 2, at(HP, 0.8)); px(ctx, x1, y1, 1, '#ffffff'); } ctx.globalAlpha = 1; } }); };

// Bulwark: a steel tower shield planted in front of you, rivets and a crossbar, braced stance lines at your feet
cast.paladin_a33 = c => { const { m, p, a, P } = c, sx = Math.cos(a) * 14, sy = -5 + Math.sin(a) * 5;
  m.add(new Ring(m, { x: p.x, y: p.y, el: 'physical', r: 22, dur: 0.3, flat: 0.5 })); m.burst({ x: p.x + sx, y: p.y + sy, n: 8, speed: 70, el: 'physical', shape: 'spark', life: 0.3 });
  A(m, { x: p.x, y: p.y, follow: p, dur: P.dur, fn: (ctx, X, Y, f) => { const t = f.t, e = env(f, 8, 2.5), g = ease.out4(clamp(t * 6)), bx = Math.round(X + sx), by = Math.round(Y + sy), W = 6, H = Math.round(12 * g), flick = f.dur - t < 1.5 ? 0.5 + 0.5 * Math.sin(t * 16) : 1; ctx.globalAlpha = e * flick; ctx.fillStyle = at(PP, 0.15); ctx.fillRect(bx - W - 1, by - H - 1, W * 2 + 2, H * 2 + 2); ctx.fillStyle = at(PP, 0.45); ctx.fillRect(bx - W, by - H, W * 2, H * 2); ctx.fillStyle = at(PP, 0.7); ctx.fillRect(bx - W + 1, by - H + 1, W - 1, H * 2 - 2); ctx.fillStyle = at(HP, 0.8); ctx.fillRect(bx - W, by - 1, W * 2, 2); ctx.fillRect(bx - 1, by - H, 2, H * 2);
      for (const [rx, ry] of [[-W + 1, -H + 1], [W - 2, -H + 1], [-W + 1, H - 2], [W - 2, H - 2]]) px(ctx, bx + rx, by + ry, 1, at(PP, 0.99)); const gl = (t * 1.1) % 1.8; if (gl < 1) { ctx.fillStyle = '#ffffff'; ctx.fillRect(bx - W + 1 + Math.round(gl * (W * 2 - 3)), by - H + 1 + Math.round(gl * (H * 2 - 5)), 1, 4); }
      ctx.globalAlpha = e * 0.6 * flick; ctx.fillStyle = at(PP, 0.6); ctx.fillRect(Math.round(X - 8), Math.round(Y + 2), 5, 1); ctx.fillRect(Math.round(X + 4), Math.round(Y + 2), 5, 1); ctx.globalAlpha = 1; } }); };

// Retribution: a ring of golden thorns bristles outward and snaps back in a pulse (reflected wrath, crit damage)
cast.paladin_a26 = c => { const { m, p, P } = c; m.add(new Rays(m, { x: p.x, y: p.y - 6, el: 'holy', n: 14, r: 34, dur: 0.25 })); m.add(new Flash(m, { x: p.x, y: p.y - 6, el: 'holy', r: 10, dur: 0.2 }));
  A(m, { x: p.x, y: p.y, follow: p, dy: -6, dur: P.dur, fn: (ctx, X, Y, f) => { const t = f.t, e = env(f, 8, 2), ph = (t * 1.3) % 1, L = 10 + 8 * Math.exp(-ph * 6), n = 10; ctx.globalAlpha = e; for (let i = 0; i < n; i++) { const q = i / n * TAU + 0.3, c0 = Math.cos(q), s0 = Math.sin(q), r0 = 11, nx = -s0 * 2, ny = c0 * 2; poly(ctx, [[X + c0 * r0 + nx, Y + s0 * r0 * 0.9 + ny], [X + c0 * r0 - nx, Y + s0 * r0 * 0.9 - ny], [X + c0 * (r0 + L), Y + s0 * (r0 + L) * 0.9]], at(HP, 0.6 + 0.35 * (i % 2))); px(ctx, X + c0 * (r0 + L), Y + s0 * (r0 + L) * 0.9, 1, '#ffffff'); } ctx.globalAlpha = e * 0.5; pring(ctx, X, Y, 11, at(HP, 0.5), 1.5, 1, 10); ctx.globalAlpha = 1; } }); };

// Avatar of Light: you ascend as a being of light: huge feather wings, halo, and sun-rays behind the body
cast.paladin_u02 = c => { const { m, p, P } = c; m.add(new Flash(m, { x: p.x, y: p.y - 6, el: 'holy', r: 24, dur: 0.35 })); m.add(new Ring(m, { x: p.x, y: p.y, el: 'holy', r: 60, dur: 0.6, flat: 0.5, n: 2, thick: 3 })); m.add(new Rays(m, { x: p.x, y: p.y - 6, el: 'holy', n: 20, r: 60, dur: 0.4 }));
  A(m, { x: p.x, y: p.y, follow: p, dy: -6, dur: P.dur, fn: (ctx, X, Y, f) => { const t = f.t, e = env(f, 3, 1.5), sp = ease.out(clamp(t * 2.2)), fl = Math.sin(t * 2.5) * 0.08; ctx.globalAlpha = e * 0.35; spokes(ctx, X, Y, 14, 10, 34 + Math.sin(t * 3) * 3, t * 0.4, at(HP, 0.6)); ctx.globalAlpha = e;
      for (const sd of [-1, 1]) for (let i = 0; i < 7; i++) { const q = (sd > 0 ? 0 : PI) - sd * (-0.9 + i * 0.28 - fl) * 1 + (sd > 0 ? 0 : 0); const qq = sd > 0 ? -1.3 + i * 0.25 + fl : PI + 1.3 - i * 0.25 - fl; feather(ctx, X + sd * 3, Y - 2, qq, (40 - i * 4.2) * sp, i < 4 ? 3 : 2, HP); }
      pring(ctx, X, Y - 14, 6, at(HP, 0.99), 1.2, 1, 2); pring(ctx, X, Y - 14, 7, at(HP, 0.5), 1.2, 1, 2.5); ctx.globalAlpha = 1; },
    tick: f => { if (f.R() < 0.4) m.emit({ x: p.x + (f.R() - 0.5) * 36, y: p.y - 4 - f.R() * 10, vx: 0, vy: -20 - f.R() * 20, g: -6, drag: 0.4, life: 0.8, s0: 1, s1: 0, ramp: HP, shape: 'star', glow: 0.5, rot: 0, vr: 0, tw: f.R() * 6 }); } }); };

// Divine Speed: tiny wings at the ankles that flutter, leaving streaks of light
cast.paladin_m03 = c => { const { m, p, P } = c; m.add(new Ring(m, { x: p.x, y: p.y, el: 'holy', r: 18, dur: 0.3, flat: 0.45 }));
  A(m, { x: p.x, y: p.y, follow: p, dur: P.dur, fn: (ctx, X, Y, f) => { const t = f.t, e = env(f, 8, 2) * (f.dur - t < 1.5 ? 0.5 + 0.5 * Math.sin(t * 18) : 1); ctx.globalAlpha = e; for (const sd of [-1, 1]) { const flap = Math.sin(t * 16 + (sd > 0 ? 0 : 1.6)) * 0.5; for (let i = 0; i < 3; i++) feather(ctx, X + sd * 4, Y - 1, (sd > 0 ? -1.3 + i * 0.42 : PI + 1.3 - i * 0.42) + sd * flap * 0.6, 7 + i * 3, 2, HP); } ctx.globalAlpha = 1; },
    tick: f => { if (f.R() < 0.6) m.emit({ x: p.x + (f.R() - 0.5) * 8, y: p.y - 1 + f.R() * 2, vx: -(p.vx || 0) * 0.3, vy: -4, g: 0, drag: 2, life: 0.35, s0: 2, s1: 0, ramp: HP, shape: 'spark', glow: 0.4, rot: 0, vr: 0, tw: 0 }); } }); };

// ---------------------------------------------------------------- HEALS
// Lay on Hands: two luminous palms sweep together over the chest, then a soft white bloom with rising crosses
cast.paladin_a08 = c => { const { m, p } = c;
  A(m, { x: p.x, y: p.y, follow: p, dy: -6, dur: 1.0, fn: (ctx, X, Y, f) => { const t = f.t; for (const sd of [-1, 1]) { const g = ease.out(clamp(t / 0.3)), hx = X + sd * (22 - 16 * g), hy = Y - 12 + 8 * g, e = clamp((1 - t) * 3); ctx.globalAlpha = e; pdisc(ctx, hx, hy, 5, at(HP, 0.3), 0.5); for (let i = 0; i < 4; i++) { ctx.fillStyle = at(HP, 0.8); ctx.fillRect(Math.round(hx + sd * (i - 1) * 0.4 - 1), Math.round(hy - 4 - i * 0 - (i % 2)), 2, 4); } poly(ctx, [[hx - 3, hy - 2], [hx + 3, hy - 2], [hx + 3, hy + 3], [hx - 3, hy + 3]], at(HP, 0.8)); px(ctx, hx - sd, hy, 2, '#ffffff'); }
      if (t > 0.28) { const k = (t - 0.28) / 0.72; ctx.globalAlpha = 1 - k; pdisc(ctx, X, Y - 3, Math.round(4 + k * 18), '#ffffff', 0.5 * (1 - k)); pring(ctx, X, Y + 2, 6 + k * 18, at(HP, 0.9), 1.4, 1, (6 + k * 18) * 0.5); } ctx.globalAlpha = 1; } });
  m.later(0.3, () => { for (let i = 0; i < 4; i++) m.later(i * 0.06, () => m.emit({ x: p.x + (i - 1.5) * 6, y: p.y - 6, vx: 0, vy: -30, g: -10, drag: 0.5, life: 0.8, s0: 1, s1: 0, ramp: HP, shape: 'plus', glow: 0.6, rot: 0, vr: 0, tw: 0 })); }); };

// Healing Light: a wide soft column of daylight pours onto you with floating motes and a wide ground halo
cast.paladin_a09 = c => { const { m, p } = c; m.add(new Pillar(m, { x: p.x, y: p.y, el: 'holy', h: 120, w: 14, dur: 0.9 })); m.add(new Ring(m, { x: p.x, y: p.y, el: 'holy', r: 26, dur: 0.6, flat: 0.5, n: 2 }));
  A(m, { x: p.x, y: p.y, follow: p, dur: 0.9, fn: (ctx, X, Y, f) => { ctx.globalAlpha = 0.2 * env(f, 6, 3); ctx.fillStyle = at(HP, 0.5); ctx.fillRect(X - 12, Y - 70, 24, 70); ctx.globalAlpha = 1; },
    tick: f => { if (f.R() < 0.8) m.emit({ x: p.x + (f.R() - 0.5) * 24, y: p.y - 14 + f.R() * 16, vx: 0, vy: -24 - f.R() * 20, g: -6, drag: 0.4, life: 0.8, s0: 1, s1: 0, ramp: HP, shape: f.R() < 0.5 ? 'plus' : 'star', glow: 0.6, rot: 0, vr: 0, tw: f.R() * 6 }); } }); };

// Purify: dark taints are drawn spiralling inward off you and burn white; a ring of cleansing washes upward
cast.paladin_a17 = c => { const { m, p } = c;
  A(m, { x: p.x, y: p.y, follow: p, dy: -6, dur: 1.0, fn: (ctx, X, Y, f) => { const t = f.t; for (let i = 0; i < 14; i++) { const ph = (i / 14), k = clamp((t - ph * 0.15) / 0.5); if (k <= 0 || k >= 1) continue; const q = ph * TAU + k * 5, rr = 26 * (1 - ease.in(k)), bx = X + Math.cos(q) * rr, by = Y + Math.sin(q) * rr * 0.6 - k * 4; ctx.globalAlpha = 1 - k * 0.3; px(ctx, bx, by, 3, at(k < 0.6 ? DP : HP, k < 0.6 ? 0.7 : 0.99)); px(ctx, bx - Math.cos(q + 1) * 3, by - Math.sin(q + 1) * 2, 2, at(DP, 0.4)); }
      if (t > 0.45) { const k = (t - 0.45) / 0.55; ctx.globalAlpha = 1 - k; pdisc(ctx, X, Y, Math.round(5 + k * 6), '#ffffff', 0.7 * (1 - k)); for (let j = 0; j < 3; j++) { const yy = Y + 8 - k * 34 - j * 5; pring(ctx, X, yy, 15 - j, at(HP, 0.99 - j * 0.2), 1.4, 2, 5); } } ctx.globalAlpha = 1; } });
  m.later(0.5, () => m.burst({ x: p.x, y: p.y - 6, n: 10, speed: 40, up: 50, el: 'holy', shape: 'plus', life: 0.7, rx: 16 })); };

// Mending Prayer: a golden cross blooms above your head and soft rings of light fall down over you like a blessing
cast.paladin_a31 = c => { const { m, p } = c;
  A(m, { x: p.x, y: p.y, follow: p, dur: 1.3, fn: (ctx, X, Y, f) => { const t = f.t, e = clamp(Math.min(t * 5, (f.dur - t) * 3)), cy = Y - 34 + Math.sin(t * 3) * 1; ctx.globalAlpha = e; spokes(ctx, X, cy, 8, 5, 10 + Math.sin(t * 10) * 2, t, at(HP, 0.6)); cross(ctx, X, cy, 10, at(HP, 0.5)); cross(ctx, X, cy, 8, at(HP, 0.99)); pdisc(ctx, X, cy - 1, 3, '#ffffff');
      for (let i = 0; i < 3; i++) { const u = clamp((t - 0.25 - i * 0.18) / 0.55); if (u <= 0 || u >= 1) continue; ctx.globalAlpha = Math.sin(u * PI) * 0.9; pring(ctx, X, cy + 8 + u * 36, 16 - u * 2, at(HP, 0.9), 1.3, 2, 5); }
      ctx.globalAlpha = 1; },
    tick: f => { if (f.t > 0.3 && f.t < 1.1 && f.R() < 0.6) m.emit({ x: p.x + (f.R() - 0.5) * 20, y: p.y - 26, vx: 0, vy: 30, g: 0, drag: 0.2, life: 0.6, s0: 1, s1: 0, ramp: HP, shape: 'plus', glow: 0.6, rot: 0, vr: 0, tw: 0 }); } }); };

// ---------------------------------------------------------------- TAUNT
// Challenging Shout: a loud shock ring out to the real 6-tile radius, then arrowheads pull inward (aggro) on repeated pulses
cast.paladin_a14 = c => { const { m, p, P, T } = c, r = T(P.radius); m.add(new Flash(m, { x: p.x, y: p.y - 6, el: 'holy', r: 14, dur: 0.2 })); m.add(new Ring(m, { x: p.x, y: p.y, el: 'holy', r, dur: 0.5, flat: 0.7, n: 2, thick: 3 })); m.add(new Rays(m, { x: p.x, y: p.y - 6, el: 'holy', n: 16, r: 40, dur: 0.25 }));
  A(m, { x: p.x, y: p.y, follow: p, dur: P.dur, fn: (ctx, X, Y, f) => { const t = f.t, e = env(f, 6, 2); ctx.globalAlpha = e * 0.35; pring(ctx, X, Y, r, at(HP, 0.5), 1.8, 1, r * 0.7, 0, TAU, 3);
      for (let w = 0; w < 2; w++) { const u = ((t * 0.9) + w * 0.5) % 1, rr = r * (1 - u * 0.85); ctx.globalAlpha = e * Math.sin(u * PI); for (let i = 0; i < 10; i++) { const q = i / 10 * TAU + w * 0.3, cx = X + Math.cos(q) * rr, cy = Y + Math.sin(q) * rr * 0.7, dx = -Math.cos(q), dy = -Math.sin(q) * 0.7; poly(ctx, [[cx + dx * 6, cy + dy * 6], [cx - dx * 4 - dy * 5, cy - dy * 4 + dx * 5], [cx - dx * 4 + dy * 5, cy - dy * 4 - dx * 5]], at(HP, 0.9)); } }
      ctx.globalAlpha = e; pring(ctx, X, Y, 11 + Math.sin(t * 8), at(HP, 0.99), 1.4, 1, 7); ctx.globalAlpha = 1; } }); };

// ---------------------------------------------------------------- BEAMS
// Radiant Beam: channelled lance of light with a rotating sun-flare at the source and a lens-star at the far end
cast.paladin_a18 = c => { const { m, ox, oy, a, P, T } = c, L = T(P.len), d = P.dur;
  m.add(new Beam(m, { x: ox, y: oy, angle: a, len: L, w: 9, el: 'holy', dur: d, style: 'helix' }));
  A(m, { x: ox, y: oy, dur: d, fn: (ctx, X, Y, f) => { const e = clamp(Math.min(f.t * 10, (f.dur - f.t) * 6)), ex = X + Math.cos(a) * L, ey = Y + Math.sin(a) * L; ctx.globalAlpha = e; spokes(ctx, X + Math.cos(a) * 4, Y + Math.sin(a) * 4, 8, 3, 13, f.t * 5, at(HP, 0.9)); pdisc(ctx, X + Math.cos(a) * 4, Y + Math.sin(a) * 4, 4, '#ffffff'); star4(ctx, ex, ey, 6 + Math.round(Math.sin(f.t * 20) * 2), '#ffffff');
      for (let i = 0; i < 5; i++) { const u = ((f.t * 1.4) + i / 5) % 1; px(ctx, X + Math.cos(a) * L * u, Y + Math.sin(a) * L * u - 7 - Math.sin(u * PI) * 2, 1, at(HP, 0.99)); px(ctx, X + Math.cos(a) * L * u, Y + Math.sin(a) * L * u + 7 + Math.sin(u * PI) * 2, 1, at(HP, 0.99)); } ctx.globalAlpha = 1; } }); };

// Judgment Day: a wide wave-beam while verdict columns drop one after another along its length like a countdown
cast.paladin_u05 = c => { const { m, ox, oy, a, P, T } = c, L = T(P.len), d = P.dur;
  m.add(new Beam(m, { x: ox, y: oy, angle: a, len: L, w: 17, el: 'holy', dur: d, style: 'wave' })); m.add(new Flash(m, { x: ox, y: oy, el: 'holy', r: 14, dur: 0.25 }));
  const n = 7; for (let i = 0; i < n; i++) m.later(0.06 + i * (d - 0.4) / n, () => { const q = (i + 0.5) / n * L, x = ox + Math.cos(a) * q, y = oy + Math.sin(a) * q + 6; m.add(new Pillar(m, { x, y, el: 'holy', h: 120, w: 8, dur: 0.4 })); m.add(new Ring(m, { x, y, el: 'holy', r: 16, dur: 0.3, flat: 0.5 })); });
  A(m, { x: ox, y: oy, dur: d, fn: (ctx, X, Y, f) => { const e = clamp(Math.min(f.t * 8, (f.dur - f.t) * 5)), ex = X + Math.cos(a) * L, ey = Y + Math.sin(a) * L; ctx.globalAlpha = e; spokes(ctx, X, Y, 12, 5, 20, f.t * 4, at(HP, 0.8)); pdisc(ctx, ex, ey, 7, '#ffffff'); spokes(ctx, ex, ey, 12, 6, 20 + Math.sin(f.t * 18) * 4, -f.t * 3, at(HP, 0.9)); ctx.globalAlpha = 1; } }); };

// ---------------------------------------------------------------- THRUST
// Sun Lance: a giant golden lance (head + shaft + crossguard) driven out to the real reach, a sun-disc behind the tip and rings at each pierce
cast.paladin_a19 = c => { const { m, ox, oy, a, P, T } = c, L = T(P.range) + 8, ca = Math.cos(a), sa = Math.sin(a), nx = -sa, ny = ca;
  A(m, { x: ox, y: oy, dur: 0.42, fn: (ctx, X, Y, f) => { const k = f.k, head = ease.out4(clamp(k * 3.5)), tail = ease.in(clamp((k - 0.4) / 0.6)), hd = L * head, tl = L * tail * 0.7, e = 1 - ease.in(clamp((k - 0.55) / 0.45)); ctx.globalAlpha = e;
      const q = (d, w) => [X + ca * d + nx * w, Y + sa * d + ny * w]; poly(ctx, [q(tl, -4), q(hd - 14, -4), q(hd - 14, 4), q(tl, 4)], at(HP, 0.45)); poly(ctx, [q(tl, -2), q(hd - 14, -2), q(hd - 14, 2), q(tl, 2)], at(HP, 0.99)); poly(ctx, [q(hd - 20, -9), q(hd, 0), q(hd - 20, 9), q(hd - 13, 0)], at(HP, 0.8)); poly(ctx, [q(hd - 18, -5), q(hd - 2, 0), q(hd - 18, 5)], '#ffffff'); pline(ctx, X + ca * (tl + 6) + nx * 8, Y + sa * (tl + 6) + ny * 8, X + ca * (tl + 6) - nx * 8, Y + sa * (tl + 6) - ny * 8, 2, at(HP, 0.9));
      const sx = X + ca * hd, sy = Y + sa * hd; ctx.globalAlpha = e * 0.8; spokes(ctx, sx, sy, 8, 4, 10, k * 6, at(HP, 0.99)); for (let i = 1; i <= 4; i++) { const d = L * i / 5; if (hd > d) { const u = clamp((k - d / L * 0.28) * 3); ctx.globalAlpha = e * (1 - u); pring(ctx, X + ca * d, Y + sa * d, 4 + u * 9, at(HP, 0.95), 1.3, 1, (4 + u * 9) * 1); } } ctx.globalAlpha = 1; } });
  m.add(new Flash(m, { x: ox + ca * L, y: oy + sa * L, el: 'holy', r: 10, dur: 0.22 })); };

// ---------------------------------------------------------------- SUMMONS
// Guardian Angel: an angel (halo, wings, robe, sword) descends in a shaft of light beside you and blesses the spot
cast.paladin_a24 = c => { const { m, p, a } = c, bx = p.x - Math.cos(a) * 14, by = p.y - 14 - 6;
  m.add(new Pillar(m, { x: bx, y: by + 14, el: 'holy', h: 110, w: 10, dur: 0.6 })); m.add(new Ring(m, { x: bx, y: by + 14, el: 'holy', r: 20, dur: 0.5, flat: 0.5 }));
  A(m, { x: bx, y: by, dur: 1.4, fn: (ctx, X, Y, f) => { const t = f.t, e = clamp(Math.min(t * 3, (f.dur - t) * 2.5)), yy = Y - 24 * (1 - ease.out(clamp(t / 0.5))), fl = Math.sin(t * 9) * 0.12; ctx.globalAlpha = e;
      for (const sd of [-1, 1]) for (let i = 0; i < 5; i++) feather(ctx, X + sd * 3, yy - 2, sd > 0 ? -1.15 + i * 0.32 + fl : PI + 1.15 - i * 0.32 - fl, 9 + i * 2 - (i > 3 ? 4 : 0), 2, HP);
      poly(ctx, [[X - 3, yy - 3], [X + 3, yy - 3], [X + 6, yy + 11], [X - 6, yy + 11]], at(HP, 0.8)); poly(ctx, [[X - 2, yy - 3], [X + 1, yy - 3], [X + 2, yy + 11], [X - 3, yy + 11]], at(HP, 0.99)); pdisc(ctx, X, yy - 7, 3, at(HP, 0.99)); pring(ctx, X, yy - 13, 4, at(HP, 0.9), 1.2, 1, 1.5); pline(ctx, X + 7, yy - 2, X + 7, yy + 10, 1, '#ffffff'); ctx.globalAlpha = 1; } }); };

// Spirit Sword: three spectral swords plunge point-down into the ground in a triangle and stay glowing before dissolving
cast.paladin_a25 = c => { const { m, p, P } = c, n = P.count || 3, rr = 26;
  for (let i = 0; i < n; i++) { const q = i / n * TAU - PI / 2, x = p.x + Math.cos(q) * rr, y = p.y + Math.sin(q) * rr * 0.55;
    A(m, { x, y, dur: 1.2, fn: (ctx, X, Y, f) => { const t = f.t - i * 0.1; if (t < 0) return; const fall = ease.in(clamp(t / 0.2)), yy = Y - 90 * (1 - fall), e = clamp(Math.min(t * 8, (f.dur - f.t) * 2.5));
        ctx.globalAlpha = e; if (t < 0.2) pline(ctx, X, yy - 30, X, yy, 1, at(HP, 0.5)); const h = 22; poly(ctx, [[X - 2, yy - h], [X + 2, yy - h], [X + 2, yy - 4], [X, yy], [X - 2, yy - 4]], at(HP, 0.6)); ctx.fillStyle = at(HP, 0.99); ctx.fillRect(X, yy - h, 1, h - 3); ctx.fillStyle = at(HP, 0.9); ctx.fillRect(X - 4, yy - h - 1, 9, 2); ctx.fillRect(X - 1, yy - h - 5, 3, 4);
        if (t >= 0.2) { const u = clamp((t - 0.2) / 0.4); ctx.globalAlpha = e * (1 - u); pring(ctx, X, Y, 4 + u * 12, at(HP, 0.9), 1.3, 1, (4 + u * 12) * 0.5); ctx.globalAlpha = e * 0.4; pdisc(ctx, X, Y - 8, 8, at(HP, 0.4), 0.2); } ctx.globalAlpha = 1; } });
    m.later(0.1 * i + 0.2, () => m.burst({ x, y, n: 5, speed: 50, up: 30, el: 'holy', shape: 'spark', life: 0.35 })); } };

// ---------------------------------------------------------------- DASHES
// Shield Rush: steel shield ghosts stack along the path, dust kicks up, bar of speed lines; ends with a bash ring
cast.paladin_m01 = c => { const { m, ox, oy, a, P, T } = c, L = T(P.dist), ca = Math.cos(a), sa = Math.sin(a), n = 6;
  A(m, { x: ox, y: oy, dur: 0.55, fn: (ctx, X, Y, f) => { const t = f.t; for (let i = 0; i < n; i++) { const d = L * (i + 1) / n, s = t - i * 0.03; if (s < 0) continue; const e = Math.max(0, 1 - s * 2.2); if (e <= 0) continue; ctx.globalAlpha = e; shieldShape(ctx, X + ca * d, Y + sa * d - 1, 9 + (i === n - 1 ? 2 : 0), PP, true, 0.9); }
      ctx.globalAlpha = Math.max(0, 1 - t * 3); for (let j = -2; j <= 2; j++) { const ox2 = -sa * j * 4, oy2 = ca * j * 4, l0 = L * clamp(t * 4) , l1 = Math.max(0, l0 - 40 + Math.abs(j) * 10); pline(ctx, X + ca * l1 + ox2, Y + sa * l1 + oy2 + 4, X + ca * l0 + ox2, Y + sa * l0 + oy2 + 4, 1, at(PP, 0.6 + (2 - Math.abs(j)) * 0.15)); } ctx.globalAlpha = 1; } });
  for (let i = 0; i < 6; i++) m.later(i * 0.03, () => m.burst({ x: ox + ca * L * i / 6, y: oy + 7, n: 3, a: a + PI, spread: 1, speed: 40, el: 'earth', shape: 'smoke', size: 2, s1: 3, life: 0.4, glow: 0, up: 15 }));
  m.later(0.2, () => { const ex = ox + ca * L, ey = oy + sa * L; m.add(new Ring(m, { x: ex, y: ey + 6, el: 'physical', r: 20, dur: 0.3, flat: 0.5, thick: 3 })); m.burst({ x: ex, y: ey, n: 8, a, spread: 1.6, speed: 90, el: 'physical', shape: 'spark', life: 0.3 }); }); };

// Holy Leap: a parabolic arc of light and feathers from takeoff to touchdown, cross-flash takeoff, shock-ring landing
cast.paladin_m02 = c => { const { m, ox, oy, a, P, T } = c, L = T(P.dist), ca = Math.cos(a), sa = Math.sin(a);
  m.add(new Ring(m, { x: ox, y: oy + 6, el: 'holy', r: 18, dur: 0.3, flat: 0.5 })); m.add(new Flash(m, { x: ox, y: oy + 4, el: 'holy', r: 7, dur: 0.15 }));
  A(m, { x: ox, y: oy + 6, dur: 0.55, fn: (ctx, X, Y, f) => { const t = f.t; for (let i = 0; i <= 40; i++) { const u = i / 40; if (u > clamp(t * 5)) break; const age = clamp(t * 5) - u, e = Math.max(0, 1 - age * 1.8 - Math.max(0, t - 0.3) * 1.5); if (e <= 0) continue; ctx.globalAlpha = e; const bx = X + ca * L * u, by = Y + sa * L * u - Math.sin(u * PI) * 26; px(ctx, bx, by, age < 0.15 ? 3 : 2, at(HP, 0.99 - age)); if (i % 8 === 0) feather(ctx, bx, by, PI / 2 + 0.6 * (i % 16 ? 1 : -1), 5, 1, HP); } ctx.globalAlpha = 1; } });
  m.later(0.2, () => { const ex = ox + ca * L, ey = oy + 6 + sa * L; m.add(new Ring(m, { x: ex, y: ey, el: 'holy', r: 24, dur: 0.35, flat: 0.5, n: 2, thick: 3 })); m.add(new Flash(m, { x: ex, y: ey - 2, el: 'holy', r: 8, dur: 0.18 })); A(m, { x: ex, y: ey, dur: 0.3, fn: (ctx, X, Y, f) => { ctx.globalAlpha = 1 - f.k; cross(ctx, X, Y - 6, 8 - Math.floor(f.k * 5), at(HP, 0.99)); ctx.globalAlpha = 1; } }); m.burst({ x: ex, y: ey, n: 10, speed: 80, up: 40, el: 'holy', shape: 'spark', life: 0.4 }); }); };

// Radiant Step: you dissolve into a vertical sliver of light at the origin and re-form from one at the destination
cast.paladin_m04 = c => { const { m, ox, oy, a, P, T } = c, L = T(P.dist), ca = Math.cos(a), sa = Math.sin(a), ex = ox + ca * L, ey = oy + sa * L;
  const sliver = (x, y, grow) => A(m, { x, y: y + 6, dur: 0.35, fn: (ctx, X, Y, f) => { const k = grow ? 1 - f.k : f.k, w = Math.max(0, 6 * (1 - k * k) * (grow ? ease.out(1 - k) + 0.3 : 1)), h = 22 + 14 * k; ctx.globalAlpha = 1 - (grow ? 0 : f.k * f.k) * 0.8; ctx.fillStyle = at(HP, 0.5); ctx.fillRect(Math.round(X - w), Math.round(Y - h), Math.round(w * 2) + 1, Math.round(h)); ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.round(X - w * 0.35), Math.round(Y - h), Math.max(1, Math.round(w * 0.7)), Math.round(h)); ctx.globalAlpha = 1; pring(ctx, X, Y, 8 + f.k * 8, at(HP, 0.9), 1.4, 1, (8 + f.k * 8) * 0.45); } });
  sliver(ox, oy, false); m.later(0.08, () => sliver(ex, ey, true));
  A(m, { x: ox, y: oy, dur: 0.4, fn: (ctx, X, Y, f) => { const u = ease.out4(clamp(f.t * 6)); ctx.globalAlpha = 1 - f.k; for (let j = -1; j <= 1; j++) pline(ctx, X, Y + j * 2, X + ca * L * u, Y + sa * L * u + j * 2, 1, at(HP, j ? 0.55 : 0.99)); for (let i = 0; i < 6; i++) { const q = i / 6 * u; star4(ctx, X + ca * L * q, Y + sa * L * q + Math.sin(i * 2.2 + f.t * 10) * 4, 1, at(HP, 0.99)); } ctx.globalAlpha = 1; } });
  m.burst({ x: ox, y: oy, n: 8, speed: 40, up: 60, el: 'holy', shape: 'plus', life: 0.5 }); m.later(0.08, () => m.burst({ x: ex, y: ey, n: 8, speed: 40, up: 60, el: 'holy', shape: 'plus', life: 0.5 })); };

// Blessed Charge: a charging wedge of light with a lance tip and trailing banner streamers, then a forward shock cone
cast.paladin_m05 = c => { const { m, ox, oy, a, P, T } = c, L = T(P.dist), ca = Math.cos(a), sa = Math.sin(a), nx = -sa, ny = ca;
  A(m, { x: ox, y: oy, dur: 0.6, fn: (ctx, X, Y, f) => { const t = f.t, hd = L * ease.out(clamp(t / 0.22)), e = Math.max(0, 1 - Math.max(0, t - 0.2) * 2.6); if (e <= 0) return; const q = (d, w) => [X + ca * d + nx * w, Y + sa * d + ny * w]; ctx.globalAlpha = e * 0.55; poly(ctx, [q(hd + 16, 0), q(hd - 36, -14), q(hd - 36, 14)], at(HP, 0.35)); ctx.globalAlpha = e * 0.9; poly(ctx, [q(hd + 14, 0), q(hd - 20, -8), q(hd - 20, 8)], at(HP, 0.65)); pline(ctx, X + ca * (hd - 24), Y + sa * (hd - 24), X + ca * (hd + 20), Y + sa * (hd + 20), 3, at(HP, 0.9)); pline(ctx, X + ca * (hd - 24), Y + sa * (hd - 24), X + ca * (hd + 20), Y + sa * (hd + 20), 1, '#ffffff'); pdisc(ctx, X + ca * (hd + 14), Y + sa * (hd + 14), 3, '#ffffff');
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const d0 = hd - 10 - i * 6; pline(ctx, X + ca * d0 + nx * s * (9 + i * 2), Y + sa * d0 + ny * s * (9 + i * 2), X + ca * (d0 - 24) + nx * s * (11 + i * 2) + Math.sin(t * 30 + i) * 2 * ca, Y + sa * (d0 - 24) + ny * s * (11 + i * 2), 1, at(HP, 0.8 - i * 0.2)); } ctx.globalAlpha = 1; } });
  m.later(0.2, () => { const ex = ox + ca * L, ey = oy + sa * L; m.add(new Flash(m, { x: ex, y: ey, el: 'holy', r: 12, dur: 0.22 })); m.add(new Rays(m, { x: ex, y: ey, el: 'holy', n: 10, r: 30, dur: 0.25 })); m.burst({ x: ex, y: ey, n: 12, a, spread: 1.8, speed: 110, el: 'holy', shape: 'spark', life: 0.4 }); m.add(new Ring(m, { x: ex, y: ey + 6, el: 'holy', r: 28, dur: 0.35, flat: 0.5, n: 2, thick: 3 })); }); };

// ---- bold steady-state layers for the modest holy buffs/heals (each its own composition)
{ const o = cast.paladin_a07; cast.paladin_a07 = c => { o(c); const { m, p, P } = c; // Aura of Valor: a thick golden dome ring that breathes, with rising pennant sparks
  A(m, { x: p.x, y: p.y, follow: p, dur: P.dur, fn: (ctx, X, Y, f) => { const t = f.t, e = env(f, 6, 2), pu = 1 + Math.sin(t * 3) * .06; ctx.globalAlpha = e * .9; pring(ctx, X, Y + 6, 22 * pu, at(HP, 0.9), 1.1, 2, 10 * pu); ctx.globalAlpha = e * .22; pdisc(ctx, X, Y - 4, 17, at(HP, 0.4), .5); ctx.globalAlpha = e * .8; pring(ctx, X, Y - 4, 21 * pu, at(HP, 0.7), 1.2, 1, 24 * pu, 0, TAU, 2); for (let i = 0; i < 4; i++) { const u = (t * .8 + i / 4) % 1; ctx.globalAlpha = e * Math.sin(u * PI); star4(ctx, X + (i - 1.5) * 10, Y + 4 - u * 30, 2, at(HP, 0.95)); } ctx.globalAlpha = 1; } }); }; }
{ const o = cast.paladin_a12; cast.paladin_a12 = c => { o(c); const { m, p, P } = c; // Righteous Fury: a wide holy-fire halo on the ground and a bright flame crown
  A(m, { x: p.x, y: p.y, follow: p, dur: P.dur, fn: (ctx, X, Y, f) => { const t = f.t, e = env(f, 6, 2); ctx.globalAlpha = e * .9; pring(ctx, X, Y + 6, 17 + Math.sin(t * 9), at(HP, 0.8), 1.1, 2, 8); for (let i = 0; i < 5; i++) { const bx = X - 8 + i * 4, h = 8 + Math.sin(t * 15 + i * 2) * 3; poly(ctx, [[bx - 2, Y - 18], [bx + 2, Y - 18], [bx, Y - 18 - h]], at(HP, 0.55)); poly(ctx, [[bx - 1, Y - 18], [bx + 1, Y - 18], [bx, Y - 18 - h * .6]], '#ffffff'); } ctx.globalAlpha = 1; } }); }; }
{ const o = cast.paladin_a15; cast.paladin_a15 = c => { o(c); const { m, p, P } = c; // Blessing of Might: big golden up-arrow emblem above the head and a power ring at the feet
  A(m, { x: p.x, y: p.y, follow: p, dur: P.dur, fn: (ctx, X, Y, f) => { const t = f.t, e = env(f, 6, 2), by = Y - 34 + Math.sin(t * 3) * 2; ctx.globalAlpha = e; poly(ctx, [[X, by - 8], [X + 8, by + 1], [X + 3, by + 1], [X + 3, by + 8], [X - 3, by + 8], [X - 3, by + 1], [X - 8, by + 1]], at(HP, 0.55)); poly(ctx, [[X, by - 6], [X + 5, by], [X + 1, by], [X + 1, by + 5], [X - 1, by + 5], [X - 1, by], [X - 5, by]], '#ffffff'); ctx.globalAlpha = e * .85; pring(ctx, X, Y + 6, 17, at(HP, 0.85), 1.1, 2, 8, t * 4, t * 4 + 2.8, 1); pring(ctx, X, Y + 6, 17, at(HP, 0.85), 1.1, 2, 8, t * 4 + PI, t * 4 + PI + 2.8, 1); ctx.globalAlpha = 1; } }); }; }
{ const o = cast.paladin_a08; cast.paladin_a08 = c => { o(c); const { m, p } = c; // Lay on Hands (heal): a golden column of rising crosses and light motes that lingers ~2s
  A(m, { x: p.x, y: p.y, follow: p, dur: 2.2, fn: (ctx, X, Y, f) => { const t = f.t, e = env(f, 8, 2); ctx.globalAlpha = e * .25; ctx.fillStyle = at(HP, 0.5); ctx.fillRect(X - 9, Y - 34, 18, 40); ctx.globalAlpha = e * .8; pring(ctx, X, Y + 6, 14 + Math.sin(t * 6), at(HP, 0.9), 1.1, 2, 6); for (let i = 0; i < 4; i++) { const u = (t * .8 + i / 4) % 1, xx = X + Math.sin(i * 2 + t) * 8, yy = Y + 4 - u * 38; ctx.globalAlpha = e * Math.sin(u * PI); ctx.fillStyle = at(HP, 0.95); ctx.fillRect(Math.round(xx - 3), Math.round(yy), 7, 2); ctx.fillRect(Math.round(xx), Math.round(yy - 3), 2, 7); } ctx.globalAlpha = 1; } }); }; }
{ const o = cast.paladin_a17; cast.paladin_a17 = c => { o(c); const { m, p } = c; // Purify (heal): two pale rings sweep up the body shedding white sparkles, a clean white glow lingers
  A(m, { x: p.x, y: p.y, follow: p, dur: 2.2, fn: (ctx, X, Y, f) => { const t = f.t, e = env(f, 8, 2); for (let i = 0; i < 2; i++) { const u = ((t * .9 + i * .5) % 1); ctx.globalAlpha = e * Math.sin(u * PI); pring(ctx, X, Y + 8 - u * 34, 14, i ? at(HP, 0.9) : '#ffffff', 1.1, 2, 5); } ctx.globalAlpha = e * (.2 + .1 * Math.sin(t * 8)); pdisc(ctx, X, Y - 8, 14, '#ffffff', .5); ctx.globalAlpha = e; for (let i = 0; i < 6; i++) { const u = (t * 1.1 + i / 6) % 1; px(ctx, X + Math.sin(i * 3.1) * 12, Y + 4 - u * 34, 2, '#ffffff'); } ctx.globalAlpha = 1; } }); }; }
