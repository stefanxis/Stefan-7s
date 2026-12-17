// Swordsman skill VFX: one hand-composed effect per skill (see src/vfx/skills/README.md).
import { Fx, TAU, clamp, lerp, ease, ramp, px, pline, pdisc, pring, C, GOLD, STEEL, BLOOD, SMOKE, poly, rotPts, sword, Arc, Line, Spear, Orbit, Aura, Tele, Scar, Moon, GiantSword, Banner, Pulse, ShieldFx } from './swordsman/fx.js';
import { Charge, Leap, Roll, Gale, Rift, Hammer, Cloud, Funnel, Spin, Spiral, Helix, Siphon, Shout, Beacon, Ruin } from './swordsman/fx2.js';

export const cast = {};
export const ground = {};
export const proj = {};

const cos = Math.cos, sin = Math.sin;
const dust = (m, x, y, n = 6, sp = 40, a, spread) => m.burst({ x, y, n, speed: sp, a: a ?? 0, spread, el: 'physical', shape: 'smoke', size: 2, s1: 4, life: .45, glow: 0, ramp: SMOKE });
const ringDots = (m, x, y, r, n, o) => { for (let i = 0; i < n; i++) { const a = i / n * TAU; m.emit({ x: x + cos(a) * r, y: y + sin(a) * r * (o.flat ?? 1), vx: cos(a) * o.v, vy: sin(a) * o.v * (o.flat ?? 1) + (o.up ? -o.up : 0), g: o.g || 0, drag: o.drag ?? 2, life: o.life || .4, s0: o.size || 2, s1: o.s1 ?? 0, ramp: o.ramp, shape: o.shape || 'px', glow: o.glow ?? .4 }); } };
const at = (c, t, f) => (t > 0 ? c.m.later(t, f) : f());
const stars = (c, x, y, el, dur, r = 10, n = 3) => c.m.add(new Orbit(c.m, { x, y, el, ramp: GOLD, n, rad: r, flat: .4, spin: 7, kind: 'star', dur, lift: 0 }));

