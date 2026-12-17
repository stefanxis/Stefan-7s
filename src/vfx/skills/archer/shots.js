// Archer projectile skills: muzzle (cast) + projectile body/trail/hit signature (proj). One hand-built look per skill.
import { TAU, clamp, ease, ramp, px, pline, pdisc, pring, DEG, C, fn, arrow, angs, touch, every, nearMons, gring, star } from './common.js';
import { Bolt, Flash, Ring, Rays, Blast } from '../../shapes.js';
import { follow, jumpTargets, link, leech, splitRays, markSign, boom } from './mech.js';

export const cast = {}, proj = {};
const RP = ramp;
const sc = (pr, x, y) => (tp) => [tp.x + (x - pr.x), tp.y + (y - pr.y)]; // trail point -> screen
const hold = (c, f, dur, el) => fn(c.m, { x: c.ox, y: c.oy, el, dur, draw: f });
const above = (mo) => ({ get x() { return mo.x; }, get y() { return mo.y; } });
/** floating sign above a monster for `dur` s; draw(ctx,x,y,k,f) */
function sign(m, mo, el, dur, d) { const o = { x: mo.x, y: mo.y - mo.r - 8, el, dur, draw: (ctx, x, y, f) => { const dx = mo.x - f.options.x, dy = mo.y - mo.r - 8 - f.options.y; d(ctx, x + dx, y + dy, f.k, f); } }; return fn(m, o); }

// ---------------------------------------------------------------- a01 Power Shot
cast.archer_a01 = (c) => { const A = angs(c); hold(c, (ctx, x, y, f) => { const k = f.k, a = c.a, bx = x + Math.cos(a) * 8, by = y + Math.sin(a) * 8;
  pring(ctx, bx, by, 8 - k * 3, C(f.rp, 0.95 - k * 0.5), 1.2, 1, 8 - k * 3, a - 1.15, a + 1.15);
  pline(ctx, bx + Math.cos(a - 1.15) * 8, by + Math.sin(a - 1.15) * 8, bx + Math.cos(a + 1.15) * 8, by + Math.sin(a + 1.15) * 8, 1, C(f.rp, 0.4));
  for (const q of A) { const L = 26 * ease.out(k); pline(ctx, x + Math.cos(q) * 10, y + Math.sin(q) * 10, x + Math.cos(q) * (10 + L), y + Math.sin(q) * (10 + L), 1, C(f.rp, 1 - k * 0.7)); px(ctx, x + Math.cos(q) * (10 + L), y + Math.sin(q) * (10 + L), 2, '#fff'); } }, 0.3, 'physical'); };
proj.archer_a01 = {
  draw(ctx, pr, x, y, t) { const a = pr.a; arrow(ctx, Math.round(x), Math.round(y), a, { len: 12, shaft: '#c9a06a', head: '#ffffff' }); const hx = x + Math.cos(a) * 9, hy = y + Math.sin(a) * 9, r = 3 + Math.round(Math.sin(t * 14)); pring(ctx, hx, hy, r, '#9ad8ff', 1.4, 1, r); px(ctx, hx, hy, 1, '#ffffff'); },
  trail(g, pr, dt) { every(pr, '_a', dt, 0.03, () => g.fxm.burst({ x: pr.x, y: pr.y, n: 1, a: pr.a + Math.PI, spread: 0.5, speed: 24, curl: 120, shape: 'wisp', size: 1, life: 0.4, ramp: ['#3a4a6a', '#6a8ac8', '#aad0ff', '#ffffff'], g: 0 })); },
};

// ---------------------------------------------------------------- a02 Double Shot (3 piercing needles)
cast.archer_a02 = (c) => { const A = angs(c); hold(c, (ctx, x, y, f) => { const k = f.k; ctx.globalAlpha = 1 - k; for (const q of A) { for (let i = 0; i < 26; i += 1) { const u = i / 26, w = Math.round(u * 3 * ease.out(k * 2)); ctx.fillStyle = C(f.rp, 0.7 - u * 0.4); for (let j = -w; j <= w; j++) ctx.fillRect(Math.round(x + Math.cos(q) * (6 + i) - Math.sin(q) * j), Math.round(y + Math.sin(q) * (6 + i) + Math.cos(q) * j), 1, 1); } } ctx.globalAlpha = 1; }, 0.26, 'physical'); };
proj.archer_a02 = {
  draw(ctx, pr, x, y, t) { const a = pr.a, c = Math.cos(a), s = Math.sin(a); for (let g = 2; g >= 0; g--) { ctx.globalAlpha = g ? 0.28 : 1; const o = g * 5; pline(ctx, x - c * (20 + o), y - s * (20 + o), x - c * o, y - s * o, 1, g ? '#7a90b8' : '#e4ecff'); } ctx.globalAlpha = 1; pline(ctx, x, y, x + c * 4, y + s * 4, 2, '#ffffff'); for (const d of [5, 11, 17]) { const nx = -s * 2, ny = c * 2; pline(ctx, x - c * d + nx, y - s * d + ny, x - c * d - nx, y - s * d - ny, 1, '#9fb4e0'); } },
  trail(g, pr, dt) { every(pr, '_a', dt, 0.04, () => g.fxm.burst({ x: pr.x - Math.cos(pr.a) * 8, y: pr.y - Math.sin(pr.a) * 8, n: 1, a: pr.a + Math.PI, spread: 0.2, speed: 10, shape: 'spark', size: 1, life: 0.2, el: 'physical', g: 0 })); },
};

// ---------------------------------------------------------------- a03 Triple Volley (2 fast arrows)
cast.archer_a03 = (c) => { const A = angs(c); hold(c, (ctx, x, y, f) => { const k = f.k; A.forEach((q, i) => { for (let j = 0; j < 3; j++) { const d = 8 + j * 5 + k * 18, w = 3 - j; const cx = x + Math.cos(q) * d, cy = y + Math.sin(q) * d; ctx.globalAlpha = (1 - k) * (1 - j * 0.25); pline(ctx, cx - Math.cos(q - 2.5) * w, cy - Math.sin(q - 2.5) * w, cx, cy, 1, C(f.rp, 0.9)); pline(ctx, cx - Math.cos(q + 2.5) * w, cy - Math.sin(q + 2.5) * w, cx, cy, 1, C(f.rp, 0.9)); } }); ctx.globalAlpha = 1; }, 0.22, 'physical'); };
proj.archer_a03 = {
  draw(ctx, pr, x, y, t) { const a = pr.a, c = Math.cos(a), s = Math.sin(a); arrow(ctx, Math.round(x), Math.round(y), a, { len: 10, shaft: '#ffe8b0', head: '#fff', fl: '#ffc040' }); for (let i = 0; i < 3; i++) { const d = 12 + i * 4, w = 3 - i * 0.7; ctx.globalAlpha = 0.8 - i * 0.2; pline(ctx, x - c * d - s * w, y - s * d + c * w, x - c * (d - 3), y - s * (d - 3), 1, '#ffd070'); pline(ctx, x - c * d + s * w, y - s * d - c * w, x - c * (d - 3), y - s * (d - 3), 1, '#ffd070'); } ctx.globalAlpha = 1; },
  trail() { },
};

// ---------------------------------------------------------------- a04 Piercing Arrow (drill)
cast.archer_a04 = (c) => { const A = angs(c); hold(c, (ctx, x, y, f) => { const k = f.k; ctx.globalAlpha = 1 - k; for (const q of A) { for (let i = 0; i < 20; i++) { const u = i / 20, ph = u * 14 - k * 20; px(ctx, x + Math.cos(q) * (8 + i * 1.4) - Math.sin(q) * Math.sin(ph) * 3 * (1 - u), y + Math.sin(q) * (8 + i * 1.4) + Math.cos(q) * Math.sin(ph) * 3 * (1 - u), 1, C(f.rp, 0.6 + u * 0.4)); } } pring(ctx, x + Math.cos(c.a) * 10, y + Math.sin(c.a) * 10, 3 + k * 6, '#fff', 1.2, 1, (3 + k * 6) * 1.5, c.a + 1.57 - 0.9, c.a + 1.57 + 0.9); ctx.globalAlpha = 1; }, 0.3, 'physical'); };
proj.archer_a04 = {
  draw(ctx, pr, x, y, t) { const a = pr.a, c = Math.cos(a), s = Math.sin(a); pline(ctx, x - c * 14, y - s * 14, x, y, 1, '#8a96b0'); for (let i = 0; i < 12; i++) { const d = i * 1.2, o = Math.sin(t * 38 - i * 0.9) * (2.2 - i * 0.12); px(ctx, x - c * d - s * o, y - s * d + c * o, 1, i % 2 ? '#9ae8ff' : '#2a6a90'); } pline(ctx, x + c * 5, y + s * 5, x - c * 3 - s * 2, y - s * 3 + c * 2, 1, '#ffffff'); pline(ctx, x + c * 5, y + s * 5, x - c * 3 + s * 2, y - s * 3 - c * 2, 1, '#ffffff'); px(ctx, x + c * 5, y + s * 5, 1, '#ffffff'); },
  trail(g, pr, dt) { every(pr, '_a', dt, 0.05, () => g.fxm.burst({ x: pr.x, y: pr.y, n: 1, a: pr.a + Math.PI, spread: 1.5, speed: 30, shape: 'px', size: 1, life: 0.25, ramp: ['#556', '#9ab', '#eef'], g: 0 })); },
};

