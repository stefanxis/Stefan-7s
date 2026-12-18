// Bespoke boss sprites: every boss in data/monsters.js gets its own silhouette & identity features.
// drawBossSprite(def,S,dir,P,anim,f,nf,enrage) -> Buf | null (null => caller falls back to generic archetype).
import { Buf, hash2 } from './sprite-buf.js';
import { mix } from './palette.js';
import { mkRamp, rampOf, leafR, goldR, boneR, ball, cap, chain, box, poly, stroke, eye, halo, cracks, eachPx } from './sprite-boss-kit.js';
import { BOSS_DRAW_B } from './sprite-boss2.js';

const R_ = Math.round;
const TAU = Math.PI * 2;

// ------------------------------------------------------------------ 1. Verdant Warden: ancient treant
function warden(k) {
  const { B, cx, gy, R, side, up, br, P } = k;
  const W = side ? 0.7 : 1, sway = br * 1.5;
  const bark = R, tr = (x, y, i) => (x % 4 === 0 && hash2(x, y, 3) < 0.55 ? i - 1 : (hash2(x, y, 9) < 0.07 ? i + 1 : i));
  const ar = 0 | (P.raise * 26);
  // roots
  for (const s of [-1, 1]) {
    chain(B, [[cx + s * 10 * W, gy - 14, 7], [cx + s * 26 * W, gy - 8, 5], [cx + s * 38 * W, gy - 1, 2.5]], bark, { fn: tr });
    chain(B, [[cx + s * 4 * W, gy - 12, 6], [cx + s * 14 * W, gy - 4, 4], [cx + s * 22 * W, gy, 2]], bark, { fn: tr });
  }
  // back arm (side view hides one)
  const arm = (s, front) => {
    const sx = cx + s * 20 * W, sy = gy - 50;
    const ex = cx + s * 36 * W + sway * s, ey = gy - 38 - ar * 0.4, hx = cx + s * 38 * W, hy = gy - 16 - ar + (up ? 0 : P.lunge * 6);
    chain(B, [[sx, sy, 6], [ex, ey, 5], [hx, hy, 4]], bark, { fn: tr });
    for (let i = -2; i <= 2; i++) { cap(B, hx + i * 2.2, hy + 1, hx + i * 3.2 + s * 0, hy + 9 + (i === 0 ? 2 : 0), 1.8, 0.6, bark, { fn: tr }); }
    for (let i = 0; i < 3; i++) B.px(ex + s * 1, ey - 5 - i, leafR[3]);
    void front;
  };
  if (!side) arm(-1); else arm(-1);
  // trunk
  ball(B, cx, gy - 32, 22 * W, 29, bark, { fn: tr, dither: 0.1 });
  box(B, cx - 9 * W, gy - 18, 18 * W, 14, bark, { fn: tr });
  // bark plates / knots
  for (let i = 0; i < 6; i++) { const y = gy - 12 - i * 8; stroke(B, [[cx - 16 * W + (i % 2) * 6, y], [cx - 6 * W, y + 2], [cx + 8 * W, y + 1]], bark[0]); }
  // thorns
  for (const [tx, ty, d] of [[-20, -52, -1], [-22, -40, -1], [20, -48, 1], [22, -34, 1], [-18, -26, -1], [17, -24, 1]]) {
    const x = cx + tx * W, y = gy + ty;
    poly(B, [[x, y - 2], [x + d * 7, y - 1], [x, y + 3]], R, { base: 3 });
  }
  arm(1);
  // canopy
  const cy0 = gy - 66, sw = br * 1.2;
  for (const [dx, dy, r, c] of [[-24, 6, 10, 1], [24, 7, 10, 1], [-14, -4, 12, 2], [15, -3, 12, 2], [0, -8, 14, 3], [-30, 12, 7, 1], [30, 13, 7, 1]]) {
    const o = side ? dx * 0.7 : dx;
    ball(B, cx + o + sw * (dy < 0 ? 1 : 0.5), cy0 + dy, r * (side ? 0.9 : 1), r * 0.78, leafR, { bias: (c - 2) * 0.12, dither: 0.25 });
  }
  for (let i = 0; i < 10; i++) { const x = cx - 30 * W + hash2(i, 1, 4) * 60 * W, y = cy0 - 10 + hash2(i, 2, 4) * 26; if (B.get(R_(x), R_(y))) B.rect(x, y, 2, 1, leafR[5]); }
  // hanging vines
  for (const dx of [-22, -9, 11, 24]) chain(B, [[cx + dx * W, cy0 + 12, 1.6], [cx + dx * W + sway, cy0 + 22, 1.4], [cx + dx * W - sway, cy0 + 30 + (dx % 3), 1]], leafR);
  if (!up) {
    const fo = side ? 6 : 0;
    ball(B, cx + fo, gy - 42, 12 * W, 10, [bark[0], bark[0], bark[0], bark[1], bark[1], bark[1]]);
    const glow = br > 0 ? '#ffd040' : '#ffb020';
    eye(B, cx - 7 * W + fo, gy - 46, glow, 3, 2); if (!side) eye(B, cx + 5, gy - 46, glow, 3, 2);
    B.rect(cx - 6 * W + fo, gy - 38, 12 * W, 3 + R_(P.open * 4), '#1a0c06');
    for (let i = -2; i <= 2; i += 2) B.px(cx + i * 2 * W + fo, gy - 38, '#e8d8a8');
  } else {
    ball(B, cx + 4, gy - 36, 7, 10, [bark[0], bark[0], bark[1], bark[1], bark[2], bark[2]]);
    B.line(cx + 3, gy - 46, cx + 4, gy - 26, '#ffb020'); B.line(cx + 4, gy - 44, cx + 5, gy - 30, '#ffe080');
  }
  halo(B, cx, gy - 40, 40, '#2a1a0c', 0.15, 7);
}

// ------------------------------------------------------------------ 2. Kraken
function kraken(k) {
  const { B, cx, gy, R, side, up, ph, P } = k;
  const hy = gy - 54 + (P.raise > 0 ? -R_(P.raise * 3) : 0), W = side ? 0.7 : 1;
  const tent = (i, front) => {
    const n = 8, u = (i - 3.5) / 3.5;
    const sx = cx + u * 17 * W, sy = hy + 16;
    const ex = cx + u * (40 + (i % 2) * 4) * W, ey = gy - 2 - (i % 2) * 3;
    const pts = [];
    for (let s = 0; s <= 10; s++) {
      const t = s / 10;
      const bx = sx + (ex - sx) * Math.pow(t, 0.8) + Math.sin(t * 5 + ph * TAU + i * 1.1) * 4.5 * t * W;
      const by = sy + (ey - sy) * Math.pow(t, 0.7) - Math.sin(t * Math.PI) * (6 + (P.raise * 12)) + P.lunge * 5 * t;
      pts.push([bx, by, 6.2 - t * 5]);
    }
    chain(B, pts, R, { fn: (x, y, ii) => ii });
    for (let s = 2; s < 10; s += 2) { const q = pts[s]; B.px(q[0] + 1, q[1] + q[2] * 0.4, R[5]); B.px(q[0] - 1, q[1] + q[2] * 0.4 + 1, R[4]); }
    void n; void front;
  };
  for (const i of [0, 7, 1, 6, 2, 5, 3, 4]) tent(i);
  // fins
  for (const s of [-1, 1]) poly(B, [[cx + s * 20 * W, hy - 8], [cx + s * 40 * W, hy - 20 + R_(Math.sin(ph * TAU) * 2)], [cx + s * 34 * W, hy + 6]], R, { base: 3 });
  const spots = (x, y, i) => (hash2(x >> 1, y >> 1, 11) < 0.1 ? 5 : (hash2(x, y, 4) < 0.1 ? i - 1 : i));
  ball(B, cx, hy, 27 * W, 25, R, { fn: spots, dither: 0.15 });
  // luminous mantle ridges
  for (let i = -2; i <= 2; i++) stroke(B, [[cx + i * 7 * W, hy - 22], [cx + i * 9 * W, hy - 8], [cx + i * 6 * W, hy + 4]], R[4]);
  if (!up) {
    const fo = side ? 8 : 0;
    for (const s of side ? [1] : [-1, 1]) {
      const x = cx + s * 13 * W + fo, y = hy + 3;
      ball(B, x, y, 7, 7, [R[5], R[5], R[5], '#fff8c0', '#fff8c0', '#fff8c0'], {});
      ball(B, x + (side ? 2 : 0), y, 3.5, 5.5, ['#1a0a10', '#1a0a10', '#40101a', '#60202a', '#60202a', '#60202a']);
      B.px(x - 2, y - 3, '#ffffff');
    }
    if (side) { ball(B, cx - 4, hy + 4, 5, 5, R); }
    poly(B, [[cx - 5 * W + fo, hy + 14], [cx + 5 * W + fo, hy + 14], [cx + fo, hy + 22 + R_(P.open * 4)]], [R[0], R[0], '#3a1a20', '#3a1a20', '#3a1a20', '#3a1a20'], { base: 2 });
  } else {
    for (let i = 0; i < 6; i++) B.px(cx - 14 + i * 5 + (i % 2) * 2, hy - 12 + (i % 3) * 7, R[5]);
  }
}

