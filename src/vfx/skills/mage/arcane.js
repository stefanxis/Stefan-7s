// Arcane group: Arcane Missiles/Orb, Mana Beam, Starfall, Mana Shield, Time Warp, Mana Surge, Magic Barrage, Disintegrate,
// Spell Echo, Elemental Convergence, Silence Pulse, Tempest of Stars, Time Stop, Blink, Phase Shift
import { TAU, clamp, lerp, ease, ramp, px, pline, pdisc, pring, C, live, jag, star4, dither, prng, hs } from './common.js';
const AR = ramp('arcane');
export const cast = {}, ground = {}, proj = {};
const pent = (ctx, X, Y, r, rot, col) => { for (let i = 0; i < 5; i++) { const a = rot + i * TAU * 2 / 5, b = rot + (i + 1) * TAU * 2 / 5; pline(ctx, X + Math.cos(a) * r, Y + Math.sin(a) * r, X + Math.cos(b) * r, Y + Math.sin(b) * r, 1, col); } };
const ghost = (ctx, x, y, col, scan, off = 0) => { for (let j = 0; j < 15; j++) { if (scan && j % 2) continue; const w = j < 5 ? 3 : 4; ctx.fillStyle = col; ctx.fillRect(Math.round(x - w + off), Math.round(y - 14 + j), w * 2, 1); } };

// ---- a13 Arcane Missiles: one nimble homing seeker, wiggling stardust ribbon
cast.mage_a13 = c => {
  const { m, a } = c, X = c.ox + Math.cos(a) * 9, Y = c.oy + Math.sin(a) * 9;
  live(m, { el: 'arcane', dur: .3, draw(ctx, ox, oy, f) { const k = f.k; ctx.globalAlpha = 1 - k; pring(ctx, X - ox, Y - oy, 3 + 7 * ease.out(k), AR[3], 1.2, 1); star4(ctx, X - ox, Y - oy, Math.round(4 * (1 - k)) + 1, AR[4]); ctx.globalAlpha = 1; } });
};
proj.mage_a13 = {
  draw(ctx, pr, x, y, t) {
    const tr = pr.trail || [], a = pr.a, nx = -Math.sin(a), ny = Math.cos(a);
    for (let i = 0; i < tr.length; i++) { const q = tr[i], u = (i + 1) / tr.length, w = Math.sin(pr.t * 22 - i * 1.3) * 3 * (1 - u * .4); px(ctx, x + q.x - pr.x + nx * w, y + q.y - pr.y + ny * w, u > .5 ? 2 : 1, AR[u > .7 ? 3 : 2]); }
    pdisc(ctx, x, y, 3, AR[2]); pdisc(ctx, x, y, 2, AR[3]); px(ctx, x, y, 1, '#fff');
    const b = pr.t * 14; for (let i = 0; i < 2; i++) { const q = b + i * Math.PI; px(ctx, x + Math.cos(q) * 5, y + Math.sin(q) * 5, 1, AR[4]); }
  },
  trail(g, pr, dt) { pr._e = (pr._e || 0) + dt; if (pr._e < .05) return; pr._e = 0; g.fxm.burst({ x: pr.x, y: pr.y, n: 1, speed: 10, rx: 4, ry: 4, el: 'arcane', shape: 'star', life: .4, size: 1 }); },
  impact(g, pr, x, y) { live(g.fxm, { el: 'arcane', dur: .3, draw(ctx, ox, oy, f) { const k = f.k; ctx.globalAlpha = 1 - k; star4(ctx, x - ox, y - oy, Math.round(3 + 8 * ease.out(k)), AR[3], '#fff'); pring(ctx, x - ox, y - oy, 3 + 12 * ease.out(k), AR[2], 1.2, 1); ctx.globalAlpha = 1; } }); g.fxm.burst({ x, y, n: 6, speed: 60, el: 'arcane', shape: 'star', life: .4 }); },
};

// ---- a14 Arcane Orb: three heavier mana spheres wrapped in a tilted ring with orbiting motes
cast.mage_a14 = c => {
  const { m, a, P } = c, n = P.count || 3, sp = (P.spread || 14) * Math.PI / 180, X = c.ox + Math.cos(a) * 9, Y = c.oy + Math.sin(a) * 9;
  for (let i = 0; i < n; i++) { const aa = a + (i / (n - 1) - .5) * sp * 2.2; m.add(new c.K.Flash(m, { x: X + Math.cos(aa) * 8, y: Y + Math.sin(aa) * 8, el: 'arcane', r: 5, dur: .2 })); }
  live(m, { el: 'arcane', dur: .35, draw(ctx, ox, oy, f) { const k = f.k; ctx.globalAlpha = 1 - k; pring(ctx, X - ox, Y - oy, 8 + 6 * k, AR[3], 1.2, 1, (8 + 6 * k) * .45, f.t * 4, f.t * 4 + TAU, 2); ctx.globalAlpha = 1; } });
};
proj.mage_a14 = {
  draw(ctx, pr, x, y, t) {
    pdisc(ctx, x, y, 5, AR[1]); pdisc(ctx, x, y, 4, AR[2]); pdisc(ctx, x - 1, y - 1, 2, AR[3]); px(ctx, x - 2, y - 2, 1, '#fff');
    const tilt = Math.sin(pr.t * 3) * .5 + .6; for (let k = 0; k < 24; k++) { const a = pr.t * 8 + k / 24 * TAU, X = x + Math.cos(a) * 8, Y = y + Math.sin(a) * 8 * tilt * .6 + Math.cos(a) * 1; if (k % 2 === 0 || Math.sin(a) > 0) px(ctx, X, Y, 1, Math.sin(a) > 0 ? AR[4] : AR[2]); }
    for (let i = 0; i < 3; i++) { const a = -pr.t * 5 + i * 2.1; px(ctx, x + Math.cos(a) * 6, y + Math.sin(a) * 6, 2, AR[3]); }
  },
  trail(g, pr, dt) { pr._e = (pr._e || 0) + dt; if (pr._e < .06) return; pr._e = 0; const r = g.fxm.R; const x = pr.x, y = pr.y; live(g.fxm, { el: 'arcane', dur: .3, draw(ctx, ox, oy, f) { ctx.globalAlpha = (1 - f.k) * .8; pring(ctx, x - ox, y - oy, 7 - 4 * f.k, AR[2], 1.4, 1); ctx.globalAlpha = 1; } }); },
  impact(g, pr, x, y) { const m = g.fxm; live(m, { el: 'arcane', dur: .4, draw(ctx, ox, oy, f) { const k = f.k, e = ease.out(k); ctx.globalAlpha = 1 - k; pdisc(ctx, x - ox, y - oy, Math.round(6 * (1 - k)) + 1, AR[4]); pring(ctx, x - ox, y - oy, 4 + 16 * e, AR[3], 1.2, 2); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; px(ctx, x - ox + Math.cos(a) * (6 + 14 * e), y - oy + Math.sin(a) * (6 + 14 * e), 2, AR[2]); } ctx.globalAlpha = 1; } }); },
};

