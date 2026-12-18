// Tiny DOM helpers + UI manager (windows, tooltips, toasts, dialogs). No framework; windows re-render on demand only.
import { stripEmoji } from '../art/uiicons.js';
const PLAIN_ATTR = new Set(['title', 'placeholder', 'aria-label', 'alt']);
export function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  if (attrs) for (const k in attrs) { const v = attrs[k]; if (v == null || v === false) continue; if (k === 'class') e.className = v; else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v); else if (k.startsWith('on')) e.addEventListener(k.slice(2).toLowerCase(), v); else if (k === 'html') e.innerHTML = v; else if (k === 'text') e.textContent = tag === 'option' || tag === 'title' ? stripEmoji(v) : v; else e.setAttribute(k, v === true ? '' : PLAIN_ATTR.has(k) ? stripEmoji(String(v)) : v); }
  for (const c of kids.flat(3)) { if (c == null || c === false) continue; e.append(c.nodeType ? c : document.createTextNode(String(c))); }
  return e;
}
export const RCOL = ['#dfe6ff', '#6dff7a', '#58b4ff', '#d49cff', '#ffae3a', '#ff6fa8', '#fff08a'];
export const RNAME = [{ en: 'Common', th: 'ธรรมดา' }, { en: 'Uncommon', th: 'ไม่ธรรมดา' }, { en: 'Rare', th: 'หายาก' }, { en: 'Epic', th: 'เอพิค' }, { en: 'Legendary', th: 'ตำนาน' }, { en: 'Mythic', th: 'มิธิค' }, { en: 'Divine', th: 'เทพ' }];

