// Playwright run of AUTO BUILD on a level-30 character. Usage: node tools/autobuild-run.mjs <class> [sin]
import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright')); }
const cls = process.argv[2] || 'mage', sin = process.argv[3] || 'greed';
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
const errs = []; p.on('pageerror', e => errs.push(e.message.slice(0, 300))); p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 200)); });
await p.goto('file://' + process.cwd() + '/dist/index.html'); await p.waitForFunction(() => window.__g && window.__g.hud && window.__ui, null, { timeout: 30000 }); await p.waitForTimeout(500);
await p.evaluate(([cls, sin]) => window.__g.startNew({ name: 'Build' + cls, cls, sin, slot: 0 }), [cls, sin]); await p.waitForTimeout(800);
await p.evaluate(() => { window.__ui.closeAll(); const g = window.__g, c = g.char; c.lvl = 30; c.skillPoints = 29; c.gold = 6000; c.points = 0; g.recalc(); g.hud.cache = {}; });
await p.waitForTimeout(300); const shot = n => p.screenshot({ path: `reports/auto-build-${cls}-${n}.png` });
const snap = () => p.evaluate(() => { const g = window.__g, c = g.char; return { sp: c.skillPoints, gold: c.gold, hotbar: c.hotbar.map(e => e && (e.t === 'skill' ? e.id : 'item:' + e.id)), learned: Object.keys(c.skills).length, presets: Object.keys(c.flags.presets || {}), keep: c.flags.autoSkill?.keep }; });
console.log('before', JSON.stringify(await snap()));
await p.evaluate(() => window.__ui.show('skills')); await p.waitForTimeout(400); await shot('1-skills-before');
await p.click('#ab-open'); await p.waitForTimeout(500); await shot('2-preview');
await p.click('[data-focus="aoe"]'); await p.waitForTimeout(300); await shot('3-preview-aoe');
await p.click('#ab-keep'); await p.waitForTimeout(100);
await p.click('#ab-apply'); await p.waitForTimeout(500); console.log('after', JSON.stringify(await snap())); await shot('4-skills-after');
await p.evaluate(() => { window.__ui.closeAll(); window.__ui.show('presets'); }); await p.waitForTimeout(400); await shot('5-presets');
// keep-auto-arranged: learn a new skill by hand, the hotbar re-arranges itself
const r = await p.evaluate(async () => { const g = window.__g, c = g.char, D = window.__D; c.skillPoints += 2; const hb0 = JSON.stringify(c.hotbar); const cand = D.CLASS_SKILLS[c.cls].find(s => !c.skills[s.id] && s.lvlReq <= c.lvl && s.status !== 'planned' && !(s.tree.requires || []).some(x => !c.skills[x]) && s.type === 'active'); if (!cand) return { none: true }; c.skillPoints--; c.skills[cand.id] = 1; g.recalc(); await new Promise(r => setTimeout(r, 1500)); return { learned: cand.id, changed: hb0 !== JSON.stringify(c.hotbar), inHotbar: c.hotbar.some(e => e && e.id === cand.id) }; });
console.log('keep-arranged', JSON.stringify(r));
console.log('final', JSON.stringify(await snap())); console.log('errors', JSON.stringify([...new Set(errs)].slice(0, 8)));
await b.close();
