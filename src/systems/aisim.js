/* systems/aisim.js — AI adventurer world simulation with tiered LOD.
 * API: new WorldSim({seed, n=60, maps?, materials?, ledger?, market?, guilds?})
 *   sim.tick(dtGameSeconds, ctx={playerMap}) -> steps run (bounded per call); near-player adventurers simulated every step (detail), others every FAR_EVERY steps (summary, rewards scaled)
 *   sim.adventurers[] {id,name,cls,lvl,exp,gold,power,pers,job,goal,map,party,guild,mem(ring<=MEM_CAP),rep,friends,rivals,inv,alive,retired,legendary}
 *   sim.events (active world events), sim.log (ring buffer 200), sim.stats {kills,deaths,bossKills,retired,trades,...}
 *   sim.triggerEvent(type) ; sim.summary() ; sim.serialize() / WorldSim.deserialize(o, opts)
 *   WORLD_EVENT_TYPES (>=10), JOBS, STEP, N_DEFAULT
 * Deterministic: each step uses rng(hash(seed,step)); state is JSON only.
 */
import { rng, hashStr } from '../core/rng.js';
import { clamp } from './data.js';
import { Ledger, Market } from './economy.js';
import { addExp as _unused } from './stats.js';
import { expToLevel, LEVEL_CAP } from './stats.js';
import { pickFarmMap, levelGap, townPlan, killExp, HUNT_STEPS, TOWN_STEPS, FIELD_SPREAD } from './botlogic.js';

