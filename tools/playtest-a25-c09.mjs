// Real-input playtest for GDD rows A25 (hotbar drag and drop) and C09 (loot-rule UI). Usage: node tools/playtest-a25-c09.mjs (after node tools/build.mjs --dev)
// Uses real mouse events (HTML5 drag in Chromium) and asserts outcomes; screenshots go to reports/a25-*.png and reports/c09-*.png. Exit code 1 on failure.
import { createRequire } from 'node:module'; const require = createRequire(import.meta.url); let chromium; try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright')); }
import fs from 'node:fs';
fs.mkdirSync('reports', { recursive: true });
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const browser = await chromium.launch(); const p = await browser.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(e.message.slice(0, 300)));
const shot = n => p.screenshot({ path: `reports/${n}.png` });
await p.goto('file://' + process.cwd() + '/dist/index.html'); await p.waitForTimeout(1200);
const calm = async () => { await p.evaluate(() => { const g = window.__g; g.char.flags = g.char.flags || {}; g.char.flags.tutorial = 'done'; window.__ui.closeAll(); g.paused = false; }); };
const fresh = async (cls) => { await p.evaluate(c => window.__g.startNew({ name: 'T', cls: c, sin: 'pride', slot: 0 }), cls); await p.waitForTimeout(500); await calm(); const sk = p.locator('text=/^(Skip|ข้าม)$/'); if (await sk.count()) await sk.first().click().catch(() => {}); await calm(); };

// ------------------------------------------------------------------ A25
await fresh('mage');
const hb = () => p.evaluate(() => window.__g.char.hotbar.map(e => e ? e.id : null));
const hs = i => p.locator(`.hud-hotbar .ds-slot.hb[data-i="${i}"]`).first();
const mid = async l => { const r = await l.boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };
const drag = async (from, to, shotName) => { const [ax, ay] = await mid(from); await p.mouse.move(ax, ay); await p.mouse.down(); await p.mouse.move(ax + 6, ay + 6, { steps: 3 }); let tx, ty; if (Array.isArray(to)) [tx, ty] = to; else [tx, ty] = await mid(to); await p.mouse.move(tx, ty, { steps: 8 }); if (shotName) await shot(shotName); await p.mouse.up(); await p.waitForTimeout(250); };
const h0 = await hb(); ok(h0[4] === null && h0[0], 'starting hotbar has filled 0..3 and empty 4+');
await p.keyboard.press('KeyK'); await p.waitForTimeout(500);
const cells = p.locator('.sk-cell[draggable="true"]'); ok(await cells.count() >= 2, 'skills window cells are draggable (' + await cells.count() + ')');
await drag(cells.nth(0), hs(5), 'a25-01-dragging-from-skills-window'); let h = await hb(); ok(h[5] === 'mage_a01', 'skill dragged from skills window onto empty slot 5 (window covers hotbar; hotbar is raised while dragging)');
await drag(cells.nth(1), hs(5)); h = await hb(); ok(h[5] === 'mage_a02' && h[1] === 'mage_a01', 'skill dropped on a filled slot swaps with the existing entry');
await p.evaluate(() => window.__ui.closeAll()); await p.waitForTimeout(200);
await drag(hs(5), hs(8)); h = await hb(); ok(h[8] === 'mage_a02' && h[5] === null, 'hotbar slot moved to empty slot');
await drag(hs(8), hs(0)); h = await hb(); ok(h[0] === 'mage_a02' && h[8] !== 'mage_a02', 'hotbar slot swapped with filled slot: ' + JSON.stringify(h));
const before = (await hb()).filter(Boolean).length; await drag(hs(0), [640, 220]); h = await hb(); ok(h.filter(Boolean).length === before - 1 && h[0] === null, 'dragging a hotbar slot out of the bar clears it'); await shot('a25-02-after-drag-out-clear');
await p.evaluate(() => { const c = window.__g.char; c.hotbar[2] = { src: 'skill', t: 'skill', id: 'mage_a02' }; window.__g.hud.setHotbar(c.hotbar); });
const idAt = async i => (await hb())[i]; const x2 = await idAt(2); await hs(2).focus(); await p.keyboard.down('Alt'); await p.keyboard.press('ArrowRight'); await p.keyboard.up('Alt'); ok(await idAt(3) === x2 && await idAt(2) !== x2, 'Alt+Right nudges slot right and moves focus');
await p.keyboard.down('Alt'); await p.keyboard.press('ArrowLeft'); await p.keyboard.up('Alt'); ok(await idAt(2) === x2, 'Alt+Left nudges slot back'); await shot('a25-03-nudged');
await p.evaluate(() => window.__ui.show('presets')); await p.waitForTimeout(500);
const pe = i => p.locator(`.pe-hb .ds-slot[data-i="${i}"]`); const src = p.locator('.pe-list .ds-slot[data-src="skill"]');
await drag(src.nth(0), pe(7), 'a25-04-preset-editor-dragging'); h = await hb(); ok(h[7] !== null, 'preset editor: skill source dragged to slot 7');
await drag(pe(7), pe(9)); h = await hb(); ok(h[9] !== null && h[7] === null, 'preset editor: slot moved 7 -> 9');
await drag(pe(9), p.locator('.ds-btn.sm:has-text("🗑")')); h = await hb(); ok(h[9] === null, 'preset editor: dropped on trash clears'); await shot('a25-05-preset-editor-after');
await p.evaluate(() => window.__ui.closeAll()); await p.keyboard.press('KeyI'); await p.waitForTimeout(500);
const inv = p.locator('.inv-grid > .inv-slot[draggable="true"]'); ok(await inv.count() >= 1, 'usable inventory items are draggable');
await drag(inv.nth(0), hs(6), 'a25-06-inventory-dragging'); h = await hb(); ok(/^pot_/.test(h[6] || ''), 'item dragged from inventory to hotbar slot 6: ' + h[6]); await shot('a25-07-item-on-hotbar');
await p.evaluate(() => window.__ui.closeAll());

