// Game core: state, update loop (fixed timestep), player control, entities, loot, map transitions.
import { rng, hashStr } from '../core/rng.js';
import { getGameData } from '../systems/data.js';
import { sharedKillExp } from '../systems/party.js';
import { computeStats, addExp, expToLevel, earlyKillExpMul, LEVEL_CAP, mpRegen } from '../systems/stats.js';
import { Inventory, Equipment } from '../systems/inventory.js';
import { rollDrops, rollItem, newPityState, makeInstance } from '../systems/loot.js';
import { buildMap, tryMove, blocked, TS, C } from './worldgen.js';
import { castSkill, canCast, hitMonster, hitPlayer, applyStatus, tickStatus, isStunned, moveMul, WEAPON_RANGED, EL_COLOR, dealRaw } from './combat.js';
import { makeMonster, makeBoss, updateMonster, makeDoppelganger } from './monsters.js';
import { projectileHitsMinion } from './mai.js';
import { FxManager } from './fxlib.js';
import { hitVfx, basicVfx, projectileImpact, projectileTrail } from '../vfx/skillvfx.js';
import { Input } from './input.js';
import { DUNGEON_SIZE } from '../data/maps.js';
import { generateDungeon } from '../systems/dungeon.js';
import { analogSpeed } from './gamepad.js';
import { dirFromAngle } from '../art/sprite-dirs.js';
// realistic basic-attack reach in px (1 tile = 16 px ~ 1 m): longer weapons reach further, daggers/claws are short
const WEAPON_REACH = { dagger: 26, claws: 24, sword: 38, 'shield-sword': 36, mace: 38, hammer: 44, scythe: 52, greatsword: 50, spear: 60 };
const WEAPON_ARC = { dagger: 1.5, claws: 1.6, sword: 1.8, 'shield-sword': 1.6, mace: 1.7, hammer: 1.6, scythe: 2.6, greatsword: 2.3, spear: 0.5 };
const WEAPON_RANGE = { bow: 300, crossbow: 260, staff: 190, wand: 150, tome: 170 };

export const STEP = 1 / 60;
const DIRS8 = 8;