// ---- a15 Mana Beam: broad helix of mana, motes flow outward along it
cast.mage_a15 = c => {
  const { m, p, P, a } = c, ca = Math.cos(a), sa = Math.sin(a), len = c.T(P.len), DUR = P.dur || 1.5, nx = -sa, ny = ca;
  live(m, { el: 'arcane', dur: DUR, layer: 'front',
    tick(f, dt) { if (f.t < DUR - .2 && f.R() < dt * 14) m.burst({ x: p.x + ca * len, y: p.y - 6 + sa * len, n: 1, a: a + Math.PI, spread: 2.4, speed: 50, el: 'arcane', shape: 'star', life: .35 }); },
    draw(ctx, ox, oy, f) {
      const t = f.t, fade = clamp((DUR - t) / .2), grow = clamp(t / .1), L = len * grow, sx = p.x + ca * 8 - ox, sy = p.y - 6 + sa * 8 - oy, ex = sx + ca * L, ey = sy + sa * L, pulse = .5 + .5 * Math.sin(t * 20); ctx.globalAlpha = fade * .35;
      for (let d = 0; d < L; d += 2) { const w = 6 + Math.sin(d * .1 - t * 8) * 1.5; ctx.fillStyle = AR[1]; ctx.fillRect(Math.round(sx + ca * d + nx * -w), Math.round(sy + sa * d + ny * -w), 2, 2); ctx.fillRect(Math.round(sx + ca * d + nx * w), Math.round(sy + sa * d + ny * w), 2, 2); }
      ctx.globalAlpha = fade; for (let d = 0; d < L; d += 1) { const ph = d * .16 - t * 20, o1 = Math.sin(ph) * 5, o2 = Math.sin(ph + Math.PI) * 5, z = Math.cos(ph);
        ctx.fillStyle = z > 0 ? AR[4] : AR[3]; ctx.fillRect(Math.round(sx + ca * d + nx * o1), Math.round(sy + sa * d + ny * o1), z > 0 ? 2 : 1, z > 0 ? 2 : 1); ctx.fillStyle = z < 0 ? AR[4] : AR[2]; ctx.fillRect(Math.round(sx + ca * d + nx * o2), Math.round(sy + sa * d + ny * o2), z < 0 ? 2 : 1, z < 0 ? 2 : 1);
        ctx.fillStyle = AR[1]; ctx.fillRect(Math.round(sx + ca * d), Math.round(sy + sa * d), 1, 1); }
      for (let i = 0; i < 9; i++) { const d = ((t * 90 + i * len / 9) % len) * grow; star4(ctx, sx + ca * d, sy + sa * d, 1, '#fff'); }
      pdisc(ctx, sx, sy, 4 + Math.round(pulse * 2), AR[3]); pdisc(ctx, sx, sy, 2, '#fff'); pring(ctx, ex, ey, 6 + pulse * 3, AR[3], 1.2, 1); pdisc(ctx, ex, ey, 3, AR[4]); ctx.globalAlpha = 1; } });
};

// ---- a31 Disintegrate: needle-thin white beam that sheds square pixel debris and dissolves the target end
cast.mage_a31 = c => {
  const { m, p, P, a } = c, ca = Math.cos(a), sa = Math.sin(a), len = c.T(P.len), DUR = P.dur || 1.5, nx = -sa, ny = ca;
  live(m, { el: 'arcane', dur: DUR, layer: 'front',
    draw(ctx, ox, oy, f) {
      const t = f.t, fade = clamp((DUR - t) / .15), grow = clamp(t / .05), L = len * grow, sx = p.x + ca * 8 - ox, sy = p.y - 6 + sa * 8 - oy, ex = sx + ca * L, ey = sy + sa * L, r = prng(Math.floor(t * 30) * 53 + 11); ctx.globalAlpha = fade;
      for (let d = 0; d < L; d++) { if (hs(d * .3 + Math.floor(t * 24)) < .08) continue; const w = 2 + (hs(d + Math.floor(t * 30)) * 2 | 0) * (d > L * .6 ? 1 : 0); ctx.fillStyle = AR[2]; ctx.fillRect(Math.round(sx + ca * d + nx * -w), Math.round(sy + sa * d + ny * -w), 1, 1); ctx.fillRect(Math.round(sx + ca * d + nx * w), Math.round(sy + sa * d + ny * w), 1, 1); ctx.fillStyle = AR[3]; ctx.fillRect(Math.round(sx + ca * d + nx), Math.round(sy + sa * d + ny), 1, 1); ctx.fillRect(Math.round(sx + ca * d - nx), Math.round(sy + sa * d - ny), 1, 1); ctx.fillStyle = '#fff'; ctx.fillRect(Math.round(sx + ca * d), Math.round(sy + sa * d), 1, 1); }
      for (let i = 0; i < 26; i++) { const u = (t * (1.4 + hs(i) * 1.2) + hs(i + 9)) % 1, d = hs(i + 3) * L, off = (hs(i + 5) - .5) * 2 * u * 22; const X = sx + ca * d + nx * off, Y = sy + sa * d + ny * off + u * 6; ctx.globalAlpha = fade * (1 - u); ctx.fillStyle = u < .35 ? AR[4] : u < .7 ? AR[3] : AR[2]; const s = u < .5 ? 2 : 1; ctx.fillRect(Math.round(X), Math.round(Y), s, s); }
      ctx.globalAlpha = fade; for (let i = 0; i < 30; i++) { const a2 = hs(i + 20) * TAU, d2 = hs(i + 40) * 12 * (.4 + ((t * 2 + hs(i)) % 1)); ctx.fillStyle = i % 3 ? AR[3] : AR[4]; ctx.fillRect(Math.round(ex + Math.cos(a2) * d2), Math.round(ey + Math.sin(a2) * d2), 2, 2); }
      pdisc(ctx, sx, sy, 3, AR[3]); px(ctx, sx - 1, sy - 1, 2, '#fff'); star4(ctx, ex, ey, 4, AR[3], '#fff'); ctx.globalAlpha = 1; } });
};

