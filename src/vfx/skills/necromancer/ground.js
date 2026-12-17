// Ground-targeted skills: cast = telegraph at the target, ground = detonation.
import { fx, RP, spr, SKULL, HAND, TOMB, boneSeg, shard, wisp, arcPt, col, pdisc, pring, pline, px, ease, clamp, grow, TAU } from './lib.js';
import { ramp } from '../../engine.js';

const ASH = ['#1a1614', '#4a403a', '#7a6e64', '#a89c90', '#d8d0c4'];
const ICE = ['#10285a', '#2a6ab8', '#5ab8f0', '#a8e8ff', '#f0ffff'];

export const cast = {
  // corpse explosion telegraph: a corpse on the ground bloats, pulses faster and glows sickly before it bursts
  necromancer_a06(c) {
    const { m } = c, tx = c.tx, ty = c.ty, d = c.P.delay, R = c.T(c.P.radius);
    fx(m, { x: tx, y: ty, dur: d + 0.1, layer: 'front', el: 'blood', fn(ctx, ox, oy, f) { const k = clamp(f.t / d), x = tx - ox, y = ty - oy, pulse = Math.sin(f.t * (10 + k * 30)) * 0.5 + 0.5, sw = 1 + k * 0.9 + pulse * 0.25 * k;
      ctx.globalAlpha = 0.6; pring(ctx, x, y, R * (0.6 + 0.4 * ease.out(k)), RP.blood[2], 1.4, 1, R * 0.6 * (0.6 + 0.4 * ease.out(k)), 0, TAU, 2); ctx.globalAlpha = 1;
      pline(ctx, x - 9, y + 1, x + 6, y + 1, 4, '#4a3a2a'); pline(ctx, x - 9, y + 1, x + 6, y + 1, 2, '#8a7a5a'); pdisc(ctx, x + 9, y, 3, '#c8b89a'); pline(ctx, x - 9, y - 1, x - 15, y - 4, 1, '#8a7a5a'); pline(ctx, x - 2, y + 4, x - 5, y + 7, 1, '#8a7a5a'); pline(ctx, x + 3, y + 4, x + 7, y + 7, 1, '#8a7a5a');
      const br = Math.round(4 * sw); ctx.globalAlpha = 0.85; pdisc(ctx, x - 2, y - 1, br, RP.rot[2], 0.9); pdisc(ctx, x - 2, y - 1, Math.max(1, br - 2), RP.blood[3], 0.6 + 0.3 * pulse); ctx.globalAlpha = 0.25 + k * 0.4; pdisc(ctx, x - 2, y - 1, Math.round(br * 2.2), RP.rot[3], 0.3); ctx.globalAlpha = 1;
      if (k > 0.5 && pulse > 0.8) pline(ctx, x - 7, y - 3, x + 3, y - 1, 1, RP.blood[4]); } });
    for (let i = 0; i < 4; i++) m.later(i * d / 4, () => m.burst({ x: tx - 2, y: ty - 4, n: 3, speed: 10, up: 24, ramp: RP.rot, shape: 'bubble', size: 1.2, life: 0.5, rx: 8, glow: 0.2 }));
  },
  // plague cloud telegraph: green miasma swirls inward from the rim and a swarm of flies gathers
  necromancer_a11(c) {
    const { m, R: rn } = c, tx = c.tx, ty = c.ty, d = c.P.delay, R = c.T(c.P.radius), fl = Array.from({ length: 7 }, () => ({ ph: rn() * TAU, r: 0.3 + rn() * 0.6, s: 3 + rn() * 4 }));
    fx(m, { x: tx, y: ty, dur: d + 0.1, layer: 'front', el: 'poison', fn(ctx, ox, oy, f) { const t = f.t, k = clamp(t / d), x = tx - ox, y = ty - oy; ctx.globalAlpha = 0.5; for (let i = 0; i < 26; i++) { const u = (i / 26 + t * 0.5) % 1, an = i * 2.4 + u * 6, rr = R * (1 - u * 0.75); px(ctx, x + Math.cos(an) * rr, y + Math.sin(an) * rr * 0.55, 2 + (i % 3 === 0 ? 1 : 0), RP.rot[1 + (i % 3)]); } ctx.globalAlpha = 1;
      for (const q of fl) { const a2 = q.ph + t * q.s, rr = R * q.r * (1 - k * 0.4); px(ctx, x + Math.cos(a2) * rr + Math.sin(t * 40 + q.ph), y - 8 + Math.sin(a2 * 1.3) * rr * 0.4, 1, '#111'); }
      ctx.globalAlpha = 0.7; pring(ctx, x, y, R, RP.rot[3], 1.3, 1, R * 0.6, t * 2, t * 2 + 2.2); pring(ctx, x, y, R, RP.rot[3], 1.3, 1, R * 0.6, t * 2 + 3.14, t * 2 + 5.3); ctx.globalAlpha = 1; } });
  },
  // bone prison telegraph: pale crack marks pop up around the rim where the bars will rise
  necromancer_a12(c) {
    const { m } = c, tx = c.tx, ty = c.ty, d = c.P.delay, R = c.T(c.P.radius), N = 10;
    fx(m, { x: tx, y: ty, dur: d + 0.1, layer: 'back', el: 'dark', fn(ctx, ox, oy, f) { const k = clamp(f.t / d), x = tx - ox, y = ty - oy; ctx.globalAlpha = 0.5; pdisc(ctx, x, y, Math.round(R * ease.out(clamp(k * 3))), '#0a0612', 0.55); ctx.globalAlpha = 1; pring(ctx, x, y, R, RP.bone[1], 1.3, 1, R * 0.7);
      for (let i = 0; i < N; i++) { const an = i / N * TAU, u = clamp((k - i * 0.04) * 3), bx = x + Math.cos(an) * R, by = y + Math.sin(an) * R * 0.7, sh = Math.sin(f.t * 40 + i) * (k > 0.7 ? 1 : 0); ctx.fillStyle = RP.bone[3]; ctx.fillRect(Math.round(bx + sh) - 1, Math.round(by) - Math.round(3 * u), 2, Math.round(3 * u) + 1); pline(ctx, bx - 3, by + 1, bx + 3, by + 1, 1, '#0a0612'); } } });
  },
  // wither telegraph: colour drains from the circle, grey cracks creep outward
  necromancer_a16(c) {
    const { m, R: rn } = c, tx = c.tx, ty = c.ty, d = c.P.delay, R = c.T(c.P.radius), cr = Array.from({ length: 9 }, (_, i) => ({ a: i / 9 * TAU + rn() * 0.5, l: 0.55 + rn() * 0.45, w: rn() * 2 }));
    fx(m, { x: tx, y: ty, dur: d + 0.1, layer: 'back', el: 'dark', fn(ctx, ox, oy, f) { const k = clamp(f.t / d), x = tx - ox, y = ty - oy; ctx.globalAlpha = 0.55 * k; pdisc(ctx, x, y, Math.round(R * ease.out(clamp(k * 2))), ASH[1], 0.55); ctx.globalAlpha = 0.8; pring(ctx, x, y, R * (1 - 0.15 * k), ASH[3], 1.4, 1, R * 0.7 * (1 - 0.15 * k), 0, TAU, 2);
      for (const q of cr) { const L = R * q.l * ease.out(k); let lx = x, ly = y; for (let s = 1; s <= 6; s++) { const an = q.a + Math.sin(s * 2 + q.w) * 0.3, nx = x + Math.cos(an) * L * s / 6, ny = y + Math.sin(an) * L * s / 6 * 0.7; pline(ctx, lx, ly, nx, ny, 1, ASH[s % 2 ? 0 : 2]); lx = nx; ly = ny; } } ctx.globalAlpha = 1; } });
    m.burst({ x: tx, y: ty, n: 6, speed: 8, up: 20, g: 0, ramp: ASH, shape: 'smoke', size: 1.5, s1: 3, life: 0.7, rx: R, ry: R * 0.6, glow: 0 });
  },
  // grave chill telegraph: frost crystallises outward in jagged lines and cold mist seeps up
  necromancer_a18(c) {
    const { m, R: rn } = c, tx = c.tx, ty = c.ty, d = c.P.delay, R = c.T(c.P.radius), br = Array.from({ length: 8 }, (_, i) => ({ a: i / 8 * TAU, l: 0.7 + rn() * 0.3 }));
    fx(m, { x: tx, y: ty, dur: d + 0.1, layer: 'back', el: 'ice', fn(ctx, ox, oy, f) { const k = clamp(f.t / d), x = tx - ox, y = ty - oy; ctx.globalAlpha = 0.45; pdisc(ctx, x, y, Math.round(R * ease.out(k)), ICE[1], 0.45); ctx.globalAlpha = 1; for (const q of br) { const L = R * q.l * ease.out(k); pline(ctx, x, y, x + Math.cos(q.a) * L, y + Math.sin(q.a) * L * 0.7, 1, ICE[3]); const mx = x + Math.cos(q.a) * L * 0.6, my = y + Math.sin(q.a) * L * 0.6 * 0.7; for (const s of [-1, 1]) pline(ctx, mx, my, mx + Math.cos(q.a + s * 0.8) * L * 0.25, my + Math.sin(q.a + s * 0.8) * L * 0.25 * 0.7, 1, ICE[2]); }
      pring(ctx, x, y, R, ICE[4], 1.3, 1, R * 0.7, 0, TAU, 2); } });
    m.burst({ x: tx, y: ty, n: 8, speed: 8, up: 20, g: 0, ramp: ICE, shape: 'smoke', size: 2, s1: 4, life: 0.5, rx: R, ry: R * 0.6, glow: 0 });
  },
  // cursed ground telegraph: an eight-point curse circle scribes itself with a sealing cross
  necromancer_a25(c) {
    const { m } = c, tx = c.tx, ty = c.ty, d = c.P.delay, R = c.T(c.P.radius), vp = RP.void;
    fx(m, { x: tx, y: ty, dur: d + 0.1, layer: 'back', el: 'dark', fn(ctx, ox, oy, f) { const k = clamp(f.t / d), x = tx - ox, y = ty - oy, sc = clamp(k * 1.6); ctx.globalAlpha = 0.9; pring(ctx, x, y, R, vp[3], 1.2, 1, R * 0.7, 0, TAU * sc); pring(ctx, x, y, R * 0.7, vp[2], 1.3, 1, R * 0.49, 0, TAU * sc, 2);
      const pts = []; for (let i = 0; i < 8; i++) { const an = i / 8 * TAU + f.t * 0.8; pts.push([x + Math.cos(an) * R * 0.7, y + Math.sin(an) * R * 0.49]); } const n = Math.floor(8 * sc); for (let i = 0; i < n; i++) { const q = pts[(i + 3) % 8]; pline(ctx, pts[i][0], pts[i][1], q[0], q[1], 1, vp[3]); pdisc(ctx, pts[i][0], pts[i][1], 1, vp[4]); }
      if (k > 0.5) { const u = (k - 0.5) * 2, L = R * 0.3 * u; pline(ctx, x - L, y - L * 0.7, x + L, y + L * 0.7, 2, RP.blood[3]); pline(ctx, x - L, y + L * 0.7, x + L, y - L * 0.7, 2, RP.blood[3]); } ctx.globalAlpha = 1; } });
  },
  // gravebind telegraph: roots/cracks run from the rim towards the centre and the soil trembles
  necromancer_a29(c) {
    const { m, R: rn } = c, tx = c.tx, ty = c.ty, d = c.P.delay, R = c.T(c.P.radius), ep = ramp('earth'), N = 6, rt = Array.from({ length: N }, (_, i) => ({ a: i / N * TAU + 0.3, w: rn() * 3 }));
    fx(m, { x: tx, y: ty, dur: d + 0.1, layer: 'back', el: 'earth', fn(ctx, ox, oy, f) { const k = clamp(f.t / d), x = tx - ox, y = ty - oy; ctx.globalAlpha = 0.4; pdisc(ctx, x, y, Math.round(R * ease.out(clamp(k * 3))), ep[1], 0.5); ctx.globalAlpha = 1; pring(ctx, x, y, R, ep[3], 1.3, 1, R * 0.7, 0, TAU, 3);
      for (const q of rt) { let lx = x + Math.cos(q.a) * R, ly = y + Math.sin(q.a) * R * 0.7; const n = Math.round(10 * ease.out(k)); for (let s = 1; s <= n; s++) { const v = s / 10, nx = x + Math.cos(q.a) * R * (1 - v * 0.8) + Math.sin(s * 1.7 + q.w) * 2, ny = y + Math.sin(q.a) * R * 0.7 * (1 - v * 0.8) + Math.cos(s * 1.7 + q.w) * 1.5; pline(ctx, lx, ly, nx, ny, 1 + (s < 4 ? 1 : 0), ep[s % 2 ? 2 : 3]); lx = nx; ly = ny; } } } });
    m.burst({ x: tx, y: ty, n: 6, speed: 20, up: 20, el: 'earth', shape: 'chunk', size: 1, life: 0.4, rx: R, ry: R * 0.6 });
  },
  // apocalypse of bones telegraph: a colossal circle ignites and a giant spectral skull looms over it
  necromancer_u03(c) {
    const { m } = c, tx = c.tx, ty = c.ty, d = c.P.delay, R = c.T(c.P.radius), vp = RP.void;
    fx(m, { x: tx, y: ty, dur: d + 0.15, layer: 'back', el: 'dark', fn(ctx, ox, oy, f) { const k = clamp(f.t / d), x = tx - ox, y = ty - oy, r = R * ease.out(clamp(k * 2.5)); ctx.globalAlpha = 0.5; pdisc(ctx, x, y, Math.round(r), '#06020c', 0.6); ctx.globalAlpha = 1; pring(ctx, x, y, r, vp[4], 1.2, 2, r * 0.7); pring(ctx, x, y, r * 0.8, vp[3], 1.3, 1, r * 0.56, 0, TAU, 2); pring(ctx, x, y, r * 0.45, vp[3], 1.3, 1, r * 0.31);
      for (let i = 0; i < 10; i++) { const an = i / 10 * TAU - f.t, q = i % 2 ? 0.8 : 0.45; pline(ctx, x + Math.cos(an) * r * q, y + Math.sin(an) * r * q * 0.7, x + Math.cos(an + 2.5) * r * (1.25 - q), y + Math.sin(an + 2.5) * r * (1.25 - q) * 0.7, 1, vp[2]); } } });
    fx(m, { x: tx, y: ty, dur: d + 0.15, layer: 'front', el: 'dark', fn(ctx, ox, oy, f) { const k = clamp(f.t / d), x = tx - ox, y = ty - oy; spr(ctx, SKULL, x, y - 70 + 14 * (1 - k), 8, RP.bone, '#7a38c8', 0.35 * Math.min(1, k * 3) * (1 - grow(f.t, d, d + 0.15)), 1); } });
  },
};

