// LUST: rose-pink hearts, satin ribbons, petals, kisses. Soft curves, beating rhythms.
import { RP, PAL, EYE_LUST, Anim, Swarm, bmp, HEART, HEART_S, LIPS, NOTE, eye, body, star, petal, heartRing, heartPt, rc, bez, targetsIn, TAU, clamp, ease, pline, pdisc, pring, px } from './lib.js';
export const cast = {}, ground = {}, proj = {};
const heart = (ctx, x, y, s, a = 1, pal = PAL.lust) => { ctx.globalAlpha = a; bmp(ctx, x, y, s > 1 ? HEART : HEART_S, pal, 1); };
const FIRE_PAL = { o: '#3a0808', d: '#a01818', x: '#ff5a18', h: '#ffd060', j: '#ff3a6a' };

cast.sin_lust_01 = c => { // Charm Gaze: a half-lidded eye opens over the head; hearts roll out and cling, slowing everything in 40px
  const { m, K, ox, oy, P, T } = c, r = T(P.radius);
  m.add(new Anim({ x: ox, y: oy, dur: 0.7, render: (ctx, x, y, s) => { const t = s.t, op = ease.out(clamp(t / 0.18)) * (1 - ease.in(clamp((t - 0.4) / 0.3))); ctx.globalAlpha = 1 - ease.in(clamp((t - 0.45) / 0.25)); eye(ctx, x, y - 22, 7, op, EYE_LUST, { x: 0, y: 0.2 }); if (t > 0.18 && t < 0.34) { ctx.globalAlpha = 1 - (t - 0.18) / 0.16; star(ctx, x, y - 22, 9, '#fff'); } } }));
  m.later(0.16, () => {
    m.add(new K.Ring(m, { x: ox, y: oy + 6, ramp: RP.lust, r, n: 2, thick: 3, dur: 0.55 })); m.add(new K.Flash(m, { x: ox, y: oy, ramp: RP.lust, r: 12, dur: 0.22 }));
    m.add(new Swarm({ x: ox, y: oy, dur: 1.8, rate: 40, max: 9, tail: 1, spawn: s => { if (s.it.length + s.t * 40 > 9 || s.t > 0.2) return null; const an = s.it.length / 9 * TAU + s.R() * 0.5; return { x: ox, y: oy, vx: Math.cos(an) * r * 3.2, vy: Math.sin(an) * r * 3.2 * 0.8, life: 1.4, ph: s.R() * 6 }; },
      step: (i, dt) => { const d = Math.max(0, 1 - 4.2 * dt); i.vx *= d; i.vy *= d; i.vy -= 3 * dt; }, drawItem: (ctx, x, y, i) => { const f = 1 - ease.in(clamp((i.age / i.life - 0.6) / 0.4)); heart(ctx, x, y + Math.sin(i.age * 5 + i.ph), 1, f); ctx.globalAlpha = 1; } }));
    m.burst({ x: ox, y: oy, n: 16, speed: r * 1.5, ramp: RP.lust, shape: 'smoke', size: 3, s1: 5, life: 0.7, glow: 0 });
  });
};