// ---- a16 Starfall: pentagram telegraph, then a handful of stars streak down onto the small circle
const starSpots = (R, seed) => { const o = []; for (let i = 0; i < 6; i++) { const a = hs(seed + i) * TAU, d = (i === 5 ? 0 : .35 + hs(seed + i * 3) * .6) * R; o.push([Math.cos(a) * d, Math.sin(a) * d, i === 5 ? .1 : i * .02, i === 5 ? 5 : 3]); } return o; };
cast.mage_a16 = c => {
  const { m, P, tx, ty } = c, R = c.T(P.radius), dl = P.delay || .4;
  live(m, { el: 'arcane', dur: dl, layer: 'back', draw(ctx, ox, oy, f) { const k = f.k, X = tx - ox, Y = ty - oy; ctx.globalAlpha = .35 * k; dither(ctx, X, Y, R, AR[1], .3); ctx.globalAlpha = .6 + .4 * k; pring(ctx, X, Y, R, AR[3], 1.3, 1); pent(ctx, X, Y, R * .85, f.t * 2 - Math.PI / 2, AR[2]); for (let i = 0; i < 5; i++) { const a = f.t * 2 - Math.PI / 2 + i * TAU / 5; star4(ctx, X + Math.cos(a) * R * .85, Y + Math.sin(a) * R * .85, 1, AR[4]); } ctx.globalAlpha = 1; } });
};
ground.mage_a16 = c => {
  const { m, P, tx, ty, seed } = c, R = c.T(P.radius), sp = starSpots(R, seed), DUR = .9; const hit = new Set();
  live(m, { el: 'arcane', dur: DUR, layer: 'both',
    tick(f) { sp.forEach((q, i) => { if (!hit.has(i) && f.t >= q[2] + .14) { hit.add(i); m.burst({ x: tx + q[0], y: ty + q[1], n: q[3] > 3 ? 18 : 6, speed: q[3] > 3 ? 100 : 60, el: 'arcane', shape: 'star', life: .45, up: 30 }); if (q[3] > 3) { m.add(new c.K.Ring(m, { x: tx, y: ty, el: 'arcane', r: R, n: 2, dur: .45 })); m.add(new c.K.Flash(m, { x: tx, y: ty, el: 'arcane', r: 12, dur: .25 })); } } }); },
    draw(ctx, ox, oy, f, layer) {
      const t = f.t, X = tx - ox, Y = ty - oy, fade = 1 - ease.in(clamp((t - .4) / .5));
      if (layer === 'back') { ctx.globalAlpha = .7 * fade; pdisc(ctx, X, Y, Math.round(R * .75), '#1a0830', .5); pent(ctx, X, Y, R * .8, -Math.PI / 2, AR[3]); ctx.globalAlpha = 1; return; }
      sp.forEach((q, i) => { const u = (t - q[2]) / .14, s = q[3]; if (u < 0) return; if (u < 1) { const x = X + q[0] + 14 * (1 - u), y = Y + q[1] - 120 * (1 - u); pline(ctx, x, y, x + 8, y - 40, Math.max(1, s - 1), AR[2]); pline(ctx, x, y, x + 5, y - 22, 1, AR[4]); star4(ctx, x, y, s + 1, AR[3], '#fff'); } else { const k = clamp((t - q[2] - .14) / .35); ctx.globalAlpha = 1 - k; star4(ctx, X + q[0], Y + q[1], Math.round((s + 3) * (1 - k * .5)), AR[3], '#fff'); if (s > 3) pline(ctx, X + q[0], Y + q[1], X + q[0], Y + q[1] - 60 * (1 - k), 3, AR[2]); ctx.globalAlpha = 1; } }); } });
};

