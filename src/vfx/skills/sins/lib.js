// Shared drawing helpers for the four Sin groups (pride / greed / lust / envy): pixel sprites, generic Anim/Swarm Fx.
import { Fx, TAU, clamp, lerp, ease, RAMPS, px, pline, pdisc, pring } from '../../engine.js';

export const RP = {
  pride: RAMPS.holy, greed: RAMPS.gold, earth: RAMPS.earth, dark: RAMPS.dark, arcane: RAMPS.arcane, fire: RAMPS.fire,
  lust: ['#3a0a24', '#a01858', '#ee4a8a', '#ff9ec4', '#ffe6f0'],
  envy: ['#082a18', '#1a7a3a', '#46cc5a', '#a6f08c', '#eaffd6'],
  glass: ['#4a5a8a', '#8aa0d8', '#c4dcff', '#eaf4ff', '#ffffff'],
  steel: ['#22242e', '#5a5e6e', '#9096a8', '#c8ccdc', '#f4f6ff'],
  blood: RAMPS.blood,
};
export const rc = (rp, k) => rp[Math.max(0, Math.min(rp.length - 1, Math.floor(k * rp.length)))];

/** generic animated Fx. o: x,y,dur,vx,vy,g,step(self,dt),render(ctx,sx,sy,self),follow,dx,dy,layer */
export class Anim extends Fx {
  constructor(o) { super(o, o.dur); if (o.follow) { this.o_dx = o.dx || 0; this.o_dy = o.dy || 0; } }
  tick(dt) { const o = this.options; if (o.vx || o.vy || o.g) { o.vy = (o.vy || 0) + (o.g || 0) * dt; o.x += (o.vx || 0) * dt; o.y += o.vy * dt; } o.step?.(this, dt); }
  draw(ctx, ox, oy) { this.options.render(ctx, this.options.x - ox, this.options.y - oy, this); }
}
/** internal-pool Fx (auras, falling coins ...). o: rate/s, max, spawn(self)->item{x,y,life,vx,vy,g}, drawItem(ctx,sx,sy,item,self), step(item,dt,self) */
export class Swarm extends Fx {
  constructor(o) { super(o, o.dur); this.it = []; this.acc = 0; if (o.follow) { this.o_dx = o.dx || 0; this.o_dy = o.dy || 0; } }
  tick(dt) {
    const o = this.options; this.acc += dt * (o.rate || 10);
    while (this.acc >= 1) { this.acc -= 1; if (this.it.length < (o.max || 40) && this.t < this.dur - (o.tail ?? 0.3)) { const i = o.spawn(this); if (i) { i.age = 0; i.life = i.life || 1; this.it.push(i); } } }
    for (let n = this.it.length - 1; n >= 0; n--) { const i = this.it[n]; i.age += dt; if (i.age >= i.life) { this.it.splice(n, 1); continue; } i.vy = (i.vy || 0) + (i.g || 0) * dt; i.x += (i.vx || 0) * dt; i.y += i.vy * dt; o.step?.(i, dt, this); }
  }
  draw(ctx, ox, oy) { const o = this.options; if (o.pre) o.pre(ctx, this.options.x - ox, this.options.y - oy, this); for (const i of this.it) o.drawItem(ctx, i.x - ox, i.y - oy, i, this); ctx.globalAlpha = 1; }
}

