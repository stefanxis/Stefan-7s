// Self-centred novas and life-drain skills.
import { fx, RP, spr, SKULL, GHOST, boneSeg, shard, wisp, arcPt, col, pdisc, pring, pline, px, ease, clamp, grow, TAU } from './lib.js';
import { ramp } from '../../engine.js';

const foes = (c, R) => c.g.monstersIn(c.p.x, c.p.y, R).slice(0, 8).map(m => ({ x: m.x, y: m.y - 6 }));
const chev = (ctx, x, y, s, col_) => { ctx.fillStyle = col_; for (let i = 0; i < s; i++) { ctx.fillRect(Math.round(x - s + i), Math.round(y + i - s), 1, 1); ctx.fillRect(Math.round(x + s - i), Math.round(y + i - s), 1, 1); } };

export const cast = {
  // curse of weakness: a rune-ringed curse circle; heavy chevrons rain down and sink into the ground (sapping/slowing)
  necromancer_a10(c) {
    const { m, R: rn } = c, cx = c.p.x, cy = c.p.y, R = c.T(c.P.radius), vp = RP.void, ch = Array.from({ length: 14 }, () => ({ a: rn() * TAU, d: Math.sqrt(rn()) * 0.9, t0: rn() * 0.4 }));
    fx(m, { x: cx, y: cy, dur: 1.2, layer: 'back', el: 'dark', fn(ctx, ox, oy, f) { const t = f.t, x = cx - ox, y = cy - oy, e = ease.out4(clamp(t / 0.35)), fade = 1 - grow(t, 0.6, 1.2); ctx.globalAlpha = 0.45 * fade; pdisc(ctx, x, y, Math.round(R * e), vp[1], 0.6); ctx.globalAlpha = fade; pring(ctx, x, y, R * e, vp[3], 1.2, 2, R * e * 0.55); pring(ctx, x, y, R * e * 0.86, vp[2], 1.4, 1, R * e * 0.47, 0, TAU, 2);
      for (let i = 0; i < 8; i++) { const an = i / 8 * TAU + t * 0.9, rx = x + Math.cos(an) * R * e * 0.93, ry = y + Math.sin(an) * R * e * 0.5; ctx.fillStyle = vp[4]; ctx.fillRect(Math.round(rx) - 1, Math.round(ry) - 2, 3, 1); ctx.fillRect(Math.round(rx), Math.round(ry) - 2, 1, 5); ctx.fillRect(Math.round(rx) - 1, Math.round(ry) + 2, 3, 1); } ctx.globalAlpha = 1; } });
    fx(m, { x: cx, y: cy, dur: 1.2, layer: 'front', el: 'dark', fn(ctx, ox, oy, f) { for (const q of ch) { const u = clamp((f.t - q.t0 - 0.15) / 0.55); if (u <= 0 || u >= 1) continue; const x = cx + Math.cos(q.a) * R * q.d - ox, y = cy + Math.sin(q.a) * R * q.d * 0.55 - oy - 22 * (1 - ease.in(u)); ctx.globalAlpha = Math.min(1, u * 4) * (1 - grow(u, 0.8, 1)); chev(ctx, x, y, 3, vp[4]); chev(ctx, x, y + 3, 3, vp[3]); ctx.globalAlpha = 1; } } });
    m.burst({ x: cx, y: cy, n: 10, speed: R * 1.2, spread: null, ramp: vp, shape: 'smoke', size: 2, s1: 4, life: 0.6, glow: 0 });
  },
  // fear wail: a banshee mouth shrieks out wobbling sound rings; little ghosts flee outward
  necromancer_a17(c) {
    const { m } = c, cx = c.p.x, cy = c.p.y, R = c.T(c.P.radius), rp = RP.ghost;
    fx(m, { x: cx, y: cy, dur: 0.8, layer: 'front', el: 'dark', fn(ctx, ox, oy, f) { const t = f.t, x = cx - ox, y = cy - oy - 8;
      const mo = Math.sin(clamp(t / 0.45) * Math.PI); if (mo > 0) { ctx.globalAlpha = mo; pdisc(ctx, x, y - 12, Math.round(2 + 5 * mo), '#050208'); pring(ctx, x, y - 12, 3 + 5 * mo, rp[3], 1.2, 1, 3 + 6 * mo); px(ctx, x - 6, y - 21, 2, rp[4]); px(ctx, x + 4, y - 21, 2, rp[4]); ctx.globalAlpha = 1; }
      for (let i = 0; i < 3; i++) { const u = clamp((t - i * 0.09) / 0.5); if (u <= 0 || u >= 1) continue; const r = R * ease.out(u); ctx.globalAlpha = (1 - u) * 0.9; ctx.fillStyle = rp[2 + (i === 0 ? 1 : 0)]; for (let q = 0; q < 90; q++) { const an = q / 90 * TAU, rr = r + Math.sin(an * 9 + t * 30) * 2.2; ctx.fillRect(Math.round(x + Math.cos(an) * rr), Math.round(y + 8 + Math.sin(an) * rr * 0.6), 1, 1); } } ctx.globalAlpha = 1;
      for (let i = 0; i < 7; i++) { const u = clamp((t - 0.1) / 0.6), an = i / 7 * TAU + 0.3, rr = 8 + R * 0.95 * ease.out(u); spr(ctx, GHOST, x + Math.cos(an) * rr, y + 8 + Math.sin(an) * rr * 0.6, 2, rp, '#000', (1 - u) * 0.95, 1, Math.cos(an) > 0 ? 1 : -1); } } });
  },
  // bone storm: a spiralling vortex of bone shards whirls out to the full radius
  necromancer_a21(c) {
    const { m, R: rn } = c, cx = c.p.x, cy = c.p.y, R = c.T(c.P.radius), rp = RP.bone, sh = Array.from({ length: 18 }, (_, i) => ({ ph: i / 18 * TAU, lane: 0.35 + rn() * 0.65, ang: rn() * TAU, w: 6 + rn() * 3 }));
    fx(m, { x: cx, y: cy, dur: 0.85, layer: 'front', el: 'dark', fn(ctx, ox, oy, f) { const t = f.t, x = cx - ox, y = cy - oy, e = ease.out(clamp(t / 0.45)), fade = 1 - grow(t, 0.55, 0.85);
      ctx.globalAlpha = 0.5 * fade; pring(ctx, x, y + 2, R * e, rp[1], 1.3, 1, R * e * 0.5, 0, TAU, 2); ctx.globalAlpha = 1;
      for (const s of sh) { const sp = t * 14 + s.ph, rr = R * s.lane * (0.3 + 0.7 * e), sx = x + Math.cos(sp) * rr, sy = y - 4 + Math.sin(sp) * rr * 0.5, dep = Math.sin(sp) > 0, an = sp + 1.57 + s.ang * 0.3; ctx.globalAlpha = fade * (dep ? 1 : 0.65); boneSeg(ctx, sx - Math.cos(an) * s.w / 2, sy - Math.sin(an) * s.w / 2, sx + Math.cos(an) * s.w / 2, sy + Math.sin(an) * s.w / 2, rp, 1); for (let g2 = 1; g2 < 4; g2++) { const sp2 = sp - g2 * 0.18; px(ctx, x + Math.cos(sp2) * rr, y - 4 + Math.sin(sp2) * rr * 0.5, 1, rp[1]); } } ctx.globalAlpha = 1; } });
    m.burst({ x: cx, y: cy + 4, n: 8, speed: R * 1.5, ramp: ['#3a3024', '#6a5a44', '#8a7c5c', '#b0a484', '#d0c8a8'], shape: 'smoke', size: 2, s1: 4, life: 0.5, glow: 0 });
  },
  // blood boil: the ground under foes turns to a seething blood pool; bubbles burst, geysers spit, steam and embers rise
  necromancer_a22(c) {
    const { m, R: rn } = c, cx = c.p.x, cy = c.p.y, R = c.T(c.P.radius), bp = RP.blood, bub = Array.from({ length: 16 }, () => ({ a: rn() * TAU, d: Math.sqrt(rn()) * 0.9, t0: rn() * 0.7, s: 2 + rn() * 3 }));
    fx(m, { x: cx, y: cy, dur: 1.2, layer: 'back', el: 'blood', fn(ctx, ox, oy, f) { const t = f.t, x = cx - ox, y = cy - oy, e = ease.out(clamp(t / 0.3)), fade = 1 - grow(t, 0.8, 1.2); ctx.globalAlpha = 0.9 * fade; pdisc(ctx, x, y, Math.round(R * e), bp[1], 0.9); pdisc(ctx, x, y, Math.round(R * e * 0.75), bp[2], 0.55); ctx.globalAlpha = fade; pring(ctx, x, y, R * e, bp[3], 1.2, 1, R * e);
      for (const b of bub) { const u = clamp((t - b.t0 * 0.8) / 0.35); if (u <= 0 || u >= 1) continue; const bx = x + Math.cos(b.a) * R * b.d, by = y + Math.sin(b.a) * R * b.d, r = b.s * (u < 0.7 ? u / 0.7 : 1 + (u - 0.7) * 1.5); ctx.globalAlpha = fade * (u > 0.7 ? 1 - (u - 0.7) / 0.3 : 1); pring(ctx, bx, by, r, bp[4], 1, 1, r); px(ctx, bx - r * 0.4, by - r * 0.4, 1, '#fff'); } ctx.globalAlpha = 1; } });
    for (let i = 0; i < 6; i++) m.later(0.12 + i * 0.1, () => { const a = rn() * TAU, d = Math.sqrt(rn()) * R * 0.85; m.burst({ x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d, n: 6, a: -Math.PI / 2, spread: 1, speed: 70, g: 200, ramp: bp, shape: 'px', size: 1.5, life: 0.55, glow: 0.2 }); m.burst({ x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d, n: 2, speed: 14, up: 24, ramp: RP.ember, shape: 'wisp', size: 1.5, life: 0.6 }); });
    m.burst({ x: cx, y: cy, n: 8, speed: 12, up: 34, shape: 'smoke', size: 3, s1: 5, life: 1, glow: 0, ramp: ['#3a1018', '#5a2a30', '#8a5a60', '#b8908e', '#e0c8c8'], rx: R * 1.4, ry: R });
  },
  // death nova: everything collapses into a black point, then detonates in a skull-studded violet shockwave
  necromancer_a23(c) {
    const { m } = c, cx = c.p.x, cy = c.p.y, R = c.T(c.P.radius), vp = RP.void;
    fx(m, { x: cx, y: cy - 6, dur: 1.0, layer: 'front', el: 'dark', fn(ctx, ox, oy, f) { const t = f.t, x = cx - ox, y = cy - oy - 6;
      if (t < 0.12) { const u = t / 0.12; ctx.globalAlpha = 1; for (let i = 0; i < 14; i++) { const an = i / 14 * TAU, r0 = R * 0.6 * (1 - u); pline(ctx, x + Math.cos(an) * r0, y + Math.sin(an) * r0 * 0.6, x + Math.cos(an) * (r0 * 0.75), y + Math.sin(an) * r0 * 0.75 * 0.6, 1, vp[3]); } pdisc(ctx, x, y, Math.round(2 + 4 * u), '#000'); return; }
      const u = (t - 0.12) / 0.88, e = ease.out4(clamp(u / 0.5)), fade = 1 - grow(u, 0.4, 1); ctx.globalAlpha = fade * 0.55; pdisc(ctx, x, y + 6, Math.round(R * e), '#06020e', 0.7); ctx.globalAlpha = fade;
      pring(ctx, x, y + 6, R * e, vp[4], 1.1, 3, R * e * 0.6); pring(ctx, x, y + 6, R * e - 3, vp[3], 1.2, 2, (R * e - 3) * 0.6); pring(ctx, x, y + 6, R * e * 0.8, vp[2], 1.4, 1, R * e * 0.48, 0, TAU, 2);
      for (let i = 0; i < 10; i++) { const an = i / 10 * TAU + 0.2, rr = R * e * 0.9; spr(ctx, SKULL, x + Math.cos(an) * rr, y + 6 + Math.sin(an) * rr * 0.6, 1, RP.bone, '#7a38c8', fade, 1); }
      ctx.globalAlpha = (1 - clamp(u / 0.2)); pdisc(ctx, x, y, Math.round(10 * (1 - u * 3)), vp[4]); ctx.globalAlpha = 1; } });
    m.later(0.12, () => { m.burst({ x: cx, y: cy, n: 22, speed: R * 2.4, ramp: vp, shape: 'wisp', size: 2, life: 0.6 }); m.burst({ x: cx, y: cy, n: 10, speed: R * 1.6, ramp: vp, shape: 'spark', life: 0.4 }); });
  },
  // terror: a black pit opens; pairs of eyes blink open in it while shadow claws crawl in from the rim
  necromancer_a32(c) {
    const { m, R: rn } = c, cx = c.p.x, cy = c.p.y, R = c.T(c.P.radius), vp = RP.void, eyes = Array.from({ length: 11 }, () => ({ a: rn() * TAU, d: 0.25 + rn() * 0.65, t0: rn() * 0.4, s: 1 + (rn() > 0.7 ? 1 : 0) })), claws = Array.from({ length: 7 }, (_, i) => ({ a: i / 7 * TAU + rn() * 0.4, t0: rn() * 0.2 }));
    fx(m, { x: cx, y: cy, dur: 1.1, layer: 'front', el: 'dark', fn(ctx, ox, oy, f) { const t = f.t, x = cx - ox, y = cy - oy + 4, e = ease.out(clamp(t / 0.25)), fade = 1 - grow(t, 0.7, 1.1); ctx.globalAlpha = 0.7 * fade; pdisc(ctx, x, y, Math.round(R * e), '#030108', 0.85); pdisc(ctx, x, y, Math.round(R * e * 0.6), '#030108', 0.9); ctx.globalAlpha = 1;
      for (const q of claws) { const u = ease.out(clamp((t - q.t0) / 0.45)) * fade; if (u <= 0) continue; let lx = x + Math.cos(q.a) * R * 0.95, ly = y + Math.sin(q.a) * R * 0.55; for (let s = 1; s <= 8; s++) { const v = s / 8 * u, an = q.a + Math.PI + Math.sin(s * 1.3 + q.a * 4) * 0.4, nx = x + Math.cos(q.a) * R * (0.95 - 0.7 * v) + Math.sin(s + q.a) * 2, ny = y + Math.sin(q.a) * R * 0.55 * (1 - 0.7 * v); pline(ctx, lx, ly, nx, ny, Math.max(1, 3 - Math.floor(s / 3)), vp[s > 6 ? 3 : 1]); lx = nx; ly = ny; } }
      for (const e2 of eyes) { const u = clamp((t - e2.t0) / 0.2), bl = Math.sin(t * 7 + e2.a * 5) > 0.85 ? 0 : 1; if (u <= 0 || !bl) continue; const ex = x + Math.cos(e2.a) * R * e2.d, ey = y + Math.sin(e2.a) * R * e2.d * 0.55; ctx.globalAlpha = Math.min(1, u) * fade; px(ctx, ex - 3, ey, e2.s + 1, RP.blood[3]); px(ctx, ex + 2, ey, e2.s + 1, RP.blood[3]); px(ctx, ex - 3, ey, 1, '#fff'); px(ctx, ex + 2, ey, 1, '#fff'); ctx.globalAlpha = 0.3 * fade; px(ctx, ex - 4, ey - 1, 3, RP.blood[1]); ctx.globalAlpha = 1; } } });
  },
  // dread eclipse: a black sun slides across a pale corona above the caster, then the umbra floods the whole radius
  necromancer_u05(c) {
    const { m, R: rn } = c, cx = c.p.x, cy = c.p.y, R = c.T(c.P.radius), vp = RP.void, mx = cx, my = cy - 52;
    fx(m, { x: cx, y: cy, dur: 2.0, layer: 'front', el: 'dark', fn(ctx, ox, oy, f) { const t = f.t, x = cx - ox, y = cy - oy, fade = 1 - grow(t, 1.5, 2.0), ex = ease.out(clamp((t - 0.1) / 0.7));
      ctx.globalAlpha = 0.55 * fade * ex; pdisc(ctx, x, y + 4, Math.round(R * ex), '#04010a', 0.75); pdisc(ctx, x, y + 4, Math.round(R * ex * 0.55), '#04010a', 0.9); ctx.globalAlpha = fade * ex; pring(ctx, x, y + 4, R * ex, vp[3], 1.2, 2, R * ex * 0.55); pring(ctx, x, y + 4, R * ex * 0.97, vp[4], 1.4, 1, R * ex * 0.53, 0, TAU, 3);
      const sx = mx - ox, sy = my - oy, up = ease.out(clamp(t / 0.35)); ctx.globalAlpha = fade * up; const pulse = 1 + Math.sin(t * 8) * 0.08;
      for (let i = 0; i < 40; i++) { const an = i / 40 * TAU + t * 0.5, L = (i % 2 ? 22 : 15) * pulse * up; pline(ctx, sx + Math.cos(an) * 15, sy + Math.sin(an) * 15, sx + Math.cos(an) * (15 + L), sy + Math.sin(an) * (15 + L), 1, i % 2 ? vp[4] : vp[3]); }
      pdisc(ctx, sx, sy, Math.round(19 * up), vp[2], 0.5); pring(ctx, sx, sy, 17 * up, '#ffffff', 1, 1, 17 * up); pdisc(ctx, sx, sy, Math.round(15 * up), '#020006'); ctx.globalAlpha = 1;
      const bl = grow(t, 0.5, 0.65) * (1 - grow(t, 0.65, 1.0)); if (bl > 0) { ctx.globalAlpha = bl * 0.8; pline(ctx, sx, sy + 15, x, y + 4, 8, vp[3]); pline(ctx, sx, sy + 15, x, y + 4, 3, vp[4]); ctx.globalAlpha = 1; } } });
    m.later(0.6, () => { m.burst({ x: cx, y: cy, n: 28, speed: R * 2, ramp: vp, shape: 'wisp', size: 2, life: 0.9 }); });
  },
  // life drain: crimson life-motes stream from every foe in a curved river into the caster, who flashes red then green
  necromancer_a08(c) {
    const { m, R: rn } = c, R = c.T(c.P.radius), cx = c.p.x, cy = c.p.y, F = foes(c, R), bp = RP.blood, p = c.p;
    fx(m, { x: cx, y: cy, dur: 1.2, layer: 'front', el: 'blood', fn(ctx, ox, oy, f) { const t = f.t, x = p.x - ox, y = p.y - 6 - oy, fade = 1 - grow(t, 0.8, 1.2); ctx.globalAlpha = fade * 0.9; pring(ctx, cx - ox, cy - oy, R * (1 - ease.out(clamp(t / 0.5)) * 0.15), bp[2], 1.3, 1, R * 0.55, 0, TAU, 3); 
      F.forEach((q, i) => { const bend = (i % 2 ? 0.2 : -0.2); for (let b = 0; b < 8; b++) { const u = ((t * 1.7 + b / 8 + i * 0.13) % 1); if (t < 0.12 + i * 0.02) continue; const [bx, by] = arcPt(q.x - ox, q.y - oy, x, y, u, bend); ctx.globalAlpha = fade * (0.4 + 0.6 * u); pdisc(ctx, bx, by, Math.round(2 + u), bp[2]); pdisc(ctx, bx, by, Math.round(1 + u), bp[3]); px(ctx, bx, by - 1, 1, bp[4]); } ctx.globalAlpha = fade * 0.55 * (1 - grow(t, 0.4, 0.8)); pdisc(ctx, q.x - ox, q.y - oy, 8, bp[2], 0.4); });
      const heal = grow(t, 0.3, 0.55) * (1 - grow(t, 0.55, 1)); if (heal > 0) { ctx.globalAlpha = heal; pring(ctx, x, y + 6, 10 + 12 * (1 - heal), RP.soul[3], 1.3, 1, (10 + 12 * (1 - heal)) * 0.5); for (let i = 0; i < 3; i++) { const hx = x - 8 + i * 8, hy = y - 6 - (1 - heal) * 14 - i * 3; ctx.fillStyle = RP.soul[4]; ctx.fillRect(Math.round(hx) - 1, Math.round(hy), 3, 1); ctx.fillRect(Math.round(hx), Math.round(hy) - 1, 1, 3); } } ctx.globalAlpha = 1; } });
  },
  // dark pact: a blood-red pentagram contract blazes at the caster's feet; rune-marked foes are bound by rippling ribbons
  necromancer_a15(c) {
    const { m } = c, R = c.T(c.P.radius), cx = c.p.x, cy = c.p.y + 6, F = foes(c, R), p = c.p, bp = RP.blood, vp = RP.void;
    fx(m, { x: cx, y: cy, dur: 1.5, layer: 'back', el: 'blood', fn(ctx, ox, oy, f) { const t = f.t, x = cx - ox, y = cy - oy, r = R * ease.out(clamp(t / 0.3)), fade = 1 - grow(t, 1.0, 1.5); ctx.globalAlpha = fade * 0.9; pring(ctx, x, y, r, bp[3], 1.2, 2, r * 0.55); pring(ctx, x, y, r * 0.88, vp[3], 1.4, 1, r * 0.48);
      const pts = []; for (let i = 0; i < 5; i++) { const an = -Math.PI / 2 + i / 5 * TAU + t * 0.4; pts.push([x + Math.cos(an) * r * 0.88, y + Math.sin(an) * r * 0.48]); } for (let i = 0; i < 5; i++) { const q = pts[(i + 2) % 5]; pline(ctx, pts[i][0], pts[i][1], q[0], q[1], 1, bp[2 + (i % 2)]); pdisc(ctx, pts[i][0], pts[i][1], 2, bp[4]); } ctx.globalAlpha = 0.18 * fade; pdisc(ctx, x, y, Math.round(r * 0.9), bp[1], 0.5); ctx.globalAlpha = 1; } });
    fx(m, { x: cx, y: cy, dur: 1.5, layer: 'front', el: 'blood', fn(ctx, ox, oy, f) { const t = f.t, x = p.x - ox, y = p.y - 6 - oy, fade = 1 - grow(t, 1.1, 1.5);
      F.forEach((q, i) => { if (t < 0.15) return; const x1 = q.x - ox, y1 = q.y - oy, L = Math.hypot(x - x1, y - y1) || 1, nx = -(y - y1) / L, ny = (x - x1) / L; ctx.globalAlpha = fade * 0.9; for (let s = 0; s <= 28; s++) { const u = s / 28, off = Math.sin(u * 11 - t * 14) * 3 * Math.sin(u * Math.PI); px(ctx, x1 + (x - x1) * u + nx * off, y1 + (y - y1) * u + ny * off, 1 + (s % 5 === 0 ? 1 : 0), s % 2 ? bp[3] : vp[3]); }
        for (let b = 0; b < 3; b++) { const u = (t * 1.4 + b / 3 + i * 0.2) % 1; pdisc(ctx, x1 + (x - x1) * u, y1 + (y - y1) * u, 2, bp[4]); }
        const rm = ease.out(clamp((t - 0.15) / 0.2)); ctx.fillStyle = bp[3]; const rx = Math.round(x1), ry = Math.round(y1 - 14 - 3 * rm); ctx.fillRect(rx - 2, ry - 2, 5, 1); ctx.fillRect(rx - 2, ry + 2, 5, 1); ctx.fillRect(rx - 2, ry - 2, 1, 5); ctx.fillRect(rx + 2, ry - 2, 1, 5); ctx.fillRect(rx, ry, 1, 1); });
      const hf = grow(t, 0.5, 0.65) * (1 - grow(t, 0.65, 1.1)); if (hf > 0) { ctx.globalAlpha = hf; pdisc(ctx, x, y - 2, 16, bp[3], 0.4); pring(ctx, x, y + 6, 24 * (1 - hf * 0.5), bp[4], 1.3, 2, 12 * (1 - hf * 0.5)); } ctx.globalAlpha = 1; } });
  },
  // soul harvest: a spectral scythe spins a full circle around the caster, and each foe's soul is torn out and spirals in
  necromancer_a24(c) {
    const { m } = c, R = c.T(c.P.radius), cx = c.p.x, cy = c.p.y, F = foes(c, R), p = c.p, rp = RP.soul, vp = RP.void;
    fx(m, { x: cx, y: cy, dur: 1.3, layer: 'front', el: 'dark', fn(ctx, ox, oy, f) { const t = f.t, x = cx - ox, y = cy - oy - 6, s = clamp(t / 0.4), hs = ease.io(s) * TAU * 1.0, out = 1 - grow(t, 0.4, 0.55), rr = R * 0.85;
      if (out > 0) { for (let i = 0; i <= 40; i++) { const u = i / 40, an = -Math.PI / 2 + hs * u - 0 * 1, back = 1 - u; if (hs * u < 0) continue; const w = Math.max(1, Math.round(4 * u * out)); ctx.globalAlpha = u * out; ctx.fillStyle = col(vp, 0.5 + u * 0.4); ctx.fillRect(Math.round(x + Math.cos(an) * rr), Math.round(y + Math.sin(an) * rr * 0.62), w, w); ctx.fillStyle = rp[3]; if (u > 0.85) ctx.fillRect(Math.round(x + Math.cos(an) * (rr + 2)), Math.round(y + Math.sin(an) * (rr + 2) * 0.62), 1, 1); }
        const an = -Math.PI / 2 + hs; ctx.globalAlpha = out; const bx = x + Math.cos(an) * rr, by = y + Math.sin(an) * rr * 0.62, tx_ = Math.cos(an + 1.57), ty_ = Math.sin(an + 1.57) * 0.62; pline(ctx, x + Math.cos(an) * rr * 0.4, y + Math.sin(an) * rr * 0.4 * 0.62, bx, by, 2, vp[2]); pline(ctx, bx, by, bx + tx_ * 10 - Math.cos(an) * 6, by + ty_ * 10 - Math.sin(an) * 4, 3, rp[3]); pline(ctx, bx, by, bx + tx_ * 10 - Math.cos(an) * 6, by + ty_ * 10 - Math.sin(an) * 4, 1, '#fff'); }
      F.forEach((q, i) => { const u = clamp((t - 0.25 - i * 0.04) / 0.7); if (u <= 0 || u >= 1) return; const e = ease.in(u), tx = p.x - ox, ty = p.y - 6 - oy, qx = q.x - ox, qy = q.y - oy, dx = tx - qx, dy = ty - qy, an = Math.atan2(dy, dx), d = Math.hypot(dx, dy), sp = (1 - e) * d, wr = Math.sin(e * 9 + i) * 8 * (1 - e); const hx = tx - Math.cos(an) * sp - Math.sin(an) * wr, hy = ty - Math.sin(an) * sp + Math.cos(an) * wr; ctx.globalAlpha = 1 - grow(u, 0.85, 1); wisp(ctx, hx, hy, an + Math.PI, rp, 2, 8); spr(ctx, GHOST, hx, hy + 5, 1, rp, '#000', 0.35, 1); });
      const hf = grow(t, 0.75, 0.95) * (1 - grow(t, 0.95, 1.3)); if (hf > 0) { ctx.globalAlpha = hf; pring(ctx, p.x - ox, p.y - oy, 14 + 10 * (1 - hf), rp[3], 1.3, 2, 8); } ctx.globalAlpha = 1; } });
  },
  // soul reaping: a colossal scythe falls and cuts a full circle; soul columns burst from every foe and the stream pours into the caster
  necromancer_u04(c) {
    const { m, R: rn } = c, R = c.T(c.P.radius), cx = c.p.x, cy = c.p.y, F = foes(c, R), p = c.p, rp = RP.soul, vp = RP.void;
    fx(m, { x: cx, y: cy, dur: 2.0, layer: 'front', el: 'dark', fn(ctx, ox, oy, f) { const t = f.t, x = cx - ox, y = cy - oy, e = ease.out(clamp(t / 0.25)), fade = 1 - grow(t, 1.4, 2.0);
      ctx.globalAlpha = 0.4 * fade; pdisc(ctx, x, y + 4, Math.round(R * 1.15 * e), '#041812', 0.7); ctx.globalAlpha = fade; pring(ctx, x, y + 4, R * 1.15 * e, rp[2], 1.2, 2, R * 1.15 * e * 0.55); pring(ctx, x, y + 4, R * 0.9 * e, rp[1], 1.3, 1, R * 0.9 * e * 0.5, 0, TAU, 3);
      const sw = clamp((t - 0.05) / 0.45), hs = ease.out(sw) * TAU * 1.5, out = 1 - grow(t, 0.5, 0.7), rr = R * 1.05; if (out > 0) { ctx.globalAlpha = out; for (let i = 0; i <= 60; i++) { const u = i / 60, an = -2 + hs * u, w = Math.max(1, Math.round(7 * u * out)); ctx.fillStyle = col(rp, 0.2 + u * 0.7); for (let j = 0; j < w; j++) ctx.fillRect(Math.round(x + Math.cos(an) * (rr + j - w / 2)), Math.round(y - 8 + Math.sin(an) * (rr + j - w / 2) * 0.6), 1, 1); }
        const an = -2 + hs, bx = x + Math.cos(an) * rr, by = y - 8 + Math.sin(an) * rr * 0.6; pline(ctx, x, y - 8, bx, by, 2, vp[2]); const tn = an + 1.4; pline(ctx, bx, by, bx + Math.cos(tn) * 16, by + Math.sin(tn) * 10 - 2, 5, rp[3]); pline(ctx, bx, by, bx + Math.cos(tn) * 16, by + Math.sin(tn) * 10 - 2, 2, '#fff'); }
      F.forEach((q, i) => { const u = clamp((t - 0.3 - i * 0.05) / 0.9); if (u <= 0) return; const qx = q.x - ox, qy = q.y - oy + 6; const col_h = 40 * ease.out(clamp(u * 3)) * (1 - grow(u, 0.5, 0.8)); ctx.globalAlpha = 0.7 * (1 - grow(u, 0.5, 0.8)); ctx.fillStyle = rp[2]; ctx.fillRect(Math.round(qx - 3), Math.round(qy - col_h), 6, Math.round(col_h)); ctx.fillStyle = rp[4]; ctx.fillRect(Math.round(qx - 1), Math.round(qy - col_h), 2, Math.round(col_h));
        const v = grow(u, 0.4, 1), tx = p.x - ox, ty = p.y - 6 - oy; for (let s2 = 0; s2 < 3; s2++) { const w = clamp(v - s2 * 0.12); if (w <= 0 || w >= 1) continue; const [hx, hy] = arcPt(qx, qy - 30, tx, ty, w, 0.35 * (i % 2 ? 1 : -1)); ctx.globalAlpha = 1; wisp(ctx, hx, hy, Math.atan2(ty - qy, tx - qx) + Math.PI, rp, 3, 9); } });
      const hf = grow(t, 1.0, 1.15) * (1 - grow(t, 1.15, 1.6)); if (hf > 0) { ctx.globalAlpha = hf; const px_ = p.x - ox, py_ = p.y - 6 - oy; pdisc(ctx, px_, py_, 14, rp[3], 0.5); pring(ctx, px_, py_ + 6, 26 * (1 - hf * 0.4), rp[4], 1.3, 2, 13); } ctx.globalAlpha = 1; } });
    m.later(0.45, () => m.burst({ x: cx, y: cy, n: 16, speed: R * 1.6, ramp: rp, shape: 'wisp', size: 2, life: 0.7 }));
  },
};
