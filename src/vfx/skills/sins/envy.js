// ENVY: sickly green, stolen copies of the caster, staring eyes, mirror glass, mimic echoes.
import { RP, PAL, EYE_ENVY, Anim, Swarm, bmp, eye, body, star, sword, rc, bez, targetsIn, TAU, clamp, ease, pline, pdisc, pring, px } from './lib.js';
export const cast = {}, ground = {}, proj = {};
const hash = n => { n = Math.imul(n ^ (n >>> 15), 2246822519); n ^= n >>> 13; return ((n >>> 0) % 1000) / 1000; };

cast.sin_envy_01 = c => { // Mimic Stance: a green copy peels off, then trails the player as a delayed echo for 16s
  const { m, K, p, ox, oy, P } = c, dur = P.dur, hist = [];
  m.add(new K.Ring(m, { x: ox, y: oy + 6, ramp: RP.envy, r: 22, flat: 0.5, n: 2, dur: 0.5 }));
  m.add(new Anim({ x: ox, y: oy, follow: p, dy: -6, dur, step: (s, dt) => { hist.push([s.t, p.x, p.y - 6]); while (hist.length > 1 && hist[1][0] < s.t - 0.3) hist.shift(); }, render: (ctx, x, y, s) => {
    const t = s.t, fade = clamp((dur - t) / 0.6), pk = ease.out(clamp(t / 0.35)); let gx = x - 7 * pk, gy = y + 1; if (t > 0.35) { const h = hist[0]; if (h) { gx = x + (h[1] - p.x); gy = y + (h[2] - (p.y - 6)); } if (Math.abs(gx - x) < 6) gx = x - 7 + Math.sin(t * 2) * 1.5; }
    const fl = Math.sin(t * 17) > 0.7 ? 0.3 : 0.7; ctx.globalAlpha = fade * fl; body(ctx, gx, gy, rc(RP.envy, 0.5), -1, rc(RP.envy, 0.95));
    if (Math.sin(t * 5.3) > 0.93) { ctx.globalAlpha = fade * 0.8; for (let i = 0; i < 3; i++) pline(ctx, gx - 9, gy - 10 + i * 7, gx + 9, gy - 10 + i * 7, 1, rc(RP.envy, 0.95)); }
    ctx.globalAlpha = fade * 0.5; pring(ctx, x, y + 6, 14, rc(RP.envy, 0.6), 1.6, 1, 6, 0, TAU, 3); } }));
  m.burst({ x: ox, y: oy, n: 12, speed: 50, ramp: RP.envy, shape: 'star', life: 0.5 });
};

cast.sin_envy_02 = c => { // Stolen Strength: eyes blink open on the victims, green vitality is pulled out and flows into the caster; power chevrons rise
  const { m, K, p, ox, oy, P, T } = c, r = T(P.radius), tg = targetsIn(c, r);
  m.add(new Anim({ x: ox, y: oy, follow: p, dy: -6, dur: 1.2, render: (ctx, x, y, s) => { const t = s.t, S = q => [x + q[0] - s.options.x, y + q[1] - s.options.y];
    ctx.globalAlpha = 0.65 * (1 - s.k); pring(ctx, x, y + 6, r * (1 - ease.in(s.k) * 0.45), rc(RP.envy, 0.75), 1.6, 1, r * (1 - ease.in(s.k) * 0.45), 0, TAU, 3);
    tg.forEach((q, ti) => { const e = S(q), st = ti * 0.04; const op = Math.sin(clamp((t - st) / 0.35) * Math.PI); if (op > 0) { ctx.globalAlpha = 1; eye(ctx, e[0], e[1] - 12, 4, op, EYE_ENVY); }
      for (let j = 0; j < 4; j++) { const u = clamp((t - 0.15 - st - j * 0.08) / 0.5); if (u <= 0 || u >= 1) continue; const mid = [(q[0] + ox) / 2 + Math.sin(j * 2) * 12, (q[1] + oy) / 2 - 10], b = S(bez(q, mid, [p.x, p.y - 8], ease.in(u))); ctx.globalAlpha = 1; pdisc(ctx, b[0], b[1], 2, rc(RP.envy, 0.8)); px(ctx, b[0] - 1, b[1] - 1, 1, '#fff'); ctx.globalAlpha = 0.4; pdisc(ctx, b[0] + 2, b[1] + 1, 1, rc(RP.envy, 0.5)); } });
    if (t > 0.5) for (let i = 0; i < 3; i++) { const u = ((t - 0.5) * 1.6 + i / 3) % 1; ctx.globalAlpha = Math.sin(u * Math.PI); const cx = x + (i - 1) * 7, cy = y - 8 - u * 22; pline(ctx, cx - 3, cy + 2, cx, cy - 1, 1, rc(RP.envy, 0.95)); pline(ctx, cx + 3, cy + 2, cx, cy - 1, 1, rc(RP.envy, 0.95)); } } }));
  m.later(0.6, () => m.add(new K.Flash(m, { x: p.x, y: p.y - 6, ramp: RP.envy, r: 8, dur: 0.22 })));
};