// ---- u03 Tempest of Stars: sky-wide pentagram telegraph, then a rain of dozens of stars across the huge circle
const rain = (R, seed) => { const o = []; for (let i = 0; i < 22; i++) { const a = hs(seed + i * 1.3) * TAU, d = Math.sqrt(hs(seed + i * 2.9)) * R * .95; o.push([Math.cos(a) * d, Math.sin(a) * d, hs(seed + i * 5.1) * .55, 3 + (i % 3)]); } o.push([0, 0, .12, 9]); return o; };
cast.mage_u03 = c => {
  const { m, P, tx, ty, seed } = c, R = c.T(P.radius), dl = P.delay || .7;
  live(m, { el: 'arcane', dur: dl, layer: 'both', draw(ctx, ox, oy, f, layer) {
    const k = f.k, X = tx - ox, Y = ty - oy; if (layer === 'back') { ctx.globalAlpha = .3 * k; dither(ctx, X, Y, R, AR[1], .3); ctx.globalAlpha = .9; pring(ctx, X, Y, R, AR[3], 1.3, 2); pring(ctx, X, Y, R * .8, AR[2], 1.4, 1, R * .8, f.t * 2, f.t * 2 + TAU, 3); pent(ctx, X, Y, R * .78, f.t * 1.4, AR[3]); pent(ctx, X, Y, R * .5, -f.t * 2, AR[2]); ctx.globalAlpha = 1; return; }
    ctx.globalAlpha = k; for (let i = 0; i < 24; i++) { const a = i / 24 * TAU + f.t * .5, tw = Math.sin(f.t * 12 + i * 2) > .2; if (tw) star4(ctx, X + Math.cos(a) * R * (.6 + .4 * hs(i)), Y + Math.sin(a) * R * (.6 + .4 * hs(i)) - 26 - 22 * hs(i + 7), 1 + (i % 3 === 0), AR[4]); } ctx.globalAlpha = 1; } });
};
ground.mage_u03 = c => {
  const { m, P, tx, ty, seed } = c, R = c.T(P.radius), sp = rain(R, seed), DUR = 1.8, hit = new Set(); let boom = false;
  live(m, { el: 'arcane', dur: DUR, layer: 'both',
    tick(f) { sp.forEach((q, i) => { if (!hit.has(i) && f.t >= q[2] + .16) { hit.add(i); const x = tx + q[0], y = ty + q[1]; m.burst({ x, y, n: q[3] > 6 ? 30 : 5, speed: q[3] > 6 ? 140 : 55, el: 'arcane', shape: 'star', life: .5, up: 30 }); m.add(new c.K.Ring(m, { x, y, el: 'arcane', r: q[3] > 6 ? R * .9 : 12, thick: q[3] > 6 ? 3 : 1, dur: q[3] > 6 ? .6 : .3 })); if (q[3] > 6) { m.add(new c.K.Flash(m, { x, y, el: 'arcane', r: 22, dur: .3 })); c.g.shake?.(.4, 6); } } }); },
    draw(ctx, ox, oy, f, layer) {
      const t = f.t, X = tx - ox, Y = ty - oy, fade = 1 - ease.in(clamp((t - 1) / .8));
      if (layer === 'back') { ctx.globalAlpha = .6 * fade; pdisc(ctx, X, Y, Math.round(R * .9), '#1a0830', .5); pring(ctx, X, Y, R, AR[3], 1.2, 1); pent(ctx, X, Y, R * .78, t * .5, AR[3]); ctx.globalAlpha = 1; return; }
      sp.forEach((q, i) => { const u = (t - q[2]) / .16, s = q[3], x0 = X + q[0], y0 = Y + q[1]; if (u < 0) return; if (u < 1) { const x = x0 + 24 * (1 - u), y = y0 - 150 * (1 - u); pline(ctx, x, y, x + 12, y - 54, Math.max(1, s - 2), AR[2]); pline(ctx, x, y, x + 7, y - 30, 1, AR[4]); star4(ctx, x, y, s + 1, AR[3], '#fff'); } else { const k = clamp((t - q[2] - .16) / .5); ctx.globalAlpha = (1 - k) * fade; star4(ctx, x0, y0, Math.round((s + 2) * (1 - k * .5)), AR[3], '#fff'); if (s > 6) pline(ctx, x0, y0, x0, y0 - 120 * (1 - k * .5), 8 * (1 - k) + 1, AR[2]); ctx.globalAlpha = 1; } }); } });
};

// ---- a22 Mana Shield: hexagonal mana lattice bubble with a sweeping glint and orbiting motes
cast.mage_a22 = c => {
  const { m, p, P } = c, DUR = Math.min(P.dur || 14, 14);
  m.add(new c.K.Ring(m, { x: p.x, y: p.y, el: 'arcane', r: 26, flat: .55, dur: .4 })); m.burst({ x: p.x, y: p.y - 8, n: 12, speed: 60, el: 'arcane', shape: 'star', life: .5 });
  live(m, { el: 'arcane', dur: DUR, layer: 'front', draw(ctx, ox, oy, f) {
    const t = f.t, X = p.x - ox, Y = p.y - 8 - oy, R = 16 * ease.out(clamp(t / .25)), fa = clamp((DUR - t) / .5) * (DUR - t < 2 && Math.sin(t * 18) > .7 ? .4 : 1), hr = 4.4, dx = hr * 1.73, dy = hr * 1.5, sw = ((t * 36) % 70) - 35;
    ctx.globalAlpha = fa * .12; pdisc(ctx, X, Y, Math.round(R), AR[1], .5); ctx.globalAlpha = fa * .9; pring(ctx, X, Y, R, AR[3], 1.1, 1, R * 1.12);
    for (let row = -4; row <= 4; row++) for (let col = -4; col <= 4; col++) { const cx = col * dx + (row & 1 ? dx / 2 : 0), cy = row * dy; if (Math.hypot(cx, cy / 1.12) > R - hr * .6) continue; const b = Math.max(0, 1 - Math.abs(cx + cy * .6 - sw) / 9); ctx.globalAlpha = fa * (.3 + .6 * b); const col_ = b > .5 ? AR[4] : b > .15 ? AR[3] : AR[2];
      for (let i = 0; i < 6; i++) { const a1 = Math.PI / 6 + i * Math.PI / 3, a2 = a1 + Math.PI / 3; pline(ctx, X + cx + Math.cos(a1) * hr * .95, Y + cy + Math.sin(a1) * hr * .95, X + cx + Math.cos(a2) * hr * .95, Y + cy + Math.sin(a2) * hr * .95, 1, col_); } }
    ctx.globalAlpha = fa; for (let i = 0; i < 3; i++) { const a = t * 2.2 + i * TAU / 3; px(ctx, X + Math.cos(a) * (R + 2), Y + Math.sin(a) * (R + 2) * 1.1, 2, AR[4]); } ctx.globalAlpha = 1; } });
};