// ------------------------------------------------------------------ 3. Matriarch (spider queen)
function matriarch(k) {
  const { B, cx, gy, R, side, up, br, ph, P } = k;
  const q = k.q, W = side ? 0.65 : q ? 0.85 : 1;
  const gl = '#ff5ad8', glD = '#a02090';
  const legR = [R[0], R[1], R[2], R[3], R[4], R[5]];
  const thy = up ? gy - 24 : gy - 32, aby = up ? gy - 42 : gy - 60 + R_(br);
  const legs = (back) => {
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
      if ((i < 2) !== back) continue;
      const m = (i - 1.5) / 1.5, wig = Math.sin(ph * TAU + i * 1.7 + (s > 0 ? 1.5 : 0)) * (k.walk ? 3 : 1);
      const Wl = q ? (s > 0 ? 1.08 : 0.66) : W;
      const kx = cx + s * (31 + i * 3) * Wl, ky = gy - 78 + i * 10 + (up ? 12 : 0);
      const fx = cx + s * (35 + i * 4 + (i === 0 ? 2 : 0)) * Wl, fy = gy - 1 - (i % 2) * 2 + wig * 0.4;
      chain(B, [[cx + s * 8 * Wl, thy - 3 + m * 3, 4], [kx, ky + wig, 2.8], [fx, fy, 1.2]], legR, { dither: 0.1 });
      B.px(kx, ky + wig - 1, R[5]);
      B.rect(fx - 1, fy, 3, 1, R[0]);
    }
  };
  legs(true);
  // abdomen
  ball(B, cx - (side ? 10 : q ? 6 : 0), aby, 25 * W + 2, 26, R, { dither: 0.18, fn: (x, y, i) => ((x + y) % 7 === 0 && hash2(x, y, 6) < 0.5 ? i - 1 : i) });
  const axx = cx - (side ? 10 : q ? 6 : 0);
  // hourglass mark + egg sacs
  const pul = 0.5 + 0.5 * Math.sin(ph * TAU);
  poly(B, [[axx - 7 * W, aby - 14], [axx + 7 * W, aby - 14], [axx + 2, aby - 2], [axx + 8 * W, aby + 12], [axx - 8 * W, aby + 12], [axx - 2, aby - 2]], [glD, glD, gl, '#ff9af0', '#ffd0fa', '#fff'], { base: pul > 0.5 ? 3 : 2 });
  for (let i = 0; i < 6; i++) { const a = i * 1.1 + 0.3, ex = axx + Math.cos(a) * 17 * W, ey = aby + 8 + Math.sin(a) * 12; if (!up || ey > aby) ball(B, ex, ey, 3, 3, [glD, glD, gl, '#ff9af0', '#ffd0fa', '#fff']); }
  // cephalothorax
  ball(B, cx + (side ? 8 : q ? 5 : 0), thy, 16 * W + 1, 13, R, { dither: 0.12 });
  if (!up) {
    const fo = side ? 9 : q ? 6 : 0, hx = cx + fo, hy = thy + 6;
    ball(B, hx, hy, 11 * W + 1, 8, R);
    for (const s of side ? [1] : [-1, 1]) cap(B, hx + s * 4 * W, hy + 4, hx + s * 3 * W, hy + 13 + R_(P.open * 4), 2.6, 0.6, [R[5], R[5], R[4], '#f0e6ff', '#fff', '#fff']);
    const eyes = [[-6, -3, 3], [6, -3, 3], [-3, -5, 2], [3, -5, 2], [-9, 0, 2], [9, 0, 2]];
    for (const [ex, ey, sz] of eyes) { if (side && ex < 0) continue; eye(B, hx + ex * (q && ex < 0 ? 0.7 : W), hy + ey, gl, sz, sz > 2 ? 2 : 1); }
    // crown spikes
    for (let i = -2; i <= 2; i++) poly(B, [[hx + i * 4 * W - 2, thy - 9], [hx + i * 4 * W, thy - 16 + Math.abs(i) * 2], [hx + i * 4 * W + 2, thy - 9]], goldR, { base: 3 });
  } else {
    for (let i = -2; i <= 2; i++) poly(B, [[cx + (q ? 5 : 0) + i * 4 - 2, thy - 8], [cx + i * 4, thy - 13 + Math.abs(i)], [cx + i * 4 + 2, thy - 8]], R, { base: 3 });
  }
  legs(false);
  halo(B, cx, gy - 40, 44, glD, 0.12, 5);
}

