// PRIDE: golden radiance, crowns, mirrors, heraldic shields. Every skill is composed differently.
import { RP, PAL, Anim, Swarm, bmp, CROWN, SHIELD, star, mirror, body, rc, TAU, clamp, ease, pline, pdisc, pring, px } from './lib.js';
export const cast = {}, ground = {}, proj = {};

cast.sin_pride_01 = c => { // Hubris Smite: three escalating golden cleaves, last one crowned
  const { m, K, ox, oy, a, P, T } = c, r = T(P.range) + 8, y = oy + 4;
  for (let i = 0; i < 3; i++) m.later(i * 0.11, () => {
    const d = i % 2 ? -1 : 1, rr = r + i * 4;
    m.add(new K.Crescent(m, { x: ox, y, angle: a, r: rr, arc: P.arc * Math.PI / 180, thick: 6 + i * 2, dir: d, el: 'holy', dur: 0.26 + i * 0.04, seed: c.seed + i }));
    for (const e of [-1, 1]) { const ea = a + e * P.arc * Math.PI / 360; m.add(new Anim({ x: ox + Math.cos(ea) * rr, y: y + Math.sin(ea) * rr, dur: 0.2, render: (ctx, x, yy, s) => { ctx.globalAlpha = 1 - s.k; star(ctx, x, yy, 2 + i, rc(RP.pride, 0.95)); } })); }
    m.burst({ x: ox + Math.cos(a) * rr, y: y + Math.sin(a) * rr, n: 4 + i * 2, a, spread: 1.4, speed: 70 + i * 20, el: 'holy', size: 1, life: 0.3 });
  });
  m.later(0.24, () => { const hx = ox + Math.cos(a) * (r + 6), hy = y + Math.sin(a) * (r + 6);
    m.add(new K.Rays(m, { x: hx, y: hy, el: 'holy', n: 10, r: 26, dur: 0.25 }));
    m.add(new Anim({ x: hx, y: hy - 6, vy: -22, dur: 0.5, render: (ctx, x, yy, s) => { ctx.globalAlpha = 1 - ease.in(s.k); bmp(ctx, x, yy, CROWN, PAL.pride, 1); } })); });
};

cast.sin_pride_02 = c => { // Unbowed Stance: heraldic shield slams down, gold plates orbit for the whole duration
  const { m, K, p, ox, oy, P } = c, dur = P.dur;
  m.add(new K.Dome(m, { x: ox, y: oy, el: 'holy', r: 16, dur, follow: p }));
  m.add(new K.Ring(m, { x: ox, y: oy + 6, el: 'holy', r: 26, flat: 0.5, n: 2, dur: 0.5 }));
  m.add(new Anim({ x: ox, y: oy, follow: p, dy: -6, dur: 1.1, render: (ctx, x, y, s) => { const k = s.k, drop = ease.out(clamp(k * 4)), sc = k < 0.3 ? 3 : 2; ctx.globalAlpha = 1 - ease.in(clamp((k - 0.55) / 0.45)); bmp(ctx, x, y - 32 * (1 - drop) - 4, SHIELD, PAL.pride, sc); if (k > 0.22 && k < 0.4) star(ctx, x, y, 8, '#fff'); } }));
  m.later(0.2, () => { m.burst({ x: ox, y: oy, n: 14, speed: 70, el: 'holy', up: 40 }); m.add(new K.Rays(m, { x: ox, y: oy, el: 'holy', n: 10, r: 24, dur: 0.22 })); });
  m.add(new Anim({ x: ox, y: oy, follow: p, dy: -6, dur, render: (ctx, x, y, s) => {
    const fade = clamp((dur - s.t) / 0.5) * clamp(s.t * 3);
    for (let i = 0; i < 4; i++) { const an = s.t * 1.4 + i * TAU / 4, px_ = x + Math.cos(an) * 17, py = y + Math.sin(an) * 17 * 0.8; ctx.globalAlpha = fade * (Math.sin(an) > 0 ? 1 : 0.6); ctx.fillStyle = '#3a2a08'; ctx.fillRect(Math.round(px_) - 2, Math.round(py) - 4, 5, 9); ctx.fillStyle = rc(RP.pride, 0.6); ctx.fillRect(Math.round(px_) - 1, Math.round(py) - 3, 3, 7); ctx.fillStyle = rc(RP.pride, 0.95); ctx.fillRect(Math.round(px_) - 1, Math.round(py) - 3, 1, 3); } } }));
};

