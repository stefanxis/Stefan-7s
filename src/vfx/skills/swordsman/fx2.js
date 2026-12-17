// Swordsman-only Fx classes, part 2 (movement, beams, auras and one-off compositions).
import { Fx, TAU, clamp, lerp, ease, ramp, px, pline, pdisc, pring, C, GOLD, STEEL, BLOOD, SMOKE, poly, rotPts, sword, Scar, Moon } from './fx.js';
import { Ring } from '../../shapes.js';

const cos = Math.cos, sin = Math.sin;

/** Charge: chevron bow-wave glued to the player, speed lines, dust, impact ring at the end */
export class Charge extends Fx {
  constructor(m, o) { super(o, o.dur || 0.45); this.m = m; this.p = o.p; this.hist = []; this.acc = 0; this.rp = STEEL; this.sx = o.x; this.sy = o.y; m.add(new Ring(m, { x: o.x, y: o.y + 4, el: 'physical', r: 18, n: 1, flat: .5, dur: .3 })); }
  tick(dt) { const o = this.options, p = this.p; this.hist.unshift([p.x, p.y]); if (this.hist.length > 7) this.hist.pop(); this.acc += dt; if (this.acc > .03 && this.t < .4) { this.acc = 0; this.m.emit({ x: p.x + (this.R() - .5) * 6, y: p.y + 4, vx: -cos(o.angle) * 15, vy: -10 - this.R() * 10, life: .4, s0: 2, s1: 5, ramp: SMOKE, shape: 'smoke', glow: 0 }); }
    if (!this.landed && this.t >= .38) { this.landed = true; this.m.add(new Ring(this.m, { x: p.x + cos(o.angle) * 8, y: p.y + 4, el: 'physical', r: 26, n: 2, flat: .55, thick: 3, dur: .4 })); this.m.burst({ x: p.x + cos(o.angle) * 8, y: p.y, n: 10, a: o.angle, spread: 2, speed: 100, el: 'physical', shape: 'spark', life: .25 }); } }
  draw(ctx, ox, oy) {
    const o = this.options, a = o.angle, p = this.p, x = p.x - ox, y = p.y - 6 - oy, fade = clamp((this.dur - this.t) * 5), rp = this.rp;
    for (let i = 3; i < this.hist.length; i++) { const h = this.hist[i]; ctx.globalAlpha = fade * (0.5 - i * 0.06); pdisc(ctx, h[0] - ox, h[1] - 6 - oy, 5, C(rp, .4), .5); }
    ctx.globalAlpha = fade;
    for (let q = 0; q < 3; q++) { const d = 15 + q * 8, w = 12 - q * 2, tipx = x + cos(a) * d, tipy = y + sin(a) * d; ctx.globalAlpha = fade * (1 - q * .25);
      for (const s of [-1, 1]) pline(ctx, tipx, tipy, tipx - cos(a) * w * .9 - sin(a) * s * w, tipy - sin(a) * w * .9 + cos(a) * s * w, q ? 1 : 2, C(rp, .95 - q * .2)); }
    ctx.globalAlpha = fade * .7; for (let i = -2; i <= 2; i++) { const off = i * 4, L = 12 + (i & 1) * 8, st = -8 - Math.abs(i) * 2; pline(ctx, x + cos(a) * st - sin(a) * off, y + sin(a) * st + cos(a) * off, x + cos(a) * (st - L) - sin(a) * off, y + sin(a) * (st - L) + cos(a) * off, 1, C(rp, .6)); }
    ctx.globalAlpha = 1;
  }
}

