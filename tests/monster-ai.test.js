// Tactical monster AI (src/game/mai.js + monsters.js): flanking, kiting, retreat-to-cover, focus fire, token turn-taking,
// punishing a spent dodge, rank scaling, boss move choice, determinism and the fairness floor.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { rng } from '../src/core/rng.js';
import { TS, buildMap, hasLOS } from '../src/game/worldgen.js';
import { makeMonster, updateMonster } from '../src/game/monsters.js';
import * as MAI from '../src/game/mai.js';
import { MONSTERS } from '../src/data/monsters.js';
import { MAPS } from '../src/data/maps.js';

const noop = () => { };
const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
function mockGame(seed = 1, map) {
  const rnd = rng(seed), log = { zones: [], proj: [] };
  const base = { rnd, time: 0, safe: false, arena: false, boss: null, testFlags: null, later: noop, lang: 'en', map, mapDef: { monsters: ['green_slime'], lvl: [1, 5], kind: 'field' }, monsters: [], minions: [], zones: [], settings: { shake: 1, showDamage: true }, fxm: new Proxy({}, { get: () => noop }),
    player: { x: 0, y: 0, hp: 1e7, maxHp: 1e7, stats: { def: 0, mdef: 0, eva: 0, block: 0 }, lvl: 1, r: 5, status: {}, iframes: 0, dead: false, h: 16, sta: 100, aim: 0, dodgeAge: 9 },
    announce: noop, floatText: noop, addZone: z => { base.zones.push(z); log.zones.push(z); }, t: k => k, shake: noop, hitStop: noop, fx: noop,
    spawnMonsterById: noop, spawnProjectile: p => log.proj.push(p), difficultyMul: 1, log };
  return new Proxy(base, { get: (t, k) => (k in t ? t[k] : (typeof k === 'string' ? noop : undefined)) });
}
const fieldMap = () => buildMap(MAPS.find(m => m.kind === 'field'), {});
const openMap = () => ({ w: 60, h: 60, solid: new Uint8Array(3600) });
const def = ai => MONSTERS.find(m => m.ai === ai && m.rank === 'normal');
const put = (g, d, x, y, o = {}) => { const m = makeMonster(g, d, x, y, o); m.spawnT = 0; m.aggro = true; m.react = 0; m.atkCd = o.atkCd ?? 1; g.monsters.push(m); return m; };
const run = (g, secs, fn) => { for (let i = 0; i < secs * 60; i++) { g.time += 1 / 60; MAI.maiBeginFrame(g); fn?.(i); for (const m of g.monsters.slice()) if (!m.dead) updateMonster(g, m, 1 / 60); } };
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

test('flank: a melee pack facing a player does not queue in front, some circle to the rear', () => {
  const map = openMap(); const g = mockGame(11, map), P = g.player; P.x = 480; P.y = 480; P.aim = 0;   // player looks east
  const ms = [0, 1, 2, 3].map(i => put(g, def('melee'), 600 + i * 6, 470 + i * 7, { rank: 'champion' })); ms.forEach(m => { m.mai = undefined; m.hp = m.maxHp = 1e6; });
  const bearing = m => Math.abs(angDiff(Math.atan2(m.y - P.y, m.x - P.x), 0));
  const start = Math.max(...ms.map(bearing)); let rear = 0;
  run(g, 9, () => { rear = Math.max(rear, ...ms.map(bearing)); });
  assert.ok(start < 0.6, 'they begin in front: ' + start.toFixed(2));
  assert.ok(rear > 1.6, 'at least one reached the rear half-plane: ' + rear.toFixed(2));
  const spread = (() => { let sx = 0, sy = 0; for (const m of ms) { const a = Math.atan2(m.y - P.y, m.x - P.x); sx += Math.cos(a); sy += Math.sin(a); } return 1 - Math.hypot(sx, sy) / ms.length; })();
  assert.ok(spread > 0.15, 'attackers are spread around the player: ' + spread.toFixed(2));
});