cast.sin_lust_02 = c => { // Crimson Kiss: a blown kiss flies to every foe, kiss marks stamp them, crimson hearts flow home
  const { m, K, p, ox, oy, a, P, T } = c, r = T(P.radius), tg = targetsIn(c, r);
  m.add(new Anim({ x: ox, y: oy, follow: p, dy: -6, dur: 1.15, render: (ctx, x, y, s) => { const t = s.t, S = q => [x + q[0] - s.options.x, y + q[1] - s.options.y];
    ctx.globalAlpha = 0.6 * (1 - s.k); pring(ctx, x, y + 6, r * (1 - ease.in(s.k) * 0.4), rc(RP.lust, 0.8), 1.6, 1, r * (1 - ease.in(s.k) * 0.4), 0, TAU, 3);
    if (t < 0.25) { ctx.globalAlpha = 1; bmp(ctx, x + Math.cos(a) * 12, y - 10, LIPS, PAL.lust, 2); }
    tg.forEach((q, ti) => { const mid = [(q[0] + ox) / 2, (q[1] + oy) / 2 - 18], u = clamp((t - 0.08 - ti * 0.04) / 0.28), b = S(bez([ox, oy - 6], mid, q, ease.in(u))); if (u > 0 && u < 1) { heart(ctx, b[0], b[1], 2, 1); }
      const kt = t - 0.36 - ti * 0.04; if (kt > 0 && kt < 0.4) { const e = S(q); ctx.globalAlpha = 1 - kt / 0.4; bmp(ctx, e[0], e[1] - 4 - kt * 14, LIPS, PAL.lust, 1); }
      for (let j = 0; j < 2; j++) { const v = clamp((t - 0.5 - ti * 0.04 - j * 0.1) / 0.4); if (v > 0 && v < 1) { const b2 = S(bez(q, [(q[0] + ox) / 2 + 10, (q[1] + oy) / 2 + 8], [p.x, p.y - 8], ease.in(v))); ctx.globalAlpha = 1; pdisc(ctx, b2[0], b2[1], 2, rc(RP.blood, 0.7)); px(ctx, b2[0] - 1, b2[1] - 1, 1, rc(RP.lust, 0.95)); } } }); } }));
  m.later(0.9, () => { m.burst({ x: p.x, y: p.y - 10, n: 6, speed: 40, up: 50, ramp: RP.lust, shape: 'plus', life: 0.6 }); m.add(new K.Flash(m, { x: p.x, y: p.y - 6, ramp: RP.lust, r: 7, dur: 0.2 })); });
};

cast.sin_lust_03 = c => { // Seductive Chains telegraph: rose sigil whose six hearts beat in time
  const { m, K, tx, ty, P, T } = c, r = T(P.radius), d = P.delay;
  m.add(new K.Glyph(m, { x: tx, y: ty, ramp: RP.lust, r, sides: 6, dur: d + 0.1, spin: 1.2, flat: 1 }));
  m.add(new Anim({ x: tx, y: ty, dur: d + 0.05, render: (ctx, x, y, s) => { for (let i = 0; i < 6; i++) { const an = i / 6 * TAU + s.t * 1.2, bx = x + Math.cos(an) * r, by = y + Math.sin(an) * r, beat = Math.sin(s.t * 14 + i) > 0.3; ctx.globalAlpha = 0.5 + 0.5 * s.k; heart(ctx, bx, by, beat ? 2 : 1, 0.5 + 0.5 * s.k); } ctx.globalAlpha = 1; } }));
};
ground.sin_lust_03 = c => { // satin ribbons spiral up out of the ground and bind the spot; a heart lock clasps the top
  const { m, K, tx, ty, P, T } = c, r = T(P.radius), dur = 1.8;
  m.add(new K.Ring(m, { x: tx, y: ty, ramp: RP.lust, r, n: 2, thick: 3, dur: 0.5 }));
  m.add(new Anim({ x: tx, y: ty, dur, render: (ctx, x, y, s) => { const t = s.t, grow = ease.out4(clamp(t / 0.45)), fade = 1 - ease.in(clamp((t - 1.2) / 0.6)), H = 42 * grow; ctx.globalAlpha = fade;
    for (let b = 0; b < 6; b++) { const an = b / 6 * TAU + 0.3, bx = x + Math.cos(an) * r * 0.95, by = y + Math.sin(an) * r * 0.95; let prev = null; for (let i = 0; i <= 12; i++) { const u = i / 12 * clamp(grow * 1.4), q = bez([bx, by], [(bx + x) / 2, (by + y) / 2 - 18], [x, y - 4], u), qx = q[0], qy = q[1]; if (prev) { pline(ctx, prev[0], prev[1], qx, qy, 2, rc(RP.lust, 0.35)); pline(ctx, prev[0], prev[1] - 1, qx, qy - 1, 1, rc(RP.lust, 0.8)); } prev = [qx, qy]; } }
    for (let b = 0; b < 3; b++) { let prev = null; for (let h = 0; h <= H; h += 1.5) { const an = t * 2.4 + h * 0.2 + b * TAU / 3, rad = r * 0.42 * (1 - 0.55 * h / 42), qx = x + Math.cos(an) * rad, qy = y - 2 + Math.sin(an) * rad * 0.5 - h, front = Math.sin(an) > 0; if (prev) { pline(ctx, prev[0], prev[1], qx, qy, 3, rc(RP.lust, front ? 0.45 : 0.2)); if (front) pline(ctx, prev[0], prev[1] - 1, qx, qy - 1, 1, rc(RP.lust, 0.9)); } prev = [qx, qy]; } }
    const lk = ease.out(clamp((t - 0.3) / 0.15)); if (lk > 0) { heart(ctx, x, y - 46 * grow, 2, fade); if (t < 0.55) star(ctx, x, y - 46, Math.round(7 * (1 - (t - 0.3) / 0.25)), '#fff'); } } }));
  m.add(new Swarm({ x: tx, y: ty, dur: 1.6, rate: 8, max: 12, tail: 0.6, spawn: s => ({ x: tx + (s.R() - 0.5) * r * 1.4, y: ty + (s.R() - 0.5) * r, vy: -14, vx: (s.R() - 0.5) * 10, life: 1.0, rot: s.R() * 6 }), drawItem: (ctx, x, y, i) => { ctx.globalAlpha = 1 - i.age / i.life; petal(ctx, x, y, i.rot + i.age * 3, RP.lust); } }));
  m.burst({ x: tx, y: ty, n: 12, speed: r * 1.5, ramp: RP.lust, shape: 'wisp', up: 20, life: 0.7 });
};