/** Leap: parabolic jump with ghost silhouettes, tracking ground shadow, slam on landing */
export class Leap extends Fx {
  constructor(m, o) { super(o, o.dur || 0.85); this.m = m; this.T = 0.36; this.H = 30; m.burst({ x: o.x, y: o.y, n: 10, speed: 60, a: -Math.PI / 2, spread: 3.2, el: 'physical', shape: 'smoke', size: 2, s1: 4, life: .4, glow: 0, ramp: SMOKE }); m.add(new Ring(m, { x: o.x, y: o.y, el: 'physical', r: 16, n: 1, flat: .5, dur: .3 })); }
  gp(u) { const o = this.options; return { x: o.x + cos(o.angle) * o.len * u, y: o.y + sin(o.angle) * o.len * u, h: this.H * 4 * u * (1 - u) }; }
  tick() { const o = this.options; if (!this.landed && this.t >= this.T) { this.landed = true; const e = this.gp(1), m = this.m; m.add(new Ring(m, { x: e.x, y: e.y, el: 'physical', r: 34, n: 2, flat: .55, thick: 3, dur: .5 })); m.add(new Scar(m, { x: e.x, y: e.y, r: 24, n: 6, dur: .9, ramp: STEEL, jag: 5 })); m.burst({ x: e.x, y: e.y, n: 14, speed: 100, el: 'physical', shape: 'chunk', up: 60, ramp: SMOKE }); m.burst({ x: e.x, y: e.y, n: 10, speed: 60, el: 'physical', shape: 'smoke', size: 3, s1: 5, life: .6, glow: 0, ramp: SMOKE }); m.add(new Ring(m, { x: e.x, y: e.y - 14, el: 'physical', r: 18, n: 1, flat: .3, dur: .25 })); } }
  draw(ctx, ox, oy) {
    const u = clamp(this.t / this.T), rp = STEEL, fade = clamp((this.dur - this.t) * 5);
    if (u < 1) { const g = this.gp(u); ctx.globalAlpha = .4 * (1 - g.h / 40); pdisc(ctx, g.x - ox, g.y - oy + 6, Math.round(7 - g.h * .08), '#10101c', .6); }
    for (let i = 7; i >= 0; i--) { const uu = u - i * 0.055; if (uu <= 0) continue; const g = this.gp(Math.min(uu, 1)); ctx.globalAlpha = (.55 - i * .06) * (u < 1 ? 1 : fade); pdisc(ctx, g.x - ox, g.y - g.h - 4 - oy, Math.max(3, 9 - (i >> 1)), C(rp, .3 + (7 - i) * .08), .6); if (i === 0) { ctx.globalAlpha = 1; pline(ctx, g.x - ox, g.y - g.h - 14 - oy, g.x - ox + cos(this.options.angle) * 4, g.y - g.h + 2 - oy, 2, C(rp, .99)); } }
    ctx.globalAlpha = 1;
  }
}

/** Roll: tumbling coil afterimages along the path + invulnerability shimmer */
export class Roll extends Fx {
  constructor(m, o) { super(o, o.dur || 0.55); this.m = m; this.p = o.p; this.hist = []; this.acc = 0; this.hacc = 0; }
  tick(dt) { const p = this.p; this.hacc += dt; if (this.hacc > .035 && this.t < .45) { this.hacc = 0; this.hist.unshift({ x: p.x, y: p.y, t: this.t }); if (this.hist.length > 9) this.hist.pop(); } this.acc += dt; if (this.acc > .04 && this.t < .45) { this.acc = 0; this.m.emit({ x: p.x + (this.R() - .5) * 8, y: p.y + 4, vx: 0, vy: -8, life: .35, s0: 2, s1: 4, ramp: SMOKE, shape: 'smoke', glow: 0 }); } }
  draw(ctx, ox, oy) {
    const o = this.options, rp = STEEL, fade = clamp((this.dur - this.t) * 4);
    this.hist.forEach((h, i) => { const age = this.t - h.t, ph = h.t * 26; ctx.globalAlpha = fade * clamp(.8 - age * 2.2); pring(ctx, h.x - ox, h.y - 6 - oy, 12 - i * .4, C(rp, .9 - i * .07), 1.2, 2, (12 - i * .4) * .95, ph, ph + 4.4); });
    const p = this.p, x = p.x - ox, y = p.y - 6 - oy; if (this.t < .45) { ctx.globalAlpha = .85; const ph = this.t * 26; pring(ctx, x, y, 13, '#ffffff', 1.1, 2, 13, ph, ph + 4.6); pring(ctx, x, y, 17, C(rp, .55), 1.4, 1, 13, -ph * .7, -ph * .7 + 3.2, 3); }
    ctx.globalAlpha = 1;
  }
}

