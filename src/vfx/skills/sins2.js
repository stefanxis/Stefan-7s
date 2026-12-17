// Gluttony / Wrath / Sloth skill VFX. Each skill is its own composition (see ./README.md).
//  gluttony: maws, fangs, acid drool, devouring vortexes   wrath: blood-red fire, cracks, rage shockwaves, anger veins
//  sloth: slow heavy blue-purple mist, chains, Zzz / clock / moon / eye motifs
import { GL, BONE, ACID, WR, FIRE, SL, IRON, F, col, pell, tooth, teethRing, mouthEll, wedge, mkCrack, drawCrack, zed, moon, clock, anger, chain, drumstick, TAU, clamp, ease, px, pline, pdisc, pring } from './sins2/kit2.js';
export const cast = {};
export const ground = {};
export const proj = {};
const PI = Math.PI;

/* =============================== GLUTTONY =============================== */

// Devour: a ring of teeth closes in around the player; bites clamp on each victim and life beads stream to the player.
cast.sin_gluttony_01 = c => {
  const { m, p, ox, oy, R } = c, r = c.T(c.P.radius), tg = c.g.monstersIn(p.x, p.y, r).slice(0, 6).map(q => ({ x: q.x, y: q.y - 6, ph: R() }));
  F(c, { x: ox, y: oy + 6, layer: 'back' }, 0.85, (ctx, cx, cy, t, k) => {
    const x = p.x - cx, y = p.y - cy, rr = r * (1 - 0.6 * ease.io(clamp(k * 1.3))), fade = 1 - ease.in(clamp((k - 0.7) / 0.3));
    ctx.globalAlpha = fade * 0.4; pell(ctx, x, y, rr, rr * 0.62, col(GL, 0.2), 1); ctx.globalAlpha = fade * 0.7; pell(ctx, x, y, rr * 0.6, rr * 0.37, col(GL, 0.1), 2);
    ctx.globalAlpha = fade; teethRing(ctx, x, y, rr, 0.62, 18, Math.max(4, Math.min(9, rr * 0.22)), t * 3.5, col(BONE, 0.85), 4); pring(ctx, x, y, rr, col(GL, 0.7), 1.3, 1, rr * 0.62);
    ctx.globalAlpha = 1;
  });
  F(c, { layer: 'front' }, 0.9, (ctx, cx, cy, t, k) => {
    const px0 = p.x - cx, py0 = p.y - 6 - cy;
    for (const q of tg) { const qx = q.x - cx, qy = q.y - cy, open = t < 0.12 ? 1 : Math.max(0, 1 - (t - 0.12) * 12), fade = 1 - ease.in(clamp((t - 0.45) / 0.4));
      ctx.globalAlpha = fade; if (t < 0.4) mouthEll(ctx, qx, qy, 9, 8, open, 4, 5, col(GL, 0.15), col(BONE, 0.9), col(GL, 0.8));
      for (let i = 0; i < 4; i++) { const u = (t * 1.8 + i / 4 + q.ph) % 1; if (t < 0.15) continue; ctx.globalAlpha = fade; pdisc(ctx, qx + (px0 - qx) * u, qy + (py0 - qy) * u - Math.sin(u * PI) * 8, i & 1 ? 1 : 2, col(i & 1 ? GL : ACID, 0.85)); } }
    ctx.globalAlpha = 1;
  });
  m.later(0.5, () => m.burst({ x: ox, y: oy, n: 10, speed: 40, up: 30, el: 'poison', shape: 'plus', life: 0.6, size: 1, g: -30 }));
};

// Gorge: three drumsticks fly into the mouth and get chewed, then the belly swells in two pulses.
cast.sin_gluttony_02 = c => {
  const { m, p, ox, oy } = c;
  F(c, {}, 1.1, (ctx, cx, cy, t, k) => {
    const hx = p.x - cx, hy = p.y - 12 - cy;
    for (let i = 0; i < 3; i++) { const s = i * 0.14, u = clamp((t - s) / 0.36); if (u <= 0 || u >= 1) continue; const ang = -PI / 2 + (i - 1) * 0.95, sx = hx + Math.cos(ang) * 40, sy = hy + Math.sin(ang) * 34 - 10, e = ease.in(u);
      drumstick(ctx, sx + (hx - sx) * e, sy + (hy - sy) * e - Math.sin(u * PI) * 10, ang + PI + u * 5, 3); }
    for (let i = 0; i < 3; i++) { const s = i * 0.14 + 0.36, u = clamp((t - s) / 0.14); if (u > 0 && u < 1) { ctx.globalAlpha = 1 - u; mouthEll(ctx, hx, hy, 7, 5, 1 - u, 4, 3, col(GL, 0.2), col(BONE, 0.95), col(GL, 0.8)); ctx.globalAlpha = 1; } }
    const b = clamp((t - 0.5) / 0.5); if (b > 0 && b < 1) { const sw = Math.sin(b * PI * 2) ; ctx.globalAlpha = 0.7 * (1 - b); pell(ctx, p.x - cx, p.y - cy + 4, 12 + sw * 3, 8 + sw * 2, col(ACID, 0.55), 1); ctx.globalAlpha = 1; }
  });
  [0.5, 0.75].forEach((d, i) => m.later(d, () => c.m.add(new c.K.Ring(m, { x: p.x, y: p.y + 6, el: 'poison', r: 24 + i * 12, flat: 0.5, dur: 0.4, n: 1 }))));
  m.later(0.5, () => m.burst({ x: p.x, y: p.y - 4, n: 16, speed: 40, up: 70, el: 'poison', shape: 'plus', rx: 16, life: 0.8, size: 1, g: -18 }));
  for (let i = 0; i < 3; i++) m.later(0.36 + i * 0.14, () => m.burst({ x: ox, y: oy - 8, n: 6, speed: 50, a: -PI / 2, spread: 2.5, ramp: BONE, shape: 'px', size: 1, life: 0.3, g: 200 }));
};

// Feast of Flesh: a ring of bone fangs bursts up out of a spreading acid puddle; drool drips fall back down.
cast.sin_gluttony_03 = c => {
  const { m, p, ox, oy } = c, r = c.T(c.P.radius), y = p.y + 4;
  F(c, { layer: 'back' }, 1.3, (ctx, cx, cy, t, k) => { const e = ease.out4(clamp(t / 0.25)), f = 1 - ease.in(clamp((t - 0.7) / 0.6)); ctx.globalAlpha = f * 0.8; pell(ctx, p.x - cx, y - cy, r * e, r * 0.62 * e, col(ACID, 0.3), 1); ctx.globalAlpha = f; pell(ctx, p.x - cx, y - cy, r * 0.6 * e, r * 0.37 * e, col(ACID, 0.55), 2); pring(ctx, p.x - cx, y - cy, r * e, col(ACID, 0.9), 1.3, 1, r * 0.62 * e); ctx.globalAlpha = 1; });
  m.add(new c.K.Spikes(m, { x: p.x, y: y, ramp: BONE, mode: 'ring', n: 9, r: r * 0.85, h: 18, dur: 0.8, seed: c.seed }));
  m.add(new c.K.Blast(m, { x: p.x, y: oy + 2, el: 'poison', r: r * 0.8, dur: 0.5, rise: 4, seed: c.seed }));
  m.burst({ x: ox, y: oy, n: 16, speed: 90, up: 40, el: 'poison', shape: 'bubble', size: 2, life: 0.7, g: 80 });
  m.burst({ x: ox, y: oy - 6, n: 14, speed: 60, a: -PI / 2, spread: 3, ramp: ACID, shape: 'px', size: 2, life: 0.7, g: 260, glow: 0.2 });
};

