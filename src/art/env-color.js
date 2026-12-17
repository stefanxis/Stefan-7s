// ENV agent shared helpers: colour math, periodic noise, software pixel raster (Pix).
// Everything is deterministic and works in browser and node (canvas only used at the very end via mkCanvas).
import { mkCanvas } from '../core/canvas.js';

// ---------- constants ----------
export const RARITY_HEX = ['#9d9d9d', '#5fd35f', '#4a90ff', '#b45cff', '#ff9a2e', '#ff4d6a', '#fff3a8'];
export const RARITY_NAMES = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic', 'divine'];
export const SIN_HEX = {
  pride: '#c9a8ff', greed: '#f2c230', lust: '#ff5fa2', envy: '#3fbf6a',
  gluttony: '#d9873a', wrath: '#e0302a', sloth: '#6c8fb0',
};
export const SINS = ['pride', 'greed', 'lust', 'envy', 'gluttony', 'wrath', 'sloth'];
export const ELEMENT_HEX = {
  physical: '#c8c8d0', fire: '#ff6a2a', ice: '#7fdcff', lightning: '#ffe84a', poison: '#7bd23a',
  holy: '#fff0a0', dark: '#7a3fc0', arcane: '#d060ff', earth: '#b48a4a', wind: '#9fe8d0',
};
export const ELEMENTS = Object.keys(ELEMENT_HEX);
export const STATUS_IDS = ['burn', 'freeze', 'poison', 'stun', 'slow', 'bleed', 'silence', 'fear', 'blind', 'root'];
export const BIOMES = ['city', 'forest', 'desert', 'snow', 'swamp', 'volcano', 'ruins', 'crypt', 'hell', 'heaven', 'cave', 'coast'];

// ---------- colour (arrays [r,g,b]) ----------
const hexCache = new Map();
export function C(c) {
  if (Array.isArray(c)) return c;
  let v = hexCache.get(c);
  if (!v) {
    let s = c.replace('#', '');
    if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
    v = [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)];
    hexCache.set(c, v);
  }
  return v;
}
const h2 = (n) => (n < 16 ? '0' : '') + n.toString(16);
export function toHex(c) { c = C(c); return '#' + h2(c[0] | 0) + h2(c[1] | 0) + h2(c[2] | 0); }
export function mix(a, b, t) {
  a = C(a); b = C(b);
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t].map(Math.round);
}
// amt in -1..1; darks drift toward cool purple, lights toward warm white (pixel-art hue shifting)
export function shade(c, amt) {
  c = C(c);
  const t = Math.abs(amt);
  const tgt = amt < 0 ? [18, 12, 38] : [255, 244, 214];
  return mix(c, tgt, t);
}
export function hsl(h, s, l) {
  h = ((h % 360) + 360) % 360; s = Math.max(0, Math.min(1, s)); l = Math.max(0, Math.min(1, l));
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [Math.round(f(0) * 255), Math.round(f(8) * 255), Math.round(f(4) * 255)];
}
export function toHSL(c) {
  c = C(c); const r = c[0] / 255, g = c[1] / 255, b = c[2] / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; let h = 0, s = 0;
  if (mx !== mn) {
    const d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60;
  }
  return [h, s, l];
}
// n-colour ramp dark -> light around base
export function ramp(c, n = 5) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0 : (i / (n - 1)) * 2 - 1; // -1..1
    out.push(shade(c, t < 0 ? t * 0.62 : t * 0.5));
  }
  return out;
}
// pick from ramp by 0..1 value
export function pickRamp(r, v) { return r[Math.max(0, Math.min(r.length - 1, Math.floor(v * r.length)))]; }
export function lerpRamp(r, v) {
  v = Math.max(0, Math.min(0.9999, v)) * (r.length - 1); const i = Math.floor(v);
  return mix(r[i], r[i + 1], v - i);
}

