// Poison / earth / dark group: Poison Cloud, Earth Spike, Stone Skin, Eldritch Blast, Void Orb, Gravity Well, Hex of Frailty, Singularity
import { TAU, clamp, lerp, ease, ramp, px, pline, pdisc, pring, C, live, jag, star4, dither, prng, hs } from './common.js';
const PR = ramp('poison'), ER = ramp('earth'), DR = ramp('dark');
export const cast = {}, ground = {}, proj = {};

// ---- a17 Poison Cloud: bubbling circle, then a heavy green gas bank of drifting puffs, rising bubbles and drips
cast.mage_a17 = c => {
  const { m, P, tx, ty } = c, R = c.T(P.radius), dl = P.delay || .85;
  live(m, { el: 'poison', dur: dl, layer: 'back', init(f) { f.st.b = []; for (let i = 0; i < 12; i++) f.st.b.push([f.R() * TAU, Math.sqrt(f.R()) * R * .85, f.R(), 2 + (f.R() * 2 | 0)]); },
    draw(ctx, ox, oy, f) { const k = f.k, X = tx - ox, Y = ty - oy; ctx.globalAlpha = .3 * k; dither(ctx, X, Y, R, PR[1], .3); ctx.globalAlpha = .9; pring(ctx, X, Y, R, PR[3], 1.3, 1, R, f.t, f.t + TAU, 3);
      for (const [a, d, ph, s] of f.st.b) { const u = (f.t * 1.3 + ph) % 1, bx = X + Math.cos(a) * d, by = Y + Math.sin(a) * d - u * 12; ctx.globalAlpha = (1 - u) * (.4 + k * .6); pring(ctx, bx, by, s, PR[3], 1.2, 1); } ctx.globalAlpha = 1; } });
};
ground.mage_a17 = c => {
  const { m, P, tx, ty } = c, R = c.T(P.radius), DUR = 2.8;
  m.burst({ x: tx, y: ty, n: 14, speed: R * 1.2, el: 'poison', shape: 'bubble', life: .9 });
  live(m, { el: 'poison', dur: DUR, layer: 'both', init(f) { f.st.l = []; for (let i = 0; i < 15; i++) { const a = f.R() * TAU, d = Math.sqrt(f.R()) * R * .72; f.st.l.push([a, d, 11 + f.R() * 7, f.R() * 6, f.R() * .6 + .4]); } },
    tick(f, dt) { if (f.t < DUR - .6 && f.R() < dt * 14) { const a = f.R() * TAU, d = Math.sqrt(f.R()) * R * .8; m.emit({ x: tx + Math.cos(a) * d, y: ty + Math.sin(a) * d, vx: 0, vy: -16, life: .9, s0: 2, s1: 3, ramp: PR, shape: 'bubble', glow: 0, drag: .3 }); } },
    draw(ctx, ox, oy, f, layer) {
      const t = f.t, X = tx - ox, Y = ty - oy, e = ease.out(clamp(t / .35)), fade = 1 - ease.in(clamp((t - 1.9) / .9));
      if (layer === 'back') { ctx.globalAlpha = .5 * fade; dither(ctx, X, Y, R * e, '#0e2a10', .5); ctx.globalAlpha = .8 * fade; pring(ctx, X, Y, R * e, PR[2], 1.3, 1, R * e, -t * .6, -t * .6 + TAU, 4); ctx.globalAlpha = 1; return; }
      for (let pass = 0; pass < 3; pass++) { ctx.globalAlpha = fade * [.33, .4, .5][pass]; for (const [a, d, r, ph, sp] of f.st.l) { const aa = a + Math.sin(t * .7 + ph) * .5, dd = d * e * (1 + Math.sin(t * .9 + ph) * .1), rr = (r - pass * 3.4) * e; if (rr < 2) continue; pdisc(ctx, X + Math.cos(aa) * dd, Y + Math.sin(aa) * dd * .85 - pass * 2, Math.round(rr), PR[1 + pass], pass === 2 ? .6 : pass === 0 ? .85 : 0); } }
      ctx.globalAlpha = 1; } });
};

