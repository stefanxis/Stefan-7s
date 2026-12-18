import test from 'node:test';
import assert from 'node:assert/strict';
import { FIXTURE_DATA as D } from '../src/systems/fixtures.js';
import { Inventory } from '../src/systems/inventory.js';
import * as S from '../src/systems/invsel.js';

const mk = () => {
  const inv = new Inventory({ slots: 12, maxWeight: 9999, data: D });
  const put = (i, id, qty, rarity, uid) => { inv.slots[i] = { id, qty, rarity, uid: uid || 'u' + i }; };
  put(0, 'iron-sword', 1, 0); put(1, 'steel-helm', 1, 2); put(2, 'mat-bone', 40, 0); put(3, 'hp-potion', 5, 0);
  put(4, 'doom-blade', 1, 5); put(5, 'quest-key', 1, 0); put(6, 'gold-ring', 1, 1); put(8, 'ruby', 3, 3);
  return inv;
};
const price = s => 10 * (1 + (s.rarity || 0));
const baseOf = s => D.ITEM_BY_ID[s.id];

test('toggle selects whole stack, never empty/locked/protected', () => {
  const inv = mk(), sel = new Map(); inv.lock(1, true);
  S.toggle(inv, sel, 2); assert.equal(sel.get(2), 40);
  S.toggle(inv, sel, 2); assert.equal(sel.size, 0);
  S.toggle(inv, sel, 1); S.toggle(inv, sel, 5); S.toggle(inv, sel, 7); assert.equal(sel.size, 0);
});
test('range select skips locked and hidden slots', () => {
  const inv = mk(), sel = new Map(); inv.lock(2, true);
  S.toggle(inv, sel, 0); S.selectRange(inv, sel, 0, 4, i => i !== 3);
  assert.deepEqual([...sel.keys()].sort(), [0, 1, 4]);
  const s2 = new Map(); S.selectRange(inv, s2, 6, 4); assert.deepEqual([...s2.keys()].sort(), [4, 6]); // reverse order
  const s3 = new Map(); S.selectRange(inv, s3, -1, 6); assert.deepEqual([...s3.keys()], [6]);
});
test('select all / none / invert respect locks and filter', () => {
  const inv = mk(), sel = new Map(); inv.lock(4, true);
  S.selectAll(inv, sel, i => i < 7); assert.deepEqual([...sel.keys()].sort(), [0, 1, 2, 3, 6]);
  S.invert(inv, sel); assert.deepEqual([...sel.keys()].sort(), [8]); // 4 locked, 5 protected, rest toggled off
  S.selectNone(sel); assert.equal(sel.size, 0);
});
test('rarity helper and junk helper', () => {
  const inv = mk(), sel = new Map();
  S.selectRarityAtMost(inv, sel, 1); assert.deepEqual([...sel.keys()].sort(), [0, 2, 3, 6]);
  const j = new Map(); S.selectJunk(inv, j, baseOf); assert.deepEqual([...j.keys()].sort(), [0, 2]); // potion excluded
  inv.lock(0, true); const j2 = new Map(); S.selectJunk(inv, j2, baseOf); assert.deepEqual([...j2.keys()], [2]);
});
test('totals, rare count and confirm rule', () => {
  const inv = mk(), sel = new Map(); S.toggle(inv, sel, 0); S.toggle(inv, sel, 2);
  let t = S.totals(inv, sel, price); assert.deepEqual([t.count, t.units, t.value, t.rare], [2, 41, 410, 0]); assert.equal(S.needsConfirm(t), false);
  S.toggle(inv, sel, 4); t = S.totals(inv, sel, price); assert.equal(t.rare, 1); assert.equal(t.top, 5); assert.equal(S.needsConfirm(t), true);
  S.setQty(inv, sel, 2, 10); assert.equal(S.totals(inv, sel, price).units, 12);
  assert.equal(S.needsConfirm({ rare: 0, value: S.BIG_VALUE }), true);
});
test('setQty clamps; prune removes locked after selection', () => {
  const inv = mk(), sel = new Map(); S.toggle(inv, sel, 2);
  S.setQty(inv, sel, 2, 999); assert.equal(sel.get(2), 40); S.setQty(inv, sel, 2, 0); assert.equal(sel.get(2), 1);
  inv.lock(2, true); S.prune(inv, sel); assert.equal(sel.size, 0);
});
test('sell: gold, partial stack, locked untouched', () => {
  const inv = mk(), sel = new Map(); S.toggle(inv, sel, 0); S.toggle(inv, sel, 2); S.setQty(inv, sel, 2, 15); S.toggle(inv, sel, 4);
  inv.lock(4, true); // locked after selecting: must be skipped, not sold
  const r = S.sellSelected(inv, sel, price);
  assert.equal(r.gold, 10 + 150); assert.equal(r.sold, 16); assert.equal(r.skipped, 1);
  assert.equal(inv.slots[0], null); assert.equal(inv.slots[2].qty, 25); assert.ok(inv.slots[4]); assert.equal(sel.size, 0);
});
test('drop: whole stack, partial stack, spread positions, nothing lost', () => {
  const inv = mk(), sel = new Map(), got = []; S.toggle(inv, sel, 0); S.toggle(inv, sel, 2); S.setQty(inv, sel, 2, 10);
  const r = S.dropSelected(inv, sel, { dropFn: (it, x, y) => got.push({ it, x, y }), x: 100, y: 100 });
  assert.equal(r.dropped, 11); assert.equal(got.length, 2); assert.equal(got[1].it.qty, 10); assert.equal(inv.slots[2].qty, 30);
  assert.notDeepEqual([got[0].x, got[0].y], [got[1].x, got[1].y]);
  const pos = S.spreadPositions(30, 0, 0); assert.equal(new Set(pos.map(p => p.x.toFixed(1) + ',' + p.y.toFixed(1))).size, 30);
});
test('drop obeys ground cap: excess stays in bag', () => {
  const inv = mk(), sel = new Map(), got = []; S.selectAll(inv, sel);
  const n = sel.size; const r = S.dropSelected(inv, sel, { dropFn: it => got.push(it), x: 0, y: 0, room: 3 });
  assert.equal(got.length, 3); assert.equal(r.kept, n - 3);
  assert.equal(inv.slots.filter(Boolean).length, 8 - 3); // nothing destroyed
  const total = inv.slots.filter(Boolean).length + got.length; assert.equal(total, 8);
});
