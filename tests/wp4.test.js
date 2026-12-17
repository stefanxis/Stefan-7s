import test from 'node:test';
import assert from 'node:assert/strict';
import * as ITEMS from '../src/data/items.js';
import * as MONS from '../src/data/monsters.js';
import * as MAPS from '../src/data/maps.js';
import * as QUESTS from '../src/data/quests.js';
import { setGameData } from '../src/systems/data.js';
import { rng } from '../src/core/rng.js';
import { Inventory } from '../src/systems/inventory.js';
import { rollItem, maxDur, durOf, loseDur, isBroken, restoreDur, describeItem, condOk } from '../src/systems/loot.js';
import { repairQuote, repairInst, repairAll, TOKEN_SHOPS, buyFromTokenShop, addCurrency, spendCurrency, Ledger } from '../src/systems/economy.js';
import { masteryLevel, masteryXpForLevel, craftMastered, experiment, infuse } from '../src/systems/crafting.js';
import { QuestState } from '../src/systems/quests.js';
import * as R from '../src/systems/rewards.js';
const D = { ...ITEMS, ...MONS, ...MAPS, ...QUESTS }; D.BOSS_BY_ID = Object.fromEntries(D.BOSSES.map(b => [b.id, b])); setGameData(D);
const rn = s => rng(s);

