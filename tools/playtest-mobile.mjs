// Mobile / touch UI playtest: real touch events (CDP) for joystick + attack + skills, then a screenshot sweep of every screen/window
// at 914x411@2.625, 740x360@3, 1280x800@2 and 360x640 portrait, plus a tap-target audit (<44 css px).
// usage: DS_URL=file:///path/to/dev/index.html node tools/playtest-mobile.mjs [phone|small|tablet|portrait|all] [shots|touch|audit]
import { launch, startGame, audit, VIEWS } from './mob-lib.mjs'; import fs from 'node:fs';
const which = process.argv[2] || 'phone', mode = process.argv[3] || 'all'; const views = which === 'all' ? Object.keys(VIEWS) : [which];
fs.mkdirSync('reports', { recursive: true }); let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
const tagOf = v => ({ phone: 'm914', small: 'm740', tablet: 'm1280', portrait: 'm360' })[v];
for (const view of views) {
  const { browser, page, errors, tp } = await launch(view); const T = tagOf(view); const shot = n => page.screenshot({ path: `reports/mob-${T}-${n}.png` }); const G = f => page.evaluate(f);
  await startGame(page); await page.waitForTimeout(1500);
  await shot('01-tutorial-start'); for (let i = 0; i < 3; i++) { await G(() => { const g = window.__g; g.ui.closeAll(); g.char.flags.tutorial = 'done'; document.querySelectorAll('#tutorial').forEach(e => e.style.display = 'none'); }); await page.waitForTimeout(1500); }
  await page.waitForTimeout(500); ok(await G(() => document.documentElement.classList.contains('tui')), view + ': touch UI active (coarse pointer)');
  if (mode === 'all' || mode === 'touch') {
    // ----- joystick (floating) + simultaneous attack, real multi-touch
    const p0 = await G(() => ({ x: window.__g.player.x, y: window.__g.player.y })); const v = VIEWS[view]; const sx = Math.round(v.w * 0.2), sy = Math.round(v.h * 0.65);
    const atk = await G(() => { const r = document.querySelector('[data-touch=atk]').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width }; });
    await tp('touchStart', [{ x: sx, y: sy, id: 1 }]); for (let i = 1; i <= 8; i++) { await tp('touchMove', [{ x: sx + i * 7, y: sy - i * 2, id: 1 }]); await page.waitForTimeout(60); }
    await shot('02-joystick-active'); const j = await G(() => ({ vec: window.__g.input.padMove, ring: document.querySelector('.m-joy.on') !== null }));
    ok(j.ring && j.vec && j.vec.x > 0.4, view + ': floating joystick appears and gives analog vector ' + JSON.stringify(j.vec));
    await G(() => { const g = window.__g; g.monsters.length = 0; const D = window.__D; const id = (D.MONSTERS.find(m => m.hp && !m.boss) || D.MONSTERS[0]).id; g.safe = false; g.spawnMonsterById(id, g.player.x + 50, g.player.y); const m = g.monsters[g.monsters.length - 1]; if (m) { m.hp = m.maxHp = 99999; } });
    await tp('touchStart', [{ x: sx + 56, y: sy - 16, id: 1 }, { x: atk.x, y: atk.y, id: 2 }]); await page.waitForTimeout(500);
    const both = await G(() => ({ left: window.__g.input.mouse.left, vec: window.__g.input.padMove, atkBtn: document.querySelector('[data-touch=atk]').classList.contains('down') }));
    ok(both.left && both.vec && both.atkBtn, view + ': move + attack simultaneously (multi-touch) ' + JSON.stringify(both)); await shot('03-move-and-attack');
    await tp('touchEnd', [{ x: sx + 56, y: sy - 16, id: 1 }]); await page.waitForTimeout(100); await tp('touchEnd', []); await page.waitForTimeout(300);
    const p1 = await G(() => ({ x: window.__g.player.x, y: window.__g.player.y, left: window.__g.input.mouse.left, vec: window.__g.input.padMove }));
    ok(Math.hypot(p1.x - p0.x, p1.y - p0.y) > 6, view + ': player moved ' + Math.round(Math.hypot(p1.x - p0.x, p1.y - p0.y)) + 'px'); ok(!p1.left && !p1.vec, view + ': release clears attack + stick');
    // ----- skill tap
    await G(() => { window.__g.cds = {}; window.__g.safe = false; window.__g.player.mp = window.__g.player.maxMp; });
    const sk = await G(() => { const r = document.querySelector('[data-touch=skill0]').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    const cd0 = await G(() => Object.keys(window.__g.cds).length); await page.touchscreen.tap(sk.x, sk.y); await page.waitForTimeout(400);
    ok(await G(() => Object.values(window.__g.cds).some(v => v > 0)) , view + ': tapping skill 1 casts (cooldown started)'); await shot('04-skill-cooldown');
    await G(() => { window.__g.cds = {}; }); const sk2 = await G(() => { const r = document.querySelector('[data-touch=skill1]').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    await tp('touchStart', [{ x: sk2.x, y: sk2.y, id: 3 }]); await page.waitForTimeout(500); await tp('touchMove', [{ x: sk2.x - 60, y: sk2.y - 40, id: 3 }]); await page.waitForTimeout(150); await shot('05-skill-aim-drag');
    ok(await G(() => document.querySelector('.m-aim').style.display === 'block'), view + ': hold + drag shows the aim line'); await tp('touchEnd', []); await page.waitForTimeout(200);
    // ----- potions, dodge, lock, page, auto, chat, menu
    const tapB = async id => { const r = await page.evaluate(id => { const e = document.querySelector('[data-touch=' + id + ']'); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, vis: getComputedStyle(e).display !== 'none' }; }, id); await page.touchscreen.tap(r.x, r.y); await page.waitForTimeout(250); return r; };
    await G(() => { window.__g.player.hp = 30; }); await tapB('hp'); ok(await G(() => window.__g.player.hp > 40), view + ': HP potion button heals');
    const st0 = await G(() => window.__g.player.sta); await tapB('dodge'); await page.waitForTimeout(150); ok(await G(() => window.__g.player.sta < 100 || window.__g.player.dodgeT > 0), view + ': dodge button dodges');
    await tapB('lock'); ok(await G(() => !!window.__g.lockTarget), view + ': lock button targets nearest foe'); await tapB('lock');
    await tapB('auto'); ok(await G(() => !!window.__g.af?.on), view + ': auto-farm toggle on'); await tapB('auto');
    await tapB('chat'); await page.waitForTimeout(300); ok(await G(() => window.__g.hud.con.style.display === 'block'), view + ': chat button opens console'); await shot('06-chat-open'); await page.keyboard.type('hello'); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
    await tapB('menu'); await page.waitForTimeout(400); ok(await G(() => window.__g.ui.isOpen('qmenu')), view + ': hamburger opens quick menu'); await shot('07-quick-menu');
    await G(() => window.__g.ui.closeAll()); await page.waitForTimeout(300);
    // transform + interact visibility
    await G(() => { window.__g.sinGauge = 100; }); await page.waitForTimeout(400); ok(await G(() => document.querySelector('[data-touch=transform]').classList.contains('show')), view + ': sin transform button appears when gauge full'); await shot('08-transform-ready'); await G(() => { window.__g.sinGauge = 0; });
    // minimap tap -> world map
    const mm = await G(() => { const r = document.querySelector('.hud-mini').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }); await page.touchscreen.tap(mm.x, mm.y); await page.waitForTimeout(500); ok(await G(() => window.__g.ui.isOpen('map')), view + ': tapping minimap opens world map'); await G(() => window.__g.ui.closeAll());
  }

  if (mode === 'all' || mode === 'shots') {
    const css = view !== 'phone'; const shotW = async n => { await page.screenshot({ path: `reports/mob-${T}-${n}.png`, scale: css ? 'css' : 'device' }); };
    await G(() => { const g = window.__g, c = g.char, D = window.__D; g.safe = true; c.gold = 25000; c.lvl = 20; c.skillPoints = 6; c.inv.slots.fill(null); const pool = D.ITEMS.filter(i => i.price > 0 && ['weapon', 'armor', 'helmet', 'ring', 'potion', 'material'].includes(i.type)).slice(0, 80); pool.forEach((b, k) => { if (k >= 44) return; const st = b.stack > 1; c.inv.add({ id: b.id, qty: st ? 5 + k : 1, rarity: st ? 0 : k % 5 === 0 ? 3 : k % 4, uid: 't' + k, lvl: b.lvl || 1, affixes: [] }); }); g.recalc?.(); });
    const wins = [['inventory'], ['character'], ['skills'], ['sin'], ['quests'], ['map'], ['codex'], ['crafting'], ['guild'], ['mercenary'], ['ascension'], ['world'], ['party'], ['menu'], ['help'], ['autofarm'], ['presets'], ['combatlog'], ['stash'], ['smith'], ['shop', { kind: 'general' }], ['market'], ['ladder'], ['arena'], ['tokens'], ['titles'], ['hunter'], ['news'], ['settings'], ['admin']];
    let n = 10; const overflow = [];
    for (const [id, arg] of wins) {
      const r = await page.evaluate(([id, arg]) => { const u = window.__g.ui; u.closeAll(); document.querySelectorAll('.ds-modal').forEach(e => e.remove()); if (!u.windows[id]) return 'missing'; try { u.show(id, arg); } catch (e) { return 'ERR ' + e.message; } return 'ok'; }, [id, arg]); if (r !== 'ok') { console.log('skip', id, r); continue; }
      await page.waitForTimeout(450); await shotW(`${String(n++).padStart(2, '0')}-${id}`);
      const a = await audit(page), o = await G(() => { const w = document.querySelector('.ds-window'); if (!w) return null; const b = w.querySelector('.ds-body'); return { win: [Math.round(w.getBoundingClientRect().width), Math.round(w.getBoundingClientRect().height)], hscroll: b ? b.scrollWidth - b.clientWidth : 0, vscroll: b ? b.scrollHeight - b.clientHeight : 0 }; });
      console.log(view, id.padEnd(10), 'small:', a.length, 'hscroll:', o?.hscroll, a.slice(0, 3).map(x => x.c + ':' + x.w + 'x' + x.h).join(' ')); fs.appendFileSync('reports/mob-audit.txt', `${view} ${id} small=${a.length} ${JSON.stringify(a.slice(0, 8))}\n`); if (o && o.hscroll > 4) overflow.push(id + '(' + o.hscroll + ')');
    }
    ok(overflow.length === 0, view + ': no horizontal overflow in windows ' + overflow.join(','));
    // NPC dialogue -> shop, settings tabs, title screens
    await G(() => { const g = window.__g; g.ui.closeAll(); const n = g.npcs.find(x => !x.adv); if (n) g.ui.show('npc', n); }); await page.waitForTimeout(400); await shotW(`${n++}-npc-dialog`);
    await G(() => window.__g.ui.closeAll());
    for (const tab of ['touch', 'graphics', 'controls', 'access', 'general', 'gameplay', 'hud']) { await G(() => { window.__g.ui.closeAll(); window.__g.ui.show('settings'); }); await page.waitForTimeout(250); await page.tap(`#win-settings [data-tab=${tab}]`); await page.waitForTimeout(300); await shotW(`${n++}-settings-${tab}`); const a = await audit(page); fs.appendFileSync('reports/mob-audit.txt', `${view} settings-${tab} small=${a.length} ${JSON.stringify(a.slice(0, 6))}\n`); }
    await G(() => window.__g.ui.closeAll());
    // confirm dialog
    await G(() => window.__g.ui.confirm('Discard this item? / ทิ้งไอเทมนี้?', () => { }, { danger: true })); await page.waitForTimeout(300); await shotW(`${n++}-confirm-dialog`); await page.evaluate(() => document.querySelectorAll('.ds-modal').forEach(e => e.remove())); await G(() => { window.__g.input.enabled = true; });
  }
  const a = await audit(page); console.log(view, 'HUD tap targets <44px:', JSON.stringify(a)); fs.appendFileSync('reports/mob-audit.txt', `${view} hud ${JSON.stringify(a)}\n`);
  console.log(view, 'errors', errors); await browser.close();
}
console.log(fails ? fails + ' FAILED' : 'ALL OK'); process.exit(fails ? 1 : 0);
