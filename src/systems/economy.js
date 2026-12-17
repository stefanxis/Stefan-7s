/* systems/economy.js — Ledger (bounded money supply), Market (listings, price index), Shop pricing, sinks.
 * API:
 *   new Ledger({cap=5_000_000}) mint(amount,reason)->granted (scaled down as supply nears cap) sink(amount,reason) supply minted sunk byReason
 *   new Market({basePrices:{id:price}, ledger, maxListings=400, feeRate=0.05})
 *     list(sellerId,itemId,qty,price?)->{ok,id} buy(buyerId,listingId,wallet{gold})->{ok,paid,fee} priceIndex(itemId) quote(itemId) tick(dt)
 *     supplyDemand(itemId)->{supply,demand,index}  recordDemand(itemId,n) aiTrade(agents,rngFn,{steps}) -> trades count
 *     toJSON()/Market.fromJSON(o,ledger)
 *   Shop: buyPrice(base,{rep,discount,market}) sellPrice(base,{...}) repairCost(base,durLost,lvl) PRICE_BOUNDS
 *   Sinks: repairCost, enhance gold (crafting.enhanceCost), market fee, mercenary wages, listing fee
 */
import { clamp } from './data.js';

export const PRICE_BOUNDS = { min: 0.5, max: 3.0 }; // multiples of base price
export const NPC_SELL_RATE = 0.25;   // player sells to NPC at 25% of base
export const PLAYER_SELLER = 'player';
export const NPC_BUY_MARKUP = 1.25;  // player buys from NPC at 125%

export class Ledger {
  constructor(o = {}) { this.cap = o.cap || 5000000; this.supply = o.supply || 0; this.minted = 0; this.sunk = 0; this.byReason = {}; }
  mint(amount, reason = 'mint') {
    amount = Math.max(0, Math.floor(amount)); if (!amount) return 0;
    const room = Math.max(0, 1 - this.supply / this.cap);           // taper to 0 at cap
    const g = Math.min(Math.floor(amount * room), Math.max(0, this.cap - this.supply));
    this.supply += g; this.minted += g; this.byReason['+' + reason] = (this.byReason['+' + reason] || 0) + g; return g;
  }
  sink(amount, reason = 'sink') { amount = Math.max(0, Math.floor(amount)); const g = Math.min(amount, this.supply); this.supply -= g; this.sunk += g; this.byReason['-' + reason] = (this.byReason['-' + reason] || 0) + g; return g; }
  toJSON() { return { cap: this.cap, supply: this.supply, minted: this.minted, sunk: this.sunk, byReason: this.byReason }; }
  static fromJSON(o) { const l = new Ledger({ cap: o.cap, supply: o.supply }); l.minted = o.minted || 0; l.sunk = o.sunk || 0; l.byReason = o.byReason || {}; return l; }
}

export class Shop {
  static buyPrice(base, o = {}) { const p = (base.price || 1) * NPC_BUY_MARKUP * (1 - clamp(o.discount || 0, 0, 0.3)) * (1 - clamp((o.rep || 0) / 1000, 0, 0.1)); return Math.max(1, Math.round(p * (o.mult || 1))); }
  static sellPrice(base, o = {}) { const p = (base.price || 1) * NPC_SELL_RATE * (1 + (o.rarity || 0) * 0.05) * (1 + (o.enh || 0) * 0.1); return Math.max(1, Math.round(p)); }
  static repairCost(base, durLost = 0, lvl = 1) { return Math.max(0, Math.round(((base.price || 10) * 0.02 + lvl * 0.5) * durLost)); }
}
export const repairCost = Shop.repairCost;

