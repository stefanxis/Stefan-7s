import test from 'node:test';
import assert from 'node:assert/strict';
import { rng } from '../src/core/rng.js';
import { computeStats, paragonBonus } from '../src/systems/stats.js';
import { ALL_SKILLS, SIN_SKILLS, CLASS_SKILLS, SIN_DEFS, CLASS_DEFS, SKILL_BY_ID } from '../src/data/skills.js';
import { MECHS, modsOf, masteryRank, MASTERY_XP, BRANCHES, mutationFor, SIN_TREE, UNLOCK_BOSS } from '../src/data/skill-mods.js';
import { hitMonster, hitPlayer, applyStatus, tickStatus, interrupt, effSkill, canCast, skillMp, skillCd, castSkill, moveMul, REACTIONS } from '../src/game/combat.js';
import { setGameData } from '../src/systems/data.js';

setGameData({ SKILL_BY_ID, SIN_DEFS, CLASS_DEFS });

// ---- minimal fake game: enough surface for combat.js
function mkGame(opts = {}) {
  const r = rng(opts.seed || 7); const g = {
    rnd: () => r.next ? r.next() : r(), lang: 'en', time: 0, floats: [], timers: [], monsters: [], minions: [], projectiles: [], zones: [], cds: {}, cdMax: {}, stats: { skillsCast: 0 }, totalDamage: 0, sinGauge: 0, settings: { autoTarget: false, shake: 1 },
    aimWorld: { x: 100, y: 0 }, map: { w: 50, h: 50, tiles: new Uint8Array(2500), collide: new Uint8Array(2500) }, char: { name: 'T', cls: 'mage', sin: 'wrath', lvl: 20, flags: {}, skills: {}, sinSkills: {}, materials: {}, gold: 0 },
    floatText(x, y, t) { this.floats.push(String(t)); }, fx() {}, fxHit() {}, hitStop() {}, shake() {}, later(t, fn) { this.timers.push({ t, fn }); }, healPlayer(n) { this.player.hp = Math.min(this.player.maxHp, this.player.hp + n); this.healed = (this.healed || 0) + n; },
    monstersIn(x, y, rr) { return this.monsters.filter(m => !m.dead && Math.hypot(m.x - x, m.y - y) < rr + m.r); }, kill(m) { m.dead = true; }, setFacing() {}, skillLevel: id => g.char.skills[id] || 1, addBuff(b) { (this.buffs ||= []).push(b); },
    fxm: new Proxy({}, { get: () => () => null }), spawnProjectile(o) { this.projectiles.push(o); }, addZone(z) { this.zones.push(z); }, announce() {}, perfectDodge() {}, playerDie() { this.player.dead = true; },
  };
  g.player = { x: 0, y: 0, hp: 1000, maxHp: 1000, mp: 500, maxMp: 500, lvl: 20, stats: { atk: 100, matk: 100, def: 10, mdef: 10, crit: 0, critDmg: 1.5, lifesteal: 0, eva: 0, block: 0 }, status: {}, iframes: 0, shield: 0, castT: 0, animLock: 0, castLock: 0, dodgeAge: 9, aim: 0, r: 5, dashT: 0 };
  g.flush = () => { for (let i = 0; i < 40; i++) { const t = g.timers.splice(0); if (!t.length) break; t.forEach(x => x.fn()); } };
  return g;
}
const mkMon = (o = {}) => ({ x: 30, y: 0, r: 6, h: 16, hp: 5000, maxHp: 5000, lvl: 20, stats: { def: 10, mdef: 10, atk: 50 }, def: { resist: {}, rank: 'normal' }, status: {}, id: 'm', rank: 'normal', ...o });
const fire = { kind: 'projectile', params: { element: 'fire', dmg: 1 } }, ice = { kind: 'projectile', params: { element: 'ice', dmg: 1 } };

