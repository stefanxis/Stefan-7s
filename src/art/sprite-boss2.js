// Bespoke boss sprites, part 2: ignarok, baalzeth, fallen_seraph, demiurge, sloth_colossus, pride_echo, gluttony_maw.
import { mix } from './palette.js';
import { Buf } from './sprite-buf.js';
import { mkRamp, rampOf, leafR, goldR, ball, cap, chain, box, poly, stroke, eye, halo, cracks, hash2 } from './sprite-boss-kit.js';

const R_ = Math.round;
const TAU = Math.PI * 2;

// ------------------------------------------------------------------ 9. Ignarok: molten dragon with lava veins
// Ignarok side view (faces right): digitigrade hind leg, raised foreleg, S-curved neck, wedge dragon head, arched wing, back spikes, curled tail.
function ignarokSide(k) {
  const { B, cx, gy, R, br, ph, P } = k;
  const obs = [mix(R[0], '#000000', 0.4), R[0], R[1], R[2], mix(R[2], R[3], 0.5), R[3]];
  const lava = mkRamp(['#6a0800', '#d83a00', '#ff7a10', '#ffc030', '#fff0a0']);
  const hot = ph < 0.5 ? lava[4] : lava[3];
  const hornR = ['#3a2a1c', '#7a6446', '#b8a47c', '#e0d0a8', '#f4ead0', '#ffffff'];
  const wingR = obs.map((c) => mix(c, '#000000', 0.3));
  const rim = '#1a0804';
  const flap = br * 3 - P.raise * 8, sw = Math.sin(ph * TAU), bob = R_(br * 1.2);
  const wob = R_(sw * 2);
  // ---- far (right) foreleg, darker, behind the body
  const dk = obs.map((c) => mix(c, '#000000', 0.35));
  chain(B, [[cx + 12, gy - 38, 5], [cx + 17, gy - 24, 3.8], [cx + 15, gy - 10 + R_(P.lunge * 4), 3.2]], dk);
  // ---- wing (arched, membrane with 3 fingers), anchored at the shoulder
  const sx = cx + 4, sy = gy - 50 - bob;
  const tips = [[cx - 22, gy - 84 + flap], [cx - 38, gy - 70 + flap * 0.7], [cx - 40, gy - 52 + flap * 0.3]];
  poly(B, [[sx, sy], tips[0], [cx - 30, gy - 73 + flap * 0.8], tips[1], [cx - 36, gy - 64 + flap * 0.5], tips[2], [cx - 12, gy - 46]], wingR, { base: 1, fn: (x, y, i) => (hash2(x >> 1, y >> 1, 8) < 0.06 ? i + 1 : i) });
  for (const t of tips) { stroke(B, [[sx, sy], t], wingR[5], 2); stroke(B, [[sx + 1, sy + 1], [t[0] + 1, t[1] + 1]], lava[2]); }
  stroke(B, [[sx, sy], [sx - 8, sy - 10], tips[0]], hornR[2], 2); poly(B, [[tips[0][0] - 1, tips[0][1] + 1], [tips[0][0] + 2, tips[0][1] - 6], [tips[0][0] + 4, tips[0][1] + 3]], hornR, { base: 3 });
  cracks(B, (sx + tips[1][0]) / 2, (sy + tips[1][1]) / 2, 3, 8, 22, lava[2], hot, [28, 30]);
  // ---- tail: thick base sweeping back, curling up into a spade tip
  const tw = R_(sw * 3), tq = R_(Math.sin(ph * TAU + 1) * 2);
  chain(B, [[cx - 14, gy - 32, 9], [cx - 26, gy - 24 + tq, 7], [cx - 36, gy - 20 + tw, 4.6], [cx - 43, gy - 27 + tw, 2.8], [cx - 44, gy - 35 + R_(br * 3), 1.6]], obs);
  poly(B, [[cx - 43, gy - 33 + R_(br * 3)], [cx - 48, gy - 42 + R_(br * 3)], [cx - 44, gy - 46 + R_(br * 3)], [cx - 40, gy - 38 + R_(br * 3)]], hornR, { base: 3 });
  for (let i = 0; i < 4; i++) poly(B, [[cx - 22 - i * 7 - 2, gy - 30 + (i > 1 ? i : 0) - tq * (i / 4)], [cx - 22 - i * 7, gy - 38 + i * 1.5], [cx - 22 - i * 7 + 3, gy - 30]], hornR, { base: 3 });
  // ---- hind leg: heavy thigh, digitigrade shin, planted foot with claws pointing forward
  chain(B, [[cx - 12, gy - 28, 9.5], [cx - 18, gy - 15, 5.4], [cx - 14, gy - 7, 3.6]], obs);
  ball(B, cx - 12, gy - 26, 10, 11, obs, { dither: 0.1 });
  ball(B, cx - 10, gy - 4, 8, 3.6, obs);
  for (let i = 0; i < 3; i++) poly(B, [[cx - 6 + i * 3 - 1, gy - 4], [cx - 2 + i * 3 + 2, gy - 1], [cx - 6 + i * 3 + 2, gy - 4]], hornR, { base: 3 });
  // ---- torso: tapered barrel, tilted up toward the chest; belly plates
  ball(B, cx - 1, gy - 38 - bob * 0.5, 22, 12.5, obs, { dither: 0.1 });
  ball(B, cx + 10, gy - 42 - bob, 12, 11, obs);
  for (let i = 0; i < 5; i++) { const bx = cx - 12 + i * 5, by = gy - 30 + (i > 2 ? -(i - 2) * 1.5 : 0) - bob * 0.5; B.rect(bx, by, 4, 2, i % 2 ? '#c8a070' : '#e8c890'); B.rect(bx, by + 2, 4, 1, '#6a4020'); }
  cracks(B, cx - 2, gy - 40, 8, 13, 7, lava[2], hot, [34, 36]);
  ball(B, cx + 8, gy - 38, 4, 4, lava, { bias: br * 0.1 });
  // dorsal spikes: ridge from neck to tail base
  for (let i = 0; i < 6; i++) { const t = i / 5, bx = cx + 12 - t * 28, by = gy - 54 + t * 12 - (i < 2 ? bob : 0); poly(B, [[bx - 2, by + 1], [bx - 3, by - 7 + (i % 2)], [bx + 2, by + 1]], hornR, { base: 3 }); }
  // ---- near foreleg: shoulder, elbow, clawed hand (reaches forward on lunge)
  const ex = cx + 18 + R_(P.lunge * 5), ey = gy - 14 + R_(P.lunge * 3);
  chain(B, [[cx + 10, gy - 42, 6.5], [cx + 14, gy - 29, 4.6], [ex, ey, 3.8]], obs);
  for (let i = 0; i < 3; i++) poly(B, [[ex - 3 + i * 3, ey], [ex - 1 + i * 3 + 2, ey + 10], [ex + i * 3, ey]], hornR, { base: 3 });
  // ---- neck (S-curve) + head
  const hx = cx + 26, hy = gy - 66 + R_(br) + R_(P.lunge * 4);
  chain(B, [[cx + 10, gy - 48, 9], [cx + 16, gy - 58 - bob, 7], [cx + 17, gy - 66 + R_(br), 5.6], [hx - 1, hy + 3, 5.4]], obs);
  const hd = [obs[1], R[1], R[2], R[3], mix(R[3], '#ffe0b0', 0.35), mix(R[3], '#ffffff', 0.55)];
  const H = new Buf(B.w, B.h);
  const open = R_(P.open * 6) + 1;
  // swept-back horns + frill behind the skull
  chain(H, [[hx - 3, hy - 5, 3.2], [hx - 10, hy - 9, 2.8], [hx - 17, hy - 8, 1.9], [hx - 22, hy - 2, 0.9]], hornR);
  chain(H, [[hx - 1, hy - 6, 2.4], [hx - 6, hy - 14, 2.0], [hx - 11, hy - 17, 1.0]], hornR);
  for (let i = 0; i < 3; i++) poly(H, [[hx - 6 - i * 2, hy + 1 + i * 3], [hx - 13 - i * 2, hy + 3 + i * 4], [hx - 7 - i * 2, hy + 6 + i * 3]], hornR, { base: 3 });
  // skull + brow
  ball(H, hx, hy, 9.5, 8, hd);
  // snout: long wedge pointing right
  poly(H, [[hx + 2, hy - 5], [hx + 13, hy - 3], [hx + 19, hy + 1], [hx + 19, hy + 4], [hx + 3, hy + 6]], hd, { base: 3 });
  // lower jaw (hinges open)
  poly(H, [[hx + 1, hy + 6], [hx + 17, hy + 4 + open - 1], [hx + 17, hy + 6 + open], [hx + 8, hy + 8 + open], [hx - 2, hy + 8]], hd, { base: 1 });
  // jaw spike
  poly(H, [[hx + 1, hy + 8], [hx - 3, hy + 13 + open], [hx + 5, hy + 9 + open]], hornR, { base: 3 });
  const O = new Buf(B.w, B.h);
  for (let y = 1; y < H.h - 1; y++) for (let x = 1; x < H.w - 1; x++) if (!H.get(x, y) && (H.get(x - 1, y) || H.get(x + 1, y) || H.get(x, y - 1) || H.get(x, y + 1))) O.px(x, y, rim);
  B.blit(O); B.blit(H);
  // mouth glow + teeth
  B.rect(hx + 4, hy + 5, 14, open, '#1a0804'); B.rect(hx + 5, hy + 5, 12, Math.max(1, open - 1), lava[2]); B.rect(hx + 6, hy + 5, 8, 1, '#fff0a0');
  for (let i = 0; i < 4; i++) { B.px(hx + 6 + i * 3, hy + 5, '#fff6e0'); B.px(hx + 6 + i * 3, hy + 6, '#fff6e0'); B.px(hx + 7 + i * 3, hy + 5 + open - 1, '#fff6e0'); }
  // nostril with glow, brow ridge and slit eye
  B.rect(hx + 16, hy - 1, 2, 2, rim); B.px(hx + 16, hy, lava[3]);
  stroke(B, [[hx - 2, hy - 3], [hx + 4, hy - 5], [hx + 11, hy - 3]], rim, 2);
  B.line(hx + 3, hy - 2, hx + 8, hy - 1, rim, 3); B.line(hx + 4, hy - 2, hx + 8, hy - 1, hot, 2); B.px(hx + 4, hy - 2, '#ffffff');
  // lava seam on the snout bridge and crest
  B.line(hx - 2, hy - 7, hx + 12, hy - 4, lava[2]);
  for (let i = 0; i < 3; i++) poly(B, [[hx - 5 + i * 4 - 2, hy - 7], [hx - 5 + i * 4, hy - 13 + i], [hx - 5 + i * 4 + 2, hy - 7]], hornR, { base: 3 });
  // ember sparks + heat halo
  for (let i = 0; i < 6; i++) { const x = cx - 20 + hash2(i, 3, 9) * 40, y = gy - 82 + ((k.f * 4 + i * 5) % 22); if (!B.get(R_(x), R_(y))) B.px(x, y, i % 2 ? lava[3] : lava[1]); }
  halo(B, cx, gy - 40, 46, lava[0], 0.14, 4);
}

