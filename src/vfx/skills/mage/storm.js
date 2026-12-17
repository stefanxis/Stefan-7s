// Lightning + wind group: Lightning Bolt, Chain Lightning, Thunderstorm, Arc Flash, Lightning Dash, Wind Blade, Tornado, Haste, Wind Step
import { Bolt } from '../../shapes.js';
import { TAU, clamp, lerp, ease, ramp, px, pline, pdisc, pring, C, live, jag, star4, dither, prng, hs, near, stunStars } from './common.js';
const LR = ramp('lightning'), WR = ramp('wind');
export const cast = {}, ground = {}, proj = {};

// ---- a09 Lightning Bolt: two crackling zigzag bolts; each hit calls a strike down and leaves stun stars
cast.mage_a09 = c => {
  const { m, a } = c, X = c.ox + Math.cos(a) * 8, Y = c.oy + Math.sin(a) * 8;
  for (const s of [-1, 1]) m.add(new c.K.Bolt(m, { x: X, y: Y, tx: X + Math.cos(a + s * .7) * 20, ty: Y + Math.sin(a + s * .7) * 20, el: 'lightning', jag: 6, w: 2, dur: .14, branches: 0 }));
  m.add(new c.K.Flash(m, { x: X, y: Y, el: 'lightning', r: 5, dur: .12 })); m.burst({ x: X, y: Y, n: 6, a, spread: 1.4, speed: 90, el: 'lightning', life: .2 });
};
proj.mage_a09 = {
  draw(ctx, pr, x, y, t) {
    const r = prng(Math.floor(pr.t * 32) * 131 + 7), a = pr.a, ca = Math.cos(a), sa = Math.sin(a), nx = -sa, ny = ca;
    const pts = [[x - ca * 8, y - sa * 8]]; for (let i = 1; i < 5; i++) { const j = (r() - .5) * 7; pts.push([x - ca * 8 + ca * i * 4 + nx * j, y - sa * 8 + sa * i * 4 + ny * j]); } pts.push([x + ca * 9, y + sa * 9]);
    for (let i = 0; i < pts.length - 1; i++) pline(ctx, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], 3, LR[1]);
    for (let i = 0; i < pts.length - 1; i++) pline(ctx, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], 1, i % 2 ? LR[4] : LR[3]);
    const b = pts[2]; pline(ctx, b[0], b[1], b[0] + nx * (r() - .5) * 14, b[1] + ny * (r() - .5) * 14, 1, LR[2]); px(ctx, x + ca * 8, y + sa * 8, 2, '#fff');
  },
  trail(g, pr, dt) { pr._e = (pr._e || 0) + dt; if (pr._e < .04) return; pr._e = 0; g.fxm.burst({ x: pr.x - Math.cos(pr.a) * 6, y: pr.y - Math.sin(pr.a) * 6, n: 2, speed: 50, rx: 4, ry: 4, el: 'lightning', life: .16, size: 1 }); },
  impact(g, pr, x, y) {
    const m = g.fxm;
    live(m, { el: 'lightning', dur: .26, draw(ctx, ox, oy, f) { const r = prng(Math.floor(f.t * 40) + 3); ctx.globalAlpha = 1 - f.k; let X = x - ox, Y = y - oy - 40; const n = 7; for (let i = 1; i <= n; i++) { const t = i / n, nX = x - ox + (i === n ? 0 : (r() - .5) * 8), nY = y - oy - 40 + 40 * t; pline(ctx, X, Y, nX, nY, 2, LR[2]); pline(ctx, X, Y, nX, nY, 1, '#fff'); X = nX; Y = nY; } ctx.globalAlpha = 1; } });
    m.burst({ x, y, n: 8, speed: 80, el: 'lightning', life: .22 }); stunStars(m, x, y, .9);
  },
};

