// Big-map tests: sizes are read from data (never hardcoded), every map generates deterministically, portals / waypoint / NPC slots are reachable
// from the start tile, and fog-of-war saves round-trip and migrate from the legacy 80x60 format.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MAPS, OLD_SIZE, DUNGEON_SIZE } from '../src/data/maps.js';
import { buildMap, TS } from '../src/game/worldgen.js';
import { generateDungeon } from '../src/systems/dungeon.js';
import { hashStr } from '../src/core/rng.js';
import { packFog, unpackFog, packBits } from '../src/ui/prefs.js';

const build = def => buildMap(def, { dungeon: def.kind === 'dungeon' ? generateDungeon(def.seed || hashStr(def.id), { size: DUNGEON_SIZE, theme: def.biome, w: def.w, h: def.h }) : null });
const reach = m => { const d = new Uint8Array(m.w * m.h), q = [(m.start.x / TS | 0) + (m.start.y / TS | 0) * m.w]; d[q[0]] = 1; for (let i = 0; i < q.length; i++) { const c = q[i], x = c % m.w, y = c / m.w | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= m.w || ny >= m.h) continue; const j = nx + ny * m.w; if (!d[j] && !m.solid[j]) { d[j] = 1; q.push(j); } } } return d; };
const near = (m, d, x, y) => { for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < m.w && Y < m.h && d[X + Y * m.w]) return true; } return false; };

test('every map kind is larger than its original footprint and sizeK matches the area ratio', () => {
  for (const m of MAPS) { const [ow, oh] = OLD_SIZE[m.kind]; assert.ok(m.w >= ow && m.h >= oh, m.id); if (m.kind === 'field') { assert.ok(m.w >= ow * 2.5 && m.h >= oh * 2.5, m.id); assert.ok(Math.abs(m.sizeK - (m.w * m.h) / (ow * oh)) < 1e-9); } }
  assert.ok(MAPS.filter(m => m.kind === 'field').every(m => m.waypoint.x < m.w && m.waypoint.y < m.h));
});

test('maps generate deterministically and keep portals, waypoint and NPC slots reachable', () => {
  for (const def of MAPS.filter((m, i) => i % 3 === 0 || m.kind === 'city' || m.kind === 'dungeon')) {
    const a = build(def), b = build(def); assert.deepEqual(a.start, b.start, def.id); assert.equal(a.props.length, b.props.length, def.id); assert.ok(a.w >= def.w && a.h >= def.h, def.id);
    const d = reach(a);
    for (const p of a.portals) assert.ok(near(a, d, p.x, p.y), def.id + ' portal ' + p.to);
    for (const p of a.props) if (p.waypoint) assert.ok(near(a, d, p.tx, p.ty), def.id + ' waypoint');
    for (const n of a.npcs) assert.ok(near(a, d, n.x, n.y), def.id + ' npc slot');
  }
});

test('fog packing: v2 round trip, legacy 80x60 saves remap onto the bigger grid, saves stay small', () => {
  const [lw, lh] = OLD_SIZE.field, old = new Uint8Array(lw * lh); for (let y = 10; y < 30; y++) for (let x = 20; x < 40; x++) old[x + y * lw] = 1;
  const f = MAPS.find(m => m.kind === 'field'), mig = unpackFog(packBits(old), f.w, f.h); // legacy string = plain packed bits
  assert.equal(mig.length, f.w * f.h); const kx = f.w / lw, ky = f.h / lh;
  assert.equal(mig[Math.floor(25 * kx + kx / 2) + Math.floor(20 * ky + ky / 2) * f.w], 1); assert.equal(mig[3 + 3 * f.w], 0);
  const bits = new Uint8Array(f.w * f.h); for (let i = 0; i < bits.length; i += 3) bits[i] = (i >> 7) & 1;
  const s = packFog(bits, f.w, f.h); assert.deepEqual([...unpackFog(s, f.w, f.h)], [...bits]);
  const half = new Uint8Array(f.w * f.h).fill(0); for (let i = 0; i < half.length / 3; i++) half[i] = 1; assert.ok(packFog(half, f.w, f.h).length < 1500, 'RLE keeps explored-region saves tiny');
});
