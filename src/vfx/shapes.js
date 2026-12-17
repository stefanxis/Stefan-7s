// Procedural shape effects. Each takes (m: VfxManager, o: options) and returns an Fx registered on m.
import { Fx, TAU, clamp, lerp, ease, ramp, rgba, px, pline, pdisc, pring, sigOf } from './engine.js';

const col = (rp, k) => rp[Math.max(0, Math.min(rp.length - 1, Math.floor(k * rp.length)))];
const R0 = o => o.ramp || ramp(o.el);

/** sweeping crescent slash: o.angle, r, arc, thick, dir(+1/-1), dur */
export class Crescent extends Fx {
  constructor(m, o) { super(o, o.dur || 0.26); this.rp = R0(o); this.m = m; }
  tick() { const o = this.options; if (this.t < this.dur * 0.7 && this.R() < (o.sparks ?? 0.6)) { const a = (o.angle || 0) + ((o.dir || 1) * (this.head() - 0.5) * (o.arc || 1.8)); this.m.burst({ x: o.x + Math.cos(a) * (o.r || 40), y: o.y + Math.sin(a) * (o.r || 40), n: 1, speed: 40, a, spread: 1.6, el: o.el, ramp: this.rp, life: .25, size: 1, glow: .3 }); } }
  head() { return ease.out4(clamp(this.k * 1.7)); }
  draw(ctx, ox, oy) {
    const o = this.options, r = o.r || 40, arc = o.arc || 1.8, dir = o.dir || 1, th = (o.thick || 7) * 1.5, k = this.k, head = this.head(), rp = this.rp;
    const cx = o.x - ox + Math.cos(o.angle || 0) * r * 0.22, cy = o.y - oy + Math.sin(o.angle || 0) * r * 0.22, a0 = (o.angle || 0) - dir * arc / 2, steps = Math.ceil(r * arc / 1.1);
    for (let i = 0; i <= steps; i++) {
      const u = i / steps; if (u > head) break; const age = head - u, fade = 1 - age * 1.05 - Math.max(0, k - 0.6) * 2.4; if (fade <= 0) continue;
      const a = a0 + dir * arc * u, w = Math.max(1, Math.round(th * Math.sin(Math.PI * Math.min(1, u * 0.9 + 0.08)) * (0.35 + 0.65 * fade)));
      if (w > 3) { ctx.globalAlpha = 0.3 * fade; ctx.fillStyle = col(rp, 0.15); for (let j = -2; j < w + 2; j += 1) ctx.fillRect(Math.round(cx + Math.cos(a) * (r + j - (w - 1) / 2)), Math.round(cy + Math.sin(a) * (r + j - (w - 1) / 2)), 1, 1); ctx.globalAlpha = 1; }
      for (let j = 0; j < w; j++) { const t = w === 1 ? 0.5 : j / (w - 1), rr = r + (j - (w - 1) / 2) - u * 2, bright = 1 - Math.abs(t - 0.5) * 1.5 + (age < 0.06 ? 0.5 : 0); ctx.fillStyle = col(rp, clamp(bright * (0.5 + fade * 0.5), 0, 0.99)); ctx.fillRect(Math.round(cx + Math.cos(a) * rr), Math.round(cy + Math.sin(a) * rr), 1, 1); if (w > 3 && j === 0) ctx.fillRect(Math.round(cx + Math.cos(a) * rr + 1), Math.round(cy + Math.sin(a) * rr), 1, 1); }
    }
  }
}

