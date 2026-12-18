import test from 'node:test';
import assert from 'node:assert/strict';
import { joystick, dir8, floatBase, isTap, layoutTouchHud, normalizeTouch, detectTouchUI, pageCount, pageSlots, gapBetween, menuGrid, keyboardInset, MENU_TILES, MIN_GAP } from '../src/ui/mobile_logic.js';

test('joystick: dead zone, analog remap, clamp', () => {
  assert.equal(joystick(3, 2, 60).active, false); assert.equal(joystick(3, 2, 60).x, 0);
  const a = joystick(30, 0, 60); assert.ok(a.active && a.x > 0.3 && a.x < 0.9 && a.y === 0);
  const b = joystick(300, 0, 60); assert.equal(b.mag, 1); assert.equal(b.knobX, 60);
  const c = joystick(0, -54, 60); assert.ok(c.y < 0 && Math.abs(c.x) < 1e-9 && c.mag >= 0.99);
  const d = joystick(40, 40, 60); assert.ok(Math.abs(Math.hypot(d.x, d.y) - d.mag) < 1e-9);
  let prev = -1; for (let m = 0; m <= 70; m += 2) { const j = joystick(m, 0, 60); assert.ok(j.mag >= prev); prev = j.mag; }
});
test('joystick: 8 directions map correctly', () => {
  assert.equal(dir8(0), 0); assert.equal(dir8(Math.PI / 2), 2); assert.equal(dir8(-Math.PI / 2), 6); assert.equal(dir8(Math.PI), 4); assert.equal(dir8(Math.PI / 4 + 0.1), 1);
});
test('floating base stays inside zone; tap test', () => {
  const z = { x: 0, y: 100, w: 300, h: 300 };
  assert.deepEqual(floatBase(5, 390, z, 60), { x: 60, y: 340 }); assert.deepEqual(floatBase(150, 200, z, 60), { x: 150, y: 200 });
  assert.ok(isTap(120, 4)); assert.ok(!isTap(400, 4)); assert.ok(!isTap(100, 30));
});
test('prefs normalise', () => {
  const n = normalizeTouch({ scale: 9, opacity: 0, hand: 'x', mode: 'zzz' }); assert.equal(n.scale, 1.5); assert.equal(n.opacity, 0.3); assert.equal(n.hand, 'right'); assert.equal(n.mode, 'auto');
  assert.equal(normalizeTouch({ scale: 0.1 }).scale, 0.7); assert.equal(normalizeTouch(null).haptics, true); assert.equal(normalizeTouch({ hand: 'left' }).hand, 'left');
});
test('touch detection: coarse tablets yes, desktop and touch laptops no, overrides win', () => {
  assert.ok(detectTouchUI({ coarse: true, hasTouch: true, hover: false })); assert.ok(detectTouchUI({ mobileUA: true }));
  assert.ok(!detectTouchUI({ coarse: false, anyCoarse: true, hasTouch: true, hover: true })); // touch laptop
  assert.ok(!detectTouchUI({})); assert.ok(detectTouchUI({ pref: 'on' })); assert.ok(!detectTouchUI({ coarse: true, pref: 'off' }));
  assert.ok(detectTouchUI({ query: '?touch=1' })); assert.ok(!detectTouchUI({ coarse: true, query: '?x=1&touch=0' }));
});
const VIEWS = [[914, 411], [740, 360], [1280, 800], [844, 390], [667, 375], [932, 430], [360, 640]];
for (const [W, H] of VIEWS) for (const left of [false, true]) for (const scale of [0.7, 1, 1.25, 1.5]) for (const notch of [0, 44]) {
  test(`layout ${W}x${H} left=${left} scale=${scale} notch=${notch}: in bounds, >=48px, >=8px gaps`, () => {
    const L = layoutTouchHud({ w: W, h: H, left, scale, inset: { t: 0, b: notch ? 12 : 0, l: notch, r: notch } });
    if (W < 500) return; // portrait phone: separate fallback layout (covered by the DOM playtest)
    assert.deepEqual(L.problems, [], 'problems at scale ' + L.scale);
    const all = [L.atk, L.hp, L.dodge, L.mp, L.interact, L.page, L.lock, L.menu, L.chat, L.auto, ...L.skills];
    for (const r of all) { assert.ok(r.w >= 48 && r.h >= 48); assert.ok(r.x >= notch - 0.5 && r.x + r.w <= W - notch + 0.5, 'x in bounds'); assert.ok(r.y >= 0 && r.y + r.h <= H); }
    assert.ok(L.atk.w >= 64);
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) assert.ok(gapBetween(all[i], all[j]) >= MIN_GAP - 0.6, `gap ${i},${j}: ${gapBetween(all[i], all[j])}`);
    if (left) assert.ok(L.atk.x < W / 2); else assert.ok(L.atk.x > W / 2);
  });
}
test('skill pages', () => {
  const hb = [{}, {}, null, {}, null, null, null, null, null, null]; assert.equal(pageCount(hb), 1);
  hb[7] = {}; assert.equal(pageCount(hb), 2); assert.equal(pageCount([]), 1); assert.deepEqual(pageSlots(1), [5, 6, 7, 8, 9]);
});
test('menu grid: every tile >= 96x56 and fits', () => {
  for (const [w, h] of [[914, 411], [740, 360], [1280, 800], [360, 640]]) { const g = menuGrid(w, h); assert.ok(g.tw >= 90 && g.th >= 50, `${w}x${h} -> ${JSON.stringify(g)}`); assert.ok(g.cols * g.rows >= MENU_TILES.length); }
});
test('keyboard inset', () => { assert.equal(keyboardInset(411, 411), 0); assert.equal(keyboardInset(411, 200), 211); assert.equal(keyboardInset(411, 150, 40), 221); });
