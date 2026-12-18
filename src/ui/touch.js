// Mobile touch UI controller (phones/tablets, the Android APK shell). The DOM-free rules live in mobile_logic.js (unit-tested).
//   - floating analog joystick (left 42%), big ATTACK button with a thumb arc of 5 skill buttons, dodge, HP/MP potions,
//     contextual interact, skill-page swap, target lock, auto-farm, chat, hamburger quick menu, sin transform
//   - everything feeds the normal Input state (padMove / mouse / pressed keys), so remapped keys, gamepad and the sim are untouched
//   - HUD / window restyling is pure CSS under `html.tui` (mobile_css.js); desktop keeps the mouse UI unchanged
import { h } from './core.js';
import { MOBILE_CSS } from './mobile_css.js';
import { TOUCH_DEFAULTS, normalizeTouch, detectTouchUI, joystick, floatBase, isTap, layoutTouchHud, pageCount, pageSlots, PER_PAGE, MENU_TILES, menuGrid, keyboardInset } from './mobile_logic.js';
import { cycleLock } from '../game/sinplus.js';
import { getGameData } from '../systems/data.js';

const mq = q => { try { return matchMedia(q).matches; } catch (e) { return false; } };
/** installTouch always runs; it decides dynamically (settings load asynchronously) whether the touch UI is active */
export function touchWanted() { return true; }
export function isTouchUI(g) {
  const t = normalizeTouch(g?.settings?.touch);
  return detectTouchUI({ coarse: mq('(pointer: coarse)'), anyCoarse: mq('(any-pointer: coarse)'), hover: mq('(hover: hover)'), hasTouch: (navigator.maxTouchPoints || 0) > 0 || 'ontouchstart' in window, mobileUA: /Android|iPhone|iPad|iPod|Mobile|; wv\)/i.test(navigator.userAgent || ''), pref: t.mode, query: location.search });
}
export const touchPrefs = g => (g.settings.touch = normalizeTouch(g.settings.touch));