/** expanding ring(s): r (final radius), n rings, thick, dashed */
export class Ring extends Fx {
  constructor(m, o) { super(o, o.dur || 0.5); this.rp = R0(o); }
  draw(ctx, ox, oy) {
    const o = this.options, x = o.x - ox, y = o.y - oy, k = this.k, n = o.n || 1, rp = this.rp, dash = o.dash || 0, flat = o.flat ?? 1;
    for (let i = 0; i < n; i++) { const kk = clamp((k - i * 0.12) / (1 - i * 0.12)); if (kk <= 0) continue; const r = (o.r || 40) * ease.out4(kk) * (1 - i * 0.18), a = 1 - kk * kk; ctx.globalAlpha = clamp(a * 1.4);
      pring(ctx, x, y, r, col(rp, clamp(1 - kk * 0.9, 0, 0.99)), 1.2, (o.thick || 2) * (1 - kk * 0.6) >= 2 ? 2 : 1, r * flat, 0, TAU, dash); if ((o.thick || 2) >= 3) pring(ctx, x, y, r - 2, col(rp, 0.3), 1.4, 1, (r - 2) * flat); }
    ctx.globalAlpha = 1;
  }
}

/** straight streak/lance: angle, len, w */
export class Lance extends Fx {
  constructor(m, o) { super(o, o.dur || 0.22); this.rp = R0(o); }
  draw(ctx, ox, oy) {
    const o = this.options, a = o.angle || 0, L = (o.len || 60), k = this.k, head = ease.out4(clamp(k * 2.2)), tail = ease.in(clamp((k - 0.25) / 0.75)), w = o.w || 6, rp = this.rp, x = o.x - ox, y = o.y - oy;
    const x0 = x + Math.cos(a) * L * tail, y0 = y + Math.sin(a) * L * tail, x1 = x + Math.cos(a) * L * head, y1 = y + Math.sin(a) * L * head, nx = -Math.sin(a), ny = Math.cos(a);
    for (let j = -w; j <= w; j++) { const t = 1 - Math.abs(j) / (w + 0.5); if (t < 0.12) continue; ctx.globalAlpha = (1 - k * 0.7); ctx.fillStyle = col(rp, clamp(t * 0.95)); const ww = Math.max(0.2, t) ; pline(ctx, x0 + nx * j * 0.5, y0 + ny * j * 0.5, x1 + nx * j * 0.5 * ww, y1 + ny * j * 0.5 * ww, 1, ctx.fillStyle); }
    ctx.globalAlpha = 1; pdisc(ctx, x1, y1, Math.max(1, Math.round(w * 0.6 * (1 - k))), col(rp, 0.99));
  }
}

/** jagged bolt between two points (or from sky). o: x,y -> tx,ty, branches */
export class Bolt extends Fx {
  constructor(m, o) { super(o, o.dur || 0.3); this.rp = R0(o); this.build(); }
  build() { const o = this.options, R = this.R, pts = [[o.x, o.y]], dx = o.tx - o.x, dy = o.ty - o.y, L = Math.hypot(dx, dy), n = Math.max(3, Math.round(L / 9)), nx = -dy / (L || 1), ny = dx / (L || 1);
    for (let i = 1; i < n; i++) { const t = i / n, j = (R() - .5) * (o.jag ?? 14); pts.push([o.x + dx * t + nx * j, o.y + dy * t + ny * j]); } pts.push([o.tx, o.ty]); this.pts = pts;
    this.br = []; const nb = o.branches ?? 2; for (let b = 0; b < nb; b++) { const i = 1 + Math.floor(R() * (pts.length - 2)), a = Math.atan2(dy, dx) + (R() - .5) * 2, l = 10 + R() * 22; this.br.push([pts[i], [pts[i][0] + Math.cos(a) * l, pts[i][1] + Math.sin(a) * l]]); } }
  draw(ctx, ox, oy) {
    const k = this.k, rp = this.rp, fl = (Math.floor(this.t * 40) % 2) ? 1 : 0.7, a = clamp(1 - k * k) * fl; ctx.globalAlpha = a; const w = o => Math.max(1, Math.round((this.options.w || 3) * (1 - k)));
    const P = this.pts; for (let i = 0; i < P.length - 1; i++) { pline(ctx, P[i][0] - ox, P[i][1] - oy, P[i + 1][0] - ox, P[i + 1][1] - oy, w() + 2, col(rp, 0.35)); }
    for (let i = 0; i < P.length - 1; i++) pline(ctx, P[i][0] - ox, P[i][1] - oy, P[i + 1][0] - ox, P[i + 1][1] - oy, w(), col(rp, 0.8));
    for (let i = 0; i < P.length - 1; i++) pline(ctx, P[i][0] - ox, P[i][1] - oy, P[i + 1][0] - ox, P[i + 1][1] - oy, 1, '#ffffff');
    for (const [p, q] of this.br) pline(ctx, p[0] - ox, p[1] - oy, q[0] - ox, q[1] - oy, 1, col(rp, 0.7)); ctx.globalAlpha = 1;
  }
}

