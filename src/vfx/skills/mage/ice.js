// Ice group: Ice Lance, Frost Nova, Blizzard, Glacial Spike, Frost Armor, Frost Slide, Absolute Zero
import { TAU, clamp, lerp, ease, ramp, px, pline, pdisc, pring, C, live, spike, dither, star4, jag } from './common.js';
const IR = ramp('ice');
export const cast = {}, ground = {}, proj = {};
const crystal = (ctx, x, y, h, w) => spike(ctx, x, y, h, w, IR[3], IR[2], IR[4], IR[1]);
function snowflake(ctx, x, y, r, col, col2, rot = 0, arms = 6) { for (let i = 0; i < arms; i++) { const a = rot + i / arms * TAU, ca = Math.cos(a), sa = Math.sin(a); pline(ctx, x, y, x + ca * r, y + sa * r, 1, col); for (const f of [.45, .72]) { const bx = x + ca * r * f, by = y + sa * r * f, l = r * (.3 - f * .12); for (const s of [-1, 1]) pline(ctx, bx, by, bx + Math.cos(a + s * .9) * l, by + Math.sin(a + s * .9) * l, 1, col2); } } }

// ---- a05 Ice Lance: single long crystal spear; frost mist + sparkle trail; frost clamp (slow) on the target's feet
cast.mage_a05 = c => {
  const { m, a } = c, X = c.ox + Math.cos(a) * 9, Y = c.oy + Math.sin(a) * 9;
  live(m, { el: 'ice', dur: .28, draw(ctx, ox, oy, f) { const k = f.k, x = X - ox, y = Y - oy; ctx.globalAlpha = 1 - k * k; snowflake(ctx, x, y, Math.round(3 + 6 * ease.out(clamp(k * 2.5))), IR[3], IR[2], f.t * 8, 4); px(ctx, x - 1, y - 1, 2, IR[4]); ctx.globalAlpha = 1; } });
  m.add(new c.K.Lance(m, { x: X, y: Y, angle: a, len: 26, w: 2, el: 'ice', dur: .2 })); m.burst({ x: X, y: Y, n: 7, a, spread: 1.2, speed: 50, el: 'ice', shape: 'shard', size: 1, life: .4 });
};
proj.mage_a05 = {
  draw(ctx, pr, x, y, t) {
    const a = pr.a, ca = Math.cos(a), sa = Math.sin(a), na = [-sa, ca], L = 9;
    pline(ctx, x - ca * L, y - sa * L, x + ca * (L - 3), y + sa * (L - 3), 3, IR[1]); pline(ctx, x - ca * (L - 1), y - sa * (L - 1), x + ca * (L - 3), y + sa * (L - 3), 1, IR[3]);
    pline(ctx, x + ca * (L - 4), y + sa * (L - 4), x + ca * (L + 3), y + sa * (L + 3), 2, IR[2]); px(ctx, x + ca * (L + 3) - 1, y + sa * (L + 3) - 1, 2, IR[4]);
    for (const s of [-1, 1]) { pline(ctx, x - ca * 4 + na[0] * s * 1, y - sa * 4 + na[1] * s * 1, x - ca * 9 + na[0] * s * 4, y - sa * 9 + na[1] * s * 4, 1, IR[2]); }
    if (Math.sin(pr.t * 24) > 0.3) px(ctx, x + ca * 2, y + sa * 2, 1, '#fff');
  },
  trail(g, pr, dt) { const m = g.fxm; pr._e = (pr._e || 0) + dt; if (pr._e < .03) return; pr._e = 0; m.burst({ x: pr.x - Math.cos(pr.a) * 8, y: pr.y - Math.sin(pr.a) * 8, n: 1, speed: 12, rx: 3, ry: 3, el: 'ice', shape: 'plus', life: .5, g: 14 }); if (m.R() < .6) m.burst({ x: pr.x - Math.cos(pr.a) * 10, y: pr.y - Math.sin(pr.a) * 10, n: 1, speed: 6, el: 'ice', shape: 'smoke', size: 2, s1: 4, life: .4, glow: 0, ramp: ['#2a6ab8', '#5ab8f0', '#a8e8ff', '#d8f8ff'] }); },
  impact(g, pr, x, y) {
    const m = g.fxm; m.burst({ x, y, n: 9, speed: 90, a: pr.a, spread: 2.6, el: 'ice', shape: 'shard', size: 2, life: .5 });
    live(m, { el: 'ice', dur: .75, draw(ctx, ox, oy, f) { const k = f.k, X = x - ox, Y = y - oy; ctx.globalAlpha = 1 - ease.in(clamp(k * 1.3)); snowflake(ctx, X, Y, Math.round(10 * ease.out(clamp(k * 4))), IR[4], IR[3], .3);
      const r = lerp(16, 7, ease.out(clamp(k * 1.5))); ctx.globalAlpha = 1 - ease.in(clamp((k - .4) / .6)); pring(ctx, X, Y + 6, r, IR[3], 1.2, 1, r * .55); pring(ctx, X, Y + 6, r - 2, IR[2], 1.6, 1, (r - 2) * .55, 0, TAU, 2); ctx.globalAlpha = 1; } });
  },
};