// ---------------------------------------------------------------- slashes
cast.swordsman_a01 = c => { // Cleave: two heavy steel sweeps, second one back-handed
  const { m } = c, R = c.T(c.P.range) * 0.97, x = c.ox, y = c.oy + 4;
  m.add(new Arc(m, { x, y, angle: c.a, r: R, arc: 2.62, dir: 1, th: 13, ramp: STEEL, dur: .3, spark: { rate: 55, v: 55, shape: 'spark', life: .22 } }));
  m.add(new Arc(m, { x, y, angle: c.a, r: R * 1.1, arc: 2.5, dir: 1, th: 2, ramp: STEEL, dur: .3, tail: 1.8, fast: 1.5 }));
  dust(m, x + cos(c.a) * R * .6, y + sin(c.a) * R * .6 + 6, 6, 30);
  at(c, .13, () => { m.add(new Arc(m, { x, y, angle: c.a, r: R * .93, arc: 2.62, dir: -1, th: 13, ramp: STEEL, dur: .3, spark: { rate: 55, v: 55, shape: 'spark', life: .22 } })); m.burst({ x: x + cos(c.a) * R, y: y + sin(c.a) * R, n: 8, a: c.a, spread: 2.4, speed: 80, el: 'physical', shape: 'spark', life: .2 }); });
};
cast.swordsman_a02 = c => { // Rising Slash: vertical upward arc, dust and a rising spark column
  const { m } = c, R = c.T(c.P.range) * 1.0, sx = cos(c.a) >= 0 ? 1 : -1, x = c.ox, y = c.oy + 8;
  m.add(new Arc(m, { x, y, angle: c.a, r: R, arc: Math.PI, th: 11, ramp: STEEL, dur: .34, rim: true, spark: { rate: 40, v: 25, up: 40, shape: 'spark', life: .3 },
    path: u => { const f = lerp(-0.25, Math.PI * 0.92, u); return { x: x + sx * cos(f) * R * .95, y: y - sin(f) * R * 1.15, n: Math.atan2(-sin(f) * 1.15, sx * cos(f) * .95) }; } }));
  m.add(new c.K.Ring(m, { x: x + sx * R * .55, y: y + 4, r: R * .7, flat: .4, n: 1, dur: .35, el: 'physical' }));
  m.burst({ x: x + sx * R * .55, y: y + 4, n: 14, a: -Math.PI / 2, spread: 1.4, speed: 110, el: 'physical', shape: 'spark', life: .4, up: 30, g: 140 });
  dust(m, x + sx * R * .5, y + 4, 8, 35, -Math.PI / 2, 2);
};
cast.swordsman_a03 = c => { // Crescent Moon: three flying wind moons
  const { m } = c, R = c.T(c.P.range);
  [[-0.32, 0], [0.32, .1], [0, .2]].forEach(([da, dl], i) => at(c, dl, () => m.add(new Moon(m, { x: c.ox, y: c.oy + 2, angle: c.a + da, el: 'wind', R: 15 + i * 2, d: 8, d0: 8, dist: R * .85 + i * 6, dur: .38 }))));
  m.burst({ x: c.ox + cos(c.a) * 10, y: c.oy + sin(c.a) * 10, n: 8, a: c.a, spread: 1.4, speed: 70, el: 'wind', shape: 'leaf', life: .5 });
};
cast.swordsman_a04 = c => { // Piercing Lunge: needle lance with tip shock, pierce flashes
  const { m } = c, L = c.T(c.P.range) + 6, x = c.ox, y = c.oy + 4;
  m.add(new Spear(m, { x, y, angle: c.a, len: L, w: 5, el: 'physical', ramp: STEEL, dur: .26, lines: 4, puff: .5 }));
  [.55, 1].forEach((f, i) => at(c, .06 + i * .05, () => { m.add(new c.K.Flash(m, { x: x + cos(c.a) * L * f, y: y + sin(c.a) * L * f, el: 'physical', r: 5, dur: .14 })); }));
  m.add(new c.K.Ring(m, { x: x + cos(c.a) * L, y: y + sin(c.a) * L, el: 'physical', r: 12, n: 1, flat: .8, dur: .3 }));
  dust(m, x, y + 6, 6, 40, c.a + Math.PI, 1.4);
};
cast.swordsman_a05 = c => { // Flame Edge: jagged flame blade sweeps leaving embers + licking flames
  const { m } = c, R = c.T(c.P.range) * .97, x = c.ox, y = c.oy + 4;
  [1, -1].forEach((dir, i) => at(c, i * .13, () => { m.add(new Arc(m, { x, y, angle: c.a, r: R * (1 - i * .06), arc: 2.5, dir, th: 13, el: 'fire', dur: .34, jag: 2.2, spark: { rate: 60, v: 25, up: 35, shape: 'px', life: .5, size: 2, g: -40 } })); m.burst({ x: x + cos(c.a) * R * .8, y: y + sin(c.a) * R * .8, n: 10, a: c.a, spread: 2.6, speed: 60, el: 'fire', up: 40 }); }));
  m.add(new c.K.Emitter(m, { x, y, el: 'fire', dur: .6, rate: 40, spawn: (mm, f) => { const a = c.a + (f.R() - .5) * 2.4, d = R * (.6 + f.R() * .4); mm.emit({ x: x + cos(a) * d, y: y + sin(a) * d, vx: 0, vy: -26 - f.R() * 20, life: .5, s0: 2, s1: 0, ramp: f.rp, shape: 'px', glow: .6 }); } }));
};
cast.swordsman_a06 = c => { // Shield Bash: kite shield rams forward, 3 half-ring shock pulses, stun stars
  const { m } = c, R = c.T(c.P.range), x = c.ox, y = c.oy + 4, ex = x + cos(c.a) * R * .55, ey = y + sin(c.a) * R * .55;
  m.add(new ShieldFx(m, { x: ex, y: ey, angle: c.a, scale: 1.5, dur: .45 }));
  [0, .12, .24].forEach((d, i) => at(c, d, () => m.add(new Pulse(m, { x, y, angle: c.a, r0: R * .35, r: R * (.7 + i * .15), half: 1.5, el: 'physical', ramp: i === 2 ? GOLD : STEEL, dur: .3, thick: true }))));
  dust(m, ex, ey + 6, 6, 50, c.a, 2); m.burst({ x: ex, y: ey, n: 8, a: c.a, spread: 2.2, speed: 100, el: 'gold', shape: 'spark', life: .25 });
  at(c, .2, () => stars(c, x + cos(c.a) * R * .85, y + sin(c.a) * R * .85 - 8, 'gold', .9, 9, 3));
};
cast.swordsman_a12 = c => { // Frost Cut: icy blade + frozen crystals standing along the arc, snow burst
  const { m } = c, R = c.T(c.P.range) * .97, x = c.ox, y = c.oy + 4;
  m.add(new Arc(m, { x, y, angle: c.a, r: R, arc: 2.62, th: 10, el: 'ice', dur: .32, rim: true, spark: { rate: 45, v: 30, shape: 'shard', life: .45 } }));
  for (let i = 0; i < 6; i++) { const a = c.a - 1.2 + i * .48, d = R * (.9 + (i % 2) * .15); at(c, .06 + i * .035, () => { m.add(new Orbit(m, { x: x + cos(a) * d, y: y + sin(a) * d + 4, el: 'ice', n: 1, rad: 0, kind: 'crystal', size: 7 + (i % 3) * 2, dur: .7, flat: 0 })); m.burst({ x: x + cos(a) * d, y: y + sin(a) * d, n: 3, speed: 40, el: 'ice', shape: 'shard', life: .5 }); }); }
  at(c, .5, () => m.burst({ x: x + cos(c.a) * R * .8, y: y + sin(c.a) * R * .8, n: 14, a: c.a, spread: 3, speed: 60, el: 'ice', shape: 'shard', life: .5 }));
  m.add(new Aura(m, { x: x + cos(c.a) * R * .8, y: y + sin(c.a) * R * .8 - 6, el: 'ice', kind: 'plus', rate: 14, dur: .8, spread: 14, life: .8, vy: 6 }));
};
cast.swordsman_a14 = c => { // Bleeding Gash: one deep diagonal wound, blood spray and drips
  const { m } = c, R = c.T(c.P.range), x = c.ox + cos(c.a) * R * .55, y = c.oy + sin(c.a) * R * .55, nx = -sin(c.a), ny = cos(c.a), L = R * 1.1;
  m.add(new Line(m, { x: x - cos(c.a) * 4 + nx * L * .6, y: y - sin(c.a) * 4 + ny * L * .6 - 10, tx: x + cos(c.a) * 6 - nx * L * .6, ty: y + sin(c.a) * 6 - ny * L * .6 + 10, th: 8, ramp: ['#401018', '#a01828', '#e8e8f0', '#ffffff', '#ffffff'], dur: .26 }));
  m.add(new Line(m, { x: x + nx * L * .6 + 2, y: y + ny * L * .6 - 6, tx: x - nx * L * .6 + 2, ty: y - ny * L * .6 + 10, th: 5, ramp: BLOOD, dur: 1.1, layer: 'front' }));
  at(c, .08, () => { m.burst({ x, y, n: 18, a: c.a, spread: 1.8, speed: 130, el: 'blood', shape: 'px', size: 2, life: .6, g: 260 }); for (let i = 0; i < 4; i++) m.emit({ x: x + (i - 1.5) * 5, y: y + (i % 2) * 3, vx: 0, vy: 6, g: 120, life: .9, s0: 2, ramp: BLOOD, shape: 'px', glow: .2 }); });
  m.add(new c.K.Flash(m, { x, y, el: 'blood', r: 6, dur: .16 }));
};
cast.swordsman_a20 = c => { // Dragon Fang: two flaming fangs close like jaws, twice, flame breath at the bite
  const { m } = c, R = c.T(c.P.range) * .96, x = c.ox, y = c.oy + 4, fang = u => Math.pow(1 - u, .75) * Math.min(1, u * 7 + .2);
  const bite = (sc) => { [[-Math.PI / 4, 1], [Math.PI / 4, -1]].forEach(([da, dir]) => m.add(new Arc(m, { x, y, angle: c.a + da, r: R * sc, arc: Math.PI / 2, dir, th: 22, el: 'fire', dur: .38, prof: fang, jag: .5, fast: 1.5, spark: { rate: 40, v: 20, up: 20, shape: 'px', life: .4, size: 2 } })));
    at(c, .17, () => { const bx = x + cos(c.a) * R * sc, by = y + sin(c.a) * R * sc; m.add(new c.K.Flash(m, { x: bx, y: by, el: 'fire', r: 9, dur: .2 })); m.burst({ x: bx, y: by, n: 14, a: c.a, spread: 1.2, speed: 120, el: 'fire', up: 10 }); }); };
  bite(1); at(c, .2, () => bite(.88));
};
cast.swordsman_a21 = c => { // Guard Break: overhead chop smashes a shield into four pieces, heavy slow ripple
  const { m } = c, R = c.T(c.P.range), tx = c.ox + cos(c.a) * R * .62, ty = c.oy + 4 + sin(c.a) * R * .62;
  m.add(new Line(m, { x: tx + 3, y: ty - 34, tx: tx - 2, ty: ty + 4, th: 10, ramp: STEEL, dur: .3 }));
  at(c, .1, () => { m.add(new ShieldFx(m, { x: tx, y: ty, angle: c.a, scale: 1.7, dur: .8, split: 2.2 })); m.add(new c.K.Flash(m, { x: tx, y: ty, el: 'physical', r: 8, dur: .16 })); m.burst({ x: tx, y: ty, n: 12, speed: 90, el: 'physical', shape: 'chunk', up: 40, ramp: STEEL, g: 200 });
    for (let i = 0; i < 2; i++) at(c, i * .1, () => m.add(new c.K.Ring(m, { x: tx, y: ty + 6, el: 'ice', r: 22 - i * 5, n: 1, flat: .5, thick: 3, dur: .5 }))); });
};
cast.swordsman_a22 = c => { // Reaping Arc: scythe-like dark sweeps, souls peel off and rise
  const { m } = c, R = c.T(c.P.range) * 1.0, x = c.ox, y = c.oy + 4, hook = u => Math.sin(Math.PI * Math.min(1, u * .9 + .05)) * (u > .8 ? 1 + (u - .8) * 3 : 1);
  [[1, 0, R], [-1, .16, R * .9]].forEach(([dir, d, r]) => at(c, d, () => { m.add(new Arc(m, { x, y, angle: c.a, r, arc: 2.1, dir, th: 12, el: 'dark', dur: .34, rim: true, prof: hook, spark: { rate: 40, v: 15, up: 40, shape: 'wisp', life: .6 } }));
    for (let i = 0; i < 4; i++) { const a = c.a + dir * (i - 1.5) * .45; m.emit({ x: x + cos(a) * r, y: y + sin(a) * r, vx: 0, vy: -28 - i * 6, life: .9, s0: 3, s1: 1, ramp: ['#ddd0ff', '#b8a0f0', '#8060c0', '#4a3080', '#2a1850'], shape: 'wisp', glow: .7, drag: .5 }); } }));
};
cast.swordsman_a27 = c => { // Sword Dance: pirouette ring + three slim graceful ribbons from different angles, petals/sparkles
  const { m } = c, R = c.T(c.P.range), x = c.ox, y = c.oy + 4;
  m.add(new Spin(m, { x, y, follow: c.p, r: 17, dur: .6, rev: 1.5, blades: 1, el: 'physical', ramp: ['#503a50', '#c070a0', '#ffa0c8', '#ffe0ee', '#ffffff'], flat: .65, w: 7 }));
  [[-.55, 1, 0], [.5, -1, .13], [0, 1, .26]].forEach(([da, dir, d]) => at(c, d, () => { m.add(new Arc(m, { x, y, angle: c.a + da, r: R * (.92 + d * .3), arc: 2.4, dir, th: 5, ramp: ['#503a50', '#c070a0', '#ffa0c8', '#ffe0ee', '#ffffff'], dur: .38, tail: .8, spark: { rate: 40, v: 22, up: 10, shape: 'star', life: .4 } })); m.burst({ x: x + cos(c.a + da) * R, y: y + sin(c.a + da) * R, n: 5, speed: 40, a: c.a + da, spread: 2.4, el: 'physical', shape: 'leaf', life: .6, ramp: ['#ffe0ee', '#ffa0c8', '#c070a0'] }); }));
};
cast.swordsman_a28 = c => { // Searing Cross: three fire cuts form a burning asterisk that smoulders
  const { m } = c, R = c.T(c.P.range), fx = c.ox + cos(c.a) * R * .62, fy = c.oy + 4 + sin(c.a) * R * .62, L = R * .6;
  [[Math.PI / 4, 0], [-Math.PI / 4, .11], [Math.PI / 2, .22]].forEach(([ang, d], i) => at(c, d, () => { const dx = cos(ang) * L, dy = sin(ang) * L * .9; m.add(new Line(m, { x: fx - dx, y: fy - dy, tx: fx + dx, ty: fy + dy, th: 6, el: 'fire', jag: 1, dur: .85 })); m.add(new c.K.Flash(m, { x: fx, y: fy, el: 'fire', r: 5 + i * 2, dur: .16 })); m.burst({ x: fx + dx, y: fy + dy, n: 6, speed: 60, el: 'fire', up: 30 }); }));
  m.add(new c.K.Emitter(m, { x: fx, y: fy, el: 'fire', dur: 1.1, rate: 24, spawn: (mm, f) => { const a = f.R() * TAU, d = f.R() * L; mm.emit({ x: fx + cos(a) * d, y: fy + sin(a) * d * .8, vx: 0, vy: -24, life: .5, s0: 2, ramp: f.rp, shape: 'px', glow: .6 }); } }));
};
cast.swordsman_a30 = c => { // Judgment Cut: three holy cuts, then a light blade falls through the cross
  const { m } = c, R = c.T(c.P.range), x = c.ox, y = c.oy + 4, fx = x + cos(c.a) * R * .62, fy = y + sin(c.a) * R * .62;
  [[-.6, 1, R], [.6, -1, R * .95], [0, 1, R * 1.05]].forEach(([da, dir, r], i) => at(c, i * .1, () => m.add(new Arc(m, { x, y, angle: c.a + da, r, arc: 2.2 - i * .15, dir, th: 8, el: 'holy', dur: .3, rim: true, spark: { rate: 30, v: 20, shape: 'plus', life: .4 } }))));
  at(c, .3, () => { m.add(new Line(m, { x: fx, y: fy - 70, tx: fx, ty: fy + 4, th: 6, el: 'holy', dur: .3 })); m.add(new c.K.Rays(m, { x: fx, y: fy, el: 'holy', n: 12, r: 28, dur: .3 })); m.add(new c.K.Flash(m, { x: fx, y: fy, el: 'holy', r: 8, dur: .25 })); m.add(new Line(m, { x: fx - 12, y: fy - 14, tx: fx + 12, ty: fy - 14, th: 3, el: 'holy', dur: .3 })); m.burst({ x: fx, y: fy, n: 12, speed: 50, up: 60, el: 'holy', shape: 'plus' }); });
};
cast.swordsman_a31 = c => { // Venom Edge: poison-dripping blade, droplets fall, toxic cloud at the tip
  const { m } = c, R = c.T(c.P.range) * .97, x = c.ox, y = c.oy + 4;
  m.add(new Arc(m, { x, y, angle: c.a, r: R, arc: 2.09, th: 9, el: 'poison', dur: .36, rim: true, spark: { rate: 36, v: 8, g: 160, shape: 'px', life: .6, size: 2 } }));
  for (let i = 0; i < 9; i++) { const a = c.a - 1 + i * .26, d = R * (.7 + (i % 3) * .14); at(c, .05 + i * .03, () => m.emit({ x: x + cos(a) * d, y: y + sin(a) * d, vx: 0, vy: 0, g: 200, life: .8, s0: 2, s1: 1, ramp: ramp('poison'), shape: 'px', glow: .5 })); }
  at(c, .25, () => { m.add(new c.K.Blast(m, { x: x + cos(c.a) * R * .9, y: y + sin(c.a) * R * .9, el: 'poison', r: 15, dur: .8, hot: .8, seed: c.seed })); m.burst({ x: x + cos(c.a) * R * .9, y: y + sin(c.a) * R * .9, n: 6, speed: 20, el: 'poison', shape: 'bubble', life: .9 }); });
};

