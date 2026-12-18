// Playwright run of AUTO-FARM on a fresh level-1 character. Usage: node tools/autofarm-run.mjs <class> <seconds> [tag] [sin]
import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright')); }
const cls = process.argv[2] || 'mage', secs = +(process.argv[3] || 120), tag = process.argv[4] || cls, sin = process.argv[5] || 'greed';
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
const errs = []; p.on('pageerror', e => errs.push(e.message.slice(0, 300))); p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 200)); });
await p.goto('file://' + process.cwd() + '/dist/index.html'); await p.waitForFunction(() => window.__g && window.__g.hud && window.__ui, null, { timeout: 30000 }); await p.waitForTimeout(500);
await p.evaluate(([cls, sin]) => window.__g.startNew({ name: 'Auto' + cls, cls, sin, slot: 0 }), [cls, sin]); await p.waitForTimeout(600);
await p.evaluate(() => { window.__ui.closeAll(); window.__g.paused = false; window.__g.hud.setVisible(true); window.__g.tutorial?.skip?.(); });
await p.waitForTimeout(1500); await p.evaluate(() => window.__ui.closeAll()); await p.waitForTimeout(300);
const shot = n => p.screenshot({ path: `reports/auto-${tag}-${n}.png` });
const S = () => p.evaluate(() => { const g = window.__g, a = g.af; return a ? { on: a.on, st: a.state, map: g.mapDef.id, farm: a.farmMap, lvl: g.char.lvl, hp: Math.round(g.player.hp), kills: a.sess.kills, exph: a.sess.expPerHour, gold: g.char.gold, drops: a.sess.drops, deaths: a.sess.deaths, trips: a.sess.trips, sold: a.sess.sold, bag: g.char.inv.freeSlots(), t: Math.round(a.sess.elapsed), pause: a.pause, tgt: a.tgt ? a.tgt.id + ':' + Math.round(Math.hypot(a.tgt.x - g.player.x, a.tgt.y - g.player.y)) : null, mons: g.monsters.filter(m => !m.dead).length, drops_on_ground: g.drops.length, mv: a.mv ? 1 : 0, px: Math.round(g.player.x), py: Math.round(g.player.y), mp: Math.round(g.player.mp) } : null; });
if (process.env.AFCFG) await p.evaluate(c => Object.assign(window.__g.afCfg(), JSON.parse(c)), process.env.AFCFG);
// test stimulus only: low drop rates at level 1 make loot rare, so every kill has a 70% chance to drop a common/uncommon item (the bot still has to walk to it and pick it up)
await p.evaluate(() => { const g = window.__g, D = window.__D; const pool = D.ITEMS.filter(i => i.lvl <= 6 && ['weapon', 'armor', 'helmet', 'boots', 'gloves', 'material'].includes(i.type)); let k = 0; g.on('kill', e => { if (!g.af.on || (k++ % 10) > 6) return; const b = pool[(k * 7) % pool.length]; if (!b) return; g.dropItem({ id: b.id, uid: 'tst' + k, qty: 1, rarity: Math.min(1, b.rarity || 0), lvl: b.lvl, affixes: [] }, g.player.x + 25, g.player.y + 8); }); });
await p.keyboard.press('F6'); await p.waitForTimeout(500); console.log('start', JSON.stringify(await S()));
const t0 = Date.now(); let n = 0, lastLvl = 1, shots = 0;
while ((Date.now() - t0) / 1000 < secs) {
  await p.waitForTimeout(5000); await p.evaluate(() => { for (const id of ['login', 'help']) if (window.__ui.isOpen(id)) window.__ui.close(id); }); const s = await S(); console.log(Math.round((Date.now() - t0) / 1000) + 's', JSON.stringify(s)); if (!s || !s.on) break;
  if (n === 1) await shot('run'); if (s.lvl > lastLvl && shots < 2) { lastLvl = s.lvl; await shot('levelup' + (++shots)); } if (s.st === 'town' && !globalThis.townShot) { globalThis.townShot = 1; await shot('town'); } n++;
}
await shot('end'); console.log('final', JSON.stringify(await S())); console.log('errors', JSON.stringify([...new Set(errs)].slice(0, 8)));
await b.close();
