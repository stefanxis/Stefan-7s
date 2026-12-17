// Hooks the audio engine into the game via events + prototype wrapping (same approach as game/perf.js): no game logic files need to know about audio.
import { AudioEngine, normalizeAudio } from './engine.js';

export function installAudio(Game) {
  const P = Game.prototype, apply0 = P.applySettings, step0 = P.step, fx0 = P.fx;
  P.applySettings = function () { const r = apply0.apply(this, arguments); if (this.audio) { this.settings.audio = normalizeAudio(this.settings.audio); this.audio.configure(this.settings.audio); } return r; };
  P.fx = function (id) { if (this.audio && typeof id === 'string' && /^ui\/(quest-complete|achievement)/.test(id)) this.audio.play('pickup'); return fx0.apply(this, arguments); };
  P.step = function (dt) {
    const r = step0.apply(this, arguments); const a = this.audio; if (!a || this.state !== 'play') return r; const p = this.player;
    if (p && !p.dead) { const lx = a._lx ?? p.x, ly = a._ly ?? p.y; a._acc = (a._acc || 0) + Math.hypot(p.x - lx, p.y - ly); a._lx = p.x; a._ly = p.y; if (a._acc > 22) { a._acc = 0; a._foot = !a._foot; a.play(a._foot ? 'footstep' : 'footstep2', { gap: 0.1 }); } }
    a._mt = (a._mt || 0) - dt; if (a._mt <= 0) { a._mt = 0.5; let mode = 'ambient'; const ms = this.monsters || [];
      for (const m of ms) { if (m.dead) continue; if (m.boss && (m.aggro || m.state !== 'idle')) { mode = 'boss'; break; } if (m.aggro && Math.hypot(m.x - p.x, m.y - p.y) < 220) mode = 'combat'; }
      a.setMusic(mode, this.mapDef?.kind || 'default'); }
    return r;
  };
  P.setupAudio = function () {
    if (this.audio) return this.audio; this.settings.audio = normalizeAudio(this.settings.audio); const a = this.audio = new AudioEngine({ settings: this.settings.audio });
    const un = () => { a.unlock(); };
    for (const ev of ['pointerdown', 'keydown', 'touchstart']) addEventListener(ev, un, { capture: true, passive: true });
    addEventListener('pointerdown', e => { const b = e.target?.closest?.('button,.ds-tab,select,input[type=checkbox]'); if (b) { a.unlock(); a.play('click'); } }, true);
    const on = (ev, fn) => this.on(ev, fn);
    on('hit', e => a.play(e.crit ? 'crit' : 'hit', { gap: 0.05 })); on('hurt', () => a.play('hurt', { gap: 0.1 }));
    on('cast', e => a.play('cast_' + (e.el || 'physical'), { gap: 0.06 })); on('telegraph', e => a.play(e?.boss ? 'bossTelegraph' : 'telegraph', { gap: e?.boss ? 0.3 : 0.15 }));
    on('pickup', () => a.play('pickup', { gap: 0.05 })); on('levelup', () => a.play('levelup')); on('death', () => { a.play('death'); a.setMusic(null); });
    on('boss', () => a.play('boss')); on('map', e => { a._mt = 0; a.setMusic('ambient', e.def?.kind || 'default'); });
    this.applySettings(); return a;
  };
}