// ---------------------------------------------------------------- thrusts
cast.swordsman_a19 = c => { // Triple Thrust: three staggered needle strikes, each farther, last one fat
  const { m } = c, L = c.T(c.P.range) + 4, x = c.ox, y = c.oy + 4;
  [[-.1, 0, L * .9, 3, .8], [.1, .09, L * .96, 3.5, .8], [0, .18, L, 6, .95]].forEach(([da, d, len, w], i) => at(c, d, () => { const a = c.a + da; m.add(new Spear(m, { x, y, angle: a, len, w, el: 'physical', ramp: i === 2 ? ['#40204a', '#a060d0', '#e0b0ff', '#ffffff', '#ffffff'] : STEEL, dur: .22, lines: 3, puff: .3 }));
    m.add(new c.K.Flash(m, { x: x + cos(a) * len, y: y + sin(a) * len, el: 'physical', r: 4 + i * 2, dur: .13 })); m.burst({ x: x + cos(a) * len, y: y + sin(a) * len, n: 5 + i * 3, a, spread: 1.2, speed: 110, el: 'physical', shape: 'spark', life: .22 }); }));
  [.4, .7].forEach((f, i) => at(c, .2 + i * .04, () => m.add(new c.K.Ring(m, { x: x + cos(c.a) * L * f, y: y + sin(c.a) * L * f, el: 'physical', r: 9, flat: 1, n: 1, dur: .25 }))));
};
cast.swordsman_a25 = c => { // Vorpal Edge: a hairline cut tears open into an arcane rift, stars spill out
  const { m } = c, L = c.T(c.P.range) + 4;
  m.add(new Rift(m, { x: c.ox, y: c.oy + 4, angle: c.a, len: L, el: 'arcane', dur: .7, seed: c.seed }));
  m.add(new c.K.Flash(m, { x: c.ox + cos(c.a) * L, y: c.oy + 4 + sin(c.a) * L, el: 'arcane', r: 8, dur: .25 }));
};
cast.swordsman_a34 = c => { // Executioner: heavy dark lance, then a guillotine blade drops at the tip
  const { m } = c, L = c.T(c.P.range) + 2, x = c.ox, y = c.oy + 4, tx = x + cos(c.a) * L, ty = y + sin(c.a) * L;
  m.add(new Spear(m, { x, y, angle: c.a, len: L, w: 9, el: 'dark', dur: .4, lines: 2, puff: .6, puffRamp: ramp('dark') }));
  at(c, .16, () => { m.add(new Line(m, { x: tx, y: ty - 56, tx, ty: ty + 3, th: 9, ramp: ['#2a0a30', '#7a1038', '#d02048', '#ff98a8', '#ffffff'], dur: .28 })); m.add(new Line(m, { x: tx - 14, y: ty + 3, tx: tx + 14, ty: ty + 3, th: 2, el: 'blood', dur: .5, layer: 'back' }));
    m.add(new c.K.Flash(m, { x: tx, y: ty, el: 'blood', r: 8, dur: .22 })); m.add(new c.K.Ring(m, { x: tx, y: ty + 4, el: 'dark', r: 24, n: 2, flat: .5, dur: .5 })); m.burst({ x: tx, y: ty, n: 14, speed: 90, el: 'blood', up: 40, g: 200 }); m.burst({ x: tx, y: ty, n: 10, speed: 50, el: 'dark', shape: 'wisp', up: 30 }); });
};

