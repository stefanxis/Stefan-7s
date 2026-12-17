// Summons: each raises its own minion type in its own way.
import { fx, RP, spr, SKULL, HAND, CLAW, GHOST, WOLF, WRAITH, HUMAN, boneSeg, wisp, col, pdisc, pring, pline, px, ease, clamp, grow, TAU } from './lib.js';
import { ramp } from '../../engine.js';

const spots = (c) => { const n = Math.max(1, c.P.count || 1); return Array.from({ length: n }, (_, i) => [c.p.x + (i - n / 2) * 14, c.p.y + 12]); };
const cracks = (ctx, x, y, n, r, k, rp, R) => { for (let i = 0; i < n; i++) { const a = i / n * TAU + R[i % R.length] * 0.5, L = r * (0.5 + R[(i + 3) % R.length] * 0.5) * ease.out(k); let px_ = x, py_ = y; for (let s = 1; s <= 4; s++) { const aa = a + Math.sin(i * 7 + s) * 0.35, nx = x + Math.cos(aa) * L * s / 4, ny = y + Math.sin(aa) * L * s / 4 * 0.55; pline(ctx, px_, py_, nx, ny, 1, rp[i % 2 ? 1 : 2]); px_ = nx; py_ = ny; } } };

export const cast = {
  // 1 skeleton: a single grave cracks, a bony hand claws out, the skeleton stands up in a thin soul-green glow
  necromancer_a03(c) {
    const { m } = c, [[sx, sy]] = spots(c), rp = RP.bone, R = [0.3, 0.9, 0.5, 0.1, 0.7, 0.2];
    fx(m, { x: sx, y: sy, dur: 1.1, layer: 'back', el: 'dark', fn(ctx, ox, oy, f) { const k = f.k, x = sx - ox, y = sy - oy, a = 1 - ease.in(grow(k, 0.7, 1)); ctx.globalAlpha = 0.55 * a; pdisc(ctx, x, y, Math.round(11 * ease.out(grow(k, 0, 0.2))), '#0a0612', 0.8); ctx.globalAlpha = a; cracks(ctx, x, y, 7, 14, grow(k, 0, 0.25), RP.soul, R); pring(ctx, x, y, 12 * ease.out(grow(k, 0, 0.3)), RP.soul[2], 1.2, 1, 6); ctx.globalAlpha = 1; } });
    fx(m, { x: sx, y: sy, dur: 1.1, layer: 'front', el: 'dark', fn(ctx, ox, oy, f) { const k = f.k, x = sx - ox, y = sy - oy; spr(ctx, HAND, x - 5, y + 1, 1, rp, '#000', 1 - grow(k, 0.35, 0.5), ease.out(grow(k, 0, 0.3))); const sk = ease.out(grow(k, 0.22, 0.65)), al = (1 - grow(k, 0.7, 0.98)) * 0.9; spr(ctx, HUMAN, x + 3, y + 1, 2, rp, RP.soul[3], al, sk);
      if (k > 0.3 && k < 0.8) { ctx.globalAlpha = 0.6 * (1 - grow(k, 0.5, 0.8)); ctx.fillStyle = RP.soul[2]; ctx.fillRect(x + 2, y - 30 * ease.out(grow(k, 0.3, 0.6)), 2, 30 * ease.out(grow(k, 0.3, 0.6))); ctx.globalAlpha = 1; } } });
    m.burst({ x: sx, y: sy, n: 8, speed: 60, a: -Math.PI / 2, spread: 2.2, up: 40, el: 'earth', shape: 'chunk', size: 1.5, life: 0.5 });
    m.later(0.25, () => m.burst({ x: sx + 3, y: sy - 8, n: 6, speed: 18, up: 40, ramp: RP.soul, shape: 'wisp', size: 1.5, life: 0.8, rx: 6 }));
  },
  // 3 ghouls: mounds heave up, clawed rotten arms burst out in a spray of dirt and green gas
  necromancer_a04(c) {
    const { m } = c, S = spots(c), rp = RP.rot;
    S.forEach(([sx, sy], i) => { const d = i * 0.13;
      fx(m, { x: sx, y: sy, dur: 1.2 + d, layer: 'front', el: 'poison', fn(ctx, ox, oy, f) { const k = clamp((f.t - d) / 1.2); if (k <= 0) return; const x = sx - ox, y = sy - oy, mound = Math.sin(clamp(k * 2.2) * Math.PI) * (1 - grow(k, 0.6, 1));
        ctx.globalAlpha = 0.9 * (1 - grow(k, 0.7, 1)); for (let j = 0; j < 9; j++) { const hw = Math.round(11 * Math.sqrt(Math.max(0, 1 - (j / 9) ** 2)) * mound); ctx.fillStyle = j < 3 ? '#4a3a22' : '#2a1c10'; ctx.fillRect(x - hw, y - j * 0.8 * mound * 1.0, hw * 2, 1); } ctx.globalAlpha = 1;
        spr(ctx, CLAW, x - 4, y + 1, 1, rp, '#000', 1 - grow(k, 0.55, 0.75), ease.out(grow(k, 0.15, 0.45))); spr(ctx, CLAW, x + 5, y + 2, 1, rp, '#000', 1 - grow(k, 0.55, 0.75), ease.out(grow(k, 0.22, 0.52)), -1);
        const gh = ease.out(grow(k, 0.3, 0.75)), al = (1 - grow(k, 0.75, 1)) * 0.85; spr(ctx, GHOST, x, y + 1, 2, ['#1a2008', '#566a2a', '#8aa05a', '#b0c47a', '#d8e8a0'], '#d8ff40', al, gh); } });
      m.later(0.15 + d, () => { m.burst({ x: sx, y: sy, n: 6, speed: 50, a: -Math.PI / 2, spread: 2.4, up: 40, el: 'earth', shape: 'chunk', size: 1.5, life: 0.45 }); m.burst({ x: sx, y: sy - 2, n: 5, speed: 14, up: 20, el: 'poison', shape: 'smoke', size: 2, s1: 5, life: 0.9, glow: 0 }); });
    });
  },
  // 3 skeletal mages: bones fly in from the dark and lock together inside an arcane circle
  necromancer_a13(c) {
    const { m, R } = c, S = spots(c);
    S.forEach(([sx, sy], i) => { const d = i * 0.1, bones = Array.from({ length: 6 }, (_, j) => ({ a: j / 6 * TAU + R() * 0.6, r: 34 + R() * 14, len: 4 + R() * 3, t0: 0.05 + R() * 0.3, spin: (R() - 0.5) * 8 }));
      fx(m, { x: sx, y: sy, dur: 1.15 + d, layer: 'front', el: 'arcane', fn(ctx, ox, oy, f) { const k = clamp((f.t - d) / 1.15); if (k <= 0) return; const x = sx - ox, y = sy - oy, ar = ramp('arcane'), fade = 1 - grow(k, 0.8, 1);
        ctx.globalAlpha = fade; const r = 12 * ease.out(grow(k, 0, 0.2)); pring(ctx, x, y, r, ar[3], 1.2, 1, r * 0.5); pring(ctx, x, y, r * 0.65, ar[2], 1.4, 1, r * 0.32, 0, TAU, 2);
        for (let q = 0; q < 8; q++) { const a = q / 8 * TAU + f.t * 2.5, rr = r * 0.82; px(ctx, x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.5, 1, ar[q % 2 ? 4 : 2]); } ctx.globalAlpha = 1;
        for (const b of bones) { const u = ease.in(clamp((k - b.t0) / 0.38)); if (u >= 1) continue; const rr = b.r * (1 - u), a = b.a + u * 1.6, bx = x + Math.cos(a) * rr, by = y - 8 * u + Math.sin(a) * rr * 0.6 - 10 * Math.sin(u * Math.PI), ang = b.spin * u; boneSeg(ctx, bx - Math.cos(ang) * b.len / 2, by - Math.sin(ang) * b.len / 2, bx + Math.cos(ang) * b.len / 2, by + Math.sin(ang) * b.len / 2, RP.bone, 1); }
        const fl = grow(k, 0.45, 0.55) * (1 - grow(k, 0.55, 0.8)); if (fl > 0) { ctx.globalAlpha = fl; pdisc(ctx, x, y - 8, 9, ar[3], 0.7); pdisc(ctx, x, y - 8, 4, ar[4]); ctx.globalAlpha = 1; }
        const rise = ease.out(grow(k, 0.5, 0.75)); if (rise > 0) { spr(ctx, SKULL, x, y - 8 * rise, 1, RP.bone, ar[3], (1 - grow(k, 0.85, 1)) * 0.95, 1); const bh = 30 * rise; ctx.globalAlpha = 0.5 * (1 - grow(k, 0.7, 1)); ctx.fillStyle = ar[2]; ctx.fillRect(x - 1, y - bh, 3, bh); ctx.globalAlpha = 1; } } });
      m.later(0.55 + d, () => m.burst({ x: sx, y: sy - 8, n: 7, speed: 40, el: 'arcane', shape: 'star', size: 1.5, life: 0.5 }));
    });
  },
  // 2 phantom wolves: pale spectral wolves condense from mist and leap forward, leaving paw prints
  necromancer_a20(c) {
    const { m, a } = c, S = spots(c), rp = RP.ghost, dir = Math.cos(a) >= 0 ? 1 : -1;
    S.forEach(([sx, sy], i) => { const d = i * 0.14, ly = sy + (i ? 4 : -4);
      fx(m, { x: sx, y: ly, dur: 1.2 + d, layer: 'back', el: 'ice', fn(ctx, ox, oy, f) { const k = clamp((f.t - d) / 1.2); if (k <= 0) return; ctx.globalAlpha = 0.55 * (1 - grow(k, 0.5, 1)); for (let j = 0; j < 4; j++) { const t = grow(k, 0.12 + j * 0.1, 0.3 + j * 0.1); if (t <= 0) continue; const x = sx - ox + dir * (6 + j * 7), y = ly - oy + 2 + (j % 2) * 3; px(ctx, x, y, 2, rp[3]); px(ctx, x - 2, y - 2, 1, rp[2]); px(ctx, x + 2, y - 2, 1, rp[2]); } ctx.globalAlpha = 1; } });
      fx(m, { x: sx, y: ly, dur: 1.2 + d, layer: 'front', el: 'ice', fn(ctx, ox, oy, f) { const k = clamp((f.t - d) / 1.2); if (k <= 0) return; const lunge = ease.out(grow(k, 0.25, 0.6)) * 18 * dir, al = ease.out(grow(k, 0, 0.3)) * (1 - grow(k, 0.7, 1)) * 0.8, x = sx - ox, y = ly - oy;
        for (let g2 = 3; g2 >= 1; g2--) spr(ctx, WOLF, x + lunge - g2 * 5 * dir * grow(k, 0.25, 0.6), y + 1, 2, rp, '#ffffff', al * (0.22 / g2 * 2), 1, dir); spr(ctx, WOLF, x + lunge, y + 1, 2, rp, '#ffffff', al, 1, dir);
        ctx.globalAlpha = al * 0.5; for (let j = 0; j < 5; j++) pdisc(ctx, x + lunge - dir * (8 + j * 5), y - 6 + Math.sin(f.t * 8 + j) * 2, 3 - j * 0.4, rp[2], 0.5); ctx.globalAlpha = 1; } });
      m.later(d, () => m.burst({ x: sx, y: ly, n: 8, speed: 22, up: 24, el: 'ice', shape: 'smoke', size: 2, s1: 4, life: 0.8, glow: 0, ramp: RP.ghost }));
    });
  },
  // 3 wraiths: black spiralling vortex, hooded shrouds rise through it with pale burning eyes
  necromancer_a34(c) {
    const { m } = c, S = spots(c), rp = ['#07030e', '#241040', '#4a2a78', '#8a62c0', '#c8b0f0'];
    S.forEach(([sx, sy], i) => { const d = i * 0.12;
      fx(m, { x: sx, y: sy, dur: 1.3 + d, layer: 'front', el: 'dark', tick(f) { const k = clamp((f.t - d) / 1.3); if (k > 0 && k < 0.7 && f.R() < 0.5) { const a = f.R() * TAU; m.emit({ x: sx + Math.cos(a) * 12, y: sy + Math.sin(a) * 5, vx: -Math.sin(a) * 30, vy: -26 - f.R() * 20, life: 0.7, s0: 2, s1: 0, ramp: rp, shape: 'wisp', glow: 0.4, g: 0, drag: 0.5 }); } },
        fn(ctx, ox, oy, f) { const k = clamp((f.t - d) / 1.3); if (k <= 0) return; const x = sx - ox, y = sy - oy, vo = 1 - grow(k, 0.7, 1);
          ctx.globalAlpha = 0.85 * vo; for (let j = 0; j < 36; j++) { const t = j / 36, a = f.t * 7 + t * 12, rr = 14 * (1 - t * 0.5) * ease.out(grow(k, 0, 0.2)); px(ctx, x + Math.cos(a) * rr, y - t * 12 + Math.sin(a) * rr * 0.4, 2, rp[1 + (j % 3)]); } ctx.globalAlpha = 1;
          const rise = ease.out(grow(k, 0.15, 0.6)), al = (1 - grow(k, 0.72, 1)) * 0.92, sw = Math.sin(f.t * 5 + i) * 1.5; spr(ctx, WRAITH, x + sw, y + 2, 2, rp, '#b8f0ff', al, rise);
          if (rise > 0.8) { ctx.globalAlpha = al * 0.35; pdisc(ctx, x + sw, y - 26 + 2, 14, rp[2], 0.3); ctx.globalAlpha = 1; } } });
      m.later(0.3 + d, () => fx(m, { x: sx, y: sy, dur: 0.5, layer: 'back', el: 'dark', fn(ctx, ox, oy, f) { ctx.globalAlpha = 1 - f.k; pring(ctx, sx - ox, sy - oy, 30 * ease.out(f.k), rp[3], 1.4, 1, 14 * ease.out(f.k), 0, TAU, 2); ctx.globalAlpha = 1; } }));
    });
  },
  // bone golem: loose bones and a skull are dragged from all around into a heap that knits into a hulking figure
  necromancer_a35(c) {
    const { m, R } = c, [[sx, sy]] = spots(c), rp = RP.bone;
    const slots = [[0, -38, 'skull'], [-9, -28, 9, -28], [-9, -23, 9, -23], [-9, -18, 9, -18], [0, -31, 0, -10], [-9, -29, -20, -14], [9, -29, 20, -14], [-20, -14, -22, -3], [20, -14, 22, -3], [-5, -10, -8, 0], [5, -10, 8, 0]];
    const src = slots.map(() => ({ a: R() * TAU, r: 50 + R() * 30, t0: 0.05 + R() * 0.35 }));
    fx(m, { x: sx, y: sy, dur: 1.7, layer: 'front', el: 'dark', fn(ctx, ox, oy, f) { const k = f.k, x = sx - ox, y = sy - oy, fade = 1 - grow(k, 0.88, 1);
      ctx.globalAlpha = 0.5 * Math.min(1, k * 5) * fade; pdisc(ctx, x, y, 14, '#0a0612', 0.7); ctx.globalAlpha = 1;
      slots.forEach((s, i) => { const u = ease.in(clamp((k - src[i].t0) / 0.42)); const sc = u < 1 ? 1 - u : 0; const ex = x + Math.cos(src[i].a) * src[i].r * sc, ey = y + Math.sin(src[i].a) * src[i].r * sc * 0.6 - 18 * Math.sin(u * Math.PI) * (u < 1 ? 1 : 0); ctx.globalAlpha = fade;
        if (s[2] === 'skull') { const o2 = u < 1 ? [ex - x - s[0], ey - y - s[1]] : [0, 0]; spr(ctx, SKULL, x + s[0] + o2[0], y + s[1] + 6 + o2[1], 2, rp, RP.soul[3], fade, 1); }
        else { const o2 = u < 1 ? [ex - x - s[0], ey - y - s[1]] : [0, 0]; boneSeg(ctx, x + s[0] + o2[0], y + s[1] + o2[1], x + s[2] + o2[0], y + s[3] + o2[1], rp, 2); } ctx.globalAlpha = 1; });
      const lock = grow(k, 0.5, 0.62) * (1 - grow(k, 0.62, 0.8)); if (lock > 0) { ctx.globalAlpha = lock; pdisc(ctx, x, y - 22, 22, RP.soul[2], 0.5); ctx.globalAlpha = 1; } } });
    m.later(0.8, () => { m.burst({ x: sx, y: sy, n: 14, speed: 70, a: -Math.PI / 2, spread: 3.4, up: 20, el: 'earth', shape: 'smoke', size: 2, s1: 5, life: 0.7, glow: 0, ramp: ['#3a3024', '#6a5a44', '#8a7c5c', '#b0a484', '#d0c8a8'] }); fx(m, { x: sx, y: sy, dur: 0.5, layer: 'back', el: 'earth', fn(ctx, ox, oy, f) { ctx.globalAlpha = 1 - f.k; pring(ctx, sx - ox, sy - oy, 34 * ease.out(f.k), RP.bone[2], 1.3, 2, 14 * ease.out(f.k)); ctx.globalAlpha = 1; } }); });
  },
  // army of the dead: a wave of graves cracks open across the line, a hundred bony hands, a column of spectral skulls
  necromancer_u01(c) {
    const { m, R } = c, S = spots(c), cx = c.p.x, cy = c.p.y + 12, rp = RP.bone;
    fx(m, { x: cx, y: cy, dur: 1.9, layer: 'back', el: 'dark', fn(ctx, ox, oy, f) { const k = f.k, x = cx - ox, y = cy - oy, r = 70 * ease.out(grow(k, 0, 0.25)), a = 1 - grow(k, 0.7, 1); ctx.globalAlpha = 0.6 * a; pdisc(ctx, x, y, Math.round(r), '#06100c', 0.6); ctx.globalAlpha = a; pring(ctx, x, y, r, RP.soul[2], 1.2, 1, r * 0.45); pring(ctx, x, y, r * 0.8, RP.soul[1], 1.4, 1, r * 0.36, 0, TAU, 3);
      for (let i = 0; i < 12; i++) { const an = i / 12 * TAU - f.t * 0.6; px(ctx, x + Math.cos(an) * r, y + Math.sin(an) * r * 0.45, 2, RP.soul[3]); } ctx.globalAlpha = 1; } });
    S.forEach(([sx, sy], i) => { const d = 0.12 + Math.abs(i - 2.5) * 0.09;
      fx(m, { x: sx, y: sy, dur: 1.5 + d, layer: 'front', el: 'dark', fn(ctx, ox, oy, f) { const k = clamp((f.t - d) / 1.5); if (k <= 0) return; const x = sx - ox, y = sy - oy; ctx.globalAlpha = 1 - grow(k, 0.7, 1); cracks(ctx, x, y, 5, 11, grow(k, 0, 0.15), RP.soul, [R(), R(), R(), R()]); ctx.globalAlpha = 1;
        spr(ctx, HAND, x - 5, y + 1, 1, rp, '#000', 1 - grow(k, 0.4, 0.55), ease.out(grow(k, 0, 0.25))); spr(ctx, HUMAN, x + 3, y + 1, 2, rp, RP.soul[3], (1 - grow(k, 0.65, 0.95)) * 0.9, ease.out(grow(k, 0.2, 0.55))); } });
      m.later(d, () => m.burst({ x: sx, y: sy, n: 5, speed: 50, a: -Math.PI / 2, spread: 2.2, up: 30, el: 'earth', shape: 'chunk', size: 1.5, life: 0.45 }));
    });
    fx(m, { x: cx, y: cy, dur: 1.5, layer: 'front', el: 'dark', fn(ctx, ox, oy, f) { const k = f.k, x = cx - ox, y = cy - oy; for (let i = 0; i < 9; i++) { const u = clamp((k - 0.15 - i * 0.04) / 0.6); if (u <= 0 || u >= 1) continue; const an = i / 9 * TAU, rr = 12 + 62 * ease.out(u); spr(ctx, SKULL, x + Math.cos(an) * rr, y + Math.sin(an) * rr * 0.5 - 14 * u, 1, RP.soul, '#000', (1 - u) * 0.8, 1); } } });
    m.later(0.15, () => m.burst({ x: cx, y: cy - 4, n: 16, speed: 14, up: 70, ramp: RP.soul, shape: 'wisp', size: 2, life: 1.1, rx: 70 }));
  },
};
// Phantom Wolves steady state: big bright wolves with a cold halo and ground rune ring keep prowling after the lunge
{ const o = cast.necromancer_a20; cast.necromancer_a20 = c => { o(c); const { m, a } = c, S = spots(c), rp = RP.ghost, dir = Math.cos(a) >= 0 ? 1 : -1, DUR = Math.min(c.P.dur || 5, 5);
  S.forEach(([sx, sy], i) => { const ly = sy + (i ? 6 : -6);
    fx(m, { x: sx, y: ly, dur: DUR, layer: 'front', el: 'ice', fn(ctx, ox, oy, f) { const k = f.k, t = f.t, x = sx - ox + dir * 24, y = ly - oy, al = ease.out(grow(t, 0.7, 1.1)) * (1 - grow(k, 0.85, 1));
      if (al <= 0) return; ctx.globalAlpha = 0.45 * al; pdisc(ctx, x, y - 8, 14, rp[2], 0.5); pdisc(ctx, x, y - 8, 9, '#dff8ff', 0.4); ctx.globalAlpha = al; pring(ctx, x, y + 2, 15, '#bfefff', 1.2, 2, 6, 0, TAU, 1);
      spr(ctx, WOLF, x, y + 1 + Math.sin(t * 5 + i) * 1, 2, rp, '#9fe8ff', al, 1, dir); px(ctx, x + dir * 9, y - 12, 2, '#ffffff'); ctx.globalAlpha = 1; } }); }); }; }
