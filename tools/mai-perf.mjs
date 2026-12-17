// Sim-cost check for the monster AI on big fields: loads the biggest field, wakes the 60 monsters nearest the player (aggro) and times g.step().
// Usage: node tools/mai-perf.mjs <dist.html> [label]
import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright')); }
import path from 'node:path';
const file = path.resolve(process.argv[2] || 'dist/index.html'), label = process.argv[3] || 'run';
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(e.message.slice(0, 200)));
await p.goto('file://' + file); await p.waitForFunction(() => window.__g && window.__g.hud && window.__ui, null, { timeout: 30000 }); await p.waitForTimeout(400);
await p.evaluate(() => window.__g.startNew({ name: 'P', cls: 'swordsman', sin: 'wrath', slot: 0 })); await p.waitForTimeout(300);
const r = await p.evaluate(() => {
  const g = window.__g; (g.char.flags || (g.char.flags = {})).tutorial = 'done'; window.__ui.closeAll(); const D = window.__D;
  const fields = D.MAPS.filter(m => m.kind === 'field').sort((a, b) => b.w * b.h - a.w * a.h); g.loadMap(fields[0].id, 'town'); g.paused = false; g.safe = false; g.state = 'play'; g.testFlags = { infinite: true };
  const P = g.player; P.hp = P.maxHp = 1e9; const total = g.monsters.length;
  const near = g.monsters.filter(m => !m.dead).sort((a, b) => Math.hypot(a.x - P.x, a.y - P.y) - Math.hypot(b.x - P.x, b.y - P.y)).slice(0, 60); let k = 0; for (const m of near) { for (let t = 0; t < 12; t++) { const a = (k * 2.399 + t) % 6.283, r = 70 + (k % 7) * 18, x = P.x + Math.cos(a) * r, y = P.y + Math.sin(a) * r; if (!g.map.solid[(x / 16 | 0) + (y / 16 | 0) * g.map.w]) { m.x = x; m.y = y; break; } } k++; m.home = { x: m.x, y: m.y }; m.aggro = true; m.spawnT = 0; m.hp = m.maxHp = 1e9; }
  const a0 = g.monsters.filter(m => m.aggro && !m.dead).length; const ts = []; for (let i = 0; i < 400; i++) { const t0 = performance.now(); g.step(1 / 60); ts.push(performance.now() - t0); }
  const s = ts.slice(30).sort((a, b) => a - b); return { map: fields[0].id, total, aggro0: a0, aggro: g.monsters.filter(m => m.aggro && !m.dead).length, retreating: g.monsters.filter(m => m.retreatT > 0).length, windups: g.monsters.filter(m => m.state === 'windup').length, avg: s.reduce((a, c) => a + c, 0) / s.length, p95: s[Math.floor(s.length * 0.95)], max: s[s.length - 1] };
});
console.log(label, JSON.stringify({ ...r, avg: +r.avg.toFixed(2), p95: +r.p95.toFixed(2), max: +r.max.toFixed(1) }), 'errs', errs.length); await b.close();
