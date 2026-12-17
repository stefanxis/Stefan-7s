/* systems/guild.js — player + AI guilds, politics, war sim.
 * API: new GuildWorld({rng, ledger?, count=8}) 
 *   createPlayerGuild(name, founderId, gold)->{ok,guild}  join(guildId,memberId) leave setRank(guildId,actorId,targetId,rank) deposit/withdraw(guildId,actorId,amt)
 *   relation(a,b) -3..: -100..100 ; setRelation; tick(dt, rngFn) politics: alliances, rivalries, betrayal, rebellion, leader change, expansion
 *   declareWar(a,b,{mode}) ; simulateWar(aId,bId,rngFn,{mode,difficulty})->{winner,score,rewards}; training mode doesn't change relations
 *   toJSON()/GuildWorld.fromJSON(o)   RANKS, PERMS, GUILD_LEVEL_FUNDS
 */
import { clamp } from './data.js';
import { hashStr } from '../core/rng.js';
export const RANKS = ['recruit', 'member', 'officer', 'vice', 'leader'];
export const PERMS = { recruit: [], member: ['deposit'], officer: ['deposit', 'invite', 'kick-recruit'], vice: ['deposit', 'invite', 'kick', 'withdraw-small'], leader: ['deposit', 'invite', 'kick', 'withdraw', 'promote', 'declare-war', 'disband'] };
export const GUILD_LEVEL_FUNDS = lvl => 1000 * lvl * lvl;
export const MAX_GUILDS = 24; export const MAX_MEMBERS = 40;
const NAMES = ['Iron Covenant', 'Ash Wardens', 'Crimson Veil', 'Gilded Hand', 'Pale Lanterns', 'Thorn Pact', 'Hollow Choir', 'Ember Court', 'Frost Syndicate', 'Sunken Oath', 'Gale Riders', 'Bone Lords'];
export const PROMOTE_AT = { member: 100, officer: 600 };
export const GOAL_PERIOD = 86400; // one in-game week of guild goals (about 72 real minutes at the world clock)
export const GOAL_KINDS = { kill: { name: { en: 'Slay monsters', th: 'สังหารมอนสเตอร์' }, base: 60 }, boss: { name: { en: 'Defeat bosses', th: 'ปราบบอส' }, base: 2 }, fund: { name: { en: 'Deposit to guild funds', th: 'ฝากเงินเข้ากองทุนกิลด์' }, base: 2000 }, war: { name: { en: 'Win guild wars', th: 'ชนะสงครามกิลด์' }, base: 1 } };
export const TERRITORY_INFO = { 'town-gate': { en: 'Town Gate', th: 'ประตูเมือง', income: 40 }, 'forest-edge': { en: 'Forest Edge', th: 'ชายป่า', income: 30 }, 'dust-mine': { en: 'Dust Mine', th: 'เหมืองฝุ่น', income: 55 }, 'frozen-pass': { en: 'Frozen Pass', th: 'ช่องเขาน้ำแข็ง', income: 45 }, 'bog-crossing': { en: 'Bog Crossing', th: 'ทางข้ามหนอง', income: 35 }, 'ember-ridge': { en: 'Ember Ridge', th: 'สันเขาเพลิง', income: 60 }, 'ruin-square': { en: 'Ruin Square', th: 'ลานซากปรัก', income: 50 }, 'crypt-door': { en: 'Crypt Door', th: 'ประตูสุสาน', income: 70 }, 'mist-harbor': { en: 'Mist Harbor', th: 'ท่าเรือหมอก', income: 45 }, 'sun-ruins': { en: 'Sun Ruins', th: 'ซากสุริยะ', income: 65 }, 'iron-bridge': { en: 'Iron Bridge', th: 'สะพานเหล็ก', income: 50 }, 'moon-well': { en: 'Moon Well', th: 'บ่อจันทรา', income: 55 } };
const LEADERS = ['Varric', 'Selene', 'Dorn', 'Ilyana', 'Thane', 'Morwen', 'Kaelen', 'Brisa', 'Oswin', 'Talia', 'Rurik', 'Nadia'];
const TERR = ['town-gate', 'forest-edge', 'dust-mine', 'frozen-pass', 'bog-crossing', 'ember-ridge', 'ruin-square', 'crypt-door', 'mist-harbor', 'sun-ruins', 'iron-bridge', 'moon-well'];

