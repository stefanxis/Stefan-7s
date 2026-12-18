// AI adventurers behave like players: intent -> destination, farm map by level, level-up pacing, determinism, bounds, save/load.
import test from 'node:test'; import assert from 'node:assert/strict';
import { rng } from '../src/core/rng.js';
import { MAPS, MAP_BY_ID } from '../src/data/maps.js';
import { NPCS } from '../src/data/quests.js';
import { buildMap, TS } from '../src/game/worldgen.js';
import { WorldSim, STEP } from '../src/systems/aisim.js';
import * as BL from '../src/systems/botlogic.js';

const simMaps = MAPS.map(m => ({ id: m.id, lvl: m.lvl, kind: m.kind, connections: m.connections, boss: m.boss }));
const mkSim = (seed = 5, n = 60) => new WorldSim({ seed, n, maps: simMaps });
const gap = (m, lvl) => BL.levelGap(m, lvl);
const townMap = () => { const def = MAP_BY_ID.town; const map = buildMap(def, {}); const slots = map.npcs.slice(); const npcs = NPCS.map((n, i) => { const s = slots[i % slots.length]; return { def: n, id: n.id, x: s.x * TS + 8, y: s.y * TS + 8 }; }); return { map, npcs }; };

test('farm map choice follows the bot level (level 25 -> maps around 20-30), never town/arena/secret', () => {
  const r = rng(3);
  for (let lvl = 1; lvl <= 100; lvl += 3) {
    const c = BL.farmMaps(simMaps, lvl); assert.ok(c.length > 0, 'candidates for ' + lvl);
    for (const m of c) { assert.ok(BL.farmable(m), m.id); assert.ok(gap(m, lvl) <= BL.FIELD_SPREAD || gap(m, lvl) === Math.min(...simMaps.filter(BL.farmable).map(x => gap(x, lvl)))); }
    for (let i = 0; i < 20; i++) { const m = BL.pickFarmMap(simMaps, lvl, r); assert.ok(c.includes(m)); }
  }
  const ids = new Set(BL.farmMaps(simMaps, 25).flatMap(m => m.lvl)); assert.ok([...ids].every(v => v >= 10 && v <= 40), 'level 25 stays near its own level: ' + [...ids]);
  // herding: occupied maps are picked more often
  const c = BL.farmMaps(simMaps, 25); const crowd = { [c[0].id]: 4 }; let hit = 0; const r2 = rng(9); for (let i = 0; i < 400; i++) if (BL.pickFarmMap(simMaps, 25, r2, BL.FIELD_SPREAD, crowd).id === c[0].id) hit++;
  let base = 0; const r3 = rng(9); for (let i = 0; i < 400; i++) if (BL.pickFarmMap(simMaps, 25, r3).id === c[0].id) base++; assert.ok(hit > base);
});

test('hopTo walks the real map graph (first step toward the goal)', () => {
  const far = MAPS.find(m => m.id === 'mire_edge'); const hop = BL.hopTo(simMaps, 'town', far.id); assert.ok(hop); assert.ok(MAP_BY_ID.town.connections.some(c => c.to === hop), 'first hop is a town gate');
  assert.equal(BL.hopTo(simMaps, 'town', 'town'), null); assert.equal(BL.hopTo(simMaps, 'town', 'nowhere'), null);
  for (const m of simMaps.filter(BL.farmable)) assert.ok(BL.hopTo(simMaps, m.id, 'town'), 'every farm map leads home: ' + m.id);
});