// ------------------------------------------------------------------ 4. Pharaoh (undead mummy king, nemes headdress)
function pharaoh(k) {
  const { B, gy, R, side, up, br, ph, P } = k;
  const q = !!k.q, cx = k.cx + (q ? 3 : 0); // q: native three-quarter (body turned toward the right, near arm bigger)
  const W = side ? 0.66 : q ? 0.8 : 1, fo = side ? 3 : q ? 3 : 0, hover = R_(br * 0.8);
  const wrap = mkRamp(['#3a2e44', '#6a5a74', '#a090a0', '#d0c4b4', '#ece0cc']);
  const blue = rampOf('#2a58c8');
  const face = rampOf('#c8a468');
  const y0 = gy - 1 - hover;
  const hy = y0 - 54;
  const lift = R_(P.raise * 9);
  const bandage = (x, y, i) => { const m = (y + ((x * 3) >> 3)) % 4; return m === 0 ? i - 2 : (m === 1 ? i - 1 : (hash2(x, y, 3) < 0.05 ? i + 1 : i)); };
  const sunR = ['#2a0c08', '#5a1a10', '#a03418', '#d8581c', '#f08a2c', '#ffd070'];
  // sun disc behind the head (Sunless: a dark ringed eclipse): full circle with a ray crown so it never reads as an arch
  if (!side) {
    const sx0 = cx + (q ? 1 : 0), sy0 = hy - 8, rot = ph * 0.35;
    for (let i = 0; i < 18; i++) {
      const a = i / 18 * TAU + rot, L = i % 2 ? 4 : 8, a0 = 0.11;
      poly(B, [[sx0 + Math.cos(a - a0) * 12 * W, sy0 + Math.sin(a - a0) * 12], [sx0 + Math.cos(a) * (12 + L) * W, sy0 + Math.sin(a) * (12 + L)], [sx0 + Math.cos(a + a0) * 12 * W, sy0 + Math.sin(a + a0) * 12]], i % 2 ? sunR : goldR, { base: i % 2 ? 3 : 2 });
    }
    ball(B, sx0, sy0, 13 * W + 0.5, 13, sunR, { bias: -0.1, dither: 0.1 });
    ball(B, sx0 + 1, sy0 + 2, 8 * W, 8, ['#2a0806', '#2a0806', '#2a0806', '#3a0c08', '#3a0c08', '#3a0c08']);
    for (let a = 0; a < 36; a++) { const an = a / 36 * TAU; B.px(sx0 + Math.cos(an) * 11.2 * W, sy0 + Math.sin(an) * 11.2, goldR[(a + (ph > 0.5 ? 1 : 0)) % 2 ? 4 : 3]); }
  }
  // sand swirl
  for (let i = 0; i < 22; i++) { const a = i * 0.9 + ph * TAU, x = cx + Math.cos(a) * (22 + (i % 3) * 5) * W, y = gy + Math.sin(a) * 2; B.px(x, y, i % 2 ? '#e8c880' : '#a88848'); }
  // loose trailing wrappings
  for (const s of [-1, 1]) chain(B, [[cx + s * 13 * W, y0 - 30, 1.6], [cx + s * (18 + br) * W, y0 - 19, 1.4], [cx + s * (16 - br) * W, y0 - 8, 1]], wrap);
  // wrapped legs + feet
  for (const s of side ? [1] : [-1, 1]) {
    cap(B, cx + s * 7 * W, y0 - 26, cx + s * 8 * W, y0 - 3, 5.4, 4.4, wrap, { fn: bandage });
    ball(B, cx + s * 8 * W + (side ? 3 : 0), y0 - 1.5, 6, 2.6, wrap);
  }
  if (side) cap(B, cx - 4, y0 - 26, cx - 5, y0 - 3, 5, 4, wrap, { fn: bandage });
  // pleated kilt, wide
  poly(B, [[cx - 12 * W, y0 - 31], [cx + 12 * W, y0 - 31], [cx + 18 * W, y0 - 13], [cx - 18 * W, y0 - 13]], wrap, { base: 3, fn: (x, y, i) => ((x >> 1) % 3 === 0 ? i - 1 : i) });
  B.rect(cx - 18 * W, y0 - 14, 36 * W, 2, goldR[2]);
  for (let i = -4; i <= 4; i++) B.px(cx + i * 4 * W, y0 - 12, goldR[3]);
  // torso (bandaged), broad shoulders
  poly(B, [[cx - 17 * W, y0 - 48], [cx + 17 * W, y0 - 48], [cx + 11 * W, y0 - 30], [cx - 11 * W, y0 - 30]], wrap, { base: 2, fn: bandage });
  if (!up) {
    poly(B, [[cx - 3, y0 - 31], [cx + 3, y0 - 31], [cx + 2, y0 - 16], [cx - 2, y0 - 16]], goldR, { base: 3 });
    B.rect(cx - 1, y0 - 24, 2, 2, blue[4]);
  }
  box(B, cx - 12 * W, y0 - 33, 24 * W, 3, goldR, { base: 2 });
  if (!up) B.rect(cx - 2, y0 - 33, 4, 3, blue[3]);
  // arms + regalia
  const hands = side ? [1] : [-1, 1];
  const hxs = (s) => cx + s * 25 * W * (q ? (s > 0 ? 1.08 : 0.8) : 1), hyy = y0 - 31 - R_(lift * 0.6);
  for (const s of hands) {
    // staff (crook on screen-left, flail on screen-right) behind the hand
    const sx = hxs(s), top = y0 - 64 - R_(lift * 0.5);
    stroke(B, [[sx, y0 - 2], [sx, top]], goldR[2], 2);
    for (let t = 0; t < 8; t++) B.px(sx, y0 - 8 - t * 7, t % 2 ? blue[3] : goldR[4]);
    if (s < 0) {
      cap(B, sx, top, sx - 5 * W, top - 6, 1.4, 1.3, goldR); cap(B, sx - 5 * W, top - 6, sx - 9 * W, top - 3, 1.3, 1.2, goldR);
      B.px(sx - 9 * W, top - 2, goldR[5]);
    } else {
      cap(B, sx, top, sx, top - 4, 1.4, 1.3, goldR);
      for (let i = 0; i < 3; i++) { const ex = sx + (3 + i * 3) * W, ey = top - 4 + (i === 1 ? 2 : 0); B.line(sx, top - 3, ex, ey, goldR[1]); ball(B, ex, ey + 1, 1.8, 1.8, goldR); }
    }
    // arm
    chain(B, [[cx + s * 16 * W, y0 - 46, 4.4], [cx + s * 22 * W, y0 - 40 - lift * 0.5, 3.8], [hxs(s), hyy, 3.4]], wrap, { fn: bandage });
    ball(B, hxs(s), hyy, 3.2, 3.2, wrap);
    B.rect(hxs(s) - 3, hyy - 3, 6, 1, goldR[3]);
    // pauldron
    if (!up) { ball(B, cx + s * 18 * W, y0 - 47, 6, 4.6, goldR, { fn: (x, y, i) => (x % 3 === 0 ? i - 1 : i) }); B.px(cx + s * 18 * W, y0 - 47, blue[4]); }
  }
  if (up) {
    for (let i = 0; i < 6; i++) B.rect(cx - 12 * W + (i % 2) * 2, y0 - 46 + i * 3, 22 * W, 1, wrap[1]);
    ball(B, cx, y0 - 44, 14 * W, 3, goldR);
  }
  if (!up) {
    // usekh collar, broad
    ball(B, cx, y0 - 45, 17 * W, 6.5, goldR, { fn: (x, y, i) => (((x >> 1) + (y >> 1)) % 2 ? i : i - 1) });
    for (let i = -4; i <= 4; i++) B.rect(cx + i * 3.6 * W - 1, y0 - 44 + Math.abs(i) * 0.7 - (4 - Math.abs(i)) * 0.3, 2, 2, i % 2 ? blue[3] : blue[4]);
    B.rect(cx - 12 * W, y0 - 41, 24 * W, 1, goldR[1]);
  }
  // nemes headdress (tall, striped blue/gold), own buffer so stripes stay inside it
  const N = new Buf(B.w, B.h);
  const back = side ? 8 : 0;
  poly(N, [[cx - 8 * W - back, hy - 14], [cx + 8 * W, hy - 14], [cx + 13 * W, hy - 7], [cx + 14 * W, hy + 8], [cx - 14 * W - back, hy + 8], [cx - 13 * W - back, hy - 7]], blue, { base: 2 });
  for (const s of side ? [-1] : [-1, 1]) {
    const b2 = side ? back : 0;
    poly(N, [[cx + s * 14.5 * W - b2, hy + 2], [cx + s * 8 * W - b2, hy + 4], [cx + s * 9 * W - b2, y0 - 44], [cx + s * 20 * W - b2, y0 - 41]], blue, { base: 2 });
  }
  if (up) poly(N, [[cx - 6, hy + 6], [cx + 6, hy + 6], [cx + 5, y0 - 30], [cx - 5, y0 - 30]], blue, { base: 2 });
  for (let y = 0; y < N.h; y++) for (let x = 0; x < N.w; x++) { if (N.get(x, y) && y % 3 === 0) N.px(x, y, goldR[(x + y) % 2 ? 3 : 2]); }
  B.blit(N);
  // face / back of head
  if (!up) {
    ball(B, cx + fo, hy, 7 * W + 0.6, 8.6, face);
    const eg = br > 0 ? '#80ffe0' : '#40e0c0', nx = cx + fo + (q ? 2 : 0), kohl = '#0a0810';
    // cheek / jaw shading on the far side, cheekbone light on the near side
    for (let y = hy - 1; y <= hy + 7; y++) { B.px(cx + fo - Math.round(6 * W) - (y > hy + 4 ? -1 : 0), y, face[0]); B.px(cx + fo - Math.round(5 * W), y, face[1]); }
    B.px(cx + fo + Math.round(4 * W), hy + 1, face[4]); B.px(cx + fo + Math.round(3 * W), hy + 2, face[3]);
    for (const s of side ? [1] : [-1, 1]) {
      const ew = q ? (s > 0 ? 1 : -1) : 0, ex = cx + s * 3.4 * W + fo - 1 + (q && s > 0 ? 1 : 0);
      // almond kohl-lined eye with extended wing, brow above
      B.rect(ex - 1 - (s < 0 ? 1 : 0), hy - 3, 5 + ew, 3, kohl); B.rect(ex, hy - 3, 3 + (q && s < 0 ? -1 : 0), 2, eg); B.px(ex + 1, hy - 3, '#ffffff');
      B.px(ex + (s > 0 ? 4 + ew : -2), hy - 2, kohl); B.px(ex + (s > 0 ? 5 + ew : -3), hy - 3, kohl);
      B.rect(ex - 1, hy - 5, 5, 1, goldR[1]); B.px(ex + (s > 0 ? 4 : -1), hy - 4, goldR[1]);
    }
    // nose: lit bridge, shadowed side, nostril
    B.rect(nx - 1, hy - 1, 1, 4, face[4]); B.rect(nx, hy - 1, 1, 4, face[3]); B.rect(nx + 1, hy + 1, 1, 3, face[1]); B.rect(nx - 1, hy + 3, 3, 1, face[0]);
    // stern mouth with lip highlight, and chin shadow
    B.rect(nx - 3, hy + 5, 6, 1, face[0]); B.rect(nx - 2, hy + 6, 4, 1, '#a0584a'); B.px(nx - 2, hy + 6, '#c07868'); B.rect(nx - 2, hy + 7, 5, 1, face[1]);
    B.rect(cx - 7 * W + fo, hy - 8, 14 * W, 2, goldR[3]); B.rect(cx - 7 * W + fo, hy - 8, 14 * W, 1, goldR[4]);
    const sw = R_(Math.sin(ph * TAU) * 1);
    // uraeus: rearing cobra with flared hood and ruby eye
    cap(B, nx, hy - 8, nx + sw, hy - 13, 2.4, 1.8, goldR);
    ball(B, nx + sw, hy - 16, 3.6, 3.4, goldR); B.px(nx + sw - 1, hy - 16, '#1a0a00'); B.px(nx + sw + 1, hy - 16, '#ff2828'); B.rect(nx + sw - 1, hy - 14, 3, 1, '#ff4040');
    B.px(nx + sw, hy - 19, goldR[5]);
    poly(B, [[cx - 2 + fo, hy + 7], [cx + 2 + fo, hy + 7], [cx + 2 + fo, hy + 12], [cx + 3 + fo, hy + 15], [cx - 3 + fo, hy + 15], [cx - 2 + fo, hy + 12]], blue, { base: 2 });
    B.rect(cx - 2 + fo, hy + 10, 5, 1, goldR[3]); B.rect(cx - 2 + fo, hy + 13, 5, 1, goldR[3]);
  } else {
    B.line(cx, hy - 13, cx, hy + 6, goldR[3]);
    // back: braided nemes queue with gold bands, a big gold ankh plate between the shoulder blades and beaded belt knot
    for (let j = 0; j < 7; j++) { const y = hy + 8 + j * 3; ball(B, cx + (j % 2 ? 1 : -1) * 0.5, y, 3.2, 2.2, blue); if (j % 2 === 0) B.rect(cx - 3, y + 1, 6, 1, goldR[4]); }
    const ay = y0 - 38; B.rect(cx - 1, ay, 3, 10, goldR[3]); B.rect(cx - 4, ay + 3, 9, 2, goldR[3]); ball(B, cx + 0.5, ay - 2, 3, 3.4, goldR); ball(B, cx + 0.5, ay - 2, 1.2, 1.6, wrap);
    B.px(cx, ay + 4, blue[5]); B.px(cx, ay + 8, blue[5]);
    for (const s of [-1, 1]) for (let j = 0; j < 4; j++) B.px(cx + s * (7 + j * 2) * W, y0 - 33 + (j % 2), goldR[4]);
  }
  cracks(B, cx, y0 - 30, 3, 8, 31, '#3a2e44', null, [26, 28]);
}


