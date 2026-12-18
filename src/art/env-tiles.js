// ENV agent: 16px tile generation for all 12 biomes. Per-pixel, periodic noise => every variant tiles seamlessly.
import { mkCanvas } from '../core/canvas.js';
import { rng } from '../core/rng.js';
import { C, mix, shade, ramp, pickRamp, lerpRamp, pnoise, pfbm, pvoronoi, hash2, bayer, Pix, BIOMES } from './env-color.js';

const T = 16;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

// ---------------------------------------------------------------- biome configs
// ramps are dark -> light
export const BIOME_CFG = {
  city: {
    floor: { style: 'flag', rp: ['#625240', '#7c6a56', '#948068', '#ac9880', '#c6b49a'] }, // town: warm flagstone of the building blocks
    path: { style: 'cobble', rp: ['#6e6a62', '#8a857a', '#a8a294', '#c4beac', '#e0dac6'] }, // light cobblestone plaza and roads
    wall: { style: 'brick', rp: ['#2e1816', '#4c2822', '#6c382e', '#8e5042', '#b06c58'] },
    top: { rp: ['#22243a', '#323650', '#444a6c', '#5a6288', '#7882aa'], style: 'slate' },
    water: ['#1a3250', '#27507a', '#3a74a0', '#5a9cc4', '#a8d4ec'],
    haz: { name: 'sewer', rp: ['#14200e', '#24381a', '#3a5a22', '#5e8a30', '#a6d04a'], glow: '#9ae03a' },
    door: ['#2a1a10', '#4a2e1a', '#6a4426', '#8a5e34', '#aa7a48'],
    accents: ['lawn', 'lawnTuft', 'lawn', 'lawnRed', 'lawn', 'lawnTuft', 'lawnYellow', 'lawn'], // town lawns (outside the walls and back yards)
    edgeRp: null,
  },
  forest: {
    floor: { style: 'grass', rp: ['#1d4020', '#2a5c2a', '#37762f', '#4a9038', '#69b04a'] },
    path: { style: 'dirt', rp: ['#3c2a1a', '#53391f', '#6c4c2a', '#87653a', '#a58250'] },
    wall: { style: 'hedge', rp: ['#0f2c16', '#18421f', '#235c2a', '#337838', '#4c9648'] },
    top: { rp: ['#14381c', '#1e5026', '#2b6a30', '#3d8640', '#5aa452'], style: 'leaves' },
    water: ['#1a4468', '#256690', '#368cb4', '#62b8d4', '#b4e6f2'],
    haz: { name: 'bog', rp: ['#1a2410', '#2c3a18', '#42521f', '#5e7228', '#8a9c3a'], glow: '#b8d84a' },
    door: ['#241608', '#3e260f', '#5a3a1a', '#7a5226', '#9a6c36'],
    accents: ['flowerRed', 'flowerYellow', 'flowerWhite', 'mushroom', 'fern', 'leaf', 'pebbles', 'tuft'],
  },
  desert: {
    floor: { style: 'sand', rp: ['#a47c46', '#c09a5a', '#d6b472', '#e8ca8e', '#f6e0aa'] },
    path: { style: 'dirt', rp: ['#7e5e34', '#9a7842', '#b49054', '#ccaa6c', '#e0c488'] },
    wall: { style: 'block', rp: ['#6a4828', '#8a6034', '#a87a42', '#c69a58', '#e2ba78'] },
    top: { rp: ['#8a6234', '#a67c44', '#c29856', '#dab470', '#f0d08e'], style: 'slab' },
    water: ['#0e5a6a', '#18808a', '#28a8a8', '#58cbc0', '#b4f0e0'],
    haz: { name: 'quicksand', rp: ['#5a4020', '#7a5a2c', '#9a7a3c', '#bc9c56', '#dcc07a'], glow: '#e8c46a' },
    door: ['#3a2410', '#5a381a', '#7c5028', '#9e6c38', '#c08a4c'],
    accents: ['bonesSmall', 'drybush', 'pebbles', 'crack', 'skull', 'shell', 'feather', 'tuft'],
  },
  snow: {
    floor: { style: 'snow', rp: ['#8ea6c4', '#aec2da', '#cadbec', '#e6f0fa', '#ffffff'] },
    path: { style: 'dirt', rp: ['#6a7c96', '#8294ae', '#9cb0c8', '#b8cade', '#d4e2f0'] },
    wall: { style: 'cliff', rp: ['#2c4468', '#40608c', '#5a80ac', '#82a8cc', '#b4d4e8'] },
    top: { rp: ['#a4bad4', '#c0d2e6', '#d8e6f4', '#eef6fc', '#ffffff'], style: 'snowcap' },
    water: ['#142a4c', '#1e4272', '#2c6296', '#4c8cbe', '#9ccce8'],
    haz: { name: 'cryo', rp: ['#6a8cb4', '#8cb0d2', '#b0d2ea', '#d6ecf8', '#ffffff'], glow: '#7ae6ff' },
    door: ['#28201c', '#40322a', '#5a483a', '#78604c', '#947a60'],
    accents: ['iceShard', 'snowdrift', 'pebbles', 'tuft', 'feather', 'crack', 'bonesSmall', 'flowerWhite'],
  },
  swamp: {
    floor: { style: 'mud', rp: ['#182216', '#243220', '#34442a', '#485c36', '#647a46'] },
    path: { style: 'planks', rp: ['#2a2018', '#3c2e20', '#52402c', '#6c563a', '#887048'] },
    wall: { style: 'palisade', rp: ['#161a12', '#262e1c', '#3a4428', '#52603a', '#6e8050'] },
    top: { rp: ['#1c2418', '#2a3622', '#3c4a2e', '#526640', '#6e8458'], style: 'leaves' },
    water: ['#1c2c22', '#2a4234', '#3c5e46', '#587e5a', '#8aaa78'],
    haz: { name: 'toxic', rp: ['#1c2c0a', '#2e4a0e', '#3e6a14', '#5a921c', '#8cc834'], glow: '#c4ff3a' },
    door: ['#1a1410', '#2c2218', '#40321f', '#584630', '#745e40'],
    accents: ['reed', 'mushroom', 'puddle', 'slime', 'bonesSmall', 'leaf', 'moss', 'fern'],
  },
  volcano: {
    floor: { style: 'ash', rp: ['#18121a', '#261c24', '#382a32', '#4c3a42', '#68525a'], glow: '#ff7a1c' },
    path: { style: 'cobble', rp: ['#2a2428', '#3a3236', '#4c4246', '#625458', '#7c6c70'] },
    wall: { style: 'cliff', rp: ['#100a0e', '#1e1218', '#30202a', '#46303a', '#64464e'], glow: '#ff6a1a' },
    top: { rp: ['#1c1218', '#2c1e26', '#40303a', '#584450', '#745c68'], style: 'slab' },
    water: ['#202c34', '#303e4a', '#445864', '#62808c', '#98b4bc'],
    haz: { name: 'lava', rp: ['#3a0c06', '#8c1c08', '#d44a0c', '#ff8c1a', '#ffe060'], glow: '#ffb030' },
    door: ['#1c1210', '#30201c', '#483028', '#644438', '#82584a'],
    accents: ['ember', 'lavaCrack', 'ashPile', 'crystalMini', 'bonesSmall', 'rubble', 'skull', 'pebbles'],
  },
  ruins: {
    floor: { style: 'flag', rp: ['#343a30', '#454e40', '#586250', '#6f7a64', '#8c9680'] },
    path: { style: 'cobble', rp: ['#4a4434', '#5e5842', '#766e54', '#908868', '#aca282'] },
    wall: { style: 'block', rp: ['#262a28', '#3a3f3c', '#515754', '#6c726e', '#8a908a'] },
    top: { rp: ['#30342f', '#444a43', '#5a625a', '#747c72', '#929a8e'], style: 'slab' },
    water: ['#162c34', '#224654', '#33687a', '#5490a0', '#98c4cc'],
    haz: { name: 'arcane', rp: ['#1c0c34', '#3a1a6a', '#6030a8', '#9a5ce0', '#dcb0ff'], glow: '#c88aff' },
    door: ['#1e1c18', '#34302a', '#4c463c', '#665e50', '#82786a'],
    accents: ['moss', 'rubble', 'rune', 'weeds', 'crack', 'pebbles', 'flowerYellow', 'web'],
  },
  crypt: {
    floor: { style: 'flag', rp: ['#1e1c26', '#2c2a3a', '#3e3a52', '#544e6c', '#706a8c'] },
    path: { style: 'cobble', rp: ['#2e2226', '#42323a', '#584450', '#725a68', '#8e7484'] },
    wall: { style: 'block', rp: ['#221f2a', '#34303e', '#4a455a', '#645e78', '#827c98'] },
    top: { rp: ['#262330', '#38344a', '#4c4864', '#645f82', '#827da0'], style: 'slab' },
    water: ['#0c1c24', '#142e3a', '#204a58', '#34707e', '#68a4ae'],
    haz: { name: 'blood', rp: ['#240406', '#520a0e', '#841418', '#b8222a', '#ff5a5a'], glow: '#e03038' },
    door: ['#18141a', '#2a2230', '#3e3248', '#56465e', '#725e7c'],
    accents: ['bonesSmall', 'skull', 'web', 'bloodSplat', 'candle', 'crack', 'rubble', 'rune'],
  },
  hell: {
    floor: { style: 'hell', rp: ['#240a0e', '#3a1018', '#561822', '#76222c', '#9a3238'], glow: '#ff5a1a' },
    path: { style: 'cobble', rp: ['#180c10', '#281218', '#3a1a22', '#50242e', '#6a303c'] },
    wall: { style: 'organic', rp: ['#16080e', '#2a0e18', '#421624', '#5e2030', '#82303e'] },
    top: { rp: ['#1e0a12', '#34121e', '#4e1c2c', '#6a283a', '#8a3c4a'], style: 'slab' },
    water: ['#340408', '#620a10', '#941418', '#cc2a28', '#ff7a66'],
    haz: { name: 'lava', rp: ['#3a0408', '#9a1408', '#e03a0a', '#ff7a14', '#ffd040'], glow: '#ff9020' },
    door: ['#120808', '#241012', '#381a1c', '#502628', '#6e3438'],
    accents: ['skull', 'bloodSplat', 'ember', 'bonesSmall', 'lavaCrack', 'crystalMini', 'rune', 'ribs'],
  },
  heaven: {
    floor: { style: 'marble', rp: ['#aab4d0', '#c4cce4', '#dce2f2', '#f0f4fc', '#ffffff'], glow: '#f2d060' },
    path: { style: 'cobble', rp: ['#b8903a', '#d4ac4a', '#ecc864', '#f8de88', '#fff4b8'] },
    wall: { style: 'block', rp: ['#8c98c0', '#a8b4d6', '#c4cee8', '#e0e8f6', '#fcfeff'] },
    top: { rp: ['#a0acd0', '#bcc8e2', '#d6def0', '#eef2fc', '#ffffff'], style: 'slab' },
    water: ['#3a94cc', '#5cb4e4', '#88d0f2', '#bce6fa', '#f2fcff'],
    haz: { name: 'holy', rp: ['#8a6416', '#c89c28', '#f0c84a', '#fff0a0', '#ffffff'], glow: '#fff0a0' },
    door: ['#a08030', '#c4a040', '#e4c25c', '#f6dc84', '#fff2b0'],
    accents: ['feather', 'halo', 'cloudWisp', 'flowerWhite', 'goldInlay', 'crystalMini', 'rune', 'pebbles'],
  },
  cave: {
    floor: { style: 'rock', rp: ['#1e1e28', '#2a2a36', '#383846', '#4a4a5c', '#626276'] },
    path: { style: 'dirt', rp: ['#3a2c26', '#4e3c32', '#664e40', '#806652', '#9c8068'] },
    wall: { style: 'cliff', rp: ['#10101a', '#1a1a26', '#282836', '#3a3a50', '#505068'] },
    top: { rp: ['#1a1a24', '#262634', '#363648', '#4a4a62', '#64647e'], style: 'slab' },
    water: ['#0e2038', '#183456', '#264e78', '#3c7098', '#74a6c4'],
    haz: { name: 'acid', rp: ['#0c2a14', '#144a20', '#1e7030', '#34a448', '#8cf06a'], glow: '#7aff6a' },
    door: ['#1a1410', '#2e231a', '#443426', '#5e4a36', '#7a6248'],
    accents: ['crystalMini', 'pebbles', 'mushroom', 'bonesSmall', 'moss', 'rubble', 'crack', 'web'],
  },
  coast: {
    floor: { style: 'sand', rp: ['#b49458', '#d0b474', '#e4cc92', '#f2e2b0', '#fcf2d0'] },
    path: { style: 'planks', rp: ['#46301e', '#624430', '#7e5c3e', '#9c7a52', '#bc9a6c'] },
    wall: { style: 'block', rp: ['#34445a', '#4a6078', '#647e96', '#84a0b4', '#aec4d2'] },
    top: { rp: ['#40546a', '#566e86', '#708aa0', '#8eaabc', '#b4ccd8'], style: 'slab' },
    water: ['#0e4a7c', '#16689e', '#2488c0', '#4cb0dc', '#a0e0f4'],
    haz: { name: 'tar', rp: ['#0a0a10', '#14141e', '#202030', '#34344c', '#5a5a80'], glow: '#7a6ae0' },
    door: ['#2c1c10', '#483020', '#684832', '#886244', '#a88058'],
    accents: ['shell', 'starfish', 'driftwood', 'pebbles', 'feather', 'reed', 'bonesSmall', 'flowerWhite'],
  },
};

