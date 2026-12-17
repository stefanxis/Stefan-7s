/* systems/crafting.js — crafting, enhancement, reforge, sockets.
 * API:
 *   normalizeRecipe(r) -> {out,qty,mats:[{id,qty}],gold,lvlReq,mastery}
 *   craft(recipe, inv:Inventory, rngFn, {char, data, mastery}) -> {ok,reason?,item?,spent}
 *   ENH_TABLE (success chance per target level 1..15), enhanceCost(inst,data)
 *   enhance(inst, mats, opts, rngFn) -> {success,from,to,broken,downgraded,protectUsed,chance,cost}
 *       mats={gold, protect:bool (protection scroll), boost:0..0.2 (extra chance)}; opts={data?, goldCost}
 *       RULES: fail below +10 never destroys; fail from +0..+4 keeps level; +5..+9 drops 1 level; +10.. drops 1-2 and (>=+12) 25% break unless protected. protect prevents drop+break. fail streak adds pity chance (+2%/fail, max +10%).
 *   reforge(inst, rngFn, {lock:[idx], data}) -> {ok,affixes}   socketGem(inst, gemInst|gemId, data) / socketRune   addSocket(inst, rngFn)
 */
import { getGameData, itemBase, clamp } from './data.js';
import { isEquipType } from './loot.js';

export const ENH_MAX = 15;
export const ENH_TABLE = [null, 1, 1, 1, 0.95, 0.9, 0.85, 0.8, 0.7, 0.6, 0.5, 0.42, 0.35, 0.28, 0.22, 0.15];
export const MAX_SOCKETS = [0, 1, 1, 2, 2, 3, 3];

export function normalizeRecipe(r) {
  const out = r.out || r.result || r.item || r.id;
  const mats = (r.mats || r.materials || r.ingredients || r.inputs || []).map(m => Array.isArray(m) ? { id: m[0], qty: m[1] || 1 } : { id: m.id, qty: m.qty || m.count || 1 });
  return { out, qty: r.qty || r.count || 1, mats, gold: r.gold || r.cost || 0, lvlReq: r.lvlReq || 0, mastery: r.mastery || 0 };
}
export function craft(recipe, inv, rngFn, opts = {}) {
  const r = normalizeRecipe(recipe); const data = opts.data || getGameData();
  if (!r.out || !itemBase(r.out, data)) return { ok: false, reason: 'unknown-output' };
  if (opts.char && r.lvlReq > (opts.char.lvl || 1)) return { ok: false, reason: 'level' };
  if ((opts.mastery || 0) < r.mastery) return { ok: false, reason: 'mastery' };
  for (const m of r.mats) if (!inv.has(m.id, m.qty)) return { ok: false, reason: 'materials', missing: m.id };
  if ((inv.gold || 0) < r.gold) return { ok: false, reason: 'gold' };
  // check space before consuming: simulate on clone
  if (inv.freeSlots() < 1 && !inv.slots.some(s => s && s.id === r.out)) return { ok: false, reason: 'full' };
  for (const m of r.mats) inv.removeById(m.id, m.qty);
  inv.gold -= r.gold;
  const base = itemBase(r.out, data);
  const mastery = opts.mastery || 0;
  let item;
  if (isEquipType(base.type)) {
    // crafted gear: slightly better rarity roll with mastery
    const lvl = opts.char ? Math.max(base.lvl || 1, 1) : base.lvl || 1;
    item = rollCrafted(r.out, rngFn, lvl, mastery, data);
  } else item = { uid: 'c' + rngFn.int(0, 2 ** 30).toString(36), id: r.out, rarity: base.rarity | 0, lvl: base.lvl || 1, affixes: [], enh: 0, sockets: [], qty: r.qty };
  const add = inv.add(item);
  return { ok: add.ok, reason: add.ok ? undefined : 'inventory', item, spent: { mats: r.mats, gold: r.gold } };
}
import { rollItem } from './loot.js';
function rollCrafted(id, rngFn, lvl, mastery, data) { return rollItem(id, rngFn, { lvl, rarityBoost: Math.min(1, mastery * 0.01), data }); }

