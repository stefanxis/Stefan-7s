// Close-range and line skills: thrusts, slashes, beams and the movement skills.
import { fx, RP, spr, SKULL, CLAW, HUMAN, TOMB, boneSeg, shard, wisp, arcPt, col, pdisc, pring, pline, px, ease, clamp, grow, TAU } from './lib.js';
import { ramp } from '../../engine.js';

export const cast = {
  // 3-tile bone lance: a barbed bone spear stabs out, leaving a violet death-lane the width of the hitbox
  necromancer_a01(c) {
    const { m, ox, oy, a } = c, L = c.T(c.P.range) + 8, wd = c.T(c.P.width) * 0.5, ca = Math.cos(a), sa = Math.sin(a), nx = -sa, ny = ca, rp = RP.bone, vp = RP.void;
    fx(m, { x: ox, y: oy, dur: 0.45, layer: 'front', el: 'dark', fn(ctx, ox2, oy2, f) { const k = f.k, x = ox - ox2, y = oy - oy2, ext = ease.out4(clamp(k / 0.22)), ret = ease.in(grow(k, 0.55, 1)), tip = L * ext, tail = L * 0.1 + ret * L * 0.9, fade = 1 - grow(k, 0.5, 1);
      ctx.globalAlpha = 0.45 * fade; for (let j = -wd; j <= wd; j += 1) { const u = 1 - Math.abs(j) / wd; ctx.fillStyle = vp[2 + (u > 0.6 ? 1 : 0)]; if (Math.round(j) % 2 === 0 || u > 0.7) ctx.fillRect(Math.round(x + nx * j + ca * tail), Math.round(y + ny * j + sa * tail), Math.max(1, Math.round(Math.abs(ca) * (tip - tail))), Math.max(1, Math.round(Math.abs(sa) * (tip - tail)))); } ctx.globalAlpha = 1;
      if (tip - tail > 2) { pline(ctx, x + ca * tail, y + sa * tail, x + ca * (tip - 8), y + sa * (tip - 8), 4, rp[1]); pline(ctx, x + ca * tail, y + sa * tail, x + ca * (tip - 8), y + sa * (tip - 8), 2, rp[3]);
        for (let q = 1; q <= 3; q++) { const d = tail + (tip - tail) * q / 4; pdisc(ctx, x + ca * d, y + sa * d, 2, rp[2]); px(ctx, x + ca * d - 1, y + sa * d - 1, 1, rp[4]); }
        for (let q = 0; q < 8; q++) { const u = q / 7, w = 4 * (1 - u * u); ctx.fillStyle = u < 0.5 ? rp[3] : rp[2]; for (let j = -w; j <= w; j++) ctx.fillRect(Math.round(x + ca * (tip - 8 + q) + nx * j), Math.round(y + sa * (tip - 8 + q) + ny * j), 1, 1); }
        px(ctx, x + ca * tip, y + sa * tip, 1, rp[4]);
        if (k > 0.15) for (let q = 0; q < 2; q++) { const d = L * (0.55 + q * 0.4), rr = 4 + 8 * (k - 0.15); ctx.globalAlpha = 0.6 * (1 - k); pring(ctx, x + ca * d, y + sa * d, rr, vp[4], 1.3, 1, rr * 1.3); ctx.globalAlpha = 1; } } } });
    m.burst({ x: ox + ca * 10, y: oy + sa * 10, n: 8, a, spread: 0.5, speed: 90, ramp: vp, shape: 'wisp', size: 1.5, life: 0.4 });
    m.later(0.05, () => m.burst({ x: ox + ca * L, y: oy + sa * L, n: 6, a, spread: 1.6, speed: 60, ramp: rp, shape: 'spark', life: 0.3 }));
  },
  // marrow spike: a staggered row of serrated spikes tears up from the ground, red marrow glinting, blood spraying (bleed)
  necromancer_a28(c) {
    const { m, ox, oy, a } = c, L = c.T(c.P.range) + 8, ca = Math.cos(a), sa = Math.sin(a), gy = oy + 6, N = 4, rp = RP.bone;
    const pts = Array.from({ length: N }, (_, i) => { const d = 14 + i * (L - 14) / (N - 1); return { d, x: ox + ca * d, y: gy + sa * d, h: 15 + i * 4, w: 4 + i * 0.5, t0: i * 0.06 }; });
    fx(m, { x: ox, y: oy, dur: 1.0, layer: 'back', el: 'blood', fn(ctx, ox2, oy2, f) { const a2 = 1 - grow(f.k, 0.5, 1); ctx.globalAlpha = 0.7 * a2; for (const q of pts) { const u = clamp((f.t - q.t0) / 0.1); pdisc(ctx, q.x - ox2, q.y - oy2, Math.round(7 * u), RP.blood[1], 0.7); pline(ctx, q.x - ox2 - 5, q.y - oy2, q.x - ox2 + 5, q.y - oy2 + 1, 1, '#0a0206'); } ctx.globalAlpha = 1; } });
    fx(m, { x: ox, y: oy, dur: 1.0, layer: 'front', el: 'blood', fn(ctx, ox2, oy2, f) { for (const q of pts) { const u = clamp((f.t - q.t0) / 0.1), down = grow(f.t, 0.4 + q.t0, 0.8 + q.t0), h = Math.round(q.h * ease.out4(u) * (1 - ease.in(down))); if (h < 1) continue; const x = q.x - ox2, y = q.y - oy2;
      for (let j = 0; j < h; j++) { const t = j / q.h, w = Math.round(q.w * (1 - t)); ctx.fillStyle = rp[1]; ctx.fillRect(Math.round(x - w - 1 + (j % 5 === 2 ? -1 : 0)), Math.round(y - j), w * 2 + 3 + (j % 5 === 2 ? 2 : 0), 1); ctx.fillStyle = j % 5 === 2 ? rp[2] : rp[3]; ctx.fillRect(Math.round(x - w), Math.round(y - j), w * 2 + 1, 1); if (w >= 1) { ctx.fillStyle = RP.blood[3]; ctx.fillRect(Math.round(x), Math.round(y - j), 1, 1); if (w >= 3) ctx.fillRect(Math.round(x - 1), Math.round(y - j), 3, 1); } }
      px(ctx, x, y - h, 1, '#fff'); } } });
    pts.forEach((q, i) => m.later(q.t0 + 0.04, () => { m.burst({ x: q.x, y: q.y - q.h, n: 6, a: -Math.PI / 2, spread: 1.6, speed: 70, g: 220, ramp: RP.blood, shape: 'px', size: 1.5, life: 0.6, glow: 0.2 }); m.burst({ x: q.x, y: q.y, n: 3, speed: 40, up: 30, el: 'earth', shape: 'chunk', size: 1, life: 0.4 }); }));
    m.later(0.45, () => m.burst({ x: ox + ca * L * 0.6, y: gy - 6, n: 8, speed: 6, up: 5, g: 120, ramp: RP.blood, shape: 'px', size: 1, life: 0.8, rx: L * 0.8, glow: 0 }));
  },
  // spectral scythe: a ghostly reaper's scythe whips through the arc and back (two hits), pale soul-light trails
  necromancer_a19(c) {
    const { m, ox, oy, a } = c, R = c.T(c.P.range) + 6, arc = c.P.arc * Math.PI / 180, rp = RP.ghost, vp = RP.void, ca0 = a;
    const sweep = (t0, dir) => fx(m, { x: ox, y: oy, dur: 0.5, layer: 'front', el: 'dark', tick(f) { const s = clamp((f.t - t0) / 0.14); if (s > 0 && s < 1 && f.R() < 0.7) { const th = ca0 + dir * (s - 0.5) * arc; m.burst({ x: ox + Math.cos(th) * R, y: oy + Math.sin(th) * R, n: 1, a: th + dir * 1.57, spread: 1, speed: 30, ramp: rp, shape: 'wisp', size: 1.5, life: 0.45 }); } },
      fn(ctx, ox2, oy2, f) { const s = clamp((f.t - t0) / 0.14), x = ox - ox2, y = oy - oy2, out = 1 - grow(f.t, t0 + 0.14, t0 + 0.34); if (f.t < t0 || out <= 0) return; const hs = ease.out(s);
        for (let i = 0; i <= 28; i++) { const u = i / 28 * hs, back = hs - u; if (back > 0.8) continue; const th = ca0 + dir * (u - 0.5) * arc, w = Math.max(1, Math.round(9 * (1 - back / 0.8) * out)); ctx.globalAlpha = (1 - back / 0.8) * out * 0.85; for (let j = 0; j < w; j++) { ctx.fillStyle = col(j > w - 2 ? rp : vp, 0.3 + (1 - back) * 0.6); ctx.fillRect(Math.round(x + Math.cos(th) * (R * 0.8 + j + u * 3)), Math.round(y + Math.sin(th) * (R * 0.8 + j + u * 3)), 1, 1); } } ctx.globalAlpha = out;
        const th = ca0 + dir * (hs - 0.5) * arc, c1 = Math.cos(th), s1 = Math.sin(th), hx = x + c1 * R * 0.45, hy = y + s1 * R * 0.45, sx = x + c1 * R * 0.78, sy = y + s1 * R * 0.78;
        pline(ctx, hx, hy, sx, sy, 2, vp[2]); pline(ctx, hx, hy, sx, sy, 1, rp[3]);
        let bx = sx, by = sy; for (let i = 1; i <= 10; i++) { const u = i / 10, ang = th + dir * u * 0.55, rr = R * (0.78 + 0.26 * Math.sin(u * 2.2)), nx = x + Math.cos(ang) * rr, ny = y + Math.sin(ang) * rr; pline(ctx, bx, by, nx, ny, Math.max(1, Math.round(7 * (1 - u))), rp[2]); pline(ctx, bx, by, nx, ny, 1, '#fff'); bx = nx; by = ny; } ctx.globalAlpha = 1; } });
    sweep(0, 1); sweep(0.12, -1);
  },
  // rot touch: three clawing swipes of a festering hand; each leaves three green gashes and dripping spores
  necromancer_a31(c) {
    const { m, ox, oy, a } = c, R = c.T(c.P.range) + 6, arc = c.P.arc * Math.PI / 180, rp = RP.rot, cs = Math.cos(a) >= 0 ? 1 : -1, offs = [-0.55, 0.5, -0.05], tilt = [0.5, -0.5, 0.15];
    offs.forEach((off, h) => { const t0 = h * 0.12;
      fx(m, { x: ox, y: oy, dur: 0.6 + t0, layer: 'front', el: 'poison', fn(ctx, ox2, oy2, f) { const s = clamp((f.t - t0) / 0.14), fa = 1 - grow(f.t, t0 + 0.12, t0 + 0.5); if (s <= 0 || fa <= 0) return; const x = ox - ox2, y = oy - oy2, th = a + off * arc * 0.5;
        for (let q = -1; q <= 1; q++) { const ang0 = th + tilt[h] * 0.0 + q * 0.14; const N = 14; for (let i = 0; i < N * ease.out(s); i++) { const u = i / N, rr = R * (0.45 + u * 0.55), an = ang0 + (u - 0.5) * (h === 1 ? -1 : 1) * 0.7 + tilt[h] * (u - 0.5), w = Math.max(1, Math.round(3 * Math.sin(u * 3.0) * fa)); ctx.globalAlpha = fa; ctx.fillStyle = rp[u > 0.8 ? 4 : 3]; ctx.fillRect(Math.round(x + Math.cos(an) * rr), Math.round(y + Math.sin(an) * rr), w, w); ctx.fillStyle = rp[1]; ctx.fillRect(Math.round(x + Math.cos(an) * rr + 1), Math.round(y + Math.sin(an) * rr + 1), 1, 1); } }
        const hs = ease.out(grow(f.t, t0, t0 + 0.05)) * (1 - grow(f.t, t0 + 0.08, t0 + 0.2)); if (hs > 0) spr(ctx, CLAW, x + Math.cos(th) * R * 0.45 + cs * 1, y + Math.sin(th) * R * 0.45 + 6, 2, rp, '#000', hs, 1, cs); ctx.globalAlpha = 1; } });
      m.later(t0 + 0.06, () => { const th = a + off * arc * 0.5; m.burst({ x: ox + Math.cos(th) * R * 0.8, y: oy + Math.sin(th) * R * 0.8, n: 5, a: th, spread: 1.3, speed: 36, g: 80, ramp: rp, shape: 'bubble', size: 1.2, life: 0.7, glow: 0.2 }); });
    });
  },
  // siphon beam: a thin soul stream whose beads and tiny souls flow back INTO the caster; swirling soul-well at the far tip
  necromancer_a09(c) {
    const { m, ox, oy, a } = c, L = c.T(c.P.len), dur = c.P.dur, ca = Math.cos(a), sa = Math.sin(a), nx = -sa, ny = ca, rp = RP.soul;
    fx(m, { x: ox, y: oy, dur: dur + 0.2, layer: 'front', el: 'dark', fn(ctx, ox2, oy2, f) { const t = f.t, x = ox - ox2, y = oy - oy2, gr = ease.out4(clamp(t / 0.12)), fade = 1 - grow(t, dur, dur + 0.2), n = Math.round(L * gr), ex = x + ca * n, ey = y + sa * n; ctx.globalAlpha = fade;
      for (let s = 0; s < 2; s++) for (let i = 0; i < n; i += 1) { const ph = i * 0.17 + t * 14 + s * Math.PI, off = Math.sin(ph) * 3 * Math.min(1, i / 14), dep = Math.cos(ph); px(ctx, x + ca * i + nx * off, y + sa * i + ny * off, dep > 0 ? 2 : 1, rp[dep > 0 ? 3 : 1]); }
      pline(ctx, x, y, ex, ey, 1, rp[2]); ctx.globalAlpha = fade * 0.35; for (let i = -3; i <= 3; i++) pline(ctx, x + nx * i, y + ny * i, ex + nx * i, ey + ny * i, 1, rp[1]); ctx.globalAlpha = fade;
      for (let b = 0; b < 7; b++) { const u = 1 - ((t * 1.6 + b / 7) % 1), d = u * n; wisp(ctx, x + ca * d, y + sa * d, a + Math.PI * 0 + 0, rp, 2, 5); }
      const pr = 5 + Math.sin(t * 20); pdisc(ctx, x, y, Math.round(pr), rp[2], 0.5); pdisc(ctx, x, y, 2, rp[4]);
      for (let q = 0; q < 10; q++) { const an = t * 5 + q / 10 * TAU, rr = 11 - (t * 7 + q) % 3 * 1.5; px(ctx, ex + Math.cos(an) * rr, ey + Math.sin(an) * rr * 0.6, 2, rp[q % 2 ? 4 : 2]); } pring(ctx, ex, ey, 12, rp[3], 1.4, 1, 8, t * 3, t * 3 + 4.2); ctx.globalAlpha = 1; } });
  },
  // necrotic beam: thick pulsing ray of rot; a black cracked core, green decay at the edge, flecks of dead matter peeling off
  necromancer_a33(c) {
    const { m, ox, oy, a } = c, L = c.T(c.P.len), dur = c.P.dur, ca = Math.cos(a), sa = Math.sin(a), nx = -sa, ny = ca, vp = RP.void, rt = RP.rot;
    fx(m, { x: ox, y: oy, dur: dur + 0.25, layer: 'front', el: 'dark', tick(f) { if (f.t < dur && f.R() < 0.9) { const d = f.R() * L, side = f.R() < 0.5 ? -1 : 1; m.emit({ x: ox + ca * d + nx * side * 7, y: oy + sa * d + ny * side * 7, vx: nx * side * 14, vy: ny * side * 14 + 8, g: 60, life: 0.7, s0: 2, s1: 0, ramp: rt, shape: 'chunk', glow: 0.1, drag: 0.5 }); } },
      fn(ctx, ox2, oy2, f) { const t = f.t, x = ox - ox2, y = oy - oy2, gr = ease.out4(clamp(t / 0.1)), fade = 1 - grow(t, dur, dur + 0.25), n = Math.round(L * gr), W = (7 + Math.sin(t * 38) * 1.4) * fade * (t < 0.1 ? 0.6 + t * 4 : 1);
        for (let i = 0; i < n; i++) { const wob = Math.sin(i * 0.31 - t * 26) * 1.2, w = Math.max(1, W * (i < 8 ? i / 8 : 1) * (0.88 + 0.12 * Math.sin(i * 0.5 + t * 30))), cx = x + ca * i + nx * wob, cy = y + sa * i + ny * wob; ctx.globalAlpha = 0.65 * fade; ctx.fillStyle = rt[1]; ctx.fillRect(Math.round(cx - Math.abs(nx) * w - (sa === 0 ? 0 : 0)), Math.round(cy - Math.abs(ny) * w), Math.max(1, Math.round(Math.abs(nx) * w * 2 + 1)), Math.max(1, Math.round(Math.abs(ny) * w * 2 + 1))); ctx.globalAlpha = fade; const w2 = w * 0.7; ctx.fillStyle = (i % 9 < 2) ? rt[3] : vp[2]; ctx.fillRect(Math.round(cx - Math.abs(nx) * w2), Math.round(cy - Math.abs(ny) * w2), Math.max(1, Math.round(Math.abs(nx) * w2 * 2 + 1)), Math.max(1, Math.round(Math.abs(ny) * w2 * 2 + 1))); const w3 = w * 0.38; ctx.fillStyle = vp[0]; ctx.fillRect(Math.round(cx - Math.abs(nx) * w3), Math.round(cy - Math.abs(ny) * w3), Math.max(1, Math.round(Math.abs(nx) * w3 * 2 + 1)), Math.max(1, Math.round(Math.abs(ny) * w3 * 2 + 1))); }
        ctx.globalAlpha = fade; for (let q = 0; q < 6; q++) { const d = ((q * 29 + Math.floor(t * 10) * 17) % Math.max(1, n)), side = (q % 2 ? 1 : -1) * W * 0.5; pline(ctx, x + ca * d + nx * side, y + sa * d + ny * side, x + ca * (d + 8) - nx * side, y + sa * (d + 8) - ny * side, 1, RP.bone[3]); }
        ctx.globalAlpha = fade; spr(ctx, SKULL, x + ca * 6, y + sa * 6 + 6, 1, RP.bone, rt[4], fade, 1); pdisc(ctx, x + ca * n, y + sa * n, Math.round(W * 0.9), rt[2], 0.5); pdisc(ctx, x + ca * n, y + sa * n, 2, vp[0]); ctx.globalAlpha = 1; } });
    m.later(0.1, () => m.burst({ x: ox + ca * L, y: oy + sa * L, n: 10, a: a + Math.PI, spread: 2.4, speed: 60, ramp: rt, shape: 'chunk', size: 1.5, life: 0.5 }));
  },
  // bone dash: a rattling skeleton afterimage chain; bones drop along the path and clatter on the ground
  necromancer_m01(c) {
    const { m, ox, oy, a, R } = c, L = c.T(c.P.dist), ca = Math.cos(a), sa = Math.sin(a), bones = Array.from({ length: 9 }, (_, i) => ({ d: (i + 0.5) / 9 * L, ang: R() * TAU, t0: i / 9 * 0.16, dy: (R() - 0.5) * 8 })), rp = RP.bone;
    fx(m, { x: ox, y: oy, dur: 0.8, layer: 'front', el: 'dark', fn(ctx, ox2, oy2, f) { const t = f.t, x = ox - ox2, y = oy - oy2; for (let g = 0; g < 4; g++) { const d = g * L / 4 * 0.95, t0 = g * 0.04, al = Math.max(0, 0.75 - (t - t0) * 1.8) * (t > t0 ? 1 : 0); if (al > 0) spr(ctx, HUMAN, x + ca * d, y + sa * d + 6, 2, rp, RP.soul[3], al * 0.7, 1, ca >= 0 ? 1 : -1); }
      for (const b of bones) { const u = clamp((t - b.t0) / 0.3); if (u <= 0) continue; const bx = x + ca * b.d, by = y + 6 + sa * b.d + b.dy * 0.2 - Math.sin(u * Math.PI) * 10 + (u > 0.9 ? 0 : 0), an = b.ang + u * 6, fade = 1 - grow(t, 0.4, 0.8); ctx.globalAlpha = fade; boneSeg(ctx, bx - Math.cos(an) * 3, by - Math.sin(an) * 3, bx + Math.cos(an) * 3, by + Math.sin(an) * 3, rp, 1); ctx.globalAlpha = 1; }
      ctx.globalAlpha = Math.max(0, 0.7 - t * 3); pline(ctx, x, y + 4, x + ca * L, y + 4 + sa * L, 3, RP.void[2]); ctx.globalAlpha = 1; } });
    m.later(0.17, () => { m.burst({ x: ox + ca * L, y: oy + 6 + sa * L, n: 10, a, spread: 2.6, speed: 60, ramp: rp, shape: 'chunk', size: 1.2, life: 0.45, g: 160, up: 40 }); });
  },
  // spectral step: a wavering pale ghost stays behind and dissolves; a thin wavy ectoplasm ribbon links start and arrival
  necromancer_m03(c) {
    const { m, ox, oy, a } = c, L = c.T(c.P.dist), ca = Math.cos(a), sa = Math.sin(a), nx = -sa, ny = ca, rp = RP.ghost, fl = ca >= 0 ? 1 : -1;
    fx(m, { x: ox, y: oy, dur: 0.9, layer: 'front', el: 'ice', fn(ctx, ox2, oy2, f) { const t = f.t, x = ox - ox2, y = oy - oy2, al = Math.max(0, 0.8 - t * 1.0), flick = (Math.floor(t * 24) % 3) ? 1 : 0.5;
      spr(ctx, HUMAN, x + Math.sin(t * 30) * 1, y + 6 - t * 10, 2, rp, '#fff', al * flick, 1 - t * 0.4, fl);
      ctx.globalAlpha = Math.max(0, 0.9 - t * 1.6); for (let i = 0; i < L; i++) { const off = Math.sin(i * 0.22 - t * 25) * 3 * Math.sin(i / L * Math.PI); px(ctx, x + ca * i + nx * off, y + 4 + sa * i + ny * off, 1 + (i % 7 === 0 ? 1 : 0), rp[(i % 3) + 1]); } ctx.globalAlpha = 1;
      const e = grow(t, 0.12, 0.4); if (e > 0 && e < 1) { ctx.globalAlpha = 1 - e; pring(ctx, x + ca * L, y + 6 + sa * L, 6 + 14 * e, rp[3], 1.3, 1, (6 + 14 * e) * 0.5); pring(ctx, x + ca * L, y + 6 + sa * L, 3 + 9 * e, rp[4], 1.3, 1, (3 + 9 * e) * 0.5); ctx.globalAlpha = 1; } } });
    m.burst({ x: ox, y: oy, n: 6, speed: 20, up: 40, ramp: rp, shape: 'wisp', size: 1.5, life: 0.8, rx: 8 });
    m.later(0.14, () => m.burst({ x: ox + ca * L, y: oy + sa * L, n: 8, speed: 24, up: 50, ramp: rp, shape: 'wisp', size: 1.5, life: 0.8, rx: 8 }));
  },
  // grave burst: grave mounds heave up along the dash path (dirt + bone spikes), a tombstone pops at the landing point
  necromancer_m04(c) {
    const { m, ox, oy, a, R } = c, L = c.T(c.P.dist), ca = Math.cos(a), sa = Math.sin(a), gy = oy + 6, N = 4, ep = ramp('earth');
    fx(m, { x: ox, y: oy, dur: 0.95, layer: 'front', el: 'earth', fn(ctx, ox2, oy2, f) { const t = f.t;
      for (let i = 0; i < N; i++) { const d = (i + 0.5) / N * L * 0.88, t0 = (i + 0.5) / N * 0.14, u = clamp((t - t0) / 0.14), dn = grow(t, 0.45 + t0, 0.85 + t0), s = Math.sin(u * Math.PI * 0.5) * (1 - dn), x = ox + ca * d - ox2, y = gy + sa * d - oy2; if (s <= 0.02) continue;
        for (let j = 0; j < 8; j++) { const hw = Math.round(9 * Math.sqrt(Math.max(0, 1 - (j / 8) ** 2)) * s); ctx.fillStyle = j < 3 ? ep[3] : ep[2]; ctx.fillRect(x - hw, y - j * s, hw * 2, 1); } ctx.fillStyle = ep[1]; ctx.fillRect(x - 9 * s, y, 18 * s, 1);
        for (const sx of [-3, 3]) { const h = Math.round(9 * s); for (let j = 0; j < h; j++) { ctx.fillStyle = RP.bone[3]; ctx.fillRect(x + sx - Math.max(0, 1 - j / 4), y - 5 * s - j, Math.max(1, 2 - Math.floor(j / 4)), 1); } } }
      const ex = ox + ca * L - ox2, ey = gy + sa * L - oy2, te = grow(t, 0.12, 0.3) * (1 - grow(t, 0.7, 0.95)); if (te > 0) { spr(ctx, TOMB, ex, ey + 1, 2, ep, '#000', 1, ease.out(te)); ctx.globalAlpha = te; pring(ctx, ex, ey, 18 * ease.out(grow(t, 0.12, 0.4)), ep[3], 1.3, 2, 8 * ease.out(grow(t, 0.12, 0.4))); ctx.globalAlpha = 1; } } });
    for (let i = 0; i < N; i++) m.later((i + 0.5) / N * 0.14, () => m.burst({ x: ox + ca * (i + 0.5) / N * L * 0.88, y: gy + sa * (i + 0.5) / N * L * 0.88, n: 5, speed: 60, a: -Math.PI / 2, spread: 2, up: 50, el: 'earth', shape: 'chunk', size: 1.5, life: 0.5 }));
    m.later(0.16, () => m.burst({ x: ox + ca * L, y: gy + sa * L, n: 14, speed: 90, a: -Math.PI / 2, spread: 3.4, up: 70, el: 'earth', shape: 'chunk', size: 2, life: 0.6 }));
  },
  // soul leap: the soul is ripped out of the body and arcs high as a green comet, leaving a beaded loop; it re-enters on landing
  necromancer_m05(c) {
    const { m, ox, oy, a } = c, L = c.T(c.P.dist), ca = Math.cos(a), sa = Math.sin(a), x1 = ox + ca * L, y1 = oy + sa * L, hgt = 34, rp = RP.soul, fl = ca >= 0 ? 1 : -1;
    const at = (u) => [ox + ca * L * u, oy + 6 + sa * L * u - Math.sin(u * Math.PI) * hgt];
    fx(m, { x: ox, y: oy, dur: 1.0, layer: 'front', el: 'dark', fn(ctx, ox2, oy2, f) { const t = f.t, hd = ease.out(clamp(t / 0.22)), fade = 1 - grow(t, 0.3, 0.9);
      ctx.globalAlpha = 0.35 * fade; for (let i = 0; i < 20; i++) { const [sx, sy] = at(i / 19 * hd); px(ctx, sx - ox2 + 1, sy + hgt * 0.0 + 6 - oy2 + (Math.sin((i / 19 * hd) * Math.PI) * hgt) * 0.0, 1, '#000'); } ctx.globalAlpha = 1;
      for (let i = 0; i < 28; i++) { const u = i / 27 * hd; if (hd - u > 0.65) continue; const [sx, sy] = at(u), fa = (1 - (hd - u) / 0.65) * fade, w = 1 + (1 - (hd - u)) * 2; ctx.globalAlpha = fa; pdisc(ctx, sx - ox2, sy - oy2, Math.round(w), rp[1 + (i % 3 === 0 ? 2 : 1)]); } ctx.globalAlpha = fade;
      const [hx, hy] = at(hd); wisp(ctx, hx - ox2, hy - oy2, Math.atan2(-sa * 0.3, -ca), rp, 3, 9); pdisc(ctx, hx - ox2, hy - oy2, 2, rp[4]);
      spr(ctx, HUMAN, ox - ox2, oy + 6 - oy2, 2, ramp('dark'), '#fff', Math.max(0, 0.6 - t * 2.5), 1, fl);
      const lp = grow(t, 0.2, 0.4); if (lp > 0) { ctx.globalAlpha = (1 - lp) * 0.9; const lx = x1 - ox2, ly = y1 + 6 - oy2; pring(ctx, lx, ly, 6 + 20 * lp, rp[3], 1.3, 2, (6 + 20 * lp) * 0.5); pring(ctx, lx, ly, 3 + 10 * lp, rp[4], 1.3, 1, (3 + 10 * lp) * 0.5); ctx.fillStyle = rp[2]; ctx.globalAlpha = (1 - lp) * 0.6; ctx.fillRect(Math.round(lx - 1), Math.round(ly - 26 * (1 - lp * 0.3)), 3, Math.round(26 * (1 - lp * 0.3))); } ctx.globalAlpha = 1; } });
    m.burst({ x: ox, y: oy, n: 10, speed: 26, up: 70, ramp: rp, shape: 'wisp', size: 1.5, life: 0.7, rx: 8 });
    m.later(0.2, () => m.burst({ x: x1, y: y1, n: 12, speed: 70, a: -Math.PI / 2, spread: 3, ramp: rp, shape: 'star', size: 1.5, life: 0.6 }));
  },
};