// ---------------------------------------------------------------- floor styles (draw whole 16x16)
function qc(rp, t, x, y, spread = 0.1) { return pickRamp(rp, clamp(t + (bayer(x, y) - 0.5) * spread)); }

const FLOOR = {
  grass(P, rp, s, vr) {
    const r = rng(s * 7 + vr);
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
      const u = x / T, v = y / T, n = pfbm(u, v, 4, 3, s), n2 = pnoise(u, v, 8, s + 9);
      P.set(x, y, qc(rp, 0.2 + clamp(n * 1.25 - 0.12 + (n2 - 0.5) * 0.25) * 0.6, x, y));
    }
    const k = 3 + (vr % 3) + (vr > 3 ? 2 : 0);
    for (let i = 0; i < k; i++) {
      const x = r.int(1, 13), y = r.int(1, 13);
      P.set(x, y, rp[4]); P.set(x + 1, y - 1 < 0 ? 0 : y - 1, rp[3]); P.set(x, y + 1, rp[1]); P.set(x + 1, y + 1, rp[0]);
    }
  },
  sand(P, rp, s, vr) {
    const r = rng(s * 11 + vr);
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
      const u = x / T, v = y / T, n = pfbm(u, v, 2, 3, s);
      const w = Math.sin((u * 2 + v * 1 + n * 1.3) * Math.PI * 2), act = pnoise(u, v, 2, s + 4) > 0.42;
      let t = 0.52 + n * 0.3 + (act ? (w > 0.6 ? -0.2 : w < -0.8 ? 0.14 : 0) : 0);
      P.set(x, y, qc(rp, t, x, y, 0.08));
    }
    for (let i = 0; i < 5; i++) { const x = r.int(0, 15), y = r.int(0, 15); P.set(x, y, r.chance(0.5) ? rp[4] : rp[1]); }
  },
  snow(P, rp, s, vr) {
    const r = rng(s * 13 + vr);
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
      const u = x / T, v = y / T, n = pfbm(u, v, 3, 3, s), d = pnoise(u, v, 6, s + 5);
      let t = 0.62 + (n - 0.5) * 0.7;
      if (d > 0.72) t -= 0.25; // wind dents shaded
      P.set(x, y, qc(rp, t, x, y, 0.08));
    }
    for (let i = 0; i < 2 + (vr % 3); i++) { const x = r.int(1, 14), y = r.int(1, 14); P.set(x, y, '#ffffff'); if (r.chance(0.5)) P.set(x + 1, y, rp[3]); }
  },
  mud(P, rp, s, vr) {
    const r = rng(s * 17 + vr);
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
      const u = x / T, v = y / T, n = pfbm(u, v, 3, 3, s), m = pnoise(u, v, 5, s + 3);
      let t = 0.1 + n * 0.62;
      if (m > 0.7) t = 0.04 + (bayer(x, y) > 0.7 ? 0.2 : 0); // dark wet patches
      P.set(x, y, qc(rp, t, x, y, 0.1));
    }
    for (let i = 0; i < 3; i++) { const x = r.int(1, 13), y = r.int(2, 14); P.set(x, y, rp[4]); P.set(x, y - 1, rp[3]); }
  },
  ash(P, rp, s, vr, cfg) {
    const g = cfg.glow;
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
      const u = x / T, v = y / T, n = pfbm(u, v, 4, 3, s), vo = pvoronoi(u, v, 3, s + 21, 0.9);
      const e = vo.d2 - vo.d1, crack = e < 0.055 && vo.id > 0.5 + (vr % 2) * 0.2;
      let c = qc(rp, 0.18 + n * 0.55, x, y, 0.12);
      if (crack) c = mix(rp[0], g, 0.5 + 0.25 * n);
      else if (e < 0.1) c = shade(c, -0.22);
      P.set(x, y, c);
    }
  },
  hell(P, rp, s, vr, cfg) { FLOOR.ash(P, rp, s, vr, cfg); },
  cobble(P, rp, s, vr, cfg) {
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
      const u = x / T, v = y / T, vo = pvoronoi(u, v, 3, s + 31, 0.85);
      const e = vo.d2 - vo.d1;
      if (e < 0.085) { P.set(x, y, rp[0]); continue; }
      let t = 0.32 + vo.id * 0.32 + (vo.dx + vo.dy) * 0.38 + (pnoise(u, v, 8, s) - 0.5) * 0.22;
      if (e < 0.16) t -= 0.12;
      P.set(x, y, qc(rp, t, x, y, 0.1));
    }
  },
  rock(P, rp, s, vr) {
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
      const u = x / T, v = y / T, vo = pvoronoi(u, v, 3, s + 5, 0.95), n = pfbm(u, v, 4, 3, s);
      const e = vo.d2 - vo.d1;
      if (e < 0.05) { P.set(x, y, rp[0]); continue; }
      let t = 0.22 + n * 0.5 + (vo.dx + vo.dy) * 0.22 + (vo.id - 0.5) * 0.2;
      P.set(x, y, qc(rp, t, x, y, 0.1));
    }
  },
  flag(P, rp, s, vr) {
    // 8x8 slabs, running bond; slab tone from hash; cracks sprinkled
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
      const row = y >> 3, off = row ? 4 : 0, xx = (x + off) % T, col = xx >> 3, lx = xx & 7, ly = y & 7;
      const u = x / T, v = y / T, n = pfbm(u, v, 4, 3, s);
      const hv = hash2(row, col, s) * 0.3;
      if (lx === 7 || ly === 7) { P.set(x, y, rp[0]); continue; }
      let t = 0.34 + hv + (n - 0.5) * 0.35;
      if (lx === 0 || ly === 0) t += 0.2; // top-left bevel
      if (lx === 6 || ly === 6) t -= 0.12;
      P.set(x, y, qc(rp, t, x, y, 0.08));
    }
    if (vr % 2 === 1) { const r = rng(s + vr * 3); let x = r.int(2, 12), y = r.int(1, 5); for (let i = 0; i < 6; i++) { P.set(x, y, rp[0]); y++; x += r.int(-1, 1); } }
  },
  marble(P, rp, s, vr, cfg) {
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
      const row = y >> 3, col = x >> 3, lx = x & 7, ly = y & 7, u = x / T, v = y / T;
      if (lx === 7 || ly === 7) { P.set(x, y, mix(rp[1], rp[0], 0.6)); continue; }
      const vein = Math.abs(Math.sin((u * 2 + v + pfbm(u, v, 3, 3, s) * 1.2) * Math.PI * 2));
      let t = 0.55 + (pnoise(u, v, 4, s + hash2(row, col, s) * 9) - 0.5) * 0.45;
      if (vein < 0.12) t -= 0.22;
      if (lx === 0 || ly === 0) t += 0.15;
      P.set(x, y, qc(rp, t, x, y, 0.08));
    }
    if (vr % 4 === 3) { P.set(3, 3, cfg.glow); P.set(4, 4, cfg.glow); P.set(11, 11, cfg.glow); }
  },
  dirt(P, rp, s, vr) {
    const r = rng(s * 5 + vr);
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
      const u = x / T, v = y / T, n = pfbm(u, v, 4, 3, s);
      P.set(x, y, qc(rp, 0.25 + n * 0.55, x, y, 0.14));
    }
    for (let i = 0; i < 5 + vr; i++) { const x = r.int(1, 14), y = r.int(1, 14); P.set(x, y, rp[4]); P.set(x + 1, y, rp[1]); }
    if (vr % 3 === 2) { const x = r.int(2, 11), y = r.int(2, 11); P.rect(x, y, 3, 2, rp[3]); P.hline(x, y + 2, 3, rp[0]); P.set(x, y, rp[4]); }
  },
  planks(P, rp, s, vr) {
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
      const row = y >> 2, ly = y & 3, off = (row * 5 + (vr & 1) * 3) % 16;
      const xx = (x + off) % T, plankEnd = xx === 0 || xx === 8 + ((row * 3) % 5);
      const hv = hash2(row, (xx / 8) | 0, s);
      const u = x / T, v = y / T;
      if (ly === 3) { P.set(x, y, rp[0]); continue; }
      let t = 0.35 + hv * 0.3 + (pnoise(u * 3, v * 1, 4, s) - 0.5) * 0.3 + (ly === 0 ? 0.14 : 0);
      if (Math.sin(x * 1.3 + row * 4 + hv * 9) > 0.93) t -= 0.18;
      if (plankEnd) t = 0.08;
      P.set(x, y, qc(rp, t, x, y, 0.05));
    }
    P.set(2 + (vr * 3) % 12, 1, rp[0]);
  },
};