// ---- a24 Time Warp: a spiral of time winds in at the feet; ripples pulse outward and speed streaks trail behind
cast.mage_a24 = c => {
  const { m, p, P } = c, DUR = Math.min(P.dur || 12, 12);
  live(m, { el: 'arcane', dur: .6, layer: 'back', draw(ctx, ox, oy, f) { const k = f.k, X = p.x - ox, Y = p.y - oy; ctx.globalAlpha = 1 - ease.in(k); for (let arm = 0; arm < 3; arm++) for (let i = 0; i < 40; i++) { const u = i / 40, r = 34 * (1 - u) * (1 - k * .6) + 2, a = arm * TAU / 3 + u * 6 + k * 10; px(ctx, X + Math.cos(a) * r, Y + Math.sin(a) * r * .55, u > .6 ? 2 : 1, AR[2 + (u > .5 ? 1 : 0)]); } ctx.globalAlpha = 1; } });
  let lx = p.x, ly = p.y;
  live(m, { el: 'arcane', dur: DUR, layer: 'both',
    tick(f, dt) { const d = Math.hypot(p.x - lx, p.y - ly); if (d > .4 && f.R() < .8) m.burst({ x: p.x, y: p.y - 4 + f.R() * 4, n: 1, a: Math.atan2(ly - p.y, lx - p.x), spread: .4, speed: 40, el: 'arcane', shape: 'spark', life: .25, glow: .3 }); lx = p.x; ly = p.y; },
    draw(ctx, ox, oy, f, layer) {
      const t = f.t, fa = clamp((DUR - t) / .5), X = p.x - ox, Y = p.y - oy; if (layer !== 'back') return; ctx.globalAlpha = fa * .85;
      for (let j = 0; j < 2; j++) { const rr = 13 + j * 5, sp = (j ? -1 : 1) * (4 - j), a0 = t * sp; for (let s = 0; s < 3; s++) pring(ctx, X, Y, rr, AR[3 - j], 1.3, 2, rr * .5, a0 + s * TAU / 3, a0 + s * TAU / 3 + 1.2); }
      const k = (t % 1.1) / 1.1; ctx.globalAlpha = fa * (1 - k) * .7; pring(ctx, X, Y, 10 + 24 * k, AR[2], 1.4, 1, (10 + 24 * k) * .5, 0, TAU, 2);
      // readable ground clock: bold ring, 12 ticks, fast sweeping hand with a fading echo (speed-up of time)
      const cr = 22, fl = .55; ctx.globalAlpha = fa * .35; pdisc(ctx, X, Y + 2, cr, AR[1], .5); ctx.globalAlpha = fa; pring(ctx, X, Y + 2, cr, AR[4], 1, 2, cr * fl);
      for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, l = i % 3 === 0 ? .72 : .86; pline(ctx, X + Math.cos(a) * cr * l, Y + 2 + Math.sin(a) * cr * l * fl, X + Math.cos(a) * cr, Y + 2 + Math.sin(a) * cr * fl, 1, i % 3 === 0 ? '#ffffff' : AR[3]); }
      for (let e = 0; e < 4; e++) { const a = t * 9 - e * .28 - Math.PI / 2; ctx.globalAlpha = fa * (1 - e * .24); pline(ctx, X, Y + 2, X + Math.cos(a) * cr * .9, Y + 2 + Math.sin(a) * cr * .9 * fl, e ? 1 : 2, e ? AR[3 - Math.min(e, 2)] : '#ffffff'); }
      ctx.globalAlpha = 1; } });
};

// ---- u04 Time Stop: a giant clock face is drawn on the ground, hands race and slam to 12, the world is hushed by a pulse
const clockFace = (ctx, X, Y, r, flat, hands, col, col2) => { pring(ctx, X, Y, r, col, 1.1, 1, r * flat); pring(ctx, X, Y, r * .86, col2, 1.4, 1, r * .86 * flat, 0, TAU, 2); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU - Math.PI / 2, l = i % 3 === 0 ? .78 : .86; pline(ctx, X + Math.cos(a) * r * l, Y + Math.sin(a) * r * l * flat, X + Math.cos(a) * r * .95, Y + Math.sin(a) * r * .95 * flat, r > 30 ? 2 : 1, col); } for (const [ang, ln, w, cc] of hands) pline(ctx, X, Y, X + Math.cos(ang - Math.PI / 2) * r * ln, Y + Math.sin(ang - Math.PI / 2) * r * ln * flat, w, cc); pdisc(ctx, X, Y, 2, col); };
cast.mage_u04 = c => {
  const { m, p, P } = c, DUR = Math.min(P.dur || 32, 32), x = p.x, y = p.y;
  m.add(new c.K.Flash(m, { x, y: y - 6, el: 'arcane', r: 22, dur: .3 })); for (let i = 0; i < 3; i++) m.later(i * .12, () => m.add(new c.K.Ring(m, { x, y, el: 'arcane', r: 100 - i * 14, n: 1, thick: 2, dur: .55, dash: 3 })));
  live(m, { el: 'arcane', dur: 1.5, layer: 'back', draw(ctx, ox, oy, f) { const t = f.t, X = x - ox, Y = y - oy, fade = 1 - ease.in(clamp((t - .9) / .6)), spin = (1 - ease.out4(clamp(t / .6))) * 14; ctx.globalAlpha = fade; clockFace(ctx, X, Y, 52, .7, [[spin * 1.0, .6, 3, AR[4]], [spin * 2.5, .85, 2, AR[3]]], AR[3], AR[2]); clockFace(ctx, X, Y, 22, .62, [], AR[2], AR[1]); ctx.globalAlpha = 1; } });
  live(m, { el: 'arcane', dur: DUR, layer: 'both', init(f) { f.st.mo = []; for (let i = 0; i < 6; i++) f.st.mo.push([f.R() * TAU, 8 + f.R() * 8, -4 - f.R() * 18]); },
    draw(ctx, ox, oy, f, layer) { const t = f.t, fa = clamp((DUR - t) / .8) * clamp(t / .5), X = p.x - ox, Y = p.y - oy; if (layer === 'back') { ctx.globalAlpha = fa * .8; clockFace(ctx, X, Y, 32, .55, [[0, .7, 2, AR[4]], [Math.floor(t) / 12 * TAU, .45, 1, AR[3]]], AR[3], AR[2]); ctx.globalAlpha = fa * .12; pdisc(ctx, X, Y, 32, AR[1], .5); ctx.globalAlpha = fa * .8; pring(ctx, X, Y, 46 + Math.sin(t * 2) * 2, AR[2], 1.6, 1, 46 * .55, 0, TAU, 2); ctx.globalAlpha = 1; return; } ctx.globalAlpha = fa; for (const [a, d, h] of f.st.mo) { const tw = Math.sin(t * 2 + a) > .6; star4(ctx, X + Math.cos(a) * d, Y + h + Math.sin(a) * d * .3, tw ? 1 : 0, AR[4]); } ctx.globalAlpha = 1; } });
};