export class Market {
  constructor(o = {}) {
    this.base = o.basePrices || {}; this.ledger = o.ledger || new Ledger();
    this.maxListings = o.maxListings || 400; this.feeRate = o.feeRate != null ? o.feeRate : 0.05; this.listingFee = o.listingFee != null ? o.listingFee : 0.01;
    this.listings = []; this.nextId = 1; this.proceeds = {}; this.returned = []; this.index = {}; this.demand = {}; this.volume = {}; this.time = 0; this.log = []; this.maxLog = 100;
  }
  _base(id) { return this.base[id] || 10; }
  priceIndex(id) { return this.index[id] != null ? this.index[id] : 1; }
  quote(id) { return Math.max(1, Math.round(this._base(id) * clamp(this.priceIndex(id), PRICE_BOUNDS.min, PRICE_BOUNDS.max))); }
  supplyOf(id) { let n = 0; for (const l of this.listings) if (l.itemId === id) n += l.qty; return n; }
  supplyDemand(id) { const s = this.supplyOf(id), d = this.demand[id] || 0; return { supply: s, demand: d, index: this.priceIndex(id) }; }
  recordDemand(id, n = 1) { this.demand[id] = (this.demand[id] || 0) + n; }
  _log(e) { this.log.push(e); if (this.log.length > this.maxLog) this.log.shift(); }
  list(sellerId, itemId, qty, price, wallet) {
    qty = Math.floor(qty); if (!(qty > 0)) return { ok: false, reason: 'qty' };
    if (price != null && !Number.isFinite(price)) price = null;
    if (this.listings.length >= this.maxListings) { return { ok: false, reason: 'market-full' }; }
    const q = this.quote(itemId); const unit = clamp(price != null ? Math.round(price) : q, Math.ceil(this._base(itemId) * PRICE_BOUNDS.min), Math.floor(this._base(itemId) * PRICE_BOUNDS.max));
    const fee = Math.ceil(unit * qty * this.listingFee);
    if (wallet) { if (wallet.gold < fee) return { ok: false, reason: 'fee' }; wallet.gold -= fee; this.ledger.sink(fee, 'listing-fee'); }
    const l = { id: this.nextId++, sellerId, itemId, qty, unit, t: this.time }; this.listings.push(l); this._log({ t: this.time, e: 'list', itemId, qty, unit }); return { ok: true, id: l.id, unit };
  }
  buy(buyerId, listingId, wallet, qty) {
    const i = this.listings.findIndex(l => l.id === listingId); if (i < 0) return { ok: false, reason: 'gone' };
    const l = this.listings[i]; qty = Math.floor(Math.min(qty || l.qty, l.qty)); if (!(qty > 0)) return { ok: false, reason: 'qty' }; const cost = l.unit * qty;
    if (wallet.gold < cost) return { ok: false, reason: 'gold' };
    const fee = Math.ceil(cost * this.feeRate);
    wallet.gold -= cost; this.ledger.sink(fee, 'market-fee');
    l.qty -= qty; if (l.qty <= 0) this.listings.splice(i, 1);
    this.volume[l.itemId] = (this.volume[l.itemId] || 0) + qty; this.recordDemand(l.itemId, qty);
    this._log({ t: this.time, e: 'buy', itemId: l.itemId, qty, unit: l.unit });
    if (l.sellerId === PLAYER_SELLER && buyerId !== PLAYER_SELLER) this.proceeds[l.sellerId] = (this.proceeds[l.sellerId] || 0) + (cost - fee);   // sold by an AI trader: paid out when the player collects
    return { ok: true, paid: cost, fee, sellerGets: cost - fee, sellerId: l.sellerId, itemId: l.itemId, qty };
  }
  /** gold from the player's listings that AI traders bought, and items from player listings that expired. Clears both. */
  takePlayerMail(id = PLAYER_SELLER) { const gold = this.proceeds[id] || 0; delete this.proceeds[id]; const items = this.returned.filter(r => r.sellerId === id); this.returned = this.returned.filter(r => r.sellerId !== id); return { gold, items }; }
  cheapest(itemId) { let b = null; for (const l of this.listings) if (l.itemId === itemId && (!b || l.unit < b.unit)) b = l; return b; }
  /** price index follows supply/demand with mean reversion; bounded. dt in seconds of game time. */
  tick(dt = 60) {
    this.time += dt;
    const ids = new Set([...Object.keys(this.index), ...Object.keys(this.demand), ...this.listings.map(l => l.itemId)]);
    for (const id of ids) {
      const s = this.supplyOf(id), d = this.demand[id] || 0;
      let ix = this.priceIndex(id);
      const pressure = (d - s * 0.5) / (d + s * 0.5 + 5);   // -1..1
      ix += pressure * 0.05; ix += (1 - ix) * 0.03;         // reversion
      this.index[id] = clamp(ix, PRICE_BOUNDS.min, PRICE_BOUNDS.max);
      this.demand[id] = d * 0.8; if (this.demand[id] < 0.05) delete this.demand[id];
    }
    // listings expire after 3 game-days (goods returned to market sink conceptually)
    const exp = this.time - 3 * 86400; for (const l of this.listings) if (l.t < exp && l.sellerId === PLAYER_SELLER) this.returned.push({ sellerId: l.sellerId, itemId: l.itemId, qty: l.qty }); this.listings = this.listings.filter(l => l.t >= exp);
    for (const id of Object.keys(this.index)) if (Math.abs(this.index[id] - 1) < 0.001 && !this.demand[id] && !this.supplyOf(id)) delete this.index[id];
  }
  /** AI traders: agents = [{gold, inv:{id:qty}, personality?:{greed}}]. Zero-sum except fees (sink). Returns trades made. */
  aiTrade(agents, rngFn, o = {}) {
    let trades = 0; const steps = o.steps || 10; const ids = Object.keys(this.base);
    for (let s = 0; s < steps && agents.length > 1; s++) {
      const a = rngFn.pick(agents);
      if (rngFn.chance(0.5)) { // sell something owned
        const owned = Object.keys(a.inv || {}).filter(k => a.inv[k] > 0); if (!owned.length) continue;
        const id = rngFn.pick(owned); const q = Math.min(a.inv[id], rngFn.int(1, 5));
        const r = this.list(a.id, id, q, null, a); if (r.ok) { a.inv[id] -= q; trades++; }
      } else { // buy
        if (!ids.length) continue; const id = rngFn.pick(ids); this.recordDemand(id, 1); const l = this.cheapest(id);
        if (l && l.sellerId !== a.id && a.gold >= l.unit) {
          const held = Object.values(a.inv || {}).reduce((x, y) => x + y, 0); const room = (o.invCap || Infinity) - held; if (room <= 0) continue; const qty = Math.min(l.qty, Math.max(1, Math.floor(a.gold / l.unit / 4)), 5, room); const r = this.buy(a.id, l.id, a, qty);
          if (r.ok) { a.inv = a.inv || {}; a.inv[id] = (a.inv[id] || 0) + qty; const seller = agents.find(x => x.id === r.sellerId); if (seller) seller.gold += r.sellerGets; else if (r.sellerId !== PLAYER_SELLER) this.ledger.sink(r.sellerGets, 'orphan'); trades++; }
        }
      }
    }
    return trades;
  }
  toJSON() { return { base: this.base, maxListings: this.maxListings, feeRate: this.feeRate, listings: this.listings, nextId: this.nextId, index: this.index, demand: this.demand, volume: this.volume, time: this.time, log: this.log, proceeds: this.proceeds, returned: this.returned }; }
  static fromJSON(o, ledger) { const m = new Market({ basePrices: o.base, ledger, maxListings: o.maxListings, feeRate: o.feeRate }); m.listings = o.listings || []; m.nextId = o.nextId || 1; m.index = o.index || {}; m.demand = o.demand || {}; m.volume = o.volume || {}; m.time = o.time || 0; m.log = o.log || []; m.proceeds = o.proceeds || {}; m.returned = o.returned || []; return m; }
}

