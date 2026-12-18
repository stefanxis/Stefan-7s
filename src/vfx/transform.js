// Sin transformation VFX: one distinct, seeded (no Math.random) composition per sin, coloured from the sin palette.
//   pride: crown of light rising   greed: coin eruption & rain   lust: heart/petal spiral   envy: eyes + mirror shards
//   gluttony: maw that devours inward then bursts   wrath: fire pillar + shock cracks   sloth: slow hourglass rings + drifting motes
import { Fx, TAU, clamp, ease, RAMPS, pline, pdisc, pring } from './engine.js';
import { Flash, Ring, Pillar } from './shapes.js';

const RP = {
  pride: RAMPS.holy, greed: RAMPS.gold, lust: ['#3a0a24', '#a01858', '#ee4a8a', '#ff9ec4', '#ffe6f0'], envy: ['#082a18', '#1a7a3a', '#46cc5a', '#a6f08c', '#eaffd6'],
  gluttony: ['#2a1608', '#6a3a14', '#c27a3a', '#e8b070', '#fff0d0'], wrath: RAMPS.fire, sloth: ['#10204a', '#3a58a8', '#6a8cff', '#a8c0ff', '#eaf0ff'],
};
export const TRANSFORM_SINS = Object.keys(RP);
const rc = (rp, k) => rp[Math.max(0, Math.min(rp.length - 1, Math.floor(k * rp.length)))];

class Draw extends Fx {
  constructor(o, dur, render, init) { super(o, dur); this.render = render; if (init) init(this); }
  draw(ctx, ox, oy) { ctx.save(); this.render(ctx, this.options.x - ox, this.options.y - oy, this); ctx.restore(); ctx.globalAlpha = 1; }
}
const eye = (ctx, x, y, w, open, rp) => { // almond eye: dark lid outline, pale sclera, green iris with pupil + glint (open 0..1)
  const cx = Math.round(x), cy = Math.round(y), H = Math.max(0, open * w * 0.55); if (H < 0.6) { ctx.fillStyle = rc(rp, 0.2); ctx.fillRect(cx - w, cy, w * 2 + 1, 1); return; }
  for (let dx = -w; dx <= w; dx++) { const hh = Math.round(H * Math.sqrt(1 - (dx * dx) / ((w + 0.5) * (w + 0.5)))); if (hh < 0) continue;
    ctx.fillStyle = rc(rp, 0.1); ctx.fillRect(cx + dx, cy - hh - 1, 1, hh * 2 + 3); ctx.fillStyle = rc(rp, 0.97); ctx.fillRect(cx + dx, cy - hh, 1, hh * 2 + 1);
    if (Math.abs(dx) <= 2 && hh >= 1) { const ih = Math.min(hh, 3 - (Math.abs(dx) >> 1)); ctx.fillStyle = rc(rp, 0.55); ctx.fillRect(cx + dx, cy - ih, 1, ih * 2 + 1); } }
  if (H >= 2) { ctx.fillStyle = rc(rp, 0.02); ctx.fillRect(cx, cy - 1, 1, 3); ctx.fillStyle = '#ffffff'; ctx.fillRect(cx - 1, cy - 2, 1, 1); } };