test('kite: ranged monsters back away from a closing player and keep firing range, then strafe instead of standing still', () => {
  const g = mockGame(5, openMap()), P = g.player; P.x = 300; P.y = 400;
  const m = put(g, def('ranged'), 330, 400, { atkCd: 5 }); m.hp = m.maxHp = 1e6; const range = 150;
  const d0 = dist(m, P); run(g, 1.2, () => { });
  assert.ok(dist(m, P) > d0 + 15, 'moved away: ' + d0.toFixed(0) + ' -> ' + dist(m, P).toFixed(0));
  const modes = new Set(); run(g, 6, () => { modes.add(m.tac); }); assert.ok(dist(m, P) > range * 0.4, 'holds spacing'); assert.ok(modes.has('strafe') || modes.has('kite'), 'tactical modes seen: ' + [...modes]);
  // player chases: the monster never walks toward a close chaser on its own (it retreats, sidesteps or stands to shoot)
  let closest = 1e9, bad = 0; run(g, 5, () => { const a = Math.atan2(m.y - P.y, m.x - P.x); P.x += Math.cos(a) * 0.55; P.y += Math.sin(a) * 0.55; closest = Math.min(closest, dist(m, P)); if (m.tac === 'approach' && dist(m, P) < range * 0.45) bad++; });
  assert.equal(bad, 0, 'no approach moves while the player is inside kiting distance');
});

test('cornered kiter: with a wall behind it the monster sidesteps instead of jittering in place', () => {
  const map = openMap(); for (let y = 0; y < 60; y++) map.solid[20 + y * 60] = 1;                   // wall at x = 20 tiles
  const g = mockGame(8, map), P = g.player; P.x = 21 * TS + 40; P.y = 400; const m = put(g, def('ranged'), 21 * TS + 14, 400, { atkCd: 9 }); m.hp = m.maxHp = 1e6;
  const y0 = m.y; run(g, 4, () => { }); assert.ok(Math.abs(m.y - y0) > 6, 'slid along the wall: ' + (m.y - y0).toFixed(1)); assert.ok(m.x >= 21 * TS, 'never inside the wall');
});

test('retreat: a hurt archer breaks line of sight behind cover (nav A*) and heals there', () => {
  const map = openMap(); for (let y = 28; y < 35; y++) for (let x = 28; x < 30; x++) map.solid[x + y * 60] = 1;      // a pillar east of the player
  const g = mockGame(21, map), P = g.player; P.x = 22 * TS; P.y = 31 * TS; P.aim = 0;
  const m = put(g, def('ranged'), 0, 0, { atkCd: 9 }); let start = null;                                           // find a spot next to the pillar where cover exists
  for (let x = 26 * TS; x < 31 * TS && !start; x += 6) for (let y = 26 * TS; y < 37 * TS && !start; y += 6) { if (map.solid[(x / TS | 0) + (y / TS | 0) * 60] || Math.hypot(x - P.x, y - P.y) < 60) continue; m.x = x; m.y = y; m.mai = undefined; if (hasLOS(map, P.x, P.y, x, y) && MAI.findCover(g, m, P, 70, { cover: 9 })) start = { x, y }; }
  assert.ok(start, 'test map offers a cover spot'); m.x = start.x; m.y = start.y; m.mai = undefined; m.hp = m.maxHp * 0.2; const hp0 = m.hp;
  run(g, 4.1, () => { });
  assert.ok(m.retreated, 'retreat started'); assert.ok(!hasLOS(map, P.x, P.y, m.x, m.y), 'hides from the player behind terrain'); assert.ok(m.hp > hp0, 'healing while hidden');
  for (let k = 0; k < 20; k++) { m.mai.coverT = -9; const c = MAI.findCover(g, m, P, 70, { cover: 9 }); assert.ok(!c || !hasLOS(map, c.x, c.y, P.x, P.y), 'cover points never see the target'); }
});

test('focus fire: the pack picks the weakest nearby target (a wounded summon beats a healthy player) and agrees on it', () => {
  const g = mockGame(31, openMap()), P = g.player; P.x = 400; P.y = 400; P.maxHp = P.hp = 1000;
  const sm = { x: 430, y: 410, r: 6, hp: 12, maxHp: 100, ally: true, dead: false, stats: {}, lvl: 1, spawnT: 0 }; g.minions = [sm]; g.teamStrike = () => 1;
  const pack = [0, 1, 2, 3].map(i => { const m = put(g, def('melee'), 480 + i * 8, 400 + i * 6); m.pack = 7; return m; });
  const t = pack.map(m => MAI.pickTarget(g, m)); assert.ok(t.every(x => x === sm), 'all four chose the wounded summon');
  // scoring is monotone in weakness and distance
  const m = pack[0]; assert.ok(MAI.scoreTarget(m, { hp: 10, maxHp: 100 }, 80, 150) > MAI.scoreTarget(m, { hp: 90, maxHp: 100 }, 80, 150), 'weaker wins');
  assert.ok(MAI.scoreTarget(m, { hp: 50, maxHp: 100 }, 30, 150) > MAI.scoreTarget(m, { hp: 50, maxHp: 100 }, 120, 150), 'closer wins');
  // a healthy summon far away does not distract the pack from the player
  sm.hp = 100; sm.x = 520; pack.forEach(q => { q.mai.tgtUntil = 0; q.mai.tgt = null; }); g._maiFocus = {}; P.x = 470; P.y = 400;
  assert.equal(MAI.pickTarget(g, pack[0]), P, 'near player stays the main prize');
  // arena/bot targets are respected
  pack[1].teamTarget = { x: 1, y: 1, dead: false }; assert.equal(MAI.pickTarget(g, pack[1]), pack[1].teamTarget);
});