// ---- a06 Frost Nova: freezing disc spreads from the caster, cracks, crystals erupt on the rim and stay
cast.mage_a06 = c => {
  const { m, p, P } = c, R = c.T(P.radius), x = p.x, y = p.y; const n = 12;
  m.burst({ x, y, n: 22, speed: R * 2.2, el: 'ice', shape: 'shard', size: 2 }); m.add(new c.K.Flash(m, { x, y: y - 4, el: 'ice', r: 12, dur: .2 }));
  live(m, { el: 'ice', dur: 1.5, layer: 'both',
    init(f) { f.st.cr = []; for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + f.R() * .5; f.st.cr.push([a, R * (.55 + f.R() * .4), f.R()]); } f.st.sp = []; for (let i = 0; i < n; i++) f.st.sp.push([i / n * TAU + .13, 12 + f.R() * 10, 3 + f.R() * 2, f.R() * .15]); },
    draw(ctx, ox, oy, f, layer) {
      const t = f.t, k = f.k, e = ease.out4(clamp(t / .3)), r = R * e, fade = 1 - ease.in(clamp((k - .62) / .38)), X = x - ox, Y = y - oy;
      if (layer === 'back') { ctx.globalAlpha = .55 * fade; dither(ctx, X, Y, Math.round(r), IR[2], .5); ctx.globalAlpha = .8 * fade; dither(ctx, X, Y, Math.round(r * .55), IR[3], .5); ctx.globalAlpha = fade; pring(ctx, X, Y, r, IR[4], 1.1, 2); pring(ctx, X, Y, r * .7, IR[3], 1.4, 1, r * .7, 0, TAU, 3);
        for (const [a, l] of f.st.cr) { const ll = l * e; jag(ctx, () => .5 + Math.sin(a * 91) * .3, X, Y, X + Math.cos(a) * ll, Y + Math.sin(a) * ll, 5, 1.2, 1, IR[4]); } ctx.globalAlpha = 1; return; }
      const list = f.st.sp.map(s => ({ x: X + Math.cos(s[0]) * R * .92, y: Y + Math.sin(s[0]) * R * .92, h: s[1], w: s[2], d: s[3] })).sort((p_, q) => p_.y - q.y);
      for (const s of list) { const u = clamp((t - .05 - s.d) / .12); if (u <= 0) continue; ctx.globalAlpha = fade; crystal(ctx, s.x, s.y, Math.round(s.h * ease.out4(u)), s.w); } ctx.globalAlpha = 1;
    } });
};

