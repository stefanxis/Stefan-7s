// Assassin melee skills: slashes, thrusts and nova bursts. Each entry is its own composition.
import { fx, at, later, lens, arcBand, sector, dagger, figure, PAL, TAU, clamp, ease, ramp, px, pline, pdisc, pring, col, lerp } from './lib.js';

const D = Math.PI / 180;
const pdir = (a, d) => [Math.cos(a) * d, Math.sin(a) * d];

/** arc sweep used by several slashes (each passes different geometry/palette/timing) */
function sweep(m, o) {
  const { x, y, a, r, arc, dir = 1, th = 9, rp, edge, dur = 0.28, delay = 0, alpha = 1, flat = 1, shift = 0.15 } = o;
  at(m, delay, { x: x + Math.cos(a) * r * shift, y: y + Math.sin(a) * r * shift, dur, draw: (ctx, X, Y, k) => {
    const head = ease.out4(clamp(k * 2)), tail = ease.in(clamp((k - 0.3) / 0.7)) * 0.95, a0 = a - dir * arc / 2, a1 = a + dir * arc / 2, al = alpha * (1 - ease.in(clamp((k - 0.6) / 0.4)));
    arcBand(ctx, X, Y, r, a0, a1, th, rp, head, tail, al, flat);
    if (edge) arcBand(ctx, X, Y, r + th * 0.5, a0, a1, 2, edge, head, tail, al, flat);
  } });
}
/** curved petal polygon outline from centre outward */
function petal(ctx, x, y, a, len, w, bend, rp, alpha, fill = true) {
  const ca = Math.cos(a), sa = Math.sin(a), nx = -sa, ny = ca, n = Math.ceil(len / 1.3);
  for (let i = 1; i <= n; i++) {
    const u = i / n, hw = Math.sin(u * Math.PI) ** 0.8 * w, off = bend * Math.sin(u * Math.PI * 0.9) * w * 0.9, cx = x + ca * len * u + nx * off, cy = y + sa * len * u + ny * off;
    ctx.globalAlpha = alpha;
    if (fill) { ctx.fillStyle = col(rp, 0.2 + 0.3 * u); for (let j = -Math.round(hw); j <= Math.round(hw); j++) ctx.fillRect(Math.round(cx + nx * j), Math.round(cy + ny * j), 1, 1); }
    ctx.fillStyle = col(rp, 0.85); ctx.fillRect(Math.round(cx + nx * hw), Math.round(cy + ny * hw), 1, 1); ctx.fillRect(Math.round(cx - nx * hw), Math.round(cy - ny * hw), 1, 1);
    if (i % 2 === 0) { ctx.fillStyle = col(rp, 0.99); ctx.fillRect(Math.round(cx), Math.round(cy), 1, 1); }
  }
  ctx.globalAlpha = 1;
}