/** vertical column of light/fire/energy: h, w */
export class Pillar extends Fx {
  constructor(m, o) { super(o, o.dur || 0.55); this.rp = R0(o); this.m = m; }
  tick() { const o = this.options; if (this.k < .7) this.m.burst({ x: o.x, y: o.y, n: 1, rx: (o.w || 14), a: -Math.PI / 2, spread: .6, speed: 90, el: o.el, ramp: this.rp, life: .5, size: 2 }); }
  draw(ctx, ox, oy) {
    const o = this.options, x = o.x - ox, y = o.y - oy, H = o.h || 110, W = o.w || 14, k = this.k, rp = this.rp, grow = ease.out4(clamp(k * 4)), fade = 1 - ease.in(clamp((k - 0.45) / 0.55)), h = H * grow;
    for (let i = 0; i < h; i += 1) { const t = i / H, wob = Math.sin(i * 0.3 + this.t * 30) * 1.2, ww = (W * (0.55 + 0.45 * Math.sin(Math.min(1, t) * 1.6)) + wob) * fade; if (ww < 1) continue; const yy = y - i;
      ctx.fillStyle = col(rp, 0.3); ctx.globalAlpha = 0.55 * fade; ctx.fillRect(Math.round(x - ww), yy, Math.round(ww * 2), 1); ctx.globalAlpha = fade; ctx.fillStyle = col(rp, 0.75); ctx.fillRect(Math.round(x - ww * 0.55), yy, Math.round(ww * 1.1), 1); ctx.fillStyle = col(rp, 0.99); ctx.fillRect(Math.round(x - ww * 0.22), yy, Math.max(1, Math.round(ww * 0.44)), 1); }
    ctx.globalAlpha = 1; pring(ctx, x, y, W * (0.8 + k * 1.2), col(rp, 0.7), 1.3, 1, W * (0.8 + k * 1.2) * 0.5);
  }
}

/** spikes erupting from ground along a ring/line/cluster. mode: 'ring'|'line'|'field' */
export class Spikes extends Fx {
  constructor(m, o) { super(o, o.dur || 0.6); this.rp = R0(o); this.sp = []; const R = this.R, n = o.n || 10, mode = o.mode || 'field', r = o.r || 40;
    for (let i = 0; i < n; i++) { let x, y; if (mode === 'ring') { const a = i / n * TAU; x = Math.cos(a) * r; y = Math.sin(a) * r; } else if (mode === 'line') { const d = (i + 1) / n * (o.len || 80); x = Math.cos(o.angle || 0) * d + (R() - .5) * 6; y = Math.sin(o.angle || 0) * d + (R() - .5) * 6; } else { const a = R() * TAU, d = Math.sqrt(R()) * r; x = Math.cos(a) * d; y = Math.sin(a) * d; }
      this.sp.push({ x, y, h: (o.h || 14) * (0.6 + R() * .8), w: 2 + R() * 2.5, d: mode === 'line' ? i / n * 0.35 : R() * 0.18 }); } this.m = m; }
  draw(ctx, ox, oy) {
    const o = this.options, rp = this.rp, k = this.k;
    for (const s of this.sp) { const kk = clamp((k - s.d) / 0.25), out = ease.out4(kk) * (1 - ease.in(clamp((k - 0.62) / 0.38))); if (out <= 0.02) continue; const x = o.x + s.x - ox, y = o.y + s.y - oy, h = Math.round(s.h * out), w = s.w;
      for (let i = 0; i < h; i++) { const ww = Math.max(0, Math.round(w * (1 - i / s.h))); ctx.fillStyle = col(rp, 0.25 + 0.7 * (1 - i / s.h)); ctx.fillRect(Math.round(x - ww), Math.round(y - i), ww * 2 + 1, 1); }
      ctx.fillStyle = col(rp, 0.99); ctx.fillRect(Math.round(x - 1), Math.round(y - h), 1, h > 3 ? Math.round(h * 0.5) : 1); }
  }
}