// ---- a07 Blizzard: swirling snow telegraph, then a slanted storm of snow streaks and hail over the circle
cast.mage_a07 = c => {
  const { m, P, tx, ty } = c, R = c.T(P.radius), dl = P.delay || .7;
  live(m, { el: 'ice', dur: dl, layer: 'both', draw(ctx, ox, oy, f, layer) {
    if (layer === 'front') return; const k = f.k, X = tx - ox, Y = ty - oy; ctx.globalAlpha = .3 * k; dither(ctx, X, Y, R, IR[1], .4); ctx.globalAlpha = .9;
    for (let j = 0; j < 3; j++) pring(ctx, X, Y, R * (1 - j * .2), IR[3 - j % 2], 1.3, 1, R * (1 - j * .2), f.t * (2 + j) * (j % 2 ? -1 : 1), f.t * (2 + j) * (j % 2 ? -1 : 1) + 2.6, 0);
    for (let i = 0; i < 14; i++) { const a = f.t * 2.4 + i * 2.1, d = R * ((i * .137) % 1) * k; px(ctx, X + Math.cos(a) * d, Y + Math.sin(a) * d, 1, '#fff'); } ctx.globalAlpha = 1; } });
};
ground.mage_a07 = c => {
  const { m, P, tx, ty } = c, R = c.T(P.radius), N = 56;
  m.burst({ x: tx, y: ty, n: 16, speed: R * 1.8, el: 'ice', shape: 'shard' });
  live(m, { el: 'ice', dur: 1.9, layer: 'both', init(f) { f.st.s = []; for (let i = 0; i < N; i++) { const a = f.R() * TAU, d = Math.sqrt(f.R()) * R; f.st.s.push([Math.cos(a) * d, Math.sin(a) * d, .8 + f.R() * 1.1, f.R(), f.R() < .15]); } },
    draw(ctx, ox, oy, f, layer) {
      const k = f.k, X = tx - ox, Y = ty - oy, fade = 1 - ease.in(clamp((k - .7) / .3)), grow = clamp(f.t / .2);
      if (layer === 'back') { ctx.globalAlpha = .55 * fade * grow; dither(ctx, X, Y, R, IR[2], .38 + .1 * Math.sin(f.t * 6)); ctx.globalAlpha = .5 * fade; dither(ctx, X, Y, Math.round(R * .6), IR[4], .3); ctx.globalAlpha = .9 * fade; pring(ctx, X, Y, R, IR[3], 1.2, 1, R, f.t, f.t + TAU, 3); ctx.globalAlpha = 1; return; }
      ctx.globalAlpha = fade * grow; const H = 78;
      for (const [sx, sy, sp, ph, big] of f.st.s) { const u = (f.t * sp + ph) % 1, hh = H * (1 - u), x0 = X + sx + 22 * (1 - u) - 10, y0 = Y + sy - hh, L = big ? 9 : 6; pline(ctx, x0, y0, x0 - 5 * (L / 6), y0 - L * .9, big ? 2 : 1, big ? IR[3] : IR[4]); if (big) px(ctx, x0, y0, 2, '#fff'); if (u > .93) { star4(ctx, X + sx + 12, Y + sy, 1, IR[3]); } }
      ctx.globalAlpha = 1; } });
};

