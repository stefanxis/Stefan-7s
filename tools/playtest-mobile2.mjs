// Mobile pass 2: HUD overlap matrix (4 sizes x right/left hand x HUD scale 0.7/1/1.5), party window + strip, map pinch, chat-key checks, window audit.
// usage: node tools/playtest-mobile2.mjs [phone|small|tablet|portrait|all] [layout|party|map|chat|audit|all]
import { launch, startGame, audit, VIEWS } from './mob-lib.mjs'; import fs from 'node:fs';
const which = process.argv[2] || 'phone', mode = process.argv[3] || 'all'; const views = which === 'all' ? Object.keys(VIEWS) : [which];
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
const tagOf = v => ({ phone: 'm914', small: 'm740', tablet: 'm1280', portrait: 'm360' })[v]; fs.mkdirSync('reports', { recursive: true });
const rectsJS = () => { const q = s => [...document.querySelectorAll(s)].filter(e => { const c = getComputedStyle(e); return c.display !== 'none' && e.getBoundingClientRect().width > 1; }); const out = {};
  const add = (k, e) => { const r = e.getBoundingClientRect(); out[k] = { x: r.x, y: r.y, w: r.width, h: r.height, round: e.classList.contains('m-btn') }; };
  document.querySelectorAll('[data-touch]').forEach(e => { if (getComputedStyle(e).display !== 'none') add('t:' + e.dataset.touch, e); });
  const m = document.querySelector('.hud-minip'); if (m) add('mini', m); const l = document.querySelector('.hud-left'); if (l) add('vitals', l); const p = document.querySelector('.hud-party'); if (p && p.style.display !== 'none') add('party', p); const t = document.querySelector('.hud-tracker'); if (t && t.getBoundingClientRect().height > 2) add('tracker', t); return out; };
const overlaps = rs => { const ks = Object.keys(rs), bad = []; const gap = (a, b) => { if (a.round && b.round) return Math.hypot(a.x + a.w / 2 - b.x - b.w / 2, a.y + a.h / 2 - b.y - b.h / 2) - a.w / 2 - b.w / 2; return Math.max(b.x - (a.x + a.w), a.x - (b.x + b.w), b.y - (a.y + a.h), a.y - (b.y + b.h)); };
  for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) { const g = gap(rs[ks[i]], rs[ks[j]]); if (g < 0) bad.push(ks[i] + '~' + ks[j] + '(' + Math.round(g) + ')'); } return bad; };