// ---- a26 Mana Surge: energy rings collapse into the caster, motes spiral up, green crosses rise = restoration
cast.mage_a26 = c => {
  const { m, p } = c; const nr = ramp('nature');
  live(m, { el: 'arcane', dur: 1.0, layer: 'both', init(f) { f.st.pl = []; for (let i = 0; i < 6; i++) f.st.pl.push([f.R() * 16 - 8, .35 + f.R() * .4, f.R() * .3]); }, draw(ctx, ox, oy, f, layer) {
    const t = f.t, X = p.x - ox, Y = p.y - oy; if (layer === 'back') { for (let i = 0; i < 3; i++) { const u = clamp((t - i * .12) / .35); if (u <= 0 || u >= 1) continue; const r = lerp(34, 4, ease.in(u)); ctx.globalAlpha = .4 + .6 * u; pring(ctx, X, Y, r, i === 1 ? AR[4] : AR[3], 1.2, 1, r * .5); } ctx.globalAlpha = 1; return; }
    for (let i = 0; i < 22; i++) { const u = clamp((t * 1.4 - i * .025) % 1), a = i * 2.4 + u * 7, r = lerp(26, 3, u); ctx.globalAlpha = 1 - u * .3; px(ctx, X + Math.cos(a) * r, Y + 6 + Math.sin(a) * r * .5 - u * 20, u > .6 ? 1 : 2, u > .5 ? AR[4] : AR[3]); }
    if (t > .3) { const fl = clamp((t - .3) / .15) * (1 - clamp((t - .45) / .3)); ctx.globalAlpha = fl; pdisc(ctx, X, Y - 6, 10, AR[3], .5); star4(ctx, X, Y - 6, 8, AR[4], '#fff'); } for (const [dx, sp, d] of f.st.pl) { const u = clamp((t - .25 - d) / .7); if (u <= 0 || u >= 1) continue; ctx.globalAlpha = 1 - u * u; const x = X + dx, y = Y + 2 - u * 34 * sp * 1.6; ctx.fillStyle = nr[3]; ctx.fillRect(Math.round(x - 2), Math.round(y), 5, 1); ctx.fillRect(Math.round(x), Math.round(y - 2), 1, 5); ctx.fillStyle = '#fff'; ctx.fillRect(Math.round(x), Math.round(y), 1, 1); } ctx.globalAlpha = 1; } });
};

// ---- a30 Magic Barrage: two lance-like diamonds each dragging a volley of tiny darts
cast.mage_a30 = c => {
  const { m, a, P } = c, X = c.ox + Math.cos(a) * 9, Y = c.oy + Math.sin(a) * 9;
  for (const s of [-1, 1]) m.add(new c.K.Lance(m, { x: X, y: Y, angle: a + s * .35, len: 24, w: 2, el: 'arcane', dur: .18 }));
  live(m, { el: 'arcane', dur: .22, draw(ctx, ox, oy, f) { const k = f.k; ctx.globalAlpha = 1 - k; for (let i = 0; i < 3; i++) { const aa = a + (i - 1) * .6, d = 4 + 10 * k; star4(ctx, X - ox + Math.cos(aa) * d, Y - oy + Math.sin(aa) * d, 1, AR[4]); } ctx.globalAlpha = 1; } });
};
proj.mage_a30 = {
  draw(ctx, pr, x, y, t) {
    const a = pr.a, ca = Math.cos(a), sa = Math.sin(a), nx = -sa, ny = ca;
    for (let i = 0; i < 3; i++) { const off = (i - 1) * 3.4, d = 5 + i % 2 * 4 + Math.sin(pr.t * 30 + i) * 1.5; pline(ctx, x - ca * d + nx * off, y - sa * d + ny * off, x - ca * (d + 8) + nx * off, y - sa * (d + 8) + ny * off, 1, AR[2 + (i % 2)]); px(ctx, x - ca * d + nx * off, y - sa * d + ny * off, 1, AR[4]); }
    const pts = [[8, 0], [0, 3.5], [-6, 0], [0, -3.5]]; const tx = (u, v) => [x + ca * u + nx * v, y + sa * u + ny * v];
    for (let i = 0; i < 4; i++) { const p0 = tx(...pts[i]), p1 = tx(...pts[(i + 1) % 4]); pline(ctx, p0[0], p0[1], p1[0], p1[1], 2, AR[1]); }
    pline(ctx, ...tx(-5, 0), ...tx(7, 0), 2, AR[3]); pline(ctx, ...tx(-3, 0), ...tx(6, 0), 1, '#fff');
  },
  trail(g, pr, dt) { pr._e = (pr._e || 0) + dt; if (pr._e < .035) return; pr._e = 0; g.fxm.burst({ x: pr.x, y: pr.y, n: 1, a: pr.a + Math.PI, spread: .5, speed: 35, rx: 5, ry: 5, el: 'arcane', shape: 'spark', life: .2, glow: .3 }); },
  impact(g, pr, x, y) { live(g.fxm, { el: 'arcane', dur: .26, draw(ctx, ox, oy, f) { const k = f.k, X = x - ox, Y = y - oy, l = 3 + 10 * ease.out(clamp(k * 3)); ctx.globalAlpha = 1 - k; pline(ctx, X - l, Y - l, X + l, Y + l, 2, AR[3]); pline(ctx, X + l, Y - l, X - l, Y + l, 2, AR[3]); pline(ctx, X - l, Y - l, X + l, Y + l, 1, '#fff'); pline(ctx, X + l, Y - l, X - l, Y + l, 1, '#fff'); pring(ctx, X, Y, 4 + 10 * k, AR[2], 1.2, 1); ctx.globalAlpha = 1; } }); },
};