// Bottomless Maw (telegraph): a pit opens and a ring of fangs rises around it, drooling acid.
cast.sin_gluttony_04 = c => {
  const { tx, ty, R } = c, r = c.T(c.P.radius), drips = Array.from({ length: 6 }, () => ({ a: R() * TAU, ph: R() }));
  F(c, { layer: 'back' }, 0.58, (ctx, cx, cy, t, k) => {
    const x = tx - cx, y = ty - cy, e = ease.out4(clamp(t / 0.3)), len = 3 + 9 * ease.out(clamp(t / 0.5));
    pell(ctx, x, y, r * e, r * 0.62 * e, col(GL, 0.0), 0); pell(ctx, x, y, r * 0.7 * e, r * 0.43 * e, col(GL, 0.15), 1); pell(ctx, x, y, r * 0.35 * e, r * 0.22 * e, '#000', 1);
    pring(ctx, x, y, r * e, col(GL, 0.8), 1.2, 1, r * 0.62 * e); teethRing(ctx, x, y, r * e, 0.62, 16, len, t * 0.8, col(BONE, 0.8), 5);
    for (const d of drips) { const u = (t * 1.7 + d.ph) % 1, ax = x + Math.cos(d.a) * r * 0.9, ay = y + Math.sin(d.a) * r * 0.9 * 0.62; px(ctx, ax, ay + u * 9, u < 0.7 ? 2 : 1, col(ACID, 0.7 + 0.3 * u)); }
  });
};
// Bottomless Maw (detonation): the fangs slam shut on the target area and a gulp shock rolls out.
ground.sin_gluttony_04 = c => {
  const { m, tx, ty } = c, r = c.T(c.P.radius);
  F(c, { layer: 'front' }, 0.4, (ctx, cx, cy, t, k) => {
    const x = tx - cx, y = ty - cy, cl = ease.in(clamp(t / 0.14)), rr = r * (1 - 0.92 * cl), f = 1 - ease.in(clamp((t - 0.2) / 0.2));
    ctx.globalAlpha = f; pell(ctx, x, y, rr, rr * 0.62, col(GL, 0.1), 0); teethRing(ctx, x, y, rr, 0.62, 16, Math.max(2, 12 * (1 - cl * 0.5)), 0, col(BONE, 0.95), 5); pring(ctx, x, y, rr, col(GL, 0.95), 1.2, 2, rr * 0.62);
    if (t > 0.12) { ctx.globalAlpha = f; pdisc(ctx, x, y, Math.round(10 * (1 - k)), '#ffffff'); } ctx.globalAlpha = 1;
  });
  m.later(0.12, () => { m.add(new c.K.Ring(m, { x: tx, y: ty, ramp: GL, r: r * 1.1, flat: 0.62, n: 2, thick: 3, dur: 0.5 })); m.burst({ x: tx, y: ty, n: 22, speed: 100, up: 60, ramp: ACID, shape: 'px', size: 2, life: 0.6, g: 250 }); m.burst({ x: tx, y: ty, n: 12, speed: 40, a: -PI / 2, spread: 1.2, el: 'dark', life: 0.8, size: 2 }); });
};

// Gluttonous Bite: pac-man jaws spanning the 150 degree arc snap shut; bleed drops fly from the wound.
cast.sin_gluttony_05 = c => {
  const { m, a, p } = c, r = c.T(c.P.range), half0 = (c.P.arc * PI / 180) / 2;
  F(c, {}, 0.45, (ctx, cx, cy, t, k) => {
    const op = t < 0.14 ? ease.out(t / 0.14) : t < 0.24 ? 1 - ease.in((t - 0.14) / 0.1) : 0, half = 0.07 + (half0 - 0.07) * op, f = 1 - ease.in(clamp((t - 0.3) / 0.15));
    ctx.globalAlpha = f; wedge(ctx, p.x - cx, p.y - cy + 2, r, a, half, 7, 5 + 3 * op, col(BONE, 0.9), col(GL, 0.2), col(GL, 0.75)); ctx.globalAlpha = 1;
  });
  m.later(0.23, () => { const x = p.x + Math.cos(a) * r * 0.7, y = p.y + Math.sin(a) * r * 0.7; m.add(new c.K.Flash(m, { x, y, ramp: BONE, r: 5, dur: 0.14 })); m.burst({ x, y, n: 12, a, spread: 2.4, speed: 80, el: 'blood', size: 2, life: 0.5 }); m.burst({ x, y, n: 4, speed: 30, ramp: ACID, shape: 'px', g: 200, size: 1, life: 0.5 }); });
};

// Bloated Burst: a swelling green stomach wobbles over the player, then pops into gas, gore chunks and a wide shock.
cast.sin_gluttony_06 = c => {
  const { m, p, R } = c, r = c.T(c.P.radius), veins = Array.from({ length: 5 }, () => R() * TAU);
  F(c, {}, 0.45, (ctx, cx, cy, t, k) => {
    if (t > 0.4) return; const e = ease.out(t / 0.4), rr = 7 + 14 * e + Math.sin(t * 50) * 1.5 * e, x = p.x - cx, y = p.y - 6 - cy;
    ctx.globalAlpha = 0.55; pdisc(ctx, x, y, Math.round(rr), col(ACID, 0.5), 0.5); ctx.globalAlpha = 1; pring(ctx, x, y, rr, col(ACID, 0.95), 1.1, 1);
    for (const v of veins) pline(ctx, x + Math.cos(v) * rr * 0.3, y + Math.sin(v) * rr * 0.3, x + Math.cos(v) * rr * 0.9, y + Math.sin(v) * rr * 0.9, 1, col(GL, 0.7));
  });
  m.later(0.4, () => {
    m.add(new c.K.Blast(m, { x: p.x, y: p.y - 4, el: 'poison', r: r * 0.85, dur: 0.6, rise: 6, seed: c.seed })); m.add(new c.K.Flash(m, { x: p.x, y: p.y - 6, el: 'poison', r: 14, dur: 0.18 }));
    m.add(new c.K.Ring(m, { x: p.x, y: p.y + 4, el: 'poison', r, flat: 0.62, n: 2, dash: 3, thick: 3, dur: 0.5 }));
    m.burst({ x: p.x, y: p.y - 4, n: 14, speed: 120, ramp: GL, shape: 'chunk', size: 2, life: 0.7, g: 220, up: 60 }); m.burst({ x: p.x, y: p.y - 4, n: 12, speed: 90, el: 'poison', shape: 'bubble', size: 2, life: 0.9 });
    m.add(new c.K.Emitter(m, { x: p.x, y: p.y - 4, el: 'poison', dur: 1.6, rate: 14, spawn: (mm, f) => mm.burst({ x: f.options.x, y: f.options.y, rx: r, ry: r * 0.6, n: 1, speed: 14, up: 22, el: 'poison', shape: 'smoke', size: 3, s1: 5, life: 0.9, glow: 0, ramp: ['#102a0e', '#2a5a20', '#4a8a30', '#7ab050', '#a8d078'] }) }));
  });
};

// Hunger Aura (8s): tiny maws orbit the player, snapping; starving wisps are inhaled from the surroundings.
cast.sin_gluttony_07 = c => {
  const { m, p } = c, dur = c.P.dur || 8;
  F(c, {}, dur, (ctx, cx, cy, t, k) => {
    const x = p.x - cx, y = p.y - 6 - cy, fade = clamp((dur - t) * 2) * clamp(t * 4);
    if (t < 0.5) { ctx.globalAlpha = 1 - t * 2; teethRing(ctx, x, y + 6, 46 * (1 - ease.out(t * 2)) + 8, 0.6, 12, 5, t * 6, col(BONE, 0.8), 3); }
    ctx.globalAlpha = fade * 0.3; pell(ctx, x, y + 8, 15, 8, col(GL, 0.25), 1);
    for (let i = 0; i < 3; i++) { const a = t * 1.7 + i / 3 * TAU, mx = x + Math.cos(a) * 21, my = y + 3 + Math.sin(a) * 11, op = 0.5 + 0.5 * Math.sin(t * 7 + i * 2); ctx.globalAlpha = fade; mouthEll(ctx, mx, my, 8, 6, Math.max(0.3, op), 4, 4, col(GL, 0.15), col(BONE, 0.95), col(GL, 0.8)); }
    ctx.globalAlpha = 1;
  });
  m.add(new c.K.Emitter(m, { x: p.x, y: p.y, el: 'dark', ramp: GL, dur, rate: 7, fadeout: 0, follow: p, dy: -6, spawn: (mm, f) => { const a = mm.R() * TAU, d = 38; mm.emit({ x: p.x + Math.cos(a) * d, y: p.y - 4 + Math.sin(a) * d * 0.6, vx: -Math.cos(a) * 30, vy: -Math.sin(a) * 18, life: 1.1, s0: 2, ramp: GL, shape: 'wisp', glow: 0.4, drag: 0.3 }); } }));
};