function ignarok(k) {
  const { B, cx, gy, R, side, up, br, ph, P } = k;
  if (side && !up) return ignarokSide(k);
  const q = !!k.q, W = side ? 0.6 : q ? 0.8 : 1, qs = q ? 4 : 0, bx = cx + qs, fsc = (s) => (q ? (s > 0 ? 1.18 : 0.62) : 1); // q: native three-quarter, near (right) side larger, far side foreshortened
  const obs = [mix(R[0], '#000000', 0.4), R[0], R[1], R[2], mix(R[2], R[3], 0.5), R[3]];
  const lava = mkRamp(['#6a0800', '#d83a00', '#ff7a10', '#ffc030', '#fff0a0']);
  const hot = ph < 0.5 ? lava[4] : lava[3];
  const hornR = ['#3a2a1c', '#7a6446', '#b8a47c', '#e0d0a8', '#f4ead0', '#ffffff'];
  const wingR = obs.map((c) => mix(c, '#000000', 0.3));
  const flap = br * 3 - P.raise * 8;
  const wing = (s) => {
    const W = (side ? 0.6 : 1) * fsc(s) * (q ? 0.85 : 1), sx = bx + s * 14 * W, sy = gy - 56;
    const tips = [[40, -84 + flap], [46, -64 + flap * 0.6], [38, -42]].map(([dx, dy]) => [bx + s * dx * W + (side ? 8 : 0), gy + dy]);
    poly(B, [[sx, sy], tips[0], [bx + s * 42 * W, gy - 76 + flap * 0.8], tips[1], [bx + s * 42 * W, gy - 54], tips[2], [bx + s * 20 * W, gy - 34]], wingR, { base: 1, fn: (x, y, i) => (hash2(x >> 1, y >> 1, 8) < 0.06 ? i + 1 : i) });
    for (const t of tips) { stroke(B, [[sx, sy], t], wingR[4], 2); stroke(B, [[sx + s, sy + 1], [t[0], t[1] + 1]], lava[2]); }
    cracks(B, (sx + tips[1][0]) / 2, (sy + tips[1][1]) / 2, 3, 8, 21 + s, lava[2], hot, [28, 30]);
  };
  wing(-1); if (!side) wing(1);
  // tail
  if (!side) chain(B, [[cx, gy - 18, 9], [cx + 20 * (up ? 0.5 : 1), gy - 6 + R_(Math.sin(ph * TAU) * 2), 6], [cx + 36, gy - 2, 3]], obs);
  else chain(B, [[cx - 14, gy - 26, 10], [cx - 34, gy - 16 + R_(Math.sin(ph * TAU) * 3), 6], [cx - 46, gy - 30 + R_(br * 3), 2]], obs);
  // hind legs
  for (const s of [-1, 1]) { const lw = W * fsc(s), lx = bx + s * 20 * lw - (side ? 8 : 0); ball(B, lx, gy - 12, 11 * (q && s < 0 ? 0.85 : 1), 12, obs); for (let i = -1; i <= 1; i++) B.rect(lx + i * 3, gy - 2, 2, 3, '#f0d8a0'); }
  // body
  if (side) ball(B, cx - 4, gy - 34, 28, 19, obs, { dither: 0.1 }); else ball(B, bx, gy - 31, q ? 17 : 20, 23, obs, { dither: 0.1 });
  if (up) for (let i = 0; i < 6; i++) poly(B, [[bx - 3, gy - 56 + i * 6], [bx, gy - 62 + i * 6], [bx + 3, gy - 56 + i * 6]], obs, { base: 4 });
  cracks(B, bx, gy - 34, 9, 16, 5, lava[2], hot, [34, 36]);
  if (!up && !side) {
    for (let i = 0; i < 6; i++) { const w = 7 - Math.abs(i - 1) * 0.6; B.rect(bx + (q ? 2 : 0) - w, gy - 19 + i * 3, w * 2, 2, i % 2 ? '#c8a070' : '#e8c890'); B.rect(bx + (q ? 2 : 0) - w, gy - 17 + i * 3, w * 2, 1, '#6a4020'); }
    ball(B, bx + (q ? 2 : 0), gy - 33, 7, 7, lava, { bias: br * 0.1 }); B.rect(bx + (q ? 2 : 0) - 1, gy - 38, 2, 4, '#fff8c0');
  }
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) if (!side) poly(B, [[bx + s * fsc(s) * (10 + i * 6) - 2, gy - 52 + i * 3], [bx + s * fsc(s) * (11 + i * 6), gy - 62 + i * 4], [bx + s * fsc(s) * (10 + i * 6) + 3, gy - 52 + i * 3]], obs, { base: 4 });
  // forelimbs
  for (const s of side ? [1] : [-1, 1]) {
    const AW = W * fsc(s), x0 = (q ? bx : cx) + s * 19 * AW + (side ? 14 : 0), y0 = gy - 46, th = q && s < 0 ? 0.8 : 1;
    // bent arm: upper arm out to the elbow, forearm folded back in so the clawed fist is held in front of the chest (no knuckle-walking)
    const ex = x0 + s * 12 * AW, ey = gy - 36, hx2 = x0 + s * (side ? 6 : 5) * AW + (side ? 0 : s * R_(P.lunge * 4)), hy2 = gy - 25 + R_(P.lunge * 5);
    chain(B, [[x0, y0, 6.4 * th], [ex, ey, 5 * th]], obs); chain(B, [[ex, ey, 4.8 * th], [hx2, hy2, 4 * th]], obs);
    ball(B, ex, ey, 4.4 * th, 4.2 * th, obs, { bias: 0.1 }); poly(B, [[ex - s * 1 - 2, ey + 2], [ex + s * 1, ey - 6], [ex + s * 2 + 2, ey + 2]], hornR, { base: 3 });
    ball(B, hx2, hy2, 5 * th, 4.4 * th, obs);
    for (let i = -1; i <= 1; i++) poly(B, [[hx2 + i * 3 - 1.5, hy2 + 3], [hx2 + i * 3 + (i * s > 0 ? 1 : 0), hy2 + 12], [hx2 + i * 3 + 1.5, hy2 + 3]], hornR, { base: 3 });
  }
  // neck + head (lighter scale ramp + dark rim so the head never merges with the wings)
  const hx0 = cx + (side ? 26 : 0), hy0 = gy - 62 + R_(br) + R_(P.lunge * 4);
  const hd = [obs[1], R[1], R[2], R[3], mix(R[3], '#ffe0b0', 0.35), mix(R[3], '#ffffff', 0.55)];
  const rim = '#1a0804';
  // curved horn: sweeps out, up, then hooks inward
  const horn = (sx0, sy0, s, big) => {
    const g = big ? 0.72 : 0.6;
    chain(B, [[sx0, sy0, 4.2 * g], [sx0 + s * 7 * g, sy0 - 3 * g, 3.6 * g], [sx0 + s * 12 * g, sy0 - 10 * g, 2.8 * g], [sx0 + s * 13 * g, sy0 - 19 * g, 1.9 * g], [sx0 + s * 10 * g, sy0 - 25 * g, 0.9 * g]], hornR);
    for (let i = 1; i < 4; i++) B.px(sx0 + s * (4 + i * 3) * g, sy0 - (1 + i * 3.4) * g, hornR[0]);
  };
  if (!up && !side) {
    // ---- front view: proper fire-dragon head (wedge skull, snout, hinged jaw, swept horns, cheek spikes, frill)
    const hx = cx + (q ? 9 : 0), hy = gy - 55 + R_(br) + R_(P.lunge * 4);
    const open = R_(P.open * 5) + 2;
    const H = new Buf(B.w, B.h);
    const hdF = ['#2a0c06', '#6a2412', '#a8441e', '#d46a34', '#f09c5c', '#ffe0b0'];
    const s2 = [-1, 1], fs = (s) => (q ? (s > 0 ? 1.12 : 0.6) : 1);
    // neck frill: bony fan behind the skull
    for (const s of s2) for (let i = 0; i < 4; i++) poly(H, [[hx + s * fs(s) * (10 + i), hy + i * 4 - 3], [hx + s * fs(s) * (23 + i * 0.5), hy - 8 + i * 6], [hx + s * fs(s) * (12 + i), hy + i * 4 + 2]], [hornR[0], hornR[0], hornR[1], hornR[2], hornR[3], hornR[4]], { base: 2 });
    // neck
    ball(H, hx, hy + 17, 11, 9, [obs[0], obs[0], obs[0], obs[1], obs[1], obs[1]]);
    // horns (swept out and up, hooked) + small brow horns
    for (const s of s2) { chain(H, [[hx + s * fs(s) * 8, hy - 7, 3.4], [hx + s * fs(s) * 14, hy - 12, 3], [hx + s * fs(s) * 19, hy - 21, 2.2], [hx + s * fs(s) * 18, hy - 29, 1]], hornR); }
    for (const s of s2) poly(H, [[hx + s * fs(s) * 12, hy - 3], [hx + s * fs(s) * 22, hy - 4], [hx + s * fs(s) * 14, hy + 3]], hornR, { base: 3 });
    // cranium + cheek plates
    ball(H, hx, hy - 2, 11, 9.5, hdF);
    poly(H, [[hx - 13, hy - 2], [hx + 13, hy - 2], [hx + 15, hy + 5], [hx + 8, hy + 10], [hx - 8, hy + 10], [hx - 15, hy + 5]], hdF, { base: 3 });
    for (const s of s2) poly(H, [[hx + s * fs(s) * 13, hy + 4], [hx + s * fs(s) * 22, hy + 10], [hx + s * fs(s) * 12, hy + 12]], hornR, { base: 3 });
    // snout (wedge) with highlighted bridge
    poly(H, [[hx - 7, hy + 2], [hx + 7, hy + 2], [hx + 8, hy + 12], [hx + 5, hy + 17], [hx - 5, hy + 17], [hx - 8, hy + 12]], hdF, { base: 3 });
    H.rect(hx - 1, hy - 8, 2, 9, hdF[4]);
    // lower jaw (hinges open) with chin spikes
    poly(H, [[hx - 8, hy + 17], [hx + 8, hy + 17], [hx + 6, hy + 17 + open + 5], [hx + 2, hy + 17 + open + 8], [hx - 2, hy + 17 + open + 8], [hx - 6, hy + 17 + open + 5]], hdF, { base: 1 });
    for (const s of s2) poly(H, [[hx + s * fs(s) * 8, hy + 17], [hx + s * fs(s) * 14, hy + 20 + open], [hx + s * fs(s) * 6, hy + 17 + open + 4]], hornR, { base: 3 });
    // dark outline so the head never merges with wings/body
    const O = new Buf(B.w, B.h);
    for (let y = 1; y < H.h - 1; y++) for (let x = 1; x < H.w - 1; x++) if (!H.get(x, y) && (H.get(x - 1, y) || H.get(x + 1, y) || H.get(x, y - 1) || H.get(x, y + 1))) O.px(x, y, rim);
    B.blit(O); B.blit(H);
    // mouth: glowing maw between snout and jaw, fangs
    const my = hy + 17;
    B.rect(hx - 6, my, 12, open + 1, '#1a0804'); B.rect(hx - 5, my + 1, 10, Math.max(1, open - 1), lava[2]); B.rect(hx - 3, my + 1, 6, 1, '#fff0a0');
    for (const s of s2) { poly(B, [[hx + s * fs(s) * 5 - 1, my - 1], [hx + s * fs(s) * 5 + 1, my - 1], [hx + s * fs(s) * 5, my + 3]], ['#fff6e0', '#fff6e0', '#fff6e0', '#fff6e0', '#fff6e0', '#fff6e0'], { base: 3 }); poly(B, [[hx + s * fs(s) * 3 - 1, my + open + 1], [hx + s * fs(s) * 3 + 1, my + open + 1], [hx + s * fs(s) * 3, my + open - 2]], ['#fff6e0', '#fff6e0', '#fff6e0', '#fff6e0', '#fff6e0', '#fff6e0'], { base: 3 }); }
    // nostrils with smoke-glow
    for (const s of s2) { B.rect(hx + s * fs(s) * 3, hy + 12, 2, 2, '#1a0804'); B.px(hx + s * fs(s) * 3, hy + 13, lava[3]); }
    // angry brow + slit eyes
    for (const s of s2) {
      stroke(B, [[hx + s * fs(s) * 1, hy - 6], [hx + s * fs(s) * 8, hy - 4], [hx + s * fs(s) * 14, hy - 1]], '#1a0804', 2);
      B.line(hx + s * fs(s) * 3, hy - 3, hx + s * fs(s) * 10, hy, '#1a0804', 3); B.line(hx + s * fs(s) * 4, hy - 3, hx + s * fs(s) * 9, hy - 1, hot, 2); B.px(hx + s * fs(s) * 4, hy - 3, '#ffffff'); B.px(hx + s * fs(s) * 5, hy - 3, '#ffffff');
    }
    // forehead crest and lava seam
    for (let i = -1; i <= 1; i++) poly(B, [[hx + i * 4 - 2, hy - 8], [hx + i * 4, hy - 14 + Math.abs(i) * 2], [hx + i * 4 + 2, hy - 8]], hornR, { base: 3 });
    B.line(hx, hy - 7, hx, hy + 1, lava[2]);
  } else if (!up) {
    if (side) chain(B, [[cx + 12, gy - 44, 9], [cx + 20, gy - 56, 7], [hx0, hy0, 7]], obs);
    else ball(B, hx0, hy0 + 8, 9, 8, obs);
    // dark rim behind the head silhouette
    ball(B, hx0, hy0, 13 * (side ? 0.9 : 1) + 1.4, 11.4, [rim, rim, rim, rim, rim, rim]);
    if (!side) ball(B, hx0, hy0 + 8, 10.4, 8, [rim, rim, rim, rim, rim, rim]);
    for (const s of side ? [-1] : [-1, 1]) horn(hx0 + s * (side ? 4 : 7), hy0 - 5, s, true);
    ball(B, hx0, hy0, 12 * (side ? 0.9 : 1), 10, hd);
    // muzzle / jaw
    ball(B, hx0 + (side ? 9 : 0), hy0 + 7, side ? 9 : 9.5, 6.5, hd, { bias: 0.05 });
    // cheek spikes
    if (!side) for (const s of [-1, 1]) poly(B, [[hx0 + s * 11, hy0 + 1], [hx0 + s * 17, hy0 + 8], [hx0 + s * 10, hy0 + 8]], hornR, { base: 3 });
    const open = R_(P.open * 5) + 1, mo = side ? 8 : 0;
    B.rect(hx0 - 5 + mo, hy0 + 11, 11, open, '#ffa020'); B.rect(hx0 - 4 + mo, hy0 + 11, 9, 1, '#fff0a0');
    for (let i = 0; i < 4; i++) { B.px(hx0 - 4 + i * 3 + mo, hy0 + 11, '#f0e0c0'); B.px(hx0 - 4 + i * 3 + mo, hy0 + 11 + open, '#f0e0c0'); }
    // brow ridges, eyes, nostrils
    for (const s of side ? [1] : [-1, 1]) {
      const ex = hx0 + s * 6 + (side ? 2 : 0);
      stroke(B, [[ex - s * 5, hy0 - 1], [ex + s * 1, hy0 - 4], [ex + s * 5, hy0 - 7]], obs[0], 2);
      eye(B, ex - 1, hy0 - 1, hot, 3, 2);
      B.px(hx0 + s * 3 + (side ? 8 : 0), hy0 + 6, '#1a0804'); B.px(hx0 + s * 3 + (side ? 8 : 0), hy0 + 7, lava[2]);
    }
    // crest of spines
    for (let i = -1; i <= 1; i++) poly(B, [[hx0 + i * 4 - 2, hy0 - 9], [hx0 + i * 4, hy0 - 15 + Math.abs(i) * 2], [hx0 + i * 4 + 2, hy0 - 9]], hornR, { base: 3 });
    B.line(hx0, hy0 - 8, hx0, hy0 + 3, lava[2]);
  } else {
    ball(B, bx, gy - 60, 12, 10, [rim, rim, rim, rim, rim, rim]);
    ball(B, bx, gy - 60, 10.5, 9, hd);
    for (const s of [-1, 1]) horn(bx + s * 7, gy - 63, s, true);
    for (let i = 0; i < 3; i++) poly(B, [[cx - 2, gy - 62 + i * 4], [cx, gy - 66 + i * 4], [cx + 2, gy - 62 + i * 4]], hornR, { base: 3 });
    B.line(cx, gy - 66, cx, gy - 54, lava[2]);
  }
  for (let i = 0; i < 6; i++) { const x = cx - 20 + hash2(i, 3, 9) * 40, y = gy - 80 + ((k.f * 4 + i * 5) % 22); if (!B.get(R_(x), R_(y))) B.px(x, y, i % 2 ? lava[3] : lava[1]); }
  halo(B, cx, gy - 40, 46, lava[0], 0.14, 4);
}

