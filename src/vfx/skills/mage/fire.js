// Fire group: Fireball, Flame Wave, Fire Wall, Meteor, Armageddon
import { TAU, clamp, lerp, ease, ramp, px, pline, pdisc, pring, C, live, flame, dither, star4, rnd } from './common.js';
const FR = ramp('fire');
export const cast = {}, ground = {}, proj = {};

// ---- a01 Fireball: 3 piercing flame balls with licking tails; burn lick on impact
cast.mage_a01 = c => {
  const { m, K, P, a } = c, n = P.count || 3, sp = (P.spread || 20) * Math.PI / 180, tx = c.ox + Math.cos(a) * 8, ty = c.oy + Math.sin(a) * 8;
  m.add(new K.Flash(m, { x: tx, y: ty, el: 'fire', r: 5, dur: .16 }));
  for (let i = 0; i < n; i++) { const aa = a + (i / (n - 1) - 0.5) * sp; m.add(new K.Lance(m, { x: tx, y: ty, angle: aa, len: 20, w: 3, el: 'fire', dur: .2 })); }
  m.burst({ x: tx, y: ty, n: 8, a, spread: sp + .6, speed: 70, el: 'fire', size: 2, life: .35 });
};
proj.mage_a01 = {
  draw(ctx, pr, x, y, t) {
    const tr = pr.trail || [], ph = pr.t * 30;
    for (let i = 0; i < tr.length; i++) { const q = tr[i], u = (i + 1) / tr.length, X = x + q.x - pr.x, Y = y + q.y - pr.y + Math.sin(ph + i * 1.7) * 1.2; pdisc(ctx, X, Y, Math.max(1, Math.round(1 + u * 2.4)), FR[u > .66 ? 3 : u > .33 ? 2 : 1]); }
    pdisc(ctx, x, y, 4, FR[1]); pdisc(ctx, x, y, 3, FR[2]); pdisc(ctx, x + Math.cos(pr.a) * .5, y, 2, FR[3]); px(ctx, x - 1, y - 1, 2, FR[4]);
    const f = Math.sin(ph) > 0 ? 1 : -1; px(ctx, x - Math.cos(pr.a) * 6 + f, y - Math.sin(pr.a) * 6 - 3, 1, FR[3]); px(ctx, x - 2 * f, y - 5, 1, FR[2]);
  },
  trail(g, pr, dt) { const m = g.fxm; pr._e = (pr._e || 0) + dt; if (pr._e < .035) return; pr._e = 0; m.burst({ x: pr.x, y: pr.y, n: 1, a: pr.a + Math.PI, spread: 1.2, speed: 20, el: 'fire', size: 1, life: .45, up: 14 }); if (m.R() < .3) m.burst({ x: pr.x, y: pr.y, n: 1, speed: 8, el: 'fire', shape: 'smoke', size: 2, s1: 3, life: .4, glow: 0, ramp: ['#1a0a08', '#3a2018', '#5a3a30', '#7a5a50'] }); },
  impact(g, pr, x, y) {
    const m = g.fxm; m.burst({ x, y, n: 9, speed: 80, a: pr.a, spread: 2.4, el: 'fire', size: 2, life: .4, up: 20 });
    live(m, { el: 'fire', dur: .5, x, y, draw(ctx, ox, oy, f) { const k = f.k; ctx.globalAlpha = 1 - k * k; pdisc(ctx, x - ox, y - oy, Math.round(5 * (1 - k)) + 1, FR[3]); ctx.globalAlpha = 1; const h = Math.round(11 * Math.sin(Math.min(1, k * 2.4) * Math.PI * .6) * (1 - k * .6)); flame(ctx, x - ox - 3, y - oy + 2, h, 2, f.t, FR, 1); flame(ctx, x - ox + 3, y - oy + 2, Math.round(h * .8), 2, f.t, FR, 4); } });
  },
};

