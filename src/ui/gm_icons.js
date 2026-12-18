// Icon helpers for the GM menu: real game icons (items, skills, monsters, sin, class), map thumbnails, uiicons fallbacks.
import { portraitRect, frameRect, drawHiFrame, hiCrops } from '../art/sprites.js';
import { iconCanvas } from '../art/uiicons.js';

const BIOME_COL = { city: ['#8a7a5a', '#5a4a30', '#e8d9a0'], forest: ['#3f7a38', '#265224', '#7bc86c'], coast: ['#3a7fa8', '#1f4f70', '#e0d090'], cave: ['#5a5470', '#332e48', '#8ad0e8'], desert: ['#c9a45a', '#8a6a30', '#e8d08a'], swamp: ['#4f6a3a', '#2d4a35', '#9ad05a'], snow: ['#c8dcec', '#8aa8c8', '#ffffff'], volcano: ['#7a3a2a', '#3a1a14', '#ff7a3a'], ruins: ['#8a8070', '#5a5448', '#d8c8a0'], crypt: ['#4a4058', '#26202e', '#a070d0'], hell: ['#7a1f1f', '#3a0c0c', '#ff4a2a'], heaven: ['#e8e0b0', '#b8a870', '#ffffff'], mountain: ['#7a7a82', '#4a4a52', '#c8c8d0'] };
const thumbs = {};
/** procedural terrain thumbnail (same look as the world map zones) */
export function mapThumb(m) {
  if (thumbs[m.id]) return thumbs[m.id];
  const t = document.createElement('canvas'); t.width = t.height = 24; const x = t.getContext('2d'), P = BIOME_COL[m.biome] || BIOME_COL.forest;
  let s0 = ((m.seed || 1) ^ [...m.id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7)) >>> 0; const rnd = () => ((s0 = (s0 * 1664525 + 1013904223) >>> 0) / 4294967296);
  x.fillStyle = P[0]; x.fillRect(0, 0, 24, 24);
  for (let k = 0; k < 40; k++) { x.fillStyle = rnd() < 0.5 ? P[1] : P[0]; x.globalAlpha = 0.55; x.fillRect((rnd() * 24) | 0, (rnd() * 24) | 0, 2 + (rnd() * 4 | 0), 2 + (rnd() * 4 | 0)); }
  x.globalAlpha = 1; const blob = (c, n, r) => { x.fillStyle = c; for (let b = 0; b < n; b++) { const cx = rnd() * 24, cy = rnd() * 24, rr = r * (0.6 + rnd()); for (let yy = -rr; yy <= rr; yy++) for (let xx = -rr; xx <= rr; xx++) if (xx * xx + yy * yy <= rr * rr) x.fillRect((cx + xx) | 0, (cy + yy) | 0, 1, 1); } };
  if (m.biome === 'coast' || m.biome === 'swamp' || m.biome === 'forest') blob(m.biome === 'swamp' ? '#2a5a4a' : '#2f6fa0', 2 + (rnd() * 2 | 0), 3);
  if (m.biome === 'volcano' || m.biome === 'hell') blob('#ff6a2a', 3, 2);
  if (m.biome === 'cave' || m.biome === 'crypt' || m.biome === 'ruins') blob(P[1], 4, 3); blob(P[2], 3, 1);
  if (m.kind === 'dungeon') { x.fillStyle = 'rgba(0,0,0,.45)'; x.fillRect(0, 0, 24, 24); x.fillStyle = P[0]; for (let r = 0; r < 4; r++) x.fillRect((rnd() * 16) | 0, (rnd() * 16) | 0, 5 + (rnd() * 3 | 0), 4); x.fillStyle = '#7a6a48'; x.fillRect(2, 11, 20, 2); }
  if (m.kind === 'city') { x.fillStyle = '#6a5a3a'; x.fillRect(0, 10, 24, 4); x.fillRect(10, 0, 4, 24); x.fillStyle = '#c9a84a'; for (let b = 0; b < 6; b++) x.fillRect(3 + (b % 3) * 7, 3 + (b > 2 ? 14 : 0), 4, 4); }
  return (thumbs[m.id] = t);
}
const GOLD = '#ffd04a';
/** gold-tinted uiicon canvas (trophy, crown, flame, cloud ...) for entries that have no sprite (titles, events, weather, achievements) */
export const uiIcon = (name, size = 32, color = GOLD) => iconCanvas(name, size, color);
export function classIcon(g, cls, size = 32) {
  try { const s = g.sheet('char', cls + '|pride|sword|male', { gender: 'male', sin: 'pride', weaponType: 'sword', seed: 1 }); if (!s) return null; const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; if (s.meta.hi && drawHiFrame(x, s.meta, 'down', 'idle', 0, 0, 0, size, size, hiCrops(s.meta).portrait)) return c; const r = portraitRect(s.meta); x.drawImage(r.cv || s.canvas, r.sx, r.sy, r.sw, r.sh, 0, 0, size, size); return c; } catch (e) { return null; }
}
