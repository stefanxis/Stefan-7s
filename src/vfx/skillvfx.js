// Skill-driven VFX: every visual is generated from the skill's kind, element and numeric params (+ a per-skill variant
// derived from its id), so skills with different stats/elements look different. Combat calls these hooks.
import { hashStr } from '../core/rng.js';
import { ramp, sigOf, TAU, rgba, px, pline, pdisc, pring } from './engine.js';
import * as K from './kit.js';

const TS = 16, tpx = (v, d) => v == null ? d : (v <= 20 ? v * TS : v);
const variantOf = sk => (hashStr(sk.id || 'x') >>> 3) % 3;
const elOf = sk => sk.params?.element || 'physical';

/** called once when a skill is cast. g: Game, a: aim angle */
import { REG } from './skills/index.js';
const T_ = (v, d) => (v == null ? d : (v <= 20 ? v * 16 : v));
function ctxOf(g, sk, a, tx, ty) { const p = g.player; return { m: g.fxm, K, g, sk, P: sk.params || {}, p, a, ox: p.x, oy: p.y - 6, tx: tx ?? g._groundT?.x ?? g.aimWorld.x, ty: ty ?? g._groundT?.y ?? g.aimWorld.y, R: g.fxm.R, seed: hashStr(sk.id) % 9000 + 1, el: elOf(sk), T: T_ }; }
export function castVfx(g, sk, a) {
  const bes = REG.cast[sk.id]; if (bes && g.settings.particles > 0) { g._bespokeT = g.time + 0.9; try { bes(ctxOf(g, sk, a)); return; } catch (e) { console.warn('skill vfx', sk.id, e); } }
  const m = g.fxm, p = g.player, P = sk.params || {}, el = elOf(sk), v = variantOf(sk), seed = hashStr(sk.id) % 9000 + 1, ox = p.x, oy = p.y - 6, power = Math.max(0.6, Math.min(2.4, (P.dmg || 1) * 0.6 + 0.5));
  if (g.settings.particles <= 0) return;
  const base = { x: ox, y: oy + 6, el, seed, variant: v, angle: a, power };
  switch (sk.kind) {
    case 'slash': K.slash(m, { ...base, r: tpx(P.range, 48) + 6, arc: (P.arc ? (P.arc > 6.3 ? P.arc * Math.PI / 180 : P.arc) : 1.9), hits: Math.max(1, P.hits || 1) }); break;
    case 'thrust': K.thrust(m, { ...base, len: tpx(P.range, 64) + 8, w: Math.max(4, Math.min(9, tpx(P.width, 12) * 0.5)) }); break;
    case 'projectile': K.muzzle(m, { ...base, x: ox + Math.cos(a) * 6, y: oy + Math.sin(a) * 6 }); if (el !== 'physical') m.add(new K.Glyph(m, { x: ox, y: oy + 8, el, r: 9 + (P.count || 1), sides: 4 + v, dur: .35, seed })); break;
    case 'nova': K.nova(m, { ...base, x: p.x, y: p.y + 2, r: tpx(P.radius, 56) }); break;
    case 'ground': { const tx = g._groundT?.x ?? g.aimWorld.x, ty = g._groundT?.y ?? g.aimWorld.y; m.add(new K.Glyph(m, { x: tx, y: ty, el, r: tpx(P.radius, 40) * 0.8, sides: 4 + v * 2, dur: P.delay ?? .45, spin: 2.5, seed })); K.muzzle(m, { ...base }); break; }
    case 'dash': K.dash(m, { ...base, len: tpx(P.dist, 80) }); break;
    case 'buff': K.buff(m, { ...base, x: p.x, y: p.y, stat: P.stat, dur: P.dur, follow: p }); break;
    case 'heal': K.heal(m, { ...base, x: p.x, y: p.y, follow: p }); break;
    case 'shield': K.shield(m, { ...base, x: p.x, y: p.y, dur: P.dur, follow: p }); break;
    case 'taunt': K.taunt(m, { ...base, x: p.x, y: p.y, r: tpx(P.radius, 90) }); break;
    case 'drain': K.drain(m, { ...base, x: p.x, y: p.y, r: tpx(P.radius, 64), follow: p, targets: g.monstersIn(p.x, p.y, tpx(P.radius, 64)).slice(0, 8) }); break;
    case 'beam': K.beam(m, { ...base, len: tpx(P.len, 120), dur: P.dur ?? .8, w: 7 + Math.min(6, (P.dmg || 1) * 2) }); break;
    case 'summon': K.summon(m, { ...base, x: p.x, y: p.y }); break;
    default: K.slash(m, { ...base, r: 42 });
  }
}
/** ground skill detonation at (tx,ty) */
export function groundVfx(g, sk, tx, ty) { const bg = REG.ground[sk.id]; if (bg && g.settings.particles > 0) { try { bg(ctxOf(g, sk, 0, tx, ty)); return; } catch (e) { console.warn('skill vfx', sk.id, e); } } const P = sk.params || {}; K.strike(g.fxm, { x: tx, y: ty, el: elOf(sk), r: tpx(P.radius, 40), variant: variantOf(sk), seed: hashStr(sk.id) % 9000 + 1 }); }
/** damage-dealt impact. a: direction of hit */
export function hitVfx(g, x, y, el, crit, a) { if (g.settings.particles <= 0) return; K.hit(g.fxm, { x, y, el, crit, angle: a ?? 0, power: crit ? 1.4 : 1 }); }
/** basic weapon attacks */
export function basicVfx(g, wt, aim, reach, finisher, el, comboIdx) {
  const m = g.fxm, p = g.player; if (g.settings.particles <= 0) return; const e = el || 'physical';
  if (wt === 'staff-cast') K.muzzle(m, { x: p.x + Math.cos(aim) * 6, y: p.y - 6 + Math.sin(aim) * 6, angle: aim, el: e });
  else if (wt === 'spear') K.thrust(m, { x: p.x, y: p.y + 2, angle: aim, len: reach + 6, w: 4, el: e });
  else if (wt === 'dagger' || wt === 'claws') K.slash(m, { x: p.x, y: p.y + 2, angle: aim, r: reach, arc: 1.3, thick: 4, hits: finisher ? 2 : 1, el: e, variant: comboIdx });
  else if (wt === 'hammer') { K.slash(m, { x: p.x, y: p.y + 2, angle: aim, r: reach, arc: 1.6, thick: 10, el: e, variant: 2 }); if (finisher) m.later(0.1, () => m.burst({ x: p.x + Math.cos(aim) * reach * .8, y: p.y + Math.sin(aim) * reach * .8, n: 8, speed: 70, el: 'earth', shape: 'chunk', up: 40 })); }
  else if (wt === 'scythe') K.slash(m, { x: p.x, y: p.y + 2, angle: aim, r: reach, arc: 2.8, thick: 6, el: e === 'physical' ? 'dark' : e, variant: 1 });
  else K.slash(m, { x: p.x, y: p.y + 2, angle: aim, r: reach, arc: finisher ? 2.6 : 1.8, thick: finisher ? 9 : 6, el: e, variant: comboIdx % 3 });
}
/** projectile body, drawn by render.drawProjectiles in screen space */
export function projectileDraw(ctx, pr, x, y, t) {
  const bp = REG.proj[pr.sk?.id]; if (bp?.draw) { bp.draw(ctx, pr, x, y, t); return; }
  const el = pr.el || 'physical', rp = ramp(el), s = (pr.size || 3), a = pr.a || 0, ca = Math.cos(a), sa = Math.sin(a), R = (i) => rp[Math.min(rp.length - 1, i)];
  x = Math.round(x); y = Math.round(y);
  switch (el) {
    case 'fire': pdisc(ctx, x, y, s, R(2)); pdisc(ctx, x, y, s - 1, R(3)); px(ctx, x, y, 1, R(4)); for (let i = 1; i < 4; i++) px(ctx, x - ca * i * 2 + Math.sin(t * 30 + i) , y - sa * i * 2 + Math.cos(t * 28 + i), Math.max(1, s - i), R(Math.max(0, 2 - i + 1))); break;
    case 'ice': pline(ctx, x - ca * 5, y - sa * 5, x + ca * 5, y + sa * 5, 3, R(1)); pline(ctx, x - ca * 4, y - sa * 4, x + ca * 5, y + sa * 5, 1, R(3)); px(ctx, x + ca * 5 - 1, y + sa * 5 - 1, 2, R(4)); break;
    case 'lightning': pdisc(ctx, x, y, 2, R(3)); px(ctx, x - 1, y - 1, 2, '#fff'); for (let i = 0; i < 3; i++) { const b = t * 20 + i * 2.1; pline(ctx, x, y, x + Math.cos(b) * 6, y + Math.sin(b) * 6, 1, R(3)); } break;
    case 'poison': ctx.fillStyle = R(2); pdisc(ctx, x, y, s, R(1)); pdisc(ctx, x, y, s - 1, R(2)); px(ctx, x - 1, y - 1, 1, R(4)); break;
    case 'holy': pdisc(ctx, x, y, 2, R(3)); ctx.fillStyle = R(4); ctx.fillRect(x - 4, y, 9, 1); ctx.fillRect(x, y - 4, 1, 9); px(ctx, x - 1, y - 1, 2, '#fff'); break;
    case 'dark': pdisc(ctx, x, y, s, R(0)); pdisc(ctx, x, y, s - 1, R(1)); for (let i = 0; i < 3; i++) { const b = t * 9 + i * 2.1; px(ctx, x + Math.cos(b) * (s + 2), y + Math.sin(b) * (s + 2), 1, R(3)); } break;
    case 'arcane': { const r = s + 1, b = t * 6; ctx.fillStyle = R(3); for (let i = 0; i < 4; i++) { const q = b + i * Math.PI / 2; ctx.fillRect(Math.round(x + Math.cos(q) * r), Math.round(y + Math.sin(q) * r), 1, 1); } pdisc(ctx, x, y, 2, R(2)); px(ctx, x, y, 1, '#fff'); break; }
    case 'earth': ctx.fillStyle = R(1); ctx.fillRect(x - s, y - s + 1, s * 2, s * 2 - 1); ctx.fillStyle = R(3); ctx.fillRect(x - s + 1, y - s + 1, s, s); break;
    case 'wind': pring(ctx, x, y, s + 1, R(3), 1.2, 1, s + 1, t * 8, t * 8 + 4.2); px(ctx, x, y, 1, R(4)); break;
    default: pline(ctx, x - ca * 6, y - sa * 6, x + ca * 4, y + sa * 4, 2, R(2)); px(ctx, x + ca * 4, y + sa * 4, 2, '#fff');
  }
}
/** per-frame trail emission; dt seconds */
export function projectileTrail(g, pr, dt) {
  const bp = REG.proj[pr.sk?.id]; if (bp?.trail) { bp.trail(g, pr, dt); return; }
  const el = pr.el || 'physical', m = g.fxm; if (g.settings.particles <= 0 || m.parts.length > 700) return; pr._tr = (pr._tr || 0) + dt; if (pr._tr < 0.025) return; pr._tr = 0;
  const sg = sigOf(el), back = (pr.a || 0) + Math.PI;
  m.burst({ x: pr.x, y: pr.y, n: el === 'lightning' ? 2 : 1, a: back, spread: 1.0, speed: 22, el, size: 1 + (pr.size > 3 ? 1 : 0), life: sg.life[0] + 0.1, glow: 0.4 });
  if (el === 'fire' || el === 'dark') m.burst({ x: pr.x, y: pr.y, n: 1, a: back, spread: 1.5, speed: 12, el, shape: 'smoke', size: 2, s1: 3, life: .35, glow: 0, ramp: el === 'fire' ? ['#1a0a08', '#3a2018', '#5a3a30', '#7a5a50', '#9a8a80'] : undefined });
}
/** projectile impact (explosive when radius > 0) */
export function projectileImpact(g, pr, x, y) {
  { const bp = REG.proj[pr.sk?.id]; if (bp?.impact && g.settings.particles > 0) { bp.impact(g, pr, x, y); return; } }
  if (g.settings.particles <= 0) return; const el = pr.el || 'physical';
  if (pr.radius > 0) K.nova(g.fxm, { x, y, el, r: Math.min(pr.radius, 70), variant: hashStr(pr.sk?.id || 'p') % 3 }); else K.hit(g.fxm, { x, y, el, angle: pr.a, power: 1.1 });
}
