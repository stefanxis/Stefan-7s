/* systems/autofarm_logic.js — pure rules for the AUTO-FARM system (no DOM, no Math.random, JSON-safe, deterministic).
 *   normalizeCfg            settings -> clamped config            chooseFarmMap     level + mode -> map id
 *   routeHop                next map on the way (BFS, skips arena / secret / dungeon as stepping stones)
 *   needTown                return-to-town trigger                stopReason        stop / pause conditions
 *   shouldSell              sell-junk rule (respects locks, rarity threshold, upgrades, loot rules)
 *   pickTarget              safe aggro target choice              chooseAction      combat rotation (potions, heal, buffs, AoE, single, dash, basic)
 *   statPlan                stat point allocation per build template        Session   kills / exp per hour / gold / drops / deaths / time */
import { farmMaps, levelGap, farmable } from './botlogic.js';
import { roleOf } from './autoskill.js';

export const RANKS = ['normal', 'elite', 'champion', 'miniboss', 'boss'];
export const MAP_MODES = ['auto', 'advance', 'lock'];
export const DEFAULTS = {
  mapMode: 'auto', lockMap: '', maxRank: 'elite', allowBoss: false, allowDungeon: false, allowPvp: false,
  hpPotAt: 0.45, mpPotAt: 0.25, fleeAt: 0.18, restAt: 0.5, mpReserve: 0.12,
  pickRarity: 0, sellBelow: 2, sellMaterials: true, keepEquipUpgrades: true,
  townBagFree: 4, townPotions: 2, townDurability: 0.2, buyHeal: 12, buyMana: 6, repair: true,
  stopLevel: 0, autoRespawn: true, maxDeaths: 3, autoStats: true, autoBuild: true, maxLvlOver: 5, maxPack: 6,
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const numOr = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);
export function normalizeCfg(c = {}) {
  const o = { ...DEFAULTS, ...c };
  o.mapMode = MAP_MODES.includes(o.mapMode) ? o.mapMode : 'auto'; o.maxRank = RANKS.includes(o.maxRank) ? o.maxRank : 'elite';
  for (const k of ['hpPotAt', 'mpPotAt', 'fleeAt', 'restAt', 'mpReserve', 'townDurability']) o[k] = clamp(numOr(o[k], DEFAULTS[k]), 0, 0.95);
  o.pickRarity = clamp(Math.round(numOr(o.pickRarity, 0)), 0, 6); o.sellBelow = clamp(Math.round(numOr(o.sellBelow, 2)), 0, 7);
  for (const k of ['townBagFree', 'townPotions', 'buyHeal', 'buyMana', 'stopLevel', 'maxDeaths', 'maxLvlOver', 'maxPack']) o[k] = Math.max(0, Math.round(numOr(o[k], DEFAULTS[k])));
  for (const k of ['allowBoss', 'allowDungeon', 'allowPvp', 'sellMaterials', 'keepEquipUpgrades', 'repair', 'autoRespawn', 'autoStats', 'autoBuild']) o[k] = !!o[k];
  o.lockMap = typeof o.lockMap === 'string' ? o.lockMap : ''; return o;
}
export const rankIndex = r => Math.max(0, RANKS.indexOf(r || 'normal'));
export const rankAllowed = (rank, cfg) => rank === 'boss' ? !!cfg.allowBoss : rankIndex(rank) <= rankIndex(cfg.maxRank);