export const ACTIVE_R = 760, ACTIVE_R2 = ACTIVE_R * ACTIVE_R;
/** Sin transformation buff: data bonus values are authored as points. atk/matk -> +max(v,30)%, def/mdef -> +2v%, hp -> +v/10 % (bounded, never a x20 multiplier); other stats add flat. */
export function applyTransformBonus(st, bonus) {
  for (const k in bonus || {}) { if (!(k in st)) continue; const v = bonus[k];
    if (k === 'atk' || k === 'matk') st[k] *= 1 + Math.min(0.8, Math.max(v, 30) / 100);
    else if (k === 'def' || k === 'mdef') st[k] *= 1 + Math.min(0.8, v * 2 / 100);
    else if (k === 'hp') st[k] *= 1 + Math.min(0.8, v / 1000);
    else st[k] += v; }
}
export class Game {
  constructor(canvas, opts = {}) {
    this.canvas = canvas; this.ctx = canvas.getContext('2d'); this.input = new Input(canvas);
    this.settings = Object.assign({ shake: 1, particles: 1, flashes: 1, uiScale: 1, textScale: 1, lootFilter: 0, showHitbox: false, lang: 'th', showDamage: true, autoTarget: true, fpsCounter: false, quality: 'high', highContrast: false, reducedMotion: false, volume: 0.6 }, opts.settings || {});
    this.lang = this.settings.lang; this.time = 0; this.acc = 0; this.paused = false; this.hitStopT = 0; this.timeScale = 1;
    this.rnd = rng((Date.now() & 0xffffff) ^ 0x9e3779b); this.rndi = (a, b) => this.rnd.int(a, b);
    this.W = 426; this.H = 240; this.scale = 3; this.fxm = new FxManager(this.W, this.H);
    this.monsters = []; this.projectiles = []; this.zones = []; this.drops = []; this.floats = []; this.minions = []; this.timers = []; this.npcs = [];
    this.cds = {}; this.cdMax = {}; this.aimWorld = { x: 0, y: 0 }; this.cam = { x: 0, y: 0, sx: 0, sy: 0, shakeT: 0, shakeA: 0 };
    this.stats = { kills: 0, skillsCast: 0, deaths: 0, drops: 0 }; this.totalDamage = 0; this.sinGauge = 0; this.log = []; this.evListeners = {};
    this.difficultyMul = 1; this.announceQ = []; this.safe = false; this.flashHurt = 0; this.respawnQ = []; this.fps = 60; this.frameT = 16;
    this.ui = {}; this.char = null; this.map = null; this.state = 'menu';
    this.t = (k, v) => (this.i18n ? this.i18n(k, this.lang, v) : k);
  }
  // ---- events ---------------------------------------------------------------------------------------------------
  on(ev, fn) { (this.evListeners[ev] = this.evListeners[ev] || []).push(fn); }
  emit(ev, data) { for (const f of this.evListeners[ev] || []) f(data); }
  later(sec, fn) { this.timers.push({ t: sec, fn }); }
  // ---- character ------------------------------------------------------------------------------------------------
  newChar({ name, cls, sin, gender }) {
    const D = getGameData(), cd = D.CLASS_DEFS[cls];
    const inv = new Inventory({ slots: 60, maxWeight: 300, stashSlots: 120 }); const eq = new Equipment();
    const char = { v: 1, name, cls, sin, gender: gender === 'female' ? 'female' : 'male', lvl: 1, exp: 0, points: 0, alloc: { str: 0, dex: 0, int: 0, vit: 0 }, inv, equip: eq, gold: 150, skills: {}, skillPoints: 1, hotbar: new Array(10).fill(null), loadouts: [[], [], []], activeLoadout: 0,
      sinLvl: 1, sinExp: 0, sinSkills: {}, quests: {}, codex: {}, visited: { town: true }, waypoints: ['town'], mapId: 'town', pity: newPityState(), kills: {}, buffs: [], playtime: 0, mercenary: null, guild: null, achievements: {}, created: 0, paragon: { lvl: 0, points: 0, alloc: {} }, materials: {}, bounties: [], flags: {}, rewardMercs: [], presets: null, anomalies: [] };
    for (const sid of cd.startSkills || []) char.skills[sid] = 1;
    const w = cd.startWeapon && D.ITEM_BY_ID[cd.startWeapon] ? cd.startWeapon : null;
    if (w) { const inst = rollItem(w, this.rnd, { lvl: 1, forceRarity: 0 }); eq.equip(inst, { char }); }
    this.char = char;
    const skills = (cd.startSkills || []).slice(0, 4); skills.forEach((s, i) => char.hotbar[i] = { t: 'skill', id: s });
    // starter potions
    for (const pid of ['pot_hp_s', 'potion_hp_1']) if (D.ITEM_BY_ID[pid]) { inv.add(makeInstance(pid, 5)); break; }
    const pots = D.ITEMS.filter(i => i.type === 'potion' && i.use?.heal && i.lvl <= 3).slice(0, 1); for (const p of pots) inv.add(makeInstance(p.id, 8));
    const mp = D.ITEMS.filter(i => i.type === 'potion' && i.use?.mana && i.lvl <= 3).slice(0, 1); for (const p of mp) inv.add(makeInstance(p.id, 5));
    return char;
  }
  serializeChar() { const c = this.char; return { ...c, inv: c.inv.toJSON(), equip: c.equip.toJSON(), pos: this.player ? { x: this.player.x, y: this.player.y } : null, hp: this.player?.hp, mp: this.player?.mp }; }
  restoreChar(o) {
    const D = getGameData(); const c = { ...o }; c.inv = Inventory.fromJSON(o.inv, D); c.equip = Equipment.fromJSON(o.equip, D); this.char = c; return c;
  }
  recalc() {
    const c = this.char, p = this.player; if (!c) return;
    c.now = this.time; c.buffs = (c.buffs || []).filter(b => b.until == null || b.until > this.time); c.equipment = c.equip.slots;
    c.passives = []; for (const id in { ...c.skills, ...c.sinSkills }) { const sk = this.getSkill(id); const lv = this.skillLevel(id); if (sk && lv > 0 && (sk.kind === 'passive' || sk.type === 'passive') && sk.params?.bonus) c.passives.push({ bonus: sk.params.bonus, mul: 1 + (lv - 1) * 0.08 }); }
    const st = computeStats(c, getGameData()); // note: sin/set bonuses included
    // sin transformation + synergy
    if (p?.transformT > 0) applyTransformBonus(st, getGameData().SIN_DEFS[c.sin]?.transformation?.bonus);
    if (c.awakened) { st.atk *= 1.1; st.matk *= 1.1; }
    c.stats = st;
    if (p) { const hpP = p.hp / (p.maxHp || 1), mpP = p.mp / (p.maxMp || 1); p.stats = st; p.maxHp = Math.round(st.hp); p.maxMp = Math.round(st.mp); p.lvl = c.lvl; if (!p._init) { p.hp = p.maxHp; p.mp = p.maxMp; p._init = true; } else { p.hp = Math.min(p.maxHp, p.hp); p.mp = Math.min(p.maxMp, p.mp); } }
    const w = this.weaponBase(); this.weaponType = w?.weaponType || 'sword';
  }
  weaponBase() { const w = this.char.equip.get('weapon'); return w ? getGameData().ITEM_BY_ID[w.id] : null; }
  skillLevel(id) { return this.char.skills[id] || this.char.sinSkills[id] || 0; }
  getSkill(id) { const D = getGameData(); return D.SKILL_BY_ID?.[id]; }
  // ---- map ------------------------------------------------------------------------------------------------------
  loadMap(mapId, from) {
    const D = getGameData(), def = D.MAP_BY_ID[mapId]; if (!def) throw new Error('map ' + mapId);
    this.mapDef = def; let dungeon = null; if (mapId !== 'colosseum_of_sins') this.arena = null;
    if (def.kind === 'dungeon') { dungeon = generateDungeon(def.seed || hashStr(def.id), { size: DUNGEON_SIZE, theme: def.biome, w: def.w, h: def.h }); }
    this.map = buildMap(def, { hasProp: k => this.hasProp?.(k) ?? true, dungeon });
    this.safe = def.kind === 'city'; this.monsters = []; this.projectiles = []; this.zones = []; this.drops = []; this.minions = []; this.floats = []; this.timers = []; this.respawnQ = []; this.npcs = [];
    this.fxm.list.length = 0;
    const p = this.player || (this.player = this.makePlayer());
    let sx = this.map.start.x, sy = this.map.start.y;
    if (from) { const back = this.map.portals.find(q => q.to === from); if (back) { sx = back.x * TS + 8; sy = back.y * TS + 8; // step off the portal toward map center
      const a = Math.atan2(this.map.h * TS / 2 - sy, this.map.w * TS / 2 - sx); sx += Math.cos(a) * 22; sy += Math.sin(a) * 22; } }
    if (blocked(this.map, sx, sy, 5)) { sx = this.map.start.x; sy = this.map.start.y; }
    p.x = sx; p.y = sy; this.portalCd = 1.0;
    this.char.mapId = mapId; this.char.visited[mapId] = true; if (def.waypoint) { if (!this.char.waypoints.includes(mapId)) this.char.waypoints.push(mapId); }
    this.prepareWeather?.(def); this.populate(def); this.cam.x = p.x - this.W / 2; this.cam.y = p.y - this.H / 2; this.clampCam(); this.mapTime = 0;
    this.buildMapArt?.(); this.onMapLoaded?.();
    this.emit('map', { id: mapId, def }); this.announce(def.name?.[this.lang] || def.name?.en || mapId, '#ffe8a0', def.lvl ? `Lv ${def.lvl[0]}-${def.lvl[1]}` : '');
  }
  populate(def) {
    this.dg = null;
    const D = getGameData(), m = this.map, R = this.rnd;
    if (def.kind === 'city') { this.spawnNpcs(); return; }
    const pts = m.spawnPoints;
    const pool = (def.monsters || []).map(id => D.MONSTER_BY_ID[id]).filter(Boolean);
    const sK = def.sizeK || 1; const early = def.kind === 'field' && (def.lvl?.[0] || 99) <= 5; let count = Math.max(10, Math.min(Math.round(46 * sK * (early ? 1.35 : 1)), Math.round(pts.length * (def.density ?? 0.012) * (early ? 1.5 : 1)) + 6)); if (def.kind === 'dungeon') count = Math.min(40, 8 + (m.rooms.length * 2));
    const placeGroup = (cx, cy, def0, n) => { for (let i = 0; i < n; i++) { const a = R() * 6.28, r = 8 + R() * 26; let x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r; if (blocked(m, x, y, 6)) { x = cx; y = cy; } this.spawnMonster(def0, x, y); } };
    let placed = 0;
    if (!pool.length || !pts.length) { /* no regular spawns */ } else if (def.kind === 'dungeon') {
      for (const room of m.rooms) { if (room.type === 'entrance' || room.type === 'boss') continue; const n = room.type === 'elite' ? 3 : room.type === 'treasure' ? 2 : 3 + (R() * 3 | 0); const cx = (room.x + room.w / 2) * TS, cy = (room.y + room.h / 2) * TS; placeGroup(cx, cy, R.pick(pool), n); placed += n; if (room.type === 'treasure' || room.type === 'secret') this.addChest((room.x + room.w / 2) * TS, (room.y + room.h / 2) * TS, def.lvl?.[1] || 5); }
    } else {
      if (early && m.start) { const near = pts.filter(q => { const d = Math.hypot(q.x - m.start.x, q.y - m.start.y); return d > 110 && d < 420; }); for (let i = 0; i < 4 && near.length; i++) { const pt = R.pick(near); placeGroup(pt.x, pt.y, R.pick(pool), 3 + (R() * 2 | 0)); } }   // a pack within a few seconds of the entrance
      while (placed < count) { const pt = R.pick(pts), d0 = R.pick(pool), n = 2 + (R() * 3 | 0); placeGroup(pt.x, pt.y, d0, n); placed += n; }
    }
    // boss
    if (def.boss) { const bd = D.BOSS_BY_ID?.[def.boss] || D.BOSSES?.find(b => b.id === def.boss); if (bd) { let bx, by; if (def.kind === 'dungeon') { const br = m.rooms.find(r => r.type === 'boss'); bx = (br.x + br.w / 2) * TS; by = (br.y + br.h / 2) * TS; } else { const far = pts.slice().sort((a, b) => Math.hypot(b.x - m.start.x, b.y - m.start.y) - Math.hypot(a.x - m.start.x, a.y - m.start.y))[0]; bx = far.x; by = far.y; }
      const b = makeBoss(this, bd, bx, by); b.lvl = def.lvl?.[1] || bd.lvl; this.monsters.push(b); this.boss = b; this.bossDef = bd; } }
    this.setupDungeon(def);
    // waypoint + decor chest
    if (def.kind === 'field' && R() < 0.5) { const cp = R.pick(pts); this.addChest(cp.x, cp.y, def.lvl?.[1] || 5); }
  }
  spawnMonster(d, x, y, o = {}) {
    const lvlRange = this.mapDef?.lvl || [d.lvl, d.lvl]; let lvl = o.lvl || Math.max(1, Math.round(Math.min(Math.max(d.lvl, lvlRange[0]), lvlRange[1]) + (this.rnd() - 0.5) * 2));
    if (!o.lvl && this.char && lvlRange[0] <= 5 && this.mapDef?.kind === 'field') lvl = Math.max(lvlRange[0], Math.min(lvl, this.char.lvl + 2));   // early fields never out-level a newcomer by more than 2 (no flee-from-everything start)
    let rank = o.rank || d.rank || 'normal'; if (rank === 'normal') { const r = this.rnd(); const eb = this.emods?.eliteBonus || 0; if (r < 0.015 + eb * 0.3) rank = 'champion'; else if (r < 0.07 + eb) rank = 'elite'; }
    let mutation = o.mutation || null; if (!mutation && !o.noMutation && !this.arena && getGameData().MUTATIONS?.length) { for (const mu of getGameData().MUTATIONS) { if (lvl >= (mu.minLvl || 1) && !mu.hidden && this.rnd() < (mu.chance || 0.01) * 0.5) { mutation = mu; break; } } }
    if (!o.mutation && !o.noMutation && rank === 'normal' && this.doppelRoll()) { const dm = this.spawnDoppelganger(x, y); if (dm) return dm; }
    const m = makeMonster(this, d, x, y, { lvl, rank, mutation }); m.def = d; this.applyWeatherToMonster?.(m); this.monsters.push(m); return m;
  }
  // ---- Doppelganger mutation: rare random spawn in fields, plus a guaranteed one after N consecutive kills without taking damage ----
  doppelDef() { return getGameData().MUTATIONS?.find(mu => mu.id === 'doppelganger'); }
  doppelAllowed() { const mu = this.doppelDef(); return !!mu && !this.arena && !this.safe && this.player && this.char.lvl >= (mu.minLvl || 1) && !this.monsters.some(m => m.doppel && !m.dead); }
  doppelRoll() { const mu = this.doppelDef(); return this.mapDef?.kind === 'field' && this.doppelAllowed() && this.rnd() < (mu.chance || 0.003); }
  spawnDoppelganger(x, y) {
    const mu = this.doppelDef(); if (!mu || !this.player) return null; if (x == null) { const a = this.rnd() * 6.28; x = this.player.x + Math.cos(a) * 110; y = this.player.y + Math.sin(a) * 110; if (blocked(this.map, x, y, 8)) { x = this.player.x + 40; y = this.player.y; } }
    if (!this._doppelSheet) { const orig = this.sheet; this._doppelSheet = true; this.sheet = function (kind, key, def) { if (kind === 'mon' && def?.doppel) { const c = this.char; return orig.call(this, 'char', c.cls + '|' + c.sin + '|' + (this.weaponType || '') + '|mirror', { sin: c.sin, weaponType: this.weaponType, seed: hashStr((c.name || 'x') + '~mirror') }); } return orig.call(this, kind, key, def); }; }
    const m = makeDoppelganger(this, x, y, mu); this.monsters.push(m); this.fx('spawn/spawn-portal', x, y); this.announce(this.t('mut.doppelAppears') || 'A Doppelganger appears!', '#cfd8ff'); this.shake(0.3, 3); return m;
  }
  doppelStreakKill() {
    const mu = this.doppelDef(); if (!mu || mu.trigger !== 'kill-without-damage') return; this.noHitKills = (this.noHitKills || 0) + 1;
    if (this.noHitKills >= (mu.triggerKills || 12) && this.time >= (this.doppelCdT || 0) && this.mapDef?.kind !== 'city' && this.doppelAllowed()) { this.noHitKills = 0; this.doppelCdT = this.time + (mu.triggerCooldown || 120); this.spawnDoppelganger(); }
  }
  spawnMonsterById(id, x, y, o) { const d = getGameData().MONSTER_BY_ID[id]; if (d) return this.spawnMonster(d, x, y, o); }
  spawnNpcs() {
    const D = getGameData(); const slots = this.map.npcs.slice(); const list = D.NPCS || [];
    list.forEach((n, i) => { const s = slots[i % slots.length]; if (!s) return; this.npcs.push({ def: n, id: n.id, x: s.x * TS + 8, y: s.y * TS + 8, r: 6, animT: this.rnd() * 3, dir: 'down' }); });
  }
  addChest(x, y, lvl) { this.map.props.push({ kind: 'chest-closed', x, y, seed: this.rndi(1, 999), tx: (x / TS) | 0, ty: (y / TS) | 0, solid: { w: 10, h: 6 }, chest: { lvl, opened: false }, interactive: true }); }
  monstersIn(x, y, r) { const out = []; for (const m of this.monsters) if (!m.dead && !m.invuln && Math.hypot(m.x - x, m.y - y) < r + m.r) out.push(m); return out; }
  // ---- player ---------------------------------------------------------------------------------------------------
  makePlayer() { return { x: 0, y: 0, vx: 0, vy: 0, r: 5, h: 22, hp: 100, mp: 50, maxHp: 100, maxMp: 50, sta: 100, maxSta: 100, aim: 0, dir: 'down', flip: false, anim: 'idle', animT: 0, animLock: 0, iframes: 0, dodgeT: 0, dodgeAge: 9, atkT: 0, castT: 0, castLock: 0, combo: 0, comboT: 0, hitT: 0, status: {}, shield: 0, dead: false, lvl: 1, stats: {}, counterBuff: 0, transformT: 0, element: 'physical', _init: false }; }
  setFacing(a) { const p = this.player; p.aim = a; const s = Math.sin(a), c = Math.cos(a); p.dir = dirFromAngle(a); p.flip = false; void s; void c; }
  healPlayer(n) { const p = this.player; const a = Math.min(n, p.maxHp - p.hp); if (a > 0) { p.hp += a; this.floatText(p.x, p.y - 22, '+' + Math.round(a), '#6f6'); } }
  addBuff(b) { const c = this.char; c.buffs = c.buffs.filter(x => x.id !== b.id); c.buffs.push({ ...b, until: this.time + b.dur }); this.recalc(); this.emit('buff', b); }
  perfectDodge(src) { const p = this.player; if (p.perfectUsed) return; p.perfectUsed = true; p.counterBuff = 3; this.floatText(p.x, p.y - 30, this.t('hud.perfect') || 'PERFECT', '#9ef', 1.4); this.slowmo(0.4, 0.35); this.fx('arcane/time-stop', p.x, p.y, { light: 0.6 }); this.sinGauge = Math.min(100, this.sinGauge + 8); }
  slowmo(sec, scale) { this.timeScale = scale; this.slowT = sec; }
  hitStop(sec, k = 1) { if (this.settings.reducedMotion) return; this.hitStopT = Math.max(this.hitStopT, sec * k); }
  shake(t, a) { const k = this.settings.shake; this.cam.shakeT = Math.max(this.cam.shakeT, t * k); this.cam.shakeA = Math.max(this.cam.shakeA, a * k); }
  playerDie() {
    const p = this.player; if (p.dead) return; p.dead = true; p.hp = 0; p.anim = 'death'; p.animT = 0; this.stats.deaths++; this.fx('spawn/soul-rise', p.x, p.y);
    this.applyDeathPenalty(); this.emit('death'); // GDD 30: lose some EXP (never a level), gear durability, no item loss; respawn lives in game/worldplay.js
  }
  // ---- effects --------------------------------------------------------------------------------------------------
  fx(id, x, y, o) { if (this.settings.particles <= 0 && !/ui\//.test(id)) return null; return this.fxm.spawn(id, x, y, o); }
  fxHit(x, y, el, crit, a) { hitVfx(this, x, y, el, crit, a); }
  elPalette(el) { const c = EL_COLOR[el] || '#fff'; return ['#201020', this.mixHex(c, '#000', 0.5), this.mixHex(c, '#000', 0.2), c, this.mixHex(c, '#fff', 0.4), this.mixHex(c, '#fff', 0.7), '#ffffff']; }
  mixHex(a, b, t) { const p = h => { h = String(h).replace('#', ''); if (h.length === 3) h = h.replace(/./g, '$&$&'); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) || 0); }; const A = p(a), B = p(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); }
  floatText(x, y, text, color = '#fff', size = 1) { if (!this.settings.showDamage && !/^[+A-Za-z]/.test(text)) return; this.floats.push({ x, y, text, color, size, t: 0, vx: (this.rnd() - 0.5) * 10 }); if (this.floats.length > (this.floatCap || 60)) this.floats.shift(); }
  announce(text, color = '#fff', sub = '') {
    const q = this.announceQ;
    // coalesce repeats and keep the queue short so rapid events (multi level-ups) do not pile up
    const dup = q.find((x, i) => i > 0 && x.text === text); if (dup) { dup.sub = sub || dup.sub; return; }
    if (q.length >= 4) q.splice(1, q.length - 3);
    q.push({ text, color, sub, t: 0 });
  }
  addZone(z) { this.zones.push(z); }
  spawnProjectile(o) { if (this.projectiles.length > 160) return; this.projectiles.push({ life: 1.5, size: 3, pierce: 0, hit: new Set(), t: 0, ...o }); }
  spawnMinion(id, x, y, dur, mul) {
    const D = getGameData(); const base = D.MONSTER_BY_ID[id] || D.MONSTER_BY_ID[Object.keys(D.MONSTER_BY_ID).find(k => /skel|zombie|bone/.test(k))] || D.MONSTERS[0];
    const mi = makeMonster(this, base, x, y, { lvl: this.char.lvl }); mi.ally = true; mi.life = dur; mi.hp = mi.maxHp = Math.round(this.player.maxHp * 0.4); mi.stats.atk = this.player.stats.matk * 0.6 + 5 * mul; mi.stats.def = this.player.stats.def * 0.5; mi.spawnT = 0.2; this.minions.push(mi); if (!(this._bespokeT > this.time)) this.fx('spawn/summon-rise', x, y);
    if (this.minions.length > 6) this.minions.shift();
  }
  // ---- kill / loot -----------------------------------------------------------------------------------------------
  kill(m, src) {
    if (m.dead) return;
    const mu = m.mutation;
    if (mu && mu.id === 'mythic' && (m.stage || 1) < (m.stages || 1)) { m.stage = (m.stage || 1) + 1; m.hp = m.maxHp * 0.5; m.invuln = false; m.hitT = 0.3; m.state = 'idle'; m.tele = null; this.fx('explosions/big-explosion', m.x, m.y - 6); this.shake(0.5, 5); this.floatText(m.x, m.y - m.h - 12, (this.t('mut.stage') || 'Stage') + ' ' + m.stage + '/' + m.stages, '#ff4d6a', 1.4); return; }
    if (mu && mu.id === 'splitting' && !m.isSplit) { for (let i = 0; i < 2; i++) { const c = this.spawnMonster(m.def, m.x + (i ? 10 : -10), m.y, { lvl: m.lvl, rank: 'normal', noMutation: true }); if (c) { c.isSplit = true; c.hp = c.maxHp = Math.round(m.maxHp * 0.4); c.h *= 0.8; c.r *= 0.8; c.aggro = true; c.mutation = { ...mu, id: 'split_child', stats: {} }; } } this.fx('spawn/poof', m.x, m.y - 4); }
    m.dead = true; m.anim = 'death'; m.animT = 0; m.deathT = 0; m.tele = null;
    this.fx(m.boss ? 'explosions/big-explosion' : (m.def.look?.body === 'undead' || m.def.look?.body === 'skull' ? 'spawn/soul-rise' : 'spawn/poof'), m.x, m.y - 4);
    if (m.ally) return;
    this.stats.kills++; this.char.kills[m.id] = (this.char.kills[m.id] || 0) + 1;
    const p = this.player; const exp = this.killExpFor(m); const em = this.emods || {}; const rm = { normal: 1, elite: 3, champion: 5, miniboss: 12, boss: 40 }[m.rank] || 1;
    const ms = this.partyMembers ? this.partyMembers() : []; this.gainExp(ms.length ? sharedKillExp(Math.round(exp * (m.mutation?.expMult || 1)), { killer: 'player', members: ms, player: p, at: m }) : Math.round(exp * (m.mutation?.expMult || 1)), m);
    if (m.mutation && !m.doppel) { const pc = Math.round(((m.mutation.expMult || 1) - 1) * 100); this.floatText(m.x, m.y - m.h - 22, (this.lang === 'th' ? 'ทำลายมิวเทชัน! ' : 'MUTATION BREAK! ') + (pc > 0 ? '+' + pc + '% EXP' : this.ui.name(m.mutation.name)), m.mutation.tint || '#ffd84a', 1.4); if (m.mutation.drops?.length) this.floatText(m.x, m.y - m.h - 14, (this.lang === 'th' ? 'ไอเทมพิเศษ' : 'SPECIAL LOOT'), '#ffb0ff', 1.2); }
    const gold = Math.round((m.def.gold || m.lvl * 2) * (0.6 + this.rnd() * 0.8) * rm * (m.mutation?.dropMult || 1) * (em.goldMul || 1)); this.char.gold += gold; this.floatText(m.x, m.y - m.h - 6, '+' + gold + 'g', '#ffd84a', 0.8);
    this.gainSinExp(Math.ceil(exp * 0.4));
    const D = getGameData(); const dropDef = { ...m.def, rank: m.rank, lvl: m.lvl };
    let items = []; try { items = rollDrops(dropDef, { mf: (p.stats.mf || 0) + ((em.dropMul || 1) - 1) * 0.8 + ((m.mutation?.dropMult || 1) - 1) * 0.5 + (m.mutation?.rarityBoost || 0) * 0.25, lvl: m.lvl, data: D, partySize: 1, boss: m.boss }, this.rnd, this.char.pity); } catch (e) { console.warn('drop error', e); }
    if (m.boss) { for (let i = 0; i < 3; i++) { try { items.push(...rollDrops(dropDef, { mf: 0.5, lvl: m.lvl, data: D, boss: true }, this.rnd, this.char.pity)); } catch (e) { } } this.onBossKilled(m); }
    if (m.mutation?.drops) { try { items.push(...rollDrops({ id: 'mut_' + m.mutation.id, lvl: m.lvl, rank: 'normal', drops: m.mutation.drops }, { mf: 0, lvl: m.lvl, data: D }, this.rnd, this.char.pity)); } catch (e) { } }
    items.forEach((it, i) => this.dropItem(it, m.x + (this.rnd() - 0.5) * 22, m.y + (this.rnd() - 0.5) * 12));
    this.stats.drops += items.length;
    if (!m.doppel) this.doppelStreakKill();
    this.emit('kill', { doppel: !!m.doppel, id: m.id, def: m.def, rank: m.rank, boss: m.boss, map: this.char.mapId, lvl: m.lvl });
    if (!m.boss && !m.doppel && !m.noRespawn && this.mapDef.kind !== 'dungeon' && this.mapDef.kind !== 'arena') this.respawnQ.push({ t: (30 + this.rnd() * 30) * (this.mapDef.lvl?.[0] <= 5 ? 0.4 : 1) / (em.spawnMul || 1), def: m.def, x: m.home.x, y: m.home.y });
  }
  onBossKilled(m) {
    this.announce(this.t('boss.defeated') || 'BOSS DEFEATED', '#ffd84a'); this.slowmo(1.2, 0.3); this.shake(0.8, 8); const fl = this.char.flags; const kills = fl['boss_' + m.id] = (fl['boss_' + m.id] || 0) + 1;
    fl.boss_total = (fl.boss_total || 0) + 1; const D = getGameData(); const lvl = m.lvl || 10;
    if (kills === 1 && !m.doppel) { // first-kill bonus (E24): gold + two extra boss rolls + codex record
      const g1 = lvl * 90; this.char.gold += g1; try { for (let i = 0; i < 2; i++) for (const it of rollDrops({ ...m.def, rank: 'boss', lvl }, { mf: 0.8, lvl, data: D, boss: true }, this.rnd, this.char.pity)) this.dropItem(it, m.x + (this.rnd() - 0.5) * 36, m.y + 12 + this.rnd() * 10); } catch (e) { }
      this.later(1.0, () => this.announce(this.t('ui.firstKill') || 'FIRST KILL BONUS', '#7fe8ff', '◈ ' + g1)); this.markCodex('firstkill:' + m.id);
    }
    if ([5, 10, 25, 50, 100].includes(fl.boss_total) && this.mapDef.kind !== 'arena') { this.addChest(m.x + 24, m.y + 10, lvl + 6); this.later(2.2, () => this.announce((this.t('ui.milestoneChest') || 'Boss milestone chest') + ' x' + fl.boss_total, '#ffd84a')); }
    this.onRaidBossKilled?.(m); this.emit('boss', { id: m.id });
  }
  /** base kill EXP of a monster for the current player (before mutation multiplier and party bonus) */
  killExpFor(m) {
    const p = this.player, em = this.emods || {}; const lvlDiff = Math.max(0.2, 1 - Math.max(0, p.lvl - m.lvl - 4) * 0.1); const rm = { normal: 1, elite: 3, champion: 5, miniboss: 12, boss: 40 }[m.rank] || 1;
    return Math.round((m.def.exp || m.lvl * 6) * rm * lvlDiff * (1 + (this.char.expBoost || 0)) * (em.expMul || 1) * earlyKillExpMul(this.char.lvl));
  }
  gainExp(n, src) {
    const c = this.char, p = this.player; const r = addExp(c, n); this.floatText(p.x, p.y - 34, '+' + n + ' EXP', '#8fd0ff', 0.8);
    if (r.levelsGained) { c.skillPoints += r.levelsGained; this.recalc(); p.hp = p.maxHp; p.mp = p.maxMp; this.fx('ui/level-up', p.x, p.y + 4); this.announce(this.t('hud.levelUp') + ' Lv ' + c.lvl, '#ffe45a'); this.shake(0.3, 3); this.emit('levelup', c.lvl); }
  }
  gainSinExp(n) { const c = this.char; c.sinExp += n; const need = 100 * c.sinLvl ** 1.6; while (c.sinExp >= need && c.sinLvl < 50) { c.sinExp -= need; c.sinLvl++; c.skillPoints += 0; c.sinPoints = (c.sinPoints || 0) + 1; this.announce(this.t('hud.sinLevelUp') + ' ' + c.sinLvl, '#ff6a8a'); } }
  dropItem(inst, x, y, o) { this.drops.push({ inst, x, y, vy: -60, z: 0, t: 0, own: !!(o && o.own), base: getGameData().ITEM_BY_ID[inst.id], uid: inst.uid }); if (inst.rarity >= 3) this.fx('pickups/loot-beam', x, y, { palette: this.rarityPal(inst.rarity) }); }
  rarityPal(r) { const c = ['#9d9d9d', '#5fd35f', '#4a90ff', '#b45cff', '#ff9a2e', '#ff4d6a', '#fff3a8'][r]; return this.elPalette2(c); }
  elPalette2(c) { return ['#201020', this.mixHex(c, '#000', 0.55), this.mixHex(c, '#000', 0.25), c, this.mixHex(c, '#fff', 0.35), this.mixHex(c, '#fff', 0.65), '#ffffff']; }
  pickup(d) {
    const c = this.char, inst = d.inst; const b = d.base;
    if (b?.type === 'gold') { c.gold += inst.qty; return true; }
    const res = c.inv.add(inst); if (res.added > 0) { this.floatText(d.x, d.y - 10, (b?.name?.[this.lang] || b?.name?.en || inst.id) + (inst.qty > 1 ? ' x' + inst.qty : ''), ['#ccc', '#5fd35f', '#4a90ff', '#b45cff', '#ff9a2e', '#ff4d6a', '#fff3a8'][inst.rarity], 0.9); this.emit('pickup', { inst, base: b }); if (res.left > 0) { d.inst = { ...inst, qty: res.left }; return false; } return true; }
    if (!d.warned) { d.warned = true; this.floatText(d.x, d.y - 10, this.t('hud.bagFull') || 'Bag full', '#f66'); } return false;
  }
  // ---- main update ----------------------------------------------------------------------------------------------
  frame(dtMs) {
    const dt = Math.min(this.maxDt || 0.1, dtMs / 1000); this.fps = this.fps * 0.95 + (1 / Math.max(0.001, dt)) * 0.05; this.frameT = dtMs; (this.frameLog || (this.frameLog = [])).push(dtMs); if (this.frameLog.length > 240) this.frameLog.shift();
    if (this.state !== 'play' || this.paused) { this.fxm.update(0); this.input.endTick(); return; }
    this.acc += dt * this.timeScale; let n = 0;
    const maxN = this.maxSteps || 5; // mobile: 2 steps/frame max (slow motion instead of a death spiral when the device cannot keep up)
    while (this.acc >= STEP && n < maxN) { this.acc -= STEP; this.step(STEP); n++; }
    if (n === maxN) this.acc = 0;
  }
  step(dt) {
    if (this.hitStopT > 0) { this.hitStopT -= dt; this.input.endTick(); return; }
    if (this.slowT > 0) { this.slowT -= dt; if (this.slowT <= 0) this.timeScale = 1; }
    this.time += dt; this.mapTime += dt; this.char.playtime += dt;
    this.updatePlayer(dt); this.updateMonsters(dt); this.updateProjectiles(dt); this.updateZones(dt); this.updateDungeon(dt); this.updateResonance(dt); this.updateArena(dt); this.updateDrops(dt); this.updateMisc(dt); this.updateWorld?.(dt);
    this.fxm.update(dt * (this.settings.particles > 0 ? 1 : 0)); this.input.endTick(); this.updateCam(dt);
  }
  updatePlayer(dt) {
    const p = this.player, inp = this.input, st = p.stats; if (!st) return;
    if (p.dead) { p.animT += dt; return; }
    this.input.updateMouse(this.canvasRect, this.scale);
    this.aimWorld.x = inp.mouse.x + this.cam.x; this.aimWorld.y = inp.mouse.y + this.cam.y;
    for (const k in this.cds) if (this.cds[k] > 0) this.cds[k] -= dt * (this.testFlags?.cdScale < 1 ? 1 / Math.max(0.05, this.testFlags.cdScale) : 1);
    if (this.testFlags?.infinite) { p.mp = p.maxMp; p.sta = p.maxSta; } if (this.testFlags?.god && !p.dead) p.hp = p.maxHp;
    p.animT += dt; if (p.iframes > 0) p.iframes -= dt; if (p.hitT > 0) p.hitT -= dt; if (p.castLock > 0) p.castLock -= dt; if (p.animLock > 0) p.animLock -= dt; if (p.counterBuff > 0) p.counterBuff -= dt; if (p.dodgeAge < 9) p.dodgeAge += dt; if (p.atkT > 0) p.atkT -= dt;
    if (this.streakT > 0) { this.streakT -= dt; if (this.streakT <= 0) this.streak = 0; }
    if (p.comboT > 0) { p.comboT -= dt; if (p.comboT <= 0) p.combo = 0; } if (p.shieldT > 0) { p.shieldT -= dt; if (p.shieldT <= 0) p.shield = 0; }
    tickStatus(this, p, dt);
    // regen
    p.mp = Math.min(p.maxMp, p.mp + mpRegen(st, this.char.lvl) * dt * (this.safe ? 4 : 1)); p.sta = Math.min(p.maxSta, p.sta + (p.dodgeT > 0 ? 0 : 32) * dt);
    if (this.safe) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.05 * dt); else p.hp = Math.min(p.maxHp, p.hp + (st.regen || 0.4) * dt * (1 + st.vit * 0.01) * (this.wmods?.hpRegen || 1));
    if (p.transformT > 0) { p.transformT -= dt; if (p.transformT <= 0) { this.recalc(); this.announce(this.t('hud.transformEnd') || 'Transformation ended', '#aaa'); } }
    if (p.buffExpireCheck === undefined || this.time - p.buffExpireCheck > 1) { p.buffExpireCheck = this.time; const n0 = this.char.buffs.length; this.char.buffs = this.char.buffs.filter(b => b.until > this.time); if (n0 !== this.char.buffs.length) this.recalc(); }
    if (p.perfectUsed && p.dodgeAge > 0.5) p.perfectUsed = false;
    // aim
    const aim = Math.atan2(this.aimWorld.y - p.y, this.aimWorld.x - p.x);
    const ax = inp.axis(); const stunned = isStunned(p) || p.status.fear;
    const mm = moveMul(p) * (st.mspd || 1) * (p.castT > 0 ? 0.55 : 1) * (this.wmods?.speed || 1) * this.travelMul(dt);
    if (p.dashT > 0) { p.dashT -= dt; tryMove(this.map, p, Math.cos(p.dashA) * p.dashSpd * dt, Math.sin(p.dashA) * p.dashSpd * dt, p.r); if (p.dashHit) for (const m of this.monsters) if (!m.dead && !p.dashHit.hit.has(m) && Math.hypot(m.x - p.x, m.y - p.y) < m.r + 12) { p.dashHit.hit.add(m); hitMonster(this, m, p.dashHit.sk, p.dashHit.mul, { kb: 20 }); } p.anim = 'dodge'; this.afterImage(); }
    else if (p.dodgeT > 0) { p.dodgeT -= dt; tryMove(this.map, p, p.dvx * dt, p.dvy * dt, p.r); p.anim = 'dodge'; this.afterImage(); }
    else if (!stunned) {
      let mx = ax.x, my = ax.y; const l = Math.hypot(mx, my) || 1; mx /= l; my /= l; const spd = 66 * mm * (inp.padMove ? analogSpeed(l) : 1);
      if (ax.x || ax.y) { tryMove(this.map, p, mx * spd * dt, my * spd * dt, p.r); if (p.castT <= 0 && p.animLock <= 0) { p.anim = 'walk'; if (!p.faceLock) this.setFacing(Math.atan2(my, mx)); } p.moving = true; } else { if (p.animLock <= 0) p.anim = 'idle'; p.moving = false; }
      if (inp.wasPressed('dodge') && p.sta >= 25 && !p.status.root) this.dodge(ax.x || ax.y ? Math.atan2(my, mx) : aim + Math.PI);
      if (p.castT > 0) p.castT -= dt;
      // facing: face aim when attacking
      const atkHeld = inp.mouse.left || inp.isDown('attack'); if (atkHeld || p.castT > 0) { this.setFacing(aim); }
      // basic attack
      if (atkHeld && p.atkT <= 0 && p.castLock <= 0 && !this.uiBlocking && !this.safe) this.basicAttack(aim);
      if (inp.mouse.rightPressed && !this.uiBlocking) { const sl = this.char.hotbar[1]; /* RMB uses slot 2 */ this.useHotbar(1); }
      const hb = inp.hotbarPressed(); if (hb >= 0 && !this.uiBlocking) this.useHotbar(hb);
      if (inp.wasPressed('potion1')) this.quickPotion('heal'); if (inp.wasPressed('potion2')) this.quickPotion('mana');
      if (inp.wasPressed('swap')) this.transform();
    }
    if (p.status.freeze || p.status.stun) p.anim = 'hit';
    if (this.hbQueue && p.castLock <= 0 && p.atkT <= 0) { const q = this.hbQueue; this.hbQueue = null; if (this.time - q.t < 0.3) this.useHotbar(q.i, true); }
    // interact / portals
    if (this.portalCd > 0) this.portalCd -= dt;
    this.nearInteract = null; let best = 28;
    // vendors/NPCs and props win over wandering adventurers (bots): an adventurer is only offered when nothing else is in reach
    let advN = null, advD = 28; for (const n of this.npcs) { const d = Math.hypot(n.x - p.x, n.y - p.y); if (n.adv) { if (d < advD) { advD = d; advN = n; } continue; } if (d < best) { best = d; this.nearInteract = { type: 'npc', npc: n }; } }
    for (const pr of this.map.props) if (pr.interactive || pr.chest && !pr.chest.opened) { const d = Math.hypot(pr.x - p.x, pr.y - p.y); if (d < best) { best = d; this.nearInteract = pr.chest ? { type: 'chest', prop: pr } : { type: pr.kind, prop: pr }; } }
    if (!this.nearInteract && advN) this.nearInteract = { type: 'npc', npc: advN };
    if (inp.wasPressed('interact') && this.nearInteract && !this.uiBlocking) this.interact(this.nearInteract);
    else if (inp.wasPressed('interact') && !this.nearInteract && !this.uiBlocking) this.collectAll();
    const tx = Math.floor(p.x / TS), ty = Math.floor(p.y / TS);
    if (this.portalCd <= 0 && this.map.cls[tx + ty * this.map.w] === C.DOOR) { const pr = this.map.portals.find(q => q.x === tx && q.y === ty); if (pr) this.travel(pr.to); }
    // hazards
    const cl = this.map.cls[tx + ty * this.map.w]; if (cl === C.LAVA) dealRaw(this, p, 1, '#f60');
    if (p.hp <= 0 && !p.dead) this.playerDie();
  }
  afterImage() { if (((this.time * 60) | 0) % 3 === 0) this.ghosts.push({ x: this.player.x, y: this.player.y, t: 0.25, anim: this.player.anim, f: this.player.animT, dir: this.player.dir, flip: this.player.flip }); }
  get ghosts() { return this._gh || (this._gh = []); }
  dodge(a) { const p = this.player; const cancelled = p.animLock > 0.04 || p.castT > 0; /* B05: dodge cancels attack/cast recovery */ p.animLock = 0; p.castLock = 0; p.castT = 0; p.atkT = Math.min(p.atkT || 0, 0.12); if (cancelled) { p.cancels = (p.cancels || 0) + 1; this.floatText(p.x, p.y - 30, this.t('hud.cancel') || 'CANCEL', '#9fe8ff', 0.7); } p.sta -= 25; p.dodgeT = 0.22; p.dodgeAge = 0; p.iframes = 0.28; p.dvx = Math.cos(a) * 190; p.dvy = Math.sin(a) * 190; p.animT = 0; this.setFacing(a); this.fx('impacts/hit-flash', p.x, p.y, { light: 0.3 }); p.perfectUsed = false; }
  basicAttack(aim) {
    const p = this.player, st = p.stats, wb = this.weaponBase(); const wt = this.weaponType; const ranged = WEAPON_RANGED.has(wt);
    const base = { sword: 0.42, greatsword: 0.75, dagger: 0.28, bow: 0.5, crossbow: 0.65, staff: 0.6, wand: 0.4, mace: 0.55, hammer: 0.85, spear: 0.5, scythe: 0.65, tome: 0.55, claws: 0.3, 'shield-sword': 0.5 }[wt] || 0.45;
    const rate = base / Math.max(0.3, st.aspd || 1); p.atkT = rate; p.animLock = rate * 0.9; p.anim = 'attack'; p.animT = 0; p.castLock = 0; this.setFacing(aim);
    p.combo = (p.combo + 1) % 3; p.comboT = 1.0; const finisher = p.combo === 0;
    const mul = finisher ? 1.45 : 1; const magic = ['staff', 'wand', 'tome'].includes(wt);
    const el = (wb?.element) || (magic ? 'arcane' : 'physical');
    const sk = { kind: ranged ? 'projectile' : 'slash', params: { dmg: 1, element: el === 'arcane' && !magic ? 'physical' : el, magic } };
    p.element = sk.params.element; p.magic = magic;
    if (ranged) { const col = wt === 'bow' || wt === 'crossbow'; this.spawnProjectile({ x: p.x + Math.cos(aim) * 8, y: p.y - 6 + Math.sin(aim) * 8, a: aim, speed: col ? 300 : 220, dmg: mul, sk, el: sk.params.element, life: (WEAPON_RANGE[wt] || 180) / (col ? 300 : 220), pierce: finisher && col ? 2 : 0, arrow: col, size: col ? 2 : 3 });
      if (!col) basicVfx(this, 'staff-cast', aim, 0, false, sk.params.element, 0); }
    else {
      const reach = (WEAPON_REACH[wt] || 38) * (finisher ? 1.12 : 1); const arc = (WEAPON_ARC[wt] || 1.8) * (finisher ? 1.35 : 1);
      basicVfx(this, wt, aim, reach, finisher, sk.params.element, p.combo);
      this.later(rate * 0.18, () => { let any = false; for (const m of this.monsters) { if (m.dead || m.invuln || m.ally) continue; const d = Math.hypot(m.x - p.x, m.y - p.y); if (d > reach + m.r) continue; const dd = Math.atan2(m.y - p.y, m.x - p.x) - aim; if (Math.abs(Math.atan2(Math.sin(dd), Math.cos(dd))) <= arc / 2) { hitMonster(this, m, sk, mul, { kb: finisher ? 36 : 18 }); any = true; } } if (any) this.shake(finisher ? 0.15 : 0.06, finisher ? 2.5 : 1); });
      tryMove(this.map, p, Math.cos(aim) * 4, Math.sin(aim) * 4, p.r);
    }
  }
  useHotbar(i, fromQueue) {
    const e = this.char.hotbar[i]; if (!e) return; const p = this.player;
    if (e.t === 'skill') { const sk = this.getSkill(e.id); if (!sk) return; if (sk.type === 'passive' || sk.kind === 'passive') { this.floatText(p.x, p.y - 26, this.t('hud.notImpl') || 'Not available yet', '#aaa'); return; }
      if (this.skillLevel(sk.id) < 1) { if (!fromQueue && (this.time - (this._nlT || -9)) > 1) { this._nlT = this.time; const need = sk.lvlReq && this.char.lvl < sk.lvlReq; const msg = this.lang === 'th' ? (need ? 'ยังไม่ได้เรียนสกิลนี้ (ต้องการ Lv ' + sk.lvlReq + ')' : 'ยังไม่ได้เรียนสกิลนี้') : (need ? 'Skill not learned yet (requires Lv ' + sk.lvlReq + ')' : 'Skill not learned yet'); this.floatText(p.x, p.y - 26, msg, '#f99'); this.ui?.toast?.(msg, 'bad'); } return; }
      if (!canCast(this, sk)) { if (!fromQueue && (p.castLock > 0 || p.atkT > 0)) this.hbQueue = { i, t: this.time }; else if (p.mp < (sk.mp || 0)) this.floatText(p.x, p.y - 26, this.t('hud.noMana') || 'No mana', '#69f'); return; }
      if (this.safe) { this.floatText(p.x, p.y - 26, this.t('hud.safeZone') || 'Safe zone', '#aaa'); return; }
      const aim = Math.atan2(this.aimWorld.y - p.y, this.aimWorld.x - p.x); castSkill(this, sk, aim); }
    else if (e.t === 'item') { const c = this.char; const slot = c.inv.slots.findIndex(s => s && (s.uid === e.uid || s.id === e.id)); if (slot >= 0) this.useItem(slot); else this.floatText(p.x, p.y - 26, this.t('hud.empty') || 'Empty', '#aaa'); }
  }
  quickPotion(kind) { const c = this.char; const D = getGameData(); const idx = c.inv.slots.findIndex(s => { if (!s) return false; const b = D.ITEM_BY_ID[s.id]; return b && b.type === 'potion' && b.use && (kind === 'heal' ? b.use.heal : b.use.mana); }); if (idx >= 0) this.useItem(idx); else this.floatText(this.player.x, this.player.y - 26, this.t('hud.noPotion') || 'No potion', '#aaa'); }
  useItem(slot) {
    const c = this.char, inst = c.inv.get(slot); if (!inst) return false; const b = getGameData().ITEM_BY_ID[inst.id]; const p = this.player; if (!b?.use) return false;
    if ((this.potCd?.[b.type] || 0) > this.time && b.type === 'potion') { this.floatText(p.x, p.y - 26, this.t('hud.potionCd') || 'Potion cooldown', '#aaa'); return false; }
    const u = b.use; if (u.heal) this.healPlayer(u.heal > 1 ? u.heal : Math.round(p.maxHp * u.heal)); if (u.mana) { const a = u.mana > 1 ? u.mana : Math.round(p.maxMp * u.mana); p.mp = Math.min(p.maxMp, p.mp + a); this.floatText(p.x, p.y - 30, '+' + a + ' MP', '#69f'); }
    if (u.buff) this.addBuff({ id: b.id, stat: u.buff.stat, pct: u.buff.pct, dur: u.buff.dur || 60, name: b.name });
    this.potCd = this.potCd || {}; if (b.type === 'potion') this.potCd.potion = this.time + 4; c.inv.remove(slot, 1); this.fx('holy/heal', p.x, p.y, { light: 0.5 }); this.emit('use', { id: b.id }); return true;
  }
  transform() {
    const p = this.player, c = this.char; const tf = getGameData().SIN_DEFS[c.sin]?.transformation; if (!tf || p.transformT > 0) return;
    if (this.sinGauge < 100) { this.floatText(p.x, p.y - 26, this.t('hud.sinGauge') + ' ' + Math.floor(this.sinGauge) + '%', '#f9a'); return; }
    this.sinGauge = 0; p.transformT = (tf.dur || 15) * (c.awakened ? 1.4 : 1); this.recalc(); this.announce((tf.name?.[this.lang] || tf.name?.en || 'Transformation'), '#ff5a8a'); this.fx('sin/transform-' + c.sin, p.x, p.y, { seed: hashStr(c.sin) }); this.shake(0.5, 5); this.hitStop(0.12, 1);
  }
  interact(n) { this.emit('interact', n); }
  /** [F] with nothing to interact with: pick up every drop within 140px (loot-all) */
  nearbyDrops(r = 140) { const p = this.player; return this.drops.filter(d => d.t > 0.4 && Math.hypot(p.x - d.x, p.y - d.y) < r); }
  collectAll() { let n = 0; for (const d of this.nearbyDrops()) { const i = this.drops.indexOf(d); if (i >= 0 && this.pickup(d)) { this.drops.splice(i, 1); n++; } } return n; }
  travel(to) { if (this.travelling) return; this.travelling = true; this.emit('travel', to); this.fx('transitions/iris', this.player.x, this.player.y, {}); const from = this.mapDef.id; this.fadeT = 0.4; this.later(0.25, () => { this.loadMap(to, from); this.travelling = false; this.emit('autosave'); }); }
  // ---- sub updates ----------------------------------------------------------------------------------------------
  /** Out-of-combat "travel pace" on the big open maps: x1.3 when no aggro'd monster is near and nothing was attacked/hurt for a few seconds. Never touches class stats. */
  travelMul(dt) {
    const p = this.player, k = this.mapDef?.kind; if (k !== 'field' && k !== 'secret' || this.arena || this.safe) return 1;
    if (p.atkT > 0 || p.castT > 0 || p.hitT > 0 || (this._lastHp != null && p.hp < this._lastHp - 0.01)) this._combatT = this.time + 3;
    this._tvT = (this._tvT || 0) - dt; if (this._tvT <= 0) { this._tvT = 0.3; let near = false; for (const m of this.monsters) { if (m.dead || !m.aggro || m.ally) continue; if ((m.x - p.x) ** 2 + (m.y - p.y) ** 2 < 280 * 280) { near = true; break; } } this._tvNear = near; }
    return this.time >= (this._combatT || 0) && !this._tvNear ? 1.3 : 1;
  }
  /** monsters worth touching this frame on big maps: within ACTIVE_R of the player (cached, rebuilt ~4x/s) plus bosses/allies/invaders/aggro'd ones. Small maps return the full list. */
  activeMonsters(force) {
    const L = this.monsters; if (L.length <= 90 || this.arena) return L;
    if (force || this._actN !== L.length || this._actT !== this.mapTime) { /* fallthrough to cache check */ }
    const stamp = (this.time * 4) | 0; if (this._act && this._actStamp === stamp && this._actSrc === L && this._actN === L.length) return this._act;
    const px = this.player.x, py = this.player.y, out = []; for (const m of L) { if (m.boss || m.aggro || m.ally || m.invader || m.unique || m.teamTarget || m.dead || (m.x - px) ** 2 + (m.y - py) ** 2 <= ACTIVE_R2 * 1.1) out.push(m); }
    this._act = out; this._actStamp = stamp; this._actSrc = L; this._actN = L.length; return out;
  }
  updateMonsters(dt) {
    { const hp = this.player.hp; if (this._lastHp != null && hp < this._lastHp - 0.01) this.noHitKills = 0; this._lastHp = hp; }
    // big maps hold hundreds of monsters: only those near the player (or already aggro'd / special) are simulated
    const far = this.monsters.length > 90 && !this.arena, px = this.player.x, py = this.player.y;
    for (const m of far ? this.activeMonsters(true) : this.monsters) { if (m.dead) { m.deathT += dt; m.animT += dt; continue; } if (this.testFlags?.freezeAI) { m.animT += dt; continue; } if (far && !m.boss && !m.aggro && !m.ally && !m.arena && !m.invader && !m.unique && !m.teamTarget && !m.patrolKeep && (m.x - px) ** 2 + (m.y - py) ** 2 > ACTIVE_R2) { m.animT += dt; continue; } updateMonster(this, m, dt); if (m.mutation?.skillAdd === 'corruption_aura') { m.auraT = (m.auraT || 0) - dt; const p = this.player; if (m.auraT <= 0 && !p.dead && Math.hypot(p.x - m.x, p.y - m.y) < 44) { m.auraT = 1; hitPlayer(this, m, 0.25, { element: 'dark', magic: true, kind: 'aura' }); } } }
    for (let i = this.monsters.length - 1; i >= 0; i--) if (this.monsters[i].dead && this.monsters[i].deathT > 1.2) this.monsters.splice(i, 1);
    // minions & mercenary allies
    for (const a of this.minions) { if (a.dead) continue; if (a.teamAlly) continue; a.life -= dt; a.animT += dt; if (a.life <= 0) { a.dead = true; continue; } if (a.spawnT > 0) { a.spawnT -= dt; continue; }
      let tgt = null, bd = 140; for (const m of this.monsters) { if (m.dead || m.ally || m.invuln) continue; const d = Math.hypot(m.x - a.x, m.y - a.y); if (d < bd) { bd = d; tgt = m; } }
      const P = this.player; if (tgt) { const ang = Math.atan2(tgt.y - a.y, tgt.x - a.x); if (bd > 16) { tryMove(this.map, a, Math.cos(ang) * 60 * dt, Math.sin(ang) * 60 * dt, a.r); a.anim = 'walk'; } else { a.anim = 'attack'; a.atkCd -= dt; if (a.atkCd <= 0) { a.atkCd = 0.8; hitMonster(this, tgt, { kind: 'slash', params: { dmg: 0.8 } }, 1, { attacker: { ...a, stats: a.stats, lvl: a.lvl, x: a.x, y: a.y }, noCounter: true, kb: 10 }); } } a.flip = false; a.dir = dirFromAngle(ang); }
      else { const d = Math.hypot(P.x - a.x, P.y - a.y); if (d > 30) { const ang = Math.atan2(P.y - a.y, P.x - a.x); tryMove(this.map, a, Math.cos(ang) * 62 * dt, Math.sin(ang) * 62 * dt, a.r); a.anim = 'walk'; a.flip = false; a.dir = dirFromAngle(ang); } else a.anim = 'idle'; } }
    this.minions = this.minions.filter(a => !a.dead || (a.deathT = (a.deathT || 0) + dt) < 0.8);
    // respawn queue (timed respawn, spawn-protection: not near player, cap population)
    for (let i = this.respawnQ.length - 1; i >= 0; i--) { const r = this.respawnQ[i]; r.t -= dt; if (r.t <= 0 && Math.hypot(r.x - this.player.x, r.y - this.player.y) > 160 && this.monsters.length < Math.round(70 * (this.mapDef.sizeK || 1))) { this.spawnMonster(r.def, r.x, r.y); this.respawnQ.splice(i, 1); } else if (r.t <= 0) r.t = 5; }
    if (this.mercenary) this.mercenary.update?.(this, dt);
  }
  updateProjectiles(dt) {
    const p = this.player;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i]; pr.t += dt; pr.life -= dt; if (pr.life <= 0) { this.projectiles.splice(i, 1); continue; }
      if (pr.homing && !pr.hostile) { let tgt = null, bd = 120; for (const m of this.monsters) { if (m.dead) continue; const d = Math.hypot(m.x - pr.x, m.y - pr.y); if (d < bd) { bd = d; tgt = m; } } if (tgt) { const want = Math.atan2(tgt.y - pr.y, tgt.x - pr.x); let df = want - pr.a; df = Math.atan2(Math.sin(df), Math.cos(df)); pr.a += Math.max(-4 * dt, Math.min(4 * dt, df * 6 * dt)); } }
      const nx = pr.x + Math.cos(pr.a) * pr.speed * dt, ny = pr.y + Math.sin(pr.a) * pr.speed * dt;
      if (blocked(this.map, nx, ny, 1)) { projectileImpact(this, { ...pr, radius: 0 }, pr.x, pr.y); this.projectiles.splice(i, 1); continue; }
      pr.x = nx; pr.y = ny; projectileTrail(this, pr, dt); pr.trail = pr.trail || []; pr.trail.push({ x: nx, y: ny }); if (pr.trail.length > 6) pr.trail.shift();
      if (pr.hostile) { if (pr.team && this.teamProjectile(pr)) { this.projectiles.splice(i, 1); continue; } if (!pr.team && this.minions.length && projectileHitsMinion(this, pr)) { this.projectiles.splice(i, 1); continue; } if (pr.team === 'ally') continue; if (Math.hypot(p.x - pr.x, p.y - pr.y) < p.r + 4 && !p.dead) { hitPlayer(this, pr.src, pr.dmg, { element: pr.el, kind: 'projectile', status: pr.status, magic: pr.el !== 'physical' }); this.projectiles.splice(i, 1); } continue; }
      for (const m of this.monsters) { if (m.dead || m.invuln || m.ally || pr.hit.has(m)) continue; if (Math.hypot(m.x - pr.x, m.y - pr.y) < m.r + pr.size + 1) { pr.hit.add(m); hitMonster(this, m, pr.sk || { kind: 'projectile', params: { element: pr.el } }, pr.dmg, { kb: 12, attacker: pr.attackerOverride }); if (pr.radius) { projectileImpact(this, pr, pr.x, pr.y); for (const o of this.monstersIn(pr.x, pr.y, pr.radius)) if (o !== m) hitMonster(this, o, pr.sk || { kind: 'projectile', params: {} }, pr.dmg * 0.6); } if (pr.pierce-- <= 0) { pr.life = 0; } break; } }
    }
  }
  updateZones(dt) { for (let i = this.zones.length - 1; i >= 0; i--) { const z = this.zones[i]; z.t -= dt; if (z.t <= 0) { z.onFire?.(); this.zones.splice(i, 1); } } }
  updateDrops(dt) {
    const p = this.player; for (let i = this.drops.length - 1; i >= 0; i--) { const d = this.drops[i]; d.t += dt; if (d.z !== undefined && (d.vy !== 0 || d.z < 0)) { d.vy += 260 * dt; d.z += d.vy * dt; if (d.z >= 0) { d.z = 0; d.vy = d.vy > 40 ? -d.vy * 0.4 : 0; } }
      if (d.t > 0.4 && !p.dead) { const dist = Math.hypot(p.x - d.x, p.y - d.y); if (d.own) { if (dist > 70) d.own = false; } else if (dist < 26 && d.base?.type === 'gold' || dist < 16) { if (this.pickup(d)) this.drops.splice(i, 1); } else if (dist < 60 && d.inst.rarity >= 0 && this.char.autoPickup !== false && dist < 34) { d.x += (p.x - d.x) * 4 * dt; d.y += (p.y - d.y) * 4 * dt; } }
      if (d.t > 300) this.drops.splice(i, 1); }
  }
  updateMisc(dt) {
    for (let i = this.timers.length - 1; i >= 0; i--) { const t = this.timers[i]; if (!t) continue; /* a callback (travel/loadMap) may have replaced the array */ t.t -= dt; if (t.t <= 0) { this.timers.splice(i, 1); t.fn(); } }
    for (let i = this.floats.length - 1; i >= 0; i--) { const f = this.floats[i]; f.t += dt; f.y -= 18 * dt; f.x += f.vx * dt; if (f.t > 1.1) this.floats.splice(i, 1); }
    const g = this._gh; if (g) for (let i = g.length - 1; i >= 0; i--) { g[i].t -= dt; if (g[i].t <= 0) g.splice(i, 1); }
    if (this.announceQ.length) { const a = this.announceQ[0]; a.t += dt; if (a.t > 2.6) this.announceQ.shift(); }
    if (this.flashHurt > 0) this.flashHurt -= dt; if (this.fadeT > 0) this.fadeT -= dt;
    const p = this.player; if (p.status && p.status.silence) { }
    for (const e of [this.player]) if (e.sta < 0) e.sta = 0;
  }
  clampCam() { const c = this.cam, m = this.map; c.x = Math.max(0, Math.min(m.w * TS - this.W, c.x)); c.y = Math.max(0, Math.min(m.h * TS - this.H, c.y)); if (m.w * TS < this.W) c.x = (m.w * TS - this.W) / 2; if (m.h * TS < this.H) c.y = (m.h * TS - this.H) / 2; }
  updateCam(dt) {
    const c = this.cam, p = this.player; const look = 0.12; const tx = p.x + (this.aimWorld.x - p.x) * look - this.W / 2, ty = p.y + (this.aimWorld.y - p.y) * look - this.H / 2 - 6;
    c.x += (tx - c.x) * Math.min(1, dt * 8); c.y += (ty - c.y) * Math.min(1, dt * 8); this.clampCam();
    if (c.shakeT > 0) { c.shakeT -= dt; const a = c.shakeA * Math.min(1, c.shakeT * 4); c.sx = (this.rnd() - 0.5) * 2 * a; c.sy = (this.rnd() - 0.5) * 2 * a; if (c.shakeT <= 0) { c.sx = c.sy = 0; c.shakeA = 0; } }
  }
}
const EL_HIT_FX_BIG = { fire: 'explosions/small-explosion', ice: 'ice/ice-shatter', lightning: 'lightning/thunderclap', poison: 'nature/poison-cloud', dark: 'shadow/dark-explosion', holy: 'holy/sunburst', arcane: 'arcane/mana-burst' };
