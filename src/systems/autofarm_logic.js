/* systems/autofarm_logic.js — pure rules for the AUTO-FARM system (no DOM, no Math.random, JSON-safe, deterministic).
 *   normalizeCfg            settings -> clamped config            chooseFarmMap     level + mode -> map id
 *   routeHop                next map on the way (BFS, skips arena / secret / dungeon as stepping stones)
 *   needTown                return-to-town trigger                stopReason        stop / pause conditions
 *   shouldSell              sell-junk rule (respects locks, rarity threshold, upgrades, loot rules)
 *   pickTarget              safe aggro target choice              chooseAction      combat rotation (potions, heal, buffs, AoE, single, dash, basic)
 *   statPlan                stat point allocation per build template        Session   kills / exp per hour / gold / drops / deaths / time
 *   expValue / makeClusters / pickHunt   value-per-second target choice (dense, rewarding, safe clusters first, path penalty near dangerous packs)
 *   telegraphThreat         is the player inside a monster's wind-up shape, and which way out         kiteDir   open-space retreat / kite direction
 *   steerAvoid              bend a travel heading away from dangerous monsters and hazard zones         warpPlan  which waypoint to warp to on the way to a map */
import { farmMaps, levelGap, farmable } from './botlogic.js';
import { roleOf } from './autoskill.js';

export const RANKS = ['normal', 'elite', 'champion', 'miniboss', 'boss'];
export const MAP_MODES = ['auto', 'advance', 'lock'];
export const DEFAULTS = {
  mapMode: 'auto', lockMap: '', maxRank: 'elite', allowBoss: false, allowDungeon: false, allowPvp: false,
  hpPotAt: 0.45, mpPotAt: 0.25, fleeAt: 0.18, restAt: 0.5, mpReserve: 0.12,
  pickRarity: 0, sellBelow: 2, sellMaterials: true, keepEquipUpgrades: true,
  townBagFree: 4, townPotions: 2, townDurability: 0.2, buyHeal: 12, buyMana: 6, repair: true,
  stopLevel: 0, autoRespawn: true, maxDeaths: 3, autoStats: true, autoBuild: true, maxLvlOver: 5, maxEliteOver: 0, maxPack: 6,
  retreatAt: 0.33, huntEta: 3, hubWeight: 0.25, kite: true, useDash: true, useWaypoints: true, usePreset: true,
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const numOr = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);
export function normalizeCfg(c = {}) {
  const o = { ...DEFAULTS, ...c };
  o.mapMode = MAP_MODES.includes(o.mapMode) ? o.mapMode : 'auto'; o.maxRank = RANKS.includes(o.maxRank) ? o.maxRank : 'elite';
  o.huntEta = clamp(numOr(o.huntEta, 3), 0.5, 4); o.hubWeight = clamp(numOr(o.hubWeight, 0.25), 0, 1);
  for (const k of ['hpPotAt', 'mpPotAt', 'fleeAt', 'restAt', 'mpReserve', 'townDurability', 'retreatAt']) o[k] = clamp(numOr(o[k], DEFAULTS[k]), 0, 0.95);
  o.pickRarity = clamp(Math.round(numOr(o.pickRarity, 0)), 0, 6); o.sellBelow = clamp(Math.round(numOr(o.sellBelow, 2)), 0, 7);
  for (const k of ['townBagFree', 'townPotions', 'buyHeal', 'buyMana', 'stopLevel', 'maxDeaths', 'maxLvlOver', 'maxEliteOver', 'maxPack']) o[k] = Math.max(0, Math.round(numOr(o[k], DEFAULTS[k])));
  for (const k of ['allowBoss', 'allowDungeon', 'allowPvp', 'sellMaterials', 'keepEquipUpgrades', 'repair', 'autoRespawn', 'autoStats', 'autoBuild', 'kite', 'useDash', 'useWaypoints', 'usePreset']) o[k] = !!o[k];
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
  // best fit for the level, close to town, and not a map whose strongest monsters are far above the character (safety first)
  const score = m => -Math.abs(lvl + 1 - (m.lvl[0] + m.lvl[1]) / 2) + (levelGap(m, lvl) === 0 ? 2 : 0) - routeLength(maps, 'town', m.id, cfg.allowDungeon) * 0.15 - Math.max(0, m.lvl[1] - (lvl + 3)) * 1.5;
  return pool.slice().sort((a, b) => score(b) - score(a) || (a.id < b.id ? -1 : 1))[0].id;
}

