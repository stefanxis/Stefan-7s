// Element-aware effect builders composed from engine primitives. Used by skill VFX and by the legacy-id resolver.
import { TAU, ramp, sigOf, ease, clamp } from './engine.js';
import { Crescent, Ring, Lance, Bolt, Pillar, Spikes, Glyph, Dome, Flash, Emitter, Vortex, Tether, Beam, Fall, Rays, Streak, Blast } from './shapes.js';

const add = (m, fx) => m.add(fx);
const E = (el) => (el === 'shadow' ? 'dark' : el || 'physical');
const sub = (o, extra) => ({ el: o.el, ramp: o.ramp, seed: o.seed, ...extra });

/** small impact at target; power 0.5..2 */
export function hit(m, o) {
  const el = E(o.el), p = o.power || 1, a = o.angle ?? 0, x = o.x, y = o.y;
  add(m, new Flash(m, { x, y, el, ramp: o.ramp, r: 6 * p + (o.crit ? 4 : 0), dur: o.crit ? 0.28 : 0.18 }));
  m.burst({ x, y, n: Math.round((6 + (o.crit ? 8 : 0)) * p), speed: 90 * p, a, spread: el === 'physical' ? 2.2 : TAU, el, ramp: o.ramp, size: 2, life: .45 });
  if (el === 'physical' || o.crit) add(m, new Rays(m, { x, y, el: o.crit ? 'gold' : el, n: o.crit ? 12 : 7, r: 12 * p, dur: 0.18 }));
  if (el === 'lightning') for (let i = 0; i < 2; i++) { const b = (m.R() - .5) * TAU; add(m, new Bolt(m, { x, y, tx: x + Math.cos(b) * 16, ty: y + Math.sin(b) * 16, el, jag: 6, w: 2, dur: .16, branches: 0 })); }
  if (el === 'ice') m.burst({ x, y, n: 4, speed: 60, el, shape: 'shard', size: 2, life: .5 });
  if (el === 'fire') m.burst({ x, y, n: 5, speed: 30, up: 40, el, size: 2, life: .5 });
}

export function muzzle(m, o) { const el = E(o.el), a = o.angle ?? 0; add(m, new Flash(m, { x: o.x + Math.cos(a) * 6, y: o.y + Math.sin(a) * 6, el, ramp: o.ramp, r: 4, dur: .1 })); m.burst({ x: o.x, y: o.y, n: 6, a, spread: .9, speed: 80, el, ramp: o.ramp, size: 1, life: .25 }); }

/** melee crescent; o: angle, r (reach px), arc, thick, hits, el, variant */
export function slash(m, o) {
  const el = E(o.el), r = o.r || 40, arc = o.arc || 1.8, hits = Math.max(1, Math.min(4, o.hits || 1)), v = (o.variant ?? 0) % 3, th = o.thick || (5 + Math.min(7, (o.power || 1) * 2));
  for (let h = 0; h < hits; h++) {
    const delay = h * 0.12, dir = h % 2 ? -1 : 1;
    const mk = () => { add(m, new Crescent(m, sub(o, { x: o.x, y: o.y, angle: o.angle, r: r * (1 + h * 0.05), arc: arc * (v === 1 ? 1.25 : 1), thick: th, dir, dur: 0.26 + (v === 2 ? 0.06 : 0), el }))); if (v === 1) add(m, new Crescent(m, sub(o, { x: o.x, y: o.y, angle: o.angle, r: r * 0.72, arc: arc * 0.8, thick: Math.max(3, th - 3), dir: -dir, dur: 0.22, el }))); slashFlavor(m, o, el, r, dir); };
    if (delay) m.later?.(delay, mk); else mk();
  }
}
function slashFlavor(m, o, el, r, dir) {
  const a = o.angle || 0, x = o.x + Math.cos(a) * r * 0.9, y = o.y + Math.sin(a) * r * 0.9;
  if (el === 'fire') m.burst({ x, y, n: 10, speed: 70, up: 30, a, spread: 2.4, el, size: 2 });
  else if (el === 'ice') m.burst({ x, y, n: 7, speed: 85, a, spread: 2, el, shape: 'shard' });
  else if (el === 'lightning') for (let i = 0; i < 3; i++) { const b = a + (m.R() - .5) * 1.8; m.add(new Bolt(m, { x: o.x + Math.cos(a) * 8, y: o.y + Math.sin(a) * 8, tx: o.x + Math.cos(b) * r, ty: o.y + Math.sin(b) * r, el, jag: 8, w: 2, dur: .15, branches: 0 })); }
  else if (el === 'poison') m.burst({ x, y, n: 6, speed: 30, el, shape: 'bubble', life: .8 });
  else if (el === 'holy') { add(m, new Rays(m, { x: o.x, y: o.y, el, n: 10, r: r, dur: .25 })); m.burst({ x, y, n: 6, speed: 30, el }); }
  else if (el === 'dark') m.burst({ x, y, n: 8, speed: 50, el, a, spread: 2.8, shape: 'wisp', life: .8 });
  else if (el === 'arcane') m.burst({ x, y, n: 7, speed: 50, el, a, spread: 2.8, shape: 'star' });
  else if (el === 'earth') m.burst({ x: o.x + Math.cos(a) * r * 0.6, y: o.y + Math.sin(a) * r * 0.6 + 4, n: 8, speed: 70, el, a, spread: 2, shape: 'chunk' });
  else if (el === 'wind') m.burst({ x, y, n: 6, speed: 60, el, a, spread: 2.2, shape: 'leaf' });
  else m.burst({ x, y, n: 6, speed: 90, a, spread: 1.6, el, size: 1 });
}