// ------------------------------------------------------------------ 5. Hydra (many necks)
function hydra(k) {
  const { B, cx, gy, R, side, up, ph, P } = k;
  const q = k.q, W = side ? 0.65 : q ? 0.86 : 1, belly = mkRamp(['#3a4a10', '#7a8a28', '#b8c050', '#e0e090', '#f6f6c0']);
  const acid = '#c8ff40';
  // tail
  chain(B, [[cx - 24 * W, gy - 14, 8], [cx - 36 * W, gy - 8 + R_(Math.sin(ph * TAU) * 2), 5], [cx - 42 * W, gy - 18, 2]], R);
  // legs
  for (const s of [-1, 1]) { ball(B, cx + s * 22 * W, gy - 8, 9, 8, R); for (let i = -1; i <= 1; i++) B.rect(cx + s * 22 * W + i * 3, gy - 2, 2, 3, belly[4]); }
  ball(B, cx - (q ? 3 : 0), gy - 21, 33 * W, 17, R, { dither: 0.12, fn: (x, y, i) => ((x + y * 2) % 9 === 0 ? i + 1 : i) });
  if (!up) ball(B, cx + (q ? 2 : 0), gy - 14, 22 * W, 8, belly);
  else for (let i = -3; i <= 3; i++) poly(B, [[cx + i * 6 * W - 2, gy - 34], [cx + i * 6 * W, gy - 42], [cx + i * 6 * W + 2, gy - 34]], R, { base: 3 });
  const heads = [[-38, 48, 8.5], [-20, 64, 9.5], [0, 74, 12], [20, 63, 9.5], [38, 47, 8.5]];
  const order = [0, 4, 1, 3, 2];
  for (const i of order) {
    const [dx, hh, hr] = heads[i];
    const sw = Math.sin(ph * TAU + i * 1.3) * 3.2;
    const bx = cx + dx * 0.55 * W, by = gy - 28;
    let hx = cx + dx * 0.9 * W * (side ? 0.9 : 1) + sw + (side ? 12 + i * 2 : q ? 7 + i : 0), hy = gy - hh + R_(Math.cos(ph * TAU + i) * 1.5) + R_(P.lunge * 10 * (i === 2 ? 1 : 0.6));
    const mx = (bx + hx) / 2 + (i - 2) * 7 * W, my = (by + hy) / 2 + 8;
    chain(B, [[bx, by, hr * 0.55 + 3], [mx, my, hr * 0.4 + 1.5], [hx, hy + 4, hr * 0.42 + 1]], R, { dither: 0.1 });
    for (let s = 1; s < 4; s++) B.px(R_(bx + (hx - bx) * s / 4 - 1), R_(by + (hy - by) * s / 4), R[5]);
    // head
    if (!up) {
      const op = R_(P.open * hr * 0.5) + 1;
      ball(B, hx, hy, hr, hr * 0.78, R);
      ball(B, hx + (side ? hr * 0.7 : q ? hr * 0.38 : 0), hy + hr * 0.55, hr * 0.62, hr * 0.42, R, { bias: -0.05 });
      cap(B, hx - hr * 0.4, hy + hr * 0.7, hx + hr * 0.4, hy + hr * 0.7 + op * 0.4, 1.6, 1.6, [belly[1], belly[1], belly[2], belly[3], belly[3], belly[3]]);
      B.rect(hx - hr * 0.35, hy + hr * 0.62, hr * 0.7, op, '#2a0a0a');
      for (const s of [-1, 1]) { B.px(hx + s * hr * 0.3, hy + hr * 0.62, '#fff'); B.px(hx + s * hr * 0.3, hy + hr * 0.62 + op, '#fff'); }
      for (const s of side ? [1] : [-1, 1]) { eye(B, hx + s * hr * (q && s < 0 ? 0.3 : 0.42) + (side ? hr * 0.3 : q ? hr * 0.28 : 0) - 1, hy - hr * 0.2, '#ffe030', 2, 1); }
      for (const s of [-1, 1]) poly(B, [[hx + s * hr * 0.6, hy - hr * 0.5], [hx + s * hr * 1.3, hy - hr * 1.3], [hx + s * hr * 0.9, hy - hr * 0.2]], [belly[1], belly[2], belly[3], belly[3], belly[4], belly[4]], { base: 3 });
      if (hash2(i, 5, 2) > 0.35) B.px(hx + 1, hy + hr * 0.62 + op + 2 + ((k.f * 2 + i) % 3), acid);
    } else {
      ball(B, hx, hy, hr, hr * 0.8, R);
      for (let j = -1; j <= 1; j++) poly(B, [[hx + j * 3 - 1, hy - hr * 0.5], [hx + j * 3, hy - hr * 1.15], [hx + j * 3 + 1, hy - hr * 0.5]], R, { base: 3 });
      for (const s of [-1, 1]) poly(B, [[hx + s * hr * 0.8, hy - 2], [hx + s * hr * 1.5, hy + 3], [hx + s * hr * 0.8, hy + 5]], R, { base: 1 });
    }
  }
}

