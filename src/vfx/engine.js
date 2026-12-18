// Original VFX engine: pooled pixel particles + procedural shape effects, drawn with integer-aligned Canvas2D rects.
// Effects are generated from data (element, kind, size, count, seed) by recipes/skillvfx; nothing here is image based.
import { mkCanvas } from '../core/canvas.js';
import { rng } from '../core/rng.js';

export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = { out: t => 1 - (1 - t) ** 3, out4: t => 1 - (1 - t) ** 4, in: t => t * t, io: t => t < .5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2, back: t => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2 };

// element ramps, dark -> bright
export const RAMPS = {
  physical: ['#3a3a48', '#8a8a9a', '#c8c8d8', '#f0f0f8', '#ffffff'], fire: ['#4a0a08', '#b02a10', '#ff6a18', '#ffc040', '#fff4c0'],
  ice: ['#10285a', '#2a6ab8', '#5ab8f0', '#a8e8ff', '#f0ffff'], lightning: ['#2a2060', '#5a48d8', '#a8a0ff', '#ffee60', '#ffffff'],
  poison: ['#0e2a10', '#2a7a20', '#6ac838', '#b8f068', '#f0ffc0'], holy: ['#6a4a10', '#d8a830', '#ffe070', '#fff4b8', '#ffffff'],
  dark: ['#10061c', '#3a1068', '#7a30c8', '#b878ff', '#f0d8ff'], arcane: ['#2a0a4a', '#7a2aa8', '#d058f0', '#ff98ff', '#ffe8ff'],
  earth: ['#2a1c10', '#6a4a28', '#a88050', '#d8b878', '#f0e0b0'], wind: ['#18483a', '#40a888', '#80e0c0', '#c0fff0', '#ffffff'],
  blood: ['#2a0408', '#7a0c18', '#c01830', '#ff4860', '#ffc0c8'], nature: ['#0c2a14', '#2a7a30', '#58c048', '#a0f070', '#e8ffc0'],
  gold: ['#5a3a08', '#b8801c', '#ffc83c', '#ffe890', '#ffffff'],
};
const ALIAS = { shadow: 'dark', void: 'dark', necro: 'dark', fireball: 'fire', frost: 'ice', thunder: 'lightning', storm: 'lightning', light: 'holy', physical: 'physical', none: 'physical' };
export const ramp = el => RAMPS[el] || RAMPS[ALIAS[el]] || RAMPS.physical;
export const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };

