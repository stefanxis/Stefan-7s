// AUTO-FARM + AUTO BUILD controller (game side). Rules live in systems/autofarm_logic.js and systems/autoskill.js (pure, tested).
// The character is driven only through the real input path: movement keys, mouse aim + attack button, hotbar / potion / dodge keys are
// injected into game/input.js each fixed step, so combat, cooldowns, mana, telegraphs and loot behave exactly as for a human player.
// Town chores (sell junk, repair, buy potions) use the same shop / economy functions as the shop windows. Seeded rng only, no Math.random.
//   g.af                     runtime state ({on, state, farmMap, sess, ...})       g.afStart(opts) / g.afStop(reason) / g.afToggle()
//   g.afCfg()                normalised settings (g.settings.autofarm)             g.autoBuildPlan(opts) / g.autoBuildApply(plan)
import { getGameData } from '../systems/data.js';
import { rng, hashStr } from '../core/rng.js';
import { expToLevel } from '../systems/stats.js';
import { Shop } from '../systems/economy.js';
import { repairAll, repairQuote } from '../systems/economy.js';
import { makeInstance, itemPower, durPct, isEquipType } from '../systems/loot.js';
import { lootVerdict } from '../ui/prefs.js';
import { townPois, intentDest } from '../systems/botlogic.js';
import { WEAPON_RANGED, canCast, skillMp } from './combat.js';
import { TS, hasLOS, blocked } from './worldgen.js';
import { findPath } from './nav.js';
import * as L from '../systems/autofarm_logic.js';
import * as AS from '../systems/autoskill.js';

const REACH = { dagger: 26, claws: 24, sword: 38, 'shield-sword': 36, mace: 38, hammer: 44, scythe: 52, greatsword: 50, spear: 60 };
const WRANGE = { bow: 300, crossbow: 260, staff: 190, wand: 150, tome: 170 };
const MOVE_CODES = ['up', 'down', 'left', 'right'];
const totalExp = c => { let t = c.exp || 0; for (let l = 1; l < (c.lvl || 1); l++) t += expToLevel(l); return t; };
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const T = (g, en, th) => (g.lang === 'th' ? th : en);

