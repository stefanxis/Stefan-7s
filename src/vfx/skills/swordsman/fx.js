// Swordsman-only Fx classes and drawing helpers. Every class is parametric but each skill composes them differently.
import { Fx, TAU, clamp, lerp, ease, ramp, px, pline, pdisc, pring } from '../../engine.js';
import { rampAt as C } from '../../shapes.js';

export { Fx, TAU, clamp, lerp, ease, ramp, px, pline, pdisc, pring, C };
export const GOLD = ['#3a2a08', '#b8801c', '#ffc83c', '#ffe890', '#ffffff'];
export const STEEL = ['#2c3040', '#6a7490', '#aeb8d0', '#e4eaf8', '#ffffff'];
export const BLOOD = ['#2a0408', '#7a0c18', '#c01830', '#ff4860', '#ffd0d8'];
export const SMOKE = ['#1c1a22', '#3a3844', '#5c5a68', '#8a8898', '#b8b6c4'];

/** scanline polygon fill (integer pixels) */
export function poly(ctx, pts, col) {
  ctx.fillStyle = col; let y0 = 1e9, y1 = -1e9; for (const p of pts) { if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; }
  const n = pts.length;
  for (let y = Math.round(y0); y <= Math.round(y1); y++) {
    const xs = []; const yy = y + 0.5;
    for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; if ((a[1] <= yy && b[1] > yy) || (b[1] <= yy && a[1] > yy)) xs.push(a[0] + (yy - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); }
    xs.sort((p, q) => p - q);
    for (let j = 0; j + 1 < xs.length; j += 2) { const x0 = Math.round(xs[j]); ctx.fillRect(x0, y, Math.max(1, Math.round(xs[j + 1]) - x0), 1); }
  }
}
export const rotPts = (pts, a, x, y) => { const c = Math.cos(a), s = Math.sin(a); return pts.map(([px_, py_]) => [x + px_ * c - py_ * s, y + px_ * s + py_ * c]); };

/** small pixel sword along angle a from (x,y): len px */
export function sword(ctx, x, y, a, len, rp, alpha = 1) {
  ctx.globalAlpha = alpha;
  poly(ctx, rotPts([[0, -1.6], [len * 0.82, -1.6], [len, 0], [len * 0.82, 1.6], [0, 1.6]], a, x, y), C(rp, 0.55));
  poly(ctx, rotPts([[1, -0.6], [len * 0.84, -0.6], [len * 0.97, 0], [len * 0.84, 0.6], [1, 0.6]], a, x, y), C(rp, 0.99));
  poly(ctx, rotPts([[-0.5, -3.6], [1.5, -3.6], [1.5, 3.6], [-0.5, 3.6]], a, x, y), C(GOLD, 0.6));
  poly(ctx, rotPts([[-4, -1], [-0.5, -1], [-0.5, 1], [-4, 1]], a, x, y), C(GOLD, 0.25));
  ctx.globalAlpha = 1;
}

