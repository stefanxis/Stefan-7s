/* systems/admin.js — AdminService: command router + registered admin commands (GDD §40).
 * NO secret/password in code. "/gm0123" is only a UI trigger; authorization = injected authProvider.
 *
 * API
 *   new AdminService({authProvider, ctxProvider:()=>ctx, env:{mode:'production'|'development', version}, now, auditCap=500})
 *   createDevAuthProvider({devBuild:boolean, isProduction?:()=>boolean}) -> authProvider that allows ONLY when devBuild && not production && session.localAdmin===true
 *   denyAllAuthProvider  (default if none injected -> production safe)
 *   await svc.exec(line, session) -> {ok, output?, action?, denied?, needsConfirm?, token?, prompt?, error?}
 *        routes: /gm0123 (opens menu: action:'open-admin-menu' if permitted) /help /whoami /admin status /admin help /admin run <cmdId> [json-args]
 *   await svc.confirm(token, session) -> result of the confirmed dangerous command
 *   svc.run(cmdId, args, session, {confirmed}) programmatic equivalent; svc.registerCommand({id,category,label,dangerous,touchesSave,run(ctx,args)})
 *   svc.listCommands(session)  (empty for unauthorised) svc.categories  svc.audit (ring buffer)  svc.undo(session)
 *
 * authProvider contract:  check(session, permission:string) -> {allowed:boolean, role?:string, reason?:string}
 *
 * ctx INTERFACE the lead must provide (all optional; missing method -> command reports 'unsupported:<method>'):
 *   Dashboard:   ctx.version() ctx.perf()->{fps,frameMs,memMB} ctx.counts()->{entities,monsters,ai} ctx.saveStatus() ctx.errorSummary()->{errors,warnings}
 *   Player:      ctx.player()->{name,cls,lvl,exp,stats,equipment,inventory,gold} ctx.setLevel(n) ctx.addExp(n) ctx.giveGold(n) ctx.giveItem(id,rarity,qty)
 *                ctx.unlockMaps() ctx.unlockCodex() ctx.healFull() ctx.teleport(mapId,x?,y?) ctx.resetCharacter()
 *   Items:       ctx.createItem(id,rarity,affixIds?) ctx.simulateDrops(monsterId,n)->{counts} ctx.dropRate(monsterId,itemId,n) ctx.clearTestItems() ctx.listUniques()
 *   Monsters:    ctx.spawnMonster(id,x,y,{mutation?,lvl?}) ctx.despawnAll() ctx.setMonsterLevel(n) ctx.aiDebug(on) ctx.forceRespawn() ctx.freezeAI(bool)
 *   Boss/Dungeon:ctx.startEncounter(bossId) ctx.endEncounter() ctx.setBossPhase(n) ctx.hiddenPhase(bool) ctx.bossParts(action:'break'|'restore') ctx.newDungeon(seed,opts)->dungeon
 *                ctx.showDungeonGraph(d) ctx.toggleDungeonFeature(kind:'trap'|'puzzle'|'secret',on) ctx.simulateClear(result:'clear'|'fail')
 *   Combat lab:  ctx.testSkill(id) ctx.setCooldownScale(x) ctx.infiniteResource(bool) ctx.spawnDummy() ctx.damageBreakdown(on) ctx.hitboxOverlay(on) ctx.combatLog(n)->lines
 *   AI world:    ctx.sim() -> WorldSim ; ctx.guildWorld() -> GuildWorld ; ctx.setSimSpeed(x) ctx.pauseSim(bool) ctx.triggerWorldEvent(type) ctx.economyTransactions(n)
 *   World:       ctx.setEvent(type,on) ctx.setWeather(kind) ctx.checkMapConnections()->{ok,errors} ctx.spawnDensity(mapId) ctx.resetInstance()
 *   Economy:     ctx.market() -> Market ; ctx.ledger() -> Ledger ; ctx.simulateTransaction(...) ctx.simulateGuildWar(a,b)
 *   Save:        ctx.saveManager() -> SaveManager ; ctx.slot() ; ctx.saveMeta() ; ctx.backupSave(reason)->Promise<{ok}> (REQUIRED for destructive cmds) ; ctx.restoreBackup()
 *   QA/Perf:     ctx.fpsOverlay(bool) ctx.frameGraph(bool) ctx.renderStats() ctx.particleCount() ctx.assetCache() ctx.lowEndMode(bool) ctx.runScenario(name)
 */