export function installAutoFarm(G) {
  const P = G.prototype;
  P.afCfg = function () { const s = this.settings; return (s.autofarm = L.normalizeCfg(s.autofarm)); };
  /** settings as the hunt logic sees them: while we are being chased by something slightly above our level and cannot shake it, self-defence relaxes the elite rule for a while */
  P.afCfgE = function () { const c = this.afCfg(), af = this.af; return af && (af.forceUntil || 0) > this.time ? { ...c, maxEliteOver: Math.max(c.maxEliteOver, 4), maxLvlOver: Math.max(c.maxLvlOver, 6) } : c; };
  P.afInit = function () {
    if (this.af) return this.af;
    const af = this.af = { on: false, state: 'idle', pause: null, farmMap: null, sess: new L.Session(0), last: null, stopReason: '', nav: { x: 0, y: 0 }, held: new Set(), visited: new Set(), drops: new Map(), rnd: rng(1), tgt: null, tgtT: 0, flee: 0, chores: [], real: false, lvlSeen: 0, expSeen: 0, goldSeen: 0 };
    const real = e => { if (!af.on || !e.isTrusted) return; const K = this.input.keys; const codes = [K.dodge, ...K.hotbar, K.potion1, K.potion2, K.up, K.down, K.left, K.right, 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']; if (codes.includes(e.code) && !(e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) && !this.ui?.blocking) af.real = 'input'; };
    addEventListener('keydown', real, true);
    addEventListener('mousedown', e => { if (af.on && e.isTrusted && e.target === this.canvas && !this.ui?.blocking) af.real = 'input'; }, true);
    this.on('levelup', () => { af.lvlUp = true; });
    this.on('kill', () => { if (af.on) af.sess.kills++; });
    this.on('pickup', () => { if (af.on) af.sess.drops++; });
    this.on('death', () => { if (!af.on) return; af.sess.deaths++; this.later(1.4, () => { if (this.player?.dead && af.on) { if (this.afCfg().autoRespawn && af.sess.deaths <= this.afCfg().maxDeaths) { this.respawn('town'); this.ui.close('death'); af.state = 'town'; af.chores = null; af.pause = null; } else this.afStop('deaths'); } }); });
    return af;
  };
  // ---- start / stop --------------------------------------------------------------------------------------------------
  P.afAllowedHere = function () { const k = this.mapDef?.kind; if (this.arena || k === 'arena') return !!this.afCfg().allowPvp; return true; };
  P.afStart = function () {
    const af = this.afInit(), cfg = this.afCfg(); if (af.on || this.state !== 'play' || !this.char) return false;
    if (!this.afAllowedHere()) { this.ui.toast(T(this, 'Auto-farm does not run in PvP / arena', 'ออโต้ฟาร์มใช้ใน PvP / สนามประลองไม่ได้'), 'bad'); return false; }
    if (this.mapDef?.kind === 'dungeon' && !cfg.allowDungeon) { this.ui.toast(T(this, 'Auto-farm does not run inside dungeons (enable it in settings)', 'ออโต้ฟาร์มไม่ทำงานในดันเจี้ยน (เปิดได้ในตั้งค่า)'), 'bad'); return false; }
    af.on = true; af.real = false; af.rnd = rng(hashStr(this.char.name || 'x') ^ 0xaf); af.visited.clear(); af.tgt = null; af.state = 'init'; af.chores = null; af.stopReason = ''; af.deathCd = 0;
    const s = af.sess; s.reset(this.char.playtime || 0); s.startLvl = this.char.lvl; s.exp = 0; af.expSeen = totalExp(this.char); af.goldSeen = this.char.gold; af.goldStart = this.char.gold; af.statsStart = { kills: this.stats.kills, drops: this.stats.drops };
    af.prevBar = null; if (cfg.usePreset) { const f = this.char.flags || {}; af.prevBar = { hotbar: this.char.hotbar.map(e => e && { ...e }), preset: f.presetActive || null }; }
    this.afPickMap(); if (cfg.autoBuild) this.afBuild(true); else this.afApplyPreset();
    this.emit('autofarm', { on: true }); this.ui?.toast(T(this, 'AUTO-FARM started', 'เริ่มออโต้ฟาร์ม')); this.hud && (this.hud.cache = {}); return true;
  };
  /** wear the Farm preset made by Auto Build (the previous bar comes back when auto-farm stops) */
  P.afApplyPreset = function () {
    const c = this.char, f = c.flags || (c.flags = {}), pr = f.presets && f.presets.farming; if (!pr || !pr.hotbar || !this.afCfg().usePreset) return false;
    c.hotbar = pr.hotbar.map(e => e && { ...e }); f.presetActive = 'farming'; this.hud && (this.hud.cache = {}); this.ui?.refreshAll?.(); return true;
  };
  P.afRestoreBar = function () {
    const af = this.af, c = this.char; if (!af.prevBar || !c) return; const f = c.flags || (c.flags = {}); if (f.presetActive === 'farming' || f.presetActive === af.prevBar.preset) { c.hotbar = af.prevBar.hotbar; f.presetActive = af.prevBar.preset; this.hud && (this.hud.cache = {}); this.ui?.refreshAll?.(); } af.prevBar = null;
  };
  P.afStop = function (reason = 'manual') {
    const af = this.af; if (!af || !af.on) return; af.on = false; af.stopReason = reason; this.afRelease(); this.afRestoreBar(); af.sess.endLvl = this.char.lvl; af.sess.tick(this.char.playtime || 0);
    af.last = { ...af.sess.toJSON(), reason, startLvl: af.sess.startLvl, endLvl: this.char.lvl, goldNet: this.char.gold - af.goldStart, map: this.mapDef?.id };
    const why = { input: ['you took control', 'คุณควบคุมเอง'], manual: ['stopped', 'หยุดแล้ว'], level: ['target level reached', 'ถึงเลเวลเป้าหมายแล้ว'], deaths: ['too many deaths', 'ตายเกินกำหนด'], pvp: ['PvP / arena', 'อยู่ใน PvP / สนามประลอง'], bag: ['bag is full and no town access', 'กระเป๋าเต็มและเข้าเมืองไม่ได้'], nomap: ['no suitable map', 'ไม่มีแมพที่เหมาะสม'], danger: ['danger', 'อันตราย'] }[reason] || [reason, reason];
    this.ui?.toast(T(this, 'AUTO-FARM off: ', 'ปิดออโต้ฟาร์ม: ') + T(this, why[0], why[1]), reason === 'manual' || reason === 'input' ? '' : 'bad'); this.emit('autofarm', { on: false, reason });
    if (reason !== 'input' && reason !== 'manual' && af.sess.kills > 0) this.ui?.show?.('autosummary');
  };
  P.afToggle = function () { const af = this.afInit(); if (af.on) this.afStop('manual'); else this.afStart(); };
  P.afRelease = function () { const af = this.af, inp = this.input; if (!af) return; for (const c of af.held) inp.down.delete(c); af.held.clear(); if (af.mouseOwn) { inp.mouse.left = false; af.mouseOwn = false; } af.aim = null; };
  P.afPickMap = function () {
    const af = this.af, cfg = this.afCfg(), maps = getGameData().MAPS; const cur = this.mapDef.id;
    let id = L.chooseFarmMap(maps, this.char.lvl, cfg, af.farmMap || cur);
    const here = this.mapDef; if (cfg.mapMode === 'auto' && L.mapAllowed(here, cfg) && here.kind === 'field' && this.char.lvl >= here.lvl[0] - 1 && this.char.lvl <= here.lvl[1] && (!af.farmMap || af.farmMap === cur)) id = cur;
    if (!id) { this.afStop('nomap'); return null; } if (id !== af.farmMap) { af.farmMap = id; af.visited.clear(); } return id;
  };
  // ---- skill-points / stat-points / build on level up ---------------------------------------------------------------------
  P.afBuild = function (quiet) {
    const c = this.char, cfg = this.afCfg(); if (cfg.autoStats && c.points > 0) { const add = L.statPlan(c.cls, c.alloc, c.points); for (const k in add) { c.alloc[k] = (c.alloc[k] || 0) + add[k]; c.points -= add[k]; } this.recalc(); }
    if (cfg.autoBuild) { const f = this.char.flags.autoSkill || {}; const plan = this.autoBuildPlan({ focus: f.focus || 'balanced', keepReserve: true }); this.autoBuildApply(plan, { silent: true, preset: 'farming' }); }
  };
  // ---- auto skill build (shared with the Skills / Presets window buttons) ------------------------------------------------------
  P.autoBuildCtx = function () {
    const D = getGameData(), c = this.char, cd = D.CLASS_DEFS[c.cls], wb = this.weaponBase(); const f = c.flags || (c.flags = {});
    return { cls: c.cls, sin: c.sin, lvl: c.lvl, skillPoints: c.skillPoints || 0, gold: c.gold, weaponType: this.weaponType, weaponElement: wb?.element || null, ranged: WEAPON_RANGED.has(this.weaponType),
      skills: D.CLASS_SKILLS[c.cls] || [], sinSkills: D.SIN_SKILLS?.[c.sin] || [], learned: { ...c.skills }, sinLearned: { ...c.sinSkills }, hotbar: c.hotbar.map(e => e && { ...e }), startSkills: cd.startSkills || [],
      mastery: { skill: f.skillMods || {}, element: f.mastery?.element || {} }, unlocked: sk => this.skillUnlockedFor(sk), upgradeCost: lv => Math.ceil(25 * lv ** 1.8), respecCost: 50 * c.lvl };
  };
  P.autoBuildPlan = function (opts = {}) { return AS.planBuild(this.autoBuildCtx(), opts); };
  P.autoBuildApply = function (plan, o = {}) {
    const c = this.char, f = c.flags || (c.flags = {});
    if (plan.respec && plan.respecCost > 0 && c.gold >= plan.respecCost) { const cd = getGameData().CLASS_DEFS[c.cls], start = new Set(cd.startSkills || []); c.gold -= plan.respecCost; for (const id of Object.keys(c.skills)) { const lv = c.skills[id] || 0; if (start.has(id)) { c.skillPoints += Math.max(0, lv - 1); c.skills[id] = 1; } else { c.skillPoints += lv; delete c.skills[id]; } } }
    for (const l of plan.learn) { if (c.skillPoints < 1 || (c.skills[l.id] || 0) > 0) continue; c.skillPoints--; c.skills[l.id] = 1; }
    for (const u of plan.upgrade) { if (!this.upgradeSkill(u.id)) break; }
    this.recalc();
    // re-plan the arrangement from what is really learned now (a failed learn / upgrade can never leave a stale hotbar)
    const fin = AS.planBuild({ ...this.autoBuildCtx(), skillPoints: 0 }, { focus: plan.focus, keepReserve: false });
    c.hotbar = fin.hotbar.map(e => e && { ...e }); c.loadouts[c.activeLoadout] = c.hotbar.map(e => e && { ...e });
    const pr = f.presets || (f.presets = {}); for (const k of AS.PRESET_KINDS) pr[k] = { hotbar: fin.presets[k].map(e => e && { ...e }), loadout: c.activeLoadout, auto: true };
    f.presetActive = o.preset || f.presetActive || null; if (o.preset && pr[o.preset]) c.hotbar = pr[o.preset].hotbar.map(e => e && { ...e });
    f.autoSkill = { ...(f.autoSkill || {}), focus: plan.focus, sig: AS.skillSetKey(c.skills, c.sinSkills), at: Math.floor(this.time) }; this.hud && (this.hud.cache = {}); this.ui?.refreshAll?.();
    if (!o.silent) this.ui?.toast(T(this, 'Auto build applied', 'จัดสกิลอัตโนมัติแล้ว')); this.emit('autobuild', plan); return true;
  };
  /** 'Keep auto-arranged': when the SET of learned skills changes, re-arrange hotbar + presets (never spends points) */
  P.afKeepArranged = function () {
    const c = this.char, f = c.flags?.autoSkill; if (!f || !f.keep || this.inCombat?.()) return; const key = AS.skillSetKey(c.skills, c.sinSkills); if (key === f.sig) return;
    const plan = AS.planBuild({ ...this.autoBuildCtx(), skillPoints: 0 }, { focus: f.focus || 'balanced', keepReserve: false }); this.autoBuildApply(plan, { silent: true, preset: c.flags.presetActive });
    this.ui?.toast(T(this, 'Skills re-arranged automatically', 'จัดสกิลใหม่อัตโนมัติแล้ว'));
  };

  // ---- movement helpers -------------------------------------------------------------------------------------------------------
  /** steer toward a point with A*; returns true when closer than `arrive` px. Direction is stored in af.mv */
  P.afGo = function (tx, ty, arrive = 8) {
    const af = this.af, p = this.player, m = this.map, d = Math.hypot(tx - p.x, ty - p.y); af.goal = { x: tx, y: ty, t: this.time }; if (d <= arrive) { af.mv = null; return true; }
    let wx = tx, wy = ty;
    if (!hasLOS(m, p.x, p.y, tx, ty)) {
      const key = ((tx / TS) | 0) + ',' + ((ty / TS) | 0);
      if (!af.path || af.pathGoal !== key || this.time >= af.pathT) { const pa = findPath(m, p.x, p.y, tx, ty, this.time, { maxNodes: 14000 }); af.pathT = this.time + 1.2; if (pa !== undefined) { af.path = pa; af.pathGoal = key; } }
      if (af.path && af.path.length) { while (af.path.length && Math.hypot(af.path[0].x - p.x, af.path[0].y - p.y) < 6) af.path.shift(); if (af.path.length) { wx = af.path[0].x; wy = af.path[0].y; } }
    } else af.path = null;
    // stuck recovery: sample displacement every 0.5 s; sidestep, repath, and drop the avoid-steering for a while
    af.stuckT = (af.stuckT || 0) + 1 / 60; if (af.stuckT >= 0.5) { af.stuckT = 0; const moved = af.lastPos ? Math.hypot(af.lastPos.x - p.x, af.lastPos.y - p.y) : 99; af.lastPos = { x: p.x, y: p.y }; af.stuck = moved < 5 ? (af.stuck || 0) + 0.5 : 0; if (af.stuck >= 1) { af.path = null; af.pathT = 0; af.noAvoidT = this.time + 3; } }
    let a = Math.atan2(wy - p.y, wx - p.x); if (af.stuck >= 0.5) a += (Math.floor(af.stuck * 2) % 2 ? 1 : -1) * Math.min(1.9, 0.6 + af.stuck * 0.5);
    let mv = { x: Math.cos(a), y: Math.sin(a) }; const av = (af.noAvoidT || 0) > this.time ? [] : this.afAvoidList().filter(z => Math.hypot(z.x - tx, z.y - ty) > z.r && Math.hypot(z.x - p.x, z.y - p.y) > 10);
    if (av.length) { const m2 = L.steerAvoid(mv, p, av); if (this.afFree(p.x + m2.x * 22, p.y + m2.y * 22) && this.afFree(p.x + m2.x * 10, p.y + m2.y * 10)) mv = m2; }
    af.mv = mv; return false;
  };
  P.afApply = function () {
    const af = this.af, inp = this.input, K = inp.keys; for (const c of af.held) inp.down.delete(c); af.held.clear();
    if (af.mv) { // 8-key input with duty-cycle dithering on the minor axis so any heading is followed closely
      const { x, y } = af.mv, M = Math.max(Math.abs(x), Math.abs(y), 1e-6), add = c => { if (c && !inp.down.has(c)) { inp.down.add(c); af.held.add(c); } };
      af.dx = (af.dx || 0) + Math.abs(x) / M; af.dy = (af.dy || 0) + Math.abs(y) / M;
      if (af.dx >= 1) { af.dx -= 1; add(x > 0 ? K.right : K.left); } if (af.dy >= 1) { af.dy -= 1; add(y > 0 ? K.down : K.up); }
    }
    const want = !!af.attack; if (want !== inp.mouse.left && (want || af.mouseOwn)) { inp.mouse.left = want; af.mouseOwn = want; }
    if (af.press) { for (const code of af.press) inp.pressed.add(code); af.press = null; }
  };
  const holdAim = g => { const inp = g.input; if (inp._afWrap || !inp.aimHook) return; const prev = inp.aimHook; inp._afWrap = true; inp.aimHook = m => { prev(m); const a = g.af; if (a && a.on && a.aim) { m.x = a.aim.x - g.cam.x; m.y = a.aim.y - g.cam.y; } }; };

  // ---- main tick (wraps updatePlayer so it runs once per fixed step, before the player's own input handling) ----------------------------------
  const up0 = P.updatePlayer;
  P.updatePlayer = function (dt) { if (this.af && this.af.on) { holdAim(this); this.afTick(dt); } return up0.call(this, dt); };
  P.afTick = function (dt) {
    const af = this.af, p = this.player, c = this.char, cfg = this.afCfg(), sess = af.sess; af.mv = null; af.attack = false; af.press = null; af.aimLock = false;
    if (!af.on) return; if (af.real) { this.afStop(af.real); return; }
    sess.tick(c.playtime); const te = totalExp(c); if (te > af.expSeen) { sess.exp += te - af.expSeen; } af.expSeen = te; if (c.lvl > (sess.endLvl ?? sess.startLvl)) { sess.levels = c.lvl - sess.startLvl; } sess.endLvl = c.lvl;
    if (p.dead || this.travelling) { this.afApply(); return; }
    const sr = L.stopReason({ lvl: c.lvl, deaths: sess.deaths, inPvp: !this.afAllowedHere(), uiOpen: this.ui.blocking, bagFullNoTown: false, noMap: false }, cfg);
    if (sr.kind === 'stop') { this.afStop(sr.reason); return; }
    if (sr.kind === 'pause') { af.pause = sr.reason; this.afApply(); return; } af.pause = null;
    const D = getGameData(), kind = this.mapDef.kind;
    // map change bookkeeping
    if (af.last_map !== this.mapDef.id) { af.last_map = this.mapDef.id; af.path = null; af.tgt = null; af.visited.clear(); af.chores = null; if (kind === 'city' && af.state !== 'init') { af.state = 'town'; } }
    if (af.lvlUp) { af.lvlUp = false; this.afBuild(true); if (cfg.mapMode !== 'lock') { const old = af.farmMap; this.afPickMap(); if (af.farmMap !== old && af.state === 'hunt') af.state = 'toTown2'; } if (!af.on) return; }
    if (af.state === 'init') af.state = kind === 'city' ? 'town' : (this.mapDef.id === af.farmMap ? 'hunt' : (kind === 'field' ? 'toTown2' : 'toTown'));
    const st = this.afStatus();
    af.cat = 'other'; this.afWatchdog(dt, kind);
    switch (af.state) {
      case 'toTown': case 'toTown2': this.afToTown(dt, st); break;
      case 'town': this.afTown(dt, st); break;
      case 'toMap': this.afToMap(dt, st); break;
      default: this.afHunt(dt, st); break;
    }
    this.afDpsTrack(dt); sess.acct(p.dead ? 'dead' : af.cat, dt); this.afApply();
  };
  P.afStatus = function () {
    const c = this.char, D = getGameData(); let heal = 0, mana = 0, price = 1e9; for (const s of c.inv.slots) { if (!s) continue; const b = D.ITEM_BY_ID[s.id]; if (b?.type === 'potion' && b.use) { if (b.use.heal) heal += s.qty || 1; else if (b.use.mana) mana += s.qty || 1; } }
    let minDur = 1; for (const sl of ['weapon', 'helmet', 'armor', 'gloves', 'boots', 'belt', 'ring1', 'ring2', 'amulet']) { const it = c.equip.get(sl); if (it) minDur = Math.min(minDur, durPct(it)); }
    const bp = this.afBestPotion('heal'); if (bp) price = this.afPotionPrice(bp);
    return { freeSlots: c.inv.freeSlots(), healPots: heal, manaPots: mana, gold: c.gold, minDur: c.lvl <= 10 && minDur > 0.06 ? 1 : minDur, potionPrice: price, canTown: this.mapDef.kind !== 'dungeon' || true, sinceTown: this.time - (this.af.lastTownT ?? -1e9) };
  };
  P.afBestPotion = function (kind) { const D = getGameData(), lvl = this.char.lvl; let best = null; for (const b of D.ITEMS) { if (b.type !== 'potion' || !b.use || !(kind === 'heal' ? b.use.heal : b.use.mana) || (kind === 'heal' && b.use.mana) || b.lvl > lvl) continue; if (!best || b.lvl > best.lvl || (b.lvl === best.lvl && b.id < best.id)) best = b; } return best; };
  P.afPotionPrice = b => Math.round(Shop.buyPrice(b, {}) * (1 + (b.rarity || 0) * 0.15));

  // ---- travel -----------------------------------------------------------------------------------------------------------------------------
  P.afAggroNear = function (r = 200) { const p = this.player, ig = this.af && this.af.ignore; return this.monsters.filter(m => !m.dead && !m.ally && m.aggro && dist(m, p) < r && !(ig && ig.get(m) > this.time)); };
  P.afToTown = function (dt, st) {
    const af = this.af, kind = this.mapDef.kind; if (kind === 'city') { af.state = 'town'; af.chores = null; return; }
    af.cat = 'travel'; if (this.afAggroNear(this.atWaypoint() ? 220 : 160).length && this.afFight(dt, st, true)) { af.cat = 'flee'; return; }
    const useW = this.afCfg().useWaypoints; if (useW && this.atWaypoint()) { if (this.inCombat?.()) { af.cat = 'fight'; this.afFight(dt, st, false); return; } if (!this.travelling && this.time >= (af.warpCd || 0)) { af.warpCd = this.time + 2; this.warpTo('town'); } return; }
    const wp = this.mapDef.waypoint, q = this.map.portals.find(q => q.to === L.routeHop(getGameData().MAPS, this.mapDef.id, 'town', true)), P0 = this.player;
    const dw = wp ? dist({ x: wp.x * TS + 8, y: wp.y * TS + 8 }, P0) : 1e9, dp = q ? dist({ x: q.x * TS + 8, y: q.y * TS + 8 }, P0) : 1e9;
    // the waypoint jumps straight to town, a portal only one map closer: take whichever is nearer (the portal when it is clearly closer and leads to town itself)
    const direct = q && q.to === 'town';
    if (useW && wp && (!q || dw <= dp * 1.15 || (!direct && dw < dp * 3))) this.afGo(wp.x * TS + 8, wp.y * TS + 8, 24); else if (q) this.afGo(q.x * TS + 8, q.y * TS + 8, 4); else if (wp) this.afGo(wp.x * TS + 8, wp.y * TS + 8, 24);
  };
  P.afToMap = function (dt, st) {
    const af = this.af, here = this.mapDef.id, to = af.farmMap, cfg = this.afCfg(); if (here === to) { af.state = 'hunt'; return; }
    af.cat = 'travel'; if (this.afAggroNear(160).length && !this.safe && this.afFight(dt, st, true)) { af.cat = 'flee'; return; }
    const MAPS = getGameData().MAPS;
    // fast travel: from a waypoint (town counts) jump to the known waypoint with the fewest portal hops left to the destination
    if (cfg.useWaypoints && this.atWaypoint() && !this.travelling && !this.safe && this.inCombat?.()) { af.cat = 'fight'; this.afFight(dt, st, false); return; }
    if (cfg.useWaypoints && this.atWaypoint() && !this.travelling && this.time >= (af.warpCd || 0)) { const wp = L.warpPlan(MAPS, this.char.waypoints, here, to, cfg.allowDungeon); if (wp) { af.warpCd = this.time + 2; this.warpTo(wp); return; } }
    const hop = L.routeHop(MAPS, here, to, cfg.allowDungeon); if (!hop) { if (!this.safe) af.state = 'toTown'; else this.afStop('nomap'); return; }
    const q = this.map.portals.find(q => q.to === hop); if (!q) { af.state = 'toTown'; return; }
    // on a long road, the waypoint in the middle of a map is worth a detour only when it is nearly on the way and a jump exists
    const wpd = this.mapDef.waypoint; if (cfg.useWaypoints && wpd && !this.safe) { const wx = wpd.x * TS + 8, wy = wpd.y * TS + 8, jump = L.warpPlan(MAPS, this.char.waypoints, here, to, cfg.allowDungeon); if (jump && dist({ x: wx, y: wy }, this.player) + dist({ x: wx, y: wy }, { x: q.x * TS, y: q.y * TS }) < dist(this.player, { x: q.x * TS, y: q.y * TS }) * 1.25) { this.afGo(wx, wy, 24); return; } }
    this.afGo(q.x * TS + 8, q.y * TS + 8, 2);
  };
  // ---- town chores --------------------------------------------------------------------------------------------------------------------------
  P.afTown = function (dt, st) {
    const af = this.af, cfg = this.afCfg(), c = this.char; af.cat = 'town'; if (this.mapDef.kind !== 'city') { af.state = 'toTown'; return; }
    if (!af.chores) { af.chores = this.afNeededChores(); af.sess.trips++; { const r = af.townReason || 'start'; af.sess.reasons[r] = (af.sess.reasons[r] || 0) + 1; af.townReason = null; } af.choreT = 0; af.cur = null; this.afBuild(true); }
    const pois = this.botPois ? this.botPois() : townPois(this.map, this.npcs.filter(n => !n.adv));
    if (!af.cur || !af.chores.includes(af.cur)) af.cur = af.chores.map(k => ({ k, d: (() => { const q = intentDest(k, pois, 0); return q ? dist(q, this.player) : 0; })() })).sort((a, b) => a.d - b.d)[0]?.k;
    const intent = af.cur; if (!intent) { af.chores = null; af.lastTownT = this.time; this.afPickMap(); af.state = 'toMap'; return; }
    const dest = intentDest(intent, pois, 0);
    af.choreT += dt; const near = dest ? this.afGo(dest.x, dest.y, 34) : true;
    if (near || af.choreT > 25) { this.afChore(intent); af.chores = af.chores.filter(k => k !== intent); af.cur = null; af.choreT = 0; }
  };
  /** only visit the NPCs that have something to do: sell junk, repair damaged gear, restock potions */
  P.afNeededChores = function () {
    const c = this.char, D = getGameData(), cfg = this.afCfg(), out = [];
    const sellable = c.inv.slots.some((inst, i) => { if (!inst) return false; const b = D.ITEM_BY_ID[inst.id]; if (!b || (inst.rarity || 0) >= 3) return false; const ck = c.inv.canSellOrDelete(i); return ck.ok && L.shouldSell(inst, b, cfg, { locked: c.inv.isLocked(i), betterThanEquipped: false }); });
    if (sellable) out.push('sell');
    if (cfg.repair && ['weapon', 'helmet', 'armor', 'gloves', 'boots', 'belt', 'ring1', 'ring2', 'amulet'].some(sl => { const it = c.equip.get(sl); return it && repairQuote(it, D) > 0; })) out.push('repair');
    const st = this.afStatus(); if (st.healPots < cfg.buyHeal || st.manaPots < cfg.buyMana) out.push('buy');
    return out;
  };
  /** wear gear that is better than what is worn (empty slot or higher item power) - same call as the inventory window's Equip button */
  P.afEquipUpgrades = function () {
    const c = this.char, D = getGameData(); let n = 0;
    for (let i = 0; i < c.inv.slots.length; i++) { const inst = c.inv.slots[i]; if (!inst) continue; const b = D.ITEM_BY_ID[inst.id]; if (!b || !isEquipType(b.type) || (inst.rarity || 0) >= 3) continue;
      const sl = b.type === 'ring' ? (c.equip.get('ring1') ? 'ring2' : 'ring1') : b.type; const eq = c.equip.get(sl); if (eq && itemPower(inst, D) <= itemPower(eq, D) * 1.05) continue;
      const r = c.equip.equip(inst, { char: c, levelSlack: 0 }); if (!r.ok) continue; c.inv.slots[i] = null; if (r.replaced) c.inv.add(r.replaced); n++; }
    if (n) { this.recalc(); this.emit('equip', null); this.floatText(this.player.x, this.player.y - 44, T(this, `Equipped ${n} upgrades`, `สวมใส่ของที่ดีกว่า ${n} ชิ้น`), '#fff', 0.9); this.hud && (this.hud.cache = {}); }
    return n;
  };
  P.afChore = function (intent) {
    const c = this.char, D = getGameData(), cfg = this.afCfg(), af = this.af; const say = (t, col) => this.floatText(this.player.x, this.player.y - 34, t, col || '#ffd04a', 0.9);
    if (intent === 'sell') {
      if (cfg.keepEquipUpgrades) this.afEquipUpgrades();
      let n = 0, gold = 0; for (let i = c.inv.slots.length - 1; i >= 0; i--) { const inst = c.inv.slots[i]; if (!inst) continue; const b = D.ITEM_BY_ID[inst.id]; if (!b || (inst.rarity || 0) >= 3) continue;
        const ck = c.inv.canSellOrDelete(i); let better = false; if (isEquipType(b.type)) { const sl = b.type === 'ring' ? (c.equip.get('ring1') ? 'ring2' : 'ring1') : b.type; const eq = c.equip.get(sl) || (b.type === 'ring' ? c.equip.get('ring1') : null); better = !eq || itemPower(inst, D) > itemPower(eq, D); }
        const v = lootVerdict(this.settings.lootRules, inst, b, 0);
        if (!ck.ok || !L.shouldSell(inst, b, cfg, { locked: c.inv.isLocked(i), protectedItem: !ck.ok, betterThanEquipped: better, highlighted: v.highlight })) continue;
        const price = Shop.sellPrice(b, { rarity: inst.rarity, enh: inst.enh }) * (inst.qty || 1); if (c.inv.discard(i).ok) { c.gold += price; gold += price; n += (inst.qty || 1); } }
      af.sess.sold += n; af.sess.soldGold += gold; if (n) say(T(this, `Sold ${n} items +${gold}g`, `ขาย ${n} ชิ้น +${gold}g`)); this.ui.refreshAll();
    } else if (intent === 'repair') {
      const gear = []; for (const sl of ['weapon', 'helmet', 'armor', 'gloves', 'boots', 'belt', 'ring1', 'ring2', 'amulet']) { const it = c.equip.get(sl); if (it && repairQuote(it, D) > 0) gear.push(it); }
      if (gear.length) { const w = { get gold() { return c.gold; }, set gold(v) { c.gold = v; } }; const r = repairAll(gear, w, this.market?.ledger, D); if (r.repaired) say(T(this, `Repaired -${r.spent}g`, `ซ่อม -${r.spent}g`), '#9fe8ff'); }
    } else if (intent === 'buy') {
      let spent = 0, got = 0; for (const [kind, want] of [['heal', cfg.buyHeal], ['mana', cfg.buyMana]]) { const b = this.afBestPotion(kind); if (!b) continue; let have = 0; for (const s of c.inv.slots) if (s && s.id === b.id) have += s.qty || 1; const price = this.afPotionPrice(b); let n = Math.min(Math.max(0, want - have), Math.floor(c.gold * (kind === 'heal' ? 0.7 : 0.4) / price)); if (n < 1) continue; const r = c.inv.add(makeInstance(b.id, n)); const added = r.added || 0; if (added) { c.gold -= price * added; spent += price * added; got += added; } }
      af.sess.bought += got; if (got) say(T(this, `Bought ${got} potions -${spent}g`, `ซื้อยา ${got} ขวด -${spent}g`), '#9ef'); this.ui.refreshAll();
    }
  };

  // ---- hunting -----------------------------------------------------------------------------------------------------------------------------------------
  P.afSkills = function () {
    const c = this.char, p = this.player, out = [], ranged = WEAPON_RANGED.has(this.weaponType);
    c.hotbar.forEach((e, slot) => { if (!e || e.t !== 'skill') return; const sk = this.getSkill(e.id); if (!sk || sk.type === 'passive' || sk.kind === 'passive') return; const role = AS.roleOf(sk);
      const ready = (this.cds[sk.id] || 0) <= 0 && canCast(this, sk); const active = role === 'shield' ? p.shield > 0 : c.buffs.some(b => b.id === sk.id) || (role === 'ultimate' && sk.kind === 'buff' && c.buffs.some(b => b.id === sk.id));
      out.push({ slot, id: sk.id, kind: sk.kind, role, mp: skillMp(this, sk), ready, range: L.skillReach(sk, ranged), score: AS.scoreSkill(sk, this.skillLevel(sk.id) || 1, { cls: c.cls, ranged }, 'balanced'), active, summoned: this.minions.length > 0 }); });
    return out;
  };
  P.afHunt = function (dt, st) {
    const af = this.af, cfg = this.afCfg(), p = this.player, c = this.char;
    if (this.mapDef.id !== af.farmMap) { af.state = this.mapDef.kind === 'city' ? 'toMap' : 'toTown2'; if (this.mapDef.kind === 'city') af.state = 'toMap'; return; }
    const reason = L.needTown(st, cfg); if (reason && !this.afAggroNear().length) { af.townReason = reason; af.state = 'toTown'; return; }
    this.afFight(dt, st, false);
  };

  /** nothing happens for a while (standoff between "keep away" and "go there", stuck in a corner, nothing to hunt): walk to a far, quiet spot and start over */
  P.afWatchdog = function (dt, kind) {
    const af = this.af, p = this.player; if (kind === 'city' || af.state !== 'hunt') { af.wdT = 0; af.wdPos = null; return; }
    af.wdT = (af.wdT || 0) + dt; if (!af.wdPos) { af.wdPos = { x: p.x, y: p.y }; af.wdKills = af.sess.kills; af.wdT = 0; }
    if (af.wdT >= 9) { const moved = dist(af.wdPos, p), k = af.sess.kills - af.wdKills; af.wdPos = { x: p.x, y: p.y }; af.wdKills = af.sess.kills; af.wdT = 0;
      if (k === 0 && moved < 90 && !p.dead) { const pts = this.map.spawnPoints || [], bad = this.afAvoidList().filter(z => z.r > 100); let best = null, n = 0;
        for (let i = 0; i < 60 && pts.length; i++) { const q = pts[af.rnd.int(0, pts.length - 1)], d = dist(q, p); if (d < 500 || d > 1400 || bad.some(z => dist(z, q) < z.r + 140)) continue; best = q; if (++n >= 1) break; }
        if (best) { af.relocate = { x: best.x, y: best.y, until: this.time + 14 }; af.tgt = null; af.sess.relocations = (af.sess.relocations || 0) + 1; } } }
  };
  /** things the character must not walk into: dangerous monsters (aggro radius + margin) and hazard zones */
  P.afAvoidList = function () {
    const af = this.af, cfg = this.afCfgE(), p = this.player, c = this.char; if (af.avoidT > this.time) return af.avoid; af.avoidT = this.time + 0.25; const out = [];
    for (const m of this.monsters) { if (m.dead || m.ally || dist(m, p) > 700) continue; if (L.isDangerous(m, c.lvl, cfg)) out.push({ x: m.x, y: m.y, m: 1, r: ((m.def && m.def.aggro) || 120) * (m.rank === 'normal' ? 1 : 1.3) + 40 }); }
    for (const z of this.hz || []) if (dist(z, p) < 500) out.push({ x: z.x, y: z.y, r: z.r + 14 });
    return (af.avoid = out);
  };
  P.afFree = function (x, y) { return !blocked(this.map, x, y, 7); };
  /** damage per second the character really deals (rolling, from Game.totalDamage while fighting) */
  P.afDpsTrack = function (dt) {
    const af = this.af, c = this.char; if (af.dmgSeen == null) { af.dmgSeen = this.totalDamage; af.dpsEma = 14 + c.lvl * 5; af.dmgAcc = 0; af.fightAcc = 0; }
    const d = this.totalDamage - af.dmgSeen; af.dmgSeen = this.totalDamage; if (af.cat === 'fight') { af.dmgAcc += d; af.fightAcc += dt; if (af.fightAcc >= 4) { af.dpsEma = af.dpsEma * 0.6 + (af.dmgAcc / af.fightAcc) * 0.4; af.dmgAcc = 0; af.fightAcc = 0; } }
  };

  /** Danger handling. Returns true when it took over this tick (movement / potion / waypoint bail-out). */
  P.afDanger = function (dt, st, emergency, nearAll) {
    const af = this.af, cfg = this.afCfgE(), p = this.player, c = this.char, K = this.input.keys, hpf = p.hp / p.maxHp, sess = af.sess;
    const dz = nearAll.filter(m => L.isDangerous(m, c.lvl, cfg)); if (!dz.length) { if (af.flee > 0) af.flee = Math.max(0, af.flee - dt); return false; }
    const hot = dz.filter(m => m.aggro && dist(m, p) < 300), warm = dz.filter(m => !m.aggro && dist(m, p) < ((m.def && m.def.aggro) || 120) * (m.rank === 'normal' ? 1 : 1.3) + 55);
    // bail out: a crowd of them around the waypoint we stand on -> jump to town now (the map is re-rolled when we come back)
    if (cfg.useWaypoints && this.atWaypoint() && !this.safe && dz.filter(m => dist(m, p) < 430).length >= 3 && !this.inCombat() && !this.travelling) { af.townReason = 'danger'; af.state = 'toTown'; af.warpCd = 0; af.cat = 'flee'; af.tgt = null; this.warpTo('town'); return true; }
    if (!hot.length && !warm.length) return false;
    af.cat = 'flee'; if (hot.length) af.flee += dt; else af.flee = Math.max(0, af.flee - dt * 0.5);
    // chased and cannot shake it: after a few seconds of running with healthy hp, fight back against anything up to an elite a few levels above (never bosses / champions)
    af.hotT = hot.length ? (af.hotT || 0) + dt : 0; if (af.hotT > 7 && hpf > 0.55 && !emergency && (af.forceUntil || 0) <= this.time && hot.length <= 3 && hot.every(m => !m.boss && (m.rank === 'normal' || m.rank === 'elite') && (m.lvl || 1) <= c.lvl + 4)) { af.forceUntil = this.time + 25; af.hotT = 0; af.avoidT = 0; sess.selfDefence = (sess.selfDefence || 0) + 1; return false; }
    if (af.flee > 12 && af.state === 'hunt') { af.townReason = 'danger'; af.state = 'toTown'; af.flee = 0; return true; }
    const thr = [...hot, ...warm].map(m => ({ x: m.x, y: m.y, w: (m.aggro ? 1.6 : 1) * (m.rank === 'normal' ? 1 : 1.25) })); const near0 = hot.concat(warm).sort((a, b) => dist(a, p) - dist(b, p))[0];
    const gl = af.state !== 'hunt' && af.goal && this.time - af.goal.t < 0.5 ? { x: af.goal.x - p.x, y: af.goal.y - p.y } : null, gl1 = gl ? Math.hypot(gl.x, gl.y) || 1 : 1;
    let kd = af.kd && this.time < af.kdT && this.afFree(p.x + af.kd.x * 30, p.y + af.kd.y * 30) ? af.kd : null;   // keep a chosen escape heading for a moment (no flip-flopping)
    if (!kd) { kd = L.kiteDir(p, thr, (x, y) => this.afFree(x, y), { step: 70, bias: gl ? { x: gl.x / gl1 * (gl1 < 500 ? 2.2 : 1), y: gl.y / gl1 * (gl1 < 500 ? 2.2 : 1) } : null }); af.kd = kd; af.kdT = this.time + 0.8; } if (kd) af.mv = kd; af.mvLock = true; af.aim = { x: near0.x, y: near0.y };
    if (!kd) { af.mvLock = false; return false; }                                   // cornered: stand and fight
    if (hot.length) {
      sess.retreats += af.retreating ? 0 : 1; af.retreating = true; let used = false;
      if (hpf < cfg.hpPotAt + 0.1 && st.healPots && (this.potCd?.potion || 0) <= this.time) { af.press = (af.press || []).concat(K.potion1); sess.potionsUsed++; used = true; }
      if (!used && hpf < 0.6 && p.castLock <= 0 && p.animLock <= 0.05) { const gs = this.afSkills().find(k => (k.role === 'heal' || (k.role === 'shield' && !k.active)) && k.ready && p.mp >= k.mp); if (gs) { af.press = (af.press || []).concat(K.hotbar[gs.slot]); used = true; } }
      if (!used) this.afMobility(kd, near0);
    } else af.retreating = false;
    return true;
  };
  /** one combat / explore decision. emergency = travelling and only defending */
  P.afFight = function (dt, st, emergency) { return this.afFight0(dt, st, emergency) !== false; };
  P.afFight0 = function (dt, st, emergency) {
    const af = this.af, cfg = this.afCfg(), p = this.player, c = this.char, hpf = p.hp / p.maxHp, mpf = p.mp / Math.max(1, p.maxMp), ranged = WEAPON_RANGED.has(this.weaponType), K = this.input.keys, sess = af.sess;
    const live = this.monsters.filter(m => !m.dead && !m.ally && (emergency ? (m.aggro && dist(m, p) < 230) : dist(m, p) < 2600));
    const nearAll = live.filter(m => dist(m, p) < 900);
    // 1. danger: bosses / above-level elites / alphas. Keep away before they notice us, break away when they chase, jump out through the waypoint.
    if (this.afDanger(dt, st, emergency, nearAll)) return;
    const aggro = nearAll.filter(m => m.aggro && dist(m, p) < 260);
    if (af.relocate && !emergency) { const rl = af.relocate; if (this.time > rl.until || dist(rl, p) < 60) af.relocate = null; else if (!aggro.length) { af.cat = 'roam'; af.tgt = null; this.afGo(rl.x, rl.y, 50); return; } }
    af.dodgeCd = Math.max(0, (af.dodgeCd || 0) - dt); af.mvLock = false;
    // 2. telegraphs: step out of the shape at once, roll (dodge / dash skill) when it is about to land
    const th = L.mostUrgentThreat(aggro.filter(m => m.tele), p, 8);
    if (th) {
      const esc = th.a, ok = (a, d = 34) => this.afFree(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d); let ea = esc; if (!ok(ea)) ea = ok(esc + Math.PI) ? esc + Math.PI : (ok(esc + 0.8) ? esc + 0.8 : esc - 0.8);
      af.mv = { x: Math.cos(ea), y: Math.sin(ea) }; af.mvLock = true; af.cat = 'fight';
      if (cfg.useDash && af.dodgeCd <= 0 && th.t < 0.34 && !p.status?.root) { if (p.sta >= 25 && p.dodgeT <= 0) { af.press = (af.press || []).concat(K.dodge); af.dodgeCd = 0.9; sess.dodges++; } else if (this.afMobility(af.mv, th.m)) af.dodgeCd = 0.9; }
    }
    // 3. what to hunt: value per second over clusters, path penalty near dangerous packs; sticky while the target lives
    af.tgtT -= dt; if (!af.tgt || af.tgt.dead || af.tgtT <= 0 || !this.monsters.includes(af.tgt) || (af.ignore && af.ignore.get(af.tgt) > this.time)) {
      const pool = live.filter(m => !(af.ignore && af.ignore.get(m) > this.time)); const hub = this.mapDef.waypoint ? { x: this.mapDef.waypoint.x * TS, y: this.mapDef.waypoint.y * TS } : null;
      const h = L.pickHunt({ x: p.x, y: p.y, lvl: c.lvl, hpf, monsters: pool, cfg: this.afCfgE(), block: this.afAvoidList().filter(z => z.r > 100 && z.m), dps: af.dpsEma, speed: 66 * (p.stats.mspd || 1) * 1.15, current: af.tgt, hub, range: emergency ? 260 : 2400 });
      af.tgt = h ? h.target : null; af.hunt = h; af.tgtT = 0.4;
    }
    const t = af.tgt; const near = nearAll.filter(m => dist(m, p) < 220); if (t) af.cat = dist(t, p) < 230 ? 'fight' : 'approach';
    // 4. rotation + potions
    const sk = this.afSkills(); const td = t ? dist(t, p) - (t.r || 6) : 999; const tpack = t ? live.filter(o => o !== t && dist(o, t) < 70).length : 0;
    const a = L.chooseAction({ hpf, mpf, mp: p.mp, maxMp: p.maxMp, enemies: near.length, tgtD: td, tgtRank: t ? (t.rank || 'normal') : 'normal', tgtPack: tpack, canAct: p.castLock <= 0 && p.castT <= 0 && p.animLock <= 0.05 && !this.travelling, ranged, potions: { heal: st.healPots, mana: st.manaPots }, potCd: (this.potCd?.potion || 0) > this.time, sta: p.sta, skills: sk, cfg });
    if (a.a === 'potion-heal') { af.press = (af.press || []).concat(K.potion1); sess.potionsUsed++; } else if (a.a === 'potion-mana') { af.press = (af.press || []).concat(K.potion2); sess.potionsUsed++; }
    else if (a.a === 'skill' && t && hasLOS(this.map, p.x, p.y, t.x, t.y) && !(af.press && af.press.length)) { af.press = [K.hotbar[a.slot]]; const sid = sk.find(k => k.slot === a.slot)?.id; if (sid) sess.casts[sid] = (sess.casts[sid] || 0) + 1; }
    // 5. retreat: low hp and the potion is not an option -> get out of melee, use the mobility skill, leave for town when empty
    if (!emergency && aggro.length && hpf < cfg.retreatAt && (!st.healPots || (this.potCd?.potion || 0) > this.time)) {
      if (hpf < cfg.fleeAt && !st.healPots) { af.townReason = 'lowhp'; af.state = 'toTown'; return; }
      const kd = L.kiteDir(p, aggro.map(m => ({ x: m.x, y: m.y, w: 1 })), (x, y) => this.afFree(x, y)); if (kd && !af.mvLock) { af.mv = kd; af.mvLock = true; sess.retreats++; af.cat = 'flee'; this.afMobility(kd, aggro[0]); }
    }
    if (hpf < cfg.fleeAt && !st.healPots && aggro.length && !emergency) { af.townReason = 'lowhp'; af.state = 'toTown'; return; }
    if (t && emergency && (td > 70 || !hasLOS(this.map, p.x, p.y, t.x, t.y))) { af.tgt = null; (af.ignore || (af.ignore = new Map())).set(t, this.time + 8); return false; }
    if (t) {
      if (af.tgtLast !== t) { af.tgtLast = t; af.tgtHp = t.hp; af.tgtStall = 0; } else if (t.hp < af.tgtHp - 0.5) { af.tgtHp = t.hp; af.tgtStall = 0; } else af.tgtStall += dt;
      if (af.tgtStall > (t.aggro ? 14 : 9)) { (af.ignore || (af.ignore = new Map())).set(t, this.time + 25); af.tgt = null; af.tgtStall = 0; af.tgtLast = null; return; }
      if (!af.aimLock) af.aim = { x: t.x, y: t.y - 4 }; const los = hasLOS(this.map, p.x, p.y, t.x, t.y); const reach = ranged ? Math.min(150, (WRANGE[this.weaponType] || 170) * 0.55) : (REACH[this.weaponType] || 38) * 0.78 + (t.r || 6);
      if (!af.mvLock) {
        // ranged: keep a gap from whatever is closing in (kite), melee: close the distance
        const close = ranged && cfg.kite ? aggro.filter(m => dist(m, p) < 70 + (m.r || 6) && !(m.def && m.def.ranged)) : [];
        if (close.length && hpf < 0.97) { const kd = L.kiteDir(p, close.map(m => ({ x: m.x, y: m.y, w: 1 })), (x, y) => this.afFree(x, y), { bias: { x: t.x - p.x, y: t.y - p.y } }); if (kd) { af.mv = kd; sess.kites += af.kiting ? 0 : 1; af.kiting = true; } }
        else { af.kiting = false; if (td > reach || !los) this.afGo(t.x, t.y, los ? reach - 4 : 14); }
      }
      if (los && (td <= reach + 14 || a.a === 'basic' && td < (ranged ? 230 : reach + 20))) af.attack = !this.safe;
      return;
    }
    if (emergency) return false;
    // no target: pick up loot, rest, or roam
    if (!aggro.length) {
      const drop = this.afNextDrop(cfg); if (drop) { af.cat = 'loot'; af.aim = { x: drop.x, y: drop.y }; if (this.afGo(drop.x, drop.y, 6) || (af.dropT = (af.dropT || 0) + dt) > 7) { if (af.dropT > 7) af.bad.add(drop.inst.uid); af.dropT = 0; } return; }
      if (hpf < cfg.restAt) { if (st.healPots > cfg.townPotions + 3 && !this.potCd?.potion && hpf < cfg.restAt * 0.7) { af.press = [K.potion1]; sess.potionsUsed++; } else if ((af.restT = (af.restT || 0) + dt) < 5) { af.cat = 'rest'; return; } } af.restT = 0;
    }
    af.cat = 'roam'; this.afRoam(dt);
  };
  /** use the mobility (dash) skill toward `dir` if one is equipped and ready. Returns true when a key was queued. */
  P.afMobility = function (dir, from) {
    const af = this.af, cfg = this.afCfg(), p = this.player; if (!cfg.useDash || (af.mobCd || 0) > this.time) return false; const K = this.input.keys;
    const sk = this.afSkills().find(k => k.role === 'mobility' && k.ready && k.kind === 'dash' && p.mp >= k.mp); if (!sk) return false;
    af.aim = { x: p.x + dir.x * 120, y: p.y + dir.y * 120 }; af.aimLock = true; af.press = (af.press || []).concat(K.hotbar[sk.slot]); af.mobCd = this.time + 1.2; af.sess.dodges++; return true;
  };
  P.afNextDrop = function (cfg) {
    const af = this.af, p = this.player, D = getGameData(); af.bad = af.bad || new Set(); let best = null, bd = 1e9;
    for (const d of this.drops) { if (d.t < 0.4 || af.bad.has(d.inst.uid)) continue; const dd = dist(d, p); if (dd > 340 || dd >= bd) continue; const v = lootVerdict(this.settings.lootRules, d.inst, d.base, this.settings.lootFilter || 0); if (!L.wantDrop(d.inst, d.base, cfg, v)) continue; if (d.base?.type !== 'gold' && this.char.inv.freeSlots() < 1 && !(d.base?.stack > 1)) continue; best = d; bd = dd; }
    return best;
  };
  P.afRoam = function (dt) {
    const af = this.af, p = this.player, pts = this.map.spawnPoints || []; if (!pts.length) return;
    if (!af.roam || dist(af.roam, p) < 70 || (af.roamT = (af.roamT || 0) + dt) > 25) {
      for (let i = 0; i < pts.length; i++) if (dist(pts[i], p) < 90) af.visited.add(i);
      if (af.visited.size >= pts.length) af.visited.clear();
      const bad = this.afAvoidList().filter(z => z.r > 100); let best = -1, bd = 1e9; for (let i = 0; i < pts.length; i++) { if (af.visited.has(i) || bad.some(z => dist(z, pts[i]) < z.r + 120)) continue; const d = dist(pts[i], p) + af.rnd() * 60; if (d < bd) { bd = d; best = i; } }
      af.roam = best >= 0 ? pts[best] : pts[af.rnd.int(0, pts.length - 1)]; af.roamT = 0;
    }
    this.afGo(af.roam.x, af.roam.y, 40);
  };
}
