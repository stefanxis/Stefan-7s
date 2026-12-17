import test from 'node:test'; import assert from 'node:assert/strict';
import { REG, GROUPS } from '../src/vfx/skills/index.js';
import { CLASS_SKILLS, SIN_SKILLS } from '../src/data/skills.js';
const groups = { ...CLASS_SKILLS, sins: ['pride', 'greed', 'lust', 'envy'].flatMap(k => SIN_SKILLS[k]), sins2: ['gluttony', 'wrath', 'sloth'].flatMap(k => SIN_SKILLS[k]) };
for (const [name, list] of Object.entries(groups)) {
  test('bespoke vfx coverage: ' + name, () => {
    const g = GROUPS[name]; const missing = [];
    for (const s of list) { if (s.type === 'passive' || s.kind === 'passive') continue; if (!g.cast[s.id]) missing.push(s.id); if (s.kind === 'ground' && !g.ground[s.id]) missing.push(s.id + ':ground'); if (s.kind === 'projectile' && !g.proj[s.id]) missing.push(s.id + ':proj'); }
    assert.deepEqual(missing, [], name + ' missing bespoke vfx');
  });
}
test('bespoke vfx are unique functions', () => { const seen = new Set(); for (const k of ['cast', 'ground']) for (const [id, f] of Object.entries(REG[k])) { const src = f.toString().replace(/\s+/g, ''); assert.ok(!seen.has(k + src), 'duplicate body ' + id); seen.add(k + src); } });
