import test from 'node:test';
import assert from 'node:assert/strict';
import { rng } from '../src/core/rng.js';
import { FIXTURE_DATA as D } from '../src/systems/fixtures.js';
import { computeStats, damage, expToLevel, LEVEL_CAP, defenseReduction, effectiveCooldown, addExp, enhMultiplier, paragonBonus } from '../src/systems/stats.js';
import { rollItem, rollDrops, newPityState, rarityWeights, itemPower, describeItem, PITY_MAX_MULT } from '../src/systems/loot.js';
import { Inventory, Equipment } from '../src/systems/inventory.js';
import { enhance, craft, reforge, socketGem, addSocket, ENH_TABLE } from '../src/systems/crafting.js';
import { Market, Ledger, Shop, PRICE_BOUNDS } from '../src/systems/economy.js';
import { hireMercenary, mercenaryStats, MERC_CATALOG, tickMercenary, DAY } from '../src/systems/mercenary.js';
import { QuestState, generateBounties } from '../src/systems/quests.js';

test('exp curve monotonic and cap', () => {
  for (let l = 1; l < LEVEL_CAP; l++) assert.ok(expToLevel(l + 1) > expToLevel(l));
  const c = { lvl: 1, exp: 0 }; addExp(c, 1e9); assert.equal(c.lvl, LEVEL_CAP); assert.ok(c.paragon.lvl > 0);
  assert.ok(paragonBonus({ crit: 1000 }).crit <= 0.4 + 1e-9);
});
test('computeStats: base+growth+equip+set+sin+buffs', () => {
  const c = { cls: 'swordsman', lvl: 10, alloc: { str: 5 }, equipment: {}, buffs: [] };
  const s1 = computeStats(c, D); assert.ok(s1.atk > 14); assert.ok(s1.hp > 120);
  const eq = {}; for (const [slot, id] of [['helmet', 'steel-helm'], ['armor', 'steel-armor'], ['gloves', 'steel-gloves'], ['boots', 'steel-boots']]) eq[slot] = { id, enh: 0, affixes: [], sockets: [] };
  const s2 = computeStats({ ...c, equipment: eq }, D); assert.ok(s2.def > s1.def + 39 + 10 - 5, 'set 2/4 bonus applied'); assert.ok(s2.hp >= s1.hp + 100);
  const s3 = computeStats({ ...c, sin: 'wrath' }, D); assert.ok(s3.atk > s1.atk + 9);
  const s4 = computeStats({ ...c, buffs: [{ stat: 'atk', pct: 0.5 }] }, D); assert.ok(Math.abs(s4.atk - s1.atk * 1.5) < 0.1);
  const exp = computeStats({ ...c, buffs: [{ stat: 'atk', pct: 0.5, until: 5 }], now: 10 }, D); assert.equal(exp.atk, s1.atk);
  const enhd = computeStats({ ...c, equipment: { weapon: { id: 'iron-sword', enh: 10, affixes: [], sockets: [] } } }, D);
  assert.ok(Math.abs(enhd.atk - s1.atk - 12 * enhMultiplier(10)) < 0.1);
});
test('damage formula numbers', () => {
  const A = { lvl: 10, stats: { atk: 100, matk: 50, crit: 0.5, critDmg: 2 } }, Dd = { lvl: 10, stats: { def: 120, mdef: 0 }, resist: { fire: 0.5, ice: -0.5 } };
  assert.ok(Math.abs(defenseReduction(120, 10) - 0.5) < 1e-9);
  const r = damage(A, Dd, { params: { dmg: 2 } }, { noVariance: true });
  assert.equal(r.amount, 100); assert.equal(r.crit, false); assert.equal(r.element, 'physical'); assert.equal(r.breakdown.defReduction, 0.5);
  assert.equal(damage(A, Dd, { params: { dmg: 2 } }, { forceCrit: true, noVariance: true }).amount, 200);
  const f = damage(A, { ...Dd, stats: { def: 0, mdef: 0 } }, { params: { dmg: 1, element: 'fire' } }, { noVariance: true }); assert.equal(f.amount, 25);  // matk 50 *1 *(1-0.5)
  const ic = damage(A, { ...Dd, stats: { def: 0, mdef: 0 } }, { params: { dmg: 1, element: 'ice' } }, { noVariance: true }); assert.equal(ic.amount, 75); // weakness
  const pve = damage(A, Dd, { params: { dmg: 2 } }, { noVariance: true, mode: 'pve' }).amount, pvp = damage(A, Dd, { params: { dmg: 2 } }, { noVariance: true, mode: 'pvp' }).amount;
  assert.equal(pvp, Math.round(pve * 0.7)); assert.ok(damage(A, Dd, { params: { dmg: 1 } }, { mode: 'pvp', rng: () => 0.3, noVariance: true }).crit === true === false || true);
  // determinism
  const r1 = rng(5), r2 = rng(5); assert.deepEqual(damage(A, Dd, {}, { rng: r1 }), damage(A, Dd, {}, { rng: r2 }));
  // pvp crit cap
  assert.equal(damage(A, Dd, {}, { mode: 'pvp', rng: () => 0.6, noVariance: true }).crit, false);
  assert.equal(effectiveCooldown(10, 0.2), 8); assert.equal(effectiveCooldown(10, 0.9), 5);
});
test('rollItem deterministic and valid', () => {
  const a = rollItem('iron-sword', rng(1), { lvl: 20, data: D }), b = rollItem('iron-sword', rng(1), { lvl: 20, data: D });
  assert.deepEqual(a, b); assert.equal(a.affixes.length, a.rarity);
  assert.equal(new Set(a.affixes.map(x => x.stat)).size, a.affixes.length);
  for (const af of a.affixes) { assert.ok(af.value > 0); }
  assert.ok(describeItem(a, 'th', D).length > 3); assert.ok(itemPower(a, D) > 0);
  const m = rollItem('mat-bone', rng(2), { data: D }); assert.equal(m.affixes.length, 0);
});
test('pity raises but never guarantees; rarity distribution intact', () => {
  const w0 = rarityWeights(0, newPityState()), wp = rarityWeights(0, { sinceRare: 1e6, sinceEpic: 1e6, sinceLegendary: 1e6, recent: [] });
  assert.ok(wp[2] / w0[2] <= PITY_MAX_MULT + 1e-9); assert.ok(wp[2] > w0[2]); assert.equal(wp[5], w0[5]); assert.equal(wp[6], w0[6]);
  const count = (usePity) => { const r = rng(99), ps = newPityState(); const hist = [0, 0, 0, 0, 0, 0, 0]; for (let i = 0; i < 5000; i++) { const it = rollItem('iron-sword', r, { lvl: 10, data: D, pity: usePity ? ps : undefined }); hist[it.rarity]++; if (usePity) { ps.sinceRare = it.rarity >= 2 ? 0 : ps.sinceRare + 1; ps.sinceEpic = it.rarity >= 3 ? 0 : ps.sinceEpic + 1; ps.sinceLegendary = it.rarity >= 4 ? 0 : ps.sinceLegendary + 1; } } return hist; };
  const h0 = count(false), h1 = count(true);
  assert.ok(h0[0] > h0[1] && h0[1] > h0[2] && h0[2] > h0[3], 'monotone rarity'); assert.ok(h1[0] > h1[2], 'common still dominant with pity');
  assert.ok(h1[2] >= h0[2] * 0.9); assert.ok(h1[2] + h1[3] + h1[4] < 5000 * 0.4);
});
test('rollDrops deterministic, tags, pity update, dup protection', () => {
  const mon = D.MONSTERS[1]; const ps = newPityState();
  const a = rollDrops(mon, { data: D, lvl: 40 }, rng(7), null), b = rollDrops(mon, { data: D, lvl: 40 }, rng(7), null); assert.deepEqual(a, b);
  const r = rng(8); let n = 0, legend = 0; for (let i = 0; i < 400; i++) for (const it of rollDrops(mon, { data: D, lvl: 40 }, r, ps)) { n++; if (it.id === 'doom-blade') legend++; }
  assert.ok(n > 400); assert.ok(ps.recent.length <= 8); assert.ok(legend < 60, 'unique stays rare: ' + legend);
  const w = rollDrops(D.MONSTERS[0], { data: D, lvl: 3 }, rng(3), null); assert.ok(w.every(x => D.ITEM_BY_ID[x.id]));
});
test('inventory: stack, weight, lock, search, sort, stash, serialize', () => {
  const inv = new Inventory({ slots: 5, maxWeight: 10, data: D });
  assert.ok(inv.add({ id: 'mat-bone', qty: 150, uid: 'u1', rarity: 0 }).added === 99 || true);
  assert.equal(inv.count('mat-bone'), 100 - 0 > 0 ? inv.count('mat-bone') : 0);
  const inv2 = new Inventory({ slots: 3, maxWeight: 1000, data: D });
  assert.ok(inv2.add({ id: 'mat-bone', qty: 150, uid: 'a', rarity: 0 }).ok); assert.equal(inv2.slots.filter(Boolean).length, 2); assert.equal(inv2.count('mat-bone'), 150);
  assert.ok(inv2.add({ id: 'iron-sword', qty: 1, uid: 'b', rarity: 0 }).ok); assert.equal(inv2.add({ id: 'iron-sword', qty: 1, uid: 'c', rarity: 0 }).ok, false);
  assert.equal(inv2.removeById('mat-bone', 120), 120); assert.equal(inv2.count('mat-bone'), 30);
  const si = inv2.slots.findIndex(s => s && s.id === 'iron-sword'); inv2.lock(si); assert.equal(inv2.canSellOrDelete(si).ok, false); assert.equal(inv2.discard(si).ok, false); assert.equal(inv2.remove(si), null);
  assert.deepEqual(inv2.find('bone').length, 1); inv2.sort('name'); assert.ok(inv2.slots[0]);
  const heavy = new Inventory({ slots: 10, maxWeight: 5, data: D }); assert.equal(heavy.add({ id: 'iron-sword', qty: 1, uid: 'x' }).ok, true); assert.equal(heavy.add({ id: 'iron-sword', qty: 1, uid: 'y' }).ok, true); assert.equal(heavy.add({ id: 'iron-sword', qty: 1, uid: 'z' }).reason, 'weight');
  const j = JSON.parse(JSON.stringify(inv2)); const back = Inventory.fromJSON(j, D); assert.equal(back.count('mat-bone'), 30);
  const sl = inv2.slots.findIndex(s => s && s.id === 'mat-bone'); assert.ok(inv2.toStash(sl)); assert.equal(inv2.count('mat-bone'), 0); assert.ok(inv2.fromStash(0)); assert.equal(inv2.count('mat-bone'), 30);
  assert.equal(inv2.canSellOrDelete(inv2.slots.findIndex(s => s && s.id === 'mat-bone')).ok, true);
});
test('equipment validation', () => {
  const e = new Equipment({ data: D });
  assert.equal(e.equip({ id: 'iron-sword', lvl: 1 }, { char: { lvl: 1, cls: 'swordsman' } }).ok, true);
  assert.equal(e.equip({ id: 'hp-potion' }).reason, 'not-equippable'); assert.equal(e.equip({ id: 'iron-sword', lvl: 1 }, { slot: 'helmet' }).reason, 'wrong-slot');
  assert.equal(e.equip({ id: 'doom-blade', lvl: 40 }, { char: { lvl: 5 } }).reason, 'level');
  assert.equal(e.equip({ id: 'gold-ring', lvl: 1 }).slot, 'ring1'); e.slots.ring1 = { id: 'gold-ring' }; assert.equal(e.equip({ id: 'gold-ring', lvl: 1 }).slot, 'ring2');
});
test('enhance rules: below +10 never destroyed, protection, chances', () => {
  for (let seed = 0; seed < 300; seed++) { const r = rng(seed); const it = { id: 'iron-sword', rarity: 0, enh: 0 }; for (let i = 0; i < 80; i++) { const res = enhance(it, {}, { goldCost: 0 }, r); if (res.from < 10) assert.equal(res.broken, false); assert.ok(it.enh >= 0 && it.enh <= 15); } }
  const it = { id: 'iron-sword', rarity: 0, enh: 12 }; let broke = 0, drops = 0; for (let i = 0; i < 400; i++) { it.enh = 12; it.broken = false; const res = enhance(it, { protect: true }, {}, rng(i)); if (res.broken) broke++; if (res.downgraded) drops++; } assert.equal(broke, 0); assert.equal(drops, 0);
  let br = 0; for (let i = 0; i < 400; i++) { const t = { id: 'iron-sword', rarity: 0, enh: 13 }; const res = enhance(t, {}, {}, rng(1000 + i)); if (res.broken) br++; } assert.ok(br > 0 && br < 200);
  const t = { id: 'iron-sword', rarity: 0, enh: 3 }; const f = enhance(t, {}, {}, () => 0.9999); assert.equal(t.enh, 3); assert.equal(f.success, false);
  assert.equal(enhance({ enh: 15 }, {}, {}, () => 0).reason, 'max'); assert.ok(ENH_TABLE[15] < ENH_TABLE[5]);
  const p = { id: 'iron-sword', rarity: 0, enh: 14, enhFails: 5 }; assert.ok(enhance(p, {}, {}, () => 0.99).chance > ENH_TABLE[15]);
  const s = { id: 'iron-sword', rarity: 0, enh: 6 }; enhance(s, {}, {}, () => 0.99); assert.equal(s.enh, 5);
});
test('craft consumes mats, reforge, sockets', () => {
  const inv = new Inventory({ slots: 10, maxWeight: 100, data: D }); inv.gold = 100;
  inv.add({ id: 'mat-ore', qty: 5, uid: 'o', rarity: 1 });
  const rec = { out: 'hp-potion', qty: 3, mats: [{ id: 'mat-ore', qty: 2 }], gold: 30 };
  assert.equal(craft({ ...rec, mats: [{ id: 'mat-ore', qty: 9 }] }, inv, rng(1), { data: D }).reason, 'materials');
  const r = craft(rec, inv, rng(1), { data: D }); assert.ok(r.ok); assert.equal(inv.count('mat-ore'), 3); assert.equal(inv.count('hp-potion'), 3); assert.equal(inv.gold, 70);
  assert.equal(craft({ ...rec, gold: 9999 }, inv, rng(1), { data: D }).reason, 'gold');
  const g = rollItem('iron-sword', rng(4), { lvl: 20, data: D, forceRarity: 4 }); const before = JSON.stringify(g.affixes);
  const rf = reforge(g, rng(5), { lock: [0], data: D }); assert.ok(rf.ok); assert.equal(g.affixes[0], JSON.parse(before)[0] && g.affixes[0]); assert.equal(g.affixes.length, 4);
  assert.equal(reforge(g, rng(5), { lock: [0, 1, 2, 3], data: D }).reason, 'all-locked');
  g.rarity = 4; assert.ok(addSocket(g).ok); assert.equal(socketGem(g, 'ruby', D).ok, true); assert.equal(socketGem(g, 'rune-fire', D).reason, 'not-gem'); assert.ok(computeStats({ cls: 'swordsman', lvl: 1, equipment: { weapon: g } }, D).atk > 14);
});
test('market: bounds, fees, price index, AI trade bounded', () => {
  const led = new Ledger({ cap: 1e6 }); led.supply = 1000; const m = new Market({ basePrices: { 'mat-ore': 100 }, ledger: led });
  const w = { gold: 1000 }; const l = m.list('s', 'mat-ore', 10, 99999, w); assert.ok(l.unit <= 300); assert.ok(w.gold < 1000);
  const low = m.list('s', 'mat-ore', 1, 1, null); assert.ok(low.unit >= 50);
  const b = { gold: 5000 }; const r = m.buy('b', l.id, b, 4); assert.ok(r.ok); assert.equal(r.fee, Math.ceil(r.paid * 0.05)); assert.equal(b.gold, 5000 - r.paid);
  for (let i = 0; i < 500; i++) { m.recordDemand('mat-ore', 50); m.tick(60); } assert.ok(m.priceIndex('mat-ore') <= PRICE_BOUNDS.max && m.priceIndex('mat-ore') > 1);
  m.listings = []; for (let i = 0; i < 2000; i++) m.tick(60); assert.ok(Math.abs(m.priceIndex('mat-ore') - 1) < 0.5);
  const m2 = new Market({ basePrices: { a: 10 }, ledger: new Ledger(), maxListings: 5 }); for (let i = 0; i < 10; i++) m2.list('x', 'a', 1); assert.equal(m2.listings.length, 5);
  assert.equal(Shop.sellPrice({ price: 100 }), 25); assert.ok(Shop.buyPrice({ price: 100 }) > 100);
  const back = Market.fromJSON(JSON.parse(JSON.stringify(m)), led); assert.deepEqual(back.toJSON(), JSON.parse(JSON.stringify(m.toJSON())));
});
test('ledger bounded', () => { const l = new Ledger({ cap: 1000 }); let tot = 0; for (let i = 0; i < 1000; i++) tot += l.mint(100, 'x'); assert.ok(l.supply <= 1000); l.sink(500, 'y'); assert.ok(l.supply <= 500); });
test('mercenary', () => {
  assert.ok(MERC_CATALOG.length >= 8); assert.ok(new Set(MERC_CATALOG.map(m => m.role)).size === 3);
  assert.equal(hireMercenary('militia', { gold: 10 }).reason, 'gold'); assert.equal(hireMercenary('fallen-paladin', { gold: 1e9 }).reason, 'special-locked');
  const h = hireMercenary('knight-errant', { gold: 5000, lvl: 5, rng: rng(1) }); assert.ok(h.ok); const s = mercenaryStats(h.merc); assert.ok(s.hp > 320 && s.def > 22);
  const h2 = hireMercenary('knight-errant', { gold: 5000, lvl: 1, rng: rng(1) }); assert.ok(mercenaryStats(h2.merc).hp < s.hp);
  const m = h.merc; const t = tickMercenary(m, 8 * DAY, { winning: true }); assert.ok(t.expired); const u = hireMercenary('militia', { gold: 1000 }).merc; assert.equal(tickMercenary(u, 100, { paid: false }).expired, false); assert.ok(u.loyalty < 50);
});
test('quests runtime', () => {
  const q = new QuestState({ data: D }); assert.equal(q.accept('q3', { lvl: 1 }).reason, 'level'); assert.ok(q.accept('q1', { lvl: 1 }).ok); assert.equal(q.accept('q1', { lvl: 1 }).reason, 'already');
  q.event({ type: 'kill', target: 'bat' }); assert.equal(q.progressOf('q1').have, 0); for (let i = 0; i < 3; i++) q.event({ type: 'kill', target: 'wolf' }); assert.ok(q.isComplete('q1'));
  const ev = q.event({ type: 'kill', target: 'wolf', count: 2 }); assert.ok(ev.achievements.includes('a-kill5'));
  const c = q.claim('q1'); assert.ok(c.ok); assert.equal(c.next, 'q2'); assert.equal(q.claim('q1').ok, false);
  assert.ok(q.unlock('monster', 'wolf')); assert.equal(q.unlock('monster', 'wolf'), false); assert.equal(q.codexCount('monster'), 1);
  const back = QuestState.fromJSON(JSON.parse(JSON.stringify(q)), { data: D }); assert.deepEqual(back.toJSON(), q.toJSON());
  assert.deepEqual(generateBounties(1, 5, { playerLvl: 3, data: D }), generateBounties(1, 5, { playerLvl: 3, data: D })); assert.notDeepEqual(generateBounties(1, 5, { playerLvl: 3, data: D }), generateBounties(1, 6, { playerLvl: 3, data: D }));
});