/* ---------------- WP4: repair sink + second/third currency ---------------- */
import { maxDur, durOf, restoreDur, isEquipType } from './loot.js';
import { itemBase } from './data.js';
export const REPAIR_RARITY_MULT = [1, 1.2, 1.5, 2, 3, 4.5, 7];
/** gold cost to restore one instance to full durability (0 if already full / not equipment). */
export function repairQuote(inst, data) {
  const b = itemBase(inst.id, data); if (!b || !isEquipType(b.type)) return 0;
  const lost = maxDur(inst) - durOf(inst); if (lost <= 0) return 0;
  return Math.max(1, Math.round(Shop.repairCost(b, lost, inst.lvl || b.lvl || 1) * (REPAIR_RARITY_MULT[inst.rarity | 0] || 1) * 0.35));
}
/** repair an instance with gold from wallet {gold}; sink recorded in ledger. */
export function repairInst(inst, wallet, ledger, data) {
  const c = repairQuote(inst, data); if (!c) return { ok: false, reason: 'full' }; if ((wallet.gold || 0) < c) return { ok: false, reason: 'gold', cost: c };
  wallet.gold -= c; if (ledger && ledger.sink) ledger.sink(c, 'repair'); restoreDur(inst); return { ok: true, cost: c };
}
export function repairAll(insts, wallet, ledger, data) {
  let n = 0, spent = 0; for (const it of insts) { if (!it) continue; const r = repairInst(it, wallet, ledger, data); if (r.ok) { n++; spent += r.cost; } else if (r.reason === 'gold') return { ok: n > 0, repaired: n, spent, short: true }; }
  return { ok: n > 0, repaired: n, spent };
}
/** secondary currencies live in meta.wallet {arena, hunter}; bounded, never negative. */
export const CURRENCIES = ['arena', 'hunter'];
export function walletOf(meta) { const w = meta.wallet = meta.wallet || {}; for (const k of CURRENCIES) if (!(w[k] >= 0)) w[k] = 0; return w; }
export function addCurrency(meta, kind, n) { if (!CURRENCIES.includes(kind)) return 0; const w = walletOf(meta); n = Math.max(0, Math.floor(n)); w[kind] = Math.min(999999, w[kind] + n); return n; }
export function spendCurrency(meta, kind, n) { const w = walletOf(meta); n = Math.floor(n); if (!CURRENCIES.includes(kind) || n < 0 || w[kind] < n) return false; w[kind] -= n; return true; }
/** Token shops. cost in tokens of `cur`; limit = purchases per day (rotating stock of `stock`). Ids are validated by tests. */
export const TOKEN_SHOPS = {
  arena: { name: { en: 'Arena Quartermaster', th: 'เสบียงสังเวียน' }, stock: [
    { id: 'misc_enh_stone_1', qty: 5, cost: 20 }, { id: 'misc_enh_stone_2', qty: 3, cost: 45 }, { id: 'misc_enh_stone_3', qty: 2, cost: 120 }, { id: 'misc_protect_charm', qty: 1, cost: 180 },
    { id: 'misc_repair_kit', qty: 3, cost: 25 }, { id: 'misc_lucky_clover', qty: 1, cost: 90 }, { id: 'misc_whetstone', qty: 5, cost: 12 }, { id: 'misc_chaos_orb', qty: 1, cost: 260 }, { id: 'misc_skill_book', qty: 1, cost: 150 }] },
  hunter: { name: { en: 'Hunters\' Guild Exchange', th: 'ตลาดแลกของสมาคมนักล่า' }, stock: [
    { id: 'misc_treasure_map_1', qty: 1, cost: 15 }, { id: 'misc_treasure_map_2', qty: 1, cost: 40 }, { id: 'misc_treasure_map_3', qty: 1, cost: 110 }, { id: 'misc_repair_kit', qty: 3, cost: 25 },
    { id: 'misc_enh_stone_2', qty: 3, cost: 45 }, { id: 'misc_sin_shard', qty: 2, cost: 60 }, { id: 'misc_lockpick', qty: 3, cost: 10 }, { id: 'misc_rift_shard', qty: 1, cost: 130 }, { id: 'misc_holy_water', qty: 2, cost: 30 }] },
};
export function buyFromTokenShop(meta, shopId, idx, addToInv) {
  const sh = TOKEN_SHOPS[shopId]; const e = sh && sh.stock[idx]; if (!e) return { ok: false, reason: 'unknown' };
  const w = walletOf(meta); if (w[shopId] < e.cost) return { ok: false, reason: 'tokens' };
  const r = addToInv(e); if (!r || !r.ok) return { ok: false, reason: 'inventory' };
  w[shopId] -= e.cost; return { ok: true, entry: e };
}