// ---- a20 Earth Spike: ground splits, a cluster of leaning stone spikes bursts up with a tall central fang
const rockSpike = (ctx, x, y, h, w, lean, seed) => { for (let i = 0; i < h; i++) { const u = i / h, ww = Math.max(0, w * (1 - u) + (hs(seed + i) - .5) * 1.4 * (1 - u)), L = Math.round(ww), cx = x + lean * i * .25 + Math.round((hs(seed + i * 3) - .5) * 1);
  ctx.fillStyle = ER[1]; ctx.fillRect(Math.round(cx), Math.round(y - i), L + 1, 1); ctx.fillStyle = (i % 9 < 2) ? ER[2] : ER[3]; ctx.fillRect(Math.round(cx - L), Math.round(y - i), L, 1); ctx.fillStyle = '#1e140c'; ctx.fillRect(Math.round(cx - L - 1), Math.round(y - i), 1, 1); ctx.fillRect(Math.round(cx + L + 1), Math.round(y - i), 1, 1); }
  ctx.fillStyle = ER[4]; ctx.fillRect(Math.round(x + lean * h * .25 - 1), Math.round(y - h), 2, 2); };
cast.mage_a20 = c => {
  const { m, P, tx, ty } = c, R = c.T(P.radius), dl = P.delay || .55;
  live(m, { el: 'earth', dur: dl, layer: 'back', init(f) { f.st.l = []; for (let i = 0; i < 9; i++) f.st.l.push([i / 9 * TAU + f.R() * .5, R * (.5 + f.R() * .5)]); },
    draw(ctx, ox, oy, f) { const k = f.k, X = tx - ox, Y = ty - oy; ctx.globalAlpha = .4 * k; dither(ctx, X, Y, R, ER[0], .35); ctx.globalAlpha = .9; pring(ctx, X, Y, R, ER[3], 1.4, 1, R, 0, TAU, 4);
      for (const [a, l] of f.st.l) { const ll = l * ease.out(k); let x0 = X, y0 = Y; const n = 6; for (let j = 1; j <= n; j++) { const q = j / n * ll, x1 = X + Math.cos(a) * q + (hs(a * 50 + j) - .5) * 4, y1 = Y + Math.sin(a) * q + (hs(a * 80 + j) - .5) * 4; pline(ctx, x0, y0, x1, y1, 1, ER[0]); pline(ctx, x0, y0 - 1, x1, y1 - 1, 1, ER[3]); x0 = x1; y0 = y1; } } ctx.globalAlpha = 1; } });
  for (let i = 0; i < 4; i++) m.later(i * .13, () => m.burst({ x: tx, y: ty, n: 5, speed: R * 1.4, el: 'earth', shape: 'smoke', size: 2, s1: 4, life: .5, glow: 0, ramp: ER.slice(1) }));
};
ground.mage_a20 = c => {
  const { m, P, tx, ty, seed } = c, R = c.T(P.radius), sp = [];
  for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + .15, d = R * .82; sp.push([Math.cos(a) * d, Math.sin(a) * d, 22 + hs(seed + i) * 14, 4 + (i % 3), (hs(seed + i * 7) - .5) * 3, .03 + (i % 4) * .03]); } for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .9, d = R * .42; sp.push([Math.cos(a) * d, Math.sin(a) * d, 30 + hs(seed + 20 + i) * 8, 5, (hs(seed + 30 + i) - .5) * 2, .01 + i * .03]); } sp.push([0, 0, 62, 10, 0, 0]);
  m.add(new c.K.Ring(m, { x: tx, y: ty, el: 'earth', r: R, n: 2, thick: 3, dur: .45 })); m.burst({ x: tx, y: ty, n: 20, speed: R * 2.2, el: 'earth', shape: 'chunk', up: 100 }); m.burst({ x: tx, y: ty, n: 12, speed: R, el: 'earth', shape: 'smoke', size: 3, s1: 6, life: .8, glow: 0 }); c.g.shake?.(.25, 4);
  live(m, { el: 'earth', dur: 1.5, layer: 'both', draw(ctx, ox, oy, f, layer) {
    const t = f.t, X = tx - ox, Y = ty - oy; if (layer === 'back') { const fa = 1 - ease.in(clamp((t - .9) / .6)); ctx.globalAlpha = .6 * fa; dither(ctx, X, Y, R, ER[0], .5); ctx.globalAlpha = fa; pring(ctx, X, Y, R, ER[2], 1.2, 1); ctx.globalAlpha = 1; return; }
    const list = sp.map((q, i) => ({ q, i })).sort((a, b) => a.q[1] - b.q[1]); for (const { q, i } of list) { const u = ease.out4(clamp((t - q[5]) / .1)), sink = 1 - ease.in(clamp((t - .8 - q[5]) / .5)); if (u <= 0 || sink <= 0) continue; rockSpike(ctx, X + q[0], Y + q[1], Math.max(1, Math.round(q[2] * u * sink)), q[3], q[4], i * 11); } } });
};

