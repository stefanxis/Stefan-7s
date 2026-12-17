// Achievement feed: most achievement metrics in data/quests.js (crit, gold_earned, sin_level, codex_monsters, sets_completed, cards, enhance_max, cook,
// socket, pvp_win, guild_war_win, sin_transform, death, pacifist_map, mythic_kill, doppel_kill, divine_item) had no emitter, so those achievements were unreachable.
// Installed AFTER the other installs (wraps onPlayerHit, kill, transform, arenaEnd, warEnd, worldTick). All counters live in char.flags so they survive save/load.
import { getGameData } from '../systems/data.js';
import { deriveMetrics } from '../systems/achmetrics.js';

export function installAchFeed(Game) {
  const P = Game.prototype; const fl = g => g.char.flags || (g.char.flags = {});
  const metric = (g, key, value) => { try { g.qs?.event({ type: 'metric', key, value, mode: 'set' }); } catch (e) { } };
  const hit0 = P.onPlayerHit; P.onPlayerHit = function (m, amt, crit, weak) { if (crit && this.char) { const f = fl(this); f.critCount = (f.critCount || 0) + 1; } return hit0?.call(this, m, amt, crit, weak); };
  const kill0 = P.kill; P.kill = function (m, src) { const was = m.dead; const r = kill0.call(this, m, src); if (!was && m.dead && this.char && this.qs) { if (m.doppel) metric(this, 'doppel_kill', 1); if (m.mutation?.id === 'mythic') metric(this, 'mythic_kill', 1); } return r; };
  const tf0 = P.transform; P.transform = function () { const before = this.player?.transformT || 0; const r = tf0.call(this); if ((this.player?.transformT || 0) > before && this.char) metric(this, 'sin_transform', 1); return r; };
  const ae0 = P.arenaEnd; P.arenaEnd = function (win) { const a = this.arena; const fresh = a && !a.over; const r = ae0.call(this, win); if (fresh && win && a.mode !== 'dummy' && a.mode !== 'boss' && a.mode !== 'survival') { const f = fl(this); f.pvpWins = (f.pvpWins || 0) + 1; metric(this, 'pvp_win', f.pvpWins); } return r; };
  const we0 = P.warEnd; P.warEnd = function (win) { const a = this.arena; const fresh = a && !a.over; const r = we0.call(this, win); if (fresh && win) { const f = fl(this); metric(this, 'guild_war_win', f.warWins || 1); } return r; };
  const cr = new WeakSet();
  const wt0 = P.worldTick; P.worldTick = function (dt) {
    wt0.call(this, dt); if (!this.char || !this.qs || this.state !== 'play') return;
    if (!cr.has(this)) { cr.add(this); this.on?.('bossResult', r => { if (!r || r.arena) return; if (r.noHit) metric(this, 'boss_flawless', 1); if (r.time > 0 && r.time < 120) metric(this, 'boss_speedkill', 1); }); this.on?.('craft', e => { const b = getGameData().ITEM_BY_ID?.[e.id]; if (b && b.type === 'food') { const f = fl(this); f.cookCount = (f.cookCount || 0) + 1; } }); }
    this._achT = (this._achT || 0) + dt; if (this._achT < 2) return; this._achT = 0; this.achSync();
  };
  P.achSync = function () {
    const c = this.char, f = fl(this), D = getGameData();
    const gold = c.gold || 0; if (this._goldSeen != null && gold > this._goldSeen) f.goldEarned = (f.goldEarned || 0) + (gold - this._goldSeen); this._goldSeen = gold;
    // pacifist: leave a hostile field map you spent 15s+ on without a single kill
    const id = this.mapDef?.id; if (this._pacMap !== id) { if (this._pacMap && this._pacKind === 'field' && this._pacKills === (this.stats?.kills || 0) && (this.time - this._pacT) >= 15 && this._pacMonsters > 0) metric(this, 'pacifist_map', 1); this._pacMap = id; this._pacKind = this.mapDef?.kind; this._pacKills = this.stats?.kills || 0; this._pacT = this.time; this._pacMonsters = this.monsters?.length || 0; }
    const m = deriveMetrics(c, f, D, { deaths: this.stats?.deaths || 0 });
    for (const k in m) if (k[0] !== '_') metric(this, k, m[k]);
    if (m._setsDone) f.setsDone = m._setsDone;
  };
}
