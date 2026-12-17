import test from 'node:test';
import assert from 'node:assert/strict';
import { rng } from '../src/core/rng.js';
import { WorldSim, EVENT_GAMEPLAY, WORLD_EVENT_TYPES, eventMods, MERCHANT_TYPES } from '../src/systems/aisim.js';
import { GuildWorld, GOAL_KINDS, TERRITORY_INFO } from '../src/systems/guild.js';
import { hireMercenary, equipMerc, mercenaryStats, rewardMercUnlocks, MERC_CATALOG, MERC_SKILLS, setMercOrder, REWARD_MERCS } from '../src/systems/mercenary.js';
import { deathPenalty, weatherMods, weatherResist, mergeResist, detectAnomalies, applyDurabilityLoss, checkpointAt, normalizePresets, PATCH_NOTES, VERSION, recordAnomalies } from '../src/systems/worldfx.js';
import { SaveManager, MemoryStorage, newSaveData, validateSave } from '../src/systems/save.js';
import { computeStats } from '../src/systems/stats.js';
import { setGameData, clearGameData } from '../src/systems/data.js';

test('every world event type has gameplay effects', () => {
  for (const t of WORLD_EVENT_TYPES) assert.ok(EVENT_GAMEPLAY[t] && EVENT_GAMEPLAY[t].name.en && EVENT_GAMEPLAY[t].desc.th, t);
  const m = eventMods([{ type: 'blood-moon', map: null }, { type: 'treasure-rain', map: 'a' }, { type: 'plague', map: 'b' }], 'a');
  assert.ok(m.spawnMul > 1 && m.expMul > 1 && m.goldMul > 1 && m.eliteBonus > 0 && m.flags.includes('rain') && !m.flags.includes('plague'));
});
test('death penalty: EXP loss never exceeds exp, no level loss, durability pct', () => {
  const p = deathPenalty({ exp: 50, gold: 1000 }, 1000); assert.equal(p.expLoss, 50); assert.equal(p.goldLoss, 30); assert.ok(p.durabilityPct > 0);
  assert.equal(deathPenalty({ exp: 5000, gold: 0 }, 1000).expLoss, 120); assert.deepEqual(deathPenalty({ exp: 9, gold: 9 }, 100, { free: true }), { expLoss: 0, goldLoss: 0, durabilityPct: 0 });
  const items = [{ dur: 100, maxDur: 100 }, { durability: 50, maxDurability: 50 }, { id: 'x' }, null]; assert.equal(applyDurabilityLoss(items, 0.1), 2); assert.equal(items[0].dur, 90); assert.equal(items[1].durability, 45);
});
test('checkpoint lookup', () => { const d = { rooms: [{ id: 'r1', type: 'checkpoint', x: 5, y: 5, w: 4, h: 4 }, { id: 'r2', type: 'combat', x: 0, y: 0, w: 3, h: 3 }] }; assert.equal(checkpointAt(d, 6, 6).id, 'r1'); assert.equal(checkpointAt(d, 1, 1), null); });
test('weather modifiers', () => {
  assert.ok(weatherMods('fog').vision < 1 && weatherMods('blizzard').speed < 1 && weatherMods('godrays').speed > 1); assert.equal(weatherMods('nonsense').vision, 1);
  const r = weatherResist(weatherMods('rain')); assert.ok(r.lightning < 0 && r.fire > 0); assert.deepEqual(mergeResist({ fire: 0.1 }, r).fire, 0.1 + r.fire);
});
test('anomaly detection is soft and flags jumps', () => {
  const d = { char: { lvl: 80, exp: 0 }, gold: 5e7, inventory: { slots: [] } }; const f = detectAnomalies(d, { gold: 100, lvl: 10 }); assert.ok(f.some(x => x.code === 'gold-jump') && f.some(x => x.code === 'level-jump'));
  assert.deepEqual(detectAnomalies({ char: { lvl: 5, exp: 1 }, gold: 500, inventory: { slots: [] } }, { gold: 400, lvl: 5 }), []);
  const rec = recordAnomalies([], f, 5); assert.equal(recordAnomalies(rec, f, 6).length, rec.length);
});
test('presets field normalises and old saves load', () => { assert.equal(normalizePresets(null).slots.length, 3); assert.equal(normalizePresets({ slots: [{ kind: 'boss', hotbar: [1] }] }).slots[1].hotbar[0], 1); });
test('version and patch notes', () => { assert.match(VERSION, /^\d+\.\d+\.\d+$/); assert.equal(PATCH_NOTES[0].v, VERSION); assert.ok(PATCH_NOTES[0].en.length === PATCH_NOTES[0].th.length); });