// ------------------------------------------------------------------ 10. Baalzeth: horned archdemon with chained heart
function baalzeth(k) {
  const { B, cx, gy, R, side, up, br, ph, P } = k;
  const W = side ? 0.65 : 1;
  const hell = mkRamp(['#5a0a00', '#c02000', '#ff5a10', '#ffa030', '#ffe080']);
  const horn = ['#2a2010', '#6a5a40', '#a89870', '#d8c8a0', '#f0e4c0', '#fff'];
  const steel = rampOf('#8890a0');
  const flap = br * 2 - P.raise * 6;
  const wing = (s) => {
    const sx = cx + s * 12 * W, sy = gy - 62;
    const t = [[42, -84 + flap], [46, -62], [38, -38], [26, -34]].map(([dx, dy]) => [cx + s * dx * W, gy + dy]);
    poly(B, [[sx, sy], t[0], [cx + s * 34 * W, gy - 66], t[1], [cx + s * 34 * W, gy - 48], t[2], [cx + s * 26 * W, gy - 44], t[3], [cx + s * 14 * W, gy - 40]], R, { base: 1 });
    for (const q of t.slice(0, 3)) stroke(B, [[sx, sy], q], R[4], 2);
  };
  wing(-1); if (!side) wing(1);
  // tail
  chain(B, [[cx - 6 * W, gy - 22, 5], [cx - 24 * W, gy - 8 + R_(Math.sin(ph * TAU) * 2), 3.5], [cx - 38 * W, gy - 18, 2]], R);
  poly(B, [[cx - 38 * W, gy - 18], [cx - 44 * W, gy - 26], [cx - 34 * W, gy - 24]], hell, { base: 3 });
  // legs
  for (const s of [-1, 1]) {
    chain(B, [[cx + s * 11 * W, gy - 30, 9], [cx + s * 16 * W, gy - 16, 6], [cx + s * 13 * W, gy - 4, 4]], R);
    poly(B, [[cx + s * 13 * W - 4, gy], [cx + s * 13 * W + 4, gy], [cx + s * 13 * W + 3, gy - 6], [cx + s * 13 * W - 3, gy - 6]], horn, { base: 1 });
  }
  // torso
  ball(B, cx, gy - 46, 22 * W, 22, R, { dither: 0.1 });
  ball(B, cx, gy - 36, 14 * W, 12, R, { bias: -0.05 });
  if (!up) {
    for (const s of [-1, 1]) ball(B, cx + s * 9 * W, gy - 52, 9 * W, 8, R, { bias: 0.1 });
    for (let i = 0; i < 3; i++) B.rect(cx - 5, gy - 34 + i * 4, 10, 1, R[0]);
    // chained heart
    const pul = 0.5 + 0.5 * Math.sin(ph * TAU);
    halo(B, cx, gy - 48, 12, hell[1], 0.3, 2);
    ball(B, cx, gy - 48, 6, 6, hell, { bias: pul * 0.25 });
    B.px(cx - 2, gy - 51, hell[4]);
    stroke(B, [[cx - 18 * W, gy - 62], [cx - 6, gy - 52], [cx + 6, gy - 44], [cx + 18 * W, gy - 36]], steel[3], 2);
    stroke(B, [[cx + 18 * W, gy - 62], [cx + 6, gy - 52], [cx - 6, gy - 44], [cx - 18 * W, gy - 36]], steel[2], 2);
    for (let i = 0; i < 6; i++) { const t = i / 5; B.px(cx - 18 * W + t * 36 * W, gy - 62 + t * 26, steel[5]); }
  } else {
    for (let i = 0; i < 6; i++) poly(B, [[cx - 2, gy - 66 + i * 6], [cx, gy - 71 + i * 6], [cx + 2, gy - 66 + i * 6]], R, { base: 4 });
    for (const s of [-1, 1]) { ball(B, cx + s * 11, gy - 52, 8, 9, R, { bias: 0.1 }); stroke(B, [[cx + s * 4, gy - 60], [cx + s * 9, gy - 44]], R[1]); }
  }
  // arms
  for (const s of side ? [1] : [-1, 1]) {
    const x0 = cx + s * 23 * W + (side ? 4 : 0), y0 = gy - 58;
    const fy = gy - 26 - P.raise * 28 + R_(P.lunge * 8) + (s > 0 ? R_(br) : -R_(br)), fx = cx + s * 34 * W + (side ? 10 : 0);
    chain(B, [[x0, y0, 8], [x0 + s * 8 * W, (y0 + fy) / 2, 7], [fx, fy, 6]], R);
    ball(B, fx, fy + 3, 6, 6, R);
    for (let i = -1; i <= 1; i++) poly(B, [[fx + i * 3 - 1, fy + 6], [fx + i * 3 + (i * 0.5), fy + 14], [fx + i * 3 + 1, fy + 6]], horn, { base: 3 });
    // chain dangling from wrist
    for (let i = 0; i < 4; i++) { B.rect(fx - 1 + R_(Math.sin(ph * TAU + i) * 1), fy + 16 + i * 3, 2, 2, steel[3]); }
  }
  // head + horns
  const fo = side ? 6 : 0, hy = gy - 72 + R_(P.lunge * 3);
  if (up) ball(B, cx, hy, 11, 10, R); else {
    ball(B, cx + fo, hy, 11 * W + 1, 10, R);
    ball(B, cx + fo, hy + 6, 8 * W, 6, R, { bias: 0.1 });
    eye(B, cx - 6 * W + fo, hy - 2, '#ffe030', 3, 2); if (!side) eye(B, cx + 3, hy - 2, '#ffe030', 3, 2);
    const op = R_(P.open * 3) + 1;
    B.rect(cx - 4 * W + fo, hy + 7, 8 * W, op, '#200404'); B.px(cx - 3 * W + fo, hy + 7, '#fff'); B.px(cx + 3 * W + fo, hy + 7, '#fff');
    B.rect(cx - 1 + fo, hy + 7 + op + 1, 3, 2, R[0]);
    if (op > 1) B.rect(cx - 3 * W + fo, hy + 8, 6 * W, 1, hell[3]);
  }
  for (const s of side ? [1] : [-1, 1]) chain(B, [[cx + s * 8 * W, hy - 5, 4], [cx + s * 18 * W, hy - 10, 3.6], [cx + s * 24 * W, hy - 2, 3.2], [cx + s * 22 * W, hy + 8, 2.4], [cx + s * 17 * W, hy + 10, 1.2]], horn);
  for (let i = 0; i < 5; i++) { const x = cx - 22 + hash2(i, 4, 3) * 44, y = gy - 90 + ((k.f * 3 + i * 7) % 30); if (!B.get(R_(x), R_(y))) B.px(x, y, i % 2 ? hell[3] : hell[1]); }
  halo(B, cx, gy - 44, 44, hell[0], 0.1, 6);
}

