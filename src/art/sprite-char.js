// Procedural humanoid body drawing, now used ONLY for NPC sprites (sprite-mon.js drawNpcFrame). Player classes use the hand-made sheets (custom-sheets.js). Frame 32x32, ground row = 28, centre x = 16.
import { ramp, mix, shade, SIN_COLORS, CLASS_COLORS } from './palette.js';
import { Buf, dirVec, hash2 } from './sprite-buf.js';
import { rng } from '../core/rng.js';
import { quarterView } from './sprite-dirs.js';

export const GY = 28;       // ground row (feet bottom)
const CX = 16;
const D2R = Math.PI / 180;

const LOOKS = {
  swordsman:   { cloth: '#b8453a', cloth2: '#7a2f2a', metal: '#aab6c8', hair: '#6a4028', boots: '#4a3020', pants: '#3c3c58', tw: 10, weapon: 'sword' },
  archer:      { cloth: '#4f9a4a', cloth2: '#2f6a38', metal: '#8a7a58', hair: '#8a5a30', boots: '#5a3c22', pants: '#5a4a30', tw: 8,  weapon: 'bow' },
  mage:        { cloth: '#4a62d0', cloth2: '#2a3a8a', metal: '#d8c070', hair: '#d8d8e8', boots: '#3a2a50', pants: '#2a3a8a', tw: 8,  weapon: 'staff', robe: true },
  assassin:    { cloth: '#5a4078', cloth2: '#2e2040', metal: '#b0b8c8', hair: '#2a2030', boots: '#241a30', pants: '#2a2038', tw: 7,  weapon: 'dagger' },
  paladin:     { cloth: '#e8d8a0', cloth2: '#c0a040', metal: '#c8d0dc', hair: '#c8a050', boots: '#7a6a40', pants: '#8a8aa0', tw: 12, weapon: 'mace' },
  necromancer: { cloth: '#2c4a3c', cloth2: '#142820', metal: '#d8d4b8', hair: '#c8c8b0', boots: '#1c1c24', pants: '#142820', tw: 9,  weapon: 'scythe', robe: true },
};
const FEM_TW = { swordsman: 8, mage: 7, assassin: 6, paladin: 10, necromancer: 8 };
const SKINS = ['#f6d2ae', '#ecb98c', '#d49a68', '#b07848'];
export const CLASS_LIST = Object.keys(LOOKS);
export const WEAPON_TYPES = ['sword', 'greatsword', 'dagger', 'bow', 'crossbow', 'staff', 'wand', 'mace', 'hammer', 'spear', 'scythe', 'tome', 'shield-sword', 'claws'];

export function buildLook(cls, opts = {}) {
  const base = LOOKS[cls] || LOOKS.swordsman;
  const r = rng((opts.seed | 0) + 17);
  const L = { ...base, cls: LOOKS[cls] ? cls : 'swordsman' };
  if (opts.armorTint) {
    L.cloth = mix(base.cloth, opts.armorTint, 0.55);
    L.cloth2 = mix(base.cloth2, opts.armorTint, 0.45);
  }
  L.female = opts.gender === 'female';
  L.gender = L.female ? 'female' : 'male';
  if (L.female) L.tw = FEM_TW[L.cls] || L.tw - 1; // slimmer shoulders / torso
  L.weapon = opts.weaponType && WEAPON_TYPES.includes(opts.weaponType) ? opts.weaponType : base.weapon;
  L.sinC = (opts.sin && SIN_COLORS[opts.sin]) || '#ffe9a8';
  L.skin = r.pick(SKINS);
  if (L.cls === 'necromancer') L.skin = '#b8c8b0';
  L.R = {
    cloth: ramp(L.cloth, 4), cloth2: ramp(L.cloth2, 4), metal: ramp(L.metal, 4), hair: ramp(L.hair, 4),
    boots: ramp(L.boots, 4), pants: ramp(L.pants, 4), skin: ramp(L.skin, 4), sin: ramp(L.sinC, 4),
    wood: ramp('#8a5a30', 4), gold: ramp('#e8c050', 4), bone: ramp('#e8e4cc', 4), class: ramp(CLASS_COLORS[L.cls], 4),
  };
  return L;
}