test('turn taking: no more than the token budget of one role winds up on the same target at once', () => {
  const g = mockGame(41, openMap()), P = g.player; P.x = 480; P.y = 480;
  const ms = Array.from({ length: 8 }, (_, i) => put(g, def('melee'), 480 + Math.cos(i) * 18, 480 + Math.sin(i) * 18, { atkCd: 0 })); ms.forEach(m => { m.hp = m.maxHp = 1e6; });
  let maxSim = 0; run(g, 12, () => { maxSim = Math.max(maxSim, ms.filter(m => m.state === 'windup').length); });
  assert.ok(maxSim >= 1 && maxSim <= 3, 'simultaneous wind-ups: ' + maxSim);
});

test('punish: a player with no stamina (cannot dodge) is attacked at once, a healthy one is made to wait for the cooldown', () => {
  const mk = sta => { const g = mockGame(51, openMap()), P = g.player; P.x = 300; P.y = 300; P.sta = sta; const m = put(g, def('melee'), 318, 300, { rank: 'champion', atkCd: 0.3 }); m.mai = undefined; MAI.mst(g, m).skill = 0.9; m.hp = m.maxHp = 1e6; let t0 = null; run(g, 1, i => { if (t0 == null && m.state === 'windup') t0 = i / 60; }); return t0; };
  const spent = mk(0), fresh = mk(100);
  assert.ok(spent != null && spent < 0.2, 'punishes a spent player quickly: ' + spent);
  assert.ok(fresh == null || fresh > spent + 0.1, 'waits for its cooldown otherwise: ' + fresh);
});

test('punish: never swings into an active dodge window (iframes)', () => {
  const g = mockGame(52, openMap()), P = g.player; P.x = 300; P.y = 300; P.iframes = 0.2; P.dodgeT = 0.2;
  const m = put(g, def('melee'), 316, 300, { rank: 'champion', atkCd: 0 }); m.mai = undefined; MAI.mst(g, m).skill = 0.9; m.hp = m.maxHp = 1e6;
  run(g, 0.15, () => { P.iframes = 0.2; P.dodgeT = 0.2; }); assert.notEqual(m.state, 'windup', 'holds while the player is invulnerable');
});

test('combo & move variety: skilled monsters chain follow-ups and vary their moves; every wind-up is a full readable telegraph', () => {
  const kinds = ['melee', 'ranged', 'charger', 'caster', 'tank', 'swarm']; let combos = 0; const seen = {};
  for (const ai of kinds) {
    const g = mockGame(61, fieldMap()), map = g.map, P = g.player; P.x = map.start.x + 40; P.y = map.start.y;
    const m = put(g, def(ai), map.start.x, map.start.y, { rank: 'champion' }); m.hp = m.maxHp = 1e9; seen[ai] = new Set(); let was = false, windStart = 0, lastResolve = -9;
    run(g, 60, i => { P.x = map.start.x + 40 + Math.cos(i / 50) * 24; P.y = map.start.y + Math.sin(i / 70) * 24;
      if (m.state === 'windup' && !was) { was = true; windStart = g.time; if (m.combo) combos++; seen[ai].add(m.move?.id || 'base'); assert.ok(m.tele.dur >= MAI.MIN_WINDUP - 1e-6, ai + ' wind-up floor ' + m.tele.dur); assert.ok(g.time - lastResolve >= 0.2, 'no instant back-to-back hits'); }
      if (m.state !== 'windup' && was) { was = false; lastResolve = g.time; } });
  }
  assert.ok(combos >= 2, 'combos happened: ' + combos);
  const varied = kinds.filter(k => seen[k].size >= 2); assert.ok(varied.length >= 4, 'move variety per archetype: ' + JSON.stringify(Object.fromEntries(Object.entries(seen).map(([k, v]) => [k, [...v]]))));
});