// ------------------------------------------------------------------ 11. Fallen Seraph: broken wings + shattered halo
function seraph(k) {
  const { B, gy, R, side, up, br, ph, P } = k;
  const cx = k.cx + (k.q ? 3 : 0); // k.q: native three-quarter
  const W = side ? 0.7 : k.q ? 0.8 : 1, hv = 3 + R_(br);
  const by = gy - hv + 2;
  const white = mkRamp(['#4a4430', '#a09870', '#e0d8b8', '#f8f0d8', '#ffffff']);
  const ash = mkRamp(['#0c0a10', '#26222e', '#4a4452', '#706a78', '#9a94a0']);
  const feather = (s, rx, ry, a, L, rr, pal) => {
    const ex = rx + Math.sin(a) * L * s * W, ey = ry - Math.cos(a) * L;
    cap(B, rx, ry, ex, ey, rr, 0.7, pal);
    B.line(rx + s, ry, ex, ey, pal[4]);
  };
  const wingFull = (s, flap) => { // large drooping wing, ragged, partly corrupted
    const sx = cx + s * 6 * W, sy = by - 42, wx = cx + s * 30 * W, wy = by - 58 + flap * 1.5;
    for (let i = 0; i < 9; i++) {
      if (i === 3 || i === 7) continue;
      const t = i / 8, rx = sx + (wx - sx) * t, ry = sy + (wy - sy) * t;
      feather(s, rx, ry, 2.5 - t * 0.7 + Math.sin(ph * TAU + i) * 0.03, 20 + t * 16 - (i === 5 ? 9 : 0), 4.2 - t * 0.8, i % 3 === 1 ? ash : white);
    }
    cap(B, sx, sy, wx, wy, 3, 2.2, white);
  };
  const wingBroken = (s) => { // stump + hanging shards
    const sx = cx + s * 6 * W, sy = by - 42;
    cap(B, sx, sy, cx + s * 22 * W, by - 56, 3, 2.4, white);
    cap(B, cx + s * 22 * W, by - 56, cx + s * 27 * W, by - 46 + R_(br), 2.4, 1, ash);
    for (let i = 0; i < 4; i++) { const t = i / 3; feather(s, sx + (cx + s * 22 * W - sx) * t, sy + (by - 56 - sy) * t, 2.6 + Math.sin(ph * TAU + i) * 0.05, 14 - i * 2, 3.2, i % 2 ? ash : white); }
    poly(B, [[cx + s * 27 * W, by - 46], [cx + s * 33 * W, by - 40], [cx + s * 27 * W, by - 35]], ash, { base: 2 });
  };
  if (up) { wingFull(-1, br); wingFull(1, br); } else if (side) wingFull(-1, br); else { wingFull(-1, br); wingBroken(1); }
  // gown
  poly(B, [[cx - 9 * W, by - 34], [cx + 9 * W, by - 34], [cx + 14 * W, by - 10], [cx + 10 * W, by - 2 + R_(br)], [cx + 4, by - 6], [cx - 2, by + 0], [cx - 8 * W, by - 4], [cx - 14 * W, by - 12]], white, { base: 2, fn: (x, y, i) => (((x - cx + 60) >> 1) % 3 === 0 ? i - 1 : i) });
  poly(B, [[cx - 9 * W, by - 12], [cx + 9 * W, by - 12], [cx + 12 * W, by - 3], [cx - 11 * W, by - 3]], ash, { base: 1 });
  ball(B, cx, by - 30, 11 * W, 9, goldR, { fn: (x, y, i) => i });
  box(B, cx - 9 * W, by - 20, 18 * W, 3, goldR, { base: 2 });
  if (!up) { B.rect(cx - 1, by - 36, 2, 16, goldR[4]); B.px(cx, by - 30, '#ff4060'); }
  // arms, mace
  const lift = P.raise * 12;
  for (const s of side ? [1] : [-1, 1]) {
    const hx = cx + s * 13 * W + (side ? 6 : 0), hy = by - 20 - (s > 0 ? lift : 0) + R_(P.lunge * 5);
    ball(B, cx + s * 9 * W, by - 34, 5, 4.5, goldR);
    cap(B, cx + s * 9 * W, by - 33, hx, hy, 3, 2.5, white);
    ball(B, hx, hy, 2.5, 2.5, rampOf('#e8c8a8'));
    if (s > 0) {
      stroke(B, [[hx, hy + 6], [hx, hy - 14]], goldR[2], 2);
      ball(B, hx, hy - 17, 4.5, 4.5, goldR); for (let i = 0; i < 4; i++) B.px(hx + [-5, 0, 5, 0][i], hy - 17 + [0, -5, 0, 5][i], goldR[4]);
    }
  }
  // head: dark ash hair behind a pale, readable face (brows, glowing eyes, nose, mouth, tear streak)
  const hy = by - 45, fo = side ? 3 : k.q ? 3 : 0, skin = rampOf('#f4dcc4');
  if (!up) {
    ball(B, cx + fo, hy - 1, 8.4 * W + 0.8, 8.6, ash);
    cap(B, cx - 7 * W + fo, hy - 3, cx - 9 * W + fo, hy + 12, 2.4, 1.2, ash); if (!side) cap(B, cx + 7 * W + fo, hy - 3, cx + 9 * W + fo, hy + 12, 2.4, 1.2, ash);
    ball(B, cx + fo + (side ? 1 : 0), hy + 1, 5.9 * W + 0.7, 6.8, skin);
    const ex = (dx) => cx + dx * W + fo, ey = hy;
    B.rect(ex(-4.5), ey - 3, 4, 1, ash[1]); if (!side) B.rect(ex(1), ey - 3 - (k.q ? 0 : 0), 4, 1, ash[1]);
    eye(B, ex(-4), ey - 1, '#60c8ff', 2, 2, '#20101a'); if (!side) eye(B, ex(2), ey - 1, '#60c8ff', 2, 2, '#20101a');
    B.px(ex(-1) + 1, ey + 2, skin[1]); B.px(ex(-1) + 1, ey + 3, skin[0]);
    B.rect(ex(-2), ey + 5, 4, 1, '#8a3040'); B.px(ex(-2), ey + 5 + (k.f % 2 ? 1 : 0), '#4a1020');
    B.px(ex(-4), ey + 3, '#a0e8ff'); B.px(ex(-4), ey + 4, '#60c8ff');
    // fringe
    for (let i = -2; i <= 2; i++) cap(B, cx + fo + i * 2.8 * W, hy - 6, cx + fo + i * 3 * W, hy - 2 + Math.abs(i) * 0.6, 1.8, 0.6, ash);
  } else {
    ball(B, cx, hy, 7.6, 7.6, ash, { dither: 0.1 }); cap(B, cx, hy, cx + 1, hy + 18, 4, 1.5, ash);
    for (let i = -3; i <= 3; i++) B.line(cx + i * 2, hy - 6, cx + i * 2.4 + (i > 0 ? 1 : 0), hy + 6 + (i % 2 ? 3 : 0), i % 2 ? ash[4] : ash[1]);
    B.line(cx, hy - 7, cx, hy + 14, ash[0]); B.rect(cx - 3, hy + 4, 6, 2, goldR[3]); B.px(cx, hy + 4, goldR[5]);
  }
  // shattered halo
  const hh = by - 62, sh = R_(Math.sin(ph * TAU));
  for (let i = 0; i < 26; i++) {
    const a = i / 26 * TAU; if (i > 8 && i < 12) continue;
    const half = i > 12 ? 2 : -1;
    B.px(cx + 4 + Math.cos(a) * 11 * W, hh + half + sh + Math.sin(a) * 3, i % 3 ? goldR[3] : goldR[4]);
    B.px(cx + 4 + Math.cos(a) * 11 * W, hh + half + sh + Math.sin(a) * 3 + 1, goldR[1]);
  }
  for (let i = 0; i < 3; i++) B.rect(cx - 10 + i * 9 + (k.f % 2), hh + 7 + ((k.f + i) % 4) * 2, 2, 2, goldR[3]);
  for (let i = 0; i < 5; i++) { const x = cx - 28 + hash2(i, 2, 5) * 56, y = by - 50 + ((k.f * 5 + i * 9) % 46); if (!B.get(R_(x), R_(y))) { B.px(x, y, '#f8f0d8'); B.px(x + 1, y + 1, '#a09870'); } }
}