// ---- a08 Glacial Spike: cracks crawl over the ground, then a giant faceted spike bursts up ringed by shards
const spikeRing = (R, seed) => { const o = []; for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + .2, r = R * (.62 + ((i * 37 + seed) % 10) / 100); o.push([Math.cos(a) * r, Math.sin(a) * r, 26 + ((i * 53 + seed) % 14), 4 + (i % 3), .02 + (i % 5) * .025]); } return o; };
cast.mage_a08 = c => {
  const { m, P, tx, ty } = c, R = c.T(P.radius), dl = P.delay || .85;
  live(m, { el: 'ice', dur: dl, layer: 'back', init(f) { f.st.l = []; for (let i = 0; i < 11; i++) f.st.l.push([i / 11 * TAU + f.R() * .4, R * (.5 + f.R() * .5)]); },
    draw(ctx, ox, oy, f) { const k = f.k, X = tx - ox, Y = ty - oy; ctx.globalAlpha = .45 * k; dither(ctx, X, Y, R, IR[1], .35); ctx.globalAlpha = .6 + .4 * k; pring(ctx, X, Y, R, IR[3], 1.3, 1, R, 0, TAU, 4);
      for (const [a, l] of f.st.l) { const ll = l * ease.out(k); jag(ctx, () => .5 + Math.sin(a * 77 + ll) * .4, X, Y, X + Math.cos(a) * ll, Y + Math.sin(a) * ll, 5, 1.6, 1, k > .6 ? IR[4] : IR[3]); } if (k > .55) { ctx.globalAlpha = (k - .55) * 2; pdisc(ctx, X, Y, Math.round(6 * k), IR[3], .6); } ctx.globalAlpha = 1; } });
};
ground.mage_a08 = c => {
  const { m, P, tx, ty, seed } = c, R = c.T(P.radius), ring = spikeRing(R, seed);
  m.add(new c.K.Ring(m, { x: tx, y: ty, el: 'ice', r: R, n: 2, thick: 3, dur: .45 })); m.burst({ x: tx, y: ty, n: 22, speed: R * 2, el: 'ice', shape: 'shard', up: 60 }); c.g.shake?.(.2, 4);
  live(m, { el: 'ice', dur: 1.6, layer: 'both', init(f) { f.st.shat = false; },
    tick(f) { if (!f.st.shat && f.t > 1.05) { f.st.shat = true; m.add(new c.K.Flash(m, { x: tx, y: ty - 30, el: 'ice', r: 14, dur: .2 })); m.burst({ x: tx, y: ty - 25, n: 30, speed: 90, el: 'ice', shape: 'shard', up: 50 }); } },
    draw(ctx, ox, oy, f, layer) {
      const t = f.t, X = tx - ox, Y = ty - oy; if (layer === 'back') { const fa = 1 - ease.in(clamp((t - .9) / .7)); ctx.globalAlpha = .6 * fa; dither(ctx, X, Y, R, IR[2], .45); ctx.globalAlpha = fa; pring(ctx, X, Y, R, IR[4], 1.1, 1); ctx.globalAlpha = 1; return; }
      const sp = ring.map(q => ({ x: X + q[0], y: Y + q[1], h: q[2], w: q[3], d: q[4], big: 0 })); sp.push({ x: X, y: Y, h: 78, w: 12, d: 0, big: 1 }); sp.sort((p_, q) => p_.y - q.y);
      for (const s of sp) { const u = ease.out4(clamp((t - s.d) / (s.big ? .16 : .12))), life = s.big ? clamp((1.05 - t) / .1) : 1 - ease.in(clamp((t - .75) / .4)); if (u <= 0 || life <= 0) continue; ctx.globalAlpha = life; const h = Math.round(s.h * u); crystal(ctx, s.x, s.y, h, s.w); if (s.big) { pline(ctx, s.x - 3, s.y - 6, s.x - 1, s.y - h * .8, 1, IR[4]); ctx.fillStyle = IR[1]; ctx.fillRect(Math.round(s.x - 1), Math.round(s.y - h * .55), 1, Math.round(h * .3)); } }
      ctx.globalAlpha = 1; } });
};

// ---- a23 Frost Armor: shards of ice circle the torso like plated armor, frost rim at the feet, snow drifts off
cast.mage_a23 = c => {
  const { m, p, P } = c, DUR = Math.min(P.dur || 8, 8), N = 8;
  m.add(new c.K.Ring(m, { x: p.x, y: p.y, el: 'ice', r: 24, flat: .55, dur: .4 })); m.burst({ x: p.x, y: p.y - 6, n: 12, speed: 40, el: 'ice', shape: 'shard', size: 1 });
  live(m, { el: 'ice', dur: DUR, layer: 'both',
    tick(f, dt) { if (f.R() < dt * 5) m.burst({ x: p.x, y: p.y - 12, n: 1, speed: 6, rx: 14, el: 'ice', shape: 'plus', life: .8, g: 24 }); },
    draw(ctx, ox, oy, f, layer) {
      const t = f.t, X = p.x - ox, Y = p.y - 6 - oy, fa = clamp((DUR - t) / .6) * (DUR - t < 1.5 && Math.sin(t * 20) > .6 ? .5 : 1), tin = ease.out(clamp(t / .35)); ctx.globalAlpha = fa;
      if (layer === 'back') { pring(ctx, X, Y + 6, 15, IR[2], 1.3, 1, 7, 0, TAU, 2); ctx.globalAlpha = fa * .22; pdisc(ctx, X, Y - 2, 13, IR[3], .5); ctx.globalAlpha = fa * .95; pring(ctx, X, Y - 2, 15, IR[4], 1.1, 2, 21); for (let i = 0; i < 5; i++) { const q = i / 5 * TAU + t * .3, hx = X + Math.cos(q) * 15, hy = Y - 2 + Math.sin(q) * 21; pline(ctx, hx, hy, hx + Math.cos(q) * 4, hy + Math.sin(q) * 5, 2, IR[4]); } ctx.globalAlpha = fa; }
      for (let i = 0; i < N; i++) { const a = t * 1.7 + i / N * TAU, front = Math.sin(a) > 0; if ((layer === 'front') !== front) continue; const rr = lerp(26, 11, tin), x = X + Math.cos(a) * rr, y = Y + Math.sin(a) * rr * .38 + (i % 2 ? 2 : -3);
        const s = front ? 3 : 2; for (let j = -s; j <= s; j++) { const w = s - Math.abs(j); ctx.fillStyle = j < 0 ? IR[3] : IR[2]; ctx.fillRect(Math.round(x - w), Math.round(y + j), w * 2 + 1, 1); } px(ctx, x, y - s, 1, IR[4]); }
      if (layer === 'front') { ctx.globalAlpha = fa * .5; pring(ctx, X, Y, 9 + Math.sin(t * 4), IR[3], 2, 1, 11, Math.PI * .1, Math.PI * .9); } ctx.globalAlpha = 1; } });
};

