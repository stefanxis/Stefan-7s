/* systems/inventory.js — bag, stash, equipment.
 * API:
 *   new Inventory({slots=60,maxWeight=200,stashSlots=120,data})
 *     add(inst)->{ok,added,left,reason?}  remove(slot,qty=1)->inst|null  removeById(id,qty)->removed qty
 *     count(id) has(id,qty) get(slot) find(query,lang)->slots[]  sort(mode='type'|'rarity'|'name'|'power')
 *     lock(slot,bool) canSellOrDelete(slot)  discard(slot) sell via canSellOrDelete only
 *     totalWeight() freeSlots()  toStash(slot) fromStash(stashSlot)  gold(number field)  toJSON()/Inventory.fromJSON(o,data)
 *   new Equipment({data}) equip(inst,{slot,char})->{ok,reason?,replaced?} unequip(slot)->inst|null  get(slot) toJSON/fromJSON
 *   SLOTS, slotsForItem(base)
 */
import { getGameData, itemBase } from './data.js';
import { itemPower } from './loot.js';

export const SLOTS = ['weapon','helmet','armor','gloves','boots','belt','ring1','ring2','amulet'];
export function slotsForItem(base) {
  if (!base) return [];
  if (base.type === 'ring') return ['ring1', 'ring2'];
  return SLOTS.includes(base.type) ? [base.type] : (base.slot && SLOTS.includes(base.slot) ? [base.slot] : []);
}
const TYPE_ORDER = ['weapon','helmet','armor','gloves','boots','belt','ring','amulet','potion','food','scroll','gem','rune','card','material','key','recipe','misc'];