// ------------------------------------------------------------------ 12. Demiurge: cosmic multi-armed god
function demiurge(k) {
  const { B, cx, gy, R, side, up, br, ph, P } = k;
  const W = side ? 0.75 : k.q ? 0.86 : 1, qo = k.q ? 3 : 0; // q: native three-quarter, body turned toward the right
  const void_ = ['#05021a', '#140a48', '#2e1a80', '#5a38b8', '#9a70f0', '#f0e0ff'];
  const gold = goldR;
  const hy0 = gy - 68 + R_(br);
  const star = (x, y, i) => { const h = hash2(x, y, 7), t = (k.f + ((x * 3 + y) % 4)) % 4; return h < 0.05 ? (t === 0 ? 5 : 4) : (h < 0.2 ? 3 : (hash2(x >> 2, y >> 2, 3) < 0.3 ? i + 1 : i)); };
  const ring = (tilt, rx, ry, front) => {
    for (let i = 0; i < 44; i++) {
      const a = i / 44 * TAU + ph * TAU * (tilt > 0 ? 1 : -1) * 0.25;
      const s = Math.sin(a); if ((s > 0) !== front) continue;
      const x = cx + qo + Math.cos(a) * rx * W, y = gy - 44 + s * ry + Math.cos(a) * tilt;
      B.px(x, y, front ? gold[3] : gold[1]); if (front) B.px(x, y + 1, gold[1]);
      if (i % 11 === 0) B.px(x, y - 1, '#ffffff');
    }
  };
  ring(10, 34, 7, false); ring(-12, 28, 11, false);
  // rays behind head
  for (let i = 0; i < 14; i++) { const a = -Math.PI * 0.95 + i * (Math.PI * 0.95 / 6.5) - 0.0; const L = 8 + (i % 2) * 5; stroke(B, [[cx + qo + Math.cos(a) * 11 * W, hy0 + Math.sin(a) * 11], [cx + qo + Math.cos(a) * (11 + L) * W, hy0 + Math.sin(a) * (11 + L)]], i % 2 ? gold[2] : gold[4]); }
  // lower body: void robe
  poly(B, [[cx + qo - 14 * W, gy - 52], [cx + qo + 14 * W, gy - 52], [cx + qo + 22 * W, gy - 18], [cx + qo + 12 * W, gy - 4 + R_(br)], [cx + qo, gy - 12], [cx + qo - 12 * W, gy - 4 - R_(br)], [cx + qo - 22 * W, gy - 18]], void_, { base: 2, fn: star });
  // arms: three articulated pairs (shoulder, upper arm, elbow, forearm, bracer, hand with fingers), veined with light
  const armV = [[[14, -9], [9, -16]], [[18, 2], [16, -6]], [[13, 9], [9, 14]]];
  const glowC = ['#f0e0ff', '#c8a8ff'];
  const limbFn = (x, y, i) => { const h = hash2(x, y, 7); return h < 0.05 ? 5 : (h < 0.16 ? Math.min(5, i + 1) : i); };
  for (const s of k.q ? [-1, 1] : [1]) void s;
  const armOrder = []; for (let row = 2; row >= 0; row--) for (const s of k.q ? [-1, 1] : [-1, 1]) armOrder.push([row, s]);
  armOrder.sort((a, b) => (k.q ? (a[1] - b[1]) : 0) || 0); // far (left) arms are painted first in three-quarter view
  for (const [row, s] of armOrder) {
    if (side && s < 0 && row === 2) continue;
    const AS = k.q ? (s > 0 ? 1.2 : 0.7) : 1; // near arms reach out further, far arms foreshorten
    const [u0, f0] = armV[row], u = [u0[0] * AS, u0[1]], f = [f0[0] * AS, f0[1]];
    const sway = Math.sin(ph * TAU + row * 2 + s) * 1.2;
    const sx = cx + qo + s * (11 - row) * W, sy = gy - 60 + row * 6;
    const ex = sx + s * u[0] * W, ey = sy + u[1] + sway;
    const lift = row === 0 ? P.raise * 9 : row === 1 ? P.raise * 4 : 0;
    const hx = ex + s * f[0] * W, hy = ey + f[1] - lift + P.lunge * 3 + sway;
    chain(B, [[sx, sy, 5.6], [ex, ey, 4.4]], void_, { fn: limbFn, bias: 0.12 });
    chain(B, [[ex, ey, 4.0], [hx, hy, 3.0]], void_, { fn: limbFn, bias: 0.12 });
    B.line(sx, sy - 2, ex, ey - 2, void_[3]); B.line(ex, ey - 2, hx, hy - 2, void_[3]);
    // glowing vein along the arm
    B.line(sx, sy, ex, ey, void_[4]); B.line(ex, ey, hx, hy, void_[4]);
    B.px((sx + ex) / 2, (sy + ey) / 2, '#ffffff'); B.px((ex + hx) / 2, (ey + hy) / 2, glowC[(k.f + row) % 2]);
    // joints + bracer
    ball(B, sx, sy, 5.4, 5, gold); ball(B, sx - s, sy - 3, 3.2, 2.2, gold, { bias: 0.15 });
    ball(B, ex, ey, 3.2, 3.2, gold); B.px(ex - 1, ey - 1, '#ffffff');
    const wx = hx + (ex - hx) * 0.3, wy = hy + (ey - hy) * 0.3;
    cap(B, wx, wy, wx + (ex - wx) * 0.3, wy + (ey - wy) * 0.3, 3.6, 3.6, gold);
    // hand: palm + 4 fingers fanned along the forearm direction
    const ang = Math.atan2(hy - ey, (hx - ex) * s);
    ball(B, hx, hy, 3.8, 3.5, gold);
    for (let q = 0; q < 4; q++) {
      const a = ang + (q - 1.5) * 0.42 + (row === 0 ? -P.raise * 0.3 : 0);
      const fl = 5 - (q === 0 || q === 3 ? 1 : 0) + (q === 1 || q === 2 ? 0.6 : 0);
      cap(B, hx + s * Math.cos(a) * 2, hy + Math.sin(a) * 2, hx + s * Math.cos(a) * (2 + fl), hy + Math.sin(a) * (2 + fl), 1.2, 0.6, gold);
      B.px(hx + s * Math.cos(a) * (2 + fl), hy + Math.sin(a) * (2 + fl), '#ffffff');
    }
    // radiant orb floating above the upper hands
    if (row === 0) {
      const pul = 0.5 + 0.5 * Math.sin(ph * TAU + s);
      const ox = hx + s * 1, oy = hy - 8;
      halo(B, ox, oy, 7, '#a888ff', 0.35, 3 + row);
      ball(B, ox, oy, 2.6 + pul * 0.8, 2.6 + pul * 0.8, ['#c8b0ff', '#e0d0ff', '#ffffff', '#ffffff', '#ffffff', '#ffffff']);
    }
  }
  // torso
  ball(B, cx + qo, gy - 52, 15 * W, 20, void_, { fn: star });
  if (!up) { const pul = 0.5 + 0.5 * Math.sin(ph * TAU); halo(B, cx + qo, gy - 52, 11, '#8060ff', 0.25, 4); ball(B, cx + qo + (k.q ? 2 : 0), gy - 52, 5, 5, ['#f0e0ff', '#f0e0ff', '#ffffff', '#ffffff', '#ffffff', '#ffffff'], { bias: pul * 0.2 }); }
  else { stroke(B, [[cx + qo - 6, gy - 66], [cx + qo, gy - 58], [cx + qo + 6, gy - 66]], gold[3]); B.rect(cx + qo - 1, gy - 58, 2, 14, gold[2]); }
  // head: faceless golden mask
  const fo = side ? 4 : k.q ? qo + 2 : 0;
  ball(B, cx + fo, hy0, 9 * W + 1, 10, gold);
  if (!up) { B.rect(cx - 1 + fo + (k.q ? 2 : 0), hy0 - 5, 2, 9, '#fff8e0'); B.rect(cx - 5 * W + fo, hy0 - 1, 10 * W, 1, '#ffffff'); }
  for (let i = -2; i <= 2; i++) poly(B, [[cx + i * 3 + fo - 2, hy0 - 9], [cx + i * 3 + fo, hy0 - 13 - (i === 0 ? 2 : 0)], [cx + i * 3 + fo + 2, hy0 - 9]], gold, { base: 3 });
  ring(10, 34, 7, true); ring(-12, 28, 11, true);
  for (let i = 0; i < 8; i++) { const x = cx - 40 + hash2(i, 2, 8) * 80, y = gy - 90 + hash2(i, 5, 8) * 80; if (!B.get(R_(x), R_(y)) && (k.f + i) % 3 === 0) B.px(x, y, i % 2 ? '#ffffff' : void_[4]); }
  halo(B, cx, gy - 50, 46, void_[1], 0.12, 9);
}

