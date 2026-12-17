// Dungeon & world gameplay layered on the generated map: boss door + key altar, traps, rune puzzle (original), plus WP3:
// map hazards with telegraphs, locked gates + danger warnings, dungeon run modes (difficulty, modifiers, rules, endless, challenge),
// mini boss chains, hidden boss chambers, checkpoint respawn, boss contribution tracking, prestige.
import { TS, placeHazards, blocked, tryMove } from './worldgen.js';
import { HAZARDS, gateStatus, dangerLevel } from '../data/maps.js';
import * as DG from '../systems/dungeon.js';
import * as BR from '../systems/bossrank.js';
import { applyStatus } from './combat.js';
import { getGameData } from '../systems/data.js';
import { makeInstance } from '../systems/loot.js';
import { hashStr } from '../core/rng.js';
import { LEVEL_CAP } from '../systems/stats.js';
import { wrapI18n } from '../ui/dungeon_strings.js';

const flagsOf = g => g.char.flags || (g.char.flags = {});
export const PRESTIGE_BONUS = n => { let s = 0; for (let i = 0; i < n; i++) s += 0.03 * Math.pow(0.82, i); return s; }; // soft-capped: converges to ~16.7%
export const prestigeNeed = n => 25 + 15 * n; // paragon level needed for the next prestige
const HZ_FX = { 'lava-vents': 'fire/fire-ring', 'collapsing-floor': 'impacts/ground-slam', 'brimstone-geysers': 'explosions/big-explosion', 'smiting-light': 'lightning/zap-hit', 'falling-rocks': 'impacts/ground-slam', 'tidal-surge': 'ice/ice-shatter' };

/** Apply run multipliers / modifier flags to one monster once (hp is applied through game.difficultyMul at creation). */
export const cloneDef = (d, o) => { const c = {}; for (const k in d) c[k] = d[k]; return Object.assign(c, o); }; // for-in copies inherited props too (defs may be prototype-chained)
export function applyMonsterMods(m, o) {
  if (!m || m._ra) return m; m._ra = 1; const mods = o.mods || [];
  if (o.atk && o.atk !== 1) m.stats.atk = Math.round(m.stats.atk * o.atk);
  if (o.spd && o.spd !== 1) { m.spd = (m.spd || 40) * o.spd; m.def = cloneDef(m.def, { spd: (m.def.spd || 30) * o.spd }); }
  if (o.reward && o.reward !== 1) m.def = cloneDef(m.def, { exp: Math.round((m.def.exp || m.lvl * 6) * o.reward), gold: Math.round((m.def.gold || m.lvl * 2) * o.reward) });
  for (const id of mods) { const x = DG.MODIFIERS[id]?.mon; if (!x) continue; if (x.regen) m.rgn = x.regen; if (x.explode) m.xpl = true; }
  return m;
}