cast.sin_pride_03 = c => { // Crown of Pride: a crown is lowered onto the head and keeps hovering for the buff duration
  const { m, K, p, ox, oy, P } = c, dur = P.dur;
  m.add(new K.Ring(m, { x: ox, y: oy + 6, el: 'holy', r: 26, flat: 0.5, n: 2, dur: 0.6 }));
  m.add(new Anim({ x: ox, y: oy, follow: p, dy: -6, dur, render: (ctx, x, y, s) => {
    const t = s.t, drop = ease.out(clamp(t / 0.45)), sc = t < 0.5 ? 2 : 1, fade = clamp((dur - t) / 0.5), yy = y - 16 - 44 * (1 - drop) + (t > 0.5 ? Math.sin(t * 3) * 1 : 0);
    ctx.globalAlpha = fade; if (t > 0.4) { const g = 0.5 + 0.5 * Math.sin(t * 4); pring(ctx, x, yy + 2, 7 + g * 2, rc(RP.pride, 0.55), 1.4, 1, 3 + g); }
    bmp(ctx, x, yy, CROWN, PAL.pride, sc); if (t > 0.42 && t < 0.62) { ctx.globalAlpha = 1 - (t - 0.42) / 0.2; star(ctx, x, yy, 10, '#fff'); } } }));
  m.later(0.45, () => { m.add(new K.Rays(m, { x: ox, y: oy - 20, el: 'holy', n: 12, r: 22, dur: 0.3 })); m.burst({ x: ox, y: oy - 18, n: 14, speed: 60, el: 'holy', shape: 'plus' }); });
  m.add(new Swarm({ x: ox, y: oy, follow: p, dy: -6, dur, rate: 3, max: 12, spawn: s => ({ x: s.options.x + (s.R() - 0.5) * 16, y: s.options.y - 18 + s.R() * 4, vy: -8, life: 0.7 }), drawItem: (ctx, x, y, i) => { ctx.globalAlpha = 1 - i.age / i.life; star(ctx, x, y, 1, rc(RP.pride, 0.9)); } }));
};

cast.sin_pride_04 = c => { // Challenge the Heavens: light shaft to the sky, chevrons drag foes inward, banner ring holds the radius
  const { m, K, p, ox, oy, P, T } = c, r = T(P.radius), dur = P.dur;
  m.add(new K.Pillar(m, { x: ox, y: oy + 6, el: 'holy', h: 210, w: 9, dur: 0.7 }));
  m.add(new K.Ring(m, { x: ox, y: oy + 6, el: 'holy', r, n: 2, thick: 3, dur: 0.55 }));
  m.add(new Anim({ x: ox, y: oy + 6, dur: 1.9, render: (ctx, x, y, s) => {
    for (let w = 0; w < 3; w++) { const k = clamp((s.t - w * 0.55) / 0.55); if (k <= 0 || k >= 1) continue; const rr = r * (1 - ease.in(k) * 0.8) + 8; ctx.globalAlpha = Math.sin(k * Math.PI);
      for (let i = 0; i < 10; i++) { const an = i / 10 * TAU + w * 0.3, cx = x + Math.cos(an) * rr, cy = y + Math.sin(an) * rr, dx = -Math.cos(an), dy = -Math.sin(an), nx = -dy, ny = dx;
        pline(ctx, cx - dx * 6 + nx * 5, cy - dy * 6 + ny * 5, cx, cy, 2, rc(RP.pride, 0.8)); pline(ctx, cx - dx * 6 - nx * 5, cy - dy * 6 - ny * 5, cx, cy, 2, rc(RP.pride, 0.8)); px(ctx, cx - 1, cy - 1, 3, rc(RP.pride, 0.99)); } } } }));
  m.add(new Anim({ x: ox, y: oy + 6, follow: p, dy: 0, dur, render: (ctx, x, y, s) => { // lingering taunt boundary
    const fade = clamp((dur - s.t) / 0.5), pulse = (s.t % 1); ctx.globalAlpha = fade * 0.85; pring(ctx, x, y, r, rc(RP.pride, 0.7), 1.2, 1, r, 0, TAU, 4); ctx.globalAlpha = fade * 0.4; pring(ctx, x, y, r - 2, rc(RP.pride, 0.3), 1.4, 1);
    ctx.globalAlpha = fade * (1 - pulse) * 0.7; pring(ctx, x, y, r * (1 - pulse * 0.25), rc(RP.pride, 0.9), 1.4, 1);
    ctx.globalAlpha = fade; for (let i = 0; i < 6; i++) { const an = i / 6 * TAU + 0.5, bx = Math.round(x + Math.cos(an) * r), by = Math.round(y + Math.sin(an) * r), fl = Math.sin(s.t * 6 + i) > 0 ? 1 : 0; ctx.fillStyle = rc(RP.pride, 0.15); ctx.fillRect(bx, by - 9, 1, 10); ctx.fillStyle = rc(RP.pride, 0.75); for (let q = 0; q < 4; q++) ctx.fillRect(bx + 1, by - 9 + q, 5 - q - fl * (q > 1 ? 1 : 0), 1); px(ctx, bx, by - 10, 2, rc(RP.pride, 0.99)); } } }));
};

