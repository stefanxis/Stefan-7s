// Combat / message log model (pure, unit-tested). Feeds the HUD log panel and the Combat Log window.
export const LOG_KINDS = ['dealt', 'taken', 'loot', 'kill', 'sys'];
export class MsgLog {
  constructor(cap = 300) { this.cap = cap; this.items = []; this.seq = 0; this.dealt = []; this.taken = []; this.best = 0; this.totalDealt = 0; this.totalTaken = 0; }
  /** kind: dealt|taken|loot|kill|sys; amt only for dealt/taken (feeds the DPS meter) */
  push(kind, text, color, t = 0, amt = 0, crit = false) {
    const e = { id: ++this.seq, kind, text, color: color || '#ddd', t, amt, crit }; this.items.push(e); if (this.items.length > this.cap) this.items.shift();
    if (kind === 'dealt') { this.dealt.push([t, amt]); this.totalDealt += amt; if (amt > this.best) this.best = amt; } else if (kind === 'taken') { this.taken.push([t, amt]); this.totalTaken += amt; }
    if (this.dealt.length > 400) this.dealt.shift(); if (this.taken.length > 400) this.taken.shift(); return e;
  }
  /** newest-last list filtered by kind ('all' or one of LOG_KINDS) */
  recent(n = 8, kind = 'all') { const a = kind === 'all' ? this.items : kind === 'panel' ? this.items.filter(e => e.kind !== 'dealt') : this.items.filter(e => e.kind === kind); return a.slice(-n); }
  /** damage per second over the trailing window (seconds) */
  dps(now, win = 10) { let s = 0; for (const [t, a] of this.dealt) if (now - t <= win) s += a; return s / win; }
  dtps(now, win = 10) { let s = 0; for (const [t, a] of this.taken) if (now - t <= win) s += a; return s / win; }
  clear() { this.items.length = 0; this.dealt.length = 0; this.taken.length = 0; this.best = 0; this.totalDealt = 0; this.totalTaken = 0; }
}
export const ELEM_COL = { fire: '#ff8a4a', ice: '#7fd8ff', lightning: '#ffe45a', poison: '#7fe06a', dark: '#b07aff', holy: '#fff3a8', physical: '#e9dfcf' };
