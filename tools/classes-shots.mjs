// In-game screenshots of the hand-made class sprites: creation screen (class x gender), HUD portrait + character window, town idle,
// walk in the 4 facings (+ diagonals resolving to profile), attack and cast, for all 12 class/gender combos.
// usage: node tools/classes-shots.mjs [outDir=reports]   (needs dist/index.html from tools/build.mjs --dev, playwright, python3+PIL for montages)
import { createRequire } from 'node:module'; const require = createRequire(import.meta.url); let chromium; try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright')); }
import fs from 'node:fs';
const out = process.argv[2] || 'reports'; fs.mkdirSync(out, { recursive: true });
const CLS = ['swordsman', 'archer', 'mage', 'assassin', 'paladin', 'necromancer'];
const browser = await chromium.launch(); const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto('file://' + process.cwd() + '/dist/index.html'); await page.waitForTimeout(800);
// creation screen per class/gender
await page.click('text=/Play|เริ่มเล่น/'); await page.waitForTimeout(300); await page.click('text=/New Character|ตัวละครใหม่/'); await page.waitForTimeout(300);
for (const [i, c] of CLS.entries()) for (const g of ['male', 'female']) {
  await page.click(`.cc-classes button:nth-child(${i + 1})`); await page.click(`.cc-gender button[data-gender="${g}"]`); await page.waitForTimeout(250);
  await page.screenshot({ path: `${out}/classes-create-${c}-${g}.png`, clip: { x: 140, y: 90, width: 1000, height: 400 } });
}
await page.click('#create-go'); await page.waitForTimeout(1200); await page.evaluate(() => { const g = window.__g; g.ui.closeAll(); document.querySelectorAll('.ds-win,.ds-modal,.toast').forEach(e => e.remove()); });
const dirs = ['down', 'right', 'up', 'left', 'down_right', 'up_left'];
for (const c of CLS) for (const g of ['male', 'female']) {
  await page.evaluate(([c, g]) => { const G = window.__g; G.char.cls = c; G.char.gender = g; G.paused = true; G.ui.closeAll(); G._csKey = null; G.hud.drawPortrait?.(); }, [c, g]);
  const r = await page.evaluate(() => window.__g.canvas.getBoundingClientRect().toJSON());
  const cx = r.x + r.width / 2, cy = r.y + r.height / 2;
  let n = 0;
  for (const [anim, t] of [['idle', 0], ['walk', 0.1], ['walk', 0.4], ['attack', 0.12], ['cast', 0.12]]) for (const d of dirs.slice(0, anim === 'idle' || anim === 'walk' ? 6 : 4)) {
    await page.evaluate(([d, a, t]) => { const p = window.__g.player; p.dir = d; p.anim = a; p.animT = t; }, [d, anim, t]); await page.waitForTimeout(40);
    await page.screenshot({ path: `${out}/_tmp-${c}-${g}-${n++}.png`, clip: { x: cx - 60, y: cy - 120, width: 120, height: 120 } });
  }
  await page.screenshot({ path: `${out}/_tmp-${c}-${g}-hud.png`, clip: { x: 10, y: 10, width: 250, height: 80 } });
}
console.log('errors', JSON.stringify(errors.slice(0, 6)));
await browser.close();