const heart = (ctx, x, y, s, col) => { ctx.fillStyle = col; ctx.fillRect(Math.round(x - s), Math.round(y - s), s, s); ctx.fillRect(Math.round(x + 1), Math.round(y - s), s, s); ctx.fillRect(Math.round(x - s), Math.round(y), s * 2 + 1, s); ctx.fillRect(Math.round(x - s + 1), Math.round(y + s), s * 2 - 1, 1); ctx.fillRect(Math.round(x), Math.round(y + s + 1), 1, 1); };
// pixel-exact spinning gold coin: ellipse rows (half-width = r*|cos|), gradient body, bright rim, dark centre groove / "$" mark, glint
const coin = (ctx, x, y, ph, r, rp) => {
  const cs = Math.cos(ph), w = r * Math.abs(cs), cx = Math.round(x), cy = Math.round(y), face = w >= r * 0.45;
  for (let j = -r; j <= r; j++) {
    const hw = Math.max(0, Math.round(w * Math.sqrt(1 - (j * j) / ((r + 0.5) * (r + 0.5))))), top = j < 0, yy = cy + j, e = Math.abs(j) >= r - 0;
    ctx.fillStyle = rc(rp, top ? 0.95 : 0.2); ctx.fillRect(cx - hw, yy, hw * 2 + 1, 1);                 // rim (lit top, shaded bottom)
    if (hw >= 2 && !e) { ctx.fillStyle = rc(rp, 0.78 - (j + r) / (2 * r) * 0.42); ctx.fillRect(cx - hw + 1, yy, hw * 2 - 1, 1); } // gold gradient body
  }
  if (face && w >= 3) { ctx.fillStyle = rc(rp, 0.08); const m = Math.max(1, Math.round(w * 0.3)); ctx.fillRect(cx, cy - 2, 1, 5); ctx.fillRect(cx - m, cy - 1, m, 1); ctx.fillRect(cx + 1, cy + 1, m, 1); } // "S" mark
  else if (w < 3) { ctx.fillStyle = rc(rp, 0.08); ctx.fillRect(cx, cy - r + 1, 1, r * 2 - 1); }          // edge-on groove
  if (face && cs > 0.55) { ctx.fillStyle = '#ffffff'; ctx.fillRect(cx - Math.round(w * 0.55), cy - r + 1, 1, 1); }                          // glint
};