// ---------------------------------------------------------------- nova
cast.swordsman_a07 = c => { // Whirlwind: one steel blade spins around the hero, ground dust ring
  const { m } = c, R = c.T(c.P.radius);
  m.add(new Spin(m, { x: c.ox, y: c.oy + 4, follow: c.p, r: R * .88, dur: .55, rev: 1.7, blades: 2, el: 'physical', ramp: STEEL, flat: .8, w: 10 }));
  m.add(new c.K.Ring(m, { x: c.ox, y: c.oy + 8, el: 'physical', r: R, n: 1, flat: .6, dash: 4, dur: .6 })); dust(m, c.ox, c.oy + 8, 12, R * 1.4);
};
cast.swordsman_a10 = c => { // Blade Storm: six wind blades spiral outward riding a green gale
  const { m } = c, R = c.T(c.P.radius);
  m.add(new Spiral(m, { x: c.ox, y: c.oy + 4, r: R, n: 6, turns: 1.6, dur: .75, el: 'wind', seed: c.seed }));
  m.add(new c.K.Vortex(m, { x: c.ox, y: c.oy + 8, el: 'wind', r: 12, h: 40, dur: .6 }));
  at(c, .3, () => m.burst({ x: c.ox, y: c.oy + 4, n: 16, speed: R * 2, el: 'wind', shape: 'leaf' }));
};
cast.swordsman_a33 = c => { // Cyclone Slash: big tornado funnel of stacked cutting rings
  const { m } = c, R = c.T(c.P.radius);
  m.add(new Funnel(m, { x: c.ox, y: c.oy + 8, r: R, h: 70, dur: 1, el: 'wind', seed: c.seed }));
  m.add(new c.K.Ring(m, { x: c.ox, y: c.oy + 8, el: 'wind', r: R, n: 2, flat: .55, dash: 3, dur: .7 }));
  m.burst({ x: c.ox, y: c.oy + 6, n: 22, speed: R * 2.2, el: 'wind', shape: 'leaf', up: 40 });
};
cast.swordsman_u01 = c => { // Sword Saint's Wrath: twelve straight blade-cuts burst out radially, huge shock rings
  const { m } = c, R = c.T(c.P.radius), x = c.ox, y = c.oy + 6;
  m.add(new c.K.Flash(m, { x, y, el: 'physical', r: 22, dur: .3 }));
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + .2, d = (i % 3) * .035; at(c, d, () => m.add(new Line(m, { x: x + cos(a) * 8, y: y + sin(a) * 8 * .75, tx: x + cos(a) * R, ty: y + sin(a) * R * .75, th: i % 2 ? 4 : 6, ramp: STEEL, dur: .34 }))); }
  [0, .08, .17].forEach((d, i) => at(c, d, () => m.add(new c.K.Ring(m, { x, y, el: 'physical', r: R * (1 - i * .16), n: 1, flat: .75, thick: 3, dur: .5 }))));
  m.add(new Scar(m, { x, y, r: R * .9, n: 10, dur: 1.2, ramp: STEEL, jag: 9 }));
  ringDots(m, x, y, R * .3, 28, { v: R * 1.7, flat: .75, ramp: STEEL, size: 2, life: .5, shape: 'spark' }); dust(m, x, y, 16, R * 1.3);
};
cast.swordsman_a24 = c => { // Blood Pact: crimson pentagram circle, blood siphoned from each foe into the hero
  const { m } = c, R = c.T(c.P.radius), x = c.ox, y = c.oy + 6, ts = (c.g.monstersIn ? c.g.monstersIn(c.p.x, c.p.y, R) : []).slice(0, 7);
  m.add(new c.K.Glyph(m, { x, y, el: 'blood', r: R * .98, sides: 5, dur: 1, spin: 1.3 }));
  m.add(new c.K.Ring(m, { x, y, el: 'dark', r: R, n: 1, flat: .6, dash: 3, dur: .6 }));
  ts.forEach((t, i) => at(c, .1 + i * .06, () => m.add(new Siphon(m, { x: t.x, y: t.y - 6, end: c.p, el: 'blood', dur: .75, seed: c.seed + i }))));
  if (!ts.length) for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; at(c, .1 + i * .05, () => m.add(new Siphon(m, { x: x + cos(a) * R * .8, y: y + sin(a) * R * .5, end: c.p, el: 'blood', dur: .75, seed: c.seed + i }))); }
  at(c, .6, () => { m.add(new c.K.Flash(m, { x, y: y - 8, el: 'blood', r: 9, dur: .25 })); m.burst({ x, y: y - 8, n: 10, speed: 30, up: 60, el: 'blood', shape: 'plus' }); });
};