/** rotating magic circle on ground: r, sides, spin */
export class Glyph extends Fx {
  constructor(m, o) { super(o, o.dur || 0.8); this.rp = R0(o); }
  draw(ctx, ox, oy) {
    const o = this.options, x = o.x - ox, y = o.y - oy, r = (o.r || 24) * ease.out(clamp(this.k * 4)), k = this.k, fade = 1 - ease.in(clamp((k - 0.6) / 0.4)), rp = this.rp, fl = o.flat ?? 0.6, sides = o.sides || 6, spin = (o.spin ?? 1.2) * this.t;
    ctx.globalAlpha = fade * 0.95; pring(ctx, x, y, r, col(rp, 0.8), 1.2, 1, r * fl); pring(ctx, x, y, r * 0.72, col(rp, 0.5), 1.5, 1, r * 0.72 * fl, 0, TAU, 2);
    const pts = []; for (let i = 0; i < sides; i++) { const a = spin + i / sides * TAU; pts.push([x + Math.cos(a) * r * 0.72, y + Math.sin(a) * r * 0.72 * fl]); }
    for (let i = 0; i < sides; i++) { const q = pts[(i + (sides > 4 ? 2 : 1)) % sides]; pline(ctx, pts[i][0], pts[i][1], q[0], q[1], 1, col(rp, 0.6)); px(ctx, pts[i][0] - 1, pts[i][1] - 1, 2, col(rp, 0.99)); }
    for (let i = 0; i < 12; i++) { const a = -spin * 0.6 + i / 12 * TAU; px(ctx, x + Math.cos(a) * r * 1.12, y + Math.sin(a) * r * 1.12 * fl, 1, col(rp, i % 2 ? 0.5 : 0.9)); }
    ctx.globalAlpha = 1;
  }
}

/** hex bubble dome around a point: r, follows target */
export class Dome extends Fx {
  constructor(m, o) { super(o, o.dur || 3); this.rp = R0(o); if (o.follow) { this.o_dx = 0; this.o_dy = o.dy || 0; } }
  draw(ctx, ox, oy) {
    const o = this.options, x = o.x - ox, y = o.y - oy - (o.lift ?? 8), r = (o.r || 14) * ease.out(clamp(this.t * 5)), rp = this.rp, fade = clamp((this.dur - this.t) / 0.4), pulse = 0.55 + 0.25 * Math.sin(this.t * 6);
    ctx.globalAlpha = fade * pulse; pring(ctx, x, y, r, col(rp, 0.85), 1.1, 1, r * 1.1); ctx.globalAlpha = fade * 0.25; pdisc(ctx, x, y, Math.round(r), col(rp, 0.4), 0.18);
    ctx.globalAlpha = fade * 0.55; for (let i = 0; i < 7; i++) { const a = this.t * 0.8 + i / 7 * TAU, rr = r * 0.62 * (i % 2 ? 1 : 0.55); px(ctx, x + Math.cos(a) * rr, y + Math.sin(a) * rr * 1.1, 2, col(rp, 0.7)); } ctx.globalAlpha = 1;
  }
}

