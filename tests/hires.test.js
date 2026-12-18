// Hi-res class art: embedded atlases, frame mapping, drawSprite hi path, backing-store scale picking.
import { test } from 'node:test';
import assert from 'node:assert/strict';

let ok = false, canvasLib = null;
try { canvasLib = await import('@napi-rs/canvas'); globalThis.OffscreenCanvas = canvasLib.Canvas; ok = true; } catch { /* tooling dep missing -> skip canvas tests */ }
const opts = { skip: ok ? false : '@napi-rs/canvas not installed' };
const CS = await import('../src/art/custom-sheets.js');
const CLASSES = CS.CUSTOM_CLASSES;
const load = async (cls) => (await import(`../src/art/custom-data/hi/${cls}.js`)).default;

test('embedded hi-res atlases: 6 classes, 3x the pixel atlas layout, WebP data URIs, size budget', async () => {
  let bytes = 0;
  for (const cls of CLASSES) {
    const m = await load(cls), lay = CS.atlasLayout(CS.CUSTOM_SPECS[cls]);
    assert.equal(m.scale, 3); assert.equal(m.w, lay.w * 3); assert.equal(m.h, lay.h * 3);
    assert.match(m.uri, /^data:image\/webp;base64,/); bytes += m.uri.length;
  }
  assert.ok(bytes < 4.0e6, 'hi-res art stays within the size budget (' + bytes + ' bytes)');
});

test('hi-res atlas content: every set has art, feet on the pivot, nothing touches a cell border', opts, async () => {
  for (const cls of CLASSES) {
    const spec = CS.CUSTOM_SPECS[cls], lay = CS.atlasLayout(spec), m = await load(cls), im = await canvasLib.loadImage(Buffer.from(m.uri.split(',')[1], 'base64'));
    assert.equal(im.width, m.w); assert.equal(im.height, m.h);
    const c = canvasLib.createCanvas(m.w, m.h), x = c.getContext('2d'); x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, m.w, m.h).data, HC = spec.cell * 3;
    for (const g of spec.genders) {
      const cell = lay.cell(g, 'walk', 'down', 1), ox = cell.x * 3, oy = cell.y * 3; let y1 = -1, y0 = 1e9, n = 0, soft = 0;
      for (let yy = 0; yy < HC; yy++) for (let xx = 0; xx < HC; xx++) { const a = d[((oy + yy) * m.w + ox + xx) * 4 + 3]; if (a > 40) { y1 = Math.max(y1, yy); y0 = Math.min(y0, yy); n++; } if (a > 8 && a < 247) soft++; }
      assert.ok(n > 3000, `${cls}/${g} idle front has art`);
      assert.ok(Math.abs(y1 - spec.pivot.y * 3) <= 9, `${cls}/${g} feet at the pivot (${y1} vs ${spec.pivot.y * 3})`);
      assert.ok(y1 - y0 + 1 >= spec.charHeight * 3 - 6 && y1 - y0 + 1 <= HC - 6, `${cls}/${g} body height ~ 3 x ${spec.charHeight}`);
      assert.ok(soft > 200, `${cls}/${g} keeps soft (anti-aliased) alpha edges`);
    }
    let hit = 0; for (let cy = 0; cy < m.h / HC; cy++) for (let cx = 0; cx < m.w / HC; cx++) for (let i = 0; i < HC; i++) for (const [px, py] of [[i, 0], [0, i], [HC - 1, i], [i, HC - 1]]) if (d[((cy * HC + py) * m.w + cx * HC + px) * 4 + 3] > 10) hit++;
    assert.equal(hit, 0, `${cls}: no frame is clipped by its cell`);
  }
});

test('meta.hi: frame rects mirror frameRect (dir/anim/frame fallbacks) and point at the right atlas cell', opts, async () => {
  const spr = await import('../src/art/sprites.js'); CS.clearHiAtlases();
  const sheet0 = spr.makeCharacterSheet('mage', { gender: 'female' }); assert.equal(sheet0.meta.hi, undefined, 'no atlas loaded -> pixel pack only (node/tests)');
  CS.setHiAtlas('mage', { width: 576, height: 4608 }, 3);
  const { meta } = spr.makeCharacterSheet('mage', { gender: 'female' }), spec = CS.CUSTOM_SPECS.mage, lay = CS.atlasLayout(spec);
  assert.ok(meta.hi && meta.hi.scale === 3);
  const r = CS.hiFrameRect(meta, 'left', 'attack', 2), c = lay.cell('female', 'attack', 'left', 2);
  assert.deepEqual(r, { sx: c.x * 3, sy: c.y * 3, sw: spec.cell * 3, sh: spec.cell * 3 });
  assert.deepEqual(CS.hiFrameRect(meta, 'down_right', 'walk', 3), CS.hiFrameRect(meta, 'right', 'walk', 1), 'diagonal -> native row, walk frame 3 = middle column');
  assert.deepEqual(CS.hiFrameRect(meta, 'down', 'death', 0), CS.hiFrameRect(meta, 'down', 'idle', 0), 'anim the sheet lacks -> idle');
  assert.deepEqual(CS.hiFrameRect(meta, 'down', 'cast', 7), CS.hiFrameRect(meta, 'down', 'cast', 1), 'frame wraps');
  const male = spr.makeCharacterSheet('mage', { gender: 'male' }).meta;
  assert.notDeepEqual(CS.hiFrameRect(male, 'down', 'idle', 0), CS.hiFrameRect(meta, 'down', 'idle', 0), 'genders use different atlas rows');
  CS.clearHiAtlases();
});