// ---------------------------------------------------------------- buffs / shields / heal / taunt
cast.swordsman_a08 = c => { // War Cry: roar shock-rings + chevrons rise for 12 s (attack up)
  const { m } = c, x = c.ox, y = c.oy;
  m.add(new Shout(m, { x, y, a: c.a, el: 'fire', dur: .6, follow: c.p }));
  m.add(new Aura(m, { x, y, follow: c.p, el: 'fire', kind: 'chevron', rate: 8, dur: Math.min(c.P.dur || 12, 12), spread: 14, life: .9, vy: -24 }));
};
cast.swordsman_a09 = c => { // Iron Stance: boots plant, steel plates rotate around the hero
  const { m } = c, x = c.ox, y = c.oy + 6;
  m.add(new c.K.Ring(m, { x, y, el: 'physical', r: 26, n: 2, flat: .5, thick: 3, dur: .5 })); m.add(new Scar(m, { x, y, r: 22, n: 6, dur: .9, ramp: STEEL, jag: 4 })); dust(m, x, y + 2, 10, 50);
  m.add(new Orbit(m, { x: c.p.x, y: c.p.y - 4, follow: c.p, dy: -6, n: 5, rad: 17, kind: 'plate', ramp: STEEL, spin: .9, dur: Math.min(c.P.dur || 12, 12), flat: .55 }));
};
cast.swordsman_a15 = c => { // Taunting Roar: red shout, '!' marks pop at the edge, aggro lines run inward
  const { m } = c;
  m.add(new Beacon(m, { x: c.ox, y: c.oy, follow: c.p, r: c.T(c.P.radius), dur: Math.min(c.P.dur || 5, 5), seed: c.seed }));
};
cast.swordsman_a16 = c => { // Battle Trance: three ghost blades whirl around the hero (attack speed)
  const { m } = c;
  m.add(new c.K.Ring(m, { x: c.ox, y: c.oy + 6, el: 'lightning', r: 24, n: 2, flat: .5, dur: .5 })); m.add(new c.K.Flash(m, { x: c.ox, y: c.oy, el: 'gold', r: 9, dur: .2 }));
  m.add(new Orbit(m, { x: c.p.x, y: c.p.y, follow: c.p, dy: -6, n: 3, rad: 16, kind: 'blade', size: 14, ramp: ['#403008', '#d09a18', '#ffe060', '#fff8c0', '#ffffff'], spin: 6.5, dur: Math.min(c.P.dur || 16, 16), flat: .65, trail: 4 }));
};
cast.swordsman_a23 = c => { // Second Wind: two green-gold strands spiral up around the hero
  const { m } = c;
  m.add(new Helix(m, { x: c.ox, y: c.oy + 8, follow: c.p, dur: 1.2, h: 44, r: 11, seed: c.seed }));
  m.add(new c.K.Ring(m, { x: c.ox, y: c.oy + 8, el: 'nature', r: 22, n: 1, flat: .5, dur: .6 })); m.add(new c.K.Flash(m, { x: c.ox, y: c.oy - 10, el: 'holy', r: 8, dur: .3, a: .6 }));
};
cast.swordsman_a29 = c => { // Glacial Bulwark: ring of ice crystals + frost glyph
  const { m } = c, x = c.ox, y = c.oy + 6;
  m.add(new c.K.Glyph(m, { x, y, el: 'ice', r: 24, sides: 6, dur: .9 })); m.add(new c.K.Ring(m, { x, y, el: 'ice', r: 26, n: 2, flat: .5, dur: .5 }));
  m.burst({ x, y, n: 12, speed: 70, el: 'ice', shape: 'shard' });
  m.add(new Orbit(m, { x: c.p.x, y: c.p.y, follow: c.p, dy: -2, n: 6, rad: 18, kind: 'crystal', size: 12, el: 'ice', spin: .8, dur: Math.min(c.P.dur || 8, 8), flat: .55, lift: -2 }));
  m.add(new c.K.Dome(m, { x: c.p.x, y: c.p.y, el: 'ice', r: 15, dur: Math.min(c.P.dur || 8, 8), follow: c.p }));
};
cast.swordsman_a32 = c => { // Rallying Banner: a golden standard planted at the hero's side, shield icons rise
  const { m } = c;
  m.add(new Banner(m, { x: c.p.x + 11, y: c.p.y + 2, follow: c.p, dx: 11, dur: Math.min(c.P.dur || 8, 8) }));
  m.add(new c.K.Ring(m, { x: c.ox, y: c.oy + 6, el: 'holy', r: 30, n: 2, flat: .5, dur: .6 })); m.add(new c.K.Rays(m, { x: c.ox + 11, y: c.oy - 24, el: 'holy', n: 10, r: 24, dur: .4 }));
  m.add(new Aura(m, { x: c.ox, y: c.oy, follow: c.p, el: 'holy', kind: 'shield', rate: 3, dur: Math.min(c.P.dur || 8, 8), spread: 12, life: 1, vy: -18 }));
};
cast.swordsman_u04 = c => { // Titan's Might: earth erupts, rocks orbit and dust rises for the long duration
  const { m } = c, x = c.ox, y = c.oy + 6, dur = Math.min(c.P.dur || 24, 24);
  m.add(new c.K.Glyph(m, { x, y, el: 'earth', r: 34, sides: 6, dur: 1.1 })); m.add(new c.K.Spikes(m, { x, y, el: 'earth', mode: 'ring', r: 24, n: 8, h: 20, dur: .8 })); m.add(new Scar(m, { x, y, r: 34, n: 8, dur: 1.4, el: 'earth' }));
  m.add(new c.K.Ring(m, { x, y, el: 'earth', r: 40, n: 3, flat: .5, thick: 3, dur: .7 })); m.burst({ x, y, n: 20, speed: 90, el: 'earth', shape: 'chunk', up: 80 });
  m.add(new Orbit(m, { x: c.p.x, y: c.p.y, follow: c.p, dy: -6, n: 5, rad: 21, kind: 'rock', size: 4, el: 'earth', spin: 1.1, dur, flat: .6, wob: 3 }));
  m.add(new Aura(m, { x, y, follow: c.p, el: 'earth', kind: 'chevron', ramp: GOLD, rate: 3, dur, spread: 16, life: 1.1, vy: -20 }));
  m.add(new Beacon(m, { x, y, follow: c.p, r: 30, dur, seed: c.seed, mode: 'pulse', el: 'earth', ramp: GOLD }));
};

// ---------------------------------------------------------------- beam
cast.swordsman_u05 = c => { // Blade of Ruin: a colossal dark sword blade of energy channelled along the aim line
  const { m } = c;
  m.add(new Ruin(m, { x: c.ox, y: c.oy + 2, angle: c.a, len: c.T(c.P.len), dur: c.P.dur || 2.5, el: 'dark', seed: c.seed, follow: c.p }));
};

// ---------------------------------------------------------------- ultimates: slash flurry
cast.swordsman_u03 = c => { // Thousand Cuts: eight rapid criss-cross cuts, a final X
  const { m } = c, R = c.T(c.P.range) + 6, x = c.ox, y = c.oy + 4;
  for (let i = 0; i < 8; i++) { const R_ = c.R, d = i * .055, ang = c.a + (R_() - .5) * 1.5, dist = R * (.35 + R_() * .6), px_ = x + cos(ang) * dist, py_ = y + sin(ang) * dist, sa = R_() * TAU, L = 16 + R_() * 16;
    at(c, d, () => { m.add(new Line(m, { x: px_ - cos(sa) * L, y: py_ - sin(sa) * L, tx: px_ + cos(sa) * L, ty: py_ + sin(sa) * L, th: 4, ramp: i % 2 ? STEEL : ['#40204a', '#a060d0', '#e0d0ff', '#ffffff', '#ffffff'], dur: .2 })); m.add(new c.K.Flash(m, { x: px_, y: py_, el: 'physical', r: 3, dur: .1 })); m.burst({ x: px_, y: py_, n: 3, speed: 70, el: 'physical', shape: 'spark', life: .18 }); }); }
  at(c, .5, () => { const fx = x + cos(c.a) * R * .62, fy = y + sin(c.a) * R * .62; for (const s of [-1, 1]) m.add(new Line(m, { x: fx - 18, y: fy - 18 * s, tx: fx + 18, ty: fy + 18 * s, th: 6, ramp: ['#503000', '#d09020', '#ffe070', '#ffffff', '#ffffff'], dur: .3 })); m.add(new c.K.Flash(m, { x: fx, y: fy, el: 'gold', r: 10, dur: .22 })); m.add(new c.K.Rays(m, { x: fx, y: fy, el: 'gold', n: 10, r: 26, dur: .26 })); });
};