// Ravenous Lunge: a giant jaw leads the dash, chomping; drool and a dark streak trail behind; a bite lands at the end.
cast.sin_gluttony_08 = c => {
  const { m, a, ox, oy } = c, L = c.T(c.P.dist), ca = Math.cos(a), sa = Math.sin(a);
  F(c, {}, 0.5, (ctx, cx, cy, t, k) => {
    const u = ease.out(clamp(t / 0.26)), hx = ox + ca * L * u - cx, hy = oy + 6 + sa * L * u - cy, f = 1 - ease.in(clamp((t - 0.3) / 0.2));
    ctx.globalAlpha = f * 0.8; for (let j = -2; j <= 2; j++) pline(ctx, ox - cx - sa * j * 3, oy + 6 - cy + ca * j * 3, hx - sa * j * 3, hy + ca * j * 3, 1, col(GL, 0.3 + 0.12 * (3 - Math.abs(j))));
    ctx.globalAlpha = f; wedge(ctx, hx + ca * 4, hy + sa * 4, 14, a, 0.2 + 0.5 * (0.5 + 0.5 * Math.cos(t * 44)), 4, 5, col(BONE, 0.95), col(GL, 0.2), col(GL, 0.8)); ctx.globalAlpha = 1;
  });
  for (let i = 0; i < 6; i++) m.later(i * 0.04, () => m.burst({ x: ox + ca * L * ease.out(i * 0.04 / 0.26) , y: oy + 8 + sa * L * ease.out(i * 0.04 / 0.26), n: 2, speed: 8, ramp: ACID, shape: 'px', size: 2, g: 240, life: 0.5, glow: 0.2 }));
  m.later(0.26, () => { const x = ox + ca * L, y = oy + 6 + sa * L; m.add(new c.K.Flash(m, { x, y, ramp: BONE, r: 6, dur: 0.15 })); m.burst({ x, y, n: 12, a, spread: 2.4, speed: 90, el: 'blood', size: 2, life: 0.5 }); m.add(new c.K.Ring(m, { x, y, ramp: GL, r: 22, flat: 0.7, dur: 0.3 })); });
};

// Consume Soul: a gigantic mouth fills the radius and snaps twice; souls spiral into it, then fly to the player.
cast.sin_gluttony_10 = c => {
  const { m, p, R } = c, r = c.T(c.P.radius), souls = Array.from({ length: 10 }, (_, i) => ({ a: i / 10 * TAU + R() * 0.4, d: 0.5 + R() * 0.5, ph: R() * 0.2 }));
  F(c, { layer: 'back' }, 1.25, (ctx, cx, cy, t, k) => {
    const x = p.x - cx, y = p.y + 2 - cy, f = 1 - ease.in(clamp((t - 0.95) / 0.3));
    let open = t < 0.25 ? ease.out(t / 0.25) : t < 0.38 ? 1 - ease.in((t - 0.25) / 0.13) : t < 0.52 ? ease.out((t - 0.38) / 0.14) : t < 0.66 ? 1 - ease.in((t - 0.52) / 0.14) : 0.05;
    ctx.globalAlpha = f * 0.5; pell(ctx, x, y, r * 1.08, r * 0.7, col(GL, 0.05), 1); ctx.globalAlpha = f;
    mouthEll(ctx, x, y, r, r * 0.62, open, 15, 12, col(GL, 0.1), col(BONE, 0.95), col(GL, 0.85)); if (open > 0.3) pell(ctx, x, y + r * 0.62 * open * 0.45, r * 0.4, r * 0.15 * open, col(GL, 0.55), 1);
    ctx.globalAlpha = 1;
  });
  F(c, {}, 1.25, (ctx, cx, cy, t) => {
    const x = p.x - cx, y = p.y - 6 - cy;
    for (const s of souls) { const u = clamp((t - 0.1 - s.ph) / 0.5); if (u <= 0 || u >= 1) continue; const ang = s.a + u * 3.5, d = r * s.d * (1 - ease.in(u)), sx = x + Math.cos(ang) * d, sy = y + 8 + Math.sin(ang) * d * 0.65;
      pdisc(ctx, sx, sy, 2, col(GL, 0.9)); px(ctx, sx - 1, sy - 1, 1, '#ffffff'); pline(ctx, sx, sy, sx + Math.cos(ang - 1.2) * 5, sy + Math.sin(ang - 1.2) * 4, 1, col(GL, 0.5)); }
  });
  m.later(0.66, () => { m.add(new c.K.Ring(m, { x: p.x, y: p.y + 4, ramp: GL, r, flat: 0.62, n: 3, thick: 3, dur: 0.6 })); m.add(new c.K.Flash(m, { x: p.x, y: p.y - 4, ramp: BONE, r: 16, dur: 0.25 })); m.burst({ x: p.x, y: p.y - 6, n: 24, speed: 70, up: 80, rx: 20, el: 'poison', shape: 'plus', life: 1, size: 1, g: -20 }); m.burst({ x: p.x, y: p.y, n: 16, speed: 110, ramp: GL, shape: 'wisp', size: 2, life: 0.7 }); });
};

/* ================================= WRATH ================================= */
const fist = (ctx, x, y, s, shade) => { // blocky armoured fist, knuckles down
  ctx.fillStyle = '#1a0306'; ctx.fillRect(x - s - 1, y - s * 0.8 - 1, s * 2 + 2, s * 1.6 + 2); ctx.fillStyle = col(WR, 0.35 + shade * 0.2); ctx.fillRect(x - s, y - s * 0.8, s * 2, s * 1.6);
  ctx.fillStyle = col(WR, 0.7); ctx.fillRect(x - s, y - s * 0.8, s * 2, 2); for (let i = 0; i < 4; i++) { ctx.fillStyle = '#1a0306'; ctx.fillRect(x - s + i * s / 2 - 1, y + s * 0.8 - 1, s / 2 + 1, 4); ctx.fillStyle = col(WR, 0.5 + shade * 0.2); ctx.fillRect(x - s + i * s / 2, y + s * 0.8, s / 2 - 1, 3); }
  ctx.fillStyle = col(FIRE, 0.7); ctx.fillRect(x - s + 2, y - 2, s * 2 - 4, 1); ctx.fillStyle = col(WR, 0.2); ctx.fillRect(x + s - 3, y - s * 0.8, 3, s * 1.6);
};

// Rage Burst: an anger vein pops above the head while glowing cracks split the ground out to the radius and a rage shock rolls out.
cast.sin_wrath_01 = c => {
  const { m, p, R } = c, r = c.T(c.P.radius), cr = Array.from({ length: 8 }, (_, i) => mkCrack(R, i / 8 * TAU + R() * 0.5, r * (0.8 + R() * 0.3), 0.7, 2));
  F(c, { layer: 'back' }, 0.95, (ctx, cx, cy, t) => {
    const x = p.x - cx, y = p.y + 4 - cy; ctx.globalAlpha = 1 - ease.in(clamp((t - 0.5) / 0.45));
    for (const q of cr) drawCrack(ctx, x, y, q, ease.out4(clamp(t / 0.2)), col(WR, 0.1), col(FIRE, t < 0.3 ? 0.9 : 0.55), 0.62, 1); ctx.globalAlpha = 1;
  });
  F(c, {}, 0.5, (ctx, cx, cy, t) => { if (t > 0.45) return; const s = Math.min(5, 2 + t * 30), y = p.y - 26 - cy - ease.out(clamp(t / 0.15)) * 4; ctx.globalAlpha = 1 - ease.in(clamp((t - 0.3) / 0.15)); anger(ctx, p.x - cx, y, s, col(WR, 0.45), col(WR, 0.95)); ctx.globalAlpha = 1; });
  m.add(new c.K.Ring(m, { x: p.x, y: p.y + 4, ramp: WR, r, flat: 0.62, n: 2, thick: 3, dur: 0.45 })); m.add(new c.K.Ring(m, { x: p.x, y: p.y - 4, el: 'fire', r: r * 0.6, dur: 0.3 }));
  m.add(new c.K.Flash(m, { x: p.x, y: p.y - 4, el: 'fire', r: 12, dur: 0.16 }));
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; m.burst({ x: p.x + Math.cos(a) * r * 0.6, y: p.y + 2 + Math.sin(a) * r * 0.4, n: 2, up: 50, speed: 14, el: 'fire', size: 2, life: 0.5 }); }
  m.burst({ x: p.x, y: p.y, n: 14, speed: 110, ramp: WR, shape: 'spark', life: 0.4 });
};

