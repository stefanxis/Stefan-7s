// Integration: systems against the real DATA agent files (each block skipped if the file is not present).
import test from 'node:test';
import assert from 'node:assert/strict';
import { rng } from '../src/core/rng.js';
import { setGameData, getGameData } from '../src/systems/data.js';
import { rollItem, rollDrops, newPityState, describeItem, itemPower } from '../src/systems/loot.js';
import { computeStats, damage } from '../src/systems/stats.js';
import { Inventory } from '../src/systems/inventory.js';
import { craft, normalizeRecipe, enhance } from '../src/systems/crafting.js';
import { generateBounties, QuestState } from '../src/systems/quests.js';
import { WorldSim } from '../src/systems/aisim.js';

const tryImport = async f => { try { return await import(`../src/data/${f}.js`); } catch (e) { return null; } };
const items = await tryImport('items'), monsters = await tryImport('monsters'), skills = await tryImport('skills'), maps = await tryImport('maps'), quests = await tryImport('quests');
if (items) setGameData(items); if (monsters) setGameData(monsters); if (skills) setGameData(skills); if (maps) setGameData(maps); if (quests) setGameData(quests);

test('real items: every item rolls, describes, has power', { skip: !items }, () => {
  const r = rng(1); let n = 0;
  for (const b of items.ITEMS) { const it = rollItem(b.id, r, { lvl: b.lvl }); assert.ok(it.rarity >= b.rarity && it.rarity <= 6); assert.ok(describeItem(it, 'en').length >= 2); assert.ok(describeItem(it, 'th').length >= 2); assert.ok(itemPower(it) >= 0); n++; }
  assert.ok(n >= 1500);
});
test('real items: equipment stats use percent-point conversion + set bonus', { skip: !items }, () => {
  const set = items.ITEM_SETS[0]; const eq = {}; const slots = ['weapon', 'helmet', 'armor', 'gloves', 'boots', 'belt'];
  set.pieces.forEach((id, i) => { eq[slots[i]] = { id, enh: 0, affixes: [], sockets: [] }; });
  const cls = skills ? Object.keys(skills.CLASS_DEFS)[0] : 'swordsman';
  const base = computeStats({ cls, lvl: 30, equipment: {} }); const full = computeStats({ cls, lvl: 30, equipment: eq });
  assert.ok(full.crit < 0.8 && full.crit >= base.crit); assert.ok(full.hp > base.hp); assert.ok(full.critDmg < 3);
  const w = computeStats({ cls, lvl: 30, equipment: { weapon: { id: 'w_sword_0_1', enh: 0, affixes: [{ stat: 'crit', value: 1, tier: 1 }], sockets: [] } } });
  assert.ok(Math.abs(w.crit - base.crit - 0.005 - 0.01) < 1e-9);
});
test('real monsters: drops resolve, rates sane, pity bounded', { skip: !(items && monsters) }, () => {
  const r = rng(5), ps = newPityState(); let total = 0, kills = 3000;
  const m = monsters.MONSTER_BY_ID ? Object.values(monsters.MONSTER_BY_ID).find(x => x.rank === 'elite') : monsters.MONSTERS.find(x => x.rank === 'elite');
  const hist = [0, 0, 0, 0, 0, 0, 0];
  for (let i = 0; i < kills; i++) for (const it of rollDrops(m, { lvl: m.lvl, mf: 0 }, r, ps)) { total++; hist[it.rarity]++; assert.ok(items.ITEM_BY_ID[it.id]); }
  assert.ok(total > kills * 0.3 && total < kills * 6, 'drops/kill ' + total / kills);
  assert.ok(hist[0] > hist[3] && hist[5] + hist[6] < total * 0.02, JSON.stringify(hist));
  for (const b of monsters.BOSSES) for (const d of b.drops || []) assert.ok(d.id ? items.ITEM_BY_ID[d.id] : true, d.id);
});
test('real recipes craft', { skip: !items }, () => {
  const rec = items.ITEMS.find(i => i.recipe).recipe; const n = normalizeRecipe(rec); assert.ok(items.ITEM_BY_ID[n.out]);
  const inv = new Inventory({ slots: 30, maxWeight: 500 }); inv.gold = 1e6; for (const m of n.mats) { assert.ok(items.ITEM_BY_ID[m.id], m.id); inv.add({ id: m.id, qty: m.qty, uid: 'm' + m.id, rarity: 0 }); }
  const res = craft(rec, inv, rng(2), {}); assert.ok(res.ok, res.reason); assert.ok(inv.has(n.out));
  const it = res.item; if (it.rarity !== undefined) { const e = enhance(it, {}, {}, rng(1)); assert.ok(e.chance > 0); }
});
test('real monsters + damage + sim with real maps', { skip: !(monsters) }, () => {
  const m = monsters.MONSTERS[10]; const cls = skills ? Object.keys(skills.CLASS_DEFS)[0] : 'swordsman'; const st = computeStats({ cls, lvl: m.lvl });
  const res = damage({ lvl: m.lvl, stats: st }, { lvl: m.lvl, stats: { def: m.def, mdef: m.def }, resist: m.resist }, { params: { dmg: 1.4 } }, { rng: rng(1) });
  assert.ok(res.amount > 0 && res.amount < m.hp, `dmg ${res.amount} vs hp ${m.hp}`);
  const b = generateBounties(1, 3, { playerLvl: m.lvl }); assert.ok(b.length > 0 && b.every(x => monsters.MONSTER_BY_ID[x.target] || monsters.MONSTERS.some(q => q.id === x.target)));
  if (maps) { const s = new WorldSim({ seed: 2, maps: maps.MAPS }); for (let i = 0; i < 500; i++) s.tick(60, { playerMap: 'town' }); assert.equal(s.adventurers.length, 60); }
});
test('real quests/achievements/bounties', { skip: !quests }, () => {
  const q = new QuestState(); let accepted = 0;
  for (const def of quests.QUESTS) if (q.accept(def.id, { lvl: 100 }).ok) accepted++;
  assert.ok(accepted > 0 && accepted <= 25 || accepted === 25);
  const q2 = new QuestState(); q2.accept('main_arrival', { lvl: 1 }); const e = q2.event({ type: 'enter', target: 'emerald_edge' }); assert.deepEqual(e.completed, ['main_arrival']); assert.equal(q2.claim('main_arrival').next, 'main_wolves');
  let got = []; for (let i = 0; i < 100; i++) got = got.concat(q2.event({ type: 'kill', target: 'forest_wolf', crit: i % 2 === 0 }).achievements); assert.ok(got.includes('kills_10') && got.includes('kills_100')); assert.ok(q2.achievementReward('kills_10').gold > 0);
  const b = q2.event({ type: 'boss', target: 'verdant_warden' }); assert.ok(b.achievements.some(a => a.startsWith('boss')) || q2.counter('bosses_killed') === 1);
  for (const lvl of [1, 15, 40, 80]) { const bs = generateBounties(7, 2, { playerLvl: lvl, count: 5 }); assert.ok(bs.length >= 3, 'lvl ' + lvl); assert.deepEqual(bs, generateBounties(7, 2, { playerLvl: lvl, count: 5 })); for (const x of bs) assert.ok(x.count >= 1 && x.reward.gold > 0 && x.target); }
  if (maps) { const q3 = new QuestState({ maps: maps.MAPS }); for (const m of maps.MAPS.filter(m => m.biome === 'forest' && m.kind !== 'city')) q3.event({ type: 'enter', target: m.id }); assert.equal(q3.counter('visit_biome:forest'), 1); assert.ok(q3.counter('maps_visited') > 0); }
  const back = QuestState.fromJSON(JSON.parse(JSON.stringify(q2))); assert.deepEqual(back.toJSON(), q2.toJSON());
});