// ---------------------------------------------------------------- walls
function wallFinish(P, rp, glow) {
  for (let x = 0; x < T; x++) {
    const a = P.get(x, 0); P.set(x, 0, shade(a, 0.28)); const b = P.get(x, 1); P.set(x, 1, shade(b, 0.1));
    const c = P.get(x, 13); P.set(x, 13, shade(c, -0.15)); const d = P.get(x, 14); P.set(x, 14, shade(d, -0.32)); P.set(x, 15, shade(P.get(x, 15), -0.55));
  }
}
const WALL = {
  brick(P, rp, s, vr, cfg, bh = 4) {
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
      const row = (y / bh) | 0, ly = y % bh, off = (row & 1) * 4, xx = (x + off) % T, col = xx >> 3, lx = xx & 7;
      const u = x / T, v = y / T;
      if (ly === bh - 1 || lx === 7) { P.set(x, y, rp[0]); continue; }
      const hv = hash2(row, col, s + vr * 3);
      let t = 0.3 + hv * 0.32 + (pnoise(u, v, 8, s) - 0.5) * 0.3;
      if (ly === 0) t += 0.2; if (lx === 0) t += 0.1; if (ly === bh - 2) t -= 0.08;
      P.set(x, y, qc(rp, t, x, y, 0.08));
    }
    if (vr % 2) { const r = rng(s + vr); const x = r.int(2, 12), y = r.int(2, 11); P.set(x, y, rp[0]); P.set(x + 1, y + 1, rp[0]); P.set(x + 1, y + 2, rp[0]); }
  },
  block(P, rp, s, vr, cfg) {
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
      const row = y >> 3, ly = y & 7, off = row ? 5 + (vr & 1) * 2 : 0, xx = (x + off) % T, col = xx >> 3, lx = xx & 7;
      const u = x / T, v = y / T;
      if (ly === 7 || lx === 7 && (xx >> 3) >= 0 && lx === 7) { P.set(x, y, rp[0]); continue; }
      let t = 0.34 + hash2(row, col, s + vr * 5) * 0.26 + (pfbm(u, v, 4, 3, s) - 0.5) * 0.4;
      if (ly === 0 || ly === 1 && lx < 5) t += 0.18; if (lx === 0) t += 0.1; if (ly === 6) t -= 0.14; if (lx === 6) t -= 0.1;
      P.set(x, y, qc(rp, t, x, y, 0.08));
    }
    if (vr > 1) { const r = rng(s + vr * 9); let x = r.int(2, 12), y = r.int(0, 3); for (let i = 0; i < 6; i++) { P.set(x, y, rp[0]); y++; if (r.chance(0.5)) x += r.int(-1, 1); } }
  },
  cliff(P, rp, s, vr, cfg) {
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
      const u = x / T, v = y / T, n = pfbm(u, v * 0.6 + 0, 4, 3, s), st = hash2(x >> 1, 0, s) * 0.3;
      const strata = Math.sin((v + n * 0.35) * Math.PI * 4);
      let t = 0.3 + n * 0.45 + st * 0.35 + (strata > 0.7 ? 0.14 : strata < -0.8 ? -0.16 : 0);
      t += ((x & 3) === 0 ? 0.1 : 0) - ((x & 3) === 3 ? 0.08 : 0);
      P.set(x, y, qc(rp, t, x, y, 0.1));
    }
    if (cfg.wall.glow) {
      const r = rng(s + vr * 4); let x = r.int(3, 12), y = 2;
      for (let i = 0; i < 10; i++) { P.set(x, y, cfg.wall.glow); if (i % 3 === 0) P.set(x + 1, y, mix(cfg.wall.glow, rp[0], 0.5)); y++; x += r.int(-1, 1); x = clamp(x, 1, 14); }
    }
    if (vr % 2) { const r = rng(s + vr); const x = r.int(2, 12); P.vline(x, 3, 5, rp[0]); P.vline(x + 1, 3, 3, shade(rp[0], 0.2)); }
  },
  palisade(P, rp, s, vr) {
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
      const lg = x >> 2, lx = x & 3, hv = hash2(lg, 0, s + vr), top = 1 + Math.floor(hv * 2), u = x / T, v = y / T;
      if (y < top) { P.set(x, y, [0, 0, 0], 0); continue; }
      if (lx === 3) { P.set(x, y, rp[0]); continue; }
      let t = 0.3 + hv * 0.3 + (lx === 0 ? 0.22 : lx === 2 ? -0.1 : 0.04) + (pnoise(u * 2, v * 6, 4, s) - 0.5) * 0.3;
      if (y === top) t += 0.2;
      P.set(x, y, qc(rp, t, x, y, 0.05));
    }
    P.set(1 + (vr % 3) * 4, 7, rp[0]); P.set(2 + (vr % 3) * 4, 7, rp[1]);
    // fill transparent top with rp[0] shadow so repeated tile has no holes when stacked: keep alpha 0 (reads as sharpened tops)
  },
  hedge(P, rp, s, vr) {
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
      const u = x / T, v = y / T, vo = pvoronoi(u, v, 4, s + vr * 2, 0.9), e = vo.d2 - vo.d1;
      if (e < 0.07) { P.set(x, y, rp[0]); continue; }
      let t = 0.25 + vo.id * 0.2 + (vo.dx + vo.dy) * 0.55 + (pnoise(u, v, 8, s) - 0.5) * 0.2;
      P.set(x, y, qc(rp, t, x, y, 0.1));
    }
    if (vr % 2) for (let i = 0; i < 3; i++) { const x = (hash2(i, vr, s) * 12 + 2) | 0, y = (hash2(i, vr + 4, s) * 10 + 2) | 0; P.set(x, y, '#d84a58'); P.set(x + 1, y, '#a82a3c'); }
  },
  organic(P, rp, s, vr) {
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
      const u = x / T, v = y / T, n = pfbm(u, v, 3, 4, s), sin = Math.sin((u * 3 + n * 1.5) * Math.PI * 2);
      let t = 0.22 + n * 0.5 + (sin > 0.75 ? 0.22 : sin < -0.8 ? -0.16 : 0);
      const vo = pvoronoi(u, v, 3, s + 9, 0.8);
      if (vo.d1 < 0.1) t = 0.08 + (vo.d1 < 0.06 ? 0 : 0.1);
      P.set(x, y, qc(rp, t, x, y, 0.12));
    }
    if (vr & 1) { const x = 4 + (vr % 3) * 3; P.set(x, 6, '#ff6a2a'); P.set(x + 1, 6, '#a82a1a'); }
  },
};