// Wrathful Slam (telegraph): a red target circle tightens while a giant armoured fist falls from the sky.
cast.sin_wrath_02 = c => {
  const { tx, ty } = c, r = c.T(c.P.radius);
  F(c, { layer: 'back' }, 0.58, (ctx, cx, cy, t, k) => {
    const x = tx - cx, y = ty - cy, tight = 1 - 0.25 * ease.in(clamp(t / 0.5)); ctx.globalAlpha = 0.35 + 0.3 * k; pell(ctx, x, y, r * tight, r * tight * 0.62, col(WR, 0.2), 2); ctx.globalAlpha = 1;
    pring(ctx, x, y, r * tight, col(WR, 0.8), 1.4, 1, r * tight * 0.62, 0, TAU, 3); pell(ctx, x, y + 2, 12 + 10 * k, 5 + 4 * k, col(WR, 0), 1);
  });
  F(c, {}, 0.58, (ctx, cx, cy, t, k) => { const u = ease.in(clamp(t / 0.52)); if (u >= 1 && t > 0.54) return; fist(ctx, tx - cx, ty - cy - 150 * (1 - u) - 10, 13, u); for (let i = 1; i < 5; i++) { ctx.globalAlpha = 0.35 / i; pline(ctx, tx - cx - 10 + i * 5, ty - cy - 150 * (1 - u) - 24, tx - cx - 10 + i * 5, ty - cy - 150 * (1 - u) - 40 - i * 6, 1, col(FIRE, 0.7)); } ctx.globalAlpha = 1; });
};
// Wrathful Slam (impact): crater cracks, dust ring, flying rubble and stun stars circling the epicentre.
ground.sin_wrath_02 = c => {
  const { m, tx, ty, R } = c, r = c.T(c.P.radius), cr = Array.from({ length: 9 }, (_, i) => mkCrack(R, i / 9 * TAU + R() * 0.4, r * (0.7 + R() * 0.4), 0.8, 2));
  F(c, { layer: 'back' }, 1.1, (ctx, cx, cy, t) => { const x = tx - cx, y = ty - cy; ctx.globalAlpha = 1 - ease.in(clamp((t - 0.5) / 0.6)); pell(ctx, x, y, r * 0.35, r * 0.22, col(WR, 0.0), 0); for (const q of cr) drawCrack(ctx, x, y, q, ease.out4(clamp(t / 0.12)), '#1a0306', col(FIRE, 0.6), 0.62, 1); ctx.globalAlpha = 1; });
  F(c, {}, 1.2, (ctx, cx, cy, t) => { for (let i = 0; i < 3; i++) { const a = t * 6 + i / 3 * TAU; ctx.globalAlpha = 1 - ease.in(clamp((t - 0.8) / 0.4)); const sx = tx - cx + Math.cos(a) * 12, sy = ty - cy - 14 + Math.sin(a) * 5; ctx.fillStyle = '#ffe060'; ctx.fillRect(Math.round(sx - 2), Math.round(sy), 5, 1); ctx.fillRect(Math.round(sx), Math.round(sy - 2), 1, 5); px(ctx, sx - 1, sy - 1, 3, '#fff4b0'); } ctx.globalAlpha = 1; });
  m.add(new c.K.Ring(m, { x: tx, y: ty, el: 'earth', r: r * 1.1, flat: 0.62, n: 2, thick: 3, dur: 0.45 })); m.add(new c.K.Flash(m, { x: tx, y: ty, ramp: WR, r: 14, dur: 0.16 })); m.add(new c.K.Rays(m, { x: tx, y: ty, ramp: WR, n: 12, r: 36, dur: 0.22 }));
  m.burst({ x: tx, y: ty, n: 16, speed: 110, up: 90, el: 'earth', shape: 'chunk', size: 2, life: 0.8 }); m.burst({ x: tx, y: ty, n: 8, speed: 40, el: 'physical', shape: 'smoke', size: 3, s1: 6, life: 0.6, glow: 0 });
};

// Vengeful Strike: three rage claw rips in succession from alternating angles; the last is a heavy finishing crescent.
cast.sin_wrath_03 = c => {
  const { m, a, p } = c, r = c.T(c.P.range), tilts = [-0.7, 0.7, 0.0], len = r * 1.7, ca = Math.cos(a), sa = Math.sin(a);
  tilts.forEach((tl, h) => m.later(h * 0.11, () => {
    const d = a + PI / 2 + tl, cdx = Math.cos(d), cdy = Math.sin(d), mx = p.x + ca * r * 0.65, my = p.y + sa * r * 0.65 - 2, dir = h & 1 ? -1 : 1;
    F(c, {}, 0.28, (ctx, cx, cy, t) => {
      const u = ease.out4(clamp(t / 0.09)), f = 1 - ease.in(clamp((t - 0.12) / 0.16));
      for (let j = -1; j <= 1; j++) { const ox = -sa * j * 6 - cdx * len / 2 * dir, oy = ca * j * 6 - cdy * len / 2 * dir, x0 = mx + ox - cx, y0 = my + oy - cy;
        for (let i = 0; i < 12; i++) { const s0 = i / 12, s1 = (i + 1) / 12; if (s0 > u) break; ctx.globalAlpha = f; const w = i < 2 || i > 9 ? 1 : 2; pline(ctx, x0 + cdx * len * dir * s0, y0 + cdy * len * dir * s0, x0 + cdx * len * dir * Math.min(s1, u), y0 + cdy * len * dir * Math.min(s1, u), w, col(WR, 0.55 + (i === 5 ? 0.4 : 0.15))); }
      } ctx.globalAlpha = 1;
    });
    m.burst({ x: mx, y: my, n: 6, a: a, spread: 2.2, speed: 70, el: 'blood', size: 2, life: 0.4 });
    if (h === 2) { m.add(new c.K.Crescent(m, { x: p.x, y: p.y - 2, angle: a, r: r + 4, arc: 2.6, thick: 9, ramp: WR, dur: 0.3, dir: 1 })); m.add(new c.K.Flash(m, { x: mx + ca * 10, y: my + sa * 10, ramp: FIRE, r: 7, dur: 0.14 })); }
  }));
};

// Blood Fury (20s): a blood-red flame cloaks the body, pulsing shock rings at the feet and an anger vein over the head.
cast.sin_wrath_04 = c => {
  const { m, p } = c, dur = c.P.dur || 20;
  m.add(new c.K.Ring(m, { x: p.x, y: p.y + 6, ramp: WR, r: 40, flat: 0.55, n: 2, thick: 3, dur: 0.5 })); m.add(new c.K.Pillar(m, { x: p.x, y: p.y + 6, ramp: WR, h: 70, w: 7, dur: 0.45 }));
  F(c, {}, dur, (ctx, cx, cy, t) => {
    const x = p.x - cx, y = p.y - cy, fade = clamp((dur - t) * 2), ph = (t % 1.6) / 1.6;
    ctx.globalAlpha = fade * (1 - ph); pring(ctx, x, y + 6, 12 + 20 * ph, col(WR, 0.9), 1.2, 2, (12 + 20 * ph) * 0.5); ctx.globalAlpha = fade * 0.55; pell(ctx, x, y + 6, 14, 6, col(WR, 0.4), 1); ctx.globalAlpha = fade * 0.35; pell(ctx, x, y - 4, 11, 17, col(WR, 0.45), 2);
    const v = (t % 3) / 3; if (v < 0.25 || t < 0.6) { ctx.globalAlpha = fade * (1 - v * 3); anger(ctx, x + 9, y - 22, 3 + (v < 0.06 ? 1 : 0), col(WR, 0.5), col(WR, 0.95)); } ctx.globalAlpha = 1;
  });
  m.add(new c.K.Emitter(m, { x: p.x, y: p.y, el: 'fire', ramp: WR, dur, rate: 24, fadeout: 0, spawn: (mm) => mm.emit({ x: p.x + (mm.R() - .5) * 14, y: p.y + 6 - mm.R() * 8, vx: (mm.R() - .5) * 10, vy: -26 - mm.R() * 22, life: 0.7, s0: 3, s1: 0, ramp: WR, shape: 'ember', glow: 0.6, drag: 0.5 }) }));
};

// Inferno Roar: a ring of fire pillars erupts at the radius while sound-wave rings expand; embers keep burning for the status time.
cast.sin_wrath_05 = c => {
  const { m, p, R } = c, r = c.T(c.P.radius), dur = c.P.status?.dur || 2;
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + 0.2; m.later(i * 0.025, () => m.add(new c.K.Pillar(m, { x: p.x + Math.cos(a) * r * 0.9, y: p.y + 4 + Math.sin(a) * r * 0.9 * 0.62, el: 'fire', h: 42 + R() * 14, w: 5, dur: 0.65 }))); }
  m.add(new c.K.Ring(m, { x: p.x, y: p.y - 4, el: 'fire', r, n: 3, dash: 3, thick: 3, dur: 0.55 })); m.add(new c.K.Blast(m, { x: p.x, y: p.y - 2, el: 'fire', r: r * 0.55, dur: 0.45, seed: c.seed })); m.add(new c.K.Flash(m, { x: p.x, y: p.y - 6, el: 'fire', r: 11, dur: 0.15 }));
  F(c, {}, 0.5, (ctx, cx, cy, t) => { const x = p.x - cx, y = p.y - 6 - cy; for (let i = 0; i < 3; i++) { const u = clamp((t - i * 0.08) / 0.4); if (u <= 0 || u >= 1) continue; ctx.globalAlpha = 1 - u; const rr = 8 + (r - 6) * ease.out(u); for (const s of [0, PI]) pring(ctx, x, y, rr, col(FIRE, 0.95), 1.1, 2, rr, s - 0.55, s + 0.55); } ctx.globalAlpha = 1; });
  m.add(new c.K.Emitter(m, { x: p.x, y: p.y, el: 'fire', dur, rate: 12, spawn: (mm) => { const a = mm.R() * TAU, d = mm.R() * r * 0.9; mm.emit({ x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d * 0.6, vy: -22 - mm.R() * 18, life: 0.6, s0: 2, ramp: FIRE, shape: 'ember', glow: 0.5, drag: 0.5 }); } }));
};

