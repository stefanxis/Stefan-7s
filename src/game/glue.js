// Game <-> systems glue: lifecycle (new/load/save/quit), world sim, quests, mercenary, admin ctx, settings.
import { rng, hashStr } from '../core/rng.js';
import { getGameData } from '../systems/data.js';
import { expToLevel, paragonExpToLevel, addExp, LEVEL_CAP } from '../systems/stats.js';
import { Inventory, Equipment } from '../systems/inventory.js';
import { rollItem, rollDrops, makeInstance, newPityState } from '../systems/loot.js';
import { QuestState } from '../systems/quests.js';
import { Ledger, Market } from '../systems/economy.js';
import { GuildWorld } from '../systems/guild.js';
import { WorldSim } from '../systems/aisim.js';
import { mercenaryStats, tickMercenary, addMercExp, wagePerDay, equipMerc, unequipMerc, hireMercenary } from '../systems/mercenary.js';
import { VERSION, normalizePresets, suggestPreset, detectAnomalies, recordAnomalies } from '../systems/worldfx.js';
import { AdminService, createDevAuthProvider } from '../systems/admin.js';
import { SaveManager, IndexedDBStorage, MemoryStorage, LocalStorageAdapter } from '../systems/save.js';
import { hitMonster } from './combat.js';
import { makeMonster } from './monsters.js';
import { TS, tryMove, blocked } from './worldgen.js';
import { dirFromAngle } from '../art/sprite-dirs.js';
import { DEFAULT_KEYS } from './input.js';

/* Dev-build flag. `node tools/build.mjs --prod` defines __DS_PROD__ = true, which turns every admin/GM entry point off (menu, F2, HUD button, commands). */
export const DEV_BUILD = !(typeof __DS_PROD__ !== 'undefined' && __DS_PROD__);