cast.sin_lust_04 = c => { // Heartfire: a burning heart hammers fast above the shoulder (attack-speed), sparks of cinder hearts rise for 20s
  const { m, K, p, ox, oy, P } = c, dur = P.dur;
  m.add(new K.Ring(m, { x: ox, y: oy + 6, el: 'fire', r: 24, flat: 0.5, n: 2, dur: 0.5 }));
  m.add(new Anim({ x: ox, y: oy, follow: p, dy: -6, dur, render: (ctx, x, y, s) => { const t = s.t, intro = t < 0.7, beat = (t * 3.4) % 1, sc = beat < 0.15 ? 1.3 : beat < 0.3 ? 1.1 : 1, fade = clamp((dur - t) / 0.5);
    const hx = intro ? x : x - 11, hy = intro ? y - 6 : y - 20 + Math.sin(t * 3) * 1, big = intro ? 2 : 1;
    ctx.globalAlpha = fade; if (!intro) { pring(ctx, hx, hy, 5 + beat * 8, rc(RP.fire, 0.7), 1.6, 1, 5 + beat * 8); }
    ctx.save(); ctx.translate(hx, hy); ctx.scale(sc * (intro ? 2.4 : 1.4), sc * (intro ? 2.4 : 1.4)); bmp(ctx, 0, 0, HEART, FIRE_PAL, 1); ctx.restore();
    ctx.globalAlpha = fade * 0.9; for (let i = 0; i < 3; i++) { const fx = hx + (i - 1) * 3, fy = hy - 7 - ((t * 20 + i * 4) % 8); px(ctx, fx, fy, 2, rc(RP.fire, 0.8 - ((t * 20 + i * 4) % 8) / 14)); } } }));
  m.add(new Swarm({ x: ox, y: oy, follow: p, dy: -6, dur, rate: 4, max: 8, spawn: s => ({ x: s.options.x + (s.R() - 0.5) * 14, y: s.options.y + 6, vy: -24, vx: (s.R() - 0.5) * 8, life: 0.9, ph: s.R() * 6 }), drawItem: (ctx, x, y, i) => { ctx.globalAlpha = 1 - i.age / i.life; bmp(ctx, x + Math.sin(i.age * 6 + i.ph) * 2, y, HEART_S, FIRE_PAL, 1); } }));
};