import { hashStr } from '../core/rng.js';
import { SAVE_VERSION } from './save.js';
import { gmCommands } from './admin_gm.js';

export const CATEGORIES = ['Dashboard', 'Player Management', 'Item & Loot Tools', 'Monster Tools', 'Boss & Dungeon Tools', 'Skill & Combat Lab', 'AI World Simulation', 'World & Event Control', 'Economy & Guild', 'Save & Diagnostics', 'QA & Performance'];
const PUBLIC_PERMS = new Set(['whoami']);
export const denyAllAuthProvider = { check: () => ({ allowed: false, reason: 'no-auth-provider' }) };
export function createDevAuthProvider(o = {}) {
  const isProd = o.isProduction || (() => false);
  return { check(session, perm) {
    if (!o.devBuild) return { allowed: false, reason: 'dev-build-flag-off' };
    if (isProd()) return { allowed: false, reason: 'production' };
    if (!session || session.localAdmin !== true) return { allowed: false, reason: 'no-local-admin-session' };
    return { allowed: true, role: 'dev-admin' };
  } };
}
export const need = (ctx, m) => { if (typeof ctx[m] !== 'function') { const e = new Error('unsupported:' + m); e.unsupported = true; throw e; } return ctx[m].bind(ctx); };
export const num = (v, lo, hi, name = 'value') => { const n = Number(v); if (!isFinite(n) || n < lo || n > hi) throw new Error(`${name} must be a number in [${lo},${hi}]`); return n; };
export const str = (v, name = 'value', max = 64) => { if (typeof v !== 'string' || !v || v.length > max || !/^[\w\-:.]+$/.test(v)) throw new Error(`${name} invalid`); return v; };
export const bool = v => v === true || v === 'on' || v === 'true' || v === 1 || v === '1';