/** thrust/lance; o: angle, len, w */
export function thrust(m, o) { const el = E(o.el), a = o.angle || 0, L = o.len || 64; add(m, new Lance(m, sub(o, { x: o.x, y: o.y, angle: a, len: L, w: o.w || 5, el }))); const x = o.x + Math.cos(a) * L, y = o.y + Math.sin(a) * L;
  add(m, new Flash(m, { x, y, el, r: 6, dur: .14 })); m.burst({ x, y, n: 8, a, spread: 1.4, speed: 100, el, size: 1, life: .3 }); for (let i = 0; i < 6; i++) { const t = m.R(); m.burst({ x: o.x + Math.cos(a) * L * t, y: o.y + Math.sin(a) * L * t + (m.R() - .5) * 8, n: 1, a: a + Math.PI, spread: .2, speed: 60, el, life: .2, size: 1, shape: 'spark' }); } }

/** radial burst around caster; o: r (px), el, variant */
export function nova(m, o) {
  const el = E(o.el), r = o.r || 56, x = o.x, y = o.y, v = (o.variant ?? 0) % 3;
  add(m, new Ring(m, sub(o, { x, y, r, n: (el === 'physical' || el === 'earth') ? 2 : 1, thick: 2, dur: 0.5, el }))); add(m, new Flash(m, { x, y, el, r: Math.min(18, r * 0.3), dur: 0.18 }));
  switch (el) {
    case 'fire': add(m, new Blast(m, { x, y, el, r: r * 0.95, dur: .6, seed: o.seed, rise: 8 })); m.burst({ x, y, n: 40, speed: r * 3, el, size: 2, up: 20 }); if (v) for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .3; add(m, new Pillar(m, { x: x + Math.cos(a) * r * .75, y: y + Math.sin(a) * r * .75, el, h: 40, w: 5, dur: .5 })); } add(m, new Rays(m, { x, y, el, n: 16, r })); break;
    case 'ice': add(m, new Spikes(m, { x, y, el, mode: 'ring', r: r * .85, n: 12 + v * 4, h: r * .42, dur: .7 })); m.burst({ x, y, n: 20, speed: r * 2, el, shape: 'shard' }); if (v === 1) add(m, new Glyph(m, { x, y, el, r: r * .8, sides: 6, dur: .8 })); break;
    case 'lightning': for (let i = 0; i < 6 + v * 2; i++) { const a = i / (6 + v * 2) * TAU + m.R() * .4; add(m, new Bolt(m, { x, y, tx: x + Math.cos(a) * r, ty: y + Math.sin(a) * r, el, jag: 12, w: 3, dur: .42, branches: 2 })); } m.burst({ x, y, n: 30, speed: r * 3, el }); add(m, new Blast(m, { x, y, el, r: r * .5, dur: .3, hot: 1.2, lobes: 6 })); break;
    case 'poison': add(m, new Blast(m, { x, y, el, r: r * 0.9, dur: .9, seed: o.seed, lobes: 11, hot: .8 })); m.burst({ x, y, n: 26, speed: r * 1.2, el, shape: 'smoke', size: 4, s1: 6, life: .9, glow: 0 }); m.burst({ x, y, n: 14, speed: r, el, shape: 'bubble', life: 1 }); add(m, new Emitter(m, { x, y, el, dur: .9, rate: 40, spawn: (mm, f) => { const a = f.R() * TAU, d = f.R() * r * .7; mm.emit({ x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, vx: 0, vy: -14, life: .8, s0: 3, s1: 5, ramp: f.rp, shape: 'smoke', glow: 0 }); } })); break;
    case 'holy': add(m, new Glyph(m, { x, y, el, r: r * .8, sides: 8, dur: .8 })); add(m, new Rays(m, { x, y, el, n: 18, r, dur: .4 })); add(m, new Pillar(m, { x, y, el, h: 90, w: 10, dur: .5 })); m.burst({ x, y, n: 22, speed: r, el, up: 60 }); break;
    case 'dark': for (let i = 0; i < 28; i++) { const a = i / 28 * TAU, sp = r * 2.4; m.emit({ x: x + Math.cos(a) * r, y: y + Math.sin(a) * r, vx: -Math.cos(a) * sp, vy: -Math.sin(a) * sp, life: .28, s0: 2, ramp: ramp('dark'), shape: 'wisp', glow: .6, drag: 0 }); } m.later?.(0.26, () => { add(m, new Flash(m, { x, y, el, r: r * .5, dur: .25 })); m.burst({ x, y, n: 26, speed: r * 2.6, el, shape: 'wisp' }); }); add(m, new Spikes(m, { x, y, el, mode: 'ring', r: r * .6, n: 8, h: 18, dur: .7 })); break;
    case 'arcane': add(m, new Glyph(m, { x, y, el, r: r * .85, sides: 5 + v, dur: .9, spin: 2 })); m.burst({ x, y, n: 24, speed: r * 1.8, el, shape: 'star' }); add(m, new Ring(m, { x, y, el, r: r * .6, dash: 3, dur: .6 })); break;
    case 'earth': add(m, new Spikes(m, { x, y, el, mode: 'ring', r: r * .8, n: 10, h: 20, dur: .7 })); m.burst({ x, y, n: 18, speed: r * 2, el, shape: 'chunk', up: 40 }); m.burst({ x, y, n: 14, speed: r * 1.4, el, shape: 'smoke', size: 3, s1: 5, life: .7, glow: 0 }); break;
    case 'wind': add(m, new Vortex(m, { x, y, el, r: r * .45, h: 46, dur: .8 })); m.burst({ x, y, n: 22, speed: r * 2.2, el, shape: 'leaf' }); add(m, new Ring(m, { x, y, el, r, dash: 4, dur: .5 })); break;
    default: add(m, new Blast(m, { x, y, ramp: ['#2a2630', '#5a566a', '#8a869a', '#bab6c6', '#eeeaf6'], r: r * .8, dur: .45, seed: o.seed })); add(m, new Rays(m, { x, y, el, n: 14, r, dur: .28 })); m.burst({ x, y, n: 18, speed: r * 2, el, size: 2 }); m.burst({ x, y, n: 10, speed: r * 1.2, el, shape: 'smoke', size: 3, s1: 5, life: .6, glow: 0 }); add(m, new Ring(m, { x, y, el, r: r * .7, n: 1, thick: 2, dur: .4 }));
  }
}