/** Generic band sweep along a circle or custom path. o: x,y,angle,r,arc,dir,th,dur,el|ramp, prof, jag, rim, path(u)->{x,y,n}, spark */
export class Arc extends Fx {
  constructor(m, o) { super(o, o.dur || 0.28); this.rp = o.ramp || ramp(o.el); this.m = m; this.acc = 0; }
  head() { return ease.out4(clamp(this.k * (this.options.fast || 1.7))); }
  pos(u) {
    const o = this.options, dir = o.dir || 1;
    if (o.path) return o.path(u);
    const a = (o.angle || 0) - dir * (o.arc || 1.8) / 2 + dir * (o.arc || 1.8) * u; return { x: o.x + Math.cos(a) * (o.r || 40), y: o.y + Math.sin(a) * (o.r || 40), n: a };
  }
  tick(dt) {
    const o = this.options; if (!o.spark) return; this.acc += dt * (o.spark.rate || 30); const hd = this.head();
    while (this.acc >= 1) { this.acc -= 1; if (this.t > this.dur * 0.75) break; const u = clamp(hd - this.R() * 0.15), p = this.pos(u), s = o.spark;
      this.m.emit({ x: p.x, y: p.y, vx: Math.cos(p.n) * (s.v || 30) + (this.R() - .5) * 20, vy: Math.sin(p.n) * (s.v || 30) + (this.R() - .5) * 20 + (s.up ? -s.up : 0), g: s.g || 0, drag: 2, life: s.life || 0.3, s0: s.size || 1, ramp: s.ramp || this.rp, shape: s.shape || 'px', glow: .4 }); }
  }
  draw(ctx, ox, oy) {
    const o = this.options, th = o.th || 8, k = this.k, head = this.head(), rp = this.rp, r = o.r || 40, arc = o.arc || 1.8, steps = Math.ceil(r * arc / 1.1), tail = o.tail || 0.45;
    for (let i = 0; i <= steps; i++) {
      const u = i / steps; if (u > head) break; const age = head - u, fade = 1 - age * tail - Math.max(0, k - 0.55) * 2.2; if (fade <= 0) continue;
      const pr = o.prof ? o.prof(u) : Math.sin(Math.PI * Math.min(1, u * 0.9 + 0.05)); const w = Math.max(1, Math.round(th * pr * (0.3 + 0.7 * fade)));
      const p = this.pos(u), cn = Math.cos(p.n), sn = Math.sin(p.n), nz = o.jag ? (Math.sin(u * 38 + this.t * 34) + Math.sin(u * 15 - this.t * 21) * 0.8) * o.jag * (0.3 + age * 2) : 0;
      for (let j = 0; j < w; j++) {
        const t = w === 1 ? 1 : j / (w - 1), rr = (j - w + 1) + nz, v = ((o.rim ? (t > 0.8 ? 1 : 0.22 + t * 0.4) : 0.2 + 0.8 * t) * (0.45 + 0.55 * fade)) + (age < 0.05 ? 0.3 : 0);
        if (o.dash && ((i + j) % o.dash === 0) && age > 0.1) continue;
        ctx.fillStyle = C(rp, clamp(v, 0, 0.99)); ctx.fillRect(Math.round(p.x - ox + cn * rr), Math.round(p.y - oy + sn * rr), 1, 1);
      }
      if (w > 4) { ctx.globalAlpha = 0.25 * fade; ctx.fillStyle = C(rp, 0.2); ctx.fillRect(Math.round(p.x - ox + cn * (nz + 1)), Math.round(p.y - oy + sn * (nz + 1)), 1, 1); ctx.globalAlpha = 1; }
    }
  }
}

/** straight tapered slash line from (x,y) to (tx,ty): th, dur, jag, el|ramp, hold(secs the scar stays) */
export class Line extends Fx {
  constructor(m, o) { super(o, o.dur || 0.22); this.rp = o.ramp || ramp(o.el); }
  draw(ctx, ox, oy) {
    const o = this.options, k = this.k, dx = o.tx - o.x, dy = o.ty - o.y, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, nx = -uy, ny = ux, head = ease.out4(clamp(k * 3)), tail = ease.in(clamp((k - 0.2) / 0.8)) * 0.6, th = o.th || 5, n = Math.round(L);
    for (let i = Math.round(n * tail); i < n * head; i++) {
      const u = i / n, w = Math.max(1, Math.round(th * Math.sin(Math.PI * u) ** 0.7 * (1 - k * 0.7))), nz = o.jag ? Math.sin(u * 30 + this.t * 40) * o.jag : 0;
      for (let j = -w; j <= w; j++) { const t = 1 - Math.abs(j) / (w + 0.5); ctx.globalAlpha = clamp(1.5 - k * 1.3); ctx.fillStyle = C(this.rp, clamp(t * 0.95, 0.05, 0.99)); ctx.fillRect(Math.round(o.x - ox + ux * i + nx * (j * 0.5 + nz)), Math.round(o.y - oy + uy * i + ny * (j * 0.5 + nz)), 1, 1); }
    }
    ctx.globalAlpha = 1;
  }
}

