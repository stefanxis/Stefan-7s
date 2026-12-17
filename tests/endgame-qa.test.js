// QA share B (endgame): ending/credits data, sin epilogues, achievement metric derivation and the metric event.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ENDING_SINS, endingPages, endingTitle, recordEnding, endingsSeen, endingStats, CREDITS, SIN_ENDINGS } from '../src/systems/ending.js';
import { deriveMetrics } from '../src/systems/achmetrics.js';
import { QuestState } from '../src/systems/quests.js';
import { ACHIEVEMENTS } from '../src/data/quests.js';
import { ITEM_SETS, ITEM_BY_ID } from '../src/data/items.js';

test('every sin has a bilingual ending; hidden variant adds a page', () => {
  assert.equal(ENDING_SINS.length, 7);
  for (const s of ENDING_SINS) { const pg = endingPages(s), hp = endingPages(s, { hidden: true }); assert.equal(hp.length, pg.length + 1); assert.ok(SIN_ENDINGS[s].title.en && SIN_ENDINGS[s].title.th && pg.every(x => x.h.en && x.h.th && x.p.en.length > 40 && x.p.th.length > 20), s); assert.ok(endingTitle(s, { hidden: true }).en.includes('True')); }
  assert.equal(new Set(ENDING_SINS.map(s => SIN_ENDINGS[s].p.en)).size, 7);
  assert.ok(CREDITS.length >= 5);
});
test('recordEnding is per sin, idempotent, and upgrades to the hidden variant', () => {
  const f = {}; assert.equal(recordEnding(f, 'wrath', { lvl: 100 }), true); assert.equal(recordEnding(f, 'wrath', {}), false); assert.equal(recordEnding(f, 'wrath', { hidden: true }), true); assert.equal(f.endings.wrath.hidden, true);
  assert.equal(recordEnding(f, 'bogus'), false); recordEnding(f, 'sloth'); assert.equal(endingsSeen(f), 2);
  assert.equal(endingStats({ lvl: 100, paragon: { lvl: 3 }, playtime: 3700 }, f).length, 6);
});
test('metric events feed absolute counters and unlock the ending achievements', () => {
  const q = new QuestState({ achievements: ACHIEVEMENTS }); assert.ok(ACHIEVEMENTS.find(a => a.id === 'story_ending') && ACHIEVEMENTS.find(a => a.id === 'story_ending_true'));
  q.event({ type: 'metric', key: 'sin_level', value: 12, mode: 'set' }); q.event({ type: 'metric', key: 'sin_level', value: 5, mode: 'set' }); assert.equal(q.counters.sin_level, 12);
  q.event({ type: 'metric', key: 'BAD KEY', value: 1 }); q.event({ type: 'metric', key: 'x', value: NaN }); assert.equal(q.counters['BAD KEY'], undefined); assert.equal(q.counters.x, undefined);
  const r = q.event({ type: 'metric', key: 'ending', value: 1 }); assert.ok(r.achievements.includes('story_ending')); assert.ok(q.achievements.sin_level_10);
});
test('deriveMetrics: crit/gold/sin/codex/cards/enhance/sockets/divine/sets', () => {
  const D = { ITEM_BY_ID, ITEM_SETS }; const set = ITEM_SETS[0]; const eq = {}; set.pieces.forEach((id, i) => { eq['s' + i] = { id }; });
  const c = { sinLvl: 20, codex: { 'm:a': 1, 'm:b': 1, 'i:card_x': 1, 'i:w': 1 }, equip: { slots: eq }, inv: { slots: [{ id: 'w_sword_0_3', enh: 7, sockets: [{}, null, {}], rarity: 6 }] } };
  const f = { critCount: 5, goldEarned: 9, cookCount: 2 }; const m = deriveMetrics(c, f, D, { deaths: 3 });
  assert.deepEqual([m.crit, m.gold_earned, m.sin_level, m.codex_monsters, m.cards, m.enhance_max, m.socket, m.divine_item, m.sets_completed, m.death, m.cook], [5, 9, 20, 2, 1, 7, 2, 1, 1, 3, 2]);
  c.equip.slots = {}; assert.equal(deriveMetrics(c, { setsDone: m._setsDone }, D).sets_completed, 1, 'completed sets are remembered');
});
test('every achievement metric is emitted somewhere (no unreachable achievements)', () => {
  const emitted = new Set(['kill', 'level', 'boss_killed', 'bosses_killed', 'maps_visited', 'craft', 'items_collected', 'crit', 'gold_earned', 'sin_level', 'codex_monsters', 'cards', 'enhance_max', 'cook', 'socket', 'sets_completed', 'pvp_win', 'guild_war_win', 'sin_transform', 'death', 'pacifist_map', 'mythic_kill', 'doppel_kill', 'divine_item', 'ending', 'ending_true', 'boss_flawless', 'boss_speedkill']);
  const missing = ACHIEVEMENTS.map(a => a.metric.replace(/:.*/, '')).filter(k => !emitted.has(k) && !['boss_kill', 'visit_biome', 'visit_map'].includes(k));
  assert.deepEqual([...new Set(missing)], []);
});