// ---------------------------------------------------------------- movement
cast.swordsman_m01 = c => { // Charge: bull rush with chevron bow-wave and dust
  c.m.add(new Charge(c.m, { x: c.ox, y: c.oy + 4, p: c.p, angle: c.a, len: c.T(c.P.dist), seed: c.seed }));
};
cast.swordsman_m02 = c => { // Leap Strike: parabolic leap with ghost trail, shadow, slam at landing
  c.m.add(new Leap(c.m, { x: c.ox, y: c.oy + 6, angle: c.a, len: c.T(c.P.dist), seed: c.seed }));
};
class BootWings extends Fx { // winged boots: pale feather wings flap at the ankles and a bold wind ring pulses on the ground
  constructor(m, o) { super(o, o.dur); this.rp = ramp('wind'); }
  tick() { const o = this.options; o.x = o.follow.x; o.y = o.follow.y; }
  draw(ctx, ox, oy) {
    const o = this.options, x = Math.round(o.x - ox), y = Math.round(o.y - oy), t = this.t, fa = clamp((o.dur - t) / .5) * clamp(t / .15), fl = Math.sin(t * 22);
    ctx.globalAlpha = fa * .8; pring(ctx, x, y + 6, 15, this.rp[3], 1, 1, 6, t * 5, t * 5 + 2.6, 1); pring(ctx, x, y + 6, 15, this.rp[3], 1, 1, 6, t * 5 + Math.PI, t * 5 + Math.PI + 2.6, 1);
    ctx.globalAlpha = fa;
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const ln = 9 - i * 1.5, ang = -0.5 - i * .32 - fl * .35; pline(ctx, x + s * 6, y + 4, x + s * (6 + Math.cos(ang) * ln * 1.3), y + 4 + Math.sin(ang) * ln, 1, i ? this.rp[3] : '#ffffff'); pline(ctx, x + s * 6, y + 5, x + s * (6 + Math.cos(ang) * ln * 1.3), y + 5 + Math.sin(ang) * ln, 1, this.rp[2]); }
    ctx.globalAlpha = 1;
  }
}
cast.swordsman_m03 = c => {
  c.m.add(new BootWings(c.m, { x: c.ox, y: c.oy, follow: c.p, dur: Math.min(c.P.dur || 8, 8) })); // Sprint: wind rings, winged boots, speed streaks while moving
  const { m } = c, dur = Math.min(c.P.dur || 8, 8);
  m.add(new c.K.Ring(m, { x: c.ox, y: c.oy + 8, el: 'wind', r: 22, n: 2, flat: .5, dur: .5 })); m.burst({ x: c.ox, y: c.oy + 8, n: 12, speed: 70, el: 'wind', shape: 'leaf', up: 20 });
  m.add(new Aura(m, { x: c.ox, y: c.oy, follow: c.p, el: 'wind', kind: 'streak', rate: 28, dur, spread: 4, life: .3 }));
  m.add(new Aura(m, { x: c.ox, y: c.oy, follow: c.p, el: 'wind', kind: 'plus', rate: 2.5, dur, spread: 10, life: .8, vy: -16 }));
};
cast.swordsman_m04 = c => { // Evasive Roll: tumbling coil afterimages, dust and an invulnerability shimmer
  c.m.add(new Roll(c.m, { x: c.ox, y: c.oy + 4, p: c.p, angle: c.a, len: c.T(c.P.dist), seed: c.seed }));
};
cast.swordsman_m05 = c => { // Gale Dash: wind ribbons with blade-moons slicing along the path
  c.m.add(new Gale(c.m, { x: c.ox, y: c.oy + 4, angle: c.a, len: c.T(c.P.dist), el: 'wind', seed: c.seed }));
};

