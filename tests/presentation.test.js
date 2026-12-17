import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_KEYS } from '../src/game/input.js';
import * as P from '../src/ui/prefs.js';
import { MsgLog } from '../src/ui/msglog.js';

test('default keys have no conflicts and cover every remappable action', () => {
  assert.deepEqual(P.findConflicts(DEFAULT_KEYS), {});
  for (const a of P.ALL_ACTIONS) assert.ok(DEFAULT_KEYS[a], 'missing default for ' + a);
  for (const a of ['lock', 'lockPrio', 'loadout', 'preset', 'world', 'ladder', 'merccmd', 'ascension']) assert.ok(DEFAULT_KEYS[a]);
  assert.notEqual(DEFAULT_KEYS.merccmd, DEFAULT_KEYS.preset); // V vs merc orders resolved
  assert.equal(DEFAULT_KEYS.hotbar.length, 10);
});
test('mergeKeys fills new actions for old saves and ignores junk', () => {
  const k = P.mergeKeys({ up: 'ArrowUp', hotbar: ['KeyQ'], world: 5 });
  assert.equal(k.up, 'ArrowUp'); assert.equal(k.hotbar[0], 'KeyQ'); assert.equal(k.hotbar[1], 'Digit2'); assert.equal(k.world, 'KeyO'); assert.equal(k.combatlog, 'KeyZ');
});
test('rebind swaps with the current holder, never leaves a conflict', () => {
  const r = P.rebind(DEFAULT_KEYS, 'world', 'KeyJ');
  assert.equal(r.keys.world, 'KeyJ'); assert.equal(r.keys.quests, 'KeyO'); assert.equal(r.swapped, 'quests'); assert.deepEqual(P.findConflicts(r.keys), {});
  const h = P.rebind(DEFAULT_KEYS, 'hotbar:0', 'Digit2'); assert.equal(h.keys.hotbar[1], 'Digit1'); assert.equal(h.swapped, 'hotbar:1');
  const f = P.rebind(DEFAULT_KEYS, 'world', 'KeyP'); assert.equal(f.keys.ascension, 'KeyO');
  assert.equal(P.rebind(DEFAULT_KEYS, 'world', 'F5').swapped, null);
  assert.equal(DEFAULT_KEYS.world, 'KeyO'); // input not mutated
});
test('findConflicts detects duplicates', () => { const k = P.mergeKeys({}); k.map = 'KeyI'; assert.deepEqual(P.findConflicts(k).KeyI.sort(), ['inventory', 'map']); });
test('keyLabel', () => { assert.equal(P.keyLabel('KeyW'), 'W'); assert.equal(P.keyLabel('Digit0'), '0'); assert.equal(P.keyLabel('Escape'), 'Esc'); assert.equal(P.keyLabel(''), '—'); });

test('settings presets change the right things and keep language/keys', () => {
  const s = { lang: 'th', keys: { a: 1 }, quality: 'high', hud: { left: { x: 5 } } };
  P.applySettingsPreset(s, 'lowend'); assert.equal(s.quality, 'low'); assert.equal(s.fpsCap, 30); assert.equal(s.lighting, false); assert.equal(s.lang, 'th'); assert.deepEqual(s.keys, { a: 1 }); assert.deepEqual(s.hud, { left: { x: 5 } });
  P.applySettingsPreset(s, 'accessibility'); assert.equal(s.highContrast, true); assert.equal(s.reducedMotion, true); assert.equal(s.shake, 0); assert.ok(s.textScale > 1);
  P.applySettingsPreset(s, 'default'); assert.equal(s.highContrast, false); assert.equal(s.quality, 'high'); assert.equal(s.fpsCap, 0);
  P.applySettingsPreset(s, 'nope'); assert.equal(s.quality, 'high');
  const e = P.ensureDefaults({}); assert.equal(e.gameSpeed, 1); assert.equal(e.colorblind, 'off'); assert.deepEqual(e.lootRules, []);
});

test('colour-blind matrices preserve white and differ per mode', () => {
  for (const sim of [true, false]) for (const m of ['protanopia', 'deuteranopia', 'tritanopia']) {
    const w = P.applyColor(m, sim, [255, 255, 255]); for (const c of w) assert.ok(Math.abs(c - 255) <= 1, `${m} sim=${sim} white -> ${w}`);
    assert.equal(P.cbMatrixValues(m, sim).split(' ').length, 20);
  }
  assert.notEqual(P.cbMatrixValues('protanopia'), P.cbMatrixValues('tritanopia'));
  assert.notEqual(P.cbMatrixValues('protanopia', true), P.cbMatrixValues('protanopia', false));
  assert.deepEqual(P.applyColor('off', false, [10, 200, 30]), [10, 200, 30]);
  // simulation collapses red vs green: for deuteranopia pure red and pure green end up much closer than originally
  const r = P.applyColor('deuteranopia', true, [255, 0, 0]), gr = P.applyColor('deuteranopia', true, [0, 200, 0]);
  assert.ok(Math.abs(r[0] - gr[0]) < 120 && Math.abs(r[1] - gr[1]) < 120);
  // correction moves a pure red away from its sim, adding blue/green information
  const c = P.applyColor('protanopia', false, [200, 60, 60]); assert.ok(c[1] !== 60 || c[2] !== 60);
});

