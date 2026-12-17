// Visuals for the per-skill special mechanics (mark, lifetap, split, boomerang, chain, ricochet, explode, root, sunder ...).
import { TAU, clamp, ease, px, pline, pdisc, pring, C, fn, gring, star } from './common.js';
import { Blast, Ring, Flash, Rays, Bolt } from '../../shapes.js';

/** effect that follows a monster `mo`; d(ctx, X, Y, f, mo) gets the monster's screen position */
export function follow(m, mo, dur, el, d, ramp) {
  return fn(m, { x: mo.x, y: mo.y, el, ramp, dur, draw: (ctx, sx, sy, f, ox, oy) => { if (mo.dead && f.t < dur - 0.2) f.t = Math.max(f.t, dur - 0.2); d(ctx, Math.round(mo.x - ox), Math.round(mo.y - oy), f, mo); } });
}
/** monsters the game would chain/ricochet to (nearest unhit within range) */
export function jumpTargets(g, first, jumps, range) {
  const seen = new Set([first]), out = []; let from = first;
  for (let j = 0; j < jumps; j++) { let best = null, bd = range; for (const q of g.monsters) { if (q.dead || q.ally || q.invuln || seen.has(q)) continue; const d = Math.hypot(q.x - from.x, q.y - from.y); if (d < bd) { bd = d; best = q; } } if (!best) break; seen.add(best); out.push([from, best]); from = best; }
  return out;
}
/** live link between two monsters drawn by d(ctx, x0,y0,x1,y1, f) for `dur` s, starting after `delay` */
export function link(m, a, b, delay, dur, el, d, ramp) {
  m.later(delay, () => fn(m, { x: a.x, y: a.y, el, ramp, dur, draw: (ctx, sx, sy, f, ox, oy) => d(ctx, a.x - ox, a.y - oy - 4, b.x - ox, b.y - oy - 4, f) }));
}
/** green/red life beads flowing from a monster to the player */
export function leech(g, mo, cols = ['#ff4860', '#ffc0c8'], dur = 0.7) {
  const p = g.player; fn(g.fxm, { x: mo.x, y: mo.y, el: 'blood', dur, draw: (ctx, sx, sy, f, ox, oy) => { const x0 = mo.x - ox, y0 = mo.y - oy - 4, x1 = p.x - ox, y1 = p.y - oy - 10, mx = (x0 + x1) / 2, my = Math.min(y0, y1) - 16;
    for (let i = 0; i < 7; i++) { const t = clamp(f.t / dur * 1.4 - i * 0.09); if (t <= 0 || t >= 1) continue; const a = (1 - t) ** 2, b = 2 * (1 - t) * t, c = t * t; ctx.globalAlpha = 1; px(ctx, a * x0 + b * mx + c * x1 - 1, a * y0 + b * my + c * y1 - 1, i % 2 ? 2 : 3, cols[i % 2]); }
    if (f.t > dur * 0.65) { const u = (f.t - dur * 0.65) / (dur * 0.35); ctx.globalAlpha = 1 - u; pline(ctx, x1 - 3, y1 - 8 - u * 6, x1 + 3, y1 - 8 - u * 6, 1, '#7aff7a'); pline(ctx, x1, y1 - 11 - u * 6, x1, y1 - 5 - u * 6, 1, '#7aff7a'); ctx.globalAlpha = 1; } } });
}
/** pops a short spray of `n` rays from a hit foe toward the three split directions */
export function splitRays(g, mo, pr, kind) {
  const a0 = Math.atan2(mo.y - g.player.y, mo.x - g.player.x), n = pr.sk.mech.n;
  fn(g.fxm, { x: mo.x, y: mo.y - 4, el: pr.el, dur: 0.3, draw: (ctx, x, y, f) => { const k = f.k, e = ease.out(k); ctx.globalAlpha = 1 - k * k;
    for (let i = 0; i < n; i++) { const a = a0 + (i - (n - 1) / 2) * 0.7, L = 6 + 22 * e, X = x + Math.cos(a) * L, Y = y + Math.sin(a) * L;
      if (kind === 'arrow') { pline(ctx, x + Math.cos(a) * 4, y + Math.sin(a) * 4, X, Y, 1, '#d8d8e8'); pline(ctx, X, Y, X - Math.cos(a - 0.6) * 4, Y - Math.sin(a - 0.6) * 4, 1, '#fff'); pline(ctx, X, Y, X - Math.cos(a + 0.6) * 4, Y - Math.sin(a + 0.6) * 4, 1, '#fff'); }
      else if (kind === 'drop') { pdisc(ctx, X, Y, 2 + (1 - k) * 2, '#6ac838'); px(ctx, X - 1, Y - 1, 1, '#f0ffc0'); pline(ctx, x, y, X - Math.cos(a) * 4, Y - Math.sin(a) * 4, 1, '#2a7a20'); }
      else if (kind === 'wind') { pring(ctx, x + Math.cos(a) * L * 0.5, y + Math.sin(a) * L * 0.5, L * 0.5, '#c0fff0', 1.2, 1, L * 0.5, a - 1.3, a - 0.3); px(ctx, X, Y, 2, '#fff'); }
      else if (kind === 'chip') { ctx.fillStyle = i % 2 ? '#a88050' : '#d8b878'; ctx.fillRect(Math.round(X - 2), Math.round(Y - 2 + (k * k) * 8), 4, 3); ctx.fillStyle = '#2a1c10'; ctx.fillRect(Math.round(X), Math.round(Y + (k * k) * 8), 2, 2); }
      else { star(ctx, X, Y, 3, '#ff98ff', 4, k * 4); pline(ctx, x, y, X, Y, 1, '#7a2aa8'); } }
    ctx.globalAlpha = 1; star(ctx, x, y, 7 * (1 - k), '#fff', 4, 0.7); } });
}
/** mark sign above a foe lasting `dur` */
export function markSign(g, mo, style, dur = 6) {
  follow(g.fxm, mo, dur, 'physical', (ctx, X, Y, f, m) => { const fade = f.t > dur - 0.5 ? (dur - f.t) * 2 : clamp(f.t * 6), r = (m.r || 8) + 5 + Math.max(0, 1 - f.t * 6) * 8; ctx.globalAlpha = fade;
    if (style === 'brackets') { for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const cx = X + sx * r, cy = Y - 4 + sy * r; pline(ctx, cx, cy, cx - sx * 4, cy, 1, '#9ad8ff'); pline(ctx, cx, cy, cx, cy - sy * 4, 1, '#9ad8ff'); } px(ctx, X, Y - m.r - 11 + Math.sin(f.t * 5), 3, '#ffffff'); }
    else if (style === 'bolt') { const yy = Y - (m.r || 8) - 12 + Math.sin(f.t * 6) * 1.5; pline(ctx, X - 4, yy - 4, X, yy + 3, 2, '#ffee60'); pline(ctx, X + 4, yy - 4, X, yy + 3, 2, '#ffee60'); if (Math.sin(f.t * 30) > 0.3) star(ctx, X + Math.cos(f.t * 6) * 7, yy + Math.sin(f.t * 6) * 4, 2, '#fff', 4, f.t); }
    else { pring(ctx, X, Y - 4, r, '#e83850', 1.4, 1, r, f.t * 2, f.t * 2 + 5.2); for (let i = 0; i < 4; i++) { const q = i * TAU / 4 + f.t * 2; pline(ctx, X + Math.cos(q) * (r - 3), Y - 4 + Math.sin(q) * (r - 3), X + Math.cos(q) * (r + 3), Y - 4 + Math.sin(q) * (r + 3), 1, '#ffc0c8'); } px(ctx, X, Y - 4, 1, '#ffc0c8'); }
    ctx.globalAlpha = 1; });
}
/** explosion of radius R (px) */
export function boom(g, x, y, R, style) { const m = g.fxm;
  if (style === 'fire') { m.add(new Blast(m, { x, y, el: 'fire', r: R * 0.9, dur: 0.55, lobes: 10 })); m.add(new Ring(m, { x, y, el: 'fire', r: R, dur: 0.3, thick: 3 })); m.add(new Rays(m, { x, y, el: 'gold', n: 12, r: R * 0.8, dur: 0.2 })); m.burst({ x, y, n: 12, el: 'fire', speed: 120, size: 2, life: 0.5 }); m.burst({ x, y, n: 5, el: 'earth', shape: 'chunk', speed: 100, up: 40, size: 2, life: 0.5 }); }
  else { fn(m, { x, y, el: 'dark', dur: 0.6, draw: (ctx, X, Y, f) => { const k = f.k; ctx.globalAlpha = 1 - k; for (let i = 0; i < 14; i++) { const q = i * TAU / 14 + k * 2, r = R * (1 - ease.out(Math.min(1, k * 1.8))) + 3; px(ctx, X + Math.cos(q) * r, Y + Math.sin(q) * r * 0.8, 2, '#b878ff'); }
      const e = ease.out4(clamp((k - 0.25) * 2)); pdisc(ctx, X, Y, Math.round(R * 0.75 * e), '#3a1068', 0.55); pdisc(ctx, X, Y, Math.round(R * 0.45 * e), '#10061c'); pring(ctx, X, Y, R * e, '#7a30c8', 1.2, 2, R * e * 0.8); star(ctx, X, Y, R * 0.5 * (1 - k), '#f0d8ff', 8, k * 3); ctx.globalAlpha = 1; } });
    m.burst({ x, y, n: 12, el: 'dark', shape: 'wisp', speed: 90, size: 2, life: 0.7 }); }
}