export function installDungeon(Game) {
  const P = Game.prototype;

  // ------------------------------------------------------------------------------------------------------------------
  // World gates, danger warnings, dungeon entry
  // ------------------------------------------------------------------------------------------------------------------
  P.gateCheck = function (mapId) {
    const q = this.qs, c = this.char;
    return gateStatus(mapId, { lvl: c.lvl, flags: c.flags || {}, events: (this.sim?.events || []).map(e => e.type), questState: id => !!(q && (q.active[id] || q.done[id] || q.claimed[id])) });
  };
  P.gateText = function (gs) {
    const bits = gs.missing.slice(0, 3).map(c => c.lvl != null ? this.t('gate.lvl', { n: c.lvl }) : c.quest ? this.t('gate.quest', { n: this.ui?.name(this.qs?.def(c.quest)?.name) || c.quest }) : c.event ? this.t('gate.event', { n: this.t('event.' + c.event) }) : c.flag ? this.t('gate.boss', { n: String(c.flag).replace(/^boss_/, '').replace(/_/g, ' ') }) : '?');
    return bits.join(gs.any ? ' / ' : ' + ');
  };
  P.pushFromPortal = function () { const p = this.player, m = this.map; const a = Math.atan2(m.h * TS / 2 - p.y, m.w * TS / 2 - p.x); p.x += Math.cos(a) * 30; p.y += Math.sin(a) * 30; this.portalCd = 1.5; };
  const origTravel = P.travel;
  P.travel = function (to) {
    if (this.travelling) return;
    const md = getGameData().MAP_BY_ID[to];
    if (md && this.player && !this._travelOK) {
      const gs = this.gateCheck(to);
      if (!gs.open) { this.pushFromPortal(); this.ui?.toast(this.t('gate.locked') + ': ' + this.gateText(gs), 'bad'); this.announce(this.t('gate.lockedTitle'), '#ff8a6a', this.gateText(gs)); return; }
      if (md.kind === 'dungeon' && !this._entryOK) { this.pushFromPortal(); this.ui.show('dungeonEntry', { map: to }); return; }
      const dl = dangerLevel(to, this.char.lvl);
      if (dl.level > 0 && !this._dangerOK && this.mapDef?.id !== to) {
        this.pushFromPortal(); const name = this.ui.name(md.name);
        this.ui.confirm(this.t(dl.level === 2 ? 'danger.deadly' : 'danger.caution', { map: name, rec: dl.rec[0] + '-' + dl.rec[1], lvl: this.char.lvl }), () => { this._dangerOK = true; this.travel(to); }, { danger: dl.level === 2 });
        return;
      }
    }
    this._entryOK = false; this._dangerOK = false;
    return origTravel.call(this, to);
  };
  /** Called by the Dungeon Entry window. cfg: {mode, diff, mods[]} */
  P.enterDungeon = function (mapId, cfg) {
    const def = getGameData().MAP_BY_ID[mapId]; const run = DG.buildRun({ mapId, mode: cfg.mode, diff: cfg.diff, mods: cfg.mods || [], season: this.ladderSeason?.() || 0, floor: 1 }, def);
    const v = DG.validateRun(run, def, this.char.lvl); if (!v.ok) { this.ui.toast(this.t('entry.denied') + ': ' + v.reasons.join(', '), 'bad'); return false; }
    run.input = { mapId, mode: cfg.mode, diff: cfg.diff, mods: cfg.mods || [], season: this.ladderSeason?.() || 0 }; run.exitTo = this.mapDef.kind === 'dungeon' ? this.run?.exitTo : this.mapDef.id;
    this.pendingRun = run; this._entryOK = true; this.travel(mapId); return true;
  };

  // ------------------------------------------------------------------------------------------------------------------
  // loadMap wrapper: run lifecycle, generator override, difficulty
  // ------------------------------------------------------------------------------------------------------------------
  const origLoad = P.loadMap;
  P.loadMap = function (mapId, from) {
    wrapI18n(this);
    const def = getGameData().MAP_BY_ID[mapId]; const prev = this.run; let run = null;
    if (def && def.kind === 'dungeon') {
      if (this.nextFloorInput) { run = DG.buildRun(this.nextFloorInput, def); run.input = this.nextFloorInput; run.exitTo = prev?.exitTo; run.revives = prev?.revives; run.total = (prev?.total || 0) + (prev?.t || 0); run.clears = prev?.clears || 0; }
      else if (this.pendingRun) run = this.pendingRun;
      else { run = DG.buildRun({ mapId, mode: 'normal', diff: 'normal', mods: [], season: 0 }, def); run.input = { mapId, mode: 'normal', diff: 'normal', mods: [] }; run.exitTo = from || prev?.exitTo || 'town'; }
      run.exitTo = run.exitTo || from || 'town';
      run.t = 0; run.ended = false; run.checkpoint = null; run.deaths = run.deaths || 0; run.timeLeft = run.timeLimit || 0; run.fx = Object.assign({}, ...DG.rulesFor(mapId).map(r => r.fx));
      if (run.revives == null) run.revives = run.mode === 'endless' ? 0 : run.mode === 'challenge' ? 1 : 99;
      if (run.mode === 'challenge' || run.mode === 'endless') run.fx = { ...run.fx };
    }
    if (prev && !prev.ended && (!run || prev !== run) && !this.nextFloorInput) this.endRun('left');
    this.pendingRun = null; this.nextFloorInput = null; this.run = run; this.bt = null; this._hzPrev = null; this._glassHp = null; this.gm = [];
    const saveSeed = def?.seed; if (run) { DG.setDungeonOverride({ size: run.size, depth: run.depth }); if (run.seedOffset && def) def.seed = (def.seed || hashStr(def.id)) + run.seedOffset; }
    this.difficultyMul = run ? run.mul.hp : 1;
    try { origLoad.call(this, mapId, from); } finally { DG.setDungeonOverride(null); if (def && run?.seedOffset) def.seed = saveSeed; }
    this.player.status = this.player.status || {};
    if (run) this.applyRunToWorld(run); else if (this.player) this.recalc();
    if (run) this.recalc();
    if (this.hz?.length && this.hzDef) { const hd = this.hzDef; this.later(1.6, () => { if (this.hz?.length && !this.hzWarn?.[hd.id] && this.mapDef?.hazard === hd.id) { this.announce(this.t('hz.title') + ': ' + this.ui.name(hd.name), hd.color, this.ui.name(hd.desc)); this.hzWarn[hd.id] = 1; } }); }
  };
  P.endRun = function (kind) {
    const run = this.run; if (!run || run.ended) return; run.ended = true;
    if (run.endless && run.floor > 1) { const f = flagsOf(this), b = f.endlessBest || (f.endlessBest = {}); b[run.mapId] = Math.max(b[run.mapId] || 0, run.floor - (kind === 'dead' ? 1 : 0)); }
    this.emit('runEnd', { kind, run });
  };
  P.applyRunToWorld = function (run) {
    const D = getGameData(), R = this.rnd, mo = { atk: run.mul.atk, spd: run.mul.spd, reward: run.mul.reward, mods: run.mods };
    const normals = () => this.monsters.filter(m => !m.dead && !m.boss && !m.chain && !m.hiddenBoss);
    if (run.bossOnly) { this.monsters = this.monsters.filter(m => m.boss); if (this.dg) { this.dg.hasKey = true; this.dg.chain.length = 0; } }
    else if (run.elite) { const old = normals(); for (const m of old) { const rk = R() < 0.18 ? 'champion' : 'elite'; const n = this.spawnMonster(m.def, m.x, m.y, { rank: rk, noMutation: true, lvl: m.lvl }); if (n) { const i = this.monsters.indexOf(m); if (i >= 0) this.monsters.splice(i, 1); } } }
    if (run.extraMonsters > 0 && !run.bossOnly) { const base = normals(), n = Math.round(base.length * run.extraMonsters); for (let i = 0; i < n; i++) { const s = base[(R() * base.length) | 0]; if (!s) break; const a = R() * 6.28; let x = s.x + Math.cos(a) * 26, y = s.y + Math.sin(a) * 26; if (blocked(this.map, x, y, 6)) { x = s.x; y = s.y; } this.spawnMonster(s.def, x, y, { noMutation: true, lvl: s.lvl }); } }
    for (const m of this.monsters) applyMonsterMods(m, mo);
    if (this.boss && run.affixes.length) { this.boss.affixes = [...run.affixes]; this.boss.affT = {}; const hs = this.boss.affixes.includes('hasted'); if (hs) this.boss.def = cloneDef(this.boss.def, { spd: (this.boss.def.spd || 30) * 1.2 }); }
    void D;
  };
  const origSpawn = P.spawnMonster;
  P.spawnMonster = function (d, x, y, o) { const m = origSpawn.call(this, d, x, y, o); if (m && this.run && !this.run.ended) applyMonsterMods(m, { atk: this.run.mul.atk, spd: this.run.mul.spd, reward: this.run.mul.reward, mods: this.run.mods }); return m; };

  // ------------------------------------------------------------------------------------------------------------------
  // Player-side hooks: recalc (run penalties + prestige), healing, potions, respawn
  // ------------------------------------------------------------------------------------------------------------------
  const origRecalc = P.recalc;
  P.recalc = function () {
    origRecalc.call(this); const p = this.player; if (!p || !p.stats || p.stats._wp3) return;
    const run = this.run, pr = flagsOf(this).prestige || 0, pb = 1 + PRESTIGE_BONUS(pr), st = p.stats; st._wp3 = true;
    const ra = run && !run.ended ? run.plrAtk : 1, rh = run && !run.ended ? run.plrHp : 1;
    if (pb !== 1 || ra !== 1 || rh !== 1) {
      for (const k of ['atk', 'matk']) if (st[k]) st[k] *= pb * ra; for (const k of ['def', 'mdef']) if (st[k]) st[k] *= pb;
      if (st.hp) { st.hp *= pb * rh; p.maxHp = Math.round(st.hp); p.hp = Math.min(p.hp, p.maxHp); }
    }
  };
  P.prestigeInfo = function () {
    const c = this.char, n = flagsOf(this).prestige || 0, need = prestigeNeed(n), pl = c.paragon?.lvl || 0;
    return { n, bonus: PRESTIGE_BONUS(n), next: PRESTIGE_BONUS(n + 1), need, paragon: pl, lvl: c.lvl, can: c.lvl >= LEVEL_CAP && pl >= need };
  };
  P.doPrestige = function () {
    const i = this.prestigeInfo(); if (!i.can) return false; const f = flagsOf(this); f.prestige = i.n + 1;
    this.char.paragon = { lvl: 0, points: 0, alloc: {} }; this.char.exp = 0; this.recalc();
    this.announce(this.t('prestige.done', { n: f.prestige }), '#ffd84a', '+' + (PRESTIGE_BONUS(f.prestige) * 100).toFixed(1) + '%'); this.fx('ui/level-up', this.player.x, this.player.y); this.autosave?.(); return true;
  };
  const origHeal = P.healPlayer;
  P.healPlayer = function (n) {
    const p = this.player; if (this.run?.fx?.noHeal && !this.run.ended) { if (p) this.floatText(p.x, p.y - 22, this.t('rule.noHealText'), '#a88'); return; }
    const before = p.hp; origHeal.call(this, n); const got = p.hp - before; if (got > 0 && this.bt) BR.addHeal(this.bt.tr, 'player', got, this.char.name);
  };
  const origUse = P.useItem;
  P.useItem = function (slot) {
    const inst = this.char.inv.get(slot), b = inst && getGameData().ITEM_BY_ID[inst.id];
    if (b && b.type === 'potion' && ((this.run && !this.run.ended && this.run.noPotion) || (this.arena?.rules?.noPotions) || (this.challenge?.restrict?.includes('noPotion')))) { this.floatText(this.player.x, this.player.y - 26, this.t('rule.noPotionText'), '#f99'); return false; }
    return origUse.call(this, slot);
  };
  const origResp = P.respawn;
  P.respawn = function () {
    const run = this.run, p = this.player;
    if (run && !run.ended && this.mapDef.kind === 'dungeon' && run.checkpoint && run.revives > 0 && !run.failed) {
      run.revives--; run.deaths = (run.deaths || 0) + 1; p.dead = false; p.hp = Math.round(p.maxHp * 0.6); p.mp = p.maxMp; p.status = {}; p.iframes = 2.5; p.anim = 'idle'; p.animT = 0; p.x = run.checkpoint.x; p.y = run.checkpoint.y;
      const b = this.boss; if (b && !b.dead && b.aggro) { b.hp = b.maxHp; b.phase = 0; b.transT = 0; b.aggro = false; b.state = 'idle'; b.enraged = false; b.tele = null; b.invuln = false; for (const q of b.parts || []) q.broken = false; }
      for (const m of this.monsters) if (!m.dead && m.aggro && !m.boss) { m.aggro = false; m.state = 'idle'; }
      this.bt = null; this.fx('holy/heal', p.x, p.y); this.announce(this.t('cp.respawn'), '#9ff', this.t('cp.revives', { n: run.revives > 90 ? '∞' : run.revives })); this.emit('respawn'); return;
    }
    if (run && !run.ended) this.endRun(run.endless ? 'dead' : 'left');
    return origResp.call(this);
  };

  // ------------------------------------------------------------------------------------------------------------------
  // Hazards (D03) + run rules + ground marks
  // ------------------------------------------------------------------------------------------------------------------
  P.setupHazards = function (def) {
    this.hz = []; this.hzWarn = {}; this.hzDef = null; this.hzStay = 0;
    const hd = HAZARDS[def.hazard]; if (!hd || def.kind === 'city' || def.id === 'colosseum_of_sins') return;
    this.hzDef = hd; this.hz = placeHazards(this.map, def, hd, { mul: this.run?.fx?.hazardMul || 1, max: Math.round(30 * (def.kind === 'dungeon' ? 2 : (def.sizeK || 1))) });
  };
  P.hazardHit = function (hd, z) {
    const p = this.player; if (p.iframes > 0 || p.dead) { this.floatText(p.x, p.y - 22, this.t('hz.dodged'), '#9cf'); return; }
    const amt = Math.max(1, Math.round(p.maxHp * hd.dmg)); p.hp -= amt; p.hitT = 0.18; this.floatText(p.x, p.y - 20, String(amt), hd.color, 1.2); this.shake(0.25, 3); this.flashHurt = 0.25;
    if (hd.status) applyStatus(this, p, hd.status, 2.5, 0.4); if (hd.stun) applyStatus(this, p, 'stun', hd.stun, 1);
    if (hd.push && !this.sinNoKnock?.()) { const a = Math.atan2(p.y - z.y, p.x - z.x); tryMove(this.map, p, Math.cos(a) * hd.push, Math.sin(a) * hd.push, p.r || 5); }
    this.stats.hazardHits = (this.stats.hazardHits || 0) + 1; this.emit('hazardHit', { kind: hd.id, amt });
  };
  P.updateHazards = function (dt) {
    const p = this.player, zs = this.hz; if (!zs || !zs.length) { this._hzPrev = { x: p.x, y: p.y }; return; }
    const t = this.time; let drag = 1, inZone = null;
    for (const z of zs) {
      const hd = HAZARDS[z.kind], d = Math.hypot(z.x - p.x, z.y - p.y);
      if (!this.hzWarn[z.kind] && d < z.r + 100) { this.hzWarn[z.kind] = 1; this.announce(this.t('hz.title') + ': ' + this.ui.name(hd.name), hd.color, this.ui.name(hd.desc)); }
      if (z.mode === 'zone') {
        if (d < z.r) { inZone = hd; drag = Math.min(drag, hd.slow || 1); p.hp -= p.maxHp * hd.dmg * dt; z.acc = (z.acc || 0) + dt;
          if (hd.status && hd.status !== 'silence' && (z.acc % 0.8) < dt) applyStatus(this, p, hd.status, 1.8, 0.3);
          if (hd.mpDrain) { p.mp = Math.max(0, p.mp - p.maxMp * hd.mpDrain * dt); applyStatus(this, p, 'silence', 0.25, 1); }
          this.hzStay += dt; if (hd.root && this.hzStay > hd.root) { applyStatus(this, p, 'root', 1.0, 1); this.hzStay = 0; } if (hd.freeze && this.hzStay > hd.freeze) { applyStatus(this, p, 'freeze', 1.0, 1); this.hzStay = 0; }
          if ((z.acc % 1.0) < dt) this.floatText(p.x, p.y - 20, String(Math.max(1, Math.round(p.maxHp * hd.dmg))), hd.color, 0.8); }
        else z.acc = 0;
      } else {
        const per = hd.period, ph = (t + z.phase) % per, was = z.state;
        z.state = ph > per - 0.28 ? 'burst' : ph > per - 0.28 - hd.tele ? 'warn' : 'idle'; z.wp = z.state === 'warn' ? (ph - (per - 0.28 - hd.tele)) / hd.tele : z.state === 'burst' ? 1 : 0;
        if (z.state === 'burst' && was !== 'burst') { z.hit = false; if (d < 420) { this.fx(HZ_FX[z.kind] || 'impacts/ground-slam', z.x, z.y); this.shake(0.12, 1.5); } }
        if (z.state === 'burst' && !z.hit && d < z.r) { z.hit = true; this.hazardHit(hd, z); }
      }
    }
    if (!inZone) this.hzStay = Math.max(0, this.hzStay - dt * 2);
    if (this._hzPrev && drag < 1) { const dx = p.x - this._hzPrev.x, dy = p.y - this._hzPrev.y; if (Math.abs(dx) + Math.abs(dy) < 60) { p.x = this._hzPrev.x + dx * drag; p.y = this._hzPrev.y + dy * drag; } }
    this._hzPrev = { x: p.x, y: p.y };
  };
  P.addMark = function (x, y, r, dur, dmg, color) { (this.gm || (this.gm = [])).push({ x, y, r, t: 0, dur, dmg, color: color || '#ff6a2a' }); };
  P.updateMarks = function (dt) {
    const p = this.player, gm = this.gm; if (!gm) return;
    // explosive modifier: dead monsters leave a delayed blast
    for (const m of this.monsters) if (m.xpl && m.dead && !m._xd) { m._xd = 1; this.addMark(m.x, m.y, 34, 0.9, 0.15, '#ff9a2a'); }
    for (let i = gm.length - 1; i >= 0; i--) { const k = gm[i]; k.t += dt; if (k.t >= k.dur) { this.fx('fire/fire-ring', k.x, k.y); this.shake(0.15, 2); if (Math.hypot(p.x - k.x, p.y - k.y) < k.r && !p.dead) this.hazardHit({ dmg: k.dmg, color: k.color, status: 'burn' }, k); gm.splice(i, 1); } }
  };
  P.spawnNear = function (n, rMin, rMax) {
    const D = getGameData(), pool = (this.mapDef.monsters || []).map(id => D.MONSTER_BY_ID[id]).filter(Boolean), p = this.player; if (!pool.length) return 0; let k = 0;
    for (let i = 0; i < n * 12 && k < n; i++) { const a = this.rnd() * 6.28, r = rMin + this.rnd() * (rMax - rMin), x = p.x + Math.cos(a) * r, y = p.y + Math.sin(a) * r; if (blocked(this.map, x, y, 8)) continue;
      const m = this.spawnMonster(pool[(this.rnd() * pool.length) | 0], x, y, { noMutation: true }); if (m) { m.aggro = true; m.summoned = true; this.fx('spawn/summon-rise', x, y); k++; } }
    return k;
  };
  P.runFail = function (reason) {
    const run = this.run; if (!run || run.failed || run.ended) return; run.failed = reason; this.announce(this.t('run.failed'), '#ff6a6a', this.t('run.fail.' + reason)); this.endRun('fail');
    this.later(2.2, () => { if (this.mapDef.kind === 'dungeon') { this.loadMap(run.exitTo || 'town', run.mapId); } });
  };
  P.updateRun = function (dt) {
    const run = this.run, p = this.player; if (!run || run.ended) return; const fx = run.fx || {}; run.t += dt;
    if (run.timeLimit) { run.timeLeft -= dt; if (run.timeLeft <= 0) { this.runFail('time'); return; } if (run.timeLeft < 30 && !run.warn30) { run.warn30 = 1; this.announce(this.t('run.30s'), '#ff9a4a'); } }
    if (fx.bloodthirst) p.hp = Math.max(1, p.hp - p.maxHp * fx.bloodthirst * dt);
    if (fx.manaDrain) p.mp = Math.max(0, p.mp - p.maxMp * fx.manaDrain * dt);
    if (fx.glass) { if (this._glassHp != null && p.hp < this._glassHp) { const extra = (this._glassHp - p.hp) * fx.glass; p.hp -= extra; } this._glassHp = p.hp; }
    if (fx.collapse) { run.cT = (run.cT || 0) + dt; const left = fx.collapse - run.cT; run.collapseLeft = left; if (left < 60 && !run.cw) { run.cw = 1; this.announce(this.t('rule.collapse60'), '#ff7a3a'); }
      if (left <= 0) { run.cd = (run.cd || 0) - dt; if (!run.cc) { run.cc = 1; this.announce(this.t('rule.collapsed'), '#ff3a2a'); } if (run.cd <= 0) { run.cd = 1; p.hp -= p.maxHp * 0.04; this.floatText(p.x, p.y - 20, String(Math.round(p.maxHp * 0.04)), '#ff6a2a', 1); } } }
    if (fx.brood) { run.bT = (run.bT || 0) + dt; if (run.bT >= fx.brood) { run.bT = 0; if (!this.boss?.aggro) this.spawnNear(3, 130, 240); this.announce(this.t('rule.broodHatch'), '#c9a'); } }
    if (fx.haunted) { run.hT = (run.hT || 0) + dt; if (run.hT >= fx.haunted) { run.hT = 0; this.spawnNear(2, 110, 170); this.announce(this.t('rule.wraiths'), '#a8f'); } }
  };
  P.updateMonsterMods = function (dt) {
    for (const m of this.monsters) { if (m.dead) continue; if (m._php != null && m._php - m.hp > (flagsOf(this).bestHit || 0) && !m.dummy && m.lastHitBy === this.player) flagsOf(this).bestHit = Math.round(m._php - m.hp); m._php = m.hp; if (m.rgn && m.hp < m.maxHp) m.hp = Math.min(m.maxHp, m.hp + m.maxHp * m.rgn * dt); }
    const b = this.boss, p = this.player; if (!b || b.dead || !b.affixes || !b.aggro) return; const A = b.affixes, T = b.affT || (b.affT = {});
    for (const k of A) T[k] = (T[k] || 0) + dt;
    if (A.includes('regenerating') && b.hp < b.maxHp) b.hp = Math.min(b.maxHp, b.hp + b.maxHp * 0.006 * dt);
    if (A.includes('hasted')) b.bossCd -= dt * 0.2;
    if (A.includes('warded') && T.warded > 25) { T.warded = 0; b.shield = Math.round(b.maxHp * 0.03); this.announce(this.t('affix.warded'), '#9cf'); this.fx('arcane/mana-burst', b.x, b.y - 10); }
    if (A.includes('summoner') && T.summoner > 18) { T.summoner = 0; const D = getGameData(), pool = (this.mapDef.monsters || []).map(id => D.MONSTER_BY_ID[id]).filter(Boolean); if (pool.length) for (let i = 0; i < 2; i++) { const a = this.rnd() * 6.28; const m = this.spawnMonster(pool[(this.rnd() * pool.length) | 0], b.x + Math.cos(a) * 46, b.y + Math.sin(a) * 46, { noMutation: true }); if (m) { m.aggro = true; m.summoned = true; } } this.fx('spawn/spawn-portal', b.x, b.y); }
    if (A.includes('scorching') && T.scorching > 5.5) { T.scorching = 0; this.addMark(p.x, p.y, 22, 1.3, 0.12, '#ff6a2a'); }
  };

  // ------------------------------------------------------------------------------------------------------------------
  // Boss contribution tracking (E21) + results
  // ------------------------------------------------------------------------------------------------------------------
  P.updateBossFight = function (dt) {
    const b = this.boss, p = this.player; if (!b || b.dead || this.mapDef.kind === 'city') { this.bt = null; return; }
    if (!this.bt) { if (b.aggro && !(b.spawnT > 0) && Math.hypot(b.x - p.x, b.y - p.y) < 360) this.bt = { tr: BR.createTracker({ bossId: b.id, maxHp: b.maxHp, par: BR.parTime(b.def), phases: (b.def.phases || []).length, parts: (b.parts || []).length }), hp: b.hp, php: p.hp, pb: 0 }; return; }
    const bt = this.bt, tr = bt.tr; tr.t += dt;
    const dh = bt.hp - b.hp; if (dh > 0) { const mine = b.lastHitBy === p || !b.lastHitBy; BR.addDamage(tr, mine ? 'player' : 'ally', dh, mine ? this.char.name : this.t('boss.allies')); } bt.hp = b.hp;
    const dp = bt.php - p.hp; if (dp > 0.5) { BR.addTaken(tr, dp); this.emit('fightHurt', dp); } bt.php = p.hp;
    let pb = 0; for (const q of b.parts || []) if (q.broken) pb++; while (bt.pb < pb) { bt.pb++; BR.addPart(tr, 'player', this.char.name); }
  };
  const origPerfect = P.perfectDodge;
  P.perfectDodge = function (src) { const used = this.player.perfectUsed; origPerfect.call(this, src); if (!used && this.bt) BR.addPerfect(this.bt.tr, 'player', this.char.name); };
  P.finishBossFight = function (m) {
    const p = this.player, f = flagsOf(this); let bt = this.bt; this.bt = null;
    if (!bt) { const tr = BR.createTracker({ bossId: m.id, maxHp: m.maxHp, par: BR.parTime(m.def), phases: (m.def.phases || []).length }); tr.t = 1; BR.addDamage(tr, 'player', m.maxHp, this.char.name); bt = { tr }; }
    const res = BR.finalize(bt.tr, { time: bt.tr.t, playerId: 'player', playerMaxHp: p.maxHp }); res.bossName = m.def.name; res.lvl = m.lvl; res.map = this.mapDef.id; res.arena = !!this.arena;
    const book = f.bossRecords || (f.bossRecords = {}); const killsBefore = book[m.id]?.kills || 0;
    res.imp = BR.recordResult(book, res, this.ladderDay()); res.first = res.imp.first; res.killsBefore = killsBefore;
    for (const x of res.participants) { if (x.id === 'player') x.name = this.char.name; }
    if (this.arena) { this.arenaBossKilled?.(res, m); return res; }
    // field/dungeon boss: first-kill bonus (replays pay the normal drops only)
    if (res.first) { res.firstGold = m.lvl * 90; /* gold + extra rolls are paid by Game.onBossKilled (E24); WP3 adds tokens */ this.giveTokens(3); res.firstTokens = 3; }
    this.emit('bossResult', res); this.later(1.9, () => { if (this.state === 'play' && !this.player.dead && !this.arena) this.ui.show('bossResult', res); });
    return res;
  };
  P.giveTokens = function (n) { const m = this.wpMeta?.(); if (!m || !m.wallet) return 0; m.wallet.arena = Math.min(999999, (m.wallet.arena | 0) + n); return n; };
  const origBossKilled = P.onBossKilled;
  P.onBossKilled = function (m) {
    origBossKilled.call(this, m); this.finishBossFight(m);
    const run = this.run; if (run && !run.ended && this.mapDef.kind === 'dungeon' && m === this.boss) this.runComplete(m);
  };
  P.runComplete = function (m) {
    const run = this.run, dg = this.dg, f = flagsOf(this), D = DG.DIFF_BY_ID[run.diff]; run.cleared = true; run.clears = (run.clears || 0) + 1;
    const lvl = this.mapDef.lvl?.[1] || m.lvl, gold = Math.round(lvl * 55 * run.mul.reward * (run.endless ? 1 : 1)); this.char.gold += gold;
    const nChest = 1 + (run.diff === 'hard' ? 1 : run.diff === 'nightmare' ? 2 : run.diff === 'mythic' ? 3 : 0) + (run.mode === 'challenge' ? 2 : 0) + (run.mode === 'elite' ? 1 : 0);
    for (let i = 0; i < nChest; i++) this.addChest(m.x + (i - (nChest - 1) / 2) * 22, m.y + 26, lvl + (run.diff === 'mythic' ? 4 : run.diff === 'nightmare' ? 2 : 0));
    const key = run.mapId + ':' + run.mode + ':' + run.diff, bk = f.dgBest || (f.dgBest = {}); const best = bk[key]; const time = Math.round(run.t * 10) / 10; const newBest = !best || time < best; if (newBest) bk[key] = time; f.dgClears = (f.dgClears || 0) + 1;
    const out = { mapId: run.mapId, mode: run.mode, diff: run.diff, mods: run.mods, time, gold, chests: nChest, newBest, best: bk[key], floor: run.floor, endless: run.endless, rewardMul: run.mul.reward, deaths: run.deaths || 0, color: D?.color, secret: dg?.hiddenPaid || false };
    this.emit('dungeonResult', out);
    if (run.endless) { const b = f.endlessBest || (f.endlessBest = {}); b[run.mapId] = Math.max(b[run.mapId] || 0, run.floor); this.announce(this.t('endless.floorClear', { n: run.floor }), '#ffd84a', this.t('endless.stairs')); if (dg) { const r = this.map.dungeon.rooms.find(q => q.id === this.map.dungeon.boss); const pr = { kind: 'dg-stairs', x: (r.x + r.w / 2 + 0.5) * TS, y: (r.y + r.h / 2 + 3) * TS, interactive: true, seed: 1, dg: 'stairs' }; this.map.props.push(pr); dg.stairs = pr; } }
    else { run.ended = true; this.recalc(); this.later(2.4, () => { if (!this.player.dead && this.mapDef.kind === 'dungeon') this.ui.show('dungeonResult', out); }); }
  };
  P.dgNextFloor = function () {
    const run = this.run; if (!run || !run.endless || this.travelling) return; const f = run.floor + 1; this.travelling = true; this.fx('transitions/iris', this.player.x, this.player.y, {}); this.fadeT = 0.4;
    this.later(0.25, () => { this.nextFloorInput = { ...run.input, floor: f }; this.loadMap(run.mapId, null); this.travelling = false; this.announce(this.t('endless.floor', { n: f }), '#ffd84a'); this.emit('autosave'); });
  };

  // ------------------------------------------------------------------------------------------------------------------
  // Original dungeon: boss door + key altar, traps, puzzles; WP3: boss chain, hidden chamber, checkpoints
  // ------------------------------------------------------------------------------------------------------------------
  P.setupDungeon = function (def) {
    this.dg = null; this.setupHazards(def); const m = this.map, d = m.dungeon; if (!d || def.kind !== 'dungeon') return;
    const R = this.rnd, rooms = Object.fromEntries(d.rooms.map(r => [r.id, r]));
    const dg = { doors: [], traps: [], runes: [], puzzles: [], hasKey: false, keyProp: null, msgT: 0, chain: [], seal: null, hiddenBoss: null, checkpoints: [], stairs: null };
    const mid = r => ({ x: (r.x + r.w / 2) | 0, y: (r.y + r.h / 2) | 0 });
    // find the first tile on the straight corridor from room a to room b that lies inside b (door position)
    const doorInto = (from, to) => {
      const a = mid(from), b = mid(to); const inside = (x, y) => x >= to.x && x < to.x + to.w && y >= to.y && y < to.y + to.h;
      let x = a.x, y = a.y, px = x, py = y; const walk = [];
      while (x !== b.x) { px = x; py = y; x += Math.sign(b.x - x); walk.push([x, y, true, px, py]); }
      while (y !== b.y) { px = x; py = y; y += Math.sign(b.y - y); walk.push([x, y, false, px, py]); }
      for (const [wx, wy, hz, ox, oy] of walk) if (inside(wx, wy)) { const tiles = hz ? [[ox, oy - 1], [ox, oy]] : [[ox - 1, oy], [ox, oy]]; return { tiles, x: (ox + 0.5) * TS, y: (oy + 0.5) * TS, horiz: hz }; }
      return null;
    };
    // boss door on the locked edge
    for (const e of d.edges) {
      if (!e.locked) continue; const ra = rooms[e.a], rb = rooms[e.b]; const boss = rooms[d.boss];
      const from = ra === boss ? rb : ra; const dd = doorInto(from, boss);
      if (dd) { dg.doors.push({ ...dd, open: false, key: e.key, boss: true }); for (const [tx, ty] of dd.tiles) m.solid[ty * m.w + tx] = 1; }
    }
    // key altar
    const kr = rooms[d.keyRoom]; if (kr && dg.doors.length) { const c = mid(kr); const pr = { kind: 'dg-key', x: (c.x + 0.5) * TS, y: (c.y + 1) * TS, interactive: true, seed: 1, hidden: false, dg: 'key' }; m.props.push(pr); dg.keyProp = pr; }
    // traps in trap rooms
    for (const r of d.rooms) if (r.type === 'trap') {
      const n = 5 + (R() * 3 | 0);
      for (let i = 0; i < n; i++) { const tx = r.x + 1 + (R() * (r.w - 2) | 0), ty = r.y + 1 + (R() * (r.h - 2) | 0); dg.traps.push({ x: (tx + 0.5) * TS, y: (ty + 0.5) * TS, off: R() * 3.2, room: r.id }); }
    }
    // rune puzzles
    for (const r of d.rooms) if (r.type === 'puzzle') {
      const c = mid(r), order = [0, 1, 2].sort(() => R() - 0.5), colors = ['#ff6a4a', '#6ad4ff', '#a6ff6a'];
      const pz = { room: r, order, progress: 0, solved: false, show: -1, showT: 0, cycleT: 1.2, wrongT: 0, runes: [] };
      for (let i = 0; i < 3; i++) { const pr = { kind: 'dg-rune', x: (c.x - 3 + i * 3 + 0.5) * TS, y: (c.y + 1) * TS, interactive: true, seed: 1, dg: 'rune', idx: i, pz, color: colors[i] }; m.props.push(pr); pz.runes.push(pr); }
      dg.puzzles.push(pz);
    }
    // checkpoints: a glowing rune plate in every checkpoint room
    for (const r of d.rooms) if (r.type === 'checkpoint') { const c = mid(r); dg.checkpoints.push({ x: (c.x + 0.5) * TS, y: (c.y + 0.5) * TS, room: r, reached: false }); }
    // mini boss chain: one mini boss per 'miniboss' room; the boss door stays shut until all are dead
    const D = getGameData(), lvlHi = def.lvl?.[1] || 10, minis = (D.MONSTERS || []).filter(x => x.rank === 'miniboss');
    const pickMini = k => { const near = minis.slice().sort((a, b) => (a.biome === def.biome ? 0 : 1000) + Math.abs(a.lvl - lvlHi) - ((b.biome === def.biome ? 0 : 1000) + Math.abs(b.lvl - lvlHi))); return near[k % Math.max(1, Math.min(near.length, 3))] || near[0]; };
    (d.chain || []).forEach((id, i) => { const r = rooms[id]; const md = pickMini(i); if (!r || !md) return; const c = mid(r); const mo = this.spawnMonster(md, (c.x + 0.5) * TS, (c.y + 0.5) * TS, { rank: 'miniboss', noMutation: true, lvl: Math.min(lvlHi, Math.max(md.lvl, lvlHi - 1 - i)) }); if (mo) { mo.chain = true; mo.chainIdx = i; dg.chain.push(mo); } });
    // hidden boss chamber (the secret room): sealed wall, opened by the rune puzzle (or the key if there is no puzzle); guarded by a hidden guardian
    if (d.hidden && rooms[d.hidden]) {
      const sr = rooms[d.hidden], se = d.edges.find(e => e.secret && (e.a === sr.id || e.b === sr.id)); const from = rooms[se.a === sr.id ? se.b : se.a]; const dd = doorInto(from, sr);
      if (dd) { dg.seal = { ...dd, open: false, by: dg.puzzles.length ? 'puzzle' : 'key', room: sr }; for (const [tx, ty] of dd.tiles) m.solid[ty * m.w + tx] = 1; }
      const md = pickMini(2) || minis[0]; const c = mid(sr);
      if (md) { const gb = this.spawnMonster(md, (c.x + 0.5) * TS, (c.y - 0.5) * TS, { rank: 'miniboss', noMutation: true, lvl: lvlHi + 2 }); if (gb) { gb.hiddenBoss = true; gb.hp = gb.maxHp = Math.round(gb.maxHp * 2.2); gb.stats.atk = Math.round(gb.stats.atk * 1.3); const nm = gb.def.name || md.name || { en: 'Guardian', th: 'ผู้พิทักษ์' }; gb.def = cloneDef(gb.def, { name: { en: 'Hidden Guardian: ' + (nm.en || ''), th: 'ผู้พิทักษ์ลับ: ' + (nm.th || nm.en || '') }, exp: (gb.def.exp || gb.lvl * 6) * 2 }); dg.hiddenBoss = gb; } }
    }
    this.dg = dg;
  };

  P.updateDungeon = function (dt) {
    const p = this.player; if (!p) return;
    if (p.dead) { if (this.bt && !this.bt.dead) { this.bt.dead = true; this.bt.tr.deaths++; BR.addTaken(this.bt.tr, 1); this.emit('fightDeath'); } return; }
    if (this.bt?.dead) this.bt.dead = false;
    this.updateHazards(dt); this.updateRun(dt); this.updateMarks(dt); this.updateMonsterMods(dt); this.updateBossFight(dt);
    const dg = this.dg; if (!dg) return; const m = this.map; dg.msgT -= dt;
    // checkpoints
    for (const cp of dg.checkpoints) { const r = cp.room; if (p.x > r.x * TS && p.x < (r.x + r.w) * TS && p.y > r.y * TS && p.y < (r.y + r.h) * TS && this.run) { if (!cp.reached) { cp.reached = true; this.fx('holy/heal', cp.x, cp.y); this.announce(this.t('cp.reached'), '#9ff'); this.healPlayer?.(p.maxHp * 0.25); } this.run.checkpoint = { x: cp.x, y: cp.y + 14 }; } }
    // boss chain + hidden chamber payout
    const chainDone = dg.chain.every(c => c.dead);
    if (dg.chain.length && chainDone && !dg.chainAnn) { dg.chainAnn = true; this.announce(this.t('dg.chainDone'), '#ffd84a'); }
    const hb = dg.hiddenBoss; if (hb && hb.dead && !dg.hiddenPaid) { dg.hiddenPaid = true; const n = 2 + (this.run && this.run.diff !== 'normal' ? 1 : 0); for (let i = 0; i < n; i++) this.addChest(hb.x + (i - (n - 1) / 2) * 20, hb.y + 24, (this.mapDef.lvl?.[1] || 5) + 3); this.char.gold += Math.round(hb.lvl * 150); this.announce(this.t('dg.secretDone'), '#ffd84a', this.t('dg.secretRewards')); flagsOf(this).hiddenBossKills = (flagsOf(this).hiddenBossKills || 0) + 1; }
    // seal
    const sl = dg.seal; if (sl && !sl.open) { const open = sl.by === 'puzzle' ? dg.puzzles.some(pz => pz.solved) : dg.hasKey; if (open) { sl.open = true; for (const [tx, ty] of sl.tiles) m.solid[ty * m.w + tx] = 0; this.fx('transitions/iris', sl.x, sl.y, {}); this.shake(0.5, 5); this.announce(this.t('dg.sealOpen'), '#c8a0ff'); }
      else if (Math.hypot(sl.x - p.x, sl.y - p.y) < 26 && dg.msgT <= 0) { dg.msgT = 3.5; this.ui?.toast(this.t(sl.by === 'puzzle' ? 'dg.sealPuzzle' : 'dg.sealKey'), ''); } }
    // door
    for (const dr of dg.doors) if (!dr.open && Math.hypot(dr.x - p.x, dr.y - p.y) < 22) {
      if (dg.hasKey && chainDone) { dr.open = true; for (const [tx, ty] of dr.tiles) m.solid[ty * m.w + tx] = 0; this.fx('transitions/iris', dr.x, dr.y, {}); this.shake(0.4, 4); this.announce(this.t('dg.doorOpen') || 'The boss door opens', '#ffd84a'); }
      else if (dg.msgT <= 0) { dg.msgT = 3; this.ui?.toast(!dg.hasKey ? this.t('dg.locked') : this.t('dg.chainLocked', { n: dg.chain.filter(c => !c.dead).length }), 'bad'); }
    }
    // traps: 3.2s cycle: idle -> warning (last 1s) -> active 0.35s
    for (const tr of dg.traps) { const ph = (this.time + tr.off) % 3.2; tr.state = ph > 2.85 ? 'active' : ph > 1.85 ? 'warn' : 'idle'; if (tr.state === 'active' && !tr.hit && Math.hypot(tr.x - p.x, tr.y - p.y) < 9 && !(p.iframes > 0)) { tr.hit = true; const amt = Math.max(1, Math.round(p.maxHp * 0.12)); p.hp -= amt; p.hitT = 0.18; this.floatText(p.x, p.y - 20, String(amt), '#ff5a5a', 1.2); this.shake(0.2, 3); this.fx('impacts/blunt-hit', p.x, p.y - 6); this.flashHurt = 0.25; } if (tr.state !== 'active') tr.hit = false; }
    // puzzles
    for (const pz of dg.puzzles) {
      if (pz.solved) continue; const r = pz.room; const inRoom = p.x > r.x * TS && p.x < (r.x + r.w) * TS && p.y > r.y * TS && p.y < (r.y + r.h) * TS; pz.wrongT -= dt;
      if (!inRoom) { pz.show = -1; continue; }
      pz.showT -= dt; if (pz.show >= 0 && pz.showT <= 0) { pz.show++; pz.showT = 0.7; if (pz.show > 2) { pz.show = -1; pz.cycleT = 4; } }
      else if (pz.show < 0) { pz.cycleT -= dt; if (pz.cycleT <= 0 && pz.progress === 0) { pz.show = 0; pz.showT = 0.7; } }
    }
  };

  P.dgInteract = function (n) {
    const pr = n.prop; const dg = this.dg; if (!dg || !pr) return false;
    if (pr.dg === 'stairs') { this.dgNextFloor(); return true; }
    if (pr.dg === 'key') { if (dg.hasKey) return true; dg.hasKey = true; pr.interactive = false; this.fx('pickups/chest-open', pr.x, pr.y - 6); this.announce(this.t('dg.keyGot') || 'Boss key obtained', '#ffd84a'); return true; }
    if (pr.dg === 'rune') { const pz = pr.pz; if (pz.solved) return true; pz.show = -1; this.fx('lightning/zap-hit', pr.x, pr.y - 10);
      if (pz.order[pz.progress] === pr.idx) { pz.progress++; if (pz.progress >= 3) { pz.solved = true; pz.runes.forEach(r => r.interactive = false); const c = pz.runes[1]; this.addChest(c.x, c.y + 20, this.mapDef.lvl?.[1] || 5); this.announce(this.t('dg.puzzleDone') || 'Puzzle solved', '#9ff'); this.fx('holy/heal', c.x, c.y); } }
      else { pz.progress = 0; pz.wrongT = 0.6; pz.cycleT = 1; const amt = Math.round(this.player.maxHp * 0.08); this.player.hp -= amt; this.floatText(this.player.x, this.player.y - 20, String(amt), '#ff5a5a', 1.2); this.fx('shadow/dark-explosion', pr.x, pr.y - 8); this.ui?.toast(this.t('dg.puzzleFail') || 'Wrong order!', 'bad'); }
      return true; }
    return false;
  };

  // ------------------------------------------------------------------------------------------------------------------
  // Drawing: hazards, ground marks, dungeon props, rule overlays
  // ------------------------------------------------------------------------------------------------------------------
  P.drawHazards = function (ctx, cx, cy) {
    const zs = this.hz; if (!zs || !zs.length) return; const t = this.time;
    for (const z of zs) {
      const x = Math.round(z.x - cx), y = Math.round(z.y - cy), r = z.r; if (x < -r - 8 || y < -r - 8 || x > this.W + r + 8 || y > this.H + r + 8) continue; const hd = HAZARDS[z.kind], col = hd.color;
      ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.78);
      if (z.mode === 'zone') {
        const pulse = 0.55 + 0.15 * Math.sin(t * 2 + z.phase); ctx.globalAlpha = 0.34 * pulse + 0.1; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill();
        ctx.globalAlpha = 0.7; ctx.strokeStyle = col; ctx.lineWidth = 1; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.stroke(); ctx.setLineDash([]);
        ctx.globalAlpha = 0.85; ctx.fillStyle = col;
        for (let i = 0; i < 9; i++) { const a = z.phase * 9 + i * 0.7, rr = (i % 3 + 1) * r / 4.2; const px = Math.cos(a) * rr, py = Math.sin(a) * rr; const b = (Math.sin(t * 1.6 + i * 1.9) + 1) * 0.5;
          if (z.kind === 'thorn-brambles') { ctx.fillStyle = '#2a4a18'; ctx.fillRect(px - 1, py - 6 * (0.5 + b * 0.3), 2, 6); ctx.fillStyle = '#7ab04a'; ctx.fillRect(px - 2, py - 7, 1, 2); ctx.fillRect(px + 1, py - 4, 1, 2); }
          else if (z.kind === 'quicksand') { ctx.globalAlpha = 0.5; ctx.strokeStyle = '#6a4a20'; ctx.beginPath(); ctx.arc(0, 0, (b * 0.5 + 0.3) * r, i, i + 1.2); ctx.stroke(); ctx.globalAlpha = 0.85; }
          else if (z.kind === 'frostbite') { ctx.fillStyle = '#e8f8ff'; ctx.fillRect(px, py - b * 4, 1, 3); ctx.fillRect(px - 1, py - b * 4 + 1, 3, 1); }
          else if (z.kind === 'poison-pools') { ctx.fillStyle = '#b6ff8a'; ctx.globalAlpha = 0.6; ctx.fillRect(px, py - b * 6, 2, 2); ctx.globalAlpha = 0.85; }
          else if (z.kind === 'curse-circles') { ctx.fillStyle = '#d6a0ff'; ctx.fillRect(Math.cos(a + t * 0.6) * r * 0.85 - 1, Math.sin(a + t * 0.6) * r * 0.85 - 1, 3, 3); } }
        if (z.kind === 'curse-circles') { ctx.globalAlpha = 0.8; ctx.strokeStyle = '#d6a0ff'; ctx.beginPath(); ctx.arc(0, 0, r * 0.55, t, t + 4.2); ctx.stroke(); ctx.beginPath(); for (let k = 0; k < 5; k++) { const a = t * 0.4 + k * 1.2566; ctx.lineTo(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55); } ctx.closePath(); ctx.stroke(); }
      } else {
        // burst hazards: faint vent when idle, growing filled ring while warning, white flash on burst
        ctx.globalAlpha = 0.28; ctx.strokeStyle = col; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(0, 0, r * 0.8, 0, 7); ctx.stroke(); ctx.fillStyle = '#120c10'; ctx.globalAlpha = 0.55; ctx.beginPath(); ctx.arc(0, 0, 4, 0, 7); ctx.fill();
        if (z.state === 'warn') { const w = z.wp, blink = 0.45 + 0.4 * Math.abs(Math.sin(t * (8 + w * 14))); ctx.globalAlpha = 0.22 + 0.2 * w; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(0, 0, r * w, 0, 7); ctx.fill(); ctx.globalAlpha = blink; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.stroke(); ctx.strokeStyle = col; ctx.beginPath(); ctx.arc(0, 0, r - 2, 0, 7); ctx.stroke();
          ctx.fillStyle = '#fff'; ctx.globalAlpha = blink; ctx.fillRect(-1, -4, 2, 5); ctx.fillRect(-1, 3, 2, 2); }
        else if (z.state === 'burst') { ctx.globalAlpha = 0.85; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill(); ctx.globalAlpha = 0.7; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(0, 0, r * 1.15, 0, 7); ctx.fill(); }
      }
      ctx.restore();
    }
  };
  P.drawMarks = function (ctx, cx, cy) {
    for (const k of this.gm || []) { const x = Math.round(k.x - cx), y = Math.round(k.y - cy), w = k.t / k.dur; if (x < -50 || y < -50 || x > this.W + 50 || y > this.H + 50) continue; ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.78);
      ctx.globalAlpha = 0.2 + 0.25 * w; ctx.fillStyle = k.color; ctx.beginPath(); ctx.arc(0, 0, k.r * w, 0, 7); ctx.fill(); ctx.globalAlpha = 0.5 + 0.4 * Math.abs(Math.sin(this.time * 14)); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, k.r, 0, 7); ctx.stroke(); ctx.restore(); }
  };
  P.drawDungeon = function (ctx, cx, cy) {
    this.drawHazards(ctx, cx, cy); this.drawMarks(ctx, cx, cy); this.drawArenaWorld?.(ctx, cx, cy);
    const dg = this.dg; if (!dg) return; const t = this.time;
    for (const cp of dg.checkpoints) { const x = Math.round(cp.x - cx), y = Math.round(cp.y - cy); if (x < -20 || y < -20 || x > this.W + 20 || y > this.H + 20) continue; ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.7);
      ctx.fillStyle = cp.reached ? 'rgba(120,255,230,.35)' : 'rgba(120,160,200,.2)'; ctx.beginPath(); ctx.arc(0, 0, 11, 0, 7); ctx.fill(); ctx.strokeStyle = cp.reached ? '#9ff' : '#789'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(0, 0, 11, 0, 7); ctx.stroke(); ctx.beginPath(); for (let k = 0; k < 6; k++) { const a = t * 0.5 + k * 1.047; ctx.lineTo(Math.cos(a) * 7, Math.sin(a) * 7); } ctx.closePath(); ctx.stroke(); ctx.restore(); }
    for (const tr of dg.traps) { const x = Math.round(tr.x - cx), y = Math.round(tr.y - cy); if (x < -12 || y < -12 || x > this.W + 12 || y > this.H + 12) continue;
      ctx.fillStyle = '#17121c'; ctx.fillRect(x - 7, y - 7, 14, 14); ctx.fillStyle = '#322a3a'; ctx.fillRect(x - 6, y - 6, 12, 12);
      ctx.fillStyle = '#0a070d'; for (const [dx, dy] of [[-3, -3], [3, -3], [-3, 3], [3, 3], [0, 0]]) ctx.fillRect(x + dx - 1, y + dy - 1, 2, 2);
      if (tr.state === 'warn') { const a = 0.25 + 0.35 * Math.abs(Math.sin(t * 14)); ctx.fillStyle = `rgba(255,60,40,${a})`; ctx.fillRect(x - 7, y - 7, 14, 14); }
      if (tr.state === 'active') { ctx.fillStyle = '#d8d8e8'; for (const [dx, dy] of [[-3, -3], [3, -3], [-3, 3], [3, 3], [0, 0]]) { ctx.fillRect(x + dx, y + dy - 6, 1, 6); ctx.fillRect(x + dx - 1, y + dy - 3, 3, 3); } } }
    const drawDoor = (dr, locked, col) => { const x = Math.round(dr.x - cx), y = Math.round(dr.y - cy); if (x < -30 || y < -30 || x > this.W + 30 || y > this.H + 30) return;
      const w = dr.horiz ? 12 : 32, h = dr.horiz ? 32 : 12; ctx.fillStyle = locked ? '#1c1520' : '#241a2c'; ctx.fillRect(x - w / 2, y - h / 2, w, h); ctx.fillStyle = locked ? '#4a3a56' : '#5a4470';
      if (dr.horiz) for (let i = -14; i <= 12; i += 5) ctx.fillRect(x - 5, y + i, 10, 2); else for (let i = -14; i <= 12; i += 5) ctx.fillRect(x + i, y - 5, 2, 10);
      ctx.fillStyle = col; ctx.fillRect(x - 3, y - 3, 6, 6); ctx.fillStyle = '#8a1a1a'; ctx.fillRect(x - 1, y - 1, 2, 2); };
    for (const dr of dg.doors) { if (dr.open) continue; drawDoor(dr, true, dg.chain.some(c => !c.dead) && dg.hasKey ? '#ff7a4a' : '#ffd84a'); }
    if (dg.seal && !dg.seal.open) { const s = dg.seal, x = Math.round(s.x - cx), y = Math.round(s.y - cy); if (x > -30 && y > -30 && x < this.W + 30 && y < this.H + 30) { const w = s.horiz ? 12 : 32, h = s.horiz ? 32 : 12; ctx.fillStyle = '#2a2230'; ctx.fillRect(x - w / 2, y - h / 2, w, h); ctx.fillStyle = '#463a52'; for (let i = -14; i <= 12; i += 6) ctx.fillRect(s.horiz ? x - 5 : x + i, s.horiz ? y + i : y - 5, s.horiz ? 10 : 2, s.horiz ? 2 : 10); ctx.globalAlpha = 0.5 + 0.4 * Math.sin(t * 3); ctx.fillStyle = '#c8a0ff'; ctx.fillRect(x - 2, y - 2, 4, 4); ctx.globalAlpha = 1; } }
    for (const pr of this.map.props) { if (!pr.dg) continue; const x = Math.round(pr.x - cx), y = Math.round(pr.y - cy); if (x < -20 || y < -30 || x > this.W + 20 || y > this.H + 20) continue;
      if (pr.dg === 'stairs') { ctx.fillStyle = '#17121c'; ctx.fillRect(x - 10, y - 4, 20, 8); for (let i = 0; i < 4; i++) { ctx.fillStyle = `rgb(${50 + i * 25},${40 + i * 20},${70 + i * 30})`; ctx.fillRect(x - 9 + i * 2, y - 3 + i * 2, 18 - i * 4, 2); } ctx.globalAlpha = 0.5 + 0.3 * Math.sin(t * 4); ctx.fillStyle = '#ffd84a'; ctx.fillRect(x - 1, y - 14, 2, 8); ctx.fillRect(x - 4, y - 10, 8, 2); ctx.globalAlpha = 1; }
      else if (pr.dg === 'key') { ctx.fillStyle = '#2a2230'; ctx.fillRect(x - 7, y - 6, 14, 6); ctx.fillStyle = '#4a3a56'; ctx.fillRect(x - 5, y - 10, 10, 4);
        if (!dg.hasKey) { const bob = Math.sin(t * 3) * 2; ctx.fillStyle = '#ffd84a'; ctx.fillRect(x - 1, y - 20 + bob, 3, 8); ctx.fillRect(x - 4, y - 24 + bob, 8, 5); ctx.fillStyle = '#07050b'; ctx.fillRect(x - 2, y - 23 + bob, 4, 2); ctx.fillRect(x, y - 14 + bob, 3, 2); ctx.fillStyle = 'rgba(255,216,74,.25)'; ctx.beginPath(); ctx.arc(x, y - 17 + bob, 11, 0, 7); ctx.fill(); } }
      else { const pz = pr.pz, lit = (pz.show >= 0 && pz.order[pz.show] === pr.idx) || pz.solved; ctx.fillStyle = '#2a2230'; ctx.fillRect(x - 6, y - 14, 12, 14); ctx.fillStyle = '#463a52'; ctx.fillRect(x - 6, y - 14, 12, 3);
        ctx.fillStyle = lit ? pr.color : '#1a1420'; ctx.fillRect(x - 3, y - 10, 6, 6); if (lit) { ctx.fillStyle = pr.color + '55'; ctx.beginPath(); ctx.arc(x, y - 7, 13, 0, 7); ctx.fill(); }
        if (pz.wrongT > 0) { ctx.fillStyle = 'rgba(255,0,0,.35)'; ctx.fillRect(x - 6, y - 14, 12, 14); }
        ctx.fillStyle = pr.color; for (let k = 0; k <= pr.idx; k++) ctx.fillRect(x - 5 + k * 4, y + 2, 2, 2); }
      if (this.nearInteract?.prop === pr) this.drawPrompt(ctx, x, y - 26); }
  };

  // screen overlay (darkness, run HUD, DPS dummy meter) drawn just before the text queue is flushed
  const origFloats = P.drawFloats;
  P.drawFloats = function (ctx, cx, cy) { origFloats.call(this, ctx, cx, cy); try { this.drawWp3Overlay(ctx); } catch (e) { this._ovErr = String(e); } };
  P.drawWp3Overlay = function (ctx) {
    const W = this.W, H = this.H, p = this.player, run = this.run, fx = run?.fx || {};
    if (fx.darkness && !run.ended) { const sx = p.x - this.cam.x - this.cam.sx, sy = p.y - this.cam.y - this.cam.sy - 6; const g = ctx.createRadialGradient(sx, sy, fx.darkness * 0.35, sx, sy, fx.darkness * 1.3); g.addColorStop(0, 'rgba(4,2,10,0)'); g.addColorStop(0.6, 'rgba(4,2,10,0.72)'); g.addColorStop(1, 'rgba(4,2,10,0.97)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
    if (run && !run.ended) this.drawRunHud(ctx);
    this.drawFightHud?.(ctx);
  };
  P.drawRunHud = function (ctx) {
    const run = this.run, W = this.W, lines = []; const D = DG.DIFF_BY_ID[run.diff];
    lines.push([this.ui.name(DG.DUNGEON_MODES[run.mode].name) + ' · ' + this.ui.name(D.name) + (run.endless ? ' · ' + this.t('endless.floor', { n: run.floor }) : ''), D.color]);
    if (run.timeLimit) lines.push([this.t('run.time') + ' ' + fmtT(Math.max(0, run.timeLeft)), run.timeLeft < 60 ? '#ff6a6a' : '#fff']);
    if (run.collapseLeft != null && run.fx.collapse) lines.push([this.t('rule.collapseIn') + ' ' + fmtT(Math.max(0, run.collapseLeft)), run.collapseLeft < 60 ? '#ff6a6a' : '#ffb06a']);
    if (run.rules.length) lines.push([run.rules.map(r => this.ui.name(DG.DUNGEON_RULES[r].name)).join(', '), '#c8a0ff']);
    if (run.mods.length) lines.push([run.mods.map(r => this.ui.name(DG.MODIFIERS[r].name)).join(', '), '#ffcf8a']);
    if (this.dg && this.dg.chain.length) lines.push([this.t('dg.chainHud', { n: this.dg.chain.filter(c => !c.dead).length }), '#ff9a6a']);
    ctx.font = '8px sans-serif'; ctx.textAlign = 'center'; let y = 14; const x = W / 2;
    const w = Math.max(...lines.map(l => ctx.measureText(l[0]).width)) + 12; ctx.fillStyle = 'rgba(10,6,16,0.6)'; ctx.fillRect(Math.round(x - w / 2), 4, Math.round(w), lines.length * 10 + 4);
    for (const [txt, col] of lines) { ctx.fillStyle = col; ctx.fillText(txt, x, y); y += 10; } ctx.textAlign = 'left';
  };
  const fmtT = s => { s = Math.round(s); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  P.fmtTime = fmtT;
}
