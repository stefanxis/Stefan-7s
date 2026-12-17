// F21: build-level simulation harness (tools/build-sim.mjs) is deterministic, covers every class x sin x level and flags outlier builds.
import test from 'node:test';
import assert from 'node:assert/strict';
import { simulateAll, simulateBuild, outliers, LEVELS } from '../tools/build-sim.mjs';
import { CLASS_DEFS, SIN_DEFS } from '../src/data/skills.js';

test('build sim: deterministic, covers every build, dps grows with level', () => {
  const a = simulateAll(), b = simulateAll(); assert.deepEqual(a, b);
  assert.equal(a.length, Object.keys(CLASS_DEFS).length * Object.keys(SIN_DEFS).length * LEVELS.length);
  for (const cls of Object.keys(CLASS_DEFS)) { const d = LEVELS.map(l => simulateBuild(cls, 'wrath', l).dps); assert.ok(d[0] > 0 && d[1] > d[0] && d[2] > d[1], cls + ' ' + d.join(',')); }
});
test('build sim: no build is a wild outlier (>4x or <0.2x of the level median); milder outliers are reported by the tool', () => {
  const wild = outliers(simulateAll(), 4); assert.deepEqual(wild.map(w => `${w.cls}/${w.sin}@${w.lvl}x${w.ratio}`), []);
  assert.ok(outliers(simulateAll(), 1.01).length > 0, 'the detector does flag builds when the threshold is tight');
});