// ---------------------------------------------------------------- a05 Fire Arrow (burn)
cast.archer_a05 = (c) => { const A = angs(c); hold(c, (ctx, x, y, f) => { const k = f.k; for (const q of A) { const d = 9 + k * 6; for (let i = 0; i < 4; i++) { const o = Math.sin(f.t * 40 + i * 2) * 2; pline(ctx, x + Math.cos(q) * d - Math.sin(q) * o, y + Math.sin(q) * d + Math.cos(q) * o, x + Math.cos(q) * (d + 7 - i - k * 6) - Math.sin(q) * o * 1.4, y + Math.sin(q) * (d + 7 - i - k * 6) + Math.cos(q) * o * 1.4, 2 - (i > 1 ? 1 : 0), C(f.rp, 0.9 - i * 0.18 - k * 0.3)); } } }, 0.3, 'fire'); c.m.burst({ x: c.ox + Math.cos(c.a) * 8, y: c.oy + Math.sin(c.a) * 8, n: 7, a: c.a, spread: 1.1, speed: 70, el: 'fire', size: 2, life: 0.4 }); };
proj.archer_a05 = {
  draw(ctx, pr, x, y, t) { const a = pr.a, c = Math.cos(a), s = Math.sin(a); pline(ctx, x - c * 12, y - s * 12, x, y, 1, '#5a3418'); for (let i = 0; i < 5; i++) { const d = 2 + i * 2.2, o = Math.sin(t * 33 + i * 1.7) * 1.5; px(ctx, x - c * d - s * o - 1, y - s * d + c * o - 1, i < 2 ? 3 : 2, i < 2 ? '#ffc040' : '#ff6a18'); } pdisc(ctx, x + c * 2, y + s * 2, 3, '#ff6a18'); pdisc(ctx, x + c * 2, y + s * 2, 2, '#ffc040'); px(ctx, x + c * 3 - 1, y + s * 3 - 1, 2, '#fff4c0'); },
  trail(g, pr, dt) { every(pr, '_a', dt, 0.03, () => { g.fxm.burst({ x: pr.x, y: pr.y, n: 1, a: -Math.PI / 2, spread: 1, speed: 22, el: 'fire', size: 2, life: 0.45 }); if (pr._k = !pr._k) g.fxm.burst({ x: pr.x, y: pr.y, n: 1, speed: 6, shape: 'smoke', ramp: ['#1a0a08', '#3a2018', '#6a5048'], size: 2, s1: 3, life: 0.4, g: -20, glow: 0 }); }); touch(g, pr, (mo) => { g.fxm.burst({ x: mo.x, y: mo.y, n: 8, a: -Math.PI / 2, spread: 1.4, speed: 50, el: 'fire', size: 2, life: 0.6 }); fn(g.fxm, { x: mo.x, y: mo.y - 2, el: 'fire', dur: 0.55, draw: (ctx, x, y, f) => { for (let i = 0; i < 3; i++) { const h = (6 + i * 3) * (1 - f.k), o = (i - 1) * 3 + Math.sin(f.t * 30 + i) ; pline(ctx, x + o, y, x + o * 0.6, y - h, 2 - (f.k > 0.5 ? 1 : 0), C(f.rp, 0.8 - f.k * 0.5)); } } }); }); },
};

// ---------------------------------------------------------------- a06 Frost Arrow (slow, homing)
cast.archer_a06 = (c) => hold(c, (ctx, x, y, f) => { const k = f.k, a = c.a; for (let i = 0; i < 6; i++) { const q = a + (i - 2.5) * 0.35, d = 6 + k * 14 * (0.6 + (i % 2) * 0.4); pline(ctx, x + Math.cos(q) * 6, y + Math.sin(q) * 6, x + Math.cos(q) * d, y + Math.sin(q) * d, 1, C(f.rp, 0.95 - k * 0.5)); px(ctx, x + Math.cos(q) * d, y + Math.sin(q) * d, 2, '#f0ffff'); } star(ctx, x + Math.cos(a) * 9, y + Math.sin(a) * 9, 5 * (1 - k), C(f.rp, 0.9), 6, k * 2); }, 0.36, 'ice');
proj.archer_a06 = {
  draw(ctx, pr, x, y, t) { const a = pr.a, c = Math.cos(a), s = Math.sin(a); pline(ctx, x - c * 11, y - s * 11, x - c * 1, y - s * 1, 3, '#2a6ab8'); pline(ctx, x - c * 10, y - s * 10, x + c * 5, y + s * 5, 1, '#a8e8ff'); pline(ctx, x - c * 2, y - s * 2, x + c * 6, y + s * 6, 2, '#5ab8f0'); px(ctx, x + c * 6 - 1, y + s * 6 - 1, 2, '#ffffff'); star(ctx, x - c * 11, y - s * 11, 3, '#e8ffff', 6, t * 4); },
  trail(g, pr, dt) { every(pr, '_a', dt, 0.035, () => { g.fxm.burst({ x: pr.x, y: pr.y, n: 1, a: pr.a + Math.PI, spread: 1.8, speed: 26, el: 'ice', size: 2, life: 0.55 }); if (pr._k = !pr._k) g.fxm.burst({ x: pr.x, y: pr.y, n: 1, speed: 5, shape: 'smoke', ramp: ['#10285a', '#4a8ac8', '#bfeaff'], size: 2, s1: 4, life: 0.5, g: 8, glow: 0 }); });
    touch(g, pr, (mo) => { const mm = g.fxm; fn(mm, { x: mo.x, y: mo.y + 6, el: 'ice', dur: 0.8, draw: (ctx, x, y, f) => { const dx = mo.x - f.options.x, dy = mo.y + 6 - f.options.y, r = 11 + f.k * 3; ctx.globalAlpha = 1 - f.k * f.k; gring(ctx, x + dx, y + dy, r, C(f.rp, 0.7), { skip: 3 }); gring(ctx, x + dx, y + dy, r * 0.6, C(f.rp, 0.95)); ctx.globalAlpha = 1; } }); mm.burst({ x: mo.x, y: mo.y, n: 5, el: 'ice', shape: 'shard', size: 2, speed: 50, life: 0.5 }); }); },
  impact(g, pr, x, y) { g.fxm.burst({ x, y, n: 9, el: 'ice', shape: 'shard', size: 2, speed: 70, life: 0.6 }); g.fxm.add(new Flash(g.fxm, { x, y, el: 'ice', r: 6, dur: 0.18 })); },
};

// ---------------------------------------------------------------- a07 Poison Arrow
cast.archer_a07 = (c) => { const A = angs(c); c.m.burst({ x: c.ox + Math.cos(c.a) * 8, y: c.oy + Math.sin(c.a) * 8, n: 8, a: c.a, spread: 1.4, speed: 45, el: 'poison', size: 2, life: 0.7, g: -10 }); hold(c, (ctx, x, y, f) => { const k = f.k; for (const q of A) { const d = 8 + k * 12; ctx.globalAlpha = 1 - k; pdisc(ctx, x + Math.cos(q) * d, y + Math.sin(q) * d, 2 + Math.round(k * 2), C(f.rp, 0.6), 0.55); pring(ctx, x + Math.cos(q) * d, y + Math.sin(q) * d, 4 + k * 4, C(f.rp, 0.9), 1.5, 1, 4 + k * 4); } ctx.globalAlpha = 1; }, 0.4, 'poison'); };
proj.archer_a07 = {
  draw(ctx, pr, x, y, t) { const a = pr.a, c = Math.cos(a), s = Math.sin(a); pline(ctx, x - c * 11, y - s * 11, x, y, 1, '#4a5a30'); pdisc(ctx, x + c * 3, y + s * 3, 3, '#2a7a20'); pdisc(ctx, x + c * 3, y + s * 3, 2, '#6ac838'); px(ctx, x + c * 3 - 1, y + s * 3 - 1, 1, '#f0ffc0'); const dr = (t * 5) % 1; px(ctx, x - c * 3, y - s * 3 + 3 + dr * 4, 1, '#6ac838'); px(ctx, x - c * 8, y - s * 8 + 2 + ((t * 5 + 0.5) % 1) * 4, 1, '#b8f068'); pline(ctx, x - c * 11 - s * 2, y - s * 11 + c * 2, x - c * 9, y - s * 9, 1, '#a0c868'); pline(ctx, x - c * 11 + s * 2, y - s * 11 - c * 2, x - c * 9, y - s * 9, 1, '#a0c868'); },
  trail(g, pr, dt) { every(pr, '_a', dt, 0.045, () => { g.fxm.burst({ x: pr.x, y: pr.y, n: 1, a: -Math.PI / 2, spread: 1.2, speed: 14, el: 'poison', size: 1, life: 0.8, g: -16 }); g.fxm.burst({ x: pr.x, y: pr.y + 2, n: 1, speed: 4, ramp: ['#2a7a20', '#6ac838'], size: 1, g: 130, life: 0.4, shape: 'px' }); });
    touch(g, pr, (mo) => { g.fxm.add(new Blast(g.fxm, { x: mo.x, y: mo.y, el: 'poison', r: 15, dur: 0.7, lobes: 7, hot: 0.8 })); g.fxm.burst({ x: mo.x, y: mo.y, n: 6, a: -Math.PI / 2, spread: 2, speed: 25, el: 'poison', size: 2, life: 0.9, g: -18 }); }); },
};