// ---- a10 Chain Lightning: crackling orb; on hit arcs jump from enemy to enemy
cast.mage_a10 = c => {
  const { m, a } = c, X = c.ox + Math.cos(a) * 8, Y = c.oy + Math.sin(a) * 8;
  live(m, { el: 'lightning', dur: .3, draw(ctx, ox, oy, f) { const r = prng(Math.floor(f.t * 40) + 9), k = f.k; ctx.globalAlpha = 1 - k; pdisc(ctx, X - ox, Y - oy, Math.round(4 * (1 - k)) + 1, LR[3]); for (let i = 0; i < 5; i++) { const aa = r() * TAU, l = 6 + r() * 10 * (1 - k); jag(ctx, r, X - ox, Y - oy, X - ox + Math.cos(aa) * l, Y - oy + Math.sin(aa) * l, 4, 1.5, 1, i % 2 ? LR[4] : LR[2]); } ctx.globalAlpha = 1; } });
};
proj.mage_a10 = {
  draw(ctx, pr, x, y, t) {
    const r = prng(Math.floor(pr.t * 36) * 17 + 5); pdisc(ctx, x, y, 5, LR[1], .55); pdisc(ctx, x, y, 3, LR[2]); pdisc(ctx, x, y, 2, LR[3]); px(ctx, x - 1, y - 1, 2, '#fff');
    for (let i = 0; i < 5; i++) { const aa = pr.t * 6 + i / 5 * TAU + r() * .6, l = 7 + r() * 7; jag(ctx, r, x, y, x + Math.cos(aa) * l, y + Math.sin(aa) * l, 3, 1.5, 1, i % 2 ? LR[4] : LR[3]); }
  },
  trail(g, pr, dt) { pr._e = (pr._e || 0) + dt; if (pr._e < .03) return; pr._e = 0; g.fxm.burst({ x: pr.x, y: pr.y, n: 1, speed: 40, rx: 6, ry: 6, el: 'lightning', life: .2, size: 1 }); },
  impact(g, pr, x, y) {
    const m = g.fxm, targets = near(g, x, y, 110, 6).filter(q => Math.hypot(q.x - x, q.y - y) > 10).slice(0, 4); let px_ = x, py_ = y;
    m.burst({ x, y, n: 8, speed: 70, el: 'lightning', life: .2 }); live(m, { el: 'lightning', dur: .2, draw(ctx, ox, oy, f) { ctx.globalAlpha = 1 - f.k; pdisc(ctx, x - ox, y - oy, Math.round(6 * (1 - f.k)) + 1, '#fff'); ctx.globalAlpha = 1; } });
    targets.forEach((q, i) => { const x0 = px_, y0 = py_, x1 = q.x, y1 = q.y - 6; m.later(.06 + i * .07, () => { m.add(new Bolt(m, { x: x0, y: y0, tx: x1, ty: y1, el: 'lightning', jag: 8, w: 3, dur: .3, branches: 1 })); m.burst({ x: x1, y: y1, n: 8, speed: 70, el: 'lightning', life: .2 }); live(m, { el: 'lightning', dur: .22, draw(ctx, ox, oy, f) { ctx.globalAlpha = 1 - f.k; star4(ctx, x1 - ox, y1 - oy, Math.round(6 * (1 - f.k)) + 1, LR[3], '#fff'); ctx.globalAlpha = 1; } }); }); px_ = x1; py_ = y1; });
  },
};