export const STEP = 60;           // game seconds per sim step
export const FAR_EVERY = 5;       // far adventurers act every N steps
export const N_DEFAULT = 60;
export const MEM_CAP = 12; export const LOG_CAP = 200; export const CHRON_CAP = 300; export const INV_CAP = 40; export const MAX_STEPS_PER_TICK = 240;
export const JOBS = ['bossHunter', 'adventurer', 'merchant', 'explorer'];
export const CLASSES = ['swordsman', 'archer', 'mage', 'assassin', 'paladin', 'necromancer'];
export const WORLD_EVENT_TYPES = ['blood-moon', 'merchant-caravan', 'monster-invasion', 'treasure-rain', 'plague', 'festival', 'meteor-fall', 'demon-portal', 'guild-tournament', 'eclipse', 'harvest-bounty', 'boss-awakening'];
const EVENT_FX = { 'blood-moon': { exp: 1.3, risk: 1.5 }, 'merchant-caravan': { trade: 1.5 }, 'monster-invasion': { risk: 1.4, exp: 1.2 }, 'treasure-rain': { gold: 1.3 }, plague: { risk: 1.2, exp: 0.8 }, festival: { exp: 1.1, gold: 1.1 }, 'meteor-fall': { loot: 1.5 }, 'demon-portal': { risk: 1.6, exp: 1.5 }, 'guild-tournament': { exp: 1.1 }, eclipse: { risk: 1.2, loot: 1.2 }, 'harvest-bounty': { loot: 1.3 }, 'boss-awakening': { risk: 1.3, boss: 2 } };
/** Gameplay meaning of each world event (consumed by game/worldfx.js). Multipliers apply on the event map (or everywhere when ev.map is null). */
export const EVENT_GAMEPLAY = {
  'blood-moon': { name: { en: 'Blood Moon', th: 'จันทร์โลหิต' }, desc: { en: 'Monsters swarm and elites rise. More EXP, darker nights.', th: 'ฝูงมอนสเตอร์และเอลีทเพิ่มขึ้น EXP มากขึ้น กลางคืนมืดลง' }, spawnMul: 1.5, eliteBonus: 0.12, expMul: 1.3, dark: 0.22, danger: 1.2 },
  'merchant-caravan': { name: { en: 'Merchant Caravan', th: 'ขบวนพ่อค้า' }, desc: { en: 'A caravan camps in the field: rare stock at a discount.', th: 'ขบวนพ่อค้าตั้งแคมป์ในสนาม ขายของหายากราคาลด' }, caravan: true, priceMul: 0.85 },
  'monster-invasion': { name: { en: 'Monster Invasion', th: 'มอนสเตอร์บุก' }, desc: { en: 'Waves of monsters storm the area; elite waves drop extra loot.', th: 'มอนสเตอร์บุกเป็นระลอก เอลีทดรอปของเพิ่ม' }, invasion: true, spawnMul: 1.3, eliteBonus: 0.08, expMul: 1.2, dropMul: 1.15 },
  'treasure-rain': { name: { en: 'Treasure Rain', th: 'ฝนสมบัติ' }, desc: { en: 'Gold falls from monsters and coin purses drop from the sky.', th: 'มอนสเตอร์ดรอปทองมากขึ้น และถุงเงินตกลงมา' }, goldMul: 1.5, rain: 'gold' },
  plague: { name: { en: 'Plague', th: 'โรคระบาด' }, desc: { en: 'Poisoned air drains HP over time (resist with VIT); potions are scarce.', th: 'อากาศพิษดูดเลือดเรื่อยๆ (ต้านด้วย VIT) ยาขาดตลาด' }, plague: true, expMul: 0.9, scarce: ['potion'] },
  festival: { name: { en: 'Festival', th: 'เทศกาล' }, desc: { en: 'Everything is cheaper and the world gives a little extra EXP and gold.', th: 'ของถูกลง ได้ EXP และทองเพิ่มเล็กน้อย' }, expMul: 1.1, goldMul: 1.1, priceMul: 0.9 },
  'meteor-fall': { name: { en: 'Meteor Fall', th: 'อุกกาบาตตก' }, desc: { en: 'Meteors crash into the map leaving loot-rich craters.', th: 'อุกกาบาตตกทิ้งหลุมสมบัติ' }, meteors: true, dropMul: 1.3 },
  'demon-portal': { name: { en: 'Demon Portal', th: 'ประตูปีศาจ' }, desc: { en: 'A portal tears open and spits out dark elites. Great EXP, great danger.', th: 'ประตูปีศาจเปิด ปล่อยเอลีทมืดออกมา EXP สูง อันตรายสูง' }, portal: true, spawnMul: 1.2, eliteBonus: 0.15, expMul: 1.5, danger: 1.4 },
  'guild-tournament': { name: { en: 'Guild Tournament', th: 'ทัวร์นาเมนต์กิลด์' }, desc: { en: 'Guilds compete; guild goal progress and funds are boosted.', th: 'กิลด์แข่งขัน ความคืบหน้าเป้าหมายและกองทุนกิลด์เพิ่มขึ้น' }, guildBoost: 1.5, expMul: 1.1 },
  eclipse: { name: { en: 'Eclipse', th: 'สุริยุปราคา' }, desc: { en: 'The sun dies: low visibility, higher rare-drop chance, more elites.', th: 'ดวงอาทิตย์ดับ ทัศนวิสัยต่ำ ดรอปหายากมากขึ้น เอลีทมากขึ้น' }, dark: 0.35, dropMul: 1.25, eliteBonus: 0.08 },
  'harvest-bounty': { name: { en: 'Harvest Bounty', th: 'ฤดูเก็บเกี่ยว' }, desc: { en: 'Materials and drops are plentiful.', th: 'วัตถุดิบและไอเทมดรอปมากขึ้น' }, dropMul: 1.3, matMul: 1.5 },
  'boss-awakening': { name: { en: 'Boss Awakening', th: 'บอสตื่น' }, desc: { en: 'The area boss awakens stronger. AI adventurers raid it; rewards doubled.', th: 'บอสประจำพื้นที่ตื่นแข็งแกร่งขึ้น นักผจญภัย AI ร่วมบุก รางวัลสองเท่า' }, raid: true, bossHp: 1.25, bossReward: 2, danger: 1.3 },
};
/** Aggregate gameplay modifiers of the active events for a map. */
export function eventMods(events, mapId) {
  const m = { spawnMul: 1, eliteBonus: 0, expMul: 1, goldMul: 1, dropMul: 1, priceMul: 1, dark: 0, danger: 1, matMul: 1, guildBoost: 1, flags: [], active: [] };
  for (const ev of events || []) { if (ev.map && ev.map !== mapId) continue; const g = EVENT_GAMEPLAY[ev.type]; if (!g) continue; m.active.push(ev.type);
    for (const k of ['spawnMul', 'expMul', 'goldMul', 'dropMul', 'priceMul', 'matMul', 'guildBoost', 'danger']) if (g[k]) m[k] *= g[k];
    if (g.eliteBonus) m.eliteBonus += g.eliteBonus; if (g.dark) m.dark = Math.max(m.dark, g.dark);
    for (const f of ['caravan', 'invasion', 'rain', 'plague', 'meteors', 'portal', 'raid']) if (g[f]) m.flags.push(f); }
  return m;
}
export const MERCHANT_TYPES = {
  honest: { name: { en: 'Honest', th: 'ซื่อสัตย์' }, markup: 1.0, scarceBonus: 1.15 },
  greedy: { name: { en: 'Greedy', th: 'โลภมาก' }, markup: 1.25, scarceBonus: 1.5 },
  generous: { name: { en: 'Generous', th: 'ใจกว้าง' }, markup: 0.88, scarceBonus: 1.05 },
  shady: { name: { en: 'Shady', th: 'น่าสงสัย' }, markup: 1.1, scarceBonus: 1.3, rare: true },
  collector: { name: { en: 'Collector', th: 'นักสะสม' }, markup: 1.05, scarceBonus: 1.2 },
};
const FIRST = ['Aldric', 'Brenna', 'Cassian', 'Dara', 'Edric', 'Fenna', 'Gorm', 'Hale', 'Isolde', 'Joran', 'Kael', 'Lyra', 'Mordain', 'Nyx', 'Orsin', 'Petra', 'Quill', 'Rowan', 'Sera', 'Tobin', 'Ulric', 'Vesna', 'Wulf', 'Xena', 'Yorick', 'Zephyr'];
const LAST = ['Ashford', 'Blackwood', 'Crowe', 'Dunmere', 'Emberly', 'Frost', 'Grimm', 'Hollow', 'Ironside', 'Kestrel'];
const DEFAULT_MAPS = [
  { id: 'town', lvl: [1, 100], kind: 'city', connections: [{ to: 'forest' }] },
  { id: 'forest', lvl: [1, 20], connections: [{ to: 'town' }, { to: 'desert' }], boss: 'treant' },
  { id: 'desert', lvl: [15, 40], connections: [{ to: 'forest' }, { to: 'crypt' }], boss: 'sandworm' },
  { id: 'crypt', lvl: [35, 65], kind: 'dungeon', connections: [{ to: 'desert' }, { to: 'hell' }], boss: 'lich' },
  { id: 'hell', lvl: [60, 100], kind: 'dungeon', connections: [{ to: 'crypt' }], boss: 'archdemon' },
];
const DEFAULT_MATS = ['mat-bone', 'mat-hide', 'mat-ore', 'mat-crystal', 'mat-essence'];