function wallTopTile(P, tcfg, s, vr) {
  const rp = tcfg.rp, st = tcfg.style;
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    const u = x / T, v = y / T, n = pfbm(u, v, 4, 3, s + 50);
    let t = 0.42 + (n - 0.5) * 0.55;
    if (st === 'slate') { const ly = y & 3; t = 0.34 + hash2(x >> 3, y >> 2, s) * 0.2 + (ly === 0 ? 0.18 : ly === 3 ? -0.2 : 0); }
    else if (st === 'slab') {
      const vo = pvoronoi(u, v, 2, s + vr, 0.5); if (vo.d2 - vo.d1 < 0.05) t = 0.05; else t += (vo.dx + vo.dy) * 0.2;
    } else if (st === 'leaves') {
      const vo = pvoronoi(u, v, 5, s + vr, 0.9); t = 0.3 + vo.id * 0.2 + (vo.dx + vo.dy) * 0.5 + (vo.d2 - vo.d1 < 0.06 ? -0.25 : 0);
    } else if (st === 'snowcap') { t = 0.78 + (n - 0.5) * 0.5; }
    P.set(x, y, qc(rp, t, x, y, 0.1));
  }
  if (vr === 3) { const r = rng(s + 77); for (let i = 0; i < 4; i++) P.set(r.int(0, 15), r.int(0, 15), rp[0]); }
}

