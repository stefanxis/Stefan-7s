// Phone-emulation frame-time bench (Playwright + built dist/index.html). Build first: node tools/build.mjs --prod
// Usage: node tools/phonebench.mjs [--scn=fight|town] [--throttle=4] [--dpr=2.625] [--w=914 --h=411] [--secs=8] [--cls=mage]
//        [--settings='{"charDetail":"high"}'] [--fresh=1 (first run: let the game pick its device preset)] [--shot=reports/x.png] [--label=name] [--json=file]
// Reports: JS work ms per game frame (sim+render, from g.perf), real requestAnimationFrame interval histogram, heap, canvas count.
import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright')); }
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const a = process.argv.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const SCN = arg('scn', 'fight'), THR = +arg('throttle', 4), DPR = +arg('dpr', 2.625), W = +arg('w', 914), H = +arg('h', 411), SECS = +arg('secs', 8), CLS = arg('cls', 'mage');
const EVERY = +arg('every', 10); const SET = JSON.parse(arg('settings', '{}')), SHOT = arg('shot', ''), LABEL = arg('label', ''), MOBILE = arg('mobile', '1') === '1', MONS = +arg('monsters', 40), FILE = arg('file', root + '/dist/index.html');
const UA = 'Mozilla/5.0 (Linux; Android 12; SM-A525F Build/SP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0.0.0 Mobile Safari/537.36';
const browser = await chromium.launch({ args: ['--enable-precise-memory-info', '--js-flags=--expose-gc'] });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: DPR, hasTouch: MOBILE, isMobile: MOBILE, ...(MOBILE ? { userAgent: UA } : {}) });
const page = await ctx.newPage(); const CSS = arg('css', ''); const errs = []; page.on('pageerror', e => errs.push(e.message.slice(0, 200)));
const cdp = await ctx.newCDPSession(page);
const t0 = Date.now(); await page.goto('file://' + FILE + arg('query', ''));
await page.waitForFunction(() => window.__g && window.__g.hud && window.__ui, null, { timeout: 60000 }); await page.waitForFunction(() => window.__g.state === 'menu' || window.__g.state === 'play', null, { timeout: 60000 }).catch(() => { });
const startupMs = Date.now() - t0;
if (THR > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: THR });
if (CSS) await page.addStyleTag({ content: CSS });
await page.waitForTimeout(500);
await page.evaluate(([cls, set]) => { const g = window.__g; Object.assign(g.settings, set); g.applySettings(); g.startNew({ name: 'B', cls, sin: 'pride', slot: 0 }); }, [CLS, SET]);
await page.waitForTimeout(800);
await page.evaluate(([scn, mons, EVERY]) => {
  const g = window.__g, D = window.__D; window.__ui.closeAll(); g.paused = false; g.testFlags = { infinite: true }; g.player.hp = g.player.maxHp = 1e9; g.safe = false;
  if (scn === 'town') { g.loadMap('town'); g.player.x = g.map.start.x; g.player.y = g.map.start.y; g.safe = true; g.monsters.length = 0; try { g.refreshAmbient(); } catch (e) { } }
  else {
    g.loadMap('emerald_edge', 'town'); g.player.x = g.map.start.x; g.player.y = g.map.start.y; g.npcs = []; g.monsters.length = 0; const px = g.player.x, py = g.player.y, pool = g.mapDef.monsters || [];
    for (let i = 0; i < mons; i++) { const a = i / mons * 6.283, d = 40 + (i % 4) * 22; const m = g.spawnMonsterById(pool[i % pool.length], px + Math.cos(a) * d, py + Math.sin(a) * d, { lvl: 1, noMutation: true }); if (m) { m.hp = m.maxHp = 1e9; m.spawnT = 0; m.atk = 0; } }
    for (const k in D.SKILL_BY_ID) { const u = D.SKILL_BY_ID[k].unlock; if (u?.boss) g.char.flags['boss_' + u.boss] = 1; }
    window.__mine = D.ALL_SKILLS.filter(s => (s.cls === g.char.cls) && s.type !== 'passive' && s.kind !== 'passive'); g.player.mp = g.player.maxMp = 1e9;
  }
  g.perf?.work && (g.perf.work.n = 0); g.perf?.interval && (g.perf.interval.n = 0);
  window.__iv = []; window.__cast = 0; let last = performance.now(), f = 0, ci = 0;
  const tick = now => { window.__iv.push(now - last); last = now; f++;
    if (scn === 'fight' && f % EVERY === 0 && window.__mine.length) { const sk = window.__mine[ci++ % window.__mine.length]; g.char.skills[sk.id] = g.char.skills[sk.id] || 1; g.cds = {}; g.player.castLock = 0; g.player.atkT = 0; g.player.mp = 1e9; g.char.hotbar[9] = { t: 'skill', id: sk.id }; g.aimWorld = { x: g.player.x + Math.cos(f) * 90, y: g.player.y + Math.sin(f) * 90 }; try { g.useHotbar(9); window.__cast++; } catch (e) { } if (g.player.dead) { g.player.dead = false; g.player.hp = g.player.maxHp; } }
    if (scn === 'town') { const a = f / 90; g.input.down.clear(); g.input.down.add(Math.cos(a) > 0 ? 'KeyD' : 'KeyA'); }
    requestAnimationFrame(tick); }; requestAnimationFrame(tick);
}, [SCN, MONS, EVERY]);
await page.waitForTimeout(2500); await page.evaluate(() => { window.__iv.length = 0; const g = window.__g; g.perf.work.n = 0; });
await page.evaluate(() => { gc?.(); }).catch(() => { });
const h0 = await page.evaluate(() => performance.memory?.usedJSHeapSize || 0);
await page.waitForTimeout(SECS * 1000);
await page.evaluate(() => { gc?.(); }).catch(() => { });
const r = await page.evaluate(() => {
  const iv = window.__iv.slice().sort((a, b) => a - b), q = p => iv[Math.min(iv.length - 1, Math.floor(iv.length * p))], g = window.__g, w = g.perf.work.stats();
  return { frames: iv.length, ivAvg: iv.reduce((a, b) => a + b, 0) / iv.length, ivP95: q(0.95), ivMax: iv[iv.length - 1], fps: 1000 / (iv.reduce((a, b) => a + b, 0) / iv.length), workAvg: w.avg, workP95: w.p95, workMax: w.max, S: g.S, W: g.W, H: g.H, scale: g.scale, canvasPx: g.canvas.width * g.canvas.height, textPx: g.tcv.width * g.tcv.height, level: g.perf.level, qual: g.perf.name, off: g.perf.offset, set: { q: g.settings.quality, cd: g.settings.charDetail, vivid: g.settings.vivid, light: g.settings.lighting, cap: g.settings.fpsCap }, heap: performance.memory?.usedJSHeapSize || 0, canvases: document.querySelectorAll('canvas').length, mons: g.monsters.length, npcs: (g.npcs || []).length, cast: window.__cast };
});
if (SHOT) { await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 }); fs.mkdirSync(path.dirname(path.resolve(root, SHOT)), { recursive: true }); await page.screenshot({ path: path.resolve(root, SHOT) }); }
r.heapMB = +(r.heap / 1048576).toFixed(1); r.heap0MB = +(h0 / 1048576).toFixed(1); r.startupMs = startupMs; r.errors = errs.slice(0, 3); r.label = LABEL; r.scn = SCN; r.thr = THR; r.dpr = DPR;
console.log(`${LABEL.padEnd(10)} ${SCN.padEnd(5)} x${THR} dpr${DPR} | fps ${r.fps.toFixed(1)} rAF avg ${r.ivAvg.toFixed(1)} p95 ${r.ivP95.toFixed(1)} max ${r.ivMax.toFixed(0)} | work avg ${r.workAvg.toFixed(1)} p95 ${r.workP95.toFixed(1)} max ${r.workMax.toFixed(0)} | S${r.S} ${r.W}x${r.H}@${r.scale.toFixed(2)} bk ${(r.canvasPx / 1e6).toFixed(2)}Mpx txt ${(r.textPx / 1e6).toFixed(2)}Mpx | lvl ${r.level}${r.off ? '+' + r.off : ''} ${JSON.stringify(r.set)} | heap ${r.heap0MB}->${r.heapMB}MB cv ${r.canvases} mon ${r.mons} npc ${r.npcs} | startup ${startupMs}ms${errs.length ? ' ERR ' + errs[0] : ''}`);
const J = arg('json', ''); if (J) fs.appendFileSync(J, JSON.stringify(r) + '\n');
await browser.close();