// ---------------------------------------------------------------- a08 Thunder Arrow (stun, homing)
cast.archer_a08 = (c) => { const A = angs(c), m = c.m; for (const q of A) m.add(new Bolt(m, { x: c.ox + Math.cos(q) * 6, y: c.oy + Math.sin(q) * 6, tx: c.ox + Math.cos(q) * 30, ty: c.oy + Math.sin(q) * 30, el: 'lightning', jag: 8, w: 2, dur: 0.18, branches: 1, seed: c.seed + (q * 100 | 0) })); m.add(new Flash(m, { x: c.ox + Math.cos(c.a) * 7, y: c.oy + Math.sin(c.a) * 7, el: 'lightning', r: 5, dur: 0.14 })); };
proj.archer_a08 = {
  draw(ctx, pr, x, y, t) { const a = pr.a, c = Math.cos(a), s = Math.sin(a), n = Math.floor(t * 28); let px0 = x + c * 6, py0 = y + s * 6; for (let i = 1; i <= 6; i++) { const o = (((n * 7 + i * 13) % 5) - 2) * 0.9, qx = x + c * (6 - i * 3.6) - s * o, qy = y + s * (6 - i * 3.2) + c * o; pline(ctx, px0, py0, qx, qy, 2, '#5a48d8'); pline(ctx, px0, py0, qx, qy, 1, i < 3 ? '#ffffff' : '#ffee60'); px0 = qx; py0 = qy; } px(ctx, x + c * 6 - 1, y + s * 6 - 1, 3, '#fff'); },
  trail(g, pr, dt) { every(pr, '_a', dt, 0.06, () => { g.fxm.burst({ x: pr.x, y: pr.y, n: 2, speed: 60, el: 'lightning', life: 0.2, size: 1 }); const q = pr.a + Math.PI + (g.fxm.R() - 0.5) * 2; g.fxm.add(new Bolt(g.fxm, { x: pr.x, y: pr.y, tx: pr.x + Math.cos(q) * 12, ty: pr.y + Math.sin(q) * 12, el: 'lightning', jag: 5, w: 1, dur: 0.12, branches: 0 })); });
    touch(g, pr, (mo) => { g.fxm.add(new Bolt(g.fxm, { x: mo.x, y: mo.y - 46, tx: mo.x, ty: mo.y, el: 'lightning', jag: 10, w: 3, dur: 0.22, branches: 2 })); sign(g.fxm, mo, 'lightning', 0.8, (ctx, x, y, k, f) => { for (let i = 0; i < 3; i++) { const q = f.t * 9 + i * TAU / 3; star(ctx, x + Math.cos(q) * 7, y + Math.sin(q) * 2, 2, i % 2 ? '#ffee60' : '#ffffff', 4, f.t * 6); } }); }); },
};

// ---------------------------------------------------------------- a09 Explosive Arrow
cast.archer_a09 = (c) => { c.m.burst({ x: c.ox + Math.cos(c.a) * 7, y: c.oy + Math.sin(c.a) * 7, n: 6, a: c.a, spread: 1, speed: 80, el: 'fire', size: 2, life: 0.3 }); hold(c, (ctx, x, y, f) => { const k = f.k; for (const q of angs(c)) { const d = 10 + k * 10; ctx.globalAlpha = 1 - k; pdisc(ctx, x + Math.cos(q) * d, y + Math.sin(q) * d, 3, '#b02a10'); px(ctx, x + Math.cos(q) * d - 1, y + Math.sin(q) * d - 1, 2, '#ffc040'); star(ctx, x + Math.cos(q) * (d + 4), y + Math.sin(q) * (d + 4), 3 - k * 2, '#fff4c0', 4, k * 6); } ctx.globalAlpha = 1; }, 0.26, 'fire'); };
proj.archer_a09 = {
  draw(ctx, pr, x, y, t) { const a = pr.a, c = Math.cos(a), s = Math.sin(a), nx = -s, ny = c; pline(ctx, x - c * 13, y - s * 13, x - c * 3, y - s * 3, 1, '#a07848'); for (const o of [-1.5, 0, 1.5]) pline(ctx, x - c * 2 + nx * o, y - s * 2 + ny * o, x + c * 5 + nx * o, y + s * 5 + ny * o, 1, o ? '#c01830' : '#ff4860'); pline(ctx, x + c * 1 + nx * 2, y + s * 1 + ny * 2, x + c * 1 - nx * 2, y + s * 1 - ny * 2, 1, '#2a2020'); px(ctx, x + c * 5 - 1, y + s * 5 - 1, 2, '#ddd'); const fx0 = x - c * 13, fy0 = y - s * 13; px(ctx, fx0 + Math.sin(t * 50) * 1.5, fy0 + Math.cos(t * 43) * 1.5, 2, (t * 30 | 0) % 2 ? '#fff4c0' : '#ffc040'); },
  trail(g, pr, dt) { every(pr, '_a', dt, 0.035, () => { g.fxm.burst({ x: pr.x - Math.cos(pr.a) * 12, y: pr.y - Math.sin(pr.a) * 12, n: 2, speed: 40, el: 'fire', shape: 'spark', size: 1, life: 0.25, g: 80 }); g.fxm.burst({ x: pr.x, y: pr.y, n: 1, speed: 6, shape: 'smoke', ramp: ['#2a2a2a', '#555', '#888'], size: 2, s1: 3, life: 0.4, g: -16, glow: 0 }); }); },
  impact(g, pr, x, y) { boom(g, x, y, 38, 'fire'); },
};

// ---------------------------------------------------------------- a10 Homing Shot
cast.archer_a10 = (c) => { const A = angs(c); hold(c, (ctx, x, y, f) => { const k = f.k; A.forEach((q, i) => { const d = 7 + 14 * ease.out(k), cx = x + Math.cos(q) * d, cy = y + Math.sin(q) * d, r = 5 * (1 - k * 0.5); ctx.globalAlpha = 1 - k * k; for (let j = 0; j < 4; j++) { const b = f.t * 9 + j * TAU / 4 + i; px(ctx, cx + Math.cos(b) * r, cy + Math.sin(b) * r, 1, C(f.rp, 0.9)); } pdisc(ctx, cx, cy, 2, C(f.rp, 0.7)); px(ctx, cx, cy, 1, '#fff'); }); ctx.globalAlpha = 1; }, 0.45, 'arcane'); };
proj.archer_a10 = {
  draw(ctx, pr, x, y, t) { const tr = pr.trail || [], f = sc(pr, x, y); for (let i = 0; i < tr.length; i++) { const [tx, ty] = f(tr[i]); px(ctx, tx, ty, i > 3 ? 2 : 1, ['#2a0a4a', '#7a2aa8', '#d058f0', '#ff98ff'][Math.min(3, i >> 1)]); } pdisc(ctx, x, y, 2, '#d058f0'); px(ctx, x - 1, y - 1, 2, '#fff'); const r = 6 + Math.round(Math.sin(t * 8)), b = t * 3; for (let i = 0; i < 4; i++) { const q = b + i * TAU / 4, cx = x + Math.cos(q) * r, cy = y + Math.sin(q) * r; px(ctx, cx, cy, 1, '#ff98ff'); px(ctx, x + Math.cos(q + 0.3) * (r - 1), y + Math.sin(q + 0.3) * (r - 1), 1, '#7a2aa8'); } },
  trail(g, pr, dt) { every(pr, '_a', dt, 0.06, () => g.fxm.burst({ x: pr.x, y: pr.y, n: 1, speed: 10, el: 'arcane', shape: 'star', size: 1, life: 0.5, g: 0 })); },
};

