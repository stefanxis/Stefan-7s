// GM menu playthrough: opens the menu by F2 and the HUD button, clicks every tab and several real actions, asserts state changes.
// usage: node tools/playtest-gm.mjs [desktop|mobile]
import { createRequire } from 'node:module'; const require = createRequire(import.meta.url); let chromium; try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright')); }
import fs from 'node:fs';
const mode = process.argv[2] || 'desktop'; const mob = mode === 'mobile'; const pre = mob ? 'gm-m-' : 'gm-';
fs.mkdirSync('reports', { recursive: true });
const browser = await chromium.launch(); const page = await browser.newPage({ viewport: mob ? { width: 360, height: 640 } : { width: 1280, height: 720 }, hasTouch: false });
const errors = []; page.on('pageerror', e => errors.push('pageerror: ' + e.message)); page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
let fails = 0; const ok = (c, msg) => { if (!c) { fails++; console.log('FAIL', msg); } else console.log('ok  ', msg); };
await page.goto('file://' + process.cwd() + '/dist/index.html'); await page.waitForTimeout(800);
await page.click('text=/Play|เริ่มเล่น/'); await page.waitForTimeout(300); await page.click('text=/New Character|ตัวละครใหม่/'); await page.waitForTimeout(300);
await page.click('.cc-classes button:nth-child(1)'); await page.click('.cc-sins button:nth-child(6)'); await page.click('#create-go'); await page.waitForTimeout(1200);
await page.keyboard.press('Escape'); await page.waitForTimeout(200);
const G = f => page.evaluate(f);
const shot = n => page.screenshot({ path: `reports/${pre}${n}.png` });
const tab = async k => { await G(() => { const u = window.__g.ui; for (const id of [...u.open]) if (id !== 'admin') u.close(id); }); await page.click(`#win-admin [data-tab=${k}]`); await page.waitForTimeout(250); };
const closeOthers = () => G(() => { const u = window.__g.ui; for (const id of [...u.open]) if (id !== 'admin') u.close(id); });
const gm = async id => { await closeOthers(); await page.click(`#win-admin [data-gm="${id}"]`); await page.waitForTimeout(350); };
const confirmYes = async () => { await page.click('#dlg-yes'); await page.waitForTimeout(500); };
// open: F2, close, then HUD button
await page.keyboard.press('F2'); await page.waitForTimeout(400); ok(await page.locator('#win-admin').count() > 0, 'F2 opens GM menu');
await page.keyboard.press('F2'); await page.waitForTimeout(300); ok(await page.locator('#win-admin').count() === 0, 'F2 closes GM menu');
await page.waitForTimeout(700); ok(await page.locator('#gm-open').count() === 1, 'gold GM button in HUD'); await shot('00-hud-button');
await page.click('#gm-open'); await page.waitForTimeout(400); ok(await page.locator('#win-admin').count() > 0, 'HUD button opens GM menu');
// ITEMS
await shot('01-items'); await page.fill('#win-admin input[aria-label=search]', 'sword'); await page.waitForTimeout(300); await shot('02-items-search');
const bag0 = await G(() => window.__g.char.inv.slots.filter(Boolean).length);
await page.locator('#win-admin .gm-card').first().click(); await gm('spawn-item'); ok(await G(() => window.__g.char.inv.slots.filter(Boolean).length) > bag0, 'item spawned into bag');
await page.fill('#win-admin input[aria-label=search]', ''); await page.selectOption('#win-admin select >> nth=1', '6'); await page.waitForTimeout(300); await page.locator('#win-admin .gm-card').first().click();
await page.click('#win-admin [data-v=equip]'); await gm('spawn-item'); ok(await G(() => { const w = window.__g.char.equip.slots; return Object.values(w).some(x => x && x.gm); }), 'divine item equipped'); await shot('03-items-divine');
// CHARACTER
await tab('char'); await page.fill('#win-admin input[aria-label=level]', '60'); await gm('set-level'); ok(await G(() => window.__g.char.lvl) === 60, 'level 60'); await gm('skills-max'); ok(await G(() => Object.keys(window.__g.char.skills).length) > 6, 'skills learned'); await shot('04-character');
await page.locator('#win-admin .gm-grid').nth(1).locator('.gm-card').nth(2).click(); await gm('set-class'); await confirmYes(); ok(await G(() => window.__g.char.cls) !== 'swordsman', 'class changed');
await page.locator('#win-admin .gm-grid').nth(2).locator('.gm-card').nth(1).click(); await gm('set-sin'); await confirmYes(); ok(await G(() => window.__g.char.sin) !== 'wrath', 'sin changed'); await shot('05-character-class-sin');
// CURRENCY
await tab('cur'); const g0 = await G(() => window.__g.char.gold); await gm('gold-add'); ok(await G(() => window.__g.char.gold) === g0 + 1000, 'gold +1000'); await gm('gem-pack'); await shot('06-currency');
// CHEATS
await tab('cheat'); for (const f of ['god', 'invisible', 'oneHit', 'infinite', 'noCooldown', 'noclip']) { await page.click(`#win-admin [data-flag=${f}]`); await page.waitForTimeout(250); }
ok(await G(() => { const t = window.__g.testFlags; return t.god && t.invisible && t.oneHit && t.infinite && t.cdScale === 0 && t.noclip; }), 'all 6 cheat toggles on'); await page.click('#win-admin [data-v="3"]'); await page.waitForTimeout(300); ok(await G(() => window.__g.testFlags.speedMul) === 3, 'speed x3'); await shot('07-cheats');
// TELEPORT
await tab('tele'); await shot('08-teleport'); await page.selectOption('#win-admin select >> nth=0', 'field'); await page.waitForTimeout(300); await page.locator('#win-admin .gm-card').first().click(); const mapSel = await G(() => document.querySelector('#win-admin .gm-card.sel').dataset.id); await gm('tp-map'); ok(await G(() => window.__g.mapDef.id) === mapSel, 'teleported to ' + mapSel);
// noclip check: walk into wall region quickly - just verify flag drives player.noclip
ok(await G(() => window.__g.player.noclip === true), 'noclip applied to player');
// MONSTERS
await page.keyboard.press('F2'); await page.waitForTimeout(400); await tab('mon'); await shot('09-monsters'); await page.locator('#win-admin .gm-grid').first().locator('.gm-card').first().click(); await gm('spawn-mon'); ok(await G(() => window.__g.monsters.filter(m => !m.dead).length) >= 5, 'monsters spawned');
await page.locator('#win-admin .gm-grid').nth(1).locator('.gm-card').first().click(); await gm('spawn-boss'); ok(await G(() => !!window.__g.boss), 'boss spawned'); await shot('10-monsters-boss');
await gm('kill-all'); await page.waitForTimeout(3500); await G(() => { const u = window.__g.ui; for (const id of [...u.open]) if (id !== 'admin') u.close(id); });  console.log('left', await G(() => window.__g.monsters.filter(m => !m.dead).map(m => m.id + ':' + m.hp)));ok(await G(() => window.__g.monsters.filter(m => !m.dead).length) === 0, 'kill all');
// PROGRESS
await tab('prog'); await gm('unlock-everything'); ok(await G(() => Object.keys(window.__g.char.visited).length) > 40, 'all maps visited'); await gm('quest-all'); ok(await G(() => Object.keys(window.__g.qs.claimed).length) > 20, 'quests completed'); await shot('11-progress');
// ACTIVITIES
await tab('act'); await shot('12-activities');
// WORLD
await tab('world'); await page.locator('#win-admin .gm-grid').first().locator('.gm-card').nth(1).click(); await gm('event-start'); ok(await G(() => window.__g.sim.events.length) > 0, 'world event started'); await gm('event-stop-all'); ok(await G(() => window.__g.sim.events.length) === 0, 'events stopped');
await page.locator('#win-admin .gm-grid').nth(1).locator('.gm-card').nth(2).click(); await gm('weather-apply'); await page.click('#win-admin [data-v=night]'); await page.waitForTimeout(400); ok(await G(() => window.__g.tod) === 'night', 'night'); await shot('13-world');
// SOCIAL
await tab('soc'); await gm('guild-create'); ok(await G(() => !!window.__g.guilds.playerGuildId), 'guild created'); await page.locator('#win-admin .gm-grid').first().locator('.gm-card').first().click(); await gm('merc-hire'); ok(await G(() => !!window.__g.char.mercenary), 'merc hired'); await gm('bot-spawn'); await shot('14-social');
// ECONOMY, SAVE
await tab('eco'); await gm('mk-restock'); await shot('15-economy'); await tab('save'); await gm('backup'); await gm('save-now'); await gm('reset-world'); await shot('15b-confirm-dialog'); await confirmYes(); await shot('16-save');
// ADVANCED
await tab('adv'); await shot('17-advanced'); const audit = await G(() => window.__g.admin.audit.length); ok(audit > 20, 'audit entries: ' + audit);
await page.keyboard.press('Escape'); await page.waitForTimeout(300);
// icon pages
await page.keyboard.press('F2'); await page.waitForTimeout(400); await tab('items'); await page.waitForTimeout(300); await shot('icons-items'); await tab('tele'); await shot('icons-maps'); await tab('mon'); await shot('icons-monsters');
await tab('world'); await shot('icons-world'); await tab('prog'); await shot('icons-progress'); await tab('soc'); await shot('icons-social');
console.log('errors', JSON.stringify(errors.slice(0, 10))); console.log(fails ? 'FAILS ' + fails : 'ALL PASS'); await browser.close(); process.exit(fails ? 1 : 0);
