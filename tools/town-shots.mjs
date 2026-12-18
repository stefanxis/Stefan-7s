// In-game town screenshots at 1280x720 (Playwright). Teleports the player next to several NPCs and to the plaza. Output: reports/town-game-*.png
import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);
const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
const errs = []; p.on('pageerror', e => errs.push(e.message.slice(0, 300)));
await p.goto('file://' + process.cwd() + '/dist/index.html'); await p.waitForTimeout(1200);
await p.evaluate(() => window.__g.startNew({ name: 'T', cls: 'swordsman', sin: 'wrath', slot: 0 })); await p.waitForTimeout(600);
await p.evaluate(() => { const g = window.__g; g.char.flags = g.char.flags || {}; g.char.flags.tutorial = 'done'; window.__ui.closeAll(); g.paused = false; });
await p.waitForTimeout(1800); await p.evaluate(() => window.__ui.closeAll());
const sk = p.locator('text=/^(Skip|ข้าม)$/'); if (await sk.count()) await sk.first().click().catch(() => { });
const at = async (name, x, y) => { await p.evaluate(([x, y]) => { const g = window.__g; window.__ui.closeAll(); g.player.x = x; g.player.y = y; g.cam.x = x - g.W / 2; g.cam.y = y - g.H / 2; }, [x, y]); await p.waitForTimeout(450); await p.evaluate(() => window.__ui.closeAll()); await p.waitForTimeout(150); await p.screenshot({ path: `reports/town-game-${name}.png` }); };
const info = await p.evaluate(() => { const g = window.__g; return { map: g.mapDef.id, npcs: g.npcs.filter(n => !n.adv).map(n => [n.id, Math.round(n.x), Math.round(n.y)]) }; });
console.log(JSON.stringify(info));
const want = (process.argv[2] || 'plaza,blacksmith,potion,guild,market,healer,waygate_keeper,arena_master,cook,secret_shop,scribe,stash,tailor,mercenary,quest_board,sin_priest').split(',');
for (const w of want) { if (w === 'plaza') { await at('plaza', 80 * 16 + 8, 60 * 16 + 40); continue; } const n = info.npcs.find(q => q[0] === w); if (n) await at(w, n[1], n[2] + 26); }
console.log('errors', JSON.stringify(errs)); await b.close();
