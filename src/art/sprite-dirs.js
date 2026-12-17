// 8-way facing support for sprite sheets. Sheet rows are DIRS8; the generators natively draw three facings
// (down = front, up = back, side = profile facing RIGHT). The two three-quarter views are built by a row-wise
// "turn" of front/back + profile (see quarterView) and the three left-facing rows are exact mirrors of the right ones.
import { Buf } from './sprite-buf.js';

export const DIRS8 = ['down', 'down_right', 'right', 'up_right', 'up', 'up_left', 'left', 'down_left'];
/** legacy 3-way names -> 8-way row */
export const LEGACY_DIR = { side: 'right', 'down-right': 'down_right', 'up-right': 'up_right', 'up-left': 'up_left', 'down-left': 'down_left' };

const ANG_DIR = ['right', 'down_right', 'down', 'down_left', 'left', 'up_left', 'up', 'up_right'];
/** Facing name from a screen-space angle (atan2(dy,dx), y down). 0 = right, +90deg = down. */
export function dirFromAngle(a) {
  const i = ((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8;
  return ANG_DIR[i];
}
/** Facing name from a movement/aim vector. */
export const dirFromVec = (dx, dy) => dirFromAngle(Math.atan2(dy, dx));
/** unit vector of a facing name */
export function vecFromDir(d) { const i = ANG_DIR.indexOf(d); const a = (i < 0 ? 2 : i) * Math.PI / 4; return [Math.cos(a), Math.sin(a)]; }

const extents = (B) => {
  const L = new Int16Array(B.h).fill(-1), R = new Int16Array(B.h).fill(-1);
  for (let y = 0; y < B.h; y++) {
    let l = -1, r = -1; const o = y * B.w;
    for (let x = 0; x < B.w; x++) if (B.d[o + x]) { if (l < 0) l = x; r = x; }
    L[y] = l; R[y] = r;
  }
  return { L, R };
};

const dim = (v, k) => (0xff000000 | (Math.round(((v >> 16) & 255) * k) << 16) | (Math.round(((v >> 8) & 255) * k) << 8) | Math.round((v & 255) * k)) >>> 0;

/**
 * Three-quarter view facing RIGHT. The frontal (or back) view is turned: each row is re-sampled to a narrower width
 * (blend of frontal and profile width), the silhouette is shifted toward the facing side with the head turned further than
 * the feet, near-side pixels of the profile (weapon arm, nose, hood tip) are overlaid, and the far edge is darkened for volume.
 */
export function quarterView(front, side, back = false) {
  if (front.nq) return front.nq; // hand-drawn native three-quarter view carried by the front/back buffer (bosses)
  const w = front.w, h = front.h, o = new Buf(w, h);
  const ef = extents(front), es = extents(side);
  let y0 = -1, y1 = 0;
  for (let y = 0; y < h; y++) if (ef.L[y] >= 0) { if (y0 < 0) y0 = y; y1 = y; }
  if (y0 < 0) return o;
  const H = Math.max(1, y1 - y0);
  for (let y = y0; y <= y1; y++) {
    let lf = ef.L[y], rf = ef.R[y]; if (lf < 0) continue;
    let ls = es.L[y], rs = es.R[y]; if (ls < 0) { ls = lf; rs = rf; }
    const wf = rf - lf + 1, ws = rs - ls + 1;
    const longBody = ws >= wf * 1.25 && !back; // quadrupeds / serpents: a turned long body is mostly its profile, foreshortened
    const ww = Math.max(2, Math.round(longBody ? ws * 0.74 + wf * 0.26 : wf * 0.74 + Math.min(ws, wf) * 0.26));
    const top = 1 - (y - y0) / H;
    const turn = back ? 0.4 + top * 0.9 : 0.5 + top * 1.4;
    const cen = (lf + rf + 1) / 2 + turn;
    const l = Math.round(cen - ww / 2);
    for (let i = 0; i < ww; i++) {
      const u = (i + 0.5) / ww;
      const xf = longBody ? ls + Math.floor(u * ws) : lf + Math.floor(u * wf);
      let v = longBody ? side.d[y * w + xf] : front.d[y * w + xf];
      // profile overlay on the near (facing) third: weapon arm, face edge
      if (u > 0.66) { const xs = ls + Math.floor(((u - 0.66) / 0.34 * 0.4 + 0.6) * ws); const ps = side.d[y * w + Math.min(rs, xs)]; if (ps && !v) v = ps; }
      if (!v) continue;
      if (i <= 0 && ww > 5) v = dim(v, 0.82);
      const x = l + i; if (x < 0 || x >= w) continue;
      o.d[y * w + x] = v;
    }
  }
  return o;
}
