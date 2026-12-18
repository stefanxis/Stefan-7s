// Auto Build: scoring, role classification, hotbar arrangement, SP spending, presets, determinism, respec rules.
import test from 'node:test'; import assert from 'node:assert/strict';
import { loadGameData } from '../src/systems/data.js';
import * as AS from '../src/systems/autoskill.js';
const D = await loadGameData();
const ctxFor = (cls, lvl, o = {}) => { const cd = D.CLASS_DEFS[cls], learned = {}; for (const s of cd.startSkills) learned[s] = 1;
  return { cls, sin: 'greed', lvl, skillPoints: Math.max(0, lvl - 1), gold: 20000, weaponType: cd.startWeapon?.includes('staff') ? 'staff' : 'sword', ranged: ['mage', 'archer', 'necromancer'].includes(cls), skills: D.CLASS_SKILLS[cls], sinSkills: D.SIN_SKILLS.greed, learned, sinLearned: {}, hotbar: cd.startSkills.slice(0, 4).map(id => ({ t: 'skill', id })), startSkills: cd.startSkills, mastery: {}, unlocked: sk => !sk.unlock, upgradeCost: lv => Math.ceil(25 * lv ** 1.8), respecCost: 50 * lvl, ...o }; };
const CLASSES = ['swordsman', 'archer', 'mage', 'assassin', 'paladin', 'necromancer'];

