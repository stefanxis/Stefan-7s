import test from 'node:test'; import assert from 'node:assert/strict';
import { QualityController, Ring, levelFor, LEVELS } from '../src/game/perf.js';
import { VfxManager } from '../src/vfx/engine.js';
test('controller degrades on sustained slow frames and recovers with hysteresis', () => {
  const c = new QualityController({ windowN: 10, downWin: 2, upWin: 3 }); let ch = 0;
  for (let i = 0; i < 40; i++) ch += c.push(15, 30); assert.ok(c.offset >= 1 && ch >= 1);
  const hi = c.offset; for (let i = 0; i < 400; i++) c.push(3, 16.7); assert.ok(c.offset < hi);
  const d = new QualityController({ windowN: 10 }); for (let i = 0; i < 100; i++) d.push(3, 400); assert.equal(d.offset, 0, 'stalls ignored');
});
test('levelFor respects menu quality, adaptive flag and lowEnd', () => {
  assert.equal(levelFor({ quality: 'high' }, 0, false), 0); assert.equal(levelFor({ quality: 'low' }, 0, false), 2);
  assert.equal(levelFor({ quality: 'high', adaptiveQuality: false }, 3, false), 0); assert.equal(levelFor({ quality: 'high' }, 9, false), LEVELS.length - 1); assert.equal(levelFor({ quality: 'high' }, 0, true), 3);
});
test('Ring stats', () => { const r = new Ring(10); for (let i = 1; i <= 20; i++) r.push(i); const s = r.stats(); assert.equal(s.samples, 10); assert.equal(s.max, 20); });
test('particles are recycled through the pool and cap is respected', () => {
  const m = Object.create(VfxManager.prototype); Object.assign(m, { list: [], parts: [], timers: [], free: [], maxFx: 40, maxParts: 900, flash: 1, time: 0, stats: { drawn: 0 }, glow: true }); m.R = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })(); m.maxParts = 50; m.burst({ x: 1, y: 1, n: 200, life: 0.1, el: 'fire' }); assert.ok(m.parts.length <= 50);
  m.update(1); assert.equal(m.parts.length, 0); assert.ok(m.free.length > 0); const n = m.free.length; m.burst({ x: 1, y: 1, n: 5, el: 'fire' }); assert.equal(m.free.length, n - 5);
});
import { snapshotPositions, applyInterpolation, restoreInterpolation } from '../src/game/perf.js';
test('interpolated rendering: positions blend between fixed steps, snap on teleports, and restore exactly (H23)', () => {
  const g = { player: { x: 0, y: 0 }, monsters: [{ x: 100, y: 0 }], cam: { x: 0, y: 0 } }; snapshotPositions(g);
  g.player.x = 10; g.monsters[0].x = 110; g.cam.x = 10; applyInterpolation(g, 0.5);
  assert.equal(g.player.x, 5); assert.equal(g.monsters[0].x, 105); assert.equal(g.cam.x, 5);
  restoreInterpolation(g); assert.equal(g.player.x, 10); assert.equal(g.monsters[0].x, 110); assert.equal(g.cam.x, 10);
  snapshotPositions(g); g.player.x = 500; applyInterpolation(g, 0.5); assert.equal(g.player.x, 500, 'a teleport is not smeared');
});