// ---- a21 Stone Skin: stone plates fly in and lock around the body like armour, dust settles
cast.mage_a21 = c => {
  const { m, p, P } = c, DUR = Math.min(P.dur || 12, 12), plates = [[-8, -13, 2, 2], [8, -13, 2, 2], [-10, -6, 1, 3], [10, -6, 1, 3], [-8, 2, 2, 2], [8, 2, 2, 2], [0, -20, 2, 1]];
  m.add(new c.K.Ring(m, { x: p.x, y: p.y, el: 'earth', r: 22, flat: .55, thick: 3, dur: .4 })); m.burst({ x: p.x, y: p.y, n: 12, speed: 40, el: 'earth', shape: 'smoke', size: 2, s1: 4, life: .5, glow: 0, ramp: ER.slice(1) });
  live(m, { el: 'earth', dur: DUR, layer: 'front', draw(ctx, ox, oy, f) {
    const t = f.t, fa = clamp((DUR - t) / .6) * (DUR - t < 2 && Math.sin(t * 16) > .7 ? .5 : 1), X = p.x - ox, Y = p.y - oy, tin = ease.out(clamp(t / .35)); ctx.globalAlpha = fa;
    plates.forEach(([dx, dy, w, h], i) => { const ang = i * 1.9, sx = dx + Math.cos(ang) * 26 * (1 - tin), sy = dy + Math.sin(ang) * 20 * (1 - tin) + Math.sin(t * 2 + i) * .6, x = X + sx, y = Y + sy; ctx.fillStyle = '#1e140c'; ctx.fillRect(Math.round(x - w - 1), Math.round(y - h - 1), w * 2 + 3, h * 2 + 3); ctx.fillStyle = ER[2]; ctx.fillRect(Math.round(x - w), Math.round(y - h), w * 2 + 1, h * 2 + 1); ctx.fillStyle = ER[3]; ctx.fillRect(Math.round(x - w), Math.round(y - h), w + 1, 1); ctx.fillRect(Math.round(x - w), Math.round(y - h), 1, h + 1); ctx.fillStyle = ER[1]; ctx.fillRect(Math.round(x), Math.round(y), w, h); });
    ctx.globalAlpha = fa * .35; pring(ctx, X, Y - 4, 12, ER[3], 1.6, 1, 15, 0, TAU, 3); ctx.globalAlpha = 1; } });
};

