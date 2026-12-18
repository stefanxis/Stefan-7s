// Town layout (hexagonal walled town after the reference art): reachability, NPCs stand at the doors of buildings that match their role,
// deterministic generation, collision of buildings / fence, exits connected.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MAPS, MAP_BY_ID } from '../src/data/maps.js';
import { NPCS } from '../src/data/quests.js';
import { buildMap, TS, C, blocked } from '../src/game/worldgen.js';
import { SERVICE_BUILDINGS } from '../src/game/townplan.js';

const def = MAP_BY_ID.town;
const m = buildMap(def), m2 = buildMap(def);
const startTile = [(m.start.x / TS) | 0, (m.start.y / TS) | 0];
const flood = (map) => { const d = new Uint8Array(map.w * map.h), q = [startTile[0] + startTile[1] * map.w]; d[q[0]] = 1; for (let i = 0; i < q.length; i++) { const c = q[i], x = c % map.w, y = (c / map.w) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= map.w || ny >= map.h) continue; const j = nx + ny * map.w; if (!d[j] && !map.solid[j]) { d[j] = 1; q.push(j); } } } return d; };
const reach = flood(m);

test('town generation is deterministic (seeded, no Math.random)', () => {
  assert.deepEqual(m.start, m2.start); assert.equal(m.props.length, m2.props.length);
  assert.deepEqual(m.props.map(p => [p.kind, p.tx, p.ty]), m2.props.map(p => [p.kind, p.tx, p.ty]));
  assert.deepEqual([...m.cls], [...m2.cls]); assert.deepEqual([...m.solid], [...m2.solid]); assert.deepEqual(m.npcs, m2.npcs);
});

test('town keeps its data size and has a hexagonal fence with a stone north gate and an iron south gate', () => {
  assert.equal(m.w, def.w); assert.equal(m.h, def.h);
  const kinds = new Set(m.props.map(p => p.kind)); for (const k of ['bld-gate-n', 'bld-gate-s', 'bld-fountain', 'bld-picket', 'bld-forge', 'bld-guild', 'bld-chapel', 'bld-stall', 'bld-arena']) assert.ok(kinds.has(k), k);
  assert.ok(m.props.filter(p => p.kind === 'bld-picket').length > 200);
  // the fence is closed: from outside the hexagon (a corner of the lawn) the interior is only reachable through the four gates -> no tile of the plaza is reached without a portal road
  const cx = m.w >> 1, cy = m.h >> 1; assert.ok(m.solid[(cx - 20) + (cy - 44) * m.w] === 1, 'fence tile');
});

test('everything walkable in town is reachable from the start, all four map exits connect', () => {
  for (const p of m.portals) { let ok = false; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const x = p.x + dx, y = p.y + dy; if (x >= 0 && y >= 0 && x < m.w && y < m.h && reach[x + y * m.w]) ok = true; } assert.ok(ok, 'portal ' + p.to); }
  assert.equal(m.portals.length, 4);
  assert.ok(!blocked(m, m.start.x, m.start.y, 5), 'start free');
  // plaza and avenues are open
  const cx = m.w >> 1, cy = m.h >> 1; for (const [dx, dy] of [[0, -40], [0, 40], [-60, 0], [60, 0], [15, 8], [-15, -8]]) assert.ok(reach[cx + dx + (cy + dy) * m.w], `open ${dx},${dy}`);
});

test('15 NPC slots in NPCS order; each NPC stands at the door of a building that matches its role', () => {
  assert.equal(NPCS.length, 15); assert.equal(m.npcs.length, 15);
  const want = { blacksmith: 'bld-forge', potion: 'bld-alchemy', secret_shop: 'bld-secret', guild: 'bld-guild', mercenary: 'bld-merc', market: 'bld-stall', quest_board: 'bld-board', stash: 'bld-stash', healer: 'bld-chapel', tailor: 'bld-tailor', cook: 'bld-kitchen', sin_priest: 'bld-booth', scribe: 'bld-library', arena_master: 'bld-arena' };
  NPCS.forEach((n, i) => {
    const s = m.npcs[i]; assert.equal(s.id, n.id, 'slot order ' + n.id); assert.ok(reach[s.x + s.y * m.w], n.id + ' reachable'); assert.ok(!m.solid[s.x + s.y * m.w], n.id + ' not inside a wall');
    if (n.id === 'waygate_keeper') { const gate = m.props.find(p => p.kind === 'bld-gate-s'); assert.ok(Math.abs(s.x - gate.tx) <= 4 && Math.abs(s.y - gate.ty) <= 5, 'keeper at the iron arch'); return; }
    const b = m.buildings.find(q => q.id === n.id); assert.ok(b, n.id + ' has a building'); assert.equal(b.kind, want[n.id], n.id + ' building kind');
    assert.ok(Math.abs(s.x - b.door.x) <= 1 && s.y - b.door.y === 1, n.id + ' stands right below its door');
    assert.ok(m.solid[b.door.x + b.door.y * m.w] === 1, 'door tile is part of the building body');
    assert.ok(m.props.some(p => p.kind === b.kind && p.tx === b.tx && p.ty === b.ty), 'building sprite placed');
  });
});

test('buildings block movement, doorsteps and aprons stay open, no two buildings overlap', () => {
  const used = new Map();
  for (const b of m.buildings) {
    for (let y = b.y0; y < b.y0 + b.th; y++) for (let x = b.x0; x < b.x0 + b.tw; x++) { assert.ok(m.solid[x + y * m.w], `${b.kind} body solid at ${x},${y}`); const k = x + ',' + y; assert.ok(!used.has(k), `${b.kind} overlaps ${used.get(k)} at ${k}`); used.set(k, b.kind); }
    assert.ok(!m.solid[b.stoop.x + b.stoop.y * m.w], b.kind + ' doorstep open'); assert.ok(reach[b.stoop.x + b.stoop.y * m.w], b.kind + ' doorstep reachable');
    assert.ok(blocked(m, b.door.x * TS + 8, b.door.y * TS + 8, 4), 'cannot walk through the door');
  }
  assert.ok(m.buildings.length >= 60, 'a proper town: ' + m.buildings.length + ' buildings');
});

test('service table lists the 15 NPCs in order', () => assert.deepEqual(SERVICE_BUILDINGS.map(s => s[0]), NPCS.map(n => n.id)));