test('drawSprite: hi-res path draws the smooth atlas in world units (pivot unchanged, white flash, flip), pixel path otherwise', opts, async () => {
  const spr = await import('../src/art/sprites.js'), R = await import('../src/game/render.js'); CS.clearHiAtlases();
  CS.setHiAtlas('archer', canvasLib.createCanvas(576, 4608), 3);
  const sheet = spr.makeCharacterSheet('archer', { gender: 'male' }), calls = [];
  const ctx = { save() { }, restore() { }, translate(x, y) { calls.push(['t', x, y]); }, scale(x, y) { calls.push(['s', x, y]); }, set globalAlpha(v) { calls.push(['a', v]); }, drawImage(...a) { calls.push(['d', ...a]); }, imageSmoothingEnabled: false, imageSmoothingQuality: 'low' };
  R.setHiDraw(true, 3); R.drawSprite(ctx, sheet, 'down', 'walk', 0, 100.2, 50.6, false, { alpha: 0.5 });
  const d = calls.find((c) => c[0] === 'd'), pv = sheet.meta.pivot, hr = CS.hiFrameRect(sheet.meta, 'down', 'walk', 0);
  assert.equal(d[1], sheet.meta.hi.src); assert.deepEqual(d.slice(2, 6), [hr.sx, hr.sy, hr.sw, hr.sh]); assert.deepEqual(d.slice(6), [-pv.x, -pv.y, sheet.meta.fw, sheet.meta.fh]);
  const t = calls.find((c) => c[0] === 't'); assert.ok(Math.abs(t[1] * 3 - Math.round(t[1] * 3)) < 1e-9 && Math.abs(t[1] - 100.2) <= 1 / 6 + 1e-9, 'snapped to a device pixel');
  assert.equal(ctx.imageSmoothingEnabled, true);
  calls.length = 0; R.drawSprite(ctx, sheet, 'down', 'walk', 0, 10, 10, true, { white: true }); assert.ok(calls.some((c) => c[0] === 's' && c[1] === -1)); assert.notEqual(calls.find((c) => c[0] === 'd')[1], sheet.meta.hi.src, 'white variant is a separate canvas');
  calls.length = 0; R.setHiDraw(false, 1); R.drawSprite(ctx, sheet, 'down', 'walk', 0, 10.4, 10.6, false); const p = calls.find((c) => c[0] === 'd');
  assert.equal(p[1], sheet.canvas); assert.deepEqual(calls.find((c) => c[0] === 't').slice(1), [10, 11], 'pixel path keeps integer placement'); assert.equal(p[6], Math.round(-pv.x));
  CS.clearHiAtlases();
});

test('backing-store scale: device-pixel exact (or an integer divisor) within the pixel budget; standard / low quality -> classic 1x canvas', async () => {
  const { installRender } = await import('../src/game/render.js'); class G { } installRender(G); const g = new G(); g.settings = {};
  const setDpr = (d) => { globalThis.window = { devicePixelRatio: d }; };
  setDpr(1); assert.equal(g.pickBackingScale(427, 240, 3), 3); assert.equal(g.pickBackingScale(180, 320, 2), 2); assert.equal(g.pickBackingScale(480, 270, 4), 4);
  setDpr(2); assert.equal(g.pickBackingScale(427, 240, 3), 6, 'retina: canvas = device resolution'); assert.equal(g.pickBackingScale(480, 270, 3), 6);
  setDpr(1); assert.equal(g.pickBackingScale(1000, 800, 4), 2, 'huge canvases are capped (~6.2 Mpx) at a divisor of the device scale'); assert.equal(g.pickBackingScale(427, 240, 9), 3); setDpr(2); assert.equal(g.pickBackingScale(412, 258, 3.5), 7, 'retina 7x: exact device resolution');
  g.settings.charDetail = 'standard'; assert.equal(g.pickBackingScale(427, 240, 3), 1); g.settings = { quality: 'low' }; assert.equal(g.pickBackingScale(427, 240, 3), 1);
  g.settings = {}; g.lowEnd = true; assert.equal(g.pickBackingScale(427, 240, 3), 1); g.lowEnd = false; g._stickyStd = true; assert.equal(g.pickBackingScale(427, 240, 3), 1);
  g.settings = {}; g.lowEnd = false; g._stickyStd = false; setDpr(1); g._sCap = 0.5; assert.equal(g.pickBackingScale(427, 240, 3), 1, 'adaptive cap: sp 3 -> pixel canvas'); setDpr(2); assert.equal(g.pickBackingScale(427, 240, 3), 3, 'adaptive cap: retina 6 -> 3'); g._sCap = 0; assert.equal(g.pickBackingScale(427, 240, 3), 6);
  delete globalThis.window;
});
