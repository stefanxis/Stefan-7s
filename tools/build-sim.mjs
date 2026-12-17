#!/usr/bin/env node
// Build-level balance harness (F21): for every class x sin build at a few levels, simulate a greedy skill rotation against a fixed reference
// dummy (deterministic: no crits, no variance) and report sustained DPS, flagging outlier builds.   node tools/build-sim.mjs [--json] [--strict]
import { ALL_SKILLS, CLASS_DEFS, SIN_DEFS, SKILL_BY_ID } from '../src/data/skills.js';
import { setGameData } from '../src/systems/data.js';
import { computeStats, damage } from '../src/systems/stats.js';
import { castDamage } from './skill-audit.mjs';

setGameData({ SKILL_BY_ID, SIN_DEFS, CLASS_DEFS });
const WEAPON = { swordsman: 'sword', paladin: 'shield-sword', assassin: 'dagger', archer: 'bow', mage: 'staff', necromancer: 'scythe' };
const BASIC_RATE = { sword: 0.42, 'shield-sword': 0.5, dagger: 0.28, bow: 0.5, staff: 0.6, scythe: 0.65 }, MAGIC_WEAPONS = new Set(['staff', 'wand', 'tome']), CAST_TIME = 0.35;
export const LEVELS = [30, 60, 100], SIM_SECONDS = 30, DT = 0.1, MP_REGEN = 0.02;
const median = a => { const s = [...a].sort((x, y) => x - y), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };

/** points spent: all attribute points into the class's primary stat (what a sensible player does) */
function buildChar(cls, sin, lvl) {
  const primary = { swordsman: 'str', paladin: 'str', assassin: 'dex', archer: 'dex', mage: 'int', necromancer: 'int' }[cls] || 'str';
  const alloc = { str: 0, dex: 0, int: 0, vit: 0 }; alloc[primary] = (lvl - 1) * 3;
  return { cls, sin, lvl, alloc, equipment: {}, buffs: [], paragon: { lvl: 0, alloc: {} } };
}
export function simulateBuild(cls, sin, lvl, seconds = SIM_SECONDS) {
  const ch = buildChar(cls, sin, lvl), stats = computeStats(ch);
  const dummy = { lvl, stats: { def: lvl * 2.2, mdef: lvl * 2.2, hp: 1e9 }, resist: {} };
  const skills = ALL_SKILLS.filter(s => s.cls === cls && s.type !== 'passive' && s.kind !== 'passive' && (s.lvlReq || 1) <= lvl && (s.params?.dmg ?? 0) > 0 && !s.unlock && s.type !== 'movement');
  const per = skills.map(sk => { const raw = castDamage(sk); const r = damage({ lvl, stats, element: sk.params.element }, dummy, { kind: sk.kind, params: { ...sk.params, hits: 1, dmg: raw, element: sk.params.element || 'physical' } }, {}); const cdr = Math.min(0.5, stats.cdr || 0); return { sk, dmg: r.amount, cd: Math.max(0.5, (sk.cd || 1) * (1 - cdr)), mp: sk.mp || 0, t: 0 }; });
  // basic attacks (game.js basicAttack): the free auto-attack fills every moment the character is not casting
  const wt = WEAPON[cls] || 'sword', base = BASIC_RATE[wt] || 0.45, magic = MAGIC_WEAPONS.has(wt), aspd = Math.max(0.3, stats.aspd || 1);
  const basicOf = c => damage({ lvl, stats, element: magic ? 'arcane' : 'physical' }, dummy, { kind: 'slash', params: { dmg: c === 0 ? 1.45 : 1, element: magic ? 'arcane' : 'physical', magic } }, {}).amount;
  let mp = stats.mp ?? 100, total = 0, busy = 0, combo = 0; const maxMp = mp;
  for (let t = 0; t < seconds; t += DT) {
    mp = Math.min(maxMp, mp + (2 + (stats.int || 0) * 0.05) * DT); for (const s of per) s.t -= DT; busy -= DT;
    if (busy > 0) continue;
    let best = null; for (const s of per) if (s.t <= 0 && s.mp <= mp && (!best || s.dmg / Math.max(0.5, s.cd) > best.dmg / Math.max(0.5, best.cd))) best = s;
    if (best) { total += best.dmg; mp -= best.mp; best.t = best.cd; busy = CAST_TIME; }
    else { combo = (combo + 1) % 3; total += basicOf(combo); busy = base / aspd; }
  }
  return { cls, sin, lvl, dps: total / seconds, hp: stats.hp, skills: skills.length };
}
export function simulateAll() {
  const rows = []; for (const cls of Object.keys(CLASS_DEFS)) for (const sin of Object.keys(SIN_DEFS)) for (const lvl of LEVELS) rows.push(simulateBuild(cls, sin, lvl));
  return rows;
}
/** outliers per level: builds whose dps is beyond `k` x the median (either direction) */
export function outliers(rows, k = 2.2) {
  const out = []; for (const lvl of LEVELS) { const at = rows.filter(r => r.lvl === lvl), m = median(at.map(r => r.dps)); for (const r of at) { const ratio = r.dps / m; if (ratio > k || ratio < 1 / k) out.push({ ...r, ratio: +ratio.toFixed(2), median: +m.toFixed(1) }); } }
  return out;
}
if (process.argv[1] && process.argv[1].endsWith('build-sim.mjs')) {
  const rows = simulateAll(), bad = outliers(rows);
  if (process.argv.includes('--json')) console.log(JSON.stringify({ rows, outliers: bad }, null, 1));
  else { for (const lvl of LEVELS) { console.log(`-- level ${lvl}`); for (const r of rows.filter(r => r.lvl === lvl).sort((a, b) => b.dps - a.dps).slice(0, 4)) console.log(`  top ${r.cls}/${r.sin} dps ${r.dps.toFixed(1)}`); const lo = rows.filter(r => r.lvl === lvl).sort((a, b) => a.dps - b.dps)[0]; console.log(`  low ${lo.cls}/${lo.sin} dps ${lo.dps.toFixed(1)}`); } console.log(bad.length ? 'OUTLIERS:\n' + bad.map(b => `  ${b.cls}/${b.sin} L${b.lvl} x${b.ratio}`).join('\n') : 'no outlier builds'); }
  if (process.argv.includes('--strict') && bad.length) process.exit(1);
}
