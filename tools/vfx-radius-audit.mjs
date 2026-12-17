// Numeric audit: does the VFX drawn for nova/ground/beam skills match the real gameplay hit area?
//   node tools/vfx-radius-audit.mjs [idFilterRegex] [--json]      (build first: node tools/build.mjs --dev)
// For every nova/ground/beam skill it casts the skill in the real game, hooks monstersIn() to learn the real hit centre/radius,
// then re-casts while a proxy canvas context records the horizontal extent of every VFX draw call around that centre.
// ratio = drawn half-width / base radius (P.radius*16 or P.len*16).  Flags < 0.85 (effect smaller than damage) or > 1.45 (much bigger).
// Decorative rays/particles and mechanic echoes (echo x1.4, chain, implode) can legitimately push the ratio; check flagged skills visually.
import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);
const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
import { ALL_SKILLS } from '../src/data/skills.js';
const args = process.argv.slice(2), JSON_OUT = args.includes('--json'), filt = new RegExp(args.find(a => !a.startsWith('--')) || '.');
const ids = ALL_SKILLS.filter(s => ['nova', 'ground', 'beam'].includes(s.kind) && filt.test(s.id)).map(s => s.id);
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
await p.goto('file://' + process.cwd() + '/dist/index.html'); await p.waitForTimeout(1000); await p.evaluate(() => { window.__g._wp4Login = true; window.__g.ui.show = () => { }; });
const rows = [];
for (const id of ids) {
  const cls = id.split('_')[0]; const C = ['swordsman', 'archer', 'mage', 'assassin', 'paladin', 'necromancer'].includes(cls) ? cls : 'mage';
  await p.evaluate((cls) => window.__g.startNew({ name: 'T', cls, sin: 'wrath', slot: 0 }), C); await p.waitForTimeout(400);
  const r = await p.evaluate((id) => {
    const g = window.__g, D = window.__D, sk = D.ALL_SKILLS.find(s => s.id === id); g.ui.closeAll();
    if (sk.unlock?.boss) (g.char.flags ||= {})['boss_' + sk.unlock.boss] = 1;
    const setup = () => { g.loadMap('emerald_edge', 'town'); g.testFlags = { freezeAI: true, infinite: true }; g.player.hp = g.player.maxHp = 1e6; g.monsters.length = 0; g.npcs = []; g.paused = false; g.player.y += 34; g.player.x -= 30;
      const px = g.player.x, py = g.player.y; g.aimWorld = { x: px + 70, y: py };
      for (let i = 0; i < 6; i++) { const m = g.spawnMonsterById(g.mapDef.monsters[0], px + 40 + (i % 3) * 30, py + ((i / 3 | 0) - 0.5) * 34, { lvl: 1, noMutation: true }); m.hp = m.maxHp = 1e6; m.spawnT = 0; }
      g.player.mp = 1e5; g.cds = {}; g.char.skills[id] = 1; g.char.hotbar[9] = { t: 'skill', id }; g.safe = false; g.player.castLock = 0; g.player.atkT = 0; };
    const P = sk.params, base = (P.radius ?? P.len) * 16;
    if (!g.__w) { g.__w = 1; const o = g.monstersIn.bind(g); g.monstersIn = (x, y, r, ...a) => { if (r > 10 && g.__rec) g.__rec.push([x, y, r]); return o(x, y, r, ...a); }; }
    setup(); g.__rec = []; g.useHotbar(9); for (let i = 0; i < 90; i++) g.step(1 / 60);
    const h = [...g.__rec].sort((a, b) => b[2] - a[2])[0]; let cen;
    setup(); const pl = [g.player.x, g.player.y]; g.__rec = null;
    if (sk.kind === 'beam') cen = { kind: 'beam', cx: pl[0], cy: pl[1] }; else if (h) cen = { kind: sk.kind, cx: h[0], cy: h[1], R: h[2], pl }; else return { id, kind: sk.kind, base, note: 'no hit query' };
    const ox = Math.round(g.cam.x), oy = Math.round(g.cam.y), agg = { m: 0 };
    const real = document.createElement('canvas').getContext('2d');
    const rec = (x, y) => { const wx = x + ox, wy = y + oy, dx = Math.abs(wx - cen.cx), dy = Math.abs(wy - cen.cy);
      if (cen.kind === 'beam') { if (dy < 14) agg.m = Math.max(agg.m, wx - cen.cx); } else if (!(cen.kind === 'ground' && Math.hypot(wx - cen.pl[0], wy - cen.pl[1]) < 34) && dy < 0.4 * cen.R && dx < 2.6 * cen.R) agg.m = Math.max(agg.m, dx); };
    const prox = new Proxy(real, { get(t, k) { const v = t[k]; if (typeof v !== 'function') return v; return (...a) => { if (t.globalAlpha >= 0.3) { if (k === 'fillRect' || k === 'strokeRect') { rec(a[0], a[1]); rec(a[0] + a[2], a[1] + a[3]); } else if (k === 'arc' || k === 'ellipse') { const ry = k === 'ellipse' ? a[3] : a[2]; rec(a[0] - a[2], a[1] - ry); rec(a[0] + a[2], a[1] + ry); } else if (k === 'lineTo' || k === 'moveTo') rec(a[0], a[1]); } return v.apply(t, a); }; }, set(t, k, v) { t[k] = v; return true; } });
    g.useHotbar(9);
    for (let i = 0; i < 90; i++) { g.step(1 / 60); for (const f of g.fxm.list) { try { real.save(); f.draw(prox, ox, oy, 'back'); f.draw(prox, ox, oy, 'front'); real.restore(); } catch (e) { } } }
    return { id, kind: sk.kind, base, hit: h ? h[2] : null, vis: agg.m };
  }, id);
  r.ratio = r.vis != null && r.base ? +(r.vis / r.base).toFixed(2) : null; rows.push(r);
}
await b.close();
rows.sort((a, b) => (a.ratio ?? 9) - (b.ratio ?? 9));
if (JSON_OUT) console.log(JSON.stringify(rows, null, 1));
else { for (const r of rows) console.log(r.id.padEnd(18), r.kind.padEnd(7), 'base', String(Math.round(r.base)).padStart(4), 'hit', String(Math.round(r.hit ?? 0)).padStart(4), 'drawn', String(Math.round(r.vis ?? 0)).padStart(4), 'ratio', r.ratio, r.note || (r.ratio < 0.85 ? '  <-- smaller than hit area' : r.ratio > 1.45 ? '  <-- much larger than hit area' : ''));
  console.log(rows.length, 'skills,', rows.filter(r => r.ratio != null && (r.ratio < 0.85 || r.ratio > 1.45)).length, 'flagged'); }
