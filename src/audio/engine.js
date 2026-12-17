// WebAudio engine: lazy AudioContext (autoplay-policy safe: created/resumed on first user gesture), master/music/sfx buses, mute.
import { recipeFor } from './sfx.js';
import { genPattern, MusicScheduler, midiHz } from './music.js';
import { rng } from '../core/rng.js';

export const DEFAULT_AUDIO = { master: 0.7, music: 0.5, sfx: 0.8, mute: false };
export const clamp01 = v => { v = +v; return isFinite(v) ? Math.min(1, Math.max(0, v)) : 0; };
export function normalizeAudio(a) { const o = { ...DEFAULT_AUDIO, ...(a || {}) }; return { master: clamp01(o.master), music: clamp01(o.music), sfx: clamp01(o.sfx), mute: !!o.mute }; }
/** perceptual (quadratic) volume curve */
export const gainOf = v => clamp01(v) ** 2;

export class AudioEngine {
  constructor({ Ctx = (typeof globalThis !== 'undefined' ? (globalThis.AudioContext || globalThis.webkitAudioContext) : null), settings = {}, timer = (fn, ms) => setInterval(fn, ms), untimer = id => clearInterval(id) } = {}) {
    this.Ctx = Ctx; this.cfg = normalizeAudio(settings); this.ctx = null; this.timer = timer; this.untimer = untimer; this.tid = null;
    this.music = { mode: null, kind: null }; this.R = rng(7); this.lastPlay = {}; this.sched = null; this.noiseBuf = null; this.count = 0;
  }
  get state() { return this.ctx ? this.ctx.state : 'none'; }
  /** call from a user-gesture handler */
  unlock() {
    if (!this.Ctx) return false;
    if (!this.ctx) {
      try { this.ctx = new this.Ctx(); } catch (e) { this.Ctx = null; return false; }
      const c = this.ctx; this.master = c.createGain(); this.musicBus = c.createGain(); this.sfxBus = c.createGain();
      this.musicBus.connect(this.master); this.sfxBus.connect(this.master); this.master.connect(c.destination);
      this.sched = new MusicScheduler({ now: () => c.currentTime, play: (e, t, d) => this._note(e, t, d) });
      this.applyVolumes();
      if (this.music.mode) this._startMusic();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume?.();
    return true;
  }
  configure(a) { this.cfg = normalizeAudio({ ...this.cfg, ...a }); this.applyVolumes(); }
  applyVolumes() { if (!this.ctx) return; const c = this.cfg; this.master.gain.value = c.mute ? 0 : gainOf(c.master); this.musicBus.gain.value = gainOf(c.music); this.sfxBus.gain.value = gainOf(c.sfx); }
  _noise() { if (!this.noiseBuf) { const c = this.ctx, n = c.sampleRate | 0 || 22050, b = c.createBuffer(1, n, c.sampleRate || 22050), d = b.getChannelData(0), R = rng(1234); for (let i = 0; i < n; i++) d[i] = R() * 2 - 1; this.noiseBuf = b; } return this.noiseBuf; }
  _voice(v, when, bus, gainMul = 1) {
    const c = this.ctx; const g = c.createGain(); let src;
    if (v.t === 'noise') { src = c.createBufferSource(); src.buffer = this._noise(); src.loop = true; }
    else { src = c.createOscillator(); src.type = v.w; src.frequency.setValueAtTime(v.f[0], when); if (v.f[1] !== v.f[0]) src.frequency.exponentialRampToValueAtTime(Math.max(1, v.f[1]), when + v.d); }
    let node = src;
    for (const [k, type] of [['lp', 'lowpass'], ['hp', 'highpass']]) if (v[k]) { const f = c.createBiquadFilter(); f.type = type; f.frequency.value = v[k]; node.connect(f); node = f; }
    node.connect(g); g.connect(bus);
    const a = Math.max(0.0001, v.v * gainMul); g.gain.setValueAtTime(0.0001, when); g.gain.linearRampToValueAtTime(a, when + Math.min(0.01, v.d / 4)); g.gain.exponentialRampToValueAtTime(0.0001, when + v.d);
    src.start(when); src.stop(when + v.d + 0.02); this.count++;
  }
  /** play a named sfx. throttled per name so spam can't overload the graph. returns true if scheduled */
  play(name, o = {}) {
    if (!this.ctx || this.cfg.mute || this.ctx.state !== 'running') return false; const rec = recipeFor(name); if (!rec) return false;
    const now = this.ctx.currentTime; const minGap = o.gap ?? 0.04; if (now - (this.lastPlay[name] ?? -9) < minGap) return false; this.lastPlay[name] = now;
    const jit = 1 + (this.R() - 0.5) * 0.08; // deterministic tiny pitch variance
    for (const v of rec) this._voice(jit === 1 ? v : { ...v, f: [v.f[0] * jit, v.f[1] * jit] }, now + v.at, this.sfxBus, o.vol ?? 1);
    return true;
  }
  _note(e, when, d) {
    if (!this.ctx) return; const bus = this.musicBus; const o = (w, hz, len, v, lp) => this._voice({ t: 'osc', w, f: [hz, hz], d: len, v, lp }, when, bus);
    const mode = this.music.mode;
    if (e.pad) for (const n of e.pad) o('sine', midiHz(n), d * e.padLen * 0.98, mode === 'ambient' ? 0.05 : 0.035);
    if (e.bass != null) o(mode === 'boss' ? 'sawtooth' : 'triangle', midiHz(e.bass), d * 1.8, 0.09, 500);
    if (e.lead != null) o(mode === 'boss' ? 'square' : 'triangle', midiHz(e.lead), d * (e.leadLen || 1) * 1.6, mode === 'ambient' ? 0.04 : 0.05, 2400);
    if (e.kick) this._voice({ t: 'osc', w: 'sine', f: [140, 40], d: 0.14, v: 0.18 }, when, bus);
    if (e.snare) this._voice({ t: 'noise', f: [0, 0], d: 0.12, v: 0.07, hp: 1200 }, when, bus);
    if (e.hat) this._voice({ t: 'noise', f: [0, 0], d: 0.04, v: 0.035, hp: 6000 }, when, bus);
  }
  /** set music: mode 'ambient'|'combat'|'boss', kind = map kind. no-op if unchanged */
  setMusic(mode, kind) {
    if (this.music.mode === mode && this.music.kind === kind) return false; this.music = { mode, kind };
    if (this.ctx) this._startMusic(); return true;
  }
  _startMusic() {
    const { mode, kind } = this.music; if (!mode) { this.sched.stop(); return; }
    this.sched.set(genPattern(kind, mode, 0)); if (this.tid == null) this.tid = this.timer(() => this.sched.tick(), 80);
  }
  stopMusic() { this.music = { mode: null, kind: null }; this.sched?.stop(); if (this.tid != null) { this.untimer(this.tid); this.tid = null; } }
}