export class WorldSim {
  constructor(o = {}) {
    this.seed = o.seed != null ? o.seed : 1; this.step = 0; this.time = 0; this.acc = 0;
    this.maps = (o.maps && o.maps.length ? o.maps : DEFAULT_MAPS).map(m => ({ id: m.id, lvl: m.lvl || [1, 100], kind: m.kind, boss: m.boss, connections: (m.connections || []).map(c => c.to) }));
    this.materials = o.materials || DEFAULT_MATS;
    this.ledger = o.ledger || new Ledger({ cap: o.moneyCap || 2000000 });
    const base = {}; for (const m of this.materials) base[m] = 20; // default base prices
    this.market = o.market || new Market({ basePrices: o.basePrices || base, ledger: this.ledger });
    this.adventurers = []; this.events = []; this.log = []; this.nextId = 1; this.retiredCount = 0;
    this.stats = { kills: 0, deaths: 0, bossKills: 0, retired: 0, trades: 0, levelUps: 0, partiesFormed: 0, eventsSpawned: 0, upgrades: 0 };
    this.bossCooldown = {}; this.legends = []; this.chronicle = []; this.notices = []; this.raid = null; this.raidHistory = []; this.raidCount = 0;
    if (!o.empty) { const r = rng(hashStr('init' + this.seed)); for (let i = 0; i < (o.n || N_DEFAULT); i++) this.adventurers.push(this._spawn(r)); }
  }
  _hashRng() { return rng((hashStr('s' + this.seed) ^ Math.imul(this.step + 1, 2654435761)) >>> 0); }
  _spawn(r, lvl) {
    const id = this.nextId++; const cls = r.pick(CLASSES);
    const L = lvl || r.int(1, 25);
    const a = { id: 'a' + id, name: r.pick(FIRST) + ' ' + r.pick(LAST), cls, lvl: L, exp: 0, gold: r.int(20, 200), power: L * 10, job: r.pick(JOBS),
      pers: { bravery: +r.range(0.1, 1).toFixed(2), greed: +r.range(0.1, 1).toFixed(2), social: +r.range(0.1, 1).toFixed(2), curiosity: +r.range(0.1, 1).toFixed(2), prudence: +r.range(0.1, 1).toFixed(2) },
      goal: null, map: 'town', party: null, guild: null, mem: [], rep: 0, friends: [], rivals: [], inv: {}, alive: true, restUntil: 0, retired: false, legendary: false, bossKills: 0, age: 0 };
    a.goal = this._newGoal(a, r); a.map = this._bestMapFor(a, r); a.kills = 0; if (r.chance(0.2)) a.map = 'town'; this._initPhase(a, r); return a;
  }
  _bestMapFor(a, r) { const occ = {}; for (const o of this.adventurers) if (o !== a && !o.retired && o.phase === 'hunt') occ[o.map] = (occ[o.map] || 0) + 1; const m = pickFarmMap(this.maps, a.lvl, r, FIELD_SPREAD, occ); return m ? m.id : 'town'; }
  _newGoal(a, r) {
    const types = a.job === 'merchant' ? ['trade', 'earn'] : a.job === 'bossHunter' ? ['boss', 'level'] : a.job === 'explorer' ? ['explore', 'level'] : ['level', 'earn', 'gear'];
    const type = r.pick(types);
    return { type, target: type === 'level' ? Math.min(LEVEL_CAP, a.lvl + r.int(2, 6)) : type === 'earn' ? a.gold + r.int(200, 2000) : type === 'boss' ? 1 : 5, progress: 0 };
  }
  _mem(a, t, text) { a.mem.push({ t: Math.floor(this.time), e: text }); if (a.mem.length > MEM_CAP) a.mem.shift(); }
  _log(e, extra) { this.log.push({ t: Math.floor(this.time), e, ...(extra || {}) }); if (this.log.length > LOG_CAP) this.log.shift(); }
  _fx(map, key, d = 1) { let v = d; for (const ev of this.events) if (!ev.map || ev.map === map) if (EVENT_FX[ev.type] && EVENT_FX[ev.type][key]) v *= EVENT_FX[ev.type][key]; return v; }
  triggerEvent(type, r) {
    r = r || this._hashRng(); if (!WORLD_EVENT_TYPES.includes(type)) return false; if (this.events.length >= 4) return false;
    const m = r.pick(this.maps.filter(m => m.kind !== 'city')); const ev = { type, map: type === 'eclipse' || type === 'blood-moon' ? null : m.id, until: this.time + r.int(1800, 7200) };
    this.events.push(ev); this.stats.eventsSpawned++; this._log('event:' + type, { map: ev.map }); this._chron('event', { type, map: ev.map, until: ev.until }); this._notice('start', ev);
    if (type === 'boss-awakening') { const bm = ev.map ? this.maps.find(x => x.id === ev.map) : null; if (!bm || !bm.boss) { const maxLvl = Math.max(...this.adventurers.map(x => x.lvl)); let withBoss = this.maps.filter(x => x.boss && x.lvl[0] <= maxLvl + 6); if (!withBoss.length) withBoss = this.maps.filter(x => x.boss); if (withBoss.length) { ev.map = r.pick(withBoss).id; } } this.startRaid(ev.map, { until: ev.until }); }
    return true;
  }
  _chron(kind, o) { this.chronicle.push({ t: Math.floor(this.time), kind, ...o }); if (this.chronicle.length > CHRON_CAP) this.chronicle.shift(); }
  _notice(phase, ev) { this.notices.push({ phase, type: ev.type, map: ev.map || null, t: Math.floor(this.time) }); if (this.notices.length > 20) this.notices.shift(); }
  /** pop pending world announcements (game turns them into banners) */
  drainNotices() { const n = this.notices; this.notices = []; return n; }
  activeEvents(mapId) { return this.events.filter(e => !e.map || !mapId || e.map === mapId); }
  mods(mapId) { return eventMods(this.events, mapId); }
  /** Public entry. dt = game seconds. */
  tick(dt, ctx = {}) {
    this.acc += Math.max(0, dt); let n = 0;
    while (this.acc >= STEP && n < MAX_STEPS_PER_TICK) { this.acc -= STEP; this._step(ctx); n++; }
    if (this.acc > STEP * MAX_STEPS_PER_TICK) this.acc = 0; // drop backlog instead of spiral
    return n;
  }
  _step(ctx) {
    const r = this._hashRng(); this.step++; this.time += STEP;
    { const gone = this.events.filter(e => e.until <= this.time); if (gone.length) { for (const e of gone) { this._chron('event-end', { type: e.type, map: e.map }); this._notice('end', e); } this.events = this.events.filter(e => e.until > this.time); } }
    this._raidStep(r, ctx);
    if (r.chance(STEP / 86400 * 3)) this.triggerEvent(r.pick(WORLD_EVENT_TYPES), r);
    const near = ctx.playerMap;
    const far = this.step % FAR_EVERY === 0;
    for (const a of this.adventurers) {
      if (a.retired) continue;
      const isNear = near && a.map === near;
      if (!isNear && !far) continue;
      this._act(a, r, isNear ? 1 : FAR_EVERY, isNear);
    }
    if (this.step % 10 === 0) this._social(r);
    if (this.step % 30 === 0) { this._market(r); }
    if (this.step % 60 === 0) this._lifecycle(r);
  }
  _act(a, r, scale, detail) {
    a.age += STEP * scale;
    if (!a.phase) this._initPhase(a, r);
    if (a.phase === 'town') { if (this.time >= a.phaseUntil && a.restUntil <= this.time) this._leaveTown(a, r); return; }
    if (a.restUntil > this.time) return;
    const m = this.maps.find(x => x.id === a.map) || this.maps[0];
    const g = a.goal || (a.goal = this._newGoal(a, r));
    // a real player goes home to sell / repair / shop after a while, and moves on when the map no longer fits the level
    if (m.kind === 'city') { this._leaveTown(a, r); return; }
    if (this.time >= a.phaseUntil) { this._enterTown(a, r, false); return; }
    if (levelGap(m, a.lvl) > FIELD_SPREAD + 2) { a.map = this._bestMapFor(a, r); this._mem(a, 0, 'travel:' + a.map); return; }
    if (a.vis) return; // on screen: the game plays the fights and credits kills through creditKill()
    if (a.job === 'explorer' && r.chance(0.1 * a.pers.curiosity) && m.connections.length) { const to = r.pick(m.connections); const tm = this.maps.find(x => x.id === to); if (tm && levelGap(tm, a.lvl) <= FIELD_SPREAD + 1 && tm.kind !== 'city' && tm.kind !== 'arena' && tm.kind !== 'secret') { a.map = to; g.type === 'explore' && g.progress++; this._mem(a, 0, 'explored:' + to); return; } }
    // boss hunt
    if (m.boss && (a.job === 'bossHunter' || g.type === 'boss') && a.lvl >= m.lvl[0] + (m.lvl[1] - m.lvl[0]) * 0.5 && (this.bossCooldown[m.id] || 0) <= this.time) {
      const partyPow = this._partyPower(a); const bossPow = m.lvl[1] * 14 * this._fx(m.id, 'boss', 1);
      if (partyPow >= bossPow * 0.8 || (a.pers.bravery > 0.8 && r.chance(0.3))) {
        const win = r.chance(clamp(partyPow / (bossPow * 1.3), 0.05, 0.95));
        this._fight(a, r, scale, true, win, m); return;
      }
    }
    // normal hunt (risk by bravery vs. map)
    const risk = clamp(0.02 * (this._fx(m.id, 'risk', 1)) * (1.3 - a.pers.prudence) * (m.lvl[0] > a.lvl ? 1.5 : 1), 0, 0.5);
    this._fight(a, r, scale, false, !r.chance(risk), m);
  }
  // ---- real-player cycle: hunt in a map that fits the level, go home to sell / repair / shop, repeat ----
  _initPhase(a, r) {
    // random offset inside the phase so the population starts in equilibrium (not everybody changing at the same moment)
    if (a.map === 'town') { a.phase = 'town'; a.phaseUntil = this.time + r.int(2, TOWN_STEPS[1]) * STEP; a.plan = townPlan(a, r, { time: this.time }); }
    else { a.phase = 'hunt'; a.phaseUntil = this.time + r.int(2, HUNT_STEPS[1]) * STEP; a.plan = []; }
  }
  /** back to town: sells the bag, buys potions, repairs (gold sinks), then lingers while its plan is played out */
  _enterTown(a, r, died) {
    a.phase = 'town'; a.map = 'town'; a.plan = townPlan(a, r, { time: this.time, died });
    const stay = r.int(...TOWN_STEPS) * STEP; a.phaseUntil = Math.max(this.time + stay, died ? a.restUntil + STEP : 0);
    this._mem(a, 0, died ? 'respawn:town' : 'visit:town');
    if (died) return; // gear was not used up: the death penalty already happened
    const items = Object.entries(a.inv || {}); let gain = 0; for (const [id, q] of items) { const px = (this.market.base && this.market.base[id]) || 20; gain += Math.round(px * 0.6 * q); }
    if (gain > 0) { const got = this.ledger.mint(gain, 'sell-loot'); a.gold += got; a.inv = {}; }
    if (a.plan.includes('buy')) { const c = Math.min(a.gold, Math.round(10 + a.lvl * 1.5)); a.gold -= c; this.ledger.sink(c, 'potions'); }
    if (a.plan.includes('repair')) { const c = Math.min(a.gold, Math.round(5 + a.lvl * 2)); a.gold -= c; this.ledger.sink(c, 'repair'); }
  }
  _leaveTown(a, r) {
    a.map = this._bestMapFor(a, r); if (a.map === 'town') { a.phaseUntil = this.time + STEP * 3; return; }
    a.phase = 'hunt'; a.plan = []; a.phaseUntil = this.time + r.int(...HUNT_STEPS) * STEP; this._mem(a, 0, 'travel:' + a.map);
  }
  _syncParty(a, b) { const lead = a.id < b.id ? a : b, o = lead === a ? b : a; if (lead.phase !== o.phase) return; o.map = lead.map; o.phaseUntil = lead.phaseUntil; }
  /** the game reports a kill made on screen by bot `id` (same exp pace as an off-screen hunt step; capped per step) */
  creditKill(id, o = {}) {
    const a = this.adventurers.find(x => x.id === id); if (!a || a.retired || a.phase !== 'hunt') return 0;
    const m = this.maps.find(x => x.id === a.map), mlvl = o.lvl || (m ? (m.lvl[0] + m.lvl[1]) / 2 : a.lvl);
    if (a.kxStep !== this.step) { a.kxStep = this.step; a.kx = 0; }
    const cap = Math.max(1, mlvl) * 3 * 2.5; if (a.kx >= cap) { a.kills = (a.kills || 0) + 1; return 0; }
    const exp = killExp(mlvl, a.lvl, o.rank); a.kx += exp; a.kills = (a.kills || 0) + 1; this.stats.kills++;
    this._gainExp(a, exp, 1); const got = this.ledger.mint(Math.round(mlvl * 1.2 * a.pers.greed / 6 * (o.rank && o.rank !== 'normal' ? 3 : 1)), 'hunt'); a.gold += got;
    return exp;
  }
  /** the game reports that bot `id` died on screen: same consequences as an off-screen defeat */
  creditDeath(id) {
    const a = this.adventurers.find(x => x.id === id); if (!a || a.retired || a.phase !== 'hunt') return false; const r = this._hashRng();
    this.stats.deaths++; const lost = Math.floor(a.gold * 0.03); a.gold -= lost; this.ledger.sink(lost, 'death'); a.restUntil = this.time + 120; a.vis = false; this._mem(a, 0, 'died@' + a.map); if (a.rep > -50) a.rep -= 1;
    this._enterTown(a, r, true); return true;
  }
  /** the game reports the bot fled (boss / too strong): it walks home and shops */
  creditRetreat(id) { const a = this.adventurers.find(x => x.id === id); if (!a || a.retired || a.phase !== 'hunt') return false; a.vis = false; this._mem(a, 0, 'fled@' + a.map); this._enterTown(a, this._hashRng(), false); return true; }
  _partyPower(a) { let p = a.power; if (a.party) for (const o of this.adventurers) if (o !== a && o.party === a.party && !o.retired) p += o.power; return p; }
  _fight(a, r, scale, boss, win, m) {
    if (!win) { a.alive = true; this.stats.deaths++; const lost = Math.floor(a.gold * 0.03); a.gold -= lost; this.ledger.sink(lost, 'death'); a.restUntil = this.time + 120 * scale; this._mem(a, 0, 'died@' + m.id); this._enterTown(a, r, true); if (a.rep > -50) a.rep -= 1; if (boss) this.bossCooldown[m.id] = this.time + 600; return; }
    const lvlF = Math.max(1, (m.lvl[0] + m.lvl[1]) / 2);
    const expGain = Math.round(lvlF * (boss ? 40 : 3) * scale * this._fx(m.id, 'exp', 1) * (a.lvl > lvlF + 10 ? 0.2 : 1));
    this._gainExp(a, expGain, scale);
    const goldWant = Math.round((boss ? 40 : 1.2) * lvlF * a.pers.greed * scale * this._fx(m.id, 'gold', 1));
    const got = this.ledger.mint(goldWant, boss ? 'boss' : 'hunt'); a.gold += got;
    if (r.chance(0.35 * this._fx(m.id, 'loot', 1) * Math.min(scale, 2))) this._addInv(a, r.pick(this.materials), r.int(1, boss ? 4 : 2));
    this.stats.kills += scale; a.goalProgress = 1;
    if (a.goal && a.goal.type === 'earn') { a.goal.progress = a.gold; if (a.gold >= a.goal.target) this._goalDone(a, r); }
    if (boss) { a.bossKills++; this.stats.bossKills++; this.bossCooldown[m.id] = this.time + 3600; this._log('boss-defeated', { a: a.id, map: m.id, boss: m.boss }); this._chron('boss', { a: a.id, name: a.name, map: m.id, boss: m.boss }); this._mem(a, 0, 'killed-boss:' + m.boss); a.rep += 5; if (a.goal && a.goal.type === 'boss') this._goalDone(a, r); }
  }
  _gainExp(a, n, scale) {
    a.exp += n;
    while (a.lvl < LEVEL_CAP && a.exp >= expToLevel(a.lvl) * 0.5) { a.exp -= expToLevel(a.lvl) * 0.5; a.lvl++; a.power += 10 + Math.floor(a.lvl * 0.2); this.stats.levelUps++; if ([25, 50, 75, 100].includes(a.lvl)) this._chron('milestone', { a: a.id, name: a.name, lvl: a.lvl }); if (a.goal && a.goal.type === 'level' && a.lvl >= a.goal.target) this._goalDone(a, null); }
    if (a.lvl >= LEVEL_CAP) a.exp = 0;
  }
  _goalDone(a, r) { this._mem(a, 0, 'goal:' + a.goal.type); a.rep += 2; a.goal = this._newGoal(a, r || this._hashRng()); }
  _addInv(a, id, q) { const tot = Object.values(a.inv).reduce((s, v) => s + v, 0); const room = Math.max(0, INV_CAP - tot); const n = Math.min(q, room); if (n > 0) a.inv[id] = (a.inv[id] || 0) + n; }
  _social(r) {
    const byMap = {};
    for (const a of this.adventurers) if (!a.retired) (byMap[a.map] = byMap[a.map] || []).push(a);
    for (const mid in byMap) { const list = byMap[mid]; if (list.length < 2) continue;
      for (let k = 0; k < Math.min(3, list.length); k++) {
        const a = r.pick(list), b = r.pick(list); if (a === b) continue;
        const sim = 1 - Math.abs(a.lvl - b.lvl) / 40; const close = Math.abs(a.lvl - b.lvl) <= 6 && a.phase === b.phase;
        if (!a.party && !b.party && a.pers.social + b.pers.social > 1.0 && sim > 0.7 && close && r.chance(0.4)) { const pid = 'p' + this.stats.partiesFormed++; a.party = pid; b.party = pid; this._syncParty(a, b); this._log('party-formed', { p: pid, a: a.id, b: b.id }); }
        else if (a.party && !b.party && a.party && this._partySize(a.party) < 4 && b.pers.social > 0.4 && close && r.chance(0.3)) { b.party = a.party; this._syncParty(a, b); }
        if (a.party && a.party === b.party) { if (!a.friends.includes(b.id) && a.friends.length < 8) a.friends.push(b.id); }
        else if (Math.abs(a.rep - b.rep) > 8 && r.chance(0.05) && a.rivals.length < 5 && !a.rivals.includes(b.id)) { a.rivals.push(b.id); this._mem(a, 0, 'rival:' + b.id); }
      }
    }
    // parties dissolve occasionally (bounded)
    for (const a of this.adventurers) if (a.party && r.chance(0.01)) a.party = null;
  }
  _partySize(pid) { let n = 0; for (const a of this.adventurers) if (a.party === pid && !a.retired) n++; return n; }
  _market(r) {
    const act = this.adventurers.filter(a => !a.retired && Object.keys(a.inv).length);
    // merchants and others sell mats; everyone may buy; upgrade gear (sink)
    const traders = act.filter(a => a.job === 'merchant' || a.pers.greed > 0.6 || Object.values(a.inv).reduce((s, v) => s + v, 0) > 20);
    this.stats.trades += this.market.aiTrade(traders.concat(this.adventurers.filter(a => !a.retired && a.job === 'merchant' && !traders.includes(a))), r, { steps: 12, invCap: INV_CAP });
    this.market.tick(STEP * 30);
    for (const a of this.adventurers) { if (a.retired) continue;
      const cost = Math.round(a.power * 2.2 + 30);
      if (a.gold >= cost * 2 && r.chance(0.5)) { a.gold -= cost; this.ledger.sink(cost, 'gear-upgrade'); a.power += Math.max(2, Math.floor(a.lvl * 0.5)); this.stats.upgrades++; }
      const upkeep = Math.round(3 + a.lvl * 1.2 + Math.max(0, a.gold - 300) * 0.25);         // repairs/consumables: constant sink
      const paid = Math.min(a.gold, upkeep); a.gold -= paid; this.ledger.sink(paid, 'upkeep');
    }
  }
  _lifecycle(r) {
    for (let i = 0; i < this.adventurers.length; i++) { const a = this.adventurers[i];
      const old = a.age > 86400 * 12;
      if (a.lvl >= LEVEL_CAP || (old && r.chance(0.2))) {
        if (a.lvl >= 80 && a.bossKills >= 5 && !a.legendary) { a.legendary = true; this.legends.push(a.id); if (this.legends.length > 20) this.legends.shift(); this._log('legend', { a: a.id }); this._chron('legend', { a: a.id, name: a.name }); }
        if (!a.legendary || old) { // legend stays until old
          this.ledger.sink(a.gold, 'retire-estate'); this.stats.retired++; this._log('retired', { a: a.id, lvl: a.lvl }); this._chron('retired', { a: a.id, name: a.name, lvl: a.lvl });
          for (const o of this.adventurers) { o.friends = o.friends.filter(x => x !== a.id); o.rivals = o.rivals.filter(x => x !== a.id); }
          const n = this._spawn(r, 1); n.map = 'town'; n.phase = 'town'; n.phaseUntil = this.time + r.int(...TOWN_STEPS) * STEP; n.plan = townPlan(n, r, { time: this.time }); this.adventurers[i] = n; // replacement keeps N bounded; new IDs
        }
      }
    }
    if (this.legends.length) this.legends = this.legends.filter(id => this.adventurers.some(a => a.id === id));
  }

