/* systems/loot.js — item instances, drops, pity.
 * API:
 *   rollItem(baseId, rngFn, {lvl, rarityBoost, forceRarity, data}) -> inst {uid,id,rarity,lvl,affixes:[{id,stat,value,tier}],enh:0,sockets:[],qty}
 *   rollDrops(monster, ctx, rngFn, pityState) -> inst[]   ctx={mf (magic find, 0..), lvl, data, pool?:ITEMS filter, partySize}
 *   newPityState() -> {sinceRare,sinceEpic,sinceLegendary,recent:[...]}  (JSON-safe, bounded)
 *   rarityWeights(mf, pity) , pityMultiplier(count, threshold)
 *   itemPower(inst, data) ; describeItem(inst, lang, data) -> string[] tooltip lines
 *   makeInstance(id, qty, extra)  simple stackable instance
 * Pity: soft only. Count of drops since last rare+ / epic+ / legendary+ raises weight of that tier up to x3 (never guaranteed).
 */
import { getGameData, itemBase, clamp, RARITY_NAMES } from './data.js';
import { enhMultiplier, PCT_STATS } from './stats.js';

export const BASE_RARITY_WEIGHTS = [600, 250, 100, 35, 10, 3, 0.6];
export const PITY_THRESHOLDS = { rare: 40, epic: 150, legendary: 600 };
export const PITY_MAX_MULT = 3;
export const AFFIX_COUNT = [0, 1, 2, 3, 4, 5, 6];
const EQUIP_TYPES = new Set(['weapon','helmet','armor','gloves','boots','belt','ring','amulet']);
export const isEquipType = t => EQUIP_TYPES.has(t);

