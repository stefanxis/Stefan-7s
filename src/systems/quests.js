/* systems/quests.js — runtime quest/achievement/codex/bounty state.
 * API: new QuestState({quests?, achievements?, data?})
 *   accept(id,{lvl}) -> {ok,reason?}   abandon(id)   event({type,target?,count?,value?})-> {progress:[ids], completed:[ids], achievements:[ids]}
 *     event types: kill(target=monsterId|family), collect(target=itemId), enter(target=mapId), boss(target=bossId), explore, dungeon(target=dungeonId), level(value), craft, gold(value)
 *   claim(id)->{ok,reward}  (reward {exp,gold,items}; chains `next` quest to available)  achievementReward(id) { const a = this.achDefs.find(x => x.id === id); return a ? a.reward || {} : null; }
  isComplete(id)  progressOf(id)
 *   counters: counter(key) e.g. 'kill', 'kill:wolf', 'boss', 'enter:forest'
 *   codex: unlock(category,id)->bool (new) codexCount(category)   achievements: unlocked map {id:time}
 *   generateBounties(seed, day, {playerLvl, monsters, templates, count}) -> deterministic daily bounty list
 *   toJSON()/QuestState.fromJSON(o,opts)
 * Quest def: {id,type,target,count,reward,reqLvl,next?}. Achievement def: {id, counter|stat|event, count|target|goal}, tolerant of field names.
 */
import { getGameData } from './data.js';
import { rng, hashStr } from '../core/rng.js';

const MAX_ACTIVE = 25; const MAX_COUNTERS = 2000;
const TYPE_KEY = { kill: 'kill', collect: 'collect', boss: 'boss', explore: 'enter', dungeon: 'dungeon' };