// ------------------------------------------------------------------ 13. Sloth Colossus: sleeping moss-covered mountain
function sloth(k) {
  const { B, cx, gy, R, side, up, br, ph, P } = k;
  const W = side ? 0.7 : 1;
  const stone = mkRamp([mix(R[0], '#202028', 0.3), mix(R[1], '#605c58', 0.4), mix(R[2], '#8a8478', 0.5), mix(R[3], '#b0a898', 0.5), mix(R[4], '#d8d0c0', 0.5)]);
  const grain = (x, y, i) => (hash2(x >> 1, y >> 1, 4) < 0.1 ? i - 1 : (hash2(x, y, 8) < 0.04 ? i + 1 : i));
  const bre = R_(br * 0.8);
  // legs
  for (const s of [-1, 1]) { ball(B, cx + s * 22 * W, gy - 12, 14 * W, 12, stone, { fn: grain }); }
  // arms dragging to ground
  const arm = (s) => {
    const x0 = cx + s * 30 * W, y0 = gy - 50;
    chain(B, [[x0, y0, 11], [cx + s * 38 * W, gy - 28 + bre, 9], [cx + s * 38 * W, gy - 8, 8]], stone, { fn: grain });
    box(B, cx + s * 38 * W - 9, gy - 10, 18, 10, stone, { fn: grain });
    for (let i = 0; i < 4; i++) B.rect(cx + s * 38 * W - 7 + i * 4, gy - 2, 3, 2, stone[0]);
  };
  arm(-1); if (!side) arm(1);
  // shell body
  ball(B, cx, gy - 38 + bre, 34 * W, 29, stone, { fn: grain, dither: 0.08 });
  // carapace plates
  for (let i = 0; i < 5; i++) { const a = -0.8 + i * 0.4; stroke(B, [[cx + Math.sin(a) * 6 * W, gy - 70], [cx + Math.sin(a) * 30 * W, gy - 52 + Math.abs(a) * 18], [cx + Math.sin(a) * 36 * W, gy - 28]], stone[0]); }
  cracks(B, cx, gy - 44, 4, 12, 17, stone[0], null, [60, 36]);
  // moss
  for (let i = 0; i < 70; i++) { const a = hash2(i, 1, 6) * TAU, r = Math.sqrt(hash2(i, 2, 6)); const x = cx + Math.cos(a) * 34 * r * W, y = gy - 46 - Math.abs(Math.sin(a)) * 26 * r + 8; if (B.get(R_(x), R_(y)) && y < gy - 36) { B.rect(x, y, 2 + (i % 3), 2, leafR[1 + (i % 3)]); } }
  // tree on its back
  const tx = cx + 14 * W;
  chain(B, [[tx, gy - 58, 4], [tx + 2, gy - 68, 3], [tx, gy - 74, 2]], [stone[0], '#4a3018', '#6a4a28', '#8a6a3a', '#a88848', '#c8a868']);
  for (const [dx, dy, r] of [[-7, -2, 8], [6, 0, 8], [0, -8, 9]]) ball(B, tx + dx + R_(br * 0.7), gy - 77 + dy, r, r * 0.8, leafR, { dither: 0.25 });
  if (!up) {
    // sunken head with closed eyelids
    const fo = side ? 8 : 0, hy = gy - 38 + bre;
    ball(B, cx + fo, hy, 13 * W, 11, stone, { fn: grain });
    ball(B, cx + fo, hy - 8, 15 * W, 5, stone, { bias: 0.1 });
    for (const s of side ? [1] : [-1, 1]) { B.rect(cx + s * 6 * W + fo - 3, hy - 1, 6, 2, stone[0]); B.rect(cx + s * 6 * W + fo - 3, hy + 1, 6, 1, stone[4]); B.rect(cx + s * 6 * W + fo - 2, hy + 2, 4, 1, stone[1]); }
    B.rect(cx - 4 + fo, hy + 6, 8, 2, stone[0]);
    const drip = (k.f % 4); B.px(cx + 3 + fo, hy + 8 + drip, '#a8d8f0'); B.px(cx + 3 + fo, hy + 9 + drip, '#d8f0ff');
    // Zzz
    for (let i = 0; i < 3; i++) { const z = (ph + i / 3) % 1, x = cx + 18 * W + fo + z * 16, y = gy - 62 - z * 24, sz = 2 + i; B.rect(x, y, sz, 1, '#d8e4ff'); B.line(x + sz - 1, y, x, y + sz - 1, '#b8c8f0'); B.rect(x, y + sz - 1, sz, 1, '#d8e4ff'); }
  } else {
    for (let i = 0; i < 3; i++) ball(B, cx - 16 + i * 16, gy - 24 + (i % 2) * 6, 9, 5, stone, { fn: grain });
  }
  void P;
}