// ---------------------------------------------------------------- poses
const lerp = (a, b, t) => a + (b - a) * t;
export function charPose(L, anim, f, nf) {
  const P = { dy: 0, lean: 0, lA: 0, lB: 0, st: 0, hF: [1, 6], hB: [-1, 6], wAng: 18 * D2R, trail: null, draw: 0, glow: 0, sway: 0, flash: 0, rot: 0, tuck: 0, release: 0, ground: 0, atkP: 0 };
  const t = f / nf;
  const bow = L.weapon === 'bow' || L.weapon === 'crossbow';
  if (anim === 'idle') {
    const b = [0, 0, 1, 1][f % 4];
    P.dy = b; P.hF = [1, 6 - (b ? 0 : 1) + 0]; P.hB = [-1, 6 - (b ? 0 : 1)]; P.sway = [0, 1, 1, 0][f % 4];
    P.wAng = (18 + (b ? 0 : -3)) * D2R;
  } else if (anim === 'walk') {
    const s = Math.sin(t * Math.PI * 2);
    P.st = s; P.lA = Math.max(0, s) * 2.2; P.lB = Math.max(0, -s) * 2.2;
    P.dy = Math.abs(s) > 0.8 ? 0 : -1;
    P.hF = [1, 6 - s * 1.5]; P.hB = [-1, 6 + s * 1.5]; P.sway = Math.abs(s) > 0.5 ? 2 : 1;
    P.wAng = (18 + s * 8) * D2R;
  } else if (anim === 'attack') {
    P.atkP = f / (nf - 1);
    if (bow) {
      P.draw = [0.2, 0.6, 1, 0, 0][f]; P.release = [0, 0, 0, 1, 2][f];
      P.hF = [2, 0]; P.hB = [P.draw > 0 ? 0 : 1, 1]; P.wAng = 0; P.lean = f === 3 ? -1 : 0; P.st = 0.4; P.lA = 0; P.lB = 0;
    } else {
      const ang = [-55, -105, 15, 95, 125][f], prev = [-30, -55, -105, 15, 95][f];
      P.wAng = ang * D2R; P.lean = [-1, -2, 1, 2, 1][f]; P.dy = [0, 0, 0, 1, 0][f];
      const w = L.weapon;
      if (w === 'staff' || w === 'wand' || w === 'tome') { // thrust forward + bolt
        P.wAng = [-20, -40, 55, 75, 60][f] * D2R; P.glow = [0, 0.3, 0.8, 1, 0.4][f]; P.hF = [3 + (f >= 2 ? 1 : 0), 2];
      } else if (w === 'spear') {
        P.wAng = [60, 70, 82, 88, 80][f] * D2R; P.hF = [[0, 3], [-1, 3], [3, 3], [5, 3], [3, 3]][f];
      } else P.hF = [1 + Math.sin(P.wAng) * 3.5, 2 - Math.cos(P.wAng) * 4];
      if (f === 2 || f === 3) P.trail = [prev * D2R, ang * D2R];
      P.st = [0, -0.5, 0.2, 0.7, 0.4][f];
      P.hB = [-1, 2 + (f === 1 ? -2 : 0)];
      if (w === 'dagger' || w === 'claws') { P.hB = [[-1, 3], [-2, 0], [1, 2], [3, 3], [2, 5]][f]; }
    }
  } else if (anim === 'cast') {
    const g = [0.1, 0.4, 0.8, 1, 0.5][f];
    P.glow = g; P.dy = f === 0 ? 1 : 0; P.ground = [0.3, 0.6, 1, 1, 0.7][f];
    const up = [0, 0.5, 1, 1, 0.6][f];
    P.hF = [2, lerp(5, -5, up)]; P.hB = [-2, lerp(5, -5, up)];
    P.wAng = lerp(18, 0, up) * D2R;
    if (bow) P.wAng = 0;
  } else if (anim === 'hit') {
    P.lean = f === 0 ? -2 : -1; P.flash = f === 0 ? 0.75 : 0; P.dy = f === 0 ? 1 : 0;
    P.hF = [2, 4]; P.hB = [-2, 4]; P.wAng = (40 - f * 15) * D2R;
  } else if (anim === 'death') {
    const p = f / (nf - 1);
    P.rot = p; P.flash = f === 0 ? 0.6 : 0; P.lean = -Math.min(2, f); P.hF = [2, 4]; P.hB = [-2, 4]; P.wAng = (40 + p * 60) * D2R;
  } else if (anim === 'dodge') {
    P.tuck = (f + 1) / nf; P.hF = [1, 2]; P.hB = [-1, 2]; P.lA = 2; P.lB = 2; P.wAng = 100 * D2R;
  }
  return P;
}

// ---------------------------------------------------------------- weapon rendering
function local(B, x, y, ang) {
  const d = dirVec(ang), p = [-d[1], d[0]];
  return (u, v, c) => B.px(x + d[0] * u + p[0] * v, y + d[1] * u + p[1] * v, c);
}
function line(put, u0, u1, v, c) { for (let u = u0; u <= u1; u += 0.5) put(u, v, c); }

function drawWeapon(B, L, wx, wy, ang, P, dir) {
  const R = L.R, w = L.weapon, put = local(B, wx, wy, ang);
  const wood = R.wood, steel = R.metal;
  const blade = (len, wd) => {
    line(put, -2, -0.5, 0, wood[1]); line(put, -2, -1, 0, wood[1]);
    for (let v = -2; v <= 2; v++) put(1, v * (wd > 2 ? 1 : 1), R.gold[2]);
    put(1, 0, R.gold[3]);
    for (let v = 0; v < wd; v++) {
      const c = v === 0 ? '#eef4ff' : v === wd - 1 ? steel[0] : steel[2];
      line(put, 2, len, v - (wd > 1 ? 0 : 0), c);
    }
    put(len + 1, 0, '#ffffff');
  };
  if (w === 'sword') blade(11, 2);
  else if (w === 'greatsword') { blade(16, 3); put(0, 0, R.gold[1]); }
  else if (w === 'shield-sword') blade(10, 2);
  else if (w === 'dagger') { line(put, -1, 0, 0, wood[0]); put(1, -1, R.gold[2]); put(1, 0, R.gold[2]); put(1, 1, R.gold[2]); line(put, 2, 6, 0, '#e8f0ff'); line(put, 2, 5, 1, steel[0]); put(7, 0, '#fff'); }
  else if (w === 'staff') {
    line(put, -5, 16, 0, wood[1]); line(put, -5, 16, -1, wood[2]);
    put(16, 1, R.gold[2]); put(17, 2, R.gold[2]); put(17, -2, R.gold[2]); put(17, 1, R.gold[2]); put(17, -1, R.gold[2]);
    B.sell(...orbPos(wx, wy, ang, 19.5), 2.1, 2.1, R.sin);
  } else if (w === 'wand') {
    line(put, -2, 7, 0, wood[1]); put(8, 0, R.gold[2]); B.sell(...orbPos(wx, wy, ang, 9.5), 1.6, 1.6, R.sin);
  } else if (w === 'mace') {
    line(put, -3, 9, 0, wood[1]); line(put, -3, 9, -1, wood[2]);
    for (let v = -1; v <= 1; v++) for (let u = 9; u <= 12; u++) put(u, v, v === -1 || u === 9 ? steel[2] : steel[0]);
    put(13, 0, steel[3]); put(10.5, -2, steel[2]); put(10.5, 2, steel[0]); put(9, 0, R.gold[2]);
  } else if (w === 'hammer') {
    line(put, -3, 11, 0, wood[1]); line(put, -3, 11, -1, wood[2]);
    for (let v = -3; v <= 3; v++) for (let u = 10; u <= 12; u++) put(u, v, v < 0 || u === 10 ? steel[2] : steel[0]);
  } else if (w === 'spear') {
    line(put, -4, 17, 0, wood[1]); line(put, -4, 17, -1, wood[2]);
    put(18, 0, steel[3]); put(19, 0, steel[3]); put(20, 0, '#fff'); put(18, -1, steel[2]); put(18, 1, steel[0]); put(17, 1, steel[0]); put(17, -1, steel[2]); put(19, -1, steel[2]);
  } else if (w === 'scythe') {
    line(put, -6, 18, 0, wood[1]); line(put, -6, 18, -1, wood[2]);
    for (let i = 0; i <= 12; i++) {
      const a = (i / 12) * 1.9, u = 18 + Math.sin(a) * 5, v = 0.5 + (1 - Math.cos(a)) * 5.2;
      put(u, v, i > 9 ? '#ffffff' : '#e8f0e8'); put(u - 1, v, steel[1]);
    }
  } else if (w === 'tome') {
    B.rect(wx - 2, wy - 4, 6, 5, R.cloth2[1]); B.rect(wx - 1, wy - 3, 4, 3, '#f0e4c0'); B.px(wx, wy - 2, R.sin[2]); B.px(wx + 1, wy - 2, R.sin[3]); B.px(wx - 2, wy - 4, R.gold[2]);
  } else if (w === 'claws') {
    for (let k = -1; k <= 1; k++) { const p2 = local(B, wx, wy, ang + k * 0.25); line(p2, 1, 6, 0, '#e8f0ff'); p2(7, 0, '#fff'); }
  } else if (w === 'bow' || w === 'crossbow') drawBow(B, L, wx, wy, P, dir);
  else blade(11, 2);
}
function orbPos(x, y, ang, u) { const d = dirVec(ang); return [x + d[0] * u, y + d[1] * u]; }