/** thrust: spearhead + shaft shock lines. o: x,y,angle,len,w,dur, blunt (0..1), lines */
export class Spear extends Fx {
  constructor(m, o) { super(o, o.dur || 0.26); this.rp = o.ramp || ramp(o.el); this.m = m; this.puff = 0; }
  tick() { const o = this.options; if (o.puff && this.k < 0.5 && this.R() < o.puff) { const d = this.R() * o.len * ease.out4(clamp(this.k * 3)); this.m.emit({ x: o.x + Math.cos(o.angle) * d, y: o.y + Math.sin(o.angle) * d + 4, vx: 0, vy: -8, life: .3, s0: 2, s1: 4, ramp: o.puffRamp || SMOKE, shape: 'smoke', glow: 0 }); } }
  draw(ctx, ox, oy) {
    const o = this.options, a = o.angle, L = o.len, w = o.w || 5, k = this.k, head = ease.out4(clamp(k * 2.6)) * L, tailK = ease.in(clamp((k - 0.28) / 0.72)) * L, x = o.x - ox, y = o.y - oy, rp = this.rp, fade = clamp(1.6 - k * 1.5);
    ctx.globalAlpha = fade;
    // streak body (tapered quad from tail to head)
    const t0 = Math.min(tailK, head - 2);
    poly(ctx, rotPts([[t0, -w * 0.15], [head - w * 1.4, -w], [head, 0], [head - w * 1.4, w], [t0, w * 0.15]], a, x, y), C(rp, 0.4));
    poly(ctx, rotPts([[t0, -w * 0.05], [head - w * 1.4, -w * 0.5], [head, 0], [head - w * 1.4, w * 0.5], [t0, w * 0.05]], a, x, y), C(rp, 0.8));
    pline(ctx, x + Math.cos(a) * t0, y + Math.sin(a) * t0, x + Math.cos(a) * head, y + Math.sin(a) * head, 1, C(rp, 0.99));
    // speed lines
    for (let i = 0; i < (o.lines ?? 4); i++) { const off = (i - (o.lines ?? 4) / 2 + 0.5) * (w * 0.9), s0 = head * (0.1 + 0.15 * i), s1 = head * (0.75 - 0.08 * i); pline(ctx, x + Math.cos(a) * s0 - Math.sin(a) * off, y + Math.sin(a) * s0 + Math.cos(a) * off, x + Math.cos(a) * s1 - Math.sin(a) * off, y + Math.sin(a) * s1 + Math.cos(a) * off, 1, C(rp, 0.55)); }
    ctx.globalAlpha = 1;
  }
}

