// ENV agent: seamless tileable textures (periodic noise => wraps on both axes).
import { C, mix, shade, hsl, ramp, pickRamp, lerpRamp, pnoise, pfbm, pvoronoi, hash2, bayer, Pix, SINS } from './env-color.js';

export const TEXTURE_KINDS = ['stone', 'metal', 'wood', 'cloth', 'bone', 'lava', 'ice', 'water', 'corruption', 'divine', 'noise',
  'sin-pride', 'sin-greed', 'sin-lust', 'sin-envy', 'sin-gluttony', 'sin-wrath', 'sin-sloth'];

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const R = (c) => ramp(c, 5);
const TAU = Math.PI * 2;

const PAL = {
  stone: R('#6c6c7c'), metal: ['#22242c', '#3a3e4a', '#5a606e', '#8a92a4', '#c4ccdc'], wood: ['#2a190c', '#46301a', '#664526', '#8a6038', '#b08050'],
  cloth: R('#8a2a3a'), bone: ['#7a7058', '#a89e84', '#cec4a8', '#e8e0c8', '#fbf8ec'], lava: ['#2a0a06', '#8a1c08', '#d44a0c', '#ff8c1a', '#ffe060'],
  ice: ['#3a6a9a', '#5a9aca', '#8accea', '#bce8fa', '#f4fdff'], water: ['#123c66', '#1c5a8e', '#2e82b8', '#58acd8', '#b8e8f8'],
  corruption: ['#0a0612', '#1c0c2c', '#3a1658', '#6a2a92', '#b05ad8'], divine: ['#c89a3a', '#e8c25a', '#f8e08a', '#fff4c0', '#ffffff'],
  noise: ['#101018', '#2a2a36', '#4a4a5c', '#7a7a90', '#b8b8cc'],
};
const SINPAL = {
  pride: ['#241440', '#46267a', '#7a46c0', '#b88aff', '#f0e0ff'], greed: ['#4a3206', '#8a5e0e', '#c89018', '#f6cc3a', '#fff6b0'],
  lust: ['#3a0a24', '#7a1a4a', '#c0306e', '#ff6ea8', '#ffd0e4'], envy: ['#06240e', '#0e4a22', '#1e7a3a', '#3ec06a', '#a8f6c0'],
  gluttony: ['#3a1a06', '#7a3a0c', '#c0661c', '#f0a040', '#ffe0a0'], wrath: ['#240404', '#6a0a0a', '#b81c14', '#ff4a24', '#ffc060'],
  sloth: ['#1a2230', '#2e3c52', '#4a6080', '#7a98b8', '#c0d4e6'],
};