/** flat full-screen-ish flash disc + hit flash */
export class Flash extends Fx {
  constructor(m, o) { super(o, o.dur || 0.14); this.rp = R0(o); }
  draw(ctx, ox, oy) { const o = this.options, k = this.k, r = (o.r || 12) * (0.5 + ease.out(k)), x = o.x - ox, y = o.y - oy; ctx.globalAlpha = (1 - k) * (o.a ?? 0.9); pdisc(ctx, x, y, Math.round(r), col(this.rp, 0.99)); ctx.globalAlpha = (1 - k) * 0.5; pdisc(ctx, x, y, Math.round(r * 1.5), col(this.rp, 0.7), 0.4);
    const L = r * 2.2 * (1 - k); ctx.globalAlpha = (1 - k); ctx.fillStyle = col(this.rp, 0.99); ctx.fillRect(Math.round(x - L), Math.round(y), Math.round(L * 2), 1); ctx.fillRect(Math.round(x), Math.round(y - L * 0.7), 1, Math.round(L * 1.4)); ctx.globalAlpha = 1; }
}

/** continuous particle source (clouds, auras, fire pools, swirls). o: rate/s, spawn fn */
export class Emitter extends Fx {
  constructor(m, o) { super(o, o.dur || 1); this.m = m; this.acc = 0; this.rp = R0(o); if (o.follow) { this.o_dx = 0; this.o_dy = o.dy || 0; } }
  tick(dt) { const o = this.options; this.acc += dt * (o.rate || 30) * (1 - this.k * (o.fadeout ?? 0.6)); while (this.acc >= 1) { this.acc -= 1; o.spawn(this.m, this); } }
  draw() { }
}

/** spiral/tornado column: r, h */
export class Vortex extends Fx {
  constructor(m, o) { super(o, o.dur || 1.2); this.rp = R0(o); }
  draw(ctx, ox, oy) {
    const o = this.options, x = o.x - ox, y = o.y - oy, H = o.h || 60, r = o.r || 18, rp = this.rp, k = this.k, fade = clamp(Math.min(this.t * 5, (this.dur - this.t) * 4));
    ctx.globalAlpha = fade; for (let i = 0; i < 150; i++) { const t = i / 150, h = t * H, a = this.t * 9 + t * 14 + (o.dir || 1) * i * 0.7, rr = r * (0.25 + t * 0.9); const dep = Math.sin(a); px(ctx, x + Math.cos(a) * rr, y - h + dep * rr * 0.25, dep > 0 ? 3 : 2, col(rp, dep > 0 ? 0.9 : 0.5)); } ctx.globalAlpha = 1;
  }
}

/** curved tether from a to b with flowing beads; o: x,y,tx,ty,follow target obj for end */
export class Tether extends Fx {
  constructor(m, o) { super(o, o.dur || 0.6); this.rp = R0(o); }
  draw(ctx, ox, oy) {
    const o = this.options, k = this.k, ex = o.end ? o.end.x : o.tx, ey = o.end ? o.end.y : o.ty, x0 = o.x - ox, y0 = o.y - oy, x1 = ex - ox, y1 = ey - oy, mx = (x0 + x1) / 2 + (y1 - y0) * 0.25, my = (y0 + y1) / 2 - (x1 - x0) * 0.25, rp = this.rp, fade = 1 - ease.in(clamp((k - 0.5) / 0.5));
    ctx.globalAlpha = fade * 0.6; for (let i = 0; i <= 24; i++) { const t = i / 24, a = (1 - t) ** 2, b = 2 * (1 - t) * t, c = t * t; px(ctx, a * x0 + b * mx + c * x1, a * y0 + b * my + c * y1, 1, col(rp, 0.4)); }
    ctx.globalAlpha = fade; for (let i = 0; i < 5; i++) { const t = ((this.t * 2.2 + i / 5) % 1) , a = (1 - t) ** 2, b = 2 * (1 - t) * t, c = t * t; px(ctx, (a * x0 + b * mx + c * x1) - 1, (a * y0 + b * my + c * y1) - 1, 2, col(rp, 0.95)); } ctx.globalAlpha = 1;
  }
}