cast.sin_lust_05 = c => { // Velvet Embrace: two ribbon-arms curl around the body, then it blooms into petals + a soft heart
  const { m, K, p, ox, oy } = c;
  m.add(new K.Ring(m, { x: ox, y: oy + 6, ramp: RP.lust, r: 22, flat: 0.5, n: 2, dur: 0.6 }));
  m.add(new Anim({ x: ox, y: oy, follow: p, dy: -6, dur: 1.2, render: (ctx, x, y, s) => { const t = s.t, e = ease.out(clamp(t / 0.4)), fade = 1 - ease.in(clamp((t - 0.7) / 0.5));
    for (const sd of [-1, 1]) { let prev = null; ctx.globalAlpha = fade; for (let i = 0; i <= 16; i++) { const u = i / 16 * e, an = Math.PI * (0.1 + 1.5 * u) * sd + (sd < 0 ? Math.PI : 0), rad = 20 - 11 * u, qx = x + Math.cos(an) * rad * 0.75, qy = y + 4 - u * 14 + Math.sin(an) * rad * 0.3; if (prev) { pline(ctx, prev[0], prev[1], qx, qy, 3, rc(RP.lust, 0.3)); pline(ctx, prev[0], prev[1] - 1, qx, qy - 1, 1, rc(RP.lust, 0.85)); } prev = [qx, qy]; } }
    if (t > 0.35) { const f = clamp((t - 0.35) / 0.2); ctx.globalAlpha = fade; heart(ctx, x, y - 22 - f * 6, 2, fade); if (t < 0.55) star(ctx, x, y - 6, Math.round(8 * (1 - f)), '#fff'); } } }));
  m.add(new Swarm({ x: ox, y: oy, follow: p, dy: -6, dur: 1.6, rate: 28, max: 24, tail: 0.8, spawn: s => s.t < 0.35 || s.t > 0.9 ? null : ({ x: s.options.x + (s.R() - 0.5) * 22, y: s.options.y - 14 + s.R() * 8, vy: 10 + s.R() * 14, vx: (s.R() - 0.5) * 12, life: 0.9, rot: s.R() * 6 }), step: (i, dt) => { i.vx += Math.sin(i.age * 7) * 30 * dt; }, drawItem: (ctx, x, y, i) => { ctx.globalAlpha = 1 - ease.in(i.age / i.life); petal(ctx, x, y, i.rot + i.age * 4, RP.lust); } }));
  m.later(0.4, () => m.burst({ x: p.x, y: p.y - 8, n: 8, speed: 30, up: 50, el: 'nature', shape: 'plus', life: 0.7 }));
};

cast.sin_lust_06 = c => { // Siren Song: wobbling sound-rings, drifting notes, each note is struck through (silence)
  const { m, K, ox, oy, P, T } = c, r = T(P.radius);
  m.add(new Anim({ x: ox, y: oy + 4, dur: 1.1, render: (ctx, x, y, s) => { const t = s.t;
    for (let w = 0; w < 3; w++) { const k = clamp((t - w * 0.13) / 0.55); if (k <= 0 || k >= 1) continue; const rr = r * ease.out4(k); ctx.globalAlpha = 1 - k; ctx.fillStyle = rc(RP.arcane, 0.9 - w * 0.2); for (let i = 0; i < 90; i++) { const an = i / 90 * TAU, q = rr + Math.sin(an * 9 - t * 26) * 2 * (1 - k); ctx.fillRect(Math.round(x + Math.cos(an) * q), Math.round(y + Math.sin(an) * q), 1, 1); } }
    for (let i = 0; i < 7; i++) { const an = i / 7 * TAU + 0.3, u = clamp((t - 0.05) / 0.55), d = r * 0.85 * ease.out(u), wob = Math.sin(t * 12 + i) * 4, nx = x + Math.cos(an) * d - Math.sin(an) * wob, ny = y - 4 + Math.sin(an) * d + Math.cos(an) * wob - 8 * u, dead = t > 0.55; ctx.globalAlpha = 1 - ease.in(clamp((t - 0.7) / 0.4));
      bmp(ctx, nx, ny + (dead ? (t - 0.55) * 30 : 0), NOTE, { o: rc(RP.lust, 0.05), x: rc(RP.lust, dead ? 0.35 : 0.8) }, 1); if (dead) pline(ctx, nx - 4, ny - 4 + (t - 0.55) * 30, nx + 4, ny + 4 + (t - 0.55) * 30, 1, '#fff'); } } }));
  m.add(new K.Flash(m, { x: ox, y: oy, ramp: RP.arcane, r: 10, dur: 0.2 })); m.burst({ x: ox, y: oy, n: 14, speed: r * 1.4, ramp: RP.lust, shape: 'star', life: 0.6 });
};