export function installGlue(G) {
  const P = G.prototype;
  P.expNeed = function (c) { return c.lvl >= LEVEL_CAP ? paragonExpToLevel((c.paragon?.lvl || 0) + 1) : expToLevel(c.lvl); };
  P.setLang = function (l) { this.lang = l; this.settings.lang = l; document.documentElement.lang = l; this.ui?.refreshAll(); this.hud && (this.hud.cache = {}); };
  P.applySettings = function () {
    const s = this.settings; if (s.lang !== this.lang) this.setLang(s.lang);
    const root = this.ui.layer; root.style.setProperty('--ui-scale', s.uiScale); root.style.setProperty('--text-scale', s.textScale); root.classList.toggle('hc', !!s.highContrast); root.classList.toggle('reduced-motion', !!s.reducedMotion);
    this.fxm.flash = s.flashes; this.fxm.maxFx = s.quality === 'low' ? 14 : s.quality === 'medium' ? 26 : 40; if (s.keys) this.input.keys = JSON.parse(JSON.stringify(s.keys)); if (s.reducedMotion) { s.shake = Math.min(s.shake, 0.3); }
    this.ui.layer.style.fontSize = (14 * s.textScale) + 'px'; this.resize?.();
  };
  // ----- world services ------------------------------------------------------------------------------------------
  P.initWorld = function (saved) {
    const D = getGameData(); const seed = this.char.seed || (this.char.seed = hashStr(this.char.name + Date.now()) >>> 0); const R = rng(seed);
    this.ledger = saved?.ledger ? Ledger.fromJSON(saved.ledger) : new Ledger({ cap: 8_000_000 });
    const prices = {}; for (const i of D.ITEMS) prices[i.id] = i.price || 10;
    this.market = saved?.market ? Market.fromJSON(saved.market, this.ledger) : new Market({ basePrices: prices, ledger: this.ledger });
    this.guilds = saved?.guilds ? GuildWorld.fromJSON(saved.guilds) : new GuildWorld({ rng: R, ledger: this.ledger, count: 8 });
    this.sim = saved?.sim ? WorldSim.deserialize(saved.sim, { market: this.market, ledger: this.ledger, guilds: this.guilds }) : new WorldSim({ seed, n: 60, maps: D.MAPS.map(m => ({ id: m.id, lvl: m.lvl, kind: m.kind, connections: m.connections, boss: m.boss })), market: this.market, ledger: this.ledger, guilds: this.guilds });
    this.qs = this.char.qsJSON ? QuestState.fromJSON(this.char.qsJSON, { data: D }) : new QuestState({ data: D }); this.simAcc = 0;
    if (!this._evHooked) { this._evHooked = true; this.hookEvents(); }
  };
  P.hookEvents = function () {
    const feed = ev => { const r = this.qs.event(ev); for (const id of r.completed || []) { this.announce(this.t('ui.questDone') + ': ' + this.ui.name(this.qs.def(id)?.name), '#9f9'); this.fx('ui/quest-complete', this.player.x, this.player.y - 20); } for (const id of r.achievements || []) { const a = getGameData().ACHIEVEMENTS.find(x => x.id === id); this.ui.toast(':trophy: ' + this.ui.name(a?.name)); this.fx('ui/achievement', this.player.x, this.player.y - 30); } if (r.completed?.length || r.progress?.length) this.hud && (this.hud.cache.tr = null); };
    this.on('kill', e => { feed({ type: 'kill', target: e.id }); feed({ type: 'kill', target: e.def.family }); if (e.boss) feed({ type: 'boss', target: e.id }); this.markCodex('m:' + e.id); });
    this.on('collect', e => feed({ type: 'collect', target: e.id, count: 1 })); this.on('pickup', e => { feed({ type: 'collect', target: e.inst.id, count: e.inst.qty || 1 }); this.markCodex('i:' + e.inst.id); });
    this.on('map', e => { feed({ type: 'enter', target: e.id }); if (e.def.kind === 'dungeon') feed({ type: 'dungeon', target: e.id }); this.markCodex('p:' + e.id); });
    this.on('levelup', l => feed({ type: 'level', value: l })); this.on('craft', e => feed({ type: 'craft', target: e.id }));
    this.on('boss', e => { this.char.flags.boss_any = true; this.guilds?.progress?.('boss', 1); this.checkRewardMercs?.(); this.autosave(); });
    this.on('kill', e => { this.guilds?.progress?.('kill', 1); });
    this.on('autosave', () => this.autosave()); this.on('death', () => { if (this.arena && !this.arena.over && this.arena.mode !== 'dummy') return; /* arenaEnd shows the result screen instead */ this.ui.show('death'); });
    this.on('levelup', () => this.checkRewardMercs?.());
    this.on('interact', n => this.onInteract(n)); this.on('levelup', () => this.autosave());
  };
  P.markCodex = function (k) { const cx = this.char.codex; if (!cx[k]) { cx[k] = 1; } };
  P.codexSeen = function (m) { this.markCodex('m:' + m.id); };
  P.claimQuest = function (id) { const r = this.qs.claim(id); if (!r.ok) { this.ui.toast(r.reason || 'cannot', 'bad'); return; } const rw = r.reward || {}; if (rw.exp) this.gainExp(rw.exp); if (rw.gold) this.char.gold += rw.gold; for (const it of rw.items || []) { const id2 = it.id || it; try { this.char.inv.add(it.qty ? makeInstance(id2, it.qty) : rollItem(id2, this.rnd, { lvl: this.char.lvl })); } catch (e) { } } this.ui.toast(':check: ' + this.ui.name(this.qs.def(id)?.name), 'good'); this.fx('ui/quest-complete', this.player.x, this.player.y - 20); this.ui.refreshAll(); };
  P.bounties = function () { const D = getGameData(); const day = Math.floor(this.char.playtime / 600); if (!this.char.bounties.length || this.char.bountyDay !== day) { this.char.bountyDay = day; let list = []; try { list = this.qs.generateBounties(hashStr(this.char.name) + day, day, { playerLvl: this.char.lvl, monsters: D.MONSTERS, templates: D.BOUNTY_TEMPLATES, count: 4 }) || []; } catch (e) { list = []; } this.char.bounties = list.map((b, i) => ({ id: b.id || 'b' + i, target: b.target || b.monster || b.monsterId, count: b.count || 8, reward: b.reward || { gold: 200 }, base: this.char.kills[b.target || b.monster || b.monsterId] || 0 })); } return this.char.bounties; };
  P.claimBounty = function (b) { b.claimed = true; this.char.gold += b.reward.gold || 0; if (b.reward.exp) this.gainExp(b.reward.exp); this.ui.toast('◈ ' + (b.reward.gold || 0), 'good'); };
  P.inCombat = function () { return this.monsters.some(m => !m.dead && m.aggro && Math.hypot(m.x - this.player.x, m.y - this.player.y) < 200); };
  P.atWaypoint = function () { return this.safe || this.map.props.some(p => (p.kind === 'portal' || p.kind === 'altar' || p.kind === 'waypoint') && Math.hypot(p.x - this.player.x, p.y - this.player.y) < 50) || this.mapDef.waypoint && Math.hypot(this.mapDef.waypoint.x * TS - this.player.x, this.mapDef.waypoint.y * TS - this.player.y) < 60; };
  P.warpTo = function (id) { if (this.inCombat()) { this.ui.toast(this.t('ui.noWarpCombat'), 'bad'); return; } this.travel(id); };
  P.onInteract = function (n) {
    if (n.prop?.dg && this.dgInteract(n)) return;
    if (n.type === 'npc') { if (n.npc.adv) { this.adventurerInteract(n.npc); return; } if (n.npc.caravan) { this.openCaravan(); return; } this.ui.show('npc', n.npc); return; }
    if (n.type === 'chest') { const pr = n.prop; if (pr.chest.opened) return; pr.chest.opened = true; this.fx('pickups/chest-open', pr.x, pr.y); const items = []; for (let i = 0; i < 2 + (this.rnd() * 3 | 0); i++) { try { items.push(...rollDrops({ id: 'chest', lvl: pr.chest.lvl, rank: 'champion', drops: [], family: 'chest' }, { mf: 0.3, lvl: pr.chest.lvl, data: getGameData() }, this.rnd, this.char.pity)); } catch (e) { } } if (!items.length) items.push(makeInstance(getGameData().ITEMS.find(i => i.type === 'potion')?.id, 2)); items.forEach(it => this.dropItem(it, pr.x + (this.rnd() - 0.5) * 20, pr.y + 8)); this.char.gold += pr.chest.lvl * 12; this.floatText(pr.x, pr.y - 20, '+' + pr.chest.lvl * 12 + 'g', '#ffd84a'); return; }
    if (n.type === 'altar' || n.type === 'portal' || n.type === 'waypoint') { this.ui.show('map'); return; }
    if (n.type === 'fountain' || n.type === 'bld-fountain' || n.type === 'well') { this.player.hp = this.player.maxHp; this.player.mp = this.player.maxMp; this.fx('holy/heal', this.player.x, this.player.y); this.ui.toast(this.t('npc.healed')); }
  };
  // ----- mercenary -------------------------------------------------------------------------------------------------
  P.setMercenary = function (m) {
    if (!m) { this.mercenary = null; return; } const st = mercenaryStats(m); const role = m.role; const cls = role === 'tank' ? 'paladin' : role === 'support' ? 'mage' : /archer/.test(m.type) ? 'archer' : /mage/.test(m.type) ? 'mage' : 'swordsman';
    m.order = m.order || 'follow'; m.skillCdT = m.skillCdT || 0; const cleanEquip = m.equipment || (m.equipment = {});
    const ent = { x: this.player.x - 14, y: this.player.y + 8, cls, sin: 'pride', name: this.ui.name(m.name), weaponType: role === 'support' ? 'staff' : cls === 'archer' ? 'bow' : 'sword', anim: 'idle', animT: 0, dir: 'down', flip: false, atkCd: 0, healCd: 4, lvl: m.lvl, r: 5, stats: { ...st, crit: 0.05, critDmg: 1.5, lifesteal: 0 } };
    const refreshStats = () => { const s2 = mercenaryStats(m); ent.stats = { ...s2, crit: 0.05, critDmg: 1.5, lifesteal: 0 }; ent.lvl = m.lvl; };
    this.mercenary = { merc: m, ent, refreshStats, hold: null, update: (g, dt) => {
      const P0 = g.player; const r = tickMercenary(m, dt * 60, { winning: g.inCombat() }); if (r.expired) { g.ui.toast(g.t('ui.mercLeft'), 'bad'); g.char.mercenary = null; g.mercenary = null; return; }
      ent.animT += dt; ent.atkCd -= dt; ent.healCd -= dt; m.skillCdT = Math.max(0, (m.skillCdT || 0) - dt); const order = m.order || 'follow';
      const reachOf = () => (ent.weaponType === 'bow' || role === 'support' ? 90 : 22);
      // target selection per order: follow = nearest near the player, hold = only what comes within reach of the held spot, guard = stays close, focus = my aim target / boss
      let tgt = null, bd = 1e9; const cand = g.monsters.filter(mo => !mo.dead && !mo.ally && !mo.invuln);
      if (order === 'focus') { const f = g.aimTarget && !g.aimTarget.dead ? g.aimTarget : (g.boss && !g.boss.dead && Math.hypot(g.boss.x - P0.x, g.boss.y - P0.y) < 380 ? g.boss : null); if (f) tgt = f; }
      if (!tgt) { const lim = order === 'hold' ? 70 : order === 'guard' ? 60 : 130; const ox = order === 'hold' && this.mercenary.hold ? this.mercenary.hold.x : ent.x, oy = order === 'hold' && this.mercenary.hold ? this.mercenary.hold.y : ent.y; for (const mo of cand) { const d = Math.hypot(mo.x - ox, mo.y - oy); if (d < lim && d < bd && (order === 'hold' || Math.hypot(mo.x - P0.x, mo.y - P0.y) < 180)) { bd = d; tgt = mo; } } }
      const sp = 64; const move = (tx, ty, stop) => { const dx = tx - ent.x, dy = ty - ent.y, d = Math.hypot(dx, dy); if (d > stop) { const a = Math.atan2(dy, dx); tryMove(g.map, ent, Math.cos(a) * sp * dt, Math.sin(a) * sp * dt, 4); ent.anim = 'walk'; ent.flip = false; ent.dir = dirFromAngle(a); return true; } return false; };
      if (tgt && m.skillCdT <= 0 && Math.hypot(tgt.x - ent.x, tgt.y - ent.y) < 130 && g.mercCast(ent, m, tgt)) { /* signature skill cast */ }
      else if (!tgt && m.skillCdT <= 0 && role === 'support' && P0.hp < P0.maxHp * 0.7) g.mercCast(ent, m, null);
      if (tgt) { if (!move(tgt.x, tgt.y, reachOf())) { ent.anim = 'attack'; ent.flip = false; ent.dir = dirFromAngle(Math.atan2(tgt.y - ent.y, tgt.x - ent.x)); if (ent.atkCd <= 0) { ent.atkCd = role === 'tank' ? 1.0 : 0.8; if (role === 'support') { if (ent.healCd <= 0 && P0.hp < P0.maxHp * 0.8) { ent.healCd = 7; g.healPlayer(Math.round(ent.stats.matk * 1.2 + 10)); g.fx('holy/heal', P0.x, P0.y); } else g.spawnProjectile({ x: ent.x, y: ent.y - 6, a: Math.atan2(tgt.y - ent.y, tgt.x - ent.x), speed: 200, dmg: 1, el: 'holy', life: 0.8, merc: true, sk: { kind: 'projectile', params: { element: 'holy', magic: true } }, attackerOverride: ent }); } else if (ent.weaponType === 'bow') g.spawnProjectile({ x: ent.x, y: ent.y - 6, a: Math.atan2(tgt.y - ent.y, tgt.x - ent.x), speed: 260, dmg: 1, el: 'physical', life: 0.9, arrow: true, size: 2, sk: { kind: 'projectile', params: {} }, attackerOverride: g.mercAttacker(ent) }); else { g.fx('melee/sword-slash', ent.x, ent.y, { angle: Math.atan2(tgt.y - ent.y, tgt.x - ent.x) }); hitMonster(g, tgt, { kind: 'slash', params: { dmg: 1 } }, 1, { attacker: { lvl: ent.lvl, stats: ent.stats, x: ent.x, y: ent.y, element: 'physical' }, noCounter: true }); if (role === 'tank') tgt.aggro = true; } if (g.rnd() < 0.3) { if (addMercExp(m, 1)) refreshStats(); } } } }
      else if (order === 'hold' && this.mercenary.hold) { if (!move(this.mercenary.hold.x, this.mercenary.hold.y, 6)) ent.anim = 'idle'; }
      else if (!move(P0.x - 16, P0.y + 10, order === 'guard' ? 14 : 22)) ent.anim = 'idle';
      if (order !== 'hold' && Math.hypot(P0.x - ent.x, P0.y - ent.y) > 220) { ent.x = P0.x - 12; ent.y = P0.y + 8; } } };
  };
  /** equip an inventory slot item onto the current mercenary (F02). returns {ok, reason?} */
  P.equipMercItem = function (invSlot) {
    const m = this.char.mercenary; const inst = this.char.inv.get(invSlot); if (!m || !inst) return { ok: false, reason: 'none' }; const base = getGameData().ITEM_BY_ID[inst.id]; const r = equipMerc(m, inst, base); if (!r.ok) return r;
    this.char.inv.remove(invSlot, inst.qty || 1); if (r.old && r.old.inst) { const back = this.char.inv.add(r.old.inst); if (back.left > 0) this.dropItem(r.old.inst, this.player.x, this.player.y + 8); } this.mercenary?.refreshStats?.(); this.recalcMercSoon?.(); return { ok: true, slot: r.slot };
  };
  P.unequipMercSlot = function (slot) { const m = this.char.mercenary; if (!m) return false; const it = unequipMerc(m, slot); if (!it) return false; if (it.inst) { const back = this.char.inv.add(it.inst); if (back.left > 0) this.dropItem(it.inst, this.player.x, this.player.y + 8); } this.mercenary?.refreshStats?.(); return true; };
  P.recruitRewardMerc = function (typeId) {
    const c = this.char; if (!(c.rewardMercs || []).includes(typeId)) return { ok: false, reason: 'locked' }; const lvl = Math.max(1, Math.floor(c.lvl * 0.8)); const r = hireMercenary(typeId, { gold: 1e9, lvl, unlockedSpecial: true, rng: this.rnd, contractDays: 14 }); if (!r.ok) return r;
    r.merc.wage = 0; r.merc.cost = 0; c.mercenary = r.merc; this.setMercenary(r.merc); return { ok: true, merc: r.merc };
  };
  // ----- presets (A23 save field; UI in windows.js) -----
  P.savePreset = function (kind) { const c = this.char; c.presets = normalizePresets(c.presets); const s = c.presets.slots.find(x => x.kind === kind); if (!s) return false; s.hotbar = JSON.parse(JSON.stringify(c.hotbar)); s.loadout = c.activeLoadout; s.alloc = { ...c.alloc }; s.savedAt = Math.floor(this.time); return true; };
  P.applyPreset = function (kind) { const c = this.char; c.presets = normalizePresets(c.presets); const s = c.presets.slots.find(x => x.kind === kind); if (!s || !s.hotbar) return false; c.hotbar = JSON.parse(JSON.stringify(s.hotbar)); if (s.loadout != null) c.activeLoadout = s.loadout; this.hud && (this.hud.cache = {}); this.ui.refreshAll(); return true; };
  P.suggestPresetFor = function () { const c = this.char; c.presets = normalizePresets(c.presets); const k = suggestPreset(this.mapDef.kind, !!this.boss && !this.boss.dead); const s = c.presets.slots.find(x => x.kind === k); return s && s.hotbar ? k : null; };
  // ----- save / load ---------------------------------------------------------------------------------------------
  P.setupStorage = function () {
    let storage; try { storage = typeof indexedDB !== 'undefined' ? new IndexedDBStorage({ dbName: 'divine-sins' }) : new MemoryStorage(); } catch (e) { storage = new MemoryStorage(); }
    let settingsStorage; try { settingsStorage = new LocalStorageAdapter(localStorage); } catch (e) { settingsStorage = new MemoryStorage(); }
    this.saves = new SaveManager({ storage, settingsStorage }); this.saves.onStatus(ev => { const T = { saving: 'save.saving', saved: 'save.saved', error: 'save.error', quota: 'save.quota', recovered: 'save.recovered', migrated: 'save.migrated' }; this.saveStatusText = this.t(T[ev.type] || 'save.saved'); this.saveStatusAt = performance.now(); this.hud?.setSaveInd?.(ev.type); if (ev.type === 'error' || ev.type === 'quota') this.ui.toast(this.saveStatusText, 'bad'); });
  };
  P.snapshot = function () {
    const c = this.char, p = this.player; return { char: { name: c.name, cls: c.cls, gender: c.gender === 'female' ? 'female' : 'male', lvl: c.lvl, exp: c.exp, sin: c.sin, alloc: c.alloc, points: c.points, equipment: c.equip.toJSON(), buffs: (c.buffs || []).map(b => ({ ...b, until: b.until != null ? b.until - this.time : null })), paragon: c.paragon, awakened: !!c.awakened }, inventory: c.inv.toJSON(), gold: c.gold, quests: this.qs.toJSON(), codex: c.codex, achievements: this.qs.achievements, skills: { learned: c.skills, sinSkills: c.sinSkills, loadouts: c.loadouts, hotbar: c.hotbar, active: c.activeLoadout },
      world: { mapId: c.mapId, pos: { x: p.x, y: p.y }, hp: p.hp, mp: p.mp, visited: c.visited, waypoints: c.waypoints, pity: c.pity, kills: c.kills, flags: c.flags, sinLvl: c.sinLvl, sinExp: c.sinExp, sinPoints: c.sinPoints || 0, skillPoints: c.skillPoints, mercenary: c.mercenary, bounties: c.bounties, bountyDay: c.bountyDay, playtime: c.playtime, seed: c.seed, sinGauge: this.sinGauge, time: this.time, sim: this.sim?.serialize?.(), market: this.market?.toJSON?.(), guilds: this.guilds?.toJSON?.(), ledger: this.ledger?.toJSON?.(), stats: this.stats, materials: c.materials, rewardMercs: c.rewardMercs || [], presets: c.presets, anomalies: c.anomalies || [], seen: { gold: c.gold, lvl: c.lvl, exp: c.exp, at: Math.floor(this.time) }, checkpoint: this.checkpoint || null, gameVersion: VERSION }, records: { kills: this.stats.kills, deaths: this.stats.deaths, playtime: c.playtime }, flags: { map: c.mapId } };
  };
  P.saveGame = async function (silent) { if (!this.char || this.slot == null) return; const snap = this.snapshot(); snap.meta = { map: this.mapDef.id }; const r = await this.saves.save(this.slot, snap); if (!silent && r.ok) this.ui.toast(this.t('save.saved')); return r; };
  P.autosave = function () { if (!this.char || this.state !== 'play') return; const now = performance.now(); if (this._lastAuto && now - this._lastAuto < 4000) return; this._lastAuto = now; this.saveGame(true); };
  P.loadGame = async function (slot) {
    const r = await this.saves.load(slot); if (!r.ok) { this.ui.toast(this.t('save.loadFail') + ' ' + (r.errors || '').toString().slice(0, 60), 'bad'); return; }
    const d = r.data, D = getGameData(); const w = d.world || {}; const cc = d.char; this.slot = slot; if (r.recovered) this.ui.toast(this.t('save.recovered'), 'good');
    const char = { awakened: !!cc.awakened, v: 1, name: cc.name, cls: cc.cls, gender: cc.gender === 'female' ? 'female' : 'male', sin: cc.sin, lvl: cc.lvl, exp: cc.exp || 0, points: cc.points || 0, alloc: { str: 0, dex: 0, int: 0, vit: 0, ...(cc.alloc || {}) }, inv: Inventory.fromJSON(d.inventory, D), equip: Equipment.fromJSON(cc.equipment, D), gold: d.gold, skills: d.skills?.learned || {}, sinSkills: d.skills?.sinSkills || {}, loadouts: d.skills?.loadouts || [[], [], []], hotbar: d.skills?.hotbar || new Array(10).fill(null), activeLoadout: d.skills?.active || 0, skillPoints: w.skillPoints || 0, sinLvl: w.sinLvl || 1, sinExp: w.sinExp || 0, sinPoints: w.sinPoints || 0, quests: {}, codex: d.codex || {}, visited: w.visited || { town: true }, waypoints: w.waypoints || ['town'], mapId: w.mapId || 'town', pity: w.pity || newPityState(), kills: w.kills || {}, buffs: (cc.buffs || []).map(b => ({ ...b, until: b.until != null ? b.until : null })), playtime: w.playtime || 0, mercenary: w.mercenary || null, achievements: {}, paragon: cc.paragon || { lvl: 0, points: 0, alloc: {} }, materials: w.materials || {}, bounties: w.bounties || [], bountyDay: w.bountyDay, flags: w.flags || {}, seed: w.seed, qsJSON: d.quests, rewardMercs: w.rewardMercs || [], presets: normalizePresets(w.presets), anomalies: w.anomalies || [] };
    { const found = detectAnomalies(d, w.seen); if (found.length) { char.anomalies = recordAnomalies(char.anomalies, found, w.time || 0); console.warn('save anomaly flags (soft, informational)', found); } }
    while (char.hotbar.length < 10) char.hotbar.push(null);
    this.char = char; this.player = this.makePlayer(); this.time = w.time || 0; this.stats = { kills: 0, skillsCast: 0, deaths: 0, drops: 0, ...(w.stats || {}) }; this.sinGauge = w.sinGauge || 0; this.char.buffs = char.buffs.map(b => ({ ...b, until: b.until != null ? this.time + b.until : null }));
    this.checkpoint = w.checkpoint && w.checkpoint.map === char.mapId ? w.checkpoint : null; this.initWorld({ sim: w.sim, market: w.market, guilds: w.guilds, ledger: w.ledger }); this.recalc(); this.loadMap(char.mapId === 'town' || !D.MAP_BY_ID[char.mapId] ? 'town' : char.mapId); if (w.pos && char.mapId !== 'town' && !blocked(this.map, w.pos.x, w.pos.y, 5)) { this.player.x = w.pos.x; this.player.y = w.pos.y; } this.player.hp = Math.min(this.player.maxHp, w.hp || this.player.maxHp); this.player.mp = Math.min(this.player.maxMp, w.mp || this.player.maxMp);
    if (char.mercenary) this.setMercenary(char.mercenary); this.enterPlay();
  };
  P.startNew = function ({ name, cls, sin, slot, gender }) {
    this.slot = slot; this.newChar({ name, cls, sin, gender }); this.player = this.makePlayer(); this.time = 0; this.stats = { kills: 0, skillsCast: 0, deaths: 0, drops: 0 }; this.sinGauge = 0; this.initWorld(); this.recalc(); this.loadMap('town'); this.player.hp = this.player.maxHp; this.player.mp = this.player.maxMp; this.char.flags.tutorial = true; this.enterPlay(true); this.autosave();
  };
  P.enterPlay = function (fresh) {
    this.state = 'play'; this.paused = false; this.ui.screen?.remove(); this.ui.screen = null; this.ui.closeAll(); this.input.enabled = true; this.hud.setVisible(true); this.hud.cache = {}; this.applySettings(); this.ui.refreshAll();
    if (fresh) { (this.char.flags || (this.char.flags = {})).tutorial = 'pending'; this.ui.show('help'); this.announce(this.t('tut.welcome'), '#ffe8a0', this.t('tut.sub')); }
  };
  P.quitToMenu = function () { this.state = 'menu'; this.ui.closeAll(); this.hud.setVisible(false); this.char = null; this.mercenary = null; this.paused = false; this.ui.showScreen('menu'); };
  // ----- simulation tick hooked into frame (world sim, market, guild, mercenary wages) -----------------------------
  /** pays out player market listings that AI traders bought and returns expired ones to the bag (or the stash when full) */
  /** adds an item to the bag; whatever does not fit goes to the stash so nothing is ever lost. returns false when both are full */
  P.giveItemOrStash = function (inst) {
    const inv = this.char.inv; const r = inv.add(inst); if (r && r.ok) return true; if (r && r.added) inst.qty = r.left;
    const j = inv.stash.indexOf(null); if (j < 0) return false; inv.stash[j] = inst; return true;
  };
  P.collectMarketMail = function () {
    const m = this.market; if (!m || !this.char || !m.takePlayerMail) return; const mail = m.takePlayerMail(); if (!mail.gold && !mail.items.length) return;
    if (mail.gold) { this.char.gold += mail.gold; this.ui.toast((this.lang === 'th' ? 'ตลาด: ขายได้ ◈' : 'Market: sold for ◈') + mail.gold, 'good'); }
    for (const it of mail.items) { this.giveItemOrStash(makeInstance(it.itemId, it.qty)); this.ui.toast((this.lang === 'th' ? 'ตลาด: รายการหมดอายุ คืนของแล้ว' : 'Market: listing expired, item returned')); }
  };
  P.worldTick = function (dt) {
    this.simAcc += dt; this.autoT = (this.autoT || 0) + dt; if (this.autoT > 60) { this.autoT = 0; this.autosave(); }
    if (this.simAcc >= 1) { const gs = this.simAcc * 20; this.simAcc = 0; try { this.sim.tick(gs, { playerMap: this.arena?.raid && this.sim.raid ? this.sim.raid.map : this.char.mapId }); this.market.tick(gs); this.guilds.tick(gs, this.rnd); this.collectMarketMail(); this.onSimTick?.(); } catch (e) { console.warn('sim', e); } this.emit('simtick'); }
  };
}