// ------------------------------------------------------------------ 6. Frost Colossus
function frost(k) {
  const { B, cx, gy, R, side, up, br, ph, P } = k;
  const W = side ? 0.68 : 1, ice = mkRamp(['#1a4a66', '#3a86b0', '#7ac8e8', '#c0f0ff', '#f0ffff']);
  const rim = (x, y, i) => (hash2(x >> 1, y >> 1, 5) < 0.08 ? i + 1 : (((x * 3 + y * 5) % 17) === 0 ? i - 1 : i));
  // legs
  for (const s of [-1, 1]) { box(B, cx + s * 13 * W - 8, gy - 28, 16, 28, R, { fn: rim }); box(B, cx + s * 13 * W - 10, gy - 6, 20, 6, R, { base: 1 }); }
  const lift = R_(P.raise * 10);
  // arms behind torso
  const arm = (s) => {
    const sx = cx + s * 26 * W, sy = gy - 66;
    const fx = cx + s * 36 * W, fy = gy - 18 - lift * 1.8 + R_(P.lunge * 6) + (s > 0 ? R_(br) : -R_(br));
    chain(B, [[sx, sy, 10], [cx + s * 34 * W, gy - 42 - lift, 8], [fx, fy - 6, 7]], R, { fn: rim });
    ball(B, fx, fy, 10, 9, R, { fn: rim });
    for (let i = -1; i <= 1; i++) poly(B, [[fx + i * 5 - 2, fy + 5], [fx + i * 5, fy + 13], [fx + i * 5 + 2, fy + 5]], ice, { base: 3 });
  };
  arm(-1);
  // torso
  poly(B, [[cx - 26 * W, gy - 72], [cx + 26 * W, gy - 72], [cx + 22 * W, gy - 30], [cx - 22 * W, gy - 30]], R, { base: 2, fn: rim });
  ball(B, cx, gy - 52, 24 * W, 22, R, { fn: rim });
  box(B, cx - 20 * W, gy - 36, 40 * W, 10, R, { base: 1, fn: rim });
  arm(1);
  // shoulder crystals
  for (const [dx, h, w] of [[-25, 16, 6], [-18, 24, 5], [25, 18, 6], [18, 13, 5]]) {
    const x = cx + dx * W, y = gy - 70;
    poly(B, [[x - w, y + 3], [x - 1, y - h], [x + w * 0.4, y - h * 0.6], [x + w, y + 3]], ice, { base: 3 });
  }
  if (!up) {
    // core
    const pul = 0.5 + 0.5 * Math.sin(ph * TAU);
    halo(B, cx, gy - 50, 14, '#40a0e0', 0.2, 3);
    ball(B, cx, gy - 50, 8, 8, [ice[2], ice[3], ice[4], '#e0ffff', '#ffffff', '#ffffff'], { bias: pul * 0.3 });
    stroke(B, [[cx - 12, gy - 60], [cx - 6, gy - 54]], '#e0ffff'); stroke(B, [[cx + 12, gy - 44], [cx + 6, gy - 48]], '#e0ffff');
    // head
    const fo = side ? 5 : 0;
    ball(B, cx + fo, gy - 74, 10 * W, 9, R, { fn: rim });
    for (let i = -2; i <= 2; i++) poly(B, [[cx + fo + i * 4 - 2, gy - 82], [cx + fo + i * 4, gy - 86 + Math.abs(i) * 2.5], [cx + fo + i * 4 + 2, gy - 82]], ice, { base: 3 });
    eye(B, cx - 6 * W + fo, gy - 78, '#80f0ff', 3, 2); if (!side) eye(B, cx + 3, gy - 78, '#80f0ff', 3, 2);
    for (let i = -2; i <= 2; i++) poly(B, [[cx + i * 3 + fo - 1, gy - 69], [cx + i * 3 + fo, gy - 62 - (i % 2 ? 0 : 3)], [cx + i * 3 + fo + 1, gy - 69]], ice, { base: 4 });
    // breath mist
    for (let i = 0; i < 4; i++) B.px(cx + fo + 6 + i * 2 + (k.f % 2), gy - 66 - ((k.f + i) % 3) - i, '#d8f8ff');
  } else {
    for (const [dx, h] of [[-12, 20], [0, 28], [12, 22], [-6, 14], [7, 12]]) poly(B, [[cx + dx - 5, gy - 48], [cx + dx, gy - 48 - h - 24], [cx + dx + 5, gy - 48]], ice, { base: 3 });
    ball(B, cx, gy - 76, 9, 8, R);
    cracks(B, cx, gy - 50, 5, 14, 77, '#a0f0ff', '#ffffff', [30, 30]);
  }
  cracks(B, cx, gy - 40, 4, 10, 31, ice[0], null, [38, 34]);
}