/** orbiting / follower items drawn around a followed target. kinds: blade plate crystal rock */
export class Orbit extends Fx {
  constructor(m, o) { super(o, o.dur || 3); this.rp = o.ramp || ramp(o.el); this.m = m; this.follow = o.follow; this.hist = []; }
  tick(dt) { const o = this.options; if (o.follow) { o.x = o.follow.x; o.y = o.follow.y + (o.dy ?? 0); } if (o.trail) { this.hist.unshift(this.t); if (this.hist.length > 5) this.hist.pop(); } }
  itemAt(i, t) { const o = this.options, n = o.n || 4, a = o.phase0 + i / n * TAU + t * (o.spin || 1.5), rr = o.rad + (o.wob ? Math.sin(t * o.wob + i) * 2 : 0); return { a, x: Math.cos(a) * rr, y: Math.sin(a) * rr * (o.flat ?? 0.7) + (o.lift || 0) }; }
  draw(ctx, ox, oy) {
    const o = this.options, x = o.x - ox, y = o.y - oy, rp = this.rp, n = o.n || 4, fade = clamp(Math.min(this.t * 6, (this.dur - this.t) * 3));
    o.phase0 = o.phase0 || 0;
    const items = []; for (let i = 0; i < n; i++) items.push([i, this.itemAt(i, this.t)]);
    items.sort((p, q) => p[1].y - q[1].y);
    for (const [i, it] of items) {
      const back = it.y < (o.lift || 0) - 1; ctx.globalAlpha = fade * (back ? 0.55 : 1);
      if (o.trail) for (let h = o.trail; h >= 1; h--) { const tt = this.t - h * 0.035, p2 = this.itemAt(i, tt); ctx.globalAlpha = fade * (0.5 - h * 0.08); px(ctx, x + p2.x - 1, y + p2.y - 1, 2, C(rp, 0.3 + (o.trail - h) * 0.1)); }
      ctx.globalAlpha = fade * (back ? 0.55 : 1);
      const bx = x + it.x, by = y + it.y;
      switch (o.kind) {
        case 'blade': sword(ctx, bx, by, it.a + Math.PI / 2 + (o.tilt || 0), o.size || 9, rp, fade * (back ? 0.6 : 1)); break;
        case 'plate': poly(ctx, rotPts([[-2.5, -5], [2.5, -5], [3, 5], [-3, 5]], 0, bx, by), C(STEEL, 0.35)); poly(ctx, rotPts([[-1.5, -4], [1.5, -4], [2, 3], [-2, 3]], 0, bx, by), C(STEEL, 0.75)); ctx.fillStyle = C(GOLD, 0.8); ctx.fillRect(Math.round(bx - 1), Math.round(by - 1), 2, 2); ctx.fillRect(Math.round(bx - 3), Math.round(by - 5), 6, 1); break;
        case 'crystal': { const h = o.size || 8; poly(ctx, [[bx, by - h], [bx + 3, by - 1], [bx, by + 3], [bx - 3, by - 1]], C(rp, 0.35)); poly(ctx, [[bx, by - h + 1], [bx + 1.5, by - 1], [bx, by + 1], [bx - 2, by - 1]], C(rp, 0.8)); px(ctx, bx - 1, by - h * 0.6, 1, '#fff'); break; }
        case 'rock': { const s = o.size || 4; ctx.fillStyle = C(rp, 0.25); ctx.fillRect(Math.round(bx - s), Math.round(by - s + 1), s * 2, s * 2 - 1); ctx.fillStyle = C(rp, 0.6); ctx.fillRect(Math.round(bx - s + 1), Math.round(by - s + 1), s * 2 - 2, s - 1); ctx.fillStyle = C(rp, 0.95); ctx.fillRect(Math.round(bx - s + 1), Math.round(by - s + 1), s - 1, 1); break; }
        case 'star': { const tw = Math.sin(this.t * 14 + i * 2) > 0 ? 2 : 1; ctx.fillStyle = C(rp, 0.95); ctx.fillRect(Math.round(bx - tw), Math.round(by), tw * 2 + 1, 1); ctx.fillRect(Math.round(bx), Math.round(by - tw), 1, tw * 2 + 1); break; }
        default: px(ctx, bx, by, 2, C(rp, 0.9));
      }
    }
    ctx.globalAlpha = 1;
  }
}