function drawBow(B, L, wx, wy, P, dir) {
  const R = L.R, h = 8, bulge = 3;
  const pts = [];
  for (let k = -h; k <= h; k++) pts.push([wx + Math.round((1 - (k / h) ** 2) * bulge), wy + k]);
  const stringX = wx - Math.round(P.draw * 5);
  for (let k = -h; k <= h; k++) B.px(stringX + (Math.abs(k) === h ? 0 : 0), wy + k, k === 0 ? '#fff' : '#d8d0b8');
  // string is a straight line from tip to tip bending to the nock point
  for (let k = -h; k <= 0; k++) B.px(Math.round(lerp(wx, stringX, (k + h) / h)), wy + k, '#e8e0c8');
  for (let k = 0; k <= h; k++) B.px(Math.round(lerp(stringX, wx, k / h)), wy + k, '#e8e0c8');
  pts.forEach(([x, y], i) => { B.px(x, y, i % 3 === 0 ? R.wood[2] : R.wood[1]); B.px(x + 1, y, R.wood[0]); });
  if (L.weapon === 'crossbow') B.rect(wx - 3, wy - 1, 6, 2, R.wood[1]);
  // arrow
  if (P.draw > 0.1) {
    if (dir === 'side') { for (let u = 0; u < 9; u++) B.px(stringX + u, wy, u > 7 ? '#fff' : R.metal[2]); B.px(stringX - 1, wy - 1, '#ff8080'); B.px(stringX - 1, wy + 1, '#ff8080'); }
    else { B.px(stringX, wy - 2, '#fff'); B.px(stringX, wy - 1, R.metal[2]); }
  } else if (P.release) {
    const ax = wx + 4 + P.release * 7;
    for (let u = 0; u < 7; u++) B.px(ax + u, wy, u > 5 ? '#fff' : R.metal[2]);
    B.px(ax - 1, wy - 1, '#ff8080');
  }
}

// ---------------------------------------------------------------- trail + glow fx
function trail(B, L, hx, hy, r, a0, a1) {
  const n = 14;
  for (let i = 0; i <= n; i++) {
    const a = lerp(a0, a1, i / n), d = dirVec(a);
    const c = i > n * 0.6 ? '#ffffff' : i > n * 0.3 ? L.R.sin[3] : L.R.sin[2];
    B.px(hx + d[0] * r, hy + d[1] * r, c);
    if (i > n * 0.4) B.px(hx + d[0] * (r - 1), hy + d[1] * (r - 1), L.R.sin[1]);
  }
}
function glow(B, L, cx, cy, g, f) {
  const r = 2 + g * 5, c = L.R.sin;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + f * 0.4;
    B.px(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.8, i % 2 ? c[3] : c[2]);
  }
  B.sell(cx, cy, 1 + g * 1.5, 1 + g * 1.5, c);
  B.px(cx, cy, '#ffffff');
}
function groundRune(B, L, g, f) {
  const r = 5 + g * 5, c = L.R.sin;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2 + f * 0.3;
    B.px(CX + Math.cos(a) * r, GY + 1 + Math.sin(a) * r * 0.35, i % 3 ? c[2] : c[3]);
  }
}