test('roleOf classifies every class skill into a known role', () => {
  const roles = new Set(['mobility', 'single', 'aoe', 'ultimate', 'buff', 'shield', 'heal', 'summon', 'utility', 'passive']);
  for (const cls of CLASSES) for (const sk of D.CLASS_SKILLS[cls]) assert.ok(roles.has(AS.roleOf(sk)), sk.id);
  assert.equal(AS.roleOf({ kind: 'dash', type: 'movement' }), 'mobility'); assert.equal(AS.roleOf({ kind: 'heal', type: 'active' }), 'heal'); assert.equal(AS.roleOf({ kind: 'nova', type: 'active', params: {} }), 'aoe'); assert.equal(AS.roleOf({ kind: 'projectile', type: 'ultimate' }), 'ultimate'); assert.equal(AS.roleOf({ kind: 'passive', type: 'passive' }), 'passive');
});
test('scoreSkill: damage per time+mana, aoe focus raises aoe, level raises score, finite for all skills', () => {
  const c = ctxFor('mage', 40); const fast = { kind: 'projectile', type: 'active', mp: 5, cd: 1, params: { dmg: 1 } }, slow = { kind: 'projectile', type: 'active', mp: 5, cd: 8, params: { dmg: 1 } };
  assert.ok(AS.scoreSkill(fast, 1, c) > AS.scoreSkill(slow, 1, c)); const cheap = { ...fast, mp: 2 }, dear = { ...fast, mp: 60 }; assert.ok(AS.scoreSkill(cheap, 1, c) > AS.scoreSkill(dear, 1, c));
  assert.ok(AS.scoreSkill(fast, 5, c) > AS.scoreSkill(fast, 1, c)); const nova = { kind: 'nova', type: 'active', mp: 10, cd: 3, params: { dmg: 1, radius: 3 } };
  assert.ok(AS.scoreSkill(nova, 1, c, 'aoe') > AS.scoreSkill(nova, 1, c, 'single')); const melee = { kind: 'slash', type: 'active', mp: 5, cd: 2, params: { dmg: 1, range: 2 } };
  assert.ok(AS.scoreSkill(melee, 1, { ...c, ranged: false }) > AS.scoreSkill(melee, 1, { ...c, ranged: true }));
  assert.ok(AS.scoreSkill({ ...fast, params: { dmg: 1, element: 'fire' } }, 1, { ...c, weaponElement: 'fire' }) > AS.scoreSkill({ ...fast, params: { dmg: 1, element: 'ice' } }, 1, { ...c, weaponElement: 'fire' }));
  assert.ok(AS.scoreSkill({ ...fast, id: 'z' }, 1, { ...c, mastery: { skill: { z: { xp: 500 } } } }) > AS.scoreSkill({ ...fast, id: 'z' }, 1, c), 'mastery counts');
  for (const cls of CLASSES) for (const sk of D.CLASS_SKILLS[cls]) { const v = AS.scoreSkill(sk, 3, ctxFor(cls, 50)); assert.ok(Number.isFinite(v) && v >= 0, sk.id); }
});
test('planBuild is deterministic and JSON-safe', () => { for (const cls of CLASSES) for (const f of AS.FOCUSES) { const a = AS.planBuild(ctxFor(cls, 30), { focus: f }), b = AS.planBuild(ctxFor(cls, 30), { focus: f }); assert.equal(JSON.stringify(a), JSON.stringify(b)); assert.doesNotThrow(() => JSON.parse(JSON.stringify(a))); } });
test('plan: 10 slots, no duplicates, only learned skills, SP and gold never overspent', () => {
  for (const cls of CLASSES) for (const lvl of [1, 5, 15, 30, 60, 100]) for (const f of AS.FOCUSES) {
    const c = ctxFor(cls, lvl), p = AS.planBuild(c, { focus: f }); assert.equal(p.hotbar.length, 10);
    const ids = p.hotbar.filter(e => e && e.t === 'skill').map(e => e.id); assert.equal(new Set(ids).size, ids.length, `dup ${cls} ${lvl}`);
    const known = new Set([...Object.keys(c.learned), ...p.learn.map(l => l.id)]); for (const id of ids) assert.ok(known.has(id), `${cls} ${lvl}: ${id} not learned`);
    assert.ok(p.learn.length + p.upgrade.length <= c.skillPoints, 'sp'); assert.ok(p.spAfter >= 0 && p.spBefore - p.spSpent === p.spAfter, 'sp math'); assert.ok(p.goldCost <= c.gold, 'gold');
    for (const l of p.learn) { const sk = D.SKILL_BY_ID[l.id]; assert.ok(sk.lvlReq <= lvl, 'level req'); assert.notEqual(sk.status, 'planned'); for (const r of sk.tree.requires || []) assert.ok(known.has(r), 'prereq ' + r); }
    for (const u of p.upgrade) assert.ok(u.to <= AS.MAX_SKILL_LV);
  }
});
test('hotbar order: mobility first, main attack second, ultimate last (level 60)', () => {
  for (const cls of CLASSES) { const c = ctxFor(cls, 60), p = AS.planBuild(c, { focus: 'balanced' }); const roles = p.hotbar.map(e => e && e.t === 'skill' ? AS.roleOf(D.SKILL_BY_ID[e.id]) : null);
    assert.equal(roles[0], 'mobility', cls); assert.ok(['single', 'aoe'].includes(roles[1]), cls + roles[1]); assert.equal(roles[9], 'ultimate', cls); const hasSurv = D.CLASS_SKILLS[cls].some(k => ['heal', 'shield'].includes(k.kind) && k.lvlReq <= 60); if (hasSurv) assert.ok(roles.includes('heal') || roles.includes('shield'), cls); assert.ok(roles.includes('buff'), cls); }
});
test('focus changes the arrangement; presets differ (farm = AoE heavy, boss = single heavy)', () => {
  const c = ctxFor('mage', 50), a = AS.planBuild(c, { focus: 'aoe' }), s = AS.planBuild(c, { focus: 'single' }); assert.notEqual(JSON.stringify(a.hotbar), JSON.stringify(s.hotbar));
  const count = (hb, role) => hb.filter(e => e && e.t === 'skill' && AS.roleOf(D.SKILL_BY_ID[e.id]) === role).length;
  const p = AS.planBuild(c, { focus: 'balanced' }); assert.ok(count(p.presets.farming, 'aoe') >= count(p.presets.boss, 'aoe')); assert.ok(count(p.presets.boss, 'single') >= count(p.presets.farming, 'single'));
  for (const k of AS.PRESET_KINDS) assert.equal(p.presets[k].length, 10);
});
test('items on the hotbar (potions) are kept; empty plan on an already arranged character is a no-op', () => {
  const c = ctxFor('mage', 30); c.hotbar = [null, null, null, null, null, null, null, null, { t: 'item', id: 'pot_hp_1', uid: 'u1' }, null]; const p = AS.planBuild(c, {}); assert.ok(p.hotbar.some(e => e && e.t === 'item' && e.id === 'pot_hp_1'));
  const c2 = ctxFor('swordsman', 20, { skillPoints: 0 }); const p1 = AS.planBuild(c2, {}); const c3 = { ...c2, hotbar: p1.hotbar }; const p2 = AS.planBuild(c3, {}); assert.equal(AS.planIsNoop(p2), true); assert.equal(JSON.stringify(p2.hotbar), JSON.stringify(p1.hotbar));
});
test('never wastes points: no SP -> no learns; reserve for upcoming skills; boss-locked skills skipped', () => {
  const p = AS.planBuild(ctxFor('mage', 30, { skillPoints: 0 }), {}); assert.equal(p.learn.length + p.upgrade.length, 0);
  const c = ctxFor('mage', 11, { skillPoints: 4 }); const r = AS.planBuild(c, {}); assert.ok(r.spAfter >= 0); const noRes = AS.planBuild(c, { keepReserve: false }); assert.ok(noRes.spAfter <= r.spAfter);
  const locked = ctxFor('mage', 60, { unlocked: sk => !sk.unlock && sk.id !== 'mage_a10' }); const pl = AS.planBuild(locked, {}); assert.ok(!pl.learn.some(l => l.id === 'mage_a10') && !pl.hotbar.some(e => e && e.id === 'mage_a10'));
  const g0 = AS.planBuild(ctxFor('mage', 60, { gold: 0 }), {}); assert.equal(g0.upgrade.length, 0, 'upgrades need gold');
});
test('respec only when asked, costs gold, refunds points', () => {
  const c = ctxFor('mage', 40); c.learned.mage_a04 = 6; c.learned.mage_a07 = 4; c.skillPoints = 0;
  const no = AS.planBuild(c, {}); assert.equal(no.respecCost, 0); assert.equal(no.respec, false);
  const yes = AS.planBuild(c, { respec: true }); assert.equal(yes.respec, true); assert.equal(yes.respecCost, 50 * 40); assert.equal(yes.refunded, 10); assert.ok(yes.goldCost >= 2000);
  const poor = AS.planBuild({ ...c, gold: 100 }, { respec: true }); assert.equal(poor.respec, false); assert.equal(poor.respecCost, 0);
});
test('skillSetKey changes with the set of learned skills, not levels', () => { assert.equal(AS.skillSetKey({ a: 1, b: 2 }), AS.skillSetKey({ b: 5, a: 3 })); assert.notEqual(AS.skillSetKey({ a: 1 }), AS.skillSetKey({ a: 1, b: 1 })); assert.notEqual(AS.skillSignature({ a: 1 }), AS.skillSignature({ a: 2 })); });
test('planDiff reports changed slots', () => { const c = ctxFor('archer', 30), p = AS.planBuild(c, {}); const rows = AS.planDiff(p); assert.equal(rows.length, 10); assert.ok(rows.some(r => r.changed)); for (const r of rows) assert.equal(r.changed, (p.before[r.slot] || null) !== (p.after[r.slot] || null)); });