// Retaliation (10s): a ring of burning thorns orbits the player, bristling outward.
cast.sin_wrath_06 = c => {
  const { m, p } = c, dur = c.P.dur || 10;
  m.add(new c.K.Flash(m, { x: p.x, y: p.y - 6, el: 'fire', r: 10, dur: 0.18 })); m.add(new c.K.Ring(m, { x: p.x, y: p.y + 2, el: 'fire', r: 26, flat: 0.8, dur: 0.4 }));
  F(c, {}, dur, (ctx, cx, cy, t) => {
    const x = p.x - cx, y = p.y - 6 - cy, fade = clamp((dur - t) * 2) * clamp(t * 6), n = 7, spin = t * 1.6;
    ctx.globalAlpha = fade * 0.5; pring(ctx, x, y, 17, col(WR, 0.7), 1.3, 1, 15, 0, TAU, 3);
    for (let i = 0; i < n; i++) { const a = spin + i / n * TAU, ca = Math.cos(a), sa = Math.sin(a), fl = 0.85 + 0.15 * Math.sin(t * 20 + i * 2), bx = x + ca * 17, by = y + sa * 15; ctx.globalAlpha = fade;
      tooth(ctx, bx, by, ca, sa * 0.9, Math.round(10 * fl), 6, col(WR, 0.45)); tooth(ctx, bx, by, ca, sa * 0.9, Math.round(7 * fl), 3, col(FIRE, 0.75)); px(ctx, bx + ca * 9 * fl, by + sa * 8 * fl, 1, col(FIRE, 0.99)); } ctx.globalAlpha = 1;
  });
};

// Tear Asunder: a rending lance; claw tears split open at the tip and each pierced foe along the line gets an X-shaped rip.
cast.sin_wrath_07 = c => {
  const { m, a, ox, oy, R } = c, L = c.T(c.P.range) + 4, ca = Math.cos(a), sa = Math.sin(a), tx = ox + ca * L, ty = oy + sa * L, n = c.P.pierce || 3;
  m.add(new c.K.Lance(m, { x: ox, y: oy, angle: a, len: L, w: 6, ramp: WR, dur: 0.24 }));
  const tears = [-0.55, 0, 0.55].map(d => mkCrack(R, a + d, 24, 0.7, 1));
  F(c, {}, 0.5, (ctx, cx, cy, t) => { const f = 1 - ease.in(clamp((t - 0.25) / 0.25)); ctx.globalAlpha = f; if (t > 0.08) for (const q of tears) drawCrack(ctx, tx - cx, ty - cy, q, ease.out4(clamp((t - 0.08) / 0.15)), col(WR, 0.1), col(WR, 0.95), 1, 1);
    for (let i = 0; i < n; i++) { const u = (i + 1) / (n + 0.5), s = clamp((t - 0.04 - i * 0.05) / 0.2); if (s <= 0 || s >= 1) continue; const x = ox + ca * L * u - cx, y = oy + sa * L * u - cy, z = 3 + s * 4; ctx.globalAlpha = 1 - s; pline(ctx, x - z, y - z, x + z, y + z, 2, col(WR, 0.9)); pline(ctx, x - z, y + z, x + z, y - z, 2, col(WR, 0.9)); pline(ctx, x - z + 1, y - z, x + z - 1, y + z, 1, '#ffffff'); } ctx.globalAlpha = 1; });
  for (let i = 0; i < n; i++) m.later(0.04 + i * 0.05, () => m.burst({ x: ox + ca * L * (i + 1) / (n + 0.5), y: oy + sa * L * (i + 1) / (n + 0.5), n: 7, a, spread: 2.6, speed: 90, el: 'blood', size: 2, life: 0.45 }));
};

// Berserker Rush: a blazing bull charge, flame head with horn chevrons, scorched embers dropped along the path.
cast.sin_wrath_08 = c => {
  const { m, a, ox, oy } = c, L = c.T(c.P.dist), ca = Math.cos(a), sa = Math.sin(a);
  F(c, {}, 0.5, (ctx, cx, cy, t) => {
    const u = ease.out(clamp(t / 0.24)), f = 1 - ease.in(clamp((t - 0.28) / 0.22));
    for (let i = 0; i < 28; i++) { const s = u * (1 - i / 28), x = ox + ca * L * s - cx, y = oy + 4 + sa * L * s - cy - Math.sin(i * 1.3 + t * 40) * 2, r0 = Math.round((8 - i * 0.26) * f); if (r0 < 1) continue; ctx.globalAlpha = f * (1 - i / 34); pdisc(ctx, x, y, r0, col(WR, 0.3 + i / 70)); if (r0 > 2) pdisc(ctx, x, y, r0 - 2, col(FIRE, 0.55 + 0.1 * (i % 3))); }
    const hx = ox + ca * L * u - cx, hy = oy + 4 + sa * L * u - cy; ctx.globalAlpha = f; pdisc(ctx, hx, hy, 6, col(FIRE, 0.99));
    for (const s of [-1, 1]) { const aa = a + s * 0.9; pline(ctx, hx + ca * 4, hy + sa * 4, hx + Math.cos(aa) * 13, hy + Math.sin(aa) * 13, 2, col(WR, 0.7)); }
    for (let i = 0; i < 2; i++) { const q = 12 + i * 6 + u * 4; pline(ctx, hx + ca * q - sa * 6, hy + sa * q + ca * 6, hx + ca * (q + 5) , hy + sa * (q + 5), 1, col(FIRE, 0.9)); pline(ctx, hx + ca * q + sa * 6, hy + sa * q - ca * 6, hx + ca * (q + 5), hy + sa * (q + 5), 1, col(FIRE, 0.9)); } ctx.globalAlpha = 1;
  });
  for (let i = 0; i < 8; i++) m.later(i * 0.03, () => m.burst({ x: ox + ca * L * ease.out(i * 0.03 / 0.24), y: oy + 8 + sa * L * ease.out(i * 0.03 / 0.24), n: 3, up: 30, speed: 20, el: 'fire', size: 2, life: 0.7 }));
  m.later(0.24, () => { const x = ox + ca * L, y = oy + 6 + sa * L; m.add(new c.K.Flash(m, { x, y, el: 'fire', r: 9, dur: 0.16 })); m.add(new c.K.Ring(m, { x, y, ramp: WR, r: 26, flat: 0.7, dur: 0.3 })); m.burst({ x, y, n: 12, a, spread: 2.4, speed: 110, ramp: WR, shape: 'spark', life: 0.35 }); });
};