// ---------------------------------------------------------------- liquids
function waterTile(P, rp, s, vr, f) {
  const ph = f * Math.PI * 0.5; // frame phase
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    const u = x / T, v = y / T, n = pfbm(u, v, 4, 3, s + vr * 3), n2 = pnoise(u, v, 2, s + 40 + vr);
    const wv = Math.sin((v * 2 + u * 1 + n2 * 0.9) * Math.PI * 2 + ph * 2);
    let t = 0.25 + n * 0.4;
    if (wv > 0.78) t += 0.32; else if (wv > 0.6) t += 0.12; else if (wv < -0.8) t -= 0.12;
    P.set(x, y, qc(rp, t, x, y, 0.06));
  }
  const r = rng(s * 3 + vr);
  for (let i = 0; i < 3; i++) { const x = (r.int(0, 15) + f * 2) % 16, y = r.int(0, 15); if (bayer(x, y) < 0.9) { P.set(x, y, rp[4]); P.set((x + 1) % 16, y, rp[3]); } }
}
function lavaTile(P, hz, s, vr, f) {
  const rp = hz.rp, ph = f * Math.PI * 0.5;
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    const u = x / T, v = y / T, vo = pvoronoi(u, v, 3, s + vr * 5, 0.9), e = vo.d2 - vo.d1, n = pfbm(u, v, 3, 3, s);
    const pulse = 0.5 + 0.5 * Math.sin(ph * 2 + vo.id * 6.28 + n * 3);
    let t;
    if (e < 0.14) t = 0.1 + (pulse > 0.6 ? 0.18 : 0); // dark crust seams between plates
    else { t = 0.5 + pulse * 0.28 + (n - 0.5) * 0.4; if (vo.d1 > 0.28 && vo.id > 0.4) t -= 0.35; }
    // crust plates are the dark bits, glowing in the middle
    P.set(x, y, qc(rp, t, x, y, 0.08));
  }
  const r = rng(s + vr * 31);
  for (let i = 0; i < 2; i++) { const x = (r.int(0, 15) + f * 3) % 16, y = r.int(0, 15); P.set(x, y, mix(rp[4], '#ffffff', 0.4)); }
}

// ---------------------------------------------------------------- edges (land rim overlays drawn on top of liquid tiles)
function edgeTiles(cfg, s) {
  const rp = cfg.floor.rp, dark = shade(rp[0], -0.4), lite = rp[4];
  const th = (i) => 2 + Math.round(pnoise(i / 16, 0.3, 4, s + 3) * 2); // wiggle thickness 2..4, periodic over 16px
  const land = (side, x, y) => {
    // returns 0 none, 1 land body, 2 highlight rim, 3 shadow rim
    let t;
    if (side === 'n') t = th(x) - y; else if (side === 's') t = th(x) - (15 - y); else if (side === 'w') t = th(y) - x; else t = th(y) - (15 - x);
    return t > 1 ? 1 : t > 0 ? 2 : t > -1 ? 3 : 0;
  };
  const make = (sides, inner) => {
    const P = new Pix(T, T);
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
      let m = 0;
      for (const sd of sides) m = Math.max(m, land(sd, x, y) === 1 ? 1 : 0, 0);
      let best = 0;
      for (const sd of sides) { const l = land(sd, x, y); if (l === 1) best = 1; else if (l === 2 && best === 0) best = 2; else if (l === 3 && best === 0) best = 3; }
      if (inner) {
        // diagonal-only: small land quadrant blob
        const cx = inner[0] ? 0 : 15, cy = inner[1] ? 0 : 15, d = Math.hypot(x - cx, y - cy), rr = th(x) + 1.5;
        best = d < rr - 1 ? 1 : d < rr ? 2 : d < rr + 1 ? 3 : 0;
      }
      if (!best) continue;
      const u = x / T, v = y / T, n = pfbm(u, v, 4, 2, s + 8);
      if (best === 1) P.set(x, y, qc(rp, 0.35 + n * 0.5 - ((sides.includes('s') || sides.includes('e')) ? 0 : 0), x, y, 0.1));
      else if (best === 2) P.set(x, y, mix(rp[4], rp[3], 0.3));
      else P.blend(x, y, dark, 0.7);
    }
    return P;
  };
  return {
    n: make(['n']), s: make(['s']), w: make(['w']), e: make(['e']),
    nw: make(['n', 'w']), ne: make(['n', 'e']), sw: make(['s', 'w']), se: make(['s', 'e']),
    inNW: make([], [1, 1]), inNE: make([], [0, 1]), inSW: make([], [1, 0]), inSE: make([], [0, 0]),
  };
}