/** Gale: sinuous wind ribbons rush along the dash line, crescent blades spin off */
export class Gale extends Fx {
  constructor(m, o) { super(o, o.dur || 0.6); this.m = m; this.rp = ramp(o.el); this.slot = 0; this.n = Math.max(2, Math.round(o.len / 26)); m.add(new Ring(m, { x: o.x, y: o.y + 4, el: 'wind', r: 20, n: 1, flat: .5, dash: 3, dur: .35 })); }
  head() { return ease.out(clamp(this.t / .3)); }
  tick() { const o = this.options, h = this.head(); while (this.slot < this.n && (this.slot + .5) / this.n <= h) { const u = (this.slot + .5) / this.n, bx = o.x + cos(o.angle) * o.len * u, by = o.y + sin(o.angle) * o.len * u, side = this.slot % 2 ? 1 : -1;
      this.m.add(new Moon(this.m, { x: bx, y: by, angle: o.angle + side * Math.PI / 2, R: 9, d: 5, d0: 0, dist: 15, el: 'wind', dur: .3 })); this.slot++; }
    if (this.t < .4 && this.R() < .7) { const u = this.R() * h; this.m.emit({ x: o.x + cos(o.angle) * o.len * u + (this.R() - .5) * 8, y: o.y + sin(o.angle) * o.len * u + (this.R() - .5) * 8, vx: -cos(o.angle) * 20, vy: -10, life: .5, s0: 1, ramp: this.rp, shape: 'leaf', glow: .3, curl: 150, vr: 4, rot: 0, tw: this.R() * 6 }); }
    if (!this.endd && this.t > .28) { this.endd = true; const ex = o.x + cos(o.angle) * o.len, ey = o.y + sin(o.angle) * o.len; this.m.add(new Ring(this.m, { x: ex, y: ey, el: 'wind', r: 20, n: 2, flat: .7, dur: .4 })); this.m.burst({ x: ex, y: ey, n: 10, speed: 90, el: 'wind', shape: 'leaf', a: o.angle, spread: 2 }); } }
  draw(ctx, ox, oy) {
    const o = this.options, a = o.angle, h = this.head(), fade = clamp((this.dur - this.t) * 4) * clamp(1.4 - this.t * 1.2), nx = -sin(a), ny = cos(a), L = o.len;
    for (let r = 0; r < 3; r++) { ctx.globalAlpha = fade * (r === 0 ? 1 : .6); const col = C(this.rp, [.95, .65, .4][r]);
      for (let i = Math.round(L * h * Math.max(0, (this.t - .12) * 2)); i < L * h; i += 1) { const off = sin(i * .16 - this.t * 24 + r * 2.1) * (3 + r * 2) * Math.min(1, i / 20); ctx.fillStyle = col; ctx.fillRect(Math.round(o.x - ox + cos(a) * i + nx * off), Math.round(o.y - oy + sin(a) * i + ny * off), 1, 1); } }
    ctx.globalAlpha = 1;
  }
}