/** rising icon aura around follower: kinds chevron, shield, plus, streak. Items are drawn directly (no particle cap use). */
export class Aura extends Fx {
  constructor(m, o) { super(o, o.dur || 3); this.rp = o.ramp || ramp(o.el); this.items = []; this.acc = 0; this.pv = null; this.m = m; }
  tick(dt) {
    const o = this.options; if (o.follow) { o.x = o.follow.x; o.y = o.follow.y; }
    this.acc += dt * (o.rate || 6) * (this.dur - this.t > 0.5 ? 1 : 0); let mvx = 0, mvy = 0; if (this.pv) { mvx = o.x - this.pv.x; mvy = o.y - this.pv.y; } this.pv = { x: o.x, y: o.y }; this.mv = { x: mvx, y: mvy };
    while (this.acc >= 1) { this.acc -= 1; const R = this.R, a = R() * TAU, d = (o.spread || 10) * (0.4 + R() * 0.6); const it = { x: Math.cos(a) * d, y: Math.sin(a) * d * 0.5 + (o.y0 ?? 4), vy: o.vy ?? -22, age: 0, life: o.life || 0.9, s: 0.7 + R() * 0.6 }; if (o.kind === 'streak') { const sp = Math.hypot(mvx, mvy); if (sp < 0.2) continue; it.dx = -mvx / sp; it.dy = -mvy / sp; it.x = (R() - 0.5) * 6; it.y = 4 + (R() - 0.5) * 12; it.vy = 0; it.life = 0.28; it.len = 6 + R() * 8; } this.items.push(it); }
    for (let i = this.items.length - 1; i >= 0; i--) { const it = this.items[i]; it.age += dt; it.y += it.vy * dt; if (it.dx != null) { it.x += it.dx * 40 * dt; it.y += it.dy * 40 * dt; } if (it.age >= it.life) this.items.splice(i, 1); }
  }
  draw(ctx, ox, oy) {
    const o = this.options, x = o.x - ox, y = o.y - oy, rp = this.rp;
    for (const it of this.items) {
      const k = it.age / it.life, bx = Math.round(x + it.x), by = Math.round(y + it.y); ctx.globalAlpha = k < 0.2 ? k * 5 : 1 - (k - 0.2) / 0.8; const c1 = C(rp, 0.55 + 0.4 * (1 - k)), c2 = C(rp, 0.95);
      switch (o.kind) {
        case 'chevron': { const w = Math.round(4 * it.s) + 2; for (let q = 0; q < 3; q++) { const yy = by + q * 3; for (let j = 0; j <= w; j++) { ctx.fillStyle = q ? c1 : c2; ctx.fillRect(bx - j, yy + j, 2, 1); ctx.fillRect(bx + j, yy + j, 2, 1); } } break; }
        case 'shield': poly(ctx, [[bx - 3, by - 3], [bx + 3, by - 3], [bx + 3, by], [bx, by + 4], [bx - 3, by]], c1); poly(ctx, [[bx - 2, by - 2], [bx + 2, by - 2], [bx + 2, by], [bx, by + 2], [bx - 2, by]], c2); break;
        case 'plus': ctx.fillStyle = c2; ctx.fillRect(bx - 2, by, 5, 1); ctx.fillRect(bx, by - 2, 1, 5); break;
        case 'streak': pline(ctx, bx, by, bx + it.dx * it.len, by + it.dy * it.len, 1, c2); break;
        case 'flame': ctx.fillStyle = c1; ctx.fillRect(bx, by, 2, 3); ctx.fillStyle = c2; ctx.fillRect(bx, by + 1, 1, 2); break;
        default: px(ctx, bx, by, 2, c2);
      }
    }
    ctx.globalAlpha = 1;
  }
}

/** ground-circle telegraph with cracks: o: x,y,r,dur,el, cracks(n), fill */
export class Tele extends Fx {
  constructor(m, o) { super(o, o.dur || 0.6); this.rp = o.ramp || ramp(o.el); this.m = m; this.cr = makeCracks(this.R, o.cracks || 0, o.r, o.crackJag || 7); this.layer = 'back'; }
  tick() { const o = this.options; if (o.spark && this.R() < o.spark) { const a = this.R() * TAU; this.m.emit({ x: o.x + Math.cos(a) * o.r * 0.9, y: o.y + Math.sin(a) * o.r * 0.9, vx: 0, vy: -30 - this.R() * 20, life: .4, s0: 1, ramp: this.rp, shape: o.sparkShape || 'px', glow: .5 }); } }
  draw(ctx, ox, oy) {
    const o = this.options, x = o.x - ox, y = o.y - oy, k = this.k, r = o.r, rp = this.rp, pulse = 0.6 + 0.4 * Math.sin(this.t * (o.pulse || 14)), fade = clamp((this.dur - this.t) * 8);
    ctx.globalAlpha = 0.9 * fade; pring(ctx, x, y, r, C(rp, 0.55 + pulse * 0.4), 1.2, 1, r * (o.flat ?? 1));
    if (o.fill) { ctx.globalAlpha = 0.18 * fade; pdisc(ctx, x, y, Math.round(r * ease.out(k)), C(rp, 0.3), 0.3); }
    if (o.inner) { ctx.globalAlpha = 0.9 * fade; const ir = r * (1 - ease.in(k)) * 0.9; pring(ctx, x, y, ir, C(rp, 0.95), 1.3, 1, ir * (o.flat ?? 1)); }
    ctx.globalAlpha = fade; drawCracks(ctx, this.cr, x, y, ease.out(k) * (o.crackReach || 1), 1, rp, 0.9);
    ctx.globalAlpha = 1;
  }
}
export function makeCracks(R, n, r, jag = 7) {
  const out = []; for (let i = 0; i < n; i++) { const a0 = i / n * TAU + (R() - .5) * 0.4, pts = [[0, 0]]; let a = a0, d = 0; const L = r * (0.7 + R() * 0.35); while (d < L) { d += 5 + R() * jag; a += (R() - .5) * 0.7; pts.push([Math.cos(a) * d, Math.sin(a) * d * 0.85]); } out.push(pts); } return out;
}
export function drawCracks(ctx, cr, x, y, reach, wmax, rp, bright) {
  for (const pts of cr) { const upto = Math.floor(pts.length * clamp(reach)); for (let i = 1; i <= upto && i < pts.length; i++) { pline(ctx, x + pts[i - 1][0], y + pts[i - 1][1], x + pts[i][0], y + pts[i][1], wmax + (i < 3 ? 1 : 0), C(rp, 0.35)); pline(ctx, x + pts[i - 1][0], y + pts[i - 1][1], x + pts[i][0], y + pts[i][1], 1, C(rp, bright)); } }
}