// ---- a11 Thunderstorm: a dark storm cloud gathers over the circle, then bolt after bolt hammers it
const cloud = (ctx, X, Y, W, t, glow, R_) => { const blobs = 9; for (let i = 0; i < blobs; i++) { const u = i / (blobs - 1), bx = X + (u - .5) * W * 1.1 + Math.sin(t * .8 + i) * 2, by = Y + Math.sin(i * 2.3) * 4 - Math.sin(u * Math.PI) * 5, r = 9 + Math.sin(i * 1.7) * 3 + Math.sin(u * Math.PI) * 4; pdisc(ctx, bx, by + 3, r, '#1c1838'); pdisc(ctx, bx, by, r - 1, '#2e2858'); pdisc(ctx, bx - 1, by - 3, Math.max(2, r - 4), '#463e80'); if (glow > .1 && ((i * 5 + Math.floor(t * 18)) % 4 === 0)) pdisc(ctx, bx, by + 1, Math.max(2, r - 5), LR[2], .5 * glow); } };
cast.mage_a11 = c => {
  const { m, P, tx, ty } = c, R = c.T(P.radius), dl = P.delay || .55, CY = ty - 66;
  live(m, { el: 'lightning', dur: dl + .75, layer: 'both', draw(ctx, ox, oy, f, layer) {
    const t = f.t, X = tx - ox, Y = ty - oy;
    if (layer === 'back') { const k = clamp(t / dl); ctx.globalAlpha = .5; pring(ctx, X, Y, R, LR[2], 1.4, 1, R, f.t * 2, f.t * 2 + TAU, 3); ctx.globalAlpha = .25 * k; dither(ctx, X, Y, R, LR[1], .3); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + f.t * 3; star4(ctx, X + Math.cos(a) * R, Y + Math.sin(a) * R, 1, LR[3]); } ctx.globalAlpha = 1; return; }
    const grow = ease.out(clamp(t / .3)), fade = 1 - ease.in(clamp((t - dl - .35) / .4)); ctx.globalAlpha = fade * grow; cloud(ctx, X, Y - 66, R * 2 * grow + 14, t, clamp((t - dl + .25) * 3), null); ctx.globalAlpha = 1; } });
};
ground.mage_a11 = c => {
  const { m, P, tx, ty, K } = c, R = c.T(P.radius), CY = ty - 66, spots = [[-.6, -.2], [.5, .4], [-.2, .6], [.65, -.45], [0, 0]];
  spots.forEach(([dx, dy], i) => m.later(i * .06, () => { const x = tx + dx * R, y = ty + dy * R, last = i === spots.length - 1; m.add(new K.Bolt(m, { x: x + (dx * 14), y: CY + 8, tx: x, ty: y, el: 'lightning', jag: last ? 16 : 11, w: last ? 5 : 3, dur: last ? .4 : .28, branches: last ? 3 : 1 })); m.add(new K.Flash(m, { x, y, el: 'lightning', r: last ? 14 : 8, dur: .2 })); m.burst({ x, y, n: last ? 22 : 9, speed: last ? 120 : 70, el: 'lightning', life: .25 });
    live(m, { el: 'lightning', dur: 1.1, layer: 'back', draw(ctx, ox, oy, f) { ctx.globalAlpha = (1 - f.k) * .7; pdisc(ctx, x - ox, y - oy, last ? 6 : 3, '#15102a', .8); pring(ctx, x - ox, y - oy, last ? 8 : 4, LR[2], 1.4, 1); ctx.globalAlpha = 1; } }); if (last) { c.g.shake?.(.25, 4); stunStars(m, x, y, 1.1); } }));
};

