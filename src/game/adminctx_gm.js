// GM ctx extension: click-driven actions behind AdminService (see systems/admin_gm.js). Installed after setupAdmin.
import { getGameData } from '../systems/data.js';
import { rollItem, makeInstance } from '../systems/loot.js';
import { LEVEL_CAP } from '../systems/stats.js';
import { hireMercenary } from '../systems/mercenary.js';
import * as R from '../systems/rewards.js';
import { makeBoss } from './monsters.js';
import { TS } from './worldgen.js';
import { MERC_CATALOG } from '../systems/mercenary.js';

const EQUIP = ['weapon', 'helmet', 'armor', 'gloves', 'boots', 'belt', 'ring', 'amulet'];
const L = (g, o) => (o && (o[g.lang] || o.en)) || '';

export function extendAdminCtx(g, ctx) {
  const D = () => getGameData(); const meta = () => (g.qs ? R.ensureMeta(g.qs.meta) : null);
  const flags = g.testFlags;
  const here = () => ({ x: g.player.x + 40, y: g.player.y });
  Object.assign(ctx, {
    currency: (kind, amount, set) => {
      const c = g.char, m = meta(); amount = Math.round(amount);
      if (kind === 'gold') { c.gold = Math.max(0, set ? amount : c.gold + amount); return { gold: c.gold }; }
      if (kind === 'arena' || kind === 'hunter') { m.wallet[kind] = Math.max(0, Math.min(999999, set ? amount : m.wallet[kind] + amount)); return { [kind]: m.wallet[kind] }; }
      const type = kind === 'gem' ? 'gem' : 'material'; const list = D().ITEMS.filter(i => i.type === type); let n = 0; const q = Math.max(1, Math.abs(amount));
      if (amount > 0) for (const b of list) { const r = c.inv.add(makeInstance(b.id, q)); if (r && r.left) { g.giveItemOrStash?.(makeInstance(b.id, r.left)); } n++; }
      return { kind, kinds: n, each: q };
    },
    setParagon: (lvl, pts) => { const pg = g.char.paragon || (g.char.paragon = { lvl: 0, points: 0, alloc: {} }); if (lvl != null) pg.lvl = lvl | 0; if (pts != null) pg.points = pts | 0; g.recalc(); return { ...pg, alloc: undefined }; },
    addPoints: (kind, n) => { const c = g.char; n |= 0; if (kind === 'stat') c.points = Math.max(0, (c.points || 0) + n); else if (kind === 'skill') c.skillPoints = Math.max(0, (c.skillPoints || 0) + n); else if (kind === 'sin') c.sinPoints = Math.max(0, (c.sinPoints || 0) + n); else { c.paragon = c.paragon || { lvl: 0, points: 0, alloc: {} }; c.paragon.points = Math.max(0, c.paragon.points + n); } g.recalc(); return { stat: c.points, skill: c.skillPoints, sin: c.sinPoints || 0, paragon: c.paragon?.points || 0 }; },
    skillsAll: mode => {
      const c = g.char, d = D(); const mx = s => s.maxLvl || s.maxLevel || 10;
      if (mode === 'forget') { c.skills = {}; for (const s of d.CLASS_DEFS[c.cls].startSkills || []) c.skills[s] = 1; c.sinSkills = {}; }
      else { for (const s of d.ALL_SKILLS || []) { if (mode === 'class' && s.cls !== c.cls) continue; if (s.cls && s.cls !== c.cls) continue; c.skills[s.id] = mode === 'max' ? mx(s) : Math.max(1, c.skills[s.id] || 0); }
        for (const s of Object.values(d.SIN_SKILLS || {}).flat?.() || []) if (s && s.id && (!s.sin || s.sin === c.sin)) c.sinSkills[s.id] = mode === 'max' ? mx(s) : Math.max(1, c.sinSkills[s.id] || 0); }
      g.recalc(); g.hud && (g.hud.cache = {}); return { skills: Object.keys(c.skills).length, sinSkills: Object.keys(c.sinSkills).length };
    },
    setClass: cls => { if (!D().CLASS_DEFS[cls]) throw new Error('unknown class'); const c = g.char; c.cls = cls; c.skills = {}; for (const s of D().CLASS_DEFS[cls].startSkills || []) c.skills[s] = 1; c.hotbar = new Array(10).fill(null); (D().CLASS_DEFS[cls].startSkills || []).slice(0, 4).forEach((s, i) => c.hotbar[i] = { t: 'skill', id: s }); g._csKey = null; g.recalc(); return { cls }; },
    setSin: sin => { if (!D().SIN_DEFS[sin]) throw new Error('unknown sin'); g.char.sin = sin; g.char.sinSkills = {}; g._csKey = null; g.recalc(); return { sin }; },
    setSinLevel: n => { g.char.sinLvl = n | 0; g.char.sinExp = 0; g.recalc(); return { sinLvl: g.char.sinLvl }; },
    awakenSet: on => { g.char.awakened = !!on; g.recalc(); return { awakened: !!on }; },
    transformSet: on => { const p = g.player; if (on) { p.transformT = 60; } else p.transformT = 0; g.recalc(); return { transformed: !!on }; },
    revive: () => { const p = g.player; p.dead = false; p.hp = p.maxHp; p.mp = p.maxMp; p.sta = p.maxSta; p.iframes = 2; p.status = {}; p.anim = 'idle'; g.ui.close?.('death'); return { hp: p.hp }; },
    unlockAll: what => {
      const d = D(), c = g.char, out = {}; const all = what === 'everything';
      if (all || what === 'maps') { for (const m of d.MAPS) c.visited[m.id] = true; out.maps = Object.keys(c.visited).length; }
      if (all || what === 'waypoints') { for (const m of d.MAPS) if (m.waypoint && !c.waypoints.includes(m.id)) c.waypoints.push(m.id); out.waypoints = c.waypoints.length; }
      if (all || what === 'codex') out.codex = ctx.unlockCodex().entries;
      if (all || what === 'achievements') { for (const a of d.ACHIEVEMENTS) g.qs.achievements[a.id] = g.qs.achievements[a.id] || 1; out.achievements = Object.keys(g.qs.achievements).length; }
      if (all || what === 'titles') { const m = meta(); for (const t of R.titleDefs(d)) m.titles.owned[t.id] = 1; out.titles = Object.keys(m.titles.owned).length; }
      if (all || what === 'quests') { out.quests = ctx.questSet('completeAll').done; }
      if (all || what === 'recipes') { const m = meta(); for (const i of d.ITEMS) if (i.type === 'recipe') m.craft.known[i.id] = 1; out.recipes = Object.keys(m.craft.known).length; }
      g.ui.refreshAll(); return out;
    },
    questSet: (op, id) => {
      const q = g.qs, d = D(); let n = 0; const ids = id ? [id] : q.quests.map(x => x.id);
      for (const qid of ids) { const def = q.def(qid); if (!def) { if (id) throw new Error('unknown quest'); continue; }
        if (op === 'accept') { const r = q.accept(qid, { lvl: 999 }); if (r.ok) n++; }
        else if (op === 'complete' || op === 'completeAll') { delete q.active[qid]; q.claimed[qid] = true; delete q.done[qid]; n++; }
        else { delete q.active[qid]; delete q.claimed[qid]; delete q.done[qid]; n++; } }
      g.ui.refreshAll(); return { op, done: n };
    },
    titleSet: (id, equip) => { const m = meta(); m.titles.owned[id] = 1; if (equip) m.titles.equipped = id; g.recalc(); return { title: id }; },
    spawnItem: o => {
      const b = D().ITEM_BY_ID[o.id]; if (!b) throw new Error('unknown item ' + o.id); const isEq = EQUIP.includes(b.type);
      const inst = isEq ? rollItem(o.id, g.rnd, { lvl: Math.max(b.lvl || 1, 1), forceRarity: o.rarity ?? b.rarity }) : makeInstance(o.id, o.qty || 1, { rarity: o.rarity ?? (b.rarity | 0), lvl: b.lvl || 1 });
      if (isEq) { inst.enh = o.enh || 0; inst.sockets = new Array(o.sockets || 0).fill(null); } inst.gm = true; if (!inst.uid || !isEq) inst.uid = 'gm' + g.rnd.int(0, 2 ** 30).toString(36);
      const qty = isEq ? Math.min(o.qty || 1, 20) : 1; let placed = 0;
      for (let i = 0; i < qty; i++) {
        const it = i === 0 ? inst : { ...inst, uid: 'gm' + g.rnd.int(0, 2 ** 30).toString(36), affixes: inst.affixes.map(a => ({ ...a })), sockets: inst.sockets.slice() };
        if (o.dest === 'equip' && isEq && i === 0) { const r = g.char.equip.equip(it, { char: { ...g.char, lvl: 999 } }); if (r.ok) { if (r.replaced) g.giveItemOrStash(r.replaced); placed++; g.recalc(); continue; } }
        if (o.dest === 'ground') { g.dropItem(it, g.player.x + 24 + i * 6, g.player.y); placed++; continue; }
        if (g.giveItemOrStash(it)) placed++; else g.dropItem(it, g.player.x, g.player.y);
      }
      g.ui.refreshAll(); return { item: o.id, placed, dest: o.dest };
    },
    fillBag: () => { let n = 0; for (const b of D().ITEMS) if (['potion', 'food', 'scroll'].includes(b.type) && (b.lvl || 1) <= 40) { if (g.giveItemOrStash(makeInstance(b.id, Math.min(b.stack || 20, 20), { rarity: b.rarity | 0, lvl: b.lvl || 1, uid: 'gm' + b.id }))) n++; if (n >= 30) break; } g.ui.refreshAll(); return { stacks: n }; },
    spawnMonsters: o => {
      const d = D().MONSTER_BY_ID[o.id]; if (!d) throw new Error('unknown monster ' + o.id); const mu = o.mutation ? (D().MUTATIONS || []).find(m => m.id === o.mutation) : null; if (o.mutation && !mu) throw new Error('unknown mutation'); let n = 0;
      for (let i = 0; i < o.count; i++) { const a = (i / o.count) * Math.PI * 2, r = 60 + (i % 3) * 14; const m = g.spawnMonster(d, g.player.x + Math.cos(a) * r, g.player.y + Math.sin(a) * r, { lvl: o.lvl || undefined, rank: o.rank || undefined, mutation: mu || undefined, noMutation: !mu }); if (m) { m.aggro = true; n++; } }
      return { spawned: n, id: o.id };
    },
    killAll: () => { let n = 0; for (let pass = 0; pass < 4; pass++) { let any = false; for (const m of g.monsters.slice()) { if (m.dead || m.ally) continue; m.hp = 0; g.kill(m); n++; any = true; } if (!any) break; } return { killed: n }; },
    spawnBoss: (id, tier, phase) => { const bd = D().BOSS_BY_ID[id]; if (!bd) throw new Error('unknown boss'); g.setBossTier?.(tier); ctx.startEncounter(id); if (phase > 0) { try { ctx.setBossPhase(phase); } catch (e) { } } return { boss: id, tier, phase }; },
    launchDungeon: (map, mode, diff) => { const def = D().MAP_BY_ID[map]; if (!def || def.kind !== 'dungeon') throw new Error('not a dungeon'); g.ui.closeAll?.(); const ok = g.enterDungeon(map, { mode, diff, mods: [] }); return { launched: !!ok, map, mode, diff }; },
    launchArena: (mode, boss, diff, kind) => { g.ui.closeAll?.(); if (diff) { g.arenaOpts().diff = diff; }
      if (mode === 'boss') { const id = boss || D().BOSSES[0].id; g.startArena('boss', { bossId: id, kind: kind || 'timeattack' }); } else if (mode === 'raid') g.startArena('raid', { force: true }); else g.startArena(mode); return { mode }; },
    storyFlag: (k, on) => { const f = g.char.flags || (g.char.flags = {}); if (on) f[k] = true; else delete f[k]; return { [k]: !!on }; },
    setToggle: (flag, on) => { const T = g.testFlags; if (flag === 'god') T.god = on; else if (flag === 'invisible') T.invisible = on; else if (flag === 'oneHit') { T.oneHit = on; g.recalc(); } else if (flag === 'noclip') T.noclip = on; else if (flag === 'infinite') T.infinite = on; else if (flag === 'noCooldown') { T.cdScale = on ? 0 : 1; for (const k in g.cds) g.cds[k] = 0; } return { flag, on }; },
    setSpeed: m => { g.testFlags.speedMul = m; return { speed: m }; },
    teleportTo: (where, id) => {
      const d = D(); let map = id;
      if (where === 'town') map = 'town'; else if (where === 'boss') { const bd = d.BOSS_BY_ID[id]; const bm = d.MAPS.find(m => m.boss === id); if (!bd) throw new Error('unknown boss'); map = bm?.id || null; if (!map) throw new Error('boss has no room'); }
      const def = d.MAP_BY_ID[map]; if (!def) throw new Error('unknown map'); g.ui.closeAll?.(); g.char.visited[map] = true; g.loadMap(map);
      if (where === 'waypoint' && def.waypoint) { g.player.x = def.waypoint.x * TS; g.player.y = def.waypoint.y * TS; }
      if (where === 'boss') { try { ctx.startEncounter(id); } catch (e) { } } return { map };
    },
    stopEvent: type => { const s = g.sim; const n0 = s.events.length; s.events = type ? s.events.filter(e => e.type !== type) : []; g.refreshWorldMods?.(); return { stopped: n0 - s.events.length }; },
    setTimeOfDay: t => { g.tod = t; return { tod: t }; },
    botSpawn: o => { const s = g.sim; let n = 0; const R0 = g.rnd; for (let i = 0; i < o.count; i++) { const a = s._spawn(R0, o.lvl || Math.max(1, g.char.lvl + ((R0() * 6) | 0) - 3)); if (o.cls) a.cls = o.cls; a.gm = true; a.map = g.mapDef.id; a.goal = null; try { s._initPhase(a, R0); } catch (e) { } a.map = g.mapDef.id; s.adventurers.push(a); n++; } try { g.refreshAmbient?.(true); } catch (e) { } return { spawned: n, total: s.adventurers.length }; },
    botLevel: (id, lvl) => { let n = 0; for (const a of g.sim.adventurers) if (!id || a.id === id) { a.lvl = lvl; a.power = lvl * 10; n++; } return { changed: n }; },
    botRemove: id => { const s = g.sim; const before = s.adventurers.length; s.adventurers = s.adventurers.filter(a => (id ? a.id !== id : !(a.map === g.mapDef.id))); g.npcs = (g.npcs || []).filter(n => !n.adv || !!(id ? n.adv.id !== id : false) || s.adventurers.includes(n.adv)); return { removed: before - s.adventurers.length }; },
    botParty: count => { let n = 0; const near = (g.npcs || []).filter(x => x.adv).sort((a, b) => Math.hypot(a.x - g.player.x, a.y - g.player.y) - Math.hypot(b.x - g.player.x, b.y - g.player.y)); for (const x of near) { if (n >= count) break; if (g.botJoinPlayer) { g.botJoinPlayer(x); n++; } } return { joined: n }; },
    mercHire: (type, lvl) => { if (!MERC_CATALOG.find(m => m.id === type)) throw new Error('unknown mercenary'); const r = hireMercenary(type, { gold: 1e12, lvl, unlockedSpecial: true, rng: g.rnd, contractDays: 30 }); if (!r.ok) throw new Error(r.reason); r.merc.wage = 0; g.char.mercenary = r.merc; g.setMercenary(r.merc); return { merc: type, lvl }; },
    mercSet: (op, v) => { const m = g.char.mercenary; if (!m) throw new Error('no mercenary'); if (op === 'level') m.lvl = Math.max(1, Math.min(100, v | 0)); else if (op === 'loyalty') m.loyalty = Math.min(100, v | 0); else if (op === 'renew') m.contractLeft += 30 * 86400; else { g.char.mercenary = null; g.mercenary = null; } g.mercenary?.refreshStats?.(); return { op }; },
    guildSet: (op, id, v) => {
      const G = g.guilds, me = g.char.name; const pid = G.playerGuildId;
      if (op === 'create') { const r = G.createPlayerGuild(String(v || 'GM Guild'), me, 1e9, 0); if (!r.ok) throw new Error(r.reason); g.char.guild = 'gp'; return { guild: 'gp' }; }
      if (op === 'join') { if (!id || !G.join(id, me)) throw new Error('cannot join'); G.playerGuildId = id; g.char.guild = id; return { guild: id }; }
      if (!pid) throw new Error('no guild'); const gu = G.guilds[pid];
      if (op === 'leave') { delete gu.members[me]; gu.memberCount = Object.keys(gu.members).length; G.playerGuildId = null; g.char.guild = null; return { left: pid }; }
      if (op === 'rank') { gu.members[me] = ['recruit', 'member', 'officer', 'vice', 'leader'].includes(String(v)) ? String(v) : 'leader'; return { rank: gu.members[me] }; }
      if (op === 'funds') { gu.funds = Math.max(0, gu.funds + (+v || 0)); return { funds: gu.funds }; }
      if (op === 'war') { if (!id) throw new Error('pick a guild'); return { war: G.declareWar(pid, id) }; }
    },
    marketTool: (op, id, v) => {
      const m = g.market; if (op === 'clear') { const n = m.listings.length; m.listings = m.listings.filter(l => l.seller === 'player'); return { removed: n - m.listings.length }; }
      if (op === 'price') { if (!id) throw new Error('pick an item'); m.index[id] = v || 1; return { id, index: m.index[id] }; }
      if (op === 'crash' || op === 'boom') { for (const k of Object.keys(m.index)) m.index[k] = (m.index[k] || 1) * (op === 'crash' ? 0.5 : 1.8); return { op }; }
      if (op === 'restock') { try { m.aiTrade?.(g.sim.adventurers.slice(0, 30), g.rnd, {}); } catch (e) { } return { listings: m.listings.length }; }
    },
    saveNow: async () => { const r = await g.saveGame(true); return { ok: !!(r && r.ok) }; },
    resetWorld: () => { const seed = g.char.seed; g.char.seed = (seed || 1) + 1; g.initWorld(); g.refreshAmbient?.(true); return { ok: true }; },
  });
  return ctx;
}