// ---- a27 Eldritch Blast: two corkscrewing bolts of violet-black energy
cast.mage_a27 = c => {
  const { m, a } = c, X = c.ox + Math.cos(a) * 8, Y = c.oy + Math.sin(a) * 8;
  live(m, { el: 'dark', dur: .35, draw(ctx, ox, oy, f) { const k = f.k, x = X - ox, y = Y - oy; ctx.globalAlpha = 1 - k; pring(ctx, x, y, 3 + 8 * ease.out(k), DR[3], 1.2, 1); for (let i = 0; i < 3; i++) { const q = f.t * 9 + i * 2.1, r = 7 * (1 - k); px(ctx, x + Math.cos(q) * r, y + Math.sin(q) * r, 2, DR[4]); } pdisc(ctx, x, y, Math.round(3 * (1 - k)) + 1, DR[2]); ctx.globalAlpha = 1; } });
  m.burst({ x: X, y: Y, n: 8, a, spread: 1.4, speed: 50, el: 'dark', shape: 'wisp', life: .4 });
};
proj.mage_a27 = {
  draw(ctx, pr, x, y, t) {
    const a = pr.a, ca = Math.cos(a), sa = Math.sin(a), nx = -sa, ny = ca, L = 14;
    for (let i = 0; i <= L; i++) { const d = i - L * .6, ph = i * .75 - pr.t * 28, w = 3.2 * (1 - Math.abs(i - L * .45) / (L * .7)); for (const s of [0, 1]) { const o = Math.sin(ph + s * Math.PI) * w, z = Math.cos(ph + s * Math.PI); ctx.fillStyle = s ? (z > 0 ? DR[4] : DR[2]) : (z > 0 ? DR[3] : DR[1]); ctx.fillRect(Math.round(x + ca * d + nx * o), Math.round(y + sa * d + ny * o), z > 0 ? 2 : 1, z > 0 ? 2 : 1); } }
    pline(ctx, x - ca * 6, y - sa * 6, x + ca * 8, y + sa * 8, 1, DR[3]); pdisc(ctx, x + ca * 8, y + sa * 8, 2, DR[4]); px(ctx, x + ca * 8, y + sa * 8, 1, '#fff');
  },
  trail(g, pr, dt) { pr._e = (pr._e || 0) + dt; if (pr._e < .04) return; pr._e = 0; g.fxm.burst({ x: pr.x - Math.cos(pr.a) * 8, y: pr.y - Math.sin(pr.a) * 8, n: 1, speed: 14, rx: 5, ry: 5, el: 'dark', shape: 'wisp', life: .45 }); },
  impact(g, pr, x, y) { const m = g.fxm; live(m, { el: 'dark', dur: .35, draw(ctx, ox, oy, f) { const k = f.k, X = x - ox, Y = y - oy, r = prng(Math.floor(f.t * 30) + 4); ctx.globalAlpha = 1 - k; pdisc(ctx, X, Y, Math.round(5 * (1 - k)) + 1, DR[4]); for (let i = 0; i < 6; i++) { const aa = i / 6 * TAU + .3, l = 4 + 14 * ease.out(clamp(k * 3)); jag(ctx, r, X + Math.cos(aa) * 3, Y + Math.sin(aa) * 3, X + Math.cos(aa) * l, Y + Math.sin(aa) * l, 4, 2, 1, i % 2 ? DR[3] : DR[2]); } ctx.globalAlpha = 1; } }); m.burst({ x, y, n: 8, speed: 70, el: 'dark', shape: 'wisp', life: .5 }); },
};