/** Rift: hairline cut opens into an arcane tear and closes again */
export class Rift extends Fx {
  constructor(m, o) { super(o, o.dur || 0.7); this.m = m; this.rp = ramp('arcane'); }
  open() { const t = this.t; return t < .08 ? 0 : t < .28 ? ease.out((t - .08) / .2) : ease.in(1 - clamp((t - .35) / .35)); }
  tick() { const o = this.options, op = this.open(); if (op > .3 && this.R() < .6) { const u = this.R(), s = this.R() < .5 ? -1 : 1, a = o.angle; this.m.emit({ x: o.x + cos(a) * o.len * u, y: o.y + sin(a) * o.len * u, vx: -sin(a) * s * 50, vy: cos(a) * s * 50 - 10, life: .5, s0: 2, ramp: this.rp, shape: 'star', glow: .6, drag: 1.5 }); } }
  draw(ctx, ox, oy) {
    const o = this.options, a = o.angle, L = o.len, x = o.x - ox, y = o.y - oy, g = ease.out4(clamp(this.t / .07)), op = this.open(), rp = this.rp, W = 7 * op, fade = clamp((this.dur - this.t) * 5);
    ctx.globalAlpha = fade; const n = L * g;
    if (W > .5) { const pts = [], ptsB = []; const N = 14; for (let i = 0; i <= N; i++) { const u = i / N, hw = Math.max(.6, W * Math.pow(sin(Math.PI * u), .6) * (1 + .15 * sin(i * 3 + this.t * 30))); pts.push([x + cos(a) * n * u - sin(a) * hw, y + sin(a) * n * u + cos(a) * hw]); ptsB.push([x + cos(a) * n * u + sin(a) * hw, y + sin(a) * n * u - cos(a) * hw]); }
      poly(ctx, [...pts, ...ptsB.reverse()], C(rp, .72)); const inner = []; const inB = []; for (let i = 0; i <= N; i++) { const u = i / N, hw = Math.max(.3, W * .7 * Math.pow(sin(Math.PI * u), .6)); inner.push([x + cos(a) * n * u - sin(a) * hw, y + sin(a) * n * u + cos(a) * hw]); inB.push([x + cos(a) * n * u + sin(a) * hw, y + sin(a) * n * u - cos(a) * hw]); } poly(ctx, [...inner, ...inB.reverse()], '#0a0414'); }
    pline(ctx, x, y, x + cos(a) * n, y + sin(a) * n, 1, '#ffffff'); ctx.globalAlpha = 1;
  }
}

/** Hammer: giant war hammer falls from the sky; lands at (x,y) at t=fall */
export class Hammer extends Fx {
  constructor(m, o) { super(o, o.dur || 0.7); }
  draw(ctx, ox, oy) {
    const o = this.options, k = clamp(this.t / o.fall), e = ease.in(k), drop = (1 - e) * (o.from || 180), x = o.x - ox, y = o.y - oy - drop, fade = this.t < o.fall ? 1 : clamp(1 - (this.t - o.fall) * 9);
    ctx.globalAlpha = fade * (.3 + .7 * k); const hw = 15, hh = 9;
    ctx.fillStyle = C(STEEL, .2); ctx.fillRect(Math.round(x - hw), Math.round(y - hh * 2), hw * 2, hh * 2); ctx.fillStyle = C(STEEL, .55); ctx.fillRect(Math.round(x - hw + 2), Math.round(y - hh * 2 + 2), hw * 2 - 4, hh * 2 - 4); ctx.fillStyle = C(STEEL, .95); ctx.fillRect(Math.round(x - hw + 2), Math.round(y - hh * 2 + 2), hw * 2 - 4, 2); ctx.fillRect(Math.round(x - hw + 2), Math.round(y - hh * 2 + 2), 2, hh * 2 - 4);
    ctx.fillStyle = C(GOLD, .6); ctx.fillRect(Math.round(x - hw - 2), Math.round(y - hh * 2 - 1), 3, hh * 2 + 2); ctx.fillRect(Math.round(x + hw - 1), Math.round(y - hh * 2 - 1), 3, hh * 2 + 2);
    ctx.fillStyle = '#5a3a20'; ctx.fillRect(Math.round(x - 1), Math.round(y - hh * 2 - 40), 3, 40); ctx.fillStyle = '#8a5a30'; ctx.fillRect(Math.round(x), Math.round(y - hh * 2 - 40), 1, 40);
    for (let i = 0; i < 5; i++) pline(ctx, x - hw + 4 + i * 6, y - hh * 2 - 4, x - hw + 4 + i * 6, y - hh * 2 - 16 - i % 2 * 10, 1, C(STEEL, .5)); ctx.globalAlpha = 1;
  }
}

