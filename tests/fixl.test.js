import test from 'node:test';
import assert from 'node:assert/strict';
import { mapName, MAP_BY_ID } from '../src/data/maps.js';
import { DEFAULT_KEYS } from '../src/game/input.js';
import { KEY_GROUPS, ALL_ACTIONS, mergeKeys } from '../src/ui/prefs.js';
import * as BL from '../src/systems/botlogic.js';
import { STRINGS } from '../src/data/i18n.js';

test('mapName: localized, never the raw id for known maps', () => {
  assert.equal(mapName('emerald_edge', 'th'), MAP_BY_ID.emerald_edge.name.th); assert.equal(mapName('emerald_edge', 'en'), 'Emerald Edge');
  assert.equal(mapName('nope', 'th'), 'nope'); assert.equal(mapName('', 'en'), '');
});
test('keyboard attack key exists, is bound by default and is rebindable', () => {
  assert.equal(typeof DEFAULT_KEYS.attack, 'string'); assert.ok(ALL_ACTIONS.includes('attack')); assert.equal(mergeKeys({}).attack, DEFAULT_KEYS.attack);
  const used = Object.entries(DEFAULT_KEYS).filter(([k, v]) => k !== 'attack' && v === DEFAULT_KEYS.attack); assert.equal(used.length, 0, 'no default key conflict');
});
test('bots answer in the language the player typed, otherwise the UI language', () => {
  const a = { id: 'x1', lvl: 5, pers: { social: 1 } }; let n = 0;
  for (let i = 0; i < 80; i++) { let s = i + 1; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647); const th = BL.chatReply('ชวนปาร์ตี้ไหม', { ...a, id: 'q' + i }, rnd, 'en'); if (th) { n++; assert.match(th.text, /[\u0e00-\u0e7f]/); } }
  assert.ok(n > 10); assert.equal(BL.botLang(a, 'th'), 'th'); assert.equal(BL.botLang(a, 'en'), 'en');
});
test('monster family names are translated', () => { assert.ok(STRINGS['family.slime'].th && STRINGS['family.wolf'].en); });
