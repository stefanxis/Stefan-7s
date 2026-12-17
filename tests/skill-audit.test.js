import test from 'node:test';
import assert from 'node:assert/strict';
import { run } from '../tools/skill-audit.mjs';
import { ALL_SKILLS } from '../src/data/skills.js';
import { MUTATIONS } from '../src/data/monsters.js';

test('skill audit: no param/description errors, no damage outliers', () => {
  const r = run(ALL_SKILLS);
  assert.deepEqual(r.paramIssues, [], JSON.stringify(r.paramIssues.slice(0, 3)));
  assert.deepEqual(r.descIssues, [], JSON.stringify(r.descIssues.slice(0, 3)));
  assert.equal(r.outliers.length, 0, r.outliers.map(o => o.id).join(','));
});
test('skills: multi-hit counts are positive integers', () => {
  for (const s of ALL_SKILLS) for (const k of ['count', 'hits']) if (s.params?.[k] != null) assert.ok(Number.isInteger(s.params[k]) && s.params[k] >= 1, `${s.id}.${k}=${s.params[k]}`);
});
test('doppelganger mutation data', () => {
  const d = MUTATIONS.find(m => m.id === 'doppelganger');
  assert.ok(d && d.minLvl >= 1 && d.chance > 0 && d.chance < 0.01 && d.trigger === 'kill-without-damage' && d.triggerKills > 0 && d.expMult > 1 && d.dropMult > 1 && d.drops?.length);
});
