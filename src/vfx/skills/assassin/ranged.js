// Assassin projectiles (muzzle in cast, head/trail/impact in proj) and ground-targeted skills (telegraph in cast, detonation in ground).
import { fx, at, later, lens, arcBand, dagger, figure, skull, PAL, TAU, clamp, ease, ramp, px, pline, pdisc, pring, col, lerp } from './lib.js';

const RP = e => ramp(e);
/** lobbed object arc from player to target during `dur` seconds: draw(ctx,x,y,k) draws the object */
function lob(m, c, dur, h, drawObj) {
  const sx = c.ox, sy = c.oy, tx = c.tx, ty = c.ty;
  fx(m, { x: sx, y: sy, dur, draw: (ctx, X, Y, k) => { const x = X + (tx - sx) * k, y = Y + (ty - sy) * k - Math.sin(k * Math.PI) * h; drawObj(ctx, x, y, k); } });
}
/** pulsing dashed telegraph ring of real radius */
function tele(m, c, r, dur, rp, extra) {
  fx(m, { x: c.tx, y: c.ty, dur: dur + 0.12, draw: (ctx, X, Y, k, t) => { const f = clamp(t / dur), a = 0.5 + 0.4 * Math.sin(t * 20); ctx.globalAlpha = Math.min(1, a + 0.25) * (1 - ease.in(clamp((k - 0.85) / 0.15))); pring(ctx, X, Y, r, col(rp, 0.9), 1.6, 2, r * 0.75, t * 2, t * 2 + TAU, 2); ctx.globalAlpha *= 0.4; pdisc(ctx, X, Y, Math.round(r * f), col(rp, 0.35), 0.12); ctx.globalAlpha = 0.9; pring(ctx, X, Y, r * (1 - f), col(rp, 0.6), 1.6, 1, r * (1 - f) * 0.75); ctx.globalAlpha = 1; extra?.(ctx, X, Y, f, t); } });
}

