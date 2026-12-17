// Admin ctx implementation (service layer boundary): AdminService commands call these methods; UI never mutates state directly.
import { AdminService, createDevAuthProvider } from '../systems/admin.js';
import { getGameData } from '../systems/data.js';
import { rollItem, rollDrops, makeInstance } from '../systems/loot.js';
import { addExp, LEVEL_CAP } from '../systems/stats.js';
import { generateDungeon, validateDungeon } from '../systems/dungeon.js';
import { DEV_BUILD } from './glue.js';
import { makeBoss } from './monsters.js';
import { TS } from './worldgen.js';
import { versionString } from '../systems/worldfx.js';
import { SAVE_VERSION } from '../systems/save.js';

export function installAdmin(G) {
  const P = G.prototype;
  P.setupAdmin = function () {
    const g = this; g.testFlags = { freezeAI: false, infinite: false, cdScale: 1, hitbox: false, dmgBreakdown: false };
    const ctx = {
      version: () => versionString() + ' (schema ' + SAVE_VERSION + ')', perf: () => ({ fps: Math.round(g.fps), frameMs: Math.round(g.frameT * 10) / 10, memMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : 'n/a' }),
      counts: () => ({ entities: g.monsters.length + g.projectiles.length + g.drops.length, monsters: g.monsters.filter(m => !m.dead).length, ai: g.sim?.adventurers?.length || 0, projectiles: g.projectiles.length, fx: g.fxm.list.length }),
      saveStatus: () => ({ text: g.saveStatusText || 'idle', slot: g.slot }), errorSummary: () => ({ errors: g.errors || 0, warnings: 0, last: g.lastError?.slice(0, 200) }),
      player: () => ({ name: g.char.name, cls: g.char.cls, lvl: g.char.lvl, exp: g.char.exp, stats: g.char.stats, equipment: g.char.equip.toJSON(), inventory: g.char.inv.slots.filter(Boolean).length + ' items', gold: g.char.gold }),
      setLevel: n => { g.char.lvl = Math.max(1, Math.min(LEVEL_CAP, n | 0)); g.char.exp = 0; g.char.points = (g.char.lvl - 1) * 5 - Object.values(g.char.alloc).reduce((a, b) => a + b, 0); g.recalc(); g.player.hp = g.player.maxHp; return { lvl: g.char.lvl }; },
      addExp: n => { g.gainExp(n | 0); return { lvl: g.char.lvl, exp: g.char.exp }; }, giveGold: n => { g.char.gold = Math.max(0, g.char.gold + (n | 0)); return { gold: g.char.gold }; },
      giveItem: (id, rarity, qty) => { const b = getGameData().ITEM_BY_ID[id]; if (!b) throw new Error('unknown item ' + id); const inst = (b.stack > 1 || !['weapon', 'helmet', 'armor', 'gloves', 'boots', 'belt', 'ring', 'amulet'].includes(b.type)) ? makeInstance(id, qty || 1) : rollItem(id, g.rnd, { lvl: b.lvl, forceRarity: rarity ?? b.rarity }); inst.test = true; const r = g.char.inv.add(inst); return r; },
      createItem: (id, rarity) => ctx.giveItem(id, rarity, 1),
      dropItem: (id, rarity, qty) => { const b = getGameData().ITEM_BY_ID[id]; if (!b) throw new Error('unknown item ' + id); const inst = (b.stack > 1 || !['weapon', 'helmet', 'armor', 'gloves', 'boots', 'belt', 'ring', 'amulet'].includes(b.type)) ? makeInstance(id, qty || 1) : rollItem(id, g.rnd, { lvl: b.lvl, forceRarity: rarity ?? b.rarity }); inst.test = true; g.dropItem(inst, g.player.x + 24, g.player.y); return { dropped: id }; },
      godMode: on => { g.testFlags.god = !!on; return { on: !!on }; },
      unlockMaps: () => { for (const m of getGameData().MAPS) { g.char.visited[m.id] = true; if (m.waypoint && !g.char.waypoints.includes(m.id)) g.char.waypoints.push(m.id); } return { maps: Object.keys(g.char.visited).length }; },
      unlockCodex: () => { const D = getGameData(); for (const m of D.MONSTERS) g.char.codex['m:' + m.id] = 1; for (const b of D.BOSSES) g.char.codex['m:' + b.id] = 1; for (const i of D.ITEMS) if (i.rarity >= 2) g.char.codex['i:' + i.id] = 1; return { entries: Object.keys(g.char.codex).length }; },
      healFull: () => { g.player.hp = g.player.maxHp; g.player.mp = g.player.maxMp; g.player.sta = g.player.maxSta; return { ok: true }; },
      teleport: (id, x, y) => { if (!getGameData().MAP_BY_ID[id]) throw new Error('unknown map'); g.loadMap(id); if (x != null) { g.player.x = x * TS; g.player.y = y * TS; } return { map: id }; },
      resetCharacter: () => { const c = g.char; c.lvl = 1; c.exp = 0; c.alloc = { str: 0, dex: 0, int: 0, vit: 0 }; c.points = 0; c.gold = 100; g.recalc(); return { ok: true }; },
      simulateDrops: (mid, n = 500) => { const d = getGameData().MONSTER_BY_ID[mid]; if (!d) throw new Error('unknown monster'); const counts = {}, pity = { sinceRare: 0, sinceEpic: 0, sinceLegendary: 0, recent: [] }; for (let i = 0; i < Math.min(5000, n); i++) for (const it of rollDrops(d, { mf: 0, lvl: d.lvl, data: getGameData() }, g.rnd, pity)) { const k = ['C', 'U', 'R', 'E', 'L', 'M', 'D'][it.rarity]; counts[k] = (counts[k] || 0) + it.qty; } return { counts, n }; },
      dropRate: (mid, iid, n = 1000) => { const d = getGameData().MONSTER_BY_ID[mid]; let hit = 0; const pity = { sinceRare: 0, sinceEpic: 0, sinceLegendary: 0, recent: [] }; for (let i = 0; i < n; i++) if (rollDrops(d, { mf: 0, lvl: d.lvl, data: getGameData() }, g.rnd, pity).some(x => x.id === iid)) hit++; return { rate: hit / n, hit, n }; },
      clearTestItems: () => { let n = 0; g.char.inv.slots.forEach((s, i) => { if (s?.test) { g.char.inv.slots[i] = null; n++; } }); return { removed: n }; }, listUniques: () => getGameData().ITEMS.filter(i => i.rarity >= 5).slice(0, 40).map(i => i.id),
      spawnMonster: (id, x, y, o) => { const m = g.spawnMonsterById(id, (x ?? g.player.x / TS + 3) * (x == null ? 1 : TS) , (y ?? g.player.y / TS) * (y == null ? 1 : TS), o); if (!m) throw new Error('unknown monster ' + id); if (x == null) { m.x = g.player.x + 40; m.y = g.player.y; } return { spawned: id }; },
      despawnAll: () => { const n = g.monsters.length; g.monsters.length = 0; g.boss = null; return { removed: n }; }, setMonsterLevel: n => { for (const m of g.monsters) m.lvl = n; return { n }; }, aiDebug: on => { g.aiDebug = !!on; return { on: !!on }; },
      forceRespawn: () => { let n = 0; for (const r of g.respawnQ) { r.t = 0; n++; } return { queued: n }; }, freezeAI: b => { g.testFlags.freezeAI = !!b; return { frozen: !!b }; },
      startEncounter: id => { const bd = getGameData().BOSS_BY_ID[id]; if (!bd) throw new Error('unknown boss'); const b = makeBoss(g, bd, g.player.x + 90, g.player.y); b.lvl = bd.lvl; g.monsters.push(b); g.boss = b; b.aggro = true; return { boss: id }; },
      playEnding: hidden => { g.ui.show('ending', { sin: g.char.sin, hidden: !!hidden }); return { ok: true, sin: g.char.sin }; },
      endEncounter: () => { if (g.boss) { g.boss.hp = 0; g.kill(g.boss); } return { ok: true }; }, setBossPhase: n => { const b = g.boss; if (!b) throw new Error('no boss'); const ph = b.def.phases[n]; if (!ph) throw new Error('no such phase'); b.hp = b.maxHp * ((ph.hpPct ?? 0.5) - 0.01); return { phase: n }; },
      hiddenPhase: on => ({ unsupported: 'no hidden phase defined' }), bossParts: a => { const b = g.boss; if (!b) throw new Error('no boss'); for (const p of b.parts) p.broken = a === 'break'; return { parts: b.parts.length, action: a }; },
      newDungeon: (seed, o) => { const d = generateDungeon(seed, o); return { ...d, validation: validateDungeon(d) }; }, showDungeonGraph: d => ({ rooms: d.rooms.map(r => r.id + ':' + r.type).join(' '), edges: d.edges.length }), toggleDungeonFeature: (k, on) => ({ k, on }), simulateClear: r => { g.emit('dungeonResult', r); return { result: r }; },
      testSkill: id => { const sk = getGameData().SKILL_BY_ID[id]; if (!sk) throw new Error('unknown skill'); g.char.skills[id] = g.char.skills[id] || 1; const free = g.char.hotbar.findIndex(x => !x); g.char.hotbar[free >= 0 ? free : 9] = { t: 'skill', id }; return { equipped: id }; },
      setCooldownScale: x => { g.testFlags.cdScale = x; for (const k in g.cds) g.cds[k] = 0; return { x }; }, infiniteResource: b => { g.testFlags.infinite = !!b; return { on: !!b }; }, spawnDummy: () => { const d = { id: 'dummy', name: { en: 'Training Dummy', th: 'หุ่นฝึก' }, family: 'construct', biome: 'city', lvl: 1, hp: 1e6, atk: 0, def: 5, spd: 0, ai: 'tank', rank: 'normal', size: 20, look: { body: 'golem', palette: ['#2a1f14', '#5a4630', '#8a6f48', '#b99a68', '#e6d3a0'], seed: 9 }, exp: 0, gold: 0, drops: [] }; getGameData().MONSTER_BY_ID.dummy = d; const m = g.spawnMonster(d, g.player.x + 50, g.player.y, { lvl: 1 }); m.dummy = true; m.def.aggro = 0; m.state = 'idle'; return { dummy: true }; },
      damageBreakdown: on => { g.testFlags.dmgBreakdown = !!on; return { on: !!on }; }, hitboxOverlay: on => { g.testFlags.hitbox = !!on; return { on: !!on }; }, combatLog: n => g.log.slice(-n).map(l => `${l.k} ${l.amt ?? ''} ${l.crit ? 'CRIT' : ''} ${l.el ?? ''}`),
      sim: () => g.sim, guildWorld: () => g.guilds, setSimSpeed: x => { g.simSpeed = x; return { x }; }, pauseSim: b => { g.simPaused = !!b; return { paused: !!b }; }, triggerWorldEvent: t => { g.sim.triggerEvent(t); return { event: t }; }, economyTransactions: n => (g.market.log || []).slice(-n),
      setEvent: (t, on) => { if (on) g.sim.triggerEvent(t); return { t, on }; }, setWeather: k => { g.setWeatherKind(k); return { k, mods: g.wmods }; }, checkMapConnections: () => { const D = getGameData(), errors = []; for (const m of D.MAPS) for (const c of m.connections || []) { const o = D.MAP_BY_ID[c.to]; if (!o) errors.push(m.id + '->' + c.to + ' missing'); else if (!(o.connections || []).some(x => x.to === m.id)) errors.push(m.id + '<->' + c.to + ' asymmetric'); } return { ok: !errors.length, errors }; }, spawnDensity: id => { const m = getGameData().MAP_BY_ID[id]; return { density: m.density, size: m.w * m.h }; }, resetInstance: () => { g.loadMap(g.mapDef.id); return { ok: true }; },
      market: () => g.market, ledger: () => g.ledger, simulateTransaction: () => ({ ok: true }), simulateGuildWar: (a, b) => g.guilds.simulateWar(a, b, g.rnd, { mode: 'training' }),
      saveManager: () => g.saves, slot: () => g.slot, saveMeta: () => ({ slot: g.slot, name: g.char.name }), backupSave: async reason => { const r = await g.saveGame(true); return { ok: !!(r && r.ok), reason }; }, restoreBackup: async () => { const r = await g.saves.restoreBackup(g.slot); return r; },
      fpsOverlay: b => { g.settings.fpsCounter = !!b; return { on: !!b }; }, frameGraph: b => { g.diag = g.diag || {}; g.diag.graph = !!b; return { on: !!b, stats: ctx.frameStats() }; }, frameStats: () => { const f = (g.frameLog || []).slice(); if (!f.length) return { samples: 0 }; const so = f.slice().sort((a, b) => a - b); const avg = f.reduce((a, b) => a + b, 0) / f.length; return { samples: f.length, avgMs: +avg.toFixed(2), p95Ms: +so[Math.floor(so.length * 0.95)].toFixed(2), maxMs: +so[so.length - 1].toFixed(2), fps: +(1000 / avg).toFixed(1), spark: f.slice(-60).map(v => ' .:-=+*#%@'[Math.min(9, Math.floor(v / 4))]).join('') }; }, startRaid: () => { const ok = g.sim.startRaid(g.mapDef.id, {}); if (ok) g.setupRaidBoss(); return { started: !!ok, map: g.mapDef.id, boss: g.mapDef.boss || null }; }, worldHistory: n => g.sim.history(n), worldState: () => ({ map: g.mapDef.id, weather: g.wmods, eventMods: g.emods, events: g.sim.events, raid: g.sim.raid && { map: g.sim.raid.map, hpPct: Math.round(g.sim.raidHp() / g.sim.raid.maxHp * 100), playerShare: g.sim.raid.playerDmg / g.sim.raid.maxHp }, checkpoint: g.checkpoint || null, ambient: g.npcs.filter(n => n.adv).map(n => n.adv.name) }), anomalies: () => ({ flags: g.char.anomalies || [], note: 'soft flags: recorded for QA, never punished' }), renderStats: () => ({ tiles: g.map.w * g.map.h, props: g.map.props.length, fx: g.fxm.list.length, drawCalls: g.lastDrawCalls ?? 'n/a (run qa.frameGraph on first)', lowEnd: !!g.lowEnd }), particleCount: () => g.fxm.list.length, assetCache: () => ({ sheets: Object.keys(g.sheets).length, props: Object.keys(g.propCache).length }), lowEndMode: b => { g.lowEnd = !!b; g.settings.quality = b ? 'low' : 'high'; g.settings.particles = b ? 0.5 : 1; g.applySettings(); return { low: !!b, note: b ? 'quality low, particles 50%, render capped to half frame-rate' : 'restored' }; },
      runScenario: name => { if (name === 'stress') { const D = getGameData(); const pool = (g.mapDef.monsters || []).map(i => D.MONSTER_BY_ID[i]).filter(Boolean); for (let i = 0; i < 60 && pool.length; i++) g.spawnMonster(pool[i % pool.length], g.player.x + (g.rnd() - 0.5) * 300, g.player.y + (g.rnd() - 0.5) * 200); return { spawned: 60 }; } return { unsupported: name, available: ['stress'] }; },
    };
    this.adminCtx = ctx;
    this.admin = new AdminService({ authProvider: createDevAuthProvider({ devBuild: DEV_BUILD, isProduction: () => false }), ctxProvider: () => ctx, env: { mode: DEV_BUILD ? 'development' : 'production', version: '0.1.0-dev' } });
    // Local developer session: granted only because DEV_BUILD is true in this local build; no secret exists client-side.
    this.adminSession = { id: 'local-dev', localAdmin: DEV_BUILD };
    this.on('autosave', () => { });
  };
  // typed chat: shows in the log panel, as a bubble over the player, and nearby bots may answer
  P.sendChat = function (text) {
    text = String(text).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 80); if (!text) return;
    const nm = this.char?.name || 'Hero'; this.msgLog?.push('chat', '[' + nm + '] ' + text, '#ffffff', this.time);
    this.player.say = { text, t: 0, dur: 3 + text.length * 0.06 };
    const near = (this.npcs || []).filter(n => n.adv && Math.hypot(n.x - this.player.x, n.y - this.player.y) < 220 && !(n.sayCd > 0));
    if (near.length) { const n = near[Math.floor(this.rnd() * near.length)]; setTimeout(() => { if (this.npcs?.includes(n) && n.adv) { n.sayCd = 0; this.botSay?.(n, this.rnd() < 0.5 ? 'hello' : 'chat'); } }, 900 + this.rnd() * 1200); }
  };
  P.runCommand = async function (line) {
    const ui = this.ui; if (!line.startsWith('/')) { this.sendChat(line); return; }
    const r = await this.admin.exec(line, this.adminSession);
    if (r.action === 'open-admin-menu') { ui.show('admin'); return; }
    if (r.denied) { ui.toast(this.t('adm.denied') + (r.reason ? ' (' + r.reason + ')' : ''), 'bad'); return; }
    const out = typeof r.output === 'string' ? r.output : JSON.stringify(r.output ?? r.error ?? r); ui.toast(out.slice(0, 220), r.ok === false ? 'bad' : '');
    if (r.needsConfirm) ui.confirm(r.prompt || 'Confirm?', async () => ui.toast(JSON.stringify(await this.admin.confirm(r.token, this.adminSession)).slice(0, 200)), { danger: true });
  };
}
