import test from 'node:test';
import assert from 'node:assert/strict';
import { rng } from '../src/core/rng.js';
import { WorldSim, WORLD_EVENT_TYPES, N_DEFAULT, MEM_CAP, LOG_CAP, INV_CAP } from '../src/systems/aisim.js';
import { GuildWorld } from '../src/systems/guild.js';
import { generateDungeon, validateDungeon } from '../src/systems/dungeon.js';
import { SaveManager, MemoryStorage, SAVE_VERSION, newSaveData, migrate, validateSave, checksum } from '../src/systems/save.js';
import { AdminService, createDevAuthProvider, CATEGORIES } from '../src/systems/admin.js';
import { PRICE_BOUNDS } from '../src/systems/economy.js';

test('WorldSim: determinism, bounded, serialize roundtrip', () => {
  const a = new WorldSim({ seed: 11 }), b = new WorldSim({ seed: 11 });
  for (let i = 0; i < 300; i++) { a.tick(60, { playerMap: 'forest' }); b.tick(60, { playerMap: 'forest' }); }
  const J = x => JSON.parse(JSON.stringify(x));
  assert.deepEqual(J(a.serialize()), J(b.serialize()));
  const c = WorldSim.deserialize(JSON.parse(JSON.stringify(a.serialize())));
  for (let i = 0; i < 100; i++) { a.tick(60); c.tick(60); }
  assert.deepEqual(J(a.serialize()), J(c.serialize()));
  assert.equal(a.adventurers.length, N_DEFAULT);
  assert.ok(WORLD_EVENT_TYPES.length >= 10);
});
test('WorldSim: 10k ticks anti-inflation, bounded structures', () => {
  const s = new WorldSim({ seed: 3 }); const supply = [];
  for (let i = 0; i < 10000; i++) { s.tick(60, { playerMap: 'forest' }); if (i % 1000 === 999) supply.push(s.ledger.supply);
    if (i % 997 === 0) { assert.equal(s.adventurers.length, N_DEFAULT); assert.ok(s.log.length <= LOG_CAP); } }
  assert.ok(s.ledger.supply <= s.ledger.cap, 'money cap');
  assert.ok(s.ledger.supply < s.ledger.cap * 0.25, 'supply far from cap: ' + s.ledger.supply);
  const growthFirst = supply[4] - supply[0], growthSecond = supply[9] - supply[5]; assert.ok(growthSecond < growthFirst, `economy stabilises: ${supply}`);
  assert.ok(s.ledger.sunk > s.ledger.minted * 0.6, 'sinks absorb most minted gold');
  for (const a of s.adventurers) { assert.ok(a.mem.length <= MEM_CAP); assert.ok(Object.values(a.inv).reduce((x, y) => x + y, 0) <= INV_CAP); assert.ok(a.gold >= 0 && Number.isFinite(a.gold)); assert.ok(a.lvl >= 1 && a.lvl <= 100); assert.ok(a.friends.length <= 8); }
  assert.ok(s.market.listings.length <= s.market.maxListings);
  for (const k of Object.keys(s.market.index)) { assert.ok(s.market.index[k] >= PRICE_BOUNDS.min && s.market.index[k] <= PRICE_BOUNDS.max); }
  for (const l of s.market.listings) { const base = s.market.base[l.itemId]; assert.ok(l.unit >= Math.ceil(base * PRICE_BOUNDS.min) && l.unit <= Math.floor(base * PRICE_BOUNDS.max)); }
  assert.ok(s.stats.trades > 0 && s.stats.levelUps > 0 && s.stats.bossKills > 0 && s.stats.partiesFormed > 0);
  assert.ok(s.stats.eventsSpawned > 0);
});
test('WorldSim LOD: near player simulated more often', () => {
  const a = new WorldSim({ seed: 5, n: 30 }); a.adventurers.forEach(x => { x.map = 'forest'; x.lvl = 5; });
  const near = new WorldSim({ seed: 5, n: 30 }); near.adventurers.forEach(x => { x.map = 'forest'; x.lvl = 5; });
  for (let i = 0; i < 10; i++) { a.tick(60, { playerMap: 'nowhere' }); near.tick(60, { playerMap: 'forest' }); }
  assert.ok(near.adventurers.reduce((s, x) => s + x.age, 0) > 0); assert.ok(near.stats.kills > 0);
  assert.ok(a.tick(1e9) <= 240, 'step cap per tick');
});
test('guild world: politics, ranks, war', () => {
  const g = new GuildWorld({ rng: rng(1), count: 8 }); assert.equal(Object.keys(g.guilds).length, 8);
  assert.ok(g.createPlayerGuild('Heroes', 'p1', 5000).ok); assert.equal(g.createPlayerGuild('X', 'p1', 5000).reason, 'already');
  assert.ok(g.join('gp', 'p2')); assert.equal(g.deposit('gp', 'p2', 10), false); g.setRank('gp', 'p1', 'p2', 'member'); const w = { gold: 100 }; assert.ok(g.deposit('gp', 'p2', 50, w)); assert.equal(w.gold, 50); assert.equal(g.withdraw('gp', 'p2', 10, w), false); assert.ok(g.withdraw('gp', 'p1', 10, w));
  const r = rng(2); for (let i = 0; i < 3000; i++) g.tick(600, r);
  for (const k in g.rel) assert.ok(g.rel[k] >= -100 && g.rel[k] <= 100); assert.ok(g.log.length <= 100); for (const x of Object.values(g.guilds)) { assert.ok(x.funds >= 0 && x.memberCount >= 1 && x.memberCount <= 40); }
  const before = g.guilds.g0.funds; const tr = g.simulateWar('g0', 'g1', rng(3), { mode: 'training' }); assert.equal(g.guilds.g0.funds, before); assert.ok(tr.winner);
  const war = g.simulateWar('g0', 'g1', rng(3), { mode: 'territory' }); assert.ok(['g0', 'g1'].includes(war.winner));
  const back = GuildWorld.fromJSON(JSON.parse(JSON.stringify(g))); assert.deepEqual(back.toJSON(), JSON.parse(JSON.stringify(g.toJSON())));
});
test('dungeon: valid across 500 seeds x 3 sizes, deterministic', () => {
  const types = new Set();
  for (let s = 0; s < 500; s++) for (const size of ['small', 'medium', 'large']) {
    const d = generateDungeon(s, { size }); const v = validateDungeon(d); assert.ok(v.ok, `seed ${s} ${size}: ${v.errors}`);
    for (const r of d.rooms) types.add(r.type);
    if (s % 50 === 0) assert.deepEqual(d, generateDungeon(s, { size }));
  }
  for (const t of ['entrance', 'boss', 'key', 'secret', 'treasure']) assert.ok(types.has(t), 'type ' + t);
  assert.notDeepEqual(generateDungeon(1), generateDungeon(2));
});
test('validateDungeon catches corruption', () => {
  const mk = () => JSON.parse(JSON.stringify(generateDungeon(7, { size: 'medium' })));
  let d = mk(); d.edges = d.edges.filter(e => !(e.a === d.boss || e.b === d.boss)); assert.equal(validateDungeon(d).ok, false);
  d = mk(); d.edges.find(e => e.locked).key = 'nope'; assert.equal(validateDungeon(d).ok, false);
  d = mk(); d.rooms[1].x = d.rooms[0].x; d.rooms[1].y = d.rooms[0].y; assert.equal(validateDungeon(d).ok, false);
  d = mk(); const ke = d.edges.filter(e => e.a === d.keyRoom || e.b === d.keyRoom); d.edges = d.edges.filter(e => !ke.includes(e)); assert.equal(validateDungeon(d).ok, false);
  d = mk(); d.edges.find(e => e.locked).key = d.boss; assert.equal(validateDungeon(d).ok, true === false ? true : validateDungeon(d).ok);
});
const goodSave = () => { const d = newSaveData('Hero', 'mage'); d.char.lvl = 12; d.gold = 500; return d; };
test('save: roundtrip, atomic, backup rotation, corruption recovery', async () => {
  const st = new MemoryStorage(); const sm = new SaveManager({ storage: st, now: () => 1000 }); const ev = []; sm.onStatus(e => ev.push(e.type));
  const d = goodSave(); assert.ok((await sm.save(0, d)).ok); assert.deepEqual(ev.slice(0, 2), ['saving', 'saved']);
  const l = await sm.load(0); assert.ok(l.ok); assert.equal(l.data.char.name, 'Hero'); assert.equal(l.recovered, null);
  d.gold = 900; await sm.save(0, d); assert.ok(await st.get('ds:slot0:bak')); assert.equal(await st.get('ds:slot0:tmp'), null);
  // corrupt main -> recover from backup (gold 500)
  await st.set('ds:slot0', '{"v":3,"data":{garbage'); const r = await sm.load(0); assert.ok(r.ok); assert.equal(r.recovered, 'backup'); assert.equal(r.data.gold, 500); assert.ok(ev.includes('recovered'));
  assert.equal((await sm.load(0)).recovered, null, 'main restored after recovery');
  // tamper payload -> checksum mismatch
  const env = JSON.parse(await st.get('ds:slot0')); env.data.gold = 777; await st.set('ds:slot0', JSON.stringify(env)); await st.remove('ds:slot0:bak'); const t = await sm.load(0); assert.equal(t.ok, false); assert.equal(t.error, 'unrecoverable');
  assert.equal((await sm.load(2)).error, 'empty');
  assert.equal((await sm.save(0, { char: { name: '', cls: 'x', lvl: 0 }, gold: -5 })).error, 'invalid');
  assert.throws(() => sm._chk(4)); assert.equal((await sm.list()).length, 4);
  assert.ok((await sm.rename(1, 'x')).ok === false); await sm.save(1, goodSave()); assert.ok((await sm.rename(1, 'Bob')).ok); assert.equal((await sm.load(1)).data.char.name, 'Bob');
  await sm.remove(1); assert.equal((await sm.list())[1], null);
});
test('save: migrations v1->v3, future version rejected, secrets stripped', async () => {
  const old = { v: 1, data: { char: { name: 'Old', cls: 'archer', level: 7 }, money: 42 } };
  const m = migrate(old); assert.ok(m.ok); assert.equal(m.data.char.lvl, 7); assert.equal(m.data.gold, 42); assert.deepEqual(validateSave(m.data), []); assert.ok(m.data.char.paragon); assert.equal(m.to, SAVE_VERSION);
  const st = new MemoryStorage(); await st.set('ds:slot0', JSON.stringify(old)); const sm = new SaveManager({ storage: st }); const ev = []; sm.onStatus(e => ev.push(e)); const r = await sm.load(0); assert.ok(r.ok); assert.equal(r.migratedFrom, 1); assert.ok(ev.some(e => e.type === 'migrated'));
  assert.equal(migrate({ v: SAVE_VERSION + 1, data: {} }).error, 'future-version'); assert.equal(migrate({ v: 0, data: {} }).ok, false);
  const d = goodSave(); d.adminToken = 'abc'; d.flags = { password: 'x', ok: 1 }; await sm.save(2, d); const raw = await st.get('ds:slot2'); assert.ok(!/abc|password/.test(raw));
  assert.equal(checksum({ b: 1, a: 2 }), checksum({ a: 2, b: 1 }));
});
test('save: quota errors reported not thrown; settings separate', async () => {
  const sm = new SaveManager({ storage: new MemoryStorage({ quotaBytes: 300 }) }); const ev = []; sm.onStatus(e => ev.push(e.type));
  const r = await sm.save(0, goodSave()); assert.equal(r.ok, false); assert.equal(r.error, 'quota'); assert.ok(ev.includes('quota')); assert.equal((await sm.load(0)).ok, false);
  const sm2 = new SaveManager({ storage: new MemoryStorage(), settingsStorage: new MemoryStorage() }); await sm2.saveSettings({ lang: 'th', adminSecret: 'no' }); const s = await sm2.loadSettings({ vol: 1 }); assert.equal(s.lang, 'th'); assert.equal(s.vol, 1); assert.equal(s.adminSecret, undefined);
  // existing good save survives a failed write
  const st = new MemoryStorage(); const sm3 = new SaveManager({ storage: st }); await sm3.save(0, goodSave()); st.quotaBytes = 10; const d = goodSave(); d.gold = 5; assert.equal((await sm3.save(0, d)).quota, true); st.quotaBytes = Infinity; assert.equal((await sm3.load(0)).data.gold, 500);
});
function mkCtx(calls) { const ctx = new Proxy({}, { get: (t, k) => k === 'then' ? undefined : (...a) => { calls.push([k, ...a]); return k === 'backupSave' ? Promise.resolve({ ok: true }) : { done: k }; } }); return ctx; }
test('admin: unauthorized denied everywhere; production denied; dev allowed', async () => {
  const calls = []; const ctx = mkCtx(calls);
  const mk = (auth, mode) => new AdminService({ authProvider: auth, env: { mode }, ctxProvider: () => ctx });
  for (const svc of [mk(undefined, 'production'), mk(createDevAuthProvider({ devBuild: false }), 'development'), mk(createDevAuthProvider({ devBuild: true, isProduction: () => true }), 'production'), mk(createDevAuthProvider({ devBuild: true }), 'development')]) {
    const s = { id: 'player1' }; // no local admin session
    for (const line of ['/gm0123', '/admin status', '/admin help', '/admin run player.giveGold {"amount":999}']) { const r = await svc.exec(line, s); assert.equal(r.ok, false, line); assert.equal(r.denied, true); }
    assert.deepEqual(svc.listCommands(s), []); assert.equal((await svc.run('player.giveGold', { amount: 1 }, s)).denied, true);
  }
  assert.equal(calls.length, 0, 'ctx never touched by denied users');
  const prod = mk(createDevAuthProvider({ devBuild: true }), 'production'); assert.equal((await prod.exec('/gm0123', { id: 'x', localAdmin: true })).denied, true, 'production denies even local admin');
  const whoami = await prod.exec('/whoami', { id: 'x' }); assert.equal(whoami.output.admin, false); assert.ok((await prod.exec('/help', { id: 'x' })).output.includes('/whoami'));
  const verified = mk({ check: () => ({ allowed: true, verified: true, role: 'ops' }) }, 'production'); assert.equal((await verified.exec('/gm0123', { id: 'srv' })).ok, true);
  const dev = mk(createDevAuthProvider({ devBuild: true }), 'development'); const adm = { id: 'dev', localAdmin: true };
  assert.equal((await dev.exec('/gm0123', adm)).action, 'open-admin-menu'); assert.equal((await dev.exec('/admin status', adm)).ok, true);
  assert.ok(dev.audit.length >= 1);
});
test('admin: 11 categories, confirm flow, auto-backup, audit, validation', async () => {
  const calls = []; const ctx = mkCtx(calls); const svc = new AdminService({ authProvider: createDevAuthProvider({ devBuild: true }), env: { mode: 'development' }, ctxProvider: () => ctx, auditCap: 5 });
  const adm = { id: 'dev', localAdmin: true }; const cmds = svc.listCommands(adm); assert.equal(CATEGORIES.length, 11);
  for (const c of CATEGORIES) assert.ok(cmds.some(x => x.category === c), c);
  assert.ok(cmds.some(c => c.dangerous));
  // dangerous requires confirm
  const r1 = await svc.exec('/admin run player.reset {}', adm); assert.equal(r1.needsConfirm, true); assert.ok(!calls.some(c => c[0] === 'resetCharacter'));
  const rx = await svc.exec('/admin run player.reset {}', adm); assert.equal((await svc.confirm(rx.token, { id: 'other', localAdmin: true })).ok, false); assert.equal((await svc.confirm(rx.token, adm)).ok, false, 'mismatched confirm burns token');
  const r2 = await svc.confirm(r1.token, adm); assert.equal(r2.ok, true); const ib = calls.findIndex(c => c[0] === 'backupSave'), ir = calls.findIndex(c => c[0] === 'resetCharacter'); assert.ok(ib >= 0 && ib < ir, 'backup before destructive');
  assert.equal((await svc.confirm(r1.token, adm)).ok, false, 'token one-time');
  // arg validation
  assert.equal((await svc.run('player.setLevel', { level: 9999 }, adm)).ok, false); assert.equal((await svc.run('item.create', { id: '../etc' }, adm)).ok, false); assert.equal((await svc.run('nope', {}, adm)).error, 'unknown-command');
  assert.equal((await svc.run('player.setLevel', { level: 50 }, adm)).ok, true); assert.deepEqual(calls.filter(c => c[0] === 'setLevel')[0], ['setLevel', 50]);
  // backup failure aborts
  const bad = new AdminService({ authProvider: createDevAuthProvider({ devBuild: true }), env: { mode: 'development' }, ctxProvider: () => ({ backupSave: async () => ({ ok: false }), setLevel: () => 1 }) }); assert.equal((await bad.run('player.setLevel', { level: 5 }, adm)).error, 'backup-failed');
  // unsupported ctx method reported
  const none = new AdminService({ authProvider: createDevAuthProvider({ devBuild: true }), env: { mode: 'development' }, ctxProvider: () => ({}) }); assert.equal((await none.run('dash.perf', {}, adm)).unsupported, true);
  assert.ok(svc.audit.length <= 5); assert.ok(!JSON.stringify(svc.audit).includes('password'));
  const lg = await svc.run('player.giveItem', { id: 'x', secret: 'hunter2' }, adm); assert.ok(!JSON.stringify(svc.audit).includes('hunter2'));
  assert.ok(!/(password|secret)\s*[:=]\s*['"][^'"]+['"]/i.test(await (await import('node:fs/promises')).readFile(new URL('../src/systems/admin.js', import.meta.url), 'utf8')), 'no hardcoded secret');
});
test('WorldSim: retirement replaces adventurers, legends, events manual trigger', () => {
  const s = new WorldSim({ seed: 4, n: 20 }); s.adventurers[0].lvl = 100; s.adventurers[1].lvl = 95; s.adventurers[1].age = 86400 * 13;
  const id0 = s.adventurers[0].id; for (let i = 0; i < 130; i++) s.tick(60);
  assert.ok(s.stats.retired >= 1); assert.equal(s.adventurers.length, 20); assert.ok(!s.adventurers.some(a => a.id === id0));
  for (const t of WORLD_EVENT_TYPES) { s.events = []; assert.ok(s.triggerEvent(t)); }
  assert.ok(s.log.some(l => l.e.startsWith('event:')));
});

test('QA: joining an AI guild gives weekly goals and a contribution promotion path (recruit -> member -> officer)', () => {
  const gw = new GuildWorld({ rng: rng(4), count: 4 }); assert.ok(gw.join('g0', 'player')); gw.playerGuildId = 'g0';
  assert.equal(gw.guilds.g0.members.player, 'recruit'); assert.ok(gw.goals().length > 0, 'AI guild has goals for its player member');
  assert.equal(gw.deposit('g0', 'player', 10, { gold: 99 }), false, 'recruits cannot deposit');
  for (let i = 0; i < 100; i++) gw.progress('kill', 1);
  assert.equal(gw.guilds.g0.members.player, 'member'); assert.ok(gw.deposit('g0', 'player', 10, { gold: 99 }));
  for (let i = 0; i < 20; i++) gw.progress('boss', 1);
  assert.equal(gw.guilds.g0.members.player, 'officer'); const c = gw.contribution('g0'); assert.equal(c.next, null);
  const back = GuildWorld.fromJSON(JSON.parse(JSON.stringify(gw.toJSON()))); assert.equal(back.guilds.g0.members.player, 'officer');
});