// ---- a12 Arc Flash: a violent, jittering arc channeled from the staff for the whole duration; pulses on each damage tick
cast.mage_a12 = c => {
  const { m, p, P, a } = c, ca = Math.cos(a), sa = Math.sin(a), len = c.T(P.len), DUR = P.dur || 2, seed = c.seed;
  live(m, { el: 'lightning', dur: DUR, layer: 'front',
    tick(f, dt) { const t = f.t; if (f.R() < dt * 25 && t < DUR - .1) m.burst({ x: p.x + ca * len, y: p.y - 6 + sa * len, n: 1, a: a + Math.PI, spread: 2.6, speed: 80, el: 'lightning', life: .22, size: 1 }); if (f.R() < dt * 12) m.burst({ x: p.x + ca * f.R() * len, y: p.y - 6 + sa * f.R() * len, n: 1, speed: 30, rx: 12, ry: 12, el: 'lightning', life: .18, size: 1 }); },
    draw(ctx, ox, oy, f) {
      const t = f.t, fade = clamp((DUR - t) / .15), grow = clamp(t / .07), r = prng(Math.floor(t * 30) * 97 + seed), pulse = Math.max(0, 1 - ((t % .15) / .09)), L = len * grow;
      const sx = p.x + ca * 8 - ox, sy = p.y - 6 + sa * 8 - oy, nx = -sa, ny = ca, ex = sx + ca * L, ey = sy + sa * L; ctx.globalAlpha = fade;
      ctx.globalAlpha = fade * .3; for (let d = 0; d < L; d += 3) { px(ctx, sx + ca * d + nx * 10, sy + sa * d + ny * 10, 1, LR[1]); px(ctx, sx + ca * d - nx * 10, sy + sa * d - ny * 10, 1, LR[1]); }
      ctx.globalAlpha = fade * .4; dither(ctx, (sx + ex) / 2, (sy + ey) / 2, 0, LR[1], .2);
      ctx.globalAlpha = fade; const amp = 3 + pulse * 3, seg = 6; const strand = (w, col, am, off) => { let x0 = sx, y0 = sy; const n = Math.max(2, Math.round(L / seg)); for (let i = 1; i <= n; i++) { const u = i / n, j = i === n ? 0 : (r() - .5) * am * 2, X = sx + ca * L * u + nx * (j + off), Y = sy + sa * L * u + ny * (j + off); pline(ctx, x0, y0, X, Y, w, col); x0 = X; y0 = Y; } };
      strand(5 + Math.round(pulse * 2), LR[1], amp + 1, 0); strand(3, LR[3], amp, 0); strand(1, '#ffffff', amp * .6, 0); const nf = 3; for (let i = 0; i < nf; i++) { const u = .1 + r() * .8, bx = sx + ca * L * u, by = sy + sa * L * u, ang = a + (r() - .5) * 2.4, l = 8 + r() * 14; jag(ctx, r, bx, by, bx + Math.cos(ang) * l, by + Math.sin(ang) * l, 4, 2, 1, LR[2]); }
      pdisc(ctx, sx, sy, 3 + Math.round(pulse * 2), LR[3]); px(ctx, sx - 1, sy - 1, 2, '#fff'); star4(ctx, ex, ey, 3 + Math.round(pulse * 3), LR[3], '#fff'); ctx.globalAlpha = 1; } });
};

// ---- m05 Lightning Dash: the mage is a bolt - a forked streak, thunder rings at both ends, scorched trail
cast.mage_m05 = c => {
  const { m, P, a, K } = c, L = c.T(P.dist), x0 = c.ox, y0 = c.oy, x1 = x0 + Math.cos(a) * L, y1 = y0 + Math.sin(a) * L;
  m.add(new K.Bolt(m, { x: x0, y: y0, tx: x1, ty: y1, el: 'lightning', jag: 12, w: 4, dur: .3, branches: 3 })); m.add(new K.Bolt(m, { x: x0, y: y0 + 3, tx: x1, ty: y1 + 3, el: 'lightning', jag: 8, w: 2, dur: .22, branches: 0 }));
  for (const [x, y, big] of [[x0, y0, 0], [x1, y1, 1]]) { m.add(new K.Flash(m, { x, y, el: 'lightning', r: big ? 12 : 8, dur: .2 })); m.add(new K.Ring(m, { x, y: y + 6, el: 'lightning', r: big ? 26 : 16, flat: .6, dur: .35 })); for (let i = 0; i < 4; i++) { const b = i / 4 * TAU + (big ? .4 : 0); m.add(new K.Bolt(m, { x, y, tx: x + Math.cos(b) * 14, ty: y + Math.sin(b) * 14, el: 'lightning', jag: 4, w: 1, dur: .16, branches: 0 })); } }
  m.burst({ x: x1, y: y1, n: 12, a, spread: 2, speed: 90, el: 'lightning', life: .25 });
  live(m, { el: 'lightning', dur: .9, layer: 'back', draw(ctx, ox, oy, f) { const k = f.k, r = prng(Math.floor(f.t * 20) + 5); ctx.globalAlpha = (1 - ease.in(k)) * .8; jag(ctx, r, x0 - ox, y0 + 6 - oy, x1 - ox, y1 + 6 - oy, 6, 1.4, 1, '#15102a'); if (k < .5) { ctx.globalAlpha = (1 - k * 2); for (let i = 0; i < 6; i++) { const u = (i + .5) / 6; star4(ctx, x0 + (x1 - x0) * u - ox, y0 + 6 + (y1 - y0) * u - oy, 1, LR[3]); } } ctx.globalAlpha = 1; } });
};

