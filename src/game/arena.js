// Arena: Duel / Tournament (vs AI adventurers, Elo-style rating) and Survival waves. Runs on the colosseum map.
import { dirFromAngle } from '../art/sprite-dirs.js';
import { makeMonster, makeBoss } from './monsters.js';
import * as DG from '../systems/dungeon.js';
import * as BR from '../systems/bossrank.js';
import * as BC from '../systems/bosschallenge.js';
import { applyMonsterMods, cloneDef } from './dungeonplay.js';
import { blocked, tryMove } from './worldgen.js';
import { getGameData } from '../systems/data.js';
import { makeInstance } from '../systems/loot.js';
import * as LD from '../systems/ladder.js';
import { damage as calcDamage } from '../systems/stats.js';
import { hitMonster } from './combat.js';
import { updateMonster } from './monsters.js';
import * as RW from '../systems/rewards.js';
import { BOSS_TIERS } from '../data/monsters.js';

const ARENA_MAP = 'colosseum_of_sins';
const CLS_COL = { swordsman: '#c0c8d8', archer: '#7fd05a', mage: '#7fa8ff', assassin: '#b070ff', paladin: '#ffe08a', necromancer: '#8affb0' };
// class -> monster AI archetype: archers shoot projectiles, mages/necromancers drop telegraphed zones, assassins dash, paladins hit slow and hard
const AI_BY_CLS = { swordsman: 'melee', paladin: 'tank', assassin: 'charger', archer: 'ranged', mage: 'caster', necromancer: 'caster' };
const hx = n => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
function ramp(col) { const r = parseInt(col.slice(1, 3), 16), g = parseInt(col.slice(3, 5), 16), b = parseInt(col.slice(5, 7), 16); return [0.18, 0.4, 0.65, 0.88, 1.1].map(k => '#' + hx(r * k) + hx(g * k) + hx(b * k)); }
const tryMoveSafe = (g, e, dx, dy) => tryMove(g.map, e, dx, dy, e.r);
const NAMES = ['Kael', 'Moira', 'Dreth', 'Sylra', 'Voss', 'Ilya', 'Brannock', 'Nyx', 'Torvald', 'Ember', 'Hask', 'Lyra'];
const NAMES_TH = ['เคล', 'มอยรา', 'เดรธ', 'ซิลรา', 'วอสส์', 'อิลยา', 'แบรนน็อก', 'นิกซ์', 'ทอร์วัลด์', 'เอมเบอร์', 'แฮสก์', 'ไลรา'];