for (const view of views) {
  const { browser, page, errors, tp } = await launch(view); const T = tagOf(view), v = VIEWS[view]; const G = (f, a) => page.evaluate(f, a); const shot = n => page.screenshot({ path: `reports/mob2-${T}-${n}.png`, scale: view === 'phone' ? 'device' : 'css' });
  await startGame(page); await page.waitForTimeout(1200);
  await G(() => { const g = window.__g; g.ui.closeAll(); g.char.flags.tutorial = 'done'; document.querySelectorAll('#tutorial').forEach(e => e.style.display = 'none'); }); await page.waitForTimeout(800);
  if (mode === 'all' || mode === 'layout') {
    for (const [hand, scale] of [['right', 1], ['left', 1], ['right', 0.7], ['right', 1.5], ['left', 1.5], ['left', 0.7]]) {
      await G(([hand, scale]) => { const g = window.__g; g.settings.touch = { ...(g.settings.touch || {}), hand, scale }; document.documentElement.classList.toggle('tui-lh', hand === 'left'); }, [hand, scale]); await page.waitForTimeout(600);
      // party strip present during layout test
      await G(() => { const g = window.__g; if (!g.partyMembers().length) { g.safe = false; for (const n of g.npcs.filter(x => x.adv).slice(0, 3)) g.botJoinPlayer(n, 300); } }); await page.waitForTimeout(700);
      await G(() => window.__g.ui.closeAll()); await page.waitForTimeout(400); const rs = await G(rectsJS); ok(Object.keys(rs).length >= 15, `${view}: HUD controls present (${Object.keys(rs).length})`); const bad = overlaps(rs); const keys = Object.keys(rs); const out = keys.filter(k => rs[k].x < -0.5 || rs[k].y < -0.5 || rs[k].x + rs[k].w > v.w + 0.5 || rs[k].y + rs[k].h > v.h + 0.5);
      ok(bad.length === 0, `${view} ${hand} x${scale}: no control overlaps ${bad.join(' ')}`); ok(out.length === 0, `${view} ${hand} x${scale}: all inside viewport ${out.join(' ')}`);
      await shot(`hud-${hand}-s${String(scale).replace('.', '')}`);
    }
    await G(() => { const g = window.__g; g.partyLeave(); g.settings.touch = { ...(g.settings.touch || {}), hand: 'right', scale: 1 }; document.documentElement.classList.remove('tui-lh'); }); await page.waitForTimeout(500);
  }
  if (mode === 'all' || mode === 'party') {
    await G(() => { const g = window.__g; g.safe = false; if (g.npcs.filter(n => n.adv).length < 4) { const s = g.sim; for (let i = 0; i < 4; i++) { const a = s._spawn(g.rnd, g.char.lvl); a.map = g.mapDef.id; s.adventurers.push(a); } g.refreshAmbient(true); } for (const n of g.npcs.filter(n => n.adv)) { n.x = g.player.x + 40 + Math.random() * 80; n.y = g.player.y + (Math.random() - 0.5) * 80; n.mode = 'seek'; } });
    await G(() => window.__g.ui.show('party')); await page.waitForTimeout(500); await shot('party-window-empty');
    const inv = await G(() => [...document.querySelectorAll('#win-party [data-act=invite]')].length); ok(inv > 0, `${view}: party window lists nearby players with Invite buttons (${inv})`);
    // real tap on Invite buttons until 2 joined
    for (let k = 0; k < 8; k++) { const r = await G(() => { const b = document.querySelector('#win-party [data-act=invite]:not([disabled])'); if (!b) return null; b.scrollIntoView({ block: 'center' }); const q = b.getBoundingClientRect(); return { x: q.x + q.width / 2, y: q.y + q.height / 2 }; }); if (!r) break; await page.touchscreen.tap(r.x, r.y); await page.waitForTimeout(250); if (await G(() => window.__g.partyMembers().length) >= 2) break; }
    const n1 = await G(() => window.__g.partyMembers().length); ok(n1 >= 2, `${view}: tapping Invite adds members (${n1})`);
    await page.waitForTimeout(500); await shot('party-window-members');
    const a1 = await audit(page); ok(a1.length === 0, `${view}: party window tap targets >=44px ${JSON.stringify(a1.slice(0, 4))}`);
    const hs = await G(() => { const b = document.querySelector('#win-party .ds-body'); return b.scrollWidth - b.clientWidth; }); ok(hs <= 2, `${view}: party window no horizontal overflow (${hs})`);
    // kick one via tap
    const kk = await G(() => { const b = document.querySelector('#win-party .pt-row:not(.pt-me) .ds-btn.danger'); b.scrollIntoView({ block: 'center' }); const q = b.getBoundingClientRect(); return { x: q.x + q.width / 2, y: q.y + q.height / 2 }; }); await page.touchscreen.tap(kk.x, kk.y); await page.waitForTimeout(300);
    const n2 = await G(() => window.__g.partyMembers().length); ok(n2 === n1 - 1, `${view}: Kick removes a member (${n1} -> ${n2})`);
    await G(() => window.__g.ui.closeAll()); await page.waitForTimeout(500); await shot('party-hud-strip');
    // shared EXP in the live game: kill a monster next to the player with 2 members around
    await G(() => { const g = window.__g; const need = 2 - g.partyMembers().length; for (const n of g.npcs.filter(n => n.adv && !n.pp).slice(0, need)) g.botJoinPlayer(n, 300); });
    const xp = await G(() => { const g = window.__g, D = window.__D; g.monsters.length = 0; const id = (D.MONSTERS.find(m => m.hp && !m.boss) || D.MONSTERS[0]).id; g.spawnMonsterById(id, g.player.x + 30, g.player.y); const m = g.monsters[g.monsters.length - 1]; for (const n of g.partyMembers()) { n.x = g.player.x + 20; n.y = g.player.y; } const e0 = g.char.exp + 1e6 * g.char.lvl; const l0 = g.char.lvl, x0 = g.char.exp; const base = g.killExpFor(m); g.kill(m); return { base, gained: (g.char.lvl - l0) * 1e9 + g.char.exp - x0, members: g.partyMembers().length }; });
    console.log(view, 'shared exp probe', JSON.stringify(xp));
    await G(() => window.__g.partyLeave());
  }
  if (mode === 'all' || mode === 'map') {
    await G(() => { window.__g.ui.closeAll(); window.__g.ui.show('map'); }); await page.waitForTimeout(600);
    const cvr = await G(() => { const c = document.querySelector('.wm-cv'); const r = c.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
    const cellOf = () => G(() => ({ c: +document.querySelector('.wm-cv').dataset.cell, ox: +document.querySelector('.wm-cv').dataset.ox }));
    const cx = cvr.x + cvr.w / 2, cy = cvr.y + cvr.h / 2; const c0 = await cellOf(); await shot('map-before-pinch');
    const d0 = Math.max(30, cvr.w * 0.06); const pts = (d, dx = 0) => [{ x: cx - d + dx, y: cy, id: 1 }, { x: cx + d + dx, y: cy, id: 2 }];
    await tp('touchStart', pts(d0)); for (let i = 1; i <= 10; i++) { await tp('touchMove', pts(d0 + i * 10)); await page.waitForTimeout(50); } await shot('map-pinching'); await tp('touchEnd', []); await page.waitForTimeout(300);
    const c1 = await cellOf(); ok(c1.c > c0.c * 1.4, `${view}: two-finger pinch OUT zooms the map in (cell ${c0.c} -> ${c1.c})`); await shot('map-after-pinch-out');
    await tp('touchStart', pts(d0 + 100)); for (let i = 1; i <= 10; i++) { await tp('touchMove', pts(d0 + 100 - i * 9)); await page.waitForTimeout(50); } await tp('touchEnd', []); await page.waitForTimeout(300);
    const c2 = await cellOf(); ok(c2.c < c1.c * 0.8, `${view}: pinch IN zooms out (cell ${c1.c} -> ${c2.c})`); await shot('map-after-pinch-in');
    await tp('touchStart', [{ x: cx, y: cy, id: 1 }]); for (let i = 1; i <= 8; i++) { await tp('touchMove', [{ x: cx - i * 12, y: cy - i * 4, id: 1 }]); await page.waitForTimeout(30); } await tp('touchEnd', []); await page.waitForTimeout(300);
    const c3 = await cellOf(); ok(Math.abs(c3.c - c2.c) < 0.2 && c3.ox !== c2.ox || c2.c * 1 <= 0, `${view}: one-finger drag pans without changing zoom (ox ${c2.ox} -> ${c3.ox})`); await shot('map-after-pan');
    const plus = await G(() => { const b = [...document.querySelectorAll('.wm-bar .ds-btn')][0]; b.scrollIntoView({ block: 'center' }); const q = b.getBoundingClientRect(); return { x: q.x + q.width / 2, y: q.y + q.height / 2, w: q.width, h: q.height }; }); await page.touchscreen.tap(plus.x, plus.y); await page.waitForTimeout(250); const c4 = await cellOf(); ok(c4.c > c3.c, `${view}: + button still zooms (${c3.c} -> ${c4.c}), button ${Math.round(plus.w)}x${Math.round(plus.h)}`);
    ok(errors.length === 0, `${view}: map gestures ran without page errors`);
    await G(() => window.__g.ui.closeAll());
  }
  if (mode === 'all' || mode === 'chat') {
    // tutorial pending + chat button
    await G(() => { const g = window.__g; g.ui.closeAll(); g.char.flags.tutorial = 'pending'; }); await page.waitForTimeout(900); const tut = await G(() => getComputedStyle(document.querySelector('#tutorial')).display); 
    const r = await G(() => { const e = document.querySelector('[data-touch=chat]'); const q = e.getBoundingClientRect(); return { x: q.x + q.width / 2, y: q.y + q.height / 2 }; }); await page.touchscreen.tap(r.x, r.y); await page.waitForTimeout(300);
    ok(await G(() => window.__g.hud.con.style.display === 'block'), `${view}: chat button opens the console while the tutorial is up (tutorial ${tut})`); await shot('chat-with-tutorial');
    await page.keyboard.type('hi there'); await page.keyboard.press('Enter'); await page.waitForTimeout(300); ok(await G(() => window.__g.hud.con.style.display !== 'block'), `${view}: Enter in console sends and closes`);
    await G(() => { const g = window.__g; g.char.flags.tutorial = 'done'; document.querySelectorAll('#tutorial').forEach(e => e.style.display = 'none'); g.ui.closeAll(); g.ui.show('login'); }); await page.waitForTimeout(500);
    const hasLogin = await G(() => window.__g.ui.isOpen('login')); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
    ok(hasLogin && await G(() => window.__g.hud.con.style.display === 'block' && !window.__g.ui.isOpen('login')), `${view}: Enter with daily-login popup open opens chat (not swallowed)`); await G(() => { window.__g.hud.closeConsole(); window.__g.ui.closeAll(); });
    // desktop-style Enter with tutorial visible
    await G(() => { const g = window.__g; g.char.flags.tutorial = 'pending'; }); await page.waitForTimeout(900); await page.keyboard.press('Enter'); await page.waitForTimeout(250);
    ok(await G(() => window.__g.hud.con.style.display === 'block'), `${view}: Enter key opens chat while the tutorial is shown`); await G(() => { const g = window.__g; g.hud.closeConsole(); g.char.flags.tutorial = 'done'; document.querySelectorAll('#tutorial').forEach(e => e.style.display = 'none'); });
  }
  console.log(view, 'errors', errors); ok(errors.length === 0, view + ': no page errors'); await browser.close();
}
console.log(fails ? fails + ' FAILED' : 'ALL OK'); process.exit(fails ? 1 : 0);