// ---- a18 Wind Blade: three spinning crescent blades of cutting air
cast.mage_a18 = c => {
  const { m, a, P, K } = c, n = P.count || 3, sp = (P.spread || 14) * Math.PI / 180, X = c.ox + Math.cos(a) * 8, Y = c.oy + Math.sin(a) * 8;
  for (let i = 0; i < n; i++) { const aa = a + (i / (n - 1) - .5) * sp; m.add(new K.Crescent(m, { x: X, y: Y, angle: aa, r: 12 + i * 2, arc: 1.5, thick: 3, dir: i % 2 ? -1 : 1, el: 'wind', dur: .18, sparks: 0 })); }
  m.burst({ x: X, y: Y, n: 6, a, spread: 1.6, speed: 60, el: 'wind', shape: 'leaf', life: .5 });
};
proj.mage_a18 = {
  draw(ctx, pr, x, y, t) {
    const a = pr.a, w = 2.2, R = 10, tr = pr.trail || [];
    for (let k = 0; k < 2; k++) { const s = k ? 1 : -1; for (let i = 0; i < tr.length; i += 2) { const q = tr[i], u = i / tr.length; px(ctx, x + q.x - pr.x - Math.cos(a) * 3, y + q.y - pr.y + s * (4 + u * 0), 1, WR[1 + (u > .5 ? 1 : 0)]); } }
    for (let i = -8; i <= 8; i++) { const ang = a + i / 8 * w * .5, u = Math.abs(i) / 8, X = x + Math.cos(ang) * R - Math.cos(a) * R * .55, Y = y + Math.sin(ang) * R - Math.sin(a) * R * .55; const th = u < .6 ? 3 : 2; ctx.fillStyle = u < .35 ? WR[4] : u < .7 ? WR[3] : WR[2]; ctx.fillRect(Math.round(X), Math.round(Y), th, th); ctx.fillStyle = WR[1]; ctx.fillRect(Math.round(X - Math.cos(a) * 2), Math.round(Y - Math.sin(a) * 2), 1, 1); }
  },
  trail(g, pr, dt) { pr._e = (pr._e || 0) + dt; if (pr._e < .05) return; pr._e = 0; g.fxm.burst({ x: pr.x, y: pr.y, n: 1, a: pr.a + Math.PI, spread: .6, speed: 40, rx: 8, ry: 8, el: 'wind', shape: 'leaf', life: .5 }); },
  impact(g, pr, x, y) { const m = g.fxm; live(m, { el: 'wind', dur: .22, draw(ctx, ox, oy, f) { const k = f.k, X = x - ox, Y = y - oy, l = 3 + 9 * ease.out(clamp(k * 3)); ctx.globalAlpha = 1 - k; pline(ctx, X - l, Y - l, X + l, Y + l, 1, WR[4]); pline(ctx, X + l, Y - l, X - l, Y + l, 1, WR[3]); ctx.globalAlpha = 1; } }); m.burst({ x, y, n: 6, speed: 70, el: 'wind', shape: 'leaf', life: .5 }); },
};