export class QuestState {
  constructor(o = {}) {
    const d = o.data || getGameData();
    this.quests = (o.quests || d.QUESTS || []).slice(); this.achDefs = o.achievements || d.ACHIEVEMENTS || [];
    this._q = new Map(this.quests.map(q => [q.id, q]));
    this.maps = o.maps || d.MAPS || []; this.visited = {};
    this.active = {}; this.done = {}; this.claimed = {}; this.counters = {}; this.achievements = {}; this.codex = {}; this.unlockedQuests = {};
    this.meta = {}; this.dyn = []; this.curMap = null; // WP4: rewards/crafting/hunter state (systems/rewards.js) and rotating dynamic quest defs
  }
  /** register a generated quest (daily/weekly/repeatable/dynamic). Persisted in toJSON; bounded. */
  addDynamic(def) { if (this._q.has(def.id)) return false; this.quests.push(def); this._q.set(def.id, def); this.dyn.push(def); if (this.dyn.length > 80) this.removeDynamic(this.dyn[0].id); return true; }
  removeDynamic(id) { this.dyn = this.dyn.filter(q => q.id !== id); this.quests = this.quests.filter(q => q.id !== id); this._q.delete(id); delete this.active[id]; delete this.claimed[id]; delete this.done[id]; }
  def(id) { return this._q.get(id); }
  counter(k) { return this.counters[k] || 0; }
  available(lvl = 1) { return this.quests.filter(q => !this.active[q.id] && !this.claimed[q.id] && (q.reqLvl || 1) <= lvl && (!q.requires || this.claimed[q.requires]) && !this._isChainChild(q.id)); }
  _isChainChild(id) { return this.quests.some(q => q.next === id && !this.claimed[q.id]); }
  accept(id, o = {}) {
    const q = this.def(id); if (!q) return { ok: false, reason: 'unknown' };
    if (this.active[id] || this.claimed[id]) return { ok: false, reason: 'already' };
    if ((q.reqLvl || 1) > (o.lvl || 1)) return { ok: false, reason: 'level' };
    if (Object.keys(this.active).length >= MAX_ACTIVE) return { ok: false, reason: 'log-full' };
    this.active[id] = { progress: 0, start: { ...this._snapshot(q) } }; return { ok: true };
  }
  _snapshot(q) { return {}; }
  abandon(id) { delete this.active[id]; }
  _matches(q, ev) {
    const want = TYPE_KEY[q.type] || q.type; const evt = ev.type;
    if (q.type === 'collect') { if (evt !== 'collect') return false; }
    else if (want !== evt && !(q.type === 'explore' && evt === 'explore')) return false;
    if (q.map && ev.map !== q.map) return false;
    if (!q.target || q.target === '*') return true;
    return q.target === ev.target || q.target === ev.family || q.target === ev.map || (ev.tags && ev.tags.includes(q.target));
  }
  event(ev) {
    if (ev.map == null && this.curMap) ev = { ...ev, map: this.curMap };
    const res = { progress: [], completed: [], achievements: [] }; const n = ev.count != null ? ev.count : 1;
    // counters (bounded key space). Metrics follow data/quests.js ACHIEVEMENTS: kill level crit gold_earned bosses_killed boss_kill:<id>
    // maps_visited visit_map:<id> visit_biome:<biome> craft enhance_max cook socket items_collected death pvp_win guild_war_win sin_level ...
    const bump = (k, v = n) => { if (this.counters[k] == null && Object.keys(this.counters).length >= MAX_COUNTERS) return; this.counters[k] = (this.counters[k] || 0) + v; };
    const set = (k, v) => { if (this.counters[k] == null && Object.keys(this.counters).length >= MAX_COUNTERS) return; this.counters[k] = Math.max(this.counters[k] || 0, v); };
    const T = String(ev.type || ''); const tgt = ev.target != null ? String(ev.target).slice(0, 48) : null;
    if (/^[a-z_]{1,24}$/.test(T)) {
      if (T === 'kill') { bump('kill'); if (ev.crit) bump('crit', ev.crit === true ? 1 : ev.crit); if (tgt) bump('kill:' + tgt); if (ev.family) bump('family:' + String(ev.family).slice(0, 32)); if (ev.mythic) bump('mythic_kill'); if (ev.doppel) bump('doppel_kill'); }
      else if (T === 'boss') { bump('bosses_killed'); if (tgt) bump('boss_kill:' + tgt); if (ev.flawless) bump('boss_flawless'); if (ev.speed) bump('boss_speedkill'); }
      else if (T === 'enter' || T === 'explore') { if (tgt && !this.visited[tgt]) { this.visited[tgt] = 1; set('maps_visited', Object.keys(this.visited).length); set('visit_map:' + tgt, 1); const mp = this.maps.find(m => m.id === tgt); if (mp) { const same = this.maps.filter(m => m.biome === mp.biome && m.kind !== 'city'); if (same.length && same.every(m => this.visited[m.id])) set('visit_biome:' + mp.biome, 1); } } if (tgt) bump(T + ':' + tgt, 0); }
      else if (T === 'collect') { bump('items_collected'); if (tgt) bump('collect:' + tgt); }
      else if (T === 'level') set('level', ev.value | 0);
      else if (T === 'gold') bump('gold_earned', Math.max(0, ev.value | 0));
      else if (T === 'metric') { const k = String(ev.key || '').slice(0, 40); if (/^[a-z_0-9:]+$/.test(k)) { const v = Number(ev.value); if (isFinite(v)) { if (ev.mode === 'add') bump(k, Math.max(0, v)); else set(k, v); } } } // absolute/derived counters fed by game/achfeed.js (sin_level, codex_monsters, sets_completed, ending ...)
      else { bump(T); if (tgt) bump(T + ':' + tgt); }
    }
    for (const id of Object.keys(this.active)) {
      const q = this.def(id); const st = this.active[id]; if (!q || st.complete) continue;
      if (this._matches(q, ev)) { st.progress = Math.min(q.count || 1, st.progress + n); res.progress.push(id); if (st.progress >= (q.count || 1)) { st.complete = true; this.done[id] = true; res.completed.push(id); } }
    }
    for (const a of this.achDefs) {
      if (this.achievements[a.id]) continue; const key = a.metric || a.counter || a.stat || a.key || a.event; const goal = a.goal || a.count || a.target || a.n || 1;
      if (key && this.counters[key] != null && this.counters[key] >= goal) { this.achievements[a.id] = this.counters.time || 1; res.achievements.push(a.id); }
    }
    return res;
  }
  _tracked(type, target) { return true; }
  achievementReward(id) { const a = this.achDefs.find(x => x.id === id); return a ? a.reward || {} : null; }
  isComplete(id) { return !!(this.active[id] && this.active[id].complete); }
  progressOf(id) { const q = this.def(id), st = this.active[id]; return q && st ? { have: st.progress, need: q.count || 1 } : null; }
  claim(id) {
    const st = this.active[id], q = this.def(id); if (!st || !st.complete) return { ok: false, reason: 'incomplete' };
    delete this.active[id]; this.claimed[id] = true; delete this.done[id];
    if (q.next) this.unlockedQuests[q.next] = true;
    if (q.repeat) { const m = this.meta; m.rep = m.rep || {}; m.rep[id] = q.repeat === 'weekly' ? m.curWeek : m.curDay; }
    return { ok: true, reward: q.reward || {}, next: q.next };
  }
  unlock(cat, id) { const c = this.codex[cat] = this.codex[cat] || {}; if (c[id]) return false; c[id] = 1; return true; }
  codexCount(cat) { return this.codex[cat] ? Object.keys(this.codex[cat]).length : 0; }
  toJSON() { return { active: this.active, done: this.done, claimed: this.claimed, counters: this.counters, achievements: this.achievements, codex: this.codex, unlockedQuests: this.unlockedQuests, visited: this.visited, meta: this.meta, dyn: this.dyn }; }
  static fromJSON(o, opts) { const q = new QuestState(opts); Object.assign(q, { active: o.active || {}, done: o.done || {}, claimed: o.claimed || {}, counters: o.counters || {}, achievements: o.achievements || {}, codex: o.codex || {}, unlockedQuests: o.unlockedQuests || {}, visited: o.visited || {}, meta: o.meta || {} }); for (const d of o.dyn || []) q.addDynamic(d); return q; }
}

