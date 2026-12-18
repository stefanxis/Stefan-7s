// Pure multi-select logic for the inventory / shop sell view. No DOM. Selection = Map<slotIndex, qty>.
// Locked, quest/key (canSellOrDelete) and empty slots are never selectable. Equipped items live outside inv.slots.
export const RARE_PLUS = 2; // Rare, Epic, Legendary, Mythic, Divine
export const BIG_VALUE = 5000; // total sell value that forces a confirmation
export const MAX_GROUND = 150; // ground-drop cap (items waiting on the floor)

export const canSelect = (inv, i) => !!inv.slots[i] && inv.canSellOrDelete(i).ok;
const clampQty = (inv, i, q) => { const s = inv.slots[i]; return s ? Math.max(1, Math.min(s.qty || 1, Math.floor(q) || 1)) : 0; };

/** toggle one slot; returns the same Map */
export function toggle(inv, sel, i) { if (sel.has(i)) sel.delete(i); else if (canSelect(inv, i)) sel.set(i, inv.slots[i].qty || 1); return sel; }
/** select the range anchor..i (inclusive) among visible+selectable slots */
export function selectRange(inv, sel, anchor, i, visible = () => true) {
  if (anchor == null || anchor < 0) return toggle(inv, sel, i);
  const [a, b] = anchor < i ? [anchor, i] : [i, anchor];
  for (let k = a; k <= b; k++) if (visible(k) && canSelect(inv, k) && !sel.has(k)) sel.set(k, inv.slots[k].qty || 1);
  return sel;
}
export function selectWhere(inv, sel, pred) { for (let i = 0; i < inv.slots.length; i++) if (canSelect(inv, i) && pred(inv.slots[i], i)) sel.set(i, inv.slots[i].qty || 1); return sel; }
export const selectAll = (inv, sel, visible = () => true) => selectWhere(inv, sel, (s, i) => visible(i));
export const selectNone = sel => { sel.clear(); return sel; };
export function invert(inv, sel, visible = () => true) { for (let i = 0; i < inv.slots.length; i++) { if (!visible(i)) continue; if (sel.has(i)) sel.delete(i); else if (canSelect(inv, i)) sel.set(i, inv.slots[i].qty || 1); } return sel; }
export const selectRarityAtMost = (inv, sel, max, visible = () => true) => selectWhere(inv, sel, (s, i) => visible(i) && (s.rarity || 0) <= max);
/** "junk": common (rarity 0) items that are not consumables */
export const selectJunk = (inv, sel, baseOf, visible = () => true) => selectWhere(inv, sel, (s, i) => visible(i) && (s.rarity || 0) === 0 && !['potion', 'food', 'scroll'].includes(baseOf(s)?.type));
export function setQty(inv, sel, i, q) { if (sel.has(i)) sel.set(i, clampQty(inv, i, q)); return sel; }
/** drop selections that became invalid (item moved, locked meanwhile, stack shrank) */
export function prune(inv, sel) { for (const [i, q] of [...sel]) { if (!canSelect(inv, i)) sel.delete(i); else if (q > inv.slots[i].qty) sel.set(i, inv.slots[i].qty || 1); } return sel; }

/** summary: count (slots), units, value (sell total), rare (rare+ slots), top rarity */
export function totals(inv, sel, priceOf) {
  let units = 0, value = 0, rare = 0, top = 0, n = 0;
  for (const [i, q] of sel) { const s = inv.slots[i]; if (!s) continue; n++; units += q; value += priceOf(s) * q; if ((s.rarity || 0) >= RARE_PLUS) rare++; top = Math.max(top, s.rarity || 0); }
  return { count: n, units, value, rare, top };
}
export const needsConfirm = t => t.rare > 0 || t.value >= BIG_VALUE;

/** Sell: removes stacks (partial allowed) and returns gold. Never touches locked/protected slots. */
export function sellSelected(inv, sel, priceOf) {
  let gold = 0, sold = 0, skipped = 0; const items = [];
  for (const [i, q] of [...sel].sort((a, b) => b[0] - a[0])) {
    const s = inv.slots[i]; if (!s || !canSelect(inv, i)) { skipped++; continue; }
    const price = priceOf(s), n = Math.min(q, s.qty || 1);
    const out = n >= (s.qty || 1) ? inv.discard(i).item : inv.remove(i, n);
    if (!out) { skipped++; continue; } gold += price * n; sold += n; items.push({ id: s.id, qty: n });
  }
  sel.clear(); return { gold, sold, skipped, items };
}

/** golden-angle spread of drop positions around (x,y) */
export function spreadPositions(n, x, y) { const r = []; for (let k = 0; k < n; k++) { const rad = 20 + 9 * Math.sqrt(k + 1) * 1.6, a = k * 2.399963; r.push({ x: x + Math.cos(a) * rad, y: y + Math.sin(a) * rad * 0.6 }); } return r; }
/** Drop on the ground via dropFn(inst,x,y). Obeys the ground cap: items beyond `room` stay in the bag (nothing lost). */
export function dropSelected(inv, sel, { dropFn, x, y, room = MAX_GROUND }) {
  let dropped = 0, kept = 0; const order = [...sel].sort((a, b) => a[0] - b[0]); const pos = spreadPositions(Math.min(order.length, Math.max(0, room)), x, y); let k = 0; const items = [];
  for (const [i, q] of order) {
    const s = inv.slots[i]; if (!s || !canSelect(inv, i)) { kept++; continue; }
    if (k >= room) { kept++; continue; }
    const n = Math.min(q, s.qty || 1); const out = n >= (s.qty || 1) ? inv.discard(i).item : inv.remove(i, n);
    if (!out) { kept++; continue; } const p = pos[k++]; dropFn(out, p.x, p.y); dropped += n; items.push({ id: s.id, qty: n });
  }
  sel.clear(); return { dropped, kept, items };
}
