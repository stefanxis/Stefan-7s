// GM menu: production denial, audit entries, confirmation + backup order, and the state change of each click-driven action.
import test from 'node:test';
import assert from 'node:assert/strict';
import { rng } from '../src/core/rng.js';
import { setGameData } from '../src/systems/data.js';
import * as ITEMS from '../src/data/items.js'; import * as SKILLS from '../src/data/skills.js'; import * as MONS from '../src/data/monsters.js'; import * as MAPS from '../src/data/maps.js'; import * as QUESTS from '../src/data/quests.js';
import { AdminService, createDevAuthProvider } from '../src/systems/admin.js';
import { extendAdminCtx } from '../src/game/adminctx_gm.js';
import { Inventory, Equipment } from '../src/systems/inventory.js';
import { QuestState } from '../src/systems/quests.js';
import { GuildWorld } from '../src/systems/guild.js';
import { Market, Ledger } from '../src/systems/economy.js';
import { WorldSim } from '../src/systems/aisim.js';
import { tryMove } from '../src/game/worldgen.js';
import { readFileSync } from 'node:fs';

const D = { ...ITEMS, ...SKILLS, ...MONS, ...MAPS, ...QUESTS }; D.BOSS_BY_ID = Object.fromEntries((D.BOSSES || []).map(b => [b.id, b])); D.MONSTER_BY_ID = D.MONSTER_BY_ID || Object.fromEntries(D.MONSTERS.map(m => [m.id, m])); setGameData(D);
function mkGame() {
  const R = rng(5); const calls = [];
  const char = { name: 'T', cls: 'swordsman', sin: 'wrath', lvl: 1, exp: 0, gold: 100, points: 0, skillPoints: 0, sinLvl: 1, sinExp: 0, skills: {}, sinSkills: {}, visited: { town: true }, waypoints: ['town'], codex: {}, flags: {}, hotbar: new Array(10).fill(null), paragon: { lvl: 0, points: 0, alloc: {} }, inv: new Inventory({ slots: 60, stashSlots: 20 }), equip: new Equipment(), mercenary: null, buffs: [] };
  const qs = new QuestState({ data: D }); const ledger = new Ledger({ cap: 1e7 });
  const g = { lang: 'en', rnd: R, char, qs, ledger, market: new Market({ ledger }), guilds: new GuildWorld({ rng: R, ledger, count: 4 }), sim: new WorldSim({ seed: 3, n: 8 }), time: 0, tod: 'auto', testFlags: { cdScale: 1 }, cds: {}, monsters: [], npcs: [], drops: [], mapDef: { id: 'town' },
    player: { x: 100, y: 100, hp: 10, maxHp: 100, mp: 1, maxMp: 50, sta: 1, maxSta: 100, status: {}, dead: true },
    art: {}, ui: { refreshAll() { }, closeAll() { }, close() { } }, hud: { cache: {} }, recalc() { calls.push('recalc'); }, giveItemOrStash(i) { return char.inv.add(i).added > 0; }, dropItem(i) { g.drops.push(i); }, loadMap(id) { g.mapDef = D.MAP_BY_ID[id]; calls.push('loadMap:' + id); }, setMercenary(m) { g.merc = m; },
    spawnMonster(d, x, y, o) { const m = { def: d, id: d.id, x, y, hp: 5, rank: o.rank || d.rank, lvl: o.lvl, mutation: o.mutation, dead: false }; g.monsters.push(m); return m; }, kill(m) { m.dead = true; }, setBossTier(n) { g.bossTier = n; }, saveGame: async () => ({ ok: true }), initWorld() { }, refreshAmbient() { }, enterDungeon(map, cfg) { g.entered = [map, cfg]; return true; }, startArena(mode, x) { g.arenaStarted = [mode, x]; }, arenaOpts() { return (g.ao = g.ao || {}); } };
  const ctx = { startEncounter: id => { g.boss = { id }; return { boss: id }; }, setBossPhase: () => ({}), unlockCodex: () => { for (const m of D.MONSTERS) char.codex['m:' + m.id] = 1; return { entries: Object.keys(char.codex).length }; }, backupSave: async r => { calls.push('backup:' + r); return { ok: true }; }, resetCharacter: () => ({ ok: true }), healFull: () => ({ ok: true }), playEnding: h => ({ hidden: h }) };
  extendAdminCtx(g, ctx); return { g, ctx, calls, char };
}
const mkSvc = (ctx, mode = 'development', auth = createDevAuthProvider({ devBuild: true })) => new AdminService({ authProvider: auth, env: { mode }, ctxProvider: () => ctx });
const adm = { id: 'dev', localAdmin: true };
const GM_IDS = ['player.currency', 'player.setParagon', 'player.points', 'player.skills', 'player.setClass', 'player.setSin', 'player.setSinLevel', 'player.awaken', 'player.transform', 'player.revive', 'player.unlock', 'quest.set', 'title.set', 'item.spawn', 'item.fillBag', 'mon.spawnEx', 'mon.killAll', 'mon.clearMap', 'boss.spawn', 'dungeon.launch', 'arena.launch', 'story.credits', 'story.flag', 'gm.toggle', 'gm.speed', 'world.teleportTo', 'world.eventStop', 'world.time', 'bot.spawn', 'bot.level', 'bot.remove', 'bot.party', 'merc.hire', 'merc.set', 'guild.set', 'econ.market', 'save.now', 'save.resetWorld'];

