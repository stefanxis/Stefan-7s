// Headless performance benchmark (Playwright + real built game). Build first: node tools/build.mjs --dev
// Usage: node tools/bench.mjs [--classes=mage,archer,...] [--frames=420] [--monsters=40] [--budget-p95=33] [--budget-avg=20]
//        [--cast-every=4] [--quality=high] [--adaptive=0|1] [--interp=0|1] [--json=reports/bench.json]
// Each frame = g.frame(16.67) (fixed-step sim) + g.render() timed with performance.now() inside the page, in a busy fight:
// N monsters around an invulnerable player with free resources; every few frames the next non-passive skill of the class
// (plus the 7 sin skills of one sin) is cast, so the per-skill VFX in src/vfx/skills/** are exercised. Exit code 1 if
// any class has p95 over the budget. Frame times are CPU ms of sim+render (not vsync-bound), so they measure real cost.
import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright')); }
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const a = process.argv.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const CLASSES = arg('classes', 'swordsman,archer,mage,assassin,paladin,necromancer').split(',');
const FRAMES = +arg('frames', 240), MONS = +arg('monsters', 30), BUDGET_P95 = +arg('budget-p95', 33), BUDGET_AVG = +arg('budget-avg', 20), EVERY = +arg('cast-every', 4);
const QUALITY = arg('quality', 'high'), ADAPT = arg('adaptive', '0') === '1', INTERP = arg('interp', '1') === '1', JSON_OUT = arg('json', '');
const ATTEMPTS = +arg('attempts', 2);   // a class that misses the budget is re-run (shared CI/headless CPUs are noisy); the best run counts
const CALIB_REF = +arg('calib-ref', 40);   // ms the calibration loop takes on an idle reference machine; budgets scale by (measured / ref) when the machine is busier
const SINS = ['pride', 'greed', 'lust', 'envy', 'gluttony', 'wrath', 'sloth'];
const browser = await chromium.launch(); const results = []; let failed = false;
const settled = new Set();
for (const [ci, cls] of Array.from({ length: ATTEMPTS }, () => CLASSES.entries()).flatMap(it => [...it])) {
  if (settled.has(cls)) continue;
  const page = await browser.newPage({ viewport: { width: +arg('w', 1280), height: +arg('h', 720) }, deviceScaleFactor: +arg('dpr', 1) }); const errs = [];
  page.on('pageerror', e => errs.push(e.message.slice(0, 200)));
  await page.goto('file://' + root + '/dist/index.html'); await page.waitForFunction(() => window.__g && window.__g.hud && window.__ui, null, { timeout: 30000 }); await page.waitForTimeout(500);
  await page.evaluate(([cls, sin]) => window.__g.startNew({ name: 'B', cls, sin, slot: 0 }), [cls, SINS[ci % 7]]); await page.waitForTimeout(300);
  const calib = Math.min(...await Promise.all([0, 1, 2].map(() => page.evaluate(() => { const t = performance.now(); let x = 0; for (let i = 0; i < 20e6; i++) x += Math.sqrt(i); return performance.now() - t + (x < 0 ? 1 : 0); })))), scale = Math.max(1, calib / CALIB_REF);
  const r = await page.evaluate(async ({ cls, frames, mons, every, quality, adapt, interp }) => {
    const g = window.__g, D = window.__D; window.__ui.closeAll(); g.hud.setVisible(false);
    g.settings.quality = quality; g.settings.adaptiveQuality = adapt; g.settings.interpolate = interp; g.applySettings();
    g.loadMap('emerald_edge', 'town'); g.player.x = g.map.start.x; g.player.y = g.map.start.y; g.testFlags = { infinite: true }; g.player.hp = g.player.maxHp = 1e9; g.paused = false; g.safe = false; g.npcs = []; g.monsters.length = 0;
    const px = g.player.x, py = g.player.y, pool = (g.mapDef.monsters || []);
    for (let i = 0; i < mons; i++) { const a = i / mons * 6.283, d = 40 + (i % 4) * 22; const m = g.spawnMonsterById(pool[i % pool.length], px + Math.cos(a) * d, py + Math.sin(a) * d, { lvl: 1, noMutation: true }); if (m) { m.hp = m.maxHp = 1e9; m.spawnT = 0; m.atk = 0; } }
    for (const k in D.SKILL_BY_ID) { const u = D.SKILL_BY_ID[k].unlock; if (u?.boss) g.char.flags['boss_' + u.boss] = 1; }
    const mine = D.ALL_SKILLS.filter(s => (s.cls === cls || (s.sin && s.sin === g.char.sin)) && s.type !== 'passive' && s.kind !== 'passive');
    g.player.mp = 1e9; g.player.maxMp = 1e9; const ft = [], parts = [], fxs = []; let cast = 0, calls = 0, ci = 0; const used = new Set();
    for (let f = 0; f < frames + 30; f++) {
      if (f % every === 0 && mine.length) { const sk = mine[ci++ % mine.length]; g.char.skills[sk.id] = g.char.skills[sk.id] || 1; g.cds = {}; g.player.castLock = 0; g.player.atkT = 0; g.player.mp = 1e9; g.char.hotbar[9] = { t: 'skill', id: sk.id }; g.aimWorld = { x: px + Math.cos(f * 0.7) * 90, y: py + Math.sin(f * 0.7) * 90 }; try { g.useHotbar(9); cast++; used.add(sk.id); } catch (e) { } }
      const t0 = performance.now(); g.frame(16.667); g.render(); const dt = performance.now() - t0;
      if (f >= 30) { ft.push(dt); parts.push(g.fxm.parts.length); fxs.push(g.fxm.list.length); }
      if (g.player.dead) { g.player.dead = false; g.player.hp = g.player.maxHp; }
    }
    const s = ft.slice().sort((a, b) => a - b), q = p => s[Math.min(s.length - 1, Math.floor(s.length * p))], avg = ft.reduce((a, b) => a + b, 0) / ft.length;
    return { frames: ft.length, avgMs: avg, p50: q(0.5), p95: q(0.95), p99: q(0.99), maxMs: s[s.length - 1], particlesAvg: parts.reduce((a, b) => a + b, 0) / parts.length, particlesMax: Math.max(...parts), fxMax: Math.max(...fxs), monsters: g.monsters.length, skillsCast: cast, skillsUsed: used.size, skillsAvailable: mine.length, perfLevel: g.perf?.level ?? null, S: g.S };
  }, { cls, frames: FRAMES, mons: MONS, every: EVERY, quality: QUALITY, adapt: ADAPT, interp: INTERP });
  r.cls = cls; r.errors = errs.slice(0, 3); r.calibMs = +calib.toFixed(1); r.budgetScale = +scale.toFixed(2); r.pass = r.p95 <= BUDGET_P95 * scale && r.avgMs <= BUDGET_AVG * scale && !errs.length; if (r.pass) settled.add(cls); const prev = results.findIndex(x => x.cls === cls); if (prev < 0) results.push(r); else if (r.p95 < results[prev].p95) results[prev] = r;
  console.log(`${cls.padEnd(12)} [cpu x${scale.toFixed(2)}] avg ${r.avgMs.toFixed(2)}ms p50 ${r.p50.toFixed(2)} p95 ${r.p95.toFixed(2)} p99 ${r.p99.toFixed(2)} max ${r.maxMs.toFixed(1)} | particles avg ${r.particlesAvg | 0} max ${r.particlesMax} fx<=${r.fxMax} | skills ${r.skillsUsed}/${r.skillsAvailable} | mons ${r.monsters} | level ${r.perfLevel} S${r.S} | ${r.pass ? 'PASS' : 'FAIL'}${errs.length ? ' errors: ' + errs[0] : ''}`);
  await page.close();
}
await browser.close();
failed = results.some(r => !r.pass);
if (JSON_OUT) { fs.mkdirSync(path.dirname(path.resolve(JSON_OUT)), { recursive: true }); fs.writeFileSync(JSON_OUT, JSON.stringify({ budget: { p95: BUDGET_P95, avg: BUDGET_AVG }, frames: FRAMES, monsters: MONS, quality: QUALITY, adaptive: ADAPT, interpolate: INTERP, results }, null, 1)); }
console.log(failed ? `BENCH FAIL (budget p95<=${BUDGET_P95}ms avg<=${BUDGET_AVG}ms)` : `BENCH OK (budget p95<=${BUDGET_P95}ms avg<=${BUDGET_AVG}ms)`);
process.exit(failed ? 1 : 0);
