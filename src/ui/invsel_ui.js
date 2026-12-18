// Multi-select toolbar/footer shared by the inventory window and the shop sell tab. Logic lives in systems/invsel.js.
import { h, RCOL, RNAME } from './core.js';
import { iconCanvas } from '../art/uiicons.js';
import { getGameData } from '../systems/data.js';
import { Shop } from '../systems/economy.js';
import * as S from '../systems/invsel.js';

const CSS = `
.sel-tools{display:flex;flex-wrap:wrap;gap:4px;align-items:center;margin:4px 0}
.sel-tools .ds-btn,.sel-foot .ds-btn{display:inline-flex;align-items:center;gap:5px}
.sel-tools .ds-btn canvas,.sel-foot .ds-btn canvas{width:14px;height:14px;image-rendering:pixelated}
.sel-tools .ds-btn.on,.sel-tools .ds-btn.on span{background:#ffd04a;color:#000!important;text-shadow:none;border-color:#fff1b0}
.sel-foot{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:6px;padding:6px;border:2px solid #ffd04a;background:#0a0a0a}
.sel-foot .sel-sum{flex:1 1 140px;color:#fff;font-weight:bold}.sel-foot .sel-sum b{color:#ffd04a}
.sel-foot input{width:64px}.sel-foot .ds-btn[disabled]{opacity:.45}
.ds-slot.picked,.shop-row.picked{outline:3px solid #ffd04a;box-shadow:0 0 12px rgba(255,208,74,.85),inset 0 0 10px rgba(255,208,74,.45);background:#2a2208}
.sel-chk{position:absolute;right:1px;top:1px;width:16px;height:16px;background:#ffd04a;border:1px solid #000;display:flex;align-items:center;justify-content:center;pointer-events:none;z-index:3}
.sel-chk canvas{width:12px;height:12px}
.sel-mode .ds-slot.has:not(.picked){opacity:.92}
.ds-dialog p{white-space:pre-line}
.shop-row .sel-rowchk{min-width:32px;min-height:32px;margin-right:4px}
@media (max-width:560px){.sel-tools .ds-btn{padding:2px 6px;font-size:11px}.sel-foot .ds-btn{flex:1 1 40%}}
`;
let cssDone = false; const addCss = () => { if (cssDone || typeof document === 'undefined') return; cssDone = true; const st = document.createElement('style'); st.id = 'invsel-css'; st.textContent = CSS; document.head.append(st); };
const ico = (n, col = 'currentColor') => { const cv = iconCanvas(n, 28, col === 'currentColor' ? '#ffffff' : col); return cv; };