/** ground-persisting crack scar (opens, glows, fades): o: x,y,r,n,dur,el */
export class Scar extends Fx {
  constructor(m, o) { super(o, o.dur || 1); this.rp = o.ramp || ramp(o.el); this.cr = makeCracks(this.R, o.n || 7, o.r, o.jag || 7); this.layer = 'back'; }
  draw(ctx, ox, oy) { const o = this.options, k = this.k, x = o.x - ox, y = o.y - oy, fade = 1 - ease.in(clamp((k - 0.35) / 0.65)); ctx.globalAlpha = fade; drawCracks(ctx, this.cr, x, y, ease.out4(clamp(k * 6)), 2, this.rp, 0.6 + 0.4 * (1 - k)); ctx.globalAlpha = 1; }
}

/** lune (crescent moon) flying along angle. o: x,y,angle,R,d,dist,dur */
export class Moon extends Fx {
  constructor(m, o) { super(o, o.dur || 0.35); this.rp = o.ramp || ramp(o.el); this.m = m; }
  tick() { const o = this.options; if (this.R() < 0.8) { const p = this.cp(); this.m.emit({ x: p.x - Math.cos(o.angle) * 4 + (this.R() - .5) * 10, y: p.y - Math.sin(o.angle) * 4 + (this.R() - .5) * 10, vx: -Math.cos(o.angle) * 20, vy: -Math.sin(o.angle) * 20, life: .35, s0: 1, ramp: this.rp, shape: 'leaf', glow: .3, curl: 120, rot: 0, vr: 3, tw: this.R() * 6 }); } }
  cp() { const o = this.options, d = o.d0 + (o.dist - o.d0) * ease.out(clamp(this.k * 1.3)); return { x: o.x + Math.cos(o.angle) * d, y: o.y + Math.sin(o.angle) * d }; }
  draw(ctx, ox, oy) {
    const o = this.options, p = this.cp(), R = o.R, d = o.d, a = o.angle, k = this.k, fade = clamp(1.7 - k * 1.6), ca = Math.cos(a), sa = Math.sin(a), cx = p.x - ox, cy = p.y - oy, rp = this.rp;
    ctx.globalAlpha = fade; const n = Math.ceil(R + 2);
    for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) {
      const lx = i * ca + j * sa, ly = -i * sa + j * ca; // rotate into local (forward = +x)
      if (lx * lx + ly * ly > R * R) continue; const bx = lx + d, inner = bx * bx + ly * ly; if (inner < R * R) continue;
      const e = Math.sqrt(lx * lx + ly * ly) / R, tipDist = Math.abs(ly) / R; ctx.fillStyle = C(rp, clamp(0.35 + e * 0.5 + (1 - tipDist) * 0.15, 0, 0.99)); ctx.fillRect(Math.round(cx + i), Math.round(cy + j), 1, 1);
    }
    ctx.globalAlpha = 1;
  }
}