// ---------------------------------------------------------------- doors
function doorTile(P, cfg, kind, s) {
  const wr = cfg.wall.rp, dr = cfg.door;
  (WALL[cfg.wall.style] || WALL.block)(P, wr, s, 0, cfg);
  if (cfg.wall.style === 'palisade') for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) if (!P.alpha(x, y)) P.set(x, y, wr[0]);
  wallFinish(P, wr);
  const x0 = 3, x1 = 12;
  const inside = (x, y) => x >= x0 && x <= x1 && y >= 4 && !(y === 4 && (x === x0 || x === x1)) && !(y === 5 && 0);
  // stone frame
  for (let y = 3; y < T; y++) for (let x = x0 - 1; x <= x1 + 1; x++) {
    if (inside(x, y) || (x >= x0 && x <= x1 && y === 3 && x > x0 && x < x1)) continue;
    if (y === 3 && (x < x0 || x > x1)) continue;
    P.set(x, y, x <= x0 ? wr[3] : wr[1]);
  }
  for (let x = x0 + 1; x < x1; x++) P.set(x, 3, wr[4]);
  P.set(x0, 4, wr[3]); P.set(x1, 4, wr[1]);
  for (let y = 4; y < T; y++) for (let x = x0; x <= x1; x++) {
    if (!inside(x, y)) continue;
    const lx = x - x0, ly = y - 4;
    if (kind === 'closed') {
      const pl = lx >> 1 & 3, tone = lx % 2 === 0 ? 0.58 : 0.42;
      let c = pickRamp(dr, tone + hash2(lx >> 1, 0, s) * 0.18 + (lx === 0 ? 0.1 : 0));
      if (ly === 3 || ly === 8) c = shade(dr[0], 0.1);
      if ((ly === 3 || ly === 8) && lx > 0) c = '#5a5a66';
      P.set(x, y, c);
      if (ly === 6 && lx === 7) P.set(x, y, '#f2c230');
    } else if (kind === 'open') {
      const d = ly / 11;
      P.set(x, y, mix('#06040a', wr[0], 0.15 + 0.3 * d * (x < 8 ? 0.7 : 1)));
      if (ly > 8) P.set(x, y, mix(cfg.floor.rp[1], '#06040a', 0.5 - (ly - 8) * 0.1));
    } else if (kind === 'gate') {
      P.set(x, y, '#0a0810');
      if (lx % 2 === 0 || ly % 5 === 2) P.set(x, y, lx % 2 === 0 ? (lx === 0 ? '#9a9aaa' : '#6e6e80') : '#4a4a58');
    }
  }
  // stair tile in kind 'stairs' is handled elsewhere
}
function stairsTile(P, cfg, s) {
  const fr = cfg.floor.rp;
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    const step = Math.floor((y - 1) / 3), ly = (y - 1) % 3;
    if (y < 1 || x < 1 || x > 14) { P.set(x, y, shade(fr[0], -0.5)); continue; }
    const k = clamp(step, 0, 4), lit = 0.78 - k * 0.14;
    P.set(x, y, ly === 0 ? pickRamp(fr, lit + 0.2) : pickRamp(fr, lit - 0.08 * ly));
    if (ly === 2) P.set(x, y, shade(pickRamp(fr, lit), -0.35));
  }
  for (let y = 0; y < T; y++) { P.set(1, y, fr[4]); P.set(14, y, shade(fr[0], -0.3)); }
}