// ---------------------------------------------------------------- body parts
function legs(B, L, dir, P, by) {
  const R = L.R;
  const hip = GY - 6 + by;
  if (L.robe) { // robe skirt + boot tips
    const flare = (L.cls === 'mage' ? 3 : 2) + (L.female ? 1 : 0);
    for (let y = hip - 1; y <= GY - 1; y++) {
      const k = (y - hip + 1) / (GY - hip), hw = Math.round(L.tw / 2 + 0.5 + (L.female ? k * k * 0.6 : 0) + k * flare);
      const ragged = L.cls === 'necromancer' && y >= GY - 2 && hash2(y + 3, Math.round(P.st * 4), 5) > 0.55;
      for (let x = -hw; x < hw; x++) {
        if (ragged && (x + hw) % 3 === 0) continue;
        const c = x < -hw + 2 ? R.cloth[2] : x >= hw - 2 ? R.cloth[0] : R.cloth[1];
        B.px(CX + x + (dir === 'side' ? 0 : 0) + Math.round(P.lean * 0.3), y, y >= GY - 1 && x % 4 === 0 ? R.cloth2[1] : c);
      }
    }
    // feet peeking
    const off = dir === 'side' ? Math.round(P.st * 2) : 2;
    const fl = Math.round(P.lA), fr = Math.round(P.lB);
    if (dir === 'side') { B.rect(CX - 2 + off, GY - fl, 3, 1, R.boots[1]); B.rect(CX + 1 - off, GY - fr, 3, 1, R.boots[0]); }
    else { B.rect(CX - 4, GY - fl, 3, 1, R.boots[1]); B.rect(CX + 1, GY - fr, 3, 1, R.boots[1]); }
    return;
  }
  const lh = (lift) => GY - Math.round(lift);
  if (dir === 'side') {
    const o = Math.round(P.st * 3);
    const draw = (off, lift, back) => {
      const fx = CX - 1 + off, top = hip, bot = lh(lift);
      const col = back ? R.pants[0] : R.pants[1], bcol = back ? R.boots[0] : R.boots[1];
      B.rect(fx, top, 3, bot - top - 1, col); B.px(fx, top, back ? R.pants[0] : R.pants[2]);
      B.rect(fx, bot - 2, 3, 2, bcol); B.rect(fx + 1, bot - 1, 3, 1, bcol); // toe forward
      B.px(fx, bot - 2, back ? R.boots[0] : R.boots[2]);
    };
    draw(-o, P.lB, true); draw(o, P.lA, false);
  } else {
    const draw = (x, lift, left) => {
      const bot = lh(lift);
      B.rect(x, hip, 3, bot - hip - 1, R.pants[left ? 2 : 1]); B.px(x, hip, R.pants[3]); B.rect(x + 2, hip + 1, 1, bot - hip - 2, R.pants[0]);
      B.rect(x, bot - 2, 3, 2, R.boots[left ? 2 : 1]); B.px(x + 2, bot - 1, R.boots[0]); B.px(x + 2, bot - 2, R.boots[0]);
    };
    const sp = Math.round(L.tw / 2) - 4 + 1 + (L.cls === 'paladin' ? 1 : 0);
    draw(CX - 4 - sp + 1, P.lA, true); draw(CX + 1 + sp - 1, P.lB, false);
  }
}

function torso(B, L, dir, P, by) {
  const R = L.R, side = dir === 'side';
  const tw = side ? Math.max(6, Math.round(L.tw * 0.75)) : L.tw;
  const x0 = CX - Math.floor(tw / 2) + (side ? 0 : 0) + Math.round(P.lean * 0.5), y0 = GY - 15 + by + (L.robe ? 1 : 0), h = L.robe ? 8 : 9;
  const body = L.cls === 'paladin' ? R.metal : L.cls === 'swordsman' ? R.cloth : R.cloth;
  B.srect(x0, y0, tw, h, body);
  const mid = x0 + Math.floor(tw / 2);
  if (dir !== 'up') {
    // sash/belt in sin color
    const bw = L.robe ? 1 : 1;
    B.rect(x0, y0 + h - 2, tw, bw, L.cls === 'assassin' || L.cls === 'necromancer' ? R.cloth2[0] : R.gold[1]);
    B.px(mid, y0 + h - 2, R.sin[3]); if (!side) B.px(mid - 1, y0 + h - 2, R.sin[2]);
    if (L.cls === 'swordsman') { B.rect(mid - 1, y0, 2, h - 2, R.cloth2[1]); B.px(mid - 1, y0, R.cloth2[2]); }
    if (L.cls === 'paladin') { B.rect(mid - 1, y0 + 1, 2, 5, R.gold[1]); B.rect(mid - 2, y0 + 2, 4, 1, R.gold[2]); B.px(mid, y0 + 2, R.sin[3]); B.rect(x0, y0 + 1, tw, 1, R.gold[2]); }
    if (L.cls === 'archer') { for (let i = 0; i < 6; i++) B.px(x0 + 1 + i, y0 + 1 + i, R.wood[1]); B.px(mid, y0 + 3, R.sin[2]); }
    if (L.cls === 'mage') { B.px(mid, y0 + 1, R.sin[3]); B.px(mid - 1, y0 + 2, R.gold[2]); B.px(mid, y0 + 2, R.gold[3]); B.px(mid + 1, y0 + 2, R.gold[2]); B.px(mid, y0 + 3, R.gold[2]); }
    if (L.cls === 'assassin') { for (let i = 0; i < 5; i++) { B.px(x0 + 1 + i, y0 + 1 + i, R.cloth2[0]); B.px(x0 + tw - 2 - i, y0 + 1 + i, R.cloth2[0]); } B.px(mid, y0 + 3, R.sin[2]); }
    if (L.cls === 'necromancer') { for (let i = 0; i < 3; i++) B.rect(mid - 2, y0 + 1 + i * 2, 4, 1, R.bone[i === 0 ? 3 : 1]); B.px(mid, y0 + 7 - 1, R.sin[3]); }
  } else {
    B.rect(x0 + 1, y0 + 1, tw - 2, 1, body[2]);
    if (L.cls === 'paladin') { B.rect(mid - 1, y0 + 2, 2, 5, R.gold[1]); }
  }
  if (L.female) femTorso(B, L, dir, x0, y0, tw, h, mid, body);
  // shoulders
  if (L.cls === 'swordsman' || L.cls === 'paladin') {
    const big = L.cls === 'paladin' ? (L.female ? 3 : 4) : (L.female ? 2 : 3);
    if (!side) { B.srect(x0 - 2, y0, big, 3, R.metal); B.srect(x0 + tw - big + 2, y0, big, 3, R.metal); if (L.cls === 'paladin') { B.px(x0 - 2, y0 - 1, R.metal[2]); B.px(x0 + tw + 1, y0 - 1, R.metal[1]); B.px(x0 - 1, y0 + 1, R.gold[2]); B.px(x0 + tw, y0 + 1, R.gold[2]); } }
    else B.srect(mid - 1, y0, big, 3, R.metal);
  }
  return { x0, y0, tw, h, mid };
}