// ---- a28 Void Orb: a lightless sphere with a thin accretion ring that drags the surrounding light into itself
cast.mage_a28 = c => {
  const { m, a } = c, X = c.ox + Math.cos(a) * 9, Y = c.oy + Math.sin(a) * 9;
  for (let i = 0; i < 12; i++) { const b = i / 12 * TAU; m.emit({ x: X + Math.cos(b) * 14, y: Y + Math.sin(b) * 14, vx: -Math.cos(b) * 90, vy: -Math.sin(b) * 90, life: .15, s0: 1, ramp: DR, shape: 'wisp', glow: .5, drag: 0 }); }
  live(m, { el: 'dark', dur: .3, draw(ctx, ox, oy, f) { const k = f.k; ctx.globalAlpha = 1 - k * .5; pdisc(ctx, X - ox, Y - oy, Math.round(4 * ease.out(clamp(k * 2))), DR[0]); pring(ctx, X - ox, Y - oy, 5, DR[3], 1.2, 1); ctx.globalAlpha = 1; } });
};
proj.mage_a28 = {
  draw(ctx, pr, x, y, t) {
    pdisc(ctx, x, y, 5, DR[2]); pdisc(ctx, x, y, 4, '#05020a'); const tilt = .35 + .15 * Math.sin(pr.t * 3);
    for (let k = 0; k < 28; k++) { const a = pr.t * 9 + k / 28 * TAU, front = Math.sin(a) > 0; ctx.fillStyle = front ? DR[4] : DR[3]; ctx.fillRect(Math.round(x + Math.cos(a) * 9), Math.round(y + Math.sin(a) * 9 * tilt), front ? 2 : 1, 1); }
    pring(ctx, x, y, 6, DR[1], 1.6, 1);
  },
  trail(g, pr, dt) { pr._e = (pr._e || 0) + dt; if (pr._e < .035) return; pr._e = 0; const m = g.fxm, b = m.R() * TAU, vx = Math.cos(pr.a) * pr.speed, vy = Math.sin(pr.a) * pr.speed; m.emit({ x: pr.x + Math.cos(b) * 16, y: pr.y + Math.sin(b) * 16, vx: vx - Math.cos(b) * 90, vy: vy - Math.sin(b) * 90, life: .17, s0: 1, ramp: DR, shape: 'wisp', glow: .5, drag: 0 }); },
  impact(g, pr, x, y) { const m = g.fxm; live(m, { el: 'dark', dur: .45, draw(ctx, ox, oy, f) { const t = f.t, X = x - ox, Y = y - oy; if (t < .18) { const r = lerp(18, 2, ease.in(t / .18)); pring(ctx, X, Y, r, DR[3], 1.2, 2); pdisc(ctx, X, Y, 3, '#05020a'); } else { const k = (t - .18) / .27; ctx.globalAlpha = 1 - k; pdisc(ctx, X, Y, Math.round(8 * (1 - k)) + 1, DR[4]); pring(ctx, X, Y, 4 + 16 * ease.out(k), DR[3], 1.2, 2); ctx.globalAlpha = 1; } } }); m.later(.18, () => m.burst({ x, y, n: 10, speed: 80, el: 'dark', shape: 'wisp', life: .5 })); },
};