export class Inventory {
  constructor(o = {}) {
    this.size = o.slots || 60; this.maxWeight = o.maxWeight || 200; this.stashSize = o.stashSlots || 120;
    this.data = o.data || null;
    this.slots = new Array(this.size).fill(null); this.stash = new Array(this.stashSize).fill(null);
    this.locked = {}; // uid -> true
    this.gold = 0;
  }
  _b(id) { return itemBase(id, this.data || getGameData()) || { weight: 1, stack: 1, type: 'misc' }; }
  _stackMax(inst) { const b = this._b(inst.id); const eq = ['weapon','helmet','armor','gloves','boots','belt','ring','amulet'].includes(b.type); return eq ? 1 : Math.max(1, b.stack || 1); }
  totalWeight() { let w = 0; for (const it of this.slots) if (it) w += (this._b(it.id).weight || 0) * it.qty; return Math.round(w * 100) / 100; }
  freeSlots() { return this.slots.filter(x => !x).length; }
  get(i) { return this.slots[i] || null; }
  add(inst) {
    inst = { ...inst, qty: inst.qty || 1 };
    const b = this._b(inst.id), smax = this._stackMax(inst);
    const unit = b.weight || 0; let left = inst.qty, added = 0;
    const room = unit > 0 ? Math.floor((this.maxWeight - this.totalWeight()) / unit) : Infinity;
    if (room <= 0) return { ok: false, added: 0, left, reason: 'weight' };
    let allowed = Math.min(left, room);
    const total = allowed;
    if (smax > 1) for (let i = 0; i < this.size && allowed > 0; i++) {
      const s = this.slots[i];
      if (s && s.id === inst.id && s.rarity === inst.rarity && s.qty < smax && !(s.affixes && s.affixes.length)) { const n = Math.min(allowed, smax - s.qty); s.qty += n; allowed -= n; added += n; }
    }
    while (allowed > 0) {
      const i = this.slots.indexOf(null); if (i < 0) break;
      const n = Math.min(allowed, smax);
      this.slots[i] = { ...inst, qty: n, uid: (added === 0 && n === inst.qty) ? inst.uid : inst.uid + '_' + i, affixes: inst.affixes || [], sockets: inst.sockets || [] };
      allowed -= n; added += n;
    }
    left = inst.qty - added;
    return { ok: left === 0, added, left, reason: left ? (added < total ? 'full' : 'weight') : undefined };
  }
  remove(slot, qty = 1) {
    const s = this.slots[slot]; if (!s) return null;
    if (this.locked[s.uid] && !this._force) return null;
    if (qty >= s.qty) { this.slots[slot] = null; return s; }
    s.qty -= qty; return { ...s, qty, uid: s.uid + '_s' };
  }
  count(id) { let n = 0; for (const s of this.slots) if (s && s.id === id) n += s.qty; return n; }
  has(id, qty = 1) { return this.count(id) >= qty; }
  removeById(id, qty = 1) {
    if (this.count(id) < qty) return 0; let need = qty;
    for (let i = this.size - 1; i >= 0 && need > 0; i--) { const s = this.slots[i]; if (s && s.id === id && !this.locked[s.uid]) { const n = Math.min(need, s.qty); s.qty -= n; need -= n; if (!s.qty) this.slots[i] = null; } }
    return qty - need;
  }
  lock(slot, v = true) { const s = this.slots[slot]; if (!s) return false; if (v) this.locked[s.uid] = true; else delete this.locked[s.uid]; return true; }
  isLocked(slot) { const s = this.slots[slot]; return !!(s && this.locked[s.uid]); }
  canSellOrDelete(slot) { const s = this.slots[slot]; if (!s) return { ok: false, reason: 'empty' }; if (this.locked[s.uid]) return { ok: false, reason: 'locked' }; const b = this._b(s.id); if (b.type === 'key' || (b.tags || []).includes('quest')) return { ok: false, reason: 'protected' }; return { ok: true }; }
  discard(slot) { const c = this.canSellOrDelete(slot); if (!c.ok) return c; const it = this.slots[slot]; this.slots[slot] = null; return { ok: true, item: it }; }
  find(query, lang = 'en') {
    const q = String(query || '').toLowerCase(); const r = [];
    this.slots.forEach((s, i) => { if (!s) return; const b = this._b(s.id); const name = ((b.name && (b.name[lang] || b.name.en)) || s.id).toLowerCase(); if (!q || name.includes(q) || s.id.toLowerCase().includes(q) || (b.type || '') === q || (b.tags || []).some(t => t.includes(q))) r.push(i); });
    return r;
  }
  sort(mode = 'type') {
    const items = this.slots.filter(Boolean);
    const key = it => { const b = this._b(it.id); return mode === 'rarity' ? -it.rarity : mode === 'name' ? (b.name && b.name.en) || it.id : mode === 'power' ? -itemPower(it, this.data || getGameData()) : TYPE_ORDER.indexOf(b.type) + (-it.rarity / 10); };
    items.sort((a, b) => { const ka = key(a), kb = key(b); return ka < kb ? -1 : ka > kb ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0; });
    this.slots = items.concat(new Array(this.size - items.length).fill(null)); // stacks of same id merge
    this._merge();
  }
  _merge() {
    const items = this.slots.filter(Boolean), out = [];
    for (const it of items) { const m = this._stackMax(it); const t = m > 1 && out.find(o => o.id === it.id && o.rarity === it.rarity && o.qty < m && !(o.affixes && o.affixes.length)); if (t) { const n = Math.min(m - t.qty, it.qty); t.qty += n; it.qty -= n; if (it.qty) out.push(it); } else out.push(it); }
    this.slots = out.concat(new Array(this.size - out.length).fill(null));
  }
  toStash(slot) { const s = this.slots[slot]; if (!s || this.locked[s.uid] && false) return false; const j = this.stash.indexOf(null); if (j < 0) return false; this.stash[j] = s; this.slots[slot] = null; return true; }
  fromStash(j) { const s = this.stash[j]; if (!s) return false; const r = this.add(s); if (r.ok) { this.stash[j] = null; return true; } if (r.added) s.qty = r.left; return false; }
  toJSON() { return { size: this.size, maxWeight: this.maxWeight, stashSize: this.stashSize, slots: this.slots, stash: this.stash, locked: this.locked, gold: this.gold }; }
  static fromJSON(o, data) { const v = new Inventory({ slots: o.size, maxWeight: o.maxWeight, stashSlots: o.stashSize, data }); v.slots = (o.slots || []).slice(0, v.size).concat(new Array(Math.max(0, v.size - (o.slots || []).length)).fill(null)); v.stash = (o.stash || []).slice(0, v.stashSize).concat(new Array(Math.max(0, v.stashSize - (o.stash || []).length)).fill(null)); v.locked = { ...(o.locked || {}) }; v.gold = o.gold || 0; return v; }
}

export class Equipment {
  constructor(o = {}) { this.data = o.data || null; this.slots = {}; for (const s of SLOTS) this.slots[s] = null; }
  get(s) { return this.slots[s] || null; }
  equip(inst, opts = {}) {
    const base = itemBase(inst.id, this.data || getGameData());
    if (!base) return { ok: false, reason: 'unknown' };
    const allowed = slotsForItem(base); if (!allowed.length) return { ok: false, reason: 'not-equippable' };
    let slot = opts.slot || allowed.find(s => !this.slots[s]) || allowed[0];
    if (!allowed.includes(slot)) return { ok: false, reason: 'wrong-slot' };
    const ch = opts.char;
    if (ch) {
      if ((inst.lvl || base.lvl || 1) > (ch.lvl || 1) + (opts.levelSlack || 0)) return { ok: false, reason: 'level' };
      if (base.cls && base.cls.length && ch.cls && ![].concat(base.cls).includes(ch.cls)) return { ok: false, reason: 'class' };
    }
    const replaced = this.slots[slot]; this.slots[slot] = inst; return { ok: true, slot, replaced };
  }
  unequip(slot) { const it = this.slots[slot]; this.slots[slot] = null; return it || null; }
  toJSON() { return { ...this.slots }; }
  static fromJSON(o, data) { const e = new Equipment({ data }); for (const s of SLOTS) e.slots[s] = (o && o[s]) || null; return e; }
}