cast.sin_lust_07 = c => { // Thorn Lash: two thorned rose-vine whips crack across the arc, flower-tipped, flicking blood
  const { m, ox, oy, a, P, T } = c, r = T(P.range) + 6, arc = P.arc * Math.PI / 180;
  for (let h = 0; h < 2; h++) m.later(h * 0.15, () => m.add(new Anim({ x: ox, y: oy + 4, dur: 0.34, render: (ctx, x, y, s) => { const d = h ? -1 : 1, k = s.k, head = ease.out4(clamp(k * 2.2)), fade = 1 - ease.in(clamp((k - 0.5) / 0.5)), ha = a - d * arc / 2 + d * arc * head; let prev = null; ctx.globalAlpha = fade;
    for (let j = 0; j <= 18; j++) { const u = j / 18, ang = ha - d * (1 - u) * 1.1 * (1 - head * 0.3), rad = r * (0.12 + 0.88 * u), qx = x + Math.cos(ang) * rad, qy = y + Math.sin(ang) * rad;
      if (prev) { pline(ctx, prev[0], prev[1], qx, qy, 2, '#5a1028'); pline(ctx, prev[0], prev[1], qx, qy, 1, rc(RP.lust, 0.4)); if (j % 3 === 0) { const nx = Math.cos(ang), ny = Math.sin(ang); pline(ctx, qx, qy, qx + nx * 3 - ny * 2, qy + ny * 3 + nx * 2, 1, rc(RP.lust, 0.95)); } } prev = [qx, qy]; }
    pdisc(ctx, prev[0], prev[1], 3, rc(RP.lust, 0.6)); pdisc(ctx, prev[0], prev[1], 1, rc(RP.lust, 0.99)); if (k > 0.3 && k < 0.55) star(ctx, prev[0], prev[1], 3, '#fff'); } })));
  for (let h = 0; h < 2; h++) m.later(0.12 + h * 0.15, () => m.burst({ x: ox + Math.cos(a) * r, y: oy + 4 + Math.sin(a) * r, n: 8, a, spread: 2.4, speed: 80, el: 'blood', size: 1, life: 0.4 }));
};

cast.sin_lust_08 = c => { // Dancing Step: a pirouette along an S-curve; mirrored pink dancers, heart pops and petals shed on the way
  const { m, K, ox, oy, a, P, T } = c, L = T(P.dist), ca = Math.cos(a), sa = Math.sin(a), nx = -sa, ny = ca, S = u => [ox + ca * L * u + nx * Math.sin(u * TAU) * 12, oy + sa * L * u + ny * Math.sin(u * TAU) * 12];
  m.add(new K.Streak(m, { x: ox, y: oy + 4, angle: a, len: L, ramp: RP.lust, dur: 0.35 }));
  m.add(new Anim({ x: ox, y: oy, dur: 0.75, render: (ctx, x, y, s) => { const t = s.t, W = q => [x + q[0] - ox, y + q[1] - oy];
    for (let i = 0; i < 5; i++) { const u = 0.1 + i * 0.2, st = i * 0.05, k = clamp((t - st) / 0.4); if (k <= 0 || k >= 1) continue; const q = W(S(u)); ctx.globalAlpha = 0.7 * (1 - k); body(ctx, q[0], q[1], rc(RP.lust, 0.5), i % 2 ? -1 : 1, rc(RP.lust, 0.95)); if (k < 0.5) heart(ctx, q[0] + (i % 2 ? 6 : -6), q[1] - 14 - k * 10, 1, 1 - k * 2); }
    for (let i = 0; i < 14; i++) { const u = i / 14, st = u * 0.2, k = clamp((t - st) / 0.5); if (k <= 0 || k >= 1) continue; const q = W(S(u)); ctx.globalAlpha = 1 - k; petal(ctx, q[0] + Math.sin(i * 3) * 3, q[1] + 2 + k * 10, i + t * 6, RP.lust); } } }));
};

