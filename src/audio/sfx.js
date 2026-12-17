// SFX recipes: pure data describing oscillator/noise voices; engine.playRecipe turns them into WebAudio nodes.
// voice: {t:'osc'|'noise', w:waveform, f:[start,end] Hz, d:duration s, v:gain, at:delay s, lp:lowpass Hz, hp:highpass Hz}
const V = (t, o) => ({ t, w: 'sine', f: [440, 440], d: 0.15, v: 0.3, at: 0, ...o });
const EL = {
  fire: [V('noise', { d: 0.35, v: 0.25, lp: 1800, f: [0, 0] }), V('osc', { w: 'sawtooth', f: [220, 90], d: 0.3, v: 0.12, lp: 900 })],
  ice: [V('osc', { w: 'triangle', f: [1800, 2600], d: 0.3, v: 0.15 }), V('osc', { w: 'sine', f: [1200, 900], d: 0.4, v: 0.1, at: 0.05 })],
  lightning: [V('noise', { d: 0.12, v: 0.3, hp: 2500, f: [0, 0] }), V('osc', { w: 'square', f: [1400, 200], d: 0.18, v: 0.12 })],
  poison: [V('osc', { w: 'sine', f: [300, 120], d: 0.35, v: 0.2 }), V('noise', { d: 0.25, v: 0.1, lp: 600, f: [0, 0] })],
  holy: [V('osc', { w: 'sine', f: [660, 990], d: 0.5, v: 0.2 }), V('osc', { w: 'sine', f: [990, 1320], d: 0.5, v: 0.12, at: 0.08 })],
  shadow: [V('osc', { w: 'sawtooth', f: [140, 50], d: 0.5, v: 0.2, lp: 500 }), V('noise', { d: 0.4, v: 0.08, lp: 400, f: [0, 0] })],
  physical: [V('noise', { d: 0.14, v: 0.25, hp: 800, f: [0, 0] }), V('osc', { w: 'triangle', f: [300, 120], d: 0.12, v: 0.2 })],
};
export const ELEMENTS = Object.keys(EL);
export const SFX = {
  hit: [V('noise', { d: 0.09, v: 0.3, lp: 3000, f: [0, 0] }), V('osc', { w: 'triangle', f: [200, 80], d: 0.1, v: 0.25 })],
  crit: [V('noise', { d: 0.14, v: 0.35, lp: 5000, f: [0, 0] }), V('osc', { w: 'square', f: [500, 120], d: 0.16, v: 0.2 }), V('osc', { w: 'sine', f: [1400, 1800], d: 0.25, v: 0.15, at: 0.03 })],
  hurt: [V('osc', { w: 'sawtooth', f: [160, 60], d: 0.22, v: 0.3, lp: 700 }), V('noise', { d: 0.12, v: 0.2, lp: 1200, f: [0, 0] })],
  click: [V('osc', { w: 'square', f: [900, 700], d: 0.04, v: 0.12 })],
  pickup: [V('osc', { w: 'sine', f: [880, 880], d: 0.08, v: 0.2 }), V('osc', { w: 'sine', f: [1320, 1320], d: 0.14, v: 0.2, at: 0.07 })],
  levelup: [523, 659, 784, 1047].map((f, i) => V('osc', { w: 'triangle', f: [f, f], d: 0.3, v: 0.22, at: i * 0.1 })),
  death: [V('osc', { w: 'sawtooth', f: [330, 40], d: 1.2, v: 0.3, lp: 800 }), V('noise', { d: 1, v: 0.12, lp: 300, f: [0, 0] })],
  telegraph: [V('osc', { w: 'sawtooth', f: [110, 220], d: 0.5, v: 0.22, lp: 700 }), V('osc', { w: 'square', f: [220, 440], d: 0.5, v: 0.08, at: 0.1, lp: 900 })],
  bossTelegraph: [V('osc', { w: 'sawtooth', f: [55, 165], d: 0.9, v: 0.3, lp: 600 }), V('osc', { w: 'square', f: [110, 330], d: 0.9, v: 0.12, lp: 800 }), V('noise', { d: 0.8, v: 0.1, lp: 500, f: [0, 0] })],
  footstep: [V('noise', { d: 0.05, v: 0.12, lp: 500, f: [0, 0] })],
  footstep2: [V('noise', { d: 0.05, v: 0.1, lp: 380, f: [0, 0] })],
  boss: [V('osc', { w: 'sawtooth', f: [200, 40], d: 1.4, v: 0.3, lp: 900 }), V('osc', { w: 'sine', f: [90, 45], d: 1.4, v: 0.3 })],
};
for (const e of ELEMENTS) SFX['cast_' + e] = EL[e];
export function recipeFor(name) { return SFX[name] || (name.startsWith('cast_') ? SFX.cast_physical : null); }