export function installArena(Game) {
  const P = Game.prototype;
  P.arenaRating = function () { const f = this.char.flags || (this.char.flags = {}); return f.arenaRating ?? 1000; };
  const DIFFS = { easy: { m: 0.8, r: 0.6, rw: 0.7 }, normal: { m: 1, r: 1, rw: 1 }, hard: { m: 1.25, r: 1.25, rw: 1.5 } };
  P.arenaOpts = function () { const f = this.char.flags || (this.char.flags = {}); return f.arenaOpts || (f.arenaOpts = { diff: 'normal', noPotions: false, noSin: false, lowHp: false }); };
  P.startArena = function (mode, extra) {
    if (!mode) { this.ui.show('arena'); return; }
    if (mode === 'boss' && !(extra && extra.bossId)) { this.ui.show('bossChallenge'); return; }
    if (mode === 'raid') { const sim = this.sim; if (sim && !sim.raid && extra && extra.force) { const m = sim.maps.filter(x => x.boss).sort((x, y) => Math.abs(x.lvl[1] - this.player.lvl) - Math.abs(y.lvl[1] - this.player.lvl))[0]; if (m) sim.startRaid(m.id); } if (!sim || !sim.raid) { this.ui.toast(this.t('arena.raidNone')); return; } }
    this.ui.closeAll(); this.paused = false;
    this.loadMap(ARENA_MAP, null); this.monsters.length = 0; this.respawnQ = []; this.challenge = null; this.bt = null;
    const f = this.char.flags || (this.char.flags = {}); const ao = this.arenaOpts(); const rated = mode === 'duel' || mode === 'tournament' || mode === 'team';
    const rules = rated || mode === 'survival' ? { noPotions: !!ao.noPotions, noSin: !!ao.noSin, lowHp: !!ao.lowHp } : {};
    this.arena = { mode, diff: rated || mode === 'survival' ? ao.diff : 'normal', rules, extra: extra || null, round: 0, rounds: mode === 'tournament' ? 3 : (mode === 'duel' || mode === 'team') ? 1 : 999, wave: 0, over: false, gap: 2, won: 0, startRating: this.arenaRating(), foes: [], reward: 0 };
    this.player.hp = this.player.maxHp; this.player.mp = this.player.maxMp; if (rules.lowHp) this.player.hp = Math.round(this.player.maxHp * 0.5); f.arenaPlays = (f.arenaPlays || 0) + 1;
    this.announce(this.t('arena.' + mode) || mode, '#ffd84a', this.t('arena.start') || 'Fight!');
    if (mode === 'dummy') this.arenaStartDummy(); else if (mode === 'guildwar') this.arenaStartWar(); else if (mode === 'boss') this.arenaStartBoss(extra); else if (mode === 'raid') this.arenaStartRaid();
  };
  // ---- ladder helpers (rating, season clock, history, reward claims) ----
  P.ladderDay = function () { return Math.floor((this.char.playtime || 0) / 600); };
  P.ladderSeason = function () { return LD.seasonOf(this.ladderDay()); };
  P.ladderState = function () { const f = this.char.flags || (this.char.flags = {}); const day = this.ladderDay(), season = LD.seasonOf(day), dis = LD.dayInSeason(day), rating = this.arenaRating();
    const board = LD.withPlayer(LD.leaderboard(season, dis, 20), this.char.name, rating); return { rating, tier: LD.tierInfo(rating), season, day: dis, board, history: f.arenaHistory || [], rec: LD.record(f.arenaHistory), claims: LD.claimable(rating, f.ladderClaimed, season) }; };
  P.claimLadderReward = function (idx) {
    const f = this.char.flags || (this.char.flags = {}); const st = this.ladderState(), c = st.claims.find(x => x.idx === idx); if (!c || c.claimed) return false;
    const items = c.reward.items.filter(i => getGameData().ITEM_BY_ID[i.id]); const inv = this.char.inv;
    for (const it of items) { const r = inv.add(makeInstance(it.id, it.qty)); if (r && r.added === 0) { this.ui.toast(this.t('ladder.invFull'), 'bad'); return false; } }
    this.char.gold += c.reward.gold; (f.ladderClaimed || (f.ladderClaimed = {}))[c.key] = true; this.ui.toast(`${this.t('ladder.claimed')}: ◈ ${c.reward.gold}`, 'good'); return true;
  };
  P.makeDuelist = function (scale) {
    const p = this.player, R = this.rnd, cls = Object.keys(getGameData().CLASS_DEFS)[R() * 6 | 0], i = R() * NAMES.length | 0;
    scale *= (DIFFS[this.arena?.diff] || DIFFS.normal).m; const base = (p.stats.atk + p.stats.matk) * 0.42 * scale;
    const def = { id: 'duelist_' + cls, name: { en: NAMES[i] + ' the ' + cls, th: NAMES_TH[i] + ' (' + (getGameData().CLASS_DEFS[cls].name.th) + ')' }, lvl: p.lvl, hp: Math.round(p.maxHp * 1.1 * scale), atk: Math.max(10, Math.round(base)), def: Math.round(p.stats.def * 0.7 * scale + 4), spd: 62 + (scale * 8 | 0), cls, ai: AI_BY_CLS[cls] || 'melee', rank: 'champion', size: 28, look: { body: 'humanoid', palette: ramp(CLS_COL[cls]), seed: 1000 + i * 17 + (cls.length * 31) }, exp: 0, gold: 0, drops: [], element: 'physical', resist: {} };
    return def;
  };
  P.arenaSpawnRound = function () {
    const a = this.arena, p = this.player, cx = this.map.start.x, cy = this.map.start.y - 64;
    if (a.mode === 'survival') {
      a.wave++; const D = getGameData(), pool = (this.mapDef.monsters || []).map(id => D.MONSTER_BY_ID[id]).filter(Boolean); const n = 3 + a.wave;
      for (let i = 0; i < n; i++) { const d = pool[this.rnd() * pool.length | 0], ang = i / n * 6.28; const m = this.spawnMonster(d, cx + Math.cos(ang) * 90, cy + Math.sin(ang) * 40 + 60, { lvl: Math.round(p.lvl + a.wave * 1.5) }); if (m) { m.aggro = true; m.arena = true; } }
      this.announce((this.t('arena.wave') || 'Wave') + ' ' + a.wave, '#ff9a4a');
    } else if (a.mode === 'team') {
      a.round = 1; const R = this.rnd, my = this.arenaRating(), foeR = [], allyR = [my]; a.foes = [];
      for (let i = 0; i < 3; i++) { const def = this.makeDuelist(0.95 + i * 0.05), m = makeMonster(this, def, cx - 90 + i * 90, cy, { lvl: p.lvl, rank: 'champion' }); m.aggro = true; m.arena = true; m.spawnT = 1 + i * 0.2; m.teamFoe = true; this.monsters.push(m); a.foes.push(def.name); foeR.push(Math.round(1000 + p.lvl * 6 + 40 + (R() - 0.5) * 120)); }
      a.allies = [];
      for (let i = 0; i < 2; i++) { const def = this.makeDuelist(1.0), m = makeMonster(this, def, p.x + (i ? 28 : -28), p.y + 24, { lvl: p.lvl, rank: 'champion' }); m.ally = true; m.teamAlly = true; m.life = 1e9; m.spawnT = 0.6; m.hp = m.maxHp; m.atkCd = 0.5; this.minions.push(m); a.allies.push(m); allyR.push(Math.round(my + (R() - 0.5) * 100)); this.fx('spawn/summon-rise', m.x, m.y); }
      a.myTeam = allyR; a.foeTeam = foeR;
      this.announce(this.t('arena.team') || 'Team Battle', '#ff9a4a', this.t('arena.teamSub') || '3v3');
    } else {
      a.round++; const scale = a.mode === 'tournament' ? [0.9, 1.1, 1.35][a.round - 1] : 1; const def = this.makeDuelist(scale);
      const m = makeMonster(this, def, cx, cy, { lvl: p.lvl, rank: 'champion' }); m.aggro = true; m.arena = true; m.spawnT = 1; this.monsters.push(m); a.foes.push(def.name);
      this.announce(`${this.t('arena.round') || 'Round'} ${a.round}/${a.rounds}`, '#ff9a4a', this.ui.name(def.name));
    }
  };
  /** tokens shown on the result screen. They are paid into the arena wallet by the `arenaEnd` event hook (game/wp4.js, rewards.arenaTokens). */
  P.arenaPayTokens = function (a, win) { a.tokens = a.mode === 'dummy' ? 0 : RW.arenaTokens(a.mode, win, a.wave || 0, 1, this.char.lvl); };
  P.arenaEnd = function (win) {
    const a = this.arena; if (!a || a.over) return; a.over = true; const f = this.char.flags; const p = this.player;
    if (a.mode !== 'survival') { let dr; if (a.mode === 'team') dr = LD.teamEloDelta([a.startRating, ...(a.myTeam || [a.startRating]).slice(1)], a.foeTeam || [1000], win, 32); else { const opp = 1000 + p.lvl * 6 + (a.mode === 'tournament' ? 80 : 0); dr = LD.eloDelta(a.startRating, opp, win, a.mode === 'tournament' ? 48 : 32); }
      const t0 = LD.tierIndex(a.startRating); const rk = (DIFFS[a.diff] || DIFFS.normal).r * (a.rules && (a.rules.noPotions || a.rules.noSin || a.rules.lowHp) ? 1.15 : 1); dr = Math.round(dr * (dr > 0 ? rk : 1)); f.arenaRating = Math.max(0, a.startRating + dr); a.ratingDelta = dr; f.arenaHistory = LD.pushHistory(f.arenaHistory, { win: !!win, mode: a.mode, delta: dr, rating: f.arenaRating, day: this.ladderDay() }); const t1 = LD.tierIndex(f.arenaRating); if (t1 > t0) this.ui.toast(`${this.t('ladder.tierUp')}: ${this.t('tier.' + LD.TIERS[t1].id)}`, 'good'); }
    else { f.arenaBestWave = Math.max(f.arenaBestWave || 0, a.wave - (win ? 0 : 1)); }
    this.arenaPayTokens(a, win);
    const cleared = a.mode === 'survival' ? Math.max(0, a.wave - 1) : a.won;
    const gold = Math.round((DIFFS[a.diff] || DIFFS.normal).rw * (win || a.mode === 'survival' ? 1 : 0.2) * p.lvl * (a.mode === 'survival' ? 35 * cleared : a.mode === 'tournament' ? 160 * a.won : 90 * a.won)); a.reward = gold; this.char.gold += gold;
    if (win) { this.fx('ui/confetti', p.x, p.y - 10); this.announce(this.t('arena.victory') || 'Victory!', '#ffd84a'); }
    if (!win && a.ratingDelta != null) this.ui.toast(`${this.t('arena.rating')}: ${f.arenaRating} (${a.ratingDelta})`, 'bad');
    this.emit('arenaEnd', { mode: a.mode, win, wave: a.wave });
    this.later(1.6, () => { if (this.arena === a) { this.ui.close('death'); this.ui.show('arenaResult', { ...a, win }); } });
  };
  // Team battle glue. Foes and allies share the monster AI (melee cone, tank, charger dash, ranged projectile, caster zone); the AI
  // is aimed at m.teamTarget and every hit goes through real damage rules: hitPlayer for the player, hitMonster for foes,
  // calcDamage (same formula, def/resist/crit) for allies.
  P.teamVictims = function (m, side) {
    if (side === 'ally') return this.monsters.filter(x => !x.dead && (x.teamFoe || x.arena) && !x.dummy && x.spawnT <= 0);
    const out = []; if (!this.player.dead) out.push(this.player); for (const al of this.arena?.allies || []) if (!al.dead) out.push(al); return out;
  };
  P.teamStrike = function (m, v, mul, o = {}) {
    if (!v || v.dead) return 0;
    if (!v.ally) { // ally -> foe
      const hp0 = v.hp; if (v.raid) this._raidAlly = (this._raidAlly || 0) + 0; hitMonster(this, v, { kind: o.kind || 'melee', params: { dmg: mul, element: o.element || 'physical', magic: !!o.magic } }, 1, { attacker: m, noCounter: true, kb: 8 }); const dealt = Math.max(0, hp0 - v.hp); if (v.raid) this._raidAlly = (this._raidAlly || 0) + dealt; return dealt;
    }
    const sk = { kind: o.kind || 'melee', params: { dmg: mul, element: o.element || 'physical', magic: !!o.magic } };
    const r = calcDamage({ lvl: m.lvl, stats: m.stats, element: o.element || m.def.element }, { lvl: v.lvl, stats: v.stats, resist: v.def?.resist || {} }, sk, { rng: this.rnd, mode: 'pve' });
    const amt = Math.max(1, Math.round(r.amount)); v.hp -= amt; v.hitT = 0.25; this.floatText(v.x, v.y - (v.h || 16) - 4, '-' + amt, r.crit ? '#ffd84a' : '#ff8a6a', 0.9); this.fx('impacts/hit-flash', v.x, v.y - 6);
    if (v.hp <= 0) { v.hp = 0; v.dead = true; v.deathT = 0; v.anim = 'death'; v.animT = 0; this.fx('spawn/soul-rise', v.x, v.y); }
    return amt;
  };
  /** projectile hook (game.js updateProjectiles): a team projectile hits the nearest enemy-side combatant it touches. returns true when consumed */
  P.teamProjectile = function (pr) {
    const src = pr.src; if (!src || !this.arena) return false; const side = pr.team;
    for (const v of this.teamVictims(src, side)) { if (v === this.player && side === 'foe') continue; if (Math.hypot(v.x - pr.x, v.y - pr.y) < (v.r || 8) + 4) { this.teamStrike(src, v, pr.dmg, { element: pr.el, kind: 'projectile', magic: pr.el !== 'physical' }); return true; } }
    return false;
  };
  P.updateTeam = function (dt) {
    const a = this.arena, p = this.player; if (!a || a.round === 0) return;
    const allies = (a.allies || []).filter(x => !x.dead), foes = this.monsters.filter(m => !m.dead && (m.teamFoe || (a.raid && m.raid)));
    for (const m of foes) { if (!m.teamFoe) continue; if (m.spawnT > 0) continue; let tgt = p.dead ? null : p, bd = p.dead ? 1e9 : Math.hypot(p.x - m.x, p.y - m.y);
      for (const al of allies) { const d = Math.hypot(al.x - m.x, al.y - m.y); if (d < bd - 12) { bd = d; tgt = al; } }
      m.teamTarget = tgt; m.aggro = true; }
    for (const al of a.allies || []) {
      if (al.dead) continue; al.animT += dt;
      if (al.spawnT > 0) { al.spawnT -= dt; continue; }
      let tgt = null, bd = 1e9; for (const f of foes) { if (f.spawnT > 0) continue; const d = Math.hypot(f.x - al.x, f.y - al.y); if (d < bd) { bd = d; tgt = f; } }
      if (tgt) { al.teamTarget = tgt; al.aggro = true; al.animT -= dt; updateMonster(this, al, dt); }
      else { al.teamTarget = null; const d = Math.hypot(p.x - al.x, p.y - al.y); if (d > 34) { const ang = Math.atan2(p.y - al.y, p.x - al.x); tryMoveSafe(this, al, Math.cos(ang) * 62 * dt, Math.sin(ang) * 62 * dt); al.anim = 'walk'; al.flip = false; al.dir = dirFromAngle(ang); } else al.anim = 'idle'; }
      if (al.hp < al.maxHp) al.hp = Math.min(al.maxHp, al.hp + al.maxHp * 0.004 * dt);
    }
  };
  // ---- World boss raid arena: the awakened boss in a dedicated arena, top AI adventurers fight beside you (team AI), the sim keeps the rest of the raiders' damage share ----
  P.arenaStartRaid = function () {
    const a = this.arena, sim = this.sim, r = sim.raid, D = getGameData(), bd = D.BOSS_BY_ID[r.boss]; a.rounds = 1; a.raid = true; a.raidId = r.boss; a.t = 0; a.swipeT = 4; a.allies = []; a.round = 1;
    const cx = this.map.start.x, cy = this.map.start.y - 70; const m = makeBoss(this, bd, cx, cy); m.arena = true; m.aggro = true; m.raid = true; const k = 1.25; m.maxHp = Math.round(m.maxHp * k); m.hp = m.maxHp; m.stats.atk *= 1.1; m.stats.hp = m.maxHp;
    this.monsters.push(m); this.boss = m; this.bossDef = bd; this.raidBoss = m; this._raidPrev = 1; this._raidAlly = 0; a.boss = m;
    const top = sim.raidTop(3); const adv = top.map(t => sim.adventurers.find(x => x.id === t.id)).filter(Boolean); for (const x of sim.adventurers) { if (adv.length >= 3) break; if (!x.retired && x.alive !== false && !adv.includes(x)) adv.push(x); }
    adv.slice(0, 3).forEach((ad, i) => { const def = this.makeDuelist(1.0), cls = ad.cls && AI_BY_CLS[ad.cls] ? ad.cls : def.cls; def.cls = cls; def.ai = AI_BY_CLS[cls]; def.name = { en: ad.name, th: ad.name };
      const al = makeMonster(this, def, this.player.x + (i - 1) * 30, this.player.y + 26, { lvl: this.player.lvl, rank: 'champion' }); al.ally = true; al.teamAlly = true; al.life = 1e9; al.spawnT = 0.6; al.hp = al.maxHp; al.atkCd = 0.5; this.minions.push(al); a.allies.push(al); });
    this.announce(this.ui.name(bd.name), '#ff6a4a', this.t('ui.raidActive'));
  };
  P.updateRaidArena = function (dt) {
    const a = this.arena, sim = this.sim, b = a.boss; if (a.over) return; a.t += dt;
    if (this.player.dead) { this.raidArenaEnd(false); return; }
    if (!b || b.dead) return; if (!sim.raid) { this.raidArenaEnd(false); return; }
    this.updateTeam(dt); a.swipeT -= dt;
    if (a.swipeT <= 0) { a.swipeT = 5; const al = a.allies.filter(x => !x.dead).sort((x, y) => Math.hypot(x.x - b.x, x.y - b.y) - Math.hypot(y.x - b.x, y.y - b.y))[0]; if (al && Math.hypot(al.x - b.x, al.y - b.y) < 90) { this.fx('impacts/hit-flash', al.x, al.y); this.teamStrike(b, al, 1.3, { kind: 'melee' }); } }
  };
  P.raidArenaEnd = function (win) {
    const a = this.arena; if (!a || a.over) return; a.over = true; if (this.sim && this.sim.raid && !win) this.sim.finishRaid(false); this.arenaPayTokens(a, win); a.won = win ? 1 : 0;
    a.summary = win && this.raidResult ? `${this.t('ui.raidGrade')} ${this.raidResult.grade} · ${Math.round(this.raidResult.playerShare * 100)}%${this.raidResult.top[0] ? ' · MVP ' + this.raidResult.top[0].name : ''}` : this.t('ui.raidLost');
    if (win) { this.fx('ui/confetti', this.player.x, this.player.y - 10); this.announce(this.t('arena.victory'), '#ffd84a'); } this.emit('arenaEnd', { mode: 'raid', win });
    this.later(1.6, () => { if (this.arena === a) { this.ui.close('death'); this.ui.show('arenaResult', { ...a, win }); } });
  };
  P.updateArena = function (dt) {
    const a = this.arena; if (!a || a.over || this.mapDef.id !== ARENA_MAP) { if (a && this.mapDef.id !== ARENA_MAP) this.arena = null; return; }
    if (a.mode === 'dummy') return this.updateDummy(dt); if (a.mode === 'guildwar') return this.updateWar(dt); if (a.mode === 'boss') return this.updateBossArena(dt); if (a.mode === 'raid') return this.updateRaidArena(dt);
    if (this.player.dead) { this.arenaEnd(false); return; }
    const alive = this.monsters.filter(m => !m.dead && m.arena).length;
    if (a.mode === 'team') this.updateTeam(dt);
    if (alive === 0) {
      a.gap -= dt; if (a.gap > 0) return; a.gap = 3;
      if (a.mode === 'survival') { if (a.wave > 0) { a.won++; this.healPlayer(this.player.maxHp * 0.25); } this.arenaSpawnRound(); }
      else if (a.round === 0) this.arenaSpawnRound();
      else if (a.mode === 'team') { a.won++; this.arenaEnd(true); }
      else { a.won++; if (a.round >= a.rounds) this.arenaEnd(true); else { this.healPlayer(this.player.maxHp * 0.3); this.arenaSpawnRound(); } }
    }
  };

  // ---- custom rules: no sin skills / transformation -------------------------------------------------------------------
  const origHotbar = P.useHotbar;
  P.useHotbar = function (i, q) { const e = this.char.hotbar[i]; if (e && e.t === 'skill' && (this.arena?.rules?.noSin || this.challenge?.restrict?.includes('noSin')) && this.char.sinSkills?.[e.id]) { this.floatText(this.player.x, this.player.y - 26, this.t('arena.rule.noSin'), '#f99'); return; } return origHotbar.call(this, i, q); };
  const origTransform = P.transform;
  P.transform = function () { if (this.arena?.rules?.noSin || this.challenge?.restrict?.includes('noSin')) { this.floatText(this.player.x, this.player.y - 26, this.t('arena.rule.noSin'), '#f99'); return; } return origTransform.call(this); };

  // ---- DPS training dummy -----------------------------------------------------------------------------------------------
  P.arenaStartDummy = function () {
    const a = this.arena, c = { x: this.map.start.x, y: this.map.start.y - 90 };
    const d = { id: 'dps_dummy', name: { en: 'Training Dummy', th: 'หุ่นฝึก' }, family: 'construct', biome: 'city', lvl: this.player.lvl, hp: 1e8, atk: 0, def: 5, spd: 0, ai: 'tank', rank: 'normal', size: 26, look: { body: 'golem', palette: ['#2a1f14', '#5a4630', '#8a6f48', '#b99a68', '#e6d3a0'], seed: 9 }, exp: 0, gold: 0, drops: [] };
    const m = makeMonster(this, d, c.x, c.y, { lvl: this.player.lvl }); m.arena = true; m.dummy = true; m.spawnT = 0.2; m.def = d; this.monsters.push(m);
    Object.assign(a, { dur: 30, t: 0, dmg: 0, peak: 0, hist: [], started: false, dm: m, hp0: m.hp, rounds: 1 });
  };
  P.updateDummy = function (dt) {
    const a = this.arena, m = a.dm; if (a.over) { m.hp = m.maxHp; return; }
    const d = Math.max(0, a.hp0 - m.hp); a.hp0 = m.hp; m.hp = Math.min(m.maxHp, m.hp + 0); if (m.hp < m.maxHp * 0.5) { m.hp = m.maxHp; a.hp0 = m.hp; }
    if (d > 0 && !a.started) a.started = true;
    if (a.started) { a.t += dt; a.dmg += d; a.hist.push([a.t, d]); while (a.hist.length && a.hist[0][0] < a.t - 3) a.hist.shift(); const w = Math.min(3, a.t); a.now = a.hist.reduce((s, x) => s + x[1], 0) / Math.max(1, w); a.peak = Math.max(a.peak, a.now);
      if (a.t >= a.dur) { a.over = true; a.avg = a.dmg / a.dur; const f = this.char.flags; f.dpsBest = Math.max(f.dpsBest || 0, Math.round(a.avg)); a.summary = `${this.t('dps.avg')} ${Math.round(a.avg)} · ${this.t('dps.peak')} ${Math.round(a.peak)} · ${this.t('dps.total')} ${Math.round(a.dmg)}`; this.announce(this.t('dps.done'), '#ffd84a', a.summary); this.later(1.2, () => this.ui.show('arenaResult', { ...a, win: true, won: 0 })); } }
    if (this.player.dead) { a.over = true; }
  };

  // ---- Guild War: capture three points against an AI guild (strengths come from the guild sim) ------------------------------
  P.arenaStartWar = function () {
    const a = this.arena, gw = this.guilds, G = gw?.guilds || {}, pid = gw?.playerGuildId, mine = pid && G[pid]; const foes = Object.values(G).filter(x => x.ai); const foe = foes.length ? foes[(this.rnd() * foes.length) | 0] : { name: 'Rival Guild', level: 2, memberCount: 12 };
    const my = mine || { name: this.t('gw.you'), level: 1, memberCount: 8 }; if (!mine) this.ui.toast(this.t('gw.noGuild'));
    const myStr = my.level * 4 + my.memberCount, foeStr = foe.level * 4 + foe.memberCount; const ratio = Math.max(0.6, Math.min(1.6, foeStr / myStr));
    const cx = this.map.w * 8, cy = this.map.h * 8 - 10; const pts = [{ x: cx - 135, y: cy + 40, owner: 1 }, { x: cx, y: cy - 90, owner: 0 }, { x: cx + 135, y: cy + 40, owner: 2 }].map(q => ({ ...q, prog: q.owner === 1 ? 100 : q.owner === 2 ? -100 : 0, r: 34 }));
    Object.assign(a, { dur: 150, t: 0, points: pts, my, foe, myStr, foeStr, ratio, score: [0, 0], round: 1, foeNext: 8, allies: [], foeWave: 0, rounds: 1 });
    this.player.x = pts[0].x + 24; this.player.y = pts[0].y + 10;
    const nAl = Math.max(1, Math.min(3, Math.round(my.memberCount / 10)));
    for (let i = 0; i < nAl; i++) { const def = this.makeDuelist(0.8), m = makeMonster(this, def, this.player.x + 20 + i * 14, this.player.y + 14, { lvl: this.player.lvl, rank: 'champion' }); m.ally = true; m.teamAlly = true; m.life = 1e9; m.spawnT = 0.6; m.hp = m.maxHp; m.atkCd = 0.5; this.minions.push(m); a.allies.push(m); }
    this.warSpawn(2, pts[2]); this.warSpawn(1, pts[1]);
    this.announce(this.t('gw.title'), '#ff9a4a', `${my.name} vs ${foe.name}`);
  };
  P.warSpawn = function (n, pt) { const a = this.arena; for (let i = 0; i < n; i++) { const def = this.makeDuelist((0.7 + 0.25 * a.ratio) * (0.9 + 0.1 * a.wave | 0 || 1)), m = makeMonster(this, def, pt.x + (i - n / 2) * 18, pt.y + 20, { lvl: this.player.lvl, rank: 'champion' }); m.aggro = true; m.arena = true; m.teamFoe = true; m.spawnT = 0.8; m.home = { x: pt.x, y: pt.y }; this.monsters.push(m); } };
  P.updateWar = function (dt) {
    const a = this.arena, p = this.player; if (a.over) return; if (p.dead) { this.warEnd(false); return; }
    a.t += dt; this.updateTeam(dt); const live = this.monsters.filter(m => !m.dead && m.teamFoe);
    for (const q of a.points) {
      const pin = Math.hypot(p.x - q.x, p.y - q.y) < q.r, alin = a.allies.some(m => !m.dead && Math.hypot(m.x - q.x, m.y - q.y) < q.r), fin = live.some(m => Math.hypot(m.x - q.x, m.y - q.y) < q.r + 10);
      let v = 0; if ((pin || alin) && !fin) v = pin ? 28 : 12; else if (fin && !pin) v = -22; q.prog = Math.max(-100, Math.min(100, q.prog + v * dt)); const o = q.prog >= 100 ? 1 : q.prog <= -100 ? 2 : 0;
      if (o && o !== q.owner) { q.owner = o; this.fx(o === 1 ? 'holy/heal' : 'shadow/dark-explosion', q.x, q.y); this.announce(`${this.t('gw.point')} ${o === 1 ? this.t('gw.captured') : this.t('gw.lost')}`, o === 1 ? '#9f9' : '#f88'); }
      if (q.owner === 1) a.score[0] += dt * 1; else if (q.owner === 2) a.score[1] += dt;
    }
    a.foeNext -= dt; if (a.foeNext <= 0) { a.foeNext = 22; const fp = a.points.filter(q => q.owner !== 1); if (live.length < 6 && fp.length) this.warSpawn(2, fp[(this.rnd() * fp.length) | 0]); }
    const mine = a.points.filter(q => q.owner === 1).length;
    if (mine === 3 && live.length === 0) this.warEnd(true); else if (a.t >= a.dur) this.warEnd(mine >= 2 || (mine === 1 && a.score[0] > a.score[1]));
  };
  P.warEnd = function (win) {
    const a = this.arena; if (a.over) return; a.over = true; const p = this.player, f = this.char.flags; const gold = Math.round((win ? 1 : 0.25) * p.lvl * 160 * a.ratio); this.char.gold += gold; a.reward = gold; this.arenaPayTokens(a, win); this.emit('arenaEnd', { mode: 'guildwar', win });
    const G = this.guilds?.guilds, gp = G?.[this.guilds.playerGuildId]; if (gp) { if (win) gp.wins = (gp.wins || 0) + 1; else gp.losses = (gp.losses || 0) + 1; } f.warWins = (f.warWins || 0) + (win ? 1 : 0); this.guilds?.progress?.('war', 1);
    a.summary = `${this.t('gw.score')} ${Math.round(a.score[0])} - ${Math.round(a.score[1])}`; this.announce(this.t(win ? 'gw.win' : 'gw.lose'), win ? '#ffd84a' : '#f88', a.summary); a.won = win ? 1 : 0;
    this.later(1.6, () => { if (this.arena === a) { this.ui.close('death'); this.ui.show('arenaResult', { ...a, win }); } });
  };

  // ---- Boss arena: replay (reduced rewards, anti-farm) and challenge modes -------------------------------------------------
  P.dailyReplays = function () { const f = this.char.flags, d = this.ladderDay(); if (!f.replayDay || f.replayDay.d !== d) f.replayDay = { d, n: 0 }; return f.replayDay.n; };
  P.bossesForArena = function () { const D = getGameData(); return (D.BOSSES || []).filter(b => !b.unique || (this.char.flags.bossRecords || {})[b.id]); };
  P.startBossArena = function (bossId, kind, o = {}) { this.startArena('boss', { bossId, kind, ...o }); };
  P.arenaSpawnBoss = function (bossId, scale) {
    const a = this.arena, D = getGameData(), bd = D.BOSS_BY_ID[bossId]; if (!bd) return null; const f = this.char.flags, book = f.bossRecords || {}; const kills = book[bossId]?.kills || 0;
    const rf = a.extra.kind === 'replay' ? BR.replayFactor(kills, this.dailyReplays()) : 0; a.replayFactor = rf;
    const ch = this.challenge, mods = ch ? ch.mods : [], run = DG.buildRun({ mods }, null);
    const sc = scale || { hp: 1, atk: 1 }; const cx = this.map.start.x, cy = this.map.start.y - 70;
    const hpMul = run.mul.hp * sc.hp; const saved = this.difficultyMul; this.difficultyMul = hpMul; const m = makeBoss(this, bd, cx, cy, a.extra.tier ? { tier: a.extra.tier } : {}); this.difficultyMul = saved;
    m.lvl = Math.max(this.player.lvl, bd.lvl) > bd.lvl + 8 ? bd.lvl : bd.lvl; m.arena = true; m.aggro = true;
    const dd = cloneDef(m.def, { drops: [], rewards: null, exp: Math.round((bd.exp || 0) * rf * 0.5), gold: Math.round((bd.gold || 0) * rf * 0.5) }); m.def = dd; // loot comes from the replay/challenge reward, never raw boss drops
    applyMonsterMods(m, { atk: run.mul.atk * sc.atk, spd: run.mul.spd, reward: 1, mods }); this.monsters.push(m); this.boss = m; this.bossDef = bd; a.bossId = bossId; a.curBoss = m;
    this.announce(this.ui.name(bd.name), '#ff6a4a', `Lv ${bd.lvl}`); return m;
  };
  P.arenaStartBoss = function (ex) {
    const a = this.arena, D = getGameData(), bd = D.BOSS_BY_ID[ex.bossId], book = this.char.flags.bossRecords || (this.char.flags.bossRecords = {}); a.rounds = 1;
    if (ex.kind !== 'replay') { this.challenge = BC.createChallenge({ mode: ex.kind, bossId: ex.bossId, bosses: this.bossesForArena(), par: BR.parTime(bd), mods: ex.random ? BC.randomMods(this.ladderDay() * 31 + hashS(ex.bossId), 2) : [], restrict: ex.restrict || [] }); a.ch = this.challenge; }
    this.arenaSpawnBoss(this.challenge ? this.challenge.queue[0] : ex.bossId, this.challenge?.mode === 'endless' ? BC.endlessScale(0) : null);
    this.off1 = this.on1 || 0; if (!this._chHook) { this._chHook = true; this.on('fightHurt', () => { if (this.challenge && !this.challenge.done) BC.onPlayerHit(this.challenge); }); }
    void book;
  };
  const hashS = s => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h); };
  P.updateBossArena = function (dt) {
    const a = this.arena, ch = this.challenge; if (a.over) return;
    if (this.player.dead) { if (ch) { BC.onPlayerDeath(ch); } this.bossArenaEnd(false); return; }
    if (ch) { BC.tick(ch, dt); if (ch.done) { this.bossArenaEnd(false); return; } }
    if (a.nextT > 0) { a.nextT -= dt; if (a.nextT <= 0) { const nid = ch.mode === 'endless' ? this.endlessPick(ch.kills.length) : ch.queue[ch.idx]; const sc = ch.mode === 'endless' ? BC.endlessScale(ch.kills.length) : null; this.arenaSpawnBoss(nid, sc); if (ch.hpCarry) this.healPlayer(this.player.maxHp * 0.15); } }
  };
  P.endlessPick = function (i) { const list = this.bossesForArena().filter(b => !b.unique).sort((x, y) => x.lvl - y.lvl); const lvl = this.player.lvl; const base = Math.max(0, list.findIndex(b => b.lvl >= lvl - 10)); return list[Math.min(list.length - 1, (base + i) % list.length)].id; };
  P.arenaBossKilled = function (res, m) {
    const a0 = this.arena; if (a0 && a0.mode === 'raid' && !a0.over) { const rr = this.raidResult; a0.reward = rr ? rr.gold : 0; this.raidArenaEnd(true); return; }
    const a = this.arena; if (!a || a.mode !== 'boss' || a.over) return; const ch = this.challenge, f = this.char.flags;
    if (!ch) { // replay
      const rf = a.replayFactor || 0; const tm = BOSS_TIERS[a.extra.tier | 0]?.dropMult || 1; const gold = Math.round(m.lvl * 70 * rf * tm * (res.grade === 'S' ? 1.3 : 1)), tokens = Math.round(2 * rf * 3); this.char.gold += gold; const got = tokens > 0 ? this.giveTokens(tokens) : 0;
      if (rf > 0) f.replayDay.n++; a.summary = rf > 0 ? `◈ ${gold} · ${got} ${this.t('bc.tokens')}` : this.t('bc.anti'); a.reward = gold; a.res = res; this.arenaFinish(true); return;
    }
    const r = BC.onBossDown(ch, m.id); this.emit('bossResult', res);
    if (r.done) { this.bossArenaEnd(true); return; }
    a.nextT = 3; this.announce(this.t('bc.next'), '#ffd84a');
  };
  P.bossArenaEnd = function (win) {
    const a = this.arena; if (!a || a.over) return; const ch = this.challenge; if (!ch) { this.arenaFinish(win); return; }
    ch.done = true; const lvl = getGameData().BOSS_BY_ID[ch.queue[0]]?.lvl || this.player.lvl; const rw = BC.rewardOf(ch, lvl); this.char.gold += rw.gold; const got = rw.tokens ? this.giveTokens(rw.tokens) : 0;
    const book = this.char.flags.challengeRecords || (this.char.flags.challengeRecords = {}); const imp = BC.recordChallenge(book, ch);
    a.reward = rw.gold; a.summary = `${win ? this.t('bc.complete') : this.t('bc.failed.' + ch.failed)} · ${ch.kills.length} ${this.t('bc.kills')} · ◈ ${rw.gold} · ${got} ${this.t('bc.tokens')}${imp.newTime || imp.newKills ? ' · ' + this.t('res.newBest') : ''}`; a.won = ch.kills.length;
    this.arenaFinish(win && !ch.failed);
  };
  P.arenaFinish = function (win) { const a = this.arena; if (a.over) return; a.over = true; if (win) { this.fx('ui/confetti', this.player.x, this.player.y - 10); this.announce(this.t('arena.victory'), '#ffd84a'); } this.emit('arenaEnd', { mode: 'boss', win }); this.later(2.0, () => { if (this.arena !== a) return; this.ui.close('death'); this.ui.show('arenaResult', { ...a, win }); if (a.res) this.ui.show('bossResult', a.res); }); };

  // HUD for arena fights (DPS meter, challenge timers, guild war score)
  P.drawFightHud = function (ctx) {
    const a = this.arena, W = this.W; if (!a || a.over && a.mode !== 'dummy') return; const L = []; const ch = this.challenge;
    if (a.mode === 'dummy') { L.push([this.t('dps.title'), '#ffd84a']); L.push([`${this.t('dps.now')} ${Math.round(a.now || 0)}`, '#fff']); L.push([`${this.t('dps.avg')} ${a.t > 0 ? Math.round(a.dmg / Math.max(1, a.t)) : 0}  ${this.t('dps.peak')} ${Math.round(a.peak || 0)}`, '#9cf']); L.push([`${this.t('dps.timer')} ${Math.max(0, Math.ceil(a.dur - a.t))}s  ${this.t('dps.total')} ${Math.round(a.dmg)}`, '#ccc']); }
    else if (a.mode === 'guildwar') { L.push([`${this.t('gw.title')} ${Math.max(0, Math.ceil(a.dur - a.t))}s`, '#ffd84a']); L.push([`${a.my.name} ${Math.round(a.score[0])} : ${Math.round(a.score[1])} ${a.foe.name}`, '#fff']); L.push([a.points.map(q => q.owner === 1 ? '[#]' : q.owner === 2 ? '[X]' : '[ ]').join(' '), '#9cf']); }
    else if (a.mode === 'boss' && ch) { L.push([`${this.t('mode.' + ch.mode)} · ${ch.mode === 'endless' ? this.t('bc.streak') + ' ' + ch.kills.length : this.t('bc.boss') + ' ' + (ch.idx + 1) + ' ' + this.t('bc.of') + ' ' + ch.queue.length}`, '#ffd84a']); if (ch.limit) L.push([`${this.t('run.time')} ${this.fmtTime(Math.max(0, ch.limit - ch.fightT))}`, ch.limit - ch.fightT < 20 ? '#ff6a6a' : '#fff']); if (ch.mode === 'nohit') L.push([this.t('bc.noHitHud') + (ch.hits ? ' X' : ' OK'), ch.hits ? '#f66' : '#7fd05a']); if (ch.mods.length) L.push([ch.mods.map(m => this.ui.name(DG.MODIFIERS[m].name)).join(', '), '#ffcf8a']); }
    else if (a.mode === 'boss') L.push([this.t('bc.replay'), '#ffd84a']);
    else if (a.mode === 'raid' && a.boss && this.sim?.raid) { const r = this.sim.raid; L.push([`${this.t('ui.raidActive')}  ${Math.round(this.sim.raidHp() / r.maxHp * 100)}%`, '#ffd84a']); L.push([`${this.t('ui.raidShare')} ${Math.round(r.playerDmg / r.maxHp * 100)}% · ${Math.max(0, Math.round((r.until - this.sim.time) / 60))}m`, '#fff']); L.push([a.allies.map(x => (x.dead ? 'x ' : '+ ') + this.ui.name(x.def.name).split(' ')[0]).join(' '), '#9cf']); }
    if (!L.length) return; ctx.font = '8px sans-serif'; ctx.textAlign = 'left'; const w = Math.max(...L.map(l => ctx.measureText(l[0]).width)) + 10, x0 = 6, y0 = 40; ctx.fillStyle = 'rgba(10,6,16,0.6)'; ctx.fillRect(x0, y0 - 9, Math.round(w), L.length * 10 + 4); let y = y0; for (const [t, c] of L) { ctx.fillStyle = c; ctx.fillText(t, x0 + 5, y); y += 10; } void W;
  };
  P.drawArenaWorld = function (ctx, cx, cy) {
    const a = this.arena; if (!a || a.mode !== 'guildwar' || !a.points) return;
    for (const q of a.points) { const x = Math.round(q.x - cx), y = Math.round(q.y - cy), col = q.owner === 1 ? '#7fd05a' : q.owner === 2 ? '#ff6a6a' : '#cccccc'; ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.78); ctx.globalAlpha = 0.25; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(0, 0, q.r, 0, 7); ctx.fill(); ctx.globalAlpha = 0.9; ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, q.r, 0, 7); ctx.stroke(); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, q.r - 4, -1.57, -1.57 + 6.283 * Math.abs(q.prog) / 100); ctx.stroke(); ctx.restore(); ctx.fillStyle = col; ctx.fillRect(x - 1, y - 22, 2, 22); ctx.fillRect(x + 1, y - 22, 9, 6); }
  };
}