export class UI {
  constructor(root, game) {
    this.g = game; this.root = root; this.windows = {}; this.open = []; this.toastQ = [];
    this.layer = h('div', { id: 'ui-layer', class: 'ds-root' }); root.append(this.layer);
    this.tip = h('div', { class: 'ds-tooltip', id: 'ds-tip', role: 'tooltip' }); this.tip.style.display = 'none'; this.layer.append(this.tip);
    this.toasts = h('div', { id: 'ds-toasts', 'aria-live': 'polite' }); this.layer.append(this.toasts);
    this.modalHost = h('div', { id: 'ds-modals' }); this.layer.append(this.modalHost);
    this.tipOwner = null; this.tipKbd = false;
    // tooltip lifecycle: only hover (mouse really over the owner) or keyboard focus-visible keeps it alive; everything else hides it
    addEventListener('mousemove', e => { if (this.tipOwner && !this.tipKbd && !this.tipOwner.isConnected) this.hideTip(); else if (this.tipOwner && !this.tipKbd && e.target instanceof Node && !this.tipOwner.contains(e.target)) this.hideTip(); else this.moveTip(e); }, { passive: true });
    addEventListener('keydown', e => { if (e.key === 'Tab' || e.key === 'Shift') return; this.hideTip(); }, true);
    // Esc dismisses the top-most modal (confirm / prompt) exactly like its Cancel button; swallowed so it does not also toggle the menu
    addEventListener('keydown', e => { if (e.key !== 'Escape' || e.repeat) return; const m = this.modalHost.lastElementChild; if (!m) return; e.preventDefault(); e.stopImmediatePropagation(); const btns = m.querySelectorAll('.ds-row .ds-btn'); const cancel = btns[btns.length - 1]; if (cancel) cancel.click(); else { m.remove(); this.g.input.enabled = !this.open.length; } }, true);
    addEventListener('pointerdown', () => this.hideTip(), true);
    addEventListener('touchstart', () => this.hideTip(), { capture: true, passive: true });
    addEventListener('blur', () => this.hideTip());
    document.addEventListener('mouseleave', () => this.hideTip());
    document.addEventListener('visibilitychange', () => this.hideTip());
    setInterval(() => { if (this.tip.style.display !== 'none' && (!this.tipOwner || !this.tipOwner.isConnected)) this.hideTip(); }, 250);
  }
  /** effective UI zoom (CSS zoom on the layer): layout maths done in viewport px must divide by it */
  get zoom() { return +this.g.settings?.uiScale || 1; }
  t(k, v) { return this.g.t(k, v); }
  name(o) { return o ? (o[this.g.lang] || o.en || '') : ''; }
  /** touch UI active (phone / tablet / Android shell): windows are full-screen sheets, tooltips are bottom sheets */
  get touch() { return typeof document !== 'undefined' && document.documentElement.classList.contains('tui'); }
  get blocking() { return this.open.length > 0 || this.modalHost.children.length > 0; }
  showTip(html, e, owner = null, kbd = false) { this.tipOwner = owner; this.tipKbd = kbd; this.tip.innerHTML = ''; if (html.nodeType) this.tip.append(html); else this.tip.innerHTML = html; this.tip.style.display = 'block'; this.moveTip(e); }
  hideTip() { this.tip.style.display = 'none'; this.tipOwner = null; this.tipKbd = false; }
  moveTip(e) { if (this.tip.style.display === 'none' || !e) return; const z = this.zoom, w = this.tip.offsetWidth, hh = this.tip.offsetHeight, vw = innerWidth / z, vh = innerHeight / z, cx = e.clientX / z, cy = e.clientY / z; let x = cx + 16, y = cy + 12; if (x + w > vw - 4) x = cx - w - 12; if (y + hh > vh - 4) y = vh - hh - 4; this.tip.style.left = Math.max(4, x) + 'px'; this.tip.style.top = Math.max(4, y) + 'px'; }
  tipOn(el, fn) { el.addEventListener('mouseenter', e => { const c = fn(); if (c) this.showTip(c, e, el); }); el.addEventListener('mouseleave', () => this.hideTip()); el.addEventListener('pointerleave', () => this.hideTip()); el.addEventListener('focus', () => { if (el.matches && !el.matches(':focus-visible')) return; const c = fn(); if (c) { const r = el.getBoundingClientRect(); this.showTip(c, { clientX: r.right, clientY: r.top }, el, true); } }); el.addEventListener('blur', () => this.hideTip()); }
  toast(msg, kind = '') { const e = h('div', { class: 'ds-toast ' + kind, text: msg }); this.toasts.append(e); setTimeout(() => e.classList.add('out'), 2600); setTimeout(() => e.remove(), 3100); while (this.toasts.children.length > 5) this.toasts.firstChild.remove(); }
  /** register a window: { id, title(key), build(body, ui) -> optional refresh fn, w, h } */
  register(id, def) { this.windows[id] = def; }
  toggle(id) { if (this.isOpen(id)) this.close(id); else this.show(id); }
  isOpen(id) { return this.open.includes(id); }
  show(id, arg) {
    const def = this.windows[id]; if (!def) return; this.hideTip(); if (this.isOpen(id)) { this.refresh(id); return; }
    if (def.exclusive) for (const o of [...this.open]) if (this.windows[o].exclusive) this.close(o);
    const win = h('section', { class: 'ds-panel ds-window', id: 'win-' + id, role: 'dialog', 'aria-label': this.t(def.title), style: { width: (def.w || 640) + 'px' } });
    const bar = h('header', { class: 'ds-title' }, h('span', { text: this.t(def.title) }), h('button', { class: 'ds-btn ds-close', 'aria-label': 'Close', onclick: () => this.close(id), text: '✕' }));
    const body = h('div', { class: 'ds-body' }); win.append(bar, body); this.layer.append(win);
    def._win = win; def._body = body; def._arg = arg; this.open.push(id); win.style.zIndex = 120 + this.open.length;
    def._refresh = def.build(body, this, arg) || (() => { }); this.g.paused = !!def.pause || this.open.some(o => this.windows[o].pause); win.querySelector('button, input')?.focus?.({ preventScroll: true });
    this.g.input.enabled = false; this.layoutWindows();
    if (typeof ResizeObserver !== 'undefined') { const ro = new ResizeObserver(() => { const t = parseFloat(win.style.top); const mx = innerHeight / this.zoom - win.offsetHeight - 10; if (t > mx) win.style.top = Math.max(10, mx) + 'px'; }); ro.observe(win); def._ro = ro; }
  }
  refresh(id) { const d = this.windows[id]; if (d && d._body && this.isOpen(id)) { d._refresh(); } }
  refreshAll() { for (const id of this.open) this.refresh(id); }
  close(id) { const d = this.windows[id]; if (!d || !this.isOpen(id)) return; d._ro?.disconnect(); d._win.remove(); this.open = this.open.filter(o => o !== id); d.onClose?.(); this.hideTip(); this.g.paused = this.open.some(o => this.windows[o].pause); if (!this.open.length) this.g.input.enabled = true; this.layoutWindows(); }
  closeAll() { for (const id of [...this.open]) this.close(id); }
  layoutWindows() { // cascade multiple windows side by side; wide screens keep the right-hand HUD column (minimap + menu buttons) uncovered
    const ex = this.open.map(o => this.windows[o]._win); const z = this.zoom, vw = innerWidth / z, vh = innerHeight / z; const rsv = vw >= 900 ? 270 : 0, aw = vw - rsv; const total = ex.reduce((s, w) => s + w.offsetWidth + 10, -10);
    const hb = vw >= 900 && vh >= 560 ? 84 : 0; // keep the hotbar row visible under wide windows
    ex.forEach(w => { w.style.maxWidth = Math.max(280, aw - 16) + 'px'; w.style.maxHeight = (vh - 10 - Math.max(hb, 10)) + 'px'; });
    if (total < aw - 20) { let left = Math.max(10, (aw - total) / 2); ex.forEach(w => { w.style.left = left + 'px'; w.style.top = Math.max(10, Math.min(60, (vh - w.offsetHeight) / 2)) + 'px'; left += w.offsetWidth + 10; }); }
    else ex.forEach((w, i) => { w.style.left = (10 + i * 24) + 'px'; w.style.top = (20 + i * 24) + 'px'; });
    this.clearHudLeft(ex, aw, z);
  }
  /** wide screens: keep windows off the player HUD panel (top-left) by shifting them right when they fit; narrower viewports use full-screen windows */
  get hudLeftEdge() { const el = typeof document !== 'undefined' && document.querySelector('.hud-left'); if (!el) return 0; const r = el.getBoundingClientRect(); return r.width ? (r.right / this.zoom + 8) : 0; }
  clearHudLeft(ex, aw, z) {
    const vw = innerWidth / z; if (vw < 900) return; const L0 = this.hudLeftEdge; if (!L0) return; const hudBottom = (document.querySelector('.hud-left').getBoundingClientRect().bottom / z) + 4;
    for (const w of ex) { const l = parseFloat(w.style.left), t = parseFloat(w.style.top); if (l >= L0 || t >= hudBottom) continue; w.style.left = Math.max(l, Math.min(L0, aw - w.offsetWidth - 6)) + 'px'; }
  }
  confirm(msg, onYes, { danger = false, yes, no } = {}) {
    const m = h('div', { class: 'ds-modal' }, h('div', { class: 'ds-panel ds-dialog', role: 'alertdialog' }, h('p', { text: msg }), h('div', { class: 'ds-row' }, h('button', { class: 'ds-btn' + (danger ? ' danger' : ''), id: 'dlg-yes', onclick: () => { m.remove(); this.g.input.enabled = !this.open.length; onYes(); }, text: yes || this.t('ui.yes') }), h('button', { class: 'ds-btn', onclick: () => { m.remove(); this.g.input.enabled = !this.open.length; }, text: no || this.t('ui.no') }))));
    this.modalHost.append(m); this.g.input.enabled = false; m.querySelector('#dlg-yes').focus();
  }
  prompt(msg, def, onOk) { const inp = h('input', { class: 'ds-input', value: def || '', maxlength: 24 }); const m = h('div', { class: 'ds-modal' }, h('div', { class: 'ds-panel ds-dialog' }, h('p', { text: msg }), inp, h('div', { class: 'ds-row' }, h('button', { class: 'ds-btn', onclick: () => { m.remove(); this.g.input.enabled = !this.open.length; onOk(inp.value.trim()); }, text: 'OK' }), h('button', { class: 'ds-btn', onclick: () => { m.remove(); this.g.input.enabled = !this.open.length; }, text: this.t('ui.cancel') })))); this.modalHost.append(m); this.g.input.enabled = false; inp.focus(); inp.select(); inp.addEventListener('keydown', e => { if (e.key === 'Enter') m.querySelector('.ds-btn').click(); }); }
}
