import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);
const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
const ids = process.argv[2].split(','); const times = (process.argv[3] || '0.1,0.25,0.45,0.8').split(',').map(Number); const out = process.argv[4];
const b = await chromium.launch(); const errs = [];
for (const id of ids) {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); p.on('pageerror', e => errs.push(id + e.message.slice(0, 200))); p.on('console', m => { if (m.type() === 'warning' && /skill vfx/.test(m.text())) errs.push(id + m.text().slice(0, 300)); });
  await p.goto('file://' + process.cwd() + '/dist/index.html'); await p.waitForTimeout(800);
  const cls = id.split('_')[0];
  await p.evaluate((cls) => window.__g.startNew({ name: 'T', cls, sin: 'wrath', slot: 0 }), cls);
  await p.waitForTimeout(300); await p.evaluate(() => { window.__ui.closeAll(); window.__g.hud?.setVisible?.(false); });
  await p.evaluate((id) => { const g = window.__g, D = window.__D; g.loadMap('emerald_edge', 'town'); g.testFlags = { freezeAI: true, infinite: true }; g.player.hp = g.player.maxHp = 1e6; g.monsters.length = 0; g.npcs = []; g.paused = false;
    const px = g.player.x, py = g.player.y; g.aimWorld = { x: px + 70, y: py };
    for (let i = 0; i < 6; i++) { const m = g.spawnMonsterById(g.mapDef.monsters[0], px + 40 + (i % 3) * 30, py + ((i / 3 | 0) - 0.5) * 34, { lvl: 1, noMutation: true }); m.hp = m.maxHp = 1e6; m.spawnT = 0; }
    const sk = D.ALL_SKILLS.find(s => s.id === id); g.player.mp = 1e5; g.cds = {}; g.char.skills[id] = 1; g.char.hotbar[9] = { t: 'skill', id }; g.safe = false; g.player.castLock = 0; g.player.atkT = 0; g.useHotbar(9); g.paused = true; }, id);
  let last = 0; for (const T of times) { await p.evaluate((n) => { for (let i = 0; i < n; i++) window.__g.step(1 / 60); }, Math.round((T - last) * 60)); last = T; await p.waitForTimeout(40);
    await p.screenshot({ path: `${out}/${id}-${T}.png`, clip: process.env.TALL ? { x: 600, y: 60, width: 480, height: 600 } : process.env.WIDE ? { x: 600, y: 330, width: 480, height: 320 } : { x: 520, y: 360, width: 400, height: 300 } }); }
  await p.close();
}
console.log('errs', JSON.stringify(errs)); await b.close();