/** Cloud: gathering storm cloud with lightning flicker */
export class Cloud extends Fx {
  constructor(m, o) { super(o, o.dur || 0.7); const R = this.R; this.bl = []; for (let i = 0; i < 9; i++) this.bl.push({ a: R() * TAU, d: R(), s: .35 + R() * .35 }); }
  draw(ctx, ox, oy) {
    const o = this.options, x = o.x - ox, y = o.y - oy, g = ease.out(clamp(this.t / .25)), r = o.r * g, fade = clamp((this.dur - this.t) * 6), fl = (this.t > .2 && Math.floor(this.t * 22) % 5 === 0) ? .9 : 0;
    ctx.globalAlpha = fade * .9; for (const b of this.bl) { const bx = x + cos(b.a) * b.d * r, by = y + sin(b.a) * b.d * r * .35, br = Math.round(b.s * r * .55); pdisc(ctx, bx, by + 2, br, '#1a1830'); pdisc(ctx, bx, by, br - 1, fl ? '#a0a0ff' : '#34304e'); pdisc(ctx, bx - 1, by - 2, Math.max(1, br - 4), fl ? '#e8e8ff' : '#4a4670', .7); }
    ctx.globalAlpha = 1;
  }
}

/** Funnel: stacked rotating cutting rings forming a tornado; o: r (ground radius px), h */
export class Funnel extends Fx {
  constructor(m, o) { super(o, o.dur || 1); this.rp = ramp('wind'); this.m = m; }
  tick() { const o = this.options; if (this.t < .8 && this.R() < .5) { const a = this.R() * TAU, hh = this.R(); this.m.emit({ x: o.x + cos(a) * o.r * (.3 + hh * .5), y: o.y - hh * o.h + sin(a) * 6, vx: -sin(a) * 60, vy: cos(a) * 20, life: .4, s0: 1, ramp: this.rp, shape: 'leaf', glow: .3, rot: 0, vr: 6, tw: this.R() * 6 }); } }
  draw(ctx, ox, oy) {
    const o = this.options, x = o.x - ox, y = o.y - oy, k = this.k, fade = clamp(Math.min(this.t * 8, (this.dur - this.t) * 4)), N = 7, grow = ease.out(clamp(this.t * 4));
    for (let i = 0; i < N; i++) { const f = i / (N - 1), r = (o.r * .22 + o.r * .72 * f * f) * grow, h = o.h * f * grow, sp = (i % 2 ? -1 : 1) * (7 + i), a0 = this.t * sp + i; ctx.globalAlpha = fade * (.55 + .45 * f); const flat = .3 + f * .12;
      pring(ctx, x, y - h, r, C(this.rp, .5 + f * .45), 1.1, f > .5 ? 2 : 1, r * flat, a0, a0 + TAU * .72); pring(ctx, x, y - h + 1, r, C(this.rp, .25), 1.5, 1, r * flat, a0 + .3, a0 + TAU * .5, 2); }
    ctx.globalAlpha = 1;
  }
}

/** Spin: bladed sweep(s) circling a follower; o: r, rev, blades, w */
export class Spin extends Fx {
  constructor(m, o) { super(o, o.dur || 0.55); this.rp = o.ramp || ramp(o.el); this.o_dy = -4; this.m = m; }
  draw(ctx, ox, oy) {
    const o = this.options, x = o.x - ox, y = o.y - oy, k = this.k, th = ease.io(clamp(k * 1.15)) * TAU * o.rev, fade = clamp((this.dur - this.t) * 7), n = o.blades || 1, fl = o.flat ?? .8, rp = this.rp;
    for (let b = 0; b < n; b++) { const off = b / n * TAU;
      for (let i = 0; i < 34; i++) { const tr = i / 34, a = th - tr * 2.2 + off, w = Math.max(1, Math.round(o.w * (1 - tr) * (.5 + .5 * Math.min(1, k * 6)))); ctx.globalAlpha = fade * (1 - tr) * .9; for (let j = 0; j < w; j++) { const r = o.r - j * .9; ctx.fillStyle = C(rp, clamp((1 - tr) * (1 - j / w * .5), 0, .99)); ctx.fillRect(Math.round(x + cos(a) * r), Math.round(y + sin(a) * r * fl), 1, 1); } }
      ctx.globalAlpha = fade; const a = th + off; sword(ctx, x + cos(a) * (o.r - 4), y + sin(a) * (o.r - 4) * fl, a, 15, rp, fade); }
    ctx.globalAlpha = 1;
  }
}