// ---------------------------------------------------------------- a11 Ricochet Shot
cast.archer_a11 = (c) => hold(c, (ctx, x, y, f) => { const k = f.k, a = c.a, d = 12 + k * 6; ctx.globalAlpha = 1 - k; for (let i = 0; i < 2; i++) { const q = a + (i ? 0.7 : -0.7) * (1 - k * 0.5); pline(ctx, x + Math.cos(a) * 8, y + Math.sin(a) * 8, x + Math.cos(q) * d * 1.6, y + Math.sin(q) * d * 1.6, 1, C(f.rp, 0.5)); } for (let i = 0; i < 4; i++) { const q = f.t * 30 + i * 1.57; pline(ctx, x + Math.cos(a) * 12, y + Math.sin(a) * 12, x + Math.cos(a) * 12 + Math.cos(q) * 4, y + Math.sin(a) * 12 + Math.sin(q) * 4, 1, '#fff'); } ctx.globalAlpha = 1; }, 0.25, 'physical');
proj.archer_a11 = {
  draw(ctx, pr, x, y, t) { const a = pr.a, c = Math.cos(a), s = Math.sin(a), r = t * 22; pline(ctx, x - c * 9, y - s * 9, x - c * 3, y - s * 3, 1, '#7a7a8a'); for (let i = 0; i < 4; i++) { const q = r + i * TAU / 4, l = i % 2 ? 3 : 5; pline(ctx, x, y, x + Math.cos(q) * l, y + Math.sin(q) * l, 2, i % 2 ? '#8a8a9a' : '#e8e8f8'); } pdisc(ctx, x, y, 1, '#fff'); },
  trail(g, pr, dt) { every(pr, '_a', dt, 0.04, () => g.fxm.burst({ x: pr.x, y: pr.y, n: 1, a: pr.a + Math.PI, spread: 1.4, speed: 30, shape: 'spark', size: 1, life: 0.2, el: 'physical', g: 0 }));
  },
};

// ---------------------------------------------------------------- a16 Aimed Shot (2 precise arrows)
cast.archer_a16 = (c) => { const A = angs(c); hold(c, (ctx, x, y, f) => { const k = f.k; ctx.globalAlpha = k < 0.7 ? 0.9 : (1 - k) / 0.3 * 0.9; for (const q of A) { for (let i = 0; i < 42; i += 3) { px(ctx, x + Math.cos(q) * (12 + i), y + Math.sin(q) * (12 + i), 1, C(f.rp, 0.9 - i / 60)); } const e = 54 + 0; pring(ctx, x + Math.cos(q) * e, y + Math.sin(q) * e, 4 + (1 - ease.out(Math.min(1, k * 2))) * 5, '#ffffff', 1.4, 1, 4 + (1 - ease.out(Math.min(1, k * 2))) * 5); } ctx.globalAlpha = 1; pring(ctx, x + Math.cos(c.a) * 8, y + Math.sin(c.a) * 8, 5, C(f.rp, 0.7), 1.3, 1, 5, c.a - 1.2, c.a + 1.2); }, 0.45, 'physical'); };
proj.archer_a16 = {
  draw(ctx, pr, x, y, t) { const a = pr.a, c = Math.cos(a), s = Math.sin(a); arrow(ctx, Math.round(x), Math.round(y), a, { len: 15, shaft: '#d8c090', head: '#ffffff', w: 2, hl: 5, fl: '#d03030' }); const hx = x + c * 22, hy = y + s * 22; pring(ctx, hx, hy, 4, '#ffffff', 1.4, 1, 4); px(ctx, hx - 1, hy - 1, 1, '#ff4860'); pline(ctx, hx - 7, hy, hx - 5, hy, 1, '#fff'); pline(ctx, hx + 5, hy, hx + 7, hy, 1, '#fff'); pline(ctx, hx, hy - 7, hx, hy - 5, 1, '#fff'); pline(ctx, hx, hy + 5, hx, hy + 7, 1, '#fff'); },
  trail(g, pr, dt) { every(pr, '_a', dt, 0.07, () => g.fxm.burst({ x: pr.x, y: pr.y, n: 1, speed: 4, shape: 'px', size: 1, life: 0.3, ramp: ['#8a8a9a', '#ffffff'], g: 0 })); },
};

// ---------------------------------------------------------------- a17 Barbed Shot (bleed)
cast.archer_a17 = (c) => { const A = angs(c); hold(c, (ctx, x, y, f) => { const k = f.k; for (const q of A) for (let i = 0; i < 3; i++) { const d = 9 + i * 6 + k * 12; ctx.globalAlpha = 1 - k; const bx = x + Math.cos(q) * d, by = y + Math.sin(q) * d; pline(ctx, bx, by, bx - Math.cos(q - 0.8) * 4, by - Math.sin(q - 0.8) * 4, 1, i ? '#8a8a9a' : '#ffc0c8'); pline(ctx, bx, by, bx - Math.cos(q + 0.8) * 4, by - Math.sin(q + 0.8) * 4, 1, i ? '#8a8a9a' : '#ffc0c8'); } ctx.globalAlpha = 1; }, 0.28, 'blood'); };
proj.archer_a17 = {
  draw(ctx, pr, x, y, t) { const a = pr.a, c = Math.cos(a), s = Math.sin(a), nx = -s, ny = c; pline(ctx, x - c * 12, y - s * 12, x, y, 1, '#8a5a30'); pline(ctx, x + c * 5, y + s * 5, x - c * 1, y - s * 1, 2, '#d8d8e8'); for (const q of [-1, 1]) { pline(ctx, x + c * 1, y + s * 1, x - c * 5 + nx * q * 4, y - s * 5 + ny * q * 4, 1, '#c0c0d0'); pline(ctx, x - c * 5 + nx * q * 4, y - s * 5 + ny * q * 4, x - c * 3 + nx * q * 2, y - s * 3 + ny * q * 2, 1, '#c0c0d0'); px(ctx, x - c * 6 + nx * q * 4, y - s * 6 + ny * q * 4, 1, '#c01830'); } px(ctx, x - c * 9, y - s * 9, 1, '#ff4860'); },
  trail(g, pr, dt) { every(pr, '_a', dt, 0.045, () => g.fxm.burst({ x: pr.x, y: pr.y, n: 1, a: Math.PI / 2, spread: 1, speed: 8, el: 'blood', shape: 'px', size: 1, life: 0.45, g: 150 }));
    touch(g, pr, (mo) => { g.fxm.burst({ x: mo.x, y: mo.y, n: 10, a: pr.a, spread: 1.4, speed: 90, el: 'blood', size: 2, life: 0.5, g: 200 }); fn(g.fxm, { x: mo.x, y: mo.y, el: 'blood', dur: 0.9, draw: (ctx, x, y, f) => { const dx = mo.x - f.options.x, dy = mo.y - f.options.y; for (let i = 0; i < 3; i++) { const u = (f.t * 1.4 + i / 3) % 1; ctx.globalAlpha = 1 - u; px(ctx, x + dx + (i - 1) * 4, y + dy - 2 + u * 12, 2 - (u > 0.6 ? 1 : 0), '#c01830'); } ctx.globalAlpha = 1; } }); }); },
};

// ---------------------------------------------------------------- a18 Silencing Arrow
cast.archer_a18 = (c) => { const A = angs(c); hold(c, (ctx, x, y, f) => { const k = f.k; for (const q of A) { const d = 12 + k * 8; for (let i = 0; i < 3; i++) { ctx.globalAlpha = (1 - k) * (1 - i * 0.3); pring(ctx, x + Math.cos(q) * (d - i * 6), y + Math.sin(q) * (d - i * 6), 3 + i, C(f.rp, 0.9 - i * 0.2), 1.3, 1, 3 + i, q + 1.57 - 1.2, q + 1.57 + 1.2); } } ctx.globalAlpha = 1; }, 0.4, 'dark'); };
proj.archer_a18 = {
  draw(ctx, pr, x, y, t) { const a = pr.a, c = Math.cos(a), s = Math.sin(a); pline(ctx, x - c * 12, y - s * 12, x, y, 2, '#3a1068'); pline(ctx, x - c * 11, y - s * 11, x, y, 1, '#7a30c8'); pline(ctx, x + c * 5, y + s * 5, x - c * 2 - s * 2, y - s * 2 + c * 2, 1, '#d8b0ff'); pline(ctx, x + c * 5, y + s * 5, x - c * 2 + s * 2, y - s * 2 - c * 2, 1, '#d8b0ff'); const r = 4 + (t * 6 % 1) * 3; ctx.globalAlpha = 1 - (t * 6 % 1) * 0.8; pring(ctx, x - c * 4, y - s * 4, r, '#b878ff', 1.3, 1, r, a + 1.57 - 1.1, a + 1.57 + 1.1); ctx.globalAlpha = 1; },
  trail(g, pr, dt) { every(pr, '_a', dt, 0.05, () => g.fxm.burst({ x: pr.x, y: pr.y, n: 1, a: pr.a + Math.PI, spread: 1, speed: 14, el: 'dark', shape: 'wisp', size: 2, life: 0.5 }));
    touch(g, pr, (mo) => sign(g.fxm, mo, 'dark', 1.0, (ctx, x, y, k, f) => { ctx.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1; const up = Math.sin(clamp(k * 3) * 1.5) * 2; pring(ctx, x, y - up, 5, '#7a30c8', 1.3, 1, 3); pline(ctx, x - 3, y - up - 2, x + 3, y - up + 2, 1, '#f0d8ff'); pline(ctx, x - 3, y - up + 2, x + 3, y - up - 2, 1, '#f0d8ff'); pline(ctx, x - 5, y - up + 6, x + 5, y - up + 6, 1, '#b878ff'); ctx.globalAlpha = 1; })); },
};