// ---- a29 Gravity Well: dark core and accretion ring; rings and dust are sucked inward, ground presses flat
cast.mage_a29 = c => {
  const { m, P, tx, ty } = c, R = c.T(P.radius), dl = P.delay || .7;
  live(m, { el: 'dark', dur: dl, layer: 'back', draw(ctx, ox, oy, f) { const X = tx - ox, Y = ty - oy, k = f.k; ctx.globalAlpha = .3 * k; dither(ctx, X, Y, R, DR[1], .3); ctx.globalAlpha = .9; pring(ctx, X, Y, R, DR[3], 1.3, 1, R, 0, TAU, 3); for (let i = 0; i < 3; i++) { const u = (f.t * 1.6 + i / 3) % 1, r = R * (1 - u); ctx.globalAlpha = u * .9; pring(ctx, X, Y, r, DR[2 + (i & 1)], 1.3, 1, r); }
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + f.t * .5, u = (f.t * 2 + i * .13) % 1, r = R * (1 - u * .7); const x = X + Math.cos(a) * r, y = Y + Math.sin(a) * r, d = 3; ctx.globalAlpha = .8; pline(ctx, x + Math.cos(a) * d, y + Math.sin(a) * d, x, y, 1, DR[4]); } ctx.globalAlpha = 1; } });
};
ground.mage_a29 = c => {
  const { m, P, tx, ty } = c, R = c.T(P.radius), DUR = 1.7;
  m.burst({ x: tx, y: ty, n: 14, speed: 40, el: 'dark', shape: 'wisp', life: .5 });
  live(m, { el: 'dark', dur: DUR, layer: 'both', tick(f, dt) { if (f.t < DUR - .4 && f.R() < dt * 26) { const a = f.R() * TAU; m.emit({ x: tx + Math.cos(a) * R, y: ty + Math.sin(a) * R, vx: -Math.cos(a) * R * 1.6, vy: -Math.sin(a) * R * 1.6, life: .55, s0: 1, ramp: DR, shape: 'wisp', glow: .5, drag: 0 }); } },
    draw(ctx, ox, oy, f, layer) {
      const t = f.t, X = tx - ox, Y = ty - oy, fade = 1 - ease.in(clamp((t - 1.2) / .5)), g = ease.out(clamp(t / .2));
      if (layer === 'back') { ctx.globalAlpha = .55 * fade; dither(ctx, X, Y, R, '#0a0412', .55); for (let i = 0; i < 3; i++) { const u = (t * 2 + i / 3) % 1, r = R * (1 - u); ctx.globalAlpha = fade * (u * .9); pring(ctx, X, Y, r, DR[2 + (i & 1)], 1.3, u > .8 ? 2 : 1, r); } ctx.globalAlpha = fade; pring(ctx, X, Y, R, DR[3], 1.2, 1); ctx.globalAlpha = 1; return; }
      ctx.globalAlpha = fade; pdisc(ctx, X, Y, Math.round(9 * g), '#05020a'); pdisc(ctx, X, Y, Math.round(11 * g), DR[2], .35); for (let k = 0; k < 30; k++) { const a = t * 8 + k / 30 * TAU, d = Math.sin(a) > 0; ctx.fillStyle = d ? DR[4] : DR[3]; ctx.fillRect(Math.round(X + Math.cos(a) * 16 * g), Math.round(Y + Math.sin(a) * 6 * g), d ? 2 : 1, 1); }
      if (t > 1.1) { ctx.globalAlpha = 1; star4(ctx, X, Y, 6, DR[4], '#fff'); } ctx.globalAlpha = 1; } });
};