// ---- m04 Frost Slide: a strip of ice is laid along the dash path, snow sprays from the skid
cast.mage_m04 = c => {
  const { m, P, a } = c, L = c.T(P.dist), x0 = c.ox, y0 = c.oy + 6, ca = Math.cos(a), sa = Math.sin(a), nx = -sa, ny = ca;
  for (let i = 0; i < 5; i++) m.later(i * .035, () => { const d = L * (i + .5) / 5; m.burst({ x: x0 + ca * d, y: y0 + sa * d, n: 6, a: a + Math.PI / 2, spread: 3, speed: 55, el: 'ice', shape: 'shard', size: 1, life: .4 }); });
  m.later(.16, () => { m.burst({ x: x0 + ca * L, y: y0 + sa * L, n: 14, a, spread: 1.6, speed: 90, el: 'ice', shape: 'smoke', size: 2, s1: 4, life: .5, glow: 0, ramp: IR.slice(1) }); });
  live(m, { el: 'ice', dur: 1.7, layer: 'back', init(f) { f.st.g = []; for (let i = 0; i < 12; i++) f.st.g.push([f.R(), f.R() * 2 - 1, f.R()]); },
    draw(ctx, ox, oy, f) {
      const t = f.t, grow = clamp(t / .16), fade = 1 - ease.in(clamp((t - 1.0) / .7)), len = L * grow, n = Math.ceil(len / 2); ctx.globalAlpha = fade;
      for (let i = 0; i < n; i++) { const d = i * 2, w = 7 + Math.sin(i * .4) * 1.2, bx = x0 + ca * d - ox, by = y0 + sa * d - oy; for (let j = -w; j <= w; j += 1) { ctx.fillStyle = Math.abs(j) > w - 1.5 ? IR[4] : (Math.abs(j) < 2 ? IR[3] : IR[2]); ctx.globalAlpha = fade * (Math.abs(j) > w - 1.5 ? .95 : .55); ctx.fillRect(Math.round(bx + nx * j), Math.round(by + ny * j), 2, 2); } }
      ctx.globalAlpha = fade; for (const [u, s, h] of f.st.g) { const d = u * len, bx = x0 + ca * d - ox + nx * s * 6, by = y0 + sa * d - oy + ny * s * 6; pline(ctx, bx - 2, by + 1, bx + 2, by - 1, 1, IR[4]); px(ctx, bx, by, 1, '#fff'); }
      ctx.globalAlpha = fade; for (let i = 0; i < 6; i++) { const d = len * (i + .5) / 6, s = i % 2 ? 1 : -1, bx = x0 + ca * d - ox + nx * s * 8, by = y0 + sa * d - oy + ny * s * 8; if (d < len) crystal(ctx, bx, by + 2, 6 + (i % 3) * 2, 2); } ctx.globalAlpha = 1; } });
};