export const cast = {
  // ---------------------------------------------------------------- PROJECTILE MUZZLES
  // Throwing Daggers: both hands flick, two short steel glints fan out
  assassin_a04(c) { const { m, ox, oy, a } = c; for (const s of [-1, 1]) fx(m, { x: ox, y: oy, dur: 0.16, draw: (ctx, X, Y, k) => { const q = a + s * 0.25; lens(ctx, X + Math.cos(q) * 4, Y + Math.sin(q) * 4, q, 18, 2, PAL.steel, ease.out4(clamp(k * 4)), ease.in(k), 1 - k, 0.4); } }); m.burst({ x: ox + Math.cos(a) * 8, y: oy + Math.sin(a) * 8, n: 4, a, spread: 0.7, speed: 60, size: 1, life: 0.15, shape: 'spark', el: 'physical' }); },
  // Deathmark: a small blood-red crosshair snaps shut in front of the hand
  assassin_a11(c) { const { m, ox, oy, a } = c, bx = ox + Math.cos(a) * 14, by = oy + Math.sin(a) * 14; fx(m, { x: bx, y: by, dur: 0.3, draw: (ctx, X, Y, k) => { const rr = lerp(10, 4, ease.out(clamp(k * 2.5))); ctx.globalAlpha = 1 - ease.in(k); pring(ctx, X, Y, rr, col(PAL.blood, 0.8), 1.1, 1, rr); for (let i = 0; i < 4; i++) { const q = i * Math.PI / 2 + Math.PI / 4; pline(ctx, X + Math.cos(q) * (rr + 1), Y + Math.sin(q) * (rr + 1), X + Math.cos(q) * (rr + 4), Y + Math.sin(q) * (rr + 4), 1, col(ramp('dark'), 0.99)); } ctx.globalAlpha = 1; } }); m.burst({ x: bx, y: by, n: 5, a, spread: 0.6, speed: 50, el: 'dark', shape: 'wisp', life: 0.4, size: 1 }); },
  // Stun Dart: blowgun puff, a tiny yellow flash and a ring of two dizzy sparks
  assassin_a19(c) { const { m, ox, oy, a } = c, bx = ox + Math.cos(a) * 9, by = oy + Math.sin(a) * 9; fx(m, { x: bx, y: by, dur: 0.2, draw: (ctx, X, Y, k) => { ctx.globalAlpha = 1 - k; pdisc(ctx, X, Y, 4 - Math.round(k * 3), col(ramp('gold'), 0.99)); pline(ctx, X, Y, X + Math.cos(a) * 14 * k * 3, Y + Math.sin(a) * 14 * k * 3, 1, col(ramp('gold'), 0.8)); ctx.globalAlpha = 1; } }); m.burst({ x: bx, y: by, n: 5, a, spread: 0.8, speed: 70, ramp: ramp('gold'), shape: 'plus', size: 1, life: 0.3 }); },
  // Toxic Shuriken: green flick with a spinning shuriken ghost at the hand
  assassin_a23(c) { const { m, ox, oy, a } = c; fx(m, { x: ox + Math.cos(a) * 8, y: oy + Math.sin(a) * 8, dur: 0.22, draw: (ctx, X, Y, k) => { ctx.globalAlpha = 1 - k; const s = k * 8; for (let i = 0; i < 4; i++) { const q = i * Math.PI / 2 + s; pline(ctx, X, Y, X + Math.cos(q) * 6, Y + Math.sin(q) * 6, 1, col(PAL.venom, 0.9)); } ctx.globalAlpha = 1; } }); m.burst({ x: ox + Math.cos(a) * 8, y: oy + Math.sin(a) * 8, n: 5, a, spread: 0.9, speed: 50, g: 60, shape: 'bubble', el: 'poison', size: 1, life: 0.5 }); },
  // Ember Star: a small fire flare with three rising sparks at the fingertips
  assassin_a24(c) { const { m, ox, oy, a } = c, bx = ox + Math.cos(a) * 8, by = oy + Math.sin(a) * 8; fx(m, { x: bx, y: by, dur: 0.24, draw: (ctx, X, Y, k) => { ctx.globalAlpha = 1 - k; pdisc(ctx, X, Y, 5 - Math.round(k * 4), col(ramp('fire'), 0.8), 0.7); pdisc(ctx, X, Y, 2, col(ramp('fire'), 0.99)); ctx.globalAlpha = 1; } }); m.burst({ x: bx, y: by, n: 8, a, spread: 1.4, speed: 60, up: 30, el: 'fire', size: 1, life: 0.4 }); },
  // Frost Kunai: a thin frost ring snaps around the hand and sheds ice crystals
  assassin_a25(c) { const { m, ox, oy, a } = c, bx = ox + Math.cos(a) * 8, by = oy + Math.sin(a) * 8; fx(m, { x: bx, y: by, dur: 0.26, draw: (ctx, X, Y, k) => { ctx.globalAlpha = 1 - k; const r = 3 + k * 9; pring(ctx, X, Y, r, col(ramp('ice'), 0.9), 1.2, 1, r); for (let i = 0; i < 6; i++) { const q = i / 6 * TAU + 0.3; pline(ctx, X + Math.cos(q) * r, Y + Math.sin(q) * r, X + Math.cos(q) * (r + 3), Y + Math.sin(q) * (r + 3), 1, '#ffffff'); } ctx.globalAlpha = 1; } }); m.burst({ x: bx, y: by, n: 5, a, spread: 1, speed: 50, el: 'ice', shape: 'shard', size: 1, life: 0.4 }); },
  // Thunder Needle: a bolt arcs from hand to the needle's start, ground-crackle flash
  assassin_a26(c) { const { m, K, ox, oy, a } = c; m.add(new K.Bolt(m, { x: ox - Math.cos(a) * 4, y: oy - 6, tx: ox + Math.cos(a) * 18, ty: oy + Math.sin(a) * 18, el: 'lightning', jag: 6, w: 2, dur: 0.16, branches: 1 })); fx(m, { x: ox + Math.cos(a) * 10, y: oy + Math.sin(a) * 10, dur: 0.12, draw: (ctx, X, Y, k) => { ctx.globalAlpha = 1 - k; pline(ctx, X - 7, Y, X + 7, Y, 1, '#ffffff'); pline(ctx, X, Y - 5, X, Y + 5, 1, col(ramp('lightning'), 0.9)); ctx.globalAlpha = 1; } }); },

  // ---------------------------------------------------------------- GROUND: telegraphs
  // Venom Cloud: a green flask is lobbed in a high arc while a poison ring marks the 2.6 tile radius
  assassin_a07(c) {
    const { m, T, P } = c, r = T(P.radius ?? 2.6), d = P.delay || 0.55, VR = ramp('poison');
    tele(m, c, r, d, VR, (ctx, X, Y, f, t) => { for (let i = 0; i < 4; i++) { const q = t * 1.5 + i * 1.57; px(ctx, X + Math.cos(q) * r * 0.5, Y + Math.sin(q) * r * 0.35 - f * 6, 1, col(VR, 0.9)); } });
    lob(m, c, d * 0.92, 40, (ctx, x, y, k) => { if (k >= 1) return; const q = k * 18; pdisc(ctx, x, y, 3, col(VR, 0.5)); ctx.fillStyle = col(PAL.venom, 0.9); ctx.fillRect(Math.round(x - 1), Math.round(y - 5), 2, 2); px(ctx, x - 1 + Math.cos(q), y - 1, 1, '#ffffff'); });
  },
  // Smoke Bomb: a round black bomb with a sparking fuse, small and fast; grey ring marks the radius
  assassin_a08(c) {
    const { m, T, P } = c, r = T(P.radius ?? 2.2), d = P.delay || 0.4;
    tele(m, c, r, d, PAL.smoke);
    lob(m, c, d * 0.9, 24, (ctx, x, y, k) => { if (k >= 1) return; pdisc(ctx, x, y, 3, '#1c1a22'); px(ctx, x - 2, y - 2, 1, col(PAL.smoke, 0.7)); const f = Math.floor(k * 30) % 2; px(ctx, x + 2, y - 5, 1, f ? '#ffd060' : '#ff7a20'); pline(ctx, x + 1, y - 3, x + 2, y - 4, 1, '#8a6a40'); });
  },
  // Mark of Terror: a skull sigil burns into the ground, eyes glowing, ring closing in
  assassin_a35(c) {
    const { m, T, P } = c, r = T(P.radius ?? 2.2), d = P.delay || 0.4, DK = ramp('dark');
    tele(m, c, r, d, DK, (ctx, X, Y, f) => { ctx.globalAlpha = f * 0.9; skull(ctx, X, Y - 2, 3, col(PAL.ink, 0.4), col(PAL.blood, 0.99)); ctx.globalAlpha = f * 0.5; for (let i = 0; i < 6; i++) { const q = i / 6 * TAU + f * 2; pline(ctx, X + Math.cos(q) * r * 0.55, Y + Math.sin(q) * r * 0.4, X + Math.cos(q + 1.3) * r * 0.55, Y + Math.sin(q + 1.3) * r * 0.4, 1, col(DK, 0.7)); } ctx.globalAlpha = 1; });
  },
  // Venomstorm: a huge toxic sigil (5.2 tile radius) with spinning clouds, venom drops raining down onto it
  assassin_u04(c) {
    const { m, K, T, P } = c, r = T(5.2), d = P.delay || 0.4, VR = ramp('poison');
    tele(m, c, r, d, VR, (ctx, X, Y, f, t) => { for (let i = 0; i < 7; i++) { const q = t * 3 + i / 7 * TAU, rr = r * (0.3 + 0.5 * f); px(ctx, X + Math.cos(q) * rr, Y + Math.sin(q) * rr * 0.7, 2, col(VR, 0.8)); } });
    m.add(new K.Glyph(m, { x: c.tx, y: c.ty, el: 'poison', r: r * 0.85, sides: 7, dur: d + 0.2, spin: 3 }));
    for (let i = 0; i < 9; i++) m.later(i * d / 10, () => { const q = c.R() * TAU, dd = Math.sqrt(c.R()) * r * 0.9; m.add(new K.Fall(m, { x: c.tx + Math.cos(q) * dd, y: c.ty + Math.sin(q) * dd * 0.7, el: 'poison', fx: 6, fy: -120, fall: 0.2, size: 2 })); });
  },
};