// Final Fury (telegraph): the whole radius cracks open with glowing lava veins and a pulsing blood circle.
cast.sin_wrath_10 = c => {
  const { tx, ty, R } = c, r = c.T(c.P.radius), cr = Array.from({ length: 14 }, (_, i) => mkCrack(R, i / 14 * TAU + R() * 0.3, r * (0.55 + R() * 0.5), 0.8, 3));
  F(c, { layer: 'back' }, 0.75, (ctx, cx, cy, t, k) => {
    const x = tx - cx, y = ty - cy, e = ease.out4(clamp(t / 0.3)); ctx.globalAlpha = 0.3 + 0.2 * Math.sin(t * 24); pell(ctx, x, y, r * e, r * 0.62 * e, col(WR, 0.2), 2); ctx.globalAlpha = 1;
    pring(ctx, x, y, r * e, col(WR, 0.85), 1.3, 2, r * 0.62 * e); pring(ctx, x, y, r * e * 0.6, col(FIRE, 0.6), 1.5, 1, r * 0.62 * e * 0.6, 0, TAU, 2);
    for (const q of cr) drawCrack(ctx, x, y, q, ease.out(clamp(t / 0.35)), col(WR, 0.05), col(FIRE, 0.55 + 0.4 * Math.sin(t * 30)), 0.62, 1);
    anger(ctx, x, y, 8 + 3 * Math.sin(t * 20), col(WR, 0.5), col(WR, 0.95));
  });
};
// Final Fury (impact): a meteor of rage slams down; fire pillars ring the edge and a huge blast scorches the field.
ground.sin_wrath_10 = c => {
  const { m, tx, ty, R } = c, r = c.T(c.P.radius);
  m.add(new c.K.Fall(m, { x: tx, y: ty, fx: 40, fy: -200, fall: 0.32, dur: 0.34, size: 9, el: 'fire', seed: c.seed, onLand: () => {
    m.add(new c.K.Blast(m, { x: tx, y: ty - 6, el: 'fire', r: r * 0.7, dur: 0.8, rise: 10, lobes: 12, seed: c.seed })); m.add(new c.K.Flash(m, { x: tx, y: ty - 4, el: 'fire', r: 30, dur: 0.3 }));
    m.add(new c.K.Ring(m, { x: tx, y: ty, ramp: WR, r, flat: 0.62, n: 3, thick: 4, dur: 0.7 })); m.add(new c.K.Rays(m, { x: tx, y: ty - 6, el: 'fire', n: 18, r: 60, dur: 0.3 }));
    for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; m.later(i * 0.02, () => m.add(new c.K.Pillar(m, { x: tx + Math.cos(a) * r * 0.75, y: ty + Math.sin(a) * r * 0.75 * 0.62, el: 'fire', h: 50 + R() * 30, w: 6, dur: 0.7 }))); }
    m.burst({ x: tx, y: ty, n: 30, speed: 150, up: 80, ramp: WR, shape: 'chunk', size: 2, life: 0.9, g: 200 }); m.burst({ x: tx, y: ty, n: 20, speed: 90, el: 'fire', life: 0.9, size: 2 });
    m.add(new c.K.Emitter(m, { x: tx, y: ty, el: 'fire', dur: 1.4, rate: 18, spawn: (mm) => { const a = mm.R() * TAU, d = Math.sqrt(mm.R()) * r; mm.emit({ x: tx + Math.cos(a) * d, y: ty + Math.sin(a) * d * 0.62, vy: -26 - mm.R() * 22, life: 0.7, s0: 2, ramp: WR, shape: 'ember', glow: 0.5, drag: 0.5 }); } }));
  } }));
};

/* ================================= SLOTH ================================= */
const MIST = SL;
const smokeSL = { ramp: SL, shape: 'smoke', glow: 0 };

// Languor: a slow, heavy ring of sleepy mist swells outward while drowsy Z's drift up.
cast.sin_sloth_01 = c => {
  const { m, p, R } = c, r = c.T(c.P.radius);
  F(c, { layer: 'back' }, 1.1, (ctx, cx, cy, t, k) => {
    const x = p.x - cx, y = p.y + 4 - cy, e = ease.io(clamp(t / 0.9)), f = 1 - ease.in(clamp((t - 0.6) / 0.5));
    ctx.globalAlpha = f * 0.55; pell(ctx, x, y, r * e, r * 0.62 * e, col(SL, 0.3), 1); ctx.globalAlpha = f; pring(ctx, x, y, r * e, col(SL, 0.95), 1.1, 2, r * 0.62 * e); pring(ctx, x, y, r * e * 0.8, col(SL, 0.7), 1.4, 2, r * e * 0.8 * 0.62, 0, TAU, 2); pring(ctx, x, y, r * e * 0.6, col(SL, 0.45), 1.6, 1, r * e * 0.6 * 0.62); ctx.globalAlpha = 1;
  });
  F(c, {}, 1.4, (ctx, cx, cy, t) => { for (let i = 0; i < 3; i++) { const u = clamp((t - 0.15 - i * 0.28) / 0.9); if (u <= 0 || u >= 1) continue; ctx.globalAlpha = Math.sin(u * PI); zed(ctx, p.x - cx + (i - 1) * 14 + Math.sin(u * 5 + i) * 4, p.y - cy - 14 - u * 30, 5 + i * 2, col(SL, 0.99)); } ctx.globalAlpha = 1; });
  for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; m.later(0.1 + i * 0.05, () => m.burst({ x: p.x + Math.cos(a) * r * 0.7, y: p.y + 4 + Math.sin(a) * r * 0.45, n: 1, speed: 12, up: 14, ...smokeSL, size: 3, s1: 6, life: 1.2 })); }
};

// Time Drag (telegraph): a ground clock whose hands whirl fast and wind down to a crawl.
cast.sin_sloth_02 = c => {
  const { tx, ty } = c, r = c.T(c.P.radius);
  F(c, { layer: 'back' }, 0.58, (ctx, cx, cy, t, k) => { const e = ease.out4(clamp(t / 0.2)), spin = 14 * ease.out(k); ctx.globalAlpha = 0.7; pell(ctx, tx - cx, ty - cy, r * e, r * e * 0.62, col(MIST, 0.15), 1); ctx.globalAlpha = 1; clock(ctx, tx - cx, ty - cy, r * e, 0.62, spin, spin / 12, col(MIST, 0.9), col(MIST, 0.99)); pring(ctx, tx - cx, ty - cy, r * e + 2, col(MIST, 0.6), 1.2, 1, (r * e + 2) * 0.62); });
};
// Time Drag (impact): the hands freeze, shock rings contract inward like time pulled tight, gear shards scatter.
ground.sin_sloth_02 = c => {
  const { m, tx, ty } = c, r = c.T(c.P.radius);
  F(c, { layer: 'front' }, 0.9, (ctx, cx, cy, t) => { const x = tx - cx, y = ty - cy, f = 1 - ease.in(clamp((t - 0.5) / 0.4)); ctx.globalAlpha = f; clock(ctx, x, y, r * (0.9 - 0.3 * ease.out(t / 0.6)), 0.62, 14, 14 / 12, col(MIST, 0.75), col(MIST, 0.99));
    for (let i = 0; i < 3; i++) { const u = clamp((t - i * 0.1) / 0.5); if (u <= 0 || u >= 1) continue; ctx.globalAlpha = Math.sin(u * PI); const rr = r * (1.4 - 1.2 * ease.in(u)); pring(ctx, x, y, rr, col(MIST, 0.9), 1.2, 1, rr * 0.62, 0, TAU, 2); } ctx.globalAlpha = 1; });
  m.add(new c.K.Flash(m, { x: tx, y: ty, ramp: MIST, r: 12, dur: 0.18 })); m.burst({ x: tx, y: ty, n: 12, speed: 80, up: 50, ramp: IRON, shape: 'chunk', size: 2, life: 0.7, g: 160 }); m.burst({ x: tx, y: ty, n: 8, speed: 30, el: 'arcane', shape: 'star', life: 0.9 });
};

// Drowsy Mist (telegraph): fog is pulled in from the edge of the circle toward its centre.
cast.sin_sloth_03 = c => {
  const { m, tx, ty } = c, r = c.T(c.P.radius);
  m.add(new c.K.Emitter(m, { x: tx, y: ty, el: 'poison', dur: 0.7, rate: 30, fadeout: 0, spawn: (mm) => { const a = mm.R() * TAU; mm.emit({ x: tx + Math.cos(a) * r, y: ty + Math.sin(a) * r * 0.62, vx: -Math.cos(a) * r * 1.3, vy: -Math.sin(a) * r * 0.8, life: 0.7, s0: 3, s1: 5, ramp: ['#1a2a30', '#3a5a6a', '#6a88a8', '#a8b8e0', '#e0e4ff'], shape: 'smoke', glow: 0, drag: 0.3, layer: 'back' }); } }));
  F(c, { layer: 'back' }, 0.72, (ctx, cx, cy, t) => { ctx.globalAlpha = 0.5; pring(ctx, tx - cx, ty - cy, r * (1 - 0.1 * t), col(MIST, 0.6), 1.4, 1, r * 0.62, 0, TAU, 3); ctx.globalAlpha = 1; });
};
// Drowsy Mist (impact): a thick lavender fog bank settles and lingers; sleepy bubbles and Z's float in it.
ground.sin_sloth_03 = c => {
  const { m, tx, ty, R } = c, r = c.T(c.P.radius), dur = 3.6, fog = ['#18283a', '#3a5878', '#7088b8', '#a8b4e4', '#e0e4ff'];
  m.add(new c.K.Blast(m, { x: tx, y: ty - 4, ramp: fog, r: r * 0.95, dur: 0.9, lobes: 12, hot: 0.7, seed: c.seed }));
  m.add(new c.K.Emitter(m, { x: tx, y: ty, el: 'poison', dur, rate: 11, spawn: (mm) => { const a = mm.R() * TAU, d = Math.sqrt(mm.R()) * r * 0.9; mm.emit({ x: tx + Math.cos(a) * d, y: ty + Math.sin(a) * d * 0.62, vx: (mm.R() - .5) * 8, vy: -8 - mm.R() * 8, life: 1.6, s0: 4, s1: 7, ramp: fog, shape: 'smoke', glow: 0, drag: 0.3 }); } }));
  const zs = Array.from({ length: 4 }, (_, i) => ({ a: R() * TAU, d: R() * r * 0.7, ph: i * 0.9 }));
  F(c, {}, dur, (ctx, cx, cy, t) => { const fade = clamp((dur - t) * 2); for (const q of zs) { const u = ((t + q.ph) % 3.4) / 3.4, x = tx - cx + Math.cos(q.a) * q.d + Math.sin(u * 6) * 3, y = ty - cy + Math.sin(q.a) * q.d * 0.62 - u * 22; ctx.globalAlpha = Math.sin(u * PI) * fade; pring(ctx, x, y, 3, col(fog, 0.8), 1, 1); zed(ctx, x - 1, y - 1, 2, col(fog, 0.99)); } ctx.globalAlpha = 1; });
  m.burst({ x: tx, y: ty, n: 8, speed: 20, up: 20, ramp: fog, shape: 'bubble', life: 1.4, size: 2, glow: 0.3 });
};