test('HUD layout normalisation and clamping', () => {
  const n = P.normalizeHud({ left: { x: 10.4, y: 0, s: 3, hide: true }, bogus: { x: 1 }, hotbar: { s: 1 }, menu: { x: 'a' } });
  assert.deepEqual(n, { left: { x: 10, s: 1.6, hide: true } });
  assert.deepEqual(P.normalizeHud(null), {});
  assert.deepEqual(P.clampRect({ l: -20, t: 5, r: 100, b: 60 }, 800, 600), { dx: 24, dy: 0 });
  assert.deepEqual(P.clampRect({ l: 700, t: 590, r: 850, b: 640 }, 800, 600), { dx: -54, dy: -44 });
});

test('loot rules: first match wins, empty rule matches nothing', () => {
  const sword = { id: 'sw', rarity: 2, affixes: [{ stat: 'critRate' }] }, base = { type: 'weapon', name: { en: 'Iron Sword', th: 'ดาบเหล็ก' } };
  assert.equal(P.ruleMatches({}, sword, base), false);
  assert.equal(P.ruleMatches({ text: 'sword', action: 'hide' }, sword, base), true); assert.equal(P.ruleMatches({ text: 'ดาบ' }, sword, base), true);
  assert.equal(P.ruleMatches({ type: 'armor' }, sword, base), false); assert.equal(P.ruleMatches({ affix: 'crit' }, sword, base), true); assert.equal(P.ruleMatches({ minRarity: 3 }, sword, base), false);
  const rules = [{ text: 'sword', action: 'hide' }, { minRarity: 2, action: 'highlight' }];
  assert.deepEqual(P.lootVerdict(rules, sword, base, 0), { show: false, highlight: false, rule: 0 });
  assert.deepEqual(P.lootVerdict([rules[1]], sword, base, 4), { show: true, highlight: true, rule: 0 });
  assert.deepEqual(P.lootVerdict([], sword, base, 3), { show: false, highlight: false, rule: -1 }); assert.deepEqual(P.lootVerdict([], sword, base, 2).show, true);
});

test('fog bits reveal and round-trip through base64', () => {
  const w = 40, h = 30, bits = new Uint8Array(w * h); const n = P.revealDisc(bits, w, h, 10, 10, 5); assert.ok(n > 60 && n < 100); assert.equal(P.revealDisc(bits, w, h, 10, 10, 5), 0);
  const back = P.unpackBits(P.packBits(bits), w * h); assert.deepEqual([...back], [...bits]); assert.equal(P.unpackBits('', 8).length, 8); assert.equal(P.unpackBits('!!!', 8).every(v => v === 0), true);
  assert.equal(P.revealDisc(new Uint8Array(4), 2, 2, -10, -10, 3), 0);
});

test('hotbar drag and drop: assign, swap, move, clear, nudge', () => {
  const hb = [{ t: 'skill', id: 'a' }, { t: 'skill', id: 'b' }, null, null, null, null, null, null, null, null];
  assert.deepEqual(P.hotbarDrop(hb, 3, { src: 'skill', id: 'c' })[3], { t: 'skill', id: 'c' });
  const sw = P.hotbarDrop(hb, 1, { src: 'hotbar', i: 0 }); assert.equal(sw[0].id, 'b'); assert.equal(sw[1].id, 'a');
  const mv = P.hotbarDrop(hb, 5, { src: 'hotbar', i: 0 }); assert.equal(mv[0], null); assert.equal(mv[5].id, 'a');
  const dup = P.hotbarDrop(hb, 4, { src: 'skill', id: 'a' }); assert.equal(dup.filter(x => x && x.id === 'a').length, 1); assert.equal(dup[4].id, 'a'); assert.equal(dup[0], null);
  assert.equal(P.hotbarDrop(hb, 0, { src: 'skill', id: 'a' })[0].id, 'a');
  assert.equal(P.hotbarClear(hb, 0)[0], null); assert.equal(hb[0].id, 'a'); // pure
  assert.equal(P.hotbarNudge(hb, 0, 1)[1].id, 'a'); assert.equal(P.hotbarNudge(hb, 0, -1)[0].id, 'a');
  assert.equal(P.hotbarDrop(hb, 11, { src: 'skill', id: 'z' }).length, 10); assert.equal(P.hotbarDrop(hb, 2, { src: 'bad' })[2], null);
  const it = P.hotbarDrop(hb, 2, { src: 'item', id: 'pot', uid: 'u1' }); assert.deepEqual(it[2], { t: 'item', id: 'pot', uid: 'u1' });
});

test('fps cap and pixel scale helpers', () => {
  assert.equal(P.skipFrame(100, 0, 0), false); assert.equal(P.skipFrame(10, 0, 30), true); assert.equal(P.skipFrame(40, 0, 30), false);
  assert.equal(P.pixelScaleFor(1280, 1, 0), 3); assert.equal(P.pixelScaleFor(1280, 1, 5), 5); assert.equal(P.pixelScaleFor(320, 1, 0), 2);
});

test('MsgLog keeps a bounded log and computes DPS', () => {
  const l = new MsgLog(5); for (let i = 0; i < 8; i++) l.push('dealt', 'hit' + i, '#fff', i, 10);
  assert.equal(l.items.length, 5); assert.equal(l.items[0].text, 'hit3'); assert.equal(l.totalDealt, 80); assert.equal(l.best, 10);
  assert.equal(l.dps(8, 10), 8); l.push('taken', 'ouch', '#f00', 8, 40); assert.equal(l.dtps(8, 10), 4); assert.equal(l.recent(10, 'taken').length, 1); assert.equal(l.recent(10, 'panel').every(e => e.kind !== 'dealt'), true);
  l.push('loot', 'x', '#fff', 9); assert.equal(l.recent(3, 'all').length, 3); l.clear(); assert.equal(l.items.length, 0); assert.equal(l.totalDealt, 0);
});