export const ground = {
  // Venom Cloud: flask shatters, a toxic green cloud fills the radius and lingers with bubbles and wisps of gas
  assassin_a07(c) {
    const { m, K, tx, ty, T } = c, r = T(c.P.radius ?? 2.6);
    fx(m, { x: tx, y: ty, dur: 0.18, draw: (ctx, X, Y, k) => { ctx.globalAlpha = 1 - k; pdisc(ctx, X, Y - 2, 7 - Math.round(k * 5), col(PAL.venom, 0.9)); ctx.globalAlpha = 1; } });
    m.add(new K.Blast(m, { x: tx, y: ty, el: 'poison', r: r * 0.95, dur: 1.6, seed: c.seed, lobes: 12, hot: 0.8 }));
    m.burst({ x: tx, y: ty, n: 8, speed: 60, up: 30, shape: 'shard', size: 1, life: 0.4, ramp: PAL.venom });
    for (let i = 0; i < 6; i++) m.later(0.1 + i * 0.2, () => m.burst({ x: tx, y: ty, n: 3, speed: 10, up: 18, el: 'poison', shape: 'bubble', size: 2, life: 1.1, rx: r * 1.4, ry: r * 0.8 }));
    m.later(0.1, () => m.add(new K.Ring(m, { x: tx, y: ty, el: 'poison', r, n: 1, dur: 0.5, dash: 3, flat: 0.8 })));
  },
  // Smoke Bomb: sharp white pop, then a dense grey-black ball of smoke bursting out to 2.2 tiles with a ring of puffs
  assassin_a08(c) {
    const { m, K, tx, ty, T } = c, r = T(c.P.radius ?? 2.2);
    fx(m, { x: tx, y: ty, dur: 0.16, draw: (ctx, X, Y, k) => { ctx.globalAlpha = 1 - k; pdisc(ctx, X, Y, Math.round(r * 0.55 * (0.4 + k)), '#ffffff'); pdisc(ctx, X, Y, Math.round(r * 0.8 * (0.4 + k)), col(PAL.powder, 0.6), 0.5); ctx.globalAlpha = 1; } });
    m.add(new K.Blast(m, { x: tx, y: ty, ramp: PAL.smoke, r: r * 0.95, dur: 1.2, seed: c.seed, lobes: 10, hot: 1 }));
    for (let i = 0; i < 8; i++) { const q = i / 8 * TAU; m.burst({ x: tx + Math.cos(q) * r * 0.55, y: ty + Math.sin(q) * r * 0.4, n: 2, a: q, spread: 0.5, speed: 40, ramp: PAL.smoke, shape: 'smoke', size: 3, s1: 6, life: 0.9, glow: 0 }); }
    m.burst({ x: tx, y: ty, n: 8, speed: 110, ramp: PAL.bone, size: 1, life: 0.3, shape: 'spark' });
  },
  // Mark of Terror: the sigil's skull bursts upward screaming, shriek rings and dark pressure flee-lines radiate out
  assassin_a35(c) {
    const { m, K, tx, ty, T } = c, r = T(c.P.radius ?? 2.2), DK = ramp('dark');
    fx(m, { x: tx, y: ty, dur: 0.7, draw: (ctx, X, Y, k) => { const e = ease.out4(clamp(k * 3)), fade = 1 - ease.in(clamp((k - 0.4) / 0.6)); ctx.globalAlpha = fade; skull(ctx, X, Y - 6 - e * 14, 3 + Math.round(e * 2), col(PAL.bone, 0.7), col(PAL.blood, 0.99)); const j = 4 + Math.round(e * 3); ctx.fillStyle = col(PAL.ink, 0.1); ctx.fillRect(Math.round(X - 3), Math.round(Y - 6 - e * 14 + 9), 7, j - 3); ctx.globalAlpha = 1; for (let i = 0; i < 12; i++) { const q = i / 12 * TAU, r0 = 6 + e * r * 0.5, r1 = r0 + 8 + e * 10; ctx.globalAlpha = fade * 0.9; pline(ctx, X + Math.cos(q) * r0, Y + Math.sin(q) * r0 * 0.7, X + Math.cos(q) * r1, Y + Math.sin(q) * r1 * 0.7, 1, col(DK, 0.9)); } ctx.globalAlpha = 1; } });
    m.add(new K.Ring(m, { x: tx, y: ty, el: 'dark', r, n: 3, thick: 3, dur: 0.6, flat: 0.8 })); m.add(new K.Flash(m, { x: tx, y: ty, el: 'dark', r: 12, dur: 0.2 }));
    for (let i = 0; i < 18; i++) { const q = i / 18 * TAU; m.emit({ x: tx + Math.cos(q) * r * 0.25, y: ty + Math.sin(q) * r * 0.2, vx: Math.cos(q) * 80, vy: Math.sin(q) * 55, g: 0, drag: 2.2, life: 0.5, s0: 2, s1: 0, ramp: DK, shape: 'wisp', glow: 0.5 }); }
  },
  // Venomstorm: colossal toxic detonation: three nested clouds to 5.2 tiles, venom geysers, a lingering green vortex of spores
  assassin_u04(c) {
    const { m, K, tx, ty, T } = c, r = T(5.2);
    fx(m, { x: tx, y: ty, dur: 0.25, draw: (ctx, X, Y, k) => { ctx.globalAlpha = 1 - k; pdisc(ctx, X, Y, Math.round(r * 0.35 * (0.5 + k)), col(PAL.venom, 0.99), 0.6); ctx.globalAlpha = 1; } });
    m.add(new K.Blast(m, { x: tx, y: ty, el: 'poison', r: r * 0.9, dur: 1.8, seed: c.seed, lobes: 14, hot: 0.85 })); m.later(0.1, () => m.add(new K.Blast(m, { x: tx, y: ty - 4, ramp: PAL.venom, r: r * 0.6, dur: 1.4, seed: c.seed + 3, lobes: 10, hot: 1, rise: 12 })));
    m.add(new K.Ring(m, { x: tx, y: ty, el: 'poison', r, n: 3, thick: 3, dur: 0.7, flat: 0.8 }));
    for (let i = 0; i < 7; i++) { const q = i / 7 * TAU + 0.4, dd = r * (i ? 0.6 : 0.1); m.later(i * 0.05, () => m.add(new K.Pillar(m, { x: tx + Math.cos(q) * dd, y: ty + Math.sin(q) * dd * 0.7, el: 'poison', h: 60 + (i % 3) * 20, w: 7, dur: 0.6 }))); }
    m.add(new K.Vortex(m, { x: tx, y: ty, el: 'poison', r: r * 0.35, h: 56, dur: 1.4 }));
    for (let i = 0; i < 8; i++) m.later(0.1 + i * 0.17, () => m.burst({ x: tx, y: ty, n: 3, speed: 14, up: 24, el: 'poison', shape: 'bubble', size: 2, life: 1.2, rx: r * 1.6, ry: r }));
  },
};