proj.sin_envy_03 = { // Green Glare: a glaring eye flies; glow wake; impact: the eye slams shut (blind)
  draw(ctx, pr, x, y, t) { const a = pr.a || 0; ctx.globalAlpha = 0.4; pline(ctx, x - Math.cos(a) * 14, y - Math.sin(a) * 14, x, y, 4, rc(RP.envy, 0.35)); ctx.globalAlpha = 0.25; pdisc(ctx, x, y, 7, rc(RP.envy, 0.5), 0.5); ctx.globalAlpha = 1; eye(ctx, x, y, 5, 0.9 + Math.sin(t * 20) * 0.1, EYE_ENVY, { x: Math.cos(a), y: Math.sin(a) }); },
  trail(g, pr, dt) { pr._tr = (pr._tr || 0) + dt; if (pr._tr < 0.03) return; pr._tr = 0; g.fxm.burst({ x: pr.x, y: pr.y, n: 1, a: (pr.a || 0) + Math.PI, spread: 0.6, speed: 18, ramp: RP.envy, shape: 'bubble', size: 1, life: 0.4, glow: 0.4 }); },
  impact(g, pr, x, y) { const m = g.fxm; m.add(new Anim({ x, y, dur: 0.4, render: (ctx, sx, sy, s) => { ctx.globalAlpha = 1 - ease.in(s.k); eye(ctx, sx, sy - 2, 5, 1 - ease.out(clamp(s.k * 2.2)), EYE_ENVY); if (s.k < 0.35) star(ctx, sx, sy, 3, rc(RP.envy, 0.99)); } })); m.burst({ x, y, n: 7, speed: 55, ramp: RP.envy, shape: 'bubble', size: 2, life: 0.45 }); },
};
cast.sin_envy_03 = c => { // twin eyes snap open in front of the caster and fire
  const { m, ox, oy, a, P } = c, n = P.count, sp = P.spread * Math.PI / 180;
  m.add(new Anim({ x: ox, y: oy, dur: 0.28, render: (ctx, x, y, s) => { ctx.globalAlpha = 1 - ease.in(s.k); for (let i = 0; i < n; i++) { const an = a + (i - (n - 1) / 2) * sp * 1.6, d = 10 + s.k * 8; eye(ctx, x + Math.cos(an) * d, y - 4 + Math.sin(an) * d, 4, Math.sin(clamp(s.k * 1.6) * Math.PI), EYE_ENVY, { x: Math.cos(a), y: 0 }); pline(ctx, x + Math.cos(an) * (d + 5), y - 4 + Math.sin(an) * (d + 5), x + Math.cos(an) * (d + 22 * s.k), y - 4 + Math.sin(an) * (d + 22 * s.k), 1, rc(RP.envy, 0.9)); } } }));
  m.burst({ x: ox + Math.cos(a) * 8, y: oy + Math.sin(a) * 8, n: 6, a, spread: 0.8, speed: 70, ramp: RP.envy, size: 1, life: 0.3 });
};