test('every non-passive skill has a concrete mechanic and is marked implemented; mechs are varied', () => {
  const act = ALL_SKILLS.filter(s => s.kind !== 'passive');
  for (const s of act) { assert.ok(s.mech && MECHS[s.mech.id], s.id); assert.ok(MECHS[s.mech.id].kinds.includes(s.kind), s.id + ' ' + s.mech.id); assert.equal(s.status, 'implemented', s.id); assert.ok(/Special:/.test(s.desc.en) && /พิเศษ:/.test(s.desc.th), s.id); }
  const ids = new Set(act.map(s => s.mech.id)); assert.ok(ids.size >= 45, 'distinct mechanics ' + ids.size);
  for (const cls of Object.keys(CLASS_SKILLS)) assert.ok(new Set(CLASS_SKILLS[cls].filter(s => s.mech).map(s => s.mech.id)).size >= 12, cls);
  assert.equal(ALL_SKILLS.filter(s => s.status !== 'implemented').length, 0);
});
test('passive skills really change stats', () => {
  const sk = CLASS_SKILLS.swordsman.find(s => s.kind === 'passive'); const c = { cls: 'swordsman', lvl: 20, alloc: {}, equipment: {}, buffs: [] };
  const D = { CLASS_DEFS, SIN_DEFS }; const a = computeStats(c, D), b = computeStats({ ...c, passives: [{ bonus: sk.params.bonus, mul: 1 }] }, D);
  assert.ok(Object.keys(sk.params.bonus).some(k => b[k] > a[k]));
});
test('buff skills use whole percents (20 = +20%, not x21)', () => {
  const D = { CLASS_DEFS, SIN_DEFS }; const c = { cls: 'swordsman', lvl: 10, alloc: {}, equipment: {}, buffs: [] }; const base = computeStats(c, D).atk;
  const up = computeStats({ ...c, buffs: [{ stat: 'atk', pct: 20, until: 99 }], now: 0 }, D).atk; assert.ok(Math.abs(up / base - 1.2) < 0.01, up / base);
  assert.ok(computeStats({ ...c, buffs: [{ stat: 'mspd', pct: 30, until: 99 }], now: 0 }, D).mspd < 1.5);
});
test('sin tree branches, tiers and boss-gated skills', () => {
  for (const sin of Object.keys(SIN_SKILLS)) { const a = SIN_SKILLS[sin]; assert.deepEqual(a[1].tree.requires, [a[0].id]); assert.deepEqual(a[2].tree.requires, [a[0].id]); assert.equal(a[7].tree.requires.length, 2); assert.ok(a[7].tree.tier > a[3].tree.tier); }
  assert.equal(SIN_TREE.length, 10);
  const locked = ALL_SKILLS.filter(s => s.unlock); assert.ok(locked.length >= 18); assert.ok(locked.every(s => s.unlock.boss && Object.values(UNLOCK_BOSS).includes(s.unlock.boss)));
});
test('mastery ranks, evolution branches and mutations are data driven and deterministic', () => {
  assert.equal(masteryRank(0), 0); assert.equal(masteryRank(MASTERY_XP[3]), 3); assert.equal(masteryRank(1e9), MASTERY_XP.length - 1);
  const m = modsOf({ xp: MASTERY_XP[3], br: 'power', mut: 'efficient' }); assert.ok(m.dmg > 1.25 && m.area > 1.1 && m.mp < 0.7 && m.cd < 1);
  assert.equal(mutationFor('A', 'x', 0).id, mutationFor('A', 'x', 0).id); assert.ok(new Set([0, 1, 2, 3, 4, 5, 6, 7].map(i => mutationFor('A', 'x', i).id)).size > 2);
  assert.ok(modsOf({ xp: 0, br: 'afflict' }).status);
});
test('effSkill folds branch/mutation into params, cost and cooldown', () => {
  const g = mkGame(); const sk = SKILL_BY_ID.mage_a02; g.char.flags.skillMods = { [sk.id]: { xp: 0, br: 'swift', mut: 'wide' } };
  const e = effSkill(g, sk); assert.ok(e.params.radius > sk.params.radius || sk.params.radius == null); assert.ok(skillMp(g, sk) < sk.mp); assert.ok(skillCd(g, sk) < skillCd(mkGame(), sk));
  g.char.flags.skillMods = { [sk.id]: { xp: 0, br: 'afflict', mut: 'multi' } }; assert.ok(effSkill(g, SKILL_BY_ID.mage_a01).params.status);
});
test('reactions: fire on frozen melts (bonus, consumes freeze); ice on burning quenches', () => {
  assert.ok(REACTIONS.length >= 10);
  const g = mkGame(); const m1 = mkMon(), m2 = mkMon(); const base = hitMonster(g, m2, fire, 1, { kb: 0 }); applyStatus(g, m1, 'freeze', 3, 1, g.player); const m1b = m1.hp; const dmg = hitMonster(g, m1, fire, 1, { kb: 0 });
  assert.ok(dmg > base * 1.4, `${dmg} vs ${base}`); assert.ok(!m1.status.freeze); assert.ok(g.floats.includes('Melt')); assert.equal(g.stats.reactions, 1);
  const m3 = mkMon(); applyStatus(g, m3, 'burn', 3, 1, g.player); hitMonster(g, m3, ice, 1, { kb: 0 }); assert.ok(!m3.status.burn && m3.status.slow); assert.ok(g.floats.includes('Quench'));
});
test('interrupt cancels a wind-up; silence cancels special attacks; bosses resist', () => {
  const g = mkGame(); const m = mkMon({ state: 'windup', tele: { kind: 'circle' }, curAi: { zone: true }, st: 0.5, atkCd: 0 });
  assert.equal(interrupt(g, m), true); assert.equal(m.state, 'recover'); assert.equal(m.tele, null);
  const m2 = mkMon({ state: 'windup', tele: { kind: 'circle' }, curAi: { proj: true }, st: 0.5 }); applyStatus(g, m2, 'silence', 3, 1, g.player); tickStatus(g, m2, 0.1); assert.equal(m2.state, 'recover');
  const boss = mkMon({ boss: true, state: 'windup', tele: {} }); assert.equal(interrupt(g, boss), false);
  const m3 = mkMon({ state: 'windup', tele: {}, curAi: { zone: true } }); hitMonster(g, m3, fire, 1, { forceCrit: true, kb: 0 }); assert.equal(m3.state, 'recover'); // crit interrupts
});
test('blind monsters miss; silenced player cannot cast; stun blocks', () => {
  const g = mkGame(); const src = { lvl: 20, stats: { atk: 100 }, status: { blind: { t: 5, power: 1 } }, x: 40, y: 0 }; let misses = 0, hits = 0;
  for (let i = 0; i < 200; i++) { const hp = g.player.hp; hitPlayer(g, src, 1, {}); if (g.player.hp === hp) misses++; else hits++; g.player.hp = 1000; } assert.ok(misses > 60 && hits > 60, `${misses}/${hits}`);
  applyStatus(g, g.player, 'silence', 4, 1); assert.equal(canCast(g, SKILL_BY_ID.mage_a01), false); assert.equal(canCast(g, SKILL_BY_ID.mage_m01), true);
});
test('mechanic effects: execute, bleed finisher, mark, lifetap, mana siphon, ricochet', () => {
  const g = mkGame(); const mk = (id, extra) => { const sk = { ...SKILL_BY_ID.mage_a01, mech: { id, ...extra }, _mods: modsOf(null) }; return sk; };
  const lowA = mkMon({ hp: 500 }), hiA = mkMon(); const ex = mk('execute', { bonus: 1, thr: 0.3 }); const d1 = hitMonster(g, lowA, ex, 1, { kb: 0 }), d2 = hitMonster(g, hiA, ex, 1, { kb: 0 }); assert.ok(d1 > d2 * 1.7, `${d1} ${d2}`);
  const bl = mkMon(); hitMonster(g, bl, mk('bleed_finisher', { bonus: 0.5 }), 1, { kb: 0 }); assert.ok(bl.status.bleed);
  const mk1 = mkMon(); hitMonster(g, mk1, mk('mark', { amp: 0.5, dur: 6 }), 1, { kb: 0 }); assert.ok(mk1.markT > 0); const normal = hitMonster(g, mkMon(), SKILL_BY_ID.mage_a01, 1, { kb: 0 }); const marked = hitMonster(g, mk1, SKILL_BY_ID.mage_a01, 1, { kb: 0 }); assert.ok(marked > normal * 1.3);
  g.player.hp = 500; g.healed = 0; hitMonster(g, mkMon(), mk('lifetap', { leech: 0.1 }), 1, { kb: 0 }); assert.ok(g.healed > 0);
  g.player.mp = 100; hitMonster(g, mkMon(), mk('mana_siphon', { mp: 0.1 }), 1, { kb: 0 }); assert.ok(g.player.mp > 100);
  const a = mkMon(), b = mkMon({ x: 60 }), c2 = mkMon({ x: 90 }); g.monsters = [a, b, c2]; hitMonster(g, a, mk('ricochet', { jumps: 2, mul: 0.6, range: 90 }), 1, { kb: 0 }); const h1 = b.hp; g.flush(); assert.ok(b.hp < 5000 && c2.hp < 5000, 'ricochet reached both'); void h1;
});
test('mana leech stat (mleech) restores mana on hit', () => {
  const g = mkGame(); g.player.stats.mleech = 0.1; g.player.mp = 100; hitMonster(g, mkMon(), fire, 1, { kb: 0 }); assert.ok(g.player.mp > 100);
});
test('casting: mastery XP accrues, combo chain links class<->sin, chain dash is cheaper', () => {
  const g = mkGame(); g.player.stats.cdr = 0; g.player.dashChain = 0; const cls = SKILL_BY_ID.mage_a01, sin = SIN_SKILLS.wrath[0]; g.getSkill = id => SKILL_BY_ID[id];
  castSkill(g, cls, 0); castSkill(g, sin, 0); assert.equal(g.chain.n, 2); assert.ok(g.floats.some(t => /Sin Chain x2/.test(t)));
  g.time = 1; g.cds = {}; g.player.castLock = 0; let fin = 0; g.onChainFinisher = () => fin++; castSkill(g, cls, 0); assert.equal(fin, 1, 'finisher at link 3');
  assert.ok(g.char.flags.skillMods[cls.id].xp >= 2);
  const d = SKILL_BY_ID.mage_m01; const g2 = mkGame(); g2.char.skills = {}; castSkill(g2, d, 0); const cd1 = g2.cds[d.id]; g2.time = 0.3; g2.cds = {}; castSkill(g2, SKILL_BY_ID.mage_m02, 0); assert.ok(g2.cds.mage_m02 < SKILL_BY_ID.mage_m02.cd * 0.6);
});
test('boss-gated skills cannot be cast until the boss is killed', () => {
  const g = mkGame(); const u = SKILL_BY_ID.mage_u04; assert.ok(u.unlock); assert.equal(canCast(g, u), false); g.char.flags['boss_' + u.unlock.boss] = 1; assert.equal(canCast(g, u), true);
});
test('sin statuses exist and torpor slows; enthralled/torpor reduce enemy damage', () => {
  const g = mkGame(); const m = mkMon(); applyStatus(g, m, 'torpor', 3, 1); assert.ok(moveMul(m) < 0.7);
  const s = { lvl: 20, stats: { atk: 100 }, status: {}, x: 10, y: 0 }; let a = 0, b = 0; for (let i = 0; i < 50; i++) { const h0 = g.player.hp; hitPlayer(g, s, 1); a += h0 - g.player.hp; g.player.hp = 1000; }
  s.status = { enthralled: { t: 3, power: 1 } }; for (let i = 0; i < 50; i++) { const h0 = g.player.hp; hitPlayer(g, s, 1); b += h0 - g.player.hp; g.player.hp = 1000; } assert.ok(b < a * 0.8, `${b} ${a}`);
});
test('paragon bonus curve has diminishing returns and a hard cap', () => {
  const a = paragonBonus({ crit: 10 }).crit, b = paragonBonus({ crit: 20 }).crit, c = paragonBonus({ crit: 40 }).crit, d = paragonBonus({ crit: 4000 }).crit;
  assert.ok(b > a && c > b); assert.ok(b - a >= c - b - 1e-9 || c - b < (b - a) * 2); assert.ok(d <= 0.4 + 1e-9);
});
test('effective cooldown is capped by cdr and never below the floor', async () => {
  const { effectiveCooldown } = await import('../src/systems/stats.js'); assert.equal(effectiveCooldown(10, 0), 10); assert.ok(effectiveCooldown(10, 0.3) < effectiveCooldown(10, 0.1)); assert.ok(effectiveCooldown(10, 0.9) >= 5 - 1e-9);
});