test('save with new world fields round-trips; old saves without them still load', async () => {
  const sm = new SaveManager({ storage: new MemoryStorage() }); const d = newSaveData('Hero', 'mage'); d.world = { rewardMercs: ['soul-warden'], presets: normalizePresets(null), anomalies: [{ code: 'x', detail: 1 }], gameVersion: VERSION, seen: { gold: 1, lvl: 1 } };
  assert.ok((await sm.save(0, d)).ok); const l = await sm.load(0); assert.deepEqual(l.data.world.rewardMercs, ['soul-warden']);
  const old = newSaveData('Old', 'archer'); old.world = null; assert.ok((await sm.save(1, old)).ok); assert.ok((await sm.load(1)).ok);
});
test('I13: a class added to CLASS_DEFS later works with old saves (data-driven)', async () => {
  clearGameData(); setGameData({ CLASS_DEFS: { mage: { baseStats: { hp: 100, mp: 50 } } }, ITEM_BY_ID: {}, ITEMS: [] });
  const sm = new SaveManager({ storage: new MemoryStorage() }); assert.ok((await sm.save(0, newSaveData('A', 'mage'))).ok);
  const stOld = computeStats({ cls: 'mage', lvl: 5, alloc: {}, equipment: {} }, undefined);
  setGameData({ CLASS_DEFS: { mage: { baseStats: { hp: 100, mp: 50 } }, bard: { baseStats: { hp: 140, mp: 80 } } } });
  const l = await sm.load(0); assert.ok(l.ok); const st2 = computeStats({ cls: 'mage', lvl: 5, alloc: {}, equipment: {} }); assert.equal(st2.hp, stOld.hp);
  const stBard = computeStats({ cls: 'bard', lvl: 5, alloc: {}, equipment: {} }); assert.ok(stBard.hp > 0 && stBard.hp !== st2.hp, 'new class computes its own stats');
  assert.ok(validateSave(newSaveData('B', 'mage')).length === 0);
  clearGameData();
});

test('raid: AI chips boss but cannot kill it while player present; player share sets grade', () => {
  const s = new WorldSim({ seed: 21, n: 40 }); s.adventurers.forEach(a => { a.lvl = 12; a.power = 200; a.job = 'bossHunter'; }); assert.ok(s.startRaid('forest', { until: s.time + 3600 })); assert.ok(s.raid);
  for (let i = 0; i < 50; i++) s.tick(60, { playerMap: 'forest' }); assert.ok(s.raid && s.raidHp() >= s.raid.maxHp * 0.07, 'player gets the last hit'); assert.ok(s.raidTakeAi() > 0.3);
  s.raidPlayerFrac(0.4); const res = s.finishRaid(true); assert.ok(res.win && res.playerShare > 0.35 && ['S', 'A', 'B'].includes(res.grade) && res.rewardMul > 1); assert.equal(s.raid, null); assert.ok(s.history(5, 'raid').length);
  const s2 = new WorldSim({ seed: 21, n: 40 }); s2.adventurers.forEach(a => { a.lvl = 12; a.power = 200; a.job = 'bossHunter'; }); s2.startRaid('forest', { until: s2.time + 3600 }); for (let i = 0; i < 70; i++) s2.tick(60, { playerMap: 'nowhere' }); assert.equal(s2.raid, null); assert.equal(s2.raidHistory.at(-1).win, false);
});
test('chronicle, notices, ambient, profile, merchants, scarcity', () => {
  const s = new WorldSim({ seed: 4 }); for (let i = 0; i < 2500; i++) s.tick(60, { playerMap: 'forest' });
  assert.ok(s.chronicle.length > 5 && s.chronicle.length <= 300); const n = s.drainNotices(); assert.ok(n.length > 0); assert.equal(s.drainNotices().length, 0);
  const amb = s.ambient('town', 5); assert.ok(Array.isArray(amb)); const a = s.adventurers[0]; const pr = s.profile(a.id); assert.equal(pr.name, a.name); assert.ok(pr.mem.length <= 8);
  const tm = s.travelingMerchants(3); assert.ok(tm.length > 0 && tm.every(m => MERCHANT_TYPES[m.type])); s.market.recordDemand(Object.keys(s.market.base)[0], 80); assert.ok(Array.isArray(s.scarcity(3)));
  const j = JSON.parse(JSON.stringify(s.serialize())); const c = WorldSim.deserialize(j); assert.equal(c.chronicle.length, s.chronicle.length);
});