  // ---- world boss raid (sim side): AI adventurers deal a bounded share, the player must still land the kill ----
  startRaid(mapId, o = {}) {
    const m = this.maps.find(x => x.id === mapId); if (!m || !m.boss || this.raid) return false;
    const maxHp = Math.round(m.lvl[1] * m.lvl[1] * 60 + 5000); const dur = Math.max(600, (o.until || this.time + 3600) - this.time);
    this.raid = { map: m.id, boss: m.boss, maxHp, aiDmg: 0, playerDmg: 0, pending: 0, start: this.time, until: this.time + dur, contrib: {}, rewardMul: 2 };
    this._chron('raid-start', { map: m.id, boss: m.boss }); this.notices.push({ phase: 'raid', type: 'boss-awakening', map: m.id, boss: m.boss, t: Math.floor(this.time) }); return true;
  }
  raidHp() { const r = this.raid; return r ? Math.max(0, r.maxHp - r.aiDmg - r.playerDmg) : 0; }
  _raidStep(rr, ctx) {
    const r = this.raid; if (!r) return; const m = this.maps.find(x => x.id === r.map);
    if (this.time >= r.until) { this.finishRaid(false); return; }
    const min = ctx && ctx.playerMap === r.map ? r.maxHp * 0.08 : 0; // when the player is present they get the last hit
    const parts = this.adventurers.filter(a => !a.retired && a.alive && a.lvl >= m.lvl[0] - 6 && (a.job === 'bossHunter' || a.pers.bravery > 0.55));
    if (parts.length < 4) { const rally = this.adventurers.filter(a => !a.retired && a.alive && !parts.includes(a)).sort((x, y) => y.power - x.power).slice(0, 8 - parts.length); parts.push(...rally); } // underlevelled world: the strongest rally anyway
    if (!parts.length) return; const tp = parts.reduce((s, a) => s + a.power, 0) || 1; const dur = Math.max(600, r.until - r.start);
    let dmg = r.maxHp * 0.55 * STEP / dur; const room = Math.max(0, this.raidHp() - min); dmg = Math.min(dmg, room);
    if (dmg <= 0 && this.raidHp() <= 0) { this.finishRaid(true); return; }
    for (const a of parts) { const d = dmg * a.power / tp; r.contrib[a.id] = (r.contrib[a.id] || 0) + d; } r.aiDmg += dmg; r.pending += dmg;
    if (this.raidHp() <= 0) this.finishRaid(true);
  }
  /** the game mirrors the real boss: takes AI damage accrued since last call as a fraction of max HP */
  raidTakeAi() { const r = this.raid; if (!r) return 0; const f = r.pending / r.maxHp; r.pending = 0; return f; }
  raidPlayerFrac(f) { const r = this.raid; if (r && f > 0) r.playerDmg += f * r.maxHp; }
  raidTop(n = 5) { const r = this.raid; if (!r) return []; return Object.entries(r.contrib).sort((a, b) => b[1] - a[1]).slice(0, n).map(([id, d]) => ({ id, name: (this.adventurers.find(a => a.id === id) || {}).name || id, share: d / r.maxHp })); }
  /** finish the raid (win: boss dead). returns result incl. player grade and reward multiplier */
  finishRaid(win) {
    const r = this.raid; if (!r) return null; const share = r.playerDmg / r.maxHp; const grade = share >= 0.5 ? 'S' : share >= 0.3 ? 'A' : share >= 0.15 ? 'B' : share > 0.02 ? 'C' : 'D';
    const top = this.raidTop(3); const res = { win: !!win, map: r.map, boss: r.boss, playerShare: share, grade, rewardMul: win ? r.rewardMul * (grade === 'D' ? 0.5 : 1 + share) : 0, top, t: Math.floor(this.time) };
    this.raidHistory.push(res); if (this.raidHistory.length > 20) this.raidHistory.shift(); this.raidCount++;
    if (win) { this.stats.bossKills++; const best = top[0] && this.adventurers.find(a => a.id === top[0].id); if (best) { best.bossKills++; best.rep += 8; this._mem(best, 0, 'raid-mvp:' + r.boss); } }
    this._chron(win ? 'raid-win' : 'raid-fail', { map: r.map, boss: r.boss, grade, top: top.map(x => x.name) }); this.bossCooldown[r.map] = this.time + 1800; this.notices.push({ phase: 'raid-end', type: 'boss-awakening', map: r.map, boss: r.boss, win: !!win, grade, t: Math.floor(this.time) }); this.raid = null; return res;
  }
  // ---- chronicle / history / ambient / profiles ----
  /** player-facing world history, newest first. kinds: event, event-end, boss, legend, retired, raid-*, guild, milestone */
  history(n = 40, kind) { const out = []; for (let i = this.chronicle.length - 1; i >= 0 && out.length < n; i--) { const c = this.chronicle[i]; if (kind && c.kind !== kind && !c.kind.startsWith(kind)) continue; out.push(c); } return out; }
  /** lightweight view of adventurers present on a map (for ambient NPCs). Town shows resting and shopping adventurers. */
  ambient(mapId, n = 6) {
    const here = this.adventurers.filter(a => !a.retired && a.map === mapId && (mapId === 'town' ? a.phase !== 'hunt' : a.phase !== 'town'));
    here.sort((x, y) => (x.id < y.id ? -1 : 1)); // stable order: the same bots stay on screen while others come and go
    const keep = []; const mer = here.filter(a => a.job === 'merchant'); const rest = here.filter(a => a.job !== 'merchant');
    const take = (mapId === 'town' ? mer.slice(0, 2) : []).concat(rest); for (const a of take) { if (keep.length >= n) break; keep.push({ id: a.id, name: a.name, cls: a.cls, lvl: a.lvl, job: a.job, party: a.party, legendary: a.legendary, rep: a.rep, mood: a.restUntil > this.time ? 'resting' : 'active', plan: a.plan || [], pers: a.pers, gold: a.gold, power: a.power, phase: a.phase, goal: a.goal, kills: a.kills || 0, restUntil: a.restUntil, restFor: Math.max(0, a.restUntil - this.time) }); }
    return keep;
  }
  profile(id) {
    const a = this.adventurers.find(x => x.id === id); if (!a) return null; const nm = x => (this.adventurers.find(o => o.id === x) || {}).name || x;
    return { id: a.id, name: a.name, cls: a.cls, lvl: a.lvl, power: a.power, job: a.job, gold: a.gold, rep: a.rep, bossKills: a.bossKills, legendary: a.legendary, pers: a.pers, goal: a.goal, map: a.map, party: a.party ? this.adventurers.filter(o => o.party === a.party && o.id !== a.id).map(o => o.name) : [], friends: a.friends.map(nm), rivals: a.rivals.map(nm), mem: a.mem.slice(-8), merchant: a.job === 'merchant' ? this.merchantType(a) : null, title: a.legendary ? 'legend' : a.bossKills >= 3 ? 'bossbane' : a.rep >= 20 ? 'renowned' : a.rep <= -10 ? 'notorious' : null };
  }
  /** 'top adventurers' leaderboard for the world news UI */
  topAdventurers(n = 8) { return this.adventurers.filter(a => !a.retired).slice().sort((a, b) => b.lvl - a.lvl || b.power - a.power).slice(0, n).map(a => ({ id: a.id, name: a.name, cls: a.cls, lvl: a.lvl, bossKills: a.bossKills, legendary: a.legendary })); }
  // ---- merchants: personality + visits + scarcity ----
  merchantType(a) { if (a.merchantType) return a.merchantType; const keys = Object.keys(MERCHANT_TYPES); const h = hashStr(a.id + this.seed); const t = a.pers.greed > 0.8 ? 'greedy' : a.pers.social > 0.8 ? 'generous' : keys[h % keys.length]; return t; }
  /** merchants currently visiting town (rotating schedule, deterministic) */
  travelingMerchants(max = 3) {
    const ms = this.adventurers.filter(a => !a.retired && a.job === 'merchant'); const slot = Math.floor(this.time / 3600); const out = [];
    for (let i = 0; i < ms.length && out.length < max; i++) { const a = ms[(i + slot * 2) % ms.length]; if (!out.includes(a)) out.push(a); }
    return out.map(a => { const t = this.merchantType(a); return { id: a.id, name: a.name, type: t, info: MERCHANT_TYPES[t], gold: a.gold, lvl: a.lvl }; });
  }
  /** scarce items: low supply vs. demand or high price index, from the shared Market */
  scarcity(n = 6, filter) {
    const m = this.market, out = []; for (const id of Object.keys(m.base)) { if (filter && !filter(id)) continue; const sd = m.supplyDemand(id); const heat = (sd.index - 1) + (sd.supply === 0 && sd.demand > 0 ? 0.3 : 0) + Math.min(0.5, sd.demand * 0.02); if (heat > 0.12) out.push({ id, index: sd.index, supply: sd.supply, demand: sd.demand, heat }); }
    out.sort((a, b) => b.heat - a.heat || (a.id < b.id ? -1 : 1)); return out.slice(0, n);
  }
  summary() { const a = this.adventurers; return { n: a.length, avgLvl: a.reduce((s, x) => s + x.lvl, 0) / a.length, gold: a.reduce((s, x) => s + x.gold, 0), supply: this.ledger.supply, listings: this.market.listings.length, events: this.events.map(e => e.type), stats: this.stats }; }
  serialize() { return { v: 1, seed: this.seed, step: this.step, time: this.time, acc: this.acc, maps: this.maps, materials: this.materials, adventurers: this.adventurers, events: this.events, log: this.log, nextId: this.nextId, stats: this.stats, bossCooldown: this.bossCooldown, legends: this.legends, chronicle: this.chronicle, raid: this.raid, raidHistory: this.raidHistory, raidCount: this.raidCount, ledger: this.ledger.toJSON(), market: this.market.toJSON() }; }
  static deserialize(o) {
    const ledger = Ledger.fromJSON(o.ledger); const market = Market.fromJSON(o.market, ledger);
    const s = new WorldSim({ seed: o.seed, empty: true, ledger, market, materials: o.materials });
    s.maps = o.maps; for (const a of o.adventurers || []) delete a.vis; Object.assign(s, { step: o.step, time: o.time, acc: o.acc, adventurers: o.adventurers, events: o.events, log: o.log, nextId: o.nextId, stats: o.stats, bossCooldown: o.bossCooldown || {}, legends: o.legends || [], chronicle: o.chronicle || [], raid: o.raid || null, raidHistory: o.raidHistory || [], raidCount: o.raidCount || 0, notices: [] }); return s;
  }
}