// ------------------------------------------------------------------ 7. Mad Archmage (floating, orbiting tomes; fills the 64px frame)
function archmage(k) {
  const { B, gy, R, side, up, br, ph, P } = k;
  const q = k.q, cx = k.cx + (q ? 2 : 0);
  const W = side ? 0.7 : q ? 0.88 : 1, hv = 2 + R_(br * 1.2), by = gy - hv;
  const skin = rampOf('#e0b890'), white = rampOf('#e8e4f0'), cyan = '#60f0ff';
  const wood = rampOf('#7a4a20');
  const glow = [cyan, cyan, '#b0fcff', '#e0ffff', '#fff', '#fff'];
  // arcane backdrop: vertical rune ring behind the torso plus ground circle
  halo(B, cx, gy - 30, 34, '#5a2ab0', 0.4, 5);
  for (let i = 0; i < 56; i++) { const a = i / 56 * TAU + ph * 0.6, x = cx + Math.cos(a) * 28 * W, y = gy - 30 + Math.sin(a) * 28; if (i % 2 === 0) B.px(x, y, i % 8 === 0 ? '#ffffff' : i % 4 === 0 ? cyan : '#8a50e0'); }
  for (let i = 0; i < 30; i++) { const a = i / 30 * TAU + ph * 0.5, x = cx + Math.cos(a) * 27, y = gy + Math.sin(a) * 4; B.px(x, y, i % 3 ? R[3] : cyan); }
  const tome = (i) => {
    const a = ph * TAU + i * TAU / 3, x = cx + Math.cos(a) * 26 * (q ? 0.9 : 1), y = gy - 32 + Math.sin(a) * 8 - hv * 0.3;
    return { x, y, front: Math.sin(a) > 0, a, i };
  };
  const drawTome = (t) => {
    const x = R_(t.x), y = R_(t.y);
    halo(B, x, y, 8, cyan, 0.35, 3);
    // open spellbook: purple leather cover with gold corners, two cream pages with ink lines, a fluttering page and a rune hovering above
    const fl = k.f % 2;
    B.rect(x - 7, y - 4, 15, 10, '#120620'); B.rect(x - 6, y - 3, 13, 8, '#6a2ab0'); B.rect(x - 6, y + 4, 13, 1, '#3a1070');
    for (const cxm of [-6, 6]) { B.rect(x + cxm, y - 3, 1, 1, '#ffd23a'); B.rect(x + cxm, y + 4, 1, 1, '#ffd23a'); }
    poly(B, [[x - 5, y - 3 - fl], [x - 1, y - 2], [x - 1, y + 4], [x - 5, y + 3]], '#fff8e0'); poly(B, [[x + 1, y - 2], [x + 5, y - 3 - (1 - fl)], [x + 5, y + 3], [x + 1, y + 4]], '#e8e0c8');
    for (let r = 0; r < 3; r++) { B.rect(x - 4, y - 1 + r * 2 - fl * (r === 0 ? 1 : 0), 3, 1, '#7a5a8a'); B.rect(x + 2, y - 1 + r * 2, 3, 1, '#8a6a90'); }
    B.rect(x - 1, y - 3, 2, 8, '#2a1408'); B.px(x, y + 1, '#ffd23a');
    B.px(x - 3, y - 2, cyan); B.px(x + 3, y, cyan);
    const gl = [[0, 0], [1, 0], [1, -1], [0, -2], [-1, -1]][(k.f + t.i) % 5];
    B.px(x + gl[0] * 1, y - 7 - (k.f % 2) + gl[1], cyan); B.px(x - 1, y - 8 - (k.f % 2), '#ffffff'); B.px(x + 1, y - 8 - (k.f % 2), cyan); B.px(x, y - 9 - (k.f % 2), '#ffffff');
  };
  const T = [0, 1, 2].map(tome);
  for (const t of T) if (!t.front) drawTome(t);
  // flowing robe (wide, ragged hem)
  poly(B, [[cx - 13 * W, by - 28], [cx + 13 * W, by - 28], [cx + 20 * W, by - 12], [cx + 24 * W, by - 1 + R_(br)], [cx + 12 * W, by - 4], [cx + 4, by + 1], [cx - 4, by - 4], [cx - 12 * W, by + 1], [cx - 24 * W, by - 2 - R_(br)], [cx - 20 * W, by - 13]], R, { base: 2, fn: (x, y, i) => (((x - cx + 40) >> 1) % 3 === 0 ? i - 1 : i) });
  stroke(B, [[cx - 20 * W, by - 12], [cx - 24 * W, by - 2]], goldR[3]); stroke(B, [[cx + 20 * W, by - 12], [cx + 24 * W, by - 1]], goldR[3]);
  if (!up) {
    B.rect(cx - 1 + (q ? 2 : 0), by - 27, 3, 26, goldR[2]);
    box(B, cx - 13 * W, by - 16, 26 * W, 3, goldR, { base: 2 });
    ball(B, cx + (q ? 2 : 0), by - 14, 2.2, 2.2, glow);
    for (const dy of [-23, -20, -9, -6]) B.px(cx - 4 * (dy % 2 ? 1 : -1), by + dy, cyan);
    B.px(cx, by - 20, cyan); B.px(cx, by - 8, cyan);
  } else {
    stroke(B, [[cx - 5, by - 21], [cx, by - 29], [cx + 5, by - 21], [cx - 5, by - 21]], cyan);
    for (let i = 0; i < 5; i++) B.px(cx - 4 + i * 2, by - 15 + (i % 2) * 3, cyan);
  }
  // shoulders / mantle with gold trim
  ball(B, cx, by - 28, 15 * W, 5, R, { bias: 0.1 });
  stroke(B, [[cx - 14 * W, by - 28], [cx + 14 * W, by - 28]], goldR[3]);
  for (const s of side ? [1] : [-1, 1]) ball(B, cx + s * 13 * W, by - 29, 3.2, 3.2, goldR);
  // arms: wide trumpet sleeves, hands with orbs / staff
  const r = P.raise;
  for (const s of side ? [1] : [-1, 1]) {
    const sx = cx + s * 12 * W, sy = by - 28;
    const hx = cx + s * 22 * W + (side ? 4 : q ? 2 : 0), hy = by - 22 - r * 12 + (s > 0 ? R_(br) : -R_(br)) + P.lunge * 3;
    cap(B, sx, sy, hx, hy, 5.4, 5.6, R, { fn: (x, y, i) => (((x + y) % 5 === 0) ? i - 1 : i) });
    cap(B, (sx + hx) / 2 + s, (sy + hy) / 2 + 1, hx, hy, 5.6, 4.6, R);
    ball(B, hx, hy + 1, 3.6, 3.2, goldR); B.rect(hx - 3, hy - 1, 7, 1, goldR[3]);
    ball(B, hx, hy + 3.5, 2.9, 2.9, skin);
    if (s > 0) {
      // staff held in the right hand, crescent crown with a big glowing gem
      const stx = hx + (side ? 2 : 1);
      B.line(stx, by + 1, stx, by - 54, wood[2], 2); B.line(stx, by + 1, stx, by - 54, wood[3], 1);
      stroke(B, [[stx - 4, by - 60], [stx - 5, by - 55], [stx - 3, by - 52], [stx + 1, by - 51]], goldR[3], 2); stroke(B, [[stx + 5, by - 60], [stx + 6, by - 55], [stx + 4, by - 52]], goldR[3], 2);
      halo(B, stx + 0.5, by - 57, 11, cyan, 0.45, 5);
      ball(B, stx + 0.5, by - 57, 4.2, 4.2, glow);
    } else if (!up) {
      const o = 3 + P.orbs * 2;
      halo(B, hx, hy - 8, 8 + P.orbs * 3, cyan, 0.4, 2);
      ball(B, hx, hy - 8, o, o, glow);
    }
  }
  // head
  const hy = by - 36, fo = side ? 3 : q ? 2 : 0;
  ball(B, cx + fo, hy, 7.8 * W + 0.8, 8, up ? white : skin);
  if (!up) {
    // wild beard + hair tufts
    for (let i = 0; i < 7; i++) cap(B, cx + fo + (i - 3) * 2.8 * W, hy + 5, cx + fo + (i - 3) * 4 * W + R_(br), hy + 14 + (i % 2) * 4 - (Math.abs(i - 3) > 1 ? 3 : 0), 2.4, 0.8, white);
    for (const s of side ? [-1] : [-1, 1]) cap(B, cx + fo + s * 7 * W, hy - 2, cx + fo + s * 11 * W, hy + 3 + R_(br), 2.3, 0.9, white);
    eye(B, cx - 5 * W + fo, hy - 1, cyan, 3, 2); if (!side) eye(B, cx + 2 + (q ? 1 : 0), hy - 1, cyan, 3, q ? 2 : 3);
    B.rect(cx - 1 + fo, hy + 3, 4, 1 + R_(P.open * 2), '#3a1010');
    stroke(B, [[cx - 6 * W + fo, hy - 4], [cx - 2 * W + fo, hy - 3]], white[1]); if (!side) stroke(B, [[cx + 2 + fo, hy - 3], [cx + 6 + fo, hy - 5]], white[1]);
  } else { ball(B, cx, hy + 2, 8, 7, white); for (let i = 0; i < 5; i++) cap(B, cx + (i - 2) * 3.6, hy + 4, cx + (i - 2) * 4.2, hy + 14 + (i % 2) * 3, 2.4, 0.8, white); }
  // hat: tall bent cone, wide brim, gold band, star
  const tx = cx + 9 + R_(br);
  poly(B, [[cx - 12 * W, hy - 4], [cx + 12 * W, hy - 4], [cx + 6 * W, hy - 13], [tx + 3, hy - 22], [tx - 4, hy - 21], [cx - 4, hy - 14]], R, { base: 2 });
  poly(B, [[tx - 4, hy - 21], [tx + 3, hy - 22], [tx + 9, hy - 19], [tx + 5, hy - 17]], R, { base: 1 });
  ball(B, cx, hy - 4, 17 * W, 4, R, { bias: 0.1 });
  stroke(B, [[cx - 16 * W, hy - 4], [cx + 16 * W, hy - 4]], goldR[1]);
  B.rect(cx - 10 * W, hy - 8, 20 * W, 2, goldR[2]);
  B.px(tx + 7, hy - 20, '#fff'); B.px(tx + 6, hy - 21, cyan);
  for (const [dx, dy] of [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]]) B.px(cx - 2 + dx, hy - 11 + dy, goldR[4]);
  for (const t of T) if (t.front) drawTome(t);
}