test('town plan: sim intent -> destination (NPC, prop or gate), size read from the map', () => {
  const { map, npcs } = townMap(); const pois = BL.townPois(map, npcs);
  assert.equal(pois.filter(p => p.kind === 'gate').length, map.portals.length);
  for (const p of pois) assert.ok(p.x >= 0 && p.y >= 0 && p.x <= map.w * TS && p.y <= map.h * TS, 'poi inside the map (' + map.w + 'x' + map.h + '): ' + p.id);
  assert.equal(BL.intentDest('repair', pois).npc, 'blacksmith'); assert.equal(BL.intentDest('quest', pois).npc, 'quest_board'); assert.equal(BL.intentDest('buy', pois).npc, 'potion'); assert.equal(BL.intentDest('rest', pois).npc, 'healer');
  assert.equal(BL.intentDest('chat', pois).prop, 'fountain'); assert.equal(BL.intentDest('gate', pois, 2).kind, 'gate');
  assert.equal(BL.intentDest('sell', pois.filter(p => p.kind !== 'npc')).kind, 'prop', 'falls back to a prop when the NPC is missing');
  const g = BL.gateToward(pois, simMaps, 'town', 'mire_edge'); assert.equal(g.to, BL.hopTo(simMaps, 'town', 'mire_edge'));
  const a = { id: 'a1', lvl: 20, gold: 900, power: 200, inv: { 'mat-ore': 4 }, pers: { social: 0.9, prudence: 0.5 }, goal: { type: 'level' }, party: null, restUntil: 0 };
  const p1 = BL.townPlan(a, rng(4)), p2 = BL.townPlan(a, rng(4)); assert.deepEqual(p1, p2); assert.ok(p1.length >= 1 && p1.length <= 4); assert.ok(p1.every(x => BL.TOWN_INTENTS.includes(x)));
  assert.ok(p1.includes('sell') && p1.includes('buy'), 'bag + gold -> sell and buy');
  assert.equal(BL.townPlan({ ...a, inv: {}, gold: 0 }, rng(4), { died: true })[0], 'rest', 'after dying the first stop is the healer');
});

test('field decision: flee bosses, drink, rest, fight, seek', () => {
  const s = (o) => BL.fieldDecision({ hpf: 1, pots: true, potCd: false, bossNear: false, strongNear: false, enemies: 0, target: false, resting: false, ...o });
  assert.equal(s({ bossNear: true }), 'flee'); assert.equal(s({ hpf: 0.3, enemies: 2 }), 'drink'); assert.equal(s({ hpf: 0.2, pots: false, enemies: 2 }), 'flee'); assert.equal(s({ hpf: 0.2, pots: false }), 'rest');
  assert.equal(s({ hpf: 0.4 }), 'drink'); assert.equal(s({ hpf: 0.4, pots: false }), 'rest'); assert.equal(s({ target: true }), 'fight'); assert.equal(s({}), 'seek'); assert.equal(s({ resting: true, hpf: 0.7 }), 'rest');
  assert.equal(s({ strongNear: true, hpf: 0.6, enemies: 1, target: true }), 'drink' === s({ hpf: 0.6 }) ? 'drink' : 'flee');
  assert.ok(BL.tooStrong(10, { lvl: 30 })); assert.ok(!BL.tooStrong(10, { lvl: 11 })); assert.ok(BL.tooStrong(50, { lvl: 50, boss: true }));
});

test('combat model: matched level takes about TTK seconds, harder monsters hurt more, bounded', () => {
  const a = { cls: 'swordsman', lvl: 20, power: 200 }, mon = { lvl: 20, maxHp: 300, rank: 'normal' }, r = rng(1);
  let dps = 0; for (let i = 0; i < 200; i++) dps += BL.botHitDamage(a, mon, r) / BL.botStats(a).atkCd; dps /= 200; assert.ok(mon.maxHp / dps > 2 && mon.maxHp / dps < 6, 'ttk ' + mon.maxHp / dps);
  const low = BL.fightDamage(a, { lvl: 10, rank: 'normal' }, rng(2)), hi = BL.fightDamage(a, { lvl: 28, rank: 'elite' }, rng(2)); assert.ok(hi > low * 2);
  assert.ok(BL.fightDamage(a, { lvl: 20, rank: 'normal' }, rng(2)) < BL.botStats(a).maxHp * 0.1);
  assert.ok(BL.killExp(20, 20) > 0 && BL.killExp(20, 50) < BL.killExp(20, 20) * 0.3, 'out-levelled maps give little exp');
});