test('durability: lazy, rarity-scaled, loss, break, repair cost sink', () => {
  const w = rollItem('w_sword_0_2', rn(1), { lvl: 8 }); assert.equal(durOf(w), maxDur(w));
  const r = loseDur(w, 10, D); assert.equal(r.dur, maxDur(w) - 10); assert.ok(!isBroken(w, D));
  const q = repairQuote(w, D); assert.ok(q > 0);
  const wal = { gold: q + 5 }; const led = new Ledger({ cap: 1e6 }); led.supply = 1000; const res = repairInst(w, wal, led, D); assert.ok(res.ok); assert.equal(durOf(w), maxDur(w)); assert.equal(wal.gold, 5); assert.equal(led.sunk, q);
  loseDur(w, 9999, D); assert.ok(isBroken(w, D)); assert.equal(repairInst(w, { gold: 0 }, null, D).reason, 'gold');
  assert.ok(describeItem(w, 'en', D).some(l => /BROKEN/.test(l)));
  restoreDur(w); assert.ok(!('dur' in w)); assert.equal(repairAll([w], { gold: 0 }, null, D).repaired, 0);
  const potion = { id: 'pot_hp_2', rarity: 0 }; assert.equal(loseDur(potion, 5, D).brokeNow, false); assert.equal(repairQuote(potion, D), 0);
});
test('conditional drops cond', () => {
  assert.ok(condOk({ rank: 'elite' }, { rank: 'elite' }, {})); assert.ok(!condOk({ rank: 'elite' }, { rank: 'normal' }, {}));
  assert.ok(condOk({ event: 'blood-moon' }, {}, { events: ['blood-moon'] })); assert.ok(!condOk({ kind: 'dungeon' }, {}, { kind: 'field' }));
  const rows = R.COND_DROPS; for (const row of rows) { if (!row.sinMat) assert.ok(D.ITEM_BY_ID[row.id], row.id); }
  const out = R.condDrops({ id: 'pride_echo', lvl: 60, boss: true, rank: 'boss' }, rn(3), c => !!c.boss, D); assert.ok(out.some(x => x.id.startsWith('mat_sin_pride_')), 'boss drops its sin material');
  assert.ok(out.every(x => D.ITEM_BY_ID[x.id]));
});
test('crafting mastery curve, perks, secret experiment, sin infusion', () => {
  assert.equal(masteryLevel(0), 0); assert.equal(masteryLevel(masteryXpForLevel(5)), 5); assert.equal(masteryLevel(1e9), 20);
  const sec = D.ITEMS.filter(i => i.id.startsWith('recipe_secret_')); assert.equal(sec.length, D.BOSSES.length);
  const s0 = sec[0]; const [a, b] = s0.recipe.mats; assert.ok(experiment([a.id, b.id], sec, {}).ok); assert.equal(experiment([a.id, b.id], sec, { [s0.recipe.out]: 1 }).ok, false); assert.equal(experiment(['mat_ore_2', 'mat_ore_3'], sec, {}).reason, 'nothing'); assert.equal(experiment([a.id], sec, {}).reason, 'need-two');
  const inv = new Inventory({ data: D }); const rec = D.ITEMS.find(i => i.recipe && i.type === 'recipe' && D.ITEM_BY_ID[i.recipe.out].type === 'potion');
  for (const m of rec.recipe.mats) inv.add({ uid: 'm' + m.id, id: m.id, rarity: 0, lvl: 1, qty: m.qty + 5, affixes: [], sockets: [] }); inv.gold = 100000;
  assert.equal(craftMastered(rec.recipe, inv, rn(2), { masteryLv: 0, req: 3, data: D }).reason, 'mastery');
  const ok = craftMastered(rec.recipe, inv, rn(2), { masteryLv: 20, req: 3, data: D }); assert.ok(ok.ok);
  const g = rollItem('a_heavy_armor_2', rn(4), { lvl: 8 }); const inv2 = new Inventory({ data: D }); inv2.add({ uid: 'sm', id: 'mat_sin_pride_2', rarity: 2, lvl: 1, qty: 5, affixes: [], sockets: [] });
  const r = infuse(g, 'pride', 2, inv2, D); assert.ok(r.ok); assert.equal(g.infused[0], 'pride'); assert.equal(inv2.count('mat_sin_pride_2'), 3); assert.equal(infuse(g, 'pride', 2, inv2, D).reason, 'dup'); assert.equal(infuse(g, 'wrath', 2, inv2, D).reason, 'materials');
});
test('login rewards: streak, weekly/monthly, one per day, clock-tamper guard', () => {
  const m = {}; const T0 = 1800000000000; const day = R.DAY_MS;
  const a = R.claimLogin(m, T0, 10); assert.ok(a.ok); assert.equal(a.streak, 1); assert.equal(R.claimLogin(m, T0 + 1000, 10).reason, 'already');
  const b = R.claimLogin(m, T0 + day, 10); assert.equal(b.streak, 2);
  // clock moved back a week => locked, lastSeen never lowered
  const t = R.claimLogin(m, T0 - 7 * day, 10); assert.equal(t.reason, 'tamper'); assert.ok(R.loginStatus(m, T0 - 7 * day).tampered); assert.ok(m.login.lastSeen >= T0 + day);
  assert.ok(!R.loginStatus(m, T0 + day + 60000).tampered, 'small skew tolerated');
  let s = b; for (let i = 2; i < 7; i++) s = R.claimLogin(m, T0 + i * day, 10); assert.equal(s.streak, 7); assert.ok(s.reward.kinds.includes('weekly')); assert.ok(s.reward.kinds.includes('milestone'));
  const g = R.claimLogin(m, T0 + 9 * day, 10); assert.equal(g.streak, 1, 'missed days reset streak');
  const m2 = {}; let r; for (let i = 0; i < 28; i++) r = R.claimLogin(m2, T0 + i * day, 5); assert.ok(r.reward.kinds.includes('monthly')); assert.ok(m2.titles.owned.login_month);
  for (let i = 1; i <= 28; i++) for (const it of R.loginReward(i, 1, 5).items) assert.ok(D.ITEM_BY_ID[it.id], it.id);
});
test('hunter contracts, rank, rivals, research', () => {
  const m = R.ensureMeta({}); const l = R.refreshContracts(m, 7, 100, 20, D, 0); assert.ok(l.length >= 3);
  assert.deepEqual(R.genContracts(7, 100, 20, 0, D).map(c => c.target), R.genContracts(7, 100, 20, 0, D).map(c => c.target), 'deterministic');
  const c = l.find(x => x.type === 'kill'); assert.ok(R.acceptContract(m, c.id).ok); let done = []; for (let i = 0; i < c.count; i++) done = R.contractEvent(m, { type: 'kill', target: c.target }); assert.deepEqual(done, [c.id]);
  const rr = R.claimContract(m, c.id); assert.ok(rr.ok); assert.ok(m.wallet.hunter > 0); assert.ok(m.hunt.rankXp > 0);
  const open = l.find(x => x.state === 'open'); const taken = R.tickRivals(m, 1e9, () => 'Kael'); assert.ok(taken.includes(open.id)); assert.equal(R.acceptContract(m, open.id).ok, false);
  assert.equal(R.hunterRank(0).id, 'F'); assert.equal(R.hunterRank(13000).id, 'SS'); assert.equal(R.researchLevel(4), 0); assert.equal(R.researchLevel(500), 5);
  for (const k of l) { assert.ok(D.MONSTER_BY_ID[k.target] || D.ITEM_BY_ID[k.target]); }
});
test('boss record: first kill, milestones, rare-drop protection', () => {
  const m = R.ensureMeta({}); const a = R.recordBossKill(m, 'verdant_warden', { dur: 90, lvl: 15 }); assert.ok(a.first && a.uniqueGuaranteed && a.gold > 0); assert.equal(R.bossRecord(m, 'verdant_warden').best, 90);
  const b = R.recordBossKill(m, 'verdant_warden', { dur: 60, lvl: 15 }); assert.ok(!b.first); assert.equal(R.bossRecord(m, 'verdant_warden').best, 60);
  let prot = 0; for (let i = 0; i < 40; i++) { const x = R.recordBossKill(m, 'kraken', { lvl: 22 }); if (x.protectedDrop) prot++; } assert.ok(prot >= 3, 'dry streak guarantees a unique');
  const n = R.recordBossKill(R.ensureMeta({}), 'kraken', { lvl: 22, obtainedUnique: true }); assert.equal(n.dry, 0); assert.ok(R.uniqueIdsOf('kraken', D).length === 2);
  for (const b0 of D.BOSSES) { assert.ok(D.ITEM_BY_ID['food_boss_' + b0.id] && D.ITEM_BY_ID['food_feast_' + b0.id], 'boss food ' + b0.id); }
});
test('target farming boosts only source monsters and builds pity', () => {
  const m = R.ensureMeta({}); const it = 'mat_boss_verdant_warden'; assert.ok(R.targetSources(it, D).some(s => s.id === 'verdant_warden')); assert.ok(R.setTarget(m, it, D).ok); assert.equal(R.setTarget(m, 'nope', D).ok, false);
  assert.equal(R.targetChance(m, 'green_slime', D), null); const c1 = R.targetChance(m, 'verdant_warden', D).chance; R.targetTried(m, false); R.targetTried(m, false); assert.ok(R.targetChance(m, 'verdant_warden', D).chance >= c1); R.targetTried(m, true); assert.equal(R.targetChance(m, 'verdant_warden', D).chance, c1);
});
test('treasure site/loot deterministic and in-bounds', () => {
  const s = R.treasureSite('a', 80, 60, { x: 10, y: 10 }); assert.deepEqual(s, R.treasureSite('a', 80, 60, { x: 10, y: 10 })); assert.ok(s.x >= 6 && s.x <= 73 && Math.hypot(s.x - 10, s.y - 10) >= 14);
  const L = R.treasureLoot('a', 3, 40, D); assert.ok(L.gold > 0 && L.items.length >= 3); for (const i of L.items) assert.ok(D.ITEM_BY_ID[i.id]);
});
test('token shops: stock ids valid, currency spend, purchase', () => {
  for (const sh of Object.values(TOKEN_SHOPS)) for (const e of sh.stock) assert.ok(D.ITEM_BY_ID[e.id], e.id);
  const m = R.ensureMeta({}); addCurrency(m, 'arena', 50); assert.equal(spendCurrency(m, 'arena', 60), false); let got = null;
  assert.ok(buyFromTokenShop(m, 'arena', 0, e => { got = e; return { ok: true }; }).ok); assert.equal(m.wallet.arena, 50 - TOKEN_SHOPS.arena.stock[0].cost); assert.equal(buyFromTokenShop(m, 'arena', 7, () => ({ ok: true })).reason, 'tokens'); assert.ok(got);
  assert.equal(R.arenaTokens('survival', false, 6, 1, 10) > 0, true);
});
test('quest rotation: daily/weekly pools, repeatable, dynamic events, persistence', () => {
  assert.ok(R.DAILY_POOL.length >= 10 && R.WEEKLY_POOL.length >= 10);
  const qs = new QuestState({ data: D }); const T0 = 1800000000000; const ctx = { now: T0, lvl: 20, seed: 5, data: D, events: [{ type: 'blood-moon', map: 'hollow_oak_grove' }] };
  const r1 = R.rotateQuests(qs, ctx); assert.ok(r1.added >= 3 + 3 + 5 + 1); const cats = c => qs.quests.filter(q => q.dynamic && q.category === c);
  assert.equal(cats('daily').length, 3); assert.equal(cats('weekly').length, 3); assert.equal(cats('repeatable').length, 5); assert.equal(cats('dynamic').length, 1);
  assert.equal(QuestState.fromJSON(JSON.parse(JSON.stringify(qs.toJSON())), { data: D }).quests.filter(q => q.dynamic).length, qs.dyn.length, 'persisted');
  assert.ok(D.QUESTS.every(q => !q.dynamic), 'global quest table untouched');
  const d1 = cats('daily')[0]; qs.accept(d1.id, { lvl: 20 }); for (let i = 0; i < d1.count; i++) qs.event({ type: d1.type, target: d1.target === '*' ? 'x' : d1.target, family: d1.target }); assert.ok(qs.isComplete(d1.id)); assert.ok(qs.claim(d1.id).ok);
  const ev = cats('dynamic')[0]; qs.accept(ev.id, { lvl: 20 }); qs.event({ type: 'kill', target: 'x', map: 'other' }); assert.equal(qs.progressOf(ev.id).have, 0); qs.event({ type: 'kill', target: 'x', map: ev.map }); assert.equal(qs.progressOf(ev.id).have, 1);
  const r2 = R.rotateQuests(qs, { ...ctx, now: T0 + R.DAY_MS, events: [] }); assert.ok(r2.removed >= 1); assert.equal(cats('daily').length, 3); assert.ok(!cats('daily').some(q => q.id === d1.id)); assert.equal(cats('dynamic').length, 1, 'accepted event quest kept? removed only when inactive');
  qs.claimed.daily_hunt = true; qs.meta.rep.daily_hunt = R.dayIndex(T0); R.rotateQuests(qs, { ...ctx, now: T0 + 2 * R.DAY_MS, events: [] }); assert.ok(!qs.claimed.daily_hunt, 'static daily resets');
  const rq = qs.def('rq_kill_any'); qs.accept('rq_kill_any', { lvl: 20 }); for (let i = 0; i < rq.count; i++) qs.event({ type: 'kill', target: 'x' }); qs.claim('rq_kill_any'); R.rotateQuests(qs, { ...ctx, now: T0 + 2 * R.DAY_MS, events: [] }); assert.ok(qs.available(20).some(q => q.id === 'rq_kill_any'), 'repeatable re-offered');
});
test('titles from achievements/bosses; news board; first reward items exist', () => {
  const defs = R.titleDefs(D); assert.ok(defs.length > 30 && defs.every(t => t.stat && t.pct > 0));
  const m = R.ensureMeta({}); const qs = new QuestState({ data: D }); const ach = defs.find(t => t.ach); qs.achievements[ach.ach] = 1; R.syncTitles(m, qs, D); assert.ok(m.titles.owned[ach.id]); assert.ok(R.equipTitle(m, ach.id)); assert.equal(R.equipTitle(m, 'zzz'), false); assert.equal(R.titleBuff(m, D).stat, ach.stat);
  const sim = { chronicle: [{ t: 100, kind: 'event', type: 'blood-moon', map: 'hollow_oak_grove' }], log: [{ t: 200, e: 'boss-defeated', a: 'a1', map: 'hollow_oak_grove', boss: 'verdant_warden' }, { t: 50, e: 'legend', a: 'a1' }], adventurers: [{ id: 'a1', name: 'Kael' }] };
  const n = R.buildNews(sim, D); assert.equal(n.length, 3); assert.equal(n[0].t, 200); assert.match(n[0].en, /Kael defeated/);
  for (const t of ['misc_boss_token', 'misc_enh_stone_5', 'misc_treasure_map_2']) assert.ok(D.ITEM_BY_ID[t], t);
  assert.ok(D.ITEM_BY_ID.misc_treasure_map_1.use.treasure === 1 && D.ITEM_BY_ID.misc_repair_kit.use.repair && D.ITEM_BY_ID.recipe_secret_kraken.use.learn);
  assert.equal(D.ITEMS.filter(i => (i.tags || []).includes('sin-material')).length, 35);
});