cast.sin_pride_05 = c => { // Radiant Judgment telegraph: sun-sigil on the ground, a halo descends from the sky onto the target
  const { m, K, tx, ty, P, T } = c, r = T(P.radius), d = P.delay;
  m.add(new K.Glyph(m, { x: tx, y: ty, el: 'holy', r, sides: 8, dur: d + 0.1, spin: 1.6, flat: 1 }));
  m.add(new Anim({ x: tx, y: ty, dur: d + 0.05, layer: 'front', render: (ctx, x, y, s) => { const k = clamp(s.t / d), e = ease.in(k);
    ctx.globalAlpha = 0.25 + 0.5 * e; pring(ctx, x, y, r * (1.5 - 0.5 * e), rc(RP.pride, 0.9), 1.5, 1, r * (1.5 - 0.5 * e));
    const hy = y - 130 * (1 - e), hr = r * 0.5; ctx.globalAlpha = 0.9; pring(ctx, x, hy, hr, rc(RP.pride, 0.99), 1.2, 2, hr * 0.35); pring(ctx, x, hy, hr + 2, rc(RP.pride, 0.4), 1.2, 1, hr * 0.35 + 1);
    ctx.globalAlpha = 0.18 + 0.3 * e; ctx.fillStyle = rc(RP.pride, 0.6); for (let yy = hy; yy < y; yy += 2) { const u = (yy - hy) / Math.max(1, y - hy), w = hr * (0.4 + 0.6 * u); ctx.fillRect(Math.round(x - w), Math.round(yy), 1, 1); ctx.fillRect(Math.round(x + w), Math.round(yy), 1, 1); } } }));
};
ground.sin_pride_05 = c => { // Radiant Judgment strike
  const { m, K, tx, ty, P, T } = c, r = T(P.radius);
  m.add(new K.Pillar(m, { x: tx, y: ty, el: 'holy', h: 180, w: r * 0.5, dur: 0.6 }));
  m.add(new K.Flash(m, { x: tx, y: ty, el: 'holy', r: 22, dur: 0.26 }));
  m.add(new K.Ring(m, { x: tx, y: ty, el: 'holy', r, n: 2, thick: 3, dur: 0.55 }));
  m.add(new Anim({ x: tx, y: ty, dur: 0.45, render: (ctx, x, y, s) => { const k = s.k, L = r * (0.4 + ease.out4(k) * 0.65); ctx.globalAlpha = 1 - k;
    for (let i = 0; i < 12; i++) { const an = i / 12 * TAU + 0.2; pline(ctx, x + Math.cos(an) * L * 0.3, y + Math.sin(an) * L * 0.3, x + Math.cos(an) * L, y + Math.sin(an) * L, i % 2 ? 1 : 2, rc(RP.pride, i % 2 ? 0.7 : 0.95)); } if (k < 0.5) star(ctx, x, y, Math.round(14 * (1 - k * 2)), '#fff'); } }));
  m.burst({ x: tx, y: ty, n: 22, speed: r * 1.5, el: 'holy', up: 80, shape: 'plus' });
};