/** persistent beam: angle, len, w, dur; style 'straight'|'jag'|'helix'|'wave' */
export class Beam extends Fx {
  constructor(m, o) { super(o, o.dur || 0.8); this.rp = R0(o); this.m = m; }
  tick() { const o = this.options, a = o.angle || 0, ex = o.x + Math.cos(a) * (o.len || 120), ey = o.y + Math.sin(a) * (o.len || 120); if (this.R() < 0.7) this.m.burst({ x: ex, y: ey, n: 1, a: a + Math.PI, spread: 2.2, speed: 70, el: o.el, ramp: this.rp, life: .3, size: 1 }); if (this.R() < 0.4) this.m.burst({ x: o.x, y: o.y, n: 1, a, spread: 1.2, speed: 40, el: o.el, ramp: this.rp, life: .25, size: 2 }); }
  draw(ctx, ox, oy) {
    const o = this.options, a = o.angle || 0, L = (o.len || 120), grow = ease.out4(clamp(this.t * 8)), fade = clamp((this.dur - this.t) * 6), W = (o.w || 8) * (0.85 + Math.sin(this.t * 40) * 0.15) * fade, rp = this.rp, x = o.x - ox, y = o.y - oy, nx = -Math.sin(a), ny = Math.cos(a), style = o.style || 'straight', n = Math.round(L * grow);
    for (let layer = 0; layer < 3; layer++) { const ww = W * [1, 0.62, 0.28][layer], cl = col(rp, [0.35, 0.75, 0.99][layer]); ctx.fillStyle = cl; ctx.globalAlpha = layer === 0 ? 0.6 : 1;
      for (let i = 0; i < n; i++) { let off = 0; if (style === 'jag') off = (Math.sin(i * 0.9 + this.t * 80) + Math.sin(i * 0.37 - this.t * 55)) * 2.2; else if (style === 'wave') off = Math.sin(i * 0.18 - this.t * 22) * W * 0.5; else if (style === 'helix' && layer > 0) off = Math.sin(i * 0.22 - this.t * 26 + layer * 3.14) * W * 0.55;
        const hw = ww * (0.7 + 0.3 * Math.sin(i * 0.5 - this.t * 30)) * (i < 6 ? i / 6 : 1); const cx = x + Math.cos(a) * i + nx * off, cy = y + Math.sin(a) * i + ny * off; ctx.fillRect(Math.round(cx + nx * -hw), Math.round(cy + ny * -hw), Math.max(1, Math.round(Math.abs(nx) * hw * 2 + 1)), Math.max(1, Math.round(Math.abs(ny) * hw * 2 + 1))); } }
    ctx.globalAlpha = 1; pdisc(ctx, x, y, Math.round(W * 0.7 + 1), col(rp, 0.99)); pdisc(ctx, x + Math.cos(a) * n, y + Math.sin(a) * n, Math.round(W * 0.55), col(rp, 0.9));
  }
}

/** falling streak (meteor/icicle/arrow rain): from (x+fx,y+fy) to (x,y) over fall time then calls o.onLand */
export class Fall extends Fx {
  constructor(m, o) { super(o, o.dur || 0.4); this.rp = R0(o); this.m = m; this.landed = false; }
  tick() { const o = this.options, k = clamp(this.t / (o.fall || 0.3)), x = o.x + (o.fx || 0) * (1 - k), y = o.y + (o.fy || -150) * (1 - k); if (k < 1) { this.m.burst({ x, y, n: 2, speed: 25, el: o.el, ramp: this.rp, life: .3, size: 2, g: -10 }); } else if (!this.landed) { this.landed = true; o.onLand?.(); } }
  draw(ctx, ox, oy) { const o = this.options, k = clamp(this.t / (o.fall || 0.3)); if (k >= 1) return; const x = o.x + (o.fx || 0) * (1 - k) - ox, y = o.y + (o.fy || -150) * (1 - k) - oy, tx = (o.fx || 0), ty = (o.fy || -150), L = Math.hypot(tx, ty) || 1, s = o.size || 4;
    pline(ctx, x, y, x + tx / L * 26, y + ty / L * 26, Math.max(1, s - 1), col(this.rp, 0.35)); pdisc(ctx, x, y, s, col(this.rp, 0.8)); pdisc(ctx, x, y, Math.max(1, s - 2), col(this.rp, 0.99)); }
}