// ---------------------------------------------------------------- ground
cast.swordsman_a11 = c => { // Earthsplitter windup: gold cracks creep across the marked ground
  const { m } = c, r = c.T(c.P.radius);
  m.add(new Tele(m, { x: c.tx, y: c.ty, r, el: 'earth', dur: (c.P.delay ?? .85) - .02, cracks: 7, fill: true, flat: .85, pulse: 10, spark: .5, sparkShape: 'chunk', ramp: ['#2a1c10', '#a88050', '#ffc040', '#ffe890', '#ffffff'] }));
  dust(m, c.ox, c.oy + 6, 6, 30);
};
ground.swordsman_a11 = c => { // the earth is cleaved open: bright fissures, rock spikes, flying chunks
  const { m } = c, r = c.T(c.P.radius), x = c.tx, y = c.ty;
  m.add(new Scar(m, { x, y, r: r * 1.05, n: 8, dur: 1.5, jag: 9, ramp: ['#2a1c10', '#a88050', '#ffb030', '#ffe890', '#ffffff'] }));
  m.add(new c.K.Spikes(m, { x, y, el: 'earth', mode: 'field', r: r * .85, n: 11, h: 26, dur: .8 })); m.add(new c.K.Ring(m, { x, y, el: 'earth', r, n: 2, flat: .85, thick: 3, dur: .5 })); m.add(new c.K.Flash(m, { x, y, el: 'gold', r: 14, dur: .22 }));
  m.burst({ x, y, n: 24, speed: r * 2.6, el: 'earth', shape: 'chunk', up: 100, ry: r }); m.burst({ x, y, n: 12, speed: r, el: 'earth', shape: 'smoke', size: 4, s1: 7, life: .9, glow: 0 });
};
cast.swordsman_a13 = c => { // Thunder Strike windup: storm cloud gathers over a crackling ring
  const { m } = c, r = c.T(c.P.radius), d = (c.P.delay ?? .55) - .02;
  m.add(new Tele(m, { x: c.tx, y: c.ty, r, el: 'lightning', dur: d, fill: true, flat: .85, pulse: 30, spark: .7, sparkShape: 'spark' })); m.add(new Cloud(m, { x: c.tx, y: c.ty - 66, r: r * .75, dur: d + .2, seed: c.seed }));
};
ground.swordsman_a13 = c => { // forked lightning slams in, radial arcs, stunned stars
  const { m } = c, r = c.T(c.P.radius), x = c.tx, y = c.ty;
  for (let i = 0; i < 2; i++) m.add(new c.K.Bolt(m, { x: x + (i ? 8 : -6), y: y - 130, tx: x, ty: y, el: 'lightning', jag: 18, w: i ? 3 : 5, dur: .4, branches: 3 }));
  at(c, .05, () => { m.add(new c.K.Flash(m, { x, y, el: 'lightning', r: 16, dur: .24 })); m.add(new c.K.Ring(m, { x, y, el: 'lightning', r, n: 2, flat: .85, thick: 3, dur: .5 })); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + .3; m.add(new c.K.Bolt(m, { x, y, tx: x + cos(a) * r * .95, ty: y + sin(a) * r * .8, el: 'lightning', jag: 8, w: 2, dur: .3, branches: 1 })); } m.burst({ x, y, n: 26, speed: r * 3, el: 'lightning', shape: 'spark' }); });
  m.add(new Scar(m, { x, y, r: r * .6, n: 6, dur: .9, el: 'lightning', jag: 5 })); at(c, .15, () => stars(c, x, y - 12, 'lightning', .9, 10, 4));
};
cast.swordsman_a26 = c => { // Hammerfall windup: a giant war hammer drops out of the sky onto a shrinking marker
  const { m } = c, r = c.T(c.P.radius), d = (c.P.delay ?? .55) - .02;
  m.add(new Tele(m, { x: c.tx, y: c.ty, r, el: 'physical', dur: d, fill: true, inner: true, flat: .85, pulse: 16, ramp: ['#40302a', '#c05030', '#ff9060', '#ffd0b0', '#ffffff'] }));
  m.add(new Hammer(m, { x: c.tx, y: c.ty, fall: d, dur: d + .12, from: 190 }));
};
ground.swordsman_a26 = c => { // the hammer lands: crater cracks, double shock rings, debris, stun stars
  const { m } = c, r = c.T(c.P.radius), x = c.tx, y = c.ty;
  m.add(new c.K.Flash(m, { x, y, el: 'physical', r: 14, dur: .2 })); [0, .07].forEach((d, i) => at(c, d, () => m.add(new c.K.Ring(m, { x, y, el: 'physical', r: r * (1 - i * .25), n: 1, flat: .8, thick: 3, dur: .5 }))));
  m.add(new Scar(m, { x, y, r: r * .95, n: 9, dur: 1.2, ramp: ['#2c2c38', '#8a8aa0', '#ffb070', '#ffe0b0', '#ffffff'], jag: 7 }));
  m.burst({ x, y, n: 18, speed: r * 2.6, el: 'earth', shape: 'chunk', up: 100 }); dust(m, x, y, 16, r * 1.2); at(c, .12, () => stars(c, x, y - 14, 'gold', .9, 11, 3));
};
cast.swordsman_a35 = c => { // Meteor Strike windup: burning ring and ominous red marker
  const { m } = c, r = c.T(c.P.radius), d = (c.P.delay ?? .55) - .02;
  m.add(new Tele(m, { x: c.tx, y: c.ty, r, el: 'fire', dur: d, fill: true, inner: true, flat: .85, pulse: 18, spark: .6 }));
};
ground.swordsman_a35 = c => { // meteor falls in at an angle, crater, shock fire, burning embers linger
  const { m } = c, r = c.T(c.P.radius), x = c.tx, y = c.ty;
  m.add(new c.K.Fall(m, { x, y, el: 'fire', fx: 80, fy: -170, fall: .32, size: 7, onLand: () => { m.add(new c.K.Flash(m, { x, y, el: 'fire', r: 18, dur: .26 })); m.add(new c.K.Ring(m, { x, y, el: 'fire', r: r * 1.05, n: 2, flat: .85, thick: 3, dur: .55 })); m.add(new c.K.Blast(m, { x, y, el: 'fire', r: r * 1.1, dur: .7, seed: c.seed, rise: 10 })); m.add(new Scar(m, { x, y, r: r * .8, n: 7, dur: 1.4, el: 'fire' }));
    m.burst({ x, y, n: 34, speed: r * 3, el: 'fire', up: 70, size: 2 }); m.burst({ x, y, n: 10, speed: r * 1.6, el: 'earth', shape: 'chunk', up: 90 }); m.add(new c.K.Emitter(m, { x, y, el: 'fire', dur: 1.4, rate: 30, spawn: (mm, f) => { const a = f.R() * TAU, d = Math.sqrt(f.R()) * r; mm.emit({ x: x + cos(a) * d, y: y + sin(a) * d * .8, vx: 0, vy: -20 - f.R() * 14, life: .55, s0: 2, ramp: f.rp, shape: 'px', glow: .6 }); } })); } }));
};
cast.swordsman_u02 = c => { // Final Judgment windup: a vast holy seal, a giant sword of light descends
  const { m } = c, r = c.T(c.P.radius), d = (c.P.delay ?? .85) - .02;
  m.add(new Tele(m, { x: c.tx, y: c.ty, r, el: 'holy', dur: d + .1, fill: true, inner: true, flat: .75, pulse: 8 })); m.add(new c.K.Glyph(m, { x: c.tx, y: c.ty, el: 'holy', r: r * .86, sides: 8, dur: d + .1, spin: 1.1 }));
  m.add(new GiantSword(m, { x: c.tx, y: c.ty, fall: d, dur: d + .15, h: 110, from: 240, el: 'holy', w: 10 }));
};
ground.swordsman_u02 = c => { // the blade strikes: pillar of light, radiant cross-cracks, rings to the full radius, rising feathers
  const { m } = c, r = c.T(c.P.radius), x = c.tx, y = c.ty;
  m.add(new c.K.Flash(m, { x, y, el: 'holy', r: 26, dur: .35 })); m.add(new c.K.Pillar(m, { x, y, el: 'holy', h: 180, w: 24, dur: .8 })); m.add(new c.K.Rays(m, { x, y: y - 6, el: 'holy', n: 24, r: r, dur: .5 }));
  [0, .1, .2].forEach((d, i) => at(c, d, () => m.add(new c.K.Ring(m, { x, y, el: 'holy', r: r * (1 - i * .18), n: 1, flat: .8, thick: 3, dur: .6 }))));
  m.add(new Scar(m, { x, y, r: r * .95, n: 12, dur: 1.4, el: 'holy', jag: 10 }));
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; at(c, .08 + (i % 4) * .05, () => m.add(new c.K.Pillar(m, { x: x + cos(a) * r * .72, y: y + sin(a) * r * .6, el: 'holy', h: 70, w: 5, dur: .5 }))); }
  m.burst({ x, y, n: 26, speed: 50, up: 110, el: 'holy', shape: 'plus', life: 1.1, ry: r * .6, rx: r });
};