// ---- a19 Tornado: a funnel of spinning air with debris rises over the target circle
cast.mage_a19 = c => {
  const { m, P, tx, ty } = c, R = c.T(P.radius), dl = P.delay || .55;
  live(m, { el: 'wind', dur: dl, layer: 'back', draw(ctx, ox, oy, f) { const k = f.k, X = tx - ox, Y = ty - oy; ctx.globalAlpha = .35 * k; dither(ctx, X, Y, R, WR[1], .25); ctx.globalAlpha = .9; for (let j = 0; j < 3; j++) { const rr = R * (1 - j * .28), s = f.t * (3 + j * 2); pring(ctx, X, Y, rr, WR[2 + (j % 2)], 1.3, 1, rr, s, s + 1.8 + k, 0); pring(ctx, X, Y, rr, WR[3], 1.3, 1, rr, s + 3.4, s + 4.4); } for (let i = 0; i < 10; i++) { const a = f.t * 5 + i * 1.7, d = R * (1 - k * .8) * (.4 + .6 * ((i * .37) % 1)); px(ctx, X + Math.cos(a) * d, Y + Math.sin(a) * d, 1, WR[3]); } ctx.globalAlpha = 1; } });
};
ground.mage_a19 = c => {
  const { m, P, tx, ty } = c, R = c.T(P.radius), H = 84, DUR = 1.7;
  m.add(new c.K.Ring(m, { x: tx, y: ty, el: 'wind', r: R, dash: 4, dur: .5 })); m.burst({ x: tx, y: ty, n: 16, speed: R * 2, el: 'wind', shape: 'leaf', up: 40 });
  live(m, { el: 'wind', dur: DUR, layer: 'both', tick(f, dt) { if (f.R() < dt * 16) { const a = f.R() * TAU; m.emit({ x: tx + Math.cos(a) * R * .8, y: ty + Math.sin(a) * R * .8, vx: -Math.sin(a) * 60, vy: -28, life: .7, s0: 1, ramp: WR, shape: 'leaf', glow: .2, drag: .3, rot: 0, tw: 1 }); } },
    draw(ctx, ox, oy, f, layer) {
      const t = f.t, grow = ease.out(clamp(t / .2)), fade = clamp((DUR - t) / .35), X = tx - ox, Y = ty - oy, front = layer === 'front';
      if (layer === 'back') { ctx.globalAlpha = .3 * fade; dither(ctx, X, Y, R, '#1c3a30', .35); ctx.globalAlpha = .7 * fade; pring(ctx, X, Y, R, WR[2], 1.4, 1, R, -t * 2, -t * 2 + TAU, 3); ctx.globalAlpha = 1; }
      ctx.globalAlpha = fade; const N = 30;
      for (let i = 0; i < N; i++) { const u = i / N, hh = u * H * grow, rr = (4 + 24 * Math.pow(u, .8)) * grow, sway = Math.sin(t * 3 + u * 3) * 4 * u, cx = X + sway, cy = Y - hh;
        if (!front) { ctx.globalAlpha = fade * .45; ctx.fillStyle = WR[0]; ctx.fillRect(Math.round(cx - rr), Math.round(cy - 1), Math.round(rr * 2), 4); ctx.globalAlpha = fade * .5; ctx.fillStyle = WR[1]; ctx.fillRect(Math.round(cx - rr + 1), Math.round(cy), Math.round(rr * 2 - 2), 2); ctx.globalAlpha = fade; }
        for (let s_ = 0; s_ < 3; s_++) { const a0 = t * 11 + u * 9 + s_ * TAU / 3; for (let q = 0; q < 9; q++) { const a = a0 + q * .16, d = Math.sin(a); if ((d > 0) !== front) continue; ctx.fillStyle = d > 0 ? (q > 5 ? WR[4] : WR[3]) : WR[2]; ctx.fillRect(Math.round(cx + Math.cos(a) * rr), Math.round(cy + d * rr * .28), 2, 2); } } }
      if (front) { for (let i = 0; i < 5; i++) { const a = t * 6 + i * 1.26, rr = R * (.55 + .2 * Math.sin(t * 2 + i)), hh = 6 + 14 * ((i * .31 + t * .8) % 1); px(ctx, X + Math.cos(a) * rr, Y + Math.sin(a) * rr * .8 - hh * .4, 2, WR[3]); } }
      ctx.globalAlpha = 1; } });
};