/** draw a string-art bitmap centred at x,y. pal: {x,h,d,j,o}. s scale. outline colour pal.o */
export function bmp(ctx, x, y, rows, pal, s = 1, flipX = false) {
  const h = rows.length, w = rows[0].length, x0 = Math.round(x - w * s / 2), y0 = Math.round(y - h * s / 2);
  const at = (i, j) => { if (flipX) i = w - 1 - i; return rows[j]?.[i]; };
  if (pal.o) { ctx.fillStyle = pal.o; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const c = rows[j][flipX ? w - 1 - i : i]; if (c && c !== '.') { ctx.fillRect(x0 + i * s - 1, y0 + j * s, s + 2, s); ctx.fillRect(x0 + i * s, y0 + j * s - 1, s, s + 2); } } }
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const c = at(i, j); if (c && c !== '.' && pal[c]) { ctx.fillStyle = pal[c]; ctx.fillRect(x0 + i * s, y0 + j * s, s, s); } }
}
export const HEART = ['.xx.xx.', 'xhxxxxx', 'xxxxxxx', '.xxxxd.', '..xdd..', '...d...'];
export const HEART_S = ['.x.x.', 'xxxxx', '.xxx.', '..x..'];
export const CROWN = ['h...h...h', 'xx.xhx.xx', 'xxxxxxxxx', 'xjxxjxxjx', 'ddddddddd'];
export const LIPS = ['.xx.xx.', 'xhxxxxx', 'xxxxxxx', '.dxxxd.'];
export const NOTE = ['..xx', '..x.x', '..x..', '..x..', 'xxx..', 'xxx..'];
export const SHIELD = ['xxxxxxx', 'xhhxxdx', 'xhxxxdx', 'xxxjxxx', '.xxxxx.', '.xxxxx.', '..xxx..', '...x...'];
export const KEYHOLE = ['.x.', 'xxx', '.x.', 'xxx'];
export const mkPal = (rp, extra = {}) => ({ o: rp[0], d: rp[1], x: rp[2], h: rp[4], j: rp[3], ...extra });
export const PAL = { pride: mkPal(RP.pride, { j: '#6ac8ff' }), greed: mkPal(RP.greed, { j: '#c02828' }), lust: mkPal(RP.lust), envy: mkPal(RP.envy), glass: mkPal(RP.glass) };