// ---- a32 Spell Echo: runes orbit the caster, each shadowed by fading echoes; every few seconds the aura echoes outward
cast.mage_a32 = c => {
  const { m, p, P } = c, DUR = Math.min(P.dur || 16, 16);
  for (let i = 0; i < 3; i++) m.later(i * .14, () => m.add(new c.K.Ring(m, { x: p.x, y: p.y, el: 'arcane', r: 30 - i * 4, flat: .55, thick: 2, dur: .5 - i * .06 })));
  live(m, { el: 'arcane', dur: DUR, layer: 'both', draw(ctx, ox, oy, f, layer) {
    const t = f.t, fa = clamp((DUR - t) / .6) * clamp(t / .3), X = p.x - ox, Y = p.y - 6 - oy;
    for (let i = 0; i < 3; i++) for (let e = 0; e < 3; e++) { const a = t * 2.4 + i * TAU / 3 - e * .32, front = Math.sin(a) > 0; if ((layer === 'front') !== front) continue; const x = X + Math.cos(a) * 15, y = Y + Math.sin(a) * 5 - 2 + (i - 1) * 2; ctx.globalAlpha = fa * [1, .5, .25][e]; ctx.fillStyle = AR[e ? 1 : 3]; ctx.fillRect(Math.round(x - 2), Math.round(y - 2), 5, 5); ctx.fillStyle = '#1a0830'; ctx.fillRect(Math.round(x - 1), Math.round(y - 1), 3, 3); ctx.fillStyle = e ? AR[2] : AR[4]; if (i === 0) ctx.fillRect(Math.round(x), Math.round(y - 1), 1, 3); else if (i === 1) ctx.fillRect(Math.round(x - 1), Math.round(y), 3, 1); else { ctx.fillRect(Math.round(x), Math.round(y), 1, 1); } }
    if (layer === 'back') { ctx.globalAlpha = fa * .85; for (let e = 0; e < 3; e++) { const r0 = 20 + e * 6, q = t * (e % 2 ? -1.6 : 1.6); pring(ctx, X, Y + 6, r0, AR[4 - e], 1.2, e ? 1 : 2, r0 * .5, q, q + 2.2, 2); pring(ctx, X, Y + 6, r0, AR[4 - e], 1.2, e ? 1 : 2, r0 * .5, q + Math.PI, q + Math.PI + 2.2, 2); } for (let e = 0; e < 2; e++) { const k2 = ((t * .9 + e * .5) % 1); ctx.globalAlpha = fa * (1 - k2) * .9; pring(ctx, X, Y + 6, 10 + 26 * k2, AR[4], 1.2, 2, (10 + 26 * k2) * .5); pring(ctx, X, Y - 4 - k2 * 6, 8 + 12 * k2, AR[3], 1.2, 1, (8 + 12 * k2) * .8); } ctx.globalAlpha = fa; const per = 2.2; for (let e = 0; e < 3; e++) { const k = ((t - e * .18) % per) / per; if (t - e * .18 < 0 || k > .3) continue; const u = k / .3; ctx.globalAlpha = fa * (1 - u) * [.9, .55, .3][e]; pring(ctx, X, Y + 6, 10 + 24 * u, AR[3], 1.3, 1, (10 + 24 * u) * .5); } }
    ctx.globalAlpha = 1; } });
};

// ---- a33 Elemental Convergence: six elemental orbs race in from the ring and detonate into a prism of colours
cast.mage_a33 = c => {
  const { m, p, P } = c, R = c.T(P.radius), x = p.x, y = p.y, els = ['fire', 'ice', 'lightning', 'poison', 'earth', 'wind'];
  live(m, { el: 'arcane', dur: .6, layer: 'front', draw(ctx, ox, oy, f) { const t = f.t, u = ease.in(clamp(t / .2)), X = x - ox, Y = y - 6 - oy; if (t < .22) { els.forEach((e, i) => { const rp = ramp(e), a = i / 6 * TAU + u * 1.2, r = R * (1 - u) + 2; const bx = X + Math.cos(a) * r, by = Y + Math.sin(a) * r * .8; for (let q = 1; q < 5; q++) { const ua = u - q * .04; if (ua < 0) continue; const rr = R * (1 - ua) + 2, aa = i / 6 * TAU + ua * 1.2; px(ctx, X + Math.cos(aa) * rr, Y + Math.sin(aa) * rr * .8, 2, rp[2]); } pdisc(ctx, bx, by, 3, rp[2]); pdisc(ctx, bx, by, 2, rp[3]); px(ctx, bx, by, 1, '#fff'); }); } else { const k = (t - .22) / .38; ctx.globalAlpha = 1 - k; els.forEach((e, i) => { const rp = ramp(e), a = i / 6 * TAU + .3, r = R * ease.out(k); pline(ctx, X + Math.cos(a) * r * .5, Y + Math.sin(a) * r * .5, X + Math.cos(a) * r, Y + Math.sin(a) * r, 3, rp[3]); pline(ctx, X + Math.cos(a) * r * .55, Y + Math.sin(a) * r * .55, X + Math.cos(a) * r * .95, Y + Math.sin(a) * r * .95, 1, '#fff'); }); ctx.globalAlpha = 1; } } });
  m.later(.2, () => { m.add(new c.K.Flash(m, { x, y: y - 6, el: 'arcane', r: 24, dur: .3 })); els.forEach((e, i) => m.later(i * .035, () => m.add(new c.K.Ring(m, { x, y, el: e, r: R * (1 - i * .05), thick: 2, dur: .45 })))); m.burst({ x, y, n: 28, speed: R * 2.6, el: 'arcane', shape: 'star', life: .5 }); c.g.shake?.(.25, 4); });
};