// ---- a25 Haste: blurred speed arcs whirl around the arms; streak lines peel off
cast.mage_a25 = c => {
  const { m, p, P } = c, DUR = Math.min(P.dur || 16, 16);
  for (let i = 0; i < 6; i++) { const y = p.y - 14 + i * 4, s = i % 2 ? 1 : -1; m.add(new c.K.Lance(m, { x: p.x - s * 6, y, angle: s > 0 ? 0 : Math.PI, len: 22 + (i % 3) * 6, w: 1, el: 'wind', dur: .22 })); }
  m.add(new c.K.Ring(m, { x: p.x, y: p.y, el: 'wind', r: 26, flat: .55, dur: .4, dash: 3 }));
  live(m, { el: 'wind', dur: DUR, layer: 'both',
    tick(f, dt) { if (f.R() < dt * 4) { const s = f.R() < .5 ? -1 : 1; m.emit({ x: p.x + s * 8, y: p.y - 10 + f.R() * 8, vx: s * 70, vy: 0, life: .25, s0: 1, ramp: WR, shape: 'spark', glow: .3, drag: .5 }); } },
    draw(ctx, ox, oy, f, layer) {
      const t = f.t, fa = clamp((DUR - t) / .5), X = p.x - ox, Y = p.y - 8 - oy; ctx.globalAlpha = fa * .9;
      for (let j = 0; j < 2; j++) { const rx = 13 - j * 3, ry = 4.5 - j, sp = (j ? -1 : 1) * (14 + j * 3), a0 = t * sp; for (let s = 0; s < 3; s++) { const st = a0 + s * TAU / 3; for (let q = 0; q < 14; q++) { const a = st + q * .07, front = Math.sin(a) > 0; if ((layer === 'front') !== front) continue; ctx.fillStyle = q > 9 ? WR[4] : q > 5 ? WR[3] : WR[2]; ctx.fillRect(Math.round(X + Math.cos(a) * rx), Math.round(Y + j * 5 + Math.sin(a) * ry), 1 + (q > 8), 1); } } }
      if (layer === 'front') for (let i = 0; i < 3; i++) { const k = ((t * 1.6 + i / 3) % 1), yy = Y + 12 - k * 34, xx = X + (i - 1) * 7; ctx.globalAlpha = fa * Math.sin(k * Math.PI); for (let w = 0; w < 2; w++) { const cl = w ? WR[2] : WR[4]; pline(ctx, xx - 8, yy + 6 + w * 4, xx, yy + w * 4, 2, cl); pline(ctx, xx + 8, yy + 6 + w * 4, xx, yy + w * 4, 2, cl); } }
      if (layer === 'back') { ctx.globalAlpha = fa * .5; pring(ctx, X, Y + 11, 16, WR[3], 1, 2, 8, t * 6, t * 6 + 2.4, 1); pring(ctx, X, Y + 11, 16, WR[3], 1, 2, 8, t * 6 + Math.PI, t * 6 + Math.PI + 2.4, 1); }
      ctx.globalAlpha = 1; } });
};