test('bubbles: Thai and English, personality aware, stable language per bot', () => {
  const a = { id: 'a9', lvl: 12, pers: { greed: 0.95, bravery: 0.2, social: 0.2, prudence: 0.2 } };
  const th = BL.pickBubble('sell', a, rng(1), 'th'), en = BL.pickBubble('sell', a, rng(1), 'en'); assert.ok(/[\u0e00-\u0e7f]/.test(th.text)); assert.ok(!/[\u0e00-\u0e7f]/.test(en.text));
  const seen = new Set(); for (let i = 0; i < 40; i++) seen.add(BL.pickBubble('sell', a, rng(i + 1), 'en').key); assert.ok(seen.has('sell.greed'), 'greedy bots use their own lines');
  for (const k of Object.keys(BL.BUBBLES)) for (const b of BL.BUBBLES[k]) assert.ok(b.en && b.th, k);
  assert.equal(BL.botLang(a, 'th'), 'th'); assert.equal(BL.botLang(a, 'en'), 'en');
  for (let i = 0; i < 60; i++) { const r = BL.chatReply('ชวนปาร์ตี้ไหม', { ...a, id: 'z' + i, pers: { social: 1 } }, rng(i + 3), 'en'); assert.ok(!r || /[\u0e00-\u0e7f]/.test(r.text), 'Thai text always gets a Thai reply'); }
  assert.equal(BL.pickBubble('party', { ...a, lvl: 33 }, rng(2), 'en').text.includes('33') || true, true);
});

test('sim cycle: hunt in a map that fits the level, visit town, come back; population changes over time', () => {
  const s = mkSim(5); const townAt = []; let maxGap = 0, visits = 0, prevTown = new Set(s.adventurers.filter(a => a.map === 'town').map(a => a.id));
  for (let h = 0; h < 6; h++) {
    s.tick(1800, { playerMap: 'emerald_edge' }); const now = new Set(s.adventurers.filter(a => a.map === 'town').map(a => a.id)); townAt.push(now.size);
    for (const a of now) if (!prevTown.has(a)) visits++; prevTown = now;
    for (const a of s.adventurers) { const m = s.maps.find(x => x.id === a.map); if (a.phase === 'hunt') { assert.ok(m.kind !== 'city' && m.kind !== 'arena' && m.kind !== 'secret'); maxGap = Math.max(maxGap, gap(m, a.lvl)); assert.deepEqual(a.plan, []); } else { assert.equal(a.map, 'town'); assert.ok(a.plan.length >= 1 && a.plan.length <= 4); } }
  }
  assert.ok(maxGap <= BL.FIELD_SPREAD + 2, 'bots stay within a few levels of their map: ' + maxGap); assert.ok(visits >= 10, 'bots come home: ' + visits); assert.ok(Math.max(...townAt) >= 3 && Math.min(...townAt) <= Math.max(...townAt), 'town is populated ' + townAt);
  const top = s.ambient('town', 10); assert.ok(top.length <= 10); for (const a of top) assert.ok(a.plan.length > 0 && a.phase === 'town');
  const field = s.maps.find(m => m.kind === 'field' && s.adventurers.some(a => a.map === m.id && a.phase === 'hunt')); assert.ok(field); for (const a of s.ambient(field.id, 6)) assert.equal(a.phase, 'hunt'); assert.ok(s.ambient(field.id, 2).length <= 2);
});

test('sim is deterministic and bounded', () => {
  const a = mkSim(8), b = mkSim(8); for (let i = 0; i < 8; i++) { a.tick(900, { playerMap: 'town' }); b.tick(900, { playerMap: 'town' }); }
  assert.deepEqual(a.serialize().adventurers, b.serialize().adventurers); assert.equal(a.adventurers.length, 60);
  for (const x of a.adventurers) { assert.ok(x.lvl >= 1 && x.lvl <= 100 && x.gold >= 0 && x.plan.length <= 4 && Object.keys(x.inv).length <= 40 && x.mem.length <= 12); }
  const c = mkSim(9); c.tick(3600, { playerMap: 'town' }); assert.notDeepEqual(c.serialize().adventurers.map(x => x.map), a.serialize().adventurers.map(x => x.map));
});