cast.sin_pride_06 = c => { // Arrogant Strike: rapier of light, a flash mark on each pierced foe lane
  const { m, K, ox, oy, a, P, T } = c, L = T(P.range) + 4, y = oy + 4, ca = Math.cos(a), sa = Math.sin(a), nx = -sa, ny = ca;
  m.add(new K.Lance(m, { x: ox, y, angle: a, len: L, w: 5, ramp: RP.pride, dur: 0.28 }));
  for (const o of [-5, 5]) m.add(new K.Lance(m, { x: ox + nx * o, y: y + ny * o, angle: a, len: L * 0.92, w: 1, ramp: RP.steel, dur: 0.2 }));
  for (let i = 0; i < P.pierce; i++) { const d = L * (0.25 + 0.75 * (i + 1) / P.pierce) - 4; m.later(0.03 + i * 0.045, () => {
    m.add(new Anim({ x: ox + ca * d, y: y + sa * d, dur: 0.24, render: (ctx, x, yy, s) => { const k = s.k, r = 2 + Math.round(5 * (1 - k)); ctx.globalAlpha = 1 - k; star(ctx, x, yy, r, '#fff'); pline(ctx, x + nx * 7 * (1 - k), yy + ny * 7 * (1 - k), x - nx * 7 * (1 - k), yy - ny * 7 * (1 - k), 1, rc(RP.pride, 0.9)); } }));
    m.burst({ x: ox + ca * d, y: y + sa * d, n: 4, a: a + Math.PI / 2, spread: 2.4, speed: 60, el: 'holy', size: 1, life: 0.25 }); }); }
  m.add(new Anim({ x: ox, y, dur: 0.32, render: (ctx, x, yy, s) => { const k = s.k; ctx.globalAlpha = 1 - k; for (let i = 0; i < 3; i++) { const d = (0.2 + i * 0.28 + k * 0.3) * L; const cx = x + ca * d, cy = yy + sa * d; pline(ctx, cx - ca * 5 + nx * 5, cy - sa * 5 + ny * 5, cx, cy, 1, rc(RP.pride, 0.75)); pline(ctx, cx - ca * 5 - nx * 5, cy - sa * 5 - ny * 5, cx, cy, 1, rc(RP.pride, 0.75)); } } }));
  m.burst({ x: ox + ca * L, y: y + sa * L, n: 8, a, spread: 1.2, speed: 100, el: 'holy', size: 1, life: 0.3 });
};

cast.sin_pride_07 = c => { // Mirror of Vanity: a hand mirror flips in, then three mirror shards orbit and glint until they shatter
  const { m, K, p, ox, oy, a, P } = c, dur = P.dur;
  m.add(new K.Ring(m, { x: ox, y: oy + 6, el: 'arcane', r: 24, flat: 0.5, n: 2, dur: 0.5 }));
  m.add(new Anim({ x: ox, y: oy, follow: p, dy: -6, dur, render: (ctx, x, y, s) => {
    const t = s.t, k = clamp(t / 0.7), fade = clamp((dur - t) / 0.6);
    for (let i = 0; i < 3; i++) { const an = t * 1.9 + i * TAU / 3, ex = ease.out(k), fx = x + Math.cos(a) * 14, fy = y + Math.sin(a) * 6;
      const ox_ = lerp2(fx, x + Math.cos(an) * 18, ex), oy_ = lerp2(fy, y + Math.sin(an) * 12, ex), sz = lerp2(7, 3, ex), dep = Math.sin(an) > 0 || k < 1 ? 1 : 0.55;
      ctx.globalAlpha = fade * dep; mirror(ctx, ox_, oy_, Math.round(sz), Math.round(sz * 1.5), t + i * 0.4, RP.pride, RP.glass); }
    if (k < 1 && k > 0.25 && k < 0.45) star(ctx, x + Math.cos(a) * 14, y + Math.sin(a) * 6, 6, '#fff'); } }));
  m.later(dur - 0.15, () => m.burst({ x: p.x, y: p.y - 6, n: 18, speed: 90, el: 'arcane', shape: 'shard', size: 2, life: 0.5 }));
};
const lerp2 = (a, b, t) => a + (b - a) * t;