// ------------------------------------------------------------------ 14. Pride Echo: mirrored fallen angel of shards
function pride(k) {
  const { B, gy, R, side, up, br, ph, P } = k;
  const q = k.q, cx = k.cx + (q ? 2 : 0);
  const W = side ? 0.75 : q ? 0.86 : 1, hv = 1 + R_(br * 1.2), by = gy - hv;
  const mirror = mkRamp(['#506078', '#98a8c0', '#d8e4f4', '#f0f8ff', '#ffffff']);
  const dusk = mkRamp(['#120820', '#2a1448', '#4a2a7a', '#7a50b0', '#a888e0']);
  const shard = (pts, c) => { poly(B, pts, mirror, { base: c, fn: (x, y, i) => (((x + y) % 7 === 0) ? i + 1 : ((x - y + 40) % 9 === 0 ? i - 1 : i)) }); };
  halo(B, cx, by - 30, 34, '#88a8ff', 0.4, 6);
  // wings of mirror shards (wide), dark violet underlayer for a strong silhouette
  for (const s of side ? [-1] : [-1, 1]) for (let i = 0; i < 7; i++) {
    const a = 0.4 + i * 0.3 + Math.sin(ph * TAU + i) * 0.03, L = 31 - i * 1.8 - (i % 2) * 5;
    const sx = cx + s * 6 * W, sy = by - 33, ex = sx + Math.sin(a) * L * s * W, ey = sy - Math.cos(a) * L * 0.9;
    const nx = Math.cos(a) * 4 * s, ny = Math.sin(a) * 4;
    const pts = [[sx, sy], [(sx + ex) / 2 + nx, (sy + ey) / 2 - ny], [ex, ey], [(sx + ex) / 2 - nx, (sy + ey) / 2 + ny]];
    poly(B, pts.map(([x, y]) => [x + s, y + 1]), dusk, { base: 2 });
    shard(pts, i % 2 ? 2 : 3);
    B.line(sx, sy, ex, ey, mirror[5]);
  }
  // tattered cape (deep violet with gold hem)
  poly(B, [[cx - 10 * W, by - 30], [cx + 10 * W, by - 30], [cx + 17 * W, by - 3], [cx + 6, by - 7 + R_(br)], [cx, by - 1], [cx - 6, by - 7 - R_(br)], [cx - 17 * W, by - 3]], dusk, { base: 2, fn: (x, y, i) => ((x >> 1) % 2 ? i : i - 1) });
  stroke(B, [[cx - 17 * W, by - 3], [cx - 6, by - 7], [cx, by - 1], [cx + 6, by - 7], [cx + 17 * W, by - 3]], goldR[2]);
  // legs: greaves + boots
  for (const s of side ? [1] : [-1, 1]) {
    box(B, cx + s * 4.5 * W - 3, by - 17, 6, 14, mirror, { base: 2 });
    B.rect(cx + s * 4.5 * W - 3, by - 11, 6, 1, goldR[2]);
    box(B, cx + s * 4.5 * W - 3.5 + (side ? 1 : 0), by - 3, 7, 3, goldR, { base: 2 });
  }
  // torso armor with cuirass + faulds
  ball(B, cx, by - 25, 11 * W, 12, mirror);
  poly(B, [[cx - 10 * W, by - 17], [cx + 10 * W, by - 17], [cx + 9 * W, by - 12], [cx, by - 9], [cx - 9 * W, by - 12]], mirror, { base: 2 });
  B.rect(cx - 10 * W, by - 18, 20 * W, 2, goldR[2]);
  if (!up) {
    halo(B, cx, by - 26, 7, '#ff6070', 0.5, 2);
    ball(B, cx + (q ? 1 : 0), by - 26, 3, 3, ['#8a2a30', '#c04048', '#ff6070', '#ff9aa0', '#fff', '#fff']); B.rect(cx + (q ? 1 : 0), by - 34, 1, 5, goldR[3]); B.rect(cx - 6 * W, by - 31, 12 * W, 1, goldR[2]);
    B.line(cx - 7 * W, by - 24, cx - 3 * W, by - 33, mirror[5]);
  }
  else { stroke(B, [[cx - 4, by - 32], [cx, by - 22], [cx + 4, by - 32]], mirror[1]); B.rect(cx, by - 32, 1, 14, mirror[1]); B.rect(cx - 5, by - 27, 10, 1, goldR[2]); }
  // pauldrons with spikes
  for (const s of side ? [1] : [-1, 1]) {
    const px = cx + s * 12 * W, py = by - 32;
    ball(B, px, py, 5.8, 5, goldR);
    poly(B, [[px - 2, py - 3], [px + s * 4, py - 13], [px + s * 5, py - 2]], mirror, { base: 3 });
  }
  // arms: right grips the greatsword (screen right), left opens a shard orb
  const hy = by - 20 - R_(P.raise * 9) + R_(P.lunge * 4);
  const bx = cx + (side ? 9 : q ? 18 : 17);
  for (const s of side ? [1] : [-1, 1]) {
    const hx = s > 0 ? bx : cx - 15 * W;
    const hh = s > 0 ? hy : by - 24 - R_(P.raise * 6) + (P.orbs ? -2 : 0);
    cap(B, cx + s * 11 * W, by - 31, hx, hh, 3.2, 2.8, mirror);
    ball(B, hx, hh, 3.4, 3.4, goldR);
    if (s < 0 && !up) { halo(B, hx, hh - 8, 8 + P.orbs * 3, '#c8e0ff', 0.5, 4); shard([[hx - 3, hh - 5], [hx, hh - 14], [hx + 3, hh - 5], [hx, hh - 3]], 4); }
  }
  const top = hy - 1 - 33 - R_(P.raise * 2);
  halo(B, bx, (top + hy) / 2, 16, '#a8c8ff', 0.3, 7);
  poly(B, [[bx - 3.5, hy - 6], [bx + 3.5, hy - 6], [bx + 2.5, top + 5], [bx, top], [bx - 2.5, top + 5]], mirror, { base: 3 });
  B.line(bx - 3, hy - 6, bx - 2, top + 5, mirror[0]); B.line(bx + 3, hy - 6, bx + 2, top + 5, mirror[1]); B.line(bx - 3, hy - 6, bx, top, mirror[0]); B.line(bx, hy - 6, bx, top + 5, mirror[5]);
  B.rect(bx - 7, hy - 4, 15, 2, goldR[2]); B.rect(bx - 1, hy - 3, 3, 8, goldR[1]); B.rect(bx - 1, hy + 5, 3, 2, goldR[3]);
  // head
  const fy = by - 40, fo = side ? 2 : q ? 2 : 0;
  ball(B, cx + fo, fy, 6 * W + 0.8, 6.8, rampOf('#f0e4d8'));
  if (!up) {
    B.rect(cx - 3.5 * W + fo, fy - 1, 3, 1, goldR[4]); if (!side) B.rect(cx + 1 + fo, fy - 1, 3, 1, goldR[4]); B.rect(cx - 1 + fo, fy + 3, 3, 1, '#a07068');
    B.px(cx - 2 * W + fo, fy, '#ff6070'); if (!side) B.px(cx + 2 + fo, fy, '#ff6070');
    B.rect(cx - 5 * W + fo, fy - 5, 10 * W, 1, goldR[1]);
  } else {
    // back of the head: swept-back pale hair with strand highlights, a gold nape clasp and the crown's rear band
    const hair = rampOf('#c8b8d8');
    ball(B, cx + fo, fy + 1, 6.4 * W + 0.8, 7, hair, { dither: 0.12 });
    for (let i = -2; i <= 2; i++) B.line(cx + fo + i * 2 * W, fy - 4, cx + fo + i * 2.6 * W, fy + 6, i % 2 ? hair[4] : hair[1]);
    cap(B, cx + fo, fy + 4, cx + fo + 1, fy + 12, 3.2, 1.2, hair);
    B.rect(cx + fo - 2, fy + 5, 4, 2, goldR[3]); B.px(cx + fo, fy + 5, '#ff6070');
  }
  // crown: tall regal spikes
  box(B, cx - 7 * W + fo, fy - 7, 14 * W, 2, goldR, { base: 2 });
  for (let i = -2; i <= 2; i++) poly(B, [[cx + i * 3.2 * W + fo - 1.6, fy - 7], [cx + i * 3.2 * W + fo, fy - 13 - (2 - Math.abs(i)) * 1.5], [cx + i * 3.2 * W + fo + 1.6, fy - 7]], goldR, { base: 3 });
  // floating shards
  for (let i = 0; i < 4; i++) {
    const a = ph * TAU * 0.5 + i * 1.57, x = cx + Math.cos(a) * 28, y = by - 28 + Math.sin(a * 2) * 12 - i * 2;
    shard([[x - 2, y + 3], [x, y - 4], [x + 2, y + 2]], 3); B.px(x, y - 3, '#ffffff');
  }
}