// ---- a34 Silence Pulse: hushed sonar rings and a struck-through speech circle (no-sound sigil) on the floor
cast.mage_a34 = c => {
  const { m, p, P } = c, R = c.T(P.radius), x = p.x, y = p.y;
  live(m, { el: 'arcane', dur: 1.1, layer: 'both', draw(ctx, ox, oy, f, layer) {
    const t = f.t, X = x - ox, Y = y - oy;
    if (layer === 'back') { const fade = 1 - ease.in(clamp((t - .5) / .6)); ctx.globalAlpha = fade * .8; for (let i = 0; i < 3; i++) { const u = clamp((t - i * .1) / .4); if (u <= 0) continue; const r = R * ease.out4(u); ctx.globalAlpha = fade * (1 - u * .6); pring(ctx, X, Y, r, AR[1 + i], 1.3, i === 0 ? 2 : 1, r, 0, TAU, i + 2); }
      const sr = 11 * ease.out(clamp(t / .15)); ctx.globalAlpha = fade; pring(ctx, X, Y, sr, AR[4], 1.1, 2); pline(ctx, X - sr * .7, Y - sr * .7, X + sr * .7, Y + sr * .7, 2, AR[3]); pring(ctx, X, Y, sr * .55, AR[2], 1.4, 1); ctx.globalAlpha = 1; return; }
    const u = clamp(t / .4); ctx.globalAlpha = (1 - u) * .9; for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, r = R * ease.out4(u); pline(ctx, X + Math.cos(a) * r, Y + Math.sin(a) * r, X + Math.cos(a) * (r - 4), Y + Math.sin(a) * (r - 4), 1, AR[4]); } ctx.globalAlpha = 1; } });
  m.burst({ x, y, n: 16, speed: R * 1.6, el: 'arcane', shape: 'star', life: .45 });
};

// ---- m01 Blink: collapse at the origin, three fading afterimages along the line, a bloom at the exit
cast.mage_m01 = c => {
  const { m, P, a } = c, L = c.T(P.dist), x0 = c.ox, y0 = c.oy, ca = Math.cos(a), sa = Math.sin(a), x1 = x0 + ca * L, y1 = y0 + sa * L;
  for (let i = 0; i < 16; i++) { const b = i / 16 * TAU; m.emit({ x: x0 + Math.cos(b) * 18, y: y0 + Math.sin(b) * 18, vx: -Math.cos(b) * 140, vy: -Math.sin(b) * 140, life: .13, s0: 2, ramp: AR, shape: 'star', glow: .5, drag: 0 }); }
  m.add(new c.K.Flash(m, { x: x0, y: y0, el: 'arcane', r: 8, dur: .15 })); m.later(.1, () => { m.add(new c.K.Flash(m, { x: x1, y: y1, el: 'arcane', r: 12, dur: .25 })); m.add(new c.K.Ring(m, { x: x1, y: y1 + 6, el: 'arcane', r: 22, flat: .6, dur: .4 })); m.burst({ x: x1, y: y1, n: 18, speed: 90, el: 'arcane', shape: 'star', life: .5 }); });
  live(m, { el: 'arcane', dur: .6, layer: 'front', draw(ctx, ox, oy, f) { const t = f.t; for (let i = 0; i < 3; i++) { const u = (i + 1) / 4, x = x0 + ca * L * u - ox, y = y0 + sa * L * u - oy + 6; const al = clamp(1 - (t - i * .03) / .3) * (1 - i * .2); if (al <= 0) continue; ctx.globalAlpha = al * .7; ghost(ctx, x, y, AR[2], false); ctx.globalAlpha = al; ghost(ctx, x, y, AR[3], false, -1); } ctx.globalAlpha = clamp(1 - t / .3); for (let d = 0; d < L; d += 4) px(ctx, x0 + ca * d - ox, y0 + sa * d - oy + 6, 1, AR[3]); ctx.globalAlpha = 1; } });
};

// ---- m02 Phase Shift: scanline-sliced ghost frames slide along the path, ripples where you leave and re-enter reality
cast.mage_m02 = c => {
  const { m, P, a } = c, L = c.T(P.dist), x0 = c.ox, y0 = c.oy, ca = Math.cos(a), sa = Math.sin(a), x1 = x0 + ca * L, y1 = y0 + sa * L;
  m.add(new c.K.Ring(m, { x: x0, y: y0 + 6, el: 'arcane', r: 20, flat: .5, n: 2, dur: .4 })); m.later(.12, () => { m.add(new c.K.Ring(m, { x: x1, y: y1 + 6, el: 'arcane', r: 24, flat: .5, n: 2, dur: .45 })); m.burst({ x: x1, y: y1, n: 10, speed: 60, up: 30, el: 'arcane', shape: 'plus', life: .5 }); });
  live(m, { el: 'arcane', dur: .8, layer: 'front', draw(ctx, ox, oy, f) { const t = f.t; for (let i = 0; i < 5; i++) { const u = i / 4, x = x0 + ca * L * u - ox, y = y0 + sa * L * u - oy + 6, al = clamp(1 - (t - i * .035) / .45); if (al <= 0) continue; const off = Math.round(Math.sin(t * 40 + i * 2) * 3 * al); ctx.globalAlpha = al * .55; ghost(ctx, x, y, AR[1], true, off); ctx.globalAlpha = al * .8; ghost(ctx, x + 1, y, AR[3], true, -off); } ctx.globalAlpha = 1; } });
};