export function enhanceCost(inst, data) {
  const b = itemBase(inst.id, data || getGameData()) || { price: 100, lvl: 1 };
  const e = inst.enh || 0;
  return Math.round(Math.max(50, (b.price || 100) * 0.15) * Math.pow(1.35, e) * (1 + (inst.rarity || 0) * 0.2));
}
export function enhanceChance(inst, mats = {}) {
  const to = (inst.enh || 0) + 1; if (to > ENH_MAX) return 0;
  const pity = Math.min(0.1, (inst.enhFails || 0) * 0.02);
  return clamp(ENH_TABLE[to] + pity + clamp(mats.boost || 0, 0, 0.2), 0, 1);
}
export function enhance(inst, mats, opts, rngFn) {
  mats = mats || {}; opts = opts || {};
  const from = inst.enh || 0;
  if (from >= ENH_MAX) return { success: false, from, to: from, broken: false, reason: 'max' };
  const cost = opts.goldCost != null ? opts.goldCost : enhanceCost(inst, opts.data);
  const chance = enhanceChance(inst, mats);
  const res = { success: false, from, to: from, broken: false, downgraded: false, protectUsed: false, chance, cost };
  if (rngFn() < chance) { inst.enh = from + 1; inst.enhFails = 0; res.success = true; res.to = inst.enh; return res; }
  inst.enhFails = (inst.enhFails || 0) + 1;
  if (from < 5) return res;                       // no penalty
  if (mats.protect) { res.protectUsed = true; return res; }  // protection scroll: no drop, no break
  if (from < 10) { inst.enh = from - 1; res.downgraded = true; res.to = inst.enh; return res; }  // never destroyed below +10
  const drop = rngFn.int ? rngFn.int(1, 2) : (rngFn() < 0.5 ? 1 : 2); inst.enh = Math.max(9, from - drop); res.downgraded = true; res.to = inst.enh;
  if (from >= 12 && rngFn() < 0.25) { res.broken = true; inst.broken = true; res.to = inst.enh; }  // broken: needs repair, not deleted (GDD: no permanent item loss)
  return res;
}
/** Reforge affixes (unlocked indices reroll values and stats). Returns new affix list. */
export function reforge(inst, rngFn, opts = {}) {
  const data = opts.data || getGameData(); const lock = new Set(opts.lock || []);
  if (lock.size >= (inst.affixes || []).length && inst.affixes.length) return { ok: false, reason: 'all-locked' };
  if (!inst.affixes || !inst.affixes.length) return { ok: false, reason: 'no-affixes' };
  const AF = data.AFFIXES || { prefix: [], suffix: [] }; const used = new Set(inst.affixes.filter((_, i) => lock.has(i)).map(a => a.stat));
  const next = inst.affixes.map((a, i) => {
    if (lock.has(i)) return a;
    const kind = i % 2 === 0 ? 'prefix' : 'suffix';
    const pool = (AF[kind] || []).filter(x => (x.minLvl || 1) <= inst.lvl && !used.has(x.stat));
    if (!pool.length) return a; const x = rngFn.weighted(pool, y => 1 / (y.tier || 1)); used.add(x.stat);
    const v = x.min + (x.max - x.min) * rngFn();
    return { id: x.id, stat: x.stat, value: Math.round(v * 100) / 100, tier: x.tier || 1 };
  });
  inst.affixes = next; inst.reforged = (inst.reforged || 0) + 1;
  return { ok: true, affixes: next, cost: Math.round(200 * (1 + inst.rarity) * Math.pow(1.25, inst.reforged - 1)) };
}
export function addSocket(inst, rngFn) {
  const max = MAX_SOCKETS[inst.rarity | 0] || 0; inst.sockets = inst.sockets || [];
  if (inst.sockets.length >= max) return { ok: false, reason: 'max-sockets' };
  if (rngFn && rngFn() > 0.7 + 0.05 * (max - inst.sockets.length)) return { ok: false, reason: 'failed' };
  inst.sockets.push(null); return { ok: true, sockets: inst.sockets.length };
}
function socketAny(inst, gem, kind, data) {
  const id = typeof gem === 'string' ? gem : gem.id; const b = itemBase(id, data || getGameData());
  if (!b || b.type !== kind) return { ok: false, reason: 'not-' + kind };
  const i = (inst.sockets || []).indexOf(null); if (i < 0) return { ok: false, reason: 'no-free-socket' };
  const stat = Object.keys(b.base || {})[0]; if (!stat) return { ok: false, reason: 'no-stat' };
  inst.sockets[i] = { id, kind, stat, value: b.base[stat] };
  return { ok: true, socket: i };
}
export const socketGem = (inst, gem, data) => socketAny(inst, gem, 'gem', data);
export const socketRune = (inst, rune, data) => socketAny(inst, rune, 'rune', data);
export function unsocket(inst, idx) { const s = inst.sockets && inst.sockets[idx]; if (!s) return null; inst.sockets[idx] = null; return s; } // gem lost (sink) but socket kept