// signature particle behaviour per element
export const SIG = {
  fire: { shape: 'ember', g: -46, drag: 1.4, life: [0.3, 0.7] }, ice: { shape: 'shard', g: 34, drag: 1.8, life: [0.35, 0.8] }, lightning: { shape: 'spark', g: 0, drag: 3, life: [0.12, 0.28] },
  poison: { shape: 'bubble', g: -22, drag: 1.2, life: [0.5, 1.0] }, holy: { shape: 'plus', g: -34, drag: 1.6, life: [0.45, 0.9] }, dark: { shape: 'wisp', g: -12, drag: 1.2, life: [0.5, 0.95], curl: 90 },
  arcane: { shape: 'star', g: -8, drag: 1.6, life: [0.4, 0.8] }, earth: { shape: 'chunk', g: 240, drag: 0.6, life: [0.35, 0.7] }, wind: { shape: 'leaf', g: -6, drag: 1.0, life: [0.5, 0.95], curl: 170 },
  physical: { shape: 'px', g: 90, drag: 1.5, life: [0.2, 0.45] }, blood: { shape: 'px', g: 160, drag: 1.2, life: [0.3, 0.6] }, nature: { shape: 'leaf', g: 20, drag: 1.2, life: [0.5, 0.9], curl: 100 }, gold: { shape: 'plus', g: -20, drag: 1.5, life: [0.5, 0.9] },
};
export const sigOf = el => SIG[el] || SIG[ALIAS[el]] || SIG.physical;

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export function px(ctx, x, y, s, col) { ctx.fillStyle = col; ctx.fillRect(Math.round(x), Math.round(y), s, s); }
// Runs of adjacent w x w squares are merged into one fillRect (identical pixels, far fewer canvas calls).
class Runs {
  constructor(ctx, w) { this.ctx = ctx; this.w = w; this.x = 0; this.y = 0; this.cw = 0; this.ch = 0; }
  add(x, y) {
    const w = this.w; if (this.cw) {
      if (y === this.y && this.ch === w && x >= this.x && x <= this.x + this.cw) { if (x + w > this.x + this.cw) this.cw = x + w - this.x; return; }
      if (x === this.x && this.cw === w && y >= this.y && y <= this.y + this.ch) { if (y + w > this.y + this.ch) this.ch = y + w - this.y; return; }
      this.ctx.fillRect(this.x, this.y, this.cw, this.ch);
    }
    this.x = x; this.y = y; this.cw = w; this.ch = w;
  }
  end() { if (this.cw) this.ctx.fillRect(this.x, this.y, this.cw, this.ch); this.cw = 0; }
}
export function pline(ctx, x0, y0, x1, y1, w, col) {
  const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / Math.max(1, w * 0.7))); ctx.fillStyle = col; const r = new Runs(ctx, w);
  for (let i = 0; i <= n; i++) { const t = i / n; r.add(Math.round(x0 + (x1 - x0) * t - w / 2), Math.round(y0 + (y1 - y0) * t - w / 2)); }
  r.end();
}
const discCache = new Map();
export function pdisc(ctx, x, y, r, col, dither) { // dithered filled disc (rasterised once per radius / dither level / colour, then blitted; the Bayer phase is relative to the centre so the result is position independent)
  r = Math.max(1, r); const ri = Math.ceil(r), dl = dither ? Math.ceil(dither * 16) : 0; // v/16 < dither  <=>  v < ceil(16 * dither)
  if (r === ri && (!dither || dl >= 1) && typeof document !== 'undefined') {
    const key = ri + '|' + dl + '|' + col; let c = discCache.get(key);
    if (c === undefined) { try { c = document.createElement('canvas'); c.width = c.height = ri * 2 + 1; const cx = c.getContext('2d'); rawDisc(cx, ri, ri, ri, col, dither ? dl / 16 : 0); } catch (e) { c = null; } if (discCache.size >= 160) discCache.clear(); discCache.set(key, c); }
    if (c) { ctx.drawImage(c, Math.round(x) - ri, Math.round(y) - ri); return; }
  }
  rawDisc(ctx, x, y, r, col, dither);
}
function rawDisc(ctx, x, y, r, col, dither) {
  ctx.fillStyle = col; r = Math.max(1, r);
  for (let j = -r; j <= r; j++) { const hw = Math.floor(Math.sqrt(r * r - j * j)); if (dither) { for (let i = -hw; i <= hw; i++) if (BAYER[((j + 64) & 3) * 4 + ((i + 64) & 3)] / 16 < dither) ctx.fillRect(Math.round(x) + i, Math.round(y) + j, 1, 1); } else ctx.fillRect(Math.round(x - hw), Math.round(y) + j, hw * 2 + 1, 1); }
}
export function pring(ctx, x, y, r, col, step = 1.4, w = 1, ry = r, a0 = 0, a1 = TAU, skip = 0) {
  ctx.fillStyle = col; const n = Math.max(8, Math.floor((a1 - a0) * Math.max(r, ry) / step));
  const rn = new Runs(ctx, w); for (let i = 0; i < n; i++) { if (skip && i % skip === 0) { rn.end(); continue; } const a = a0 + (a1 - a0) * i / n; rn.add(Math.round(x + Math.cos(a) * r - w / 2), Math.round(y + Math.sin(a) * ry - w / 2)); } rn.end();
}

/** base class: effects own t/dur/options; draw(ctx,ox,oy,layer) */
export class Fx {
  constructor(o, dur) { this.options = o; this.t = 0; this.dur = dur ?? o.dur ?? 0.5; this.layer = o.layer || 'front'; this.seed = o.seed || 1; this.R = rng(this.seed * 7919 + 13); this.follow = o.follow || null; }
  update(dt) { this.t += dt; if (this.follow) { this.options.x = this.follow.x + (this.o_dx || 0); this.options.y = this.follow.y + (this.o_dy || 0); } if (this.tick) this.tick(dt); }
  done() { return this.t >= this.dur; }
  get k() { return clamp(this.t / this.dur); }
}

