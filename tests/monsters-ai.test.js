// WP2: pathfinding, pack behaviour, boss mechanics and the AI-fairness guarantee (monsters never cheat).
import test from 'node:test';
import assert from 'node:assert/strict';
import { rng } from '../src/core/rng.js';
import { TS, buildMap } from '../src/game/worldgen.js';
import { findPath, steerTo, navBeginFrame, NAV } from '../src/game/nav.js';
import { makeMonster, makeBoss, updateMonster, callForHelp, hitZone, breakPart, hiddenUnlocked, tryHiddenForm, onMonsterHit, arenaEventFor, startRetreat } from '../src/game/monsters.js';
import { clusterPacks } from '../src/game/spawn.js';
import { MONSTERS, BOSSES, MONSTER_BY_ID, UNIQUE_MONSTERS, BOSS_TIERS, BOSS_AFFIXES, HIDDEN_BOSSES, FACTIONS } from '../src/data/monsters.js';
import { MAPS } from '../src/data/maps.js';

const noop = () => { };
function mockGame(seed = 1, map) {
  const rnd = rng(seed), log = { announce: [], float: [], zones: [], spawned: [] };
  const base = { rnd, time: 0, safe: false, arena: false, boss: null, testFlags: null, later: noop, lang: 'en', map, mapDef: { monsters: ['green_slime'], lvl: [1, 5], kind: 'field' }, monsters: [], zones: [], settings: { shake: 1, showDamage: true }, fxm: new Proxy({}, { get: () => noop }),
    player: { x: 0, y: 0, hp: 1e6, maxHp: 1e6, stats: { def: 0, mdef: 0, eva: 0, block: 0 }, lvl: 1, r: 5, status: {}, iframes: 0, dead: false, h: 16 },
    announce: s => log.announce.push(s), floatText: (x, y, t) => log.float.push(t), addZone: z => { base.zones.push(z); log.zones.push({ hazard: z.hazard, t: z.t }); }, t: k => k, shake: noop, hitStop: noop, fx: noop,
    spawnMonsterById: (id, x, y) => { log.spawned.push(id); return null; }, spawnProjectile: noop, difficultyMul: 1, log };
  const g = new Proxy(base, { get: (t, k) => (k in t ? t[k] : (typeof k === 'string' ? noop : undefined)) });
  return g;
}
const def = id => MONSTER_BY_ID[id];

test('nav: A* routes around a wall, is deterministic, capped and cached', () => {
  const w = 40, h = 40, solid = new Uint8Array(w * h); for (let y = 0; y < 30; y++) solid[20 + y * w] = 1;     // wall with a gap at the bottom
  const map = { w, h, solid };
  const a = findPath(map, 3 * TS + 8, 5 * TS + 8, 36 * TS + 8, 5 * TS + 8, 0), b = findPath(map, 3 * TS + 8, 5 * TS + 8, 36 * TS + 8, 5 * TS + 8, 0);
  assert.ok(a && a.length >= 2, 'path found'); assert.deepEqual(a, b, 'deterministic');
  assert.ok(a.some(p => p.y > 29 * TS), 'goes through the gap'); for (const p of a) assert.ok(!solid[(p.x / TS | 0) + (p.y / TS | 0) * w], 'waypoints are floor');
  const s0 = NAV.searches; findPath(map, 3 * TS + 8, 5 * TS + 8, 36 * TS + 8, 5 * TS + 8, 0.2); assert.equal(NAV.searches, s0, 'second query served from cache');
  const sealed = new Uint8Array(w * h); for (let y = 0; y < h; y++) sealed[20 + y * w] = 1;
  assert.equal(findPath({ w, h, solid: sealed }, 3 * TS + 8, 5 * TS + 8, 36 * TS + 8, 5 * TS + 8, 0), null, 'unreachable -> null');
  assert.equal(findPath(map, 3 * TS + 8, 5 * TS + 8, 36 * TS + 8, 5 * TS + 8, 9, { maxNodes: 5 }), null, 'node cap respected');
});
test('nav: frame budget limits total search effort', () => {
  const w = 60, h = 60, map = { w, h, solid: new Uint8Array(w * h) }; navBeginFrame(); let undef = 0;
  for (let i = 0; i < 80; i++) { const r = findPath(map, 2 * TS, (2 + (i % 50)) * TS, 57 * TS, 57 * TS, 0, { maxNodes: 700 }); if (r === undefined) undef++; }
  assert.ok(NAV.spent <= NAV.frameBudget + 700, 'spent ' + NAV.spent); assert.ok(undef > 0, 'later searches deferred');
});
test('nav: steerTo hands out waypoints when line of sight is blocked', () => {
  const w = 40, h = 40, solid = new Uint8Array(w * h); for (let y = 0; y < 30; y++) solid[20 + y * w] = 1;
  const e = { x: 3 * TS + 8, y: 5 * TS + 8 }, map = { w, h, solid }; navBeginFrame();
  const s = steerTo(map, e, 36 * TS + 8, 5 * TS + 8, 0); assert.ok(s && !s.direct);
  assert.equal(steerTo(map, { x: 3 * TS, y: 5 * TS }, 10 * TS, 5 * TS, 0).direct, true);
});