// ---------------------------------------------------------------- a24 Hunter's Mark
cast.archer_a24 = (c) => { const A = angs(c); hold(c, (ctx, x, y, f) => { const k = f.k; for (const q of A) { const d = 10 + 14 * ease.out(k), cx = x + Math.cos(q) * d, cy = y + Math.sin(q) * d; ctx.globalAlpha = 1 - k * k; pring(ctx, cx, cy, 5, '#c01830', 1.4, 1, 5, f.t * 5, f.t * 5 + 4.4); px(ctx, cx, cy, 1, '#ff98a0'); } ctx.globalAlpha = 1; }, 0.4, 'dark'); };
proj.archer_a24 = {
  draw(ctx, pr, x, y, t) { const a = pr.a, c = Math.cos(a), s = Math.sin(a); pline(ctx, x - c * 12, y - s * 12, x, y, 1, '#4a2a60'); pline(ctx, x + c * 5, y + s * 5, x - c * 1 - s * 2, y - s * 1 + c * 2, 1, '#b878ff'); pline(ctx, x + c * 5, y + s * 5, x - c * 1 + s * 2, y - s * 1 - c * 2, 1, '#b878ff'); pring(ctx, x + c * 3, y + s * 3, 5, '#e83850', 1.4, 1, 5, t * 7, t * 7 + 4.2); px(ctx, x + c * 3, y + s * 3, 1, '#ffc0c8'); },
  trail(g, pr, dt) { every(pr, '_a', dt, 0.05, () => g.fxm.burst({ x: pr.x, y: pr.y, n: 1, a: pr.a + Math.PI, spread: 1.2, speed: 12, ramp: ['#10061c', '#7a1030', '#e83850'], shape: 'wisp', size: 1, life: 0.45 }));
  },
};

// ---------------------------------------------------------------- a25 Sunfire Arrow
cast.archer_a25 = (c) => { c.m.add(new Flash(c.m, { x: c.ox + Math.cos(c.a) * 9, y: c.oy + Math.sin(c.a) * 9, el: 'holy', r: 8, dur: 0.3 })); hold(c, (ctx, x, y, f) => { const k = f.k, cx = x + Math.cos(c.a) * 10, cy = y + Math.sin(c.a) * 10; ctx.globalAlpha = 1 - k; for (let i = 0; i < 8; i++) { const q = i * TAU / 8 + k, l = (i % 2 ? 7 : 12) * (0.4 + ease.out(k)); pline(ctx, cx + Math.cos(q) * 4, cy + Math.sin(q) * 4, cx + Math.cos(q) * (4 + l), cy + Math.sin(q) * (4 + l), 1, C(f.rp, i % 2 ? 0.7 : 0.95)); } ctx.globalAlpha = 1; }, 0.4, 'holy'); };
proj.archer_a25 = {
  draw(ctx, pr, x, y, t) { pdisc(ctx, x, y, 7, '#d8a830', 0.35); pdisc(ctx, x, y, 5, '#ffe070'); pdisc(ctx, x, y, 3, '#fff4b8'); px(ctx, x - 1, y - 1, 2, '#fff'); for (let i = 0; i < 8; i++) { const q = t * 4 + i * TAU / 8, l = i % 2 ? 4 : 7; pline(ctx, x + Math.cos(q) * 6, y + Math.sin(q) * 6, x + Math.cos(q) * (6 + l), y + Math.sin(q) * (6 + l), 1, i % 2 ? '#ffe070' : '#fff4b8'); } },
  trail(g, pr, dt) { every(pr, '_a', dt, 0.03, () => { g.fxm.burst({ x: pr.x, y: pr.y, n: 2, a: pr.a + Math.PI, spread: 2, speed: 40, el: 'holy', size: 2, life: 0.6 }); g.fxm.burst({ x: pr.x, y: pr.y, n: 1, a: -Math.PI / 2, spread: 1, speed: 20, el: 'fire', size: 2, life: 0.4 }); });
    touch(g, pr, (mo) => { g.fxm.add(new Flash(g.fxm, { x: mo.x, y: mo.y, el: 'holy', r: 14, dur: 0.3 })); g.fxm.add(new Ring(g.fxm, { x: mo.x, y: mo.y, el: 'holy', r: 24, dur: 0.35, thick: 3 })); g.fxm.add(new Rays(g.fxm, { x: mo.x, y: mo.y, el: 'holy', n: 12, r: 28, dur: 0.3 })); }); },
};

// ---------------------------------------------------------------- a26 Shadow Arrow (fear)
cast.archer_a26 = (c) => hold(c, (ctx, x, y, f) => { const k = f.k, a = c.a; ctx.globalAlpha = 1 - k; for (let i = 0; i < 4; i++) { const d = 8 + i * 6 * ease.out(k * 1.5), o = Math.sin(f.t * 20 + i) * 3; pline(ctx, x + Math.cos(a) * d - Math.sin(a) * o - Math.cos(a) * 5, y + Math.sin(a) * d + Math.cos(a) * o - Math.sin(a) * 5, x + Math.cos(a) * d - Math.sin(a) * o, y + Math.sin(a) * d + Math.cos(a) * o, 1, C(f.rp, 0.9 - i * 0.18)); } pdisc(ctx, x, y, 6 + Math.round(k * 6), C(f.rp, 0.3), 0.3 * (1 - k)); ctx.globalAlpha = 1; }, 0.36, 'dark');
proj.archer_a26 = {
  draw(ctx, pr, x, y, t) { const a = pr.a, c = Math.cos(a), s = Math.sin(a); for (let g = 3; g >= 1; g--) { ctx.globalAlpha = 0.5 / g; const o = Math.sin(t * 18 + g) * 2, d = g * 6; pline(ctx, x - c * (d + 10) - s * o, y - s * (d + 10) + c * o, x - c * d - s * o, y - s * d + c * o, 2, '#7a30c8'); } ctx.globalAlpha = 1; pline(ctx, x - c * 11, y - s * 11, x, y, 1, '#10061c'); pline(ctx, x - c * 9, y - s * 9, x + c * 2, y + s * 2, 1, '#3a1068'); pline(ctx, x + c * 6, y + s * 6, x - c * 1 - s * 3, y - s * 1 + c * 3, 1, '#f0d8ff'); pline(ctx, x + c * 6, y + s * 6, x - c * 1 + s * 3, y - s * 1 - c * 3, 1, '#f0d8ff'); px(ctx, x + c * 2, y + s * 2, 1, '#ff4860'); },
  trail(g, pr, dt) { every(pr, '_a', dt, 0.04, () => g.fxm.burst({ x: pr.x, y: pr.y, n: 2, a: pr.a + Math.PI, spread: 1.6, speed: 16, el: 'dark', shape: 'wisp', size: 2, life: 0.7, g: -14 }));
    touch(g, pr, (mo) => sign(g.fxm, mo, 'dark', 1.0, (ctx, x, y, k) => { const b = Math.sin(k * 20) * 1; ctx.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1; pline(ctx, x + b, y - 5, x + b, y + 2, 2, '#f0d8ff'); px(ctx, x + b - 0.5, y + 5, 2, '#f0d8ff'); pline(ctx, x + b - 1, y - 5, x + b - 1, y + 2, 1, '#7a30c8'); ctx.globalAlpha = 1; })); },
};

// ---------------------------------------------------------------- a27 Gale Volley
cast.archer_a27 = (c) => hold(c, (ctx, x, y, f) => { const k = f.k, a = c.a; ctx.globalAlpha = 1 - k; for (let i = 0; i < 7; i++) { const q = a + (i - 3) * 0.18, d0 = 8 + (i % 3) * 3, d1 = d0 + (14 + (i % 2) * 8) * ease.out(k); pline(ctx, x + Math.cos(q) * d0 + 0, y + Math.sin(q) * d0, x + Math.cos(q) * d1, y + Math.sin(q) * d1, 1, C(f.rp, 0.9 - Math.abs(i - 3) * 0.12)); } pring(ctx, x + Math.cos(a) * 14, y + Math.sin(a) * 14, 4 + k * 10, C(f.rp, 0.8), 1.3, 1, (4 + k * 10) * 1.3, a - 0.9, a + 0.9); ctx.globalAlpha = 1; }, 0.38, 'wind');
proj.archer_a27 = {
  draw(ctx, pr, x, y, t) { const a = pr.a, c = Math.cos(a), s = Math.sin(a); pline(ctx, x - c * 12, y - s * 12, x + c * 3, y + s * 3, 2, '#80e0c0'); for (let w = 0; w < 2; w++) for (let i = 0; i < 22; i++) { const u = i / 22, d = u * 20, o = Math.sin(t * 22 - u * 9 + w * 3.14) * (1 + u * 4); px(ctx, x + c * 4 - c * d - s * o, y + s * 4 - s * d + c * o, 1, w ? '#80e0c0' : '#c0fff0'); } pline(ctx, x + c * 5, y + s * 5, x - c * 1 - s * 2, y - s * 1 + c * 2, 1, '#fff'); pline(ctx, x + c * 5, y + s * 5, x - c * 1 + s * 2, y - s * 1 - c * 2, 1, '#fff'); },
  trail(g, pr, dt) { every(pr, '_a', dt, 0.04, () => g.fxm.burst({ x: pr.x, y: pr.y, n: 1, a: pr.a + Math.PI, spread: 2, speed: 40, el: 'wind', shape: 'leaf', size: 2, life: 0.7 })); },
};