cast.sin_pride_08 = c => { // Proud Charge: golden knight echoes along the path, shield-wedge chevrons, dust
  const { m, K, ox, oy, a, P, T } = c, L = T(P.dist), ca = Math.cos(a), sa = Math.sin(a), y = oy;
  m.add(new K.Streak(m, { x: ox, y: y + 4, angle: a, len: L, ramp: RP.pride, dur: 0.3 }));
  for (let i = 0; i < 4; i++) { const d = L * i / 4; m.later(i * 0.035, () => m.add(new Anim({ x: ox + ca * d, y: y + sa * d, dur: 0.34, render: (ctx, x, yy, s) => { ctx.globalAlpha = 0.65 * (1 - s.k); body(ctx, x, yy, rc(RP.pride, 0.55), ca >= 0 ? 1 : -1, rc(RP.pride, 0.95)); } }))); }
  m.add(new Anim({ x: ox, y: y + 2, dur: 0.4, render: (ctx, x, yy, s) => { ctx.globalAlpha = 1 - s.k; for (let i = 0; i < 4; i++) { const d = L * (0.15 + i * 0.22) * (0.8 + s.k * 0.2), cx = x + ca * d, cy = yy + sa * d;
    pline(ctx, cx - ca * 5 - sa * 5, cy - sa * 5 + ca * 5, cx, cy, 1, rc(RP.pride, 0.9)); pline(ctx, cx - ca * 5 + sa * 5, cy - sa * 5 - ca * 5, cx, cy, 1, rc(RP.pride, 0.9)); } } }));
  for (let i = 0; i < 5; i++) m.burst({ x: ox + ca * L * i / 5, y: y + 8, n: 2, a: a + Math.PI, spread: 1.6, speed: 30, el: 'earth', shape: 'smoke', size: 2, s1: 3, life: 0.4, glow: 0, ramp: ['#6a5a30', '#a89050', '#d8c080', '#f0e0a0', '#fff4c8'] });
  m.later(0.12, () => { m.add(new K.Flash(m, { x: ox + ca * L, y, el: 'holy', r: 8, dur: 0.2 })); m.add(new K.Ring(m, { x: ox + ca * L, y: y + 6, el: 'holy', r: 18, flat: 0.5, dur: 0.3 })); });
};

cast.sin_pride_10 = c => { // Sovereign's Decree: a giant crown is raised, flares, and the whole radius is judged by 8 pillars + sun rays
  const { m, K, ox, oy, P, T } = c, r = T(P.radius);
  m.add(new K.Glyph(m, { x: ox, y: oy + 6, el: 'holy', r: r * 0.95, sides: 12, dur: 1.1, spin: 1.2, flat: 1 }));
  m.add(new Anim({ x: ox, y: oy, dur: 0.75, render: (ctx, x, y, s) => { const t = s.t, rise = ease.out(clamp(t / 0.25)), fl = t > 0.25 ? clamp(1 - (t - 0.25) / 0.2) : 0; ctx.globalAlpha = t < 0.5 ? 1 : 1 - (t - 0.5) / 0.25;
    bmp(ctx, x, y - 14 - 26 * rise, CROWN, PAL.pride, 3); if (fl > 0) star(ctx, x, y - 40, Math.round(22 * fl) + 2, '#fff'); } }));
  m.later(0.25, () => {
    m.add(new K.Pillar(m, { x: ox, y: oy + 6, el: 'holy', h: 190, w: 20, dur: 0.6 }));
    m.add(new K.Flash(m, { x: ox, y: oy + 2, el: 'holy', r: 26, dur: 0.3 }));
    m.add(new K.Ring(m, { x: ox, y: oy + 6, el: 'holy', r, n: 3, thick: 3, dur: 0.65 }));
    m.add(new Anim({ x: ox, y: oy + 6, dur: 0.5, render: (ctx, x, y, s) => { const k = s.k, L = r * (0.3 + ease.out4(k) * 0.75); ctx.globalAlpha = 1 - k; for (let i = 0; i < 16; i++) { const an = i / 16 * TAU; pline(ctx, x + Math.cos(an) * L * 0.25, y + Math.sin(an) * L * 0.25, x + Math.cos(an) * L, y + Math.sin(an) * L, i % 2 ? 1 : 2, rc(RP.pride, i % 2 ? 0.65 : 0.99)); } } }));
    m.burst({ x: ox, y: oy, n: 30, speed: r * 1.3, el: 'holy', up: 80, shape: 'plus' });
    for (let i = 0; i < 8; i++) { const an = i / 8 * TAU + 0.4; m.later(0.07 + i * 0.05, () => m.add(new K.Pillar(m, { x: ox + Math.cos(an) * r * 0.72, y: oy + 6 + Math.sin(an) * r * 0.72, el: 'holy', h: 90, w: 8, dur: 0.45 }))); }
  });
};