/** Spiral: blades spiralling outward with wind trails */
export class Spiral extends Fx {
  constructor(m, o) { super(o, o.dur || 0.75); this.rp = ramp('wind'); }
  pos(i, k) { const o = this.options, e = ease.out(k), a = i / o.n * TAU + o.turns * TAU * e, r = 6 + (o.r - 6) * e; return { x: cos(a) * r, y: sin(a) * r * .8, a }; }
  draw(ctx, ox, oy) {
    const o = this.options, x = o.x - ox, y = o.y - oy, fade = clamp((this.dur - this.t) * 5), rp = this.rp;
    for (let i = 0; i < o.n; i++) { for (let s = 10; s >= 1; s--) { const kk = this.k - s * .018; if (kk < 0) continue; const p = this.pos(i, kk); ctx.globalAlpha = fade * (1 - s / 11) * .8; ctx.fillStyle = C(rp, .3 + (1 - s / 10) * .6); ctx.fillRect(Math.round(x + p.x), Math.round(y + p.y), 2, 1); }
      const p = this.pos(i, this.k); sword(ctx, x + p.x, y + p.y, p.a + Math.PI / 2 + .5, 10, rp, fade); }
    ctx.globalAlpha = 1;
  }
}

/** Helix: two energy strands spiralling up around a follower */
export class Helix extends Fx {
  constructor(m, o) { super(o, o.dur || 1.2); this.o_dy = 0; this.rps = [ramp('holy'), ramp('nature')]; }
  draw(ctx, ox, oy) {
    const o = this.options, x = o.x - ox, y = o.y - oy, rise = ease.out(clamp(this.t / .5)), fade = clamp((this.dur - this.t) * 3);
    for (let s = 0; s < 2; s++) for (let j = 0; j < 56 * rise; j++) { const hgt = j * o.h / 56, ph = hgt * .22 - this.t * 6 + s * Math.PI, dep = sin(ph); ctx.globalAlpha = fade * (dep > 0 ? 1 : .5) * (1 - j / 70); ctx.fillStyle = C(this.rps[s], dep > 0 ? .9 : .5); const sz = dep > 0 ? 2 : 1; ctx.fillRect(Math.round(x + cos(ph) * o.r * (1 - hgt / (o.h * 2.4))), Math.round(y - hgt + dep * 2), sz, sz); }
    for (let i = 0; i < 4; i++) { const hgt = ((this.t * 30 + i * 11) % o.h), ph = i * 1.7; ctx.globalAlpha = fade * .8; ctx.fillStyle = C(this.rps[0], .95); ctx.fillRect(Math.round(x + cos(ph + this.t * 2) * (o.r + 3) - 1), Math.round(y - hgt), 3, 1); ctx.fillRect(Math.round(x + cos(ph + this.t * 2) * (o.r + 3)), Math.round(y - hgt - 1), 1, 3); }
    ctx.globalAlpha = 1;
  }
}

/** Siphon: beads of life flowing from a foe to the caster */
export class Siphon extends Fx {
  constructor(m, o) { super(o, o.dur || 0.75); this.rp = ramp(o.el); }
  draw(ctx, ox, oy) {
    const o = this.options, ex = o.end.x - ox, ey = o.end.y - 8 - oy, x0 = o.x - ox, y0 = o.y - oy, mx = (x0 + ex) / 2 + (ey - y0) * .3, my = (y0 + ey) / 2 - (ex - x0) * .3, fade = clamp((this.dur - this.t) * 4), rp = this.rp;
    const pt = u => { const a = (1 - u) ** 2, b = 2 * (1 - u) * u, c = u * u; return [a * x0 + b * mx + c * ex, a * y0 + b * my + c * ey]; };
    ctx.globalAlpha = fade * .6; for (let i = 0; i <= 40; i++) { const [px_, py_] = pt(i / 40); ctx.fillStyle = C(rp, .5); ctx.fillRect(Math.round(px_), Math.round(py_), 1, 1); }
    for (let i = 0; i < 7; i++) { const u = clamp(this.t * 1.6 - i * .1); if (u <= 0 || u >= 1) continue; const e = ease.in(u); for (let s = 0; s < 4; s++) { const [px_, py_] = pt(Math.max(0, e - s * .03)); ctx.globalAlpha = fade * (1 - s / 4); ctx.fillStyle = C(rp, .95 - s * .2); const sz = s ? 2 : 4; ctx.fillRect(Math.round(px_) - 1, Math.round(py_) - 1, sz, sz); } }
    ctx.globalAlpha = 1;
  }
}