// ---------------------------------------------------------------- a28 Stone Shot (pierce 2, stun)
cast.archer_a28 = (c) => { c.m.burst({ x: c.ox + Math.cos(c.a) * 8, y: c.oy + Math.sin(c.a) * 8, n: 8, a: c.a, spread: 1.6, speed: 60, el: 'earth', shape: 'chunk', size: 2, life: 0.4, g: 180 }); hold(c, (ctx, x, y, f) => { const k = f.k, a = c.a; ctx.globalAlpha = 1 - k; pring(ctx, x + Math.cos(a) * 12, y + Math.sin(a) * 12, 3 + k * 9, '#a88050', 1.4, 2, (3 + k * 9) * 0.7, a - 1.3, a + 1.3); ctx.globalAlpha = 1; }, 0.28, 'earth'); };
proj.archer_a28 = {
  draw(ctx, pr, x, y, t) { const r = t * 9, pts = [[0, -5], [4, -3], [5, 2], [2, 5], [-3, 4], [-5, 0], [-3, -4]]; ctx.fillStyle = '#6a4a28'; for (let j = -5; j <= 5; j++) { const hw = Math.round(Math.sqrt(Math.max(0, 25 - j * j)) + Math.sin(r + j) * 0.8); ctx.fillRect(Math.round(x - hw), Math.round(y + j), hw * 2 + 1, 1); } ctx.fillStyle = '#a88050'; for (let j = -4; j <= 1; j++) { const hw = Math.round(Math.sqrt(Math.max(0, 14 - j * j))); ctx.fillRect(Math.round(x - hw - 1), Math.round(y + j - 1), hw + 1, 1); } px(ctx, x - 2 + Math.cos(r) * 2, y - 2 + Math.sin(r) * 2, 2, '#d8b878'); px(ctx, x + 1 - Math.cos(r) * 2, y + 2 - Math.sin(r) * 2, 2, '#2a1c10'); },
  trail(g, pr, dt) { every(pr, '_a', dt, 0.04, () => { g.fxm.burst({ x: pr.x, y: pr.y + 2, n: 1, a: pr.a + Math.PI, spread: 1.2, speed: 20, el: 'earth', shape: 'chunk', size: 1, life: 0.4, g: 220 }); g.fxm.burst({ x: pr.x, y: pr.y + 3, n: 1, speed: 5, shape: 'smoke', ramp: ['#3a2c20', '#7a6448', '#b0a080'], size: 2, s1: 4, life: 0.4, g: -8, glow: 0 }); });
    touch(g, pr, (mo) => { g.fxm.burst({ x: mo.x, y: mo.y, n: 9, el: 'earth', shape: 'chunk', size: 2, speed: 90, up: 40, life: 0.5 }); g.fxm.add(new Ring(g.fxm, { x: mo.x, y: mo.y + 4, el: 'earth', r: 18, dur: 0.3, flat: 0.5 })); sign(g.fxm, mo, 'earth', 0.7, (ctx, x, y, k, f) => { for (let i = 0; i < 3; i++) { const q = f.t * 10 + i * TAU / 3; star(ctx, x + Math.cos(q) * 6, y + Math.sin(q) * 2, 2, i % 2 ? '#d8b878' : '#fff', 4, f.t * 5); } }); }); },
  impact(g, pr, x, y) { g.fxm.burst({ x, y, n: 10, el: 'earth', shape: 'chunk', size: 2, speed: 80, up: 30, life: 0.5 }); },
};

// ---------------------------------------------------------------- a30 Arcane Shot (homing crystal)
cast.archer_a30 = (c) => hold(c, (ctx, x, y, f) => { const k = f.k, a = c.a, cx = x + Math.cos(a) * 9, cy = y + Math.sin(a) * 9; ctx.globalAlpha = 1 - k * 0.8; gring(ctx, cx, cy, 8 + k * 6, C(f.rp, 0.85), { flat: 1, skip: 3, w: 1 }); for (let i = 0; i < 4; i++) { const q = a + i * TAU / 4 + k * 3; pline(ctx, cx, cy, cx + Math.cos(q) * 10, cy + Math.sin(q) * 10, 1, C(f.rp, 0.6)); } star(ctx, cx, cy, 6 - k * 4, '#fff', 4, a); ctx.globalAlpha = 1; }, 0.35, 'arcane');
proj.archer_a30 = {
  draw(ctx, pr, x, y, t) { const a = pr.a, c = Math.cos(a), s = Math.sin(a), nx = -s, ny = c; const P = (d, o) => [x + c * d + nx * o, y + s * d + ny * o]; const quad = (pts, col) => { for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; pline(ctx, p[0], p[1], q[0], q[1], 1, col); } }; quad([P(8, 0), P(0, 3), P(-6, 0), P(0, -3)], '#d058f0'); pline(ctx, ...P(8, 0), ...P(-6, 0), 1, '#ff98ff'); px(ctx, x - 1, y - 1, 2, '#fff'); const ra = t * 5; for (let i = 0; i < 6; i++) { const q = ra + i * TAU / 6; px(ctx, x + Math.cos(q) * 7, y + Math.sin(q) * 7, 1, i % 2 ? '#ffe8ff' : '#7a2aa8'); } },
  trail(g, pr, dt) { every(pr, '_a', dt, 0.04, () => g.fxm.burst({ x: pr.x, y: pr.y, n: 1, a: pr.a + Math.PI, spread: 1.4, speed: 22, el: 'arcane', shape: 'star', size: 1, life: 0.5 })); },
};

// ---------------------------------------------------------------- a31 Chain Arrow (lightning chain)
cast.archer_a31 = (c) => { const m = c.m; for (let i = 0; i < 3; i++) { const q = c.a + (i - 1) * 0.35; m.add(new Bolt(m, { x: c.ox + Math.cos(c.a) * 6, y: c.oy + Math.sin(c.a) * 6, tx: c.ox + Math.cos(q) * 22, ty: c.oy + Math.sin(q) * 22, el: 'lightning', jag: 5, w: 1, dur: 0.2, branches: 0, seed: c.seed + i })); } hold(c, (ctx, x, y, f) => { const k = f.k; for (let i = 0; i < 3; i++) { const d = 8 + i * 5 + k * 6; ctx.globalAlpha = 1 - k; pring(ctx, x + Math.cos(c.a) * d, y + Math.sin(c.a) * d, 2, '#ffee60', 1.3, 1, 3, c.a + 1.57, c.a + 1.57 + 4.7); } ctx.globalAlpha = 1; }, 0.28, 'lightning'); };
proj.archer_a31 = {
  draw(ctx, pr, x, y, t) { const a = pr.a, c = Math.cos(a), s = Math.sin(a); arrow(ctx, Math.round(x), Math.round(y), a, { len: 8, shaft: '#8a8ab8', head: '#ffee60', fl: '#a8a0ff' }); for (let i = 1; i <= 3; i++) { const d = 8 + i * 5, cx = x - c * d, cy = y - s * d; pring(ctx, cx, cy, 2, i % 2 ? '#ffee60' : '#a8a0ff', 1.2, 1, 2, a + (i % 2) * 1.57, a + (i % 2) * 1.57 + 6.28); if (i < 3) pline(ctx, cx - c * 2, cy - s * 2, cx - c * 3, cy - s * 3, 1, '#5a48d8'); } px(ctx, x - c * 3 + Math.sin(t * 40) * 2, y - s * 3 + Math.cos(t * 37) * 2, 1, '#fff'); },
  trail(g, pr, dt) { every(pr, '_a', dt, 0.05, () => g.fxm.burst({ x: pr.x, y: pr.y, n: 1, speed: 40, el: 'lightning', life: 0.18, size: 1 }));
  },
};