// ---- a02 Flame Wave: ring of fire sweeping out of the caster, tongues at the wave front, scorched heat floor
cast.mage_a02 = c => {
  const { m, p, P } = c, R = c.T(P.radius), x = p.x, y = p.y; let sc = null;
  live(m, { el: 'fire', dur: .95, layer: 'both',
    init(f) { m.burst({ x, y, n: 34, speed: R * 3.2, el: 'fire', size: 2, up: 16, life: .5 }); f.st.sc = []; for (let i = 0; i < 7; i++) f.st.sc.push([f.R() * TAU, .25 + f.R() * .7, f.R() * 6]); },
    draw(ctx, ox, oy, f, layer) {
      const k = f.k, kk = clamp(k / .5), r = Math.max(2, R * ease.out4(kk)), fade = 1 - ease.in(clamp((k - .5) / .5)), X = x - ox, Y = y - oy;
      if (layer === 'back') { ctx.globalAlpha = .55 * fade; dither(ctx, X, Y, Math.round(r), FR[1], .45); ctx.globalAlpha = fade; pring(ctx, X, Y, r - 1, FR[3], 1.1, 2); pring(ctx, X, Y, r - 4, FR[2], 1.3, 1); pring(ctx, X, Y, r - 8, FR[1], 1.6, 1, r - 8, 0, TAU, 2); ctx.globalAlpha = 1; return; }
      const n = Math.max(8, Math.floor(TAU * r / 5.5)); ctx.globalAlpha = fade;
      for (let i = 0; i < n; i++) { const a = i / n * TAU + .2, nz = .55 + .45 * Math.sin(i * 7.3 + f.t * 24), h = Math.round((6 + 11 * nz) * Math.min(1, kk * 2.5) * (1 - clamp((k - .3) / .7) * .8)); if (h < 2) continue; flame(ctx, X + Math.cos(a) * r, Y + Math.sin(a) * r, h, 2.5, f.t, FR, i); if (i % 2 === 0 && r > 14) flame(ctx, X + Math.cos(a) * (r - 7), Y + Math.sin(a) * (r - 7), Math.round(h * .55), 2, f.t, FR, i + 3); }
      ctx.globalAlpha = clamp((k - .35) * 2) * (1 - k) * 1.4; for (const [a, d, ph] of f.st.sc) flame(ctx, X + Math.cos(a) * R * d, Y + Math.sin(a) * R * d, 7, 2, f.t, FR, ph); ctx.globalAlpha = 1;
    } });
};

// ---- a03 Fire Wall: ring of tall flame columns erupting around the target circle, filled by lower flames
const wallPts = (R, seed) => { const o = []; let s = seed; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 16; i++) { const a = r() * TAU, d = Math.sqrt(r()) * R * .8; o.push([Math.cos(a) * d, Math.sin(a) * d, 12 + r() * 8, r() * 6]); } return o; };
cast.mage_a03 = c => {
  const { m, P, tx, ty } = c, R = c.T(P.radius), dl = P.delay || .7;
  live(m, { el: 'fire', dur: dl + .05, layer: 'back', draw(ctx, ox, oy, f) {
    const k = f.k, X = tx - ox, Y = ty - oy, n = 18; ctx.globalAlpha = .35 + .4 * k; pring(ctx, X, Y, R, FR[2], 1.4, 1, R, f.t * .8, f.t * .8 + TAU, 3);
    ctx.globalAlpha = 1; for (let i = 0; i < n; i++) { const a = i / n * TAU, h = Math.round(2 + 9 * k * (.6 + .4 * Math.sin(i * 3 + f.t * 20))); flame(ctx, X + Math.cos(a) * R, Y + Math.sin(a) * R, h, 1.5, f.t, FR, i); }
    ctx.globalAlpha = .18 * k; dither(ctx, X, Y, R - 2, FR[1], .3); ctx.globalAlpha = 1; } });
};
ground.mage_a03 = c => {
  const { m, P, tx, ty, seed } = c, R = c.T(P.radius), pts = wallPts(R, seed);
  m.burst({ x: tx, y: ty, n: 24, speed: R * 1.6, el: 'fire', size: 2, up: 40 });
  live(m, { el: 'fire', dur: 1.9, layer: 'back', draw(ctx, ox, oy, f) { const k = f.k, fade = 1 - ease.in(clamp((k - .6) / .4)); ctx.globalAlpha = .6 * fade; dither(ctx, tx - ox, ty - oy, R, '#2a0a08', .5); ctx.globalAlpha = .8 * fade; pring(ctx, tx - ox, ty - oy, R - 1, FR[1], 1.2, 1); ctx.globalAlpha = 1; } });
  live(m, { el: 'fire', dur: 1.9, layer: 'both', draw(ctx, ox, oy, f, layer) {
    const k = f.k, grow = ease.out4(clamp(f.t / .18)), fade = 1 - ease.in(clamp((k - .62) / .38)), n = 20, front = layer === 'front'; ctx.globalAlpha = fade;
    for (let i = 0; i < n; i++) { const a = i / n * TAU; const isFront = Math.sin(a) >= 0; if (isFront !== front) continue; const h = Math.round((30 + 8 * Math.sin(i * 2.7 + f.t * 11)) * grow); flame(ctx, tx - ox + Math.cos(a) * R, ty - oy + Math.sin(a) * R, h, 4, f.t, FR, i); }
    if (front) for (const [x, y, h, ph] of pts) flame(ctx, tx - ox + x, ty - oy + y, Math.round(h * grow * (.8 + .2 * Math.sin(f.t * 9 + ph))), 3, f.t, FR, ph);
    ctx.globalAlpha = 1; },
    tick(f, dt) { if (f.R() < .5 && f.t < 1.5) { const a = f.R() * TAU; m.emit({ x: tx + Math.cos(a) * R * f.R(), y: ty + Math.sin(a) * R * f.R(), vx: 0, vy: -26, life: .8, s0: 1, ramp: FR, shape: 'ember', glow: .5, g: -20, drag: 1 }); } } });
};