// ---- u02 Absolute Zero: a huge snowflake freezes the ground, ring of towering ice pillars, snowfall
cast.mage_u02 = c => {
  const { m, p, P } = c, R = c.T(P.radius), x = p.x, y = p.y, N = 16;
  m.add(new c.K.Flash(m, { x, y: y - 6, el: 'ice', r: 26, dur: .3 })); m.add(new c.K.Ring(m, { x, y, el: 'ice', r: R, n: 3, thick: 3, dur: .6 })); m.burst({ x, y, n: 40, speed: R * 2.4, el: 'ice', shape: 'shard', size: 2 }); c.g.shake?.(.3, 5);
  live(m, { el: 'ice', dur: 2.4, layer: 'both', init(f) { f.st.sn = []; for (let i = 0; i < 40; i++) { const a = f.R() * TAU, d = Math.sqrt(f.R()) * R; f.st.sn.push([Math.cos(a) * d, Math.sin(a) * d, .5 + f.R() * .6, f.R()]); } },
    draw(ctx, ox, oy, f, layer) {
      const t = f.t, X = x - ox, Y = y - oy, e = ease.out4(clamp(t / .4)), fade = 1 - ease.in(clamp((t - 1.5) / .9));
      if (layer === 'back') { ctx.globalAlpha = .6 * fade; dither(ctx, X, Y, Math.round(R * e), '#0a1a40', .6); ctx.globalAlpha = .55 * fade; dither(ctx, X, Y, Math.round(R * e * .92), IR[3], .4); ctx.globalAlpha = fade;
        pring(ctx, X, Y, R * e, IR[4], 1.1, 2); pring(ctx, X, Y, R * e * .55, IR[3], 1.4, 1, R * e * .55, f.t * .3, f.t * .3 + TAU, 3); snowflake(ctx, X, Y, R * .9 * e, IR[4], IR[3], f.t * .12); snowflake(ctx, X, Y, R * .45 * e, IR[3], IR[2], -f.t * .2 + .5); ctx.globalAlpha = 1; return; }
      const sp = []; for (let i = 0; i < N; i++) { const a = i / N * TAU + .1; sp.push([X + Math.cos(a) * R * .9, Y + Math.sin(a) * R * .9, 34 + (i % 3) * 9, 6 + (i % 2) * 2, i * .008]); } sp.sort((p_, q) => p_[1] - q[1]);
      for (const [sx, sy, h, w, d] of sp) { const u = ease.out4(clamp((t - .08 - d) / .15)); if (u <= 0) continue; ctx.globalAlpha = fade; crystal(ctx, sx, sy, Math.round(h * u), w); }
      ctx.globalAlpha = fade; for (const [sx, sy, sp_, ph] of f.st.sn) { const u = (t * sp_ + ph) % 1, yy = Y + sy - 70 * (1 - u); px(ctx, X + sx + 16 * (1 - u), yy, u > .85 ? 1 : 2, IR[4]); } ctx.globalAlpha = 1; } });
};

{ const i0 = proj.mage_a05.impact, t0 = proj.mage_a05.trail; proj.mage_a05.impact = (g, pr, x, y) => { i0?.(g, pr, x, y); // Ice Lance: a frost patch with standing shards and a hanging mark rune (the 'mark' mechanic)
  live(g.fxm, { el: 'ice', dur: 1.4, layer: 'front', draw(ctx, ox, oy, f) { const k = f.k, X = x - ox, Y = y - oy, e = ease.out(clamp(k * 4)); ctx.globalAlpha = (1 - k * k) * .5; pdisc(ctx, X, Y + 3, Math.round(15 * e), IR[2], .5); ctx.globalAlpha = 1 - k * k; pring(ctx, X, Y + 3, 16 * e, IR[4], 1.2, 2, 8 * e); for (let i = -2; i <= 2; i++) { const h = (10 - Math.abs(i) * 2.2) * e; ctx.fillStyle = IR[3]; ctx.fillRect(Math.round(X + i * 4 - 1), Math.round(Y + 3 - h), 3, Math.round(h)); ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.round(X + i * 4), Math.round(Y + 3 - h), 1, Math.round(h * .7)); } star4(ctx, X, Y - 16 - k * 4, 3, IR[4], '#fff'); ctx.globalAlpha = 1; } }); };
  proj.mage_a05.trail = (g, pr, dt) => { t0?.(g, pr, dt); pr._f = (pr._f || 0) + dt; if (pr._f > 0.025) { pr._f = 0; g.fxm.burst({ x: pr.x, y: pr.y, n: 2, a: pr.a + Math.PI, spread: 0.7, speed: 18, el: 'ice', shape: 'shard', size: 2, life: 0.6 }); } }; }