// ---------------------------------------------------------------- u02 Phoenix Arrow (12 fire birds)
cast.archer_u02 = (c) => { const A = angs(c), m = c.m; m.add(new Ring(m, { x: c.ox, y: c.oy + 6, el: 'fire', r: 30, dur: 0.45, thick: 3, flat: 0.55 })); m.add(new Flash(m, { x: c.ox, y: c.oy, el: 'fire', r: 11, dur: 0.3 })); hold(c, (ctx, x, y, f) => { const k = f.k; A.forEach((q, i) => { const d = 8 + ease.out(k) * (14 + (i % 3) * 5); ctx.globalAlpha = 1 - k * k; pline(ctx, x + Math.cos(q) * 6, y + Math.sin(q) * 6, x + Math.cos(q) * d, y + Math.sin(q) * d, i % 2 ? 1 : 2, C(f.rp, 0.55 + (i % 3) * 0.17)); px(ctx, x + Math.cos(q) * d - 1, y + Math.sin(q) * d - 1, 2, '#fff4c0'); }); ctx.globalAlpha = 1; }, 0.45, 'fire'); m.burst({ x: c.ox, y: c.oy, n: 14, a: c.a, spread: 2.4, speed: 80, el: 'fire', size: 2, life: 0.55 }); };
proj.archer_u02 = {
  draw(ctx, pr, x, y, t) { const a = pr.a, c = Math.cos(a), s = Math.sin(a), fl = Math.sin(t * 22 + pr.a * 5) * 0.55 + 0.85; for (const q of [-1, 1]) { const wa = a + Math.PI + q * (0.55 + fl * 0.6); pline(ctx, x, y, x + Math.cos(wa) * 8, y + Math.sin(wa) * 8, 2, '#ff6a18'); pline(ctx, x, y, x + Math.cos(wa) * 6, y + Math.sin(wa) * 6, 1, '#ffc040'); } for (let i = 1; i < 5; i++) { const o = Math.sin(t * 25 + i) * 1.2; px(ctx, x - c * (i * 2 + 1) - s * o - 1, y - s * (i * 2 + 1) + c * o - 1, 3 - (i > 2 ? 1 : 0), i < 3 ? '#ffc040' : '#b02a10'); } pdisc(ctx, x + c * 2, y + s * 2, 2, '#ffc040'); px(ctx, x + c * 4, y + s * 4, 1, '#fff4c0'); px(ctx, x + c * 3 - 1, y + s * 3 - 1, 1, '#fff'); },
  trail(g, pr, dt) { every(pr, '_a', dt, 0.045, () => g.fxm.burst({ x: pr.x, y: pr.y, n: 1, a: pr.a + Math.PI, spread: 1.4, speed: 24, el: 'fire', size: 2, life: 0.5 })); touch(g, pr, (mo) => g.fxm.burst({ x: mo.x, y: mo.y, n: 6, a: -Math.PI / 2, spread: 2, speed: 50, el: 'fire', size: 2, life: 0.5 })); },
};

// ================================================================ special mechanics (what each skill really adds)
const more = (id, f) => { const t = proj[id].trail; proj[id].trail = (g, pr, dt) => { t?.(g, pr, dt); if (pr.sk?.mech) touch(g, pr, (mo) => f(g, pr, mo), '_tm'); }; };
const redraw = (id, ret) => { const d = proj[id].draw; proj[id].draw = (ctx, pr, x, y, t) => (pr.sk?.mech ? d(ctx, pr, x, y, t) : ret(ctx, pr, x, y, t)); };
/** shards created by a split are drawn as small fragments */
const turnMark = (c, col) => { const sp = c.P.speed ?? 240, t = c.sk.mech.t, a = c.a, x = c.ox + Math.cos(a) * sp * t, y = c.oy + Math.sin(a) * sp * t, spread = (c.P.count > 1 ? (c.P.spread || 0) * DEG : 0) * sp * t * 0.5;
  c.m.later(t, () => fn(c.m, { x, y, el: c.el, dur: 0.35, draw: (ctx, X, Y, f) => { const k = f.k; ctx.globalAlpha = 1 - k; for (const s of [-1, 1]) { const w = Math.max(5, spread) * s * 0.9; pring(ctx, X - Math.cos(a) * 6 * k + w * 0 , Y + w * 0.0, 8 + k * 6, col[0], 1.2, 1, 8 + k * 6, a - 1.3 + (s > 0 ? 0 : 0), a + 1.3); } pline(ctx, X, Y, X - Math.cos(a) * 14 * (1 - k * 0.5), Y - Math.sin(a) * 14 * (1 - k * 0.5), 1, col[1]); for (const q of [-0.7, 0.7]) pline(ctx, X - Math.cos(a) * 8, Y - Math.sin(a) * 8, X - Math.cos(a + q) * 12, Y - Math.sin(a + q) * 12, 1, col[1]); star(ctx, X, Y, 8 * (1 - k), col[1], 4, 0.8); ctx.globalAlpha = 1; } })); };

// marks (+dmg taken)
more('archer_a01', (g, pr, mo) => markSign(g, mo, 'brackets', 6));
more('archer_a08', (g, pr, mo) => markSign(g, mo, 'bolt', 6));
more('archer_a24', (g, pr, mo) => markSign(g, mo, 'crosshair', 6));
// lifetap (heal 10%)
more('archer_a02', (g, pr, mo) => leech(g, mo, ['#ff4860', '#ffc0c8']));
// split into shards
more('archer_a03', (g, pr, mo) => splitRays(g, mo, pr, 'arrow'));
more('archer_a07', (g, pr, mo) => splitRays(g, mo, pr, 'drop'));
more('archer_a27', (g, pr, mo) => splitRays(g, mo, pr, 'wind'));
more('archer_a28', (g, pr, mo) => splitRays(g, mo, pr, 'chip'));
more('archer_a30', (g, pr, mo) => splitRays(g, mo, pr, 'star'));
{ const fr = (id, f) => redraw(id, (ctx, pr, x, y, t) => f(ctx, pr.a, Math.round(x), Math.round(y), t));
  fr('archer_a03', (ctx, a, x, y) => { pline(ctx, x - Math.cos(a) * 6, y - Math.sin(a) * 6, x, y, 1, '#ffd070'); px(ctx, x, y, 2, '#fff'); });
  fr('archer_a07', (ctx, a, x, y, t) => { pdisc(ctx, x, y, 2, '#2a7a20'); px(ctx, x - 1, y - 1, 1, '#b8f068'); px(ctx, x - Math.cos(a) * 3, y - Math.sin(a) * 3 + (t * 9 % 2), 1, '#6ac838'); });
  fr('archer_a27', (ctx, a, x, y, t) => { pring(ctx, x, y, 3, '#c0fff0', 1.2, 1, 3, t * 12, t * 12 + 4); px(ctx, x, y, 1, '#fff'); });
  fr('archer_a28', (ctx, a, x, y, t) => { ctx.fillStyle = '#a88050'; ctx.fillRect(x - 2, y - 2, 4, 3); ctx.fillStyle = '#d8b878'; ctx.fillRect(x - 2, y - 2, 2, 1); });
  fr('archer_a30', (ctx, a, x, y, t) => { star(ctx, x, y, 3, '#ff98ff', 4, t * 8); px(ctx, x, y, 1, '#fff'); }); }