export function star(ctx, x, y, r, col) { x = Math.round(x); y = Math.round(y); ctx.fillStyle = col; ctx.fillRect(x - r, y, r * 2 + 1, 1); ctx.fillRect(x, y - r, 1, r * 2 + 1); if (r > 1) { ctx.globalAlpha *= 0.6; ctx.fillRect(x - 1, y - 1, 3, 3); ctx.globalAlpha /= 0.6; } }
export function petal(ctx, x, y, rot, rp, k = 0.5) { x = Math.round(x); y = Math.round(y); ctx.fillStyle = rc(rp, 0.45); ctx.fillRect(x, y, 2, 2); ctx.fillStyle = rc(rp, 0.7 + k * 0.25); ctx.fillRect(x + Math.round(Math.cos(rot)), y + Math.round(Math.sin(rot)), 1, 1); ctx.fillStyle = rc(rp, 0.2); ctx.fillRect(x + Math.round(-Math.cos(rot)) + 1, y + Math.round(-Math.sin(rot)) + 1, 1, 1); }
/** spinning coin; ph phase (flip) */
export function coin(ctx, x, y, r, ph, rp = RP.greed) {
  const c = Math.cos(ph), w = Math.round(r * Math.abs(c)); x = Math.round(x); y = Math.round(y);
  if (w < 1) { ctx.fillStyle = rc(rp, 0.35); ctx.fillRect(x, y - r, 1, r * 2 + 1); ctx.fillStyle = rc(rp, 0.6); ctx.fillRect(x, y - r + 1, 1, 2); return; }
  for (let dy = -r; dy <= r; dy++) { const hw = Math.floor(w * Math.sqrt(1 - (dy / r) ** 2) + 0.3); ctx.fillStyle = rc(rp, 0.12); ctx.fillRect(x - hw - 1, y + dy, hw * 2 + 3, 1); }
  for (let dy = -r; dy <= r; dy++) { const hw = Math.floor(w * Math.sqrt(1 - (dy / r) ** 2) + 0.3); ctx.fillStyle = rc(rp, 0.5); ctx.fillRect(x - hw, y + dy, hw * 2 + 1, 1); if (hw >= 2 && Math.abs(dy) < r - 1) { ctx.fillStyle = rc(rp, 0.72); ctx.fillRect(x - hw + 1, y + dy, hw * 2 - 1, 1); } }
  if (w >= 2 && c > 0) { ctx.fillStyle = rc(rp, 0.35); ctx.fillRect(x, y - Math.max(0, r - 2), 1, Math.max(1, r * 2 - 3)); ctx.fillStyle = '#fff'; ctx.fillRect(x - w + 1, y - r + 1, 1, 1); }
}
/** almond eye. look: {x,y} in -1..1; open 0..1 */
export function eye(ctx, x, y, w, open, cols, look = { x: 0, y: 0 }) {
  x = Math.round(x); y = Math.round(y); const hh = Math.max(0, Math.round(open * w * 0.5)); if (hh < 1) { ctx.fillStyle = cols.lid; ctx.fillRect(x - w, y, w * 2 + 1, 1); return; }
  const ir = Math.max(1, Math.round(w * 0.42)), ix = Math.round(look.x * w * 0.3), iy = Math.round(look.y * hh * 0.3);
  for (let dx = -w; dx <= w; dx++) {
    const h = Math.round(hh * (1 - (dx / w) ** 2)); if (h < 0) continue; ctx.fillStyle = cols.lid; ctx.fillRect(x + dx, y - h - 1, 1, 1); ctx.fillRect(x + dx, y + h + 1, 1, 1);
    for (let dy = -h; dy <= h; dy++) { const di = Math.hypot(dx - ix, dy - iy); ctx.fillStyle = di <= ir ? (di <= ir * 0.5 && Math.abs(dx - ix) <= 0 ? cols.pupil : cols.iris) : cols.white; ctx.fillRect(x + dx, y + dy, 1, 1); }
  }
  ctx.fillStyle = cols.lid; ctx.fillRect(x - w - 1, y, 1, 1); ctx.fillRect(x + w + 1, y, 1, 1);
}
export const EYE_ENVY = { lid: '#052010', white: '#d8ffc0', iris: '#38d048', pupil: '#041008' };
export const EYE_LUST = { lid: '#3a0a24', white: '#ffe6f0', iris: '#ee4a8a', pupil: '#3a0a24' };
/** generic humanoid silhouette at chest (x,y) */
export function body(ctx, x, y, col, flip = 1, edge = null) {
  x = Math.round(x); y = Math.round(y); ctx.fillStyle = col;
  pdisc(ctx, x, y - 9, 3, col); ctx.fillStyle = col; ctx.fillRect(x - 4, y - 5, 9, 8); ctx.fillRect(x - 3, y + 3, 3, 5); ctx.fillRect(x + 1, y + 3, 3, 5); ctx.fillRect(x - 6 * flip - 1, y - 4, 2, 6);
  if (edge) { ctx.fillStyle = edge; ctx.fillRect(x - 4, y - 5, 1, 8); ctx.fillRect(x + 4, y - 5, 1, 8); ctx.fillRect(x - 2, y - 12, 5, 1); }
}
/** hand mirror / oval mirror with gold frame. t for glint sweep */
export function mirror(ctx, x, y, rx, ry, t, fr = RP.greed, gl = RP.glass) {
  x = Math.round(x); y = Math.round(y);
  for (let dy = -ry; dy <= ry; dy++) { const hw = Math.floor(rx * Math.sqrt(1 - (dy / ry) ** 2)); ctx.fillStyle = rc(gl, 0.45 + 0.1 * (dy < 0)); ctx.fillRect(x - hw, y + dy, hw * 2 + 1, 1); const sw = (t * 22) % (rx * 3.2) - rx * 1.6; for (let dx = -hw; dx <= hw; dx++) { const u = dx + dy * 0.7 - sw; if (Math.abs(u) < 1.5) { ctx.fillStyle = rc(gl, 0.99); ctx.fillRect(x + dx, y + dy, 1, 1); } else if (Math.abs(u) < 3.2 && (dx + dy) % 2 === 0) { ctx.fillStyle = rc(gl, 0.8); ctx.fillRect(x + dx, y + dy, 1, 1); } } }
  pring(ctx, x, y, rx + 1, rc(fr, 0.8), 1, 2, ry + 1); pring(ctx, x, y, rx + 2, rc(fr, 0.2), 1, 1, ry + 2);
}
/** chain link at (x,y) along ang; flat = edge-on */
export function link(ctx, x, y, ang, flat, rp = RP.greed) {
  const L = 3, W = flat ? 0.2 : 1.6, ca = Math.cos(ang), sa = Math.sin(ang);
  for (let i = 0; i < 14; i++) { const t = i / 14 * TAU, lx = Math.cos(t) * L, ly = Math.sin(t) * W; ctx.fillStyle = rc(rp, i % 5 === 0 ? 0.9 : 0.55); ctx.fillRect(Math.round(x + lx * ca - ly * sa), Math.round(y + lx * sa + ly * ca), 1, 1); }
}
export function chain(ctx, x0, y0, x1, y1, prog = 1, rp = RP.greed, sp = 5) {
  const L = Math.hypot(x1 - x0, y1 - y0), ang = Math.atan2(y1 - y0, x1 - x0), n = Math.floor(L * prog / sp);
  for (let i = 0; i <= n; i++) link(ctx, x0 + Math.cos(ang) * i * sp, y0 + Math.sin(ang) * i * sp, ang, i % 2 === 1, rp);
}
export function padlock(ctx, x, y, s, rp = RP.greed) {
  x = Math.round(x); y = Math.round(y); ctx.fillStyle = rc(rp, 0.1); ctx.fillRect(x - 5 * s, y - 2 * s - 1, 10 * s, 8 * s + 2); ctx.fillStyle = rc(rp, 0.5); ctx.fillRect(x - 4 * s, y - 2 * s, 8 * s, 7 * s); ctx.fillStyle = rc(rp, 0.8); ctx.fillRect(x - 4 * s, y - 2 * s, 8 * s, s);
  ctx.fillStyle = rc(rp, 0.1); ctx.fillRect(x - s, y + s, 2 * s, 2 * s); ctx.fillRect(x, y + 3 * s, s, 2 * s); pring(ctx, x, y - 2 * s, 3 * s, rc(rp, 0.7), 1, 2, 3 * s, Math.PI, TAU);
}
/** heart outline point u in 0..1 at radius r (px) */
export function heartPt(u, r) { const t = u * TAU, hx = 16 * Math.sin(t) ** 3, hy = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t); return [hx / 17 * r, -hy / 17 * r - r * 0.05]; }
export function heartRing(ctx, x, y, r, col, w = 1, n = 80, flat = 1) { ctx.fillStyle = col; for (let i = 0; i < n; i++) { const [hx, hy] = heartPt(i / n, r); ctx.fillRect(Math.round(x + hx), Math.round(y + hy * flat), w, w); } }
export function sword(ctx, x, y, ang, L, rp) { const ca = Math.cos(ang), sa = Math.sin(ang); pline(ctx, x, y, x + ca * L, y + sa * L, 3, rc(rp, 0.35)); pline(ctx, x, y, x + ca * L, y + sa * L, 1, rc(rp, 0.95)); pline(ctx, x - sa * 3, y + ca * 3, x + sa * 3, y - ca * 3, 1, rc(rp, 0.8)); px(ctx, x - ca * 2, y - sa * 2, 2, rc(rp, 0.5)); }
export const bez = (p0, p1, p2, t) => { const a = (1 - t) ** 2, b = 2 * (1 - t) * t, c = t * t; return [a * p0[0] + b * p1[0] + c * p2[0], a * p0[1] + b * p1[1] + c * p2[1]]; };
export const nrm = (k) => clamp(k);
export { Fx, TAU, clamp, lerp, ease, px, pline, pdisc, pring };
/** enemies inside radius r (px) as [x,y] chest points, or synthetic ring points when none */
export function targetsIn(c, r, n = 6) {
  const { g, p, ox, oy } = c; let tg = g.monstersIn ? g.monstersIn(p.x, p.y, r).slice(0, n).map(t => [t.x, t.y - 6]) : [];
  if (!tg.length) for (let i = 0; i < 4; i++) tg.push([ox + Math.cos(i * 1.6 + 0.4) * r * 0.7, oy + Math.sin(i * 1.6 + 0.4) * r * 0.7]);
  return tg;
}