function cape(B, L, dir, P, by, front) {
  const R = L.R; const col = L.cls === 'paladin' ? ramp('#b83a3a', 4) : L.cls === 'assassin' ? R.cloth2 : L.cls === 'necromancer' ? R.cloth2 : L.cls === 'archer' ? R.cloth2 : R.cloth2;
  const sw = P.sway;
  const top = GY - 15 + by, bot = GY - 1;
  if (dir === 'side') {
    for (let y = top; y <= bot; y++) {
      const k = (y - top) / (bot - top), len = Math.round(2 + k * (3 + sw));
      for (let i = 0; i < len; i++) B.px(CX - 3 - i + Math.round(P.lean * 0.5) - (L.tw > 10 ? 1 : 0), y, i === 0 ? col[2] : col[1 - (i > 2 ? 1 : 0)]);
    }
  } else if (dir === 'up') {
    if (!front) return;
    const w = L.tw + 2;
    for (let y = top; y <= bot; y++) { const k = (y - top) / (bot - top), hw = Math.round(w / 2 + k * 2 + (sw > 1 ? 1 : 0));
      for (let x = -hw; x < hw; x++) B.px(CX + x, y, x < -hw + 2 ? col[2] : x >= hw - 2 ? col[0] : col[1]); }
    B.rect(CX - 3, top, 6, 1, R.gold[1]);
  } else if (!front) {
    for (let y = top + 1; y <= bot; y++) { const k = (y - top) / (bot - top), hw = Math.round(L.tw / 2 + 1 + k * (1 + sw * 0.5));
      B.px(CX - hw - 1, y, col[0]); B.px(CX + hw, y, col[0]); B.px(CX - hw, y, col[1]); B.px(CX + hw - 1, y, col[1]); }
  }
}

function arms(B, L, dir, P, T, behind) {
  const R = L.R;
  const sleeve = L.cls === 'paladin' ? R.metal : R.cloth;
  const arm = (sx, sy, hx, hy, col, hand) => {
    const ex = sx + hx, ey = sy + hy;
    B.line(sx, sy, ex, ey, col[1], 2); B.line(sx, sy, ex, ey, col[2], 1);
    B.rect(ex - 0, ey, 2, 2, hand);
    B.px(ex, ey, R.skin[2]);
  };
  const skinc = L.cls === 'paladin' ? R.metal[1] : R.skin[1];
  if (dir === 'side') {
    if (behind) arm(T.mid - 1, T.y0 + 1, P.hB[0], P.hB[1] - 1, ramp(mix(L.cloth, '#000000', 0.25), 4), skinc);
    else arm(T.mid + 0, T.y0 + 1, P.hF[0], P.hF[1] - 1, sleeve, skinc);
  } else {
    if (behind) arm(T.x0 - 1, T.y0 + 1, P.hB[0] - 1, P.hB[1] - 1, sleeve, skinc);
    else arm(T.x0 + T.tw - 1, T.y0 + 1, P.hF[0], P.hF[1] - 1, sleeve, skinc);
  }
}