// ---- a35 Hex of Frailty: a hexagram curse sigil burns into the ground while weights (down-chevrons) press on everything inside
const hexagram = (ctx, X, Y, r, rot, col) => { for (const o of [0, Math.PI / 3]) for (let i = 0; i < 3; i++) { const a = rot + o + i * TAU / 3 + Math.PI / 2, b = rot + o + (i + 1) * TAU / 3 + Math.PI / 2; pline(ctx, X + Math.cos(a) * r, Y + Math.sin(a) * r, X + Math.cos(b) * r, Y + Math.sin(b) * r, 1, col); } };
cast.mage_a35 = c => {
  const { m, P, tx, ty } = c, R = c.T(P.radius), dl = P.delay || .85;
  live(m, { el: 'dark', dur: dl, layer: 'back', draw(ctx, ox, oy, f) { const k = f.k, X = tx - ox, Y = ty - oy; ctx.globalAlpha = .3 * k; dither(ctx, X, Y, R, DR[0], .4); ctx.globalAlpha = .4 + .6 * k; pring(ctx, X, Y, R, DR[3], 1.3, 1, R, f.t * 1.5, f.t * 1.5 + TAU * k); const n = Math.round(6 * k); for (let i = 0; i < n; i++) { const a = -f.t + i * TAU / 6 + Math.PI / 2, b = -f.t + (i + 2) * TAU / 6 + Math.PI / 2; pline(ctx, X + Math.cos(a) * R * .8, Y + Math.sin(a) * R * .8, X + Math.cos(b) * R * .8, Y + Math.sin(b) * R * .8, 1, DR[2]); } ctx.globalAlpha = 1; } });
};
ground.mage_a35 = c => {
  const { m, P, tx, ty } = c, R = c.T(P.radius), DUR = 2.6;
  m.burst({ x: tx, y: ty, n: 16, speed: R * 1.2, el: 'dark', shape: 'wisp', life: .7 }); m.add(new c.K.Ring(m, { x: tx, y: ty, el: 'dark', r: R, thick: 2, dur: .5 }));
  live(m, { el: 'dark', dur: DUR, layer: 'both', init(f) { f.st.c = []; for (let i = 0; i < 16; i++) { const a = f.R() * TAU, d = Math.sqrt(f.R()) * R * .85; f.st.c.push([Math.cos(a) * d, Math.sin(a) * d, f.R(), 3 + (f.R() * 2 | 0)]); } },
    draw(ctx, ox, oy, f, layer) {
      const t = f.t, X = tx - ox, Y = ty - oy, e = ease.out(clamp(t / .25)), fade = 1 - ease.in(clamp((t - 1.8) / .8));
      if (layer === 'back') { ctx.globalAlpha = .5 * fade; dither(ctx, X, Y, R * e, '#12061e', .5); ctx.globalAlpha = fade; pring(ctx, X, Y, R * e, DR[3], 1.2, 2); pring(ctx, X, Y, R * .86 * e, DR[2], 1.4, 1, R * .86 * e, t * .8, t * .8 + TAU, 3); hexagram(ctx, X, Y, R * .8 * e, t * .4, DR[4]); hexagram(ctx, X, Y, R * .45 * e, -t * .6, DR[3]); for (let i = 0; i < 12; i++) { const a = -t * .8 + i / 12 * TAU; px(ctx, X + Math.cos(a) * R * .93, Y + Math.sin(a) * R * .93, 2, DR[4]); } ctx.globalAlpha = 1; return; }
      ctx.globalAlpha = fade; for (const [x, y, ph, s] of f.st.c) { const u = (t * .9 + ph) % 1, yy = Y + y - 22 + u * 26, xx = X + x; ctx.globalAlpha = fade * Math.sin(u * Math.PI); for (let q = 0; q < 2; q++) { const o = q * 4; pline(ctx, xx - s, yy - s + o, xx, yy + o, 1, DR[4]); pline(ctx, xx + s, yy - s + o, xx, yy + o, 1, DR[4]); } }
      ctx.globalAlpha = 1; } });
};

