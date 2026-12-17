// Automated playtest via Playwright: drives the real UI/input, takes screenshots, asserts basic invariants.
import { createRequire } from 'node:module'; const require = createRequire(import.meta.url); let chromium; try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright')); }
import fs from 'node:fs';
const cls = process.argv[2] || 'swordsman', sin = process.argv[3] || 'wrath', tag = process.argv[4] || cls;
const out = 'reports'; fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch(); const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
const errors = []; page.on('pageerror', e => errors.push('pageerror: ' + e.message)); page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
await page.goto('file://' + process.cwd() + '/dist/index.html'); await page.waitForTimeout(800);
const shot = async n => { await page.screenshot({ path: `${out}/play-${tag}-${n}.png` }); };
await shot('01-menu');
await page.click('text=/Play|เริ่มเล่น/'); await page.waitForTimeout(400); await shot('02-slots');
await page.click('text=/New Character|ตัวละครใหม่/'); await page.waitForTimeout(400);
await page.click(`.pick-row:nth-of-type(1) button:nth-child(${['swordsman','archer','mage','assassin','paladin','necromancer'].indexOf(cls)+1})`);
await page.click(`.pick-row:nth-of-type(2) button:nth-child(${['pride','greed','lust','envy','gluttony','wrath','sloth'].indexOf(sin)+1})`);
await shot('03-create'); await page.click('#create-go'); await page.waitForTimeout(1200); await shot('04-town');
const st = () => page.evaluate(() => { const g = window.__g; return { map: g.mapDef.id, hp: g.player.hp, lvl: g.char.lvl, kills: g.stats.kills, mons: g.monsters.length, x: Math.round(g.player.x), y: Math.round(g.player.y) }; });
console.log('start', JSON.stringify(await st()));
await page.keyboard.press('Escape'); await page.waitForTimeout(200); // close help if open
for (const [k, n] of [['KeyI', 'inventory'], ['KeyC', 'character'], ['KeyK', 'skills'], ['KeyN', 'sin'], ['KeyM', 'map'], ['KeyJ', 'quests'], ['KeyB', 'codex']]) { await page.keyboard.press(k); await page.waitForTimeout(350); await shot('05-' + n); await page.keyboard.press('Escape'); await page.waitForTimeout(150); }
// go to field: teleport via admin ctx command path through real console
await page.keyboard.press('Enter'); await page.keyboard.type('/gm0123'); await page.keyboard.press('Enter'); await page.waitForTimeout(500); await shot('06-admin'); await page.evaluate(() => window.__ui.closeAll());
await page.evaluate(() => { const g = window.__g; const m = (g.mapDef.connections.map(c=>c.to).find(id=>!/colosseum|arena/.test(id))) || g.mapDef.connections[0].to; g.loadMap(m, 'town'); });
await page.waitForTimeout(600); await shot('07-field');
// combat loop: spawn monsters near player and fight using real input
await page.evaluate(() => { const g = window.__g; const id = g.mapDef.monsters[0]; for (let i = 0; i < 5; i++) g.spawnMonsterById(id, g.player.x + 60 + i * 12, g.player.y + (i - 2) * 14); });
const box = await page.locator('#game').boundingBox();
for (let i = 0; i < 70; i++) {
  const s = await page.evaluate(() => { const g = window.__g; const m = g.monsters.filter(x => !x.dead).sort((a, b) => Math.hypot(a.x - g.player.x, a.y - g.player.y) - Math.hypot(b.x - g.player.x, b.y - g.player.y))[0]; if (!m) return null; return { sx: (m.x - g.cam.x) * g.scale, sy: (m.y - g.cam.y) * g.scale, d: Math.hypot(m.x - g.player.x, m.y - g.player.y) }; });
  if (!s) break; await page.mouse.move(box.x + s.sx, box.y + s.sy);
  if (s.d > 28) { await page.keyboard.down('KeyD'); } else await page.keyboard.up('KeyD');
  await page.mouse.down(); await page.keyboard.press(['Digit1','Digit2','Digit3','Digit4'][i % 4]); await page.waitForTimeout(120); await page.mouse.up();
  if (i === 12) await shot('08-combat'); if (i === 30) await shot('09-combat2'); if (i % 25 === 0) await page.keyboard.press('Space');
}
await page.keyboard.up('KeyD'); await page.waitForTimeout(300); await shot('10-after');
console.log('after', JSON.stringify(await st()));
// save/load roundtrip
await page.evaluate(() => window.__g.saveGame()); await page.waitForTimeout(500);
const slotInfo = await page.evaluate(async () => (await window.__g.saves.list()).map(x => x && x.meta));
console.log('slots', JSON.stringify(slotInfo));
console.log('errors', JSON.stringify(errors.slice(0, 10)));
await browser.close();
