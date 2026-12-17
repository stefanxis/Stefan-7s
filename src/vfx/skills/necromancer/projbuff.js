// Projectile skills (cast muzzle + proj head/trail/impact) and buff / shield / heal skills.
import { fx, RP, spr, SKULL, GHOST, HUMAN, boneSeg, shard, wisp, arcPt, col, pdisc, pring, pline, px, ease, clamp, grow, TAU } from './lib.js';
import { ramp } from '../../engine.js';

const trail = (g, pr, dt, gap, f) => { pr._tr = (pr._tr || 0) + dt; if (pr._tr < gap || g.fxm.parts.length > 700) return; pr._tr = 0; f(g.fxm, pr, pr.a + Math.PI); };

export const cast = {
  // soul bolt muzzle: a few green soul-motes spiral into the hand and pop out as the bolt
  necromancer_a02(c) {
    const { m, ox, oy, a } = c, hx = ox + Math.cos(a) * 8, hy = oy + Math.sin(a) * 8, rp = RP.soul;
    fx(m, { x: hx, y: hy, dur: 0.3, layer: 'front', el: 'dark', fn(ctx, o1, o2, f) { const k = f.k, x = hx - o1, y = hy - o2; for (let i = 0; i < 5; i++) { const an = i / 5 * TAU + k * 6, rr = 12 * (1 - ease.in(k)); px(ctx, x + Math.cos(an) * rr, y + Math.sin(an) * rr, 2, rp[i % 2 ? 4 : 2]); } ctx.globalAlpha = 1 - k; pdisc(ctx, x, y, Math.round(2 + 4 * k), rp[3], 0.7); ctx.globalAlpha = 1; } });
  },
  // death coil muzzle: two small spiral runes spin open at the hand
  necromancer_a07(c) {
    const { m, ox, oy, a } = c, hx = ox + Math.cos(a) * 8, hy = oy + Math.sin(a) * 8, vp = RP.void;
    fx(m, { x: hx, y: hy, dur: 0.35, layer: 'front', el: 'dark', fn(ctx, o1, o2, f) { const k = f.k, x = hx - o1, y = hy - o2; ctx.globalAlpha = 1 - k * k; for (let s = 0; s < 2; s++) for (let i = 0; i < 18; i++) { const u = i / 18, an = s * Math.PI + u * 9 + k * 8, rr = 3 + u * 11 * ease.out(k * 2); px(ctx, x + Math.cos(an) * rr, y + Math.sin(an) * rr, 1 + (i > 14 ? 1 : 0), s ? RP.rot[3] : vp[4]); } ctx.globalAlpha = 1; } });
  },
  // haunt muzzle: three faint ghost puffs fan out of the caster's hand
  necromancer_a26(c) {
    const { m, ox, oy, a } = c, rp = RP.ghost;
    fx(m, { x: ox, y: oy, dur: 0.45, layer: 'front', el: 'ice', fn(ctx, o1, o2, f) { const k = f.k; for (let i = -1; i <= 1; i++) { const an = a + i * 0.35, d = 6 + 14 * ease.out(k); spr(ctx, GHOST, ox - o1 + Math.cos(an) * d, oy - o2 + Math.sin(an) * d + 4, 1, rp, '#000', (1 - k) * 0.8, 1, Math.cos(a) >= 0 ? 1 : -1); } } });
  },
  // shadow volley muzzle: a short cone of black smoke flares with violet sparks
  necromancer_a27(c) {
    const { m, ox, oy, a } = c, vp = RP.void;
    fx(m, { x: ox, y: oy, dur: 0.22, layer: 'front', el: 'dark', fn(ctx, o1, o2, f) { const k = f.k; ctx.globalAlpha = 1 - k; for (let i = -1; i <= 1; i += 2) shard(ctx, ox - o1 + Math.cos(a) * 6, oy - o2 + Math.sin(a) * 6, a + i * 0.32, Math.round(16 * ease.out(k * 2)), 3, vp); ctx.globalAlpha = 1; } });
    m.burst({ x: ox + Math.cos(a) * 8, y: oy + Math.sin(a) * 8, n: 6, a, spread: 0.8, speed: 70, ramp: vp, shape: 'smoke', size: 2, s1: 3, life: 0.35, glow: 0 });
  },
  // bone armor: bone plates (rib-shaped) knit into an orbiting shell; plates drop off as the shield is chewed away
  necromancer_a05(c) {
    const { m, p } = c, dur = c.P.dur, rp = RP.bone, N = 7; let max = 0, shown = N;
    fx(m, { x: p.x, y: p.y, dur, layer: 'front', el: 'dark', tick(f) { if (f.t > 0.05 && !max) max = Math.max(1, p.shield || 1); if (f.t > 0.2 && (p.shield || 0) <= 0) f.t = Math.max(f.t, dur - 0.25); if (max) { const n = Math.min(N, Math.ceil(N * (p.shield || 0) / max)); if (n < shown) { for (let i = n; i < shown; i++) { const an = i / N * TAU + f.t * 2.2; m.burst({ x: p.x + Math.cos(an) * 14, y: p.y - 6 + Math.sin(an) * 8, n: 5, speed: 60, ramp: rp, shape: 'chunk', size: 1.5, life: 0.4, g: 120 }); } shown = n; } } },
      fn(ctx, ox, oy, f) { const t = f.t, x = p.x - ox, y = p.y - 6 - oy, gather = ease.out(clamp(t / 0.35)), fade = 1 - grow(t, dur - 0.25, dur), n = max ? shown : N; ctx.globalAlpha = fade * 0.18; pdisc(ctx, x, y, 15, RP.bone[2], 0.3); ctx.globalAlpha = 1;
        const ord = []; for (let i = 0; i < n; i++) ord.push([i, Math.sin(i / N * TAU + t * 2.2)]); ord.sort((a, b) => a[1] - b[1]);
        for (const [i] of ord) { const an = i / N * TAU + t * 2.2, rr = (14 + (1 - gather) * 30), cx_ = x + Math.cos(an) * rr, cy_ = y + Math.sin(an) * rr * 0.55, front = Math.sin(an) > 0; ctx.globalAlpha = fade * (front ? 1 : 0.55); const tx = -Math.sin(an) * 4, ty = Math.cos(an) * 4 * 0.55; pline(ctx, cx_ - tx, cy_ - ty - 3, cx_ + tx, cy_ + ty - 3, 3, rp[1]); pline(ctx, cx_ - tx, cy_ - ty - 3, cx_ + tx, cy_ + ty - 3, 1, rp[3]); pline(ctx, cx_ - tx, cy_ - ty + 1, cx_ + tx, cy_ + ty + 1, 2, rp[2]); } ctx.globalAlpha = 1; } });
    m.burst({ x: p.x, y: p.y - 6, n: 8, speed: 30, ramp: rp, shape: 'chunk', size: 1, life: 0.4 });
  },
  // unholy frenzy: a roar of red-black flame, then fast-spinning claw arcs and rising embers show the raised attack speed
  necromancer_a14(c) {
    const { m, p } = c, dur = Math.min(c.P.dur, 12), bp = RP.blood;
    fx(m, { x: p.x, y: p.y, dur, layer: 'front', el: 'blood', tick(f) { if (f.R() < 0.35) m.emit({ x: p.x + (f.R() - 0.5) * 10, y: p.y - 2, vx: (f.R() - 0.5) * 12, vy: -30 - f.R() * 20, g: 0, life: 0.5, s0: 2, s1: 0, ramp: RP.ember, shape: 'wisp', glow: 0.4 }); },
      fn(ctx, ox, oy, f) { const t = f.t, x = p.x - ox, y = p.y - 6 - oy, fade = 1 - grow(t, dur - 0.4, dur), intro = 1 - grow(t, 0, 0.4);
        if (intro > 0) { ctx.globalAlpha = intro; pring(ctx, x, y + 6, 10 + 26 * (1 - intro), bp[3], 1.3, 2, (10 + 26 * (1 - intro)) * 0.5); for (let i = 0; i < 12; i++) { const an = i / 12 * TAU; pline(ctx, x + Math.cos(an) * 8, y + Math.sin(an) * 8, x + Math.cos(an) * (8 + 18 * (1 - intro)), y + Math.sin(an) * (8 + 18 * (1 - intro)), 1, bp[4]); } }
        ctx.globalAlpha = fade * 0.9; for (let s = 0; s < 2; s++) { const base = t * 17 + s * Math.PI; for (let i = 0; i < 9; i++) { const an = base - i * 0.22; ctx.globalAlpha = fade * (1 - i / 9); { const q = i < 3 ? 3 : 2; ctx.fillStyle = i < 3 ? bp[4] : bp[3]; ctx.fillRect(Math.round(x + Math.cos(an) * 20), Math.round(y + 2 + Math.sin(an) * 13), q, q); } } }
        ctx.globalAlpha = fade * (0.5 + 0.3 * Math.sin(t * 22)); pdisc(ctx, x, y + 2, 16, bp[1], 0.25); px(ctx, x - 3, y - 12, 2, bp[3]); px(ctx, x + 2, y - 12, 2, bp[3]); for (let j = 0; j < 12; j++) { const w = Math.max(0, Math.round(2 * (1 - j / 12) + Math.sin(j + t * 25))); ctx.fillStyle = j < 6 ? bp[2] : bp[4]; ctx.fillRect(Math.round(x - 9 - w), Math.round(y + 6 - j), w * 2 + 1, 1); ctx.fillRect(Math.round(x + 9 - w), Math.round(y + 6 - j), w * 2 + 1, 1); } ctx.globalAlpha = 1; } });
  },
  // spirit mend: five friendly spirits spiral down around the caster and sink into the chest; a soft dark-green cross blooms
  necromancer_a30(c) {
    const { m, p } = c, rp = RP.soul;
    fx(m, { x: p.x, y: p.y, dur: 1.1, layer: 'front', el: 'dark', fn(ctx, ox, oy, f) { const t = f.t, x = p.x - ox, y = p.y - 6 - oy;
      for (let i = 0; i < 5; i++) { const u = clamp((t - i * 0.06) / 0.65); if (u <= 0 || u >= 1) continue; const an = i / 5 * TAU + u * 7, rr = 22 * (1 - ease.in(u)), hx = x + Math.cos(an) * rr, hy = y - 24 * (1 - u) + Math.sin(an) * rr * 0.5; ctx.globalAlpha = 1; wisp(ctx, hx, hy, an - 1.6, rp, 2, 8); }
      const b = grow(t, 0.55, 0.7) * (1 - grow(t, 0.7, 1.1)); if (b > 0) { ctx.globalAlpha = b; pdisc(ctx, x, y, Math.round(12 * (1 + (1 - b))), rp[2], 0.4); ctx.fillStyle = rp[4]; ctx.fillRect(Math.round(x) - 6, Math.round(y) - 1, 13, 3); ctx.fillRect(Math.round(x) - 1, Math.round(y) - 6, 3, 13); pring(ctx, x, y + 6, 22 * (1 - b * 0.4), rp[3], 1.3, 1, 11); } ctx.globalAlpha = 1; } });
    m.later(0.6, () => m.burst({ x: p.x, y: p.y - 6, n: 8, speed: 18, up: 40, ramp: rp, shape: 'plus', life: 0.8, rx: 12 }));
  },
  // lich form: a rune-etched halo ignites behind the caster, green-violet soulfire crowns the skull, runes orbit for the whole duration
  necromancer_u02(c) {
    const { m, p } = c, dur = c.P.dur, vp = RP.void, rp = RP.soul;
    fx(m, { x: p.x, y: p.y, dur, layer: 'front', el: 'dark', tick(f) { if (f.R() < 0.25) m.emit({ x: p.x + (f.R() - 0.5) * 6, y: p.y - 24, vx: (f.R() - 0.5) * 8, vy: -26, g: 0, life: 0.6, s0: 2, s1: 0, ramp: rp, shape: 'wisp', glow: 0.4 }); },
      fn(ctx, ox, oy, f) { const t = f.t, x = p.x - ox, y = p.y - 6 - oy, fade = 1 - grow(t, dur - 0.5, dur), up = ease.out(clamp(t / 0.6));
        ctx.globalAlpha = fade * 0.9; const hy = y - 14, hr = 27 * up; pring(ctx, x, hy, hr, vp[3], 1.2, 2, hr * 1.25); pring(ctx, x, hy, hr * 0.82, vp[2], 1.4, 1, hr * 1.02, 0, TAU, 2);
        for (let i = 0; i < 8; i++) { const an = i / 8 * TAU + t * 0.7, rx = x + Math.cos(an) * hr * 0.91, ry = hy + Math.sin(an) * hr * 1.13; ctx.fillStyle = i % 2 ? rp[3] : vp[4]; ctx.fillRect(Math.round(rx) - 1, Math.round(ry), 3, 1); ctx.fillRect(Math.round(rx), Math.round(ry) - 1, 1, 3); }
        ctx.globalAlpha = fade * 0.8; pring(ctx, x, y + 6, 24, vp[3], 1.2, 1, 11, 0, TAU, 2); for (let i = 0; i < 6; i++) { const an = t * 1.2 + i / 6 * TAU; ctx.fillStyle = rp[3]; ctx.fillRect(Math.round(x + Math.cos(an) * 24) - 1, Math.round(y + 6 + Math.sin(an) * 11) - 1, 3, 3); } ctx.globalAlpha = fade; for (let i = 0; i < 3; i++) { const an = t * 2 + i / 3 * TAU; px(ctx, x + Math.cos(an) * 18, y + 4 + Math.sin(an) * 7, 3, rp[4]); }
        const fl = 15 * up; for (let j = 0; j < fl; j++) { const w = Math.max(0, Math.round(5 * (1 - j / fl) + Math.sin(j * 0.9 + t * 18))); ctx.fillStyle = j < fl * 0.4 ? rp[1] : j < fl * 0.8 ? rp[2] : rp[4]; ctx.fillRect(Math.round(x - w), Math.round(y - 22 - j), w * 2 + 1, 1); }
        const tr = grow(t, 0, 0.5) * (1 - grow(t, 0.5, 1.0)); if (tr > 0) { ctx.globalAlpha = tr; pdisc(ctx, x, y, Math.round(18 * (1 - tr) + 10), rp[3], 0.5); ctx.fillStyle = rp[2]; ctx.fillRect(Math.round(x) - 2, Math.round(y) - 60, 5, 60); } ctx.globalAlpha = 1; } });
  },
  // ghost walk: the caster fades to a drifting phantom - pale afterimages and mist trail behind while the speed lasts
  necromancer_m02(c) {
    const { m, p } = c, dur = c.P.dur, rp = RP.ghost, hist = []; let lx = p.x, ly = p.y, acc = 0;
    fx(m, { x: p.x, y: p.y, dur, layer: 'front', el: 'ice', tick(f, dt) { const mv = Math.hypot(p.x - lx, p.y - ly); lx = p.x; ly = p.y; acc += dt; if (acc > 0.07 && mv > 0.2) { acc = 0; hist.push({ x: p.x, y: p.y, t: f.t, fl: p.x - (hist.length ? hist[hist.length - 1].x : p.x) >= 0 ? 1 : -1 }); if (hist.length > 7) hist.shift(); m.burst({ x: p.x, y: p.y, n: 1, speed: 6, up: 14, ramp: rp, shape: 'smoke', size: 2, s1: 4, life: 0.6, glow: 0, g: 0 }); } },
      fn(ctx, ox, oy, f) { const t = f.t, fade = 1 - grow(t, dur - 0.4, dur); for (const h of hist) { const age = t - h.t; if (age > 0.6) continue; spr(ctx, HUMAN, h.x - ox, h.y - oy + 2, 2, rp, '#fff', (1 - age / 0.6) * 0.4 * fade, 1, h.fl); }
        ctx.globalAlpha = fade * (0.35 + 0.15 * Math.sin(t * 4)); pring(ctx, p.x - ox, p.y - oy, 11, rp[3], 1.4, 1, 5, 0, TAU, 2); for (let i = 0; i < 2; i++) { const an = t * 1.8 + i * Math.PI; px(ctx, p.x - ox + Math.cos(an) * 11, p.y - oy + Math.sin(an) * 5 - 2, 2, rp[4]); } ctx.globalAlpha = 1; const intro = 1 - grow(t, 0, 0.5); if (intro > 0) { ctx.globalAlpha = intro; pring(ctx, p.x - ox, p.y - oy, 8 + 26 * (1 - intro), rp[3], 1.3, 2, (8 + 26 * (1 - intro)) * 0.5); } ctx.globalAlpha = 1; } });
    m.burst({ x: p.x, y: p.y - 6, n: 10, speed: 26, up: 40, ramp: rp, shape: 'wisp', size: 1.5, life: 0.7, rx: 10 });
  },
};

