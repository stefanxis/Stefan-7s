// Monster-AI evaluation (Playwright + real built game). Usage: node tools/mai-eval.mjs <dist.html> <label> [--runs=3] [--secs=40] [--shots=reports/mai-<label>]
// A scripted "decent" player (kites to melee range, uses basic attacks, dodges telegraphs after a 0.25 s reaction, 80% of the time)
// fights a mixed pack (melee, charger, ranged, caster, elite). We log what a designer cares about:
//  attacks per minute (pressure), telegraph length (readability), hit-rate of attacks, damage taken, simultaneous wind-ups,
//  how widely the attackers are spread around the player (flanking), and time to clear.
import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright')); }
import fs from 'node:fs'; import path from 'node:path';
const file = path.resolve(process.argv[2] || 'dist/index.html'), label = process.argv[3] || 'run';
const arg = (k, d) => { const a = process.argv.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const OKP = +arg('ok', 0.8), RUNS = +arg('runs', 3), SECS = +arg('secs', 40), SHOT = arg('shots', ''), JSON_OUT = arg('json', '');
const browser = await chromium.launch(); const all = [];
for (let run = 0; run < RUNS; run++) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; page.on('pageerror', e => errs.push(e.message.slice(0, 200)));
  await page.goto('file://' + file); await page.waitForFunction(() => window.__g && window.__g.hud && window.__ui, null, { timeout: 30000 }); await page.waitForTimeout(400);
  await page.evaluate(() => window.__g.startNew({ name: 'E', cls: 'swordsman', sin: 'wrath', slot: 0 })); await page.waitForTimeout(300);
  await page.evaluate(({ run, secs, OKP }) => {
    const g = window.__g; (g.char.flags || (g.char.flags = {})).tutorial = 'done'; window.__ui.closeAll(); g.loadMap('emerald_edge', 'town'); g.paused = false; g.safe = false; g.state = 'play';
    const seedRng = (s) => { let a = s >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
    g.rnd = seedRng(1000 + run); const pr = seedRng(77 + run);
    const p = g.player; p.x = g.map.start.x + 40; p.y = g.map.start.y + 40;  p.stats.eva = 0; p.stats.block = 0; g.testFlags = { }; g.monsters.length = 0;
    const D = window.__D, ids = { melee: D.MONSTERS.filter(m => m.ai === 'melee' && m.rank === 'normal' && m.lvl <= 13), charger: D.MONSTERS.filter(m => m.ai === 'charger' && m.rank === 'normal' && m.lvl <= 28), ranged: D.MONSTERS.filter(m => m.ai === 'ranged' && m.rank === 'normal' && m.lvl <= 14), caster: D.MONSTERS.filter(m => m.ai === 'caster' && m.rank === 'normal' && m.lvl <= 31), elite: D.MONSTERS.filter(m => m.rank === 'elite' && m.ai !== 'tank' && m.lvl <= 34) };
    const mk = (list, n, rank) => { for (let i = 0; i < n; i++) { const d = list[i % list.length]; const a = pr() * 6.283, dist = 150 + pr() * 40; const m = g.spawnMonster(d, p.x + Math.cos(a) * dist, p.y + Math.sin(a) * dist, { lvl: 6, noMutation: true, rank }); if (m) { m.aggro = true; m.spawnT = 0; m.hp = m.maxHp = Math.round(m.maxHp * 0.6); } } };
    mk(ids.melee, 4); mk(ids.charger, 2); mk(ids.ranged, 2); mk(ids.caster, 2); mk(ids.elite, 1, 'elite');
    const mons = g.monsters.filter(m => !m.dead); const spawned = mons.length;
    const S = { att: 0, hits: 0, dmg: 0, tele: [], simMax: 0, simSum: 0, simN: 0, spreadSum: 0, spreadN: 0, close: 0, closeN: 0, dodged: 0, dodgeTry: 0, retreats: 0, combo: 0 }; const wasW = new Map(); let hp0 = p.hp, dodgeCd = 0, react = new Map(), t = 0, clearT = null;
    const dt = 1 / 60; g.step(dt); g.step(dt); p.hp = p.maxHp; hp0 = p.hp; S.mx = p.maxHp;
    const state = { f: 0, done: false }; const step = n => { for (let k = 0; k < n && !state.done && state.f < secs * 60; k++, state.f++) {
      t += dt; const alive = g.monsters.filter(m => !m.dead && !m.ally); if (!alive.length) { clearT = t; state.done = true; break; }
      // --- player policy
      dodgeCd -= dt; let nm = null, nd = 1e9; for (const m of alive) { const d = Math.hypot(m.x - p.x, m.y - p.y); if (d < nd) { nd = d; nm = m; } }
      const aim = Math.atan2(nm.y - p.y, nm.x - p.x); p.aim = aim;
      let threat = null;
      for (const m of alive) { const T = m.tele; if (m.state !== 'windup' || !T) continue; const dx = p.x - (T.kind === 'circle' ? T.x : m.x), dy = p.y - (T.kind === 'circle' ? T.y : m.y), d = Math.hypot(dx, dy); let hit = false;
        if (T.kind === 'circle') hit = d < T.r + 8; else if (T.kind === 'cone') { const df = Math.atan2(Math.sin(Math.atan2(dy, dx) - T.a), Math.cos(Math.atan2(dy, dx) - T.a)); hit = d < T.r + 10 && Math.abs(df) < T.arc / 2 + 0.2; }
        else if (T.kind === 'line' || T.kind === 'dash') { const al = dx * Math.cos(T.a) + dy * Math.sin(T.a), sd = Math.abs(-dx * Math.sin(T.a) + dy * Math.cos(T.a)); hit = al > 0 && al < (T.len || 130) + 10 && sd < (T.w || 8) + 8; } else if (T.kind === 'nova') hit = d < (T.r || 40) + 8;
        if (hit) { const k = m; if (!react.has(k)) react.set(k, { t0: t, ok: pr() < OKP }); const rr = react.get(k); if (rr.ok && t - rr.t0 > 0.25) threat = { m, T }; } }
      if (threat && dodgeCd <= 0 && p.sta > 25) { const T = threat.T, mx = threat.m; const away = Math.atan2(p.y - mx.y, p.x - mx.x); const side = away + (pr() < 0.5 ? 1.57 : -1.57); g.dodge(T.kind === 'circle' || T.kind === 'nova' ? away : side); dodgeCd = 0.55; S.dodgeTry++; }
      else if (p.dodgeT <= 0) { const sp = 78 * dt; let ang = null; if (nd > 34) ang = aim; if (ang != null) { const nx = p.x + Math.cos(ang) * sp, ny = p.y + Math.sin(ang) * sp; const tx = (nx / 16) | 0, ty = (ny / 16) | 0; if (!g.map.solid[tx + ty * g.map.w]) { p.x = nx; p.y = ny; } } }
      if (nd < 42 && p.atkT <= 0 && !p.dead) g.basicAttack(aim);
      g.step(dt);
      // --- metrics
      let sim = 0; const angs = [];
      for (const m of alive) { const w = m.state === 'windup' && m.tele; if (w && !wasW.get(m)) { S.att++; S.tele.push(m.tele.dur); wasW.set(m, true); if (m.combo) S.combo++; } else if (!w && wasW.get(m)) { wasW.set(m, false); react.delete(m); } if (w) sim++; if (m.retreatT > 0 && !m._cr) { m._cr = 1; S.retreats++; } const d = Math.hypot(m.x - p.x, m.y - p.y); if (d < 140) angs.push(Math.atan2(m.y - p.y, m.x - p.x)); S.closeN++; if (d < 60) S.close++; }
      S.simMax = Math.max(S.simMax, sim); S.simSum += sim; S.simN++;
      if (angs.length >= 3) { let sx = 0, sy = 0; for (const a of angs) { sx += Math.cos(a); sy += Math.sin(a); } S.spreadSum += 1 - Math.hypot(sx, sy) / angs.length; S.spreadN++; }   // 1 = fully surrounded, 0 = all on one side
      if (p.hp < hp0 - 0.01) { S.hits++; S.dmg += hp0 - p.hp; } hp0 = p.hp; if (p.hp < p.maxHp * 0.5) p.hp = hp0 = p.maxHp;   // keep the sample going
    }
    };
    window.__mai = { step, done: () => state.done || state.f >= secs * 60, result: () => ({ spawned, secs: t, cleared: clearT, att: S.att, hits: S.hits, dmg: Math.round(S.dmg), teleMin: S.tele.length ? Math.min(...S.tele) : 0, teleAvg: S.tele.length ? S.tele.reduce((a, b) => a + b, 0) / S.tele.length : 0, simMax: S.simMax, simAvg: S.simSum / Math.max(1, S.simN), spread: S.spreadSum / Math.max(1, S.spreadN), closeFrac: S.close / Math.max(1, S.closeN), dodgeTry: S.dodgeTry, retreats: S.retreats, combo: S.combo, left: g.monsters.filter(m => !m.dead && !m.ally).length }) };
  }, { run, secs: SECS, OKP });
  const shotAt = new Set([360, 840, 1500]); let si = 0; const hudOff = () => page.evaluate(() => window.__g.hud.setVisible?.(true));
  while (!(await page.evaluate(() => window.__mai.done()))) { const f = await page.evaluate(() => { window.__mai.step(30); window.__g.render(); return window.__mai.f ?? 0; }); si += 30; if (SHOT && run === 0 && shotAt.has(si)) await page.screenshot({ path: `${SHOT}-${[...shotAt].indexOf(si) + 1}.png` }); }
  const r = await page.evaluate(() => window.__mai.result());
  r.errors = errs.slice(0, 3); all.push(r); console.log(label, 'run', run, JSON.stringify({ ...r, teleAvg: +r.teleAvg.toFixed(2), simAvg: +r.simAvg.toFixed(2), spread: +r.spread.toFixed(2), closeFrac: +r.closeFrac.toFixed(2), secs: +r.secs.toFixed(1) }));
  await page.close();
}
const avg = k => all.reduce((a, r) => a + (r[k] || 0), 0) / all.length;
const sum = { label, runs: RUNS, attPerMin: avg('att') / (avg('secs') / 60), hitRate: avg('hits') / Math.max(1, avg('att')), dmg: avg('dmg'), dmgPerMin: avg('dmg') / (avg('secs') / 60), teleMin: Math.min(...all.map(r => r.teleMin)), teleAvg: avg('teleAvg'), simMax: Math.max(...all.map(r => r.simMax)), simAvg: avg('simAvg'), spread: avg('spread'), clearSecs: avg('secs'), left: avg('left'), dodgeTry: avg('dodgeTry'), retreats: avg('retreats'), combo: avg('combo') };
console.log('SUMMARY', JSON.stringify(sum)); if (JSON_OUT) fs.writeFileSync(JSON_OUT, JSON.stringify({ sum, all }, null, 1));
await browser.close();