// explode on impact (a09 radius 38, a26 radius 44)
more('archer_a09', (g, pr, mo) => boom(g, pr.x, pr.y, pr.sk.mech.radius, 'fire'));
more('archer_a26', (g, pr, mo) => boom(g, pr.x, pr.y, pr.sk.mech.radius, 'dark'));
proj.archer_a26.impact = (g, pr, x, y) => boom(g, x, y, 44, 'dark');
// chains: link to extra foes (nearest unhit within range)
const chain = (id, el, d) => more(id, (g, pr, mo) => { const k = pr.sk.mech; jumpTargets(g, mo, k.jumps, k.range).forEach(([a, b], j) => { link(g.fxm, a, b, 0.08 * (j + 1), 0.32, el, d); g.fxm.later(0.08 * (j + 1), () => g.fxm.burst({ x: b.x, y: b.y - 4, n: 5, el, size: 2, speed: 50, life: 0.4 })); }); });
chain('archer_a05', 'fire', (ctx, x0, y0, x1, y1, f) => { const k = f.k, n = 18, nx = -(y1 - y0), ny = x1 - x0, L = Math.hypot(nx, ny) || 1; ctx.globalAlpha = 1 - k * k; for (let i = 0; i <= n; i++) { const u = i / n, o = Math.sin(u * 9 - f.t * 40) * 4 * Math.sin(u * Math.PI), X = x0 + (x1 - x0) * u + nx / L * o, Y = y0 + (y1 - y0) * u + ny / L * o - Math.sin(u * Math.PI) * 6; px(ctx, X - 1, Y - 1, u > 0.8 ? 3 : 2, '#ff6a18'); px(ctx, X, Y, 1, u < 0.5 ? '#fff4c0' : '#ffc040'); } ctx.globalAlpha = 1; });
chain('archer_a17', 'blood', (ctx, x0, y0, x1, y1, f) => { const k = f.k, n = 7, ang = Math.atan2(y1 - y0, x1 - x0); ctx.globalAlpha = 1 - k * k; for (let i = 0; i <= n; i++) { const u = i / n * Math.min(1, k * 5 + 0.2), X = x0 + (x1 - x0) * u, Y = y0 + (y1 - y0) * u; pring(ctx, X, Y, 2.5, i % 2 ? '#c01830' : '#8a8a9a', 1.2, 1, i % 2 ? 2.5 : 1.2, ang, ang + 6.3); if (i % 2) pline(ctx, X, Y, X + Math.cos(ang + 1.57) * 3, Y + Math.sin(ang + 1.57) * 3, 1, '#ffc0c8'); } ctx.globalAlpha = 1; });
chain('archer_a18', 'dark', (ctx, x0, y0, x1, y1, f) => { const k = f.k, n = 16, nx = -(y1 - y0), ny = x1 - x0, L = Math.hypot(nx, ny) || 1; ctx.globalAlpha = 1 - k * k; for (let s = 0; s < 2; s++) for (let i = 0; i <= n; i++) { const u = i / n, o = Math.sin(u * 7 + s * 3.14 - f.t * 18) * 3.5 * Math.sin(u * Math.PI); px(ctx, x0 + (x1 - x0) * u + nx / L * o, y0 + (y1 - y0) * u + ny / L * o, 1, s ? '#b878ff' : '#3a1068'); } star(ctx, x1, y1, 4, '#f0d8ff', 4, f.t * 6); ctx.globalAlpha = 1; });
chain('archer_a31', 'lightning', (ctx, x0, y0, x1, y1, f) => { const n = 9, nx = -(y1 - y0), ny = x1 - x0, L = Math.hypot(nx, ny) || 1, sd = Math.floor(f.t * 40); let X0 = x0, Y0 = y0; ctx.globalAlpha = 1 - f.k * f.k; for (let i = 1; i <= n; i++) { const u = i / n, o = i === n ? 0 : (((sd * 7 + i * 13) % 9) - 4) * 1.6, X = x0 + (x1 - x0) * u + nx / L * o, Y = y0 + (y1 - y0) * u + ny / L * o; pline(ctx, X0, Y0, X, Y, 3, '#5a48d8'); pline(ctx, X0, Y0, X, Y, 1, '#ffee60'); X0 = X; Y0 = Y; } ctx.globalAlpha = 1; });
// ricochets: bounce to nearby foes
const rico = (id, el, d) => more(id, (g, pr, mo) => { const k = pr.sk.mech; jumpTargets(g, mo, k.jumps, k.range).forEach(([a, b], j) => { link(g.fxm, a, b, 0.08 * (j + 1), 0.35, el, d); }); });
rico('archer_a06', 'ice', (ctx, x0, y0, x1, y1, f) => { const k = f.k, n = 4, nx = -(y1 - y0), ny = x1 - x0, L = Math.hypot(nx, ny) || 1; ctx.globalAlpha = 1 - k * k; let X0 = x0, Y0 = y0; for (let i = 1; i <= n; i++) { const u = i / n * ease.out(clamp(k * 3)), o = (i % 2 ? 1 : -1) * 5 * (1 - i / n), X = x0 + (x1 - x0) * u + nx / L * o, Y = y0 + (y1 - y0) * u + ny / L * o; pline(ctx, X0, Y0, X, Y, 2, '#5ab8f0'); pline(ctx, X0, Y0, X, Y, 1, '#f0ffff'); star(ctx, X, Y, 2, '#a8e8ff', 6, i); X0 = X; Y0 = Y; } gring(ctx, x1, y1 + 4, 8 + k * 5, '#a8e8ff', { skip: 3 }); ctx.globalAlpha = 1; });
rico('archer_a11', 'physical', (ctx, x0, y0, x1, y1, f) => { const k = f.k, u = ease.out(clamp(k * 3)); ctx.globalAlpha = 1 - k * k; pline(ctx, x0, y0, x0 + (x1 - x0) * u, y0 + (y1 - y0) * u, 1, '#ffffff'); pline(ctx, x0, y0 + 1, x0 + (x1 - x0) * u, y0 + (y1 - y0) * u + 1, 1, '#7a7a8a'); if (k > 0.25) star(ctx, x1, y1, 8 * (1 - k), '#ffffff', 4, 0.8); star(ctx, x0, y0, 5 * (1 - k), '#c8c8d8', 4, 0.8); ctx.globalAlpha = 1; });
rico('archer_a16', 'physical', (ctx, x0, y0, x1, y1, f) => { const k = f.k, d = Math.hypot(x1 - x0, y1 - y0); ctx.globalAlpha = 1 - k * k; for (let i = 0; i < d; i += 4) { const u = i / d; if (u > ease.out(clamp(k * 3))) break; px(ctx, x0 + (x1 - x0) * u, y0 + (y1 - y0) * u, 1, '#ffe8a0'); } const r = 3 + (1 - clamp(k * 2.5)) * 7; pring(ctx, x1, y1, r, '#ff4860', 1.3, 1, r); pline(ctx, x1 - r - 2, y1, x1 + r + 2, y1, 1, '#ffffff'); pline(ctx, x1, y1 - r - 2, x1, y1 + r + 2, 1, '#ffffff'); ctx.globalAlpha = 1; });
rico('archer_a25', 'holy', (ctx, x0, y0, x1, y1, f) => { const k = f.k, u = ease.out(clamp(k * 3)), nx = -(y1 - y0), ny = x1 - x0, L = Math.hypot(nx, ny) || 1; ctx.globalAlpha = 1 - k * k; for (const o of [-2, 0, 2]) pline(ctx, x0 + nx / L * o, y0 + ny / L * o, x0 + (x1 - x0) * u + nx / L * o, y0 + (y1 - y0) * u + ny / L * o, 1, o ? '#ffe070' : '#ffffff'); pdisc(ctx, x1, y1, Math.round(5 * (1 - k)), '#fff4b8'); for (let i = 0; i < 6; i++) { const q = i * TAU / 6 + k * 3; pline(ctx, x1 + Math.cos(q) * 4, y1 + Math.sin(q) * 4, x1 + Math.cos(q) * (4 + 8 * (1 - k)), y1 + Math.sin(q) * (4 + 8 * (1 - k)), 1, '#ffe070'); } ctx.globalAlpha = 1; });
// boomerangs: U-turn marker + returning body (the game spawns the return shot with the mechanic stripped)
const _ca = { a04: cast.archer_a04, a10: cast.archer_a10, u02: cast.archer_u02 };
cast.archer_a04 = (c) => { _ca.a04(c); turnMark(c, ['#ffc040', '#fff4c0']); };
cast.archer_a10 = (c) => { _ca.a10(c); turnMark(c, ['#ff98ff', '#ffffff']); };
cast.archer_u02 = (c) => { _ca.u02(c); turnMark(c, ['#ff6a18', '#fff4c0']); };
redraw('archer_a04', (ctx, pr, x, y, t) => { const a = pr.a, c = Math.cos(a), s = Math.sin(a); x = Math.round(x); y = Math.round(y); for (let i = 0; i < 3; i++) pring(ctx, x - c * (8 + i * 5), y - s * (8 + i * 5), 4 + i, '#ffc040', 1.3, 1, 4 + i, a + 1.57 - 0.9, a + 1.57 + 0.9); pline(ctx, x - c * 12, y - s * 12, x, y, 1, '#c8a070'); pline(ctx, x + c * 5, y + s * 5, x - c * 2 - s * 3, y - s * 2 + c * 3, 1, '#ffe8a0'); pline(ctx, x + c * 5, y + s * 5, x - c * 2 + s * 3, y - s * 2 - c * 3, 1, '#ffe8a0'); px(ctx, x + c * 5 - 1, y + s * 5 - 1, 2, '#fff'); });
redraw('archer_a10', (ctx, pr, x, y, t) => { x = Math.round(x); y = Math.round(y); const r = 5 + Math.round(Math.sin(t * 12)); pdisc(ctx, x, y, 3, '#ff98ff'); px(ctx, x - 1, y - 1, 2, '#fff'); for (let i = 0; i < 6; i++) { const q = -t * 9 + i * TAU / 6; px(ctx, x + Math.cos(q) * r, y + Math.sin(q) * r, 2, i % 2 ? '#ffe8ff' : '#d058f0'); } });
redraw('archer_u02', (ctx, pr, x, y, t) => { const a = pr.a, c = Math.cos(a), s = Math.sin(a), fl = Math.sin(t * 26 + a * 5) * 0.55 + 0.85; for (const q of [-1, 1]) { const wa = a + Math.PI + q * (0.55 + fl * 0.6); pline(ctx, x, y, x + Math.cos(wa) * 8, y + Math.sin(wa) * 8, 2, '#fff4c0'); pline(ctx, x, y, x + Math.cos(wa) * 6, y + Math.sin(wa) * 6, 1, '#ffe070'); } for (let i = 1; i < 5; i++) px(ctx, x - c * (i * 2 + 1) - 1, y - s * (i * 2 + 1) - 1, 3 - (i > 2 ? 1 : 0), i < 3 ? '#ffffff' : '#ffc040'); pdisc(ctx, x + c * 2, y + s * 2, 2, '#fff4c0'); });