test('rank scaling: higher ranks decide better but never hit harder or shorten the telegraph below the floor', () => {
  const g = mockGame(71, openMap()); const avg = rank => { let t = 0; for (let i = 0; i < 40; i++) { const m = makeMonster(g, def('melee'), 10, 10, { rank }); t += MAI.mst(g, m).skill; } return t / 40; };
  const a = avg('normal'), b = avg('elite'), c = avg('champion'); assert.ok(a < b && b < c, `skill ${a.toFixed(2)} < ${b.toFixed(2)} < ${c.toFixed(2)}`);
  const m = makeMonster(g, def('melee'), 10, 10, { rank: 'champion' }); const base = { windup: 0.55, range: 20, cone: 1.3, rec: 0.5, cd: 1.3, dmg: 1 };
  for (let i = 0; i < 200; i++) assert.ok(MAI.windupFor(g, m, base) >= MAI.MIN_WINDUP);
  const P = MAI.PROF; assert.ok(Object.values(P).every(p => p.combo <= 0.3), 'combo odds stay modest');
});

test('read: spent dodge, swing recovery and i-frames are told apart', () => {
  const g = mockGame(81, openMap()), p = g.player; p.sta = 100; p.dodgeAge = 9; assert.equal(MAI.readPlayer(g).vulnerable, false);
  p.sta = 10; assert.equal(MAI.readPlayer(g).vulnerable, true); p.sta = 100; p.dodgeAge = 0.4; assert.equal(MAI.readPlayer(g).recovering, true);
  p.iframes = 0.2; assert.equal(MAI.readPlayer(g).dashing, true); assert.equal(MAI.readPlayer(g).vulnerable, false);
});

test('boss: move choice follows distance, avoids repeats; chains are bounded and keep a gap', () => {
  const g = mockGame(91, openMap()); const m = { phase: 1, tier: 1, enraged: false, comboN: 0, lastAtkId: 'a', summoned: [] };
  const list = [{ id: 'a', kind: 'melee', radius: 50 }, { id: 'b', kind: 'projectile' }, { id: 'c', kind: 'slam', radius: 60 }];
  const tally = d => { const t = { a: 0, b: 0, c: 0 }; for (let i = 0; i < 600; i++) t[MAI.bossPick(g, m, list, d).id]++; return t; };
  const near = tally(30), far = tally(220); assert.ok(near.c > near.b, 'close: melee/slam favoured ' + JSON.stringify(near)); assert.ok(far.b > far.c, 'far: ranged favoured ' + JSON.stringify(far)); assert.ok(near.a < near.c, 'last move is repeated less');
  let chains = 0, max = 0; for (let i = 0; i < 400; i++) { const cd = MAI.bossCooldown(g, m, { cd: 2.5 }); if (cd < 1) chains++; max = Math.max(max, m.comboN); assert.ok(cd >= 0.6, 'always a gap before the next telegraph'); }
  assert.ok(chains > 20 && chains < 300, 'some chains, not all: ' + chains); assert.ok(max <= 2, 'at most two chained follow-ups');
});

test('determinism: same seed gives identical fights, a different seed differs; no Math.random in the AI sources', () => {
  const sim = seed => { const g = mockGame(seed, openMap()), P = g.player; P.x = 400; P.y = 400; const ms = ['melee', 'ranged', 'caster', 'charger'].map((k, i) => put(g, def(k), 440 + i * 12, 380 + i * 14, { rank: i % 2 ? 'elite' : 'normal' })); ms.forEach(m => { m.hp = m.maxHp = 1e8; }); run(g, 20, i => { P.x = 400 + Math.cos(i / 90) * 20; }); return JSON.stringify(ms.map(m => [m.x.toFixed(3), m.y.toFixed(3), m.state, m.atkCd.toFixed(3), m.tac])) + g.log.proj.length; };
  assert.equal(sim(5), sim(5)); assert.notEqual(sim(5), sim(6));
  for (const f of ['src/game/mai.js', 'src/game/monsters.js']) assert.ok(!/Math\.random/.test(fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8')), f + ' uses seeded rng only');
});

test('perf: 300 aggro monsters around the player stay cheap per frame (grid spacing, shared per-frame cache)', () => {
  const g = mockGame(101, fieldMap()), map = g.map, P = g.player; P.x = map.start.x; P.y = map.start.y;
  const d = ['melee', 'ranged', 'caster', 'charger', 'swarm', 'tank'].map(def);
  for (let i = 0; i < 300; i++) { const a = i * 0.7, r = 40 + (i % 40) * 5; const m = put(g, d[i % 6], map.start.x + Math.cos(a) * r, map.start.y + Math.sin(a) * r); m.hp = m.maxHp = 1e8; }
  run(g, 1, () => { }); const t0 = process.hrtime.bigint(); run(g, 3, () => { }); const ms = Number(process.hrtime.bigint() - t0) / 1e6 / 180;
  assert.ok(ms < 6, 'avg sim cost per frame for 300 aggro monsters: ' + ms.toFixed(2) + 'ms');
});