/** Deterministic bounties for (seed, day). Templates per data/quests.js BOUNTY_TEMPLATES: {id,type,tier,count:{min,max}|[a,b]|n,reward:{goldPerLvl,expPerLvl,token,tokens},expiresHours}. */
export function generateBounties(seed, day, o = {}) {
  const d = o.data || getGameData(); const r = rng(hashStr('bounty' + seed + ':' + day)); const lvl = o.playerLvl || 1;
  const near = x => Math.abs((x.lvl != null ? x.lvl : (Array.isArray(x.lvl) ? x.lvl[0] : 1)) - lvl) <= 8;
  const mons = (o.monsters || d.MONSTERS || []).filter(m => Math.abs((m.lvl || 1) - lvl) <= 8);
  const bosses = (d.BOSSES || []).filter(m => Math.abs((m.lvl || 1) - lvl) <= 15);
  const mats = (d.ITEMS || []).filter(i => i.type === 'material' && Math.abs((i.lvl || 1) - lvl) <= 8);
  const maps = (o.maps || d.MAPS || []).filter(m => m.kind !== 'city' && m.lvl && m.lvl[0] <= lvl + 3 && m.lvl[1] >= lvl - 5);
  let tpls = o.templates || d.BOUNTY_TEMPLATES;
  if (!tpls || !tpls.length) tpls = [{ id: 'hunt', type: 'kill', tier: 'normal', count: { min: 5, max: 15 }, reward: { goldPerLvl: 8, expPerLvl: 12 }, expiresHours: 24 }, { id: 'slayer', type: 'kill', tier: 'elite', count: { min: 1, max: 3 }, reward: { goldPerLvl: 20, expPerLvl: 40 }, expiresHours: 24 }];
  const cnt = c => (c == null ? 5 : typeof c === 'number' ? c : Array.isArray(c) ? r.int(c[0], c[1]) : r.int(c.min, c.max));
  const out = []; const want = o.count || 3; const used = new Set();
  for (let guard = 0; out.length < want && guard < want * 8; guard++) {
    const t = r.pick(tpls); let target = null, tl = lvl;
    if (t.type === 'kill') { const pool = mons.filter(m => ['normal', 'elite', 'champion', 'miniboss'].includes(t.tier) ? m.rank === t.tier : true); const m = (pool.length ? pool : mons); if (!m.length) continue; const x = r.pick(m); target = x.id; tl = x.lvl || lvl; }
    else if (t.type === 'boss') { if (!bosses.length) continue; const x = r.pick(bosses); target = x.id; tl = x.lvl || lvl; }
    else if (t.type === 'collect') { if (!mats.length) continue; const x = r.pick(mats); target = x.id; tl = x.lvl || lvl; }
    else if (t.type === 'explore') { if (!maps.length) continue; const x = r.pick(maps); target = x.id; tl = lvl; }
    else continue;
    const key = t.id + ':' + target; if (used.has(key)) continue; used.add(key);
    const c = cnt(t.count); const rw = t.reward || {};
    out.push({ id: `b${day}-${out.length}`, template: t.id, type: t.type, tier: t.tier, target, count: c, reqLvl: Math.max(1, tl - 3), reward: { gold: Math.round((rw.goldPerLvl || 6) * tl), exp: Math.round((rw.expPerLvl || 10) * tl), token: rw.token, tokens: rw.tokens || 0, items: [] }, expiresHours: t.expiresHours || 24, day });
  }
  return out;
}
