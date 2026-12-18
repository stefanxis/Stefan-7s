// Monster / boss / NPC sprite drawing: 14 body archetypes drawn procedurally with shaded ellipses/rects.
import { ramp, mix, shade, hsl, CLASS_COLORS } from './palette.js';
import { Buf, hash2, dirVec, C } from './sprite-buf.js';
import { rng, hashStr } from '../core/rng.js';
import { buildLook, drawCharFrame, CLASS_LIST } from './sprite-char.js';
import { drawBossSprite } from './sprite-boss.js';

export const MONSTER_BODIES = ['blob', 'beast', 'humanoid', 'undead', 'bat', 'insect', 'elemental', 'demon', 'dragon', 'golem', 'plant', 'fish', 'wisp', 'skull'];

const DEFAULT_PAL = {
  blob: ['#1c3a22', '#2f7a3a', '#4fb050', '#86e070', '#d0ffb0'], beast: ['#2a1a12', '#5a3a22', '#8a6038', '#b8905a', '#e8c890'],
  humanoid: ['#1c2a14', '#3a5a2a', '#5a8a3a', '#8ab85a', '#c8e898'], undead: ['#22222c', '#5a5a64', '#9a9a8c', '#d0ccb0', '#f4f0d8'],
  bat: ['#1a1022', '#3a2a4a', '#5a4272', '#7e62a0', '#b090d0'], insect: ['#1a2210', '#3a4a18', '#62801f', '#98b83a', '#d0e868'],
  elemental: ['#4a1208', '#b83a10', '#f06a18', '#ffb030', '#fff0a0'], demon: ['#2a0a12', '#6a1a24', '#a82a30', '#d85a48', '#ffa088'],
  dragon: ['#102a2a', '#1a5a50', '#2a8a70', '#58c0a0', '#a8f0d0'], golem: ['#22222a', '#4a4a56', '#78788a', '#a8a8bc', '#d8d8ec'],
  plant: ['#12301a', '#1f6a2a', '#3a9a3a', '#78c850', '#d0f090'], fish: ['#0a2a4a', '#1a5a8a', '#2a88b8', '#58c0e0', '#b0f0ff'],
  wisp: ['#1a2a5a', '#3a5ad0', '#68a0ff', '#a8d8ff', '#f0ffff'], skull: ['#2a2820', '#6a6450', '#a8a088', '#d8d0b8', '#fffbe8'],
};
const EYE_COLORS = ['#ffe14a', '#ff4a3a', '#7affc8', '#ff9af0', '#ffffff', '#ff9a2e'];
const D2R = Math.PI / 180;

// ---------------------------------------------------------------- sizing
const clampN = (v, a, b) => Math.max(a, Math.min(b, v));
function bodyOf(def) {
  const b = def.look && def.look.body;
  if (MONSTER_BODIES.includes(b)) return b;
  return MONSTER_BODIES[hashStr(String(def.id || def.name && def.name.en || 'x')) % MONSTER_BODIES.length];
}
export function monsterFrameSize(def = {}) {
  const size = clampN(Math.round(def.size || 20), 12, 40);
  const fw = Math.ceil((size + 8) / 8) * 8;
  return { fw, fh: fw, size, body: bodyOf(def) };
}
export function bossFrameSize(def = {}) {
  const size = clampN(Math.round(def.size || 56), 40, 88);
  const eff = Math.round(size * 1.2);
  const fw = clampN(Math.ceil((eff + 14) / 16) * 16, 64, 96);
  return { fw, fh: fw, size, eff: Math.min(eff, fw - 12), body: bodyOf(def) };
}

// ---------------------------------------------------------------- helpers
function poly(B, pts, colorFn) {
  let minY = 1e9, maxY = -1e9, minX = 1e9, maxX = -1e9;
  for (const [x, y] of pts) { minY = Math.min(minY, y); maxY = Math.max(maxY, y); minX = Math.min(minX, x); maxX = Math.max(maxX, x); }
  for (let y = Math.floor(minY); y <= Math.ceil(maxY); y++) for (let x = Math.floor(minX); x <= Math.ceil(maxX); x++) {
    const px = x + 0.5, py = y + 0.5; let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i], [xj, yj] = pts[j];
      if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
    }
    if (inside) B.px(x, y, typeof colorFn === 'function' ? colorFn(x, y) : colorFn);
  }
}
/** Light-from-top-left shaded polygon: tone by distance along (1,1) gradient across bbox. */
function spoly(B, pts, SH) {
  let minD = 1e9, maxD = -1e9;
  for (const [x, y] of pts) { const d = x + y; minD = Math.min(minD, d); maxD = Math.max(maxD, d); }
  poly(B, pts, (x, y) => { const k = (x + y - minD) / Math.max(1, maxD - minD); return k < 0.25 ? SH[3] : k < 0.5 ? SH[2] : k < 0.8 ? SH[1] : SH[0]; });
}
const R_ = Math.round;

