// World play layer (WP5): applies the pure rules in systems/worldfx.js and the WorldSim to the running game.
// Weather modifiers, world-event gameplay, boss raids, ambient AI adventurers, death/checkpoint, mercenary orders + skills.
// Installed by installWorldPlay(Game). All randomness uses g.rnd (seeded). No DOM here (UI lives in ui/worldnews.js).
import { getGameData } from '../systems/data.js';
import { dirFromAngle } from '../art/sprite-dirs.js';
import { weatherMods, weatherResist, mergeResist, weatherSummary, deathPenalty, applyDurabilityLoss, checkpointAt, adventurerLook } from '../systems/worldfx.js';
import { EVENT_GAMEPLAY } from '../systems/aisim.js';
import { rewardMercUnlocks, MERC_CATALOG, MERC_SKILLS, MERC_ORDERS, MERC_ORDER_INFO } from '../systems/mercenary.js';
import { rollDrops, makeInstance } from '../systems/loot.js';
import { blocked, TS } from './worldgen.js';
import { hitMonster } from './combat.js';
import { drawSprite } from './render.js';

const L = (g, o) => (o && (o[g.lang] || o.en)) || '';
const FIELD_CAP = 62;

export function installWorldPlay(G) {
  const P = G.prototype;

  // ---------------------------------------------------------------------------------------------------------------
  // weather + map hooks
  // ---------------------------------------------------------------------------------------------------------------
  P.setWeatherKind = function (kind) { this.weatherKind = kind; this.wmods = weatherMods(kind); if (this.player) this.player.resist = weatherResist(this.wmods); };
  /** called by loadMap before populate so freshly spawned monsters get weather affinity */
  P.prepareWeather = function (def) { this.wmods = weatherMods(def.weather); if (this.player) this.player.resist = weatherResist(this.wmods); };
  /** apply weather to a freshly spawned monster: resist affinity + stealth (vision) */
  P.applyWeatherToMonster = function (m) {
    const w = this.wmods; if (!w || m.ally) return; const wr = weatherResist(w);
    if (Object.keys(wr).length || w.stealth < 1) { const d = m.def; m.def = Object.assign(Object.create(d), { resist: mergeResist(d.resist, wr), aggro: Math.round((d.aggro || 120) * (w.stealth || 1)) }); }
  };
  P.onMapLoaded = function () {
    const def = this.mapDef; this.worldT = { extra: 6, wave: 14, rain: 5, meteor: 25, plague: 2, portal: 8, raid: 0, amb: 0, ambMove: 0, rewardChk: 2 }; this.invasion = null; this.portalPt = null; this.meteorChests = 0;
    if (this.checkpoint && this.checkpoint.map !== def.id) this.checkpoint = null;
    this.refreshWorldMods(); this.refreshAmbient(); this.setupEventProps(); this.setupRaidBoss(); this.checkRewardMercs();
    const w = this.wmods; if (def.kind !== 'city' && w && w.kind !== 'clear' && w.kind !== 'none' && weatherSummary(w, this.lang)) { this.later(1.2, () => this.announce(L(this, w.name) + ' · ' + weatherSummary(w, this.lang), '#9cc8ff')); }
    const em = this.emods; if (em && em.active.length && def.kind !== 'city') this.later(2.4, () => this.announce(em.active.map(t => L(this, EVENT_GAMEPLAY[t].name)).join(' + '), '#ff9a5a', L(this, EVENT_GAMEPLAY[em.active[0]].desc)));
  };
  P.refreshWorldMods = function () { this.emods = this.sim ? this.sim.mods(this.mapDef.id) : null; if (this.mapDef.kind === 'city') this.emods = null; if (this.guilds) this.guilds.tournamentBoost = this.sim ? this.sim.mods(null).guildBoost : 1; };
  P.eventsHere = function () { return this.sim ? this.sim.activeEvents(this.mapDef.id).filter(e => this.mapDef.kind !== 'city') : []; };

  // ---------------------------------------------------------------------------------------------------------------
  // death penalty (I04) + checkpoint respawn (I05)
  // ---------------------------------------------------------------------------------------------------------------
  P.applyDeathPenalty = function () {
    const c = this.char; const free = !!this.arena; const need = this.expNeed ? this.expNeed(c) : 1000;
    const pen = deathPenalty(c, need, { free }); c.exp = Math.max(0, (c.exp || 0) - pen.expLoss); c.gold -= pen.goldLoss;
    if (c.lvl >= 100 && c.paragon) { /* paragon exp is tracked in c.exp too; never loses a paragon level */ }
    let worn = 0; if (!free) { const hook = this.onDeathDurability; if (typeof hook === 'function') worn = hook.call(this, pen.durabilityPct) || 0; else { const eq = c.equip && c.equip.slots ? Object.values(c.equip.slots) : []; worn = applyDurabilityLoss(eq, pen.durabilityPct); } }
    this.deathInfo = { exp: pen.expLoss, gold: pen.goldLoss, durability: pen.durabilityPct, worn, checkpoint: !!this.checkpointValid(), t: this.time };
    this.deathLoss = pen.goldLoss; this.emit('deathPenalty', this.deathInfo); return this.deathInfo;
  };
  P.checkpointValid = function () { const cp = this.checkpoint, run = this.run; if (run && !run.ended && (run.failed || (run.revives != null && run.revives <= 0))) return null; /* endless = no revives, challenge = limited */ return cp && this.mapDef && cp.map === this.mapDef.id && this.mapDef.kind === 'dungeon' ? cp : null; };
  /** called every step: remember the last dungeon checkpoint room the player stepped into */
  P.updateCheckpoint = function () {
    const m = this.map; if (!m || !m.dungeon || this.mapDef.kind !== 'dungeon' || this.player.dead) return; const p = this.player; const room = checkpointAt(m.dungeon, Math.floor(p.x / TS), Math.floor(p.y / TS)); if (!room) return;
    const cp = this.checkpoint; if (cp && cp.map === this.mapDef.id && cp.room === room.id) return;
    this.checkpoint = { map: this.mapDef.id, room: room.id, x: (room.x + room.w / 2) * TS, y: (room.y + room.h / 2) * TS }; this.fx('holy/heal', p.x, p.y, { light: 0.4 }); this.announce(this.t('ui.checkpoint') || 'Checkpoint reached', '#9fe8b0', this.t('ui.checkpointSub') || 'You will respawn here if you fall');
  };
  /** respawn: 'checkpoint' (stay in the dungeon) or 'town'. Items are never lost. */
  P.respawn = function (where) {
    const p = this.player; const cp = this.checkpointValid(); const toCp = (where === 'checkpoint' || (where == null && cp)) && cp;
    if (toCp && this.run && !this.run.ended && this.run.revives != null) { this.run.revives--; this.run.deaths = (this.run.deaths || 0) + 1; }
    p.dead = false; p.hp = p.maxHp * (toCp ? 0.6 : 1); p.mp = p.maxMp * (toCp ? 0.6 : 1); p.status = {}; p.iframes = 2.5; p.anim = 'idle'; p.animT = 0; p.dashT = 0; p.dodgeT = 0;
    if (toCp) { p.x = cp.x; p.y = cp.y; this.fadeT = 0.4; this.fx('holy/heal', p.x, p.y); for (const mo of this.monsters) if (!mo.dead && !mo.boss && Math.hypot(mo.x - p.x, mo.y - p.y) < 90) { mo.aggro = false; mo.x = mo.home.x; mo.y = mo.home.y; } this.cam.x = p.x - this.W / 2; this.cam.y = p.y - this.H / 2; this.clampCam(); }
    else { this.loadMap('town'); }
    this.deathInfo = null; this.emit('respawn', { checkpoint: !!toCp });
  };

  // ---------------------------------------------------------------------------------------------------------------
  // event props: caravan, demon portal
  // ---------------------------------------------------------------------------------------------------------------
  P.setupEventProps = function () {
    this.npcs = this.npcs.filter(n => !n.caravan); const f = this.emods && this.emods.flags; if (!f || this.mapDef.kind === 'city') return;
    if (f.includes('caravan')) { const s = this.map.start; let x = s.x + 46, y = s.y + 8; if (blocked(this.map, x, y, 6)) { x = s.x; y = s.y + 24; } this.npcs.push({ caravan: true, id: 'caravan', def: { id: 'caravan', name: { en: 'Caravan Merchant', th: 'พ่อค้าขบวนเกวียน' }, role: { en: 'trader', th: 'พ่อค้า' }, caravan: true }, x, y, r: 6, animT: 0, dir: 'down' }); }
    if (f.includes('portal')) { const pts = this.map.spawnPoints; if (pts && pts.length) { const q = pts[Math.floor(pts.length / 2)]; this.portalPt = { x: q.x, y: q.y }; } }
  };
  P.openCaravan = function () { this.ui.show('travelmerchant', { caravan: true }); };

  // ---------------------------------------------------------------------------------------------------------------
  // raid boss mirror
  // ---------------------------------------------------------------------------------------------------------------
  P.setupRaidBoss = function () {
    const r = this.sim && this.sim.raid; this.raidBoss = null; if (!r || r.map !== this.mapDef.id || !this.boss || this.boss.dead) return;
    const b = this.boss; if (!b.raid) { b.raid = true; const k = (EVENT_GAMEPLAY['boss-awakening'].bossHp || 1.25); b.maxHp = Math.round(b.maxHp * k); b.hp = Math.round(b.hp * k); b.stats.atk *= 1.1; }
    this.raidBoss = b; this._raidPrev = b.hp / b.maxHp; this.later(3.2, () => this.announce(this.t('ui.raidActive') || 'WORLD BOSS RAID', '#ff7a4a', (this.t('ui.raidSub') || 'AI adventurers are attacking the boss. Your damage share sets your reward.')));
  };
  P.updateRaid = function () {
    const b = this.raidBoss, sim = this.sim; if (!b || !sim || !sim.raid || b.dead || (sim.raid.map !== this.mapDef.id && !this.arena?.raid)) { if (b && sim && !sim.raid) this.raidBoss = null; return; }
    const frac = sim.raidTakeAi(); if (frac > 0) { const dmg = Math.round(frac * b.maxHp); b.hp = Math.max(b.maxHp * 0.03, b.hp - dmg); b.hitT = 0.1; if (dmg > 0) { const top = sim.raidTop(1)[0]; this.floatText(b.x + (this.rnd() - 0.5) * 30, b.y - b.h - 8, (top ? top.name.split(' ')[0] + ' ' : '') + '-' + dmg, '#8fd0ff', 0.9); } }
    const now = b.hp / b.maxHp; const allyF = (this._raidAlly || 0) / b.maxHp; this._raidAlly = 0; const mine = Math.max(0, (this._raidPrev ?? now) - frac - allyF - now); sim.raidPlayerFrac(mine); this._raidPrev = now;
  };
  P.onRaidBossKilled = function (m) {
    const sim = this.sim; if (!sim || !sim.raid || (sim.raid.map !== this.mapDef.id && !this.arena?.raid) || !m.raid) return null; const res = sim.finishRaid(true); this.raidBoss = null; if (!res) return null;
    const gold = Math.round(m.lvl * 70 * res.rewardMul); this.char.gold += gold; const D = getGameData(); let n = 0;
    for (let i = 0; i < Math.round(res.rewardMul); i++) { try { for (const it of rollDrops({ ...m.def, rank: 'boss', lvl: m.lvl }, { mf: 0.6, lvl: m.lvl, data: D, boss: true }, this.rnd, this.char.pity)) { this.dropItem(it, m.x + (this.rnd() - 0.5) * 30, m.y + (this.rnd() - 0.5) * 16); n++; } } catch (e) { } }
    this.gainExp(Math.round(m.lvl * 60 * res.rewardMul), m); this.raidResult = { ...res, gold, items: n };
    this.later(1.4, () => this.announce((this.t('ui.raidGrade') || 'Raid grade') + ' ' + res.grade, '#ffd84a', Math.round(res.playerShare * 100) + '% · ◈ ' + gold + (res.top[0] ? ' · MVP ' + res.top[0].name : '')));
    this.char.flags.raid_clears = (this.char.flags.raid_clears || 0) + 1; this.emit('raid', this.raidResult); return res;
  };

  // ---------------------------------------------------------------------------------------------------------------
  // per-step world update (events, plague, rain, meteors, invasion, portal, ambient)
  // ---------------------------------------------------------------------------------------------------------------
  P.updateWorld = function (dt) {
    const p = this.player; if (!p || p.dead || !this.mapDef) return; const T = this.worldT; if (!T) return; this.updateCheckpoint(); this.updateAmbient(dt);
    this.wpTick = (this.wpTick || 0) + dt; if (this.wpTick >= 0.5) { this.wpTick = 0; this.updateRaid(); }
    const em = this.emods; if (this.mapDef.kind === 'city' || this.arena) return; const f = em ? em.flags : [];
    if ((T.rewardChk -= dt) <= 0) { T.rewardChk = 20; this.checkRewardMercs(); }
    if (!em || !em.active.length) return;
    const field = this.mapDef.kind === 'field'; const alive = this.monsters.filter(m => !m.dead).length; const pool = (this.mapDef.monsters || []).map(i => getGameData().MONSTER_BY_ID[i]).filter(Boolean);
    const ring = (min, max) => { for (let k = 0; k < 8; k++) { const a = this.rnd() * 6.283, r = min + this.rnd() * (max - min); const x = p.x + Math.cos(a) * r, y = p.y + Math.sin(a) * r; if (x > 16 && y > 16 && x < this.map.w * TS - 16 && y < this.map.h * TS - 16 && !blocked(this.map, x, y, 7)) return { x, y }; } return null; };
    if (field && em.spawnMul > 1 && pool.length && alive < FIELD_CAP && (T.extra -= dt) <= 0) { T.extra = 16 / (em.spawnMul - 0.5); const q = ring(120, 210); if (q) { const m = this.spawnMonster(pool[(this.rnd() * pool.length) | 0], q.x, q.y); if (m) { m.aggro = false; m.evt = true; } } }
    if (field && f.includes('invasion') && pool.length && (T.wave -= dt) <= 0) { T.wave = 75; const n = (this.invasion ? this.invasion.n : 0) + 1; const cnt = Math.min(9, 4 + n); this.invasion = { n, live: [] }; const base = (this.rnd() * 6.283); for (let i = 0; i < cnt; i++) { const a = base + (i - cnt / 2) * 0.35, r = 190 + this.rnd() * 30; const x = p.x + Math.cos(a) * r, y = p.y + Math.sin(a) * r; const q = blocked(this.map, x, y, 7) ? ring(150, 220) : { x, y }; if (!q) continue; const m = this.spawnMonster(pool[(this.rnd() * pool.length) | 0], q.x, q.y, { rank: 'elite', noMutation: true }); if (m) { m.aggro = true; m.invader = true; m.evt = true; this.invasion.live.push(m); } } this.announce((this.t('ui.invasionWave') || 'INVASION WAVE') + ' ' + n, '#ff6a5a', this.t('ui.invasionSub') || 'Defeat them all for a bonus'); this.shake(0.4, 4); }
    if (this.invasion && this.invasion.live.length && this.invasion.live.every(m => m.dead)) { const n = this.invasion.n; this.invasion.live = []; const gold = (this.mapDef.lvl?.[1] || 5) * 18 * n; this.char.gold += gold; this.gainExp(Math.round((this.mapDef.lvl?.[1] || 5) * 20 * n)); this.floatText(p.x, p.y - 40, '+' + gold + 'g', '#ffd84a', 1.2); this.announce((this.t('ui.waveClear') || 'Wave cleared') + ' +' + gold + 'g', '#9fe8b0'); try { for (const it of rollDrops({ id: 'wave', lvl: this.mapDef.lvl?.[1] || 5, rank: 'champion', drops: [], family: 'chest' }, { mf: 0.4, lvl: this.mapDef.lvl?.[1] || 5, data: getGameData() }, this.rnd, this.char.pity)) this.dropItem(it, p.x + (this.rnd() - 0.5) * 30, p.y + 10); } catch (e) { } }
    if (f.includes('portal') && this.portalPt && pool.length) { const pt = this.portalPt; if (((this.time * 2) | 0) % 6 === 0 && ((this.time * 60) | 0) % 30 === 0) this.fx('spawn/spawn-portal', pt.x, pt.y); if ((T.portal -= dt) <= 0) { T.portal = 20; const live = this.monsters.filter(m => m.portalSpawn && !m.dead).length; if (live < 4) { const dk = pool.find(d => /demon|imp|wraith|revenant|cultist/.test(d.family)) || pool[(this.rnd() * pool.length) | 0]; const m = this.spawnMonster(dk, pt.x + (this.rnd() - 0.5) * 20, pt.y + (this.rnd() - 0.5) * 12, { rank: 'elite', noMutation: true }); if (m) { m.portalSpawn = true; m.evt = true; m.aggro = Math.hypot(m.x - p.x, m.y - p.y) < 260; this.fx('spawn/spawn-portal', pt.x, pt.y); } } } }
    if (f.includes('rain') && (T.rain -= dt) <= 0) { T.rain = 6; const q = ring(30, 120); if (q) { const amt = Math.round((this.mapDef.lvl?.[1] || 5) * (4 + this.rnd() * 6)); this.drops.push({ inst: { id: '__gold', qty: amt, rarity: 1, uid: 'g' + Math.floor(this.time * 10) }, x: q.x, y: q.y, vy: -90, z: 0, t: 0, base: { id: '__gold', type: 'gold', icon: { kind: 'gem', seed: 5, hue: 45 }, name: { en: 'Gold', th: 'ทอง' } }, uid: 'g' + Math.floor(this.time * 10) }); this.fx('pickups/loot-beam', q.x, q.y, { palette: this.rarityPal(3) }); } }
    if (f.includes('meteors') && field && (T.meteor -= dt) <= 0) { T.meteor = 40; const q = ring(70, 180); if (q && this.meteorChests < 3) { this.meteorChests++; this.fx('explosions/big-explosion', q.x, q.y); this.shake(0.5, 5); this.addChest(q.x, q.y, (this.mapDef.lvl?.[1] || 5) + 3); this.announce(this.t('ui.meteorCrash') || 'A meteor crashes nearby!', '#ffb36a', this.t('ui.meteorSub') || 'Loot-rich crater'); } }
    if (f.includes('plague') && (T.plague -= dt) <= 0) { T.plague = 2; const vit = p.stats?.vit || 0; const res = Math.min(0.8, vit * 0.004 + (p.stats?.res || 0)); if (p.hp > p.maxHp * 0.3 && !this.safe) { const amt = Math.max(1, Math.round(p.maxHp * 0.015 * (1 - res))); p.hp -= amt; this.floatText(p.x, p.y - 22, String(amt), '#8c4', 0.7); this.fx('nature/poison-cloud', p.x, p.y, { light: 0.2 }); } }
  };

  // ---------------------------------------------------------------------------------------------------------------
  // sim tick glue: announcements, mod refresh, ambient refresh
  // ---------------------------------------------------------------------------------------------------------------
  P.onSimTick = function () {
    const sim = this.sim; if (!sim) return; this.refreshWorldMods();
    for (const n of sim.drainNotices()) {
      const g = EVENT_GAMEPLAY[n.type]; if (!g) continue; const here = !n.map || n.map === this.mapDef.id; const mp = n.map && getGameData().MAP_BY_ID[n.map]; const mapName = mp ? L(this, mp.name) : (this.t('ui.everywhere') || 'everywhere');
      if (n.phase === 'start') { this.ui.toast('⚑ ' + L(this, g.name) + ' @ ' + mapName, 'good'); if (this.mapDef.kind !== 'city') this.announce(L(this, g.name) + ' · ' + mapName, '#ff9a5a', L(this, g.desc)); this.applyEventEconomy(n.type); if (here) this.setupEventProps(); }
      else if (n.phase === 'end') { if (this.mapDef.kind !== 'city' && here) this.ui.toast(L(this, g.name) + ' ' + (this.t('ui.eventEnded') || 'has ended')); if (here) { this.npcs = this.npcs.filter(x => !x.caravan); this.portalPt = null; } }
      else if (n.phase === 'raid') { if (here && this.mapDef.kind !== 'city') this.setupRaidBoss(); else this.ui.toast(':swords: ' + (this.t('ui.raidActive') || 'WORLD BOSS RAID') + ' @ ' + mapName, 'good'); }
      else if (n.phase === 'raid-end') { this.ui.toast((n.win ? ':trophy: ' : ':skull: ') + (this.t(n.win ? 'ui.raidWon' : 'ui.raidLost') || (n.win ? 'Raid won' : 'Raid failed')) + ' @ ' + mapName); this.raidBoss = null; }
    }
    this.worldT && (this.worldT.amb -= 1) <= 0 && (this.worldT.amb = 25, this.refreshAmbient(true));
  };
  /** events move the economy: scarcity (plague -> potions), discounts, boom */
  P.applyEventEconomy = function (type) {
    const m = this.market; if (!m) return; const g = EVENT_GAMEPLAY[type]; const D = getGameData();
    const bump = (filter, n) => { let k = 0; for (const it of D.ITEMS) { if (k >= 14) break; if (filter(it) && m.base[it.id]) { m.recordDemand(it.id, n); k++; } } };
    if (g.scarce && g.scarce.includes('potion')) bump(i => i.type === 'potion', 30); if (type === 'blood-moon' || type === 'monster-invasion') bump(i => i.type === 'potion' || i.type === 'armor', 12);
    if (type === 'meteor-fall') bump(i => i.type === 'gem', 14); if (type === 'harvest-bounty') bump(i => i.type === 'food', 8);
  };

  // ---------------------------------------------------------------------------------------------------------------
  // ambient AI adventurers (F12): real NPC entities you can talk to
  // ---------------------------------------------------------------------------------------------------------------
  P.refreshAmbient = function (soft) {
    if (!this.sim || !this.map) return; const kind = this.mapDef.kind; const want = kind === 'city' ? 5 : kind === 'field' ? 3 : 0; const keep = this.npcs.filter(n => !n.adv);
    if (!want || this.arena) { this.npcs = keep; return; }
    const list = this.sim.ambient(kind === 'city' ? 'town' : this.mapDef.id, want); const old = new Map(this.npcs.filter(n => n.adv).map(n => [n.adv.id, n])); const out = keep.slice(); const p = this.player;
    for (const a of list) { let n = old.get(a.id); if (!n) { let x, y; for (let k = 0; k < 10; k++) { if (kind === 'city') { const s = this.map.start; const ang = this.rnd() * 6.283, r = 40 + this.rnd() * 110; x = s.x + Math.cos(ang) * r; y = s.y + Math.sin(ang) * r; } else { const pts = this.map.spawnPoints; const q = pts[(this.rnd() * pts.length) | 0]; x = q.x; y = q.y; } if (!blocked(this.map, x, y, 6) && Math.hypot(x - p.x, y - p.y) > 110) break; x = null; } if (x == null) continue;
      n = { adv: a, id: 'adv:' + a.id, def: { id: 'adv_' + a.cls, name: { en: a.name, th: a.name }, role: { en: a.cls, th: a.cls } }, x, y, r: 6, animT: this.rnd() * 3, dir: 'down', flip: false, home: { x, y }, wander: { x, y, t: 0 }, look: adventurerLook(a) }; }
      n.adv = a; out.push(n); } this.npcs = out;
  };
  P.updateAmbient = function (dt) {
    for (const n of this.npcs) { if (!n.adv) continue; const w = n.wander; w.t -= dt; if (w.t <= 0) { w.t = 2 + this.rnd() * 4; if (this.rnd() < 0.55) { const a = this.rnd() * 6.283, r = 10 + this.rnd() * 40; w.x = n.home.x + Math.cos(a) * r; w.y = n.home.y + Math.sin(a) * r; if (blocked(this.map, w.x, w.y, 6)) { w.x = n.x; w.y = n.y; } } else { w.x = n.x; w.y = n.y; } }
      const dx = w.x - n.x, dy = w.y - n.y, d = Math.hypot(dx, dy); n.animT += dt; if (d > 2) { const sp = 20 * dt; const nx = n.x + dx / d * sp, ny = n.y + dy / d * sp; if (!blocked(this.map, nx, ny, 5)) { n.x = nx; n.y = ny; } n.moving = true; n.flip = false; n.dir = dirFromAngle(Math.atan2(dy, dx)); } else n.moving = false; }
  };
  P.adventurerInteract = function (n) { this.ui.show('adventurer', n.adv.id); };
  const dn = P.drawNpc; P.drawNpc = function (ctx, n, cx, cy) {
    if (!n.adv) return dn.call(this, ctx, n, cx, cy);
    const x = n.x - cx, y = n.y - cy; this.shadow(ctx, x, y, 6); const lk = n.look; const s = this.sheet('char', lk.cls + '|' + lk.sin + '|' + lk.weaponType + '|' + lk.gender, { sin: lk.sin, weaponType: lk.weaponType, seed: lk.seed, gender: lk.gender });
    if (s) drawSprite(ctx, s, n.dir || 'down', n.moving ? 'walk' : 'idle', n.animT, x, y, false); else { ctx.fillStyle = '#9cf'; ctx.fillRect(x - 4, y - 14, 8, 14); }
    const nm = n.adv.name; ctx.font = '7px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#000'; ctx.fillText(nm, Math.round(x) + 1, Math.round(y - 30) + 1); ctx.fillStyle = n.adv.legendary ? '#ffd84a' : '#9fd8ff'; ctx.fillText(nm + ' Lv' + n.adv.lvl, Math.round(x), Math.round(y - 30)); ctx.textAlign = 'left';
    if (this.nearInteract?.npc === n) this.drawPrompt(ctx, x, y - 36);
  };
  // vision: darkness / fog vignette from weather vision + dark events (drawn with the lighting pass)
  const dl = P.drawLighting; P.drawLighting = function (ctx, cx, cy) {
    dl.call(this, ctx, cx, cy); const w = this.wmods; const vis = w ? w.vision : 1; const dark = this.emods ? this.emods.dark : 0; if ((vis >= 0.97 && !dark) || this.arena) return;
    const W = this.W, H = this.H, px = this.player.x - cx, py = this.player.y - cy - 8; const rad = Math.max(60, H * (0.38 + 0.55 * vis) * (1 - dark * 0.8)); const a = Math.min(0.78, (1 - vis) * 1.1 + dark * 1.2);
    const g = ctx.createRadialGradient(px, py, rad * 0.35, px, py, rad * 1.5); const tone = this.wmods && /sandstorm|dust/.test(w.kind) ? '70,52,26' : /blizzard|fog/.test(w?.kind || '') ? '120,135,150' : dark ? '10,0,20' : '40,40,50'; g.addColorStop(0, `rgba(${tone},0)`); g.addColorStop(1, `rgba(${tone},${a})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  };

  // ---------------------------------------------------------------------------------------------------------------
  // mercenary: orders (F04), signature skills (F02), reward-only unlocks (F03)
  // ---------------------------------------------------------------------------------------------------------------
  P.setMercOrder = function (order) { const m = this.char && this.char.mercenary; if (!m || !MERC_ORDERS.includes(order)) return false; m.order = order; if (order === 'hold' && this.mercenary) this.mercenary.hold = { x: this.mercenary.ent.x, y: this.mercenary.ent.y }; this.floatText(this.player.x, this.player.y - 30, L(this, MERC_ORDER_INFO[order]), '#6cf', 0.9); this.emit('mercOrder', order); return true; };
  P.cycleMercOrder = function () { const m = this.char && this.char.mercenary; if (!m) return false; const i = MERC_ORDERS.indexOf(m.order || 'follow'); return this.setMercOrder(MERC_ORDERS[(i + 1) % MERC_ORDERS.length]); };
  P.mercAttacker = function (ent, el) { return { lvl: ent.lvl, stats: ent.stats, x: ent.x, y: ent.y, element: el || 'physical', magic: !!el && el !== 'physical' }; };
  /** cast the mercenary's signature skill; returns true when cast */
  P.mercCast = function (ent, m, tgt) {
    const sk = MERC_SKILLS[m.skill]; if (!sk) return false; const P0 = this.player; const sname = L(this, sk.name); const aim = tgt ? Math.atan2(tgt.y - ent.y, tgt.x - ent.x) : 0; const att = this.mercAttacker(ent, sk.el);
    const buff = (stat, pct, dur, id) => this.addBuff({ id: 'merc-' + id, stat, pct, dur, name: sk.name });
    switch (sk.kind) {
      case 'guard': buff(sk.stat, sk.pct, sk.dur, 'guard'); if (sk.taunt) for (const mo of this.monsters) if (!mo.dead && Math.hypot(mo.x - ent.x, mo.y - ent.y) < 110) mo.aggro = true; this.fx('holy/sunburst', ent.x, ent.y, { light: 0.4 }); break;
      case 'taunt': { let n = 0; for (const mo of this.monsters) if (!mo.dead && !mo.boss && Math.hypot(mo.x - ent.x, mo.y - ent.y) < sk.radius) { mo.aggro = true; n++; } buff('def', 15, 5, 'taunt'); this.fx('impacts/hit-flash', ent.x, ent.y, { light: 0.5 }); if (!n && !tgt) return false; break; }
      case 'volley': if (!tgt) return false; for (let i = 0; i < sk.n; i++) this.spawnProjectile({ x: ent.x, y: ent.y - 6, a: aim + (i - (sk.n - 1) / 2) * 0.16, speed: 270, dmg: sk.mul, el: sk.el || 'physical', life: 0.9, arrow: true, size: 2, sk: { kind: 'projectile', params: { element: sk.el || 'physical' } }, attackerOverride: att }); break;
      case 'cleave': { const hit = this.monstersIn(ent.x, ent.y, sk.radius); if (!hit.length) return false; this.fx('melee/sword-slash', ent.x, ent.y, { angle: aim }); for (const mo of hit) { hitMonster(this, mo, { kind: 'slash', params: { dmg: 1, element: 'physical' } }, sk.mul, { attacker: att, noCounter: true }); if (sk.taunt) mo.aggro = true; } if (sk.taunt) this.shake(0.3, 3); break; }
      case 'heal': { const need = P0.hp < P0.maxHp * 0.85; if (!need && !sk.buff) return false; if (need) this.healPlayer(Math.round(P0.maxHp * sk.pct)); if (sk.buff) buff(sk.buff.stat, sk.buff.pct, sk.buff.dur, 'ward'); this.fx('holy/heal', P0.x, P0.y); break; }
      case 'bolt': if (!tgt) return false; this.spawnProjectile({ x: ent.x, y: ent.y - 6, a: aim, speed: 210, dmg: sk.mul, el: sk.el, life: 1.0, radius: sk.radius, size: 3, sk: { kind: 'projectile', params: { element: sk.el, magic: true } }, attackerOverride: att }); break;
      case 'buff': if (!tgt && !this.inCombat()) return false; buff(sk.stat, sk.pct, sk.dur, 'inspire'); this.fx('arcane/mana-burst', P0.x, P0.y, { light: 0.4 }); break;
      case 'smite': { if (!tgt) return false; const hit = this.monstersIn(tgt.x, tgt.y, sk.radius); this.fx('holy/sunburst', tgt.x, tgt.y); this.shake(0.3, 3); for (const mo of hit) hitMonster(this, mo, { kind: 'slash', params: { dmg: 1, element: sk.el, magic: true } }, sk.mul, { attacker: att, noCounter: true }); if (sk.heal) this.healPlayer(Math.round(P0.maxHp * sk.heal)); break; }
      case 'blink': { if (!tgt) return false; this.fx('shadow/dark-explosion', ent.x, ent.y, { light: 0.3 }); ent.x = tgt.x - Math.cos(aim) * 14; ent.y = tgt.y - Math.sin(aim) * 14; hitMonster(this, tgt, { kind: 'slash', params: { dmg: 1, element: sk.el, magic: false } }, sk.mul, { attacker: att, forceCrit: true, noCounter: true }); this.fx('shadow/dark-explosion', tgt.x, tgt.y); break; }
      default: return false;
    }
    this.floatText(ent.x, ent.y - 34, sname, '#8fd0ff', 0.9); m.skillCdT = sk.cd * (1.15 - Math.min(0.3, (m.loyalty || 50) / 400)); return true;
  };
  P.checkRewardMercs = function () {
    const c = this.char; if (!c) return; const got = rewardMercUnlocks(c); if (!got.length) return; c.rewardMercs = (c.rewardMercs || []).concat(got);
    for (const id of got) { const t = MERC_CATALOG.find(x => x.id === id); this.ui.toast('★ ' + (this.t('ui.mercUnlocked') || 'Mercenary unlocked') + ': ' + L(this, t.name), 'good'); this.announce((this.t('ui.mercUnlocked') || 'Mercenary unlocked') + ': ' + L(this, t.name), '#6cf', this.t('ui.mercUnlockedSub') || 'Free recruit in Mercenary Orders (V)'); }
  };
  /** quest/dungeon rewards can grant a reward-only merc directly (items/quests agent hook) */
  P.grantRewardMerc = function (id) { const c = this.char; if (!c || !MERC_CATALOG.find(x => x.id === id && x.special)) return false; c.rewardMercs = c.rewardMercs || []; if (c.rewardMercs.includes(id)) return false; c.rewardMercs.push(id); return true; };
  // draw-call counter (admin qa.frameGraph): counts canvas draw operations per frame while enabled
  const rn = P.render; P.render = function () {
    if (this.diag && this.diag.graph) { const c = this.ctx; if (!c._dc) { c._dc = { n: 0 }; for (const k of ['drawImage', 'fillRect', 'fillText', 'fill', 'stroke', 'strokeRect']) { const o = c[k]; c[k] = function (...a) { c._dc.n++; return o.apply(this, a); }; } } c._dc.n = 0; rn.call(this); this.lastDrawCalls = c._dc.n; return; }
    return rn.call(this);
  };
}