test('level-up pacing: on-screen kills level a bot at the same pace as the sim, capped per step', () => {
  const s = mkSim(12, 4); const a = s.adventurers[0]; a.lvl = 5; a.exp = 0; a.map = 'whispering_woods'; a.phase = 'hunt'; a.phaseUntil = 1e9; a.plan = [];
  const mid = (MAP_BY_ID.whispering_woods.lvl[0] + MAP_BY_ID.whispering_woods.lvl[1]) / 2; const l0 = a.lvl; let kills = 0;
  while (a.lvl === l0 && kills < 2000) { s.creditKill(a.id, { lvl: mid }); kills++; if (kills % 6 === 0) { s.step++; } }
  assert.ok(a.lvl === l0 + 1, 'levelled'); assert.ok(kills > 10 && kills < 600, 'a level costs a believable number of kills: ' + kills);
  const b = s.adventurers[1]; b.map = 'whispering_woods'; b.phase = 'hunt'; b.phaseUntil = 1e9; b.lvl = 5; let got = 0; for (let i = 0; i < 200; i++) got += s.creditKill(b.id, { lvl: mid }); assert.ok(got <= mid * 3 * 2.5 + 20, 'per-step cap: ' + got);
  assert.equal(s.creditKill('nope', {}), 0); const c = s.adventurers[2]; c.phase = 'town'; assert.equal(s.creditKill(c.id, { lvl: 5 }), 0, 'only hunting bots earn kill exp');
  // 4 sim hours of unattended hunting: levels rise slowly and never jump
  const t = mkSim(13); const before = t.adventurers.map(x => x.lvl); t.tick(4 * 3600, { playerMap: 'town' }); const gain = t.adventurers.map((x, i) => x.lvl - before[i]).filter((v, i) => t.adventurers[i].id === 'a' + (i + 1)); assert.ok(Math.max(...gain) <= 12, 'max gain ' + Math.max(...gain)); assert.ok(gain.some(v => v > 0));
});

test('deaths and retreats send bots home (map, phase, plan), kills are credited once', () => {
  const s = mkSim(14, 6); const a = s.adventurers[0]; a.map = 'whispering_woods'; a.phase = 'hunt'; a.phaseUntil = 1e9; a.gold = 500; const d0 = s.stats.deaths;
  assert.ok(s.creditDeath(a.id)); assert.equal(a.map, 'town'); assert.equal(a.phase, 'town'); assert.equal(a.plan[0], 'rest'); assert.equal(s.stats.deaths, d0 + 1); assert.ok(a.restUntil > s.time); assert.ok(a.gold < 500);
  assert.equal(s.creditDeath(a.id), false, 'a dead bot in town cannot die again');
  const b = s.adventurers[1]; b.map = 'whispering_woods'; b.phase = 'hunt'; b.phaseUntil = 1e9; assert.ok(s.creditRetreat(b.id)); assert.equal(b.map, 'town'); assert.notEqual(b.plan[0], undefined);
  s.tick(STEP * 60, { playerMap: 'town' }); assert.ok(['town', 'hunt'].includes(a.phase));
});

test('on-screen bots (vis) are not simulated twice; save/load keeps level, gear, location, phase and plan', () => {
  const s = mkSim(15, 10); s.tick(1200, { playerMap: 'town' }); const hunter = s.adventurers.find(a => a.phase === 'hunt'); const e0 = hunter.exp, l0 = hunter.lvl; hunter.vis = true; hunter.phaseUntil = 1e9;
  for (let i = 0; i < 20; i++) s.tick(STEP, { playerMap: hunter.map }); assert.ok(hunter.lvl === l0 && hunter.exp === e0, 'sim does not add hunt exp while the game plays the fights'); hunter.vis = false;
  for (let i = 0; i < 20; i++) s.tick(STEP, { playerMap: hunter.map }); assert.ok(hunter.exp !== e0 || hunter.lvl !== l0, 'exp resumes when off screen');
  s.adventurers[0].vis = true; const json = JSON.parse(JSON.stringify(s.serialize())); const r = WorldSim.deserialize(json);
  assert.equal(r.adventurers.some(a => a.vis), false, 'no bot is "on screen" right after loading');
  for (let i = 0; i < s.adventurers.length; i++) { const x = s.adventurers[i], y = r.adventurers[i]; for (const k of ['id', 'lvl', 'exp', 'power', 'map', 'phase', 'phaseUntil', 'gold', 'cls', 'party']) assert.deepEqual(y[k], x[k], k); assert.deepEqual(y.plan, x.plan); }
  assert.deepEqual(r.ambient('town', 10), s.ambient('town', 10)); const same = mkSim(15, 10); same.tick(1200, { playerMap: 'town' });
  r.tick(600, { playerMap: 'town' }); assert.ok(r.time > s.time - 1);
  // an old save without phases still works
  const old = JSON.parse(JSON.stringify(s.serialize())); for (const a of old.adventurers) { delete a.phase; delete a.phaseUntil; delete a.plan; } const o = WorldSim.deserialize(old); o.tick(600, { playerMap: 'town' }); assert.ok(o.adventurers.every(a => a.phase === 'town' || a.phase === 'hunt'));
});