/** opts: {g, ui, visible(i), onChange(), sellOnly (shop tab)} */
export function createSelector(opts) {
  addCss(); const { g, ui } = opts; const T = (en, th) => (g.lang === 'th' ? th : en); const inv = () => g.char.inv; const D = () => getGameData();
  const baseOf = s => D().ITEM_BY_ID[s.id] || {}; const priceOf = s => Shop.sellPrice(baseOf(s), { rarity: s.rarity, enh: s.enh });
  const sel = new Map(); let anchor = -1; let mode = false; const vis = i => (opts.visible ? opts.visible(i) : true);
  const sellOpen = () => !!opts.sellOnly || ui.isOpen('shop');
  const btn = (icon, text, fn, extra = {}) => h('button', { class: 'ds-btn sm' + (extra.cls || ''), title: extra.title || '', disabled: !!extra.disabled, onclick: fn, 'aria-pressed': extra.pressed }, ico(icon), h('span', { text }));
  const changed = () => { S.prune(inv(), sel); opts.onChange?.(); };

  const click = (i, e) => { // returns true when the click was consumed by selection logic
    const modifier = e && (e.shiftKey || e.ctrlKey || e.metaKey);
    if (!mode && !modifier) return false; if (!inv().slots[i]) return mode;
    if (e?.shiftKey && anchor >= 0) S.selectRange(inv(), sel, anchor, i, vis); else { S.toggle(inv(), sel, i); }
    if (!sel.size) { /* keep mode */ } if (!mode) mode = true; anchor = i;
    if (!S.canSelect(inv(), i) && inv().slots[i]) ui.toast(inv().isLocked(i) ? T('Locked items cannot be selected', 'ไอเทมที่ล็อกเลือกไม่ได้') : T('This item cannot be selected', 'เลือกไอเทมนี้ไม่ได้'), 'bad');
    changed(); return true;
  };
  /** attach long-press (touch) selection to an element */
  const press = (el, i) => { let t = 0, fired = false; const clr = () => clearTimeout(t); el.addEventListener('pointerdown', e => { if (e.pointerType !== 'touch') return; fired = false; t = setTimeout(() => { fired = true; mode = true; if (inv().slots[i]) { S.toggle(inv(), sel, i); anchor = i; changed(); } }, 480); }); ['pointerup', 'pointercancel', 'pointerleave', 'pointermove'].forEach(ev => el.addEventListener(ev, clr)); el.addEventListener('click', e => { if (fired) { e.stopImmediatePropagation(); e.preventDefault(); fired = false; } }, true); };
  const mark = (el, i) => { if (sel.has(i)) { el.classList.add('picked'); el.setAttribute('aria-selected', 'true'); const k = h('span', { class: 'sel-chk' }, iconCanvas('check', 24, '#000')); el.append(k); } else if (el.hasAttribute('aria-selected')) el.removeAttribute('aria-selected'); };

  const rarMenu = (e) => ui.ctxMenu(e, [0, 1, 2, 3].map(r => ({ text: T('Rarity <= ', 'ระดับ <= ') + RNAME[r].en + ' // ' + RNAME[r].th, fn: () => { S.selectRarityAtMost(inv(), sel, r, vis); mode = true; changed(); } })));
  const toolbar = () => h('div', { class: 'sel-tools', role: 'toolbar', 'aria-label': T('Selection', 'การเลือก') },
    opts.sellOnly ? null : btn('check', T('Select', 'เลือก'), () => { mode = !mode; if (!mode) sel.clear(); changed(); }, { cls: mode ? ' on' : '', pressed: String(mode), title: T('Toggle select mode (or Shift/Ctrl+click, long-press on touch)', 'สลับโหมดเลือก (หรือ Shift/Ctrl+คลิก, กดค้างบนทัชสกรีน)') }),
    btn('grid', T('All', 'ทั้งหมด'), () => { S.selectAll(inv(), sel, vis); mode = true; changed(); }, { title: T('Select all (filtered)', 'เลือกทั้งหมดที่แสดง') }),
    btn('cross', T('None', 'ไม่เลือก'), () => { S.selectNone(sel); changed(); }),
    btn('refresh', T('Invert', 'กลับ'), () => { S.invert(inv(), sel, vis); mode = true; changed(); }),
    btn('star', T('Rarity <=', 'ระดับ <='), rarMenu, { title: T('Select all of rarity up to...', 'เลือกทุกชิ้นถึงระดับ...') }),
    btn('ban', T('Junk', 'ขยะ'), () => { S.selectJunk(inv(), sel, baseOf, vis); mode = true; changed(); }, { title: T('Unlocked Common non-consumables', 'ของธรรมดาที่ไม่ล็อกและไม่ใช่ของใช้') }));

  const summaryText = t => `${t.count} ${T('slots', 'ช่อง')} / ${t.units} ${T('items', 'ชิ้น')}`;
  const lines = (t, verb) => { const by = {}; for (const [i, q] of sel) { const s = inv().slots[i]; if (!s) continue; by[s.rarity || 0] = (by[s.rarity || 0] || 0) + q; } return Object.keys(by).sort((a, b) => b - a).map(r => `${RNAME[r].en} // ${RNAME[r].th}: ${by[r]}`).join('\n'); };

  const doSell = () => {
    if (!sellOpen()) return; const t = S.totals(inv(), sel, priceOf); if (!t.count) return;
    const go = () => { const r = S.sellSelected(inv(), sel, priceOf); g.char.gold += r.gold; g.market?.ledger?.mint?.(0); ui.toast(T(`Sold ${r.sold} items for ${r.gold} gold`, `ขาย ${r.sold} ชิ้น ได้ ${r.gold} ทอง`) + (r.skipped ? T(` (${r.skipped} skipped)`, ` (ข้าม ${r.skipped})`) : '')); g.emit?.('sellBatch', r); ui.refreshAll(); changed(); };
    if (S.needsConfirm(t)) ui.confirm(T('SELL SELECTED', 'ขายที่เลือก') + `\n${summaryText(t)}\n${lines(t)}\n` + T('Total', 'รวม') + ` ◈ ${t.value}` + (t.rare ? '\n' + T(`Includes ${t.rare} Rare+ stacks!`, `มีของ Rare+ ${t.rare} ช่อง!`) : ''), go, { danger: true }); else go();
  };
  const doDrop = () => {
    const t = S.totals(inv(), sel, priceOf); if (!t.count || !g.player) return; const room = Math.max(0, S.MAX_GROUND - (g.drops?.length || 0));
    const go = () => { const r = S.dropSelected(inv(), sel, { dropFn: (inst, x, y) => g.dropItem(inst, x, y, { own: true }), x: g.player.x, y: g.player.y, room }); ui.toast(T(`Dropped ${r.dropped} items`, `ทิ้ง ${r.dropped} ชิ้น`) + (r.kept ? T(` (${r.kept} kept: ground full)`, ` (เก็บไว้ ${r.kept}: พื้นเต็ม)`) : ''), r.kept ? 'bad' : undefined); ui.refreshAll(); changed(); };
    if (S.needsConfirm(t)) ui.confirm(T('DROP SELECTED on the ground', 'ทิ้งที่เลือกลงพื้น') + `\n${summaryText(t)}\n${lines(t)}\n` + T('Worth', 'มูลค่า') + ` ◈ ${t.value}` + (t.rare ? '\n' + T(`Includes ${t.rare} Rare+ stacks!`, `มีของ Rare+ ${t.rare} ช่อง!`) : ''), go, { danger: true }); else go();
  };
  const footer = () => {
    const t = S.totals(inv(), sel, priceOf); const f = h('div', { class: 'sel-foot', role: 'group', 'aria-label': T('Selected items', 'ไอเทมที่เลือก'), hidden: !sel.size && !mode });
    f.append(h('div', { class: 'sel-sum', 'aria-live': 'polite' }, h('span', { text: T('Selected: ', 'เลือก: ') }), h('b', { text: summaryText(t) }), h('span', { text: '  ' + T('Value ', 'มูลค่า ') }), h('b', { text: '◈ ' + t.value })));
    if (sel.size === 1) { const [[i, q]] = [...sel]; const s = inv().slots[i]; if (s && s.qty > 1) { const inp = h('input', { class: 'ds-input', type: 'number', min: 1, max: s.qty, value: q, 'aria-label': T('Quantity', 'จำนวน'), onchange: e => { S.setQty(inv(), sel, i, +e.target.value); changed(); } }); f.append(h('span', { text: T('Qty', 'จำนวน') }), inp, h('button', { class: 'ds-btn sm', text: T('All', 'ทั้งหมด'), onclick: () => { S.setQty(inv(), sel, i, s.qty); changed(); } })); } }
    f.append(btn('coin', T('Sell selected', 'ขายที่เลือก'), doSell, { disabled: !sel.size || !sellOpen(), title: sellOpen() ? '' : T('Open a merchant shop to sell', 'เปิดร้านค้าเพื่อขาย') }));
    if (!opts.sellOnly) f.append(btn('trash', T('Drop selected', 'ทิ้งที่เลือก'), doDrop, { cls: ' danger', disabled: !sel.size }));
    return f;
  };
  const key = e => { if (e.target?.tagName === 'INPUT') return false; if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') { e.preventDefault(); S.selectAll(inv(), sel, vis); mode = true; changed(); return true; } if (e.key === 'Delete' && sel.size) { e.preventDefault(); doDrop(); return true; } if (e.key === 'Escape' && (sel.size || mode)) { e.stopPropagation(); e.preventDefault(); sel.clear(); mode = false; changed(); return true; } return false; };
  return { sel, click, press, mark, toolbar, footer, key, doSell, doDrop, get mode() { return mode; }, set mode(v) { mode = v; }, priceOf };
}
