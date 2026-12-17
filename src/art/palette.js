// Shared palette + color helpers for all procedural art (DIVINE SINS).
// Pure functions, no side effects. Hex strings are '#rrggbb'.

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

export function hexToRgb(hex) {
  let h = String(hex || '#000000').replace('#', '');
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  const n = parseInt(h.slice(0, 6), 16) || 0;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function rgbToHex(r, g, b) {
  const f = (v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0');
  return '#' + f(r) + f(g) + f(b);
}

/** Linear mix a->b by t (0..1). */
export function mix(a, b, t) {
  const A = hexToRgb(a), B = hexToRgb(b);
  return rgbToHex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t);
}

/** Shade: amt -1..1. Negative darkens toward a cool deep purple, positive lightens toward warm white. */
export function shade(hex, amt) {
  return amt < 0 ? mix(hex, '#0c0818', Math.min(1, -amt)) : mix(hex, '#fff4dc', Math.min(1, amt));
}

/** HSL -> hex. h 0..360, s and l either 0..1 or 0..100. */
export function hsl(h, s, l) {
  if (s > 1) s /= 100;
  if (l > 1) l /= 100;
  h = ((h % 360) + 360) % 360;
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return rgbToHex(f(0) * 255, f(8) * 255, f(4) * 255);
}

/** Ramp of n tones dark -> light around a base color (base sits roughly at index n*0.4). Hue-shifted shadows. */
export function ramp(hex, n = 4) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0.5 : i / (n - 1);
    const amt = -0.45 + t * 0.95; // -0.45 .. +0.5
    out.push(amt < 0 ? mix(hex, '#0c0818', -amt * 0.9) : mix(hex, '#fff4dc', amt * 0.75));
  }
  return out;
}

export const SIN_COLORS = {
  pride: '#b070ff', greed: '#ffd23a', lust: '#ff5fa8', envy: '#4fd36a',
  gluttony: '#ff8a3a', wrath: '#ff3b30', sloth: '#6fb0d0',
};
export const CLASS_COLORS = {
  swordsman: '#c0503a', archer: '#4f9a4a', mage: '#4a6cd8',
  assassin: '#6a4a8a', paladin: '#e0c060', necromancer: '#5aa07a',
};
export const RARITY_NAMES = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic', 'divine'];
export const RARITY_COLORS = ['#9d9d9d', '#5fd35f', '#4a90ff', '#b45cff', '#ff9a2e', '#ff4d6a', '#fff3a8'];
export const OUTLINE_COLOR = '#120e1a';

/**
 * Add a 1px outline (4-neighbour) around opaque pixels inside a rect of a canvas context.
 * Transparent pixels adjacent to opaque ones are filled with `color`.
 */
export function outline(ctx, x = 0, y = 0, w, h, color = OUTLINE_COLOR) {
  if (w == null) { w = ctx.canvas.width - x; h = ctx.canvas.height - y; }
  const d = ctx.getImageData(x, y, w, h).data;
  const op = (i, j) => i >= 0 && j >= 0 && i < w && j < h && d[(j * w + i) * 4 + 3] > 8;
  ctx.fillStyle = color;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    if (op(i, j)) continue;
    if (op(i - 1, j) || op(i + 1, j) || op(i, j - 1) || op(i, j + 1)) ctx.fillRect(x + i, y + j, 1, 1);
  }
}