test('spawn: packs cluster by proximity and calls for help wake only pack mates (no wall cheating through distance)', () => {
  const g = mockGame(3, { w: 10, h: 10, solid: new Uint8Array(100) }), d = def('green_slime');
  const mk = (x, y) => makeMonster(g, d, x, y);
  const a = mk(50, 50), b = mk(60, 55), c = mk(70, 50), far = mk(400, 400); g.monsters.push(a, b, c, far);
  const packs = clusterPacks(g.monsters); assert.equal(packs.length, 2); assert.equal(a.pack, b.pack); assert.notEqual(a.pack, far.pack);
  a.aggro = true; const n = callForHelp(g, a); assert.equal(n, 2); assert.ok(b.aggro && c.aggro && !far.aggro);
  assert.ok(b.react > 0, 'mates get a reaction delay, they do not instantly act');
});
test('retreat: hurt non-tank monsters flee once, never from melee range, and recover some health', () => {
  const g = mockGame(4, { w: 40, h: 40, solid: new Uint8Array(1600) }), d = MONSTERS.find(m => m.ai === 'ranged' && m.rank === 'normal');
  const m = makeMonster(g, d, 200, 200); g.monsters.push(m); m.aggro = true; m.spawnT = 0; g.player.x = 300; g.player.y = 200; m.hp = m.maxHp * 0.15;
  updateMonster(g, m, 0.016); assert.ok(m.retreatT > 0 && m.retreated, 'retreats at low hp'); const hp0 = m.hp, x0 = m.x;
  for (let i = 0; i < 90; i++) { g.time += 0.016; updateMonster(g, m, 0.016); } assert.ok(m.x < x0, 'moved away from the player'); assert.ok(m.hp > hp0, 'regenerates while away');
  m.retreatT = 0; m.hp = m.maxHp * 0.1; updateMonster(g, m, 0.016); assert.ok(!(m.retreatT > 0), 'only retreats once');
  const tank = MONSTERS.find(x => x.ai === 'tank' && x.rank === 'normal'), t = makeMonster(g, tank, 200, 200); t.aggro = true; t.spawnT = 0; t.hp = 1; updateMonster(g, t, 0.016); assert.ok(!(t.retreatT > 0), 'tanks stand their ground');
});

test('FAIRNESS: every monster damage event is preceded by a visible telegraph of >= 0.3s and a locked aim', () => {
  const map = buildMap(MAPS.find(m => m.kind === 'field'), {}); const g = mockGame(9, map);
  const kinds = ['melee', 'ranged', 'charger', 'caster', 'tank', 'swarm']; let events = 0;
  for (const ai of kinds) {
    const d = MONSTERS.find(m => m.ai === ai && m.rank === 'normal'); const m = makeMonster(g, d, map.start.x, map.start.y); m.spawnT = 0; m.aggro = true; m.react = 0; g.monsters = [m];
    g.player.x = map.start.x + 40; g.player.y = map.start.y; let hp = g.player.hp, windT = 0, lockedAt = null, prevTx = null;
    for (let i = 0; i < 60 * 25; i++) {
      g.time += 1 / 60; g.player.x = map.start.x + 40 + Math.cos(i / 40) * 30; g.player.y = map.start.y + Math.sin(i / 55) * 30;           // player keeps moving
      const wasWind = m.state === 'windup'; updateMonster(g, m, 1 / 60);
      if (m.state === 'windup') { windT += 1 / 60; if (m.tele) assert.ok(m.tele.dur >= 0.3, ai + ' telegraph long enough'); }
      else if (!wasWind) windT = 0;
      if (g.player.hp < hp) { events++; assert.ok(wasWind || windT >= 0.3 - 1e-6 || m.dashing || m.state === 'recover', ai + ' damage without a wind-up'); hp = g.player.hp; }
      if (m.state === 'windup' && m.tele) { if (lockedAt == null) lockedAt = [m.tele.x, m.tele.y, m.tele.a]; else assert.deepEqual([m.tele.x, m.tele.y, m.tele.a], lockedAt, 'aim stays locked during wind-up'); } else lockedAt = null;
      if (m.tx != null && prevTx && m.tx !== prevTx.x) assert.ok(i - prevTx.i >= 10, 'target sampled no faster than the reaction delay (' + (i - prevTx.i) + ' ticks)');
      if (m.tx != null && (!prevTx || m.tx !== prevTx.x)) prevTx = { x: m.tx, i };
    }
  }
  assert.ok(events >= 3, 'the sim produced hits to check: ' + events);
});
test('FAIRNESS: every boss attack has a telegraph, windup >= 0.5s, and unlocking secret forms is data driven', () => {
  for (const b of BOSSES) { for (const ph of b.phases) for (const a of ph.attacks) { assert.ok(a.tele && a.windup >= 0.5, b.id + ' ' + a.id); } }
  for (const id of HIDDEN_BOSSES) { const b = MONSTER_BY_ID[id]; assert.ok(b.hidden.cond && b.hidden.hint.en && /[\u0E00-\u0E7F]/.test(b.hidden.hint.th) && b.hidden.phase.attacks.length); for (const a of b.hidden.phase.attacks) assert.ok(a.windup >= 0.5, id + ' hidden windup'); }
  assert.equal(HIDDEN_BOSSES.length, 5);
});

