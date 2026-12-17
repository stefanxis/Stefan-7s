// Procedural music: pure pattern generation (deterministic via core/rng) + a lookahead scheduler driven by an injected clock.
import { rng, hashStr } from '../core/rng.js';

export const SCALES = { minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10], major: [0, 2, 4, 5, 7, 9, 11], phrygian: [0, 1, 3, 5, 7, 8, 10], pent: [0, 3, 5, 7, 10] };
// per map kind: root midi note, scale, base bpm
export const KIND_STYLE = {
  city: { root: 57, scale: 'major', bpm: 84 }, field: { root: 55, scale: 'dorian', bpm: 90 }, dungeon: { root: 50, scale: 'phrygian', bpm: 74 },
  arena: { root: 52, scale: 'minor', bpm: 100 }, secret: { root: 53, scale: 'pent', bpm: 66 }, default: { root: 54, scale: 'minor', bpm: 80 },
};
export const MODES = ['ambient', 'combat', 'boss'];
export const midiHz = n => 440 * Math.pow(2, (n - 69) / 12);

/** one loop = `bars` bars of 16 steps. Returns {bpm, bars, steps:[{step, bass?, lead?, pad?, kick?, hat?, snare?}]} (all note values are midi numbers) */
export function genPattern(kind, mode, seed = 0) {
  const st = KIND_STYLE[kind] || KIND_STYLE.default; const sc = SCALES[mode === 'boss' ? 'phrygian' : st.scale];
  const R = rng(hashStr(`${kind}:${mode}:${seed}`)); const bars = 4;
  const bpm = Math.round(st.bpm * (mode === 'combat' ? 1.35 : mode === 'boss' ? 1.55 : 1));
  const root = st.root - (mode === 'boss' ? 7 : 0);
  const deg = d => root + sc[((d % sc.length) + sc.length) % sc.length] + 12 * Math.floor(d / sc.length);
  const prog = []; for (let b = 0; b < bars; b++) prog.push(b === 0 ? 0 : R.pick([0, 2, 3, 4, 5]));
  const steps = [];
  for (let b = 0; b < bars; b++) {
    const c = prog[b];
    const e = { step: b * 16, pad: [deg(c), deg(c + 2), deg(c + 4)], padLen: 16 }; steps.push(e);
    if (mode !== 'ambient') for (let s = 0; s < 16; s += (mode === 'boss' ? 2 : 4)) steps.push({ step: b * 16 + s, bass: deg(c) - 12 });
    if (mode !== 'ambient') for (let s = 0; s < 16; s++) { const x = { step: b * 16 + s };
      if (s % 4 === 0) x.kick = true; if (s % 8 === 4) x.snare = true; if (mode === 'boss' ? s % 2 === 1 : s % 4 === 2) x.hat = true; if (x.kick || x.snare || x.hat) steps.push(x); }
    const density = mode === 'ambient' ? 0.18 : mode === 'combat' ? 0.4 : 0.5;
    for (let s = 0; s < 16; s++) if (R() < density) steps.push({ step: b * 16 + s, lead: deg(c + R.int(0, 6)) + (mode === 'ambient' ? 12 : 12), leadLen: mode === 'ambient' ? 3 : 1 });
  }
  return { bpm, bars, total: bars * 16, steps, style: st, mode };
}

/** Scheduler: call tick() on a timer; it schedules notes into `play(ev, when, stepDur)` ahead of ctx time. */
export class MusicScheduler {
  constructor({ now, play, lookahead = 0.25 }) { this.now = now; this.play = play; this.look = lookahead; this.pat = null; this.step = 0; this.next = 0; this.byStep = null; }
  set(pattern) { this.pat = pattern; this.byStep = new Map(); for (const e of pattern.steps) { const a = this.byStep.get(e.step) || []; a.push(e); this.byStep.set(e.step, a); } this.step = 0; this.next = this.now() + 0.05; }
  stop() { this.pat = null; this.byStep = null; }
  tick() {
    if (!this.pat) return 0; let n = 0; const dur = 60 / this.pat.bpm / 4;
    while (this.next < this.now() + this.look) { for (const e of this.byStep.get(this.step) || []) { this.play(e, this.next, dur); n++; } this.next += dur; this.step = (this.step + 1) % this.pat.total; }
    return n;
  }
}