// ---- a04 Meteor: shadow telegraph, one big rock with burning sheath, crater with glowing cracks
function rock(ctx, x, y, dx, dy, s, t, tail) {
  for (let i = tail; i >= 1; i--) { const u = i / tail, X = x + dx * i * 3, Y = y + dy * i * 3 + Math.sin(t * 30 + i) * .8; pdisc(ctx, X, Y, Math.max(1, Math.round(s * (1 - u * .8))), FR[u > .7 ? 1 : u > .35 ? 2 : 3], u > .5 ? .6 : 0); }
  pdisc(ctx, x, y, s + 2, FR[2]); pdisc(ctx, x, y, s, '#3a2018'); pdisc(ctx, x - 1, y - 1, Math.max(1, s - 2), '#6a4430');
  px(ctx, x + 1, y, 2, FR[3]); px(ctx, x - 2, y + 2, 1, FR[3]); px(ctx, x - s + 1, y - s + 2, 1, FR[4]);
}
cast.mage_a04 = c => {
  const { m, P, tx, ty } = c, R = c.T(P.radius), dl = P.delay || .85;
  live(m, { el: 'fire', dur: dl, layer: 'back', draw(ctx, ox, oy, f) {
    const k = f.k, X = tx - ox, Y = ty - oy; ctx.globalAlpha = .5 * k; pdisc(ctx, X, Y, Math.round(R * (.3 + .7 * ease.out(k))), '#1a0808', .55); ctx.globalAlpha = .85;
    pring(ctx, X, Y, R, FR[2], 1.4, 1, R, f.t * 1.5, f.t * 1.5 + TAU, 4); pring(ctx, X, Y, R * (1 - k * .85), FR[3], 1.2, 1);
    for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + .78; pline(ctx, X + Math.cos(a) * 4, Y + Math.sin(a) * 4, X + Math.cos(a) * 10, Y + Math.sin(a) * 10, 1, FR[3]); } ctx.globalAlpha = 1; } });
};
ground.mage_a04 = c => {
  const { m, P, tx, ty } = c, R = c.T(P.radius), FALL = .32, fx = 64, fy = -176, L = Math.hypot(fx, fy), dx = fx / L, dy = fy / L; let landed = false;
  live(m, { el: 'fire', dur: 2.0, layer: 'both',
    tick(f) { if (!landed && f.t >= FALL) { landed = true; m.add(new c.K.Ring(m, { x: tx, y: ty, el: 'fire', r: R, n: 2, thick: 3, dur: .45 })); m.add(new c.K.Flash(m, { x: tx, y: ty - 4, el: 'fire', r: 16, dur: .24 })); m.burst({ x: tx, y: ty, n: 30, speed: R * 3.4, el: 'fire', up: 70, size: 2 }); m.burst({ x: tx, y: ty, n: 12, speed: R * 2, el: 'earth', shape: 'chunk', up: 90 }); m.burst({ x: tx, y: ty, n: 10, speed: R, el: 'fire', shape: 'smoke', size: 4, s1: 7, life: 1, glow: 0, ramp: ['#1a0a08', '#3a2018', '#5a3a30', '#7a5a50'] }); c.g.shake?.(.3, 5); }
      if (landed && f.R() < .35 && f.t < 1.5) m.emit({ x: tx + (f.R() - .5) * R * 1.4, y: ty + (f.R() - .5) * R * 1.4, vy: -22, life: .7, s0: 1, ramp: FR, shape: 'ember', glow: .5, g: -18, drag: 1 }); },
    draw(ctx, ox, oy, f, layer) {
      const X = tx - ox, Y = ty - oy;
      if (f.t < FALL) { if (layer !== 'front') return; const u = f.t / FALL, q = u * u * .4 + u * .6, mx = X + fx * (1 - q), my = Y + fy * (1 - q); rock(ctx, mx, my, dx, dy, 9, f.t, 11); return; }
      const t = f.t - FALL, fade = 1 - ease.in(clamp((t - 1.0) / .7));
      if (layer === 'back') { ctx.globalAlpha = .8 * fade; pdisc(ctx, X, Y, Math.round(R * .62), '#1a0a08'); pdisc(ctx, X, Y, Math.round(R * .62) - 3, '#2a1410'); ctx.globalAlpha = fade; for (let i = 0; i < 9; i++) { const a = i * 0.7 + 0.3, l = R * (.3 + .3 * ((i * 37) % 10) / 10) * ease.out(clamp(t * 4)), g = .55 + .45 * Math.sin(f.t * 9 + i); jag(ctx, f.R, X, Y, X + Math.cos(a) * l, Y + Math.sin(a) * l, 5, 1.4, 1, FR[g > .7 ? 3 : 2]); } pdisc(ctx, X, Y, 4, FR[3], .6); ctx.globalAlpha = 1; return; }
      const grow = ease.out4(clamp(t / .35)); ctx.globalAlpha = (1 - ease.in(clamp(t / .6)));
      const rr = R * .9 * grow; for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, h = Math.round((18 + 8 * Math.sin(i * 5.1 + f.t * 20)) * (1 - clamp(t / .7) * .8)); flame(ctx, X + Math.cos(a) * rr, Y + Math.sin(a) * rr, h, 3, f.t, FR, i); }
      ctx.globalAlpha = 1;
    } });
  function jag(ctx, R_, x0, y0, x1, y1, seg, amp, w, col) { const L2 = Math.hypot(x1 - x0, y1 - y0), n = Math.max(2, Math.round(L2 / seg)); let a = x0, b = y0; for (let i = 1; i <= n; i++) { const tt = i / n, X = x0 + (x1 - x0) * tt + Math.sin(i * 12.9 + x1) * amp, Y = y0 + (y1 - y0) * tt + Math.cos(i * 7.7 + y1) * amp; pline(ctx, a, b, X, Y, w, col); a = X; b = Y; } }
};

