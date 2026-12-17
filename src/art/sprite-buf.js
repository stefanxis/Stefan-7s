// Tiny pixel buffer used by sprite generators. Everything is drawn pixel-by-pixel into a Uint32Array,
// then blitted to a canvas with fillRect (one rect per pixel). Deterministic, no canvas needed until blit.
import { hexToRgb } from './palette.js';

const LE = new Uint8Array(new Uint32Array([1]).buffer)[0] === 1;
const cache = new Map();
export function C(c) {
  if (typeof c === 'number') return c;
  let v = cache.get(c);
  if (v === undefined) {
    const [r, g, b] = hexToRgb(c);
    v = ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
    cache.set(c, v);
  }
  return v;
}
const rOf = (v) => v & 255, gOf = (v) => (v >> 8) & 255, bOf = (v) => (v >> 16) & 255;
const pack = (r, g, b) => ((255 << 24) | (Math.round(b) << 16) | (Math.round(g) << 8) | Math.round(r)) >>> 0;
export const cssOf = (v) => `rgb(${rOf(v)},${gOf(v)},${bOf(v)})`;
export const hash2 = (x, y, s = 0) => {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 2147483647)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

export class Buf {
  constructor(w, h) { this.w = w; this.h = h; this.d = new Uint32Array(w * h); }
  clone() { const b = new Buf(this.w, this.h); b.d.set(this.d); return b; }
  px(x, y, c) {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    this.d[y * this.w + x] = C(c);
  }
  get(x, y) { return x < 0 || y < 0 || x >= this.w || y >= this.h ? 0 : this.d[y * this.w + x]; }
  rect(x, y, w, h, c) {
    x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, c);
  }
  /** Shaded rect, r = [dark, mid, light, hi]; light from top-left. */
  srect(x, y, w, h, r) {
    x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      let c = r[1];
      if (w >= 3 || h >= 3) {
        if (j === h - 1 || i === w - 1) c = r[0];
        else if (j === 0 || i === 0) c = r[2];
        if (i === 0 && j === 0 && w >= 3 && h >= 3) c = r[3];
      } else c = i === 0 ? r[2] : r[1];
      this.px(x + i, y + j, c);
    }
  }
  /** Shaded ellipse centered (cx,cy) radii rx,ry; r = [dark, mid, light, hi]. */
  sell(cx, cy, rx, ry, r, lx = -0.55, ly = -0.75) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - cy) / ry;
        const dd = nx * nx + ny * ny;
        if (dd > 1) continue;
        const v = -(nx * -lx + ny * -ly) * 0.9 - dd * 0.35 + 0.1;
        // v>0 toward light. rim darkening when far from light
        const t = nx * lx + ny * ly; // >0 means facing light
        const q = t * 0.9 - dd * 0.45;
        this.px(x, y, q > 0.52 ? r[3] : q > 0.08 ? r[2] : q > -0.5 ? r[1] : r[0]);
        void v;
      }
    }
  }
  line(x0, y0, x1, y1, c, th = 1) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (let n = 0; n < 400; n++) {
      if (th <= 1) this.px(x0, y0, c); else this.rect(x0, y0, th, th, c);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }
  blit(o, dx = 0, dy = 0) {
    for (let y = 0; y < o.h; y++) for (let x = 0; x < o.w; x++) {
      const v = o.d[y * o.w + x];
      if (v) this.px(x + dx, y + dy, v);
    }
  }
  count() { let n = 0; for (let i = 0; i < this.d.length; i++) if (this.d[i]) n++; return n; }
  /** 1px outline around opaque pixels, color derived from the neighbouring pixel (dark) or fixed. */
  outline(fixed) {
    const { w, h, d } = this;
    const add = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (d[y * w + x]) continue;
      let n = 0;
      if (x > 0 && d[y * w + x - 1]) n = d[y * w + x - 1];
      else if (x < w - 1 && d[y * w + x + 1]) n = d[y * w + x + 1];
      else if (y > 0 && d[(y - 1) * w + x]) n = d[(y - 1) * w + x];
      else if (y < h - 1 && d[(y + 1) * w + x]) n = d[(y + 1) * w + x];
      if (n) add.push(y * w + x, fixed ? C(fixed) : pack(rOf(n) * 0.18 + 10, gOf(n) * 0.18 + 6, bOf(n) * 0.2 + 16));
    }
    for (let i = 0; i < add.length; i += 2) d[add[i]] = add[i + 1];
    return this;
  }
  /** Blend all pixels toward a color (hit flash). */
  flash(amt, c = '#ffffff') {
    const t = C(c), tr = rOf(t), tg = gOf(t), tb = bOf(t);
    for (let i = 0; i < this.d.length; i++) {
      const v = this.d[i];
      if (v) this.d[i] = pack(rOf(v) + (tr - rOf(v)) * amt, gOf(v) + (tg - gOf(v)) * amt, bOf(v) + (tb - bOf(v)) * amt);
    }
    return this;
  }
  /** Multiply-ish tint toward color (e.g. enrage red / death darkening). */
  tint(c, amt) { return this.flash(amt, c); }
  mapColors(fn) {
    for (let i = 0; i < this.d.length; i++) { const v = this.d[i]; if (v) this.d[i] = fn(v) >>> 0; }
    return this;
  }
  /** New buffer rotated by angle (rad, clockwise on screen) about (ox,oy), nearest-neighbour. */
  rotated(ang, ox, oy, scale = 1) {
    const o = new Buf(this.w, this.h), ca = Math.cos(-ang), sa = Math.sin(-ang);
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const dx = (x + 0.5 - ox) / scale, dy = (y + 0.5 - oy) / scale;
      const sx = Math.floor(ox + dx * ca - dy * sa), sy = Math.floor(oy + dx * sa + dy * ca);
      o.d[y * this.w + x] = this.get(sx, sy);
    }
    return o;
  }
  /** New buffer scaled by (sx,sy) about (ox,oy), then shifted by (tx,ty). */
  scaled(sx, sy, ox, oy, tx = 0, ty = 0) {
    const o = new Buf(this.w, this.h);
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const px = Math.floor(ox + (x + 0.5 - ox - tx) / sx), py = Math.floor(oy + (y + 0.5 - oy - ty) / sy);
      o.d[y * this.w + x] = this.get(px, py);
    }
    return o;
  }
  shifted(dx, dy) { return this.scaled(1, 1, 0, 0, dx, dy); }
  mirrored() {
    const o = new Buf(this.w, this.h);
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) o.d[y * this.w + x] = this.d[y * this.w + (this.w - 1 - x)];
    return o;
  }
  /** Randomly erase a fraction p of pixels (deterministic by seed). */
  dissolve(p, seed = 1) {
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (hash2(x, y, seed) < p) this.d[y * this.w + x] = 0;
    return this;
  }
  /** Blit into a canvas context (putImageData fast path: overwrites the target rect; falls back to one fillRect per pixel). */
  toCtx(ctx, dx, dy) {
    if (ctx.createImageData && LE) {
      const id = ctx.createImageData(this.w, this.h);
      new Uint32Array(id.data.buffer).set(this.d);
      ctx.putImageData(id, dx, dy);
      return;
    }
    let last = -1;
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const v = this.d[y * this.w + x];
      if (!v) continue;
      if (v !== last) { ctx.fillStyle = cssOf(v); last = v; }
      ctx.fillRect(dx + x, dy + y, 1, 1);
    }
  }
}

/** Direction helpers for rays: angle 0 = up, clockwise. */
export const dirVec = (a) => [Math.sin(a), -Math.cos(a)];