cast.sin_envy_04 = c => { // Covet: a ring of green eyes opens around the whole 7-tile radius, all staring at the caster, until the taunt ends
  const { m, K, p, ox, oy, P, T } = c, r = T(P.radius), dur = P.dur, N = 12;
  m.add(new K.Ring(m, { x: ox, y: oy + 6, ramp: RP.envy, r, n: 2, thick: 3, dur: 0.6 })); m.add(new K.Flash(m, { x: ox, y: oy, ramp: RP.envy, r: 10, dur: 0.2 }));
  m.add(new Anim({ x: ox, y: oy + 4, follow: p, dy: 4, dur, render: (ctx, x, y, s) => { const t = s.t, fade = clamp((dur - t) / 0.5);
    for (let i = 0; i < N; i++) { const an = i / N * TAU + t * 0.08, ex = x + Math.cos(an) * r, ey = y + Math.sin(an) * r, open = ease.out(clamp((t - 0.1 - i * 0.04) / 0.3)) * (Math.sin(t * 0.9 + i * 2.1) > 0.93 ? 0.15 : 1) * fade, lk = { x: -Math.cos(an), y: -Math.sin(an) };
      ctx.globalAlpha = 0.35 * open; pline(ctx, ex + lk.x * 8, ey + lk.y * 8, ex + lk.x * 26, ey + lk.y * 26, 1, rc(RP.envy, 0.7)); ctx.globalAlpha = fade; eye(ctx, ex, ey, 6, open, EYE_ENVY, lk); if (open > 0.5) { ctx.globalAlpha = 0.5 * fade; pring(ctx, ex, ey, 9 + Math.sin(t * 4 + i) * 1, rc(RP.envy, 0.45), 2, 1, 5); } }
    ctx.globalAlpha = fade * 0.4; pring(ctx, x, y, r, rc(RP.envy, 0.55), 1.4, 1, r, 0, TAU, 4); } }));
};

cast.sin_envy_05 = c => { // Mirror Strike: the cut is answered by its reflection - a glass pane flashes at the tip and a mirrored cleave comes back
  const { m, K, ox, oy, a, P, T } = c, r = T(P.range) + 6, arc = P.arc * Math.PI / 180, y = oy + 4, ca = Math.cos(a), sa = Math.sin(a);
  m.add(new K.Crescent(m, { x: ox, y, angle: a, r, arc, thick: 7, dir: 1, el: 'arcane', dur: 0.28, seed: c.seed }));
  m.later(0.1, () => m.add(new K.Crescent(m, { x: ox, y, angle: a, r: r + 2, arc, thick: 6, dir: -1, ramp: RP.envy, dur: 0.28, seed: c.seed + 3 })));
  m.add(new Anim({ x: ox + ca * (r + 8), y: y + sa * (r + 8), dur: 0.42, render: (ctx, sx, sy, s) => { const k = s.k, h = 20 * ease.out(clamp(k * 5)), nx = -sa, ny = ca; ctx.globalAlpha = 1 - ease.in(clamp((k - 0.4) / 0.6));
    pline(ctx, sx + nx * h, sy + ny * h, sx - nx * h, sy - ny * h, 3, rc(RP.glass, 0.45)); pline(ctx, sx + nx * h, sy + ny * h, sx - nx * h, sy - ny * h, 1, '#fff');
    for (let i = 0; i < 3; i++) { const q = (i - 1) * h * 0.6; pline(ctx, sx + nx * q, sy + ny * q, sx + nx * q + ca * 7 * (i - 1), sy + ny * q + sa * 7 * (i - 1), 1, rc(RP.glass, 0.8)); }
    if (k > 0.1 && k < 0.3) star(ctx, sx, sy, 5, rc(RP.arcane, 0.99)); } }));
  m.burst({ x: ox + ca * (r + 8), y: y + sa * (r + 8), n: 10, speed: 80, ramp: RP.glass, shape: 'shard', size: 2, life: 0.45 });
};