export function installTouch(g) {
  if (g.touch) return g.touch;
  const inp = g.input, ui = g.ui; const TH = () => g.lang === 'th'; const T = (en, th) => (TH() ? th : en);
  const KEY = a => { const k = inp.keys[a] ?? a; return Array.isArray(k) ? k[0] : k; };
  const st = document.createElement('style'); st.id = 'tui-css'; st.textContent = MOBILE_CSS; document.head.append(st);
  const root = h('div', { id: 'touch-ui', class: 'm-root', style: { display: 'none' } }); document.body.append(root);
  const state = { on: false, built: false, vec: null, page: 0, lastSig: '' };
  // ---- analog movement: Input.axis() reads padMove first; the gamepad loop nulls the field every frame, so serve it through an accessor
  { let pm = inp.padMove || null; Object.defineProperty(inp, 'padMove', { configurable: true, get() { return state.vec || pm; }, set(v) { pm = v; } }); }
  const buzz = ms => { try { if (touchPrefs(g).haptics && navigator.vibrate) navigator.vibrate(ms); } catch (e) { } };
  const pressKey = code => { if (!inp.down.has(code)) inp.pressed.add(code); inp.down.add(code); };
  const releaseKey = code => { inp.down.delete(code); inp.released.add(code); };
  const tapKey = code => { inp.pressed.add(code); };
  // ---- aiming helpers (client coordinates, what Input.updateMouse expects)
  let _cr = null; const crectRefresh = () => { _cr = g.canvas.getBoundingClientRect(); }; addEventListener('resize', crectRefresh); addEventListener('orientationchange', crectRefresh);
  const crect = () => g.canvasRect && g.canvasRect.width ? g.canvasRect : (_cr || (crectRefresh(), _cr));
  const scr = (wx, wy) => { const c = crect(); return [c.left + (wx - g.cam.x) * g.scale, c.top + (wy - g.cam.y) * g.scale]; };
  const aimAngle = ang => { const p = g.player; const [px, py] = scr(p.x, p.y); inp.mouse.cx = px + Math.cos(ang) * 100; inp.mouse.cy = py + Math.sin(ang) * 100; };
  const foe = () => { const lt = g.lockTarget; if (lt && !lt.dead && g.monsters.includes(lt)) return lt; let best = null, bd = 300; for (const m of g.monsters || []) { if (m.dead || m.ally || m.invuln) continue; const d = Math.hypot(m.x - g.player.x, m.y - g.player.y); if (d < bd) { bd = d; best = m; } } return best; };
  const aimAuto = () => { const m = foe(); if (m) { const [x, y] = scr(m.x, m.y - (m.h || 12) * 0.4); inp.mouse.cx = x; inp.mouse.cy = y; return; } const v = state.vec; aimAngle(v && (v.x || v.y) ? Math.atan2(v.y, v.x) : (g.player.aim ?? 0)); };
  const stopAuto = () => { try { if (g.af?.on) g.afStop('input'); } catch (e) { } };

  // ---- DOM ----------------------------------------------------------------------------------------------------------
  const ico = (n) => h('i', { class: 'gi gi-' + n });
  const ctl = {}; const all = [];
  const mkBtn = (id, o) => {
    const b = h('div', { class: 'm-btn ' + (o.cls || ''), 'data-touch': id, role: 'button', 'aria-label': o.label || id }); b.append(...[h('span', { class: 'm-ic' }, o.icon ? ico(o.icon) : null), h('span', { class: 'm-cd' }), h('span', { class: 'm-cdt' }), h('span', { class: 'm-badge' }), o.text ? h('span', { class: 'm-lbl', text: o.text }) : null].filter(Boolean));
    b.ic = b.querySelector('.m-ic'); b.cdt = b.querySelector('.m-cdt'); b.badge = b.querySelector('.m-badge'); b.lbl = b.querySelector('.m-lbl'); let pid = null, t0 = 0, sx = 0, sy = 0, holdT = 0, rep = 0; b._o = o; if (o.text) b.classList.add('has-lbl');
    const clear = () => { clearTimeout(holdT); clearInterval(rep); b.classList.remove('down'); };
    b.addEventListener('pointerdown', e => { if (pid != null) return; pid = e.pointerId; try { b.setPointerCapture(pid); } catch (x) { } t0 = performance.now(); sx = e.clientX; sy = e.clientY; b.classList.add('down'); o.onDown?.(e, b); if (o.hold) holdT = setTimeout(() => o.hold(b, true), o.holdMs || 340); e.preventDefault(); e.stopPropagation(); });
    b.addEventListener('pointermove', e => { if (e.pointerId !== pid) return; o.onMove?.(e, b, sx, sy); });
    const up = e => { if (e.pointerId !== pid) return; pid = null; const dt = performance.now() - t0; clear(); o.onUp?.(e, b, dt, e.type === 'pointercancel'); };
    b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('contextmenu', e => e.preventDefault());
    b.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
    ctl[id] = b; all.push(b); root.append(b); return b;
  };
  const tapBtn = (id, o) => mkBtn(id, { ...o, onDown: () => { buzz(o.buzz || 12); o.onTap?.(); } });

  // joystick zone + visuals
  const zone = h('div', { class: 'm-joyzone' }); const ring = h('div', { class: 'm-joy' }, h('div', { class: 'm-joyk' })); const hint = h('div', { class: 'm-joy hint' }, h('div', { class: 'm-joyk' }));
  root.append(zone, hint, ring);
  const aimLine = h('div', { class: 'm-aim' }); root.append(aimLine);
  let L = null, JR = 58;
  const joy = { id: null, cx: 0, cy: 0, t0: 0, sx: 0, sy: 0, moved: 0 };
  const jmove = e => { const j = joystick(e.clientX - joy.cx, e.clientY - joy.cy, JR); joy.moved = Math.max(joy.moved, Math.hypot(e.clientX - joy.sx, e.clientY - joy.sy)); ring.firstChild.style.transform = `translate(${j.knobX}px,${j.knobY}px)`; const was = !!state.vec; state.vec = j.active ? { x: j.x, y: j.y } : null; if (j.active && !was) stopAuto(); };
  zone.addEventListener('pointerdown', e => { if (joy.id != null || !g.input.enabled) return; crectRefresh(); e.preventDefault(); joy.id = e.pointerId; try { zone.setPointerCapture(e.pointerId); } catch (x) { } joy.t0 = performance.now(); joy.sx = e.clientX; joy.sy = e.clientY; joy.moved = 0;
    if (touchPrefs(g).floatJoy) { const b = floatBase(e.clientX, e.clientY, L.joyZone, JR); joy.cx = b.x; joy.cy = b.y; } else { joy.cx = L.joyRest.x; joy.cy = L.joyRest.y; }
    ring.style.left = joy.cx + 'px'; ring.style.top = joy.cy + 'px'; ring.classList.add('on'); hint.classList.add('hid'); jmove(e); });
  zone.addEventListener('pointermove', e => { if (e.pointerId === joy.id) jmove(e); });
  const jend = e => { if (e.pointerId !== joy.id) return; const tap = e.type === 'pointerup' && isTap(performance.now() - joy.t0, joy.moved); joy.id = null; state.vec = null; ring.classList.remove('on'); hint.classList.remove('hid'); ring.firstChild.style.transform = ''; if (tap) tapSelect(e.clientX, e.clientY); };
  zone.addEventListener('pointerup', jend); zone.addEventListener('pointercancel', jend); zone.addEventListener('touchstart', e => e.preventDefault(), { passive: false }); zone.addEventListener('contextmenu', e => e.preventDefault());

  // tap on the playfield (outside the stick zone / buttons) = select target
  const tapSelect = (x, y) => {
    if (!g.player || !g.cam) return; const c = crect(), wx = (x - c.left) / g.scale + g.cam.x, wy = (y - c.top) / g.scale + g.cam.y, tol = 26 / g.scale; let best = null, bd = 1e9;
    for (const m of g.monsters || []) { if (m.dead || m.ally || m.invuln) continue; const d = Math.hypot(m.x - wx, (m.y - (m.h || 12) * 0.4) - wy) - (m.r || 8); if (d < tol && d < bd) { bd = d; best = m; } }
    if (best) { g.lockTarget = g.lockTarget === best ? null : best; buzz(14); try { g.floatText(best.x, best.y - (best.h || 16) - 14, g.lockTarget ? T('LOCK', 'ล็อก') : T('FREE', 'ปล่อย'), '#ff6', 1); } catch (e) { } }
  };
  const cv = g.canvas;
  { let tid = null, t0 = 0, sx = 0, sy = 0, mv = 0; cv.addEventListener('pointerdown', e => { if (!state.on || e.pointerType === 'mouse') return; tid = e.pointerId; t0 = performance.now(); sx = e.clientX; sy = e.clientY; mv = 0; });
    cv.addEventListener('pointermove', e => { if (e.pointerId === tid) mv = Math.max(mv, Math.hypot(e.clientX - sx, e.clientY - sy)); });
    cv.addEventListener('pointerup', e => { if (e.pointerId !== tid) return; tid = null; if (state.on && isTap(performance.now() - t0, mv)) tapSelect(e.clientX, e.clientY); });
    cv.addEventListener('touchstart', e => { if (state.on && e.cancelable) e.preventDefault(); }, { passive: false }); } // no compat mouse events: they would make Input think the left mouse button attacked

  // ATK
  let atkOn = false, atkRe = 0;
  mkBtn('atk', { cls: 'atk', icon: 'swords', label: 'Attack', onDown: () => { atkOn = true; buzz(16); stopAuto(); aimAuto(); inp.mouse.left = true; inp.mouse.leftPressed = true; clearInterval(atkRe); atkRe = setInterval(aimAuto, 90); },
    onUp: () => { atkOn = false; clearInterval(atkRe); inp.mouse.left = false; } });
  // dodge + potions
  tapBtn('dodge', { cls: 'dodge', icon: 'bolt', label: 'Dodge', text: T('DASH', 'พุ่ง'), onTap: () => { const v = state.vec; if (!v) aimAuto(); tapKey(KEY('dodge')); } });
  const potCount = k => { const D = getGameData(); let n = 0; for (const s of g.char?.inv?.slots || []) { if (!s) continue; const b = D.ITEM_BY_ID[s.id]; if (b && b.type === 'potion' && b.use && (k === 'heal' ? b.use.heal : b.use.mana)) n += s.qty || 1; } return n; };
  tapBtn('hp', { cls: 'pot hp', icon: 'heart', label: 'HP potion', onTap: () => tapKey(KEY('potion1')) });
  tapBtn('mp', { cls: 'pot mp', icon: 'drop', label: 'MP potion', onTap: () => tapKey(KEY('potion2')) });
  // interact (contextual) / lock / page
  tapBtn('interact', { cls: 'use ctx', icon: 'chest', label: 'Interact', onTap: () => tapKey(KEY('interact')) });
  tapBtn('lock', { cls: 'util lock', icon: 'target', label: 'Target lock', text: T('LOCK', 'ล็อก'), onTap: () => { try { cycleLock(g); } catch (e) { } } });
  tapBtn('page', { cls: 'util page', icon: 'grid', label: 'Skill page', text: T('PAGE', 'หน้า'), onTap: () => { state.page = (state.page + 1) % pageCount(g.char?.hotbar); state.lastSig = ''; refresh(); } });
  tapBtn('transform', { cls: 'xform ctx', icon: 'skull', label: 'Transform', onTap: () => tapKey(KEY('swap')) });
  // top-right row
  tapBtn('auto', { cls: 'util auto', icon: 'refresh', label: 'Auto-farm', text: T('AUTO', 'ออโต้'), onTap: () => { try { g.afToggle(); } catch (e) { } } });
  tapBtn('chat', { cls: 'util chat', icon: 'note', label: 'Chat', text: T('CHAT', 'แชท'), onTap: () => { if (ui.open.length && ui.open.every(o => o === 'login')) ui.closeAll(); g.hud.openConsole(); } });
  tapBtn('menu', { cls: 'util menu', icon: 'menu', label: 'Menu', text: T('MENU', 'เมนู'), onTap: () => ui.show('qmenu') });

  // skill buttons (hotbar slots page*5 .. page*5+4); tap = cast at the auto-aimed foe, hold = spam, hold + drag = manual aim, release casts
  const cast = (slot, ang) => { const e = g.char?.hotbar[slot]; if (!e) return; stopAuto(); const lt = g.lockTarget; if (ang != null) { g.lockTarget = null; aimAngle(ang); setTimeout(() => { if (!g.lockTarget) g.lockTarget = lt; }, 160); } else aimAuto(); tapKey(inp.keys.hotbar[slot]); };
  const slotOf = b => state.page * PER_PAGE + b._i;
  for (let i = 0; i < PER_PAGE; i++) {
    let aiming = false, ang = 0, repT = 0;
    const b = mkBtn('skill' + i, { cls: 'skill', label: 'Skill ' + (i + 1),
      onDown: (e, bb) => { const s = slotOf(bb); aiming = false; if (!g.char?.hotbar[s]) { ui.show('skills'); return; } buzz(10); cast(s); },
      hold: (bb) => { const s = slotOf(bb); if (!g.char?.hotbar[s] || aiming) return; buzz(8); bb.classList.add('rep'); clearInterval(repT); repT = setInterval(() => { if (!aiming) cast(s); }, 300); },
      onMove: (e, bb, sx, sy) => { const dx = e.clientX - sx, dy = e.clientY - sy; if (Math.hypot(dx, dy) > 22 && g.char?.hotbar[slotOf(bb)]) { aiming = true; clearInterval(repT); bb.classList.remove('rep'); ang = Math.atan2(dy, dx); const p = g.player; const [px, py] = scr(p.x, p.y); aimLine.style.cssText = `display:block;left:${px}px;top:${py}px;transform:rotate(${ang}rad)`; } },
      onUp: (e, bb, dt, cancel) => { clearInterval(repT); bb.classList.remove('rep'); aimLine.style.display = 'none'; if (aiming && !cancel) { const dx = e.clientX - (bb.getBoundingClientRect().left + bb.offsetWidth / 2), dy = e.clientY - (bb.getBoundingClientRect().top + bb.offsetHeight / 2); if (Math.hypot(dx, dy) > 16) { buzz(14); cast(slotOf(bb), ang); } } aiming = false; } });
    b._i = i; b.ic.append(h('canvas', { width: 40, height: 40 }));
  }

  // ---- layout --------------------------------------------------------------------------------------------------------
  const probe = h('div', { style: { position: 'fixed', left: 0, top: 0, width: 0, height: 0, visibility: 'hidden', paddingTop: 'env(safe-area-inset-top)', paddingRight: 'env(safe-area-inset-right)', paddingBottom: 'env(safe-area-inset-bottom)', paddingLeft: 'env(safe-area-inset-left)' } }); root.append(probe);
  const insets = () => { const o = window.__tuiInset; if (o) return o; const cs = getComputedStyle(probe); return { t: parseFloat(cs.paddingTop) || 0, r: parseFloat(cs.paddingRight) || 0, b: parseFloat(cs.paddingBottom) || 0, l: parseFloat(cs.paddingLeft) || 0 }; };
  const place = (el, r) => { if (!r) return; el.style.left = r.x + 'px'; el.style.top = r.y + 'px'; el.style.width = r.w + 'px'; el.style.height = r.h + 'px'; };
  const doLayout = () => {
    const P = touchPrefs(g), ins = insets(), W = innerWidth, H = innerHeight; const portrait = W < 560 && H > W;
    L = layoutTouchHud({ w: W, h: H, left: P.hand === 'left', scale: P.scale, inset: ins }); // portrait phones use the real size; the utility row wraps above the ring when it does not fit
    JR = Math.round(58 * Math.max(0.8, Math.min(1.3, L.scale))); root.style.setProperty('--jr', JR + 'px');
    for (const k of ['atk', 'hp', 'mp', 'dodge', 'interact', 'page', 'lock', 'menu', 'chat', 'auto']) place(ctl[k], L[k]); L.skills.forEach((r, i) => place(ctl['skill' + i], r));
    place(zone, L.joyZone); const tr = { x: L.vitals.x, y: L.vitals.y + 86, w: 48, h: 48 }; place(ctl.transform, { x: L.mirrored ? W - ins.r - 8 - 48 : ins.l + 8, y: ins.t + 6 + 52 + (state.trkH || 0), w: 48, h: 48 });
    hint.style.left = L.joyRest.x + 'px'; hint.style.top = L.joyRest.y + 'px';
    const s = document.documentElement.style; s.setProperty('--m-ins-t', ins.t + 'px'); s.setProperty('--m-ins-r', ins.r + 'px'); s.setProperty('--m-ins-b', ins.b + 'px'); s.setProperty('--m-ins-l', ins.l + 'px');
    s.setProperty('--m-mini-w', L.mini.w + 'px'); s.setProperty('--m-mini-h', L.mini.h + 'px'); s.setProperty('--m-mini-top', L.mini.y + 'px'); s.setProperty('--m-mini-x', (L.mirrored ? L.mini.x : W - L.mini.x - L.mini.w) + 'px'); { const avail = L.mirrored ? W - (L.auto.x + L.auto.w) - ins.r - 14 : L.auto.x - ins.l - 14; s.setProperty('--m-s', String(Math.round(Math.max(0.6, Math.min(Math.max(0.85, Math.min(1.25, L.scale)), avail / 214)) * 100) / 100)); } // vitals never run under the top-row buttons
    s.setProperty('--m-op', String(P.opacity)); s.setProperty('--m-atk', L.atk.w + 'px'); s.setProperty('--m-btn', L.hp.w + 'px');
    document.documentElement.classList.toggle('tui-lh', P.hand === 'left'); document.documentElement.classList.toggle('tui-portrait', portrait);
    root.style.setProperty('--m-top', (ins.t + 8) + 'px');
  };

  // ---- per-tick refresh ---------------------------------------------------------------------------------------------
  const iconCache = new Map();
  const drawSkill = (b, e) => { const cvs = b.ic.querySelector('canvas'); const x = cvs.getContext('2d'); x.clearRect(0, 0, 40, 40); x.imageSmoothingEnabled = false; const ic = e ? g.hud.iconFor(e) : null; if (ic) x.drawImage(ic, 0, 0, 40, 40); };
  const refresh = () => {
    if (!g.char || !g.player) return; const c = g.char, p = g.player, D = getGameData(); const hb = c.hotbar || [];
    const pages = pageCount(hb); if (state.page >= pages) state.page = 0;
    const sig = pageSlots(state.page).map(i => { const e = hb[i]; return e ? e.t + (e.id || '') + (e.uid || '') : '-'; }).join('|') + '|' + state.page + '|' + pages;
    if (sig !== state.lastSig) { state.lastSig = sig; for (let i = 0; i < PER_PAGE; i++) { const b = ctl['skill' + i], e = hb[state.page * PER_PAGE + i]; b.classList.toggle('empty', !e); drawSkill(b, e); b.lbl?.remove(); } ctl.page.badge.textContent = (state.page + 1) + '/' + pages; ctl.page.classList.toggle('hid', pages < 2); }
    for (let i = 0; i < PER_PAGE; i++) { const b = ctl['skill' + i], s = state.page * PER_PAGE + i, e = hb[s]; let cd = 0, mx = 1, no = false, un = false, cnt = '';
      if (e?.t === 'skill') { const sk = g.getSkill(e.id); cd = g.cds[e.id] || 0; mx = g.cdMax[e.id] || 1; no = !!sk && p.mp < (sk.mp || 0); un = !!sk && g.skillLevel(e.id) < 1; }
      else if (e?.t === 'item') { const q = c.inv.slots.filter(x => x && (x.uid === e.uid || x.id === e.id)).reduce((a, x) => a + (x.qty || 1), 0); cnt = q; no = !q; }
      b.style.setProperty('--cd', cd > 0 ? Math.min(1, cd / mx).toFixed(3) : '0'); const tx = cd > 0 ? (cd < 10 ? cd.toFixed(1) : Math.ceil(cd)) : ''; if (b.cdt.textContent !== String(tx)) b.cdt.textContent = tx; b.classList.toggle('nomana', no); b.classList.toggle('unlearned', un); b.classList.toggle('cooling', cd > 0); if (b.badge.textContent !== String(cnt)) b.badge.textContent = cnt;
      b.querySelector('.m-key')?.remove(); }
    const pc = g.potCd?.potion > g.time ? Math.min(1, (g.potCd.potion - g.time) / 4) : 0;
    for (const [id, k] of [['hp', 'heal'], ['mp', 'mana']]) { const n = potCount(k), b = ctl[id]; b.badge.textContent = n; b.classList.toggle('nomana', !n); b.style.setProperty('--cd', pc.toFixed(3)); }
    ctl.dodge.style.setProperty('--cd', p.sta < 25 ? (1 - p.sta / 25).toFixed(3) : '0'); ctl.dodge.classList.toggle('nomana', p.sta < 25);
    // contextual: interact / pick up / transform
    const ni = g.nearInteract; let loot = false; for (const d of g.drops || []) if (Math.hypot(d.x - p.x, d.y - p.y) < 46) { loot = true; break; }
    const want = ni ? ni.type : loot ? 'loot' : ''; if (state.ctx !== want) { state.ctx = want; const b = ctl.interact; b.classList.toggle('show', !!want); b.ic.replaceChildren(ico(want === 'npc' ? 'person' : want === 'chest' ? 'chest' : want === 'loot' ? 'bag' : 'gate')); b.lbl?.remove(); const t = { npc: T('TALK', 'คุย'), chest: T('OPEN', 'เปิด'), loot: T('LOOT', 'เก็บ') }[want] || T('USE', 'ใช้'); if (want) { b.append(h('span', { class: 'm-lbl', text: t })); if (want === 'npc' && ni.npc) b.title = ui.name(ni.npc.def?.name || ni.npc.name); } }
    ctl.transform.classList.toggle('show', !!(g.sinGauge >= 100 || p.transformT > 0)); ctl.transform.classList.toggle('on', p.transformT > 0);
    ctl.lock.classList.toggle('active', !!(g.lockTarget && !g.lockTarget.dead)); ctl.auto.classList.toggle('active', !!g.af?.on);
    { const hd = g.hud, lb = hd.left.getBoundingClientRect(), tr = hd.tracker.getBoundingClientRect(); const ps = hd.root.querySelector('.hud-party'), ph = ps && ps.style.display !== 'none' ? Math.round(ps.getBoundingClientRect().height + 4) : 0; const top = Math.round(lb.bottom + 6 + ph), bot = tr.height ? tr.bottom : lb.bottom + ph; document.documentElement.style.setProperty('--m-trk-top', top + 'px'); const W = innerWidth, x = L.mirrored ? W - insets().r - 8 - 48 : insets().l + 8; place(ctl.transform, { x, y: Math.round(bot + 6), w: 48, h: 48 }); }
  };

  // ---- sync (visibility + activation) -------------------------------------------------------------------------------
  const sync = () => {
    const on = isTouchUI(g); if (on !== state.on) { state.on = on; document.documentElement.classList.toggle('tui', on); if (on) { doLayout(); try { g.resize?.(); g.applySettings?.(); } catch (e) { } } else { state.vec = null; } }
    const show = on && g.state === 'play' && !g.paused && !ui.blocking && !g.hud?.con?.style.display.includes('block') && !g.player?.dead; if (root.style.display !== (show ? '' : 'none')) { root.style.display = show ? '' : 'none'; if (!show) { state.vec = null; inp.mouse.left = false; atkOn = false; joy.id = null; ring.classList.remove('on'); } }
    root.style.setProperty('--m-op', String(touchPrefs(g).opacity)); const sig = JSON.stringify([touchPrefs(g).hand, touchPrefs(g).scale, innerWidth, innerHeight]); if (sig !== state.lsig) { state.lsig = sig; doLayout(); }
    if (show) refresh();
  };
  setInterval(sync, 100); addEventListener('resize', () => { doLayout(); }); addEventListener('orientationchange', () => setTimeout(doLayout, 300));
  document.addEventListener('visibilitychange', () => { if (document.hidden) { state.vec = null; inp.mouse.left = false; } });
  installQuickMenu(g, ui, T); installSheets(g, ui, T, () => state.on); installKeyboard(g, ui, () => state.on); installHudBits(g, ui, T, () => state.on, state, doLayout);
  g.touch = { root, doLayout, state, buzz, setDir: () => { }, get layout() { return L; }, isOn: () => state.on };
  return g.touch;
}

