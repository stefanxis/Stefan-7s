// Gameplay gaps: outskirts damage/restoration rules, event-driven routes, team-battle real damage rules, arena tokens, boss tiers.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../src/systems/gaprules.js';
import { MAPS, MAP_BY_ID } from '../src/data/maps.js';
import { installArena } from '../src/game/arena.js';
import { BOSS_TIERS } from '../src/data/monsters.js';

test('outskirts: only field maps that touch the town', () => {
  const l = R.outskirtMaps(MAPS); assert.ok(l.length >= 2);
  for (const id of l) { assert.equal(MAP_BY_ID[id].kind, 'field'); assert.ok(MAP_BY_ID[id].connections.some(c => c.to === 'town')); }
  assert.ok(!l.includes('town'));
});
test('outskirts: siege raises damage to a cap, kills restore level by level, zones follow radius', () => {
  let st = R.blankState(); for (let i = 0; i < 6; i++) st = R.applySiege(st, 'monster-invasion'); assert.equal(st.lvl, R.OUTSKIRT.maxLevel);
  assert.equal(R.applySiege(R.blankState(), 'festival').lvl, 0, 'peaceful events do not damage');
  let restored = 0; for (let i = 0; i < R.OUTSKIRT.killsPerLevel * 3; i++) { const r = R.applyKill(st); st = r.state; if (r.restored) restored++; }
  assert.equal(restored, 3); assert.equal(st.lvl, 0); assert.equal(R.applyKill(st).restored, false);
  assert.equal(R.zoneAt(10, 2), 'safe'); assert.equal(R.zoneAt(80, 2), 'scorched'); assert.equal(R.zoneAt(80, 0), 'wild'); assert.equal(R.zoneAt(300, 3), 'wild');
  assert.ok(R.burnRate('scorched', 3) > R.burnRate('scorched', 1)); assert.equal(R.burnRate('safe', 3), 0);
  assert.ok(R.leashPush(10) > 0); assert.equal(R.leashPush(R.OUTSKIRT.safeR + 1), 0);
});
test('outskirts: siege target is deterministic and prefers the event map', () => {
  const l = R.outskirtMaps(MAPS); assert.equal(R.pickOutskirt(l, { type: 'plague', map: l[1] }, 5), l[1]);
  assert.equal(R.pickOutskirt(l, { type: 'monster-invasion', map: 'x' }, 77), R.pickOutskirt(l, { type: 'monster-invasion', map: 'x' }, 77));
});
test('routes: plague/invasion close high-level field routes, never low-level ones; caravans open shortcuts', () => {
  const hi = MAPS.find(m => m.kind === 'field' && m.lvl[0] >= R.MIN_CLOSE_LVL), lo = MAPS.find(m => m.kind === 'field' && m.lvl[0] < R.MIN_CLOSE_LVL);
  assert.equal(R.routeClosed(hi, [{ type: 'plague', map: hi.id }]).route, 'quarantine');
  assert.equal(R.routeClosed(hi, [{ type: 'plague', map: lo.id }]), null);
  assert.equal(R.routeClosed(lo, [{ type: 'monster-invasion', map: lo.id }]), null, 'new players are never locked out');
  assert.equal(R.routeClosed(hi, [{ type: 'festival', map: hi.id }]), null);
  const by = Object.fromEntries(MAPS.map(m => [m.id, m]));
  assert.deepEqual(R.openShortcuts(by, [{ type: 'merchant-caravan', map: lo.id }]).map(s => s.route), ['caravan-road']);
  assert.deepEqual(R.openShortcuts(by, [{ type: 'merchant-caravan', map: hi.id }, { type: 'plague', map: hi.id }]), [], 'a closed route gets no shortcut');
  assert.notEqual(R.routeSignature(by, []), R.routeSignature(by, [{ type: 'plague', map: hi.id }]));
});
test('team battle: ally takes damage through calcDamage (def matters), dies at 0 HP; foes are hit through hitMonster', () => {
  class G { }; installArena(G); const g = new G(); const log = [];
  Object.assign(g, { rnd: () => 0.5, floatText: (...a) => log.push(a), fx: () => { }, player: { dead: false } });
  const mk = def => ({ ally: true, hp: 1000, maxHp: 1000, lvl: 10, stats: { def, mdef: def, eva: 0, atk: 10 }, def: { resist: {} }, x: 0, y: 0, h: 20 });
  const foe = { lvl: 10, stats: { atk: 100, matk: 100, crit: 0, str: 10, dex: 10, int: 10, luk: 0 }, def: { element: 'physical' } };
  const soft = mk(0), hard = mk(200); const a = g.teamStrike(foe, soft, 1, {}), b = g.teamStrike(foe, hard, 1, {});
  assert.ok(a > 0 && b > 0 && a > b, 'higher defence takes less: ' + a + ' vs ' + b); assert.equal(soft.hp, 1000 - a);
  const weak = mk(0); weak.hp = 1; g.teamStrike(foe, weak, 5, {}); assert.equal(weak.dead, true); assert.equal(weak.anim, 'death');
});
test('team battle: victims are the player plus living allies; allies target living arena foes', () => {
  class G { }; installArena(G); const g = new G();
  const al = { ally: true, dead: false }, dead = { ally: true, dead: true }, f1 = { teamFoe: true, arena: true, dead: false, spawnT: 0 }, f2 = { teamFoe: true, arena: true, dead: true, spawnT: 0 }, dm = { arena: true, dummy: true, dead: false, spawnT: 0 };
  Object.assign(g, { player: { dead: false }, arena: { allies: [al, dead] }, monsters: [f1, f2, dm] });
  assert.deepEqual(g.teamVictims(f1, 'foe'), [g.player, al]); assert.deepEqual(g.teamVictims(al, 'ally'), [f1]);
});
test('boss tiers: stats rise with tier and tier names exist', () => {
  assert.equal(BOSS_TIERS.length, 4); for (let i = 1; i < 4; i++) { assert.ok(BOSS_TIERS[i].hp > BOSS_TIERS[i - 1].hp); assert.ok(BOSS_TIERS[i].dropMult > BOSS_TIERS[i - 1].dropMult); assert.ok(BOSS_TIERS[i].name.th); }
});