export function makeTexture(kind = 'noise', size = 64, seed = 1) {
  size = Math.max(8, size | 0);
  const s = (seed >>> 0) % 1009 + 3, P = new Pix(size, size), k = Math.max(2, Math.round(size / 16)); // lattice scale
  const cellsFor = (n) => Math.max(1, Math.round((size / 64) * n));
  const f = (fn) => { for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) P.set(x, y, fn(x / size, y / size, x, y)); };
  const q = (rp, t, x, y, sp = 0.08) => pickRamp(rp, clamp(t + (bayer(x, y) - 0.5) * sp));
  const base = kind.startsWith('sin-') ? SINPAL[kind.slice(4)] : PAL[kind];
  if (!base) throw new Error('unknown texture kind: ' + kind);
  const rp = base;
  switch (kind) {
    case 'stone': {
      const c = cellsFor(5); f((u, v, x, y) => { const vo = pvoronoi(u, v, c, s, 0.8), e = vo.d2 - vo.d1; if (e < 0.07) return rp[0]; let t = 0.4 + vo.id * 0.25 + (vo.dx + vo.dy) * 0.3 + (pfbm(u, v, cellsFor(8), 3, s) - 0.5) * 0.35; if (e < 0.13) t -= 0.12; return q(rp, t, x, y); }); break;
    }
    case 'metal': {
      const c = cellsFor(2); f((u, v, x, y) => { const brush = pnoise(u * 1, v * 24 * size / 64, 1000, s) * 0 + hash2(0, y, s) * 0.12 + pnoise(u, v, cellsFor(6), s) * 0.15; const px = Math.floor(u * 2 * 1), py = Math.floor(v * 2), lx = (x % (size / 2)), ly = (y % (size / 2)), hs = size / 2; let t = 0.42 + brush + (pfbm(u, v, c * 2, 2, s) - 0.5) * 0.25; if (lx < 1 || ly < 1) t += 0.28; if (lx > hs - 2 || ly > hs - 2) t -= 0.35; const rx = Math.min(lx, hs - 1 - lx), ry = Math.min(ly, hs - 1 - ly); if (rx >= 2 && rx <= 3 && ry >= 2 && ry <= 3) t = rx === 2 && ry === 2 ? 0.95 : 0.2; return q(rp, t, x, y, 0.05); }); break;
    }
    case 'wood': {
      f((u, v, x, y) => { const warp = pfbm(u, v, cellsFor(4), 3, s) * 1.6, ring = Math.sin((v * 6 + warp + Math.sin(u * TAU) * 0.06) * TAU); const plank = Math.floor(u * 4), lx = Math.floor(u * size) % Math.max(1, size / 4); let t = 0.5 + ring * 0.14 + hash2(plank, 0, s) * 0.2 + (pnoise(u, v, cellsFor(2) * 3, s) - 0.5) * 0.1; if (lx === 0) t = 0.06; else if (lx === 1) t += 0.12; return q(rp, t, x, y, 0.06); }); break;
    }
    case 'cloth': {
      f((u, v, x, y) => { const wx = Math.floor(x / 2) & 1, wy = Math.floor(y / 2) & 1, over = (wx ^ wy) === 0; let t = 0.45 + (over ? 0.12 : -0.1) + (((x & 1) + (y & 1)) === 0 ? 0.08 : 0) + (pfbm(u, v, cellsFor(5), 3, s) - 0.5) * 0.3; const st = Math.floor(u * 4); if (st % 2 === 0) t += 0.1; return q(rp, t, x, y, 0.04); }); break;
    }
    case 'bone': {
      f((u, v, x, y) => { const n = pfbm(u, v, cellsFor(6), 4, s), pit = pnoise(u, v, cellsFor(16), s + 3) > 0.78; let t = 0.62 + (n - 0.5) * 0.6 - (pit ? 0.3 : 0) + Math.sin((v + n * 0.5) * TAU * 3) * 0.05; return q(rp, t, x, y, 0.08); }); break;
    }
    case 'lava': {
      const c = cellsFor(4); f((u, v, x, y) => { const vo = pvoronoi(u, v, c, s, 0.9), e = vo.d2 - vo.d1, n = pfbm(u, v, cellsFor(6), 3, s); let t = 0.55 + (n - 0.5) * 0.6 + (e > 0.22 ? -0.45 : 0.1) ; if (e < 0.1) t = 0.9 - e * 2; if (e > 0.18) t = 0.12 + n * 0.3; return q(rp, t, x, y, 0.1); }); break;
    }
    case 'ice': {
      const c = cellsFor(3); f((u, v, x, y) => { const vo = pvoronoi(u, v, c, s, 0.8), e = vo.d2 - vo.d1, n = pfbm(u, v, cellsFor(6), 3, s); let t = 0.6 + (n - 0.5) * 0.5 + (vo.id - 0.5) * 0.18; if (e < 0.05) t = 0.98; else if (e < 0.09) t = 0.35; return q(rp, t, x, y, 0.08); }); break;
    }
    case 'water': {
      f((u, v, x, y) => { const n = pfbm(u, v, cellsFor(4), 3, s), w = Math.sin((v * 5 + u * 2 + n * 1.5) * TAU); let t = 0.3 + n * 0.4 + (w > 0.8 ? 0.35 : w > 0.6 ? 0.12 : 0); return q(rp, t, x, y, 0.06); }); break;
    }
    case 'corruption': {
      const c = cellsFor(3); f((u, v, x, y) => { const n = pfbm(u, v, cellsFor(5), 4, s), vo = pvoronoi(u + n * 0.08, v, c, s, 0.9), e = vo.d2 - vo.d1; let t = 0.2 + n * 0.45; if (e < 0.08) t = 0.85 - e * 4; if (n > 0.66) t += 0.12; return q(rp, t, x, y, 0.1); }); break;
    }
    case 'divine': {
      f((u, v, x, y) => { const n = pfbm(u, v, cellsFor(4), 4, s), ray = Math.sin((u + v) * TAU * 3 + n * 4); let t = 0.6 + (n - 0.5) * 0.7 + (ray > 0.9 ? 0.2 : 0); const sp = hash2(x, y, s) > 0.985; return sp ? '#ffffff' : q(rp, t, x, y, 0.05); }); break;
    }
    case 'noise': f((u, v, x, y) => q(rp, pfbm(u, v, cellsFor(4), 4, s), x, y, 0.1)); break;
    case 'sin-pride': {
      f((u, v, x, y) => { const n = pfbm(u, v, cellsFor(4), 3, s), d = Math.abs(((u + v + n * 0.3) * 4) % 1 - 0.5), d2 = Math.abs(((u - v + n * 0.3) * 4) % 1 - 0.5); let t = 0.4 + n * 0.3; if (d < 0.06 || d2 < 0.06) t = 0.92; else if (Math.min(d, d2) < 0.12) t = 0.18; return q(rp, t, x, y, 0.06); }); break;
    }
    case 'sin-greed': {
      const r = size / 4; f((u, v, x, y) => { const row = Math.floor(y / (r / 2)), off = (row & 1) * r / 2, cx = ((x + off) % r) - r / 2, cy = (y % (r / 2)) - 0, d = Math.hypot(cx, ((y % r) - r / 2) * 1.0); let t = 0.5 + (pfbm(u, v, cellsFor(6), 2, s) - 0.5) * 0.3; const ring = Math.abs(d - r * 0.36); if (ring < 0.7) t = 0.9 - cx / r * 0.4; else if (d < r * 0.36) t = 0.55 + (-cx - ((y % r) - r / 2)) / r * 0.3; else t = 0.18; return q(rp, t, x, y, 0.05); }); break;
    }
    case 'sin-lust': {
      f((u, v, x, y) => { const n = pfbm(u, v, cellsFor(3), 3, s), w = Math.sin((u * 3 + Math.sin(v * TAU * 2) * 0.12 + n * 0.5) * TAU); let t = 0.5 + w * 0.3 + (n - 0.5) * 0.2; if (Math.abs(w) > 0.97) t = 0.95; return q(rp, t, x, y, 0.05); }); break;
    }
    case 'sin-envy': {
      const c = cellsFor(5); f((u, v, x, y) => { const vo = pvoronoi(u, v, c, s, 0.8), e = vo.d2 - vo.d1; let t = 0.35 + vo.id * 0.3 + (vo.dx + vo.dy) * 0.35; if (e < 0.07) t = 0.08; const vein = Math.abs(Math.sin((u * 2 + pfbm(u, v, cellsFor(4), 3, s)) * TAU)); if (vein < 0.07 && e > 0.07) t = 0.95; return q(rp, t, x, y, 0.06); }); break;
    }
    case 'sin-gluttony': {
      f((u, v, x, y) => { const n = pfbm(u, v, cellsFor(3), 3, s), sw = Math.sin((Math.atan2(v - 0.5, u - 0.5) * 3 + Math.hypot(u - 0.5, v - 0.5) * 18 + n * 3) * 1); const vo = pvoronoi(u, v, cellsFor(5), s + 2, 0.9); let t = 0.5 + sw * 0.18 + (n - 0.5) * 0.4; if (vo.d1 < 0.1) t = 0.95 - vo.d1 * 3; else if (vo.d1 < 0.14) t = 0.15; return q(rp, t, x, y, 0.06); }); break;
    }
    case 'sin-wrath': {
      f((u, v, x, y) => { const n = pfbm(u, v * 1.0, cellsFor(5), 4, s), fl = pfbm(u + n * 0.15, v * 0.5 + n * 0.3, cellsFor(3), 3, s + 9); let t = 0.15 + fl * 0.9 + (fl > 0.62 ? 0.12 : 0); const vo = pvoronoi(u, v, cellsFor(3), s, 0.9); if (vo.d2 - vo.d1 < 0.05) t = 0.95; return q(rp, t, x, y, 0.1); }); break;
    }
    case 'sin-sloth': {
      f((u, v, x, y) => { const n = pfbm(u, v, cellsFor(3), 4, s), band = Math.sin((v * 4 + n * 1.6) * TAU); let t = 0.45 + band * 0.18 + (n - 0.5) * 0.4; if (pnoise(u, v, cellsFor(10), s + 4) > 0.8) t += 0.2; return q(rp, t, x, y, 0.05); }); break;
    }
  }
  return P.toCanvas();
}