cast.sin_envy_06 = c => { // Jealous Fury: a toxic blast, an enraged eye above the head and claw-triples ripping out to the full radius
  const { m, K, ox, oy, P, T } = c, r = T(P.radius), cy = oy + 4;
  m.add(new K.Blast(m, { x: ox, y: cy, ramp: RP.envy, r: r * 0.85, dur: 0.7, seed: c.seed, lobes: 10 })); m.add(new K.Ring(m, { x: ox, y: cy, ramp: RP.envy, r, n: 2, thick: 3, dur: 0.55 }));
  m.add(new Anim({ x: ox, y: oy, dur: 0.55, render: (ctx, x, y, s) => { const t = s.t, k = s.k; ctx.globalAlpha = 1 - ease.in(clamp((k - 0.5) / 0.5)); eye(ctx, x, y - 24, 8, Math.min(1, t / 0.08) * 0.8, { lid: '#041008', white: '#f8e0a0', iris: '#e82020', pupil: '#041008' }, { x: 0, y: 0 });
    pline(ctx, x - 10, y - 33, x - 1, y - 29, 2, '#041008'); pline(ctx, x + 10, y - 33, x + 1, y - 29, 2, '#041008');
    ctx.globalAlpha = 1 - k; for (let i = 0; i < 8; i++) { const an = i / 8 * TAU + 0.2, L = r * (0.35 + ease.out4(k) * 0.65); for (let j = -1; j <= 1; j++) { const nx = -Math.sin(an) * j * 4, ny = Math.cos(an) * j * 4; pline(ctx, x + Math.cos(an) * L * 0.55 + nx, y + 4 + Math.sin(an) * L * 0.55 + ny, x + Math.cos(an) * L + nx * 1.3, y + 4 + Math.sin(an) * L + ny * 1.3, 1, rc(RP.envy, j === 0 ? 0.99 : 0.7)); } } } }));
  m.burst({ x: ox, y: cy, n: 18, speed: r * 1.4, ramp: RP.envy, shape: 'bubble', size: 2, life: 0.7 });
};

cast.sin_envy_07 = c => { // Borrowed Blade: three phantom swords are copied out of a glyph and plant themselves around the caster
  const { m, K, ox, oy, P } = c, N = P.count;
  m.add(new K.Glyph(m, { x: ox, y: oy + 6, ramp: RP.envy, r: 28, sides: 3, dur: 1.0, spin: 2 }));
  m.add(new Anim({ x: ox, y: oy + 6, dur: 1.4, render: (ctx, x, y, s) => { const t = s.t, fade = 1 - ease.in(clamp((t - 1.0) / 0.4));
    for (let i = 0; i < N; i++) { const an = i / N * TAU - Math.PI / 2 + 0.5, bx = x + Math.cos(an) * 24, by = y + Math.sin(an) * 14, u = ease.out(clamp((t - i * 0.1) / 0.35)), ghost = clamp((t - i * 0.1 - 0.25) / 0.2);
      ctx.globalAlpha = fade * 0.5 * (1 - ghost); sword(ctx, bx - 3, by - 20 * u + 2, -Math.PI / 2, 14, RP.envy); ctx.globalAlpha = fade * (u > 0 ? 1 : 0); sword(ctx, bx, by - 22 * u + 22 * (1 - u) * 0 - 2, -Math.PI / 2, 15, RP.arcane); pring(ctx, bx, by, 4 + u * 3, rc(RP.envy, 0.7), 1.6, 1, 2); if (t > i * 0.1 + 0.3 && t < i * 0.1 + 0.45) star(ctx, bx, by - 20, 4, '#fff'); } } }));
  m.burst({ x: ox, y: oy + 4, n: 14, speed: 60, up: 50, ramp: RP.arcane, shape: 'star', rx: 40 });
};

