import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as DG from '../src/systems/dungeon.js';
import * as BR from '../src/systems/bossrank.js';
import * as BC from '../src/systems/bosschallenge.js';
import * as LD from '../src/systems/ladder.js';
import { MAPS, HAZARDS, GATES, gateStatus, dangerLevel } from '../src/data/maps.js';
import { WP3 } from '../src/ui/dungeon_strings.js';

test('all 11 biome hazards are defined with telegraphs', () => {
  const used = new Set(MAPS.map(m => m.hazard).filter(Boolean)); assert.equal(used.size, 11);
  for (const k of used) { const h = HAZARDS[k]; assert.ok(h, k); if (h.mode === 'burst') assert.ok(h.tele > 0 && h.period > h.tele, k); }
});
test('gates and danger levels', () => {
  assert.equal(gateStatus('throne_of_ruin', { lvl: 100, flags: {} }).open, false);
  assert.equal(gateStatus('throne_of_ruin', { lvl: 100, flags: { boss_baalzeth: 1, boss_fallen_seraph: 1 } }).open, true);
  assert.equal(gateStatus('gilded_vault', { lvl: 40, events: ['treasure-rain'] }).open, true);
  assert.equal(gateStatus('gilded_vault', { lvl: 40, events: [] }).open, false);
  assert.ok(Object.keys(GATES).length >= 15); assert.equal(dangerLevel('frost_citadel', 20).level, 2); assert.equal(dangerLevel('town', 1).level, 0);
});
test('dungeon runs: rules, difficulty, modifiers, endless scaling', () => {
  const def = MAPS.find(m => m.id === 'root_warren');
  const n = DG.buildRun({ mapId: def.id, mode: 'normal', diff: 'normal', mods: [] }, def), m = DG.buildRun({ mapId: def.id, mode: 'endless', diff: 'mythic', mods: ['swarm', 'brutal'], floor: 4 }, def);
  assert.ok(m.mul.hp > n.mul.hp * 4 && m.mul.reward > n.mul.reward && m.affixes.length === 5 && m.extraMonsters > 0);
  assert.equal(DG.validateRun(m, def, 1).ok, false); assert.equal(DG.validateRun(n, def, 1).ok, true);
  assert.equal(DG.buildRun({ mapId: def.id, mode: 'challenge', diff: 'normal', mods: [] }, def).noPotion, true);
  for (const id of Object.keys(DG.DUNGEON_RULE_OF)) assert.ok(DG.rulesFor(id).length >= 1);
  assert.notEqual(DG.endlessFloor(5).size, DG.endlessFloor(1).size);
});
test('generator override, boss chain and hidden chamber stay valid and deterministic', () => {
  for (const size of ['small', 'medium', 'large']) for (let s = 1; s <= 12; s++) { const d = DG.generateDungeon(s * 97, { size }); assert.ok(DG.validateDungeon(d).ok, size + s); }
  const a = DG.generateDungeon(5, { size: 'large' }); assert.ok(a.chain.length >= 2); assert.deepEqual(a, DG.generateDungeon(5, { size: 'large' }));
  DG.setDungeonOverride({ size: 'large' }); const b = DG.generateDungeon(5, { size: 'small' }); DG.setDungeonOverride(null); assert.deepEqual(a, b);
  assert.ok(DG.generateDungeon(9, { size: 'medium' }).hidden);
});
test('boss contribution, grades, records and anti-farm', () => {
  const t = BR.createTracker({ bossId: 'x', maxHp: 1000, par: 200 }); BR.addDamage(t, 'player', 700, 'Me'); BR.addDamage(t, 'ally', 300, 'A'); BR.addPerfect(t, 'player'); BR.addPart(t, 'player');
  const r = BR.finalize(t, { time: 120, playerId: 'player', playerMaxHp: 1000 }); assert.equal(r.mvp, 'player'); assert.ok('SABCD'.includes(r.grade));
  const slow = BR.finalize(Object.assign(BR.createTracker({ bossId: 'x', maxHp: 1, par: 200 }), { taken: 5000 }), { time: 500, playerId: 'p', playerMaxHp: 100 }); assert.equal(slow.grade, 'D');
  const book = {}; assert.equal(BR.recordResult(book, r).first, true); assert.equal(BR.recordResult(book, r).first, false);
  assert.ok(BR.replayFactor(5, 0) < BR.replayFactor(1, 0)); assert.equal(BR.replayFactor(1, 5), 0);
  const bd = BR.speedBoard('hydra', 0, 240, 100, 'Me'); assert.equal(bd.filter(x => x.me).length, 1); assert.deepEqual(bd, BR.speedBoard('hydra', 0, 240, 100, 'Me'));
});
test('boss challenge modes', () => {
  const bosses = [{ id: 'a', lvl: 10 }, { id: 'b', lvl: 12 }, { id: 'c', lvl: 40 }, { id: 'd', lvl: 11 }];
  const nh = BC.createChallenge({ mode: 'nohit', bossId: 'a', par: 100, bosses }); BC.onPlayerHit(nh); assert.equal(nh.failed, 'hit');
  const ta = BC.createChallenge({ mode: 'timeattack', bossId: 'a', par: 100, bosses }); BC.tick(ta, 101); assert.equal(ta.failed, 'time');
  const gl = BC.createChallenge({ mode: 'gauntlet', bossId: 'a', par: 100, bosses }); assert.deepEqual(gl.queue, ['a', 'd', 'b']);
  assert.equal(BC.onBossDown(gl, 'a').next, 'd'); BC.onBossDown(gl, 'd'); assert.equal(BC.onBossDown(gl, 'b').done, true);
  assert.ok(BC.rewardOf(gl, 20).gold > 0); const book = {}; assert.equal(BC.recordChallenge(book, gl).newTime, true);
  const en = BC.createChallenge({ mode: 'endless', bossId: 'a', par: 100, bosses }); assert.equal(BC.onBossDown(en, 'a').done, false); assert.ok(BC.endlessScale(3).hp > BC.endlessScale(1).hp);
});
test('extra leaderboards are deterministic and include the player', () => {
  const g = LD.groupBoard('class', 'mage', 0, 3, { name: 'Me', value: 1500 }); assert.ok(g.some(r => r.me)); assert.deepEqual(g, LD.groupBoard('class', 'mage', 0, 3, { name: 'Me', value: 1500 }));
  assert.ok(LD.powerBoard(0, 1, { name: 'Me', value: 1e9 })[0].me); assert.ok(LD.combatPower({ atk: 100, hp: 1000 }, 10) > 0);
});
test('WP3 UI strings exist in EN and TH for every t() key used by WP3 files', () => {
  const main = readFileSync(new URL('../src/ui/strings.js', import.meta.url), 'utf8') + readFileSync(new URL('../src/data/i18n.js', import.meta.url), 'utf8');
  const missing = [];
  for (const f of ['game/dungeonplay.js', 'game/arena.js', 'ui/dungeon_ui.js']) { const s = readFileSync(new URL('../src/' + f, import.meta.url), 'utf8');
    for (const m of s.matchAll(/\bT?\.?t\('([a-zA-Z0-9_.]+)'|\bT\('([a-zA-Z0-9_.]+)'/g)) { const k = m[1] || m[2]; if (!WP3[k] && !main.includes("'" + k + "'")) missing.push(f + ':' + k); } }
  const prefixed = ['event.', 'board.', 'mode.', 'bc.failed.', 'run.fail.', 'arena.diff.'];
  assert.deepEqual([...new Set(missing)].filter(k => !k.endsWith('.') && !prefixed.some(p => k.includes(p))), []);
  for (const k in WP3) assert.ok(WP3[k].en && WP3[k].th, k);
});
