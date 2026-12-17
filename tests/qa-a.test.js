// QA round A regressions: town NPC slots, tier materials drop, boss wind-up state after stun, shop stock never empty.
import test from 'node:test';
import assert from 'node:assert/strict';
import { rng } from '../src/core/rng.js';
import { buildMap } from '../src/game/worldgen.js';
import { MAPS } from '../src/data/maps.js';
import { NPCS } from '../src/data/quests.js';
import { ITEMS, ITEM_BY_ID } from '../src/data/items.js';
import { MONSTER_BY_ID, BOSSES } from '../src/data/monsters.js';
import { setGameData } from '../src/systems/data.js';
import { rollDrops } from '../src/systems/loot.js';
import { makeBoss, makeMonster, updateMonster } from '../src/game/monsters.js';

test('town has a distinct NPC slot for every NPC (no two NPCs stand on the same spot)', () => {
  const m = buildMap(MAPS.find(x => x.kind === 'city'));
  assert.ok(m.npcs.length >= NPCS.length, `slots ${m.npcs.length} < npcs ${NPCS.length}`);
  const keys = new Set(m.npcs.map(s => s.x + ',' + s.y)); assert.equal(keys.size, m.npcs.length);
});

test('every generic crafting material (ore/leather/cloth/herb tier) can drop at the levels where recipes need it', () => {
  setGameData({ ITEMS, ITEM_BY_ID, MONSTER_BY_ID });
  const got = new Set(), R = rng(7), mon = { id: 'x', rank: 'normal', drops: [{ id: 'mat_slime_1', chance: 0.5 }] };
  for (let lvl = 1; lvl <= 100; lvl++) for (let i = 0; i < 300; i++) for (const it of rollDrops(mon, { lvl, mf: 0 }, R, null)) got.add(it.id);
  const need = new Set(ITEMS.filter(i => i.type === 'recipe').flatMap(r => r.recipe.mats.map(m => (Array.isArray(m) ? m[0] : m.id))));
  const missing = [...need].filter(id => /^mat_(ore|leather|cloth|herb)_/.test(id) && !got.has(id));
  assert.deepEqual(missing, []);
});

test('a monster/boss stunned mid wind-up does not crash after the stun ends', () => {
  const noop = () => { }; const rnd = rng(3);
  const map = { w: 20, h: 20, solid: new Uint8Array(400), cls: new Uint8Array(400) };
  const base = { rnd, time: 0, safe: false, arena: false, later: noop, lang: 'en', map, mapDef: { monsters: [], lvl: [1, 5], kind: 'field' }, monsters: [], zones: [], settings: {}, difficultyMul: 1,
    player: { x: 100, y: 100, hp: 1e6, maxHp: 1e6, stats: { def: 0, mdef: 0, eva: 0, block: 0 }, lvl: 1, r: 5, status: {}, iframes: 0, dead: false, h: 16 }, announce: noop, floatText: noop, addZone: noop, t: k => k, shake: noop, hitStop: noop, fx: noop, spawnMonsterById: () => null, spawnProjectile: noop };
  const g = new Proxy(base, { get: (t, k) => (k in t ? t[k] : (typeof k === 'string' ? noop : undefined)) });
  for (const m of [makeBoss(g, BOSSES[0], 110, 100), makeMonster(g, MONSTER_BY_ID.green_slime, 110, 100)]) {
    m.state = 'windup'; m.tele = null; m.curAtk = null; m.st = 0.5;
    for (let i = 0; i < 60; i++) updateMonster(g, m, 1 / 60);
  }
});

import { dealRaw } from '../src/game/combat.js';
test('a DoT that kills the player routes to playerDie, not the monster kill path', () => {
  const calls = []; const player = { hp: 1, x: 0, y: 0, h: 16, dead: false };
  const g = { player, floatText() { }, playerDie() { calls.push('die'); }, kill() { calls.push('kill'); } };
  dealRaw(g, player, 5, '#f00', { dot: true });
  assert.deepEqual(calls, ['die']);
});