test('guild: weekly goals, succession/rebellion, betrayal, territory, war API', () => {
  const R = rng(5); const gw = new GuildWorld({ rng: R, count: 8 }); assert.ok(gw.createPlayerGuild('Me', 'p1', 5000).ok);
  const goals = gw.goals(); assert.equal(goals.length, 3); const k = goals[0].kind; gw.progress(k, 9999); const g0 = gw.goals().find(x => x.kind === k); assert.ok(g0.done); const f0 = gw.guilds.gp.funds; assert.ok(gw.claimGoal(g0.id).ok); assert.ok(gw.guilds.gp.funds > f0); assert.equal(gw.claimGoal(g0.id).ok, false);
  for (let i = 0; i < 30000; i++) gw.tick(300, R); const ev = {}; for (const l of gw.log) ev[l.e] = 1; assert.ok(ev['leader-change'] || ev.rebellion, 'succession happens'); assert.ok(gw.leaderLog.length > 0);
  assert.ok(gw.territories().length === Object.keys(TERRITORY_INFO).length); const free = gw.territories().find(t => !t.owner); assert.ok(free); gw.guilds.gp.funds = 5000; assert.ok(gw.claimTerritory('gp', free.id, 3000).ok); assert.equal(gw.territory[free.id], 'gp');
  const set = gw.warSetup('gp', 'g1', { mode: 'territory' }); assert.ok(set.enemy.strength > 0 && set.ratio >= 0); const res = gw.reportWar('gp', 'g1', true, { mode: 'territory' }); assert.equal(res.winner, 'gp'); assert.equal(gw.reportWar('gp', 'g1', true, { mode: 'training' }).rewards.funds, 0);
  const rt = GuildWorld.fromJSON(JSON.parse(JSON.stringify(gw.toJSON()))); assert.equal(rt.goals().length, 3);
  // betrayal: force a dishonest ambitious ally
  const g2 = new GuildWorld({ rng: rng(9), count: 4 }); g2.guilds.g0.honor = 0.1; g2.guilds.g0.ambition = 0.9; g2.setRelation('g0', 'g1', 90); g2.alliances[g2._k('g0', 'g1')] = 1; let bet = false; for (let i = 0; i < 4000 && !bet; i++) { g2.setRelation('g0', 'g1', 90); g2.tick(3600, rng(i)); bet = g2.log.some(l => l.e === 'betrayal'); } assert.ok(bet, 'betrayal can occur');
});
test('mercenary: gear, signature skills, orders, reward-only unlocks', () => {
  for (const t of MERC_CATALOG) assert.ok(MERC_SKILLS[t.skill], t.id); const h = hireMercenary('footman', { gold: 5000, lvl: 3 }).merc; const before = mercenaryStats(h).atk;
  const r = equipMerc(h, { id: 'w', rarity: 2, uid: 'u1', affixes: [{ stat: 'atk', value: 5 }], enh: 1 }, { type: 'weapon', name: { en: 'Blade' }, base: { atk: 20 } }); assert.ok(r.ok && r.slot === 'weapon'); assert.ok(mercenaryStats(h).atk > before + 20); assert.equal(equipMerc(h, { id: 'p', rarity: 0 }, { type: 'potion' }).ok, false);
  assert.ok(setMercOrder(h, 'focus') && h.order === 'focus'); assert.equal(setMercOrder(h, 'dance'), false);
  assert.deepEqual(rewardMercUnlocks({ flags: {}, kills: {}, lvl: 1 }), []); const u = rewardMercUnlocks({ flags: { boss_a: 1, boss_b: 1, boss_c: 1, boss_any: true, boss_total: 3 }, kills: { x: 500 }, lvl: 45, rewardMercs: ['fallen-paladin'] });
  assert.ok(u.includes('shadow-blade') && u.includes('soul-warden') && u.includes('dragonkin-lancer') && !u.includes('fallen-paladin') && !u.includes('ancient-golem')); for (const rm of REWARD_MERCS) assert.equal(MERC_CATALOG.find(c => c.id === rm.id).cost, 0);
  assert.equal(hireMercenary('shadow-blade', { gold: 1e9 }).ok, false, 'reward mercs are not buyable');
});