// ---------- hashing / noise ----------
export function hash2(x, y, seed = 0) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 2147483647)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
const sm = (t) => t * t * (3 - 2 * t);
// periodic value noise: u,v in [0,1) wraps over `cells` lattice cells
export function pnoise(u, v, cells, seed = 0) {
  const x = u * cells, y = v * cells;
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = sm(x - x0), fy = sm(y - y0);
  const m = (i) => ((i % cells) + cells) % cells;
  const a = hash2(m(x0), m(y0), seed), b = hash2(m(x0 + 1), m(y0), seed);
  const c = hash2(m(x0), m(y0 + 1), seed), d = hash2(m(x0 + 1), m(y0 + 1), seed);
  return (a + (b - a) * fx) + ((c + (d - c) * fx) - (a + (b - a) * fx)) * fy;
}
export function pfbm(u, v, cells, oct = 3, seed = 0) {
  let amp = 0.5, sum = 0, tot = 0, c = cells;
  for (let o = 0; o < oct; o++) { sum += pnoise(u, v, c, seed + o * 101) * amp; tot += amp; amp *= 0.5; c *= 2; }
  return sum / tot;
}
// non-periodic value noise (backgrounds)
export function noise2(x, y, seed = 0) {
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = sm(x - x0), fy = sm(y - y0);
  const a = hash2(x0, y0, seed), b = hash2(x0 + 1, y0, seed), c = hash2(x0, y0 + 1, seed), d = hash2(x0 + 1, y0 + 1, seed);
  return (a + (b - a) * fx) + ((c + (d - c) * fx) - (a + (b - a) * fx)) * fy;
}
export function fbm2(x, y, oct = 4, seed = 0) {
  let amp = 0.5, f = 1, s = 0, t = 0;
  for (let o = 0; o < oct; o++) { s += noise2(x * f, y * f, seed + o * 57) * amp; t += amp; amp *= 0.5; f *= 2; }
  return s / t;
}
// periodic Voronoi: returns {d1,d2,id} for cell points on a `cells`x`cells` wrapped grid; u,v in [0,1)
export function pvoronoi(u, v, cells, seed = 0, jitter = 0.85) {
  const x = u * cells, y = v * cells, xi = Math.floor(x), yi = Math.floor(y);
  let d1 = 9, d2 = 9, id = 0, cx = 0, cy = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const gx = xi + i, gy = yi + j, mx = ((gx % cells) + cells) % cells, my = ((gy % cells) + cells) % cells;
    const px = gx + 0.5 + (hash2(mx, my, seed) - 0.5) * jitter, py = gy + 0.5 + (hash2(mx, my, seed + 7) - 0.5) * jitter;
    const dx = px - x, dy = py - y, d = Math.sqrt(dx * dx + dy * dy);
    if (d < d1) { d2 = d1; d1 = d; id = hash2(mx, my, seed + 13); cx = dx; cy = dy; } else if (d < d2) d2 = d;
  }
  return { d1, d2, id, dx: cx, dy: cy };
}
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const bayer = (x, y) => (BAYER[((y & 3) << 2) | (x & 3)] + 0.5) / 16;