function buildCommands() {
  const C = []; const add = (category, id, label, o, run) => C.push({ id, category, label, dangerous: !!o.dangerous, touchesSave: !!o.touchesSave, run });
  const D = CATEGORIES[0], P = CATEGORIES[1], I = CATEGORIES[2], M = CATEGORIES[3], B = CATEGORIES[4], S = CATEGORIES[5], A = CATEGORIES[6], W = CATEGORIES[7], E = CATEGORIES[8], V = CATEGORIES[9], Q = CATEGORIES[10];
  // 1 Dashboard
  add(D, 'dash.version', 'Game version', {}, ctx => ({ version: need(ctx, 'version')() }));
  add(D, 'dash.perf', 'FPS / frame time / memory', {}, ctx => need(ctx, 'perf')());
  add(D, 'dash.counts', 'Entity / monster / AI counts', {}, ctx => need(ctx, 'counts')());
  add(D, 'dash.save', 'Save status', {}, ctx => need(ctx, 'saveStatus')());
  add(D, 'dash.errors', 'Error / warning summary', {}, ctx => need(ctx, 'errorSummary')());
  // 2 Player
  add(P, 'player.inspect', 'View character', {}, ctx => need(ctx, 'player')());
  add(P, 'player.setLevel', 'Set level', { touchesSave: true }, (ctx, a) => need(ctx, 'setLevel')(num(a.level, 1, 100, 'level')));
  add(P, 'player.addExp', 'Add EXP', { touchesSave: true }, (ctx, a) => need(ctx, 'addExp')(num(a.amount, 0, 1e9, 'amount')));
  add(P, 'player.giveGold', 'Add/remove gold (test)', { touchesSave: true }, (ctx, a) => need(ctx, 'giveGold')(num(a.amount, -1e9, 1e9, 'amount')));
  add(P, 'player.giveItem', 'Give item / material', { touchesSave: true }, (ctx, a) => need(ctx, 'giveItem')(str(a.id, 'id'), num(a.rarity == null ? 0 : a.rarity, 0, 6, 'rarity'), num(a.qty == null ? 1 : a.qty, 1, 9999, 'qty')));
  add(P, 'player.unlockMaps', 'Unlock all maps', { touchesSave: true }, ctx => need(ctx, 'unlockMaps')());
  add(P, 'player.unlockCodex', 'Unlock codex', { touchesSave: true }, ctx => need(ctx, 'unlockCodex')());
  add(P, 'player.heal', 'Restore HP/MP', {}, ctx => need(ctx, 'healFull')());
  add(P, 'player.teleport', 'Teleport to map', {}, (ctx, a) => need(ctx, 'teleport')(str(a.map, 'map'), a.x, a.y));
  add(P, 'player.reset', 'Reset test character', { dangerous: true, touchesSave: true }, ctx => need(ctx, 'resetCharacter')());
  // 3 Item & Loot
  add(I, 'item.create', 'Create item (rarity/affix)', { touchesSave: true }, (ctx, a) => need(ctx, 'createItem')(str(a.id, 'id'), num(a.rarity == null ? 0 : a.rarity, 0, 6, 'rarity'), Array.isArray(a.affixes) ? a.affixes.slice(0, 6).map(x => str(x, 'affix')) : []));
  add(I, 'item.drop', 'Drop item on the ground (QA)', {}, (ctx, a) => need(ctx, 'dropItem')(str(a.id, 'id'), num(a.rarity == null ? 0 : a.rarity, 0, 6, 'rarity'), num(a.qty == null ? 1 : a.qty, 1, 99, 'qty')));
  add(I, 'item.simulateDrops', 'Simulate drop table', {}, (ctx, a) => need(ctx, 'simulateDrops')(str(a.monster, 'monster'), num(a.n == null ? 1000 : a.n, 1, 1e6, 'n')));
  add(I, 'item.dropRate', 'Check drop rate', {}, (ctx, a) => need(ctx, 'dropRate')(str(a.monster, 'monster'), str(a.item, 'item'), num(a.n == null ? 10000 : a.n, 1, 1e6, 'n')));
  add(I, 'item.clearTest', 'Clear test items', { dangerous: true, touchesSave: true }, ctx => need(ctx, 'clearTestItems')());
  add(I, 'item.uniques', 'List unique / boss-exclusive items', {}, ctx => need(ctx, 'listUniques')());
  // 4 Monster
  add(M, 'mon.spawn', 'Spawn monster', {}, (ctx, a) => need(ctx, 'spawnMonster')(str(a.id, 'id'), num(a.x == null ? 0 : a.x, -1e5, 1e5, 'x'), num(a.y == null ? 0 : a.y, -1e5, 1e5, 'y'), { mutation: a.mutation ? str(a.mutation, 'mutation') : undefined, lvl: a.lvl != null ? num(a.lvl, 1, 200, 'lvl') : undefined }));
  add(M, 'mon.despawn', 'Despawn all', {}, ctx => need(ctx, 'despawnAll')());
  add(M, 'mon.level', 'Set monster level offset', {}, (ctx, a) => need(ctx, 'setMonsterLevel')(num(a.level, 1, 200, 'level')));
  add(M, 'mon.aiDebug', 'Show aggro/threat/AI state', {}, (ctx, a) => need(ctx, 'aiDebug')(bool(a.on)));
  add(M, 'mon.respawn', 'Force respawn', {}, ctx => need(ctx, 'forceRespawn')());
  add(M, 'mon.freeze', 'Freeze AI', {}, (ctx, a) => need(ctx, 'freezeAI')(bool(a.on)));
  // 5 Boss & Dungeon
  add(B, 'boss.start', 'Start encounter', {}, (ctx, a) => need(ctx, 'startEncounter')(str(a.id, 'boss')));
  add(B, 'boss.end', 'End encounter', {}, ctx => need(ctx, 'endEncounter')());
  add(B, 'story.ending', 'Play the ending cinematic (QA)', {}, (ctx, a) => need(ctx, 'playEnding')(bool(a.hidden)));
  add(B, 'boss.phase', 'Set boss phase', {}, (ctx, a) => need(ctx, 'setBossPhase')(num(a.phase, 0, 20, 'phase')));
  add(B, 'boss.hidden', 'Toggle hidden phase', {}, (ctx, a) => need(ctx, 'hiddenPhase')(bool(a.on)));
  add(B, 'boss.parts', 'Break/restore boss parts', {}, (ctx, a) => need(ctx, 'bossParts')(a.action === 'restore' ? 'restore' : 'break'));
  add(B, 'dungeon.seed', 'Generate dungeon from seed', {}, (ctx, a) => need(ctx, 'newDungeon')(a.seed == null ? 1 : num(a.seed, 0, 2 ** 31, 'seed'), { size: ['small', 'medium', 'large'].includes(a.size) ? a.size : 'medium' }));
  add(B, 'dungeon.graph', 'Show dungeon layout graph', {}, (ctx, a) => need(ctx, 'showDungeonGraph')(a.dungeon));
  add(B, 'dungeon.toggle', 'Toggle trap/puzzle/secret', {}, (ctx, a) => need(ctx, 'toggleDungeonFeature')(['trap', 'puzzle', 'secret'].includes(a.kind) ? a.kind : 'trap', bool(a.on)));
  add(B, 'dungeon.simulate', 'Simulate clear/fail', {}, (ctx, a) => need(ctx, 'simulateClear')(a.result === 'fail' ? 'fail' : 'clear'));
  // 6 Skill & Combat Lab
  add(S, 'lab.skill', 'Test skill', {}, (ctx, a) => need(ctx, 'testSkill')(str(a.id, 'skill')));
  add(S, 'lab.cooldown', 'Cooldown scale', {}, (ctx, a) => need(ctx, 'setCooldownScale')(num(a.scale, 0, 10, 'scale')));
  add(S, 'lab.resource', 'Infinite resource', {}, (ctx, a) => need(ctx, 'infiniteResource')(bool(a.on)));
  add(S, 'lab.dummy', 'Spawn training dummy', {}, ctx => need(ctx, 'spawnDummy')());
  add(S, 'lab.breakdown', 'Damage breakdown overlay', {}, (ctx, a) => need(ctx, 'damageBreakdown')(bool(a.on)));
  add(S, 'lab.hitbox', 'Hitbox/hurtbox/telegraph overlay', {}, (ctx, a) => need(ctx, 'hitboxOverlay')(bool(a.on)));
  add(S, 'lab.log', 'Combat event log', {}, (ctx, a) => need(ctx, 'combatLog')(num(a.n == null ? 50 : a.n, 1, 500, 'n')));
  // 7 AI world sim
  add(A, 'ai.list', 'List AI adventurers', {}, (ctx, a) => { const s = need(ctx, 'sim')(); const n = Math.min(100, a.n == null ? 20 : +a.n); return s.adventurers.slice(0, n).map(x => ({ id: x.id, name: x.name, cls: x.cls, lvl: x.lvl, job: x.job, map: x.map })); });
  add(A, 'ai.inspect', 'Inspect AI personality/memory/goals', {}, (ctx, a) => { const s = need(ctx, 'sim')(); const x = s.adventurers.find(q => q.id === a.id); if (!x) throw new Error('not found'); return { pers: x.pers, goal: x.goal, mem: x.mem, friends: x.friends, rivals: x.rivals }; });
  add(A, 'ai.guilds', 'Guild / faction state', {}, ctx => need(ctx, 'guildWorld')().toJSON());
  add(A, 'ai.speed', 'Sim clock speed', {}, (ctx, a) => need(ctx, 'setSimSpeed')(num(a.x, 0, 100, 'speed')));
  add(A, 'ai.pause', 'Pause/resume sim', {}, (ctx, a) => need(ctx, 'pauseSim')(bool(a.on)));
  add(A, 'ai.event', 'Trigger world event', {}, (ctx, a) => need(ctx, 'triggerWorldEvent')(str(a.type, 'type')));
  add(A, 'ai.econ', 'Economy transactions', {}, (ctx, a) => need(ctx, 'economyTransactions')(num(a.n == null ? 20 : a.n, 1, 200, 'n')));
  // 8 World & Event
  add(W, 'world.teleport', 'Teleport', {}, (ctx, a) => need(ctx, 'teleport')(str(a.map, 'map'), a.x, a.y));
  add(W, 'world.event', 'Enable/disable dynamic event', {}, (ctx, a) => need(ctx, 'setEvent')(str(a.type, 'type'), bool(a.on)));
  add(W, 'world.weather', 'Set weather (test map)', {}, (ctx, a) => need(ctx, 'setWeather')(str(a.kind, 'kind')));
  add(W, 'world.connections', 'Validate map connections', {}, ctx => need(ctx, 'checkMapConnections')());
  add(W, 'world.density', 'Spawn density', {}, (ctx, a) => need(ctx, 'spawnDensity')(str(a.map, 'map')));
  add(W, 'world.reset', 'Reset test instance', { dangerous: true }, ctx => need(ctx, 'resetInstance')());
  // 9 Economy & Guild
  add(E, 'econ.listings', 'Market listings', {}, ctx => { const m = need(ctx, 'market')(); return m.listings.slice(0, 100); });
  add(E, 'econ.supply', 'Supply/demand/price index', {}, (ctx, a) => need(ctx, 'market')().supplyDemand(str(a.item, 'item')));
  add(E, 'econ.simulate', 'Simulate transaction', {}, (ctx, a) => need(ctx, 'simulateTransaction')(a));
  add(E, 'econ.guildFunds', 'Guild funds', {}, ctx => Object.values(need(ctx, 'guildWorld')().guilds).map(g => ({ id: g.id, name: g.name, funds: g.funds, level: g.level })));
  add(E, 'econ.guildWar', 'Simulate guild war', {}, (ctx, a) => need(ctx, 'simulateGuildWar')(str(a.a, 'a'), str(a.b, 'b')));
  add(E, 'econ.sinks', 'Currency sinks / money supply', {}, ctx => { const l = need(ctx, 'ledger')(); return { supply: l.supply, cap: l.cap, minted: l.minted, sunk: l.sunk, byReason: l.byReason }; });
  add(E, 'econ.reset', 'Reset market (economy edit)', { dangerous: true, touchesSave: true }, ctx => need(ctx, 'resetMarket')());
  // 10 Save & Diagnostics
  add(V, 'save.meta', 'Save metadata', {}, ctx => need(ctx, 'saveMeta')());
  add(V, 'save.validate', 'Validate save', {}, async ctx => need(ctx, 'saveManager')().validateSlot(need(ctx, 'slot')()));
  add(V, 'save.backup', 'Create backup', {}, ctx => need(ctx, 'backupSave')('admin-manual'));
  add(V, 'save.restore', 'Restore backup', { dangerous: true, touchesSave: true }, ctx => need(ctx, 'restoreBackup')());
  add(V, 'save.schema', 'Schema version', {}, ctx => ({ version: SAVE_VERSION }));
  add(V, 'save.errors', 'Error log (no secrets)', {}, ctx => need(ctx, 'saveManager')().errorLog.slice(-50));
  add(V, 'save.delete', 'Delete character slot', { dangerous: true, touchesSave: true }, async (ctx, a) => need(ctx, 'saveManager')().remove(num(a.slot, 0, 2, 'slot')));
  // 11 QA & Performance
  add(Q, 'qa.god', 'God mode (invulnerable)', {}, (ctx, a) => need(ctx, 'godMode')(bool(a.on)));
  add(Q, 'qa.fps', 'FPS counter', {}, (ctx, a) => need(ctx, 'fpsOverlay')(bool(a.on)));
  add(Q, 'qa.frameGraph', 'Frame time graph', {}, (ctx, a) => need(ctx, 'frameGraph')(bool(a.on)));
  add(Q, 'qa.render', 'Draw call / render stats', {}, ctx => need(ctx, 'renderStats')());
  add(Q, 'qa.particles', 'Particle count', {}, ctx => need(ctx, 'particleCount')());
  add(Q, 'qa.assets', 'Asset cache status', {}, ctx => need(ctx, 'assetCache')());
  add(Q, 'qa.lowEnd', 'Simulate low-end device', {}, (ctx, a) => need(ctx, 'lowEndMode')(bool(a.on)));
  add(Q, 'qa.scenario', 'Run automated test scenario', {}, (ctx, a) => need(ctx, 'runScenario')(str(a.name, 'name')));
  // WP5 additions (read-only diagnostics unless noted; all go through the same auth/audit/confirm pipeline)
  add(A, 'ai.raid', 'Start world boss raid on current map', {}, ctx => need(ctx, 'startRaid')());
  add(A, 'ai.history', 'World history (latest N)', {}, (ctx, a) => need(ctx, 'worldHistory')(num(a.n == null ? 20 : a.n, 1, 100, 'n')));
  add(W, 'world.state', 'Weather, events, raid, checkpoint state', {}, ctx => need(ctx, 'worldState')());
  add(V, 'save.anomalies', 'Soft anomaly flags recorded for this character', {}, ctx => need(ctx, 'anomalies')());
  add(Q, 'qa.frameStats', 'Frame time statistics (avg/p95/max, last 240 frames)', {}, ctx => need(ctx, 'frameStats')());
  const byName = { player: P, item: I, monster: M, boss: B, lab: S, ai: A, world: W, econ: E, save: V };
  for (const c of gmCommands({ need, num, str, bool, C: byName })) C.push(c);
  return C;
}