/** Shout: concentric roar rings at the feet + three sound-wave arcs in front, flame-red */
export class Shout extends Fx {
  constructor(m, o) { super(o, o.dur || .6); this.rp = ramp('fire'); this.o_dy = -4; this.m = m; m.burst({ x: o.x + cos(o.a) * 10, y: o.y - 2 + sin(o.a) * 10, n: 10, a: o.a, spread: .9, speed: 90, el: 'fire', life: .35 }); }
  draw(ctx, ox, oy) {
    const o = this.options, x = o.x - ox, y = o.y - oy, fade = clamp((this.dur - this.t) * 4), rp = this.rp;
    for (let i = 0; i < 3; i++) { const kk = clamp((this.t - i * .08) / .4); if (kk <= 0) continue; const r = 14 + kk * (34 + i * 12); ctx.globalAlpha = fade * (1 - kk) ; pring(ctx, x, y + 10, r, C(rp, .95 - kk * .5), 1.1, 2, r * .45); }
    for (let i = 0; i < 3; i++) { const kk = clamp((this.t - .05 - i * .07) / .3); if (kk <= 0) continue; const r = 16 + i * 11 + kk * 14; ctx.globalAlpha = fade * (1 - kk * .7); pring(ctx, x, y, r, C(rp, .9 - i * .1), 1, 1, r, o.a - .5 - i * .08, o.a + .5 + i * .08); }
    ctx.globalAlpha = 1;
  }
}

/** Beacon: persistent pulse rings; taunt mode adds '!' marks and inward aggro streaks */
export class Beacon extends Fx {
  constructor(m, o) { super(o, o.dur || 5); this.rp = o.ramp || ramp(o.el || 'blood'); this.o_dy = 8; this.sl = []; for (let i = 0; i < 10; i++) this.sl.push({ a: this.R() * TAU, ph: i / 10 }); }
  draw(ctx, ox, oy) {
    const o = this.options, x = o.x - ox, y = o.y - oy, taunt = o.mode !== 'pulse', per = taunt ? .9 : 3, r = o.r, rp = this.rp, fade = clamp(Math.min(this.dur - this.t, 1) * 2);
    const pk = (this.t % per) / per; if (taunt || this.t > 0) { ctx.globalAlpha = fade * (1 - pk) * (taunt ? .8 : .6); pring(ctx, x, y, r * ease.out(pk), C(rp, .9 - pk * .4), 1.3, taunt ? 2 : 1, r * ease.out(pk) * .6); }
    if (taunt) {
      const pop = ease.back(clamp(this.t / .4)); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + .2, bx = Math.round(x + cos(a) * r * .95), by = Math.round(y + sin(a) * r * .95 * .6 - 4 * pop); ctx.globalAlpha = fade * clamp(pop); ctx.fillStyle = C(rp, .95); const hh = Math.round(8 * pop); ctx.fillRect(bx - 1, by - hh, 3, hh); ctx.fillStyle = '#ffe070'; ctx.fillRect(bx - 1, by + 2, 3, 3); }
      for (const s of this.sl) { const ph = (this.t * 1.5 + s.ph) % 1, rr = r * (1 - ph * .85), ex = x + cos(s.a) * rr, ey = y + sin(s.a) * rr * .6; ctx.globalAlpha = fade * (1 - ph) * .9; pline(ctx, ex, ey, ex - cos(s.a) * 14, ey - sin(s.a) * 8, 2, C(rp, .85)); ctx.fillStyle = C(rp, .99); ctx.fillRect(Math.round(ex) - 1, Math.round(ey) - 1, 4, 4); }
    }
    ctx.globalAlpha = 1;
  }
}