// ---------- Pix: software RGBA raster ----------
export class Pix {
  constructor(w, h) { this.w = w; this.h = h; this.d = new Uint8ClampedArray(w * h * 4); }
  static fromCanvas(cv) {
    const w = cv.width, h = cv.height, p = new Pix(w, h);
    p.d.set(cv.getContext('2d').getImageData(0, 0, w, h).data); return p;
  }
  clone() { const p = new Pix(this.w, this.h); p.d.set(this.d); return p; }
  set(x, y, c, a = 255) {
    if (!c) return;
    x = Math.floor(x); y = Math.floor(y); if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    c = C(c); const i = (y * this.w + x) * 4; this.d[i] = c[0]; this.d[i + 1] = c[1]; this.d[i + 2] = c[2]; this.d[i + 3] = a;
  }
  // alpha-over blend
  blend(x, y, c, a = 1) {
    x |= 0; y |= 0; if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    c = C(c); const i = (y * this.w + x) * 4, d = this.d, da = d[i + 3] / 255;
    const oa = a + da * (1 - a); if (oa <= 0) return;
    d[i] = (c[0] * a + d[i] * da * (1 - a)) / oa; d[i + 1] = (c[1] * a + d[i + 1] * da * (1 - a)) / oa;
    d[i + 2] = (c[2] * a + d[i + 2] * da * (1 - a)) / oa; d[i + 3] = oa * 255;
  }
  // additive glow
  add(x, y, c, k = 1) {
    x |= 0; y |= 0; if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    c = C(c); const i = (y * this.w + x) * 4, d = this.d;
    d[i] += c[0] * k; d[i + 1] += c[1] * k; d[i + 2] += c[2] * k; d[i + 3] = Math.max(d[i + 3], Math.min(255, 255 * k * 1.2));
  }
  get(x, y) {
    x |= 0; y |= 0; if (x < 0 || y < 0 || x >= this.w || y >= this.h) return [0, 0, 0, 0];
    const i = (y * this.w + x) * 4; return [this.d[i], this.d[i + 1], this.d[i + 2], this.d[i + 3]];
  }
  alpha(x, y) { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= this.w || y >= this.h) return 0; return this.d[(y * this.w + x) * 4 + 3]; }
  fill(c) { for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) this.set(x, y, c); }
  rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, typeof c === 'function' ? c(i, j) : c); }
  hline(x, y, w, c) { for (let i = 0; i < w; i++) this.set(x + i, y, c); }
  vline(x, y, h, c) { for (let i = 0; i < h; i++) this.set(x, y + i, c); }
  line(x0, y0, x1, y1, c) {
    x0 |= 0; y0 |= 0; x1 |= 0; y1 |= 0;
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx + dy;
    for (;;) {
      this.set(x0, y0, c); if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; }
    }
  }
  // thick line with per-pixel shader fn(t along 0..1, s across -1..1) -> colour|null
  tline(x0, y0, x1, y1, w, shader) {
    const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len, hw = w / 2;
    const minx = Math.floor(Math.min(x0, x1) - hw - 1), maxx = Math.ceil(Math.max(x0, x1) + hw + 1);
    const miny = Math.floor(Math.min(y0, y1) - hw - 1), maxy = Math.ceil(Math.max(y0, y1) + hw + 1);
    for (let y = miny; y <= maxy; y++) for (let x = minx; x <= maxx; x++) {
      const px = x + 0.5 - x0, py = y + 0.5 - y0, t = (px * ux + py * uy) / len, s = (-px * uy + py * ux) / hw;
      if (t < 0 || t > 1 || s < -1 || s > 1) continue;
      const c = typeof shader === 'function' ? shader(t, s, x, y) : shader; if (c) this.set(x, y, c);
    }
  }
  // filled ellipse; shader(nx,ny,x,y) with nx,ny -1..1, or colour
  ellipse(cx, cy, rx, ry, shader) {
    for (let y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y++) for (let x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx + 1); x++) {
      const nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - cy) / ry;
      if (nx * nx + ny * ny <= 1) { const c = typeof shader === 'function' ? shader(nx, ny, x, y) : shader; if (c) this.set(x, y, c); }
    }
  }
  // lit ellipse/sphere with top-left light using ramp (dark->light), dithered bands
  sphere(cx, cy, rx, ry, rp, opt = {}) {
    const lx = opt.lx ?? -0.55, ly = opt.ly ?? -0.65, flat = opt.flat ?? 0;
    this.ellipse(cx, cy, rx, ry, (nx, ny, x, y) => {
      const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
      let l = nx * lx + ny * ly + nz * 0.55; l = 0.12 + 0.88 * (l * 0.5 + 0.5);
      l = l * (1 - flat) + 0.55 * flat;
      l += (bayer(x, y) - 0.5) * 0.16 + (opt.tex ? (opt.tex(x, y) - 0.5) * 0.3 : 0);
      return pickRamp(rp, l);
    });
  }
  // polygon scanline fill; pts [[x,y]...]; shader(x,y) or colour
  poly(pts, shader) {
    let miny = 1e9, maxy = -1e9; for (const p of pts) { miny = Math.min(miny, p[1]); maxy = Math.max(maxy, p[1]); }
    for (let y = Math.floor(miny); y <= Math.ceil(maxy); y++) {
      const yy = y + 0.5, xs = [];
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length];
        if ((a[1] <= yy && b[1] > yy) || (b[1] <= yy && a[1] > yy)) xs.push(a[0] + ((yy - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
      }
      xs.sort((p, q) => p - q);
      for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.round(xs[i]); x < Math.round(xs[i + 1]); x++) {
        const c = typeof shader === 'function' ? shader(x, y) : shader; if (c) this.set(x, y, c);
      }
    }
  }
  // stamp a char map. rows: array of strings, map: char -> colour
  stamp(x, y, rows, map, flip = false) {
    for (let j = 0; j < rows.length; j++) {
      const r = rows[j];
      for (let i = 0; i < r.length; i++) { const ch = flip ? r[r.length - 1 - i] : r[i]; if (ch !== '.' && ch !== ' ' && map[ch]) this.set(x + i, y + j, map[ch]); }
    }
  }
  // draw other Pix on top (alpha over); mask-aware
  draw(src, dx = 0, dy = 0) {
    for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) {
      const i = (y * src.w + x) * 4, a = src.d[i + 3]; if (!a) continue;
      if (a === 255) this.set(x + dx, y + dy, [src.d[i], src.d[i + 1], src.d[i + 2]]); else this.blend(x + dx, y + dy, [src.d[i], src.d[i + 1], src.d[i + 2]], a / 255);
    }
  }
  // 1px outline around opaque pixels. mode 'sel' = darker version of neighbour colour
  outline(col = null, amt = -0.72) {
    const w = this.w, h = this.h, out = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (this.d[(y * w + x) * 4 + 3] > 40) continue;
      let nb = null;
      for (const [ox, oy] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) {
        const xx = x + ox, yy = y + oy; if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
        const i = (yy * w + xx) * 4; if (this.d[i + 3] > 200) { nb = [this.d[i], this.d[i + 1], this.d[i + 2]]; break; }
      }
      if (nb) out.push([x, y, col ? col : shade(nb, amt)]);
    }
    for (const [x, y, c] of out) this.set(x, y, c);
    return this;
  }
  // soft contact shadow under things (blend dark ellipse onto transparent px only)
  shadow(cx, cy, rx, ry, a = 0.35) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - cy) / ry; if (nx * nx + ny * ny > 1) continue;
      if (this.alpha(x, y) < 255) this.blend(x, y, [8, 6, 20], a * (this.alpha(x, y) ? 0.5 : 1));
    }
  }
  // all opaque pixels -> map colour (e.g. flash tint)
  mapPx(fn) {
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const i = (y * this.w + x) * 4; if (!this.d[i + 3]) continue;
      const c = fn([this.d[i], this.d[i + 1], this.d[i + 2]], x, y, this.d[i + 3]); if (c) { this.d[i] = c[0]; this.d[i + 1] = c[1]; this.d[i + 2] = c[2]; if (c[3] !== undefined) this.d[i + 3] = c[3]; }
    }
    return this;
  }
  flipX() { const p = new Pix(this.w, this.h); for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) { const a = this.get(this.w - 1 - x, y); p.set(x, y, a, a[3]); } return p; }
  resize(nw, nh) {
    const p = new Pix(nw, nh);
    for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) {
      const sx = Math.min(this.w - 1, Math.floor(((x + 0.5) * this.w) / nw)), sy = Math.min(this.h - 1, Math.floor(((y + 0.5) * this.h) / nh));
      const a = this.get(sx, sy); p.set(x, y, a, a[3]);
    }
    return p;
  }
  isEmpty() { for (let i = 3; i < this.d.length; i += 4) if (this.d[i]) return false; return true; }
  toCanvas() {
    const c = mkCanvas(this.w, this.h), x = c.getContext('2d'); x.imageSmoothingEnabled = false;
    const id = x.createImageData(this.w, this.h); id.data.set(this.d); x.putImageData(id, 0, 0); return c;
  }
}
export function canvasToURL(c) {
  if (c.toDataURL) return c.toDataURL('image/png');
  if (typeof document !== 'undefined') { const t = document.createElement('canvas'); t.width = c.width; t.height = c.height; t.getContext('2d').drawImage(c, 0, 0); return t.toDataURL('image/png'); }
  return '';
}
// draw a Pix onto a Pix of a larger sheet at tile slot
export function blitCanvas(dstCanvas, src, x, y) { dstCanvas.getContext('2d').drawImage(src, x, y); }