/** prototype hooks that make the GM toggles real (invisible, one-hit, noclip, speed, time of day) */
export function installAdminGm(G) {
  const P = G.prototype; const up = P.updatePlayer, um = P.updateMonsters, rc = P.recalc, dl = P.drawLighting;
  P.updatePlayer = function (dt) {
    const T = this.testFlags; if (!T || !this.player) return up.call(this, dt);
    this.player.noclip = !!T.noclip; const ws = this.wmods;
    if (T.speedMul && T.speedMul !== 1) this.wmods = { ...(ws || {}), speed: ((ws && ws.speed) || 1) * T.speedMul };
    try { return up.call(this, dt); } finally { this.wmods = ws; }
  };
  P.updateMonsters = function (dt) {
    const T = this.testFlags; if (!T?.invisible) return um.call(this, dt);
    const s = this.safe; this.safe = true; for (const m of this.monsters) if (!m.boss) { m.aggro = false; m.wasAggro = false; }
    try { return um.call(this, dt); } finally { this.safe = s; }
  };
  P.recalc = function () {
    rc.apply(this, arguments); const T = this.testFlags; if (T?.oneHit && this.char?.stats) { const st = this.char.stats; st.atk *= 1000; st.matk *= 1000; if (this.player?.stats) { this.player.stats.atk = st.atk; this.player.stats.matk = st.matk; } }
  };
  const TOD = { dawn: '255,170,110,0.18', day: null, dusk: '120,60,110,0.28', night: '8,12,50,0.5' };
  P.drawLighting = function (ctx, cx, cy) { dl.call(this, ctx, cx, cy); const t = TOD[this.tod]; if (t) { ctx.fillStyle = `rgba(${t})`; ctx.fillRect(0, 0, this.W, this.H); } };
}