cast.sin_envy_08 = c => { // Usurp Step: the caster's old self is left behind as a green copy that dissolves; swap-arrows mark the exchange
  const { m, K, ox, oy, a, P, T } = c, L = T(P.dist), ca = Math.cos(a), sa = Math.sin(a), ex = ox + ca * L, ey = oy + sa * L;
  m.add(new K.Streak(m, { x: ox, y: oy + 4, angle: a, len: L, ramp: RP.envy, dur: 0.3 }));
  m.add(new Anim({ x: ox, y: oy, dur: 0.8, render: (ctx, x, y, s) => { const t = s.t, k = s.k; ctx.save(); ctx.beginPath(); ctx.rect(x - 14, y - 16, 28, 26); ctx.clip();
    for (let yy = -16; yy < 10; yy++) for (let xx = -8; xx < 8; xx += 2) { if (hash(yy * 31 + xx * 7 + 999) < k * 1.15) continue; ctx.globalAlpha = 0.6 * (1 - k * 0.6) * (hash(yy * 13 + (t * 20 | 0)) > 0.2 ? 1 : 0.4); ctx.fillStyle = rc(RP.envy, 0.45 + hash(xx + yy * 5) * 0.5); ctx.fillRect(Math.round(x + xx), Math.round(y + yy), 2, 1); } ctx.restore();
    ctx.globalAlpha = 1 - k; body(ctx, x, y, rc(RP.envy, 0.45), 1, rc(RP.envy, 0.95)); } }));
  m.add(new Anim({ x: ox, y: oy, dur: 0.5, render: (ctx, x, y, s) => { const k = s.k, mx = x + ca * L / 2, my = y + sa * L / 2 - 14; ctx.globalAlpha = 1 - k; for (const d of [1, -1]) { for (let i = 0; i < 12; i++) { const u = i / 12 * ease.out(clamp(k * 2.5)), q = bez([x + ca * 10 * (d > 0 ? 1 : 0) + (d < 0 ? ca * L - ca * 10 : 0), y + sa * 4], [mx, my + (d < 0 ? 26 : 0)], [x + ca * (d > 0 ? L - 8 : 8), y + sa * 4], u); px(ctx, q[0], q[1], 2, rc(RP.envy, 0.9)); } } } }));
  m.later(0.1, () => { m.add(new K.Flash(m, { x: ex, y: ey, ramp: RP.envy, r: 8, dur: 0.22 })); m.add(new K.Ring(m, { x: ex, y: ey + 6, ramp: RP.envy, r: 20, flat: 0.5, dur: 0.35 })); m.burst({ x: ex, y: ey, n: 10, speed: 60, ramp: RP.envy, shape: 'star', life: 0.45 }); });
};

cast.sin_envy_10 = c => { // Shadow Reflection: the glass cracks and six dark copies of the caster step out into a hexagon, linked by green threads
  const { m, K, p, ox, oy, P } = c, N = P.count, R0 = 32, dur = 1.9;
  m.add(new K.Glyph(m, { x: ox, y: oy + 6, ramp: RP.envy, r: R0 + 8, sides: 6, dur: 1.4, spin: 1.6 })); m.add(new K.Flash(m, { x: ox, y: oy, ramp: RP.glass, r: 14, dur: 0.25 }));
  m.add(new Anim({ x: ox, y: oy, dur, render: (ctx, x, y, s) => { const t = s.t, fade = 1 - ease.in(clamp((t - 1.3) / 0.6)), P_ = [];
    for (let i = 0; i < N; i++) { const an = i / N * TAU + Math.PI / 6, u = ease.out(clamp((t - 0.05 - i * 0.06) / 0.35)); P_.push([x + Math.cos(an) * R0 * u, y + 2 + Math.sin(an) * R0 * 0.75 * u, u, an]); }
    ctx.globalAlpha = fade * 0.5 * clamp((t - 0.4) * 3); for (let i = 0; i < N; i++) { const q = P_[i], w = P_[(i + 2) % N]; pline(ctx, q[0], q[1] - 6, w[0], w[1] - 6, 1, rc(RP.envy, 0.7)); }
    P_.slice().sort((q, w) => q[1] - w[1]).forEach(q => { if (q[2] <= 0) return; const rev = clamp((t - 0.1) / 0.3); ctx.save(); ctx.beginPath(); ctx.rect(q[0] - 12, q[1] - 14 - 4, 24, 26 * Math.min(1, 0.3 + rev)); ctx.clip(); ctx.globalAlpha = fade * (Math.sin(t * 22 + q[3] * 5) > 0.85 ? 0.5 : 0.9); body(ctx, q[0], q[1], '#14081e', Math.cos(q[3]) > 0 ? 1 : -1, rc(RP.envy, 0.8)); ctx.restore(); ctx.globalAlpha = fade * 0.9; px(ctx, q[0] - 2, q[1] - 10, 2, rc(RP.envy, 0.99)); px(ctx, q[0] + 1, q[1] - 10, 2, rc(RP.envy, 0.99)); }); } }));
  m.burst({ x: ox, y: oy, n: 16, speed: 90, ramp: RP.glass, shape: 'shard', size: 2, life: 0.5 });
};