// ------------------------------------------------------------------ 15. Gluttony Maw: giant bloated mouth
function gluttony(k) {
  const { B, cx, gy, R, side, up, br, ph, P } = k;
  const W = side ? 0.75 : 1, bre = R_(br * 1.2);
  const acid = '#d8ff50', flesh = mkRamp(['#3a0a18', '#7a1a30', '#b83a50', '#e87080', '#ffb0b8']);
  const wart = (x, y, i) => (hash2(x, y, 12) < 0.03 ? i + 2 : (((x >> 1) + (y >> 1)) % 5 === 0 && hash2(x, y, 3) < 0.4 ? i - 1 : i));
  // legs + arms
  for (const s of [-1, 1]) ball(B, cx + s * 24 * W, gy - 8, 12 * W, 8, R, { fn: wart });
  // body
  ball(B, cx, gy - 36 + bre * 0 , 38 * W, 33 + bre * 0.5, R, { fn: wart, dither: 0.12 });
  // fat rolls
  for (let i = 0; i < 3; i++) { const y = gy - 24 + i * 6; stroke(B, [[cx - 34 * W + i * 4, y + 3], [cx - 12 * W, y + 5], [cx, y + 6], [cx + 14 * W, y + 5], [cx + 34 * W - i * 4, y + 2]], R[0]); }
  if (!up) {
    // mouth
    const op = 13 + R_(P.open * 7) + (k.anim === 'idle' ? R_(br * 1) : 0);
    const mw = 25 * W, my = gy - 36 + (side ? 0 : 0);
    const fo = side ? 8 : 0;
    ball(B, cx + fo, my, mw, op, [flesh[0], flesh[0], flesh[1], flesh[1], flesh[2], flesh[2]]);
    // throat dark
    ball(B, cx + fo, my - 2, mw * 0.7, op * 0.65, ['#10020a', '#10020a', '#10020a', '#1c0410', '#1c0410', '#1c0410']);
    // tongue
    ball(B, cx + fo + 2, my + op * 0.45 + R_(br), mw * 0.6, op * 0.5, flesh);
    B.line(cx + fo, my + op * 0.2, cx + fo + 4, my + op * 0.7, flesh[0]);
    // teeth
    const bone = ['#807060', '#c8bca0', '#e8e0c8', '#f4f0e0', '#fffff0', '#fff'];
    for (let i = -4; i <= 4; i++) {
      const x = cx + fo + i * mw / 4.6, t = Math.sqrt(Math.max(0, 1 - (i / 4.6) ** 2));
      const yt = my - op * t, yb = my + op * t;
      poly(B, [[x - 2.5, yt - 1], [x + 2.5, yt - 1], [x + (i % 2 ? 0.5 : -0.5), yt + 5 + (i % 2) * 2]], bone, { base: 3 });
      poly(B, [[x - 2, yb + 1], [x + 2, yb + 1], [x + (i % 2 ? -0.5 : 0.5), yb - 4 - ((i + 1) % 2) * 2]], bone, { base: 2 });
    }
    // drool
    for (let i = 0; i < 3; i++) { const x = cx + fo + (i - 1) * 12 * W, y0 = my + op + 2, l = 3 + ((k.f + i * 2) % 4) * 2; B.rect(x, y0, 1, l, acid); B.px(x, y0 + l, '#fff8c0'); }
    // eyes on top
    for (const dx of side ? [8, 18] : [-16, 0, 16]) { const ex = cx + dx * W, ey = gy - 66 + (Math.abs(dx) > 10 ? 4 : 0); ball(B, ex, ey, 4.5, 4, [R[0], R[3], '#f8ffd0', '#fff', '#fff', '#fff']); B.rect(ex - 1, ey - 1, 3, 3, '#a02020'); B.px(ex, ey, '#000'); }
    // brow
    stroke(B, [[cx - 22 * W, gy - 70], [cx - 6 * W, gy - 72], [cx + 6 * W, gy - 72], [cx + 22 * W, gy - 70]], R[0], 2);
    // stubby arms with cutlery
    for (const s of side ? [1] : [-1, 1]) {
      const hx = cx + s * 37 * W + (side ? 10 : 0), hy = gy - 38 - R_(P.raise * 14);
      cap(B, cx + s * 30 * W, gy - 46, hx, hy, 6, 5, R, { fn: wart }); ball(B, hx, hy + 2, 5, 5, R);
      stroke(B, [[hx, hy - 2], [hx, hy - 16]], goldR[3], 2); if (s < 0) { for (let i = -1; i <= 1; i++) B.line(hx + i * 2, hy - 16, hx + i * 2, hy - 21, goldR[4]); } else poly(B, [[hx, hy - 16], [hx + 5, hy - 12], [hx, hy - 24]], [goldR[1], goldR[2], '#d8d8e8', '#f0f0fa', '#fff', '#fff'], { base: 3 });
    }
  } else {
    for (const dx of [-18, 0, 18]) ball(B, cx + dx * W, gy - 58 + Math.abs(dx) * 0.2, 9, 7, R, { fn: wart });
    for (let i = 0; i < 7; i++) poly(B, [[cx + (i - 3) * 7 * W - 2, gy - 68 + Math.abs(i - 3) * 2], [cx + (i - 3) * 7 * W, gy - 76 + Math.abs(i - 3) * 2], [cx + (i - 3) * 7 * W + 2, gy - 68 + Math.abs(i - 3) * 2]], R, { base: 3 });
    for (const s of [-1, 1]) cap(B, cx + s * 34 * W, gy - 44, cx + s * 38 * W, gy - 28, 6, 5, R, { fn: wart });
    chain(B, [[cx, gy - 12, 5], [cx + 8, gy - 4, 3.5], [cx + 16, gy - 8 + R_(br), 2]], R);
  }
  // burp gas
  if (P.open > 0.4) for (let i = 0; i < 6; i++) B.rect(cx + (side ? 20 : 0) - 14 + i * 5, gy - 56 - ((k.f * 3 + i * 4) % 14), 3, 3, i % 2 ? acid : '#8ac830');
  halo(B, cx, gy - 36, 48, '#406a10', 0.08, 5);
}

export const BOSS_DRAW_B = { ignarok, baalzeth, fallen_seraph: seraph, demiurge, sloth_colossus: sloth, pride_echo: pride, gluttony_maw: gluttony };
void chain; void eye; void rampOf; void halo;