// ---------------------------------------------------------------- accents
const px = (P, x, y, c) => P.set(x, y, c);
const LAWN_RP = ['#2a5a24', '#3a7430', '#4a8e3a', '#62a84a', '#86c462'];
const lawnBase = (P, r) => FLOOR.grass(P, LAWN_RP, r.int(1, 9999), r.int(0, 3));
const ACC = {
  lawn: (P, r) => lawnBase(P, r), lawnTuft: (P, r) => { lawnBase(P, r); ACC.tuft(P, r, { rp: LAWN_RP }); },
  lawnRed: (P, r) => { lawnBase(P, r); flower(P, r, '#e03a4a', '#ffd84a'); }, lawnYellow: (P, r) => { lawnBase(P, r); flower(P, r, '#f6d23a', '#ff9a2a'); },
  flowerRed: (P, r) => flower(P, r, '#e03a4a', '#ffd84a'), flowerYellow: (P, r) => flower(P, r, '#f6d23a', '#ff9a2a'),
  flowerWhite: (P, r) => flower(P, r, '#f4f4ff', '#f6d23a'), flowerBlue: (P, r) => flower(P, r, '#4a7aff', '#fff'),
  tuft(P, r, f) { const x = r.int(3, 11), y = r.int(5, 12); for (const [dx, h] of [[-1, 3], [0, 4], [1, 3], [2, 2]]) { P.vline(x + dx, y - h, h, f.rp[3]); px(P, x + dx, y - h, f.rp[4]); } P.hline(x - 1, y, 4, f.rp[0]); },
  mushroom(P, r) { const x = r.int(3, 10), y = r.int(6, 11); P.rect(x + 1, y + 1, 2, 3, '#e8dcc0'); px(P, x + 1, y + 3, '#a89c80'); P.rect(x, y - 1, 4, 2, '#c8302a'); P.hline(x + 1, y - 2, 2, '#e04a3a'); px(P, x + 1, y - 1, '#fff'); px(P, x + 3, y, '#fff'); P.hline(x, y + 1, 4, '#8a1c1c'); P.shadow(x + 2, y + 4, 3, 1, 0.3); },
  fern(P, r, f) { const x = r.int(4, 10), y = r.int(8, 13); for (let i = 0; i < 5; i++) { P.line(x, y, x - 4 + i * 2, y - 5 + Math.abs(i - 2), f.rp[3 - (i & 1)]); } px(P, x, y, f.rp[0]); },
  leaf(P, r) { for (let i = 0; i < 4; i++) { const x = r.int(1, 13), y = r.int(1, 13), c = r.pick(['#d8782a', '#e8b02a', '#a84a1a', '#c86a2a']); px(P, x, y, c); px(P, x + 1, y, shade(c, 0.25)); px(P, x + 1, y + 1, shade(c, -0.3)); } },
  pebbles(P, r, f) { for (let i = 0; i < 3; i++) { const x = r.int(1, 12), y = r.int(2, 12), w = r.int(2, 3); P.rect(x, y, w, 2, f.rp[3]); P.hline(x, y, w, shade(f.rp[4], 0.2)); P.hline(x, y + 1, w, f.rp[1]); P.hline(x, y + 2, w, shade(f.rp[0], -0.2)); } },
  coin(P, r) { const x = r.int(3, 11), y = r.int(3, 11); P.rect(x, y, 3, 3, '#f2c230'); px(P, x, y, '#fff2a0'); px(P, x + 2, y + 2, '#a8781a'); px(P, x + 1, y + 1, '#c89a20'); },
  weeds(P, r, f) { for (let i = 0; i < 3; i++) { const x = r.int(1, 13), y = r.int(4, 13); P.vline(x, y - 2, 3, '#4e8a3a'); px(P, x + 1, y - 3, '#78b050'); px(P, x - 1, y - 1, '#3a6a2c'); } },
  puddle(P, r, f) { const x = r.int(5, 10), y = r.int(6, 10); P.ellipse(x, y, 4, 2.5, (nx, ny) => ny < -0.3 ? '#8cc0e0' : '#3a6a92'); P.ellipse(x, y + 0.5, 3, 1.5, '#4a7aa6'); px(P, x - 2, y - 1, '#cfe8f8'); px(P, x - 1, y - 1, '#cfe8f8'); },
  crack(P, r, f) { let x = r.int(2, 12), y = 1; for (let i = 0; i < 13; i++) { px(P, x, y, f.rp[0]); if (i % 4 === 1) px(P, x + 1, y, f.rp[1]); y++; x += r.int(-1, 1); x = clamp(x, 1, 14); } },
  rubble(P, r, f) { for (let i = 0; i < 4; i++) { const x = r.int(1, 12), y = r.int(2, 12), w = r.int(2, 4); P.rect(x, y, w, 2, f.rp[3]); P.hline(x, y, w, f.rp[4]); P.hline(x, y + 2, w, f.rp[0]); } },
  bonesSmall(P, r) { const x = r.int(3, 9), y = r.int(5, 11); P.line(x, y, x + 5, y + 2, '#e8e0cc'); P.line(x, y + 1, x + 5, y + 3, '#a8a08c'); px(P, x - 1, y - 1, '#e8e0cc'); px(P, x, y + 1, '#e8e0cc'); px(P, x + 6, y + 2, '#e8e0cc'); px(P, x + 6, y + 4, '#e8e0cc'); px(P, x + 3, y + 5, '#e8e0cc'); P.line(x + 1, y + 6, x + 6, y + 5, '#d0c8b2'); },
  skull(P, r) { const x = r.int(4, 9), y = r.int(4, 9); P.stamp(x, y, ['.eeee.', 'eeeeee', 'ekeeke', 'ekeeke', 'eeekee', '.eeee.', '.e.e.e'], { e: '#e4dcc8', k: '#241c24' }); P.hline(x, y + 6, 6, '#8a8270'); P.shadow(x + 3, y + 7, 4, 1, 0.3); },
  ribs(P, r) { const x = r.int(2, 8), y = r.int(3, 9); P.vline(x + 3, y, 8, '#d8d0bc'); for (let i = 0; i < 3; i++) { P.line(x + 3, y + 1 + i * 2, x, y + 3 + i * 2, '#e4dcc8'); P.line(x + 3, y + 1 + i * 2, x + 7, y + 3 + i * 2, '#b8b09c'); } },
  shell(P, r) { const x = r.int(3, 11), y = r.int(4, 11); P.stamp(x, y, ['.pp.', 'pPpp', 'PpPp', '.pp.'], { p: '#f2b8c0', P: '#fff0f0' }); px(P, x + 3, y + 3, '#c07a88'); },
  starfish(P, r) { const x = r.int(4, 10), y = r.int(4, 10); P.stamp(x, y, ['..o..', '.ooo.', 'ooOoo', '.o.o.', 'o...o'], { o: '#e8742a', O: '#ffb060' }); },
  driftwood(P, r) { const x = r.int(1, 6), y = r.int(5, 10); P.line(x, y, x + 8, y + 3, '#6a4a2c'); P.line(x, y + 1, x + 8, y + 4, '#8a6a42'); px(P, x + 3, y - 1, '#6a4a2c'); px(P, x + 9, y + 3, '#a8864e'); },
  reed(P, r, f) { for (let i = 0; i < 3; i++) { const x = 3 + i * 4 + r.int(-1, 1), h = r.int(6, 10), y = 14; P.vline(x, y - h, h, '#5c7a3a'); P.vline(x + 1, y - h + 2, h - 2, '#3a5228'); P.rect(x - (i & 1), y - h - 2, 2, 3, '#7a4a2a'); px(P, x - (i & 1), y - h - 2, '#a8683a'); } },
  slime(P, r) { const x = r.int(5, 10), y = r.int(7, 11); P.ellipse(x, y, 4, 2.5, (nx, ny) => ny < -0.4 ? '#c8ff7a' : ny < 0.3 ? '#7ad23a' : '#3e8a22'); px(P, x - 1, y - 1, '#f2ffd0'); },
  moss(P, r) { for (let i = 0; i < 8; i++) { const x = r.int(2, 13), y = r.int(2, 13); px(P, x, y, '#4a7a34'); px(P, x + 1, y, '#6aa04a'); px(P, x, y + 1, '#2e5a24'); } },
  fernSmall: null,
  drybush(P, r) { const x = r.int(5, 10), y = r.int(10, 13); for (let i = 0; i < 6; i++) P.line(x, y, x - 4 + i * 2 + r.int(-1, 1), y - 4 - r.int(0, 3), i & 1 ? '#8a6a34' : '#6a4a22'); px(P, x, y, '#4a3216'); P.shadow(x, y + 1, 4, 1, 0.3); },
  feather(P, r) { const x = r.int(3, 9), y = r.int(4, 10); P.line(x, y + 5, x + 6, y, '#f4f4f8'); P.line(x, y + 6, x + 6, y + 1, '#c8ccd8'); px(P, x + 3, y + 1, '#fff'); px(P, x + 2, y + 3, '#fff'); },
  iceShard(P, r) { const x = r.int(4, 10), y = r.int(8, 12); P.poly([[x, y + 4], [x + 2, y - 5], [x + 4, y + 4]], (X, Y) => X < x + 2 ? '#e6fbff' : '#7ac8ee'); px(P, x + 2, y - 5, '#fff'); P.hline(x, y + 4, 5, '#4a88b8'); P.poly([[x + 4, y + 4], [x + 6, y - 1], [x + 7, y + 4]], '#a6e0f6'); },
  snowdrift(P, r) { const x = r.int(5, 10), y = r.int(9, 12); P.ellipse(x, y, 5, 2.5, (nx, ny) => nx + ny < -0.3 ? '#ffffff' : ny > 0.2 ? '#aec6e0' : '#dceaf8'); },
  ember(P, r) { for (let i = 0; i < 5; i++) { const x = r.int(1, 14), y = r.int(1, 14); px(P, x, y, '#ffd060'); px(P, x + 1, y, '#ff7a1c'); px(P, x, y + 1, '#c8300a'); } },
  lavaCrack(P, r) { let x = r.int(2, 12), y = 0; for (let i = 0; i < 16; i++) { px(P, x, y, '#ffd060'); px(P, x + 1, y, '#ff7a1c'); px(P, x - 1, y, '#8a1c08'); y++; if (r.chance(0.5)) x += r.int(-1, 1); x = clamp(x, 2, 13); } },
  ashPile(P, r) { const x = r.int(5, 10), y = r.int(8, 12); P.ellipse(x, y, 4, 2.2, (nx, ny) => nx + ny < -0.2 ? '#6a6068' : '#3a3238'); px(P, x - 1, y - 1, '#ff7a1c'); },
  crystalMini(P, r, f) { const x = r.int(4, 10), y = r.int(9, 12), c = r.pick(['#7ae0ff', '#c07aff', '#ff6a8a', '#7aff9a']); P.poly([[x, y + 3], [x + 1, y - 4], [x + 3, y - 4], [x + 4, y + 3]], (X) => X < x + 2 ? shade(c, 0.35) : c); P.poly([[x + 4, y + 3], [x + 5, y - 1], [x + 7, y + 3]], shade(c, -0.2)); px(P, x + 1, y - 3, '#fff'); P.hline(x, y + 3, 7, shade(c, -0.55)); P.shadow(x + 3, y + 4, 5, 1, 0.3); },
  rune(P, r, f) { const c = f.glowc || '#9ad8ff'; for (let a = 0; a < 20; a++) { const t = (a / 20) * 6.283; P.set(8 + Math.cos(t) * 5.2, 8 + Math.sin(t) * 5.2, mix(c, '#000000', 0.45)); } P.line(8, 4, 5, 11, c); P.line(8, 4, 11, 11, c); P.line(5, 8, 11, 8, c); px(P, 8, 4, '#fff'); },
  web(P, r) { for (let i = 0; i < 8; i++) { P.line(0, 0, i * 2, 12 - i, 'rgba'); } },
  bloodSplat(P, r) { const x = r.int(4, 10), y = r.int(5, 10); P.ellipse(x, y, 3.5, 2.5, (nx, ny) => nx + ny < -0.3 ? '#a01c24' : '#6a0c14'); for (let i = 0; i < 4; i++) px(P, x + r.int(-6, 6), y + r.int(-5, 5), '#7a1018'); },
  candle(P, r) { const x = r.int(4, 10), y = r.int(7, 11); P.rect(x, y, 2, 4, '#e8e0c4'); px(P, x, y, '#fff'); px(P, x + 1, y - 1, '#ffb030'); px(P, x + 1, y - 2, '#fff0a0'); P.shadow(x + 1, y + 4, 3, 1, 0.3); },
  halo(P, r) { const c = '#fff0a0'; for (let a = 0; a < 28; a++) { const t = (a / 28) * 6.283; P.set(8 + Math.cos(t) * 5, 8 + Math.sin(t) * 3, a % 3 ? c : '#fff'); } },
  cloudWisp(P, r) { const x = r.int(4, 10), y = r.int(6, 11); P.ellipse(x, y, 4, 2, '#ffffff'); P.ellipse(x + 3, y - 1, 3, 2, '#f0f4ff'); P.ellipse(x - 2, y + 1, 3, 1.5, '#dce4f6'); },
  goldInlay(P, r) { for (let i = 1; i < 15; i++) { px(P, i, 7, '#f2c230'); px(P, i, 8, '#c89a20'); } for (let i = 1; i < 15; i++) { px(P, 7, i, '#f2c230'); px(P, 8, i, '#c89a20'); } px(P, 7, 7, '#fff2a0'); },
};
ACC.web = (P) => { const c = '#d8d8e4'; for (let i = 0; i < 9; i += 2) { P.line(0, 0, i, 8 - Math.floor(i / 2) + 0, mix(c, '#000000', 0.15)); } P.line(0, 0, 8, 0, c); P.line(0, 0, 0, 8, c); for (const k of [3, 6]) { P.line(k, 0, 0, k, c); } P.line(8, 0, 0, 8, mix(c, '#000000', 0.3)); };
function flower(P, r, petal, centre) {
  for (let i = 0; i < 2; i++) { const x = r.int(3, 11), y = r.int(4, 12); P.vline(x, y + 1, 3, '#3a7a2e'); px(P, x + 1, y + 3, '#58a040'); px(P, x, y - 1, petal); px(P, x - 1, y, petal); px(P, x + 1, y, petal); px(P, x, y + 1, petal === centre ? '#fff' : petal); px(P, x, y, centre); }
}