export class AdminService {
  constructor(o = {}) {
    this.auth = o.authProvider || denyAllAuthProvider; this.ctxProvider = o.ctxProvider || (() => ({})); this.env = { mode: 'production', version: '0.0.0', ...(o.env || {}) };
    this.now = o.now || (() => Date.now()); this.auditCap = o.auditCap || 500; this.audit = []; this.commands = new Map(); this.categories = CATEGORIES.slice();
    this.pending = new Map(); this._seq = 0; this.undoStack = []; this.confirmTtl = o.confirmTtl || 60000;
    for (const c of buildCommands()) this.registerCommand(c);
  }
  registerCommand(c) {
    if (!c || !c.id || typeof c.run !== 'function' || !CATEGORIES.includes(c.category)) throw new Error('invalid command');
    this.commands.set(c.id, { dangerous: false, touchesSave: false, ...c }); return this;
  }
  _log(session, cmd, args, outcome) {
    this.audit.push({ t: this.now(), who: (session && session.id) || 'anonymous', cmd, args: safeArgs(args), outcome }); if (this.audit.length > this.auditCap) this.audit.shift();
  }
  /** Production: privileged actions are denied unless the provider vouches with verified:true (server/gateway-side check). */
  _check(session, perm) {
    let r; try { r = this.auth.check(session, perm) || { allowed: false }; } catch (e) { r = { allowed: false, reason: 'auth-error' }; }
    if (r.allowed && this.env.mode === 'production' && !PUBLIC_PERMS.has(perm) && r.verified !== true) return { allowed: false, reason: 'production-disabled' };
    return r;
  }
  isAdmin(session) { return this._check(session, 'admin').allowed === true; }
  listCommands(session) { if (!this.isAdmin(session)) return []; return [...this.commands.values()].map(c => ({ id: c.id, category: c.category, label: c.label, dangerous: c.dangerous })); }
  async exec(line, session) {
    line = String(line || '').trim(); if (!line.startsWith('/')) return { ok: false, error: 'not-a-command' };
    const parts = line.slice(1).split(/\s+/); const name = parts[0].toLowerCase();
    if (name === 'gm0123') { const a = this._check(session, 'admin.menu'); this._log(session, 'gm0123', {}, a.allowed ? 'ok' : 'denied:' + (a.reason || '')); return a.allowed ? { ok: true, action: 'open-admin-menu', mode: this.env.mode, warning: 'client-side-save-editable' } : { ok: false, denied: true, error: 'permission-denied' }; }
    if (name === 'whoami') { const a = this._check(session, 'whoami'); return { ok: true, output: { id: session && session.id || 'anonymous', admin: a.allowed === true, role: a.role || 'player', mode: this.env.mode } }; }
    if (name === 'help') { const admin = this.isAdmin(session); return { ok: true, output: ['/help', '/whoami'].concat(admin ? ['/gm0123', '/admin status', '/admin help'] : []) }; }
    if (name === 'admin') {
      const sub = (parts[1] || '').toLowerCase(); const a = this._check(session, 'admin.' + sub);
      if (!a.allowed) { this._log(session, 'admin ' + sub, {}, 'denied:' + (a.reason || '')); return { ok: false, denied: true, error: 'permission-denied' }; }
      if (sub === 'status') { this._log(session, 'admin status', {}, 'ok'); return { ok: true, output: { mode: this.env.mode, version: this.env.version, commands: this.commands.size, audit: this.audit.length, pendingConfirms: this.pending.size } }; }
      if (sub === 'help') return { ok: true, output: [...this.commands.values()].map(c => `${c.id} [${c.category}]${c.dangerous ? ' (dangerous)' : ''}`) };
      if (sub === 'run') { let args = {}; const rest = parts.slice(3).join(' '); if (rest) { try { args = JSON.parse(rest); } catch (e) { return { ok: false, error: 'bad-json-args' }; } } return this.run(parts[2], args, session); }
      return { ok: false, error: 'unknown-subcommand' };
    }
    return { ok: false, error: 'unknown-command' };
  }
  async run(id, args, session, o = {}) {
    args = args && typeof args === 'object' ? args : {};
    const a = this._check(session, 'admin.run'); const cmd = this.commands.get(id);
    if (!a.allowed) { this._log(session, id, args, 'denied:' + (a.reason || '')); return { ok: false, denied: true, error: 'permission-denied' }; }
    if (!cmd) { this._log(session, id, args, 'unknown'); return { ok: false, error: 'unknown-command' }; }
    if (cmd.dangerous && !o.confirmed) {
      const token = 'c' + (++this._seq) + '-' + hashStr(id + this.now() + this._seq).toString(36);
      this.pending.set(token, { id, args, sid: session && session.id, exp: this.now() + this.confirmTtl }); this._prune();
      this._log(session, id, args, 'needs-confirm'); return { ok: false, needsConfirm: true, token, prompt: `Confirm dangerous action: ${cmd.label}` };
    }
    const ctx = this.ctxProvider();
    try {
      if (cmd.touchesSave) { const b = need(ctx, 'backupSave'); const r = await b('before:' + id); if (!r || r.ok === false) { this._log(session, id, args, 'backup-failed'); return { ok: false, error: 'backup-failed' }; } }
      const out = await cmd.run(ctx, args);
      if (out && typeof out.undo === 'function') { this.undoStack.push({ id, undo: out.undo }); if (this.undoStack.length > 10) this.undoStack.shift(); }
      this._log(session, id, args, 'ok'); return { ok: true, output: out && out.undo ? { ...out, undo: undefined } : out };
    } catch (e) { this._log(session, id, args, 'error:' + e.message); return { ok: false, error: e.message, unsupported: !!e.unsupported }; }
  }
  _prune() { const t = this.now(); for (const [k, v] of this.pending) if (v.exp < t) this.pending.delete(k); if (this.pending.size > 20) this.pending.delete(this.pending.keys().next().value); }
  async confirm(token, session) {
    const p = this.pending.get(token);
    const a = this._check(session, 'admin.confirm'); if (!a.allowed) { this._log(session, 'confirm', {}, 'denied'); return { ok: false, denied: true, error: 'permission-denied' }; }
    if (!p || p.exp < this.now() || p.sid !== (session && session.id)) { this.pending.delete(token); return { ok: false, error: 'invalid-or-expired-token' }; }
    this.pending.delete(token); return this.run(p.id, p.args, session, { confirmed: true });
  }
  async undo(session) { if (!this.isAdmin(session)) return { ok: false, denied: true }; const u = this.undoStack.pop(); if (!u) return { ok: false, error: 'nothing-to-undo' }; await u.undo(); this._log(session, 'undo:' + u.id, {}, 'ok'); return { ok: true }; }
}
function safeArgs(a) { try { const t = JSON.stringify(a || {}, (k, v) => /secret|password|token|key/i.test(k) ? '[redacted]' : v); return t.length > 300 ? t.slice(0, 300) + '...' : t; } catch (e) { return '{}'; } }