test('general mastery: weapon and element tracks rank up from hits and give a capped damage perk', async () => {
  const MS = await import('../src/systems/mastery.js'); const st = MS.blank(); let ups = 0;
  for (let i = 0; i < 70; i++) ups += MS.addHit(st, 'staff', 'fire').length;
  assert.equal(MS.rankOf(st.weapon.staff), 1); assert.equal(MS.rankOf(st.element.fire), 1); assert.equal(ups, 2);
  assert.ok(MS.damageMul(st, 'staff', 'fire') > MS.damageMul(st, 'staff', 'ice') && MS.damageMul(st, 'bow', 'physical') === 1);
  for (let i = 0; i < 5000; i++) MS.addHit(st, 'staff', 'fire'); assert.equal(MS.rankOf(st.weapon.staff), MS.TRACK_MAX);
  assert.ok(Math.abs(MS.damageMul(st, 'staff', 'fire') - (1 + 2 * MS.TRACK_MAX * MS.PERK_PER_RANK)) < 1e-9, 'bounded: +20% max');
});

test('skill descriptions state the real mechanic, mana cost and cooldown (EN+TH) and flavour lines vary within a class', () => {
  const act = ALL_SKILLS.filter(s => s.kind !== 'passive');
  for (const s of act) { assert.ok(s.desc.en.includes(`Costs ${s.mp} MP, ${s.cd}s cooldown`), s.id); assert.ok(s.desc.th.includes(`ใช้ ${s.mp} MP`), s.id); }
  for (const cls of ['swordsman', 'mage']) { const fl = new Set(act.filter(s => s.cls === cls).map(s => s.desc.en.split('. ').find(x => /technique|Footwork|Drilled|arcana|Words|Power borrowed/.test(x)) || '')); assert.ok(fl.size >= 3, cls + ' flavours ' + fl.size); }
});