// ---- u01 Armageddon: sky of burning meteors over a huge circle, one giant one in the middle
const armPts = (R, seed) => { const o = []; let s = seed * 7 + 3; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 9; i++) { const a = r() * TAU, d = (.3 + Math.sqrt(r()) * .7) * R; o.push([Math.cos(a) * d, Math.sin(a) * d, r() * .1, 4 + (r() * 2 | 0)]); } return o; };
cast.mage_u01 = c => {
  const { m, P, tx, ty, seed } = c, R = c.T(P.radius), pts = armPts(R, seed), dl = P.delay || .4;
  live(m, { el: 'fire', dur: dl + .1, layer: 'back', draw(ctx, ox, oy, f) {
    const k = f.k, X = tx - ox, Y = ty - oy; ctx.globalAlpha = .4 * k; pdisc(ctx, X, Y, R, '#200808', .5); ctx.globalAlpha = .9;
    pring(ctx, X, Y, R, FR[3], 1.3, 2, R, f.t * 2, f.t * 2 + TAU, 3); pring(ctx, X, Y, R * .62, FR[2], 1.5, 1, R * .62, -f.t * 3, -f.t * 3 + TAU, 3);
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + f.t * 1.2, b = (i + 2) / 6 * TAU + f.t * 1.2; pline(ctx, X + Math.cos(a) * R * .62, Y + Math.sin(a) * R * .62, X + Math.cos(b) * R * .62, Y + Math.sin(b) * R * .62, 1, FR[2]); }
    for (const [x, y, , s] of pts) { ctx.globalAlpha = .6 * k; pdisc(ctx, X + x, Y + y, s, '#100404'); ctx.globalAlpha = 1; star4(ctx, X + x, Y + y, 2, FR[3]); } ctx.globalAlpha = 1; } });
};
ground.mage_u01 = c => {
  const { m, P, tx, ty, seed } = c, R = c.T(P.radius), pts = armPts(R, seed), fx = 70, fy = -190, L = Math.hypot(fx, fy), dx = fx / L, dy = fy / L, landed = new Set(), BIG = .32;
  const boom = (x, y, s) => { m.add(new c.K.Flash(m, { x, y, el: 'fire', r: s * 2, dur: .2 })); m.add(new c.K.Ring(m, { x, y, el: 'fire', r: s * 5, thick: 2, dur: .4 })); m.burst({ x, y, n: 8, speed: 80, el: 'fire', up: 50, size: 2 }); };
  live(m, { el: 'fire', dur: 2.6, layer: 'both',
    tick(f) {
      pts.forEach((q, i) => { const land = .2 + q[2] + i * .012; if (!landed.has(i) && f.t >= land) { landed.add(i); boom(tx + q[0], ty + q[1], q[3]); f.st['b' + i] = f.t; } });
      if (!landed.has('big') && f.t >= BIG) { landed.add('big'); m.add(new c.K.Flash(m, { x: tx, y: ty - 6, el: 'fire', r: 30, dur: .35 })); m.add(new c.K.Ring(m, { x: tx, y: ty, el: 'fire', r: R, n: 3, thick: 3, dur: .6 })); m.add(new c.K.Blast(m, { x: tx, y: ty, el: 'fire', r: R * .8, dur: .8, seed, rise: 14 })); m.burst({ x: tx, y: ty, n: 46, speed: R * 3, el: 'fire', up: 80, size: 2 }); m.burst({ x: tx, y: ty, n: 16, speed: R * 1.8, el: 'earth', shape: 'chunk', up: 110 }); c.g.shake?.(.5, 8); }
      if (landed.has('big') && f.R() < .5 && f.t < 2.0) { const a = f.R() * TAU, d = Math.sqrt(f.R()) * R; m.emit({ x: tx + Math.cos(a) * d, y: ty + Math.sin(a) * d, vy: -24, life: .8, s0: 1, ramp: FR, shape: 'ember', glow: .5, g: -18, drag: 1 }); } },
    draw(ctx, ox, oy, f, layer) {
      const X = tx - ox, Y = ty - oy, t = f.t;
      if (layer === 'back') { if (t < BIG) return; const fade = 1 - ease.in(clamp((t - 1.4) / 1.2)); ctx.globalAlpha = .75 * fade; pdisc(ctx, X, Y, Math.round(R * .9), '#1a0808', .7); pdisc(ctx, X, Y, Math.round(R * .5), '#2a1008'); ctx.globalAlpha = fade; for (let i = 0; i < 12; i++) { const a = i * .55, l = R * .85 * ease.out(clamp((t - BIG) * 3)), g = .5 + .5 * Math.sin(t * 8 + i); let x0 = X, y0 = Y; const n = 6; for (let j = 1; j <= n; j++) { const q = j / n, x1 = X + Math.cos(a) * l * q + Math.sin(i * 9 + j * 3) * 2, y1 = Y + Math.sin(a) * l * q + Math.cos(i * 5 + j * 4) * 2; pline(ctx, x0, y0, x1, y1, 1, FR[g > .6 ? 3 : 2]); x0 = x1; y0 = y1; } } ctx.globalAlpha = 1; return; }
      if (layer !== 'front') return;
      if (t < BIG) { const u = t / BIG, q = u * u * .4 + u * .6; rock(ctx, X + fx * (1 - q), Y + fy * (1 - q), dx, dy, 12, t, 14); }
      pts.forEach((q, i) => { const land = .2 + q[2] + i * .012, st = land - .18; if (t < st || t >= land) { if (f.st['b' + i] != null) { const u = t - f.st['b' + i]; if (u < .6) { ctx.globalAlpha = 1 - u / .6; flame(ctx, X + q[0], Y + q[1], Math.round(14 * Math.min(1, u * 8)), 3, t, FR, i); ctx.globalAlpha = 1; } } return; } const u = (t - st) / .18, e = u * u; rock(ctx, X + q[0] + fx * .7 * (1 - e), Y + q[1] + fy * .7 * (1 - e), dx, dy, q[3] - 2, t, 6); });
      if (t >= BIG) { const u = t - BIG, fade = 1 - ease.in(clamp((u - .5) / .9)); ctx.globalAlpha = fade * (u < .15 ? 1 : .9); const rr = R * .82 * ease.out4(clamp(u / .3)); for (let i = 0; i < 22; i++) { const a = i / 22 * TAU, h = Math.round((26 + 12 * Math.sin(i * 4.1 + t * 18)) * (1 - clamp(u / 1.1) * .5)); flame(ctx, X + Math.cos(a) * rr, Y + Math.sin(a) * rr, h, 4, t, FR, i); } for (let i = 0; i < 10; i++) { const a = i * 2.4, d = R * .5 * Math.sqrt((i + .5) / 10); flame(ctx, X + Math.cos(a) * d, Y + Math.sin(a) * d, Math.round(16 + 6 * Math.sin(t * 12 + i)), 3, t, FR, i + 2); } ctx.globalAlpha = 1; }
    } });
};