export class VfxManager {
  constructor(w, h) { this.list = []; this.parts = []; this.timers = []; this.maxFx = 40; this.maxParts = 900; this.free = []; this.glow = true; this.stats = { parts: 0, drawn: 0, fx: 0 }; this.flash = 1; this.time = 0; this.R = rng(424242); this.resize(w, h); }
  resize(w, h) { this.w = w; this.h = h; this.canvas = mkCanvas(w, h); this.ctx = this.canvas.getContext('2d'); }
  has(id) { return !!this.resolve?.(id); }
  spawn(id, x, y, o = {}) { const rec = this.resolve?.(id); if (!rec) return null; const fx = rec(this, { x, y, seed: (o.seed ?? ((this.time * 977 + x * 3 + y * 5) | 0)) % 9973 + 1, ...o }); return fx || null; }
  add(fx) { if (this.list.length >= this.maxFx) this.list.shift(); this.list.push(fx); return fx; }
  /** emit one particle (external callers pass a literal; it is not recycled) */
  emit(p) { if (this.parts.length >= this.maxParts) return; p.age = 0; p.life = p.life || 0.5; p.s0 = p.s0 ?? 2; p.s1 = p.s1 ?? 0; p.vx = p.vx || 0; p.vy = p.vy || 0; p.layer = p.layer || 'front'; this.parts.push(p); }
  /** pooled particle used by burst(): objects are recycled when they die, so a busy fight allocates no particle objects */
  _take() { const f = this.free; return f.length ? f.pop() : { pooled: true }; }
  /** burst of particles. o: x,y,n,speed,[a,spread],life,el|ramp,size,g,drag,shape,glow,layer,curl,up */
  burst(o) {
    const sig = sigOf(o.el), R = this.R, rp = o.ramp || ramp(o.el), n = Math.round((o.n ?? 12) * Math.min(1.4, 0.4 + this.flash * 0.6)), P = this.parts, room = this.maxParts - P.length;
    for (let i = 0; i < n && i < room; i++) {
      const a = (o.a ?? 0) + (o.spread == null ? (R() - .5) * TAU : (R() - .5) * o.spread), sp = (o.speed ?? 60) * (0.35 + R() * 0.65), lf = o.life ? o.life * (0.7 + R() * .6) : sig.life[0] + R() * (sig.life[1] - sig.life[0]);
      const p = this._take();
      p.x = o.x + (o.rx ? (R() - .5) * o.rx : 0); p.y = o.y + (o.ry ? (R() - .5) * o.ry : 0); p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp + (o.up ? -o.up * R() : 0);
      p.g = o.g ?? sig.g; p.drag = o.drag ?? sig.drag; p.life = lf || 0.5; p.s0 = o.size ? o.size * (0.7 + R() * .6) : 1 + R() * 2; p.s1 = o.s1 ?? 0; p.ramp = rp; p.shape = o.shape || sig.shape;
      p.glow = o.glow ?? 0.5; p.layer = o.layer || 'front'; p.curl = o.curl ?? sig.curl ?? 0; p.rot = R() * TAU; p.vr = (R() - .5) * 10; p.tw = R() * 6; p.age = 0;
      P.push(p);
    }
  }
  later(sec, fn) { this.timers.push({ t: sec, fn }); }
  update(dt) {
    this.time += dt;
    for (let i = this.timers.length - 1; i >= 0; i--) { const q = this.timers[i]; q.t -= dt; if (q.t <= 0) { this.timers.splice(i, 1); try { q.fn(); } catch (e) { } } }
    for (let i = this.list.length - 1; i >= 0; i--) { const f = this.list[i]; f.update(dt); if (f.done()) this.list.splice(i, 1); }
    const P = this.parts;
    for (let i = P.length - 1; i >= 0; i--) {
      const p = P[i]; p.age += dt; if (p.age >= p.life) { P[i] = P[P.length - 1]; P.pop(); if (p.pooled && this.free.length < 2048) this.free.push(p); continue; }
      if (p.curl) { const sp = Math.hypot(p.vx, p.vy) || 1, c = p.curl * dt * (p.tw % 2 > 1 ? 1 : -1); p.vx += -p.vy / sp * c; p.vy += p.vx / sp * c; }
      p.vy += (p.g || 0) * dt; const d = Math.max(0, 1 - (p.drag || 0) * dt); p.vx *= d; p.vy *= d; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += (p.vr || 0) * dt;
    }
  }
  /** render effects + particles. With `target` (the main game context, same coordinate frame) they are drawn straight into it,
   *  skipping the clear and the full-screen composite of the private canvas; without it the private canvas is returned. */
  render(cx, cy, layer, target) {
    const ctx = target || this.ctx; if (!target) ctx.clearRect(0, 0, this.w, this.h); const ox = Math.round(cx), oy = Math.round(cy);
    for (const f of this.list) if (!layer || f.layer === layer || f.layer === 'both') { ctx.save(); f.draw(ctx, ox, oy, layer); ctx.restore(); }
    this.drawParts(ctx, ox, oy, layer);
    return this.canvas;
  }
  drawParts(ctx, ox, oy, layer) {
    const W = this.w, H = this.h; let drawn = 0;
    for (let pass = 0; pass < 2; pass++) {
      if (pass && !this.glow) break;
      ctx.globalCompositeOperation = pass ? 'lighter' : 'source-over';
      for (const p of this.parts) {
        if (layer && p.layer !== layer) continue; const x = p.x - ox, y = p.y - oy; if (x < -8 || y < -8 || x > W + 8 || y > H + 8) continue;
        const k = p.age / p.life, rp = p.ramp, idx = Math.min(rp.length - 1, Math.max(0, Math.floor((1 - k * 0.85) * rp.length))), col = rp[idx], s = Math.max(1, Math.round(lerp(p.s0, p.s1, k * k)));
        if (pass) { if (p.glow > 0 && s >= 1) { ctx.globalAlpha = 0.22 * p.glow * (1 - k); ctx.fillStyle = col; const g = s * 2 + 2; ctx.fillRect(Math.round(x - g / 2 + s / 2), Math.round(y - g / 2 + s / 2), g, g); } continue; }
        drawn++; ctx.globalAlpha = k > 0.75 ? 1 - (k - 0.75) * 3 : 1; ctx.fillStyle = col;
        switch (p.shape) {
          case 'spark': { const sp = Math.hypot(p.vx, p.vy) || 1, L = Math.min(7, sp * 0.06 + 1); pline(ctx, x, y, x - p.vx / sp * L, y - p.vy / sp * L, 1, col); break; }
          case 'shard': ctx.fillRect(Math.round(x), Math.round(y - s), 1, s * 2 + 1); ctx.fillRect(Math.round(x - s / 2), Math.round(y), s + 1, 1); break;
          case 'bubble': ctx.fillRect(Math.round(x), Math.round(y - 1), s, 1); ctx.fillRect(Math.round(x), Math.round(y + s), s, 1); ctx.fillRect(Math.round(x - 1), Math.round(y), 1, s); ctx.fillRect(Math.round(x + s), Math.round(y), 1, s); break;
          case 'plus': ctx.fillRect(Math.round(x - 1), Math.round(y), 3, 1); ctx.fillRect(Math.round(x), Math.round(y - 1), 1, 3); break;
          case 'star': { const tw = (Math.sin(p.age * 18 + p.tw) > 0) ? 2 : 1; ctx.fillRect(Math.round(x - tw), Math.round(y), tw * 2 + 1, 1); ctx.fillRect(Math.round(x), Math.round(y - tw), 1, tw * 2 + 1); break; }
          case 'wisp': ctx.fillRect(Math.round(x), Math.round(y), s, s); ctx.globalAlpha *= 0.5; ctx.fillRect(Math.round(x - p.vx * 0.03), Math.round(y - p.vy * 0.03), Math.max(1, s - 1), Math.max(1, s - 1)); break;
          case 'chunk': ctx.fillRect(Math.round(x), Math.round(y), s + 1, s); break;
          case 'leaf': { const c = Math.cos(p.rot), sn = Math.sin(p.rot); ctx.fillRect(Math.round(x), Math.round(y), 1, 1); ctx.fillRect(Math.round(x + c * 1.5), Math.round(y + sn * 1.5), 1, 1); ctx.fillRect(Math.round(x + c * 3), Math.round(y + sn * 3), 1, 1); break; }
          case 'smoke': pdisc(ctx, x, y, s, col, 0.5 * (1 - k)); break;
          default: ctx.fillRect(Math.round(x), Math.round(y), s, s);
        }
      }
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; this.stats.drawn += drawn;
  }
}