// ---- m03 Wind Step: wind wings flap at the ankles, dust and leaves puff up behind each step
cast.mage_m03 = c => {
  const { m, p, P } = c, DUR = Math.min(P.dur || 16, 16); let lx = p.x, ly = p.y;
  m.add(new c.K.Ring(m, { x: p.x, y: p.y, el: 'wind', r: 22, flat: .55, n: 2, dur: .5 })); m.burst({ x: p.x, y: p.y, n: 14, speed: 40, up: 60, rx: 14, el: 'wind', shape: 'leaf', life: .8 });
  live(m, { el: 'wind', dur: DUR, layer: 'both',
    tick(f, dt) { const d = Math.hypot(p.x - lx, p.y - ly); if (d > .4 && f.R() < .7) m.burst({ x: p.x, y: p.y + 2, n: 1, a: Math.atan2(ly - p.y, lx - p.x), spread: .6, speed: 22, el: 'wind', shape: f.R() < .5 ? 'smoke' : 'leaf', size: 2, s1: 3, life: .45, glow: 0, ramp: ['#40a888', '#80e0c0', '#c0fff0', '#e8fff8'] }); lx = p.x; ly = p.y; },
    draw(ctx, ox, oy, f, layer) {
      if (layer !== 'front') return; const t = f.t, fa = clamp((DUR - t) / .5), X = p.x - ox, Y = p.y - 2 - oy; ctx.globalAlpha = fa * .85;
      for (const s of [-1, 1]) { const flap = Math.sin(t * 9 + (s > 0 ? 1 : 0)) * .35; for (let i = 0; i < 4; i++) { const ang = -Math.PI / 2 + s * (.55 + i * .28) + flap, l = 16 - i * 2.4 + 2, x0 = X + s * 5, y0 = Y; pline(ctx, x0, y0, x0 + Math.cos(ang) * l, y0 + Math.sin(ang) * l, i < 2 ? 2 : 1, i % 2 ? WR[3] : WR[2]); px(ctx, x0 + Math.cos(ang) * l, y0 + Math.sin(ang) * l, 1, WR[4]); } }
      pring(ctx, X, Y + 8, 17, WR[3], 1.2, 2, 7, t * 5, t * 5 + 2.6, 1); pring(ctx, X, Y + 8, 17, WR[3], 1.2, 2, 7, t * 5 + Math.PI, t * 5 + Math.PI + 2.6, 1); for (let i = 0; i < 3; i++) { const u = (t * 1.8 + i / 3) % 1; ctx.globalAlpha = fa * Math.sin(u * Math.PI); pline(ctx, X - 7, Y + 8 - u * 28 + 3, X - 2, Y + 8 - u * 28, 1, WR[4]); pline(ctx, X + 3, Y + 8 - u * 28 + 3, X - 2, Y + 8 - u * 28, 1, WR[4]); } ctx.globalAlpha = 1; } });
};

{ const i0 = proj.mage_a10.impact, t0 = proj.mage_a10.trail; proj.mage_a10.impact = (g, pr, x, y) => { i0?.(g, pr, x, y); // Chain Lightning: a lingering static halo with jittering arcs on the first victim
  live(g.fxm, { el: 'lightning', dur: 0.9, layer: 'front', draw(ctx, ox, oy, f) { const k = f.k, X = x - ox, Y = y - oy, e = ease.out(clamp(k * 3)), fl = Math.floor(f.t * 22); ctx.globalAlpha = 1 - k; pring(ctx, X, Y, 5 + 13 * e, LR[3], 1.2, 2, 5 + 13 * e); for (let i = 0; i < 5; i++) { const q = i * 1.26 + fl * 1.7, l = 9 + 8 * e; pline(ctx, X, Y, X + Math.cos(q) * l * .5 + ((fl + i) % 3 - 1) * 2, Y + Math.sin(q) * l * .5, 1, '#ffffff'); pline(ctx, X + Math.cos(q) * l * .5, Y + Math.sin(q) * l * .5, X + Math.cos(q) * l, Y + Math.sin(q) * l, 1, LR[4]); } ctx.globalAlpha = 1; } }); };
  proj.mage_a10.trail = (g, pr, dt) => { t0?.(g, pr, dt); pr._f = (pr._f || 0) + dt; if (pr._f > 0.025) { pr._f = 0; g.fxm.burst({ x: pr.x, y: pr.y, n: 2, a: pr.a + Math.PI, spread: 2, speed: 30, el: 'lightning', shape: 'spark', size: 2, life: 0.3 }); } }; }
