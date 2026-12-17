import test from 'node:test';
import assert from 'node:assert/strict';
import { genderOf, GENDERS } from '../src/art/gender.js';
import { adventurerLook } from '../src/systems/worldfx.js';

test('genderOf: explicit, old saves, seeded bots', () => {
  assert.deepEqual(GENDERS, ['male', 'female']);
  assert.equal(genderOf({ name: 'x', cls: 'archer' }), 'male');
  assert.equal(genderOf({ name: 'x', gender: 'female' }), 'female');
  assert.equal(genderOf({ gender: 'bogus' }), 'male');
  const ids = Array.from({ length: 40 }, (_, i) => ({ id: 'bot' + i, cls: 'archer' }));
  const g = ids.map(genderOf);
  assert.deepEqual(g, ids.map(genderOf));
  assert.ok(g.includes('male') && g.includes('female'));
  assert.equal(adventurerLook({ id: 'bot3', cls: 'mage' }).gender, genderOf({ id: 'bot3' }));
});
