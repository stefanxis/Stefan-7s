import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CUSTOM_SPECS, atlasLayout, encodePack, decodePack, resolveDir } from '../src/art/custom-sheets.js';

test('pack codec round-trips (palette + RLE)', () => {
  const w = 7, h = 5, px = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) if (i % 3 !== 0) { px[i * 4] = (i * 8) & 248; px[i * 4 + 1] = 16; px[i * 4 + 2] = 200; px[i * 4 + 3] = 255; }
  for (let i = 10; i < 30; i++) { px[i * 4] = 8; px[i * 4 + 1] = 8; px[i * 4 + 2] = 8; px[i * 4 + 3] = 255; } // long run
  const back = decodePack(encodePack(px, w, h));
  assert.deepEqual(Array.from(back), Array.from(px));
});

test('archer spec: atlas matches the embedded pack, anims reference existing source cells', () => {
  const spec = CUSTOM_SPECS.archer, lay = atlasLayout(spec);
  assert.equal(spec.pack.w, lay.w); assert.equal(spec.pack.h, lay.h);
  for (const a of spec.anims) for (const [sheet, col] of a.cells) { assert.ok(spec.src[sheet]); assert.ok(col < spec.src[sheet].cols); }
  assert.deepEqual(spec.dirs, ['down', 'left', 'right', 'up']);
  assert.ok(!spec.anims.some((a) => a.name === 'death'));
  assert.ok(spec.pack.rle.length + spec.pack.hi.rle.length < 230000, 'embedded pack stays small');
  const px = decodePack(spec.pack); let n = 0; for (let i = 3; i < px.length; i += 4) if (px[i]) n++;
  assert.ok(n > 8000);
});

test('resolveDir: nearest native facing for any of the 8 directions', () => {
  const d = ['down', 'left', 'right', 'up'];
  for (const [q, want] of [['down', 'down'], ['up', 'up'], ['left', 'left'], ['right', 'right'], ['down_left', 'left'], ['up_right', 'right']]) assert.equal(resolveDir(d, q), want);
});