function head(B, L, dir, P, T) {
  const R = L.R, hx = CX + (dir === 'side' ? 1 : 0) + Math.round(P.lean * 0.7), hy = T.y0 - 4;
  const side = dir === 'side', up = dir === 'up';
  const eye = R.sin[3], eye2 = R.sin[2];
  const cls = L.cls;
  const faceRamp = R.skin;
  const eyesDraw = () => {
    if (up) return;
    if (side) { B.px(hx + 2, hy, '#1a1020'); B.px(hx + 3, hy, eye); B.px(hx + 3, hy + 2, faceRamp[0]); }
    else { B.px(hx - 2, hy, '#1a1020'); B.px(hx + 1, hy, '#1a1020'); B.px(hx - 2, hy, eye); B.px(hx + 1, hy, eye); B.px(hx - 1, hy + 2, faceRamp[0]); B.px(hx, hy + 2, faceRamp[0]); }
  };
  const hairTop = (c) => { // hair cap on top of head
    B.sell(hx, hy - 1, 4.4, 3.6, c);
  };
  if (cls === 'swordsman') {
    B.sell(hx, hy, 4, 4, faceRamp);
    if (up) B.sell(hx, hy, 4, 4, R.hair); else { B.rect(hx - 4, hy - 4, 8, 2, R.hair[1]); B.rect(hx - 4, hy - 4, 4, 1, R.hair[2]); B.px(hx + 3, hy - 2, R.hair[0]); if (side) B.rect(hx - 4, hy - 2, 3, 4, R.hair[1]); }
    B.rect(hx - 4, hy - 2, 8, 1, '#c8302a'); B.px(hx - 4, hy - 2, '#e85a4a');
    const fl = P.sway;
    B.line(hx - 4, hy - 2, hx - 7, hy - 1 + fl, '#c8302a'); B.line(hx - 4, hy - 1, hx - 6, hy + 1 + fl, '#a02420');
    if (!up) { for (let i = 0; i < 2; i++) B.px(hx - 3 + i * 3 + (side ? 2 : 0), hy - 3, R.hair[2]); }
    eyesDraw();
  } else if (cls === 'archer') {
    B.sell(hx, hy, 5, 5, R.cloth);
    if (!up) { B.rect(hx - 3 + (side ? 1 : 0), hy - 1, 6, 4, faceRamp[1]); B.rect(hx - 3 + (side ? 1 : 0), hy - 1, 6, 1, R.cloth2[0]); }
    // pointed hood tip
    B.px(hx, hy - 6, R.cloth[2]); B.px(hx - (side ? 1 : 0), hy - 7, R.cloth[1]); if (side) B.px(hx - 2, hy - 6, R.cloth[1]);
    B.px(hx + 1, hy - 5, R.cloth[3]);
    // feather
    B.line(hx + 3, hy - 5, hx + 6, hy - 8, '#e8e8e0'); B.px(hx + 3, hy - 5, '#d84a3a'); B.px(hx + 4, hy - 6, '#d84a3a');
    eyesDraw();
  } else if (cls === 'mage') {
    B.sell(hx, hy + 1, 3.6, 3.6, faceRamp);
    if (up) B.sell(hx, hy + 1, 3.8, 3.8, R.hair);
    else { B.rect(hx - 3, hy + 3, 6, 3, R.hair[2]); B.rect(hx - 2, hy + 5, 4, 1, R.hair[1]); B.px(hx - 3, hy + 3, R.hair[3]); } // beard
    // hat: brim + cone
    const by0 = hy - 2;
    for (let x = -7; x <= 7; x++) { const e = Math.abs(x) > 5; B.px(hx + x, by0 + (e ? 1 : 0), x < 0 ? R.cloth[2] : R.cloth[1]); B.px(hx + x, by0 + 1 + (e ? 0 : 0), R.cloth2[0]); }
    for (let i = 0; i < 9; i++) {
      const hw = Math.max(0, Math.round(3.6 - i * 0.42)), bend = i > 5 ? (i - 5) : 0;
      for (let x = -hw; x <= hw; x++) B.px(hx + x + bend - (side ? 0 : 0), by0 - 1 - i, x <= -hw + 1 ? R.cloth[3 - (i > 6 ? 1 : 0)] : x >= hw ? R.cloth2[1] : R.cloth[2 - (i > 4 ? 1 : 0) ]);
    }
    B.rect(hx - 3, by0 - 1, 7, 1, R.sin[2]); B.px(hx, by0 - 1, R.sin[3]);
    B.px(hx + 3, by0 - 7, R.gold[3]);
    if (!up) { if (side) { B.px(hx + 2, hy + 1, '#1a1020'); B.px(hx + 3, hy + 1, eye); } else { B.px(hx - 2, hy + 1, eye); B.px(hx + 1, hy + 1, eye); } }
  } else if (cls === 'assassin') {
    B.sell(hx, hy, 4.6, 4.6, R.cloth);
    if (!up) { B.rect(hx - 3 + (side ? 1 : 0), hy - 1, 6, 3, '#120c1a'); B.rect(hx - 3 + (side ? 1 : 0), hy + 2, 6, 2, R.cloth2[0]);
      if (side) { B.px(hx + 2, hy, eye); B.px(hx + 3, hy, '#fff'); } else { B.px(hx - 2, hy, eye); B.px(hx - 3, hy, eye2); B.px(hx + 1, hy, eye); B.px(hx + 2, hy, eye2); } }
    else B.px(hx, hy - 3, R.cloth[3]);
    // scarf tail
    const fl = P.sway;
    B.line(hx - 3, hy + 3, hx - 8, hy + 4 + fl - 1, R.sin[1]); B.line(hx - 3, hy + 4, hx - 7, hy + 6 + fl - 1, R.sin[0]);
    B.px(hx + 3, hy - 3, R.cloth[3]);
  } else if (cls === 'paladin') {
    B.sell(hx, hy, 5, 5, R.metal);
    if (!up) { B.rect(hx - 3 + (side ? 1 : 0), hy - 1, 6, 2, '#10101a'); B.rect(hx - 3 + (side ? 1 : 0), hy - 1, 6, 1, R.sin[1]);
      if (side) B.px(hx + 3, hy - 1, eye); else { B.px(hx - 2, hy - 1, eye); B.px(hx + 1, hy - 1, eye); B.rect(hx, hy + 1, 1, 3, R.metal[0]); } }
    B.rect(hx - 1, hy - 5, 3, 1, R.gold[2]);
    // plume
    const f = P.sway;
    for (let i = 0; i < 6; i++) B.px(hx - (side ? 1 + i : 0) + (side ? 0 : 0), hy - 6 - (side ? Math.max(0, 3 - i) : i), i % 2 ? '#e04a4a' : '#b82a2a');
    if (!side) { B.rect(hx - 1, hy - 8, 3, 3, '#d03a3a'); B.rect(hx - 1, hy - 9 - (f > 0 ? 1 : 0), 2, 2, '#e85a5a'); B.px(hx, hy - 6, '#ff8080'); }
    B.px(hx - 4, hy - 3, R.gold[3]); B.px(hx + 3, hy - 3, R.gold[3]);
  } else { // necromancer
    B.sell(hx, hy, 5, 5, R.cloth);
    if (!up) { B.rect(hx - 3 + (side ? 1 : 0), hy - 2, 6, 5, '#06100c'); B.rect(hx - 2 + (side ? 1 : 0), hy + 3, 4, 1, R.bone[1]);
      if (side) { B.px(hx + 2, hy, eye); B.px(hx + 3, hy, '#fff'); } else { B.px(hx - 2, hy, eye); B.px(hx + 1, hy, eye); B.px(hx - 1, hy, eye2); } }
    // bone horns
    B.line(hx - 4, hy - 4, hx - 6, hy - 8, R.bone[2]); B.line(hx + 3, hy - 4, hx + 5, hy - 8, R.bone[2]); B.px(hx - 6, hy - 8, R.bone[3]); B.px(hx + 5, hy - 8, R.bone[3]);
    B.px(hx, hy - 5, R.bone[3]); B.rect(hx - 1, hy - 4, 2, 2, R.bone[2]);
  }
}

