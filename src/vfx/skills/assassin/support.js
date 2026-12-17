// Assassin movement, buff, shield, drain and summon skills.
import { fx, at, later, lens, arcBand, dagger, figure, PAL, TAU, clamp, ease, ramp, px, pline, pdisc, pring, col, lerp } from './lib.js';

const D = Math.PI / 180;
/** periodic ticker bound to a followed player: run fn(fx, dt) every `every` seconds */
function aura(m, c, o) {
  const acc = { t: 0 };
  return fx(m, { x: c.p.x, y: c.p.y, follow: c.p, dur: o.dur, tick: (f, dt) => { acc.t += dt; if (acc.t >= o.every) { acc.t -= o.every; o.spawn(f.options.x, f.options.y, f); } }, draw: o.draw || (() => { }) });
}

export const cast = {
  // ---------------------------------------------------------------- DASHES
  // Shadow Strike: dark silhouettes smeared along the 6 tile lane, ending in a violet cross-cut
  assassin_a15(c) {
    const { m, ox, oy, a, T } = c, L = T(6), y = oy + 6, ca = Math.cos(a), sa = Math.sin(a), DK = ramp('dark');
    fx(m, { x: ox, y, dur: 0.5, draw: (ctx, X, Y, k) => {
      const e = ease.out(clamp(k * 5)), fade = 1 - ease.in(clamp((k - 0.2) / 0.8));
      lens(ctx, X, Y - 4, a, L, 6, PAL.ink, e, ease.in(clamp((k - 0.1) / 0.6)), fade, 0.9); lens(ctx, X, Y - 4, a, L, 2, DK, e, ease.in(clamp((k - 0.1) / 0.6)), fade, 0.9);
      for (let i = 0; i < 5; i++) { const u = i / 4 * e; figure(ctx, X + ca * L * u, Y + sa * L * u, PAL.ink, fade * (0.3 + 0.12 * i), ca > 0 ? 1 : -1, i === 4 ? col(PAL.moon, 0.99) : null); }
      const ex = X + ca * L, ey = Y + sa * L - 5, cr = clamp((k - 0.25) / 0.2); if (cr > 0) { ctx.globalAlpha = (1 - cr) * fade; pline(ctx, ex - 9, ey - 9, ex + 9, ey + 9, 1, col(DK, 0.99)); pline(ctx, ex - 9, ey + 9, ex + 9, ey - 9, 1, '#ffffff'); ctx.globalAlpha = 1; }
    } });
    m.burst({ x: ox, y, n: 8, a: a + Math.PI, spread: 1.4, speed: 50, el: 'dark', shape: 'smoke', size: 2, s1: 4, life: 0.4, glow: 0 });
    m.later(0.18, () => m.burst({ x: ox + ca * L, y: y + sa * L, n: 10, speed: 80, el: 'dark', shape: 'wisp', life: 0.6, size: 2 }));
  },
  // Shadow Step: vanish in a collapsing ring of dark pixels, dotted trail through the void, reappear with an outward pop
  assassin_m01(c) {
    const { m, ox, oy, a, T } = c, L = T(7), y = oy + 4, ca = Math.cos(a), sa = Math.sin(a), DK = ramp('dark');
    fx(m, { x: ox, y, dur: 0.45, draw: (ctx, X, Y, k) => {
      const f = 1 - clamp(k * 3.2); if (f > 0) { for (let i = 0; i < 20; i++) { const q = i / 20 * TAU + k * 6, r = 26 * f; px(ctx, X + Math.cos(q) * r, Y + Math.sin(q) * r * 0.7, 3, col(DK, 0.99 - f * 0.4)); px(ctx, X + Math.cos(q) * r * 0.6, Y + Math.sin(q) * r * 0.42, 2, col(ramp('arcane'), 0.9)); } ctx.globalAlpha = 1 - f * 0.5; pdisc(ctx, X, Y - 2, 6, col(PAL.ink, 0.2)); pdisc(ctx, X, Y - 2, 3, col(ramp('arcane'), 0.9)); ctx.globalAlpha = 1; }
      ctx.globalAlpha = 0.7 * (1 - ease.in(k)); for (let d = 8; d < L; d += 4) { const w = Math.sin(d * 0.3 + k * 30) * 2; px(ctx, X + ca * d - sa * w, Y + sa * d + ca * w, 2, col(DK, 0.9)); } ctx.globalAlpha = 1;
    } });
    at(m, 0.12, { x: ox + ca * L, y, dur: 0.4, draw: (ctx, X, Y, k) => { const e = ease.out4(k); ctx.globalAlpha = 1 - k; for (let i = 0; i < 14; i++) { const q = i / 14 * TAU; px(ctx, X + Math.cos(q) * 22 * e, Y + Math.sin(q) * 14 * e, 2, col(DK, 0.99)); } pring(ctx, X, Y, 12 * e, col(ramp('arcane'), 0.9), 1.2, 1, 8 * e); pdisc(ctx, X, Y - 4, Math.round(6 * (1 - k)) + 1, col(PAL.moon, 0.99)); ctx.globalAlpha = 1; } });
    m.later(0.12, () => m.burst({ x: ox + ca * L, y, n: 10, speed: 60, up: 30, el: 'dark', shape: 'wisp', life: 0.6, size: 2 }));
  },
  // Smoke Dash: a corridor of grey smoke puffs left along the lane, bomb pop at the start
  assassin_m02(c) {
    const { m, K, ox, oy, a, T } = c, L = T(6), y = oy + 6, ca = Math.cos(a), sa = Math.sin(a);
    m.add(new K.Blast(m, { x: ox, y: y - 2, ramp: PAL.smoke, r: 22, dur: 0.8, seed: c.seed, lobes: 9, hot: 1.3 }));
    for (let i = 1; i <= 5; i++) m.later(i * 0.035, () => { m.add(new K.Blast(m, { x: ox + ca * L * i / 5, y: y + sa * L * i / 5 - 2, ramp: PAL.smoke, r: 18 + i * 1.5, dur: 1.0, seed: c.seed + i, lobes: 8, hot: 1.3, rise: 4 })); m.burst({ x: ox + ca * L * i / 5, y: y + sa * L * i / 5, n: 3, speed: 24, up: 14, ramp: PAL.smoke, shape: 'smoke', size: 2, s1: 4, life: 0.8, glow: 0 }); });
    fx(m, { x: ox, y, dur: 0.4, draw: (ctx, X, Y, k) => { ctx.globalAlpha = (1 - k) * 0.6; for (let s = -1; s <= 1; s += 2) pline(ctx, X + (-sa) * s * 4, Y + ca * s * 4, X + ca * L * ease.out(k * 2 > 1 ? 1 : k * 2) - sa * s * 4, Y + sa * L * ease.out(k * 2 > 1 ? 1 : k * 2) + ca * s * 4, 1, col(PAL.smoke, 0.8)); ctx.globalAlpha = 1; } });
  },
  // Grappling Hook: a steel claw flies out on a rope, bites in, and the rope drags the player to it
  assassin_m03(c) {
    const { m, ox, oy, a, T, p } = c, L = T(5), ca = Math.cos(a), sa = Math.sin(a), hx = ox + ca * L, hy = oy + 2 + sa * L;
    fx(m, { x: ox, y: oy, dur: 0.5, draw: (ctx, X, Y, k) => {
      const fly = ease.out4(clamp(k * 6)), fade = 1 - ease.in(clamp((k - 0.55) / 0.45)), sx = p.x - (ox - X) , sy = p.y - 4 - (oy - Y), tx = X + ca * L * fly, ty = Y + 2 + sa * L * fly;
      ctx.globalAlpha = fade; const n = Math.ceil(Math.hypot(tx - sx, ty - sy) / 3); for (let i = 0; i <= n; i++) { const u = i / n, sag = Math.sin(u * Math.PI) * 3 * (1 - fly) * 1; px(ctx, sx + (tx - sx) * u, sy + (ty - sy) * u + sag, 2, col(i % 2 ? PAL.bone : PAL.steel, i % 2 ? 0.8 : 0.6)); }
      for (let s = -1; s <= 1; s += 2) { const q = a + s * 0.7; pline(ctx, tx, ty, tx + Math.cos(q + Math.PI) * 8 * -1, ty + Math.sin(q + Math.PI) * 8 * -1, 2, col(PAL.steel, 0.95)); }
      pdisc(ctx, tx, ty, 3, col(PAL.steel, 0.99)); ctx.globalAlpha = 1;
      if (k > 0.14) { const f = clamp((k - 0.14) * 6); ctx.globalAlpha = (1 - f); for (let i = 0; i < 6; i++) { const q = i / 6 * TAU; pline(ctx, tx, ty, tx + Math.cos(q) * 8 * f, ty + Math.sin(q) * 8 * f, 1, col(ramp('gold'), 0.9)); } ctx.globalAlpha = 1; }
    } });
    m.later(0.14, () => m.burst({ x: hx, y: hy, n: 8, speed: 70, el: 'physical', shape: 'spark', life: 0.25, size: 1 }));
    m.burst({ x: ox, y: oy + 4, n: 5, a: a + Math.PI, spread: 1.4, speed: 30, el: 'physical', shape: 'smoke', size: 2, s1: 3, life: 0.4, glow: 0 });
  },
  // Backflip: the player vaults in a looping arc; a spinning white crescent follows the loop and dust marks the landing
  assassin_m04(c) {
    const { m, ox, oy, a, T } = c, L = T(4), y = oy + 6, ca = Math.cos(a), sa = Math.sin(a);
    fx(m, { x: ox, y, dur: 0.55, draw: (ctx, X, Y, k) => {
      const u = clamp(k * 3.2), cx = X + ca * L * u, cy = Y + sa * L * u - Math.sin(u * Math.PI) * 22, fade = 1 - ease.in(clamp((k - 0.4) / 0.6));
      ctx.globalAlpha = 0.45 * fade; pring(ctx, X + ca * L * u, Y + sa * L * u, 5 * (1 - 0.5 * Math.sin(u * Math.PI)), '#000000', 1, 1, 2); ctx.globalAlpha = 1;
      const spin = u * TAU * 1.5; arcBand(ctx, cx, cy, 14, spin, spin + 4, 6, ramp('physical'), 1, 0, fade, 1); arcBand(ctx, cx, cy, 9, spin + 1, spin + 4, 3, PAL.steel, 1, 0, fade * 0.8, 1);
      for (let i = 0; i < 12; i++) { const uu = u * i / 11; px(ctx, X + ca * L * uu, Y + sa * L * uu - Math.sin(uu * Math.PI) * 22, 2, col(PAL.powder, 0.7)); }
    } });
    m.later(0.17, () => { m.burst({ x: ox + ca * L, y: y + sa * L, n: 8, speed: 40, up: 12, ramp: PAL.smoke, shape: 'smoke', size: 2, s1: 4, life: 0.5, glow: 0 }); m.add(new c.K.Ring(m, { x: ox + ca * L, y: y + sa * L, ramp: PAL.powder, r: 14, flat: 0.5, dur: 0.3 })); });
  },

  // ---------------------------------------------------------------- BUFFS / SHIELD
  // Lightning Reflexes: crackling electric aura, bolts twitching around limbs; afterimage twitch lines show faster attacks
  assassin_a16(c) {
    const { m, K, p, ox, oy } = c, LR = ramp('lightning');
    m.add(new K.Ring(m, { x: ox, y: oy + 6, el: 'lightning', r: 24, flat: 0.5, n: 2, dur: 0.5 }));
    for (let i = 0; i < 4; i++) m.later(i * 0.06, () => m.add(new K.Bolt(m, { x: ox + (i - 1.5) * 8, y: oy + 6, tx: ox + (i - 1.5) * 6, ty: oy - 14, el: 'lightning', jag: 6, w: 2, dur: 0.22, branches: 0 })));
    aura(m, c, { dur: Math.min(c.P.dur || 20, 20), every: 0.08, spawn: (x, y, f) => {
      const q = f.R() * TAU, d = 12 + f.R() * 8; m.add(new K.Bolt(m, { x: x + Math.cos(q) * d * 0.3, y: y - 6 + Math.sin(q) * 4, tx: x + Math.cos(q) * d, ty: y - 6 + Math.sin(q) * d * 0.8, el: 'lightning', jag: 5, w: 2, dur: 0.14, branches: 0 }));
      if (f.R() < 0.5) m.burst({ x, y: y - 6, n: 1, speed: 24, el: 'lightning', shape: 'spark', life: 0.2, size: 1, rx: 10, ry: 14 });
    }, draw: (ctx, X, Y, k, t) => { const fl = (Math.floor(t * 20) % 3) ? 1 : 0.5; ctx.globalAlpha = 0.8 * fl; for (let i = 0; i < 4; i++) { const q = t * 9 + i * 1.57; px(ctx, X + Math.cos(q) * 12, Y - 6 + Math.sin(q) * 7, 2, col(LR, 0.95)); } pring(ctx, X, Y + 5, 11 + Math.sin(t * 14) * 2, col(LR, 0.8), 1.4, 1, 5); ctx.globalAlpha = 1; } });
    aura(m, c, { dur: Math.min(c.P.dur || 20, 20), every: 9, spawn: () => { }, draw: (ctx, X, Y, k, t) => { // steady crackling electric halo (bold at game scale)
      const fade = clamp((1 - k) * 8) * clamp(t * 6), seg = 10, fl = Math.floor(t * 18); ctx.globalAlpha = 0.9 * fade; pring(ctx, X, Y + 4, 15, col(LR, 0.7), 1.2, 2, 7);
      for (let a = 0; a < 3; a++) { let q = ((fl * 2.1 + a * 2.1) % TAU), x0 = X + Math.cos(q) * 15, y0 = Y + 4 + Math.sin(q) * 7; for (let i = 1; i <= 3; i++) { const q2 = q + i * 0.5, r2 = 15 + (((fl + a + i) * 7) % 5) - 2, x1 = X + Math.cos(q2) * r2, y1 = Y - 2 - i * 3 + Math.sin(q2) * 7; pline(ctx, x0, y0, x1, y1, 1, i % 2 ? '#ffffff' : col(LR, 0.95)); x0 = x1; y0 = y1; } }
      ctx.globalAlpha = fade; px(ctx, X - 2, Y - 30, 4, col(LR, 0.99)); pline(ctx, X - 5, Y - 28, X + 4, Y - 28, 1, col(LR, 0.8)); ctx.globalAlpha = 1; } });
  },
  // Vanish: smoke pop, then the silhouette dissolves upward into dark pixels with drifting eyes of the void
  assassin_a17(c) {
    const { m, K, p, ox, oy } = c;
    m.add(new K.Blast(m, { x: ox, y: oy + 2, ramp: PAL.smoke, r: 20, dur: 0.8, seed: c.seed, lobes: 8, hot: 0.9 })); m.burst({ x: ox, y: oy, n: 14, speed: 40, up: 30, ramp: PAL.smoke, shape: 'smoke', size: 3, s1: 6, life: 0.8, glow: 0 });
    aura(m, c, { dur: Math.min(c.P.dur || 8, 8), every: 0.07, spawn: (x, y, f) => { m.emit({ x: x + (f.R() - 0.5) * 12, y: y + 2 - f.R() * 6, vx: (f.R() - 0.5) * 6, vy: -18 - f.R() * 14, g: 0, drag: 0.2, life: 0.8, s0: 2, s1: 0, ramp: PAL.ink, shape: 'px', glow: 0.2 }); },
      draw: (ctx, X, Y, k, t) => { ctx.globalAlpha = 0.85 * (1 - ease.in(clamp((k - 0.85) / 0.15))); for (let j = 0; j < 22; j++) { const yy = Y - j, on = ((j + Math.floor(t * 12)) % 3) === 0; if (on) { ctx.fillStyle = col(PAL.ink, 0.35 + j * 0.02); ctx.fillRect(Math.round(X - 6 + (j % 2)), Math.round(yy), 12 - (j % 4), 1); } } ctx.globalAlpha = 1; } });
    aura(m, c, { dur: Math.min(c.P.dur || 8, 8), every: 9, spawn: () => { }, draw: (ctx, X, Y, k, t) => { // dotted void outline + drifting eyes so the invisibility reads
      const fade = clamp((1 - k) * 8) * clamp(t * 5); ctx.globalAlpha = 0.85 * fade; for (let i = 0; i < 28; i++) { const q = i / 28 * TAU + t * 0.8; if (i % 2) continue; px(ctx, X + Math.cos(q) * 12, Y - 8 + Math.sin(q) * 16, 2, col(PAL.ink, 0.55)); }
      pring(ctx, X, Y + 5, 14, col(PAL.ink, 0.5), 1.8, 1, 6, 0, TAU, 2); for (const s of [-1, 1]) { const bl = (t % 3) < 0.15 ? 0 : 1; if (bl) { px(ctx, X + s * 4, Y - 14 + Math.sin(t * 2 + s) * 2, 2, '#c8a0ff'); px(ctx, X + s * 4, Y - 13 + Math.sin(t * 2 + s) * 2, 1, '#ffffff'); } } ctx.globalAlpha = 1; } });
  },
  // Cloak of Night: a starry midnight dome with a crescent moon floating above; pulses when it absorbs
  assassin_a31(c) {
    const { m, K, p, ox, oy } = c;
    m.add(new K.Ring(m, { x: ox, y: oy + 6, ramp: PAL.moon, r: 26, flat: 0.5, n: 2, dur: 0.5 }));
    const stars = []; for (let i = 0; i < 12; i++) stars.push([c.R() * TAU, c.R(), c.R() * 6]);
    aura(m, c, { dur: Math.min(c.P.dur || 8, 8), every: 0.5, spawn: () => { }, draw: (ctx, X, Y, k, t) => {
      const fade = clamp((1 - k) * 6) * clamp(t * 5), R = 20, cy = Y - 6; ctx.globalAlpha = 0.35 * fade; pdisc(ctx, X, cy, R, col(PAL.ink, 0.3), 0.45); ctx.globalAlpha = fade; pring(ctx, X, cy, R, col(PAL.moon, 0.85), 1.1, 2, R * 1.05);
      for (const [q, d, ph] of stars) if (Math.sin(t * 5 + ph) > -0.3) px(ctx, X + Math.cos(q + t * 0.4) * d * R * 0.85, cy + Math.sin(q + t * 0.4) * d * R * 0.85, 2, col(PAL.moon, 0.99));
      const mx = X, my = cy - R - 7 + Math.sin(t * 2) * 1.5; arcBand(ctx, mx, my, 6, 0.9, 5.4, 4, PAL.moon, 1, 0, fade, 1); ctx.globalAlpha = 1;
    } });
  },
  // Blood Frenzy: crimson veins pulse in beats around the body, blood flames rise, heartbeat ring every beat
  assassin_a32(c) {
    const { m, K, p, ox, oy } = c, BL = ramp('blood');
    m.add(new K.Ring(m, { x: ox, y: oy + 6, ramp: PAL.blood, r: 26, flat: 0.5, n: 2, dur: 0.5, thick: 3 })); m.burst({ x: ox, y: oy, n: 16, speed: 70, up: 40, ramp: PAL.blood, size: 2, life: 0.5 });
    aura(m, c, { dur: Math.min(c.P.dur || 12, 12), every: 0.05, spawn: (x, y, f) => { m.emit({ x: x + (f.R() - 0.5) * 14, y: y - 2, vx: (f.R() - 0.5) * 8, vy: -30 - f.R() * 16, g: -10, drag: 0.4, life: 0.6, s0: 3, s1: 0, ramp: BL, shape: 'ember', glow: 0.5 }); },
      draw: (ctx, X, Y, k, t) => { const beat = (t % 0.8) / 0.8, pulse = beat < 0.2 ? Math.sin(beat / 0.2 * Math.PI) : 0, fade = clamp((1 - k) * 8); ctx.globalAlpha = (0.12 + 0.3 * pulse) * fade; pdisc(ctx, X, Y - 4, 13, col(BL, 0.4), 0.5); ctx.globalAlpha = (0.55 + 0.45 * pulse) * fade; for (let i = 0; i < 5; i++) { const q = i * 1.26 + 0.4; pline(ctx, X + Math.cos(q) * 4, Y - 6 + Math.sin(q) * 5, X + Math.cos(q) * (11 + pulse * 4), Y - 6 + Math.sin(q) * (12 + pulse * 4), 2, col(BL, 0.8)); }
        const rr = 6 + beat * 18; ctx.globalAlpha = (1 - beat) * 0.6 * fade; pring(ctx, X, Y + 4, rr, col(BL, 0.9), 1.3, 2, rr * 0.5); ctx.globalAlpha = 1; } });
    aura(m, c, { dur: Math.min(c.P.dur || 12, 12), every: 9, spawn: () => { }, draw: (ctx, X, Y, k, t) => { // thick heartbeat ring + three blood flames licking up the body
      const fade = clamp((1 - k) * 8) * clamp(t * 6), beat = (t % 0.8) / 0.8, pu = beat < 0.2 ? 1 : 0.6; ctx.globalAlpha = 0.9 * fade * pu; pring(ctx, X, Y + 5, 16 + (beat < 0.2 ? 2 : 0), col(BL, 0.8), 1.1, 2, 8);
      for (let i = -1; i <= 1; i++) { const h = 12 + Math.sin(t * 14 + i * 2) * 3; for (let j = 0; j < h; j++) { const w = Math.max(0, 2 - Math.floor(j / 5)); ctx.globalAlpha = fade * (1 - j / h) * 0.9; ctx.fillStyle = col(BL, j < h * 0.4 ? 0.45 : 0.9); ctx.fillRect(Math.round(X + i * 8 - w), Math.round(Y + 2 - j), w * 2 + 1, 1); } } ctx.globalAlpha = 1; } });
  },
  // Night Sprint: moon-blue speed streaks and footfall puffs trailing behind; boots flare once
  assassin_m05(c) {
    const { m, K, p, ox, oy, a } = c;
    m.add(new K.Ring(m, { x: ox, y: oy + 7, ramp: PAL.moon, r: 18, flat: 0.4, dur: 0.35 })); for (let i = 0; i < 4; i++) m.burst({ x: ox, y: oy + 6, n: 1, a: a + Math.PI, spread: 0.6, speed: 80, ramp: PAL.moon, shape: 'spark', life: 0.3, size: 1, ry: 10 });
    aura(m, c, { dur: Math.min(c.P.dur || 20, 20), every: 0.11, spawn: (x, y, f) => { const back = (p.dir ?? p.facing ?? a) + Math.PI; m.emit({ x: x + (f.R() - 0.5) * 6, y: y + 4, vx: Math.cos(back) * 40, vy: -4, g: 0, drag: 2.2, life: 0.28, s0: 1, ramp: PAL.moon, shape: 'spark', glow: 0.4 }); m.emit({ x: x + (f.R() - 0.5) * 10, y: y + 5, vx: 0, vy: -22, g: 0, drag: 1, life: 0.45, s0: 2, s1: 0, ramp: PAL.moon, shape: 'wisp', glow: 0.4 }); if (f.R() < 0.6) m.emit({ x, y: y + 6, vx: Math.cos(back) * 20, vy: 0, g: 0, drag: 1, life: 0.35, s0: 3, s1: 0, ramp: PAL.ink, shape: 'wisp', glow: 0 }); } });
    aura(m, c, { dur: Math.min(c.P.dur || 20, 20), every: 9, spawn: () => { }, draw: (ctx, X, Y, k, t) => { // moon boots: crescent wings at the ankles, speed chevrons and a pulsing ground ring
      const fade = clamp((1 - k) * 8) * clamp(t * 6), fl = Math.sin(t * 16); ctx.globalAlpha = 0.8 * fade; pring(ctx, X, Y + 6, 21, col(PAL.moon, 0.8), 1.1, 3, 9, t * 4, t * 4 + 2.4, 1); pring(ctx, X, Y + 6, 21, col(PAL.moon, 0.8), 1.1, 3, 9, t * 4 + Math.PI, t * 4 + Math.PI + 2.4, 1);
      ctx.globalAlpha = fade; for (const s of [-1, 1]) for (let k2 = 0; k2 < 8; k2++) { const a = -1.2 + k2 * 0.3 + fl * 0.08; pline(ctx, X + s * (8 + Math.cos(a) * 11), Y + 3 + Math.sin(a) * 11, X + s * (8 + Math.cos(a + 0.3) * 11), Y + 3 + Math.sin(a + 0.3) * 11, k2 > 5 ? 2 : 3, col(PAL.moon, k2 > 4 ? 0.99 : 0.75)); }
      for (let i = 0; i < 3; i++) { const u = (t * 2 + i / 3) % 1; ctx.globalAlpha = fade * Math.sin(u * Math.PI); const yy = Y + 8 - u * 28; pline(ctx, X - 9, yy + 6, X, yy, 2, col(PAL.moon, 0.9)); pline(ctx, X + 9, yy + 6, X, yy, 2, col(PAL.moon, 0.9)); } ctx.globalAlpha = 1; } });
  },

  // ---------------------------------------------------------------- DRAIN
  // Soul Siphon: dashed ring at the real 4 tile radius, a soul streams from every foe in range back into the caster
  assassin_a33(c) {
    const { m, K, g, p, ox, oy, T } = c, r = T(4), DK = ramp('dark'), foes = g.monstersIn(p.x, p.y, r).slice(0, 8);
    m.add(new K.Ring(m, { x: ox, y: oy + 6, el: 'dark', r, n: 1, dur: 0.55, dash: 3, flat: 0.8 }));
    fx(m, { x: ox, y: oy, dur: 0.9, draw: (ctx, X, Y, k) => { ctx.globalAlpha = 0.5 * (1 - k); pring(ctx, X, Y + 6, r * (1 - ease.out(k) * 0.15), col(DK, 0.6), 3, 1, r * 0.8, 0, TAU, 2); ctx.globalAlpha = 1; } });
    foes.forEach((f, i) => { const sx = f.x, sy = f.y - 4; at(m, 0.12 + i * 0.02, { x: sx, y: sy, dur: 0.6, draw: (ctx, X, Y, k) => {
      const tx = p.x - (ox - (X - (sx - ox))) , u = ease.in(clamp(k * 1.1)); const px0 = sx, py0 = sy, ex = p.x, ey = p.y - 6, mx = (px0 + ex) / 2 + (ey - py0) * 0.3, my = (py0 + ey) / 2 - (ex - px0) * 0.3, cam = { x: sx - X, y: sy - Y };
      for (let j = 0; j < 9; j++) { const t = clamp(u - j * 0.045); const b = (1 - t) ** 2, bb = 2 * (1 - t) * t, cc = t * t; ctx.globalAlpha = (1 - j / 7) * (1 - ease.in(clamp((k - 0.8) / 0.2))); px(ctx, b * px0 + bb * mx + cc * ex - cam.x - 1, b * py0 + bb * my + cc * ey - cam.y - 1, j ? 3 : 4, col(j % 2 ? ramp('arcane') : DK, 0.99 - j * 0.1)); }
      ctx.globalAlpha = 1;
    } }); });
    at(m, 0.5, { x: ox, y: oy, follow: p, dur: 0.5, draw: (ctx, X, Y, k) => { ctx.globalAlpha = 1 - k; pring(ctx, X, Y - 4, 6 + k * 10, col(ramp('nature'), 0.9), 1.2, 1, (6 + k * 10) * 0.8); pline(ctx, X, Y - 18 * k, X, Y - 18 * k - 4, 1, col(ramp('nature'), 0.99)); ctx.globalAlpha = 1; } });
    m.burst({ x: ox, y: oy, n: 12, speed: 30, up: 30, el: 'dark', shape: 'wisp', life: 0.7, size: 2, rx: r, ry: r * 0.6 });
  },

  // ---------------------------------------------------------------- SUMMONS
  // Phantom Blades: three spectral swords plunge from above into the summon spots and hover as guardians
  assassin_a21(c) {
    const { m, ox, oy, p } = c, n = 3, MN = PAL.moon;
    for (let i = 0; i < n; i++) {
      const sx = p.x + (i - n / 2) * 14, sy = p.y + 12;
      later(m, i * 0.1, () => {
        fx(m, { x: sx, y: sy, dur: 1.1, draw: (ctx, X, Y, k, t) => {
          const fall = clamp(t / 0.16), dy = -50 * (1 - ease.in(fall)), fade = 1 - ease.in(clamp((k - 0.7) / 0.3)), hov = fall >= 1 ? Math.sin(t * 5 + i) * 1.5 - 4 : 0;
          ctx.globalAlpha = fade; pline(ctx, X, Y + dy + hov - 14, X, Y + dy + hov, 3, col(MN, 0.45)); pline(ctx, X, Y + dy + hov - 14, X, Y + dy + hov, 1, col(MN, 0.99)); px(ctx, X - 3, Y + dy + hov - 15, 7, col(MN, 0.3)); ctx.fillStyle = col(MN, 0.8); ctx.fillRect(Math.round(X - 3), Math.round(Y + dy + hov - 15), 7, 1);
          if (fall >= 1) { const f = clamp((t - 0.16) * 5); ctx.globalAlpha = (1 - f) * fade; pring(ctx, X, Y, 4 + 10 * f, col(MN, 0.9), 1.2, 1, (4 + 10 * f) * 0.5); }
          ctx.globalAlpha = 1;
        } });
        m.later(0.16, () => m.burst({ x: sx, y: sy, n: 6, speed: 40, up: 20, ramp: MN, shape: 'spark', life: 0.3, size: 1 }));
      });
    }
  },
  // Shadow Clone: shadow copies peel off the caster's body and slide apart to their spots, ink splitting
  assassin_a22(c) {
    const { m, ox, oy, p } = c, n = 3, DK = ramp('dark');
    for (let i = 0; i < n; i++) {
      const tx = p.x + (i - n / 2) * 14, ty = p.y + 12, sx = p.x, sy = p.y;
      fx(m, { x: tx, y: ty, dur: 0.9, draw: (ctx, X, Y, k) => {
        const e = ease.out(clamp(k * 2.4)), fade = 1 - ease.in(clamp((k - 0.55) / 0.45)), cx = lerp(sx - tx, 0, e) + X, cy = lerp(sy - ty, 0, e) + Y;
        for (let j = 3; j >= 0; j--) { const ee = ease.out(clamp(k * 2.4 - j * 0.06)); figure(ctx, lerp(sx - tx, 0, ee) + X, lerp(sy - ty, 0, ee) + Y + 4, PAL.ink, fade * (0.55 - j * 0.12), 0, j === 0 ? col(DK, 0.99) : null); }
        if (e < 1) { ctx.globalAlpha = 0.5; pline(ctx, X + (sx - tx), Y + (sy - ty) - 6, cx, cy - 6, 1, col(DK, 0.8)); ctx.globalAlpha = 1; }
      } });
    }
    m.add(new c.K.Ring(m, { x: ox, y: oy + 6, ramp: PAL.ink, r: 24, flat: 0.5, dur: 0.5, n: 2 })); m.burst({ x: ox, y: oy, n: 14, speed: 50, el: 'dark', shape: 'wisp', life: 0.6, size: 2 });
  },
  // Thousand Shadows: a black pool spreads, six silhouettes with burning eyes rise out of it, a flurry of tiny shadows swirls
  assassin_u02(c) {
    const { m, K, ox, oy, p } = c, DK = ramp('dark'), n = 6;
    fx(m, { x: p.x, y: p.y + 8, dur: 1.4, draw: (ctx, X, Y, k, t) => {
      const e = ease.out(clamp(k * 3)), fade = 1 - ease.in(clamp((k - 0.7) / 0.3)), R = 36 * e; ctx.globalAlpha = 0.7 * fade; pdisc(ctx, X, Y, Math.round(R * 0.6), col(PAL.ink, 0.1), 0.8); pring(ctx, X, Y, R, col(DK, 0.8), 1.2, 1, R * 0.55); pring(ctx, X, Y, R * 0.7, col(PAL.ink, 0.6), 2, 1, R * 0.4, t * 2, t * 2 + 4.4); ctx.globalAlpha = 1;
      for (let i = 0; i < n; i++) { const q = i / n * TAU + 0.5, rise = clamp((k - 0.12 - i * 0.05) * 4); if (rise <= 0) continue; const hx = X + Math.cos(q) * 22, hy = Y + Math.sin(q) * 12 + 4; ctx.save(); ctx.beginPath(); ctx.rect(hx - 10, hy - 18 * rise, 20, 18 * rise + 1); ctx.clip(); figure(ctx, hx, hy, PAL.ink, fade, Math.cos(q) > 0 ? 1 : -1, col(ramp('blood'), 0.99)); ctx.restore(); }
    } });
    for (let i = 0; i < 8; i++) m.later(0.1 + i * 0.09, () => m.burst({ x: ox, y: oy + 6, n: 3, speed: 50, up: 36, el: 'dark', shape: 'wisp', life: 0.8, size: 1, rx: 50, ry: 18 }));
    m.add(new K.Pillar(m, { x: ox, y: oy + 6, ramp: PAL.ink, h: 50, w: 8, dur: 0.6 }));
  },
};
export const ground = {};
export const proj = {};
// Shadow Clone steady state: the three clones keep standing as dark figures with blood-red eyes, each on an ink pool with a pale rim
{ const o = cast.assassin_a22; cast.assassin_a22 = c => { o(c); const { m, p } = c, DUR = Math.min(c.P.dur || 5, 5), DK = ramp('dark');
  for (let i = 0; i < 3; i++) { const tx = p.x + (i - 1.5) * 18 + 9, ty = p.y + 14;
    fx(m, { x: tx, y: ty, dur: DUR, draw: (ctx, X, Y, k, t) => { const fa = clamp(t / 0.5) * (1 - ease.in(clamp((k - 0.8) / 0.2))), bob = Math.sin(t * 3 + i * 2) * 1;
      ctx.globalAlpha = 0.6 * fa; pdisc(ctx, X, Y + 2, 11, col(PAL.ink, 0.1), 0.5); ctx.globalAlpha = fa; pring(ctx, X, Y + 2, 12, col(DK, 0.9), 1.2, 2, 6);
      figure(ctx, X + 1, Y + 1 + bob, PAL.ink, 0.5 * fa, i % 2 ? -1 : 1, col(ramp('blood'), 0.99)); figure(ctx, X, Y + bob, PAL.ink, 0.95 * fa, i % 2 ? -1 : 1, col(ramp('blood'), 0.99));
      ctx.globalAlpha = 0.7 * fa; pline(ctx, X - 7, Y - 22 + bob, X + 7, Y - 22 + bob, 1, col(DK, 0.9)); ctx.globalAlpha = 1; } }); } }; }