export class GuildWorld {
  constructor(o = {}) {
    this.guilds = {}; this.rel = {}; this.wars = []; this.territory = {}; this.log = []; this.time = 0; this.playerGuildId = null; this.ledger = o.ledger || null;
    this.sinceWar = 0; this.alliances = {}; this.goalWeek = -1; this.leaderLog = [];
    if (o.rng) for (let i = 0; i < (o.count || 8); i++) this._mkAI(o.rng, i);
    this._initRel(o.rng);
  }
  _mkAI(r, i) {
    const id = 'g' + i; const n = NAMES[i % NAMES.length] + (i >= NAMES.length ? ' ' + (1 + Math.floor(i / NAMES.length)) : '');
    this.guilds[id] = { id, name: n, ai: true, level: r.int(1, 5), funds: r.int(500, 5000), members: {}, memberCount: r.int(8, 30), leader: 'L' + id, ambition: r.range(0, 1), honor: r.range(0, 1), rep: 0, wins: 0, losses: 0, leaderName: r.pick(LEADERS) };
    this.guilds[id].members[this.guilds[id].leader] = 'leader';
    const t = TERR[i % TERR.length]; this.territory[t] = id; if (i === 0) for (const k of TERR) if (!(k in this.territory)) this.territory[k] = null;
  }
  _initRel(r) { const ids = Object.keys(this.guilds); for (const a of ids) for (const b of ids) if (a < b) this.rel[a + '|' + b] = r ? r.int(-30, 30) : 0; }
  _k(a, b) { return a < b ? a + '|' + b : b + '|' + a; }
  relation(a, b) { return a === b ? 100 : (this.rel[this._k(a, b)] || 0); }
  setRelation(a, b, v) { this.rel[this._k(a, b)] = clamp(Math.round(v), -100, 100); }
  _log(e) { this.log.push({ t: this.time, ...e }); if (this.log.length > 150) this.log.shift(); }
  createPlayerGuild(name, founderId, gold = 0, cost = 1000) {
    if (this.playerGuildId) return { ok: false, reason: 'already' }; if (gold < cost) return { ok: false, reason: 'gold', cost };
    if (Object.keys(this.guilds).length >= MAX_GUILDS) return { ok: false, reason: 'full' };
    const id = 'gp'; this.guilds[id] = { id, name: String(name).slice(0, 24), ai: false, level: 1, funds: 0, members: { [founderId]: 'leader' }, memberCount: 1, leader: founderId, ambition: 0.5, honor: 0.5, rep: 0, wins: 0, losses: 0, goals: [{ id: 'recruit5', target: 5, done: false }, { id: 'fund5000', target: 5000, done: false }], weekly: [], weeklyWeek: -1, leaderName: String(founderId) };
    this._rollGoals(this.guilds[id]);
    this.playerGuildId = id; for (const o of Object.keys(this.guilds)) if (o !== id) this.setRelation(id, o, 0);
    if (this.ledger) this.ledger.sink(cost, 'guild-create'); return { ok: true, guild: this.guilds[id], cost };
  }
  join(gid, mid) { const g = this.guilds[gid]; if (!g || g.memberCount >= MAX_MEMBERS) return false; if (!g.members[mid]) { g.members[mid] = 'recruit'; g.memberCount++; } return true; }
  leave(gid, mid) { const g = this.guilds[gid]; if (!g || !g.members[mid]) return false; if (g.leader === mid) return false; delete g.members[mid]; g.memberCount--; return true; }
  /** leader only: dissolves a player guild. Territory is freed, relations/wars/alliances are cleaned up, funds go back to the wallet. */
  disband(gid, actor, wallet) {
    const g = this.guilds[gid]; if (!g || g.ai || !this.can(gid, actor, 'disband')) return { ok: false };
    const funds = Math.floor(g.funds || 0); if (wallet) wallet.gold += funds;
    delete this.guilds[gid];
    for (const k of Object.keys(this.rel)) if (k.split('|').includes(gid)) delete this.rel[k];
    for (const k of Object.keys(this.alliances)) if (k.split('|').includes(gid)) delete this.alliances[k];
    for (const t of Object.keys(this.territory)) if (this.territory[t] === gid) this.territory[t] = null;
    this.wars = this.wars.filter(w => w.a !== gid && w.b !== gid);
    if (this.playerGuildId === gid) this.playerGuildId = null;
    this._log({ e: 'disband', g: gid }); return { ok: true, refund: funds };
  }
  can(gid, actor, perm) { const g = this.guilds[gid]; const r = g && g.members[actor]; return !!r && PERMS[r].includes(perm); }
  setRank(gid, actor, target, rank) { const g = this.guilds[gid]; if (!this.can(gid, actor, 'promote') || !g.members[target] || !RANKS.includes(rank) || rank === 'leader') return false; g.members[target] = rank; return true; }
  deposit(gid, actor, amt, wallet) { const g = this.guilds[gid]; if (!this.can(gid, actor, 'deposit') || amt <= 0 || (wallet && wallet.gold < amt)) return false; if (wallet) wallet.gold -= amt; g.funds += amt; this._lvl(g); this.progress('fund', amt, gid); return true; }
  withdraw(gid, actor, amt, wallet) { const g = this.guilds[gid]; if (!this.can(gid, actor, 'withdraw') || amt <= 0 || g.funds < amt) return false; g.funds -= amt; if (wallet) wallet.gold += amt; return true; }
  _lvl(g) { while (g.level < 10 && g.funds >= GUILD_LEVEL_FUNDS(g.level + 1)) g.level++; }
  declareWar(a, b, o = {}) { if (this.wars.length >= 6 || this.wars.some(w => this._k(w.a, w.b) === this._k(a, b))) return false; this.wars.push({ a, b, mode: o.mode || 'skirmish', t: this.time }); this._log({ e: 'war-declared', a, b }); return true; }
  /** war result by strength (members, level, funds, ambition) + noise; training doesn't alter relation/funds */
  simulateWar(aId, bId, rngFn, o = {}) {
    const A = this.guilds[aId], B = this.guilds[bId]; if (!A || !B) return null;
    const mode = o.mode || 'skirmish'; const diff = o.difficulty || 1;
    const str = (g, mult = 1) => (g.memberCount * (1 + g.level * 0.15) + Math.sqrt(g.funds) * 0.2) * mult;
    const sa = str(A) * rngFn.range(0.8, 1.2), sb = str(B) * (B.ai ? diff : 1) * rngFn.range(0.8, 1.2);
    const winner = sa >= sb ? aId : bId; const loser = winner === aId ? bId : aId; const score = [Math.round(sa), Math.round(sb)];
    const rewards = mode !== 'training' ? this.applyWarResult(aId, bId, winner, { mode, rngFn }) : { rep: 0, funds: 0, territory: null };
    return { winner, loser, score, rewards, mode };
  }
  /** apply the consequences of a finished war (numeric sim OR a playable arena match). winner/loser ids; returns {rep,funds,territory} */
  applyWarResult(aId, bId, winner, o = {}) {
    const mode = o.mode || 'skirmish'; const loser = winner === aId ? bId : aId; const rngFn = o.rngFn; const rewards = { rep: 20, funds: 0, territory: null };
    const W = this.guilds[winner], L = this.guilds[loser]; if (!W || !L) return rewards;
    const loot = Math.min(L.funds * 0.1, 2000); L.funds -= loot; W.funds += loot; rewards.funds = Math.floor(loot); this._lvl(W);
    W.wins++; L.losses++; W.rep += 20; L.rep -= 10; L.memberCount = Math.max(3, L.memberCount - (rngFn ? rngFn.int(0, 3) : 1));
    this.setRelation(aId, bId, this.relation(aId, bId) - 25); delete this.alliances[this._k(aId, bId)];
    if (mode === 'territory') { const t = o.territory || Object.keys(this.territory).find(k => this.territory[k] === loser); if (t && this.territory[t] === loser) { this.territory[t] = winner; rewards.territory = t; this._log({ e: 'territory-captured', g: winner, from: loser, t }); } }
    this.wars = this.wars.filter(w => this._k(w.a, w.b) !== this._k(aId, bId));
    this._log({ e: 'war-result', winner, loser, mode }); if (!W.ai) this.progress('war', 1, winner); return rewards;
  }
  /** clean API for a playable guild war: describe the opponent, then report the result */
  warSetup(playerGid, enemyId, o = {}) {
    const P = this.guilds[playerGid], E = this.guilds[enemyId]; if (!P || !E) return null; const diff = o.difficulty || 1; const str = g => g.memberCount * (1 + g.level * 0.15) + Math.sqrt(g.funds) * 0.2;
    const mode = o.mode || 'skirmish'; const target = mode === 'territory' ? (o.territory || Object.keys(this.territory).find(k => this.territory[k] === enemyId) || null) : null;
    return { player: { id: P.id, name: P.name, strength: str(P) }, enemy: { id: E.id, name: E.name, leader: E.leaderName, strength: str(E) * diff, members: E.memberCount, level: E.level }, mode, difficulty: diff, territory: target, relation: this.relation(playerGid, enemyId), ratio: str(P) / Math.max(1, str(E) * diff) };
  }
  reportWar(playerGid, enemyId, playerWon, o = {}) { if (o.mode === 'training') return { winner: playerWon ? playerGid : enemyId, rewards: { rep: 0, funds: 0, territory: null }, mode: 'training' }; const winner = playerWon ? playerGid : enemyId; return { winner, loser: playerWon ? enemyId : playerGid, mode: o.mode || 'skirmish', rewards: this.applyWarResult(playerGid, enemyId, winner, { mode: o.mode || 'skirmish', territory: o.territory }) }; }
  // ---- guild goals (rotating weekly) ----
  _rollGoals(g) {
    const week = Math.floor(this.time / GOAL_PERIOD); if (g.weeklyWeek === week && g.weekly && g.weekly.length) return false; g.weeklyWeek = week;
    const kinds = Object.keys(GOAL_KINDS); const h = hashStr(g.id + ':' + week); const pick = []; for (let i = 0; i < 3; i++) pick.push(kinds[(h + i * 7 + (h >> 3)) % kinds.length]); const uniq = [...new Set(pick)]; for (const k of kinds) if (uniq.length < 3 && !uniq.includes(k)) uniq.push(k);
    const lvlMul = 1 + (g.level - 1) * 0.4; g.weekly = uniq.slice(0, 3).map(k => { const target = Math.max(1, Math.round(GOAL_KINDS[k].base * lvlMul)); return { id: k + ':' + week, kind: k, target, progress: 0, done: false, claimed: false, reward: { funds: Math.round(target * (k === 'fund' ? 0.25 : k === 'boss' ? 400 : k === 'war' ? 900 : 12)), rep: k === 'war' ? 30 : 10 } }; }); return true;
  }
  /** contribution points of the human player toward promotion (recruit -> member -> officer); kills 1, bosses 25, wars 60, gold deposited /20 */
  _contribute(g, kind, n) {
    const me = 'player'; if (!g.members[me] || g.members[me] === 'leader') return; const w = { kill: 1, boss: 25, war: 60, fund: 0.05 }[kind] ?? 1;
    g.contrib = g.contrib || {}; g.contrib[me] = (g.contrib[me] || 0) + n * w; const pts = g.contrib[me];
    const want = pts >= PROMOTE_AT.officer ? 'officer' : pts >= PROMOTE_AT.member ? 'member' : 'recruit'; const order = ['recruit', 'member', 'officer'];
    if (order.indexOf(want) > order.indexOf(g.members[me]) && order.includes(g.members[me])) { g.members[me] = want; this._log({ e: 'promoted', g: g.id, rank: want }); }
  }
  /** {points, rank, next, need} for the human player's contribution track */
  contribution(gid, mid = 'player') { const g = this.guilds[gid]; if (!g || !g.members[mid]) return null; const pts = Math.floor((g.contrib && g.contrib[mid]) || 0), rank = g.members[mid]; const next = rank === 'recruit' ? 'member' : rank === 'member' ? 'officer' : null; return { points: pts, rank, next, need: next ? PROMOTE_AT[next] : 0 }; }
  /** player guild goal progress (members' activity). tick() rolls the next week automatically. */
  progress(kind, n = 1, gid) { gid = gid || this.playerGuildId; const g = this.guilds[gid]; if (!g || (g.ai && gid !== this.playerGuildId)) return; this._rollGoals(g); this._contribute(g, kind, n); const mult = this.tournamentBoost || 1; for (const goal of g.weekly) if (goal.kind === kind && !goal.done) { goal.progress = Math.min(goal.target, goal.progress + n * (kind === 'fund' ? 1 : mult)); if (goal.progress >= goal.target) { goal.done = true; this._log({ e: 'goal-done', g: gid, goal: goal.kind }); } } }
  goals(gid) { gid = gid || this.playerGuildId; const g = this.guilds[gid]; if (!g || (g.ai && gid !== this.playerGuildId)) return []; this._rollGoals(g); return g.weekly; }
  claimGoal(goalId, gid) { gid = gid || this.playerGuildId; const g = this.guilds[gid]; if (!g || (g.ai && gid !== this.playerGuildId)) return { ok: false, reason: 'none' }; const goal = (g.weekly || []).find(x => x.id === goalId); if (!goal || !goal.done || goal.claimed) return { ok: false, reason: goal ? (goal.claimed ? 'claimed' : 'incomplete') : 'none' }; goal.claimed = true; g.funds += goal.reward.funds; g.rep += goal.reward.rep; this._lvl(g); this._log({ e: 'goal-claimed', g: gid, goal: goal.kind }); return { ok: true, reward: goal.reward }; }
  // ---- territory ----
  territories() { return Object.keys(TERRITORY_INFO).map(k => { const o = this.territory[k] || null; return { id: k, info: TERRITORY_INFO[k], owner: o, ownerName: o ? this.guilds[o]?.name : null, income: TERRITORY_INFO[k].income }; }); }
  claimTerritory(gid, key, cost = 3000) { const g = this.guilds[gid]; if (!g || !TERRITORY_INFO[key] || this.territory[key]) return { ok: false, reason: 'taken' }; if (g.funds < cost) return { ok: false, reason: 'funds', cost }; g.funds -= cost; this.territory[key] = gid; this._log({ e: 'territory-claimed', g: gid, t: key }); return { ok: true, cost }; }
  /** AI leadership change: peaceful succession (vice takes over) or rebellion (coup, relations reset). */
  _succession(id, rngFn) {
    const g = this.guilds[id]; const old = g.leaderName; const coup = rngFn.chance(0.3 + (1 - g.honor) * 0.3); const nn = rngFn.pick(LEADERS) + (g.level > 4 ? ' the Elder' : '');
    g.leader = 'L' + id + '_' + Math.floor(this.time / 3600); g.leaderName = nn; g.members = { [g.leader]: 'leader' }; g.ambition = clamp(g.ambition + rngFn.range(-0.3, 0.3), 0, 1); g.honor = clamp(g.honor + (coup ? -0.15 : 0.05), 0, 1);
    if (coup) { g.memberCount = Math.max(3, g.memberCount - rngFn.int(1, 4)); g.rep -= 5; for (const o of Object.keys(this.guilds)) if (o !== id) { const r = this.relation(id, o); if (r > 30) this.setRelation(id, o, r - 25); } }
    this.leaderLog.push({ t: this.time, g: id, from: old, to: nn, coup }); if (this.leaderLog.length > 30) this.leaderLog.shift(); this._log({ e: coup ? 'rebellion' : 'leader-change', g: id, from: old, to: nn });
  }
  /** politics: AI guild decisions. dt in game seconds. */
  tick(dt, rngFn) {
    this.time += dt; this.sinceWar += dt; const ids = Object.keys(this.guilds);
    for (const id of ids) { const g = this.guilds[id]; if (!g.ai) continue;
      g.funds = Math.min(g.funds + Math.floor(dt * 0.02 * g.memberCount), 10 * GUILD_LEVEL_FUNDS(g.level + 1)); g.funds = Math.max(0, g.funds - Math.floor(dt * 0.005 * g.memberCount)); // income and upkeep: bounded
      this._lvl(g);
      if (rngFn.chance(dt / 86400 * 0.4)) g.memberCount = clamp(g.memberCount + rngFn.int(-2, 3), 3, MAX_MEMBERS);
      if (rngFn.chance(dt / 86400 * 0.05)) this._succession(id, rngFn); // succession/rebellion
    }
    for (const t of Object.keys(this.territory)) { const o = this.territory[t] && this.guilds[this.territory[t]]; if (o) { const inc = Math.floor(dt * (TERRITORY_INFO[t] ? TERRITORY_INFO[t].income : 30) / 3600); o.funds += inc; } }
    const pg = this.guilds[this.playerGuildId]; if (pg) this._rollGoals(pg);
    if (ids.length >= 2 && rngFn.chance(dt / 3600 * 0.5)) {
      const a = rngFn.pick(ids), b = rngFn.pick(ids); if (a !== b) {
        const r = this.relation(a, b), ga = this.guilds[a], gb = this.guilds[b];
        const dr = rngFn.int(-8, 8) + (r > 40 ? 2 : r < -40 ? -2 : 0);
        this.setRelation(a, b, r + dr);
        const nr = this.relation(a, b);
        if (nr >= 60) { if (!this.alliances[this._k(a, b)]) { this.alliances[this._k(a, b)] = this.time; this._log({ e: 'alliance', a, b }); } }
        else if (nr <= -60 && ga.ambition > 0.4 && ga.ai && gb.ai && this.sinceWar > 3600 * 3) { this.declareWar(a, b); const res = this.simulateWar(a, b, rngFn, { mode: rngFn.chance(0.3) ? 'territory' : 'skirmish' }); this.sinceWar = 0; if (res) this.setRelation(a, b, -40); }
        if (nr >= 70 && rngFn.chance(0.05) && ga.honor < 0.3 || this.alliances[this._k(a, b)] && ga.honor < 0.25 && ga.ambition > 0.6 && rngFn.chance(0.04)) { // betrayal: the betrayer breaks the pact and seizes an ally territory
          this.setRelation(a, b, -70); delete this.alliances[this._k(a, b)]; const t = Object.keys(this.territory).find(k => this.territory[k] === b); if (t) this.territory[t] = a; this._log({ e: 'betrayal', a, b, t: t || null }); }
      }
    }
    if (this.log.length > 100) this.log.splice(0, this.log.length - 100);
  }
  toJSON() { return { guilds: this.guilds, rel: this.rel, wars: this.wars, territory: this.territory, log: this.log, time: this.time, playerGuildId: this.playerGuildId, sinceWar: this.sinceWar, alliances: this.alliances, leaderLog: this.leaderLog }; }
  static fromJSON(o, ledger) { const w = new GuildWorld({ ledger }); Object.assign(w, { guilds: o.guilds || {}, rel: o.rel || {}, wars: o.wars || [], territory: o.territory || {}, log: o.log || [], time: o.time || 0, playerGuildId: o.playerGuildId || null, sinceWar: o.sinceWar || 0, alliances: o.alliances || {}, leaderLog: o.leaderLog || [] }); return w; }
}