// ---------------------------------------------------------------- main per-frame draw
/** Layer pass for one native facing (down/up/side). m = {body, head, limbs} selects which parts are drawn. */
function drawLayers(B, L, dir, P, by, m) {
  const up = dir === 'up', side = dir === 'side';
  const T = torsoPlan(L, dir, P, by);
  const wHand = side ? [T.mid + P.hF[0] + 1, T.y0 + 1 + P.hF[1] - 1] : [T.x0 + T.tw - 1 + P.hF[0] + 1, T.y0 + 1 + P.hF[1] - 1];
  const [wx0, wy0] = wHand, wAng = P.wAng;
  if (m.limbs && up) drawWeapon(B, L, wx0, wy0, wAng, P, dir);
  if (m.body && (L.cls !== 'archer' || up)) cape(B, L, dir, P, by, false);
  if (m.body && L.cls === 'archer' && !up) quiver(B, L, dir, T);
  if (m.limbs && (side || !up)) arms(B, L, dir, P, T, true);
  if (m.body && L.cls === 'paladin' && !up) shield(B, L, dir, P, T);
  if (m.body) { legs(B, L, dir, P, by); torso(B, L, dir, P, by); if (L.female) skirt(B, L, dir, P, T); }
  if (m.body && L.cls === 'archer' && up) quiver(B, L, dir, T);
  if (m.body) cape(B, L, dir, P, by, true);
  if (up) { if (m.body && L.cls === 'paladin') shield(B, L, dir, P, T); if (m.limbs) { arms(B, L, dir, P, T, true); arms(B, L, dir, P, T, false); } }
  if (m.head) { if (L.female) femHair(B, L, dir, P, T); head(B, L, dir, P, T); }
  if (m.limbs && !up) { arms(B, L, dir, P, T, false); drawWeapon(B, L, wx0, wy0, wAng, P, dir); }
  if (m.limbs && L.weapon === 'dagger' && L.cls === 'assassin') { // offhand dagger
    const bx = side ? T.mid - 1 + P.hB[0] : T.x0 - 1 + P.hB[0] - 1, by2 = T.y0 + P.hB[1];
    drawWeapon(B, { ...L, weapon: 'dagger' }, bx, by2 + 1, -wAng * 0.6 - 0.2, P, dir);
  }
  return { wx0, wy0, wAng, T };
}

/**
 * Hand-built three-quarter view (facing right). down_q: face turned toward the viewer's right, torso twisted,
 * near arm + weapon drawn with the profile geometry, far arm hanging on the left. up_q: back of head with a hint of ear,
 * weapon swung behind the near hip.
 */
function drawQuarter(B, L, qu, P, by) {
  const fdir = qu ? 'up' : 'down';
  const mk = () => new Buf(32, 32);
  const bodyF = mk(), bodyS = mk();
  drawLayers(bodyF, L, fdir, P, by, { body: true }); drawLayers(bodyS, L, 'side', P, by, { body: true });
  const body = quarterView(bodyF, bodyS, qu);
  // head: far half from the frontal head (turned +1), near half from the profile head
  const hF = mk(), hS = mk();
  drawLayers(hF, L, fdir, P, by, { head: true }); drawLayers(hS, L, 'side', P, by, { head: true });
  const head = mk(), cut = CX + (qu ? 2 : 2) + Math.round(P.lean * 0.7);
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    const v = x < cut ? hF.get(x - 1, y) : hS.get(x, y);
    if (v) head.d[y * 32 + x] = v;
  }
  // limbs
  const nearS = mk();
  const info = drawLayers(nearS, L, 'side', P, by, { limbs: true });
  if (!qu) {
    const T = torsoPlan(L, 'down', P, by);
    const far = mk(); arms(far, L, 'down', P, T, true);
    B.blit(far.shifted(1, 0));
    B.blit(body); B.blit(head); B.blit(nearS.shifted(3, 0));
  } else {
    B.blit(nearS.shifted(3, 0)); B.blit(body); B.blit(head);
    const T = torsoPlan(L, 'up', P, by);
    const far = mk(); arms(far, L, 'up', P, T, true);
    B.blit(far.shifted(1, 0));
  }
  return info;
}