// ------------------------------------------------------------------ C09
await fresh('swordsman');
await p.evaluate(() => { const g = window.__g; const m = g.mapDef.connections.map(c => c.to).find(id => !/colosseum|arena|dungeon/.test(id)); g.loadMap(m, 'town'); }); await p.waitForTimeout(800); await calm();
await p.evaluate(() => { window.__txt = []; window.__strk = 0; window.__rec = false; const f = CanvasRenderingContext2D.prototype.fillText; CanvasRenderingContext2D.prototype.fillText = function (t, ...a) { if (window.__rec) window.__txt.push(String(t)); return f.call(this, t, ...a); }; const s = CanvasRenderingContext2D.prototype.strokeRect; CanvasRenderingContext2D.prototype.strokeRect = function (...a) { if (window.__rec && this.strokeStyle === '#55ffff') window.__strk++; return s.apply(this, a); }; });
await p.evaluate(() => { const g = window.__g; g.monsters.length = 0; g.drops.length = 0; g.settings.lootFilter = 3; g.settings.lootRules = []; g.lootRev++;
  [['w_sword_0_3', 3], ['pot_hp_1', 0], ['mat_ore_2', 0], ['ring_0_3', 4], ['w_sword_0_2', 0]].forEach(([id, r], i) => { g.dropItem({ id, qty: 1, rarity: r, uid: 't' + i, affixes: r >= 4 ? [{ stat: 'crit' }] : [] }, g.player.x - 70 + i * 35, g.player.y + 36); for (const d of g.drops) d.t = 99; }); });
await p.waitForTimeout(800);
const probe = async () => { await p.evaluate(() => { window.__txt = []; window.__strk = 0; window.__rec = true; }); await p.waitForTimeout(400); return p.evaluate(() => { window.__rec = false; const g = window.__g; const nm = id => { const d = g.drops.find(x => x.inst.id === id); return d.base.name[g.lang] || d.base.name.en; }; const seen = new Set(window.__txt); const cv = document.querySelector('.hud-mini'); const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let cy = 0, pu = 0; for (let i = 0; i < d.length; i += 4) { if (d[i] === 0x55 && d[i + 1] === 0xff && d[i + 2] === 0xff) cy++; if (d[i] === 0xb4 && d[i + 1] === 0x5c && d[i + 2] === 0xff) pu++; }
  return { sword: seen.has(nm('w_sword_0_3')), potion: seen.has(nm('pot_hp_1')), ore: seen.has(nm('mat_ore_2')), ring: seen.has(nm('ring_0_3')), plain: seen.has(nm('w_sword_0_2')), strokes: window.__strk, miniCyan: cy, miniPurple: pu }; }); };
