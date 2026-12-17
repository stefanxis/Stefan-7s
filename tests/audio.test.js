import test from 'node:test';
import assert from 'node:assert/strict';
import { AudioEngine, normalizeAudio, gainOf, clamp01 } from '../src/audio/engine.js';
import { genPattern, MusicScheduler, KIND_STYLE, MODES, midiHz } from '../src/audio/music.js';
import { SFX, recipeFor, ELEMENTS } from '../src/audio/sfx.js';

function mockCtx() {
  const made = { osc: 0, buf: 0, gains: [] };
  const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime() {} });
  class Ctx {
    constructor() { this.state = 'suspended'; this.currentTime = 1; this.sampleRate = 8000; this.destination = {}; Ctx.last = this; }
    resume() { this.state = 'running'; return Promise.resolve(); }
    createGain() { const n = { gain: param(), connect() {} }; made.gains.push(n); return n; }
    createOscillator() { made.osc++; return { type: '', frequency: param(), connect() {}, start() {}, stop() {} }; }
    createBufferSource() { return { connect() {}, start() {}, stop() {} }; }
    createBuffer(c, n) { made.buf++; return { getChannelData: () => new Float32Array(n) }; }
    createBiquadFilter() { return { type: '', frequency: param(), connect() {} }; }
  }
  return { Ctx, made };
}

test('volume helpers clamp and normalize', () => {
  assert.equal(clamp01(2), 1); assert.equal(clamp01(-1), 0); assert.equal(clamp01('x'), 0);
  assert.deepEqual(normalizeAudio(null), { master: 0.7, music: 0.5, sfx: 0.8, mute: false });
  assert.equal(normalizeAudio({ master: 9, mute: 1 }).master, 1); assert.equal(normalizeAudio({ mute: 1 }).mute, true);
  assert.equal(gainOf(0.5), 0.25);
});

test('sfx recipes exist for every required sound and element', () => {
  for (const n of ['hit', 'crit', 'hurt', 'click', 'pickup', 'levelup', 'death', 'telegraph', 'bossTelegraph', 'footstep']) assert.ok(SFX[n]?.length, n);
  for (const e of ELEMENTS) assert.ok(recipeFor('cast_' + e).length);
  assert.ok(recipeFor('cast_unknown')); assert.equal(recipeFor('nope'), null);
});

test('music patterns are deterministic and well-formed for every kind/mode', () => {
  for (const kind of [...Object.keys(KIND_STYLE), 'x']) for (const mode of MODES) {
    const a = genPattern(kind, mode), b = genPattern(kind, mode);
    assert.deepEqual(a, b); assert.equal(a.total, 64); assert.ok(a.bpm > 40 && a.bpm < 200);
    assert.ok(a.steps.every(s => s.step >= 0 && s.step < a.total));
  }
  assert.ok(genPattern('field', 'boss').bpm > genPattern('field', 'ambient').bpm);
  assert.notDeepEqual(genPattern('field', 'ambient'), genPattern('dungeon', 'ambient'));
  assert.ok(genPattern('field', 'combat').steps.some(s => s.kick)); assert.ok(!genPattern('field', 'ambient').steps.some(s => s.kick));
  assert.ok(Math.abs(midiHz(69) - 440) < 1e-9);
});

test('scheduler schedules lookahead notes in order and loops', () => {
  let t = 0; const ev = []; const s = new MusicScheduler({ now: () => t, play: (e, when) => ev.push(when), lookahead: 0.5 });
  s.set(genPattern('field', 'combat')); s.tick(); assert.ok(ev.length > 0); assert.ok(ev.every((w, i) => i === 0 || w >= ev[i - 1]));
  t = 100; s.tick(); assert.ok(s.step >= 0 && s.step < 64); s.stop(); assert.equal(s.tick(), 0);
});

test('engine: silent before unlock, starts on unlock, honours mute and throttle', () => {
  const { Ctx, made } = mockCtx(); const timers = [];
  const e = new AudioEngine({ Ctx, timer: fn => (timers.push(fn), timers.length), untimer() {} });
  assert.equal(e.state, 'none'); assert.equal(e.play('hit'), false); assert.equal(Ctx.last, undefined);
  e.setMusic('ambient', 'field'); assert.equal(timers.length, 0);
  assert.equal(e.unlock(), true); assert.equal(e.state, 'running'); assert.equal(timers.length, 1);
  assert.equal(e.play('hit'), true); assert.ok(made.osc > 0); assert.equal(e.play('hit'), false, 'throttled');
  Ctx.last.currentTime += 1; e.configure({ mute: true }); assert.equal(e.play('hit'), false); assert.equal(e.master.gain.value, 0);
  e.configure({ mute: false, master: 1 }); assert.equal(e.master.gain.value, 1); e.configure({ music: 0.5, sfx: 0 }); assert.equal(e.musicBus.gain.value, 0.25); assert.equal(e.sfxBus.gain.value, 0);
  Ctx.last.currentTime += 5; timers[0](); // scheduler tick creates music voices without throwing
  assert.equal(e.setMusic('boss', 'field'), true); assert.equal(e.setMusic('boss', 'field'), false);
});

test('engine without AudioContext is a safe no-op', () => {
  const e = new AudioEngine({ Ctx: null }); assert.equal(e.unlock(), false); assert.equal(e.play('hit'), false); e.configure({ master: 0.2 }); e.setMusic('boss', 'x'); e.stopMusic();
});
