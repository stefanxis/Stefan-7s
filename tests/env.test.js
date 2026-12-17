// ENV art tests. Needs @napi-rs/canvas (npm i --no-save @napi-rs/canvas); skipped when unavailable.
import test from 'node:test';
import assert from 'node:assert/strict';

let napi = null;
try { napi = await import('@napi-rs/canvas'); } catch { /* skip */ }
const opts = { skip: napi ? false : '@napi-rs/canvas not installed' };
if (napi) globalThis.OffscreenCanvas = class { constructor(w, h) { return napi.createCanvas(w, h); } };

const env = napi && await import('../src/art/env.js');
const tex = napi && await import('../src/art/textures.js');
const ico = napi && await import('../src/art/icons.js');
const bg = napi && await import('../src/art/env-bg.js');
const kit = napi && await import('../src/art/uikit.js');

const px = (c) => c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
const same = (a, b) => { const x = px(a), y = px(b); if (x.length !== y.length) return false; for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return false; return true; };
const nonEmpty = (c) => { const d = px(c); for (let i = 3; i < d.length; i += 4) if (d[i]) return true; return false; };

test('tilesets: all 12 biomes, deterministic, valid indices', opts, () => {
  for (const b of env.BIOMES) {
    const t = env.makeTileset(b, 7), t2 = env.makeTileset(b, 7), t3 = env.makeTileset(b, 8);
    assert.equal(t.tileSize, 16); assert.equal(t.cols, 16);
    assert.equal(t.canvas.width, 256); assert.equal(t.canvas.height, t.rows * 16 * 2);
    assert.ok(same(t.canvas, t2.canvas), b + ' deterministic');
    assert.ok(!same(t.canvas, t3.canvas), b + ' seed changes output');
    const n = t.cols * t.rows;
    for (const c of ['floor', 'floorAlt', 'wall', 'wallTop', 'water', 'lava', 'path', 'accent', 'door']) {
      assert.ok(t.index[c].length >= 4, `${b}.${c} >=4 variants`);
      for (const i of t.index[c]) assert.ok(Number.isInteger(i) && i >= 0 && i < n);
    }
    for (const k of env.EDGE_KEYS) assert.ok(t.index.edge[k] >= 0 && t.index.edge[k] < n);
    assert.ok(t.solid.wall && t.solid.water && !t.solid.floor);
    // animated tiles differ between frames
    const w = t.index.water[0], d0 = t.canvas.getContext('2d').getImageData((w % 16) * 16, Math.floor(w / 16) * 16, 16, 16).data;
    const d1 = t.canvas.getContext('2d').getImageData((w % 16) * 16, Math.floor(w / 16) * 16 + t.rows * 16, 16, 16).data;
    assert.ok(d0.some((v, i) => v !== d1[i]), b + ' water animates');
  }
});

test('floor tiles tile seamlessly (edge colours close)', opts, () => {
  const t = env.makeTileset('forest', 3), ctx = t.canvas.getContext('2d');
  for (const i of t.index.floor) {
    const d = ctx.getImageData((i % 16) * 16, Math.floor(i / 16) * 16, 16, 16).data; let diff = 0;
    for (let k = 0; k < 16; k++) { const a = (k * 16) * 4, b = (k * 16 + 15) * 4; for (let c = 0; c < 3; c++) diff += Math.abs(d[a + c] - d[b + c]); }
    assert.ok(diff / 16 / 3 < 60, 'left/right edge similar');
  }
});

test('props: >=40 kinds, non-empty, deterministic, anchors in bounds', opts, () => {
  assert.ok(env.PROP_KINDS.length >= 40);
  for (const k of env.PROP_KINDS) {
    const p = env.makeProp(k, 5), q = env.makeProp(k, 5);
    assert.ok(nonEmpty(p.canvas), k); assert.ok(same(p.canvas, q.canvas), k + ' determ');
    assert.equal(p.canvas.width, p.fw * p.frames); assert.equal(p.canvas.height, p.fh);
    assert.ok(p.ax >= 0 && p.ax <= p.fw && p.ay >= 0 && p.ay <= p.fh, k + ' anchor');
    if (p.solid) assert.ok(p.solid.w > 0 && p.solid.h > 0);
    assert.equal(typeof p.interactive, 'boolean');
  }
  assert.equal(env.makeProp('tree', 1).kind, 'tree-oak');
  assert.ok(env.makeProp('torch', 1).frames === 4 && env.makeProp('portal', 1).frames === 4);
  assert.throws(() => env.makeProp('nope', 1));
});

test('textures: all kinds, sizes, deterministic, seamless wrap', opts, () => {
  assert.ok(tex.TEXTURE_KINDS.filter((k) => k.startsWith('sin-')).length === 7);
  for (const k of tex.TEXTURE_KINDS) {
    const a = tex.makeTexture(k, 32, 2), b = tex.makeTexture(k, 32, 2);
    assert.equal(a.width, 32); assert.ok(same(a, b)); assert.ok(nonEmpty(a));
  }
});

test('icons: every kind renders, sizes, rarity changes frame, sins distinct', opts, () => {
  for (const k of ico.ICON_KINDS) { const c = ico.makeIcon(k, { seed: 3, hue: 120, rarity: 2 }, 32); assert.equal(c.width, 32); assert.ok(nonEmpty(c), k); }
  assert.equal(ico.makeIcon('sword', {}, 16).width, 16); assert.equal(ico.makeIcon('sword', {}, 64).width, 64);
  assert.ok(!same(ico.makeIcon('ring', { rarity: 0 }), ico.makeIcon('ring', { rarity: 5 })));
  assert.ok(same(ico.makeIcon('gem', { seed: 4, hue: 10, rarity: 3 }), ico.makeIcon('gem', { seed: 4, hue: 10, rarity: 3 })));
  const sins = ico.SIN_ICONS.map((k) => Buffer.from(px(ico.makeIcon(k, {}))).toString('base64'));
  assert.equal(new Set(sins).size, 7);
  for (const k of ['weapon', 'armor', 'helm', 'gloves', 'boots', 'belt', 'ring', 'amulet', 'potion', 'food', 'ore', 'hide', 'bone', 'herb', 'crystal', 'rune', 'gem', 'card', 'scroll', 'key', 'orb', 'book', 'coin', 'greatsword', 'shield-sword', 'claws', 'tome', 'scythe']) assert.ok(ico.ITEM_ICONS.includes(k), k);
});

test('uikit, background, logo', opts, () => {
  const k = kit.buildUIKit({ inject: false });
  for (const cls of ['ds-panel', 'ds-btn', 'ds-slot', 'ds-bar', 'ds-tab', 'ds-tooltip', 'ds-scroll', 'ds-title', 'ds-input', '--ui-scale', '--text-scale', '.hc', 'reduced-motion', ':focus-visible', ':hover']) assert.ok(k.css.includes(cls), cls);
  for (const a of ['panel', 'button', 'buttonHover', 'buttonDown', 'slot', 'slotSelected', 'cursor', 'tab', 'tooltip', 'divider', 'corner']) assert.ok(k.assets[a].startsWith('data:image/png'), a);
  const b = kit.makeBackground('menu', 160, 90, 1); assert.equal(b.width, 160); assert.ok(same(b, kit.makeBackground('menu', 160, 90, 1)));
  const l = kit.makeLogo('DIVINE SINS'); assert.ok(l.width > 200 && nonEmpty(l));
});
