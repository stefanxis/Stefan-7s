// Bot realism check: town chat / invitations, field fights (dodges, misses, kiting, loot), minimap markers. Screenshots reports/botx-*.png
import { createRequire } from 'node:module'; const require = createRequire(import.meta.url); let chromium; try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright')); }
import fs from 'node:fs';
const out = 'reports'; fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch(); const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = []; page.on('pageerror', e => errors.push('pageerror: ' + e.message)); page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
await page.goto('file://' + process.cwd() + '/dist/index.html'); await page.waitForTimeout(800);
await page.click('text=/Play|เริ่มเล่น/'); await page.waitForTimeout(300); await page.click('text=/New Character|ตัวละครใหม่/'); await page.waitForTimeout(300);
await page.click('.cc-classes button:nth-child(3)'); await page.click('.cc-sins button:nth-child(1)'); await page.click('#create-go'); await page.waitForTimeout(1500);
await page.evaluate(() => window.__g.ui.closeAll()); await page.keyboard.press('Escape');
const shot = n => page.screenshot({ path: `${out}/botx-${n}.png` });
const res = {};
// ---- town: wait for bots, walk next to one, chat
await page.evaluate(() => { const g = window.__g; g.sim.tick?.(3600, { playerMap: 'town' }); g.refreshAmbient(false); });
await page.waitForTimeout(1500);
const town = await page.evaluate(() => { const g = window.__g; const b = g.npcs.filter(n => n.adv); if (!b.length) return { bots: 0 }; const t = b[0]; g.player.x = t.x + 24; g.player.y = t.y + 6; for (const o of b) o.sayCd = 0; return { bots: b.length, name: t.adv.name }; });
res.town = town; await page.waitForTimeout(600);
for (const msg of ['สวัสดีครับ', 'hi gm', 'ชวนปาร์ตี้ไหม', 'where to farm?']) { await page.evaluate(m => window.__g.sendChat(m), msg); await page.waitForTimeout(1200); }
await page.evaluate(() => { for (const n of window.__g.npcs) if (n.adv) { n.sayCd = 0; n.tr.chatty = 1; } });
await page.waitForTimeout(5500); await shot('1-town-chat');
res.chatLog = await page.evaluate(() => window.__g.msgLog.items.filter(e => e.kind === 'chat' || e.kind === 'sys').slice(-12).map(e => e.text));
// ---- field
const field = await page.evaluate(async () => { const g = window.__g; const ids = ['emerald_edge']; g.loadMap(ids[0], 'town'); g.sim.tick(7200, { playerMap: ids[0] }); g.refreshAmbient(false); return g.mapDef.id; });
await page.waitForTimeout(800);
await page.evaluate(() => { const g = window.__g; for (let i = 0; i < 40 && g.npcs.filter(n => n.adv && n.mode !== 'leave').length < 4; i++) { g.sim.tick(1800, { playerMap: g.mapDef.id }); g.refreshAmbient(false); } for (const n of g.npcs) if (n.adv) { n.ref.phaseUntil = g.sim.time + 1e8; if (n.mode === 'leave') { n.mode = 'seek'; n.gone = false; n.leaveT = 99; } n.lvl = Math.max(n.lvl, g.mapDef.lvl[0]); } g.refreshAmbient = () => {}; const id = g.mapDef.monsters[0]; for (const n of g.npcs) if (n.adv) for (let k = 0; k < 3; k++) g.spawnMonsterById(id, n.x + 50 + k * 14, n.y + (k - 1) * 20); });
await page.evaluate(() => { const g = window.__g; g.player.hp = g.player.maxHp; const b = g.npcs.find(n => n.adv); if (b) { g.player.x = b.x - 60; g.player.y = b.y; } g.player.invuln = 999; });
for (let i = 0; i < 8; i++) { await page.evaluate(() => { const g = window.__g; g.player.hp = g.player.maxHp; g.ui.closeAll(); }); await page.waitForTimeout(5000); if (i === 3) await shot('2-field'); }
res.field = await page.evaluate(() => { const g = window.__g; return { modes: g.npcs.filter(n => n.adv).map(n => n.mode + ':' + (n.tgt ? 1 : 0)), map: g.mapDef.id, bots: g.npcs.filter(n => n.adv).length, stats: g.botStats }; });
// party: join a nearby bot via chat and check follow + minimap markers
await page.evaluate(() => { const g = window.__g; const b = g.npcs.find(n => n.adv && n.mode !== 'dead'); if (b) { g.player.x = b.x + 20; g.player.y = b.y; b.tr.chatty = 1; g._pending = { bot: b, kind: 'party', until: g.time + 20 }; b.adv.pers = { ...b.adv.pers, social: 1 }; } });
await page.evaluate(() => window.__g.sendChat('ได้')); await page.waitForTimeout(6000);
res.pp = await page.evaluate(() => window.__g.npcs.filter(n => n.pp).map(n => n.adv.name));
await page.evaluate(() => window.__g.ui.closeAll()); await shot('3-minimap-field'); await page.screenshot({ path: `${out}/botx-3b-minimap-zoom.png`, clip: { x: 1110, y: 5, width: 170, height: 130 } });
await page.evaluate(() => window.__g.ui.show('world')); await page.waitForTimeout(400); await page.evaluate(() => document.querySelector('#wt-adv')?.click()); await page.waitForTimeout(300); await shot('4-players-list');
res.errors = errors.slice(0, 8); console.log(JSON.stringify(res, null, 1)); await browser.close();