export const proj = {
  // soul bolt: a small green soul with a hollow-eyed face and a flickering ectoplasm tail
  necromancer_a02: {
    draw(ctx, pr, x, y, t) { const a = pr.a, rp = RP.soul, ca = Math.cos(a), sa = Math.sin(a); for (let i = 7; i >= 1; i--) { const u = i / 7, wob = Math.sin(t * 25 + i) * 1.2; ctx.globalAlpha = 0.85 - u * 0.7; pdisc(ctx, x - ca * i * 2 - sa * wob, y - sa * i * 2 + ca * wob, Math.max(1, Math.round(3 * (1 - u * 0.6))), rp[1 + (u < 0.4 ? 1 : 0)]); } ctx.globalAlpha = 1; pdisc(ctx, x, y, 4, rp[1]); pdisc(ctx, x, y, 3, rp[3]); px(ctx, x - 2 + ca, y - 1 + sa, 1, '#04201c'); px(ctx, x + 1 + ca, y - 1 + sa, 1, '#04201c'); px(ctx, x - 1, y + 1, 2, '#04201c'); px(ctx, x - 2, y - 3, 1, rp[4]); },
    trail(g, pr, dt) { trail(g, pr, dt, 0.04, (m, p, back) => m.burst({ x: p.x, y: p.y, n: 1, a: back, spread: 0.7, speed: 14, ramp: RP.soul, shape: 'wisp', size: 1.5, life: 0.5, glow: 0.3 })); },
    impact(g, pr, x, y) { const m = g.fxm; m.burst({ x, y, n: 8, speed: 40, up: 30, ramp: RP.soul, shape: 'wisp', size: 1.5, life: 0.7 }); fx(m, { x, y, dur: 0.4, layer: 'front', el: 'dark', fn(ctx, ox, oy, f) { const k = f.k; ctx.globalAlpha = 1 - k; pdisc(ctx, x - ox, y - oy, Math.round(3 + 6 * k), RP.soul[3], 0.6); pring(ctx, x - ox, y - oy, 4 + 12 * ease.out(k), RP.soul[2], 1.2, 1); spr(ctx, GHOST, x - ox, y - oy - 8 * k + 6, 1, RP.soul, '#000', (1 - k) * 0.8, 1); ctx.globalAlpha = 1; } }); },
  },
  // death coil: a spinning corkscrew of violet and sickly-green energy around a bright core
  necromancer_a07: {
    draw(ctx, pr, x, y, t) { const a = pr.a, ca = Math.cos(a), sa = Math.sin(a), nx = -sa, ny = ca; for (let s = 0; s < 2; s++) for (let i = 0; i < 14; i++) { const u = i / 14, ph = t * 22 + s * Math.PI - u * 6, off = Math.sin(ph) * 4 * (1 - u * 0.4), dep = Math.cos(ph); ctx.globalAlpha = 1 - u * 0.8; px(ctx, x - ca * i * 1.6 + nx * off, y - sa * i * 1.6 + ny * off, dep > 0 ? 2 : 1, s ? RP.rot[3] : RP.void[4]); } ctx.globalAlpha = 1; pdisc(ctx, x, y, 3, RP.void[2]); pdisc(ctx, x, y, 2, RP.rot[4]); },
    trail(g, pr, dt) { trail(g, pr, dt, 0.03, (m, p, back) => m.burst({ x: p.x, y: p.y, n: 2, a: back, spread: 1.6, speed: 24, ramp: RP.void, shape: 'spark', life: 0.3 })); },
    impact(g, pr, x, y) { const m = g.fxm; fx(m, { x, y, dur: 0.5, layer: 'front', el: 'dark', fn(ctx, ox, oy, f) { const k = f.k; spr(ctx, SKULL, x - ox, y - oy - 6 - 6 * k, 2, RP.bone, RP.rot[3], (1 - k) * 0.95, 1); ctx.globalAlpha = 1 - k; for (let i = 0; i < 2; i++) { const r = 6 + 16 * ease.out(clamp(k * 1.4 - i * 0.25)); for (let q = 0; q < 40; q++) { const an = q / 40 * TAU; px(ctx, x - ox + Math.cos(an) * (r + Math.sin(an * 8 + f.t * 40) * 1.5), y - oy + Math.sin(an) * (r + Math.sin(an * 8 + f.t * 40) * 1.5) * 0.8, 1, i ? RP.void[3] : RP.rot[3]); } } ctx.globalAlpha = 1; } }); m.burst({ x, y, n: 8, speed: 60, ramp: RP.void, shape: 'spark', life: 0.35 }); },
  },
  // haunt: a pale ghost with a gaping mouth drifts through the air, tail rippling; it can pass through foes
  necromancer_a26: {
    draw(ctx, pr, x, y, t) { const a = pr.a, fl = Math.cos(a) >= 0 ? 1 : -1, bob = Math.sin(t * 14 + (pr.x || 0)) * 1.5; ctx.globalAlpha = 0.9; spr(ctx, GHOST, x, y + 6 + bob, 1, RP.ghost, '#0a1428', 0.92, 1, fl); ctx.globalAlpha = 0.35; pdisc(ctx, x, y + bob, 7, RP.ghost[2], 0.3); ctx.globalAlpha = 1; },
    trail(g, pr, dt) { trail(g, pr, dt, 0.05, (m, p, back) => m.burst({ x: p.x, y: p.y + 2, n: 1, a: back, spread: 0.6, speed: 10, ramp: RP.ghost, shape: 'smoke', size: 2, s1: 3, life: 0.45, glow: 0.1, g: 0 })); },
    impact(g, pr, x, y) { const m = g.fxm; fx(m, { x, y, dur: 0.45, layer: 'front', el: 'ice', fn(ctx, ox, oy, f) { const k = f.k; spr(ctx, GHOST, x - ox, y - oy + 6 - 8 * k, 1, RP.ghost, '#0a1428', (1 - k) * 0.9, 1); ctx.globalAlpha = 1 - k; pring(ctx, x - ox, y - oy, 4 + 14 * ease.out(k), RP.ghost[3], 1.2, 1); ctx.globalAlpha = 1; } }); m.burst({ x, y, n: 6, speed: 30, up: 30, ramp: RP.ghost, shape: 'wisp', size: 1.5, life: 0.6 }); },
  },
  // shadow bolt: a sharp black dart with a violet rim, dragging a smear of shadow
  necromancer_a27: {
    draw(ctx, pr, x, y, t) { const a = pr.a, ca = Math.cos(a), sa = Math.sin(a), nx = -sa, ny = ca, vp = RP.void; for (let i = 0; i < 12; i++) { const u = i / 12, w = Math.round(3 * Math.sin(Math.min(1, u * 1.4 + 0.1) * Math.PI * 0.5) * (1 - u * 0.5)); ctx.globalAlpha = 1 - u * 0.75; for (let j = -w; j <= w; j++) { ctx.fillStyle = Math.abs(j) >= w ? vp[3] : vp[0]; ctx.fillRect(Math.round(x - ca * (i - 3) + nx * j), Math.round(y - sa * (i - 3) + ny * j), 1, 1); } } ctx.globalAlpha = 1; for (let i = 0; i < 5; i++) px(ctx, x + ca * (4 - i) * 1.5 - 0.5, y + sa * (4 - i) * 1.5 - 0.5, 1, i === 0 ? vp[4] : vp[3]); },
    trail(g, pr, dt) { trail(g, pr, dt, 0.03, (m, p, back) => m.burst({ x: p.x, y: p.y, n: 1, a: back, spread: 0.9, speed: 16, ramp: ['#05020a', '#1a0a2c', '#2a1048', '#4a2080', '#7a38c8'], shape: 'smoke', size: 2, s1: 4, life: 0.4, glow: 0 })); },
    impact(g, pr, x, y) { const m = g.fxm; fx(m, { x, y, dur: 0.3, layer: 'front', el: 'dark', fn(ctx, ox, oy, f) { const k = f.k; ctx.globalAlpha = 1 - k; for (let i = 0; i < 8; i++) { const an = i / 8 * TAU + 0.3, L = (i % 2 ? 7 : 12) * ease.out(k * 2); pline(ctx, x - ox + Math.cos(an) * 2, y - oy + Math.sin(an) * 2, x - ox + Math.cos(an) * (2 + L), y - oy + Math.sin(an) * (2 + L), i % 2 ? 1 : 2, i % 2 ? RP.void[3] : RP.void[0]); } pdisc(ctx, x - ox, y - oy, Math.round(4 * (1 - k)) + 1, RP.void[4]); ctx.globalAlpha = 1; } }); m.burst({ x, y, n: 6, speed: 40, ramp: RP.void, shape: 'smoke', size: 2, s1: 4, life: 0.4, glow: 0 }); },
  },
};