// ---------------------------------------------------------------------------------------------------------------------
// Hamburger quick menu: big icon tiles in a grid (registered as a normal window so pause / back button / blocking work)
// ---------------------------------------------------------------------------------------------------------------------
function installQuickMenu(g, ui, T) {
  ui.register('qmenu', { title: 'win.menu', w: 760, pause: true, build(body) {
    const grid = h('div', { class: 'qm-grid' }); const go = id => { ui.close('qmenu'); if (id === 'crafting' && !g.safe) { ui.toast(ui.t('ui.craftTown'), 'bad'); return; } if (id === 'settings') ui.show('settings'); else ui.show(id); };
    for (const t of MENU_TILES) { if (!ui.windows[t.id]) continue; grid.append(h('button', { class: 'qm-tile', 'data-win': t.id, onclick: () => go(t.id) }, h('i', { class: 'gi gi-' + t.icon }), h('span', { text: TH(g) ? t.th : t.en }))); }
    body.append(grid); const f = () => { const m = menuGrid(innerWidth, innerHeight, grid.children.length); grid.style.setProperty('--qm-cols', m.cols); grid.style.setProperty('--qm-th', m.th + 'px'); }; f(); return f;
  } });
}
const TH = g => g.lang === 'th';

// ---------------------------------------------------------------------------------------------------------------------
// Bottom-sheet tooltips (long-press) and action sheets (context menus), no hover dependence
// ---------------------------------------------------------------------------------------------------------------------
function installSheets(g, ui, T, isOn) {
  const showTip0 = ui.showTip.bind(ui), moveTip0 = ui.moveTip.bind(ui); let allow = false;
  ui.showTip = function (html, e, owner, kbd) { if (isOn() && !allow) return; return showTip0(html, e, owner, kbd); };
  ui.moveTip = function (e) { if (isOn()) return; return moveTip0(e); };
  let timer = 0, sx = 0, sy = 0, tgt = null;
  const fire = () => { let el = tgt; allow = true; try { for (let i = 0; el && i < 6 && el !== document.body; i++, el = el.parentElement) { el.dispatchEvent(new MouseEvent('mouseenter', { clientX: sx, clientY: sy })); if (ui.tip.style.display !== 'none') { document.documentElement.classList.add('tip-sheet'); break; } } } finally { allow = false; } };
  addEventListener('pointerdown', e => { if (!isOn() || e.pointerType === 'mouse') return; tgt = e.target; sx = e.clientX; sy = e.clientY; clearTimeout(timer); timer = setTimeout(fire, 380); }, true);
  addEventListener('pointermove', e => { if (timer && Math.hypot(e.clientX - sx, e.clientY - sy) > 10) { clearTimeout(timer); timer = 0; } }, { capture: true, passive: true });
  addEventListener('pointerup', () => { clearTimeout(timer); timer = 0; }, true); addEventListener('pointercancel', () => { clearTimeout(timer); timer = 0; }, true);
  // the sheet stays until the next tap anywhere (core.js already hides it on pointerdown); long-press also closes any context sheet
  // context menus -> bottom action sheet with big buttons
  const ctx0 = ui.ctxMenu; const wrapCtx = () => { if (!ui.ctxMenu || ui.ctxMenu._m) return; const o = ui.ctxMenu; ui.ctxMenu = function (e, items) { if (!isOn()) return o.call(ui, e, items); ui.hideTip(); document.querySelectorAll('.ds-ctx').forEach(n => n.remove()); const back = h('div', { class: 'ds-ctx m-sheet-back', onclick: ev => { if (ev.target === back) back.remove(); } }); const sh = h('div', { class: 'm-sheet', role: 'menu' }); items.forEach(it => sh.append(h('button', { class: 'ds-btn m-act' + (it.danger ? ' danger' : ''), disabled: !!it.disabled, text: it.text, onclick: () => { back.remove(); it.fn?.(); } }))); sh.append(h('button', { class: 'ds-btn m-act cancel', text: T('Cancel', 'ยกเลิก'), onclick: () => back.remove() })); back.append(sh); document.body.append(back); }; ui.ctxMenu._m = 1; };
  wrapCtx(); setTimeout(wrapCtx, 500); setTimeout(wrapCtx, 2000);
  addEventListener('contextmenu', () => { clearTimeout(timer); timer = 0; if (isOn()) ui.hideTip(); }, true);
}