test('sin blessing specials all have a runtime hook; pride is knockback-immune, fury/unbowed change damage, languor slows', async () => {
  const { installSinPlus } = await import('../src/game/sinplus.js'); const { setGameData } = await import('../src/systems/data.js'); const { SIN_DEFS } = await import('../src/data/skills.js');
  setGameData({ SIN_DEFS }); class G { }; installSinPlus(G); const g = new G();
  const mk = (sin, hp = 100) => Object.assign(g, { char: { sin }, player: { hp, maxHp: 100 } });
  const ids = Object.values(SIN_DEFS).map(d => d.blessing.special.id); assert.equal(new Set(ids).size, 7);
  mk('pride'); assert.equal(g.sinNoKnock(), true); assert.equal(g.sinDmgMul(), 1.1); mk('pride', 50); assert.equal(g.sinDmgMul(), 1);
  mk('wrath'); assert.equal(g.sinNoKnock(), false); mk('wrath', 20); assert.ok(g.sinDmgMul() > 1.19);
  mk('sloth'); assert.ok(g.sinSlow() > 0 && g.sinMpMul() < 1); mk('lust'); assert.equal(g.sinCcMul(), 1.15);
});

test('NPC dialogue: every town NPC has >=5 distinct bilingual lines that vary with quest state, time, events and sin', async () => {
  const NL = await import('../src/systems/npclines.js'); const { NPCS } = await import('../src/data/quests.js');
  for (const n of NPCS) {
    const npc = { id: n.id, desc: n.dialog?.greet }; assert.ok(NL.lineVariants(npc) >= 5, n.id + ' variants');
    const t = NL.NPC_LINES[n.id]; for (const k of ['day', 'night', 'qActive', 'qReady', 'qDone']) { assert.ok(t[k].en.length > 10 && /[\u0E00-\u0E7F]/.test(t[k].th), n.id + ' ' + k); }
    assert.notEqual(NL.pickLine(npc, { hour: 12 }, 0), NL.pickLine(npc, { hour: 23, quest: 'ready' }, 0));
    assert.equal(NL.pickLine(npc, { quest: 'ready' }, 3), t.qReady); assert.equal(NL.pickLine(npc, { quest: 'active' }, 1), t.qActive);
    const seen = new Set(); for (let v = 0; v < 12; v++) seen.add(NL.pickLine(npc, { hour: 9, sin: 'wrath', events: ['blood-moon'] }, v).en); assert.ok(seen.size >= 4, n.id + ' rotation ' + seen.size);
  }
  assert.equal(NL.questStateFor({ quests: [{ id: 'a', giver: 'guild' }], active: { a: {} }, done: {}, claimed: {} }, 'guild'), 'active');
  assert.equal(NL.questStateFor({ quests: [{ id: 'a', giver: 'guild' }], active: {}, done: { a: 1 }, claimed: {} }, 'guild'), 'ready');
  assert.equal(NL.questStateFor({ quests: [{ id: 'a', giver: 'guild' }], active: {}, done: {}, claimed: { a: 1 } }, 'guild'), 'done');
  assert.equal(NL.isNight(2), true); assert.equal(NL.isNight(12), false);
  for (const k of Object.keys(NL.SIN_REMARK).concat(Object.keys(NL.EVENT_REMARK))) { const e = NL.SIN_REMARK[k] || NL.EVENT_REMARK[k]; assert.ok(e.en && /[\u0E00-\u0E7F]/.test(e.th)); }
});