/** big falling sword (giant, from sky). o: x,y (tip landing), h (blade px), fall, el */
export class GiantSword extends Fx {
  constructor(m, o) { super(o, o.dur || 0.9); this.rp = o.ramp || ramp(o.el); this.layer = 'front'; }
  draw(ctx, ox, oy) {
    const o = this.options, fk = clamp(this.t / (o.fall || 0.8)), e = ease.in(fk), H = o.h || 90, drop = (1 - e) * (o.from || 220), x = o.x - ox, tipY = o.y - oy - drop, fade = this.t < o.fall ? 1 : clamp(1 - (this.t - o.fall) * 5), rp = this.rp, w = o.w || 9;
    ctx.globalAlpha = fade * (0.4 + 0.6 * fk);
    poly(ctx, [[x, tipY], [x + w, tipY - w * 1.6], [x + w, tipY - H], [x - w, tipY - H], [x - w, tipY - w * 1.6]], C(rp, 0.35));
    poly(ctx, [[x, tipY - 1], [x + w * 0.6, tipY - w * 1.5], [x + w * 0.6, tipY - H], [x - w * 0.6, tipY - H], [x - w * 0.6, tipY - w * 1.5]], C(rp, 0.7));
    ctx.fillStyle = C(rp, 0.99); ctx.fillRect(Math.round(x), Math.round(tipY - H), 1, Math.round(H - 2)); ctx.fillRect(Math.round(x - w * 0.3), Math.round(tipY - w * 1.4), 1, Math.round(H * 0.5));
    poly(ctx, [[x - w * 2.2, tipY - H], [x + w * 2.2, tipY - H], [x + w * 2.2, tipY - H - 3], [x - w * 2.2, tipY - H - 3]], C(GOLD, 0.7));
    ctx.fillStyle = C(GOLD, 0.35); ctx.fillRect(Math.round(x - 2), Math.round(tipY - H - 14), 4, 11);
    for (let i = 0; i < 6; i++) pline(ctx, x + (i - 2.5) * w * 0.5, tipY - H - 6 - i * 3, x + (i - 2.5) * w * 0.5, tipY - H - 40 - i * 6, 1, C(rp, 0.5));
    ctx.globalAlpha = 1;
  }
}

/** simple wing/flag/etc: banner on a pole next to follower */
export class Banner extends Fx {
  constructor(m, o) { super(o, o.dur || 8); this.rp = o.ramp || GOLD; this.follow = o.follow; }
  tick() { const o = this.options; if (o.follow) { o.x = o.follow.x + o.dx; o.y = o.follow.y + 2; } }
  draw(ctx, ox, oy) {
    const o = this.options, x = Math.round(o.x - ox), y = Math.round(o.y - oy), rp = this.rp, rise = ease.out(clamp(this.t * 3)), fade = clamp((this.dur - this.t) * 3), H = Math.round(34 * rise); ctx.globalAlpha = fade;
    ctx.fillStyle = '#4a3420'; ctx.fillRect(x, y - H, 1, H + 1); ctx.fillStyle = '#7a5a34'; ctx.fillRect(x + 1, y - H, 1, H); px(ctx, x - 1, y - H - 3, 3, C(rp, 0.95)); px(ctx, x, y - H - 5, 1, C(rp, 0.99));
    ctx.fillStyle = '#2a2018'; ctx.fillRect(x - 2, y, 5, 1);
    const fw = 20, fh = 13; for (let i = 0; i < fw * rise; i++) { const wave = Math.sin(i * 0.45 - this.t * 7) * (1 + i * 0.12), yy = y - H + 2 + wave, taper = i > fw - 5 ? (i - (fw - 5)) * 1.4 : 0;
      for (let j = Math.round(taper); j < fh - Math.round(taper * 0.2); j++) { ctx.fillStyle = j < 2 || j > fh - 3 ? C(rp, 0.95) : C(rp, 0.55 + 0.25 * Math.sin(i * 0.45 - this.t * 7)); ctx.fillRect(x + 2 + i, Math.round(yy + j), 1, 1); } }
    // emblem
    const ex = x + 2 + 8 * rise, ey = Math.round(y - H + 2 + 6); ctx.fillStyle = '#fff4c8'; ctx.fillRect(ex - 2, ey, 5, 1); ctx.fillRect(ex, ey - 2, 1, 5); ctx.globalAlpha = 1;
  }
}