/* ---------------- WP4: crafting mastery, secret-recipe discovery, sin infusion ---------------- */
export const MASTERY_MAX = 20;
export const masteryXpForLevel = lv => Math.round(25 * lv * lv);               // total xp needed to reach level lv
export function masteryLevel(xp) { let lv = 0; while (lv < MASTERY_MAX && xp >= masteryXpForLevel(lv + 1)) lv++; return lv; }
export function masteryProgress(xp) { const lv = masteryLevel(xp); if (lv >= MASTERY_MAX) return { lv, have: 1, need: 1 }; const a = masteryXpForLevel(lv), b = masteryXpForLevel(lv + 1); return { lv, have: xp - a, need: b - a }; }
/** per-level bonuses: better rarity roll (existing), chance to refund one material, chance of a double yield for non-gear. */
export function masteryBonus(lv) { return { rarityBoost: Math.min(1, lv * 0.05), refund: Math.min(0.4, lv * 0.02), double: lv >= 5 ? Math.min(0.3, (lv - 4) * 0.02) : 0 }; }
/** mastery level a recipe item demands (explicit recipe.mastery wins). Secret recipes demand more. */
export function recipeMasteryReq(item) { const r = item.recipe || {}; if (r.mastery != null) return r.mastery; const t = (item.tags || []); return Math.min(MASTERY_MAX - 2, Math.floor(((r.lvl || item.lvl || 1) - 1) / 10) + (t.includes('secret-recipe') ? 2 : 0)); }
export const isSecretRecipe = item => !!(item && item.recipe && (item.tags || []).includes('secret-recipe'));
export function craftXp(item) { return 6 + Math.round((item.recipe?.lvl || item.lvl || 1) * 0.8) + (isSecretRecipe(item) ? 20 : 0); }
/** craft with mastery perks; returns craft() result plus {refunded, doubled}. rngFn deterministic. */
export function craftMastered(recipe, inv, rngFn, opts = {}) {
  const lv = opts.masteryLv || 0; const bonus = masteryBonus(lv); const n = normalizeRecipe(recipe);
  const before = inv.gold;
  if (lv < (opts.req || 0)) return { ok: false, reason: 'mastery', need: opts.req };
  const res = craft({ ...recipe, mastery: 0 }, inv, rngFn, { ...opts, mastery: lv * 5 });
  if (!res.ok) return res;
  res.refunded = null; res.doubled = false;
  if (n.mats.length && rngFn() < bonus.refund) { const m = n.mats[Math.floor(rngFn() * n.mats.length)]; const a = inv.add({ uid: 'rf' + rngFn.int(0, 2 ** 28).toString(36), id: m.id, rarity: 0, lvl: 1, affixes: [], enh: 0, sockets: [], qty: 1 }); if (a.ok) res.refunded = m.id; }
  const base = itemBase(n.out, opts.data || getGameData());
  if (base && !isEquipType(base.type) && bonus.double && rngFn() < bonus.double) { const a = inv.add({ ...res.item, uid: res.item.uid + 'd', qty: n.qty }); res.doubled = a.ok; }
  res.goldSpent = before - inv.gold; return res;
}
/** Discovery: mixing two or more materials reveals an undiscovered secret recipe whose ingredient list contains all of them. */
export function experiment(matIds, secretItems, known) {
  const ids = [...new Set(matIds)].filter(Boolean); if (ids.length < 2) return { ok: false, reason: 'need-two' };
  const hit = secretItems.filter(it => !known[it.recipe.out] && ids.every(id => it.recipe.mats.some(m => m.id === id)));
  if (hit.length) return { ok: true, found: hit[0] };
  const near = secretItems.some(it => !known[it.recipe.out] && ids.some(id => it.recipe.mats.some(m => m.id === id)));
  return { ok: false, reason: near ? 'close' : 'nothing' };
}
/** Sin infusion: spend sin materials to add a sin affix to gear. tier 1..5 maps to mat_sin_<sin>_<tier>. */
export const INFUSE_STAT = { pride: 'atk', greed: 'crit', lust: 'lifesteal', envy: 'matk', gluttony: 'hp', wrath: 'critDmg', sloth: 'def' };
const INFUSE_UNIT = { atk: 4, matk: 4, def: 4, hp: 25, crit: 0.8, critDmg: 2.5, lifesteal: 0.5 };
export function infuseCost(inst) { return 2 + (inst.infused ? inst.infused.length * 2 : 0); }
export function infuse(inst, sin, tier, inv, data) {
  if (!INFUSE_STAT[sin] || tier < 1 || tier > 5) return { ok: false, reason: 'bad' };
  const b = itemBase(inst.id, data || getGameData()); if (!b || !isEquipType(b.type)) return { ok: false, reason: 'not-gear' };
  inst.infused = inst.infused || []; if (inst.infused.length >= 3) return { ok: false, reason: 'max' }; if (inst.infused.includes(sin)) return { ok: false, reason: 'dup' };
  const mid = `mat_sin_${sin}_${tier}`, need = infuseCost(inst); if (!inv.has(mid, need)) return { ok: false, reason: 'materials', missing: mid, need };
  inv.removeById(mid, need); const stat = INFUSE_STAT[sin]; inst.affixes = inst.affixes || [];
  inst.affixes.push({ id: 'infuse_' + sin, stat, value: Math.round(INFUSE_UNIT[stat] * tier * 100) / 100, tier, infuse: sin }); inst.infused.push(sin);
  return { ok: true, stat, value: inst.affixes[inst.affixes.length - 1].value };
}