// ------------------------------------------------------------------ 8. Bone King (throne remnants)
function boneKing(k) {
  const { B, cx, gy, R, side, up, br, ph, P } = k;
  const W = side ? 0.7 : 1, bone = boneR(R), soul = ['#2a0a4a', '#7a30c0', '#b060ff', '#d8a0ff', '#f0d8ff', '#ffffff'];
  const iron = mkRamp(['#12081e', '#2a1840', '#46306a', '#6a4a96', '#8a68b8']);
  const thronePoly = (front) => {
    poly(B, [[cx - 24 * W, gy - 6], [cx - 20 * W, gy - 60], [cx - 12 * W, gy - 84], [cx - 5 * W, gy - 72], [cx, gy - 90], [cx + 5 * W, gy - 72], [cx + 12 * W, gy - 84], [cx + 20 * W, gy - 60], [cx + 24 * W, gy - 6]], iron, { base: 2, fn: (x, y, i) => (hash2(x >> 1, y >> 1, 3) < 0.1 ? i - 1 : i) });
    for (const dx of [-20, 0, 20]) { ball(B, cx + dx * W, gy - 52 - (dx === 0 ? 30 : 12), 3.6, 4, bone); B.rect(cx + dx * W - 2, gy - 53 - (dx === 0 ? 30 : 12), 2, 2, '#10061a'); B.rect(cx + dx * W + 1, gy - 53 - (dx === 0 ? 30 : 12), 1, 2, '#10061a'); }
    cracks(B, cx, gy - 40, 4, 12, 55, iron[0], soul[2], [30, 40]);
    if (front) { box(B, cx - 26 * W, gy - 14, 52 * W, 14, iron, { base: 2 }); for (let i = 0; i < 5; i++) B.rect(cx - 22 * W + i * 10 * W, gy - 11, 3, 5, iron[1]); }
  };
  thronePoly(false);
  if (up) {
    // from behind: throne back hides the king, only crown + pauldrons peek out
    box(B, cx - 26 * W, gy - 14, 52 * W, 14, iron, { base: 2 });
    for (const s of [-1, 1]) { ball(B, cx + s * 27 * W, gy - 58, 7, 6, bone); poly(B, [[cx + s * 27 * W - 3, gy - 62], [cx + s * 27 * W, gy - 72], [cx + s * 27 * W + 3, gy - 62]], bone, { base: 3 }); }
    ball(B, cx, gy - 80, 8, 8, bone);
    for (let i = -2; i <= 2; i++) poly(B, [[cx + i * 3 - 2, gy - 86], [cx + i * 3, gy - 94 + Math.abs(i) * 2], [cx + i * 3 + 2, gy - 86]], goldR, { base: 3 });
    return;
  }
  const ty = gy - 40;
  // cape
  poly(B, [[cx - 22 * W, ty - 22], [cx + 22 * W, ty - 22], [cx + 28 * W, gy - 8], [cx + 14 * W, gy - 14 + R_(br)], [cx, gy - 6], [cx - 14 * W, gy - 14 - R_(br)], [cx - 28 * W, gy - 8]], R, { base: 1, fn: (x, y, i) => ((x >> 2) % 2 ? i : i - 1) });
  // spine + ribs
  cap(B, cx, ty - 24, cx, ty + 10, 2.2, 2.2, bone);
  for (let i = 0; i < 5; i++) {
    const y = ty - 22 + i * 5, w = (13 - Math.abs(i - 1.5) * 2.2) * W;
    for (const s of [-1, 1]) chain(B, [[cx + s * 2, y, 1.6], [cx + s * w * 0.8, y + 1 + (i > 2 ? 1 : 0), 1.6], [cx + s * w, y + 4, 1.2]], bone);
    if (i < 4) B.rect(cx - w * 0.6, y + 2, w * 1.2, 2, soul[1 + (i + k.f) % 2]);
  }
  B.rect(cx - 2, ty - 18, 4, 5, soul[3]);
  ball(B, cx, ty + 12, 9 * W, 5, bone);
  // shoulders (skull pauldrons)
  for (const s of side ? [-1] : [-1, 1]) {
    const x = cx + s * 20 * W, y = ty - 24;
    ball(B, x, y, 8, 6.5, bone);
    for (let i = -1; i <= 1; i++) poly(B, [[x + i * 4 - 2, y - 4], [x + i * 4, y - 12 + Math.abs(i) * 2], [x + i * 4 + 2, y - 4]], bone, { base: 3 });
    B.rect(x - 3, y - 1, 2, 2, '#10061a'); B.rect(x + 1, y - 1, 2, 2, '#10061a');
  }
  // arms
  const rz = P.raise;
  cap(B, cx - 20 * W, ty - 22, cx - 28 * W, ty - 6, 2.4, 2, bone); cap(B, cx - 28 * W, ty - 6, cx - 25 * W, ty + 6, 2, 2, bone);
  const hx = cx + 28 * W, hy = ty - 8 - rz * 18 + R_(P.lunge * 8);
  chain(B, [[cx + 20 * W, ty - 22, 2.4], [cx + 30 * W, ty - 14, 2.2], [hx, hy, 2]], bone);
  // sceptre-blade
  const sw = R_(Math.sin(ph * TAU) * 1);
  poly(B, [[hx - 2, hy - 2], [hx + 2, hy - 2], [hx + 1 + sw, hy - 40], [hx - 1 + sw, hy - 40]], [iron[2], iron[3], '#b8a8e0', '#d8d0f8', '#f0f0ff', '#fff'], { base: 3 });
  ball(B, hx + sw, hy - 44, 4, 4, soul);
  // skull
  const fo = side ? 5 : 0, hy2 = ty - 40;
  ball(B, cx + fo, hy2, 10 * W + 1, 9, bone);
  box(B, cx - 6 * W + fo, hy2 + 6, 12 * W, 6 + R_(P.open * 3), bone, { base: 2 });
  for (let i = 0; i < 5; i++) B.px(cx - 5 * W + i * 2.4 * W + fo, hy2 + 8, '#2a1a30');
  for (const s of side ? [1] : [-1, 1]) { B.rect(cx + s * 4.5 * W + fo - 2, hy2 - 2, 4, 4, '#10061a'); B.rect(cx + s * 4.5 * W + fo - 1, hy2 - 1, 2, 2, soul[3 + (k.f % 2)]); B.px(cx + s * 4.5 * W + fo - 1, hy2 - 4 - (k.f % 3), soul[2]); }
  B.rect(cx - 1 + fo, hy2 + 2, 2, 3, '#10061a');
  // crown
  box(B, cx - 9 * W + fo, hy2 - 10, 18 * W, 3, goldR, { base: 2 });
  for (let i = -2; i <= 2; i++) poly(B, [[cx + i * 4 * W + fo - 2, hy2 - 10], [cx + i * 4 * W + fo, hy2 - 17 - (i === 0 ? 3 : 0) + Math.abs(i)], [cx + i * 4 * W + fo + 2, hy2 - 10]], goldR, { base: 3 });
  B.px(cx + fo, hy2 - 9, '#ff3050'); B.px(cx - 5 * W + fo, hy2 - 9, '#a060ff'); B.px(cx + 5 * W + fo, hy2 - 9, '#a060ff');
  halo(B, cx, ty - 10, 30, soul[0], 0.12, 5);
}

const BOSS_DRAW = { verdant_warden: warden, kraken, matriarch, pharaoh, hydra, frost_colossus: frost, mad_archmage: archmage, bone_king: boneKing, ...BOSS_DRAW_B };

const PALS = {
  verdant_warden: null, // palette from def
};
void PALS;