// Idle Shield (14s): a heavy stone-shell dome with brick lines sits over the sleeper; mist pools at the feet and Z's rise.
cast.sin_sloth_04 = c => {
  const { m, p } = c, dur = c.P.dur || 14;
  m.add(new c.K.Ring(m, { x: p.x, y: p.y + 6, ramp: IRON, r: 26, flat: 0.5, n: 2, dur: 0.6 }));
  F(c, {}, dur, (ctx, cx, cy, t) => {
    const x = p.x - cx, y = p.y - 8 - cy, fade = clamp((dur - t) * 2), e = ease.out(clamp(t / 0.4)), r = 16 * e;
    ctx.globalAlpha = fade * 0.3; pell(ctx, x, y + 6, r * 1.3, r * 0.5, col(SL, 0.3), 1); ctx.globalAlpha = fade * 0.22; pell(ctx, x, y, r, r * 1.15, col(IRON, 0.5), 1); ctx.globalAlpha = fade * 0.85;
    pring(ctx, x, y, r, col(IRON, 0.7), 1.1, 1, r * 1.15); for (const s of [-0.5, 0, 0.5]) { const hw = r * Math.sqrt(1 - s * s); pline(ctx, x - hw, y + s * r * 1.15, x + hw, y + s * r * 1.15, 1, col(IRON, 0.45)); }
    for (let i = -2; i <= 2; i++) pline(ctx, x + i * r * 0.4, y - r * 0.9 * Math.sqrt(Math.max(0, 1 - (i * 0.4) ** 2)), x + i * r * 0.4 * 1.05, y + r * 0.9, 1, col(IRON, 0.35));
    const u = (t % 3) / 3; ctx.globalAlpha = Math.sin(u * PI) * fade; zed(ctx, x + 6 + Math.sin(u * 5) * 2, y - 20 - u * 14, 6, col(SL, 0.99)); const u2 = ((t + 1.5) % 3) / 3; ctx.globalAlpha = Math.sin(u2 * PI) * fade; zed(ctx, x - 8 + Math.sin(u2 * 5) * 2, y - 18 - u2 * 12, 3, col(SL, 0.9)); ctx.globalAlpha = 1;
  });
};

// Lazy Strike: two heavy, slow-motion crescents dragging ghost afterimages behind them, ending in a drooping mist drip.
cast.sin_sloth_05 = c => {
  const { m, a, p } = c, r = c.T(c.P.range), arc = c.P.arc * PI / 180;
  [0, 0.24].forEach((d, h) => m.later(d, () => F(c, {}, 0.5, (ctx, cx, cy, t, k) => {
    const dir = h ? -1 : 1, f = 1 - ease.in(clamp((t - 0.3) / 0.2)), head = ease.io(clamp(t / 0.3)), x = p.x - cx, y = p.y - 2 - cy;
    for (let g = 3; g >= 0; g--) { const lag = g * 0.16, hd = Math.max(0, head - lag), al = f * (g ? 0.55 / g : 1);
      ctx.globalAlpha = al; const steps = Math.round(arc * r / 1.2); for (let i = 0; i <= steps; i++) { const u = i / steps; if (u > hd) break; const aa = a - dir * arc / 2 + dir * arc * u, w = Math.max(1, Math.round(10 * Math.sin(PI * (0.1 + 0.8 * u)) * (g ? 0.7 : 1) * (1 - (hd - u) * 0.6)));
        for (let j = 0; j < w; j++) { const rr = r + j - w / 2; ctx.fillStyle = col(SL, g ? 0.6 : 0.4 + 0.59 * (j / w)); ctx.fillRect(Math.round(x + Math.cos(aa) * rr), Math.round(y + Math.sin(aa) * rr), 1, 1); } } }
    ctx.globalAlpha = 1;
  })));
  [0.2, 0.44].forEach((d, h) => m.later(d, () => { const aa = a + (h ? -1 : 1) * arc * 0.5, x = p.x + Math.cos(aa) * r, y = p.y + Math.sin(aa) * r; m.burst({ x, y, n: 5, speed: 14, up: -10, ...smokeSL, size: 3, s1: 5, life: 0.9, g: 30 }); m.burst({ x, y, n: 3, speed: 10, ramp: SL, shape: 'px', g: 120, life: 0.7, size: 2 }); }));
  m.later(0.55, () => F(c, {}, 0.9, (ctx, cx, cy, t) => { const u = t / 0.9; ctx.globalAlpha = Math.sin(u * PI); zed(ctx, p.x + Math.cos(a) * r * 0.7 - cx, p.y + Math.sin(a) * r * 0.7 - 10 - cy - u * 14, 3, col(SL, 0.95)); ctx.globalAlpha = 1; }));
};

// Sluggish Chains (telegraph): glowing anchor points appear around the circle with short chains swaying from them.
cast.sin_sloth_06 = c => {
  const { tx, ty } = c, r = c.T(c.P.radius), n = 6;
  F(c, { layer: 'back' }, 0.58, (ctx, cx, cy, t, k) => { const x = tx - cx, y = ty - cy, e = ease.out4(clamp(t / 0.25));
    pring(ctx, x, y, r * e, col(IRON, 0.7), 1.3, 1, r * e * 0.62, 0, TAU, 2); pell(ctx, x, y, r * e, r * e * 0.62, col(SL, 0.2), 2);
    for (let i = 0; i < n; i++) { const a = i / n * TAU + 0.3, ax = x + Math.cos(a) * r * e, ay = y + Math.sin(a) * r * 0.62 * e; pdisc(ctx, ax, ay, 2, col(IRON, 0.8 + 0.2 * Math.sin(t * 20 + i))); chain(ctx, ax, ay, ax + (x - ax) * 0.2, ay - 6 - 3 * Math.sin(t * 8 + i), ax + (x - ax) * 0.3, ay + (y - ay) * 0.3, 4, e, col(IRON, 0.7), col(IRON, 0.99)); } });
};
// Sluggish Chains (impact): chains whip up from the edge, arc over and converge on the centre, then tighten and lock.
ground.sin_sloth_06 = c => {
  const { m, tx, ty } = c, r = c.T(c.P.radius), n = 6;
  F(c, {}, 1.7, (ctx, cx, cy, t) => { const x = tx - cx, y = ty - cy, grow = ease.out(clamp(t / 0.3)), tight = ease.in(clamp((t - 0.35) / 0.4)), f = 1 - ease.in(clamp((t - 1.2) / 0.5));
    ctx.globalAlpha = f; for (let i = 0; i < n; i++) { const a = i / n * TAU + 0.3, rr = r * (1 - 0.8 * tight), ax = x + Math.cos(a) * rr, ay = y + Math.sin(a) * rr * 0.62; chain(ctx, ax, ay, (ax + x) / 2, (ay + y) / 2 - 22 * (1 - tight), x, y - 3, 10, grow, col(IRON, 0.6), col(IRON, 0.99)); pdisc(ctx, ax, ay, 2, col(IRON, 0.9)); }
    if (t > 0.6) { const s = ease.out4(clamp((t - 0.6) / 0.15)); pring(ctx, x, y - 3, 6 * s, col(IRON, 0.9), 1, 2, 5 * s); px(ctx, x - 1, y - 6, 3, col(SL, 0.99)); } ctx.globalAlpha = 1; });
  m.add(new c.K.Flash(m, { x: tx, y: ty, ramp: IRON, r: 10, dur: 0.16 })); m.add(new c.K.Ring(m, { x: tx, y: ty, ramp: IRON, r, flat: 0.62, n: 2, thick: 3, dur: 0.5 })); m.add(new c.K.Spikes(m, { x: tx, y: ty, el: 'earth', mode: 'ring', n: 8, r: r * 0.95, h: 10, dur: 0.6, seed: c.seed }));
  m.burst({ x: tx, y: ty, n: 12, speed: 70, up: 60, ramp: IRON, shape: 'chunk', size: 2, life: 0.6, g: 200 }); m.later(0.6, () => m.burst({ x: tx, y: ty - 4, n: 6, speed: 16, ...smokeSL, size: 3, s1: 5, life: 0.9 }));
};