await calm(); await shot('c09-01-no-rules'); let r = await probe();
ok(r.sword && r.ring && !r.potion && !r.ore && !r.plain && r.strokes === 0 && r.miniPurple > 0, 'no rules: only rarity>=filter names shown, no highlight, rare minimap dot present ' + JSON.stringify(r));
await p.evaluate(() => window.__ui.show('settings')); await p.waitForTimeout(400); await p.click('.ds-tab[data-tab="loot"]'); await p.waitForTimeout(200);
const add = async (text, action) => { await p.click('[data-act="addrule"]'); const n = await p.locator('.loot-rule').count() - 1; const row = p.locator(`.loot-rule[data-rule="${n}"]`); await row.locator('input').nth(0).fill(text); await row.locator('input').nth(0).blur(); await row.locator('select').nth(1).selectOption('0'); await row.locator('select').nth(2).selectOption(action); await p.waitForTimeout(100); };
await add('Ring', 'highlight'); await add('Steel Shortsword', 'hide'); await add('Minor Healing', 'show'); await add('Iron Ore', 'highlight');
const geo = await p.evaluate(() => { const rr = document.querySelector('.loot-rule'), b = document.querySelector('.set-body').getBoundingClientRect(); const l = rr.lastElementChild.getBoundingClientRect(); return l.right <= b.right + 1; }); ok(geo, 'loot rule row (incl. action select and delete button) fits inside the settings window'); await shot('c09-02-settings-rules');
const rules = await p.evaluate(() => window.__g.settings.lootRules); ok(rules.length === 4 && rules[1].action === 'hide', 'rules created through the settings UI');
await p.evaluate(() => window.__ui.closeAll()); await calm(); await p.waitForTimeout(500); await shot('c09-03-ground-with-rules'); r = await probe();
ok(!r.sword && r.potion && r.ore && r.ring && !r.plain && r.strokes > 0 && r.miniCyan > 0 && r.miniPurple === 0, 'rules: hidden rare has no name and no minimap dot, shown/highlighted show names, highlights draw frames + cyan minimap markers ' + JSON.stringify(r));
await p.evaluate(() => window.__ui.show('settings')); await p.waitForTimeout(300); await p.click('.ds-tab[data-tab="loot"]'); await p.click('.loot-rule[data-rule="1"] button.danger'); await p.waitForTimeout(150);
await p.evaluate(() => window.__ui.closeAll()); await calm(); await p.waitForTimeout(500); await shot('c09-04-hide-rule-deleted'); r = await probe(); ok(r.sword && r.miniPurple > 0, 'deleting the hide rule brings back the rare name and minimap dot');
await p.evaluate(() => window.__ui.show('settings')); await p.waitForTimeout(300); await p.click('.ds-tab[data-tab="loot"]'); const r0 = p.locator('.loot-rule[data-rule="0"]');
await r0.locator('input').nth(0).fill(''); await r0.locator('input').nth(0).blur(); await r0.locator('select').nth(0).selectOption('ring'); await r0.locator('input').nth(1).fill('crit'); await r0.locator('input').nth(1).blur(); await r0.locator('select').nth(2).selectOption('hide'); await p.waitForTimeout(100);
await p.evaluate(() => window.__ui.closeAll()); await calm(); await p.waitForTimeout(500); await shot('c09-05-type-affix-hide'); r = await probe(); ok(!r.ring && r.ore && r.strokes > 0, 'type+affix rule (ring with crit -> hide) hides the ring; other highlight remains ' + JSON.stringify(r));

ok(errs.length === 0, 'no page errors ' + JSON.stringify(errs));
await browser.close(); process.exit(fails ? 1 : 0);