// ---- maps -------------------------------------------------------------------------------------------------------
const conns = m => (m.connections || []).map(c => typeof c === 'string' ? c : c.to);
/** can the character farm this map under cfg? */
export const mapAllowed = (m, cfg) => !!m && farmable(m) && (m.kind !== 'dungeon' || cfg.allowDungeon);
/** BFS next hop over fields only (arena / secret / dungeon are never stepping stones); null when already there or unreachable */
export function routeHop(maps, from, to, dungeons = false) {
  if (from === to) return null; const by = new Map(maps.map(m => [m.id, m])); const prev = new Map([[from, null]]), q = [from];
  const ok = id => { const m = by.get(id); return id === to || (m && (m.kind === 'field' || m.kind === 'city' || (dungeons && m.kind === 'dungeon'))); };
  while (q.length) { const id = q.shift(); if (id === to) break; const m = by.get(id); if (!m) continue; for (const n of conns(m)) if (!prev.has(n) && ok(n)) { prev.set(n, id); q.push(n); } }
  if (!prev.has(to)) return null; let cur = to; while (prev.get(cur) !== from) { cur = prev.get(cur); if (cur == null) return null; } return cur;
}
export function routeLength(maps, from, to, dungeons = false) { let n = 0, cur = from; while (cur !== to && n < 80) { const h = routeHop(maps, cur, to, dungeons); if (!h) return Infinity; cur = h; n++; } return n; }
/** farm map for a level. auto: best fit; advance: stay while the level is inside the range then move on; lock: the chosen map */
export function chooseFarmMap(maps, lvl, cfg, cur = '') {
  const ok = maps.filter(m => mapAllowed(m, cfg) && routeLength(maps, 'town', m.id, cfg.allowDungeon) < Infinity);
  if (!ok.length) return null;
  if (cfg.mapMode === 'lock' && cfg.lockMap) { const m = ok.find(x => x.id === cfg.lockMap); if (m) return m.id; }
  if (cfg.mapMode === 'advance' && cur) { const m = ok.find(x => x.id === cur); if (m && lvl <= m.lvl[1]) return m.id; }
  let pool = farmMaps(ok, lvl, 3); if (!pool.length) pool = ok;
  const score = m => -Math.abs(lvl + 1 - (m.lvl[0] + m.lvl[1]) / 2) + (levelGap(m, lvl) === 0 ? 2 : 0) - routeLength(maps, 'town', m.id, cfg.allowDungeon) * 0.15;
  return pool.slice().sort((a, b) => score(b) - score(a) || (a.id < b.id ? -1 : 1))[0].id;
}

// ---- town / stop ------------------------------------------------------------------------------------------------
/** state: {freeSlots, healPots, gold, minDur (0..1), potionPrice, canTown}. Returns a reason string or null. */
export function needTown(s, cfg) {
  if (!s.canTown) return null;
  if (s.freeSlots <= cfg.townBagFree) return 'bag';
  if (s.healPots <= cfg.townPotions && s.gold >= (s.potionPrice || 1)) return 'potions';
  if (cfg.repair && s.minDur <= cfg.townDurability && s.gold >= 5) return 'durability';
  return null;
}
/** {kind:'stop'|'pause'|null, reason}. state: {lvl, deaths, inPvp, inDungeon, uiOpen, bagFullNoTown, bossNear} */
export function stopReason(s, cfg) {
  if (cfg.stopLevel > 0 && s.lvl >= cfg.stopLevel) return { kind: 'stop', reason: 'level' };
  if (s.deaths > cfg.maxDeaths || (s.dead && !cfg.autoRespawn)) return { kind: 'stop', reason: 'deaths' };
  if (s.inPvp && !cfg.allowPvp) return { kind: 'stop', reason: 'pvp' };
  if (s.bagFullNoTown) return { kind: 'stop', reason: 'bag' };
  if (s.noMap) return { kind: 'stop', reason: 'nomap' };
  if (s.uiOpen) return { kind: 'pause', reason: 'window' };
  return { kind: null, reason: '' };
}
/** sell-junk rule. b: base item def. opts: {locked, protectedItem, betterThanEquipped, highlighted} */
export function shouldSell(inst, b, cfg, o = {}) {
  if (!inst || !b || o.locked || o.protectedItem || o.highlighted) return false;
  if (b.type === 'potion' || b.type === 'food' || b.type === 'key' || b.type === 'scroll' || b.use || b.type === 'gold') return false;
  if ((inst.rarity || 0) >= cfg.sellBelow) return false;
  if (b.type === 'material' || b.type === 'ore') return !!cfg.sellMaterials;
  if (cfg.keepEquipUpgrades && o.betterThanEquipped) return false;
  return true;
}
/** should the bot walk to this drop? gold and potions always, otherwise rarity >= pickRarity and visible under the loot filter */
export function wantDrop(inst, b, cfg, verdict = { show: true, highlight: false }) {
  if (!b) return false; if (b.type === 'gold') return true; if (verdict.highlight) return true; if (!verdict.show) return false;
  if (b.type === 'potion') return true; return (inst.rarity || 0) >= cfg.pickRarity;
}