export function drawCharFrame(L, dir, anim, f, nf) {
  const P = charPose(L, anim, f, nf);
  let B = new Buf(32, 32);
  const R = L.R, by = P.dy;
  const q = dir === 'dq' || dir === 'uq';
  const side = dir === 'side' || q, up = dir === 'up' || dir === 'uq';
  // ground rune (cast)
  if (P.ground) groundRune(B, L, P.ground, f);
  let info;
  if (q) info = drawQuarter(B, L, dir === 'uq', P, by);
  else info = drawLayers(B, L, dir, P, by, { body: true, head: true, limbs: true });
  const { wx0, wy0, wAng, T } = info;
  if (P.trail) { const r = L.weapon === 'greatsword' ? 17 : L.weapon === 'spear' ? 19 : L.weapon === 'scythe' ? 20 : L.weapon === 'dagger' || L.weapon === 'claws' ? 8 : 13; trail(B, L, wx0 + (q ? 3 : 0), wy0, r, P.trail[0], P.trail[1]); }
  if (P.glow && (L.weapon === 'staff' || L.weapon === 'wand' || L.weapon === 'tome' || anim === 'cast')) {
    if (anim === 'cast') glow(B, L, CX + (side ? 3 : 0), Math.max(7, T.y0 - 11), P.glow, f);
    else { const [ox, oy] = orbPos(wx0 + (q ? 3 : 0), wy0, wAng, 20); glow(B, L, ox + 2, oy, P.glow * 0.7, f); }
  }
  if (L.cls === 'necromancer' && anim !== 'death') wisps(B, L, f);
  // sin aura sparkles (idle ambience)
  auraSparks(B, L, f, anim);
  // post transforms
  if (anim === 'death') {
    const ang = P.rot * 88 * D2R * (side ? -1 : 1);
    B = B.rotated(ang, side ? 21 : 10, 20).shifted(0, Math.round(P.rot * 4));
    if (P.rot > 0.99) B.flash(0.35, '#0c0818');
  } else if (anim === 'dodge') {
    if (side) {
      const a = P.tuck * Math.PI * 2;
      B = B.rotated(a, 16, 19, 0.9).shifted(Math.round((f - 1.5) * 2), 2);
    } else { // dive/slide: squash + stretch sideways with speed streaks
      const sy = [0.78, 0.6, 0.6, 0.85][f], sx = [1.05, 1.25, 1.25, 1.05][f], dx = [-2, 3, 4, 1][f] * (up ? -1 : 1);
      B = B.scaled(sx, sy, 16, GY, dx, 0);
      for (let i = 1; i <= 3; i++) B.px(16 - dx * 3 + i * -Math.sign(dx || 1) * 3, 24 + i, R.sin[1]);
    }
    if (f === 0 || f === 3) { B.px(10, 28, '#b0a898'); B.px(21, 28, '#b0a898'); B.px(8, 27, '#8a8478'); B.px(23, 27, '#8a8478'); B.px(15, 29, '#9a9488'); }
    else { for (let i = 0; i < 3; i++) { B.px(side ? 7 + i : 10 + i * 5, 24 + i, R.sin[1]); } }
  }
  if (P.flash) B.flash(P.flash);
  B.outline();
  return B;
}

function torsoPlan(L, dir, P, by) {
  const side = dir === 'side';
  const tw = side ? Math.max(6, Math.round(L.tw * 0.75)) : L.tw;
  const x0 = CX - Math.floor(tw / 2) + Math.round(P.lean * 0.5), y0 = GY - 15 + by + (L.robe ? 1 : 0);
  return { x0, y0, tw, mid: x0 + Math.floor(tw / 2) };
}

function quiver(B, L, dir, T) {
  const R = L.R;
  if (dir === 'up') { B.srect(T.x0 + T.tw - 5, T.y0 - 2, 3, 10, R.wood); for (let i = 0; i < 3; i++) { B.px(T.x0 + T.tw - 5 + i, T.y0 - 4 + (i % 2), i === 1 ? '#e04a4a' : '#e8e8e0'); B.px(T.x0 + T.tw - 5 + i, T.y0 - 3, R.metal[2]); } }
  else if (dir === 'side') { B.srect(T.x0 - 3, T.y0 - 1, 3, 9, R.wood); for (let i = 0; i < 3; i++) { B.px(T.x0 - 3 + i, T.y0 - 3 + (i % 2), i === 1 ? '#e04a4a' : '#e8e8e0'); B.px(T.x0 - 3 + i, T.y0 - 2, R.metal[2]); } }
  else { B.line(T.x0 + T.tw - 1, T.y0 - 3, T.x0 + T.tw + 1, T.y0 - 6, '#e8e8e0'); B.px(T.x0 + T.tw + 1, T.y0 - 6, '#e04a4a'); B.px(T.x0 + T.tw, T.y0 - 4, '#e04a4a'); }
}
function shield(B, L, dir, P, T) {
  const R = L.R;
  if (dir === 'side') { B.srect(T.mid - 1 + P.hB[0] - 2, T.y0 + 2, 4, 9, R.cloth); B.rect(T.mid + P.hB[0] - 1, T.y0 + 3, 1, 7, R.gold[2]); B.px(T.mid + P.hB[0] - 1, T.y0 + 6, R.sin[3]); }
  else {
    const sx = T.x0 - 5; // screen-left, offhand
    B.srect(sx, T.y0 + 1, 6, 9, R.cloth); B.rect(sx + 2, T.y0 + 2, 2, 7, R.gold[2]); B.rect(sx + 1, T.y0 + 4, 4, 2, R.gold[2]); B.px(sx + 2, T.y0 + 4, R.sin[3]); B.px(sx + 3, T.y0 + 5, R.sin[2]);
    B.rect(sx, T.y0 + 1, 6, 1, R.gold[2]); B.px(sx + 2, T.y0 + 10, R.cloth[0]); B.px(sx + 3, T.y0 + 10, R.cloth[0]);
  }
}
function wisps(B, L, f) {
  for (let i = 0; i < 2; i++) {
    const a = (f / 6 + i / 2) * Math.PI * 2, x = CX + Math.cos(a) * 11, y = 14 + Math.sin(a) * 4 - 1;
    B.px(x, y, L.R.sin[3]); B.px(x, y + 1, L.R.sin[1]); B.px(x, y - 1, '#ffffff');
  }
}
function auraSparks(B, L, f, anim) {
  if (anim === 'death' || anim === 'hit') return;
  for (let i = 0; i < 3; i++) {
    const hsh = hash2(i * 7 + f, i, 9);
    if (hsh < 0.45) continue;
    const x = 5 + Math.floor(hash2(i, f + 1, 3) * 3) + i * 9, y = 24 - ((f * 2 + i * 5) % 14);
    if (L.cls === 'necromancer' && false) continue;
    B.px(x, y, L.R.sin[3]);
  }
}