/** heavy ground strike at a point (ground-targeted skills); o: r, el, variant */
export function strike(m, o) {
  const el = E(o.el), r = o.r || 40, x = o.x, y = o.y, v = (o.variant ?? 0) % 3;
  const boom = () => { add(m, new Flash(m, { x, y, el, r: Math.min(20, r * .45), dur: .22 })); add(m, new Ring(m, { x, y, el, r, n: 2, thick: 3, dur: .5 })); };
  switch (el) {
    case 'fire': add(m, new Fall(m, { x, y, el, fx: 70, fy: -150, fall: .32, size: 5, onLand: () => { boom(); add(m, new Blast(m, { x, y, el, r: r * 1.0, dur: .65, seed: o.seed, rise: 10 })); m.burst({ x, y, n: 36, speed: r * 3, el, up: 50, size: 2 }); add(m, new Pillar(m, { x, y, el, h: 60, w: r * .35, dur: .55 })); m.burst({ x, y, n: 10, speed: r * 1.5, el, shape: 'chunk', up: 60 }); } })); break;
    case 'lightning': add(m, new Bolt(m, { x: x + (m.R() - .5) * 20, y: y - 150, tx: x, ty: y, el, jag: 18, w: 4, dur: .36, branches: 3 })); m.later?.(0.06, () => { boom(); m.burst({ x, y, n: 28, speed: r * 3, el }); }); break;
    case 'ice': if (v === 1) for (let i = 0; i < 6; i++) m.later?.(i * .05, () => add(m, new Fall(m, { x: x + (m.R() - .5) * r, y: y + (m.R() - .5) * r * .6, el, fx: 20, fy: -110, fall: .2, size: 3, onLand: () => m.burst({ x, y, n: 4, speed: 60, el, shape: 'shard' }) }))); add(m, new Spikes(m, { x, y, el, mode: 'field', r: r * .85, n: 9 + v * 3, h: r * .55, dur: .75 })); boom(); m.burst({ x, y, n: 20, speed: r * 2, el, shape: 'shard' }); break;
    case 'holy': add(m, new Pillar(m, { x, y, el, h: 150, w: r * .4, dur: .6 })); add(m, new Glyph(m, { x, y, el, r: r * .9, sides: 8, dur: .8 })); add(m, new Rays(m, { x, y, el, n: 16, r: r * 1.2 })); boom(); m.burst({ x, y, n: 24, speed: r * 1.4, el, up: 70 }); break;
    case 'poison': add(m, new Blast(m, { x, y, el, r: r * .9, dur: 1.1, seed: o.seed, lobes: 12, hot: .8 })); for (let i = 0; i < 3; i++) m.later?.(i * .12, () => m.burst({ x, y, n: 10, speed: r * 1.5, el, shape: 'smoke', size: 4, s1: 7, life: 1.2, glow: 0 })); add(m, new Emitter(m, { x, y, el, dur: 1.4, rate: 36, layer: 'back', spawn: (mm, f) => { const a = f.R() * TAU, d = Math.sqrt(f.R()) * r; mm.emit({ x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * .8, vx: 0, vy: -10, life: .9, s0: 3, s1: 5, ramp: f.rp, shape: f.R() < .3 ? 'bubble' : 'smoke', glow: 0 }); } })); add(m, new Ring(m, { x, y, el, r, dash: 3, dur: .7 })); break;
    case 'dark': add(m, new Glyph(m, { x, y, el, r: r * .9, sides: 6, dur: .85, spin: -1.5 })); for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; m.emit({ x: x + Math.cos(a) * r * 1.1, y: y + Math.sin(a) * r * 1.1, vx: -Math.cos(a) * r * 2.5, vy: -Math.sin(a) * r * 2.5, life: .35, s0: 2, ramp: ramp('dark'), shape: 'wisp', glow: .6, drag: 0 }); } m.later?.(0.32, () => { boom(); add(m, new Spikes(m, { x, y, el, mode: 'field', r: r * .7, n: 8, h: 26, dur: .7 })); m.burst({ x, y, n: 22, speed: r * 2.4, el, shape: 'wisp' }); }); break;
    case 'arcane': add(m, new Glyph(m, { x, y, el, r: r * .9, sides: 5 + v, dur: .9, spin: 2.2 })); add(m, new Pillar(m, { x, y, el, h: 110, w: r * .25, dur: .6 })); boom(); m.burst({ x, y, n: 26, speed: r * 1.6, el, shape: 'star', up: 50 }); break;
    case 'earth': add(m, new Spikes(m, { x, y, el, mode: 'field', r: r * .85, n: 10, h: r * .7, dur: .8 })); boom(); m.burst({ x, y, n: 20, speed: r * 2.4, el, shape: 'chunk', up: 90 }); m.burst({ x, y, n: 12, speed: r, el, shape: 'smoke', size: 4, s1: 6, life: .8, glow: 0 }); break;
    case 'wind': add(m, new Vortex(m, { x, y, el, r: r * .5, h: 70, dur: 1.1 })); add(m, new Ring(m, { x, y, el, r, dash: 4, dur: .6 })); m.burst({ x, y, n: 20, speed: r * 2, el, shape: 'leaf' }); break;
    default: boom(); add(m, new Rays(m, { x, y, el, n: 14, r: r * 1.1 })); add(m, new Ring(m, { x, y, el, r: r * .6, n: 1, dur: .35 })); m.burst({ x, y, n: 14, speed: r * 2, el, shape: 'chunk', up: 70 }); m.burst({ x, y, n: 12, speed: r * 1.2, el, shape: 'smoke', size: 3, s1: 6, life: .7, glow: 0 });
  }
}