test('gm: every GM command is registered and denied in production / without a session, ctx untouched', async () => {
  const { ctx, calls } = mkGame(); const dev = mkSvc(ctx); const have = new Set(dev.listCommands(adm).map(c => c.id)); for (const id of GM_IDS) assert.ok(have.has(id), 'registered ' + id);
  const prod = mkSvc(ctx, 'production'); const nobody = mkSvc(ctx, 'development', null);
  for (const [svc, s] of [[prod, adm], [nobody, adm], [dev, { id: 'player' }]]) for (const id of GM_IDS) { const r = await svc.run(id, { amount: 1, kind: 'gold' }, s); assert.equal(r.denied, true, id); assert.ok(svc.audit.at(-1).outcome.startsWith('denied'), 'audited denial'); }
  assert.deepEqual(calls, [], 'no backup / state call for denied users');
});
test('gm: dangerous actions need confirmation and back up first; audit records each action', async () => {
  const { ctx, calls, char } = mkGame(); const svc = mkSvc(ctx);
  const r = await svc.run('player.setClass', { cls: 'mage' }, adm); assert.equal(r.needsConfirm, true); assert.equal(char.cls, 'swordsman'); assert.deepEqual(calls, []);
  const done = await svc.confirm(r.token, adm); assert.equal(done.ok, true); assert.equal(char.cls, 'mage'); assert.ok(calls.findIndex(c => c.startsWith('backup:before:player.setClass')) < calls.indexOf('recalc'), 'backup before change');
  const b = await svc.run('bot.remove', {}, adm); assert.equal(b.needsConfirm, true); const w = await svc.run('save.resetWorld', {}, adm); assert.equal(w.needsConfirm, true);
  await svc.run('player.currency', { kind: 'gold', amount: 5 }, adm); const last = svc.audit.at(-1); assert.equal(last.cmd, 'player.currency'); assert.equal(last.outcome, 'ok'); assert.ok(svc.audit.length >= 5);
  assert.equal((await svc.run('player.currency', { kind: 'hack', amount: 1 }, adm)).ok, false, 'bad enum rejected'); assert.equal((await svc.run('item.spawn', { id: '../x' }, adm)).ok, false);
});
test('gm: player actions change state', async () => {
  const { g, ctx, char } = mkGame(); const svc = mkSvc(ctx); const run = async (id, a) => { const r = await svc.run(id, a, adm); assert.equal(r.ok, true, id + ' ' + r.error); return r; };
  await run('player.currency', { kind: 'gold', amount: 900 }); assert.equal(char.gold, 1000); await run('player.currency', { kind: 'gold', amount: 7, set: true }); assert.equal(char.gold, 7);
  await run('player.currency', { kind: 'arena', amount: 50 }); assert.equal(g.qs.meta.wallet.arena, 50); await run('player.currency', { kind: 'hunter', amount: 9 }); assert.equal(g.qs.meta.wallet.hunter, 9);
  await run('player.currency', { kind: 'gem', amount: 3 }); assert.ok(char.inv.slots.some(s => s && D.ITEM_BY_ID[s.id].type === 'gem'), 'gems in bag');
  await run('player.setParagon', { level: 12, points: 40 }); assert.equal(char.paragon.lvl, 12); assert.equal(char.paragon.points, 40);
  await run('player.points', { kind: 'stat', amount: 15 }); await run('player.points', { kind: 'skill', amount: 4 }); await run('player.points', { kind: 'sin', amount: 3 }); assert.deepEqual([char.points, char.skillPoints, char.sinPoints], [15, 4, 3]);
  await run('player.skills', { mode: 'max' }); const n = Object.keys(char.skills).length; assert.ok(n >= 10, 'learned ' + n); await run('player.skills', { mode: 'forget' }); assert.ok(Object.keys(char.skills).length < n);
  const r1 = await svc.run('player.setSin', { sin: 'greed' }, adm); await svc.confirm(r1.token, adm); assert.equal(char.sin, 'greed'); await run('player.setSinLevel', { level: 25 }); assert.equal(char.sinLvl, 25);
  await run('player.awaken', { on: true }); assert.equal(char.awakened, true); await run('player.transform', { on: true }); assert.ok(g.player.transformT > 0);
  await run('player.revive', {}); assert.equal(g.player.dead, false); assert.equal(g.player.hp, 100);
  await run('player.unlock', { what: 'maps' }); assert.ok(Object.keys(char.visited).length >= D.MAPS.length); await run('player.unlock', { what: 'achievements' }); assert.equal(Object.keys(g.qs.achievements).length, D.ACHIEVEMENTS.length);
  await run('player.unlock', { what: 'titles' }); assert.ok(Object.keys(g.qs.meta.titles.owned).length > 3);
  await run('quest.set', { op: 'completeAll' }); assert.equal(Object.keys(g.qs.claimed).length, g.qs.quests.length); await run('quest.set', { op: 'reset', id: D.QUESTS[0].id }); assert.ok(!g.qs.claimed[D.QUESTS[0].id]); await run('quest.set', { op: 'resetAll' }); assert.equal(Object.keys(g.qs.claimed).length, 0);
  await run('title.set', { id: 'login_30' }); assert.equal(g.qs.meta.titles.equipped, 'login_30'); await run('story.flag', { key: 'boss_any', on: true }); assert.equal(char.flags.boss_any, true);
});
test('gm: item spawner honours quantity, enchant, sockets and destination', async () => {
  const { g, ctx, char } = mkGame(); const svc = mkSvc(ctx); const sword = D.ITEMS.find(i => i.type === 'weapon' && i.rarity >= 4), pot = D.ITEMS.find(i => i.type === 'potion');
  await svc.run('item.spawn', { id: pot.id, qty: 25, dest: 'bag' }, adm); const stack = char.inv.slots.find(s => s && s.id === pot.id); assert.ok(stack && stack.qty === 25 || char.inv.slots.filter(s => s && s.id === pot.id).reduce((a, s) => a + s.qty, 0) === 25);
  await svc.run('item.spawn', { id: sword.id, qty: 1, rarity: 6, enh: 12, sockets: 3, dest: 'equip' }, adm); const w = char.equip.get('weapon'); assert.ok(w, 'equipped'); assert.equal(w.rarity, 6); assert.equal(w.enh, 12); assert.equal(w.sockets.length, 3);
  await svc.run('item.spawn', { id: sword.id, qty: 3, dest: 'ground' }, adm); assert.equal(g.drops.length, 3); await svc.run('item.spawn', { id: sword.id, qty: 2, dest: 'bag' }, adm); assert.equal(char.inv.slots.filter(s => s && s.id === sword.id).length, 2);
  assert.equal((await svc.run('item.spawn', { id: 'nope_item' }, adm)).ok, false); await svc.run('item.fillBag', {}, adm); assert.ok(char.inv.slots.filter(Boolean).length > 5);
});
test('gm: monsters, bosses, world, social and economy actions change state', async () => {
  const { g, ctx, char } = mkGame(); const svc = mkSvc(ctx); const run = async (id, a) => { const r = await svc.run(id, a, adm); assert.equal(r.ok, true, id + ' ' + r.error); return r; };
  const mon = D.MONSTERS[3], mut = D.MUTATIONS.find(m => m.id === 'blazing'); await run('mon.spawnEx', { id: mon.id, count: 6, lvl: 40, rank: 'elite', mutation: 'blazing' }); assert.equal(g.monsters.length, 6); assert.ok(g.monsters.every(m => m.lvl === 40 && m.rank === 'elite' && m.mutation === mut));
  await run('mon.killAll', {}); assert.ok(g.monsters.every(m => m.dead)); await run('boss.spawn', { id: D.BOSSES[0].id, tier: 2 }); assert.equal(g.boss.id, D.BOSSES[0].id); assert.equal(g.bossTier, 2);
  await run('gm.toggle', { flag: 'god', on: true }); await run('gm.toggle', { flag: 'invisible', on: true }); await run('gm.toggle', { flag: 'oneHit', on: true }); await run('gm.toggle', { flag: 'noclip', on: true }); await run('gm.toggle', { flag: 'noCooldown', on: true });
  const T = g.testFlags; assert.ok(T.god && T.invisible && T.oneHit && T.noclip && T.cdScale === 0); await run('gm.speed', { mult: 4 }); assert.equal(T.speedMul, 4); assert.equal((await svc.run('gm.speed', { mult: 100 }, adm)).ok, false);
  const field = D.MAPS.find(m => m.kind === 'field'); await run('world.teleportTo', { where: 'map', id: field.id }); assert.equal(g.mapDef.id, field.id); assert.ok(char.visited[field.id]); await run('world.teleportTo', { where: 'town' }); assert.equal(g.mapDef.id, 'town');
  const bm = D.MAPS.find(m => m.boss); await run('world.teleportTo', { where: 'boss', id: bm.boss }); assert.equal(g.mapDef.id, bm.id); assert.equal(g.boss.id, bm.boss);
  const dm = D.MAPS.find(m => m.kind === 'dungeon'); await run('dungeon.launch', { map: dm.id, mode: 'elite', diff: 'hard' }); assert.deepEqual(g.entered, [dm.id, { mode: 'elite', diff: 'hard', mods: [] }]); assert.equal((await svc.run('dungeon.launch', { map: 'town' }, adm)).ok, false);
  await run('arena.launch', { mode: 'duel', diff: 'hard' }); assert.equal(g.arenaStarted[0], 'duel'); assert.equal(g.ao.diff, 'hard');
  await run('world.time', { tod: 'night' }); assert.equal(g.tod, 'night'); assert.equal((await svc.run('world.time', { tod: 'noon' }, adm)).ok, false);
  g.sim.triggerEvent('plague'); assert.ok(g.sim.events.length > 0); await run('world.eventStop', {}); assert.equal(g.sim.events.length, 0);
  const n0 = g.sim.adventurers.length; await run('bot.spawn', { count: 3, cls: 'mage', lvl: 33 }); assert.equal(g.sim.adventurers.length, n0 + 3); assert.equal(g.sim.adventurers.at(-1).lvl, 33); await run('bot.level', { lvl: 77 }); assert.ok(g.sim.adventurers.every(a => a.lvl === 77));
  await run('merc.hire', { type: 'mercenary_missing'.length ? (await import('../src/systems/mercenary.js')).MERC_CATALOG.find(m => !m.special).id : '', lvl: 9 }); assert.equal(char.mercenary.lvl, 9); await run('merc.set', { op: 'level', value: 30 }); assert.equal(char.mercenary.lvl, 30); await run('merc.set', { op: 'dismiss' }); assert.equal(char.mercenary, null);
  await run('guild.set', { op: 'create', value: 'GMs' }); assert.ok(g.guilds.playerGuildId); const gid = g.guilds.playerGuildId; const f0 = g.guilds.guilds[gid].funds; await run('guild.set', { op: 'funds', value: 500 }); assert.equal(g.guilds.guilds[gid].funds, f0 + 500); await run('guild.set', { op: 'leave' }); assert.equal(g.guilds.playerGuildId, null);
  const id = D.ITEMS[10].id; await run('econ.market', { op: 'price', id, value: 2 }); assert.equal(g.market.index[id], 2); await run('econ.market', { op: 'boom' }); assert.ok(g.market.index[id] > 3);
  assert.equal((await svc.run('save.now', {}, adm)).output.ok, true);
});
test('gm: noclip lets the player pass solid tiles, normal movement does not', () => {
  const m = { w: 4, h: 4, solid: new Uint8Array(16).fill(1) }; const e = { x: 32, y: 32 }; tryMove(m, e, 5, 0, 4); assert.equal(e.x, 32); e.noclip = true; tryMove(m, e, 5, 0, 4); assert.equal(e.x, 37);
});
test('gm: no hardcoded secret in GM sources and production flag path', () => {
  for (const f of ['../src/systems/admin_gm.js', '../src/game/adminctx_gm.js', '../src/ui/c2_admin.js']) assert.ok(!/(password|secret|passwd)\s*[:=]\s*['"][^'"]+['"]/i.test(readFileSync(new URL(f, import.meta.url), 'utf8')), f);
});