// ---------------------------------------------------------------------------------------------------------------------
// On-screen keyboard: the chat console and text inputs ride above the keyboard (visualViewport), no layout jump
// ---------------------------------------------------------------------------------------------------------------------
function installKeyboard(g, ui, isOn) {
  const vv = window.visualViewport; const root = document.documentElement;
  const upd = () => { if (!isOn()) { root.style.setProperty('--kb', '0px'); return; } const kb = vv ? keyboardInset(innerHeight, vv.height, vv.offsetTop) : 0; root.style.setProperty('--kb', (kb > 60 ? kb : 0) + 'px'); root.classList.toggle('kb-open', kb > 60);
    const a = document.activeElement; if (kb > 60 && a && /INPUT|TEXTAREA/.test(a.tagName)) setTimeout(() => a.scrollIntoView?.({ block: 'center', inline: 'nearest' }), 50); };
  if (vv) { vv.addEventListener('resize', upd); vv.addEventListener('scroll', upd); } addEventListener('resize', upd);
  document.addEventListener('focusin', e => { if (isOn() && /INPUT|TEXTAREA/.test(e.target.tagName)) { root.classList.add('typing'); setTimeout(upd, 250); } }); document.addEventListener('focusout', () => { root.classList.remove('typing'); setTimeout(upd, 100); });
  // send button for the chat console (soft keyboards differ in what Enter does)
  const send = h('button', { class: 'ds-btn m-send', 'aria-label': 'Send', onclick: () => { const c = g.hud.con; c.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); } }, h('i', { class: 'gi gi-right' }));
  const close = h('button', { class: 'ds-btn m-send x', 'aria-label': 'Close chat', onclick: () => g.hud.closeConsole() }, h('i', { class: 'gi gi-cross' }));
  const mount = () => { if (g.hud && !send.isConnected) g.hud.root.append(close, send); }; setInterval(() => { mount(); const open = g.hud?.con?.style.display === 'block'; send.classList.toggle('show', open && isOn()); close.classList.toggle('show', open && isOn()); }, 150);
}

// ---------------------------------------------------------------------------------------------------------------------
// HUD pieces that need a little JS: minimap tap -> world map, collapsible quest tracker, SIN gauge tap -> transform
// ---------------------------------------------------------------------------------------------------------------------
function installHudBits(g, ui, T, isOn, state, relayout) {
  const wire = () => { const hud = g.hud; if (!hud || hud._tui) return; hud._tui = 1;
    hud.mini.addEventListener('click', e => { if (!isOn()) return; e.stopImmediatePropagation(); e.preventDefault(); ui.show('map'); }, true);
    hud.tracker.addEventListener('click', () => { if (!isOn()) return; hud.tracker.classList.toggle('collapsed'); state.trkCollapsed = hud.tracker.classList.contains('collapsed'); });
    hud.sin.root.addEventListener('click', () => { if (isOn() && g.sinGauge >= 100) g.input.pressed.add(Array.isArray(g.input.keys.swap) ? g.input.keys.swap[0] : g.input.keys.swap); });
  };
  const iv = setInterval(() => { if (g.hud) { wire(); clearInterval(iv); } }, 200);
}
