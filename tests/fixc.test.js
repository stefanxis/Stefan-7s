import test from 'node:test';
import assert from 'node:assert/strict';
import { applyTransformBonus, Game } from '../src/game/game.js';
import { SIN_DEFS, CLASS_DEFS } from '../src/data/skills.js';
import { computeStats } from '../src/systems/stats.js';
import { applyStatus, tickStatus } from '../src/game/combat.js';
import { setGameData } from '../src/systems/data.js';

test('sin transformations are bounded buffs for all 7 sins and every class/level', () => {
  const sins = Object.keys(SIN_DEFS); assert.equal(sins.length, 7);
  for (const sin of sins) for (const cls of Object.keys(CLASS_DEFS)) for (const lvl of [1, 30, 100]) {
    const c = { cls, sin, lvl, alloc: {}, equipment: {}, buffs: [] }; const base = computeStats(c, { CLASS_DEFS, SIN_DEFS }); const st = { ...base };
    applyTransformBonus(st, SIN_DEFS[sin].transformation.bonus);
    for (const k of ['atk', 'matk', 'def', 'mdef', 'hp']) { const r = st[k] / base[k]; assert.ok(r >= 1 && r <= 1.81, `${sin}/${cls}/${lvl} ${k} x${r}`); }
    assert.ok(Object.keys(SIN_DEFS[sin].transformation.bonus).some(k => st[k] > base[k]), sin);
  }
});
test('rarity palettes are valid #rrggbb', () => {
  const g = Object.create(Game.prototype);
  for (let r = 0; r <= 6; r++) { const pal = g.rarityPal(r); assert.equal(pal.length, 7); for (const c of pal) assert.match(c, /^#[0-9a-f]{6}$/i, `rarity ${r}: ${c}`); }
  assert.equal(g.mixHex('#fff', '#000', 0.5), '#808080');
});
test('DoT is capped vs bosses/elites but not normal monsters', () => {
  setGameData({ SIN_DEFS, CLASS_DEFS });
  const mk = (o) => ({ x: 0, y: 0, hp: 1e7, maxHp: 1e7, status: {}, r: 6, h: 16, stats: {}, def: { resist: {} }, ...o });
  const g = { time: 0, player: {}, floatText() {}, fx() {}, fxm: new Proxy({}, { get: () => () => null }), kill() {}, emit() {} };
  const run = (m, secs) => { applyStatus(g, m, 'bleed', secs, 1, null); for (let i = 0; i < secs * 20; i++) { g.time += 0.05; tickStatus(g, m, 0.05); } return 1 - m.hp / m.maxHp; };
  const boss = run(mk({ boss: true, rank: 'boss' }), 3), norm = run(mk({ rank: 'normal' }), 3);
  assert.ok(boss <= 0.031, 'boss lost ' + boss); assert.ok(norm > 0.1, 'normal lost ' + norm);
  g.time = 0; const elite = run(mk({ rank: 'elite' }), 3); assert.ok(elite < 0.07 && elite > 0.005, 'elite ' + elite);
});

// ---- casters behind a wall segment must reposition and cast ---------------------------------------------------------------------
import { rng } from '../src/core/rng.js';
import { TS } from '../src/game/worldgen.js';
import { makeMonster, updateMonster } from '../src/game/monsters.js';
import { MONSTERS } from '../src/data/monsters.js';
function casterBehindWall(id, secs) {
  const noop = () => { }, w = 40, h = 40, solid = new Uint8Array(w * h); for (let y = 12; y < 28; y++) solid[20 + y * w] = 1;
  const map = { w, h, solid, collide: solid, tiles: solid };
  const base = { rnd: rng(3), time: 0, safe: false, arena: false, boss: null, testFlags: null, later: noop, lang: 'en', map, mapDef: { monsters: ['green_slime'], lvl: [1, 5], kind: 'field' }, monsters: [], zones: [], settings: { shake: 1, showDamage: true },
    player: { x: 23 * TS, y: 20 * TS, hp: 1e6, maxHp: 1e6, stats: { def: 0, mdef: 0, eva: 0, block: 0 }, lvl: 1, r: 5, status: {}, iframes: 0, dead: false, h: 16 },
    announce: noop, floatText: noop, addZone: z => base.zones.push(z), t: k => k, shake: noop, hitStop: noop, fx: noop, spawnMonsterById: () => null, spawnProjectile: noop, difficultyMul: 1, fxm: new Proxy({}, { get: () => () => null }) };
  const g = new Proxy(base, { get: (t, k) => (k in t ? t[k] : (typeof k === 'string' ? noop : undefined)) });
  const m = makeMonster(g, MONSTERS.find(x => x.id === id), 17 * TS + 8, 20 * TS + 8); m.spawnT = 0; m.aggro = true; let casts = 0, last = m.state;
  for (let i = 0; i < secs / 0.016; i++) { g.time += 0.016; updateMonster(g, m, 0.016); if (m.state === 'windup' && last !== 'windup') casts++; last = m.state; }
  return casts;
}
test('every caster behind a wall segment repositions with line of sight and casts', () => {
  const ids = MONSTERS.filter(m => m.ai === 'caster').map(m => m.id); assert.ok(ids.length >= 19);
  for (const id of ids) assert.ok(casterBehindWall(id, 14) >= 1, id + ' never cast');
});

import { resolve } from '../src/vfx/recipes.js';
test('each sin has its own transformation VFX composition (seeded, drawable)', () => {
  const noop = () => { }; let rects = 0; const ctxStub = new Proxy({}, { get: (t, k) => (k === 'fillRect' ? () => rects++ : k in t ? t[k] : noop), set: (t, k, v) => (t[k] = v, true) });
  const sigs = new Set();
  for (const sin of Object.keys(SIN_DEFS)) {
    const list = [], bursts = []; const m = { add: f => list.push(f), burst: o => bursts.push(o), later: noop, R: () => 0.5 };
    resolve('sin/transform-' + sin)(m, { x: 100, y: 100, seed: 5 });
    rects = 0; for (const f of list) { for (let i = 0; i < 40; i++) { f.update?.(0.05); f.draw?.(ctxStub, 0, 0); } }
    sigs.add(list.map(f => f.constructor.name).join(',') + '|' + bursts.map(b => b.shape + b.n).join(',') + '|' + rects);
  }
  assert.equal(sigs.size, 7);
});