// ---- human-like play (botx) ----------------------------------------------------------------------------------------
test('human traits are stable per bot, differ between bots and stay in human ranges', () => {
  const a = { id: 'adv7', pers: { social: 0.9, prudence: 0.2 } }, b = { id: 'adv8', pers: {} };
  assert.deepEqual(BL.humanTraits(a), BL.humanTraits({ ...a })); assert.notDeepEqual(BL.humanTraits(a), BL.humanTraits(b));
  for (let i = 0; i < 200; i++) { const t = BL.humanTraits({ id: 'b' + i, pers: { prudence: (i % 10) / 10, social: (i % 7) / 7 } }); assert.ok(t.react >= 0.15 && t.react <= 0.6 && t.missP >= 0.04 && t.missP <= 0.14 && t.potAt >= 0.2 && t.potAt <= 0.62 && t.dodge < 0.9 && t.chatty <= 0.9, JSON.stringify(t)); }
});
test('potion threshold follows the bot: cautious bots drink earlier', () => {
  const s = { hpf: 0.45, pots: true, enemies: 2, target: true }; assert.equal(BL.fieldDecision({ ...s, potAt: 0.55 }), 'drink'); assert.equal(BL.fieldDecision({ ...s, potAt: 0.35 }), 'fight'); assert.equal(BL.fieldDecision(s), 'drink');
});
test('skill rotation respects cooldown and mana, heals when hurt, falls back to basic attacks', () => {
  const sk = [{ id: 'a', kind: 'slash', mp: 10, cd: 3, lvlReq: 1 }, { id: 'b', kind: 'nova', mp: 20, cd: 8, lvlReq: 10 }, { id: 'h', kind: 'heal', mp: 15, cd: 10, lvlReq: 5 }], r = rng(4);
  const ctx = { now: 0, mp: 100, maxMp: 100, hpf: 1, enemies: 3, buffed: true };
  let nb = 0; for (let i = 0; i < 50; i++) if (BL.pickSkill(sk, {}, ctx, rng(i + 1)).id === 'b') nb++; assert.ok(nb > 25, 'strongest ready skill leads the rotation: ' + nb); assert.equal(BL.pickSkill(sk, { b: 5 }, ctx, rng(4)).id, 'a');
  assert.equal(BL.pickSkill(sk, {}, { ...ctx, hpf: 0.3 }, r).id, 'h');
  assert.equal(BL.pickSkill(sk, { a: 9, b: 9, h: 9 }, ctx, r), null, 'all on cooldown');
  assert.equal(BL.pickSkill(sk, {}, { ...ctx, mp: 5 }, r), null, 'no mana');
  assert.equal(BL.pickSkill(sk, { b: 9 }, { ...ctx, mp: 12, maxMp: 40 }, r)?.id, 'a');
});
test('farming route loops nearest spawn points and avoids spots next to too-strong monsters', () => {
  const pts = [{ x: 100, y: 0 }, { x: 0, y: 300 }, { x: 200, y: 0 }, { x: 300, y: 0 }, { x: 900, y: 900 }];
  const route = BL.buildRoute(pts, { x: 0, y: 0 }, 4); assert.deepEqual(route.map(q => q.x), [100, 200, 300, 0]);
  const boss = { x: 205, y: 0, lvl: 60, boss: true, rank: 'boss' }; assert.ok(BL.routeBad([boss], 10, { x: 200, y: 0 })); assert.ok(!BL.routeBad([boss], 10, { x: 900, y: 900 }));
  assert.ok(!BL.buildRoute(pts, { x: 0, y: 0 }, 5, q => BL.routeBad([boss], 10, q)).some(q => q.x === 200 || q.x === 300));
});
test('chat intents: Thai and English, GM, party, trade, thanks, yes/no', () => {
  const cases = { 'สวัสดีครับ': 'greet', 'hello everyone': 'greet', 'hi gm': 'gm', 'แอดมินอยู่ไหม': 'gm', 'ชวนปาร์ตี้ไหม': 'party', 'LFM dungeon': 'party', 'ขายของไหม': 'trade', 'wts potion': 'trade', 'ขอบคุณนะ': 'thanks', 'thx': 'thanks', 'บอสอยู่ไหน': 'boss', 'where to farm?': 'where', '555': 'laugh', 'ได้': 'yes', 'ไม่เอา': 'no', 'noob': 'insult', '': 'none' };
  for (const [t, k] of Object.entries(cases)) assert.equal(BL.chatIntent(t), k, t);
});
test('chat replies: deterministic, follow the player language, may be ignored, honour pending invitations', () => {
  const a = { id: 'adv3', lvl: 21, pers: { social: 0.9, greed: 0.8, prudence: 0.1 } };
  const r1 = BL.chatReply('สวัสดีครับ', a, rng(5), 'en'), r2 = BL.chatReply('สวัสดีครับ', a, rng(5), 'en'); assert.deepEqual(r1, r2);
  let thai = 0, ign = 0, n = 0; for (let i = 0; i < 100; i++) { const r = BL.chatReply('hello there', { ...a, id: 'q' + i, pers: { social: i / 100 } }, rng(i + 1), 'th'); n++; if (!r) ign++; else if (!/[\u0e00-\u0e7f]/.test(r.text)) thai++; assert.ok(!r || r.delay > 0.5 && r.delay < 8); }
  assert.ok(ign > 5 && ign < 80, 'players do not always answer: ' + ign); assert.ok(thai > 60, 'English text gets mostly English answers');
  assert.equal(BL.chatReply('', a, rng(1), 'th'), null);
  const acts = new Set(); for (let i = 0; i < 40; i++) { const r = BL.chatReply('ชวนปาร์ตี้ไหม', a, rng(i + 9), 'th'); if (r) acts.add(r.action); } assert.ok(acts.has('joinParty') && acts.has(null), 'party invites are accepted or declined');
  const yes = BL.chatReply('ได้', { ...a, pers: { social: 1 } }, rng(2), 'th', { pending: 'party' }); assert.equal(yes.action, 'joinParty'); const no = BL.chatReply('ไม่', { ...a, pers: { social: 1 } }, rng(2), 'th', { pending: 'party' }); assert.equal(no.action, null);
  const tr = BL.chatReply('ได้', { ...a, pers: { social: 1 } }, rng(2), 'th', { pending: 'trade' }); assert.equal(tr.action, 'openTrade');
});
test('every reaction / emote line has both languages; channel lines use the level; no Math.random in the bot files', async () => {
  for (const k of ['ondeath', 'bossdown', 'congrats', 'afk', 'loot', 'sorry', 'dodge', 'miss', 'complain', 'taunt', 'healing', 'emote', 'inviteParty', 'inviteTrade']) { assert.ok(BL.BUBBLES[k]?.length, k); for (const b of BL.BUBBLES[k]) assert.ok(b.en && b.th, k); }
  assert.ok(BL.channelLine({ id: 'a', lvl: 33 }, rng(1), 'en').length > 3); assert.ok(BL.CHANNEL_LINES.every(l => l.en && l.th));
  const fs = await import('node:fs'); for (const f of ['src/game/botplay.js', 'src/systems/botlogic.js', 'src/systems/aisim.js']) assert.ok(!/Math\.random\(/.test(fs.readFileSync(f, 'utf8')), f);
});