/** screen-space-ish radial speed lines (impact/shout) */
export class Rays extends Fx {
  constructor(m, o) { super(o, o.dur || 0.3); this.rp = R0(o); const R = this.R; this.rays = []; for (let i = 0; i < (o.n || 14); i++) this.rays.push({ a: i / (o.n || 14) * TAU + R() * .3, l: .5 + R() * .5 }); }
  draw(ctx, ox, oy) { const o = this.options, k = this.k, x = o.x - ox, y = o.y - oy, r0 = (o.r0 ?? 4) + ease.out(k) * (o.r || 30) * 0.4, r1 = r0 + (o.r || 30) * (1 - k) * 0.7; ctx.globalAlpha = 1 - k; for (const q of this.rays) pline(ctx, x + Math.cos(q.a) * r0, y + Math.sin(q.a) * r0, x + Math.cos(q.a) * (r0 + (r1 - r0) * q.l), y + Math.sin(q.a) * (r0 + (r1 - r0) * q.l), 1, col(this.rp, 0.4 + q.l * 0.55)); ctx.globalAlpha = 1; }
}

/** afterimage streak along a path (dash) */
export class Streak extends Fx {
  constructor(m, o) { super(o, o.dur || 0.3); this.rp = R0(o); }
  draw(ctx, ox, oy) { const o = this.options, k = this.k, a = o.angle || 0, L = o.len || 60, x = o.x - ox, y = o.y - oy, nx = -Math.sin(a), ny = Math.cos(a); for (let j = -3; j <= 3; j++) { const t = 1 - Math.abs(j) / 4; ctx.globalAlpha = (1 - k) * t; pline(ctx, x + nx * j * 2 + Math.cos(a) * L * ease.out(k) * 0.2, y + ny * j * 2 + Math.sin(a) * L * ease.out(k) * 0.2, x + Math.cos(a) * L + nx * j * 2, y + Math.sin(a) * L + ny * j * 2, 1, col(this.rp, 0.3 + t * 0.65)); } ctx.globalAlpha = 1; }
}
/** volumetric blob (flame ball / gas / dust / explosion core): posterised lobes. o: r, dur, hot (0..1 brightness), rise */
export class Blast extends Fx {
  constructor(m, o) { super(o, o.dur || 0.55); this.rp = R0(o); this.lobes = []; const R = this.R, n = o.lobes || 9; for (let i = 0; i < n; i++) this.lobes.push({ a: R() * TAU, d: R() * 0.6, s: 0.32 + R() * 0.34, ph: R() * 6 }); }
  draw(ctx, ox, oy) {
    const o = this.options, k = this.k, x = o.x - ox, y = o.y - oy - (o.rise || 0) * k, rr = (o.r || 30) * ease.out4(clamp(k * 2.4)), rp = this.rp, life = 1 - ease.in(clamp((k - 0.25) / 0.75));
    if (life <= 0.02) return; const layers = [[1, 0.22, 0.25], [0.78, 0.4, 0.5], [0.52, 0.65, 0.75], [0.3, 0.9, 0.95]];
    for (let li = 0; li < layers.length; li++) { const [sc, ci, al] = layers[li]; ctx.fillStyle = col(rp, clamp(ci * (o.hot ?? 1) + (1 - k) * 0.25, 0, 0.99)); ctx.globalAlpha = al * life * (li ? 1 : 0.8);
      for (const l of this.lobes) { const cx = x + Math.cos(l.a + this.t * 1.5) * l.d * rr * sc, cy = y + Math.sin(l.a + this.t * 1.5) * l.d * rr * sc * 0.9 - (li * 1.5), r = Math.max(1, Math.round(l.s * rr * sc * (1 + Math.sin(this.t * 14 + l.ph) * 0.08)));
        for (let j = -r; j <= r; j++) { const hw = Math.floor(Math.sqrt(r * r - j * j)); ctx.fillRect(Math.round(cx - hw), Math.round(cy) + j, hw * 2 + 1, 1); } } }
    ctx.globalAlpha = 1;
  }
}
export { col as rampAt };