const BUILD = {
  pride(m, o) { // radiant pillar, a crown of spikes snaps on above the head, light motes fall away
    const { x, y } = o, rp = RP.pride;
    m.add(new Pillar(m, { x, y, ramp: rp, h: 90, w: 16, dur: 0.9 })); m.add(new Ring(m, { x, y: y + 4, ramp: rp, r: 52, flat: 0.5, n: 3, dur: 0.9 }));
    m.add(new Draw({ x, y, layer: 'front' }, 1.6, (ctx, sx, sy, s) => { const t = s.t, k = ease.out(clamp((t - 0.2) / 0.4)), fade = 1 - ease.in(clamp((t - 1.0) / 0.6)); if (k <= 0) return; ctx.globalAlpha = fade;
      const cy = sy - 34 - (1 - k) * 22, n = 7; for (let i = 0; i < n; i++) { const u = (i / (n - 1) - 0.5) * 2, h = 6 + (1 - Math.abs(u)) * 8, cx = sx + u * 14; ctx.fillStyle = rc(rp, 0.7); for (let j = 0; j < h; j++) ctx.fillRect(Math.round(cx), Math.round(cy - j), Math.max(1, 3 - (j >> 2)), 1); ctx.fillStyle = rc(rp, 1); ctx.fillRect(Math.round(cx), Math.round(cy - h), 1, 1); }
      ctx.fillStyle = rc(rp, 0.45); ctx.fillRect(Math.round(sx - 16), Math.round(cy + 1), 33, 3); ctx.fillStyle = rc(rp, 0.9); ctx.fillRect(Math.round(sx - 16), Math.round(cy + 1), 33, 1);
      for (const q of s.mo) { const u = (t * 0.7 + q.p) % 1; ctx.globalAlpha = fade * (1 - u); ctx.fillStyle = rc(rp, 0.9); ctx.fillRect(Math.round(sx + q.x), Math.round(sy - 50 + u * 60), 1, 2); } }, s => { s.mo = []; for (let i = 0; i < 14; i++) s.mo.push({ x: (s.R() - 0.5) * 60, p: s.R() }); }));
    m.burst({ x, y: y - 10, n: 30, speed: 90, ramp: rp, shape: 'star', life: 0.8, glow: 0.5 });
  },
  greed(m, o) { // gold erupts upward as coins that tumble and rain back down, glints on the ground ring
    const { x, y } = o, rp = RP.greed;
    m.add(new Flash(m, { x, y: y - 8, ramp: rp, r: 18, dur: 0.25 })); m.add(new Ring(m, { x, y: y + 4, ramp: rp, r: 46, flat: 0.5, n: 2, dur: 0.7 }));
    m.add(new Draw({ x, y }, 2.1, (ctx, sx, sy, s) => { const gy = 8, T = s.t; for (let i = 0; i < s.coins.length; i++) { const c = s.coins[i], t = T - c.d; if (t <= 0) continue;
        let yy = -8 + c.vy * t + 170 * t * t, rest = false;
        if (yy > gy) { const tl = (-c.vy + Math.sqrt(c.vy * c.vy + 2720)) / 340, v1 = -(c.vy + 340 * tl) * 0.4, tb = -v1 / 170, u = t - tl; // landing, then two damped bounces
          if (u < tb) yy = gy + v1 * u + 170 * u * u; else { const v2 = v1 * 0.45, u2 = u - tb; if (u2 < -v2 / 170) yy = gy + v2 * u2 + 170 * u2 * u2; else { yy = gy; rest = true; } } }
        const fade = clamp((2.1 - T) / 0.5); if (fade <= 0) continue; ctx.globalAlpha = fade; coin(ctx, sx + c.vx * Math.min(t, 1.1), sy + yy, rest ? c.ph : t * c.sp + c.ph, c.r, rp); if (yy > gy - 14) { ctx.globalAlpha = fade * 0.35; ctx.fillStyle = rc(rp, 0.05); ctx.fillRect(Math.round(sx + c.vx * Math.min(t, 1.1)) - c.r, Math.round(sy + gy + c.r + 1), c.r * 2 + 1, 1); } }
      for (let i = 0; i < 10; i++) { const q = s.gl[i], u = ((T * 1.4 + q.p) % 1); if (u > 0.5) continue; const k = Math.sin(u * 2 * Math.PI) ; ctx.globalAlpha = Math.abs(k); const gx = Math.round(sx + q.x), gyy = Math.round(sy + 2 + q.y); ctx.fillStyle = '#fff6c0'; ctx.fillRect(gx, gyy - 2, 1, 5); ctx.fillRect(gx - 2, gyy, 5, 1); } },
      s => { s.coins = []; for (let i = 0; i < 22; i++) s.coins.push({ d: s.R() * 0.6, vx: (s.R() - 0.5) * 150, vy: -(110 + s.R() * 100), ph: s.R() * 6, sp: 12 + s.R() * 8, r: s.R() < 0.35 ? 4 : 5 }); s.gl = []; for (let i = 0; i < 10; i++) s.gl.push({ x: (s.R() - 0.5) * 70, y: -10 + s.R() * 20, p: s.R() }); }));
    m.burst({ x, y: y - 8, n: 24, speed: 110, up: 60, ramp: rp, shape: 'star', life: 0.9, glow: 0.4 });
  },
  lust(m, o) { // twin spirals of hearts and petals wind upward around the body
    const { x, y } = o, rp = RP.lust;
    m.add(new Ring(m, { x, y: y + 4, ramp: rp, r: 40, flat: 0.5, n: 2, dur: 0.8, dash: 3 }));
    m.add(new Draw({ x, y }, 1.7, (ctx, sx, sy, s) => { for (let i = 0; i < 18; i++) for (let w = 0; w < 2; w++) { const t = s.t - i * 0.05; if (t <= 0 || t > 1.1) continue; const u = t / 1.1, a = t * 6 + w * Math.PI, r = 22 * (1 - u * 0.4), xx = sx + Math.cos(a) * r, yy = sy + 2 - u * 52 + Math.sin(a) * r * 0.35; ctx.globalAlpha = Math.sin(u * Math.PI); if (i % 3 === 0) heart(ctx, xx, yy, 2, rc(rp, 0.7)); else { ctx.fillStyle = rc(rp, 0.55 + 0.4 * (i % 2)); ctx.fillRect(Math.round(xx), Math.round(yy), 2, 3); } }
      const k = clamp((s.t - 0.9) / 0.6); if (k > 0 && k < 1) { ctx.globalAlpha = 1 - k; heart(ctx, sx, sy - 18 - k * 14, Math.round(3 + 6 * ease.out(k)), rc(rp, 0.8)); } }));
    m.add(new Flash(m, { x, y: y - 10, ramp: rp, r: 14, dur: 0.3 }));
  },
  envy(m, o) { // eyes blink open in a ring, glassy shards shear off, a pale green echo of the caster peels away
    const { x, y } = o, rp = RP.envy;
    m.add(new Ring(m, { x, y: y + 4, ramp: rp, r: 44, flat: 0.5, n: 2, dur: 0.7 }));
    m.add(new Draw({ x, y }, 1.6, (ctx, sx, sy, s) => { for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.5, r = 28, st = i * 0.07, op = Math.sin(clamp((s.t - st) / 0.9) * Math.PI); if (op > 0.05) { ctx.globalAlpha = 1; eye(ctx, sx + Math.cos(a) * r, sy - 8 + Math.sin(a) * r * 0.5, 6, op, rp); } }
      for (const q of s.sh) { const t = s.t - 0.15; if (t <= 0) continue; ctx.globalAlpha = clamp(1 - t / 1.1); ctx.fillStyle = rc(rp, q.c); const xx = sx + q.vx * t, yy = sy - 10 + q.vy * t + 40 * t * t; for (let j = 0; j < q.l; j++) ctx.fillRect(Math.round(xx + j * q.dx), Math.round(yy + j), 1, 1); }
      const g = clamp((s.t - 0.1) / 0.9); if (g > 0 && g < 1) { ctx.globalAlpha = 0.5 * (1 - g); const gx = sx + 18 * ease.out(g); ctx.fillStyle = rc(rp, 0.6); ctx.fillRect(Math.round(gx - 5), Math.round(sy - 24), 11, 18); ctx.fillStyle = rc(rp, 0.95); ctx.fillRect(Math.round(gx - 3), Math.round(sy - 20), 2, 2); ctx.fillRect(Math.round(gx + 2), Math.round(sy - 20), 2, 2); } },
      s => { s.sh = []; for (let i = 0; i < 16; i++) s.sh.push({ vx: (s.R() - 0.5) * 120, vy: -s.R() * 70, c: 0.5 + s.R() * 0.5, l: 3 + (s.R() * 4 | 0), dx: s.R() < 0.5 ? 1 : -1 }); }));
    m.add(new Flash(m, { x, y: y - 10, ramp: rp, r: 12, dur: 0.25 }));
  },
  gluttony(m, o) { // a toothed maw irises open on the ground, everything is sucked inward, then it bursts
    const { x, y } = o, rp = RP.gluttony;
    m.add(new Draw({ x, y }, 1.8, (ctx, sx, sy, s) => { const t = s.t, open = Math.sin(clamp(t / 1.0) * Math.PI * 0.5), close = clamp((t - 1.0) / 0.25), R = 26 * open * (1 - close * 0.6); ctx.globalAlpha = 1 - ease.in(clamp((t - 1.3) / 0.5));
      if (R > 1) { for (let j = -R; j <= R; j += 2) { const hw = Math.floor(Math.sqrt(R * R - j * j)); ctx.fillStyle = rc(rp, Math.abs(j) < R * 0.5 ? 0.05 : 0.2); ctx.fillRect(Math.round(sx - hw), Math.round(sy + 6 + j * 0.5), hw * 2 + 1, 1); } pring(ctx, sx, sy + 6, R, rc(rp, 0.85), 1.2, 2, R * 0.5); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, tx = sx + Math.cos(a) * R, ty = sy + 6 + Math.sin(a) * R * 0.5; ctx.fillStyle = rc(rp, 1); ctx.fillRect(Math.round(tx), Math.round(ty - 2), 2, 3); } }
      if (t < 1.1) for (let i = 0; i < 22; i++) { const u = ((t * 1.3) + s.dust[i].p) % 1, r = s.dust[i].r * (1 - u), a = s.dust[i].a + u * 2; ctx.globalAlpha = Math.sin(u * Math.PI); ctx.fillStyle = rc(rp, 0.5 + 0.5 * s.dust[i].p); ctx.fillRect(Math.round(sx + Math.cos(a) * r), Math.round(sy + 4 + Math.sin(a) * r * 0.5 - u * 8), 2, 2); } },
      s => { s.dust = []; for (let i = 0; i < 22; i++) s.dust.push({ p: s.R(), r: 30 + s.R() * 40, a: s.R() * TAU }); }));
    m.later?.(1.05, () => { m.add(new Flash(m, { x, y: y - 6, ramp: rp, r: 22, dur: 0.3 })); m.add(new Ring(m, { x, y: y + 4, ramp: rp, r: 60, flat: 0.5, n: 2, dur: 0.5 })); m.burst({ x, y: y - 6, n: 26, speed: 120, up: 30, ramp: rp, shape: 'chunk', size: 2, life: 0.7 }); });
  },
  wrath(m, o) { // erupting flame pillar, jagged ground cracks, triple shockwave
    const { x, y } = o, rp = RP.wrath;
    m.add(new Pillar(m, { x, y, ramp: rp, h: 100, w: 22, dur: 1.0 })); m.add(new Ring(m, { x, y: y + 4, ramp: rp, r: 70, flat: 0.5, n: 3, dur: 0.8, thick: 3 })); m.add(new Flash(m, { x, y: y - 6, ramp: rp, r: 24, dur: 0.3 }));
    m.add(new Draw({ x, y }, 1.4, (ctx, sx, sy, s) => { const k = ease.out(clamp(s.t / 0.35)), fade = 1 - ease.in(clamp((s.t - 0.7) / 0.7)); ctx.globalAlpha = fade; for (const c of s.cr) { let cx = sx, cy = sy + 4, a = c.a; for (let j = 0; j < c.n * k; j++) { const nx = cx + Math.cos(a) * 6, ny = cy + Math.sin(a) * 3; pline(ctx, cx, cy, nx, ny, 1, rc(rp, j % 2 ? 0.45 : 0.9)); cx = nx; cy = ny; a += (j % 2 ? 1 : -1) * c.j; } } },
      s => { s.cr = []; for (let i = 0; i < 8; i++) s.cr.push({ a: i / 8 * TAU + s.R() * 0.3, n: 6 + (s.R() * 6 | 0), j: 0.35 + s.R() * 0.4 }); }));
    m.burst({ x, y: y - 10, n: 36, speed: 130, up: 90, ramp: rp, shape: 'ember', life: 0.9, glow: 0.5 });
  },
  sloth(m, o) { // slow concentric rings contract like a clock, drifting motes sink down, a small hourglass fades in overhead
    const { x, y } = o, rp = RP.sloth;
    m.add(new Ring(m, { x, y: y + 4, ramp: rp, r: 60, flat: 0.5, n: 4, dur: 1.5, dash: 4 }));
    m.add(new Draw({ x, y }, 2.0, (ctx, sx, sy, s) => { const t = s.t, fade = Math.sin(clamp(t / 2.0) * Math.PI); for (let i = 0; i < 20; i++) { const m0 = s.mo[i], u = (t * 0.35 + m0.p) % 1; ctx.globalAlpha = fade * Math.sin(u * Math.PI) * 0.9; ctx.fillStyle = rc(rp, 0.5 + 0.5 * m0.p); ctx.fillRect(Math.round(sx + m0.x + Math.sin(t * 1.5 + m0.p * 6) * 4), Math.round(sy - 46 + u * 52), 2, 2); }
      ctx.globalAlpha = fade; const hy = sy - 44, c1 = rc(rp, 0.9), c2 = rc(rp, 0.45); for (let j = 0; j < 7; j++) { const w = 7 - j; ctx.fillStyle = c1; ctx.fillRect(Math.round(sx - w), Math.round(hy + j), w * 2 + 1, 1); ctx.fillRect(Math.round(sx - w), Math.round(hy + 14 - j), w * 2 + 1, 1); } ctx.fillStyle = c2; ctx.fillRect(Math.round(sx - 8), Math.round(hy - 2), 17, 2); ctx.fillRect(Math.round(sx - 8), Math.round(hy + 15), 17, 2);
      const fall = clamp(t / 1.6); ctx.fillStyle = rc(rp, 1); ctx.fillRect(Math.round(sx), Math.round(hy + 3 + fall * 9), 1, Math.max(1, Math.round(1 + fall * 3))); ctx.fillRect(Math.round(sx - 1), Math.round(hy + 13 - fall * 6), 3, 1); },
      s => { s.mo = []; for (let i = 0; i < 20; i++) s.mo.push({ x: (s.R() - 0.5) * 70, p: s.R() }); }));
    m.add(new Flash(m, { x, y: y - 8, ramp: rp, r: 14, dur: 0.4 }));
  },
};
/** spawn the transformation VFX for `sin` at (o.x, o.y). Unknown sins fall back to the wrath composition. */
export function transformFx(m, o) { (BUILD[o.sin] || BUILD.wrath)(m, o); }
