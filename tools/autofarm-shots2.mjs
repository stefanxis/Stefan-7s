// Screenshots for the auto-farm v2 report: running overlay in the field, summary window after a run, a town trip, settings window.
// Usage: node tools/autofarm-shots2.mjs [class] [sim minutes in the field before the shots]
import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright')); }
const cls = process.argv[2] || 'mage', MIN = +(process.argv[3] || 3), lang = process.env.LANG_UI || 'en';
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = [];
p.on('pageerror', e => errs.push(e.message.slice(0, 300)));
await p.goto('file://' + process.cwd() + '/dist/index.html'); await p.waitForFunction(() => window.__g && window.__g.hud && window.__ui, null, { timeout: 30000 }); await p.waitForTimeout(400);
await p.evaluate(([cls, lang]) => { const g = window.__g; g.lang = lang; g.settings.lang = lang; g.startNew({ name: 'Auto' + cls, cls, sin: 'greed', slot: 0 }); }, [cls, lang]); await p.waitForTimeout(600);
await p.evaluate(() => { window.__ui.closeAll(); const g = window.__g; g.paused = false; g.tutorial?.skip?.(); }); await p.waitForTimeout(1200); await p.evaluate(() => window.__ui.closeAll());
await p.evaluate(() => { const g = window.__g; g.afStart(); });
const run = secs => p.evaluate(s => { const g = window.__g; for (let i = 0; i < s * 60; i++) { if (g.state !== 'play') break; if (i % 30 === 0 && g.ui.blocking) window.__ui.closeAll(); g.step(1 / 60); if (!g.af.on) break; } return { st: g.af.state, cat: g.af.cat, lvl: g.char.lvl, kills: g.af.sess.kills }; }, secs);
let r = await run(MIN * 60); console.log('field', JSON.stringify(r));
// fight in view: step until a monster is close to the player and being fought
for (let i = 0; i < 40; i++) { r = await run(2); const near = await p.evaluate(() => { const g = window.__g, pl = g.player; return g.af.cat === 'fight' && g.monsters.some(m => !m.dead && m.aggro && Math.hypot(m.x - pl.x, m.y - pl.y) < 90); }); if (near) break; }
await p.waitForTimeout(250); await p.screenshot({ path: `reports/auto2-field-${cls}.png` }); console.log('shot field', JSON.stringify(r));
// town trip: force a trip, wait for the town chores
await p.evaluate(() => { const g = window.__g; g.char.inv.slots.forEach((s, i) => { if (!s) return; const b = window.__D.ITEM_BY_ID[s.id]; if (b && b.type === 'material') s.qty = s.qty; }); g.af.townReason = 'manual'; g.af.state = 'toTown'; });
let seen = false; for (let i = 0; i < 80 && !seen; i++) { r = await run(3); seen = r.st === 'town'; }
r = await run(4); await p.waitForTimeout(250); await p.screenshot({ path: `reports/auto2-town-${cls}.png` }); console.log('shot town', JSON.stringify(r));
// settings window
await p.evaluate(() => { window.__ui.show('autofarm'); }); await p.waitForTimeout(500); await p.screenshot({ path: `reports/auto2-settings-${cls}.png` }); await p.evaluate(() => window.__ui.closeAll());
// stop -> summary
await run(20); await p.evaluate(() => { const g = window.__g; g.afStop('level'); }); await p.waitForTimeout(600); await p.screenshot({ path: `reports/auto2-summary-${cls}.png` });
console.log('errors', JSON.stringify([...new Set(errs)].slice(0, 5)));
await b.close();