export const cast = {
  // ---------------------------------------------------------------- SLASHES
  // Shadow Slash: ink-black crescent with a violet rim, trailing shadow double, dark wisps
  assassin_a02(c) {
    const { m, ox, oy, a, T } = c, r = T(2) + 6, arc = 150 * D, y = oy + 3;
    sweep(m, { x: ox, y, a, r: r * 0.86, arc, th: 17, rp: PAL.ink, edge: ramp('dark'), dur: 0.34 });
    sweep(m, { x: ox, y, a, r: r * 0.66, arc: arc * 0.8, th: 6, rp: PAL.ink, dur: 0.3, delay: 0.05, alpha: 0.6 });
    at(m, 0, { x: ox, y, dur: 0.4, draw: (ctx, X, Y, k) => sector(ctx, X, Y, a, arc, r, ramp('dark'), 0.45 * (1 - k), 0.4) });
    for (let i = 0; i < 9; i++) { const q = a + (i / 8 - 0.5) * arc; m.later(i * 0.018, () => m.burst({ x: ox + Math.cos(q) * r * 0.9, y: y + Math.sin(q) * r * 0.9, n: 2, a: q, spread: 1.2, speed: 34, el: 'dark', shape: 'wisp', life: 0.7, size: 2 })); }
  },
  // Poison Blade: two venom-coated sweeps (out, back), a dagger riding the swing head, dripping blobs and a puddle
  assassin_a05(c) {
    const { m, ox, oy, a, T } = c, r = T(2) + 6, y = oy + 3, arc = Math.PI;
    for (let h = 0; h < 2; h++) {
      const dir = h ? -1 : 1, d = h * 0.12;
      sweep(m, { x: ox, y, a, r: r * (0.78 + h * 0.1), arc, dir, th: 9 - h * 2, rp: ramp('poison'), edge: PAL.venom, dur: 0.3, delay: d });
      at(m, d, { x: ox, y, dur: 0.3, draw: (ctx, X, Y, k) => { const u = ease.out4(clamp(k * 2)); if (u >= 1) return; const q = a - dir * arc / 2 + dir * arc * u, rr = r * (0.78 + h * 0.1), tx = X + Math.cos(q) * rr, ty = Y + Math.sin(q) * rr; ctx.globalAlpha = 1 - k; dagger(ctx, tx, ty, q + dir * Math.PI / 2, 12, PAL.venom, 1); ctx.globalAlpha = 1; } });
      for (let i = 0; i < 7; i++) m.later(d + i * 0.022, () => { const q = a - dir * arc / 2 + dir * arc * (i / 6), rr = r * (0.8 + h * 0.1); m.burst({ x: ox + Math.cos(q) * rr, y: y + Math.sin(q) * rr, n: 1, a: Math.PI / 2, spread: 0.6, speed: 30, g: 140, drag: 0.4, shape: 'bubble', el: 'poison', size: 2, life: 0.7 }); });
    }
    m.later(0.2, () => { at(m, 0, { x: ox + Math.cos(a) * r * 0.5, y: y + 6, dur: 1.1, draw: (ctx, X, Y, k) => { ctx.globalAlpha = 0.7 * (1 - k * k); pring(ctx, X, Y, 14 * ease.out(clamp(k * 3)), col(ramp('poison'), 0.4), 1, 1, 6 * ease.out(clamp(k * 3))); pdisc(ctx, X, Y, 4, col(ramp('poison'), 0.3), 0.5); ctx.globalAlpha = 1; } }); m.burst({ x: ox + Math.cos(a) * r * 0.6, y, n: 6, speed: 18, up: 30, el: 'poison', shape: 'bubble', life: 1, size: 2 }); });
  },
  // Rending Cut: three parallel claw gashes in blood red, spray of droplets, bleeding wound lines linger
  assassin_a06(c) {
    const { m, ox, oy, a, T } = c, r = T(3) + 6, y = oy + 3, cx = ox + Math.cos(a) * r * 0.62, cy = y + Math.sin(a) * r * 0.62, ang = a + 0.9, nx = -Math.sin(a), ny = Math.cos(a);
    for (let i = -1; i <= 1; i++) {
      const sx = cx + nx * i * 9 - Math.cos(ang) * 22, sy = cy + ny * i * 9 - Math.sin(ang) * 22;
      at(m, 0.02 * (i + 1), { x: sx, y: sy, dur: 0.7, draw: (ctx, X, Y, k) => { const hd = ease.out4(clamp(k * 5)); lens(ctx, X, Y, ang, 46 - Math.abs(i) * 4, 3 + (i === 0), PAL.blood, hd, 0, 1 - ease.in(clamp((k - 0.15) / 0.85)), 0.6); ctx.globalAlpha = 0.6 * (1 - k); lens(ctx, X, Y, ang, 46 - Math.abs(i) * 4, 1, ramp('physical'), hd, 0, 0.7 * (1 - k)); } });
    }
    m.later(0.05, () => { m.burst({ x: cx, y: cy, n: 14, a: a, spread: 2.4, speed: 90, g: 120, el: 'blood', size: 2, life: 0.5, drag: 1 }); m.burst({ x: cx, y: cy, n: 5, a: Math.PI / 2, spread: 1.4, speed: 20, g: 90, el: 'blood', size: 1, life: 0.9 }); });
  },
  // Blade Flurry: three fast crossing cuts inside a narrow 90 degree cone, one per hit
  assassin_a13(c) {
    const { m, ox, oy, a, T } = c, r = T(2.5) + 6, y = oy + 3, arc = 90 * D, cx = ox + Math.cos(a) * r * 0.62, cy = y + Math.sin(a) * r * 0.62;
    at(m, 0, { x: ox, y, dur: 0.5, draw: (ctx, X, Y, k) => sector(ctx, X, Y, a, arc, r, PAL.steel, 0.35 * (1 - k), 0.6, 4) });
    const angs = [-0.95, 0.95, -0.15];
    angs.forEach((off, h) => later(m, 0.07 + h * 0.12, () => {
      const ang = a + off, L = 50 + h * 3, sx = cx - Math.cos(ang) * L / 2 + (h - 1) * 3, sy = cy - Math.sin(ang) * L / 2 + (h - 1) * 5;
      fx(m, { x: sx, y: sy, dur: 0.3, draw: (ctx, X, Y, k) => { lens(ctx, X, Y, ang, L, 4, PAL.steel, ease.out4(clamp(k * 5)), ease.in(clamp((k - 0.35) / 0.65)) * 0.9, 1 - k * 0.6, 0.35); } });
      m.burst({ x: sx + Math.cos(ang) * L, y: sy + Math.sin(ang) * L, n: 4, a: ang, spread: 1.2, speed: 80, size: 1, life: 0.2, shape: 'spark', el: 'physical' });
      fx(m, { x: sx + Math.cos(ang) * L * 0.5, y: sy + Math.sin(ang) * L * 0.5, dur: 0.1, draw: (ctx, X, Y, k) => { ctx.globalAlpha = 1 - k; pdisc(ctx, X, Y, 3 - Math.round(k * 2), '#ffffff'); ctx.globalAlpha = 1; } });
    }));
  },
  // Crippling Strike: three heavy overhead chops walking across a 120 degree fan, shackle ring + dust for the slow
  assassin_a18(c) {
    const { m, ox, oy, a, T } = c, r = T(3) + 6, y = oy + 3, arc = 120 * D, blue = ['#101828', '#38506a', '#7a98b4', '#c0d8ec', '#ffffff'];
    for (let h = 0; h < 3; h++) {
      const q = a + (h - 1) * arc / 2.4, px0 = ox + Math.cos(q) * r * 0.78, py0 = y + Math.sin(q) * r * 0.78;
      later(m, 0.07 + h * 0.12 - 0.04, () => {
        fx(m, { x: px0 - 11, y: py0 - 24, dur: 0.3, draw: (ctx, X, Y, k) => { lens(ctx, X, Y, Math.atan2(24, 11), 27, 5, blue, ease.out4(clamp(k * 6)), ease.in(clamp((k - 0.2) / 0.8)), 1 - ease.in(clamp((k - 0.3) / 0.7)), 0.8); } });
        m.later(0.05, () => { fx(m, { x: px0, y: py0, dur: 0.35, draw: (ctx, X, Y, k) => { const e = ease.out(k); ctx.globalAlpha = 1 - k; ctx.fillStyle = col(blue, 0.8); for (let i = 0; i < 6; i++) { const aa = i / 6 * TAU + h; ctx.fillRect(Math.round(X + Math.cos(aa) * 12 * e), Math.round(Y + Math.sin(aa) * 6 * e), 2, 1); } pline(ctx, X - 7 * e, Y + 1, X + 7 * e, Y + 1, 1, col(blue, 0.99)); pline(ctx, X - 3, Y, X + 4 * e, Y + 5 * e, 1, col(blue, 0.5)); ctx.globalAlpha = 1; } }); m.burst({ x: px0, y: py0, n: 5, speed: 50, up: 40, el: 'earth', shape: 'chunk', size: 1, life: 0.4 }); });
      });
    }
    m.later(0.4, () => fx(m, { x: ox + Math.cos(a) * r * 0.65, y: y + Math.sin(a) * r * 0.65, dur: 0.9, draw: (ctx, X, Y, k) => { const rr = 18 * (1 - ease.out(clamp(k * 2.2)) * 0.45), fade = 1 - ease.in(clamp((k - 0.5) / 0.5)); ctx.globalAlpha = fade; pring(ctx, X, Y, rr, col(blue, 0.8), 1.2, 1, rr * 0.5, 0, TAU, 3); for (let i = 0; i < 4; i++) { const aa = i / 4 * TAU + 0.78, xx = X + Math.cos(aa) * rr, yy = Y + Math.sin(aa) * rr * 0.5; px(ctx, xx - 1, yy - 2 + ((k * 6) % 2), 1, col(blue, 0.99)); px(ctx, xx - 2, yy - 1, 1, col(blue, 0.7)); px(ctx, xx, yy - 1, 1, col(blue, 0.7)); } ctx.globalAlpha = 1; } }));
  },
  // Wind Cutter: two expanding teal wind blades (full half-circle), streamlines and leaves
  assassin_a27(c) {
    const { m, ox, oy, a, T } = c, r = T(3) + 6, y = oy + 3, wr = ramp('wind');
    for (let h = 0; h < 2; h++) {
      at(m, h * 0.12, { x: ox, y, dur: 0.42, draw: (ctx, X, Y, k) => {
        const e = ease.out(clamp(k * 1.6)), cx = X + Math.cos(a) * r * 0.45 * e, cy = Y + Math.sin(a) * r * 0.45 * e, R = r * (0.35 + 0.65 * e) * (h ? 0.88 : 1), fade = 1 - ease.in(clamp((k - 0.4) / 0.6)), span = Math.PI * (0.8 + 0.2 * e);
        arcBand(ctx, cx, cy, R, a - span / 2, a + span / 2, 11 - h * 3, wr, 1, 0, fade, 1);
        for (let l = 1; l <= 3; l++) arcBand(ctx, cx - Math.cos(a) * l * 5, cy - Math.sin(a) * l * 5, R * (1 - l * 0.08), a - span / 2 * 0.8, a + span / 2 * 0.8, 1, wr, 1, 0, fade * (0.55 - l * 0.12), 1);
      } });
      m.later(h * 0.12, () => { for (let i = 0; i < 6; i++) { const q = a + (i / 5 - 0.5) * Math.PI; m.burst({ x: ox + Math.cos(q) * r * 0.6, y: y + Math.sin(q) * r * 0.6, n: 1, a: q, spread: 0.5, speed: 90, el: 'wind', shape: 'leaf', life: 0.5, size: 2 }); } });
    }
  },
  // Gouge: hooked claw strikes, second hit crossing back; eye glyph struck through plus ink spray = blind
  assassin_a28(c) {
    const { m, ox, oy, a, T } = c, r = T(2.5) + 6, y = oy + 3, cx = ox + Math.cos(a) * r * 0.78, cy = y + Math.sin(a) * r * 0.78;
    for (let h = 0; h < 2; h++) {
      const dir = h ? -1 : 1;
      sweep(m, { x: ox, y, a, r: r * 0.72, arc: 130 * D, dir, th: 9, rp: PAL.steel, edge: ramp('physical'), dur: 0.26, delay: h * 0.12, shift: 0.3 });
      at(m, h * 0.12 + 0.03, { x: cx, y: cy, dur: 0.25, draw: (ctx, X, Y, k) => { const ang = a + dir * 1.0; for (let f = -1; f <= 1; f += 2) lens(ctx, X + Math.cos(a + Math.PI / 2) * f * 3 - Math.cos(ang) * 12, Y + Math.sin(a + Math.PI / 2) * f * 3 - Math.sin(ang) * 12, ang, 26, 1, ramp('physical'), ease.out4(clamp(k * 5)), 0, 1 - k, 0.4); } });
    }
    m.later(0.2, () => {
      m.burst({ x: cx, y: cy, n: 12, a, spread: 2.0, speed: 70, g: 40, ramp: PAL.ink, shape: 'smoke', size: 2, s1: 3, life: 0.6, glow: 0 });
      fx(m, { x: cx + Math.cos(a) * 6, y: cy - 10, dur: 1.0, draw: (ctx, X, Y, k) => { const f = clamp(k * 6), fade = 1 - ease.in(clamp((k - 0.6) / 0.4)); ctx.globalAlpha = fade; const w = 9 * f; ctx.fillStyle = col(PAL.powder, 0.9); for (let i = -w; i <= w; i++) { const hh = Math.round(Math.sqrt(Math.max(0, 1 - (i / (w || 1)) ** 2)) * 4); ctx.fillRect(Math.round(X + i), Math.round(Y - hh), 1, 1); ctx.fillRect(Math.round(X + i), Math.round(Y + hh), 1, 1); } pdisc(ctx, X, Y, 2, col(PAL.ink, 0.7)); pline(ctx, X - 8 * f, Y + 6 * f, X + 8 * f, Y - 6 * f, 1, col(PAL.blood, 0.8)); ctx.globalAlpha = 1; } });
    });
  },
  // Reaper Step: eight rapid scythe cuts around the aim line with the reaper's afterimages stepping forward
  assassin_u05(c) {
    const { m, ox, oy, a, T } = c, r = T(3) + 6, y = oy + 3, DK = ramp('dark');
    for (let h = 0; h < 8; h++) {
      const off = ((h * 5) % 8 - 3.5) / 3.5 * 0.9, dir = h % 2 ? -1 : 1, big = h === 7, rr = r * (big ? 0.95 : 0.55 + 0.35 * ((h * 3) % 4) / 3);
      later(m, 0.07 + h * 0.12 - 0.03, () => {
        sweep(m, { x: ox, y, a: a + (big ? 0 : off), r: rr, arc: (big ? 180 : 110) * D, dir, th: big ? 16 : 11, rp: big ? PAL.moon : PAL.ink, edge: big ? ramp('physical') : PAL.moon, dur: big ? 0.4 : 0.2, shift: 0.1 });
        const q = a + off, st = 8 + h * 2.5;
        fx(m, { x: ox + Math.cos(a) * st, y: y + 3, dur: 0.3, draw: (ctx, X, Y, k) => figure(ctx, X, Y + 2, PAL.ink, 0.55 * (1 - k), 0, col(PAL.moon, 0.99)) });
        m.burst({ x: ox + Math.cos(q) * rr, y: y + Math.sin(q) * rr, n: 2, speed: 40, up: 40, el: 'dark', shape: 'wisp', life: 0.8, size: 1 });
      });
    }
    at(m, 0.05, { x: ox, y, dur: 1.0, draw: (ctx, X, Y, k) => sector(ctx, X, Y, a, Math.PI, r, DK, 0.5 * (1 - k * k), 0.5, 4) });
    m.later(1.0, () => { m.burst({ x: ox + Math.cos(a) * r * 0.6, y, n: 14, speed: 70, up: 60, el: 'dark', shape: 'wisp', life: 0.8, size: 2 }); });
  },

  // ---------------------------------------------------------------- THRUSTS
  // Backstab: shadow smear behind, a single steel dagger lunges through three pierce points
  assassin_a01(c) {
    const { m, ox, oy, a, T } = c, L = T(3.6) + 8, y = oy + 2, ca = Math.cos(a), sa = Math.sin(a);
    fx(m, { x: ox, y, dur: 0.5, draw: (ctx, X, Y, k) => {
      const lead = ease.out4(clamp(k * 7)), tail = ease.in(clamp((k - 0.1) / 0.55));
      lens(ctx, X, Y + 1, a, L, 7, PAL.ink, lead, tail, 0.9 * (1 - k), 0.8);
      lens(ctx, X, Y, a, L, 2, PAL.steel, lead, tail, 1 - k * 0.8, 0.9);
      if (lead < 1 || k < 0.2) dagger(ctx, X + ca * L * lead, Y + sa * L * lead, a, 12, PAL.steel);
      for (let i = 1; i <= 3; i++) { const u = i / 3, kk = clamp((k - 0.08 - u * 0.06) * 6); if (kk <= 0 || kk >= 1) continue; const px0 = X + ca * L * u, py0 = Y + sa * L * u, s = 3 + (1 - kk) * 3; ctx.globalAlpha = 1 - kk; pline(ctx, px0 - s, py0 - s, px0 + s, py0 + s, 1, '#ffffff'); pline(ctx, px0 - s, py0 + s, px0 + s, py0 - s, 1, col(PAL.steel, 0.7)); ctx.globalAlpha = 1; }
    } });
    m.burst({ x: ox - ca * 6, y, n: 5, a: a + Math.PI, spread: 0.8, speed: 40, el: 'dark', shape: 'wisp', life: 0.5, size: 2 });
  },
  // Garrote: taut wire between two handles with a noose ring snapping shut at the tip; silence icon floats up
  assassin_a10(c) {
    const { m, ox, oy, a, T } = c, L = T(3.6) + 8, y = oy + 2, ca = Math.cos(a), sa = Math.sin(a), nx = -sa, ny = ca;
    fx(m, { x: ox, y, dur: 1.1, draw: (ctx, X, Y, k) => {
      const ex = X + ca * L, ey = Y + sa * L, stretch = ease.out4(clamp(k * 8)), fade = 1 - ease.in(clamp((k - 0.5) / 0.5));
      ctx.globalAlpha = fade * 0.5; pline(ctx, X + nx * 2, Y + ny * 2, X + ca * L * stretch + nx * 2, Y + sa * L * stretch + ny * 2, 1, col(PAL.steel, 0.3)); ctx.globalAlpha = fade;
      pline(ctx, X, Y, X + ca * L * stretch, Y + sa * L * stretch, 1, col(PAL.steel, 0.95));
      const gl = ((k * 3) % 1) * L; if (k < 0.7) { px(ctx, X + ca * gl - 1, Y + sa * gl - 1, 2, '#ffffff'); }
      pline(ctx, X + nx * 3, Y + ny * 3, X - nx * 3, Y - ny * 3, 2, '#4a3220');
      const rr = lerp(14, 3.5, ease.out(clamp((k - 0.1) / 0.3))); ctx.globalAlpha = fade; pring(ctx, ex, ey, rr, col(PAL.steel, 0.9), 1.1, 1, rr * 0.9); if (rr < 8) pring(ctx, ex, ey, rr + 2, col(ramp('dark'), 0.7), 1.2, 1, (rr + 2) * 0.9);
      const f = clamp((k - 0.35) / 0.2); if (f > 0) { const iy = ey - 12 - (k - 0.35) * 22; ctx.globalAlpha = fade * f; pring(ctx, ex, iy, 5, col(ramp('dark'), 0.9), 1, 1); pline(ctx, ex - 4, iy + 4, ex + 4, iy - 4, 1, col(ramp('dark'), 0.99)); px(ctx, ex - 1, iy - 2, 2, col(ramp('dark'), 0.6)); }
      ctx.globalAlpha = 1;
    } });
  },
  // Execute: dark blade line, executioner's crosshair closing on the tip, then a cleaver drops from above
  assassin_a12(c) {
    const { m, ox, oy, a, T } = c, L = T(3) + 8, y = oy + 2, ca = Math.cos(a), sa = Math.sin(a), DK = ramp('dark');
    fx(m, { x: ox, y, dur: 0.6, draw: (ctx, X, Y, k) => {
      lens(ctx, X, Y, a, L, 5, DK, ease.out4(clamp(k * 6)), ease.in(clamp((k - 0.15) / 0.6)), 1 - ease.in(clamp((k - 0.45) / 0.55)), 0.85);
      const ex = X + ca * L, ey = Y + sa * L, f = clamp(k * 4), rr = lerp(20, 7, ease.out(f)), al = 1 - ease.in(clamp((k - 0.5) / 0.5));
      ctx.globalAlpha = al; pring(ctx, ex, ey, rr, col(PAL.blood, 0.75), 1.1, 1, rr * 0.9);
      for (let i = 0; i < 4; i++) { const q = i * Math.PI / 2; pline(ctx, ex + Math.cos(q) * (rr + 1), ey + Math.sin(q) * (rr + 1), ex + Math.cos(q) * (rr + 6), ey + Math.sin(q) * (rr + 6), 1, col(PAL.blood, 0.9)); }
      const cl = ease.in(clamp((k - 0.12) / 0.14)), cv = clamp((k - 0.12) / 0.5);
      if (k > 0.12) { ctx.globalAlpha = al; pline(ctx, ex, ey - 40 + 40 * cl, ex, ey - 40 * (1 - cl) - 4 + 4, 2, col(PAL.steel, 0.9)); if (cl >= 1) { pline(ctx, ex - 9, ey, ex + 9, ey, 1, '#ffffff'); pline(ctx, ex, ey - 40, ex, ey + 2, 3, col(DK, 0.6)); } }
      ctx.globalAlpha = 1;
    } });
    m.later(0.1, () => { const ex = ox + ca * L, ey = y + sa * L; m.burst({ x: ex, y: ey, n: 12, speed: 80, el: 'blood', size: 2, life: 0.4, g: 100 }); fx(m, { x: ex, y: ey, dur: 0.16, draw: (ctx, X, Y, k) => { ctx.globalAlpha = 1 - k; pdisc(ctx, X, Y, 6 - Math.round(k * 4), '#ffffff'); ctx.globalAlpha = 1; } }); });
    fx(m, { x: ox + ca * L * 0.5, y: y + sa * L * 0.5, dur: 0.25, draw: (ctx, X, Y, k) => { ctx.globalAlpha = 1 - k; pline(ctx, X - 5, Y - 5, X + 5, Y + 5, 1, col(DK, 0.99)); pline(ctx, X - 5, Y + 5, X + 5, Y - 5, 1, col(DK, 0.99)); ctx.globalAlpha = 1; } });
  },
  // Kidney Shot: short brutal stab, impact shock rings, three yellow stars circling the stunned target
  assassin_a20(c) {
    const { m, ox, oy, a, T } = c, L = T(3) + 8, y = oy + 2, ca = Math.cos(a), sa = Math.sin(a), ex0 = ox + ca * L, ey0 = y + sa * L, GL = ramp('gold');
    fx(m, { x: ox, y, dur: 0.3, draw: (ctx, X, Y, k) => { lens(ctx, X, Y, a, L, 4, PAL.steel, ease.out4(clamp(k * 6)), ease.in(clamp((k - 0.15) / 0.5)), 1 - ease.in(clamp((k - 0.3) / 0.7)), 0.9); dagger(ctx, X + ca * L * ease.out4(clamp(k * 6)), Y + sa * L * ease.out4(clamp(k * 6)), a, 10, PAL.steel); } });
    at(m, 0.06, { x: ex0, y: ey0, dur: 0.9, draw: (ctx, X, Y, k, t) => {
      ctx.globalAlpha = (1 - clamp(k * 3)); pdisc(ctx, X, Y, 6 - Math.round(k * 12), '#ffffff'); for (let i = 0; i < 8; i++) { const q = i / 8 * TAU; pline(ctx, X + Math.cos(q) * 4, Y + Math.sin(q) * 4, X + Math.cos(q) * (5 + 14 * ease.out(clamp(k * 3))), Y + Math.sin(q) * (5 + 14 * ease.out(clamp(k * 3))), 1, col(GL, 0.9)); }
      ctx.globalAlpha = 1 - ease.in(clamp((k - 0.6) / 0.4));
      for (let i = 0; i < 3; i++) { const q = t * 7 + i / 3 * TAU, sx = X + Math.cos(q) * 11, sy = Y - 14 + Math.sin(q) * 4; ctx.fillStyle = col(GL, 0.9); ctx.fillRect(Math.round(sx) - 2, Math.round(sy), 5, 1); ctx.fillRect(Math.round(sx), Math.round(sy) - 2, 1, 5); px(ctx, sx - 1, sy - 1, 2, '#ffffff'); }
      ctx.globalAlpha = 1;
    } });
    m.later(0.06, () => m.add(new c.K.Ring(m, { x: ex0, y: ey0, el: 'gold', r: 20, flat: 0.6, dur: 0.35 })));
  },
  // Rupture: stab then the wound erupts: crimson spikes burst outward from the tip with jagged cracks and gore
  assassin_a29(c) {
    const { m, ox, oy, a, T } = c, L = T(3) + 8, y = oy + 2, ca = Math.cos(a), sa = Math.sin(a), ex = ox + ca * L, ey = y + sa * L;
    fx(m, { x: ox, y, dur: 0.3, draw: (ctx, X, Y, k) => lens(ctx, X, Y, a, L, 3, PAL.steel, ease.out4(clamp(k * 7)), ease.in(clamp((k - 0.1) / 0.6)), 1 - k, 0.9) });
    const spikes = []; for (let i = 0; i < 9; i++) spikes.push({ q: i / 9 * TAU + c.R() * 0.3, l: 10 + c.R() * 14 });
    at(m, 0.08, { x: ex, y: ey, dur: 0.7, draw: (ctx, X, Y, k) => {
      const e = ease.out4(clamp(k * 4)), fade = 1 - ease.in(clamp((k - 0.4) / 0.6));
      for (const s of spikes) { const l = s.l * e, nx = -Math.sin(s.q), ny = Math.cos(s.q); ctx.globalAlpha = fade; for (let i = 0; i < l; i++) { const w = Math.round((1 - i / l) * 2); ctx.fillStyle = col(PAL.blood, 0.4 + 0.5 * (1 - i / l)); for (let j = -w; j <= w; j++) ctx.fillRect(Math.round(X + Math.cos(s.q) * (4 + i) + nx * j), Math.round(Y + Math.sin(s.q) * (4 + i) * 0.8 + ny * j * 0.8), 1, 1); } }
      ctx.globalAlpha = fade * (1 - k); pdisc(ctx, X, Y, 4, col(PAL.blood, 0.99)); pring(ctx, X, Y, 18 * e, col(PAL.blood, 0.6), 1.3, 1, 18 * e * 0.7); ctx.globalAlpha = 1;
    } });
    m.later(0.08, () => { m.burst({ x: ex, y: ey, n: 18, a, spread: 2.8, speed: 100, g: 130, el: 'blood', size: 2, life: 0.55 }); m.burst({ x: ex, y: ey, n: 4, speed: 12, up: 16, g: 70, el: 'blood', size: 2, life: 1 }); });
  },
  // Assassinate: a shadow figure streaks down the lane, line snaps white, a dark crescent seals the target
  assassin_a30(c) {
    const { m, ox, oy, a, T } = c, L = T(3) + 8, y = oy + 2, ca = Math.cos(a), sa = Math.sin(a), DK = ramp('dark');
    fx(m, { x: ox, y, dur: 0.7, draw: (ctx, X, Y, k) => {
      const e = ease.out4(clamp(k * 6)), fade = 1 - ease.in(clamp((k - 0.4) / 0.6));
      lens(ctx, X, Y, a, L, 8, PAL.ink, e, 0, fade, 0.9); lens(ctx, X, Y, a, L, 3, DK, e, 0, fade, 0.9);
      for (let i = 0; i < 4; i++) { const u = clamp(e - i * 0.18); if (u <= 0) continue; figure(ctx, X + ca * L * u, Y + sa * L * u + 6, PAL.ink, 0.7 * fade * (1 - i * 0.22), ca > 0 ? 1 : -1, i === 0 ? col(PAL.moon, 0.99) : null); }
      if (k > 0.12) lens(ctx, X, Y, a, L, 1, ramp('physical'), 1, 0, clamp(1 - (k - 0.12) * 2.2), 0.95);
      const ex = X + ca * L, ey = Y + sa * L, cr = clamp((k - 0.15) / 0.35); if (cr > 0) arcBand(ctx, ex, ey, 14, a - 1.2 + Math.PI / 2 * 0, a + 1.2, 7, PAL.moon, 1, 1 - cr, fade, 1);
    } });
    m.later(0.1, () => m.burst({ x: ox + ca * L, y: y + sa * L, n: 10, speed: 70, el: 'dark', shape: 'wisp', life: 0.7, size: 2 }));
  },
  // Silent Kill: no flash, no sound: a hairline appears, holds, then the whole lane is cut; four quiet rings mark pierced foes
  assassin_a34(c) {
    const { m, ox, oy, a, T } = c, L = T(4.2) + 8, y = oy + 2, ca = Math.cos(a), sa = Math.sin(a), P = PAL.powder;
    fx(m, { x: ox, y, dur: 1.0, draw: (ctx, X, Y, k) => {
      const hold = k < 0.14, cut = clamp((k - 0.14) / 0.12), fade = 1 - ease.in(clamp((k - 0.5) / 0.5));
      if (hold) { ctx.globalAlpha = 0.5; for (let d = 6; d < L; d += 4) px(ctx, X + ca * d, Y + sa * d, 1, col(P, 0.5)); ctx.globalAlpha = 1; }
      else { ctx.globalAlpha = fade; pline(ctx, X, Y, X + ca * L * cut, Y + sa * L * cut, 1, '#ffffff'); ctx.globalAlpha = fade * 0.35; pline(ctx, X + 1, Y + 1, X + ca * L * cut + 1, Y + sa * L * cut + 1, 1, col(P, 0.3)); ctx.globalAlpha = 1; }
      for (let i = 1; i <= 4; i++) { const u = i / 4.4, kk = clamp((k - 0.2 - i * 0.04) * 3); if (kk <= 0) continue; ctx.globalAlpha = (1 - kk) * 0.8; const rr = 2 + kk * 6; pring(ctx, X + ca * L * u, Y + sa * L * u, rr, col(P, 0.8), 1.2, 1, rr * 0.7); ctx.globalAlpha = 1; }
    } });
    m.later(0.3, () => { for (let i = 0; i < 5; i++) m.burst({ x: ox + ca * L * (0.2 + 0.2 * i), y: y + sa * L * (0.2 + 0.2 * i), n: 1, speed: 6, up: 14, ramp: P, shape: 'px', life: 1, size: 1, glow: 0 }); });
  },
  // Night Execution: a column of night (starry black band) along the lane, four vertical executioner cuts, crescent moon at the tip
  assassin_u03(c) {
    const { m, ox, oy, a, T } = c, L = T(4.2) + 8, y = oy + 2, ca = Math.cos(a), sa = Math.sin(a), nx = -sa, ny = ca, DK = ramp('dark'), stars = []; for (let i = 0; i < 40; i++) stars.push([c.R() * L, (c.R() - 0.5) * 24, c.R() * 6]);
    fx(m, { x: ox, y, dur: 1.1, draw: (ctx, X, Y, k, t) => {
      const grow = ease.out4(clamp(k * 5)), shrink = 1 - ease.in(clamp((k - 0.45) / 0.45)), hw = 13 * shrink, n = Math.floor(L * grow);
      if (hw > 0.5) for (let d = 0; d < n; d += 1) { const cx = X + ca * d, cy = Y + sa * d, w = Math.round(hw * (d < 8 ? d / 8 : 1)); ctx.globalAlpha = 0.92 * shrink; ctx.fillStyle = col(PAL.ink, 0.12); for (let j = -w; j <= w; j += 1) ctx.fillRect(Math.round(cx + nx * j), Math.round(cy + ny * j), 1, 1); ctx.fillStyle = col(DK, 0.75); ctx.fillRect(Math.round(cx + nx * w), Math.round(cy + ny * w), 1, 1); ctx.fillRect(Math.round(cx - nx * w), Math.round(cy - ny * w), 1, 1); }
      ctx.globalAlpha = shrink; for (const [d, o, p] of stars) { if (d > n) continue; if (Math.sin(t * 9 + p * 3) > -0.2) px(ctx, X + ca * d + nx * o * shrink, Y + sa * d + ny * o * shrink, 1, col(PAL.moon, 0.99)); }
      ctx.globalAlpha = 1; lens(ctx, X, Y, a, L, 1, ramp('physical'), grow, 0, shrink);
      for (let i = 1; i <= 4; i++) { const u = i / 4.2, kk = clamp((k - 0.12 - i * 0.05) * 5); if (kk <= 0) continue; const cx = X + ca * L * u, cy = Y + sa * L * u; lens(ctx, cx + 3, cy - 36, Math.PI / 2 - 0.1, 42 * ease.out4(kk), 2, PAL.moon, 1, 0, (1 - ease.in(clamp((k - 0.5) / 0.4))), 0.8); }
      const mx = X + ca * L, my = Y + sa * L, mk = ease.out(clamp((k - 0.1) / 0.25)), mf = 1 - ease.in(clamp((k - 0.55) / 0.45)); if (mk > 0) { const R = 13 * mk; ctx.globalAlpha = mf; arcBand(ctx, mx, my - 6, R, -Math.PI / 2 - 2.0, -Math.PI / 2 + 2.0, 6, PAL.moon, 1, 0, mf, 1); pring(ctx, mx, my, R * 1.4, col(DK, 0.7), 1.2, 1, R * 0.8); ctx.globalAlpha = 1; }
    } });
    m.later(0.1, () => { m.burst({ x: ox + ca * L, y, n: 16, speed: 90, a, spread: 2.4, el: 'dark', shape: 'star', life: 0.6, size: 2 }); for (let i = 1; i <= 4; i++) m.burst({ x: ox + ca * L * i / 4.2, y: y + sa * L * i / 4.2, n: 3, speed: 50, el: 'dark', shape: 'wisp', life: 0.6, size: 2 }); });
  },

  // ---------------------------------------------------------------- NOVAS
  // Fan of Knives: twelve daggers shot radially, flying out to the true radius and fading
  assassin_a03(c) {
    const { m, ox, oy, T } = c, r = T(c.P.radius ?? 2.9), y = oy + 2;
    fx(m, { x: ox, y, dur: 0.5, draw: (ctx, X, Y, k) => {
      const e = ease.out(clamp(k * 1.5)), fade = 1 - ease.in(clamp((k - 0.5) / 0.5));
      for (let i = 0; i < 12; i++) { const q = i / 12 * TAU + (i % 2) * 0.05, d = 5 + (r - 5) * e * (i % 2 ? 0.88 : 1), x1 = X + Math.cos(q) * d, y1 = Y + Math.sin(q) * d; ctx.globalAlpha = fade * 0.6; pline(ctx, X + Math.cos(q) * Math.max(4, d - 12), Y + Math.sin(q) * Math.max(4, d - 12), x1, y1, 1, col(PAL.steel, 0.4)); ctx.globalAlpha = fade; dagger(ctx, x1, y1, q, i % 2 ? 9 : 11, PAL.steel); }
      ctx.globalAlpha = fade * 0.4; pring(ctx, X, Y, r * e, col(PAL.steel, 0.5), 3, 1, r * e * 0.9, 0, TAU, 2); ctx.globalAlpha = 1;
    } });
    m.later(0.1, () => m.burst({ x: ox, y, n: 8, speed: r * 2, el: 'physical', shape: 'spark', life: 0.25, size: 1 }));
  },
  // Blinding Powder: white powder cloud billowing to the radius with glittering flecks and a white flash
  assassin_a09(c) {
    const { m, K, ox, oy, T } = c, r = T(c.P.radius ?? 3.7), y = oy + 2;
    fx(m, { x: ox, y, dur: 0.22, draw: (ctx, X, Y, k) => { ctx.globalAlpha = (1 - k) * 0.8; pdisc(ctx, X, Y, Math.round(r * 0.5 * ease.out(k)) + 4, '#ffffff', 0.6); ctx.globalAlpha = 1; } });
    m.add(new K.Blast(m, { x: ox, y, ramp: PAL.powder, r: r * 0.95, dur: 1.1, seed: c.seed, lobes: 12, hot: 1 }));
    m.add(new K.Ring(m, { x: ox, y, ramp: PAL.powder, r, n: 1, dur: 0.5, dash: 3 }));
    m.burst({ x: ox, y, n: 22, speed: r * 1.6, ramp: PAL.powder, shape: 'smoke', size: 3, s1: 5, life: 0.9, glow: 0 });
    for (let i = 0; i < 4; i++) m.later(0.05 + i * 0.12, () => m.burst({ x: ox, y, n: 6, speed: r * 0.9, g: 24, ramp: PAL.powder, shape: 'star', life: 0.9, size: 1, rx: r, ry: r * 0.6 }));
  },
  // Dagger Whirl: five daggers spiral around the caster in 1.6 turns, trailing arcs, then flick out
  assassin_a14(c) {
    const { m, ox, oy, T } = c, r = T(c.P.radius ?? 2.9), y = oy + 2;
    fx(m, { x: ox, y, dur: 0.62, draw: (ctx, X, Y, k) => {
      const e = ease.out(clamp(k / 0.8)), spin = e * TAU * 1.6, rad = r * (0.45 + 0.5 * ease.in(clamp(k / 0.9))), fade = 1 - ease.in(clamp((k - 0.7) / 0.3));
      for (let i = 0; i < 5; i++) { const q0 = i / 5 * TAU, q = q0 + spin; arcBand(ctx, X, Y, rad, q - 1.1 * (1 - k * 0.4), q, 6, PAL.steel, 1, 0, fade * 0.95, 0.95); const dx = X + Math.cos(q) * rad, dy = Y + Math.sin(q) * rad * 0.95; ctx.globalAlpha = fade; dagger(ctx, dx, dy, q + Math.PI / 2, 16, PAL.steel); ctx.globalAlpha = 1; }
      ctx.globalAlpha = fade * 0.5; pring(ctx, X, Y, rad, col(PAL.steel, 0.35), 2, 1, rad * 0.95, 0, TAU, 2); ctx.globalAlpha = 1;
    } });
    m.later(0.15, () => m.burst({ x: ox, y, n: 14, speed: r * 1.8, el: 'physical', shape: 'spark', life: 0.25, size: 1 }));
  },
  // Death Lotus: a gigantic blade-lotus blooms three layers of petals to the 6.7 tile radius, then dissolves into falling petals
  assassin_u01(c) {
    const { m, K, ox, oy, T } = c, r = T(6.7), y = oy + 3, BL = ramp('blood');
    fx(m, { x: ox, y, dur: 1.5, draw: (ctx, X, Y, k, t) => {
      const layers = [[8, 1.0, 11, 0.5, 0, PAL.blood], [8, 0.72, 9, -0.5, 0.39, BL], [6, 0.42, 7, 0.4, 0.2, PAL.bone]];
      const fade = 1 - ease.in(clamp((k - 0.55) / 0.45));
      layers.forEach(([n, f, w, bend, ph, rp], li) => { const bloom = ease.out4(clamp((k - li * 0.08) * 3.2)), spin = (ph + t * (li % 2 ? -0.5 : 0.5)) + bloom * 0.6; for (let i = 0; i < n; i++) petal(ctx, X, Y, i / n * TAU + spin, r * f * bloom, w * (0.6 + 0.4 * bloom), bend, rp, fade * (li === 2 ? 0.95 : 0.8)); });
      const fl = clamp(1 - k * 5); if (fl > 0) { ctx.globalAlpha = fl; pdisc(ctx, X, Y, Math.round(18 * (1 - fl) + 6), '#ffffff'); ctx.globalAlpha = 1; }
      ctx.globalAlpha = fade; pdisc(ctx, X, Y, 4, col(PAL.bone, 0.99)); pdisc(ctx, X, Y, 2, '#ffffff'); ctx.globalAlpha = 1;
    } });
    m.add(new K.Ring(m, { x: ox, y, ramp: PAL.blood, r, n: 2, thick: 3, dur: 0.6, flat: 0.9 }));
    for (let i = 0; i < 30; i++) m.later(0.35 + i * 0.025, () => { const q = c.R() * TAU, d = r * (0.2 + 0.75 * Math.sqrt(c.R())); m.emit({ x: ox + Math.cos(q) * d, y: y + Math.sin(q) * d * 0.8 - 14, vx: Math.cos(q) * 10, vy: 8 + c.R() * 14, g: 4, drag: 0.5, life: 0.9 + c.R() * 0.5, s0: 2, s1: 1, ramp: c.R() > 0.4 ? BL : PAL.bone, shape: 'leaf', glow: 0.4, curl: 70, rot: c.R() * TAU, vr: 3, tw: c.R() * 6 }); });
  },
};