// ---------------------------------------------------------------- projectiles
const projTrailEmit = (g, pr, dt, key, fn) => { pr[key] = (pr[key] || 0) + dt; if (pr[key] < .03) return; pr[key] = 0; fn(g.fxm); };
cast.swordsman_a17 = c => { // Blade Throw: wrist flick, a short arc and the sword leaves the hand
  const { m } = c;
  m.add(new Arc(m, { x: c.ox, y: c.oy + 4, angle: c.a, r: 18, arc: 1.7, th: 5, ramp: STEEL, dur: .22, rim: true })); m.burst({ x: c.ox + cos(c.a) * 14, y: c.oy + sin(c.a) * 14, n: 6, a: c.a, spread: .8, speed: 90, el: 'physical', shape: 'spark', life: .2 });
};
proj.swordsman_a17 = {
  draw(ctx, pr, x, y, t) { const a = t * 22; sword(ctx, x - cos(a) * 6, y - sin(a) * 6, a, 13, STEEL); px(ctx, x - 1, y - 1, 2, '#fff'); },
  trail(g, pr, dt) { projTrailEmit(g, pr, dt, '_a', m => { const a = (pr.a || 0) + Math.PI; m.emit({ x: pr.x, y: pr.y, vx: cos(a) * 20, vy: sin(a) * 20, life: .22, s0: 2, s1: 0, ramp: STEEL, shape: 'spark', glow: .5, drag: 3 }); }); },
  impact(g, pr, x, y) { const m = g.fxm; for (const s of [-1, 1]) m.add(new Line(m, { x: x - 11, y: y - 11 * s, tx: x + 11, ty: y + 11 * s, th: 3, ramp: STEEL, dur: .2 })); m.burst({ x, y, n: 8, a: pr.a, spread: 2.4, speed: 100, el: 'physical', shape: 'spark', life: .22 }); },
};
cast.swordsman_a18 = c => { // Shockwave: blade driven into the ground, ripple race
  const { m } = c, x = c.ox + cos(c.a) * 14, y = c.oy + 8 + sin(c.a) * 12;
  m.add(new c.K.Ring(m, { x, y, el: 'earth', r: 18, n: 2, flat: .5, thick: 3, dur: .4 })); m.add(new Pulse(m, { x: c.ox, y: c.oy + 6, angle: c.a, r0: 8, r: 30, half: 1.0, el: 'earth', dur: .3, thick: true })); m.burst({ x, y, n: 10, speed: 70, a: c.a, spread: 1.4, el: 'earth', shape: 'chunk', up: 50 }); dust(m, x, y + 2, 6, 40, c.a, 1.6);
};
proj.swordsman_a18 = {
  draw(ctx, pr, x, y, t) { const a = pr.a || 0, nx = -sin(a), ny = cos(a), W = 11; for (let j = -W; j <= W; j++) { const f = Math.abs(j) / W, bx = x + nx * j - cos(a) * f * 6, by = y + ny * j - sin(a) * f * 6; ctx.fillStyle = C(ramp('earth'), 0.35 + (1 - f) * .6); ctx.fillRect(Math.round(bx), Math.round(by), 2, 2); ctx.fillStyle = C(ramp('earth'), 0.2); ctx.fillRect(Math.round(bx - cos(a) * 3), Math.round(by - sin(a) * 3), 2, 2); } for (let i = 0; i < 4; i++) { const j = Math.sin(t * 17 + i * 2) * W * .8; px(ctx, x + nx * j + cos(a) * 2, y + ny * j + sin(a) * 2 - Math.abs(Math.sin(t * 22 + i)) * 4, 2, C(ramp('earth'), .95)); } },
  trail(g, pr, dt) { projTrailEmit(g, pr, dt, '_b', m => { const a = pr.a || 0; for (let k = 0; k < 2; k++) { const j = (m.R() - .5) * 20; m.emit({ x: pr.x - sin(a) * j, y: pr.y + cos(a) * j + 3, vx: 0, vy: -20, g: 160, life: .45, s0: 2, ramp: ramp('earth'), shape: k ? 'chunk' : 'smoke', s1: k ? 0 : 4, glow: 0 }); } }); },
  impact(g, pr, x, y) { const m = g.fxm; m.add(new c_Spikes(m, x, y)); m.burst({ x, y, n: 10, speed: 80, a: pr.a, spread: 2.2, el: 'earth', shape: 'chunk', up: 50 }); m.add(new Scar(m, { x, y, r: 14, n: 4, dur: .7, el: 'earth', jag: 4 })); },
};
import * as KK from '../kit.js';
function c_Spikes(m, x, y) { return new KK.Spikes(m, { x, y, el: 'earth', mode: 'field', r: 12, n: 5, h: 14, dur: .5 }); }

// ---- bold steady-state layers (appended so every buff/heal reads at game scale; each skill has its own composition)
const swFx = (c, dur, draw) => c.m.add(Object.assign(new Fx({ x: c.p.x, y: c.p.y, follow: c.p, dur }, dur), { draw(ctx, ox, oy) { draw(ctx, Math.round(this.options.x - ox), Math.round(this.options.y - oy), this.t, clamp((dur - this.t) / .5) * clamp(this.t / .2)); } }));
{ const o = cast.swordsman_a08; cast.swordsman_a08 = c => { o(c); const D = Math.min(c.P.dur || 12, 12); // War Cry: war-drum shock rings pulse outward, red up-arrows float over the head
  swFx(c, D, (ctx, x, y, t, fa) => { for (let i = 0; i < 2; i++) { const u = ((t * .9 + i / 2) % 1); ctx.globalAlpha = fa * (1 - u); pring(ctx, x, y + 6, 10 + 26 * u, i ? '#ff9a50' : '#ff4a30', 1.1, 2, (10 + 26 * u) * .5); }
    for (let i = 0; i < 3; i++) { const u = (t * 1.3 + i / 3) % 1, yy = y - 14 - u * 22, xx = x + (i - 1) * 9; ctx.globalAlpha = fa * Math.sin(u * Math.PI); for (let w = 0; w < 3; w++) pline(ctx, xx - 5 + w, yy + 5, xx, yy, 2, w ? '#ff6a38' : '#ffe0a0'), pline(ctx, xx + 5 - w, yy + 5, xx, yy, 2, w ? '#ff6a38' : '#ffe0a0'); } ctx.globalAlpha = 1; }); }; }
{ const o = cast.swordsman_a16; cast.swordsman_a16 = c => { o(c); const D = Math.min(c.P.dur || 16, 16); // Battle Trance: speed-blurred phantom arcs whirl around the waist
  swFx(c, D, (ctx, x, y, t, fa) => { for (let i = 0; i < 3; i++) { const q = t * 8 + i * TAU / 3; ctx.globalAlpha = fa * .85; for (let k = 0; k < 7; k++) { const a = q - k * .12; pline(ctx, x + Math.cos(a) * 17, y - 4 + Math.sin(a) * 7, x + Math.cos(a - .12) * 17, y - 4 + Math.sin(a - .12) * 7, k < 2 ? 2 : 1, k < 2 ? '#ffffff' : '#9ab0e8'); } }
    ctx.globalAlpha = fa * .6; pring(ctx, x, y + 6, 16, '#6a84d8', 1.2, 1, 7, 0, TAU, 2); ctx.globalAlpha = 1; }); }; }
{ const o = cast.swordsman_a09; cast.swordsman_a09 = c => { o(c); const D = Math.min(c.P.dur || 12, 12); // Iron Stance: six steel plates lock into a ring at the boots and a stone-grey aura plate wall
  swFx(c, D, (ctx, x, y, t, fa) => { ctx.globalAlpha = fa; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + t * .5, px_ = x + Math.cos(a) * 15, py_ = y + 6 + Math.sin(a) * 7; ctx.fillStyle = '#e4eaf8'; ctx.fillRect(Math.round(px_ - 3), Math.round(py_ - 2), 6, 4); ctx.fillStyle = '#6a7490'; ctx.fillRect(Math.round(px_ - 3), Math.round(py_ + 1), 6, 1); }
    ctx.globalAlpha = fa * .85; pring(ctx, x, y + 6, 15, '#aeb8d0', 1, 2, 7); ctx.globalAlpha = fa * (.5 + .3 * Math.sin(t * 3)); pring(ctx, x, y - 8, 12, '#e4eaf8', 1.1, 1, 19); ctx.globalAlpha = 1; }); }; }
{ const o = cast.swordsman_a23; cast.swordsman_a23 = c => { o(c); // Second Wind (heal): green-gold wind spiral and plus-signs rise around the body for ~2s
  swFx(c, 2.2, (ctx, x, y, t, fa) => { ctx.globalAlpha = fa; for (let i = 0; i < 14; i++) { const u = ((t * .7 + i / 14) % 1), a = u * 9 + i, r = 14 - u * 6; px(ctx, x + Math.cos(a) * r, y + 6 - u * 38 + Math.sin(a) * 4, i % 3 ? 2 : 3, i % 2 ? '#a8f0a0' : '#ffe890'); }
    for (let i = 0; i < 3; i++) { const u = (t * .9 + i / 3) % 1, xx = x + (i - 1) * 9, yy = y - u * 30; ctx.globalAlpha = fa * Math.sin(u * Math.PI); ctx.fillStyle = '#d8ffd0'; ctx.fillRect(xx - 3, yy, 7, 2); ctx.fillRect(xx, yy - 3, 2, 7); }
    ctx.globalAlpha = fa * .7; pring(ctx, x, y + 6, 16, '#8ee890', 1.1, 2, 7); ctx.globalAlpha = 1; }); }; }
