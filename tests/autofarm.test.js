// Auto-farm pure logic: map choice, routing, town triggers, stop conditions, sell-junk rules, rotation, targeting, stats, session.
import test from 'node:test'; import assert from 'node:assert/strict';
import { MAPS, MAP_BY_ID } from '../src/data/maps.js';
import * as L from '../src/systems/autofarm_logic.js';

const cfg = (o = {}) => L.normalizeCfg(o);
test('normalizeCfg clamps and defaults', () => {
  const c = cfg({ hpPotAt: 5, sellBelow: -3, mapMode: 'nope', maxRank: 'x', stopLevel: -4, townBagFree: 'z' });
  assert.equal(c.hpPotAt, 0.95); assert.equal(c.sellBelow, 0); assert.equal(c.mapMode, 'auto'); assert.equal(c.maxRank, 'elite'); assert.equal(c.stopLevel, 0); assert.equal(c.townBagFree, L.DEFAULTS.townBagFree);
  assert.deepEqual(cfg(c), c);
});
test('chooseFarmMap: level 1 -> starter field, never city/arena/secret/dungeon, deterministic', () => {
  const id = L.chooseFarmMap(MAPS, 1, cfg()); assert.equal(id, 'emerald_edge');
  for (let lvl = 1; lvl <= 100; lvl += 3) { const a = L.chooseFarmMap(MAPS, lvl, cfg()), b = L.chooseFarmMap(MAPS, lvl, cfg()); assert.equal(a, b); const m = MAP_BY_ID[a]; assert.equal(m.kind, 'field', a); }
});
test('chooseFarmMap: map level tracks character level', () => {
  let prev = 0; for (const lvl of [1, 10, 20, 30, 45, 60, 80]) { const m = MAP_BY_ID[L.chooseFarmMap(MAPS, lvl, cfg())]; assert.ok(Math.abs(m.lvl[0] - lvl) <= 14 || (lvl >= m.lvl[0] - 3 && lvl <= m.lvl[1] + 3), lvl + ' ' + m.id); assert.ok(m.lvl[1] >= prev - 12); prev = m.lvl[1]; }
});
test('chooseFarmMap modes: lock keeps the map, advance stays until level exceeds range', () => {
  assert.equal(L.chooseFarmMap(MAPS, 40, cfg({ mapMode: 'lock', lockMap: 'emerald_edge' })), 'emerald_edge');
  assert.equal(L.chooseFarmMap(MAPS, 7, cfg({ mapMode: 'advance' }), 'emerald_edge'), 'emerald_edge');
  assert.notEqual(L.chooseFarmMap(MAPS, 9, cfg({ mapMode: 'advance' }), 'emerald_edge'), 'emerald_edge');
  assert.equal(L.chooseFarmMap(MAPS, 20, cfg({ mapMode: 'lock', lockMap: 'frost_citadel' })) !== 'frost_citadel', true, 'dungeon lock ignored unless allowed');
  assert.equal(L.chooseFarmMap(MAPS, 20, cfg({ mapMode: 'lock', lockMap: 'root_warren', allowDungeon: true })), 'root_warren');
});
test('routeHop walks fields only and reaches every field from town', () => {
  assert.equal(L.routeHop(MAPS, 'town', 'emerald_edge'), 'emerald_edge'); assert.equal(L.routeHop(MAPS, 'emerald_edge', 'emerald_edge'), null);
  const h = L.routeHop(MAPS, 'town', 'whispering_woods'); assert.equal(h, 'emerald_edge');
  assert.equal(L.routeHop(MAPS, 'town', 'frostbite_pass'), null, 'only reachable through a dungeon'); assert.ok(L.routeHop(MAPS, 'town', 'frostbite_pass', true));
  for (const m of MAPS.filter(m => m.kind === 'field' && L.routeLength(MAPS, 'town', m.id) < Infinity)) { let cur = 'town', n = 0; while (cur !== m.id && n++ < 60) { const nx = L.routeHop(MAPS, cur, m.id); assert.ok(nx, m.id); assert.ok(['field', 'city'].includes(MAP_BY_ID[nx].kind) || nx === m.id); cur = nx; } assert.equal(cur, m.id); }
  assert.equal(L.routeHop(MAPS, 'town', 'colosseum_of_sins') != null, true);
});
test('needTown triggers: bag, potions, durability; none without town access', () => {
  const c = cfg(); const s = { freeSlots: 30, healPots: 10, gold: 500, minDur: 1, potionPrice: 10, canTown: true };
  assert.equal(L.needTown(s, c), null); assert.equal(L.needTown({ ...s, freeSlots: c.townBagFree }, c), 'bag'); assert.equal(L.needTown({ ...s, healPots: 1 }, c), 'potions');
  assert.equal(L.needTown({ ...s, healPots: 1, gold: 2 }, c), null, 'cannot afford potions: stay'); assert.equal(L.needTown({ ...s, minDur: 0.1 }, c), 'durability'); assert.equal(L.needTown({ ...s, minDur: 0.1 }, cfg({ repair: false })), null);
  assert.equal(L.needTown({ ...s, freeSlots: 0, canTown: false }, c), null);
});
test('stopReason: level, deaths, pvp, window pause', () => {
  const c = cfg({ stopLevel: 10, maxDeaths: 2 }), s = { lvl: 5, deaths: 0 };
  assert.equal(L.stopReason(s, c).kind, null); assert.deepEqual(L.stopReason({ ...s, lvl: 10 }, c), { kind: 'stop', reason: 'level' }); assert.equal(L.stopReason({ ...s, deaths: 3 }, c).reason, 'deaths');
  assert.equal(L.stopReason({ ...s, inPvp: true }, c).reason, 'pvp'); assert.equal(L.stopReason({ ...s, inPvp: true }, cfg({ allowPvp: true })).kind, null);
  assert.deepEqual(L.stopReason({ ...s, uiOpen: true }, c), { kind: 'pause', reason: 'window' }); assert.equal(L.stopReason({ ...s, dead: true }, cfg({ autoRespawn: false })).reason, 'deaths');
});
test('shouldSell respects locks, rarity threshold, upgrades, potions, materials, loot highlight', () => {
  const c = cfg({ sellBelow: 2 }), sword = { type: 'weapon' }, mat = { type: 'material' }, pot = { type: 'potion', use: { heal: 5 } };
  assert.equal(L.shouldSell({ rarity: 0 }, sword, c), true); assert.equal(L.shouldSell({ rarity: 1 }, sword, c), true); assert.equal(L.shouldSell({ rarity: 2 }, sword, c), false);
  assert.equal(L.shouldSell({ rarity: 0 }, sword, c, { locked: true }), false); assert.equal(L.shouldSell({ rarity: 0 }, sword, c, { protectedItem: true }), false);
  assert.equal(L.shouldSell({ rarity: 0 }, sword, c, { betterThanEquipped: true }), false); assert.equal(L.shouldSell({ rarity: 0 }, sword, cfg({ keepEquipUpgrades: false }), { betterThanEquipped: true }), true);
  assert.equal(L.shouldSell({ rarity: 0 }, pot, c), false); assert.equal(L.shouldSell({ rarity: 0 }, mat, c), true); assert.equal(L.shouldSell({ rarity: 0 }, mat, cfg({ sellMaterials: false })), false);
  assert.equal(L.shouldSell({ rarity: 0 }, sword, c, { highlighted: true }), false); assert.equal(L.shouldSell({ rarity: 0 }, sword, cfg({ sellBelow: 0 })), false);
});
test('wantDrop follows loot filter + rarity', () => {
  const c = cfg({ pickRarity: 2 }); assert.equal(L.wantDrop({ rarity: 0 }, { type: 'gold' }, c), true); assert.equal(L.wantDrop({ rarity: 0 }, { type: 'weapon' }, c), false); assert.equal(L.wantDrop({ rarity: 2 }, { type: 'weapon' }, c), true);
  assert.equal(L.wantDrop({ rarity: 3 }, { type: 'weapon' }, c, { show: false }), false); assert.equal(L.wantDrop({ rarity: 0 }, { type: 'weapon' }, c, { show: false, highlight: true }), true); assert.equal(L.wantDrop({ rarity: 0 }, { type: 'potion' }, c), true);
});
test('statPlan follows class template and uses every point, deterministic', () => {
  for (const cls of Object.keys(L.STAT_TEMPLATES)) { const a = L.statPlan(cls, {}, 50), b = L.statPlan(cls, {}, 50); assert.deepEqual(a, b); assert.equal(a.str + a.dex + a.int + a.vit, 50); const top = Object.entries(L.STAT_TEMPLATES[cls]).sort((x, y) => y[1] - x[1])[0][0]; assert.ok(a[top] >= Math.max(...Object.values(a)) - 1, cls); }
  const m = L.statPlan('mage', { str: 30, dex: 0, int: 0, vit: 0 }, 10); assert.ok(m.int > m.str);
});
test('pickTarget: nearest allowed, skips bosses / strong / big packs, prefers aggro', () => {
  const mk = (x, o = {}) => ({ x, y: 0, lvl: 5, rank: 'normal', r: 6, ...o }); const base = { x: 0, y: 0, lvl: 5, hpf: 1, cfg: cfg() };
  const near = mk(100), far = mk(300), boss = mk(30, { boss: true, rank: 'boss' }), strong = mk(40, { lvl: 30 }), elite = mk(50, { rank: 'elite' }), mini = mk(45, { rank: 'miniboss' });
  assert.equal(L.pickTarget({ ...base, monsters: [far, near, boss, strong, mini] }), near); assert.equal(L.pickTarget({ ...base, monsters: [boss, strong, mini] }), null);
  assert.equal(L.pickTarget({ ...base, monsters: [elite, far] }), elite); assert.equal(L.pickTarget({ ...base, cfg: cfg({ maxRank: 'normal' }), monsters: [elite, far] }), far);
  assert.equal(L.pickTarget({ ...base, monsters: [far, mk(310, { aggro: true })] }).aggro, true);
  const pack = Array.from({ length: 9 }, (_, i) => mk(60 + i, { y: i })); assert.equal(L.pickTarget({ ...base, monsters: [...pack, far] }), far);
  assert.equal(L.pickTarget({ ...base, cfg: cfg({ allowBoss: true }), monsters: [boss, far] }), boss);
});
const sk = (o) => ({ slot: 0, id: 's', role: 'single', mp: 10, ready: true, range: 200, score: 1, active: false, ...o });
const S = (o = {}) => ({ hpf: 1, mpf: 1, mp: 100, maxMp: 100, enemies: 2, tgtD: 80, tgtRank: 'normal', tgtPack: 0, canAct: true, ranged: true, potions: { heal: 3, mana: 3 }, potCd: false, sta: 100, skills: [], cfg: cfg(), ...o });
test('chooseAction priorities', () => {
  assert.equal(L.chooseAction(S({ hpf: 0.3 })).a, 'potion-heal'); assert.equal(L.chooseAction(S({ hpf: 0.3, potions: { heal: 0, mana: 0 } })).a, 'basic');
  assert.equal(L.chooseAction(S({ hpf: 0.3, potCd: true, skills: [sk({ slot: 7, role: 'heal' })] })).slot, 7);
  assert.equal(L.chooseAction(S({ mpf: 0.1, mp: 10 })).a, 'potion-mana');
  assert.equal(L.chooseAction(S({ skills: [sk({ slot: 5, role: 'buff' }), sk({ slot: 1 })] })).slot, 5, 'buffs first');
  assert.equal(L.chooseAction(S({ skills: [sk({ slot: 5, role: 'buff', active: true }), sk({ slot: 1 })] })).slot, 1);
  assert.equal(L.chooseAction(S({ skills: [sk({ slot: 1, score: 5 }), sk({ slot: 3, role: 'aoe', score: 2 })], tgtPack: 2 })).slot, 3, 'AoE for packs');
  assert.equal(L.chooseAction(S({ enemies: 1, skills: [sk({ slot: 1, score: 5 }), sk({ slot: 3, role: 'aoe', score: 9 })] })).slot, 1, 'single for lone target');
  assert.equal(L.chooseAction(S({ skills: [sk({ slot: 9, role: 'ultimate', mp: 50 }), sk({ slot: 1 })], enemies: 4 })).slot, 9);
  assert.equal(L.chooseAction(S({ skills: [sk({ slot: 1, mp: 95 })] })).a, 'basic', 'mana reserve respected');
  assert.equal(L.chooseAction(S({ canAct: false, skills: [sk({ slot: 1 })] })).a, 'basic'); assert.equal(L.chooseAction(S({ enemies: 0, tgtD: 900 })).a, 'none');
  assert.equal(L.chooseAction(S({ ranged: false, tgtD: 160, skills: [sk({ slot: 0, role: 'mobility', kind: 'dash', range: 200 })] })).slot, 0, 'dash closes the gap');
  assert.deepEqual(L.chooseAction(S({ skills: [sk({ slot: 2, ready: false })] })), { a: 'basic' });
  const s1 = S({ skills: [sk({ slot: 1 }), sk({ slot: 2, score: 3 })] }); assert.deepEqual(L.chooseAction(s1), L.chooseAction(s1));
});
test('Session tracks time, kills and exp/hour', () => {
  const s = new L.Session(100); s.kills = 30; s.exp = 600; s.tick(160); assert.equal(s.elapsed, 60); assert.equal(s.expPerHour, 36000); assert.equal(s.killsPerMin, 30); assert.equal(L.fmtTime(3725), '1:02:05'); assert.equal(L.fmtTime(75), '1:15');
  assert.equal(new L.Session(0).expPerHour, 0); assert.equal(JSON.parse(JSON.stringify(s.toJSON())).kills, 30);
});
