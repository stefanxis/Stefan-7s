// Fall of God ending (GDD s.2 / s.25): plays once when Demiurge falls for real (not in a boss-arena rematch), then the run continues (no New Game+).
// Installed on Game.prototype by installEnding(Game) AFTER installDungeon (wraps onBossKilled).
import { FINAL_BOSS, recordEnding, endingsSeen } from '../systems/ending.js';

export function installEnding(Game) {
  const P = Game.prototype; const prev = P.onBossKilled;
  P.onBossKilled = function (m) {
    prev.call(this, m);
    if (m && m.id === FINAL_BOSS && !m.doppel && !this.arena) { try { this.triggerEnding(m); } catch (e) { console.warn('ending error', e); } }
  };
  /** record the ending on the character and open the cinematic after the loot has landed */
  P.triggerEnding = function (m, o = {}) {
    const c = this.char, f = c.flags || (c.flags = {}); const sin = c.sin; const hidden = !!(m && m.hiddenForm) || !!o.hidden;
    const first = recordEnding(f, sin, { t: Math.round(c.playtime || 0), lvl: c.lvl, hidden });
    f.endingDeaths = this.stats?.deaths || 0;
    try { this.qs?.event({ type: 'metric', key: 'ending', value: 1, mode: 'set' }); if (hidden) this.qs?.event({ type: 'metric', key: 'ending_true', value: 1, mode: 'set' }); } catch (e) { }
    this.markCodex?.('ending:' + sin);
    this.emit?.('ending', { sin, hidden, first });
    this.saveGame?.(true);
    const delay = o.delay != null ? o.delay : 3.2;
    this.later(delay, () => { if (this.state === 'play') this.ui?.show('ending', { sin, hidden, first, live: true }); });
    return { sin, hidden, first };
  };
  P.endingsSeen = function () { return endingsSeen(this.char?.flags || {}); };
}