{ const o = cast.necromancer_a30; cast.necromancer_a30 = c => { o(c); const { m, p } = c, rp = RP.soul; // Spirit Mend (heal): green soul-wisps spiral up the body for ~2s over a soft violet ring
  fx(m, { x: p.x, y: p.y, dur: 2.2, layer: 'front', el: 'dark', fn(ctx, o1, o2, f) { const t = f.t, x = p.x - o1, y = p.y - o2, e = clamp(t * 6) * clamp((2.2 - t) * 2); ctx.globalAlpha = e * .8; pring(ctx, x, y + 6, 15, rp[3], 1.2, 2, 7);
    for (let i = 0; i < 12; i++) { const u = (t * .7 + i / 12) % 1, a = u * 10 + i * .6, r = 13 - u * 5, hx = x + Math.cos(a) * r, hy = y + 6 - u * 38 + Math.sin(a) * 4; ctx.globalAlpha = e * Math.sin(u * Math.PI); ctx.fillStyle = i % 3 ? rp[3] : rp[4]; ctx.fillRect(Math.round(hx), Math.round(hy), 3, 3); ctx.fillStyle = rp[2]; ctx.fillRect(Math.round(hx - Math.cos(a + 1.5) * 3), Math.round(hy - Math.sin(a + 1.5) * 1.5), 2, 2); }
    ctx.globalAlpha = 1; } }); }; }