// ---- hidden final forms: same silhouette as the base boss, re-lit palette plus a form-specific overlay (crown of cold fire, molten core, extra eyes, halo, void shards)
export const HIDDEN_PAL = {
  bone_king: ['#0a1830', '#1d4a8a', '#3f8fd8', '#8fe0ff', '#e8fbff'], ignarok: ['#2a0600', '#8a1c00', '#ff5a10', '#ffb020', '#fff2a0'],
  baalzeth: ['#14001e', '#4a0a6a', '#9a2ad0', '#e060ff', '#ffd0ff'], fallen_seraph: ['#3a2a00', '#a07a10', '#ffd23a', '#fff0a0', '#ffffff'], demiurge: ['#0a0a14', '#2a2a48', '#6a6aa8', '#c8c8ff', '#ffffff'],
};
/** def of the hidden form of a boss (cached on the def) */
export function hiddenFormDef(def) { if (!def || !HIDDEN_PAL[def.id]) return def; return def._hid || (def._hid = { ...def, id: def.id + '_hidden', hiddenBase: def.id, size: Math.round((def.size || 48) * 1.08), look: { ...(def.look || {}), palette: HIDDEN_PAL[def.id] } }); }
function hiddenOverlay(k, B, base) {
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let y = 0; y < B.h; y++) for (let x = 0; x < B.w; x++) if (B.d[y * B.w + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x0 > x1) return; const cx = (x0 + x1) >> 1, h = y1 - y0, P = HIDDEN_PAL[base], pu = 0.5 + 0.5 * Math.sin(k.f / Math.max(1, k.nf) * TAU);
  const flame = (x, y, w, hh, c1, c2) => { B.rect(x - (w >> 1), y - hh, w, hh, c1); B.rect(x - (w >> 1) + 1, y - hh + 2, Math.max(1, w - 2), Math.max(1, hh - 2), c2); };
  if (base === 'bone_king') { for (let i = -3; i <= 3; i++) { const fh = 6 + (Math.abs(i) === 3 ? 0 : 3) + Math.round(2 * Math.sin(k.f + i)); flame(cx + i * 4, y0 + 3, 3, fh, P[3], P[4]); } cracks(B, cx, y0 + h * 0.5, 7, 12, 21, P[3], P[4], [h * 0.5, h * 0.6]); }
  else if (base === 'ignarok') { const cy = y0 + h * 0.48; halo(B, cx, cy, 14 + pu * 3, P[2], 0.6, 5); B.rect(cx - 3, cy - 3, 7, 7, P[3]); B.rect(cx - 2, cy - 2, 5, 5, P[4]); cracks(B, cx, cy, 9, 14, 33, P[3], P[4], [h * 0.55, h * 0.6]); }
  else if (base === 'baalzeth') { for (let i = -2; i <= 2; i++) eye(B, cx + i * 5, y0 + 4 + (Math.abs(i) === 2 ? 2 : 0), P[3], 2, 2, P[0]); halo(B, cx, y0 + h * 0.4, h * 0.62, P[2], 0.5, 8); cracks(B, cx, y0 + h * 0.55, 6, 12, 12, P[3], P[4], [h * 0.5, h * 0.6]); }
  else if (base === 'fallen_seraph') { const r = Math.max(8, (x1 - x0) * 0.22), hy = y0 - 2; for (let a = 0; a < 40; a++) { const t = a / 40 * TAU; B.px(Math.round(cx + Math.cos(t) * r), Math.round(hy + Math.sin(t) * r * 0.35), P[a % 3 ? 2 : 4]); } for (let i = 0; i < 6; i++) B.line(cx, y0 + h * 0.3, cx + Math.round(Math.cos(i * 1.05 + 0.5) * h * 0.7), y0 + h * 0.3 + Math.round(Math.sin(i * 1.05 + 0.5) * h * 0.7), P[3], 1); halo(B, cx, y0 + h * 0.4, h * 0.65, P[3], 0.45, 3); }
  else if (base === 'demiurge') { for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + k.f * 0.25, sx = Math.round(cx + Math.cos(a) * (x1 - x0) * 0.62), sy = Math.round(y0 + h * 0.4 + Math.sin(a) * h * 0.35); B.rect(sx - 1, sy - 3, 3, 6, P[3]); B.rect(sx, sy - 2, 1, 4, P[4]); } cracks(B, cx, y0 + h * 0.5, 9, 14, 55, P[4], '#ffffff', [h * 0.6, h * 0.7]); halo(B, cx, y0 + h * 0.4, h * 0.6, P[2], 0.4, 4); }
}
export function hasBossSprite(def) { return !!(def && BOSS_DRAW[def.hiddenBase || def.id]); }

/** boss ids that carry a hand-drawn three-quarter view (k.q set; dq = front-right, uq = back-right). */
export const BOSS_QUARTER = new Set(['pharaoh', 'ignarok', 'demiurge', 'fallen_seraph', 'mad_archmage', 'pride_echo', 'matriarch', 'hydra']);
/** Buf that carries its native three-quarter twin (.nq); every later in-place or transforming pass (pose scale, death, flash, outline, aura) is mirrored onto the twin so quarterView() can return it. */
class QBuf extends Buf {
  px(x, y, c) { if (this.nq) this.nq.px(x, y, c); super.px(x, y, c); }
  outline(fixed) { if (this.nq) this.nq.outline(fixed); return super.outline(fixed); }
  flash(amt, c) { if (this.nq) this.nq.flash(amt, c); return super.flash(amt, c); }
  mapColors(fn) { if (this.nq) this.nq.mapColors(fn); return super.mapColors(fn); }
  dissolve(p, seed) { if (this.nq) this.nq.dissolve(p, seed); return super.dissolve(p, seed); }
  _w(r, n) { const q = new QBuf(r.w, r.h); q.d = r.d; q.nq = n; return q; }
  scaled(...a) { return this._w(super.scaled(...a), this.nq && this.nq.scaled(...a)); }
  rotated(...a) { return this._w(super.rotated(...a), this.nq && this.nq.rotated(...a)); }
  mirrored() { return this._w(super.mirrored(), this.nq && this.nq.mirrored()); }
}

export function drawBossSprite(def, S, dir, P, anim, f, nf) {
  const id = def && (def.hiddenBase || def.id), fn = def && BOSS_DRAW[id];
  if (!fn) return null;
  const p = (def.look && Array.isArray(def.look.palette) && def.look.palette.length >= 5) ? def.look.palette : ['#222', '#444', '#666', '#888', '#aaa'];
  const one = (d) => {
    const B = new Buf(S.fw, S.fh);
    const k = {
      B, fw: S.fw, fh: S.fh, cx: S.fw >> 1, gy: S.fh - 5, dir: d, side: d === 'side', up: d === 'up' || d === 'uq', down: d === 'down' || d === 'dq', q: d === 'dq' || d === 'uq',
      ph: (f % nf) / nf, br: Math.sin((f / nf) * TAU), f, nf, anim, P, p, R: mkRamp(p), walk: anim === 'walk', def,
    };
    fn(k); if (def.hiddenBase) hiddenOverlay(k, B, def.hiddenBase);
    // safety net: keep every frame inside the sheet cell (transient attack poses may overshoot)
    let x0 = 1e9, x1 = -1e9, y0 = 1e9;
    for (let y = 0; y < B.h; y++) for (let x = 0; x < B.w; x++) if (B.d[y * B.w + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; }
    const hw = (S.fw >> 1) - 2, over = Math.max(k.cx - x0, x1 - k.cx);
    const sc = Math.min(1, over > hw ? hw / over : 1, y0 < 2 ? (k.gy - 2) / (k.gy - y0) : 1);
    return sc < 1 ? B.scaled(sc, sc, k.cx, k.gy) : B;
  };
  const B = one(dir);
  if ((dir === 'down' || dir === 'up') && BOSS_QUARTER.has(id)) { const q = new QBuf(B.w, B.h); q.d = B.d; q.nq = one(dir === 'down' ? 'dq' : 'uq'); return q; }
  return B;
}
export function hasBossQuarter(def) { return !!(def && BOSS_QUARTER.has(def.hiddenBase || def.id)); }
export { eachPx };
