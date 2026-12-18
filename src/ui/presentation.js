// WP6a presentation layer installed from main.js: colour-blind filter, graphics options (fps cap, pixel scale, lighting), game speed,
// custom HUD layout (drag / scale / hide), combat log + log panel, loot-filter rules, polished lock-on reticle, hotbar & preset editor,
// drag sources in the skills / inventory windows. Pure logic lives in prefs.js and msglog.js (unit-tested).
import { h, RCOL } from './core.js';
import { getGameData } from '../systems/data.js';
import { MsgLog, ELEM_COL } from './msglog.js';
import * as P from './prefs.js';
import { skipFrame, pixelScaleFor } from './prefs.js';
import { installSettingsUI } from './settings_ui.js';

const NS = 'http://www.w3.org/2000/svg';

export function installPresentation(g, ui) {
  P.ensureDefaults(g.settings); const D = () => getGameData(); const T = (en, th) => g.lang === 'th' ? th : en;
  const nm = o => o ? (o[g.lang] || o.en || '') : '';
  const save = () => g.saves?.saveSettings?.(g.settings);
  g.msgLog = new MsgLog(300); const L = g.msgLog;
  g.pres = { applyCB: null, applyHud: null };

  // ---- colour-blind filter (SVG feColorMatrix referenced by a CSS filter on the #app container) ----
  const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('class', 'cb-svg'); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('focusable', 'false');
  const flt = document.createElementNS(NS, 'filter'); flt.setAttribute('id', 'ds-cb'); flt.setAttribute('color-interpolation-filters', 'sRGB');
  const fm = document.createElementNS(NS, 'feColorMatrix'); fm.setAttribute('type', 'matrix'); fm.setAttribute('values', P.cbMatrixValues('off')); flt.append(fm); svg.append(flt); document.body.append(svg);
  const appEl = ui.root;
  const applyCB = () => { const m = g.settings.colorblind || 'off', sim = !!g.settings.colorblindSim; if (!P.CB_MODES.includes(m) || m === 'off') { appEl.style.filter = ''; appEl.removeAttribute('data-cb'); return; } fm.setAttribute('values', P.cbMatrixValues(m, sim)); appEl.style.filter = 'url(#ds-cb)'; appEl.setAttribute('data-cb', m + (sim ? '-sim' : '')); };
  g.pres.applyCB = applyCB;

  // ---- graphics: pixel scale, fps cap, lighting toggle, game speed ----
  const resize = () => { const dpr = window.devicePixelRatio || 1; const sp = pixelScaleFor(innerWidth, dpr, +g.settings.pixelScale || 0); const s = sp / dpr; const w = Math.ceil(innerWidth / s), hh = Math.ceil(innerHeight / s); g.resizeView(w, hh, s); if (g.map) g.clampCam(); };
  Object.defineProperty(g, 'resize', { get: () => resize, set: () => { }, configurable: true }); // main.js assigns g.resize after install; ours (pixel-scale aware) wins
  const render0 = g.render.bind(g); let lastRender = 0; g.renderCount = 0; g.renderSkipped = 0;
  g.render = () => { const now = performance.now(); if (skipFrame(now, lastRender, +g.settings.fpsCap || 0)) { g.renderSkipped++; return; } lastRender = now; g.renderCount++; return render0(); };
  const light0 = g.drawLighting.bind(g);
  g.drawLighting = (ctx, cx, cy) => { if (g.settings.lighting !== false) return light0(ctx, cx, cy); const a = g.ambient; g.ambient = 0; try { return light0(ctx, cx, cy); } finally { g.ambient = a; } };
  const frame0 = g.frame.bind(g);
  g.frame = dt => { if (!(g.slowT > 0)) g.timeScale = Math.max(0.25, Math.min(2, +g.settings.gameSpeed || 1)); return frame0(dt); };

  // ---- custom HUD layout ----
  const hudEls = () => ({ left: g.hud.left, hotbar: g.hud.hotbar, potions: g.hud.potions, right: g.hud.right, menu: g.hud.menu, log: g.hud.log });
  const zoom = () => +g.settings.uiScale || 1;
  const applyHud = () => {
    const hud = P.normalizeHud(g.settings.hud); const els = hudEls();
    for (const id of P.HUD_ELEMENTS) { const el = els[id]; if (!el) continue; const o = hud[id] || {}; el.dataset.hud = id; el.style.translate = o.x || o.y ? `${o.x || 0}px ${o.y || 0}px` : ''; el.style.scale = o.s ? String(o.s) : ''; el.style.transformOrigin = P.HUD_ORIGIN[id]; el.classList.toggle('hud-hidden', !!o.hide); }
  };
  g.pres.applyHud = applyHud;
  let editing = false, sel = 'hotbar';
  const hudSet = (id, patch) => { const cur = P.normalizeHud(g.settings.hud); cur[id] = { ...(cur[id] || {}), ...patch }; g.settings.hud = P.normalizeHud(cur); applyHud(); };
  const clampEl = id => { const el = hudEls()[id]; if (!el) return; const r = el.getBoundingClientRect(); if (!r.width) return; const c = P.clampRect({ l: r.left, t: r.top, r: r.right, b: r.bottom }, innerWidth, innerHeight); if (c.dx || c.dy) { const o = (g.settings.hud || {})[id] || {}; hudSet(id, { x: (o.x || 0) + c.dx / zoom(), y: (o.y || 0) + c.dy / zoom() }); } };
  const markSel = () => { for (const [id, el] of Object.entries(hudEls())) el.classList.toggle('sel', editing && id === sel); };
  const setEditing = on => { editing = on; g.hud.root.classList.toggle('hud-edit', on); for (const el of Object.values(hudEls())) { if (on) el.setAttribute('tabindex', '0'); else el.removeAttribute('tabindex'); } markSel(); };
  const wireDrag = () => {
    for (const [id, el] of Object.entries(hudEls())) {
      el.addEventListener('pointerdown', e => { if (!editing || e.button !== 0) return; e.preventDefault(); sel = id; markSel(); ui.refresh('hudedit'); const o = (g.settings.hud || {})[id] || {}; el._drag = { x: e.clientX, y: e.clientY, ox: o.x || 0, oy: o.y || 0 }; el.setPointerCapture?.(e.pointerId); });
      el.addEventListener('pointermove', e => { const st = el._drag; if (!st) return; const z = zoom(); hudSet(id, { x: st.ox + (e.clientX - st.x) / z, y: st.oy + (e.clientY - st.y) / z }); });
      const end = () => { if (!el._drag) return; el._drag = null; clampEl(id); save(); };
      el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
      el.addEventListener('keydown', e => { if (!editing) return; const step = e.shiftKey ? 10 : 1; const o = (g.settings.hud || {})[id] || {}; let p = null; if (e.key === 'ArrowLeft') p = { x: (o.x || 0) - step }; else if (e.key === 'ArrowRight') p = { x: (o.x || 0) + step }; else if (e.key === 'ArrowUp') p = { y: (o.y || 0) - step }; else if (e.key === 'ArrowDown') p = { y: (o.y || 0) + step }; if (p) { e.preventDefault(); e.stopPropagation(); hudSet(id, p); save(); } });
      el.addEventListener('focus', () => { if (editing && sel !== id) { sel = id; markSel(); ui.refresh('hudedit'); } });
    }
  };
  addEventListener('resize', () => { for (const id of P.HUD_ELEMENTS) clampEl(id); });
  ui.register('hudedit', { title: 'p6.hudEdit', w: 400, pause: true, onClose() { setEditing(false); save(); }, build(body) {
    setEditing(true);
    const render = () => {
      body.innerHTML = ''; body.append(h('p', { class: 'hud-edit-note', text: ui.t('p6.hudEditHelp') })); const hud = P.normalizeHud(g.settings.hud);
      for (const id of P.HUD_ELEMENTS) { const o = hud[id] || {};
        body.append(h('div', { class: 'he-row', style: sel === id ? { background: '#2b2b2b' } : {} },
          h('button', { class: 'ds-btn sm' + (sel === id ? ' on' : ''), text: ui.t('p6.hud.' + id), onclick: () => { sel = id; markSel(); render(); } }),
          h('input', { type: 'range', min: P.HUD_SCALE_MIN, max: P.HUD_SCALE_MAX, step: 0.05, value: o.s || 1, 'aria-label': ui.t('p6.hudScale') + ' ' + ui.t('p6.hud.' + id), oninput: e => { hudSet(id, { s: +e.target.value }); clampEl(id); }, onchange: () => save() }),
          h('label', { class: 'ds-row' }, h('input', { type: 'checkbox', checked: !!o.hide, onchange: e => { hudSet(id, { hide: e.target.checked }); save(); } }), h('small', { text: ui.t('p6.hudHide') })),
          h('button', { class: 'ds-btn sm', text: '↺', title: ui.t('p6.hudResetOne'), 'aria-label': ui.t('p6.hudResetOne'), onclick: () => { const c = P.normalizeHud(g.settings.hud); delete c[id]; g.settings.hud = c; applyHud(); save(); render(); } })));
      }
      body.append(h('div', { class: 'ds-row' }, h('button', { class: 'ds-btn', text: ui.t('p6.hudResetAll'), onclick: () => { g.settings.hud = {}; applyHud(); save(); render(); } }), h('button', { class: 'ds-btn gold', text: ui.t('p6.done'), onclick: () => ui.close('hudedit') })));
    };
    render(); return render;
  } });

  // ---- message / combat log collector ----
  let lp = 0; const monName = id => nm(D().MONSTER_BY_ID?.[id]?.name) || id;
  const collect = () => {
    const lg = g.log; if (!Array.isArray(lg)) return; if (lp > lg.length) lp = 0;
    for (; lp < lg.length; lp++) { const e = lg[lp]; if (!e) continue;
      if (e.k === 'hit') L.push('dealt', `${T('You hit', 'คุณตี')} ${monName(e.m)}: ${Math.round(e.amt)}${e.crit ? ' ' + T('CRIT', 'คริ') + '!' : ''}${e.el && e.el !== 'physical' ? ' ' + e.el : ''}`, ELEM_COL[e.el] || '#e9dfcf', e.t, e.amt, !!e.crit);
      else if (e.k === 'hurt') L.push('taken', `${T('You take', 'คุณโดน')} ${Math.round(e.amt)}`, '#ff8a8a', e.t, e.amt); }
    if (lg.length > 1500) { lg.splice(0, lg.length - 400); lp = lg.length; } // g.log is only a rolling window for the admin tool; keep it bounded
  };
  const hud0 = g.hud.update.bind(g.hud); g.hud.update = () => { try { collect(); } catch (e) { } return hud0(); };
  g.on('kill', e => L.push('kill', `${T('Defeated', 'ปราบ')} ${nm(e.def?.name) || e.id}${e.boss ? ' ★' : ''}`, e.boss ? '#ffd84a' : '#cfd8ff', g.time));
  g.on('pickup', e => { const r = e.inst?.rarity || 0; L.push('loot', `+ ${nm(e.base?.name) || e.inst?.id}${e.inst?.qty > 1 ? ' x' + e.inst.qty : ''}`, RCOL[r], g.time); });
  g.on('levelup', l => L.push('sys', `${T('Level up!', 'เลเวลอัป!')} Lv ${l}`, '#ffe8a0', g.time));
  const toast0 = ui.toast.bind(ui); ui.toast = (m, k) => { L.push('sys', String(m), k === 'bad' ? '#ff8a8a' : '#e9dfcf', g.time); return toast0(m, k); };
  const ann0 = g.announce.bind(g); g.announce = (text, color, sub) => { L.push('sys', String(text) + (sub ? ' · ' + sub : ''), color || '#ffe8a0', g.time); return ann0(text, color, sub); };
  const fmtT = t => { const s = Math.floor(t); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
  ui.register('combatlog', { title: 'win.combatlog', w: 560, onClose() { clearInterval(ui.windows.combatlog._iv); }, build(body) {
    let kind = 'all'; const list = h('div', { class: 'cl-list', tabindex: 0 }), stats = h('div', { class: 'cl-stats' }), tabs = h('div', { class: 'ds-tabs' });
    const render = () => {
      tabs.innerHTML = ''; for (const k of ['all', 'dealt', 'taken', 'loot', 'kill', 'sys']) tabs.append(h('button', { class: 'ds-tab' + (kind === k ? ' on' : ''), text: ui.t('p6.log.' + k), onclick: () => { kind = k; render(); } }));
      stats.innerHTML = ''; const now = g.time; for (const [lb, v] of [['p6.log.dps', L.dps(now).toFixed(1)], ['p6.log.dtps', L.dtps(now).toFixed(1)], ['p6.log.best', Math.round(L.best)], ['p6.log.totalDealt', Math.round(L.totalDealt)], ['p6.log.totalTaken', Math.round(L.totalTaken)]]) stats.append(h('span', { class: 'ds-meter' }, ui.t(lb) + ': ', h('b', { text: String(v) })));
      const atEnd = list.scrollTop + list.clientHeight >= list.scrollHeight - 8; list.innerHTML = ''; const items = L.recent(150, kind); if (!items.length) list.append(h('div', { class: 'dim', text: ui.t('p6.log.empty') })); for (const e of items) list.append(h('div', { class: 'lg', style: { color: e.color, whiteSpace: 'normal' }, text: `[${fmtT(e.t)}] ${e.text}` })); if (atEnd) list.scrollTop = list.scrollHeight;
    };
    body.append(tabs, stats, list, h('div', { class: 'ds-row' }, h('button', { class: 'ds-btn sm', text: ui.t('p6.log.clear'), onclick: () => { L.clear(); render(); g.hud.cache.log = null; } }), h('small', { class: 'dim', text: ui.t('p6.log.note') })));
    render(); list.scrollTop = list.scrollHeight; ui.windows.combatlog._iv = setInterval(() => { if (ui.isOpen('combatlog')) render(); }, 500); return render;
  } });
  addEventListener('keydown', e => { if (g.state !== 'play' || e.repeat) return; const t = e.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA')) return; if (e.code === g.input.keys.combatlog && !ui.modalHost.children.length) { e.preventDefault(); ui.toggle('combatlog'); } });

  // ---- loot filter rules: label visibility + highlight (wraps the renderer's drawDrop) ----
  g.lootRev = 0; const drop0 = g.drawDrop.bind(g);
  g.drawDrop = (ctx, d, cx, cy) => {
    const S2 = g.settings; const key = g.lootRev + '|' + S2.lootFilter; if (!d._lv || d._lv.k !== key) d._lv = { k: key, v: P.lootVerdict(S2.lootRules, d.inst, d.base, S2.lootFilter) }; const v = d._lv.v; const lf = S2.lootFilter;
    const dim = !v.show && S2.lootHideDim !== false; const ga = ctx.globalAlpha; if (dim) ctx.globalAlpha = ga * 0.45;
    S2.lootFilter = v.show ? 0 : 99; try { drop0(ctx, d, cx, cy); } finally { S2.lootFilter = lf; ctx.globalAlpha = ga; }
    if (v.highlight) { const x = Math.round(d.x - cx), y = Math.round(d.y - cy + (d.z || 0)); const pu = 0.5 + 0.5 * Math.sin(g.time * 6); ctx.save(); ctx.strokeStyle = '#5ff'; ctx.globalAlpha = 0.5 + 0.5 * pu; ctx.lineWidth = 1; ctx.strokeRect(x - 10.5, y - 17.5, 21, 21); ctx.fillStyle = '#5ff'; ctx.fillRect(x - 1, y - 24 - (pu * 2 | 0), 3, 3); ctx.restore(); }
  };

  // ---- lock-on reticle (replaces the plain ring drawn by sinplus.drawLock) ----
  const drawReticle = (ctx, cx, cy) => {
    const t = g.lockTarget; if (!t || t.dead || !g.cam || !g.player) return; const tm = g.time; const weak = t.weakT > 0; const col = weak ? '#ff4a4a' : t.boss ? '#ff7aff' : '#ffe45a';
    const x = Math.round(t.x - cx), y = Math.round(t.y - (t.h || 12) * 0.5 - cy), R = Math.round((t.r || 8) + 7), px = Math.round(g.player.x - cx), py = Math.round(g.player.y - cy - 8);
    ctx.save(); ctx.lineWidth = 1; ctx.strokeStyle = col; ctx.fillStyle = col;
    if (Math.hypot(x - px, y - py) > 34) { ctx.globalAlpha = 0.28; ctx.setLineDash([2, 4]); ctx.lineDashOffset = -tm * 14; ctx.beginPath(); const a = Math.atan2(y - py, x - px); ctx.moveTo(px + Math.cos(a) * 14 + 0.5, py + Math.sin(a) * 14 + 0.5); ctx.lineTo(x - Math.cos(a) * R + 0.5, y - Math.sin(a) * R + 0.5); ctx.stroke(); ctx.setLineDash([]); }
    ctx.globalAlpha = 0.95; const k = R + Math.round(Math.sin(tm * 5) * 1.5 + 1.5);
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { ctx.beginPath(); ctx.moveTo(x + sx * k + 0.5, y + sy * (k - 5) + 0.5); ctx.lineTo(x + sx * k + 0.5, y + sy * k + 0.5); ctx.lineTo(x + sx * (k - 5) + 0.5, y + sy * k + 0.5); ctx.stroke(); }
    ctx.globalAlpha = 0.5; ctx.setLineDash([3, 5]); ctx.lineDashOffset = -tm * 10; ctx.beginPath(); ctx.arc(x + 0.5, y + 0.5, R - 3, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    ctx.globalAlpha = 1; const gw = t.weakG || 0; if (gw > 0 && !weak) { ctx.strokeStyle = '#ffa040'; ctx.beginPath(); ctx.arc(x + 0.5, y + 0.5, R - 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, gw / 100)); ctx.stroke(); }
    if (weak) { ctx.fillStyle = '#ff4a4a'; ctx.fillRect(x - 2, y - k - 8, 5, 5); ctx.fillStyle = '#fff'; ctx.fillRect(x, y - k - 6, 1, 1); }
    const bw = 24, by = y + k + 3; ctx.fillStyle = 'rgba(0,0,0,.7)'; ctx.fillRect(x - bw / 2 - 1, by - 1, bw + 2, 4); ctx.fillStyle = t.hp / t.maxHp < 0.3 ? '#ff5a4a' : '#e0c84a'; ctx.fillRect(x - bw / 2, by, Math.max(0, Math.round(bw * t.hp / t.maxHp)), 2);
    ctx.font = '6px sans-serif'; ctx.textAlign = 'center'; const label = (nm(t.def?.name) || '').slice(0, 18) + (weak ? ' ' + T('WEAK', 'จุดอ่อน') : ''); ctx.fillStyle = 'rgba(0,0,0,.85)'; ctx.fillText(label, x + 1, by + 10); ctx.fillStyle = col; ctx.fillText(label, x, by + 9);
    ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.fillText('[' + (g.settings.targetPriority || 'nearest') + ']', x, by + 16); ctx.textAlign = 'left'; ctx.restore();
  };
  const res0 = g.drawResonance.bind(g);
  g.drawResonance = (ctx, cx, cy) => { if (g.settings.reticle === false) return res0(ctx, cx, cy); const lt = g.lockTarget; g.lockTarget = null; try { res0(ctx, cx, cy); } finally { g.lockTarget = lt; } drawReticle(ctx, cx, cy); };

  // ---- hotbar & presets window ----
  const PKINDS = ['farming', 'boss', 'pvp'];
  const dragData = (e, pl) => { ui.hideTip(); const s = JSON.stringify(pl); e.dataTransfer.setData('application/x-ds-hotbar', s); e.dataTransfer.setData('text/plain', s); e.dataTransfer.effectAllowed = 'move'; };
  const readDrag = e => { try { return JSON.parse(e.dataTransfer.getData('application/x-ds-hotbar') || e.dataTransfer.getData('text/plain')); } catch { return null; } };
  const iconCv = (e, size = 32) => { const ic = g.hud.iconFor(e); const cv = h('canvas', { width: 32, height: 32 }); if (ic) cv.getContext('2d').drawImage(ic, 0, 0, 32, 32); cv.style.width = cv.style.height = size + 'px'; return cv; };
  ui.register('presets', { title: 'win.presets', w: 700, build(body) {
    let armed = null; const c = () => g.char;
    const render = () => {
      body.innerHTML = ''; const f = c().flags || (c().flags = {}); const pr = f.presets || {}; const sug = g.suggestPreset?.();
      body.append(h('h4', { text: ui.t('p6.loadouts') }), h('div', { class: 'ds-row wrap' }, ...[0, 1, 2].map(i => h('button', { class: 'ds-btn sm' + (c().activeLoadout === i ? ' on' : ''), text: ui.t('ui.loadout') + ' ' + (i + 1), onclick: () => { g.switchLoadout(i, true); g.hud.cache = {}; render(); } })), h('button', { class: 'ds-btn sm', text: ui.t('ui.saveLoadout'), onclick: () => { c().loadouts[c().activeLoadout] = c().hotbar.map(x => x && { ...x }); ui.toast(ui.t('ui.saved')); } }), h('small', { class: 'dim', text: `[${P.keyLabel(g.input.keys.loadout)}] ${ui.t('p6.quickSwap')}` })));
      const grid = h('div', { class: 'pre-grid' });
      for (const k of PKINDS) { const p = pr[k]; const card = h('div', { class: 'pre-card' + (f.presetActive === k ? ' act' : '') + (sug === k ? ' sug' : ''), 'data-kind': k });
        const bar = h('div', { class: 'pre-bar' }); for (let i = 0; i < 10; i++) { const e = p?.hotbar?.[i]; bar.append(e ? iconCv(e, 24) : h('span', { class: 'em' })); }
        card.append(h('b', { text: ui.t('p6.pk.' + k) }), h('div', { class: 'hint', text: [p ? ui.t('p6.preSaved') : ui.t('p6.preEmpty'), f.presetActive === k ? ui.t('p6.preActive') : '', sug === k ? ui.t('p6.preSuggested') : ''].filter(Boolean).join(' · ') }), bar,
          h('div', { class: 'ds-row wrap' }, h('button', { class: 'ds-btn sm', 'data-act': 'save', text: ui.t('p6.preSave'), onclick: () => { if (g.savePreset(k)) ui.toast(ui.t('p6.preSavedToast') + ': ' + ui.t('p6.pk.' + k)); render(); } }), h('button', { class: 'ds-btn sm', 'data-act': 'apply', text: ui.t('p6.preApply'), disabled: !p, onclick: () => { g.applyPreset(k); g.hud.cache = {}; render(); } }), h('button', { class: 'ds-btn sm danger', text: ui.t('p6.preClear'), disabled: !p, onclick: () => { delete f.presets[k]; if (f.presetActive === k) f.presetActive = null; render(); } })));
        grid.append(card); }
      body.append(h('h4', { text: ui.t('p6.presets') }), h('p', { class: 'hint', text: `${ui.t('p6.presetHint')} [${P.keyLabel(g.input.keys.preset)}]` + (sug ? ' · ' + ui.t('p6.preSuggested') + ': ' + ui.t('p6.pk.' + sug) : '') }), grid);
      const hb = h('div', { class: 'pe-hb' }); c().hotbar.forEach((e, i) => { const b = h('button', { class: 'ds-slot hb' + (e ? '' : ' empty'), 'data-i': i, draggable: e ? 'true' : 'false', title: e ? ui.t('p6.slotClear') : ui.t('p6.slotEmpty'), 'aria-label': 'Slot ' + (i + 1) }, e ? iconCv(e, 32) : null, h('span', { class: 'key', text: P.keyLabel(g.input.keys.hotbar[i]) }));
        b.addEventListener('click', () => { if (armed) { g.hud.dropOn(i, armed); armed = null; } else if (e) g.hud.setHotbar(P.hotbarClear(c().hotbar, i)); });
        b.addEventListener('dragstart', ev => dragData(ev, { src: 'hotbar', i })); b.addEventListener('dragover', ev => { ev.preventDefault(); b.classList.add('dropt'); }); b.addEventListener('dragleave', () => b.classList.remove('dropt'));
        b.addEventListener('drop', ev => { ev.preventDefault(); b.classList.remove('dropt'); const pl = readDrag(ev); if (pl) g.hud.dropOn(i, pl); }); hb.append(b); });
      const trash = h('button', { class: 'ds-btn sm', text: ':trash:', title: ui.t('p6.trash'), 'aria-label': ui.t('p6.trash') }); trash.addEventListener('dragover', ev => { ev.preventDefault(); trash.classList.add('dropt'); }); trash.addEventListener('dragleave', () => trash.classList.remove('dropt'));
      trash.addEventListener('drop', ev => { ev.preventDefault(); const pl = readDrag(ev); if (pl && pl.src === 'hotbar') g.hud.setHotbar(P.hotbarClear(c().hotbar, pl.i)); });
      body.append(h('h4', { text: ui.t('p6.hotbarEdit') }), h('p', { class: 'hint', text: ui.t('p6.dragHelp') }), h('div', { class: 'ds-row' }, hb, trash));
      const src = (e, label, tip) => { const on = armed && armed.id === e.id && armed.uid === e.uid; const b = h('button', { class: 'ds-slot hb' + (on ? ' sel' : ''), draggable: 'true', title: label, 'aria-label': label, 'data-src': e.src, 'data-id': e.id }, iconCv(e.src === 'skill' ? { t: 'skill', id: e.id } : { t: 'item', id: e.id, uid: e.uid }, 32)); b.addEventListener('dragstart', ev => dragData(ev, e)); b.addEventListener('click', () => { armed = on ? null : e; render(); }); if (tip) ui.tipOn(b, tip); return b; };
      const skills = Object.keys({ ...c().skills, ...c().sinSkills }).map(id => g.getSkill(id)).filter(sk => sk && sk.type !== 'passive' && sk.kind !== 'passive' && g.skillLevel(sk.id) > 0);
      const sl = h('div', { class: 'pe-list' }, ...skills.map(sk => src({ src: 'skill', id: sk.id }, nm(sk.name), () => ui.skillTip?.(sk))));
      const seen = new Set(); const items = []; for (const inst of c().inv.slots) { if (!inst || seen.has(inst.id)) continue; const b = D().ITEM_BY_ID[inst.id]; if (b?.use) { seen.add(inst.id); items.push({ id: inst.id, uid: inst.uid, inst, b }); } }
      const il = h('div', { class: 'pe-list' }, ...items.map(it => src({ src: 'item', id: it.id, uid: it.uid }, nm(it.b.name), () => ui.itemTip?.(it.inst))));
      body.append(h('b', { text: ui.t('p6.srcSkills') }), sl.children.length ? sl : h('p', { class: 'hint', text: ui.t('p6.noSkills') }), h('b', { text: ui.t('p6.srcItems') }), il.children.length ? il : h('p', { class: 'hint', text: ui.t('p6.noItems') }));
      if (armed) body.append(h('p', { class: 'hint', text: ui.t('p6.armed') }));
    };
    render(); return render;
  } });

  // ---- drag sources inside the skills / inventory windows (annotated after every re-render) ----
  const watch = (id, fn) => { const d = ui.windows[id]; if (!d || d._p6) return; d._p6 = true; const b0 = d.build; d.build = function (body, u, a) { const r = b0.call(this, body, u, a); const run = () => { try { fn(body); } catch (e) { } }; new MutationObserver(run).observe(body, { childList: true, subtree: true }); run(); return r; }; };
  const dragAttach = (el, pl) => { el.setAttribute('draggable', 'true'); el.dataset.dragSrc = pl.src; el.addEventListener('dragstart', ev => dragData(ev, pl)); };
  watch('skills', body => { const byName = {}; for (const id in { ...g.char.skills, ...g.char.sinSkills }) { const sk = g.getSkill(id); if (sk && g.skillLevel(id) > 0 && sk.type !== 'passive' && sk.kind !== 'passive') byName[nm(sk.name)] = id; } body.querySelectorAll('.sk-cell:not([data-drag-src])').forEach(cell => { const id = byName[cell.querySelector('b')?.textContent]; if (id) { dragAttach(cell, { src: 'skill', id }); cell.title = ui.t('p6.dragTip'); } }); });
  watch('inventory', body => { const slots = g.char.inv.slots; body.querySelectorAll('.inv-grid > .inv-slot').forEach((el, i) => { if (el.dataset.dragSrc) return; const inst = slots[i]; const b = inst && D().ITEM_BY_ID[inst.id]; if (b?.use) dragAttach(el, { src: 'item', id: inst.id, uid: inst.uid }); }); });

  // ---- wiring ----
  const as0 = g.applySettings.bind(g);
  g.applySettings = () => { as0(); const cdKey = (g.settings.charDetail || 'high') + '|' + g.settings.quality; if (g._cdApplied !== cdKey) { g._cdApplied = cdKey; g._stickyStd = false; try { resize(); } catch (e) { } } g.input.keys = P.mergeKeys(g.input.keys); P.ensureDefaults(g.settings); applyCB(); document.body.classList.toggle('no-vivid', g.settings.vivid === false); applyHud(); g.lootRev++; g.hud.cache = {}; };
  // ---- UI scale: Auto (from the viewport) or 100/125/150/200%. The effective factor lives in settings.uiScale (CSS zoom on #ui-layer) ----
  const applyScale0 = g.applySettings.bind(g);
  g.applySettings = function () { g.settings.uiScale = P.resolveUiScale(g.settings, innerWidth, innerHeight); const r = applyScale0(); try { ui.layoutWindows(); g.pres.applyHud?.(); } catch (e) { } return r; };
  let rzT = 0; addEventListener('resize', () => { clearTimeout(rzT); rzT = setTimeout(() => { const z = P.resolveUiScale(g.settings, innerWidth, innerHeight); if (z !== g.settings.uiScale) { g.settings.uiScale = z; ui.layer.style.setProperty('--ui-scale', z); try { ui.layoutWindows(); } catch (e) { } } }, 120); });
  g.settingsPreset = id => { P.applySettingsPreset(g.settings, id); g.applySettings(); save(); ui.refreshAll(); };
  wireDrag(); installSettingsUI(ui, { setEditing, applyHud, save }); g.applySettings();
}