// ---- stats --------------------------------------------------------------------------------------------------------
export const STAT_TEMPLATES = {
  swordsman: { str: 0.5, vit: 0.3, dex: 0.2 }, paladin: { str: 0.4, vit: 0.4, int: 0.2 }, assassin: { dex: 0.55, str: 0.25, vit: 0.2 },
  archer: { dex: 0.6, vit: 0.2, str: 0.2 }, mage: { int: 0.65, vit: 0.25, dex: 0.1 }, necromancer: { int: 0.6, vit: 0.3, dex: 0.1 },
};
/** distribute `points` so that alloc follows the template weights; returns {str,dex,int,vit} increments */
export function statPlan(cls, alloc, points) {
  const t = STAT_TEMPLATES[cls] || STAT_TEMPLATES.swordsman, cur = { str: 0, dex: 0, int: 0, vit: 0, ...alloc }, add = { str: 0, dex: 0, int: 0, vit: 0 };
  let total = cur.str + cur.dex + cur.int + cur.vit;
  for (let i = 0; i < points; i++) { let best = null, bd = -1e9; for (const k of ['str', 'dex', 'int', 'vit']) { const d = (t[k] || 0) * (total + 1) - cur[k]; if (d > bd + 1e-9) { bd = d; best = k; } } cur[best]++; add[best]++; total++; }
  return add;
}

// ---- targeting ----------------------------------------------------------------------------------------------------
/** is this monster something the character should never pull? */
export function isDangerous(m, plvl, cfg) {
  if (!m || m.dead || m.ally) return false;
  if (m.boss || m.rank === 'boss') return !cfg.allowBoss; if (m.doppel) return true;
  return !rankAllowed(m.rank || 'normal', cfg) || (m.lvl || 1) > plvl + cfg.maxLvlOver;
}
/** choose a monster to attack: nearest allowed one, preferring ones already fighting us and small packs; skips packs larger than maxPack
 *  ctx: {x,y,lvl,hpf, monsters[], cfg, current}  -> monster | null */
export function pickTarget(ctx) {
  const { x, y, lvl, hpf, cfg } = ctx; const ms = ctx.monsters.filter(m => !m.dead && !m.ally && !m.invuln);
  const dist = m => Math.hypot(m.x - x, m.y - y); let best = null, bs = 1e9;
  for (const m of ms) {
    if (isDangerous(m, lvl, cfg)) { if (!m.aggro) continue; }       // an aggro'd dangerous monster is still fought if it is in the allowed ranks; otherwise skipped
    if (isDangerous(m, lvl, cfg)) continue;
    const d = dist(m); if (d > (ctx.range || 900)) continue;
    let pack = 0; for (const o of ms) if (o !== m && Math.hypot(o.x - m.x, o.y - m.y) < 90) pack++;
    if (pack + 1 > cfg.maxPack && !m.aggro) continue; if (hpf < 0.6 && pack >= 3 && !m.aggro) continue;
    let s = d - (m.aggro ? 160 : 0) + pack * 6; if (ctx.current === m) s -= 40; if (ctx.avoid && ctx.avoid.some(a => Math.hypot(a.x - m.x, a.y - m.y) < 150)) continue;
    if (s < bs) { bs = s; best = m; }
  }
  return best;
}

// ---- rotation -----------------------------------------------------------------------------------------------------
/** s: {hpf, mpf, mp, maxMp, enemies (in 220px), tgtD, tgtRank, tgtPack, canAct, ranged, potions:{heal,mana}, potCd, sta, skills:[{slot,id,role,mp,ready,range,aoeR,score,active,summoned}], cfg}
 *  -> {a:'potion-heal'|'potion-mana'|'skill'|'basic'|'none', slot?} */