/** Ruin: a colossal sword-shaped beam of dark energy along the aim line */
export class Ruin extends Fx {
  constructor(m, o) { super(o, o.dur || 2.5); this.m = m; this.rp = ['#0a0212', '#2a0a48', '#6a1888', '#b048d0', '#ffffff']; this.o_dy = -4; this.o = o; m.add(new Ring(m, { x: o.x, y: o.y + 8, el: 'dark', r: 26, n: 2, flat: .5, dur: .5 })); }
  tick() { const o = this.options, a = o.angle, L = o.len * ease.out4(clamp(this.t * 9)); if (this.R() < .55 && this.t < this.dur - .2) { const u = this.R() * L, s = this.R() < .5 ? -1 : 1; this.m.emit({ x: o.x + cos(a) * u - sin(a) * s * 8, y: o.y + sin(a) * u + cos(a) * s * 8, vx: -sin(a) * s * 20, vy: -26 - this.R() * 20, life: .5, s0: 2, ramp: this.rp, shape: this.R() < .4 ? 'wisp' : 'px', glow: .6 }); }
    if (this.R() < .35 && this.t < this.dur - .2) this.m.emit({ x: o.x + cos(a) * L + (this.R() - .5) * 10, y: o.y + sin(a) * L + (this.R() - .5) * 10, vx: (this.R() - .5) * 80, vy: -40 - this.R() * 40, g: 120, life: .45, s0: 1, ramp: this.rp, shape: 'spark', glow: .5 }); }
  draw(ctx, ox, oy) {
    const o = this.options, a = o.angle, t = this.t, g = ease.out4(clamp(t * 9)), L = o.len * g, fade = clamp((this.dur - t) * 5), x = o.x - ox, y = o.y - oy, W = 8 * fade * (.9 + .1 * sin(t * 40)), rp = this.rp, ca = cos(a), sa = sin(a), nx = -sa, ny = ca;
    ctx.globalAlpha = fade;
    const prof = (u, k) => { const taper = u > .88 ? Math.max(0, 1 - (u - .88) / .12) : 1; const base = u < .06 ? .6 + u * 6 : 1; return W * k * taper * base; };
    for (const [k, ci] of [[1.5, .12], [1.1, .4], [.62, .72], [.28, .99]]) { const top = [], bot = []; for (let i = 0; i <= 18; i++) { const u = i / 18, hw = prof(u, k) * (1 + .05 * sin(u * 30 - t * 40)); top.push([x + ca * L * u + nx * hw, y + sa * L * u + ny * hw]); bot.push([x + ca * L * u - nx * hw, y + sa * L * u - ny * hw]); } ctx.globalAlpha = fade * (k > 1.2 ? .55 : 1); poly(ctx, [...top, ...bot.reverse()], C(rp, ci)); }
    ctx.globalAlpha = fade; for (let i = 0; i < 7; i++) { const u = ((t * .9 + i / 7) % 1), s = i % 2 ? 1 : -1, d = L * u, hw = prof(u, 1.1); ctx.fillStyle = C(rp, .99); const rx = Math.round(x + ca * d + nx * hw * .5 * s), ry = Math.round(y + sa * d + ny * hw * .5 * s); ctx.fillRect(rx - 1, ry, 3, 1); ctx.fillRect(rx, ry - 1, 1, 3); }
    pdisc(ctx, x, y, Math.round(W * 1.3), C(rp, .75), .5); pdisc(ctx, x, y, Math.round(W * .8), C(rp, .99)); pdisc(ctx, x + ca * L, y + sa * L, 3 + (t * 30 | 0) % 2, C(rp, .99));
    // guard crossbar at the hilt
    poly(ctx, [[x + nx * W * 1.9 - ca * 2, y + ny * W * 1.9 - sa * 2], [x + nx * W * 1.9 + ca * 3, y + ny * W * 1.9 + sa * 3], [x - nx * W * 1.9 + ca * 3, y - ny * W * 1.9 + sa * 3], [x - nx * W * 1.9 - ca * 2, y - ny * W * 1.9 - sa * 2]], C(GOLD, .6));
    ctx.globalAlpha = 1;
  }
}
