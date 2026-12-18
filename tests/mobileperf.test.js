// Phone performance layer: device classification, preset resolution, integer-scale helpers, lazy hi-res getter, frame pacing knobs, adaptive controller on phones.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classifyDevice, autoMode, phoneSp, textScaleFor, MODE_SETTINGS, PERF_MODES, MOBILE_BUDGET } from '../src/game/mobileperf.js';
import { QualityController, MOBILE_CTL, MOBILE_LEVELS, LEVELS } from '../src/game/perf.js';

const WV = 'Mozilla/5.0 (Linux; Android 12; SM-A525F Build/SP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0.0.0 Mobile Safari/537.36';
const DESK = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

test('device classification: WebView/Android = mobile (mid tier unless 6 GB + 8 cores), desktop stays desktop, ?mobile= overrides', () => {
  const mid = classifyDevice({ userAgent: WV, deviceMemory: 4, hardwareConcurrency: 8, maxTouchPoints: 5 }, true, 2.6);
  assert.equal(mid.mobile, true); assert.equal(mid.wv, true); assert.equal(mid.tier, 'standard'); assert.equal(autoMode(mid), 'standard');
  const strong = classifyDevice({ userAgent: WV, deviceMemory: 8, hardwareConcurrency: 8, maxTouchPoints: 5 }, true, 3);
  assert.equal(strong.tier, 'high'); assert.equal(autoMode(strong), 'high');
  assert.equal(classifyDevice({ userAgent: WV }, true, 2.6).tier, 'standard', 'unknown memory/cores = mid');
  const d = classifyDevice({ userAgent: DESK, deviceMemory: 8, hardwareConcurrency: 16 }, false, 1);
  assert.equal(d.mobile, false); assert.equal(d.tier, 'desktop'); assert.equal(autoMode(d), 'high');
  assert.equal(classifyDevice({ userAgent: DESK }, false, 1, '?mobile=1').mobile, true); assert.equal(classifyDevice({ userAgent: WV }, true, 2, '?mobile=0').mobile, false);
  assert.equal(classifyDevice({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148' }, true, 3).mobile, true);
});
test('performance modes: every mode is a complete preset; phones get a pixel budget below 1 Mpx', () => {
  assert.deepEqual(PERF_MODES, ['auto', 'high', 'standard', 'low']);
  for (const m of ['high', 'standard', 'low']) for (const k of ['quality', 'charDetail', 'lighting', 'vivid', 'fpsCap']) assert.ok(k in MODE_SETTINGS[m], m + '.' + k);
  assert.equal(MODE_SETTINGS.standard.charDetail, 'standard'); assert.equal(MODE_SETTINGS.standard.vivid, false); assert.equal(MODE_SETTINGS.high.charDetail, 'high');
  assert.ok(MOBILE_BUDGET <= 1e6);
});
test('integer device scale helpers keep game pixels even', () => {
  assert.equal(phoneSp(7), 8); assert.equal(phoneSp(5), 6); assert.equal(phoneSp(6), 6); assert.equal(phoneSp(4), 4);
  assert.equal(textScaleFor(6), 3); assert.equal(textScaleFor(8), 2); assert.equal(textScaleFor(9), 3); assert.equal(textScaleFor(4), 2);
  for (const sp of [4, 6, 8, 9, 10, 12]) { const k = textScaleFor(sp); assert.equal(sp % k, 0, 'text scale divides sp ' + sp); assert.ok(k >= 2); }
});
test('phone adaptive controller steps down on sustained 30 ms frames, ignores stalls under 900 ms, phone ladder caps particles near 300', () => {
  const c = new QualityController({ ...MOBILE_CTL, windowN: 10, downWin: 2 }); let ch = 0; for (let i = 0; i < 60; i++) ch += c.push(14, 45); assert.ok(c.offset >= 1 && ch >= 1, 'slow frames degrade');
  const ok = new QualityController({ ...MOBILE_CTL, windowN: 10 }); for (let i = 0; i < 200; i++) ok.push(9, 24); assert.equal(ok.offset, 0, '24 ms frames are fine on a phone (>= 40 fps)');
  const busy = new QualityController({ ...MOBILE_CTL, windowN: 10 }); for (let i = 0; i < 200; i++) busy.push(60, 300); assert.ok(busy.offset >= 1, 'very slow frames (300 ms) still count as a signal on phones');
  assert.ok(MOBILE_LEVELS[0].maxParts <= 300); for (let i = 0; i < 4; i++) assert.ok(MOBILE_LEVELS[i].maxParts <= LEVELS[i].maxParts && MOBILE_LEVELS[i].maxFx <= LEVELS[i].maxFx);
});
test('frame pacing: Game.frame honours maxSteps / maxDt (no death spiral on slow phones)', async () => {
  const { Game } = await import('../src/game/game.js'); const g = Object.create(Game.prototype);
  let steps = 0; Object.assign(g, { state: 'play', paused: false, acc: 0, timeScale: 1, fps: 60, frameT: 16, fxm: { update() { } }, input: { endTick() { } }, settings: {}, step() { steps++; }, maxSteps: 2, maxDt: 0.05 });
  g.frame(1000); assert.equal(steps, 2, 'two steps max'); assert.equal(g.acc, 0, 'backlog dropped'); steps = 0; g.maxSteps = undefined; g.maxDt = undefined; g.frame(1000); assert.equal(steps, 5, 'desktop default unchanged');
});
test('hi-res meta.hi is a lazy getter: an atlas set after the sheet was built is picked up; dropping it falls back to the pixel pack', async () => {
  let lib = null; try { lib = await import('@napi-rs/canvas'); globalThis.OffscreenCanvas = lib.Canvas; } catch { return; }
  const CS = await import('../src/art/custom-sheets.js'), spr = await import('../src/art/sprites.js'); CS.clearHiAtlases();
  const sheet = spr.makeCharacterSheet('mage', { gender: 'male' }); assert.equal(sheet.meta.hi, undefined);
  CS.setHiAtlas('mage', { width: 576, height: 4608 }, 3); assert.ok(sheet.meta.hi && sheet.meta.hi.scale === 3, 'existing sheet sees the new atlas'); assert.equal(sheet.meta.hi, sheet.meta.hi, 'memoised');
  CS.dropHiAtlas('mage'); assert.equal(sheet.meta.hi, undefined); CS.clearHiAtlases();
});

test('vfx primitives: merged-run pline and cached pdisc produce exactly the pixels of the original per-pixel code', async () => {
  let C = null; try { C = await import('@napi-rs/canvas'); } catch { return; }
  globalThis.OffscreenCanvas = C.Canvas; globalThis.document = { createElement: () => C.createCanvas(1, 1) };
  const E = await import('../src/vfx/engine.js'), px = (fn) => { const c = C.createCanvas(120, 120), x = c.getContext('2d'); fn(x); return x.getImageData(0, 0, 120, 120).data.join(','); };
  const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const refLine = (ctx, x0, y0, x1, y1, w, col) => { const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / Math.max(1, w * 0.7))); ctx.fillStyle = col; for (let i = 0; i <= n; i++) { const t = i / n; ctx.fillRect(Math.round(x0 + (x1 - x0) * t - w / 2), Math.round(y0 + (y1 - y0) * t - w / 2), w, w); } };
  for (const [a, b, c, d, w] of [[10, 10, 90, 40, 1], [10, 80, 60, 20, 2], [50, 5, 52, 100, 1], [5, 50, 100, 51, 3]]) assert.equal(px(x => E.pline(x, a, b, c, d, w, '#f00')), px(x => refLine(x, a, b, c, d, w, '#f00')));
  const refDisc = (ctx, x, y, r, col, dither) => { ctx.fillStyle = col; for (let j = -r; j <= r; j++) { const hw = Math.floor(Math.sqrt(r * r - j * j)); if (dither) { for (let i = -hw; i <= hw; i++) if (BAY[((j + 64) & 3) * 4 + ((i + 64) & 3)] / 16 < dither) ctx.fillRect(Math.round(x) + i, Math.round(y) + j, 1, 1); } else ctx.fillRect(Math.round(x - hw), Math.round(y) + j, hw * 2 + 1, 1); } };
  for (const [r, dt] of [[5, 0], [6, 0.5], [8, 0.3], [4, 0.9], [7, 0.07]]) for (const [x, y] of [[40, 40], [40.5, 50.4]]) assert.equal(px(c => E.pdisc(c, x, y, r, '#0f0', dt)), px(c => refDisc(c, x, y, r, '#0f0', dt)));
});