// Efficient Rest: a crescent moon rises over the player, Z's float up and soft healing stars settle down onto a pillow ring.
cast.sin_sloth_07 = c => {
  const { m, p, R } = c, stars = Array.from({ length: 8 }, () => ({ x: (R() - .5) * 34, d: R() * 0.5, ph: R() * 6 }));
  F(c, {}, 1.9, (ctx, cx, cy, t) => { const x = p.x - cx, y = p.y - cy, e = ease.out(clamp(t / 0.5)), f = 1 - ease.in(clamp((t - 1.4) / 0.5));
    ctx.globalAlpha = f * 0.45 * e; pell(ctx, x, y + 6, 18, 8, col(SL, 0.5), 1); ctx.globalAlpha = f * 0.8; pring(ctx, x, y + 6, 18 * e, col(SL, 0.9), 1.2, 1, 8 * e);
    ctx.globalAlpha = f * e; moon(ctx, x, y - 30 - e * 4, 8, col(SL, 0.97)); moon(ctx, x, y - 30 - e * 4, 8, col(SL, 0.7), 0.4);
    for (const s of stars) { const u = clamp((t - s.d) / 1.1); if (u <= 0 || u >= 1) continue; ctx.globalAlpha = Math.sin(u * PI) * f; const sx = x + s.x, sy = y - 26 + u * 32; ctx.fillStyle = col(SL, 0.99); ctx.fillRect(Math.round(sx - 1), Math.round(sy), 3, 1); ctx.fillRect(Math.round(sx), Math.round(sy - 1), 1, 3); }
    for (let i = 0; i < 2; i++) { const u = clamp((t - 0.3 - i * 0.5) / 1.0); if (u <= 0 || u >= 1) continue; ctx.globalAlpha = Math.sin(u * PI) * f; zed(ctx, x + 10 + i * 4 + Math.sin(u * 5) * 3, y - 14 - u * 20, 6 - i * 2, col(SL, 0.99)); } ctx.globalAlpha = 1; });
  m.later(0.6, () => m.burst({ x: p.x, y: p.y - 4, n: 10, speed: 24, up: 30, rx: 12, el: 'arcane', shape: 'plus', life: 1, size: 1, g: -10 }));
};

// Dreamwalk: the body dissolves into a row of fading dream-silhouettes along the dash line, dropping Z's and stars; a ripple marks the wake.
cast.sin_sloth_08 = c => {
  const { m, a, ox, oy } = c, L = c.T(c.P.dist), ca = Math.cos(a), sa = Math.sin(a), n = 8;
  F(c, {}, 0.9, (ctx, cx, cy, t) => { for (let i = 0; i < n; i++) { const s0 = i * 0.035, u = clamp((t - s0) / 0.5); if (u <= 0 || u >= 1) continue; const pos = i / (n - 1), x = ox + ca * L * pos - cx, y = oy + 2 + sa * L * pos - cy, al = (1 - u) * 0.65;
    ctx.globalAlpha = Math.min(1, al * 1.3); pell(ctx, x, y + 3, 7, 12, col(SL, 0.5), 0); pdisc(ctx, x, y - 10, 5, col(SL, 0.7)); ctx.globalAlpha = Math.min(1, al * 1.5); pring(ctx, x, y + 3, 8, col(SL, 0.99), 1.2, 1, 13);
    if (i % 3 === 1) { ctx.globalAlpha = (1 - u); zed(ctx, x + 4, y - 14 - u * 10, 3, col(SL, 0.99)); } } ctx.globalAlpha = 1; });
  m.add(new c.K.Streak(m, { x: ox, y: oy + 2, angle: a, len: L, ramp: SL, dur: 0.4 }));
  for (let i = 0; i < 6; i++) m.later(i * 0.04, () => m.burst({ x: ox + ca * L * i / 5, y: oy + sa * L * i / 5, n: 2, speed: 14, up: 14, el: 'arcane', shape: 'star', life: 0.8, size: 1 }));
  m.later(0.2, () => { m.add(new c.K.Ring(m, { x: ox + ca * L, y: oy + 6 + sa * L, ramp: SL, r: 24, flat: 0.6, n: 2, dur: 0.5 })); m.add(new c.K.Flash(m, { x: ox + ca * L, y: oy + sa * L, ramp: SL, r: 8, dur: 0.2 })); });
};

// Eternal Slumber (telegraph): a gigantic eye opens across the whole radius, lid rising, as mist gathers.
cast.sin_sloth_10 = c => {
  const { tx, ty } = c, r = c.T(c.P.radius);
  F(c, { layer: 'back' }, 0.7, (ctx, cx, cy, t) => { eye(ctx, tx - cx, ty - cy, r, ease.out(clamp(t / 0.55)), 1); });
};
// Eternal Slumber (impact): the eyelid slams shut; shock rings, a mist billow and giant Z's rise from the sealed lid.
ground.sin_sloth_10 = c => {
  const { m, tx, ty } = c, r = c.T(c.P.radius), fog = ['#10102c', '#2a2a70', '#5a58b8', '#9a98e8', '#e4e4ff'];
  F(c, { layer: 'back' }, 1.8, (ctx, cx, cy, t) => { const open = 1 - ease.in(clamp(t / 0.24)), f = 1 - ease.in(clamp((t - 1.2) / 0.6)); ctx.globalAlpha = f; eye(ctx, tx - cx, ty - cy, r, open, f); ctx.globalAlpha = 1; });
  F(c, {}, 2.2, (ctx, cx, cy, t) => { for (let i = 0; i < 3; i++) { const u = clamp((t - 0.3 - i * 0.35) / 1.3); if (u <= 0 || u >= 1) continue; ctx.globalAlpha = Math.sin(u * PI); zed(ctx, tx - cx + (i - 1) * 26 + Math.sin(u * 4 + i) * 6, ty - cy - 10 - u * 50, 9 - i * 2, col(SL, 0.99)); } ctx.globalAlpha = 1; });
  m.later(0.22, () => { m.add(new c.K.Flash(m, { x: tx, y: ty, ramp: SL, r: 24, dur: 0.3 })); m.add(new c.K.Ring(m, { x: tx, y: ty, ramp: SL, r, flat: 0.62, n: 3, thick: 4, dur: 0.9 })); m.add(new c.K.Blast(m, { x: tx, y: ty - 4, ramp: fog, r: r * 0.7, dur: 1.1, lobes: 14, hot: 0.8, seed: c.seed }));
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; m.burst({ x: tx + Math.cos(a) * r * 0.8, y: ty + Math.sin(a) * r * 0.5, n: 1, speed: 14, up: 20, ramp: fog, shape: 'smoke', glow: 0, size: 4, s1: 7, life: 1.4 }); } m.burst({ x: tx, y: ty, n: 14, speed: 30, up: 50, el: 'arcane', shape: 'star', life: 1.2 }); });
};
function eye(ctx, x, y, r, open, a) {
  const ry = r * 0.45; ctx.globalAlpha = a * 0.9;
  for (let i = -r; i <= r; i++) { const u = i / r, h = ry * Math.pow(Math.max(0, 1 - u * u), 0.8), top = h * open;
    ctx.fillStyle = col(SL, 0.08); ctx.fillRect(Math.round(x + i), Math.round(y - top), 1, Math.round(top + h * 0.8) + 1);
    ctx.fillStyle = col(SL, 0.9); ctx.fillRect(Math.round(x + i), Math.round(y - top - 1), 1, 2); ctx.fillRect(Math.round(x + i), Math.round(y + h * 0.8), 1, 1); }
  if (open > 0.15) { const ir = r * 0.26; ctx.globalAlpha = a; pdisc(ctx, x, y, Math.round(ir * Math.min(1, open * 1.2)), col(SL, 0.5), 0.7); pdisc(ctx, x, y, Math.round(ir * 0.7 * Math.min(1, open * 1.2)), col(SL, 0.25)); pdisc(ctx, x, y, Math.round(ir * 0.32), '#05051a'); px(ctx, x - ir * 0.35, y - ir * 0.4, 2, col(SL, 0.99)); }
  ctx.globalAlpha = a; for (let i = -4; i <= 4; i++) { const u = i / 4.6, lx = x + u * r * 0.95, ly = y - ry * Math.pow(Math.max(0, 1 - u * u), 0.8) * open; pline(ctx, lx, ly, lx + u * 5, ly - 5 - (open < 0.2 ? -3 : 0), 1, col(SL, 0.85)); }
  ctx.globalAlpha = 1;
}
