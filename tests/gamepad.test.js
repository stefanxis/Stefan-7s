import test from 'node:test';
import assert from 'node:assert/strict';
import { mapPad, pickFocus, deadzone, PAD } from '../src/game/gamepad.js';

const mk = (axes = [0, 0, 0, 0], down = []) => ({ axes, buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i), value: down.includes(i) ? 1 : 0 })) });
const none = Array(16).fill(false);

test('deadzone ignores drift and rescales', () => {
  assert.deepEqual(deadzone(0.1, 0.1), { x: 0, y: 0, m: 0 });
  const d = deadzone(1, 0); assert.ok(Math.abs(d.x - 1) < 1e-9);
  assert.ok(deadzone(0.5, 0).x > 0 && deadzone(0.5, 0).x < 0.5);
});
test('left stick moves, right stick aims, aim inactive in deadzone', () => {
  const a = mapPad(mk([0.9, 0, 0, -0.9]), none);
  assert.ok(a.move.x > 0.7 && a.move.y === 0); assert.ok(a.aim.active); assert.ok(Math.abs(a.aim.angle + Math.PI / 2) < 1e-6);
  assert.equal(mapPad(mk([0, 0, 0.1, 0.1]), none).aim.active, false);
});
test('attack on RT (analog) or RB', () => {
  assert.equal(mapPad(mk([0, 0, 0, 0], [PAD.RB]), none).attack, true);
  const p = mk(); p.buttons[PAD.RT] = { pressed: false, value: 0.8 }; assert.equal(mapPad(p, none).attack, true);
  p.buttons[PAD.RT] = { pressed: false, value: 0.1 }; assert.equal(mapPad(p, none).attack, false);
});
test('hotbar mapping and LB shift, edge only once', () => {
  const p = mk([0, 0, 0, 0], [PAD.B]); const a = mapPad(p, none); assert.deepEqual(a.actions, ['slot:0']);
  assert.deepEqual(mapPad(p, a.down).actions, []);
  assert.deepEqual(mapPad(mk([0, 0, 0, 0], [PAD.LB, PAD.B]), none).actions, ['slot:4']);
  assert.deepEqual(mapPad(mk([0, 0, 0, 0], [PAD.LB, PAD.LT]), none).actions, ['slot:7']);
  assert.deepEqual(mapPad(mk([0, 0, 0, 0], [PAD.Y]), none).actions, ['slot:2']);
});
test('A dodges; X interacts only when near something', () => {
  assert.deepEqual(mapPad(mk([0, 0, 0, 0], [PAD.A]), none).actions, ['dodge']);
  assert.deepEqual(mapPad(mk([0, 0, 0, 0], [PAD.X]), none, { nearInteract: true }).actions, ['interact']);
  assert.deepEqual(mapPad(mk([0, 0, 0, 0], [PAD.X]), none, { nearInteract: false }).actions, ['slot:1']);
});
test('start/back/dpad windows', () => {
  assert.deepEqual(mapPad(mk([0, 0, 0, 0], [PAD.START]), none).actions, ['menu']);
  assert.deepEqual(mapPad(mk([0, 0, 0, 0], [PAD.BACK]), none).actions, ['map']);
  assert.deepEqual(mapPad(mk([0, 0, 0, 0], [PAD.UP]), none).actions, ['win:skills']);
});
test('ui mode: nav dir, accept, back; no movement', () => {
  const a = mapPad(mk([0.9, 0, 0, 0], [PAD.DOWN, PAD.A]), none, { mode: 'ui' });
  assert.equal(a.navDir, 'down'); assert.deepEqual(a.actions, ['accept']); assert.equal(a.move.x, 0);
  assert.equal(mapPad(mk([0.9, 0.1, 0, 0]), none, { mode: 'ui' }).navDir, 'right');
  assert.deepEqual(mapPad(mk([0, 0, 0, 0], [PAD.B]), none, { mode: 'ui' }).actions, ['back']);
  assert.equal(mapPad(mk([0.3, 0, 0, 0]), none, { mode: 'ui' }).navDir, null);
});
test('pickFocus moves spatially', () => {
  const r = (l, t) => ({ l, t, r: l + 40, b: t + 20 });
  const rs = [r(0, 0), r(100, 0), r(0, 50), r(100, 50)];
  assert.equal(pickFocus(rs, 0, 'right'), 1); assert.equal(pickFocus(rs, 0, 'down'), 2);
  assert.equal(pickFocus(rs, 3, 'left'), 2); assert.equal(pickFocus(rs, 3, 'up'), 1);
  assert.equal(pickFocus(rs, 0, 'left'), 0); assert.equal(pickFocus(rs, -1, 'down'), 0); assert.equal(pickFocus([], 0, 'up'), -1);
});
test('analog stick magnitude scales walking speed (floor 0.25, cap 1)', async () => {
  const { analogSpeed } = await import('../src/game/gamepad.js');
  assert.equal(analogSpeed(1), 1); assert.equal(analogSpeed(0.05), 0.25); assert.equal(analogSpeed(0.6), 0.6);
  const half = mapPad(mk([0.6, 0, 0, 0]), none).move, full = mapPad(mk([1, 0, 0, 0]), none).move;
  assert.ok(analogSpeed(Math.hypot(half.x, half.y)) < analogSpeed(Math.hypot(full.x, full.y)));
});