// ---- u05 Singularity: a collapsing star - black core, tilted blazing accretion disc, polar jets, everything dragged inward
cast.mage_u05 = c => {
  const { m, P, tx, ty } = c, R = c.T(P.radius), dl = P.delay || .4;
  live(m, { el: 'dark', dur: dl, layer: 'back', draw(ctx, ox, oy, f) { const k = f.k, X = tx - ox, Y = ty - oy; ctx.globalAlpha = .45 * k; dither(ctx, X, Y, R, '#0a0412', .5); ctx.globalAlpha = .9; pring(ctx, X, Y, R, DR[3], 1.3, 2, R, f.t * 3, f.t * 3 + TAU, 3); for (let arm = 0; arm < 4; arm++) for (let i = 0; i < 30; i++) { const u = i / 30, r = R * (1 - u) * (1 - k * .3), a = arm * TAU / 4 + u * 5 - f.t * 6; px(ctx, X + Math.cos(a) * r, Y + Math.sin(a) * r, u > .6 ? 1 : 2, DR[2 + (u > .5 ? 1 : 0)]); } pdisc(ctx, X, Y, Math.round(8 * k), '#05020a'); ctx.globalAlpha = 1; } });
};
ground.mage_u05 = c => {
  const { m, P, tx, ty } = c, R = c.T(P.radius), DUR = 2.2;
  m.add(new c.K.Flash(m, { x: tx, y: ty, el: 'dark', r: 26, dur: .3 })); m.add(new c.K.Ring(m, { x: tx, y: ty, el: 'dark', r: R, n: 3, thick: 3, dur: .6 })); c.g.shake?.(.5, 7);
  live(m, { el: 'dark', dur: DUR, layer: 'both', tick(f, dt) { if (f.t < DUR - .5 && f.R() < dt * 40) { const a = f.R() * TAU; m.emit({ x: tx + Math.cos(a) * R, y: ty + Math.sin(a) * R, vx: -Math.cos(a) * R * 1.8, vy: -Math.sin(a) * R * 1.8, life: .55, s0: 2, ramp: DR, shape: 'wisp', glow: .6, drag: 0 }); } },
    draw(ctx, ox, oy, f, layer) {
      const t = f.t, X = tx - ox, Y = ty - oy, g = ease.out4(clamp(t / .25)), fade = 1 - ease.in(clamp((t - 1.5) / .7));
      if (layer === 'back') { ctx.globalAlpha = .6 * fade; dither(ctx, X, Y, R, '#08030f', .55); for (let i = 0; i < 4; i++) { const u = (t * 1.6 + i / 4) % 1, r = R * (1 - u); ctx.globalAlpha = fade * u; pring(ctx, X, Y, r, DR[2 + (i & 1)], 1.3, 1, r); } ctx.globalAlpha = fade; pring(ctx, X, Y, R, DR[3], 1.2, 2); for (let k = 0; k < 40; k++) { const a = t * 6 + k / 40 * TAU; if (Math.sin(a) > 0) continue; ctx.fillStyle = DR[3]; ctx.fillRect(Math.round(X + Math.cos(a) * 34 * g), Math.round(Y + Math.sin(a) * 10 * g), 2, 1); } ctx.globalAlpha = 1; return; }
      ctx.globalAlpha = fade; const jet = 40 * g; for (const s of [-1, 1]) for (let i = 0; i < jet; i += 2) { const w = Math.max(0, 3 * (1 - i / jet)); ctx.fillStyle = i % 8 < 4 ? DR[4] : DR[3]; ctx.fillRect(Math.round(X - w), Math.round(Y + s * (10 + i) - 0), Math.max(1, Math.round(w * 2)), 2); }
      pdisc(ctx, X, Y, Math.round(14 * g) + 2, DR[3]); pdisc(ctx, X, Y, Math.round(13 * g), '#030108');
      for (let k = 0; k < 40; k++) { const a = t * 6 + k / 40 * TAU; if (Math.sin(a) <= 0) continue; ctx.fillStyle = k % 3 ? DR[4] : '#ffffff'; ctx.fillRect(Math.round(X + Math.cos(a) * 34 * g), Math.round(Y + Math.sin(a) * 10 * g), 2, 2); ctx.fillStyle = DR[3]; ctx.fillRect(Math.round(X + Math.cos(a) * 28 * g), Math.round(Y + Math.sin(a) * 8 * g), 1, 1); }
      ctx.globalAlpha = 1; } });
};

{ const o = cast.mage_a21; cast.mage_a21 = c => { o(c); const { m, p, P } = c, DUR = Math.min(P.dur || 12, 12); // Stone Skin: a thick rocky cocoon of chunky plates plus a heavy earthen ground ring
  live(m, { el: 'earth', dur: DUR, layer: 'front', draw(ctx, ox, oy, f) { const t = f.t, X = p.x - ox, Y = p.y - oy, fa = clamp((DUR - t) / .6) * clamp(t / .3); ctx.globalAlpha = fa; pring(ctx, X, Y + 6, 17, ER[3], 1.1, 3, 8);
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + Math.sin(t * .8) * .1, hx = X + Math.cos(a) * 13, hy = Y - 8 + Math.sin(a) * 17 * .95; ctx.fillStyle = ER[1]; ctx.fillRect(Math.round(hx - 3), Math.round(hy - 3), 7, 7); ctx.fillStyle = ER[3]; ctx.fillRect(Math.round(hx - 3), Math.round(hy - 3), 6, 3); ctx.fillStyle = ER[4]; ctx.fillRect(Math.round(hx - 3), Math.round(hy - 3), 3, 1); }
    ctx.globalAlpha = 1; } }); }; }