export function chooseAction(s) {
  const cfg = s.cfg, S = s.skills || [], afford = k => s.mp - k.mp >= s.maxMp * cfg.mpReserve, ready = k => k.ready && s.canAct;
  if (s.hpf < cfg.hpPotAt && s.potions.heal > 0 && !s.potCd) return { a: 'potion-heal' };
  const heal = S.find(k => k.role === 'heal' && ready(k) && s.mp >= k.mp);
  if (heal && s.hpf < 0.55 && s.enemies > 0) return { a: 'skill', slot: heal.slot };
  if (s.mpf < cfg.mpPotAt && s.potions.mana > 0 && !s.potCd) return { a: 'potion-mana' };
  if (s.enemies > 0 || s.tgtD < 260) {
    const shield = S.find(k => k.role === 'shield' && ready(k) && !k.active && s.mp >= k.mp);
    if (shield && s.hpf < 0.75 && s.enemies >= 1) return { a: 'skill', slot: shield.slot };
    const buff = S.filter(k => (k.role === 'buff') && ready(k) && !k.active && afford(k)).sort((a, b) => b.score - a.score)[0];
    if (buff && s.tgtD < 240) return { a: 'skill', slot: buff.slot };
    const sum = S.find(k => k.role === 'summon' && ready(k) && !k.summoned && afford(k)); if (sum) return { a: 'skill', slot: sum.slot };
    const ult = S.find(k => k.role === 'ultimate' && ready(k) && s.mp >= k.mp && !k.active && (s.enemies >= 3 || s.tgtRank !== 'normal' && s.tgtRank) && s.tgtD <= (k.range || 200));
    if (ult) return { a: 'skill', slot: ult.slot };
    const aoe = S.filter(k => k.role === 'aoe' && ready(k) && afford(k) && s.tgtD <= (k.range || 120) && (s.tgtPack >= 2 || s.enemies >= 2 || s.tgtRank !== 'normal')).sort((a, b) => b.score - a.score)[0];
    if (aoe) return { a: 'skill', slot: aoe.slot };
    const single = S.filter(k => k.role === 'single' && ready(k) && afford(k) && s.tgtD <= (k.range || 120)).sort((a, b) => b.score - a.score)[0];
    if (single) return { a: 'skill', slot: single.slot };
    const dash = S.find(k => k.role === 'mobility' && ready(k) && s.mp >= k.mp && !s.ranged && s.tgtD > 110 && s.tgtD < 240 && s.hpf > 0.5 && k.kind === 'dash'); if (dash) return { a: 'skill', slot: dash.slot };
  }
  return s.tgtD < 400 ? { a: 'basic' } : { a: 'none' };
}
/** rough reach (px) of a skill for the rotation */
export function skillReach(sk, ranged) {
  const P = sk.params || {}, tp = v => (v == null ? null : v <= 20 ? v * 16 : v);
  switch (sk.kind) {
    case 'projectile': return 200; case 'beam': return (tp(P.len) || 110) * 0.9; case 'ground': return Math.min(170, tp(P.range) || 170);
    case 'nova': case 'drain': return (tp(P.radius) || 48) * 0.85; case 'slash': return (tp(P.range) || 48) + 4; case 'thrust': return (tp(P.range) || 52) + 6;
    case 'dash': return 200; default: return ranged ? 200 : 60;
  }
}
export const roleOfSkill = roleOf;

// ---- session summary ------------------------------------------------------------------------------------------------
export class Session {
  constructor(t0 = 0) { this.reset(t0); }
  reset(t0 = 0) { this.t0 = t0; this.now = t0; this.kills = 0; this.exp = 0; this.gold = 0; this.drops = 0; this.deaths = 0; this.trips = 0; this.sold = 0; this.potionsUsed = 0; this.levels = 0; this.startLvl = null; this.endLvl = null; this.soldGold = 0; this.bought = 0; }
  tick(now) { this.now = now; }
  get elapsed() { return Math.max(0, this.now - this.t0); }
  get expPerHour() { return this.elapsed < 5 ? 0 : Math.round(this.exp / this.elapsed * 3600); }
  get killsPerMin() { return this.elapsed < 5 ? 0 : Math.round(this.kills / this.elapsed * 600) / 10; }
  toJSON() { return { kills: this.kills, exp: this.exp, expPerHour: this.expPerHour, gold: this.gold, drops: this.drops, deaths: this.deaths, trips: this.trips, sold: this.sold, levels: this.levels, elapsed: Math.round(this.elapsed) }; }
}
export const fmtTime = s => { s = Math.floor(s); const m = Math.floor(s / 60), h = Math.floor(m / 60); return (h ? h + ':' + String(m % 60).padStart(2, '0') : String(m)) + ':' + String(s % 60).padStart(2, '0'); };