export function newPityState() { return { sinceRare: 0, sinceEpic: 0, sinceLegendary: 0, recent: [] }; }
export function pityMultiplier(count, threshold) {
  if (count <= threshold) return 1;
  return Math.min(PITY_MAX_MULT, 1 + (count - threshold) / threshold);
}
export function rarityWeights(mf = 0, pity) {
  const w = BASE_RARITY_WEIGHTS.slice();
  const f = 1 + clamp(mf, 0, 3);
  for (let i = 2; i < 7; i++) w[i] *= Math.pow(f, (i - 1) * 0.35); // MF helps higher tiers but sublinearly
  if (pity) {
    const mr = pityMultiplier(pity.sinceRare, PITY_THRESHOLDS.rare), me = pityMultiplier(pity.sinceEpic, PITY_THRESHOLDS.epic), ml = pityMultiplier(pity.sinceLegendary, PITY_THRESHOLDS.legendary);
    w[2] *= mr; w[3] *= me; w[4] *= ml; // mythic/divine never pity-boosted
  }
  return w;
}
function uid(rngFn) { return 'i' + rngFn.int(0, 0x7fffffff).toString(36) + rngFn.int(0, 0xfffff).toString(36); }
export function makeInstance(id, qty = 1, extra = {}, rngFn) {
  return { uid: rngFn ? uid(rngFn) : 'i' + id, id, rarity: 0, lvl: 1, affixes: [], enh: 0, sockets: [], qty, ...extra };
}
function rollRarity(rngFn, w, minR) {
  const ww = w.slice(); for (let i = 0; i < minR; i++) ww[i] = 0;
  return rngFn.weighted([0, 1, 2, 3, 4, 5, 6], i => ww[i]);
}
export function rollItem(baseId, rngFn, opts = {}) {
  const data = opts.data || getGameData();
  const b = itemBase(baseId, data);
  if (!b) throw new Error('unknown item ' + baseId);
  const lvl = opts.lvl || b.lvl || 1;
  const inst = { uid: uid(rngFn), id: baseId, rarity: b.rarity | 0, lvl: Math.max(b.lvl || 1, 1), affixes: [], enh: 0, sockets: [], qty: 1 };
  if (!isEquipType(b.type)) { inst.lvl = b.lvl || 1; return inst; }
  inst.lvl = Math.max(1, lvl);
  // equipment: rarity can roll upward from base floor
  if (opts.forceRarity != null) inst.rarity = clamp(opts.forceRarity, 0, 6);
  else {
    const boost = opts.rarityBoost || 0;
    const w = rarityWeights(boost, opts.pity);
    const r = rollRarity(rngFn, w, b.rarity | 0);
    inst.rarity = Math.max(b.rarity | 0, r);
    // fixed-rarity items (uniques/sets/legendary+) keep their base rarity
    if ((b.rarity | 0) >= 4 || b.set || (b.tags && b.tags.includes('unique'))) inst.rarity = b.rarity | 0;
  }
  const n = AFFIX_COUNT[inst.rarity];
  const AF = data.AFFIXES || { prefix: [], suffix: [] };
  const used = new Set();
  for (let i = 0; i < n; i++) {
    const kind = i % 2 === 0 ? 'prefix' : 'suffix';
    const pool = (AF[kind] || []).filter(a => (a.minLvl || 1) <= inst.lvl && !used.has(a.stat));
    if (!pool.length) continue;
    const a = rngFn.weighted(pool, x => 1 / (x.tier || 1)); // lower tier more common
    used.add(a.stat);
    const t = rngFn(); const v = a.min + (a.max - a.min) * t;
    inst.affixes.push({ id: a.id, stat: a.stat, value: Math.round(v * 100) / 100, tier: a.tier || 1 });
  }
  return inst;
}
const TAG_CACHE = new WeakMap();
function matchTag(data, tag) {
  let c = TAG_CACHE.get(data); if (!c) { c = new Map(); TAG_CACHE.set(data, c); }
  if (!c.has(tag)) c.set(tag, (data.ITEMS || []).filter(i => i.tags && i.tags.includes(tag) && !i.tags.includes('unique') && !(i.tags.some(t => t.startsWith('boss:')))));
  return c.get(tag);
}
export function rollDrops(monster, ctx, rngFn, pity) {
  const data = ctx.data || getGameData();
  const out = [];
  const mf = ctx.mf || 0, lvl = ctx.lvl || monster.lvl || 1;
  const rankMult = { normal: 1, elite: 1.5, champion: 2, miniboss: 3 }[monster.rank] || 1;
  const ps = pity || null;
  for (const dr of monster.drops || []) {
    if (dr.cond && !condOk(dr.cond, monster)) continue;
    let ch = (dr.chance || 0) * (1 + clamp(mf, 0, 3) * 0.25) * (dr.fixed ? 1 : rankMult);
    ch = Math.min(ch, 1);
    if (!rngFn.chance(ch)) continue;
    let id = dr.id;
    if (!id && dr.tag) { let pool = matchTag(data, dr.tag).filter(i => (i.lvl || 1) <= lvl + 4 && (i.lvl || 1) >= lvl - 14); if (!pool.length) pool = matchTag(data, dr.tag).filter(i => (i.lvl || 1) <= lvl + 4); if (!pool.length) continue; id = rngFn.pick(pool).id; }
    if (!id || !itemBase(id, data)) continue;
    // dup protection for unique/set items
    const base = itemBase(id, data);
    if (ps && (base.rarity >= 4 || base.set)) { if (ps.recent.includes(id)) { if (rngFn.chance(0.8)) continue; } }
    const qty = dr.min != null ? rngFn.int(dr.min, dr.max != null ? dr.max : dr.min) : 1;
    const inst = rollItem(id, rngFn, { lvl, rarityBoost: mf, pity: ps, data });
    if (base.stack > 1 || !isEquipType(base.type)) inst.qty = Math.max(1, qty);
    out.push(inst);
  }
  // generic crafting materials (ore/leather/cloth/herb tiers) had no drop source above the shop tiers: every kill can yield one matching the monster level
  if ((monster.drops || []).length || ctx.boss) {
    const gch = ctx.boss ? 1 : Math.min(0.5, 0.12 * rankMult * (1 + clamp(mf, 0, 3) * 0.25));
    if (rngFn.chance(gch)) {
      let pool = matchTag(data, 'material').filter(i => (i.tags.includes('ore') || i.tags.includes('leather') || i.tags.includes('cloth') || i.tags.includes('herb')) && (i.lvl || 1) <= lvl + 4 && (i.lvl || 1) >= lvl - 12);
      if (pool.length) { const id = rngFn.pick(pool).id, base = itemBase(id, data); const inst = rollItem(id, rngFn, { lvl, data }); inst.qty = ctx.boss ? rngFn.int(2, 4) : rngFn.int(1, 2); if (base) out.push(inst); }
    }
  }
  if (ps) {
    for (const it of out) {
      if (!isEquipType((itemBase(it.id, data) || {}).type)) continue;
      ps.sinceRare = it.rarity >= 2 ? 0 : ps.sinceRare + 1;
      ps.sinceEpic = it.rarity >= 3 ? 0 : ps.sinceEpic + 1;
      ps.sinceLegendary = it.rarity >= 4 ? 0 : ps.sinceLegendary + 1;
      if (it.rarity >= 4) { ps.recent.push(it.id); if (ps.recent.length > 8) ps.recent.shift(); }
    }
  }
  return out;
}
const powerOf = (k, v) => (PCT_STATS.has(k) ? v * 8 : k === 'hp' || k === 'mp' ? v * 0.1 : v);
export function itemPower(inst, data) {
  const d = data || getGameData(); const b = itemBase(inst.id, d) || { base: {} };
  let p = 0; const m = enhMultiplier(inst.enh || 0);
  for (const k in (b.base || {})) p += powerOf(k, b.base[k]) * m;
  for (const a of inst.affixes || []) p += powerOf(a.stat, a.value) * (1 + 0.1 * (a.tier || 1));
  for (const s of inst.sockets || []) if (s) p += powerOf(s.stat, s.value);
  return Math.max(0, Math.round(p * (1 + (inst.rarity || 0) * 0.15)));
}
/* ---- durability (WP4): lazy `dur` field on equipment instances; undefined means full. Max depends on rarity so no save migration is needed. ---- */
export const DUR_BASE = 60, DUR_PER_RARITY = 20;
export function maxDur(inst) { return DUR_BASE + ((inst && inst.rarity) | 0) * DUR_PER_RARITY; }
export function durOf(inst) { const m = maxDur(inst); return inst && inst.dur != null ? clamp(inst.dur, 0, m) : m; }
export function durPct(inst) { return durOf(inst) / maxDur(inst); }
export function isBroken(inst, data) { const b = itemBase(inst.id, data || getGameData()); return !!(b && isEquipType(b.type) && durOf(inst) <= 0); }
/** reduce durability by n (>=0); returns {dur,max,brokeNow}. Never touches non-equipment. */
export function loseDur(inst, n, data) {
  const b = itemBase(inst.id, data || getGameData()); if (!b || !isEquipType(b.type)) return { dur: 1, max: 1, brokeNow: false };
  const before = durOf(inst); inst.dur = Math.max(0, before - Math.max(0, n)); return { dur: inst.dur, max: maxDur(inst), brokeNow: before > 0 && inst.dur <= 0 };
}
export function restoreDur(inst, amount = Infinity) { const m = maxDur(inst); inst.dur = Math.min(m, durOf(inst) + amount); if (inst.dur >= m) delete inst.dur; return durOf(inst); }
/** drop-condition hook (set by the game install): () => ({biome,map,kind,events:[...],hour}) */
export const dropEnv = { get: null };
export function condOk(cond, mon, env) {
  if (!cond) return true; env = env || (dropEnv.get ? dropEnv.get() : {}) || {};
  if (cond.biome && env.biome !== cond.biome) return false;
  if (cond.map && env.map !== cond.map) return false;
  if (cond.kind && env.kind !== cond.kind) return false;
  if (cond.rank && ![].concat(cond.rank).includes(mon.rank)) return false;
  if (cond.boss != null && !!mon.boss !== !!cond.boss) return false;
  if (cond.mutation && !mon.mutation) return false;
  if (cond.event && !(env.events || []).includes(cond.event)) return false;
  if (cond.family && mon.family !== cond.family && mon.def?.family !== cond.family) return false;
  if (cond.minLvl && (mon.lvl || 1) < cond.minLvl) return false;
  return true;
}
export function describeItem(inst, lang = 'en', data) {
  const d = data || getGameData(); const b = itemBase(inst.id, d);
  if (!b) return [inst.id];
  const L = x => (x && (x[lang] || x.en)) || '';
  const lines = [];
  lines.push(L(b.name) + (inst.enh ? ' +' + inst.enh : ''));
  lines.push((lang === 'th' ? ['ธรรมดา','ไม่ธรรมดา','หายาก','มหากาพย์','ตำนาน','มิธิก','เทพ'] : ['Common','Uncommon','Rare','Epic','Legendary','Mythic','Divine'])[inst.rarity] + ' ' + (b.type || '') + (inst.lvl ? ' (Lv ' + inst.lvl + ')' : ''));
  const m = enhMultiplier(inst.enh || 0);
  for (const k in (b.base || {})) { const v = b.base[k]; lines.push(k + ' ' + (PCT_STATS.has(k) ? v.toFixed(1) + '%' : Math.round(v * m))); }
  for (const a of inst.affixes || []) lines.push('+ ' + a.stat + ' ' + (PCT_STATS.has(a.stat) ? a.value.toFixed(1) + '%' : a.value) + ' [T' + a.tier + ']');
  for (const s of inst.sockets || []) lines.push(s ? '◆ ' + (L(itemBase(s.id, d)?.name) || s.id || '') + ' ' + (s.stat || '') + ' +' + s.value : '◇ ' + (lang === 'th' ? 'ช่องว่าง' : 'empty socket'));
  if (b.set) lines.push((lang === 'th' ? 'ชุด: ' : 'Set: ') + b.set);
  if (b.desc) lines.push(L(b.desc));
  if (isEquipType(b.type)) { const dd = durOf(inst); lines.push((lang === 'th' ? 'ความทนทาน ' : 'Durability ') + dd + '/' + maxDur(inst) + (dd <= 0 ? (lang === 'th' ? ' (พัง: โบนัสถูกปิด)' : ' (BROKEN: bonuses disabled)') : '')); }
  if (inst.qty > 1) lines.push('x' + inst.qty);
  lines.push((lang === 'th' ? 'พลัง ' : 'Power ') + itemPower(inst, d));
  return lines;
}
export { RARITY_NAMES };