cast.sin_lust_10 = c => { // Rapture: a giant heart sigil beats twice over the whole radius, then rupture - hearts, petal storm and a crimson shockwave
  const { m, K, ox, oy, P, T } = c, r = T(P.radius), cy = oy + 6;
  m.add(new Anim({ x: ox, y: cy, dur: 1.0, render: (ctx, x, y, s) => { const t = s.t, grow = ease.out(clamp(t / 0.4)), beat = t < 0.45 ? 1 + Math.max(0, Math.sin(t * 22)) * 0.06 : 1, fade = 1 - ease.in(clamp((t - 0.55) / 0.45)), R = r * 0.9 * grow * beat;
    ctx.globalAlpha = fade * 0.25; ctx.fillStyle = rc(RP.lust, 0.3); for (let q = 0; q < 6; q++) heartRing(ctx, x, y - 2 + 0, R * (1 - q * 0.14), rc(RP.lust, 0.3 + q * 0.1), 1, 90, 0.8);
    ctx.globalAlpha = fade; heartRing(ctx, x, y, R, rc(RP.lust, 0.95), 2, 110, 0.8); heartRing(ctx, x, y, R + 2, rc(RP.lust, 0.4), 1, 110, 0.8);
    for (let i = 0; i < 6; i++) { const u = (i / 6 + t * 0.2) % 1, [hx, hy] = heartPt(u, R); heart(ctx, x + hx, y + hy * 0.8, 1, fade); } ctx.globalAlpha = 1; } }));
  m.later(0.45, () => {
    m.add(new K.Ring(m, { x: ox, y: cy, ramp: RP.lust, r, n: 3, thick: 3, dur: 0.7 })); m.add(new K.Flash(m, { x: ox, y: cy, ramp: RP.lust, r: 26, dur: 0.3 })); m.add(new K.Pillar(m, { x: ox, y: cy, ramp: RP.lust, h: 140, w: 18, dur: 0.55 })); m.add(new K.Rays(m, { x: ox, y: cy, ramp: RP.lust, n: 18, r, dur: 0.35 }));
    m.add(new Swarm({ x: ox, y: cy, dur: 1.5, rate: 60, max: 40, tail: 0.5, spawn: s => { if (s.t > 0.45) return null; const an = s.R() * TAU, sp = r * (1.1 + s.R() * 1.6); return { x: ox, y: cy - 4, vx: Math.cos(an) * sp, vy: Math.sin(an) * sp * 0.7, life: 1.2, rot: s.R() * 6, heart: s.R() > 0.7 }; },
      step: (i, dt) => { const d = Math.max(0, 1 - 2.6 * dt), sx = -i.vy, sy = i.vx; i.vx = i.vx * d + sx * 0.9 * dt; i.vy = i.vy * d + sy * 0.9 * dt; }, drawItem: (ctx, x, y, i) => { ctx.globalAlpha = 1 - ease.in(clamp((i.age / i.life - 0.55) / 0.45)); if (i.heart) bmp(ctx, x, y, HEART_S, PAL.lust, 1); else petal(ctx, x, y, i.rot + i.age * 6, RP.lust); } }));
    m.burst({ x: ox, y: cy, n: 24, speed: r * 1.2, ramp: RP.lust, shape: 'smoke', size: 3, s1: 6, life: 0.9, glow: 0 });
  });
};
