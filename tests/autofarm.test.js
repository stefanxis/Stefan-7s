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

// ---- v2: hunting value, clusters, telegraph geometry, kiting, steering, fast travel --------------------------------
const mon = (x, y, o = {}) => ({ x, y, hp: 40, maxHp: 40, lvl: 3, rank: 'normal', def: { exp: 20 }, ...o });
test('expValue follows the kill formula (rank, level penalty, mutation)', () => {
  assert.equal(L.expValue(mon(0, 0), 3), 20); assert.equal(L.expValue(mon(0, 0, { rank: 'elite' }), 3), 60);
  assert.equal(L.expValue(mon(0, 0, { rank: 'elite', mutation: { expMult: 1.4 } }), 3), 84);
  assert.ok(L.expValue(mon(0, 0), 30) < L.expValue(mon(0, 0), 3) * 0.5, 'grey monsters are worth much less'); assert.ok(L.expValue(mon(0, 0), 99) >= 4, 'never below 20%');
});
test('makeClusters links by pack id and by distance', () => {
  const ms = [mon(0, 0, { pack: 1 }), mon(300, 0, { pack: 1 }), mon(60, 10), mon(900, 900), mon(940, 900)];
  const cl = L.makeClusters(ms); assert.equal(cl.length, 2); assert.equal(Math.max(...cl.map(c => c.mem.length)), 3);
});
test('pickHunt: prefers a rewarding close pack over a far single, skips packs next to dangerous monsters', () => {
  const base = { x: 0, y: 0, lvl: 3, hpf: 1, cfg: cfg(), dps: 40, speed: 80 };
  const far = mon(1500, 0), pack = [mon(250, 0), mon(270, 20), mon(240, -20)];
  const h = L.pickHunt({ ...base, monsters: [far, ...pack] }); assert.ok(pack.includes(h.target)); assert.equal(h.n, 3);
  const boss = mon(260, 40, { rank: 'boss', boss: true, lvl: 20 }); const h2 = L.pickHunt({ ...base, monsters: [far, ...pack, boss] }); assert.equal(h2.target, far, 'the pack with a boss beside it is never pulled');
  assert.equal(L.pickHunt({ ...base, monsters: [boss] }), null);
});
test('pickHunt: a monster already on us is fought first; elites are worth hunting; path penalty', () => {
  const base = { x: 0, y: 0, lvl: 5, hpf: 1, cfg: cfg(), dps: 60, speed: 80 };
  const chaser = mon(60, 0, { aggro: true, def: { exp: 5 } }), rich = [mon(300, 0), mon(320, 10)];
  assert.equal(L.pickHunt({ ...base, monsters: [chaser, ...rich] }).target, chaser);
  const elite = mon(400, 0, { rank: 'elite', hp: 90, mutation: { expMult: 1.4 }, lvl: 5 }), norm = mon(0, 400); const hh = L.pickHunt({ ...base, monsters: [elite, norm] }); assert.equal(hh.target, elite, 'elite = 3x exp for 2.2x hp');
  const guard = mon(200, 0, { lvl: 40, rank: 'miniboss' }), a = mon(0, 380), b = mon(380, 0); const hp = L.pickHunt({ ...base, monsters: [guard, a, b] }); assert.equal(hp.target, a, 'the pack behind a dangerous monster is penalised');
});
test('pickHunt is deterministic and never returns a dead / ally / invulnerable target', () => {
  const ms = [mon(100, 0, { dead: true }), mon(120, 0, { ally: true }), mon(140, 0, { invuln: true }), mon(500, 500)]; const a = L.pickHunt({ x: 0, y: 0, lvl: 3, hpf: 1, cfg: cfg(), monsters: ms });
  assert.equal(a.target, ms[3]); assert.deepEqual(L.pickHunt({ x: 0, y: 0, lvl: 3, hpf: 1, cfg: cfg(), monsters: ms }).target, a.target);
});
test('isDangerous: above-level elites / alphas are skipped, same-level elites are allowed, bosses need the switch', () => {
  const c = cfg(); assert.equal(L.isDangerous(mon(0, 0, { lvl: 16, rank: 'elite' }), 15, c), true); assert.equal(L.isDangerous(mon(0, 0, { lvl: 15, rank: 'elite' }), 15, c), false);
  assert.equal(L.isDangerous(mon(0, 0, { lvl: 7, rank: 'elite' }), 5, c), false, 'early game (<= Lv12): elites up to +2 are fine'); assert.equal(L.isDangerous(mon(0, 0, { lvl: 8, rank: 'elite' }), 5, c), true);
  assert.equal(L.isDangerous(mon(0, 0, { lvl: 10 }), 5, c), false, 'normal monsters: up to maxLvlOver'); assert.equal(L.isDangerous(mon(0, 0, { lvl: 11 }), 5, c), true);
  assert.equal(L.isDangerous(mon(0, 0, { lvl: 16, alpha: true }), 15, c), true); assert.equal(L.isDangerous(mon(0, 0, { boss: true, rank: 'boss' }), 99, c), true); assert.equal(L.isDangerous(mon(0, 0, { boss: true, rank: 'boss' }), 99, cfg({ allowBoss: true, maxRank: 'boss' })), false);
  assert.equal(L.isDangerous(mon(0, 0, { lvl: 8, rank: 'elite' }), 5, cfg({ maxEliteOver: 3 })), false, 'configurable');
});
test('telegraphThreat: cone / ring / line / dash shapes and the way out', () => {
  const p = { x: 0, y: 0, r: 5 }, m = { x: 40, y: 0 };
  const cone = { kind: 'cone', a: Math.PI, r: 60, arc: 1.2, t: 0.1, dur: 0.6, x: 40, y: 0 }; const th = L.telegraphThreat(cone, m, p); assert.ok(th, 'player in front of the cone'); assert.ok(Math.abs(Math.abs(Math.sin(th.a)) - 1) < 0.01, 'escape is sideways'); assert.ok(Math.abs(th.t - 0.5) < 1e-9);
  assert.equal(L.telegraphThreat({ ...cone, a: 0 }, m, p), null, 'cone pointing away is harmless'); assert.equal(L.telegraphThreat({ ...cone, r: 10 }, m, p), null, 'out of reach');
  const ring = { kind: 'circle', x: 10, y: 0, r: 30, t: 0, dur: 0.8 }; const tr = L.telegraphThreat(ring, m, p); assert.ok(tr && Math.cos(tr.a) < 0, 'radial escape away from the ring centre');
  assert.equal(L.telegraphThreat({ ...ring, x: 200 }, m, p), null); assert.ok(L.telegraphThreat({ kind: 'nova', r: 50, t: 0, dur: 0.5 }, m, p));
  const line = { kind: 'line', a: Math.PI, len: 100, w: 8, t: 0, dur: 0.5 }; assert.ok(L.telegraphThreat(line, m, p)); assert.equal(L.telegraphThreat(line, m, { x: 0, y: 40, r: 5 }), null);
  assert.ok(L.telegraphThreat({ kind: 'dash', a: Math.PI, len: 120, w: 10, t: 0.2, dur: 0.4 }, m, p)); assert.equal(L.telegraphThreat(null, m, p), null);
  const u = L.mostUrgentThreat([{ ...m, tele: { ...cone, t: 0.1 } }, { ...m, tele: { ...cone, t: 0.5 } }], p); assert.ok(Math.abs(u.t - 0.1) < 1e-9, 'soonest-landing attack first');
});
test('kiteDir moves away from threats, avoids walls and reports "cornered"', () => {
  const free = () => true; const k = L.kiteDir({ x: 0, y: 0 }, [{ x: 40, y: 0 }], free); assert.ok(k.x < -0.5, 'away from the threat');
  const wall = (x) => x > -30; const k2 = L.kiteDir({ x: 0, y: 0 }, [{ x: 40, y: 0 }], (x, y) => wall(x)); assert.ok(k2 && k2.x > -0.9, 'wall behind: slides along it'); assert.equal(L.kiteDir({ x: 0, y: 0 }, [{ x: 40, y: 0 }], () => false), null);
  const ks = L.kiteDir({ x: 0, y: 0 }, [{ x: 40, y: 0 }], free, { bias: { x: 0, y: 1 } }); assert.ok(ks.y > 0.3, 'bias toward the target keeps us near it');
});
test('steerAvoid bends the heading around keep-out zones and leaves clear headings alone', () => {
  const p = { x: 0, y: 0 }; const a = L.steerAvoid({ x: 1, y: 0 }, p, [{ x: 100, y: 4, r: 100 }]); assert.ok(Math.abs(a.y) > 0.4, 'sidestep'); assert.ok(Math.abs(Math.hypot(a.x, a.y) - 1) < 1e-9);
  assert.deepEqual(L.steerAvoid({ x: 1, y: 0 }, p, [{ x: -100, y: 0, r: 100 }]), { x: 1, y: 0 }, 'behind us does not matter'); assert.deepEqual(L.steerAvoid({ x: 1, y: 0 }, p, [{ x: 900, y: 0, r: 100 }]), { x: 1, y: 0 });
});
test('warpPlan jumps to the known waypoint nearest to the destination, never when walking is as short', () => {
  assert.equal(L.warpPlan(MAPS, ['town'], 'town', 'emerald_edge'), null, 'nothing known: walk');
  assert.equal(L.warpPlan(MAPS, ['town', 'emerald_edge'], 'town', 'emerald_edge'), 'emerald_edge');
  assert.equal(L.warpPlan(MAPS, ['town', 'emerald_edge', 'whispering_woods'], 'town', 'hollow_oak_grove'), 'whispering_woods', 'closest known waypoint on the route');
  assert.equal(L.warpPlan(MAPS, ['town'], 'emerald_edge', 'emerald_edge'), null); assert.equal(L.warpPlan(MAPS, ['town', 'whispering_woods'], 'emerald_edge', 'whispering_woods'), 'whispering_woods');
});
test('normalizeCfg v2 keys and Session time accounting', () => {
  const c = cfg({ retreatAt: 3, kite: 0, useDash: 1, maxEliteOver: -2 }); assert.equal(c.retreatAt, 0.95); assert.equal(c.kite, false); assert.equal(c.useDash, true); assert.equal(c.maxEliteOver, 0); assert.equal(cfg().useWaypoints, true); assert.equal(cfg().usePreset, true);
  const s = new L.Session(0); s.acct('fight', 30); s.acct('travel', 10); s.acct('fight', 5); s.tick(60); s.exp = 600; const j = s.toJSON(); assert.equal(j.time.fight, 35); assert.equal(j.time.travel, 10); assert.equal(j.expPerMin, 600); assert.deepEqual(j.casts, {});
});
test('needTown: potion restock needs a worthwhile purse and is not repeated right after a visit', () => {
  const c = cfg(), s = { freeSlots: 30, healPots: 2, gold: 100, minDur: 1, potionPrice: 10, canTown: true };
  assert.equal(L.needTown(s, c), 'potions'); assert.equal(L.needTown({ ...s, gold: 25 }, c), null, 'cannot buy more than two: not worth the walk');
  assert.equal(L.needTown({ ...s, sinceTown: 30 }, c), null, 'just came back'); assert.equal(L.needTown({ ...s, sinceTown: 200 }, c), 'potions');
  assert.equal(L.needTown({ ...s, healPots: 0, sinceTown: 60, gold: 25 }, c), 'potions', 'completely out: go sooner'); assert.equal(L.needTown({ ...s, healPots: 0, sinceTown: 20 }, c), null);
  assert.equal(L.needTown({ ...s, freeSlots: 2, sinceTown: 5 }, c), 'bag', 'bag trips are never delayed');
});
test('Session JSON carries the v2 counters (reasons, relocations, self-defence, dodges)', () => {
  const s = new L.Session(0); s.reasons.potions = 2; s.relocations = 3; s.selfDefence = 1; s.dodges = 9; s.kites = 4; s.retreats = 2; s.casts.x = 5; s.drops = 7;
  const j = JSON.parse(JSON.stringify(s.toJSON())); assert.deepEqual(j.reasons, { potions: 2 }); assert.equal(j.relocations, 3); assert.equal(j.selfDefence, 1); assert.equal(j.dodges, 9); assert.equal(j.kites, 4); assert.equal(j.retreats, 2); assert.equal(j.casts.x, 5); assert.equal(j.pickups, 7);
  s.reset(10); assert.deepEqual(s.toJSON().reasons, {}); assert.equal(s.toJSON().relocations, 0);
});