// ---- town / stop ------------------------------------------------------------------------------------------------
/** state: {freeSlots, healPots, gold, minDur (0..1), potionPrice, canTown, sinceTown (s since the last visit)}. Returns a reason string or null. */
export function needTown(s, cfg) {
  if (!s.canTown) return null;
  if (s.freeSlots <= cfg.townBagFree) return 'bag';
  // restock only when it is worth the walk: the purse buys a few, and the last visit was not just now (unless we are completely out)
  const pp = s.potionPrice || 1, since = s.sinceTown == null ? 1e9 : s.sinceTown;
  if (s.healPots <= cfg.townPotions && s.gold >= pp * (s.healPots === 0 ? 2 : 4) && (since > 150 || s.healPots === 0 && since > 45)) return 'potions';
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
  if (!rankAllowed(m.rank || 'normal', cfg)) return true;
  const over = (m.rank && m.rank !== 'normal' || m.alpha) ? Math.min(cfg.maxLvlOver, plvl <= 12 ? Math.max(2, cfg.maxEliteOver ?? 0) : (cfg.maxEliteOver ?? 0)) : cfg.maxLvlOver;   // early game: elites up to 2 levels above are fine   // above-level elites / alphas are never pulled
  return (m.lvl || 1) > plvl + over;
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

// ---- hunting: value per second, clusters, danger-aware choice ----------------------------------------------------------
export const RANK_EXP = { normal: 1, elite: 3, champion: 5, miniboss: 12, boss: 40 };
const dst = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
/** exp a kill is worth to this character (same formula as Game.killMonster: rank multiplier, level-difference penalty, mutation bonus) */
export function expValue(m, plvl) {
  const base = (m.def && m.def.exp) || (m.lvl || 1) * 6, diff = Math.max(0.2, 1 - Math.max(0, plvl - (m.lvl || 1) - 4) * 0.1);
  return base * (RANK_EXP[m.rank || 'normal'] || 1) * diff * ((m.mutation && m.mutation.expMult) || 1);
}
/** group monsters into clusters: same pack id, or closer than `link` px to any member (single linkage) */
export function makeClusters(ms, link = 90) {
  const cl = [];
  for (const m of ms) {
    const hit = cl.filter(c => c.mem.some(o => (m.pack != null && o.pack === m.pack) || dst(o, m) < link));
    if (!hit.length) { cl.push({ mem: [m] }); continue; }
    const first = hit[0]; first.mem.push(m); for (let i = 1; i < hit.length; i++) { first.mem.push(...hit[i].mem); cl.splice(cl.indexOf(hit[i]), 1); }
  }
  for (const c of cl) { c.x = c.mem.reduce((a, m) => a + m.x, 0) / c.mem.length; c.y = c.mem.reduce((a, m) => a + m.y, 0) / c.mem.length; }
  return cl;
}
/** distance from point q to the segment a-b */
export function segDist(q, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy; if (l2 < 1e-6) return dst(q, a);
  const t = Math.max(0, Math.min(1, ((q.x - a.x) * dx + (q.y - a.y) * dy) / l2)); return Math.hypot(q.x - (a.x + t * dx), q.y - (a.y + t * dy));
}
/** Pick what to hunt next.  ctx: {x, y, lvl, hpf, monsters[], cfg, dps (damage/s estimate), speed (px/s), current, hub?{x,y}, range}
 *  -> {target, cluster, score, n, exp, eta} | null.  score = exp / (walk time + kill time + path penalty): dense, rewarding, close, safe clusters win;
 *  a cluster with a dangerous monster near it is skipped, one whose walk crosses a ctx.block zone is skipped, +8 s per dangerous monster near the way; what is already chasing us is handled first. */
export function pickHunt(ctx) {
  const { cfg } = ctx, me = { x: ctx.x, y: ctx.y }, dps = Math.max(5, ctx.dps || 20), speed = Math.max(30, ctx.speed || 80), range = ctx.range || 2400;
  const all = ctx.monsters.filter(m => !m.dead && !m.ally && !m.invuln && dst(m, me) <= range);
  const bad = all.filter(m => isDangerous(m, ctx.lvl, cfg)), ok = all.filter(m => !isDangerous(m, ctx.lvl, cfg));
  // something is already on us: deal with it first (nearest, weakest) instead of walking away with it hitting our back
  const urgent = ok.filter(m => m.aggro && dst(m, me) < (ctx.engage || 150)); if (urgent.length) { let t = null, tv = 1e9; for (const m of urgent) { const v = dst(m, me) + m.hp * 0.05; if (v < tv) { tv = v; t = m; } } return { target: t, cluster: { mem: urgent, x: t.x, y: t.y }, score: 99, n: urgent.length, exp: 0, eta: 0, kill: 0, urgent: true }; }
  let best = null;
  for (const c of makeClusters(ok)) {
    const n = c.mem.length, aggro = c.mem.filter(m => m.aggro && dst(m, me) < 280);
    if (bad.some(b => dst(b, c) < 200)) continue;                                   // never pull a pack that stands next to something we must not fight
    const weight = c.mem.reduce((a, m) => a + (m.rank === 'champion' ? 3 : m.rank && m.rank !== 'normal' ? 2 : 1), 0);   // an elite counts double, a champion triple
    if (weight > cfg.maxPack && !aggro.length) continue; if (ctx.hpf < 0.6 && n >= 3 && !aggro.length) continue;
    const d = Math.max(0, dst(c, me) - 60), exp = c.mem.reduce((a, m) => a + expValue(m, ctx.lvl), 0), hp = c.mem.reduce((a, m) => a + Math.max(1, m.hp), 0);
    if (ctx.block && ctx.block.some(z => segDist(z, me, c) < z.r && dst(z, me) > 20)) continue;   // the walk there passes through a dangerous monster's noticing range
    const pen = bad.reduce((a, b) => a + (segDist(b, me, c) < 150 ? 8 : 0), 0);
    const eta = d / speed * (cfg.huntEta || 3) + pen, kill = hp / dps * (1 + 0.12 * (n - 1)), hubPen = ctx.hub ? dst(ctx.hub, c) / speed * (cfg.hubWeight ?? 0.25) : 0;
    let score = exp / (eta + kill + hubPen + 2); if (aggro.length) score *= 1.6; if (ctx.current && c.mem.includes(ctx.current)) score *= 1.35;
    if (!best || score > best.score) best = { cluster: c, score, n, exp, eta, kill };
  }
  if (!best) return null;
  let t = null, td = 1e9; for (const m of best.cluster.mem) { const d = dst(m, me) - (m.aggro ? 40 : 0); if (d < td) { td = d; t = m; } }
  return { target: t, ...best };
}

// ---- telegraph geometry + dodge direction -----------------------------------------------------------------------------------
const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
/** Is player p (radius p.r) inside the shape a monster m is winding up?  tele: {kind, x, y, r, a, arc, len, w, t, dur}.
 *  -> null (safe) or {a: escape heading (rad), t: seconds until it lands, kind}. Escape is sideways for cones / lines / dashes, radial for rings. */
export function telegraphThreat(tele, m, p, margin = 10) {
  if (!tele || tele.dur == null) return null; const left = Math.max(0, tele.dur - (tele.t || 0)), pr = (p.r || 6) + margin; const ox = tele.x != null ? tele.x : m.x, oy = tele.y != null ? tele.y : m.y;
  const radial = (cx, cy) => Math.atan2(p.y - cy, p.x - cx);
  switch (tele.kind) {
    case 'circle': case 'nova': { const cx = tele.kind === 'nova' ? m.x : ox, cy = tele.kind === 'nova' ? m.y : oy; return Math.hypot(p.x - cx, p.y - cy) < (tele.r || 40) + pr ? { a: radial(cx, cy), t: left, kind: tele.kind } : null; }
    case 'cone': { const d = Math.hypot(p.x - m.x, p.y - m.y); if (d > (tele.r || 50) + pr) return null; const da = angDiff(Math.atan2(p.y - m.y, p.x - m.x), tele.a); if (Math.abs(da) > (tele.arc || 1.5) / 2 + Math.atan2(pr, Math.max(d, 8))) return null; return { a: tele.a + (da >= 0 ? 1 : -1) * Math.PI / 2, t: left, kind: 'cone' }; }
    case 'line': case 'dash': {
      const len = tele.len || 80, dx = Math.cos(tele.a), dy = Math.sin(tele.a), rx = p.x - m.x, ry = p.y - m.y, along = rx * dx + ry * dy, side = rx * -dy + ry * dx;
      if (along < -pr || along > len + pr || Math.abs(side) > (tele.w || 8) / 2 + pr) return null; return { a: tele.a + (side >= 0 ? 1 : -1) * Math.PI / 2, t: left, kind: tele.kind };
    }
    default: return null;
  }
}
/** Pick the most urgent threat among monsters. mons: [{m}] with m.tele. Returns the telegraphThreat result with .m or null. */
export function mostUrgentThreat(mons, p, margin) {
  let best = null; for (const m of mons) { const th = telegraphThreat(m.tele, m, p, margin); if (th && (!best || th.t < best.t)) { th.m = m; best = th; } } return best;
}

// ---- movement helpers --------------------------------------------------------------------------------------------------------
/** pick the most open heading away from threats. threats: [{x,y,w?}], free(x,y)->bool, opts {step, bias:{x,y}}; returns {x,y} unit vector or null (cornered) */
export function kiteDir(p, threats, free, opts = {}) {
  const step = opts.step || 56; let best = null, bs = -1e9;
  for (let i = 0; i < 16; i++) {
    const a = i * Math.PI / 8, c = Math.cos(a), s = Math.sin(a); let room = 0;
    for (let k = 1; k <= 3; k++) { if (!free(p.x + c * step * k / 3, p.y + s * step * k / 3)) break; room = k; }
    if (room < 2) continue;
    const q = { x: p.x + c * step, y: p.y + s * step }; let sc = room * 6;
    for (const t of threats) { const d = Math.hypot(t.x - q.x, t.y - q.y), d0 = Math.hypot(t.x - p.x, t.y - p.y); sc += (Math.min(d, 260) - Math.min(d0, 260)) * (t.w || 1); sc += Math.min(d, 200) * 0.2 * (t.w || 1); }
    if (opts.bias) sc += ((opts.bias.x * c + opts.bias.y * s)) * 25;
    if (sc > bs) { bs = sc; best = { x: c, y: s }; }
  }
  return best;
}
/** bend a heading away from things we do not want to walk into. avoid: [{x,y,r}] (r = keep-out radius). Returns unit vector. */
export function steerAvoid(mv, p, avoid) {
  let x = mv.x, y = mv.y; for (const a of avoid) {
    const d = Math.hypot(a.x - p.x, a.y - p.y), R = (a.r || 120) + 90; if (d >= R || d < 1) continue;
    const rx = (a.x - p.x) / d, ry = (a.y - p.y) / d; if (mv.x * rx + mv.y * ry < -0.2) continue;           // only things in front of us matter
    const w = (1 - d / R) * 2.4, tx = -ry, ty = rx, sg = (mv.x * tx + mv.y * ty) >= 0 ? 1 : -1;               // slide around on the side we already lean to
    x += tx * sg * w + -rx * w * 0.6; y += ty * sg * w + -ry * w * 0.6;
  }
  const l = Math.hypot(x, y) || 1; return { x: x / l, y: y / l };
}

// ---- fast travel -------------------------------------------------------------------------------------------------------------------
/** Which known waypoint is the best jump on the way to `to`?  known: map ids with a waypoint (town always).  -> id | null (walk).
 *  Chooses the waypoint map with the fewest portal hops left to the destination, if that is clearly fewer than walking from `here`. */
export function warpPlan(maps, known, here, to, dungeons = false) {
  if (here === to) return null; const cand = known.filter(id => id !== here); let best = null, bl = routeLength(maps, here, to, dungeons) - 0.5;
  for (const id of cand) { const l = id === to ? 0 : routeLength(maps, id, to, dungeons); if (l < bl) { bl = l; best = id; } }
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
  reset(t0 = 0) { this.t0 = t0; this.now = t0; this.kills = 0; this.exp = 0; this.gold = 0; this.drops = 0; this.deaths = 0; this.trips = 0; this.sold = 0; this.potionsUsed = 0; this.levels = 0; this.startLvl = null; this.endLvl = null; this.soldGold = 0; this.bought = 0; this.tm = { fight: 0, roam: 0, loot: 0, rest: 0, travel: 0, town: 0, flee: 0, dead: 0, other: 0 }; this.casts = {}; this.reasons = {}; this.selfDefence = 0; this.relocations = 0; this.dodges = 0; this.kites = 0; this.retreats = 0; }
  /** time accounting by activity (seconds of simulated time) */
  acct(cat, dt) { this.tm[cat] = (this.tm[cat] || 0) + dt; }
  tick(now) { this.now = now; }
  get elapsed() { return Math.max(0, this.now - this.t0); }
  get expPerHour() { return this.elapsed < 5 ? 0 : Math.round(this.exp / this.elapsed * 3600); }
  get killsPerMin() { return this.elapsed < 5 ? 0 : Math.round(this.kills / this.elapsed * 600) / 10; }
  get expPerMin() { return this.elapsed < 5 ? 0 : Math.round(this.exp / this.elapsed * 60); }
  toJSON() { return { kills: this.kills, exp: this.exp, expPerHour: this.expPerHour, expPerMin: this.expPerMin, potionsUsed: this.potionsUsed, bought: this.bought, gold: this.gold, drops: this.drops, deaths: this.deaths, trips: this.trips, sold: this.sold, soldGold: this.soldGold, pickups: this.drops, relocations: this.relocations, reasons: this.reasons, selfDefence: this.selfDefence, dodges: this.dodges, kites: this.kites, retreats: this.retreats, casts: this.casts, levels: this.levels, time: Object.fromEntries(Object.entries(this.tm).map(([k, v]) => [k, Math.round(v)])), elapsed: Math.round(this.elapsed) }; }
}
export const fmtTime = s => { s = Math.floor(s); const m = Math.floor(s / 60), h = Math.floor(m / 60); return (h ? h + ':' + String(m % 60).padStart(2, '0') : String(m)) + ':' + String(s % 60).padStart(2, '0'); };