function makeCtx(def, S, dir, P, big) {
  const body = S.body, look = def.look || {};
  const seed = (look.seed != null ? look.seed : hashStr(String(def.id || body))) | 0;
  const tr = rng(seed ^ 0x9e37);
  let p = Array.isArray(look.palette) && look.palette.length >= 5 ? look.palette.slice(0, 5) : null;
  if (!p) {
    const base = DEFAULT_PAL[body];
    // vary hue per seed when palette missing
    const dh = tr.int(-25, 25);
    p = base.map((h) => { const m = h; return rotHue(m, dh); });
  }
  const SH = [p[1], p[2], p[3], p[4]];
  const feat = String(look.feature || '').toLowerCase();
  const has = (k) => feat.includes(k);
  const eye = look.eye || EYE_COLORS[tr.int(0, EYE_COLORS.length - 1)];
  return {
    S: S.size, fw: S.fw, fh: S.fh, body, dir, P, p, SH, D: p[0], tr, feat, has, eye, seed, big,
    cx: S.fw >> 1, gy: S.fh - (big ? 5 : 4), side: dir === 'side', up: dir === 'up', down: dir === 'down',
    horns: has('horn') || (!feat && tr.chance(0.35)), spikes: has('spike') || has('thorn'), crown: has('crown'),
    wings: has('wing'), tail: has('tail') || tr.chance(0.5), cyclops: has('eye') || has('cyclops'), fangs: has('fang') || tr.chance(0.5),
    variant: tr.int(0, 3),
  };
}
function rotHue(hex, dh) {
  if (!dh) return hex;
  const [r, g, b] = [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
  const mx = Math.max(r, g, b) / 255, mn = Math.min(r, g, b) / 255, l = (mx + mn) / 2, d = mx - mn;
  let h = 0; const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  if (d) { if (mx * 255 === r) h = ((g - b) / 255 / d) % 6; else if (mx * 255 === g) h = (b - r) / 255 / d + 2; else h = (r - g) / 255 / d + 4; h *= 60; }
  return hsl(h + dh, s, l);
}
const lift = (c, ph, amt) => Math.max(0, Math.sin((c.P.t + ph) * Math.PI * 2)) * amt * (c.P.walk ? 1 : 0);
const eyeDot = (B, x, y, c, w = 1, h = 1) => { B.rect(x, y, w, h, c.eye); if (w >= 2 && h >= 2) B.px(x, y, '#ffffff'); };

// ---------------------------------------------------------------- archetypes
function drawBlob(c, B) {
  const { S, cx, gy, SH, P } = c; const hop = c.P.walk ? Math.abs(Math.sin(P.t * Math.PI)) * S * 0.22 : 0;
  const rx = S * 0.48 * (1 + (hop ? -0.05 : 0.02 * Math.sin(P.t * 6.28))), ry = S * 0.36 * (1 - (hop ? -0.08 : 0));
  const cy = gy - ry + 1 - hop + P.dy;
  const sideShift = c.side ? S * 0.04 : 0;
  B.sell(cx, cy, rx, ry, SH);
  B.rect(cx - rx * 0.8, gy, rx * 1.6, 1, SH[0]);
  // inner nucleus
  B.sell(cx + (c.side ? S * 0.05 : S * 0.1), cy + ry * 0.25, S * 0.14, S * 0.1, [mix(SH[0], c.D, 0.4), SH[0], SH[1], SH[1]]);
  B.rect(cx - rx * 0.55, cy - ry * 0.55, Math.max(2, S * 0.09), Math.max(1, S * 0.05), SH[3]); B.px(cx - rx * 0.55, cy - ry * 0.55, '#ffffff');
  if (c.spikes) for (let i = -1; i <= 1; i++) { const x = cx + i * rx * 0.5; for (let k = 0; k < S * 0.2; k++) B.rect(x - (S * 0.2 - k) / 4 | 0, cy - ry - k + 1, Math.max(1, (S * 0.2 - k) / 2 | 0), 1, SH[k < 2 ? 1 : 2]); }
  if (c.crown) { const y = cy - ry + 1; for (let i = -2; i <= 2; i++) B.rect(cx + i * 2, y - (i % 2 ? 2 : 3), 1, 3 + (i % 2 ? 0 : 1), '#ffd23a'); B.rect(cx - 5, y, 11, 1, '#e8a81a'); }
  if (c.up) { B.sell(cx, cy - ry * 0.3, rx * 0.5, ry * 0.4, [SH[1], SH[2], SH[3], SH[3]]); return; }
  const ex = cx + (c.side ? S * 0.18 : 0), ey = cy - ry * 0.15;
  if (c.cyclops) { B.rect(ex - 2, ey - 2, 5, 5, '#f4f0e0'); B.rect(ex - 1 + (c.side ? 1 : 0), ey - 1, 2, 3, c.D); B.px(ex - 1 + (c.side ? 1 : 0), ey - 1, c.eye); }
  else { const g = S * 0.15 + 1; const blink = P.blink; for (const sx of c.side ? [0, S * 0.2] : [-g, g]) { const x = R_(ex + sx); B.rect(x - 1, ey - 1, 3, blink ? 1 : 3, '#f4f0e0'); if (!blink) { B.rect(x, ey, 2, 2, c.D); B.px(x, ey, c.eye); } } }
  const mo = P.open;
  if (mo > 0.3) { B.rect(ex - 2, ey + 4, 5, 2 + (mo > 0.7 ? 1 : 0), c.D); B.px(ex - 1, ey + 4, '#fff'); B.px(ex + 1, ey + 4, '#fff'); }
  else B.rect(ex - 1, ey + 4, 3, 1, c.D);
  void sideShift;
}

function legPair(B, x, top, bot, w, col, dark) { B.rect(x, top, w, bot - top, col); B.rect(x + w - 1, top, 1, bot - top, dark); }
function drawBeast(c, B) {
  const { S, cx, gy, SH, P } = c; const legH = Math.max(3, R_(S * 0.26)), w = Math.max(2, R_(S * 0.11));
  const ry = S * 0.2, rx = S * 0.37, cy = gy - legH - ry + 2 + P.dy;
  const aL = lift(c, 0, S * 0.12), aR = lift(c, 0.5, S * 0.12);
  const fl = R_(P.lunge * S * 0.1);
  if (c.side) {
    const x = cx - S * 0.05 + fl;
    legPair(B, R_(x - S * 0.3), cy, R_(gy - aR), w, SH[0], c.D); legPair(B, R_(x + S * 0.15), cy, R_(gy - aL), w, SH[0], c.D); // far legs
    // tail
    const sw = Math.sin(P.t * 6.28) * 2;
    for (let i = 0; i < S * 0.3; i++) B.rect(x - rx - i * 0.7, cy - S * 0.03 - i * 0.6 + (i > S * 0.15 ? sw : 0), Math.max(1, w - 1), 2, i > S * 0.2 ? SH[3] : SH[1]);
    B.sell(x, cy, rx, ry, SH);
    if (c.spikes) for (let i = 0; i < 4; i++) { const sx = x - rx * 0.6 + i * rx * 0.4; B.px(sx, cy - ry - 1, SH[0]); B.px(sx, cy - ry, SH[2]); B.px(sx, cy - ry - 2, SH[1]); }
    legPair(B, R_(x - S * 0.25), cy, R_(gy - aL), w, SH[1], SH[0]); legPair(B, R_(x + S * 0.2), cy, R_(gy - aR), w, SH[1], SH[0]);
    B.rect(x - S * 0.25, gy - aL - 1, w + 1, 1, c.D); B.rect(x + S * 0.2, gy - aR - 1, w + 1, 1, c.D);
    // head
    const hx = x + rx * 0.95, hy = cy - ry * 0.55 - P.open * 0;
    B.sell(hx, hy, S * 0.17, S * 0.15, SH);
    B.rect(hx + S * 0.1, hy - 1, S * 0.16, S * 0.12, SH[1]); B.rect(hx + S * 0.1, hy - 1, S * 0.16, 1, SH[2]);
    B.px(hx + S * 0.26, hy, c.D);
    const jaw = R_(P.open * S * 0.1);
    B.rect(hx + S * 0.08, hy + S * 0.1, S * 0.18, 1 + jaw, jaw ? c.D : SH[0]);
    if (jaw) { B.px(hx + S * 0.12, hy + S * 0.1, '#fff'); B.px(hx + S * 0.2, hy + S * 0.1, '#fff'); }
    B.px(hx + S * 0.08, hy - S * 0.05, c.eye); B.px(hx + S * 0.08 + 1, hy - S * 0.05, c.eye);
    poly(B, [[hx - S * 0.06, hy - S * 0.1], [hx - S * 0.02, hy - S * 0.28], [hx + S * 0.05, hy - S * 0.1]], SH[1]);
    if (c.horns) { B.line(hx, hy - S * 0.14, hx - S * 0.05, hy - S * 0.3, '#e8e0c8'); B.line(hx + S * 0.05, hy - S * 0.14, hx + S * 0.1, hy - S * 0.28, '#fff'); }
  } else if (c.down) {
    const l = Math.max(2, R_(S * 0.12));
    legPair(B, R_(cx - S * 0.22), cy, R_(gy - aL), l, SH[1], SH[0]); legPair(B, R_(cx + S * 0.12), cy, R_(gy - aR), l, SH[1], SH[0]);
    B.sell(cx, cy, S * 0.33, ry + 1, SH);
    const hy = cy - S * 0.05 + R_(P.lunge * S * 0.08);
    B.sell(cx, hy - S * 0.04, S * 0.24, S * 0.21, SH);
    poly(B, [[cx - S * 0.22, hy - S * 0.12], [cx - S * 0.2, hy - S * 0.34], [cx - S * 0.08, hy - S * 0.22]], SH[1]);
    poly(B, [[cx + S * 0.22, hy - S * 0.12], [cx + S * 0.2, hy - S * 0.34], [cx + S * 0.08, hy - S * 0.22]], SH[0]);
    if (c.horns) { B.line(cx - S * 0.2, hy - S * 0.2, cx - S * 0.28, hy - S * 0.36, '#e8e0c8'); B.line(cx + S * 0.2, hy - S * 0.2, cx + S * 0.28, hy - S * 0.36, '#e8e0c8'); }
    B.sell(cx, hy + S * 0.07, S * 0.12, S * 0.09, [SH[1], SH[2], SH[3], SH[3]]);
    B.px(cx, hy + S * 0.04, c.D); B.px(cx - 1, hy + S * 0.04, c.D);
    const e = Math.max(1, R_(S * 0.1));
    B.rect(cx - e - 2, hy - S * 0.06, 2, 2, c.eye); B.rect(cx + e, hy - S * 0.06, 2, 2, c.eye);
    const jaw = R_(P.open * S * 0.08);
    if (jaw) { B.rect(cx - S * 0.1, hy + S * 0.12, S * 0.2, jaw + 1, c.D); B.px(cx - S * 0.08, hy + S * 0.12, '#fff'); B.px(cx + S * 0.08, hy + S * 0.12, '#fff'); }
    else if (c.fangs) { B.px(cx - 2, hy + S * 0.12, '#fff'); B.px(cx + 2, hy + S * 0.12, '#fff'); }
  } else {
    const l = Math.max(2, R_(S * 0.12));
    legPair(B, R_(cx - S * 0.22), cy, R_(gy - aL), l, SH[1], SH[0]); legPair(B, R_(cx + S * 0.12), cy, R_(gy - aR), l, SH[1], SH[0]);
    B.sell(cx, cy, S * 0.33, ry + 1, SH);
    poly(B, [[cx - S * 0.2, cy - ry], [cx - S * 0.18, cy - ry - S * 0.16], [cx - S * 0.06, cy - ry]], SH[1]);
    poly(B, [[cx + S * 0.2, cy - ry], [cx + S * 0.18, cy - ry - S * 0.16], [cx + S * 0.06, cy - ry]], SH[0]);
    const sw = Math.sin(P.t * 6.28) * 2;
    for (let i = 0; i < S * 0.28; i++) B.rect(cx + sw * i / 8, cy - ry * 0.4 - i * 0.7, Math.max(1, l - 1), 1, i > S * 0.2 ? SH[3] : SH[2]);
    if (c.spikes) for (let i = -1; i <= 1; i++) B.px(cx + i * S * 0.12, cy - ry - 1, SH[3]);
  }
}

function humanoidLike(c, B, o) {
  const { S, cx, gy, SH, P, p } = c;
  const legH = R_(S * 0.3), torsoH = R_(S * 0.3), headR = S * (o.bigHead ? 0.2 : 0.16), tw = S * (o.wide ? 0.42 : 0.34);
  const hunch = o.hunch ? S * 0.06 : 0;
  const aL = lift(c, 0, S * 0.12), aR = lift(c, 0.5, S * 0.12);
  const by = P.dy; const lunge = R_(P.lunge * S * 0.1);
  const skin = o.skeletal ? ['#6a6450', '#a8a088', '#d8d0b8', '#fffbe8'] : SH;
  const cloth = o.cloth || [p[0], p[1], p[2], p[3]];
  const hipY = gy - legH + by;
  const torsoTop = hipY - torsoH;
  const side = c.side;
  const lw = Math.max(2, R_(S * 0.11));
  const legX = side ? [cx - 2 + (c.P.walk ? R_(Math.sin(P.t * 6.28) * S * 0.12) : 0), cx - 2 - (c.P.walk ? R_(Math.sin(P.t * 6.28) * S * 0.12) : 0)] : [cx - R_(S * 0.15) - 1, cx + R_(S * 0.06)];
  const limbCol = o.skeletal ? skin[1] : SH[1], limbDark = o.skeletal ? skin[0] : SH[0];
  // back wing / tail first
  if (o.wings && (c.up || side)) wingPair(c, B, cx, torsoTop + 2, S * 0.5, SH, true);
  if (o.tail && !c.down) { const sw = Math.sin(P.t * 6.28) * 2; for (let i = 0; i < S * 0.3; i++) B.rect(cx - (side ? 3 : 0) - (side ? i * 0.9 : -sw), hipY - 1 + i * 0.4 + (side ? 0 : 0), 1, 1, i > S * 0.25 ? '#ff6040' : limbDark); }
  // legs
  if (side) { B.rect(legX[1], hipY, lw, gy - aR - hipY, limbDark); B.rect(legX[1], gy - aR - 1, lw + 1, 1, c.D); B.rect(legX[0], hipY, lw, gy - aL - hipY, limbCol); B.rect(legX[0], gy - aL - 1, lw + 1, 1, c.D); }
  else { B.rect(legX[0], hipY, lw, gy - aL - hipY, limbCol); B.rect(legX[1], hipY, lw, gy - aR - hipY, limbCol); B.rect(legX[0], gy - aL - 1, lw + 1, 1, c.D); B.rect(legX[1], gy - aR - 1, lw + 1, 1, c.D); B.rect(legX[0], hipY, 1, gy - aL - hipY, limbDark); }
  if (o.skeletal) { for (const lx of side ? legX : legX) for (let y = hipY + 2; y < gy - 2; y += 3) B.px(lx + 1, y, skin[3]); }
  // torso
  const x0 = R_(cx - (side ? tw * 0.4 : tw / 2)), tww = R_(side ? tw * 0.8 : tw);
  const sh = R_(P.lunge * S * 0.04);
  if (o.skeletal) {
    B.rect(x0 + 1, torsoTop, tww - 2, torsoH, skin[0]);
    for (let y = torsoTop + 1; y < hipY - 1; y += 2) { B.rect(x0 + 1, y, tww - 2, 1, skin[2]); }
    B.rect(cx - 1, torsoTop, 1, torsoH, skin[3]);
    if (o.cloth) B.rect(x0, hipY - 3, tww, 3, cloth[1]);
  } else {
    B.srect(x0, torsoTop, tww, torsoH + 1, cloth);
    B.rect(x0, hipY - 1, tww, 1, c.D);
    if (o.ragged) for (let x = x0; x < x0 + tww; x += 2) B.px(x, hipY + 1, cloth[1]);
  }
  // arms
  const aw = Math.max(2, R_(S * 0.1)), raise = P.raise || 0;
  const armLen = S * 0.3;
  const arm = (sx, sy, ang, col) => { const ex = sx + Math.sin(ang) * armLen, ey = sy + Math.cos(ang) * armLen; B.line(sx, sy, ex, ey, col, aw); B.rect(ex, ey, aw, aw, o.skeletal ? skin[2] : (o.clawHand || SH[2])); if (o.claws) { B.px(ex + aw, ey + aw, '#fff'); B.px(ex + aw, ey, '#fff'); } return [ex, ey]; };
  const swing = c.P.walk ? Math.sin(P.t * 6.28) * 0.6 : 0;
  const atk = P.open;
  const aAngR = 0.3 + atk * 2.2 + swing * 0.5 - raise * 2.4, aAngL = -0.3 - swing * 0.5 - atk * 0.4 - raise * 2.4;
  let hr;
  if (side) { arm(cx - 1, torsoTop + 2, -0.2 - swing, limbDark); hr = arm(cx + 1 + sh, torsoTop + 2, 0.9 + atk * 1.2 - swing * 0.4 - raise * 2.6, limbCol); }
  else { arm(x0 - 1, torsoTop + 2, aAngL, limbCol); hr = arm(x0 + tww - 1, torsoTop + 2, aAngR, limbCol); }
  if (o.weapon) { // club / sword in right hand
    const [hx, hy] = hr; const a = (side ? 0.9 + atk * 1.2 : aAngR) * -1 + (side ? 0 : 0);
    const L = S * 0.42, ang = (side ? -(0.9 + atk * 1.2 - raise * 2.6) : -aAngR * 0.6) ;
    const dx = Math.sin(-ang), dy = -Math.cos(-ang);
    for (let i = 0; i < L; i++) B.rect(hx + dx * i * (side ? 1 : 0.35) + (side ? 0 : 1), hy - Math.abs(dy) * i * (side ? 0.8 : 1) + (side ? 0 : 0), i > L * 0.7 ? 3 : 2, i > L * 0.7 ? 2 : 1, i > L * 0.7 ? '#9a9aa8' : '#7a5a34');
    void a;
  }
  // head
  const hy = torsoTop - headR + 2 + R_(hunch) + R_(P.lunge * S * 0.03), hx = cx + (side ? R_(S * 0.06) : 0) + (side ? sh : 0);
  if (o.skeletal) { B.sell(hx, hy, headR, headR * 1.05, skin); B.rect(hx - headR * 0.5, hy + headR * 0.7, headR, R_(headR * 0.5) + R_(P.open * 2), skin[1]); if (P.open) B.rect(hx - headR * 0.3, hy + headR * 0.85, headR * 0.6, R_(P.open * 2), c.D); }
  else B.sell(hx, hy, headR * 1.1, headR, SH);
  if (o.ears) { poly(B, [[hx - headR, hy - 1], [hx - headR - S * 0.14, hy - S * 0.05], [hx - headR + 1, hy - 3]], SH[1]); poly(B, [[hx + headR, hy - 1], [hx + headR + S * 0.14, hy - S * 0.05], [hx + headR - 1, hy - 3]], SH[0]); }
  if (o.horns) { B.line(hx - headR * 0.6, hy - headR * 0.8, hx - headR * 1.2, hy - headR * 1.8, '#e8e0c8', 2); B.line(hx + headR * 0.6, hy - headR * 0.8, hx + headR * 1.2, hy - headR * 1.8, '#c8c0a8', 2); B.px(hx - headR * 1.2, hy - headR * 1.9, '#fff'); }
  if (!c.up) {
    const ex = side ? hx + headR * 0.45 : hx, g = headR * 0.45;
    if (o.skeletal) { B.rect(ex - g - 1, hy - 1, 2, 2, c.D); B.rect(ex + g - 1, hy - 1, 2, 2, c.D); B.px(ex - g, hy, c.eye); B.px(ex + g, hy, c.eye); B.px(ex, hy + headR * 0.4, c.D); }
    else { for (const e of side ? [0] : [-g, g]) B.rect(ex + e - 1, hy - 1, 2, 2, c.eye); if (!side) B.rect(hx - headR * 0.4, hy + headR * 0.5, headR * 0.8, 1 + R_(P.open), c.D); else B.rect(hx + 1, hy + headR * 0.5, headR * 0.7, 1 + R_(P.open), c.D); if (c.fangs) { B.px(hx - 1, hy + headR * 0.6 + 1, '#fff'); B.px(hx + 1, hy + headR * 0.6 + 1, '#fff'); } }
  }
  if (o.wings && c.down) wingPair(c, B, cx, torsoTop + 2, S * 0.55, SH, false);
  if (o.wings && (c.up)) { /* already drawn behind */ }
}

function wingPair(c, B, cx, y, span, SH, behind) {
  const f = c.P.flap != null ? c.P.flap : Math.sin(c.P.t * 6.28);
  const S = c.S;
  span = Math.min(span, c.fw / 2 - 2);
  const spans = c.side ? [1] : [-1, 1];
  for (const s of spans) {
    const tipY = y - span * 0.45 - f * span * 0.35 - (c.P.raise || 0) * S * 0.2, tipX = cx + s * span * (c.side ? 0.5 : 1);
    const pts = [[cx + s * 1, y + 2], [cx + s * span * 0.5, y - span * 0.15 - f * span * 0.15], [tipX, tipY], [cx + s * span * 0.78, y + span * 0.12], [cx + s * span * 0.55, y + span * 0.28], [cx + s * span * 0.3, y + span * 0.2], [cx + s * 1, y + span * 0.34]];
    const sc = s < 0 ? [SH[1], SH[1], SH[2], SH[2]] : [SH[0], SH[1], SH[1], SH[2]];
    spoly(B, pts, sc);
    B.line(cx + s, y + 2, tipX, tipY, SH[3]); B.line(cx + s, y + 2, cx + s * span * 0.78, y + span * 0.12, SH[3]);
  }
}

function drawBat(c, B) {
  const { S, cx, gy, SH, P } = c; const hov = R_(S * 0.28), cy = gy - hov - S * 0.12 + P.dy;
  const f = Math.sin(P.t * Math.PI * 2) * (c.P.walk || true ? 1 : 0);
  const wf = P.flapOverride != null ? P.flapOverride : f;
  c.P.flap = wf;
  wingPair(c, B, cx, cy, S * 0.9, SH, true);
  B.sell(cx, cy + 1, S * 0.17, S * 0.2, SH);
  B.sell(cx, cy - S * 0.15, S * 0.16, S * 0.14, SH);
  poly(B, [[cx - S * 0.16, cy - S * 0.2], [cx - S * 0.2, cy - S * 0.38], [cx - S * 0.06, cy - S * 0.24]], SH[1]);
  poly(B, [[cx + S * 0.16, cy - S * 0.2], [cx + S * 0.2, cy - S * 0.38], [cx + S * 0.06, cy - S * 0.24]], SH[0]);
  if (!c.up) {
    const ex = c.side ? S * 0.05 : 0;
    B.rect(cx - S * 0.08 + ex, cy - S * 0.16, 2, 2, c.eye); B.rect(cx + S * 0.05 + (c.side ? 0 : 0) + ex, cy - S * 0.16, 2, 2, c.eye);
    const jaw = R_(P.open * 2);
    B.rect(cx - 2 + ex, cy - S * 0.07, 4, 1 + jaw, c.D); B.px(cx - 2 + ex, cy - S * 0.07, '#fff'); B.px(cx + 1 + ex, cy - S * 0.07, '#fff');
  }
  B.px(cx - 1, cy + S * 0.22, SH[0]); B.px(cx + 1, cy + S * 0.22, SH[0]);
}

function drawInsect(c, B) {
  const { S, cx, gy, SH, P } = c; const ph = P.t * Math.PI * 2;
  const legH = Math.max(2, R_(S * 0.15)); const cy = gy - legH - S * 0.12 + P.dy;
  const lunge = R_(P.lunge * S * 0.08);
  const leg = (x0, y0, dx, dy, i) => { const l = c.P.walk ? Math.sin(ph + i * 1.3) * 1.5 : 0; B.line(x0, y0, x0 + dx + l, y0 + dy, SH[0]); B.line(x0 + dx + l, y0 + dy, x0 + dx * 1.3 + l, gy, SH[0]); };
  if (c.side) {
    for (let i = 0; i < 3; i++) leg(cx - S * 0.15 + i * S * 0.15, cy, i - 1 > 0 ? S * 0.1 : -S * 0.05, S * 0.1, i);
    B.sell(cx - S * 0.25, cy, S * 0.25, S * 0.2, SH); B.sell(cx + S * 0.05, cy - 1, S * 0.14, S * 0.14, SH);
    const hx = cx + S * 0.3 + lunge, hy = cy - S * 0.06; B.sell(hx, hy, S * 0.14, S * 0.13, SH);
    B.px(hx + S * 0.06, hy - 1, c.eye); B.px(hx + S * 0.06 + 1, hy - 1, c.eye);
    const op = R_(P.open * 3); B.line(hx + S * 0.1, hy + S * 0.08, hx + S * 0.2 + op, hy + S * 0.14 + op, SH[3], 1); B.line(hx + S * 0.1, hy + S * 0.14, hx + S * 0.2 + op, hy + S * 0.08 - op, SH[3], 1);
    B.line(hx, hy - S * 0.1, hx + S * 0.2, hy - S * 0.3 + Math.sin(ph) * 1.5, SH[2]);
    if (c.wings || c.variant > 1) { const f = Math.sin(ph * 2); poly(B, [[cx - S * 0.1, cy - S * 0.1], [cx - S * 0.35, cy - S * 0.4 - f * 2], [cx + S * 0.05, cy - S * 0.2]], mix(SH[3], '#ffffff', 0.4)); }
  } else {
    const dirv = c.up ? -1 : 1;
    for (let i = 0; i < 3; i++) { leg(cx - S * 0.12, cy + (i - 1) * S * 0.1, -S * 0.2, S * 0.08, i); leg(cx + S * 0.12, cy + (i - 1) * S * 0.1, S * 0.2, S * 0.08, i + 3); }
    const ab = cy + dirv * S * 0.18 * 0, hy = cy - dirv * S * 0.22 + R_(P.lunge * S * 0.05) * dirv;
    if (c.down) { B.sell(cx, cy + 1, S * 0.24, S * 0.22, SH); B.sell(cx, cy - S * 0.12, S * 0.17, S * 0.12, SH); B.sell(cx, hy - S * 0.05, S * 0.15, S * 0.13, SH); }
    else { B.sell(cx, cy - 2, S * 0.17, S * 0.17, SH); B.sell(cx, cy + S * 0.08, S * 0.24, S * 0.22, SH); for (let k = -1; k <= 1; k++) B.rect(cx + k * 3, cy + 3, 1, S * 0.15, SH[0]); }
    if (c.down) { B.rect(cx - S * 0.09, hy - S * 0.1, 2, 2, c.eye); B.rect(cx + S * 0.05, hy - S * 0.1, 2, 2, c.eye); const op = R_(P.open * 3); B.line(cx - 2, hy + S * 0.03, cx - 4 - op, hy + S * 0.14, SH[3]); B.line(cx + 2, hy + S * 0.03, cx + 4 + op, hy + S * 0.14, SH[3]); B.line(cx - 2, hy - S * 0.15, cx - S * 0.2, hy - S * 0.3 + Math.sin(ph), SH[2]); B.line(cx + 2, hy - S * 0.15, cx + S * 0.2, hy - S * 0.3 - Math.sin(ph), SH[2]); }
  }
}

function drawElemental(c, B) {
  const { S, cx, gy, SH, P, D } = c; const ph = P.t * Math.PI * 2;
  const hov = R_(S * 0.08), baseY = gy - hov, w = S * 0.5, h = S * 0.9 * (1 + (P.raise || 0) * 0.15);
  for (let x = -w; x <= w; x++) {
    const nx = x / w, env = Math.sqrt(Math.max(0, 1 - nx * nx));
    const wob = Math.sin(ph + x * 0.9 + c.seed) * 1.2 + Math.sin(ph * 2 + x * 0.5) * 0.8;
    const spikes = (c.variant % 2 ? 1 : 0.4) * Math.abs(Math.sin(x * 0.8 + c.seed)) * S * 0.14;
    const colH = h * env * (0.55 + 0.45 * env) + wob + spikes - (c.P.walk ? 0 : 0);
    for (let k = 0; k < colH; k++) {
      const y = baseY - k + P.dy, t = k / h;
      const core = 1 - Math.abs(nx) * 1.2 - t * 0.6;
      const col = core > 0.7 ? SH[3] : core > 0.35 ? SH[2] : core > 0.05 ? SH[1] : SH[0];
      B.px(cx + x, y, col);
    }
  }
  // ember sparks
  for (let i = 0; i < 4; i++) { const sx = cx + (hash2(i, c.seed, 7) - 0.5) * w * 2, sy = baseY - ((P.t * 1 + hash2(i, 3, 1)) % 1) * h * 1.2 - 2; B.px(sx, sy, SH[3]); }
  const ey = baseY - h * 0.55 + P.dy, ex = c.side ? S * 0.12 : 0;
  if (!c.up) { B.rect(cx - S * 0.12 + ex, ey, 3, 3 + R_(P.open), c.D); B.rect(cx + S * 0.08 + ex, ey, 3, 3 + R_(P.open), c.D); B.px(cx - S * 0.12 + ex + 1, ey + 1, c.eye); B.px(cx + S * 0.08 + ex + 1, ey + 1, c.eye); if (P.open > 0.4) B.rect(cx - 3 + ex, ey + 6, 7, 2 + R_(P.open), c.D); }
  // orbiting rocks/shards
  for (let i = 0; i < 2; i++) { const a = ph + i * 3.14, rx = Math.cos(a) * w * 1.1, ry = Math.sin(a) * 2; B.rect(cx + rx, baseY - h * 0.5 + ry + P.dy, 2, 2, SH[2 + (i % 2) * 1]); }
}

function drawDragon(c, B) {
  const { S, cx, gy, SH, P } = c; const legH = Math.max(3, R_(S * 0.22)); const w = Math.max(2, R_(S * 0.1));
  const ph = P.t * Math.PI * 2, aL = lift(c, 0, S * 0.1), aR = lift(c, 0.5, S * 0.1);
  const ry = S * 0.2, rx = S * 0.34, cy = gy - legH - ry + 2 + P.dy, fl = R_(P.lunge * S * 0.12);
  c.P.flap = Math.sin(ph) * 0.8 + (P.raise || 0) * 0.4;
  if (c.side) {
    const x = cx - S * 0.1;
    wingPair(c, B, x + 2, cy - S * 0.1, S * 0.7, SH, true);
    legPair(B, R_(x - S * 0.25), cy, R_(gy - aR), w, SH[0], c.D); legPair(B, R_(x + S * 0.15), cy, R_(gy - aL), w, SH[0], c.D);
    // tail
    const sw = Math.sin(ph) * 2;
    for (let i = 0; i < S * 0.55; i++) { const tx = x - rx * 0.7 - i * 0.85, ty = cy + i * 0.12 + Math.sin(i * 0.25 + ph) * 1.5 * (i / 10); const th = Math.max(1, R_(w * 1.2 * (1 - i / (S * 0.6)))); B.rect(tx, ty - th / 2, 1, th, i % 4 === 0 ? SH[2] : SH[1]); if (i % 5 === 0 && c.spikes) B.px(tx, ty - th, SH[3]); }
    B.sell(x, cy, rx, ry, SH);
    B.rect(x - rx * 0.5, cy + ry * 0.4, rx, 2, SH[3]);
    legPair(B, R_(x - S * 0.2), cy, R_(gy - aL), w, SH[1], SH[0]); legPair(B, R_(x + S * 0.2), cy, R_(gy - aR), w, SH[1], SH[0]);
    // neck
    const nx = x + rx * 0.8, ny = cy - ry * 0.6;
    for (let i = 0; i < 5; i++) B.sell(nx + i * S * 0.04 + fl * i / 5, ny - i * S * 0.07, S * 0.1, S * 0.09, SH);
    const hx = nx + S * 0.2 + fl, hy = ny - S * 0.36;
    B.sell(hx, hy, S * 0.14, S * 0.11, SH); B.rect(hx + S * 0.08, hy - 1, S * 0.16, S * 0.09, SH[1]); B.rect(hx + S * 0.08, hy - 1, S * 0.16, 1, SH[2]);
    const jaw = R_(P.open * S * 0.09);
    B.rect(hx + S * 0.06, hy + S * 0.07, S * 0.18, 1 + jaw, jaw ? c.D : SH[0]); if (jaw) { B.px(hx + S * 0.1, hy + S * 0.07, '#fff'); B.px(hx + S * 0.2, hy + S * 0.07, '#fff'); }
    B.px(hx + S * 0.04, hy - S * 0.04, c.eye); B.px(hx + S * 0.04 + 1, hy - S * 0.04, c.eye);
    B.line(hx - S * 0.04, hy - S * 0.08, hx - S * 0.2, hy - S * 0.2, '#e8e0c8'); B.line(hx, hy - S * 0.1, hx - S * 0.12, hy - S * 0.24, '#fff');
    if (P.open > 0.6) for (let i = 0; i < 6; i++) B.px(hx + S * 0.26 + i * 2, hy + S * 0.1 + (i % 2), i % 2 ? '#ffb030' : '#ffe880');
    wingPair(c, B, x + 4, cy - S * 0.12, S * 0.55, SH, false);
  } else {
    const dz = c.down ? 1 : -1;
    wingPair(c, B, cx, cy - S * 0.1, S * 0.95, SH, true);
    legPair(B, R_(cx - S * 0.22), cy, R_(gy - aL), w + 1, SH[1], SH[0]); legPair(B, R_(cx + S * 0.12), cy, R_(gy - aR), w + 1, SH[1], SH[0]);
    B.sell(cx, cy, S * 0.3, ry + 1, SH);
    if (c.down) {
      B.rect(cx - 2, cy - ry + 2, 4, ry * 1.5, SH[3]);
      const hy = cy - ry - S * 0.1 + fl;
      B.sell(cx, hy, S * 0.17, S * 0.15, SH); B.sell(cx, hy + S * 0.1, S * 0.1, S * 0.08, [SH[1], SH[2], SH[3], SH[3]]);
      B.rect(cx - S * 0.1, hy - S * 0.03, 2, 2, c.eye); B.rect(cx + S * 0.07, hy - S * 0.03, 2, 2, c.eye);
      B.line(cx - S * 0.12, hy - S * 0.1, cx - S * 0.24, hy - S * 0.28, '#e8e0c8', 2); B.line(cx + S * 0.12, hy - S * 0.1, cx + S * 0.24, hy - S * 0.28, '#e8e0c8', 2);
      const jaw = R_(P.open * 3); if (jaw) { B.rect(cx - 3, hy + S * 0.13, 6, jaw, c.D); for (let i = 0; i < 3; i++) B.px(cx - 2 + i * 2, hy + S * 0.13, '#ffb030'); }
    } else {
      const sw = Math.sin(ph) * 2;
      for (let i = 0; i < S * 0.3; i++) B.rect(cx + sw * i / S * 4 - 1, cy + ry + i * 0.5 - 2, 3 - (i > S * 0.2 ? 1 : 0), 1, SH[1]);
      B.rect(cx - 1, cy - ry, 2, S * 0.2, SH[3]); B.px(cx, cy - ry - 2, SH[3]);
    }
  }
}

function drawGolem(c, B) {
  const { S, cx, gy, SH, P } = c; const ph = P.t * Math.PI * 2;
  const legH = R_(S * 0.28), lw = R_(S * 0.2), tw = R_(S * 0.56), th = R_(S * 0.34);
  const aL = lift(c, 0, S * 0.08), aR = lift(c, 0.5, S * 0.08), by = P.dy;
  const hipY = gy - legH + by + 1;
  const raise = P.raise || 0;
  const lx = c.side ? [cx - lw, cx] : [cx - R_(S * 0.22), cx + R_(S * 0.04)];
  B.srect(lx[1], hipY, lw, gy - aR - hipY + 1, [SH[0], SH[0], SH[1], SH[1]]);
  B.srect(lx[0], hipY, lw, gy - aL - hipY + 1, SH);
  const tx = cx - (c.side ? tw * 0.4 : tw / 2), tww = c.side ? R_(tw * 0.75) : tw, ty = hipY - th + 2;
  // arms behind/side
  const armW = R_(S * 0.18), reach = R_(P.lunge * S * 0.1);
  const armY = ty + 1 - R_(raise * S * 0.3);
  if (!c.side) {
    B.srect(tx - armW + 1, armY, armW, R_(S * 0.34), SH); B.srect(tx + tww - 1, armY, armW, R_(S * 0.34), SH);
    B.srect(tx - armW, armY + R_(S * 0.3) + (raise ? -R_(S * 0.08) : 0), armW + 3, armW, [SH[0], SH[1], SH[2], SH[3]]); B.srect(tx + tww - 2, armY + R_(S * 0.3) + (raise ? -R_(S * 0.08) : 0), armW + 3, armW, SH);
  } else { B.srect(cx - armW / 2 + reach, armY, armW, R_(S * 0.34), [SH[0], SH[1], SH[1], SH[2]]); B.srect(cx - armW / 2 + reach + 1, armY + R_(S * 0.3), armW + 2, armW, SH); }
  B.srect(tx, ty, tww, th, SH);
  // cracks + glowing core
  for (let i = 0; i < 3; i++) { const x = tx + 2 + i * R_(tww / 3), y = ty + 2; B.line(x, y, x + 2, y + 4 + i, SH[0]); }
  if (!c.up) { B.rect(cx - 1, ty + th * 0.4, 3, 3, c.eye); B.px(cx, ty + th * 0.4, '#fff'); }
  if (c.crown || c.variant === 1) for (let x = tx + 1; x < tx + tww - 1; x += 3) B.rect(x, ty - 1, 2, 1, '#4a9a3a'); // moss
  // head
  const hw = R_(S * 0.26), hh = R_(S * 0.2), hx = cx - hw / 2 + (c.side ? R_(S * 0.05) : 0), hy = ty - hh + 2;
  B.srect(hx, hy, hw, hh, SH);
  if (!c.up) { B.rect(hx + 2, hy + hh * 0.35, 3, 2, c.D); B.rect(hx + hw - 5, hy + hh * 0.35, 3, 2, c.D); B.px(hx + 3, hy + hh * 0.35, c.eye); B.px(hx + hw - 4, hy + hh * 0.35, c.eye); B.px(hx + 2, hy + hh * 0.35, c.eye); B.px(hx + hw - 5, hy + hh * 0.35, c.eye); }
  if (c.spikes || c.horns) { for (let i = 0; i < 3; i++) B.rect(hx + 1 + i * 3, hy - 1 - (i % 2), 2, 2, SH[3]); }
  void ph;
}

function drawPlant(c, B) {
  const { S, cx, gy, SH, P } = c; const ph = P.t * Math.PI * 2; const sw = Math.sin(ph) * 2;
  const hop = c.P.walk ? Math.abs(Math.sin(ph / 2)) * S * 0.12 : 0;
  const by = gy - hop + P.dy;
  // roots as feet
  for (let i = -2; i <= 2; i++) B.line(cx + i * 2, by - S * 0.12, cx + i * S * 0.1, by, '#5a3a22');
  // leaves
  for (const s of [-1, 1]) { const ly = by - S * 0.2; poly(B, [[cx, ly], [cx + s * S * 0.4, ly - S * 0.12 + Math.sin(ph + s) * 2 - (P.raise || 0) * 4], [cx + s * S * 0.2, ly - S * 0.02]], SH[1 + (s > 0 ? 0 : 1)]); B.line(cx, ly, cx + s * S * 0.38, ly - S * 0.11 + Math.sin(ph + s) * 2, SH[3]); }
  // stem
  const topY = by - S * 0.62 + P.dy * 0;
  for (let y = by - S * 0.1; y > topY; y--) { const t = (by - y) / S; B.rect(cx - 1 + sw * t * t * 3, y, 3, 1, SH[1]); B.px(cx - 1 + sw * t * t * 3, y, SH[2]); }
  const hx = cx + sw * 1.1, hy = topY - S * 0.05 + R_(P.lunge * S * 0.05);
  const pr = S * 0.22;
  const petals = 8;
  for (let i = 0; i < petals; i++) { const a = (i / petals) * Math.PI * 2 + ph * 0.1; B.sell(hx + Math.cos(a) * pr * 0.9, hy + Math.sin(a) * pr * 0.75, S * 0.1, S * 0.09, c.variant % 2 ? [c.p[3], c.p[4], '#fff0f0', '#ffffff'].map((x, k) => k < 1 ? SH[0] : x === '#fff0f0' ? c.eye : x) : [SH[0], SH[1], SH[2], SH[3]]); }
  B.sell(hx, hy, pr * 0.8, pr * 0.7, [c.D, SH[0], SH[1], SH[2]]);
  if (!c.up) {
    const op = R_(P.open * 3);
    B.rect(hx - pr * 0.5, hy - 1, pr, 2 + op, '#2a0a14');
    for (let i = 0; i < 4; i++) { B.px(hx - pr * 0.4 + i * (pr * 0.8) / 3, hy - 1, '#fff'); B.px(hx - pr * 0.4 + i * (pr * 0.8) / 3, hy + 1 + op, '#fff'); }
    B.px(hx - 2, hy - pr * 0.4, c.eye); B.px(hx + 2, hy - pr * 0.4, c.eye);
  }
  if (c.spikes) for (let i = -1; i <= 1; i++) B.px(cx + i * 3, by - S * 0.3, '#e8e0c8');
}

function drawFish(c, B) {
  const { S, cx, gy, SH, P } = c; const ph = P.t * Math.PI * 2;
  const hov = R_(S * 0.1), cy = gy - hov - S * 0.28 + P.dy + R_(Math.sin(ph) * 1);
  const tail = Math.sin(ph * 2) * S * 0.08;
  if (c.side) {
    // tail fin
    poly(B, [[cx - S * 0.3, cy], [cx - S * 0.5, cy - S * 0.2 + tail], [cx - S * 0.45, cy], [cx - S * 0.5, cy + S * 0.2 + tail]], SH[1]);
    B.sell(cx, cy, S * 0.38, S * 0.24, SH);
    poly(B, [[cx - S * 0.1, cy - S * 0.2], [cx, cy - S * 0.38 - (P.raise || 0) * 2], [cx + S * 0.14, cy - S * 0.2]], SH[2]);
    poly(B, [[cx - S * 0.05, cy + S * 0.15], [cx - S * 0.15, cy + S * 0.3 + tail * 0.5], [cx + S * 0.08, cy + S * 0.18]], SH[0]);
    for (let i = 0; i < 5; i++) B.rect(cx - S * 0.2 + i * 3, cy - 1, 1, 2, SH[3]);
    B.sell(cx + S * 0.22, cy - S * 0.04, S * 0.06 + 1, S * 0.06 + 1, ['#222', '#f4f0e0', '#fff', '#fff']); B.px(cx + S * 0.23, cy - S * 0.04, c.D);
    const op = R_(P.open * 3); B.rect(cx + S * 0.3, cy + S * 0.04, 3, 1 + op, c.D); if (c.fangs) { B.px(cx + S * 0.3, cy + S * 0.04, '#fff'); B.px(cx + S * 0.33, cy + S * 0.04 + op, '#fff'); }
    // gill
    B.line(cx + S * 0.12, cy - S * 0.1, cx + S * 0.14, cy + S * 0.08, SH[0]);
  } else {
    const hw = S * 0.28;
    if (c.up) { poly(B, [[cx - 2, cy + S * 0.3], [cx - S * 0.18 + tail, cy + S * 0.5], [cx + S * 0.18 + tail, cy + S * 0.5], [cx + 2, cy + S * 0.3]], SH[1]); }
    B.sell(cx, cy, hw, S * 0.34, SH);
    poly(B, [[cx - hw * 0.8, cy], [cx - hw - S * 0.15, cy + S * 0.15 + tail * 0.5], [cx - hw * 0.8, cy + S * 0.15]], SH[1]);
    poly(B, [[cx + hw * 0.8, cy], [cx + hw + S * 0.15, cy + S * 0.15 - tail * 0.5], [cx + hw * 0.8, cy + S * 0.15]], SH[0]);
    B.rect(cx - 1, cy - S * 0.34, 2, S * 0.5, SH[3]);
    if (c.down) { B.sell(cx - S * 0.14, cy - S * 0.1, S * 0.07 + 1, S * 0.07 + 1, ['#222', '#f4f0e0', '#fff', '#fff']); B.sell(cx + S * 0.14, cy - S * 0.1, S * 0.07 + 1, S * 0.07 + 1, ['#222', '#f4f0e0', '#fff', '#fff']); B.px(cx - S * 0.14, cy - S * 0.09, c.D); B.px(cx + S * 0.14, cy - S * 0.09, c.D); const op = R_(P.open * 3); B.rect(cx - 3, cy + S * 0.12, 6, 2 + op, c.D); B.px(cx - 2, cy + S * 0.12, '#fff'); B.px(cx + 2, cy + S * 0.12, '#fff'); }
  }
}

function drawWisp(c, B) {
  const { S, cx, gy, SH, P } = c; const ph = P.t * Math.PI * 2;
  const hov = R_(S * 0.25), cy = gy - hov - S * 0.28 + P.dy + R_(Math.sin(ph) * 1.2);
  const r = S * 0.3 * (1 + (P.raise || 0) * 0.15);
  // tail
  for (let i = 0; i < S * 0.45; i++) { const w = r * (1 - i / (S * 0.5)) * 1.0, x = cx + Math.sin(ph + i * 0.35) * (1 + i * 0.1) - (c.side ? i * 0.5 : 0); B.sell(x, cy + r * 0.6 + i * 0.9, Math.max(0.6, w * 0.8), 1.2, [SH[0], SH[1], SH[1], SH[2]]); }
  // outer glow ring + orb
  B.sell(cx, cy, r * 1.15, r * 1.15, [SH[0], SH[0], SH[1], SH[1]]);
  B.sell(cx, cy, r, r, [SH[1], SH[2], SH[3], '#ffffff']);
  B.sell(cx - r * 0.2, cy - r * 0.25, r * 0.5, r * 0.5, [SH[2], SH[3], '#ffffff', '#ffffff']);
  // wavering flame tips
  for (let i = 0; i < 3; i++) { const a = -1.2 + i * 1.2 + Math.sin(ph + i) * 0.2, d = r * 1.15; for (let k = 0; k < 3; k++) B.px(cx + Math.sin(a) * (d + k), cy - Math.cos(a) * (d + k) - 0, k === 2 ? SH[3] : SH[1]); }
  if (!c.up) { const ex = c.side ? r * 0.25 : 0; B.rect(cx - r * 0.45 + ex, cy - 1, 2, 3 + R_(P.open), c.D); B.rect(cx + r * 0.25 + ex, cy - 1, 2, 3 + R_(P.open), c.D); if (P.open > 0.4) B.rect(cx - 2 + ex, cy + r * 0.45, 5, 2, c.D); else B.px(cx + ex, cy + r * 0.45, c.D); }
  // orbiting motes
  for (let i = 0; i < 3; i++) { const a = ph + i * 2.1; B.px(cx + Math.cos(a) * r * 1.5, cy + Math.sin(a) * r * 0.7, SH[3]); }
}

function drawSkull(c, B) {
  const { S, cx, gy, SH, P } = c; const ph = P.t * Math.PI * 2;
  const hov = R_(S * 0.22), cy = gy - hov - S * 0.3 + P.dy + R_(Math.sin(ph) * 1);
  const bone = [SH[0], SH[1], SH[2], SH[3]];
  // flames
  for (let i = -2; i <= 2; i++) { const h = S * 0.18 + Math.sin(ph + i * 1.7) * 2; for (let k = 0; k < h; k++) B.px(cx + i * S * 0.12, cy - S * 0.36 - k, k > h * 0.6 ? c.eye : '#ff8a3a'); }
  const jaw = R_(P.open * S * 0.14);
  if (c.side) {
    B.sell(cx, cy, S * 0.34, S * 0.3, bone); B.rect(cx + S * 0.1, cy + S * 0.18 + jaw, S * 0.2, S * 0.12, bone[1]);
    B.rect(cx + S * 0.1, cy + S * 0.15, S * 0.2, S * 0.05 + 1, bone[0]); for (let i = 0; i < 3; i++) B.px(cx + S * 0.12 + i * 3, cy + S * 0.16, '#fff');
    B.rect(cx + S * 0.12, cy - S * 0.06, 4, 4, c.D); B.px(cx + S * 0.14, cy - S * 0.04, c.eye); B.px(cx + S * 0.14 + 1, cy - S * 0.04, '#fff');
    B.px(cx + S * 0.3, cy + S * 0.02, c.D); B.px(cx + S * 0.3, cy + S * 0.04, c.D);
  } else {
    B.sell(cx, cy, S * 0.32, S * 0.3, bone);
    if (c.down) {
      B.rect(cx - S * 0.2, cy - S * 0.04, S * 0.14, S * 0.12, c.D); B.rect(cx + S * 0.06, cy - S * 0.04, S * 0.14, S * 0.12, c.D);
      B.rect(cx - S * 0.15, cy, 3, 3, c.eye); B.rect(cx + S * 0.1, cy, 3, 3, c.eye); B.px(cx - S * 0.15, cy, '#fff'); B.px(cx + S * 0.1, cy, '#fff');
      B.rect(cx - 1, cy + S * 0.1, 2, 3, c.D);
      B.rect(cx - S * 0.18, cy + S * 0.22 + jaw, S * 0.36, S * 0.11, bone[1]);
      for (let i = -2; i <= 2; i++) B.px(cx + i * 3, cy + S * 0.22 + jaw, '#fff');
      B.rect(cx - S * 0.18, cy + S * 0.18, S * 0.36, 1 + jaw, c.D);
    } else { for (let k = 0; k < 3; k++) B.line(cx - S * 0.2 + k * 3, cy - S * 0.2, cx - S * 0.1 + k * 4, cy + S * 0.1, bone[0]); B.rect(cx - S * 0.2, cy + S * 0.2, S * 0.4, S * 0.1, bone[1]); }
  }
}

function drawHumanoid(c, B) { humanoidLike(c, B, { ears: true, weapon: true, wide: c.variant % 2 === 0, hunch: true, cloth: [c.p[1], c.p[2], mix(c.p[2], '#8a5a30', 0.5), mix(c.p[3], '#8a5a30', 0.4)], horns: c.horns && c.variant === 3 }); }
function drawUndead(c, B) { humanoidLike(c, B, { skeletal: true, weapon: c.variant % 2 === 1, ragged: true, cloth: c.variant >= 2 ? [c.p[0], c.p[1], c.p[2], c.p[3]] : null, hunch: c.variant === 3, ears: false }); }
function drawDemon(c, B) { humanoidLike(c, B, { horns: true, wings: true, tail: true, claws: true, wide: true, bigHead: false, fangsAlways: true, clawHand: c.p[3] }); }

const DRAWERS = { blob: drawBlob, beast: drawBeast, humanoid: drawHumanoid, undead: drawUndead, bat: drawBat, insect: drawInsect, elemental: drawElemental, demon: drawDemon, dragon: drawDragon, golem: drawGolem, plant: drawPlant, fish: drawFish, wisp: drawWisp, skull: drawSkull };
const FLYERS = new Set(['bat', 'wisp', 'skull', 'elemental', 'fish']);
const FALLERS = new Set(['humanoid', 'undead', 'demon', 'beast', 'dragon', 'golem']);

// ---------------------------------------------------------------- poses
export function monPose(anim, f, nf, boss) {
  const P = { t: f / nf, dy: 0, sy: 1, sx: 1, lunge: 0, open: 0, raise: 0, walk: false, flash: 0, death: 0, blink: false, ring: 0, orbs: 0 };
  if (anim === 'idle') { P.dy = [0, -1, -1, 0][f % 4]; P.sy = [1, 1.03, 1.05, 1.02][f % 4]; P.swayX = [-1, 0, 1, 0][f % 4]; P.open = f === 2 ? 0.1 : 0; }
  else if (anim === 'walk') { P.walk = true; P.t = (f + 0.25) / nf; P.dy = [-1, 0, -1, 0][f % 4]; P.sy = [1.02, 0.97, 1.02, 0.97][f % 4]; P.swayX = [-1, 0, 1, 0][f % 4]; }
  else if (anim === 'attack') {
    const L = boss ? [-0.5, -0.8, 1, 0.8, 0.2] : [-0.7, 0.4, 1, 0];
    const O = boss ? [0.2, 0.5, 1, 0.8, 0.2] : [0.2, 0.6, 1, 0.3];
    P.lunge = L[f]; P.open = O[f]; P.sy = [0.94, 1, 1.04, 1, 1][f]; P.raise = boss && f === 1 ? 0.5 : 0;
  } else if (anim === 'slam') {
    P.raise = [0.3, 0.8, 1, 0, 0, 0][f]; P.sy = [0.94, 1.08, 1.12, 0.84, 0.94, 1][f]; P.lunge = [-0.2, -0.4, -0.2, 0.9, 0.5, 0][f]; P.open = [0.2, 0.6, 1, 1, 0.5, 0.2][f]; P.ring = [0, 0, 0, 0.4, 0.75, 1][f]; P.dy = [0, -1, -3, 1, 0, 0][f];
  } else if (anim === 'cast') {
    P.raise = [0.2, 0.55, 0.85, 1, 0.6][f]; P.open = [0.2, 0.5, 1, 1, 0.5][f]; P.sy = [0.95, 1.02, 1.06, 1.08, 1.02][f]; P.dy = -[0, 1, 2, 3, 1][f]; P.orbs = [0.2, 0.5, 0.8, 1, 0.6][f];
  } else if (anim === 'hit') { P.lunge = -0.7; P.flash = f === 0 ? 0.8 : 0; P.sy = f === 0 ? 0.9 : 0.97; P.open = 0.3; }
  else if (anim === 'death') { P.death = (f + 1) / nf; P.flash = f === 0 ? 0.6 : 0; P.open = 0.5; }
  return P;
}

/** true when every filled pixel of B lies at least m px away from the buffer edge */
function bboxInside(B, m) {
  const w = B.w, h = B.h, d = B.d;
  for (let y = 0; y < h; y++) { const edgeY = y < m || y >= h - m; for (let x = 0; x < w; x++) if (d[y * w + x] && (edgeY || x < m || x >= w - m)) return false; }
  return true;
}

/** shift down by up to dy px but never past the bottom margin (feet may rise a little instead of leaving the cell) */
function dropInside(B, dy) {
  let y1 = -1; const w = B.w, h = B.h;
  for (let y = h - 1; y >= 0 && y1 < 0; y--) for (let x = 0; x < w; x++) if (B.d[y * w + x]) { y1 = y; break; }
  if (y1 < 0) return B;
  const room = h - 3 - y1;
  return B.shifted(0, Math.min(dy, room));
}

export function renderMonster(def, S, dir, anim, f, nf, boss, enrage) {
  const P = monPose(anim, f, nf, boss);
  const bossS0 = S;
  if (boss && S.eff) S = { ...S, size: S.eff };
  const c = makeCtx(def, S, dir, P, boss);
  let B = boss ? drawBossSprite(def, bossS0, dir, P, anim, f, nf) : null;
  const custom = !!B;
  if (!B) { B = new Buf(S.fw, S.fh); DRAWERS[S.body](c, B); }
  // pose post-transforms
  const flyer = FLYERS.has(S.body);
  const pivX = c.cx, pivY = c.gy;
  const sy = P.sy, lunge = P.lunge * S.size * 0.1;
  let tx = P.swayX || 0, ty = 0;
  if (dir === 'side') tx += lunge; else ty = dir === 'down' ? lunge * 0.6 : -lunge * 0.6;
  if (custom) { if (anim !== 'idle' && anim !== 'walk' && (sy !== 1 || ty || tx)) B = B.scaled(1, sy, pivX, pivY, R_(tx), R_(ty)); }
  else if (sy !== 1 || tx || ty) B = B.scaled(1 / Math.sqrt(sy) > 1.08 ? 1.04 : 1, sy, pivX, pivY, R_(tx), R_(ty));
  if (anim === 'death') {
    const p = P.death;
    const fall = (src, k) => {
      const A = k < 1 ? src.scaled(k, k, pivX, pivY) : src;
      if (FALLERS.has(S.body)) return dropInside(A.rotated(p * 85 * D2R * (dir === 'side' ? -1 : 1), pivX + (dir === 'side' ? S.size * 0.25 : -S.size * 0.25), pivY - S.size * 0.3), R_(p * S.size * 0.14));
      return dropInside(A.scaled(1 + p * 0.2, 1 - p * 0.6, pivX, pivY), flyer ? R_(p * S.size * 0.35) : 0);
    };
    // the corpse must stay inside the cell (outline adds 1px): shrink about the feet until the alpha bbox clears the border
    const inside = (X) => bboxInside(X, 2) && (!X.nq || bboxInside(X.nq, 2));
    // keep the living size: first slide the corpse sideways/up into the cell, only scale down when it still cannot fit
    const slide = (X) => {
      if (inside(X)) return X;
      let x0 = X.w, x1 = -1, y0 = X.h; for (let y = 0; y < X.h; y++) for (let x = 0; x < X.w; x++) if (X.d[y * X.w + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; }
      if (x1 < x0) return X;
      const dx = Math.round(X.w / 2 - (x0 + x1 + 1) / 2), dy = y0 < 2 ? 2 - y0 : 0;
      return X.shifted(dx, dy);
    };
    let k = 1, R2 = slide(fall(B, k));
    while (!inside(R2) && k > 0.4) { k -= 0.04; R2 = slide(fall(B, k)); }
    B = R2;
    if (p > 0.55) B.dissolve((p - 0.55) * 0.9, 7 + f);
    B.flash(p * 0.25, '#0c0818');
  }
  if (boss && !custom) { bossTexture(c, B); bossExtras(c, B, S, anim, f, nf); }
  if (!boss && dir === 'up') backView(c, B, S);
  if (P.flash) B.flash(P.flash);
  if (enrage) B.flash(0.32, '#ff2010');
  B.outline();
  if (boss && !custom) bossAura(c, B, f, enrage);
  if (boss && P.ring) shockwave(c, B, P.ring, enrage);
  if (boss && P.orbs) castOrbs(c, B, P.orbs, f, enrage);
  return B;
}

/** Back view pass: no face, darker back, spine ridge, shoulder-blade marks and dorsal spikes (different silhouette from the front). */
function backView(c, B, S) {
  let x0 = B.w, x1 = 0, y0 = B.h, y1 = 0;
  for (let y = 0; y < B.h; y++) for (let x = 0; x < B.w; x++) if (B.d[y * B.w + x]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  if (x1 <= x0) return;
  const eyeC = C(c.eye), dark = C(c.p[0]), mid = C(c.p[1]), lo = C(c.p[2]);
  // remove face remnants (eye colour) and tone the back down
  for (let i = 0; i < B.d.length; i++) if (B.d[i] === eyeC) B.d[i] = mid;
  B.flash(0.14, '#0c0818');
  const mx = (x0 + x1) >> 1, h = y1 - y0, w = x1 - x0;
  const bodyTop = y0 + Math.round(h * (c.body === 'humanoid' || c.body === 'undead' || c.body === 'demon' ? 0.3 : 0.18));
  const ridge = c.body !== 'wisp' && c.body !== 'elemental';
  if (ridge) for (let y = bodyTop; y < y0 + h * 0.82; y++) {
    const k = y - bodyTop; if (!B.get(mx, y)) continue;
    B.px(mx, y, k % 4 === 0 ? C(c.p[3]) : dark);
    if (k % 4 === 1 && B.get(mx - 1, y) && B.get(mx + 1, y)) { B.px(mx - 1, y, mid); B.px(mx + 1, y, mid); }
  }
  // shoulder blades / hip marks
  if (w > 14 && h > 14) for (const s of [-1, 1]) {
    const bx = mx + s * Math.round(w * 0.22), by = y0 + Math.round(h * 0.4);
    for (let i = 0; i < 4; i++) if (B.get(bx + s * i, by + i)) B.px(bx + s * i, by + i, dark);
    for (let i = 0; i < 3; i++) if (B.get(bx + s * i, by - 1 + i * 2)) B.px(bx + s * i, by - 1 + i * 2, lo);
  }
  // dorsal spikes poking above silhouette
  if (['beast', 'dragon', 'demon', 'insect', 'fish', 'golem', 'blob'].includes(c.body) && S.size >= 18) {
    const n = c.body === 'golem' ? 2 : 3;
    for (let i = 0; i < n; i++) {
      const x = mx + (i - (n - 1) / 2) * Math.max(3, Math.round(w * 0.16));
      let top = -1; for (let y = 0; y < B.h; y++) if (B.get(x, y)) { top = y; break; }
      if (top > 2) { B.px(x, top - 1, mid); B.px(x, top - 2, lo); if (c.body !== 'blob') B.px(x, top - 3, C(c.p[3])); }
    }
  }
}

function bossTexture(c, B) {
  const mid = C(c.SH[1]), lo = C(c.SH[0]), hi = C(c.SH[2]), l2 = C(c.SH[3]), dk = C(c.D);
  for (let y = 0; y < B.h; y++) for (let x = 0; x < B.w; x++) {
    const v = B.d[y * B.w + x]; if (!v) continue;
    const h = hash2(x >> 0, y, c.seed);
    if (v === mid && h < 0.12) B.d[y * B.w + x] = hi;
    else if (v === lo && h < 0.14) B.d[y * B.w + x] = dk;
    else if (v === hi && h < 0.06) B.d[y * B.w + x] = l2;
    else if (v === mid && (x + y) % 6 === 0 && h < 0.5 && c.S > 44) B.d[y * B.w + x] = lo;
  }
}
function bossExtras(c, B, S, anim, f, nf) {
  // find top of body to attach crown/halo
  let top = S.fh, minx = S.fw, maxx = 0;
  for (let y = 0; y < S.fh && top === S.fh; y++) for (let x = 0; x < S.fw; x++) if (B.get(x, y)) { top = y; }
  for (let y = top; y < top + 3; y++) for (let x = 0; x < S.fw; x++) if (B.get(x, y)) { minx = Math.min(minx, x); maxx = Math.max(maxx, x); }
  const mx = (minx + maxx) >> 1;
  const kind = c.crown ? 0 : c.tr.int(0, 2); // 0 crown, 1 halo, 2 flame
  const gold = ['#a07010', '#e8a81a', '#ffd23a', '#fff2a0'];
  if (c.has('halo') || kind === 1) { for (let i = 0; i < 24; i++) { const a = (i / 24) * 6.28; B.px(mx + Math.cos(a) * 8, top - 3 + Math.sin(a) * 2.4, i % 2 ? gold[3] : gold[2]); } }
  else if (c.has('flame') || kind === 2) { for (let i = -3; i <= 3; i++) { const h = 4 + (3 - Math.abs(i)) + R_(Math.sin(f * 1.7 + i * 2)); for (let k = 0; k < h; k++) B.px(mx + i * 2, top - 1 - k, k > h - 3 ? '#fff0a0' : c.eye); } }
  else { B.rect(mx - 6, top - 1, 13, 3, gold[1]); for (let i = -3; i <= 3; i += 2) { B.rect(mx + i * 2 - 1, top - 5 - (i === 0 ? 2 : 0), 2, 5 + (i === 0 ? 2 : 0), gold[2]); B.px(mx + i * 2 - 1, top - 5 - (i === 0 ? 2 : 0), gold[3]); } B.px(mx, top, c.eye); B.rect(mx - 6, top + 1, 13, 1, gold[0]); }
}
function bossAura(c, B, f, enrage) {
  for (let i = 0; i < 9; i++) {
    const a = hash2(i, c.seed, 3) * 6.28 + f * 0.5, r = c.S * (0.45 + hash2(i, 5, c.seed) * 0.2);
    const x = c.cx + Math.cos(a) * r, y = c.gy - c.S * 0.45 + Math.sin(a) * r * 0.9 - ((f * 3 + i * 4) % 8);
    if (!B.get(R_(x), R_(y))) B.px(x, y, (i + f) % 3 === 0 ? (enrage ? '#ff4030' : '#ffffff') : c.eye);
  }
}
function shockwave(c, B, k, enrage) {
  const r = c.S * (0.3 + k * 0.7), n = 40;
  for (let i = 0; i < n; i++) { const a = (i / n) * 6.28, x = c.cx + Math.cos(a) * r, y = c.gy - 1 + Math.sin(a) * r * 0.25; if (B.get(R_(x), R_(y))) continue; B.px(x, y, i % 3 ? (enrage ? '#ff6040' : '#ffe8a0') : '#ffffff'); B.px(x, y + 1, c.p[1]); if (k < 0.9) B.px(x, y - 1, i % 2 ? c.p[3] : '#ffffff'); if (k < 0.5 && i % 5 === 0) B.px(x, y - 2, c.p[3]); }
}
function castOrbs(c, B, k, f, enrage) {
  const n = 5;
  for (let i = 0; i < n; i++) { const a = (i / n) * 6.28 + f * 0.7, r = c.S * 0.55 * k + 4; const x = c.cx + Math.cos(a) * r, y = c.gy - c.S * 0.5 + Math.sin(a) * r * 0.5; B.rect(x - 1, y - 1, 3, 3, c.eye); B.px(x, y, '#ffffff'); B.px(x, y - 2, c.p[3]); }
  for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.28; B.px(c.cx + Math.cos(a) * c.S * 0.6 * k, c.gy + 1 + Math.sin(a) * c.S * 0.15 * k, i % 2 ? c.eye : c.p[3]); }
}

export function drawMonsterFrame(def, S, dir, anim, f, nf) { return renderMonster(def, S, dir, anim, f, nf, false, false); }
export function drawBossFrame(def, S, dir, anim, f, nf, enrage) { return renderMonster(def, S, dir, anim, f, nf, true, enrage); }

// ---------------------------------------------------------------- NPCs
const NPC_ROLE_CLASS = { blacksmith: 'swordsman', potion: 'mage', alchemist: 'mage', guild: 'paladin', mercenary: 'swordsman', healer: 'paladin', quest: 'archer', stash: 'assassin', market: 'archer', secret: 'assassin', necromancer: 'necromancer' };
export function drawNpcFrame(def = {}, f, nf) {
  const id = String(def.id || def.role || 'npc');
  const key = Object.keys(NPC_ROLE_CLASS).find((k) => id.toLowerCase().includes(k));
  const cls = def.cls || (key ? NPC_ROLE_CLASS[key] : CLASS_LIST[hashStr(id) % CLASS_LIST.length]);
  const L = buildLook(cls, { seed: hashStr(id), sin: def.sin, armorTint: def.tint || def.color, weaponType: def.weaponType });
  // NPC: idle pose, calm weapons
  return drawCharFrame({ ...L, weapon: def.weaponType || npcProp(key) }, 'down', 'idle', f, nf);
}
function npcProp(key) { return { blacksmith: 'hammer', potion: 'wand', alchemist: 'wand', guild: 'spear', quest: 'tome', mercenary: 'greatsword', healer: 'staff', stash: 'dagger', market: 'tome', secret: 'dagger' }[key] || 'staff'; }