// ---------------------------------------------------------------- assemble
export function makeTilesetImpl(biome, seed = 1) {
  const cfg = BIOME_CFG[biome] || BIOME_CFG.forest;
  const s = ((seed >>> 0) % 997) + BIOMES.indexOf(biome) * 131 + 1;
  const tiles = []; // {pix, pix2?} frame0/frame1
  const index = {};
  const add = (cls, p0, p1) => { (index[cls] ||= []).push(tiles.length); tiles.push({ p0, p1: p1 || p0 }); };
  const mk = () => new Pix(T, T);

  for (let i = 0; i < 8; i++) { const P = mk(); FLOOR[cfg.floor.style](P, cfg.floor.rp, s, i, cfg.floor); add('floor', P); }
  // floorAlt = tinted/darker patch variants with different noise seed
  for (let i = 0; i < 4; i++) { const P = mk(); FLOOR[cfg.floor.style](P, cfg.floor.rp.map((c) => shade(c, i < 2 ? -0.12 : 0.1)), s + 400, i + 1, cfg.floor); add('floorAlt', P); }
  for (let i = 0; i < 4; i++) { const P = mk(); FLOOR[cfg.path.style](P, cfg.path.rp, s + 90, i, cfg.path.glow ? cfg.path : cfg.floor); add('path', P); }
  for (let i = 0; i < 4; i++) { const P = mk(); WALL[cfg.wall.style](P, cfg.wall.rp, s + 17, i, cfg); if (cfg.wall.style === 'palisade') { /* keep ragged tops */ } wallFinish(P, cfg.wall.rp); add('wall', P); }
  for (let i = 0; i < 4; i++) { const P = mk(); wallTopTile(P, cfg.top, s + 23, i); add('wallTop', P); }
  for (let i = 0; i < 4; i++) { const a = mk(), b = mk(); waterTile(a, cfg.water, s + 61, i, 0); waterTile(b, cfg.water, s + 61, i, 1); add('water', a, b); }
  for (let i = 0; i < 4; i++) { const a = mk(), b = mk(); lavaTile(a, cfg.haz, s + 71, i, 0); lavaTile(b, cfg.haz, s + 71, i, 1); add('lava', a, b); }
  cfg.accents.forEach((name, i) => {
    const P = mk(); FLOOR[cfg.floor.style](P, cfg.floor.rp, s, i % 4, cfg.floor);
    const r = rng(s * 29 + i * 7 + 3); (ACC[name] || ACC.pebbles)(P, r, { rp: cfg.floor.rp, glowc: cfg.floor.glow }); add('accent', P);
  });
  for (const k of ['closed', 'open', 'gate']) { const P = mk(); doorTile(P, cfg, k, s + 5); add('door', P); }
  { const P = mk(); stairsTile(P, cfg, s); add('door', P); }
  const edges = edgeTiles(cfg, s);
  index.edge = {};
  for (const k of ['n', 's', 'w', 'e', 'nw', 'ne', 'sw', 'se', 'inNW', 'inNE', 'inSW', 'inSE']) { index.edge[k] = tiles.length; tiles.push({ p0: edges[k], p1: edges[k] }); }
  { const P = mk(); P.fill(shade(cfg.wall.rp[0], -0.6)); add('void', P); }
  { const P = mk(); for (let y = 0; y < 6; y++) for (let x = 0; x < T; x++) P.blend(x, y, [8, 4, 20], 0.5 * (1 - y / 6)); add('shadow', P); }
  { const P = mk(); for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { const d = Math.hypot(x - 7.5, y - 7.5) / 8; if (d < 1) P.blend(x, y, [8, 4, 20], 0.35 * (1 - d)); } add('blob', P); }

  const cols = 16, rows = Math.ceil(tiles.length / cols), N = cols * rows;
  const cv = mkCanvas(cols * T, rows * T * 2), ctx = cv.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  tiles.forEach((t, i) => {
    const x = (i % cols) * T, y = Math.floor(i / cols) * T;
    ctx.drawImage(t.p0.toCanvas(), x, y);
    ctx.drawImage(t.p1.toCanvas(), x, y + rows * T);
  });
  return {
    canvas: cv, tileSize: T, cols, rows, frames: 2, frameOffset: N, frameRows: rows, biome, seed,
    index, anim: ['water', 'lava'], hazardName: cfg.haz.name,
    solid: { wall: true, wallTop: true, water: true, lava: false, floor: false, floorAlt: false, path: false, accent: false, door: false, void: true },
    hazard: { lava: true },
    colors: { floor: cfg.floor.rp, wall: cfg.wall.rp, water: cfg.water, hazard: cfg.haz.rp, glow: cfg.haz.glow },
  };
}