export const ground = {
  // corpse explosion: the corpse bursts into a gore-and-bone fountain with a sickly green blast ring
  necromancer_a06(c) {
    const { m, R: rn } = c, tx = c.tx, ty = c.ty, R = c.T(c.P.radius), bits = Array.from({ length: 12 }, (_, i) => ({ a: i / 12 * TAU + rn() * 0.4, v: 0.7 + rn() * 0.7, bone: i % 3 !== 0, rot: rn() * TAU }));
    fx(m, { x: tx, y: ty, dur: 1.0, layer: 'front', el: 'blood', fn(ctx, ox, oy, f) { const t = f.t, x = tx - ox, y = ty - oy; if (t < 0.18) { ctx.globalAlpha = 1 - t / 0.18; pdisc(ctx, x, y - 4, Math.round(R * 0.5 * ease.out(t / 0.18)), RP.rot[3], 0.8); pdisc(ctx, x, y - 4, Math.round(R * 0.25), '#fff'); }
      const e = ease.out4(clamp(t / 0.35)); ctx.globalAlpha = 1 - grow(t, 0.15, 0.5); pring(ctx, x, y, R * e, RP.rot[3], 1.1, 2, R * e * 0.6); pring(ctx, x, y, R * e * 0.85, RP.blood[3], 1.2, 1, R * e * 0.5); ctx.globalAlpha = 1;
      for (const b of bits) { const u = clamp(t / 0.7); const dist = R * 1.1 * b.v * ease.out(u), hgt = Math.sin(u * Math.PI) * 40 * b.v, bx = x + Math.cos(b.a) * dist, by = y + Math.sin(b.a) * dist * 0.6 - hgt; ctx.globalAlpha = 1 - grow(t, 0.55, 0.95); if (b.bone) boneSeg(ctx, bx - Math.cos(b.rot + u * 9) * 5, by - Math.sin(b.rot + u * 9) * 5, bx + Math.cos(b.rot + u * 9) * 5, by + Math.sin(b.rot + u * 9) * 5, RP.bone, 2); else { pdisc(ctx, bx, by, 3, RP.blood[2]); pdisc(ctx, bx, by, 2, RP.blood[3]); px(ctx, bx, by, 1, RP.blood[4]); } } ctx.globalAlpha = 1; } });
    fx(m, { x: tx, y: ty, dur: 1.4, layer: 'back', el: 'blood', fn(ctx, ox, oy, f) { ctx.globalAlpha = 0.6 * (1 - grow(f.t, 0.6, 1.4)); pdisc(ctx, tx - ox, ty - oy, Math.round(R * 0.7), RP.blood[1], 0.5); pdisc(ctx, tx - ox, ty - oy, Math.round(R * 0.4), RP.rot[1], 0.4); ctx.globalAlpha = 1; } });
    m.burst({ x: tx, y: ty - 4, n: 28, speed: R * 2.2, up: 80, g: 240, ramp: RP.blood, shape: 'px', size: 2, life: 0.8 }); m.burst({ x: tx, y: ty - 4, n: 12, speed: R, up: 20, shape: 'smoke', size: 3, s1: 6, life: 0.8, glow: 0, ramp: RP.rot });
  },
  // plague cloud: a rolling mass of green gas billows out, bubbling, then lingers with swarming flies
  necromancer_a11(c) {
    const { m, K, R: rn } = c, tx = c.tx, ty = c.ty, R = c.T(c.P.radius), rp = RP.rot, fl = Array.from({ length: 8 }, () => ({ ph: rn() * TAU, r: 0.2 + rn() * 0.7, s: 4 + rn() * 4 }));
    m.add(new K.Blast(m, { x: tx, y: ty - 4, ramp: rp, r: R * 0.95, dur: 1.4, lobes: 14, hot: 0.7, seed: c.seed, rise: 6 })); m.add(new K.Blast(m, { x: tx - R * 0.3, y: ty, ramp: rp, r: R * 0.6, dur: 1.2, lobes: 9, hot: 0.6, seed: c.seed + 3 })); m.add(new K.Blast(m, { x: tx + R * 0.35, y: ty + 2, ramp: rp, r: R * 0.55, dur: 1.2, lobes: 9, hot: 0.6, seed: c.seed + 5 }));
    fx(m, { x: tx, y: ty, dur: 1.6, layer: 'front', el: 'poison', tick(f) { if (f.t < 1.2 && f.R() < 0.5) { const a = f.R() * TAU, d = Math.sqrt(f.R()) * R * 0.8; m.emit({ x: tx + Math.cos(a) * d, y: ty + Math.sin(a) * d * 0.7, vx: 0, vy: -12, life: 0.7, s0: 2, s1: 3, ramp: rp, shape: 'bubble', glow: 0.1, g: 0 }); } },
      fn(ctx, ox, oy, f) { const t = f.t, x = tx - ox, y = ty - oy, fade = 1 - grow(t, 1.1, 1.6); ctx.globalAlpha = fade; for (const q of fl) { const a2 = q.ph + t * q.s, rr = R * q.r; px(ctx, x + Math.cos(a2) * rr + Math.sin(t * 40 + q.ph), y - 8 + Math.sin(a2 * 1.3) * rr * 0.4, 1, '#0a0a0a'); } const e = ease.out4(clamp(t / 0.3)); ctx.globalAlpha = fade * (1 - grow(t, 0.3, 0.7)); pring(ctx, x, y, R * e, rp[4], 1.2, 2, R * e * 0.6); ctx.globalAlpha = 1; } });
    m.burst({ x: tx, y: ty, n: 10, speed: R * 1.4, ramp: rp, shape: 'smoke', size: 3, s1: 6, life: 1, glow: 0 });
  },
  // bone prison: bone bars burst from the rim, arch inward and interlock into a cage that holds, then crumbles
  necromancer_a12(c) {
    const { m, R: rn } = c, tx = c.tx, ty = c.ty, R = c.T(c.P.radius), N = 12, H = 40, rp = RP.bone, bars = Array.from({ length: N }, (_, i) => ({ a: i / N * TAU, t0: (i % 4) * 0.025 + rn() * 0.02, lean: 0.5 + rn() * 0.3 }));
    fx(m, { x: tx, y: ty, dur: 1.7, layer: 'front', el: 'dark', fn(ctx, ox, oy, f) { const t = f.t, x = tx - ox, y = ty - oy, sink = grow(t, 1.25, 1.7);
      const order = bars.map((b, i) => [b, Math.sin(b.a)]).sort((p, q) => p[1] - q[1]);
      for (const [b] of order) { const u = ease.out4(clamp((t - b.t0) / 0.18)) * (1 - ease.in(sink)); if (u < 0.02) continue; const bx = x + Math.cos(b.a) * R, by = y + Math.sin(b.a) * R * 0.75, tipx = x + Math.cos(b.a) * R * (1 - b.lean * 0.8 * u), tipy = by - H * u; let lx = bx, ly = by; for (let s = 1; s <= 8; s++) { const v = s / 8, nx = bx + (tipx - bx) * v * v, ny = by + (tipy - by) * v; pline(ctx, lx, ly, nx, ny, 3 - (s > 6 ? 1 : 0), rp[1]); pline(ctx, lx, ly, nx, ny, 1, rp[3]); if (s % 3 === 0) pdisc(ctx, nx, ny, 2, rp[2]); lx = nx; ly = ny; } pdisc(ctx, tipx, tipy, 2, rp[4]); }
      const lk = grow(t, 0.2, 0.35) * (1 - sink); if (lk > 0) { ctx.globalAlpha = lk * 0.8; for (let i = 0; i < N; i += 2) { const a1 = bars[i].a, a2 = bars[(i + 3) % N].a, u = 1 - bars[i].lean * 0.8; pline(ctx, x + Math.cos(a1) * R * u, y + Math.sin(a1) * R * 0.75 - H, x + Math.cos(a2) * R * u, y + Math.sin(a2) * R * 0.75 - H, 1, rp[2]); } ctx.globalAlpha = 1; } } });
    fx(m, { x: tx, y: ty, dur: 1.7, layer: 'back', el: 'dark', fn(ctx, ox, oy, f) { ctx.globalAlpha = 0.5 * (1 - grow(f.t, 1.2, 1.7)); pdisc(ctx, tx - ox, ty - oy, Math.round(R * 0.9), '#0a0612', 0.6); pring(ctx, tx - ox, ty - oy, R, RP.bone[2], 1.3, 2, R * 0.75); ctx.globalAlpha = 1; } });
    for (let i = 0; i < N; i += 2) m.later(bars[i].t0, () => m.burst({ x: tx + Math.cos(bars[i].a) * R, y: ty + Math.sin(bars[i].a) * R * 0.75, n: 3, speed: 40, a: -Math.PI / 2, spread: 2, up: 30, el: 'earth', shape: 'chunk', size: 1.2, life: 0.4 }));
  },
  // wither: life is leached - cracks race out, the ground greys, ash and dead leaves drift away slowly
  necromancer_a16(c) {
    const { m, R: rn } = c, tx = c.tx, ty = c.ty, R = c.T(c.P.radius), cr = Array.from({ length: 12 }, (_, i) => ({ a: i / 12 * TAU + rn() * 0.3, l: 0.6 + rn() * 0.4, w: rn() * 3 }));
    fx(m, { x: tx, y: ty, dur: 1.6, layer: 'back', el: 'dark', fn(ctx, ox, oy, f) { const t = f.t, x = tx - ox, y = ty - oy, e = ease.out4(clamp(t / 0.3)), fade = 1 - grow(t, 1.0, 1.6); ctx.globalAlpha = 0.75 * fade; pdisc(ctx, x, y, Math.round(R * e), ASH[1], 0.8); pdisc(ctx, x, y, Math.round(R * e * 0.6), ASH[0], 0.5); ctx.globalAlpha = fade; pring(ctx, x, y, R * e, ASH[3], 1.2, 2, R * e * 0.7);
      for (const q of cr) { const L = R * q.l * e; let lx = x, ly = y; for (let s = 1; s <= 7; s++) { const an = q.a + Math.sin(s * 2 + q.w) * 0.3, nx = x + Math.cos(an) * L * s / 7, ny = y + Math.sin(an) * L * s / 7 * 0.7; pline(ctx, lx, ly, nx, ny, 1, ASH[0]); lx = nx; ly = ny; } }
      for (let i = 1; i < 4; i++) { const u = (t * 0.9 + i / 4) % 1; ctx.globalAlpha = fade * (1 - u) * 0.6; pring(ctx, x, y, R * (1 - u) * e, ASH[4], 1.5, 1, R * (1 - u) * e * 0.7, 0, TAU, 2); } ctx.globalAlpha = 1; } });
    fx(m, { x: tx, y: ty, dur: 1.6, layer: 'front', el: 'dark', tick(f) { if (f.t < 1.1 && f.R() < 0.6) { const a = f.R() * TAU, d = Math.sqrt(f.R()) * R * 0.9; m.emit({ x: tx + Math.cos(a) * d, y: ty + Math.sin(a) * d * 0.7, vx: 10 + f.R() * 8, vy: -8, g: 14, life: 1.0, s0: 2, s1: 0, ramp: ['#2a1c10', '#5a3a1c', '#7a5a30', '#9a7a48', '#b8986a'], shape: 'leaf', glow: 0, drag: 0.3, curl: 40 }); } }, fn() { } });
    m.burst({ x: tx, y: ty, n: 14, speed: 24, up: 40, g: -4, ramp: ASH, shape: 'smoke', size: 2, s1: 4, life: 1.2, glow: 0, rx: R * 1.5, ry: R });
  },
  // grave chill: the grave splits and releases a freezing blast - tombstone, ring of ice spikes and rolling frost mist
  necromancer_a18(c) {
    const { m, K } = c, tx = c.tx, ty = c.ty, R = c.T(c.P.radius);
    m.add(new K.Spikes(m, { x: tx, y: ty, ramp: ICE, mode: 'ring', r: R * 0.85, n: 11, h: 22, dur: 0.9, seed: c.seed }));
    fx(m, { x: tx, y: ty, dur: 1.3, layer: 'front', el: 'ice', fn(ctx, ox, oy, f) { const t = f.t, x = tx - ox, y = ty - oy, e = ease.out4(clamp(t / 0.25)), fade = 1 - grow(t, 0.8, 1.3);
      ctx.globalAlpha = 0.5 * fade; pdisc(ctx, x, y, Math.round(R * e), ICE[1], 0.55); ctx.globalAlpha = fade; pring(ctx, x, y, R * e, ICE[4], 1.1, 2, R * e * 0.7);
      spr(ctx, TOMB, x, y + 2, 2, ICE, '#06101e', fade, ease.out(clamp(t / 0.2))); const bl = grow(t, 0.05, 0.2) * (1 - grow(t, 0.2, 0.5)); if (bl > 0) { ctx.globalAlpha = bl; pdisc(ctx, x, y - 8, Math.round(18 * bl), ICE[4], 0.6); }
      ctx.globalAlpha = fade; for (let i = 0; i < 10; i++) { const an = i / 10 * TAU + t, rr = R * 0.9 * e; const sx = x + Math.cos(an) * rr, sy = y + Math.sin(an) * rr * 0.7 - 6; ctx.fillStyle = ICE[4]; ctx.fillRect(Math.round(sx) - 1, Math.round(sy), 3, 1); ctx.fillRect(Math.round(sx), Math.round(sy) - 1, 1, 3); } ctx.globalAlpha = 1; } });
    m.burst({ x: tx, y: ty, n: 14, speed: R * 1.6, ramp: ICE, shape: 'shard', size: 1.5, life: 0.6, up: 30 }); m.burst({ x: tx, y: ty, n: 10, speed: R, ramp: ICE, shape: 'smoke', size: 3, s1: 6, life: 0.9, glow: 0 });
  },
  // cursed ground: black-violet flames ring the circle and a burning silence seal (crossed, stitched mouth) scars the centre
  necromancer_a25(c) {
    const { m, R: rn } = c, tx = c.tx, ty = c.ty, R = c.T(c.P.radius), vp = RP.void, N = 9, fl = Array.from({ length: N }, (_, i) => ({ a: i / N * TAU, ph: rn() * TAU }));
    fx(m, { x: tx, y: ty, dur: 1.5, layer: 'front', el: 'dark', fn(ctx, ox, oy, f) { const t = f.t, x = tx - ox, y = ty - oy, e = ease.out4(clamp(t / 0.2)), fade = 1 - grow(t, 0.9, 1.5);
      ctx.globalAlpha = 0.6 * fade; pdisc(ctx, x, y, Math.round(R * e), '#0a0414', 0.7); ctx.globalAlpha = fade; pring(ctx, x, y, R * e, vp[4], 1.1, 2, R * e * 0.7);
      for (const q of fl) { const bx = x + Math.cos(q.a) * R * 0.95, by = y + Math.sin(q.a) * R * 0.95 * 0.7, h = (12 + Math.sin(t * 14 + q.ph) * 4) * e; for (let j = 0; j < h; j++) { const w = Math.max(0, Math.round(3 * (1 - j / h) + Math.sin(j * 0.8 + t * 20 + q.ph))); ctx.fillStyle = j < h * 0.4 ? vp[1] : j < h * 0.75 ? vp[3] : vp[4]; ctx.fillRect(Math.round(bx - w), Math.round(by - j), w * 2 + 1, 1); } }
      const L = R * 0.32 * e; pline(ctx, x - L, y - L * 0.7, x + L, y + L * 0.7, 3, RP.blood[2]); pline(ctx, x - L, y + L * 0.7, x + L, y - L * 0.7, 3, RP.blood[2]); pline(ctx, x - L, y - L * 0.7, x + L, y + L * 0.7, 1, RP.blood[4]); pline(ctx, x - L, y + L * 0.7, x + L, y - L * 0.7, 1, RP.blood[4]);
      const my = y - 14 - 8 * grow(t, 0.1, 0.5); ctx.globalAlpha = fade * (1 - grow(t, 0.5, 1.0)) ; pline(ctx, x - 7, my, x + 7, my, 1, '#e8d8ff'); for (let s = -3; s <= 3; s++) pline(ctx, x + s * 2, my - 3, x + s * 2, my + 3, 1, '#e8d8ff'); ctx.globalAlpha = 1; } });
    m.burst({ x: tx, y: ty, n: 14, speed: 30, up: 60, ramp: vp, shape: 'wisp', size: 1.5, life: 0.8, rx: R * 1.6, ry: R });
  },
  // gravebind: stone-and-bone hands claw out of the ground all round and curl inward, clamping shut while roots lace the soil
  necromancer_a29(c) {
    const { m, R: rn } = c, tx = c.tx, ty = c.ty, R = c.T(c.P.radius), ep = ramp('earth'), N = 8, hs = Array.from({ length: N }, (_, i) => ({ a: i / N * TAU + 0.2, t0: rn() * 0.12 })), rt = Array.from({ length: 6 }, (_, i) => ({ a: i / 6 * TAU, w: rn() * 3 }));
    fx(m, { x: tx, y: ty, dur: 1.5, layer: 'front', el: 'earth', fn(ctx, ox, oy, f) { const t = f.t, x = tx - ox, y = ty - oy, sink = 1 - ease.in(grow(t, 1.1, 1.5));
      ctx.globalAlpha = sink; for (const q of rt) { let lx = x + Math.cos(q.a) * R, ly = y + Math.sin(q.a) * R * 0.7; const n = Math.round(12 * ease.out(clamp(t / 0.4))); for (let s = 1; s <= n; s++) { const v = s / 12, nx = x + Math.cos(q.a) * R * (1 - v), ny = y + Math.sin(q.a) * R * 0.7 * (1 - v) + Math.sin(s * 1.6 + q.w) * 2; pline(ctx, lx, ly, nx, ny, 2, ep[1]); pline(ctx, lx, ly, nx, ny, 1, ep[3]); lx = nx; ly = ny; } } ctx.globalAlpha = 1;
      const ord = [...hs].sort((p, q) => Math.sin(p.a) - Math.sin(q.a)); for (const h of ord) { const u = ease.out(clamp((t - h.t0) / 0.2)), close = ease.io(grow(t, 0.25, 0.5)), rr = R * (0.9 - 0.45 * close), hx = x + Math.cos(h.a) * rr, hy = y + Math.sin(h.a) * rr * 0.7; spr(ctx, HAND, hx, hy + 2, 2, ['#1a1008', '#4a3420', '#6a4a28', '#8a6a40', '#b89868'], '#000', sink, u, Math.cos(h.a) > 0 ? -1 : 1); } } });
    fx(m, { x: tx, y: ty, dur: 1.5, layer: 'back', el: 'earth', fn(ctx, ox, oy, f) { ctx.globalAlpha = 0.5 * (1 - grow(f.t, 1.0, 1.5)); pdisc(ctx, tx - ox, ty - oy, Math.round(R), ep[1], 0.5); pring(ctx, tx - ox, ty - oy, R, ep[3], 1.2, 2, R * 0.7); ctx.globalAlpha = 1; } });
    m.burst({ x: tx, y: ty, n: 20, speed: R * 1.8, up: 70, el: 'earth', shape: 'chunk', size: 1.8, life: 0.6 }); m.burst({ x: tx, y: ty, n: 8, speed: 20, ramp: ep, shape: 'smoke', size: 3, s1: 5, life: 0.7, glow: 0, rx: R * 1.6, ry: R });
  },
  // apocalypse of bones: a barrage of giant bone spears hurtles from the sky and impales the whole circle; the skull roars
  necromancer_u03(c) {
    const { m, R: rn } = c, tx = c.tx, ty = c.ty, R = c.T(c.P.radius), rp = RP.bone, N = 16, sp = Array.from({ length: N }, (_, i) => { const a = rn() * TAU, d = Math.sqrt(rn()) * R * 0.92; return { x: Math.cos(a) * d, y: Math.sin(a) * d * 0.7, t0: i * 0.022 + rn() * 0.05, lean: (rn() - 0.5) * 24, h: 34 + rn() * 14 }; });
    fx(m, { x: tx, y: ty, dur: 1.8, layer: 'front', el: 'dark', fn(ctx, ox, oy, f) { const t = f.t, fade = 1 - grow(t, 1.2, 1.8);
      for (const s of sp.slice().sort((p, q) => p.y - q.y)) { const u = (t - s.t0) / 0.14, x = tx + s.x - ox, y = ty + s.y - oy; if (u <= 0) continue; if (u < 1) { const hx = x + s.lean * (1 - u), hy = y - 150 * (1 - u); ctx.globalAlpha = 1; pline(ctx, hx, hy, hx + s.lean * 0.3, hy - 26, 3, RP.void[3]); pline(ctx, hx, hy, x + s.lean * (1 - u) * 1.0, y - s.h * 0 - 0, 1, rp[1]); shard(ctx, hx, hy, Math.PI / 2 + Math.atan(s.lean / 150) * -1, 22, 3, rp); continue; }
        const g = Math.min(1, (t - s.t0 - 0.14) / 0.06), sink = 1 - ease.in(grow(t - s.t0, 0.9, 1.5)); const h = s.h * sink; if (h < 1) continue; ctx.globalAlpha = fade; for (let j = 0; j < h; j++) { const w = Math.max(0, Math.round(3 * (1 - j / s.h))); ctx.fillStyle = rp[1]; ctx.fillRect(Math.round(x + s.lean * 0.02 * j - w - 1), Math.round(y - j), w * 2 + 3, 1); ctx.fillStyle = j % 6 === 3 ? rp[2] : rp[3]; ctx.fillRect(Math.round(x + s.lean * 0.02 * j - w), Math.round(y - j), w * 2 + 1, 1); } pdisc(ctx, x, y, 2, rp[2]); ctx.globalAlpha = 1; }
      const sk = ease.out(clamp(t / 0.2)) * (1 - grow(t, 0.35, 0.8)); if (sk > 0) spr(ctx, SKULL, tx - ox, ty - oy - 60 - 30 * (1 - sk), 10, rp, '#b878ff', 0.55 * sk, 1);
      const e = ease.out4(clamp(t / 0.35)); ctx.globalAlpha = (1 - grow(t, 0.1, 0.6)); pring(ctx, tx - ox, ty - oy, R * e, RP.void[4], 1.1, 3, R * e * 0.7); pring(ctx, tx - ox, ty - oy, R * e * 0.8, rp[3], 1.2, 1, R * e * 0.56); ctx.globalAlpha = 1; } });
    fx(m, { x: tx, y: ty, dur: 1.8, layer: 'back', el: 'dark', fn(ctx, ox, oy, f) { ctx.globalAlpha = 0.6 * (1 - grow(f.t, 1.0, 1.8)); pdisc(ctx, tx - ox, ty - oy, Math.round(R), '#08030f', 0.7); ctx.globalAlpha = 1; } });
    sp.forEach((s, i) => { if (i % 2 === 0) m.later(s.t0 + 0.14, () => m.burst({ x: tx + s.x, y: ty + s.y, n: 5, speed: 60, a: -Math.PI / 2, spread: 2.6, up: 40, el: 'earth', shape: 'chunk', size: 1.5, life: 0.5 })); });
    m.burst({ x: tx, y: ty, n: 24, speed: R * 1.8, ramp: RP.void, shape: 'wisp', size: 2, life: 0.8 });
  },
};
