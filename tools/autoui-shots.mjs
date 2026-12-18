// Screenshots of the auto-farm settings panel, overlay and summary window (reports/auto-*.png).
import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright')); }
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
const errs = []; p.on('pageerror', e => errs.push(e.message.slice(0, 300))); p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 200)); });
await p.goto('file://' + process.cwd() + '/dist/index.html'); await p.waitForFunction(() => window.__g && window.__g.hud && window.__ui, null, { timeout: 30000 }); await p.waitForTimeout(500);
await p.evaluate(() => window.__g.startNew({ name: 'UiShot', cls: 'archer', sin: 'pride', slot: 0 })); await p.waitForTimeout(1500);
await p.evaluate(() => { window.__ui.closeAll(); window.__g.tutorial?.skip?.(); });
await p.evaluate(() => window.__ui.show('autofarm')); await p.waitForTimeout(500); await p.screenshot({ path: 'reports/auto-settings.png' });
await p.evaluate(() => window.__ui.closeAll()); await p.evaluate(() => { Object.assign(window.__g.afCfg(), { townBagFree: 55 }); }); await p.keyboard.press('F6'); await p.waitForTimeout(500);
await p.evaluate(() => window.__ui.closeAll());
for (let i = 0; i < 16; i++) { await p.waitForTimeout(5000); await p.evaluate(() => { for (const id of ['login', 'help']) if (window.__ui.isOpen(id)) window.__ui.close(id); }); const s = await p.evaluate(() => window.__g.af.state + ':' + window.__g.mapDef.id); if (s.startsWith('hunt')) break; }
await p.waitForTimeout(25000); await p.screenshot({ path: 'reports/auto-overlay.png' });
await p.evaluate(() => window.__g.afStop('manual')); await p.waitForTimeout(300); await p.evaluate(() => window.__ui.show('autosummary')); await p.waitForTimeout(500); await p.screenshot({ path: 'reports/auto-summary.png' });
// cancel on player input: start again, press a movement key
await p.evaluate(() => window.__ui.closeAll()); await p.keyboard.press('F6'); await p.waitForTimeout(800); await p.keyboard.down('KeyD'); await p.waitForTimeout(200); await p.keyboard.up('KeyD'); await p.waitForTimeout(300);
console.log('cancel-on-input', JSON.stringify(await p.evaluate(() => ({ on: window.__g.af.on, reason: window.__g.af.stopReason }))));
// window pause: open inventory while running
await p.evaluate(() => window.__ui.closeAll()); await p.keyboard.press('F6'); await p.waitForTimeout(600); await p.evaluate(() => window.__ui.show('inventory')); await p.waitForTimeout(500);
console.log('window-pause', JSON.stringify(await p.evaluate(() => ({ on: window.__g.af.on, pause: window.__g.af.pause }))));
await p.evaluate(() => { window.__ui.closeAll(); window.__g.afStop('manual'); });
// PvP / arena refusal
await p.evaluate(() => window.__g.loadMap('colosseum_of_sins', 'town')); await p.waitForTimeout(500); await p.evaluate(() => window.__g.afStart());
console.log('arena-start', JSON.stringify(await p.evaluate(() => ({ on: window.__g.af.on, map: window.__g.mapDef.id }))));
console.log('errors', JSON.stringify([...new Set(errs)].slice(0, 8))); await b.close();