// ------------------------------------------------------------------ PROJECTILE BODIES
const trailer = (el, o = {}) => (g, pr, dt) => {
  const m = g.fxm; if (g.settings.particles <= 0 || m.parts.length > 700) return; pr._tr = (pr._tr || 0) + dt; if (pr._tr < (o.every || 0.03)) return; pr._tr = 0; o.emit(m, pr, g);
};
const back = pr => (pr.a || 0) + Math.PI;

export const proj = {
  // Throwing Daggers: a tumbling steel dagger (end-over-end), thin glint trail; impact: crossed nick marks
  assassin_a04: {
    draw(ctx, pr, x, y, t) { const q = t * 26 + (pr.id || 0); const ca = Math.cos(q), sa = Math.sin(q); pline(ctx, x - ca * 5, y - sa * 5, x + ca * 5, y + sa * 5, 1, col(PAL.steel, 0.9)); px(ctx, x + ca * 5, y + sa * 5, 1, '#ffffff'); pline(ctx, x - ca * 5, y - sa * 5, x - ca * 7.5, y - sa * 7.5, 2, '#4a3220'); },
    trail: trailer('physical', { every: 0.035, emit: (m, pr) => m.burst({ x: pr.x, y: pr.y, n: 1, a: back(pr), spread: 0.3, speed: 14, ramp: PAL.steel, shape: 'spark', size: 1, life: 0.16, glow: 0.2 }) }),
    impact(g, pr, x, y) { const m = g.fxm, a = pr.a || 0; fx(m, { x, y, dur: 0.2, draw: (ctx, X, Y, k) => { ctx.globalAlpha = 1 - k; const s = 3 + k * 3; pline(ctx, X - s, Y - s, X + s, Y + s, 1, '#ffffff'); pline(ctx, X - s, Y + s, X + s, Y - s, 1, col(PAL.steel, 0.7)); ctx.globalAlpha = 1; } }); m.burst({ x, y, n: 4, a: a + Math.PI, spread: 1.6, speed: 60, size: 1, life: 0.2, shape: 'spark', ramp: PAL.steel }); },
  },
  // Deathmark: a black orb ringed by a red target-mark; trail of dark wisps with blood drips; impact: a skull mark burns in
  assassin_a11: {
    draw(ctx, pr, x, y, t) { ctx.globalAlpha = 0.4; pdisc(ctx, x, y, 9, col(PAL.blood, 0.2), 0.5); ctx.globalAlpha = 1; pdisc(ctx, x, y, 5, col(PAL.ink, 0.15)); pdisc(ctx, x, y, 3, col(ramp('dark'), 0.5)); const r = 10 + Math.sin(t * 14) * 1.5; pring(ctx, x, y, r, col(PAL.blood, 0.85), 1.2, 2, r); for (let i = 0; i < 4; i++) { const q = i * Math.PI / 2 + t * 4; px(ctx, x + Math.cos(q) * (r + 3), y + Math.sin(q) * (r + 3), 2, col(PAL.blood, 0.99)); } skull(ctx, x, y - 1, 2, col(PAL.bone, 0.8), col(PAL.blood, 0.99)); },
    trail: trailer('dark', { every: 0.03, emit: (m, pr) => { m.burst({ x: pr.x, y: pr.y, n: 1, a: back(pr), spread: 1, speed: 20, el: 'dark', shape: 'wisp', size: 2, life: 0.4 }); if (pr._n = (pr._n || 0) + 1, pr._n % 3 === 0) m.burst({ x: pr.x, y: pr.y, n: 1, speed: 8, g: 100, ramp: PAL.blood, size: 1, life: 0.4 }); } }),
    impact(g, pr, x, y) { const m = g.fxm; fx(m, { x, y, dur: 0.8, draw: (ctx, X, Y, k) => { const f = clamp(k * 5), fade = 1 - ease.in(clamp((k - 0.5) / 0.5)); ctx.globalAlpha = fade; const rr = lerp(14, 8, ease.out(f)); pring(ctx, X, Y, rr, col(PAL.blood, 0.8), 1.2, 1, rr); skull(ctx, X, Y - 1, 2, col(PAL.bone, 0.75), col(PAL.blood, 0.99)); ctx.globalAlpha = 1; } }); m.burst({ x, y, n: 8, speed: 60, el: 'dark', shape: 'wisp', size: 2, life: 0.5 }); m.burst({ x, y, n: 5, speed: 40, g: 120, ramp: PAL.blood, size: 1, life: 0.5 }); },
  },
  // Stun Dart: slim dart with yellow fletching, wobbling; impact: gold starburst and a stun star that hovers briefly
  assassin_a19: {
    draw(ctx, pr, x, y, t) { const a = (pr.a || 0) + Math.sin(t * 40) * 0.08, ca = Math.cos(a), sa = Math.sin(a), nx = -sa, ny = ca; pline(ctx, x - ca * 6, y - sa * 6, x + ca * 4, y + sa * 4, 1, col(PAL.steel, 0.8)); px(ctx, x + ca * 4, y + sa * 4, 1, '#ffffff'); for (const s of [-1, 1]) pline(ctx, x - ca * 6, y - sa * 6, x - ca * 9 + nx * s * 2.5, y - sa * 9 + ny * s * 2.5, 1, col(ramp('gold'), 0.9)); px(ctx, x - ca * 6, y - sa * 6, 2, col(ramp('gold'), 0.7)); },
    trail: trailer('physical', { every: 0.04, emit: (m, pr) => m.burst({ x: pr.x, y: pr.y, n: 1, a: back(pr), spread: 0.4, speed: 10, ramp: ramp('gold'), shape: 'plus', size: 1, life: 0.2, glow: 0.3 }) }),
    impact(g, pr, x, y) { const m = g.fxm; fx(m, { x, y, dur: 0.7, draw: (ctx, X, Y, k, t) => { ctx.globalAlpha = 1 - clamp(k * 3); for (let i = 0; i < 8; i++) { const q = i / 8 * TAU; pline(ctx, X + Math.cos(q) * 3, Y + Math.sin(q) * 3, X + Math.cos(q) * (4 + k * 22), Y + Math.sin(q) * (4 + k * 22), 1, col(ramp('gold'), 0.9)); } ctx.globalAlpha = 1 - ease.in(clamp((k - 0.5) / 0.5)); const sx = X + Math.cos(t * 8) * 6, sy = Y - 12 + Math.sin(t * 8) * 2; ctx.fillStyle = col(ramp('gold'), 0.95); ctx.fillRect(Math.round(sx - 2), Math.round(sy), 5, 1); ctx.fillRect(Math.round(sx), Math.round(sy - 2), 1, 5); ctx.globalAlpha = 1; } }); m.burst({ x, y, n: 6, speed: 60, ramp: ramp('gold'), shape: 'plus', size: 1, life: 0.4 }); },
  },
  // Toxic Shuriken: spinning four-point green star, dripping bubbles; impact: poison splash with a small lingering puddle cloud
  assassin_a23: {
    draw(ctx, pr, x, y, t) { const s = t * 22; ctx.globalAlpha = 0.35; pdisc(ctx, x, y, 8, col(PAL.venom, 0.3), 0.5); ctx.globalAlpha = 1; for (let i = 0; i < 4; i++) { const q = s + i * Math.PI / 2; pline(ctx, x, y, x + Math.cos(q) * 10, y + Math.sin(q) * 10, 2, col(PAL.venom, 0.7)); pline(ctx, x + Math.cos(q) * 5, y + Math.sin(q) * 5, x + Math.cos(q + 0.7) * 9, y + Math.sin(q + 0.7) * 9, 1, col(PAL.venom, 0.95)); px(ctx, x + Math.cos(q) * 10, y + Math.sin(q) * 10, 2, col(PAL.venom, 0.99)); } pring(ctx, x, y, 3, '#d8ffb0', 1, 1, 3); pdisc(ctx, x, y, 2, '#ffffff'); },
    trail: trailer('poison', { every: 0.02, emit: (m, pr) => m.burst({ x: pr.x, y: pr.y, n: 2, a: back(pr), spread: 0.8, speed: 14, g: 60, shape: 'bubble', el: 'poison', size: 2, life: 0.8 }) }),
    impact(g, pr, x, y) { const m = g.fxm; fx(m, { x, y, dur: 0.6, draw: (ctx, X, Y, k) => { const e = ease.out(clamp(k * 3)); ctx.globalAlpha = 0.7 * (1 - k); pdisc(ctx, X, Y + 2, Math.round(14 * e), col(PAL.venom, 0.35), 0.5); pring(ctx, X, Y + 2, 16 * e, col(PAL.venom, 0.9), 1.2, 2, 9 * e); ctx.globalAlpha = 1; } }); fx(m, { x, y, dur: 1.2, draw: (ctx, X, Y, k, t) => { ctx.globalAlpha = 0.5 * (1 - ease.in(k)); pdisc(ctx, X, Y + 3, 10, col(PAL.venom, 0.3), 0.55); for (let i = 0; i < 3; i++) { const u = (t * 1.5 + i / 3) % 1; px(ctx, X - 5 + i * 5, Y - u * 10, 2, col(PAL.venom, 0.9)); } ctx.globalAlpha = 1; } }); m.burst({ x, y, n: 9, speed: 60, up: 20, g: 90, el: 'poison', shape: 'bubble', size: 2, life: 0.7 }); },
  },
  // Ember Star: five-pointed fire star spinning with a flaming tail of embers; impact: fire burst ring with rising embers
  assassin_a24: {
    draw(ctx, pr, x, y, t) { const s = t * 14, R = ramp('fire'); pdisc(ctx, x, y, 4, col(R, 0.35), 0.6); for (let i = 0; i < 5; i++) { const q = s + i * TAU / 5; pline(ctx, x, y, x + Math.cos(q) * 6, y + Math.sin(q) * 6, 1, col(R, 0.7)); px(ctx, x + Math.cos(q) * 6, y + Math.sin(q) * 6, 1, col(R, 0.99)); } pdisc(ctx, x, y, 2, col(R, 0.99)); },
    trail: trailer('fire', { every: 0.025, emit: (m, pr) => m.burst({ x: pr.x, y: pr.y, n: 1, a: back(pr), spread: 0.9, speed: 26, up: 14, el: 'fire', shape: 'ember', size: 2, life: 0.35 }) }),
    impact(g, pr, x, y) { const m = g.fxm; fx(m, { x, y, dur: 0.4, draw: (ctx, X, Y, k) => { const e = ease.out4(k); ctx.globalAlpha = 1 - k; pdisc(ctx, X, Y, Math.round(5 * (1 - k)) + 1, col(ramp('fire'), 0.99)); pring(ctx, X, Y, 4 + 13 * e, col(ramp('fire'), 0.8), 1.1, 1, 3 + 11 * e); for (let i = 0; i < 5; i++) { const q = i * TAU / 5 + 0.3; pline(ctx, X + Math.cos(q) * 4, Y + Math.sin(q) * 4, X + Math.cos(q) * (5 + 9 * e), Y + Math.sin(q) * (5 + 9 * e), 1, col(ramp('fire'), 0.95)); } ctx.globalAlpha = 1; } }); m.burst({ x, y, n: 10, speed: 60, up: 40, el: 'fire', size: 2, life: 0.5 }); },
  },
  // Frost Kunai: long icy kunai with a ring pommel, frost sparkle trail; impact: ice shatter plus a snowflake that fades
  assassin_a25: {
    draw(ctx, pr, x, y, t) { const a = pr.a || 0, ca = Math.cos(a), sa = Math.sin(a), I = ramp('ice'); for (let i = 1; i < 5; i++) { ctx.globalAlpha = 0.5 - i * 0.1; pline(ctx, x - ca * (8 + i * 4), y - sa * (8 + i * 4), x - ca * (4 + i * 4), y - sa * (4 + i * 4), 3, col(I, 0.35)); } ctx.globalAlpha = 1; pline(ctx, x - ca * 6, y - sa * 6, x + ca * 10, y + sa * 10, 5, col(I, 0.35)); pline(ctx, x - ca * 6, y - sa * 6, x + ca * 12, y + sa * 12, 3, col(I, 0.7)); pline(ctx, x - ca * 6, y - sa * 6, x + ca * 13, y + sa * 13, 1, '#ffffff'); pring(ctx, x - ca * 9, y - sa * 9, 3, col(I, 0.85), 1, 1, 3); px(ctx, x + ca * 12 - 1, y + sa * 12 - 1, 3, '#ffffff'); },
    trail: trailer('ice', { every: 0.02, emit: (m, pr) => m.burst({ x: pr.x, y: pr.y, n: 2, a: back(pr), spread: 1.2, speed: 16, el: 'ice', shape: 'shard', size: 2, life: 0.55 }) }),
    impact(g, pr, x, y) { const m = g.fxm; fx(m, { x, y, dur: 0.6, draw: (ctx, X, Y, k) => { const e = ease.out(clamp(k * 3)); ctx.globalAlpha = 1 - ease.in(clamp((k - 0.3) / 0.7)); for (let i = 0; i < 6; i++) { const q = i * TAU / 6, l = 16 * e; pline(ctx, X, Y, X + Math.cos(q) * l, Y + Math.sin(q) * l, 2, col(ramp('ice'), 0.95)); px(ctx, X + Math.cos(q + 0.3) * l * 0.6, Y + Math.sin(q + 0.3) * l * 0.6, 1, '#ffffff'); } ctx.globalAlpha = 1; } }); m.burst({ x, y, n: 9, speed: 70, el: 'ice', shape: 'shard', size: 2, life: 0.5 }); },
  },
  // Thunder Needle: a long white-hot needle with a crackling blue halo; trail of tiny bolts; impact: forked lightning flash
  assassin_a26: {
    draw(ctx, pr, x, y, t) { const a = pr.a || 0, ca = Math.cos(a), sa = Math.sin(a), nx = -sa, ny = ca, L = ramp('lightning'); for (let i = 0; i < 12; i++) { const u = i / 12, off = Math.sin(t * 60 + i * 1.7) * 1.5; px(ctx, x - ca * 14 * u + nx * off, y - sa * 14 * u + ny * off, 1, col(L, 0.45)); } pline(ctx, x - ca * 16, y - sa * 16, x + ca * 6, y + sa * 6, 1, '#ffffff'); pline(ctx, x - ca * 10, y - sa * 10, x + ca * 6, y + sa * 6, 3, col(L, 0.5)); pline(ctx, x - ca * 16, y - sa * 16, x - ca * 4, y - sa * 4, 5, col(L, 0.2)); pdisc(ctx, x + ca * 6, y + sa * 6, 3, col(L, 0.99)); },
    trail: trailer('lightning', { every: 0.03, emit: (m, pr) => { const q = (pr.a || 0) + (m.R() - 0.5) * 3; m.burst({ x: pr.x, y: pr.y, n: 1, a: q, spread: 0.2, speed: 30, el: 'lightning', shape: 'spark', size: 1, life: 0.15 }); } }),
    impact(g, pr, x, y) { const m = g.fxm; for (let i = 0; i < 3; i++) { const b = (pr.a || 0) + (m.R() - 0.5) * 2.4; m.add(new (fxBolt())(m, { x, y, tx: x + Math.cos(b) * 32, ty: y + Math.sin(b) * 32, el: 'lightning', jag: 10, w: 3, dur: 0.3, branches: 1 })); } fx(m, { x, y, dur: 0.16, draw: (ctx, X, Y, k) => { ctx.globalAlpha = 1 - k; pdisc(ctx, X, Y, 5 - Math.round(k * 3), '#ffffff'); ctx.globalAlpha = 1; } }); m.burst({ x, y, n: 7, speed: 80, el: 'lightning', shape: 'spark', size: 1, life: 0.2 }); },
  },
};
import { Bolt } from '../../shapes.js';
function fxBolt() { return Bolt; }
