import test from 'node:test';
import assert from 'node:assert/strict';
import { placeLabels, labelPrio, MAX_ROWS } from '../src/systems/labelstack.js';

const mk = (id, x, y, over = {}) => ({ key: id, o: {}, x, y, w: 40, h: 8, prio: 2, ...over });

test('overlapping labels stack into distinct rows, none overlap', () => {
  const c = Array.from({ length: 4 }, (_, i) => mk('a' + i, 100 + i * 5, 50, { prio: 2 + i * 0.1 }));
  placeLabels(c, 0, { crowd: 99 });
  const ys = c.map(q => 50 + q.o._lblDy); assert.equal(new Set(ys).size, 4);
  for (const q of c) assert.equal(q.o._lblHide, false);
});
test('deterministic: same input same output regardless of input order', () => {
  const base = () => Array.from({ length: 6 }, (_, i) => mk('k' + i, 100 + i * 3, 50, { prio: 2 }));
  const a = base(), b = base().reverse(); placeLabels(a, 0, { crowd: 99 }); placeLabels(b, 0, { crowd: 99 });
  const m = L => Object.fromEntries(L.map(q => [q.key, q.o._lblDy + '/' + q.o._lblHide]));
  assert.deepEqual(m(a), m(b));
});
test('priority: party and targeted take row 0 and are never hidden', () => {
  const c = Array.from({ length: 12 }, (_, i) => mk('n' + i, 100, 50, { prio: labelPrio({ dist: 100 + i }) }));
  const party = mk('party', 100, 50, { prio: labelPrio({ party: true, dist: 900 }), force: true }); c.push(party);
  placeLabels(c, 0);
  assert.equal(party.o._lblDy, 0); assert.equal(party.o._lblHide, false);
  assert.ok(c.filter(q => q.o._lblHide).length > 0, 'crowded scene hides some labels');
  assert.ok(c.filter(q => !q.o._lblHide).length <= MAX_ROWS + 1);
});
test('crowd: only the highest priority labels are kept when crowded', () => {
  const c = Array.from({ length: 14 }, (_, i) => mk('s' + i, i * 60, 50, { prio: 2 + i * 0.01 })); // none overlap
  placeLabels(c, 0, { crowd: 7, keep: 10 });
  assert.equal(c.filter(q => !q.o._lblHide).length, 10);
  assert.ok(c[13].o._lblHide && !c[0].o._lblHide);
});
test('hysteresis: row drops only after the hold time', () => {
  const a = mk('a', 100, 50, { prio: 2 }), b = mk('b', 100, 50, { prio: 3 });
  placeLabels([a, b], 0, { crowd: 99 }); assert.equal(b.o._lblDy, -8);
  b.x = 300; placeLabels([a, b], 0.1, { crowd: 99 }); assert.equal(b.o._lblDy, -8, 'held');
  placeLabels([a, b], 1.0, { crowd: 99 }); assert.equal(b.o._lblDy, 0, 'released');
});
