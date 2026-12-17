// Preview one skill's VFX in the real game: node tools/skill-lab.mjs <skillId> [tag] [times=0.1,0.3,0.6,1.0]
// Writes /tmp/slab-<id>-<tag>-<t>.png (cropped around the player). Build first: node tools/build.mjs --dev
import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);
const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
const [id, tag = 'a', times = '0.1,0.3,0.6,1.0'] = process.argv.slice(2);
if (!id) { console.log('usage: skill-lab.mjs <skillId> [tag] [times]'); process.exit(1); }
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
const errs = []; p.on('pageerror', e => errs.push(e.message.slice(0, 300))); p.on('console', m => { if (m.type() === 'warning' && /skill vfx/.test(m.text())) errs.push(m.text().slice(0, 300)); });
await p.goto('file://' + process.cwd() + '/dist/index.html'); await p.waitForTimeout(1000);
const cls = id.startsWith('sin_') || /^(pride|greed|lust|envy|gluttony|wrath|sloth)/.test(id) ? 'mage' : id.split('_')[0];
await p.evaluate((cls) => window.__g.startNew({ name: 'T', cls, sin: 'wrath', slot: 0 }), ['swordsman', 'archer', 'mage', 'assassin', 'paladin', 'necromancer'].includes(cls) ? cls : 'mage');
await p.waitForTimeout(400); await p.evaluate(() => { window.__ui.closeAll(); window.__g.hud?.setVisible?.(false); });
await p.evaluate((id) => { const g = window.__g, D = window.__D; g.loadMap('emerald_edge', 'town'); g.testFlags = { freezeAI: true, infinite: true }; g.player.hp = g.player.maxHp = 1e6; g.monsters.length = 0; g.npcs = []; g.paused = false;
  const px = g.player.x, py = g.player.y; g.aimWorld = { x: px + 70, y: py };
  for (let i = 0; i < 6; i++) { const m = g.spawnMonsterById(g.mapDef.monsters[0], px + 40 + (i % 3) * 30, py + ((i / 3 | 0) - 0.5) * 34, { lvl: 1, noMutation: true }); m.hp = m.maxHp = 1e6; m.spawnT = 0; }
  const sk = D.ALL_SKILLS.find(s => s.id === id); if (!sk) throw new Error('no skill ' + id); g.player.mp = 1e5; g.cds = {}; g.char.skills[id] = 1; g.char.hotbar[9] = { t: 'skill', id }; g.safe = false; g.player.castLock = 0; g.player.atkT = 0; g.useHotbar(9); }, id);
let last = 0; for (const T of times.split(',').map(Number)) { await p.evaluate((n) => { for (let i = 0; i < n; i++) window.__g.step(1 / 60); }, Math.round((T - last) * 60)); last = T; await p.waitForTimeout(60);
  await p.screenshot({ path: `/tmp/slab-${id}-${tag}-${T}.png`, clip: { x: 340, y: 160, width: 600, height: 400 } }); }
console.log('frames /tmp/slab-' + id + '-' + tag + '-*.png', 'errs', errs); await b.close();