export function explosion(m, o) { const el = E(o.el || 'fire'), r = o.r || 40; add(m, new Blast(m, { x: o.x, y: o.y, el, r: r * .9, dur: .6, seed: o.seed, rise: 6 })); add(m, new Flash(m, { x: o.x, y: o.y, el, r: r * .5, dur: .24 })); add(m, new Ring(m, { x: o.x, y: o.y, el, r, n: 2, thick: 3, dur: .5 })); m.burst({ x: o.x, y: o.y, n: 34, speed: r * 3, el, size: 2, up: 30 }); m.burst({ x: o.x, y: o.y, n: 14, speed: r * 1.2, el: 'physical', shape: 'smoke', size: 4, s1: 7, life: .8, glow: 0, ramp: ['#222', '#444', '#666', '#888', '#aaa'] }); add(m, new Rays(m, { x: o.x, y: o.y, el, n: 14, r })); }

const STAT_EL = { atk: 'fire', matk: 'arcane', def: 'gold', mdef: 'ice', crit: 'lightning', critDmg: 'blood', aspd: 'wind', cspd: 'arcane', mspd: 'wind', hp: 'nature', mp: 'ice', cdr: 'arcane', eva: 'dark', lifesteal: 'blood', mf: 'gold', block: 'earth', res: 'holy' };
export function buff(m, o) {
  const el = o.stat ? (STAT_EL[o.stat] || 'holy') : E(o.el === 'physical' ? 'holy' : o.el), x = o.x, y = o.y; add(m, new Ring(m, { x, y: y + 6, el, r: 22, n: 2, flat: .5, dur: .55 })); add(m, new Glyph(m, { x, y: y + 6, el, r: 16, sides: 5 + ((o.variant || 0) % 3), dur: .7 })); add(m, new Rays(m, { x, y: y - 6, el, n: 10, r: 22, dur: .4 })); add(m, new Pillar(m, { x, y, el, h: 46, w: 10, dur: .5 })); add(m, new Ring(m, { x, y: y + 6, el, r: 30, n: 1, flat: .5, dur: .8 }));
  const dur = Math.min(o.dur || 5, 7); add(m, new Emitter(m, { x, y, el, dur, rate: 30, fadeout: .5, follow: o.follow, dy: 0, spawn: (mm, f) => { const a = f.R() * TAU, d = 8 + f.R() * 8; const rp = f.rp, ox = f.options.x, oy = f.options.y; mm.emit({ x: ox + Math.cos(a) * d, y: oy + 6 + Math.sin(a) * d * .5, vx: 0, vy: -26 - f.R() * 20, life: .7, s0: 2, ramp: rp, shape: f.R() < .4 ? 'plus' : 'px', glow: .5, drag: 0 }); } }));
}
export function heal(m, o) { const x = o.x, y = o.y; add(m, new Ring(m, { x, y: y + 6, el: 'nature', r: 20, flat: .5, n: 2, dur: .6 })); add(m, new Emitter(m, { x, y, el: 'holy', dur: .9, rate: 36, follow: o.follow, spawn: (mm, f) => { const a = f.R() * TAU, d = 4 + f.R() * 10; mm.emit({ x: f.options.x + Math.cos(a) * d, y: f.options.y + 4, vx: 0, vy: -34 - f.R() * 20, life: .8, s0: 2, ramp: f.R() < .5 ? ramp('nature') : ramp('holy'), shape: 'plus', glow: .6, drag: 0 }); } })); add(m, new Flash(m, { x, y: y - 8, el: 'holy', r: 10, dur: .25, a: .6 })); }
export function shield(m, o) { const el = o.el === 'physical' ? 'gold' : E(o.el); add(m, new Dome(m, { x: o.x, y: o.y, el, r: 15, dur: Math.min(o.dur || 6, 7), follow: o.follow })); add(m, new Ring(m, { x: o.x, y: o.y, el, r: 22, flat: .6, dur: .4 })); m.burst({ x: o.x, y: o.y - 8, n: 14, speed: 60, el, shape: 'plus' }); }
export function taunt(m, o) { const x = o.x, y = o.y, r = o.r || 60; for (let i = 0; i < 3; i++) m.later?.(i * .12, () => add(m, new Ring(m, { x, y, el: 'blood', r: r * (1 - i * .15), n: 1, thick: 2, dur: .45 }))); add(m, new Rays(m, { x, y: y - 6, el: 'blood', n: 12, r: 26, dur: .3 })); m.burst({ x, y: y - 14, n: 8, speed: 50, el: 'blood', up: 30, shape: 'plus' }); }
export function summon(m, o) { const el = E(o.el === 'physical' ? 'dark' : o.el), x = o.x, y = o.y; add(m, new Glyph(m, { x, y: y + 4, el, r: 22, sides: 6, dur: 1 })); add(m, new Spikes(m, { x, y: y + 4, el, mode: 'ring', r: 18, n: 7, h: 14, dur: .8 })); add(m, new Pillar(m, { x, y, el, h: 50, w: 8, dur: .6 })); m.burst({ x, y, n: 18, speed: 40, el, up: 60, shape: 'wisp' }); }
export function dash(m, o) { const el = E(o.el), a = o.angle || 0, L = o.len || 60; add(m, new Streak(m, { x: o.x, y: o.y, angle: a, len: L, el, dur: .28 })); m.burst({ x: o.x, y: o.y, n: 10, a: a + Math.PI, spread: 1.2, speed: 60, el, shape: 'smoke', size: 2, s1: 4, life: .4, glow: 0 }); m.later?.(0.12, () => { add(m, new Flash(m, { x: o.x + Math.cos(a) * L, y: o.y + Math.sin(a) * L, el, r: 7, dur: .16 })); m.burst({ x: o.x + Math.cos(a) * L, y: o.y + Math.sin(a) * L, n: 8, speed: 70, el }); }); }
export function drain(m, o) { const el = E(o.el === 'physical' ? 'blood' : o.el), r = o.r || 64; add(m, new Ring(m, { x: o.x, y: o.y, el, r, n: 1, dur: .5, dash: 3 })); for (const t of o.targets || []) { add(m, new Tether(m, { x: t.x, y: t.y - 6, end: o.follow || { x: o.x, y: o.y }, el, dur: .7 })); m.burst({ x: t.x, y: t.y - 6, n: 6, speed: 30, el, shape: 'wisp' }); } m.later?.(0.5, () => add(m, new Flash(m, { x: o.x, y: o.y - 6, el, r: 9, dur: .2 }))); }
export function beam(m, o) { const el = E(o.el), style = { lightning: 'jag', fire: 'wave', arcane: 'helix', ice: 'straight', holy: 'straight', dark: 'wave', poison: 'wave', earth: 'jag', wind: 'wave' }[el] || 'straight'; return add(m, new Beam(m, { x: o.x, y: o.y, angle: o.angle, len: o.len || 120, w: o.w || 9, dur: o.dur || .8, el, style, seed: o.seed })); }
export function poof(m, o) { const el = o.el || 'physical'; m.burst({ x: o.x, y: o.y, n: 10, speed: 40, el, shape: 'smoke', size: 3, s1: 6, life: .5, glow: 0, ramp: o.ramp || ['#2a2630', '#4a4654', '#706c7c', '#9a96a6', '#c8c4d0'] }); }
export function summonRise(m, o) { summon(m, { ...o, el: o.el || 'dark' }); }
export function soulRise(m, o) { m.burst({ x: o.x, y: o.y, n: 10, speed: 20, up: 60, el: 'arcane', shape: 'wisp', life: 1, rx: 8 }); add(m, new Flash(m, { x: o.x, y: o.y - 6, el: 'arcane', r: 6, dur: .3, a: .5 })); }
export function levelUp(m, o) { const x = o.x, y = o.y; add(m, new Pillar(m, { x, y, el: 'gold', h: 120, w: 12, dur: .9 })); add(m, new Ring(m, { x, y: y + 4, el: 'gold', r: 34, n: 3, flat: .5, dur: .8 })); m.burst({ x, y, n: 30, speed: 60, up: 90, el: 'gold', shape: 'star', life: 1 }); }
export function confetti(m, o) { const cols = ['#ff5a5a', '#ffd84a', '#5ad0ff', '#7aff7a', '#ff7aff']; for (let i = 0; i < 36; i++) { const a = -Math.PI / 2 + (m.R() - .5) * 2.2, sp = 80 + m.R() * 110; m.emit({ x: o.x, y: o.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 220, drag: .8, life: 1 + m.R() * .6, s0: 2, s1: 1, ramp: [cols[i % 5], cols[i % 5], cols[i % 5]], shape: 'px', glow: .3 }); } }
export function chestOpen(m, o) { add(m, new Flash(m, { x: o.x, y: o.y - 6, el: 'gold', r: 10, dur: .3 })); add(m, new Rays(m, { x: o.x, y: o.y - 6, el: 'gold', n: 12, r: 22, dur: .35 })); m.burst({ x: o.x, y: o.y - 6, n: 18, speed: 70, up: 70, el: 'gold', shape: 'star', life: .8 }); }
export function lootBeam(m, o) { add(m, new Pillar(m, { x: o.x, y: o.y, ramp: o.ramp, el: 'gold', h: 60, w: 5, dur: 1.2 })); }
export function portal(m, o) { add(m, new Glyph(m, { x: o.x, y: o.y, el: 'arcane', r: 20, sides: 6, dur: 1, spin: 3 })); m.burst({ x: o.x, y: o.y, n: 20, speed: 40, up: 50, el: 'arcane', shape: 'star' }); }
export function iris(m, o) { add(m, new Ring(m, { x: o.x, y: o.y, el: 'arcane', r: 50, n: 2, dur: .5 })); }
export function blink(m, o) { const el = E(o.el || 'arcane'); add(m, new Flash(m, { x: o.x, y: o.y - 6, el, r: 9, dur: .2 })); m.burst({ x: o.x, y: o.y - 6, n: 14, speed: 70, el, shape: 'star' }); add(m, new Ring(m, { x: o.x, y: o.y, el, r: 18, flat: .6, dur: .35 })); }
export function guard(m, o) { add(m, new Flash(m, { x: o.x, y: o.y, el: 'gold', r: 7, dur: .14 })); add(m, new Rays(m, { x: o.x, y: o.y, el: 'gold', n: 8, r: 14, dur: .18 })); m.burst({ x: o.x, y: o.y, n: 8, speed: 80, el: 'gold', shape: 'spark', life: .2 }); }
export function timeStop(m, o) { add(m, new Ring(m, { x: o.x, y: o.y, el: 'arcane', r: 60, n: 3, dur: .6, dash: 3 })); add(m, new Glyph(m, { x: o.x, y: o.y, el: 'arcane', r: 24, sides: 12, dur: .7, spin: -2 })); }
export function orbFx(m, o) { const el = E(o.el); add(m, new Flash(m, { x: o.x, y: o.y, el, r: 8, dur: .3 })); m.burst({ x: o.x, y: o.y, n: 14, speed: 50, el }); add(m, new Glyph(m, { x: o.x, y: o.y, el, r: 14, sides: 5, dur: .6 })); }
export { Blast, Crescent, Ring, Lance, Bolt, Pillar, Spikes, Glyph, Dome, Flash, Emitter, Vortex, Tether, Beam, Fall, Rays, Streak };