/** wide forward half-ring pulse (shield-bash shock) */
export class Pulse extends Fx {
  constructor(m, o) { super(o, o.dur || 0.3); this.rp = o.ramp || ramp(o.el); }
  draw(ctx, ox, oy) { const o = this.options, k = this.k, r = o.r0 + (o.r - o.r0) * ease.out4(k), a = o.angle, half = o.half || 1.4; ctx.globalAlpha = 1 - k * k; pring(ctx, o.x - ox, o.y - oy, r, C(this.rp, 0.95 - k * 0.4), 1.1, k < 0.4 ? 2 : 1, r, a - half, a + half); if (o.thick) pring(ctx, o.x - ox, o.y - oy, r - 2, C(this.rp, 0.4), 1.2, 1, r - 2, a - half * 0.9, a + half * 0.9); ctx.globalAlpha = 1; }
}

/** kite shield polygon (shield bash / guard break). o: x,y,angle,scale,dur, crack(0..1 split), appear */
export class ShieldFx extends Fx {
  constructor(m, o) { super(o, o.dur || 0.5); this.rp = o.rampc || STEEL; }
  draw(ctx, ox, oy) {
    const o = this.options, k = this.k, s = o.scale || 1, a = o.angle || 0, x = o.x - ox, y = o.y - oy, rp = this.rp, sp = o.split ? ease.out(clamp((k - 0.25) / 0.6)) * (o.split) : 0, fade = o.split ? clamp(1.6 - k * 1.5) : clamp((1 - k) * 3);
    ctx.globalAlpha = fade; const pts = [[-8, -9], [2, -9], [8, -3], [8, 3], [2, 9], [-8, 9], [-9, 0]]; // local forward is +x: flat back, point at +x? use as kite facing +x
    const kite = [[-6, -8], [6, -8], [8, -2], [8, 4], [0, 10], [-8, 4], [-8, -2]].map(([u, v]) => [v * s, -u * s]);
    if (!sp) { poly(ctx, rotPts(kite, a, x, y), C(rp, 0.25)); poly(ctx, rotPts(kite.map(([u, v]) => [u * 0.8, v * 0.8]), a, x, y), C(rp, 0.6)); poly(ctx, rotPts([[-1, -6 * s], [1, -6 * s], [1, 6 * s], [-1, 6 * s]], a, x, y), C(GOLD, 0.85)); poly(ctx, rotPts([[-4 * s, -1], [4 * s, -1], [4 * s, 1], [-4 * s, 1]], a, x, y), C(GOLD, 0.85)); }
    else { const halves = [[[-6, -8], [0, -8], [-1, 0], [-8, 4], [-8, -2]], [[0, -8], [6, -8], [8, -2], [8, 4], [1, 0]], [[-8, 4], [-1, 0], [1, 0], [0, 10]], [[1, 0], [8, 4], [0, 10]]], vs = [[-1, -1], [1, -1], [-0.6, 1], [0.8, 1]];
      halves.forEach((pp, i) => { const pt = pp.map(([u, v]) => [(v + vs[i][1] * sp * 7) * s, -(u + vs[i][0] * sp * 7) * s]); const rr = rotPts(pt, a + vs[i][0] * sp * 0.4, x, y); poly(ctx, rr, C(rp, 0.3)); poly(ctx, rotPts(pt.map(([u, v]) => [u * 0.82, v * 0.82]), a + vs[i][0] * sp * 0.4, x, y), C(rp, 0.7)); }); }
    ctx.globalAlpha = 1;
  }
}