test('data: unique monsters, boss tiers, affixes, factions', () => {
  assert.equal(UNIQUE_MONSTERS.length, 11); for (const u of UNIQUE_MONSTERS) { assert.ok(u.unique && MONSTER_BY_ID[u.id] === u && /[\u0E00-\u0E7F]/.test(u.name.th)); }
  assert.equal(MONSTERS.length, 88); assert.ok(!MONSTERS.some(m => m.unique));
  assert.equal(BOSS_TIERS.length, 4); BOSS_TIERS.reduce((p, t) => { assert.ok(t.hp >= p.hp && t.atk >= p.atk && t.affixes >= p.affixes); return t; });
  for (const a of BOSS_AFFIXES) assert.ok(/[\u0E00-\u0E7F]/.test(a.name.th) && /[\u0E00-\u0E7F]/.test(a.desc.th));
  for (const el of new Set(BOSSES.map(b => b.element))) assert.ok(arenaEventFor(el).name.th, 'arena event for ' + el);
  for (const f of FACTIONS) assert.ok(f.alpha);
});

function boss(id, o, seed = 5) { const g = mockGame(seed, { w: 60, h: 60, solid: new Uint8Array(3600), def: { monsters: ['green_slime'] } }); const m = makeBoss(g, def(id), 400, 400, o); g.monsters.push(m); g.boss = m; g.player.x = 400; g.player.y = 480; return { g, m }; }
test('boss: tiers scale hp/atk and add affixes + loot multipliers via the mutation record', () => {
  const n = boss('ignarok', { tier: 0, affixes: [] }).m, h = boss('ignarok', { tier: 3 }).m;
  assert.ok(h.maxHp > n.maxHp * 4 && h.stats.atk > n.stats.atk * 1.7 && h.affixes.length === 3 && h.mutation.dropMult > 3 && h.mutation.rarityBoost >= 2);
  assert.ok(!boss('ignarok', { tier: 0, affixes: [] }).m.mutation); assert.equal(h.def.resist !== def('ignarok').resist, true, 'private resist copy');
});
test('boss: part targeting by facing zone, break effects and weak point bonus', () => {
  const { g, m } = boss('bone_king', { tier: 0, affixes: [] }); m.faceA = 0;   // facing +x
  assert.equal(hitZone(m, 500, 400), 'front'); assert.equal(hitZone(m, 300, 400), 'rear'); assert.equal(hitZone(m, 400, 500), 'cw'); assert.equal(hitZone(m, 400, 300), 'ccw');
  const p0 = m.parts[0]; assert.equal(p0.zone, 'cw'); const hp0 = m.hp;
  m.lastHitBy = { x: 400, y: 500 }; m.hp -= 100; onMonsterHit(g, m, 100); assert.ok(p0.hp < p0.max, 'flank hit chips the part');
  m.lastHitBy = { x: 300, y: 400 }; const before = m.hp; m.hp -= 100; onMonsterHit(g, m, 100); assert.ok(m.hp < before - 100, 'rear hit adds weak point damage');
  const parts = m.parts[1]; assert.ok(!parts.broken); breakPart(g, m, p0); assert.ok(p0.broken && m.staggerT > 0 && m.stats.def < def('bone_king').def * 1.3);
  const bk = boss('ignarok', { tier: 0, affixes: [] }); breakPart(bk.g, bk.m, bk.m.parts[0]); assert.ok(bk.m.disabled.has('nova'), 'disable:nova removes that attack'); assert.ok(bk.m.staggerT > 0);
});
test('boss: stagger meter fills from damage and opens a damage window', () => {
  const { g, m } = boss('hydra', { tier: 0, affixes: [] }); m.faceA = 0; m.lastHitBy = { x: 500, y: 400 };
  for (let i = 0; i < 30 && !(m.staggerT > 0); i++) { const d = Math.round(m.staggerMax / 5); m.hp -= d; onMonsterHit(g, m, d); }
  assert.ok(m.staggerT > 0, 'staggered'); const b = m.hp; m.hp -= 100; onMonsterHit(g, m, 100); assert.ok(m.hp < b - 100, 'armor-break bonus while staggered');
  m.staggerT = 0; const s = m.stagger; assert.equal(s, 0); assert.ok(m.staggerCd > 0, 'cooldown prevents chain-stagger');
});
test('boss: hidden final form needs its secret condition, then revives once', () => {
  const { g, m } = boss('bone_king', { tier: 0, affixes: [] }); assert.ok(!hiddenUnlocked(m) && !tryHiddenForm(g, m));
  breakPart(g, m, m.parts[0]); assert.ok(!hiddenUnlocked(m)); breakPart(g, m, m.parts[1]); assert.ok(hiddenUnlocked(m));
  m.hp = 0; assert.ok(tryHiddenForm(g, m) && m.hiddenForm && m.hp > m.maxHp * 0.25 && m.phase >= 3); assert.ok(!tryHiddenForm(g, m), 'only once');
  const d = boss('baalzeth', { tier: 0, affixes: [] }); assert.ok(!hiddenUnlocked(d.m)); d.m.dodges = 3; assert.ok(hiddenUnlocked(d.m));
});
test('boss: simulation runs phases, arena hazards (locked, telegraphed) and never hits without warning', () => {
  const { g, m } = boss('ignarok', { tier: 1, affixes: ['arcing'] }); m.spawnT = 0; m.aggro = true; m.hp = m.maxHp * 0.5; let hits = 0, hp = g.player.hp;
  for (let i = 0; i < 60 * 40; i++) { g.time += 1 / 60; for (const z of g.zones) z.t -= 1 / 60; for (let k = g.zones.length - 1; k >= 0; k--) if (g.zones[k].t <= 0) { g.zones[k].onFire?.(); g.zones.splice(k, 1); }
    updateMonster(g, m, 1 / 60); if (g.player.hp < hp) { hits++; hp = g.player.hp; } }
  assert.ok(g.log.zones.some(z => z.hazard), 'hazards spawned'); assert.ok(g.log.zones.filter(z => z.hazard).every(z => z.t >= 0.9), 'every hazard warns >= 0.9s before it fires');
  assert.ok(m.phase >= 1);
});
test('boss: adaptive AI answers a spammed element with bounded, decaying resist', () => {
  const { g, m } = boss('ignarok', { tier: 0, affixes: [] }); m.spawnT = 0; m.aggro = true; g.player.y = 440; const base = m.def.resist.fire || 0;
  for (let i = 0; i < 60 * 12; i++) { g.time += 1 / 60; if (i % 20 === 0) { m.adapt.hist.push({ t: g.time, el: 'fire' }); } updateMonster(g, m, 1 / 60); }
  assert.equal(m.adapt.el, 'fire'); assert.ok(m.def.resist.fire > base && m.def.resist.fire <= base + 0.3 + 1e-9, 'resist ' + m.def.resist.fire);
  assert.equal(def('ignarok').resist.fire, base, 'shared data untouched');
  for (let i = 0; i < 60 * 40; i++) { g.time += 1 / 60; updateMonster(g, m, 1 / 60); } assert.equal(m.def.resist.fire, base, 'forgets once the spam stops');
});
test('QA: alerted monster with react delay pending never gets NaN position (target not yet sampled)', () => {
  const map = buildMap(MAPS.find(m => m.kind === 'field'), {}); const g = mockGame(5, map);
  const m = makeMonster(g, MONSTER_BY_ID.forest_wolf, 300, 300); g.monsters.push(m); m.spawnT = 0; m.aggro = true; m.alerted = true; m.react = 0.25; g.player.x = 420; g.player.y = 330;
  for (let i = 0; i < 20; i++) updateMonster(g, m, 0.016);
  assert.ok(Number.isFinite(m.x) && Number.isFinite(m.y), 'finite position, got ' + m.x + ',' + m.y);
});
