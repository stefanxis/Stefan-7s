import { portraitRect, frameRect, drawHiPortrait } from '../art/sprites.js';
import * as MS from '../systems/mastery.js';
// Core gameplay windows: inventory/equipment, character stats, skills + loadouts, sin menu.
import { h, RCOL, RNAME } from './core.js';
import { createSelector } from './invsel_ui.js';
import { getGameData } from '../systems/data.js';
import { describeItem, itemPower, isEquipType, durPct } from '../systems/loot.js';
import { SLOTS } from '../systems/inventory.js';
import { POINTS_PER_LEVEL } from '../systems/stats.js';
import { STATUS_COLORS, REACTIONS, REACTION_NAME, EL_COLOR } from '../game/combat.js';
import { BRANCHES, MUTATIONS, MASTERY_XP, masteryRank, EVOLVE_RANK, EVOLVE_COST_SP, MUTATE_COST_MATS, SIN_UPGRADE_COST, SIN_SKILL_MAX } from '../data/skill-mods.js';

const STAT_ROWS = [['atk', 0], ['matk', 0], ['def', 0], ['mdef', 0], ['hp', 0], ['mp', 0], ['crit', 1], ['critDmg', 1], ['aspd', 1], ['cspd', 1], ['eva', 1], ['block', 1], ['res', 1], ['cdr', 1], ['mspd', 1], ['lifesteal', 1]];
const SLOT_ICON = { weapon: 'eqWeapon', helmet: 'eqHelm', armor: 'eqArmor', gloves: 'eqGloves', boots: 'eqBoots', belt: 'eqBelt', ring1: 'eqRing', ring2: 'eqRing', amulet: 'eqAmulet', cape: 'eqCape', shield: 'eqShield' };
const SLOT_LABEL = { weapon: 'Weapon', helmet: 'Helmet', armor: 'Armor', gloves: 'Gloves', boots: 'Boots', belt: 'Belt', ring1: 'Ring', ring2: 'Ring', amulet: 'Amulet' };

export function installWindows(ui) {
  const g = ui.g, D = () => getGameData();
  const T = (en, th) => (g.lang === 'th' ? th : en);
  const baseOf = inst => D().ITEM_BY_ID[inst.id] || {};
  const iname = inst => ui.name(baseOf(inst).name) || inst.id;

  ui.itemTip = (inst, cmp) => {
    const b = baseOf(inst); const root = h('div', { class: 'tip-item' });
    root.append(h('div', { class: 'tip-name', style: { color: RCOL[inst.rarity || 0] }, text: iname(inst) + (inst.enh ? ' +' + inst.enh : '') }), h('div', { class: 'tip-sub', text: `${ui.name(RNAME[inst.rarity || 0])} · ${ui.t('type.' + b.type)} · Lv ${inst.lvl || b.lvl || 1}${b.weaponType ? ' · ' + b.weaponType : ''}` }));
    let lines = []; try { lines = describeItem(inst, g.lang, D()) || []; } catch (e) { lines = []; }
    for (const l of lines.slice(1)) root.append(h('div', { class: 'tip-line', text: l }));
    if (b.desc) root.append(h('div', { class: 'tip-desc', text: ui.name(b.desc) }));
    if (b.set) { const set = (D().ITEM_SETS || []).find(x => x.id === b.set); if (set) { let own = 0; for (const sl of SLOTS) { const e = g.char?.equip?.get(sl); if (e && baseOf(e).set === b.set) own++; } root.append(h('div', { class: 'tip-line', style: { color: '#ffd84a' }, text: `${T('SET BONUS PREVIEW', 'โบนัสเซ็ต')}: ${ui.name(set.name)} (${own}/${set.pieces.length})` })); for (const n of [2, 4, 6]) { const bn = set.bonus?.[n]; if (bn) root.append(h('div', { class: 'tip-line', style: { color: own >= n ? '#8f8' : '#999' }, text: `${n}: ` + Object.entries(bn).map(([k, v]) => `${ui.t('stat.' + k)} +${v}`).join(', ') + (n === 6 && set.special?.[6] ? ' · ★ ' + ui.name(set.special[6].desc) : '') })); } if (set.source?.boss) root.append(h('div', { class: 'tip-line', text: T('Boss exclusive: ', 'ดรอปเฉพาะบอส: ') + ui.name(D().BOSSES?.find(x => x.id === set.source.boss)?.name || { en: set.source.boss, th: set.source.boss }) })); } }
    try { root.append(h('div', { class: 'tip-power', text: ui.t('ui.power') + ': ' + Math.round(itemPower(inst, D())) })); } catch (e) { }
    if (b.price) root.append(h('div', { class: 'tip-price', text: '◈ ' + b.price + ' · ' + ui.t('ui.weight') + ' ' + (b.weight ?? 1) }));
    if (cmp) { const c = cmp; root.append(h('div', { class: 'tip-cmp', text: ui.t('ui.equipped') + ': ' + iname(c) + ' (' + Math.round(itemPower(c, D())) + ')' })); }
    return root;
  };
  ui.skillTip = sk => {
    const lv = g.skillLevel(sk.id); const root = h('div', { class: 'tip-item' }, h('div', { class: 'tip-name', style: { color: '#ffe8a0' }, text: ui.name(sk.name) }), h('div', { class: 'tip-sub', text: `${sk.type} · ${sk.kind} · ${ui.t('ui.reqLvl')} ${sk.lvlReq || 1}${lv ? ' · Lv ' + lv : ''}` }));
    root.append(h('div', { class: 'tip-desc', text: ui.name(sk.desc) })); const p = sk.params || {}; const parts = [];
    if (sk.mp) parts.push(`MP ${sk.mp}`); if (sk.cd) parts.push(`CD ${sk.cd}s`); if (p.dmg) parts.push(`${Math.round(p.dmg * 100)}% ${ui.t('ui.dmg')}`); if (p.element && p.element !== 'physical') parts.push(p.element); if (p.radius) parts.push(`R${p.radius}`); if (p.range) parts.push(`${ui.t('ui.range')} ${p.range}`);
    root.append(h('div', { class: 'tip-line', text: parts.join(' · ') }));
    root.append(h('div', { class: 'tip-sub', style: { color: sk.status === 'implemented' ? '#6f6' : sk.status === 'prototype' ? '#fc6' : '#999' }, text: ui.t('status.' + sk.status) }));
    return root;
  };

  /** floating context menu at the pointer: items = [{text, fn, danger?, disabled?}] */
  ui.ctxMenu = (e, items) => {
    document.querySelectorAll('.ds-ctx').forEach(n => n.remove()); const m = h('div', { class: 'ds-ctx', role: 'menu', style: { position: 'fixed', left: Math.min(e.clientX, innerWidth - 190) + 'px', top: Math.min(e.clientY, innerHeight - 30 - items.length * 30) + 'px', zIndex: 99999, minWidth: '170px', background: '#151515', border: '1px solid #6b5a8a', padding: '3px', boxShadow: '0 4px 14px #000a' } });
    const close = () => { m.remove(); removeEventListener('mousedown', away, true); removeEventListener('keydown', esc, true); };
    const away = ev => { if (!m.contains(ev.target)) close(); }, esc = ev => { if (ev.key === 'Escape') close(); };
    items.forEach(it => m.append(h('button', { class: 'ds-btn sm' + (it.danger ? ' danger' : ''), role: 'menuitem', style: { display: 'block', width: '100%', textAlign: 'left', margin: '1px 0' }, text: it.text, disabled: !!it.disabled, onclick: () => { close(); it.fn(); } })));
    document.body.append(m); setTimeout(() => { addEventListener('mousedown', away, true); addEventListener('keydown', esc, true); }, 0);
  };
  // ---------- inventory + equipment --------------------------------------------------------------------------------
  ui.register('inventory', { title: 'win.inventory', w: 820, build(body) {
    let sel = -1, filter = '', search = ''; const c = () => g.char; const hidden = new Set(); const SX = createSelector({ g, ui, visible: i => !hidden.has(i), onChange: () => render() }); const selTools = h('div'), selFoot = h('div');
    const grid = h('div', { class: 'inv-grid', role: 'grid' }), eqEl = h('div', { class: 'eq-grid' }), info = h('div', { class: 'inv-info' }), bar = h('div', { class: 'inv-bar ds-row' });
    const si = h('input', { class: 'ds-input', placeholder: ui.t('ui.search'), 'aria-label': 'Search', oninput: e => { search = e.target.value; render(); } });
    const tabs = h('div', { class: 'ds-tabs' }); const cats = ['all', 'equipment', 'potion', 'material', 'misc'];
    const catOf = b => ['weapon', 'helmet', 'armor', 'gloves', 'boots', 'belt', 'ring', 'amulet'].includes(b.type) ? 'equipment' : ['potion', 'food'].includes(b.type) ? 'potion' : ['material', 'ore'].includes(b.type) ? 'material' : 'misc';
    cats.forEach(k => tabs.append(h('button', { class: 'ds-tab' + (k === filter || (k === 'all' && !filter) ? ' on' : ''), text: ui.t('cat.' + k), onclick: () => { filter = k === 'all' ? '' : k; tabs.querySelectorAll('.ds-tab').forEach(t => t.classList.remove('on')); event.target.classList.add('on'); render(); } })));
    const sortB = h('button', { class: 'ds-btn', text: ui.t('ui.sort'), onclick: () => { c().inv.sort('type'); render(); } });
    const slotEl = (inst, onclick, extra = {}) => { const b = h('button', { class: 'ds-slot inv-slot' + (extra.cls || ''), 'data-r': inst?.rarity ?? '', onclick, oncontextmenu: extra.ctx }); if (inst) { const base = baseOf(inst); const ic = g.art.icon(base, inst, 32); const cv = h('canvas', { width: 32, height: 32 }); cv.getContext('2d').drawImage(ic, 0, 0, 32, 32); b.style.setProperty('--rc', RCOL[inst.rarity || 0]); b.classList.add('has'); b.append(cv); if (inst.qty > 1) b.append(h('span', { class: 'cnt', text: inst.qty })); if (inst.enh) b.append(h('span', { class: 'enh', text: '+' + inst.enh })); if (extra.locked) b.append(h('span', { class: 'lock', text: '🔒' })); if (base && isEquipType(base.type)) { const f = durPct(inst); b.append(h('span', { class: 'dur-bar' + (f <= 0 ? ' broken' : ''), title: Math.round(f * 100) + '%' }, h('i', { style: { width: Math.round(f * 100) + '%', background: f > 0.5 ? '#7fd05a' : f > 0.2 ? '#ffb02e' : '#ff4a4a' } }))); } ui.tipOn(b, () => ui.itemTip(inst, extra.cmp)); } else if (extra.label) b.append(extra.icon ? h('i', { class: 'gi gi-' + extra.icon + ' slot-ico', 'aria-label': extra.label, title: extra.label }) : h('span', { class: 'slot-label', text: extra.label })); return b; };
    const render = () => {
      const inv = c().inv; grid.innerHTML = ''; hidden.clear(); const matches = new Set(search ? inv.find(search, g.lang) : []);
      inv.slots.forEach((inst, i) => { if (inst) { const b = baseOf(inst); if (filter && catOf(b) !== filter) { hidden.add(i); grid.append(h('div', { class: 'ds-slot inv-slot dim' })); return; } if (search && !matches.has(i)) { hidden.add(i); grid.append(h('div', { class: 'ds-slot inv-slot dim' })); return; } }
        const cmpItem = inst && slotFor(inst) ? c().equip.get(slotFor(inst)) : null; const sl = slotEl(inst, e => { if (SX.click(i, e)) return; sel = sel === i ? -1 : i; showInfo(); render(); }, { cls: sel === i ? ' sel' : '', locked: inst && inv.isLocked(i), cmp: cmpItem, ctx: e => { e.preventDefault(); if (inst) { sel = i; showInfo(); itemMenu(e, i); } } }); if (inst) { SX.mark(sl, i); SX.press(sl, i); } grid.append(sl); });
      eqEl.innerHTML = ''; for (const s of SLOTS) { const inst = c().equip.get(s); eqEl.append(h('div', { class: 'eq-cell eq-' + s }, slotEl(inst, () => { if (inst) { const r = unequip(s); render(); } }, { label: SLOT_LABEL[s], icon: SLOT_ICON[s], cls: ' eq', ctx: e => { e.preventDefault(); if (inst) ui.ctxMenu(e, [{ text: ui.t('ui.unequip') !== 'ui.unequip' ? ui.t('ui.unequip') : (g.lang === 'th' ? 'ถอด' : 'Unequip'), fn: () => { unequip(s); render(); } }]); } }), h('small', { text: ui.t('slot.' + s) }))); }
      const wt = inv.totalWeight(); bar.innerHTML = ''; bar.append(h('span', { class: 'ds-meter', text: `${ui.t('ui.weight')} ${wt}/${inv.maxWeight}` }), h('span', { class: 'ds-meter', text: `${ui.t('ui.slots')} ${inv.size - inv.freeSlots()}/${inv.size}` }), h('span', { class: 'ds-meter gold', text: '◈ ' + c().gold }), h('span', { class: 'ds-meter', style: { color: '#c9a0ff' }, text: `◆ ${T('Essence', 'แก่น')} ${Object.entries(c().materials || {}).filter(([k]) => k.startsWith('sinmat_')).reduce((a, [, v]) => a + v, 0)}` }), h('button', { class: 'ds-btn sm', text: T('Rarity', 'ระดับ'), onclick: () => ui.show('statusguide') }), h('span', { class: 'rar-legend' }, ...RCOL.map((col, i) => h('i', { title: `${RNAME[i].en} // ${RNAME[i].th}`, style: { background: col } }))));
      { const imp = h('div', { class: 'imp-row' }, h('b', { text: '🔒 ' + T('IMPORTANT ITEMS', 'ไอเทมสำคัญ') + ':' })); let k = 0; inv.slots.forEach((inst, i) => { if (inst && inv.isLocked(i)) { k++; imp.append(slotEl(inst, () => { sel = i; showInfo(); render(); }, { cls: ' eq', locked: true })); } }); for (let j = k; j < 3; j++) imp.append(h('div', { class: 'ds-slot inv-slot dim', title: T('Right-click an item > Lock to protect it from selling/discarding', 'คลิกขวาไอเทม > ล็อก เพื่อกันขาย/ทิ้ง'), text: '🔒' })); bar.append(imp); }
      selTools.replaceChildren(SX.toolbar()); selFoot.replaceChildren(SX.footer()); grid.classList.toggle('sel-mode', SX.mode);
      showInfo();
    };
    const slotFor = inst => { const b = baseOf(inst); if (b.type === 'ring') return c().equip.get('ring1') ? 'ring2' : 'ring1'; return SLOTS.includes(b.type) ? b.type : null; };
    const unequip = s => { const it = c().equip.unequip(s); if (it) { const r = c().inv.add(it); if (!r.ok) { c().equip.slots[s] = it; ui.toast(ui.t('hud.bagFull'), 'bad'); return null; } g.recalc(); ui.refreshAll(); } return it; };
    const equip = i => { const inst = c().inv.get(i); if (!inst) return; const b = baseOf(inst); const r = c().equip.equip(inst, { char: c(), levelSlack: 0 }); if (!r.ok) { ui.toast(ui.t('err.' + r.reason) !== 'err.' + r.reason ? ui.t('err.' + r.reason) : r.reason, 'bad'); return; } c().inv.slots[i] = null; if (r.replaced) c().inv.add(r.replaced); sel = -1; g.recalc(); g.emit('equip', inst); ui.refreshAll(); };
    const quick = i => { const inst = c().inv.get(i), b = baseOf(inst); if (b.use) { g.useItem(i); render(); } else if (slotFor(inst)) equip(i); };
    const itemMenu = (e, i) => {
      const inst = c().inv.get(i); if (!inst) return; const b = baseOf(inst); const T = (en, th) => (g.lang === 'th' ? th : en); const items = [];
      if (slotFor(inst)) items.push({ text: ui.t('ui.equip'), fn: () => equip(i) }); if (b.use) items.push({ text: ui.t('ui.use'), fn: () => { g.useItem(i); render(); } });
      items.push({ text: c().inv.isLocked(i) ? ui.t('ui.unlock') : ui.t('ui.lock'), fn: () => { c().inv.lock(i, !c().inv.isLocked(i)); render(); } });
      if (b.use) items.push({ text: ui.t('ui.toHotbar'), fn: () => { const free = c().hotbar.findIndex(x => !x); const idx = free >= 0 ? free : 9; c().hotbar[idx] = { t: 'item', id: inst.id, uid: inst.uid }; ui.toast(ui.t('ui.assigned') + ' ' + ((idx + 1) % 10)); } });
      items.push({ text: ui.t('ui.toStash'), fn: () => { const r = c().inv.toStash(i); if (r && r.ok === false) ui.toast(r.reason || 'stash full', 'bad'); sel = -1; render(); } });
      items.push({ text: ui.t('ui.discard'), danger: true, fn: () => { const ck = c().inv.canSellOrDelete(i); if (!ck.ok) { ui.toast(ui.t('err.' + ck.reason), 'bad'); return; } ui.confirm(ui.t('ui.confirmDiscard') + ' ' + iname(inst) + '?', () => { c().inv.discard(i); sel = -1; render(); }, { danger: true }); } });
      ui.ctxMenu(e, items);
    };
    const showInfo = () => {
      info.innerHTML = ''; const inst = c().inv.get(sel); if (!inst) { info.append(h('p', { class: 'hint', text: ui.t('ui.invHint') })); return; } const b = baseOf(inst);
      info.append(ui.itemTip(inst, slotFor(inst) ? c().equip.get(slotFor(inst)) : null)); const act = h('div', { class: 'ds-row wrap' });
      if (slotFor(inst)) act.append(h('button', { class: 'ds-btn', text: ui.t('ui.equip'), onclick: () => equip(sel) })); if (b.use) act.append(h('button', { class: 'ds-btn', text: ui.t('ui.use'), onclick: () => { g.useItem(sel); render(); } }));
      act.append(h('button', { class: 'ds-btn', text: c().inv.isLocked(sel) ? ui.t('ui.unlock') : ui.t('ui.lock'), onclick: () => { c().inv.lock(sel, !c().inv.isLocked(sel)); render(); } }));
      if (b.use || b.type === 'potion') for (let k = 0; k < 10; k++) { } // hotbar assignment menu
      if (b.use) act.append(h('button', { class: 'ds-btn', text: ui.t('ui.toHotbar'), onclick: () => { const free = c().hotbar.findIndex(x => !x); const idx = free >= 0 ? free : 9; c().hotbar[idx] = { t: 'item', id: inst.id, uid: inst.uid }; ui.toast(ui.t('ui.assigned') + ' ' + ((idx + 1) % 10)); } }));
      act.append(h('button', { class: 'ds-btn', text: ui.t('ui.toStash'), onclick: () => { const r = c().inv.toStash(sel); if (r && r.ok === false) ui.toast(r.reason || 'stash full', 'bad'); sel = -1; render(); } }));
      act.append(h('button', { class: 'ds-btn danger', text: ui.t('ui.discard'), onclick: () => { const ck = c().inv.canSellOrDelete(sel); if (!ck.ok) { ui.toast(ui.t('err.' + ck.reason), 'bad'); return; } ui.confirm(ui.t('ui.confirmDiscard') + ' ' + iname(inst) + '?', () => { c().inv.discard(sel); sel = -1; render(); }, { danger: true }); } }));
      info.append(act);
    };
    body.append(h('div', { class: 'inv-layout' }, h('div', { class: 'inv-left' }, h('div', { class: 'ds-row' }, tabs, si, sortB), selTools, grid, selFoot, bar), h('div', { class: 'inv-right' }, eqEl, info)));
    body.addEventListener('keydown', e => SX.key(e), true);
    render(); return render;
  } });

  // ---------- character ---------------------------------------------------------------------------------------------
  ui.register('character', { title: 'win.character', w: 640, build(body) {
    const render = () => {
      body.innerHTML = ''; const c = g.char, st = c.stats; if (!st) return; const cd = D().CLASS_DEFS[c.cls], sd = D().SIN_DEFS[c.sin];
      const pcv = h('canvas', { class: 'ch-port', width: 48, height: 48 }); try { const sh = g.charSheet(); if (sh && drawHiPortrait(pcv, sh.meta, 144)) { /* hi-res */ } else if (sh) { const x = pcv.getContext('2d'); x.imageSmoothingEnabled = false; const r = portraitRect(sh.meta); x.drawImage(r.cv || sh.canvas, r.sx, r.sy, r.sw, r.sh, 0, 0, 48, 48); } } catch (e) { }
      body.append(h('div', { class: 'ch-head' }, pcv, h('b', { text: c.name }), h('span', { text: ` Lv ${c.lvl} ${ui.name(cd.name)} · ${ui.name(sd.name)}` })), h('div', { class: 'ds-meter', text: `${ui.t('ui.points')}: ${c.points || 0}` }));
      { const pi = g.prestigeInfo?.(), pg = c.paragon || { lvl: 0 };
        const resetCost = 100 * c.lvl, spent = Object.values(c.alloc || {}).reduce((a, b) => a + b, 0);
        body.append(h('div', { class: 'ds-row wrap ch-prog' }, h('span', { class: 'ds-meter', text: `${T('Level', 'เลเวล')} ${c.lvl}${c.lvl >= 100 ? ' (CAP)' : ''}` }), h('span', { class: 'ds-meter', text: `${T('Paragon', 'พาราก้อน')} ${pg.lvl}` }), h('span', { class: 'ds-meter', text: `${T('Ascension', 'ขั้นจุติ')} ${pi ? pi.n : 0}` }), h('span', { class: 'ds-meter', text: `${T('Stamina', 'สตามินา')} ${Math.round(g.player?.sta ?? 0)}/${Math.round(g.player?.maxSta ?? 0)}` })),
          h('div', { class: 'ds-row wrap' }, h('button', { class: 'ds-btn sm', text: T('Paragon / Ascension', 'พาราก้อน / จุติ'), onclick: () => ui.show('ascension') }), h('button', { class: 'ds-btn sm', text: T('Status & elements guide', 'คู่มือสถานะและธาตุ'), onclick: () => ui.show('statusguide') }), h('button', { class: 'ds-btn sm danger', text: `${T('Reset attribute points', 'รีเซ็ตแต้ม')} ◈${resetCost}`, disabled: !spent || c.gold < resetCost, onclick: () => ui.confirm(T('Refund all attribute points for ', 'คืนแต้มสถานะทั้งหมดในราคา ') + '◈' + resetCost + '?', () => { if (c.gold < resetCost) return; c.gold -= resetCost; for (const k in c.alloc) { c.points += c.alloc[k]; c.alloc[k] = 0; } g.recalc(); ui.refreshAll(); }) }))); }
      const attrs = h('div', { class: 'attr-grid' }); for (const k of ['str', 'dex', 'int', 'vit']) { const row = h('div', { class: 'attr-row' }, h('span', { class: 'attr-name', text: ui.t('stat.' + k) }), h('b', { text: Math.round(st[k]) }), h('button', { class: 'ds-btn sm', text: '+', 'aria-label': 'Add ' + k, disabled: !(c.points > 0), onclick: () => { c.alloc[k]++; c.points--; g.recalc(); ui.refreshAll(); } })); ui.tipOn(row, () => h('div', null, ui.t('tip.' + k))); attrs.append(row); } body.append(attrs);
      const sg = h('div', { class: 'stat-grid' }); for (const [k, pct] of STAT_ROWS) { const v = st[k] ?? 0; const row = h('div', { class: 'stat-row' }, h('span', { text: ui.t('stat.' + k) }), h('b', { text: pct ? (k === 'aspd' || k === 'cspd' || k === 'mspd' ? Math.round(v * 100) + '%' : (v * 100).toFixed(1) + '%') : Math.round(v) })); ui.tipOn(row, () => { const src = st._sources || {}; const w = h('div', null, h('b', { text: ui.t('stat.' + k) }), h('div', { class: 'tip-desc', text: ui.t('tip.' + k) })); for (const s in src) if (src[s][k]) w.append(h('div', { class: 'tip-line', text: s + ': ' + (Math.round(src[s][k] * 1000) / 1000) })); return w; }); sg.append(row); } body.append(sg);
      { const pr = g.player?.resist || {}, base = (st.res || 0) * 0.5; const rr = h('div', { class: 'ds-row wrap res-row' }, h('b', { text: T('Elemental resistance', 'ต้านธาตุ') + ':' }));
        for (const el of ['fire', 'ice', 'lightning', 'poison', 'holy', 'dark']) { const v = Math.max(-0.5, Math.min(0.75, (pr[el] || 0) + base)); rr.append(h('span', { class: 'sg-cell', style: { borderLeftColor: EL_COLOR[el] }, text: `${el} ${v >= 0 ? '+' : ''}${Math.round(v * 100)}%` })); } body.append(rr); }
      { const ms = c.flags?.mastery, tr = []; for (const track of ['weapon', 'element']) for (const key of Object.keys(ms?.[track] || {})) { const pr = MS.progress(ms, track, key); tr.push(h('span', { class: 'sg-cell mastery-cell', title: `${pr.xp}${pr.next ? ' / ' + pr.next : ''}`, text: `${track === 'weapon' ? '⚔' : '✦'} ${key} ${T('rank', 'ขั้น')} ${pr.rank}/${MS.TRACK_MAX} (+${Math.round(pr.rank * MS.PERK_PER_RANK * 100)}%)` })); }
        body.append(h('div', { class: 'ds-row wrap res-row', id: 'mastery-row' }, h('b', { text: T('Mastery', 'ความชำนาญ') + ':' }), ...(tr.length ? tr : [h('span', { class: 'dim', text: T('Hit foes with a weapon type or element to train it.', 'โจมตีด้วยอาวุธหรือธาตุเพื่อฝึกความชำนาญ') })]))); }
      const eq = c.equip; const setCounts = {}; for (const s of SLOTS) { const i = eq.get(s); if (i) { const b = baseOf(i); if (b.set) setCounts[b.set] = (setCounts[b.set] || 0) + 1; } }
      if (Object.keys(setCounts).length) { const sb = h('div', { class: 'set-box' }, h('b', { text: ui.t('ui.sets') })); for (const sid in setCounts) { const set = (D().ITEM_SETS || []).find(x => x.id === sid); if (set) { sb.append(h('div', { class: 'tip-line', style: { color: '#ffe8a0' }, text: `${ui.name(set.name)} (${setCounts[sid]}/${set.pieces.length})` })); for (const n of [2, 4, 6]) { const bn = set.bonus?.[n]; if (!bn) continue; const on = setCounts[sid] >= n; sb.append(h('div', { class: 'tip-line' + (on ? '' : ' dim'), style: on ? { color: '#8f8' } : {}, text: `${on ? '✓' : '○'} ${n}: ` + Object.entries(bn).map(([k, v]) => `${ui.t('stat.' + k)} +${v}`).join(', ') + (n === 6 && set.special?.[6] ? ' · ★ ' + ui.name(set.special[6].desc) : '') })); } } } body.append(sb); }
      body.append(h('div', { class: 'ch-foot' }, h('span', { text: `${ui.t('ui.kills')}: ${g.stats.kills}` }), h('span', { text: `${ui.t('ui.playtime')}: ${Math.floor(c.playtime / 60)}m` }), h('span', { text: `${ui.t('ui.synergy')}: ${(() => { const sy = sd.synergy?.[c.cls]; return sy ? ui.name(sy.name) : '-'; })()}` })));
    }; render(); return render; } });

  // ---------- skills -----------------------------------------------------------------------------------------------
  const nm = o => (o?.[g.lang] || o?.en || '');
  ui.skillTip0 = ui.skillTip;
  ui.skillTip = sk => {
    const root = ui.skillTip0(sk); const st = g.skillMod?.(sk.id);
    if (sk.mech) { const sp = nm(sk.desc).split('Special:')[1]?.trim() || nm(sk.desc).split('พิเศษ:')[1]?.trim(); if (sp) root.append(h('div', { class: 'tip-line', style: { color: '#9fd' }, text: '◆ ' + sp })); }
    if (st) { const rk = masteryRank(st.xp || 0); root.append(h('div', { class: 'tip-line', text: `${T('Mastery', 'ความชำนาญ')} ${rk}/${MASTERY_XP.length - 1} (${st.xp || 0} ${T('casts', 'ครั้ง')})` })); if (st.br) root.append(h('div', { class: 'tip-line', style: { color: '#ffe8a0' }, text: `${nm(BRANCHES[st.br].name)} · ${nm(MUTATIONS.find(m => m.id === st.mut)?.name)}` })); }
    if (sk.unlock) root.append(h('div', { class: 'tip-line ' + (g.skillUnlockedFor(sk) ? '' : 'bad'), text: (g.skillUnlockedFor(sk) ? '✓ ' : '🔒 ') + g.skillUnlockText(sk) }));
    return root;
  };
  ui.register('skills', { title: 'win.skills', w: 860, build(body) {
    let tab = 'active', openEvo = null; const c = () => g.char; const startOf = id => (D().CLASS_DEFS[c().cls].startSkills || []).includes(id);
    const render = () => {
      body.innerHTML = ''; const D0 = D(); const list = D0.CLASS_SKILLS[c().cls] || D0.CLASS_SKILLS.filter?.(s => s.cls === c().cls) || [];
      const tabs = h('div', { class: 'ds-tabs' }); ['active', 'ultimate', 'movement', 'passive'].forEach(k => tabs.append(h('button', { class: 'ds-tab' + (tab === k ? ' on' : ''), text: `${ui.t('skilltype.' + k)} (${list.filter(x => x.type === k).length})`, onclick: () => { tab = k; render(); } })));
      const loads = h('div', { class: 'ds-row' }, h('span', { class: 'ds-meter', text: `${ui.t('ui.skillPoints')}: ${c().skillPoints}` }), ...[0, 1, 2].map(i => h('button', { class: 'ds-btn sm' + (c().activeLoadout === i ? ' on' : ''), text: ui.t('ui.loadout') + ' ' + (i + 1), onclick: () => { g.switchLoadout(i); render(); } })), h('button', { class: 'ds-btn sm', text: ui.t('ui.saveLoadout'), onclick: () => { c().loadouts[c().activeLoadout] = c().hotbar.map(x => x && { ...x }); ui.toast(ui.t('ui.saved')); } }), h('small', { text: T('[X] quick swap', '[X] สลับด่วน') }), h('button', { class: 'ds-btn sm', text: T('Sin skills', 'สกิลบาป') + ' [N]', onclick: () => ui.show('sin') }), h('button', { class: 'ds-btn sm danger', text: `${T('Reset skills', 'รีเซ็ตสกิล')} ◈${50 * c().lvl}`, disabled: c().gold < 50 * c().lvl || !Object.keys(c().skills).some(id => c().skills[id] > (startOf(id) ? 1 : 0)), onclick: () => ui.confirm(T('Refund all skill points (start skills stay at Lv 1)? Costs ', 'คืนแต้มสกิลทั้งหมด (สกิลเริ่มต้นคง Lv 1)? ราคา ') + '◈' + 50 * c().lvl, () => { const ch = c(); if (ch.gold < 50 * ch.lvl) return; ch.gold -= 50 * ch.lvl; for (const id of Object.keys(ch.skills)) { const lv = ch.skills[id] || 0; if (startOf(id)) { ch.skillPoints += Math.max(0, lv - 1); ch.skills[id] = 1; } else { ch.skillPoints += lv; delete ch.skills[id]; ch.hotbar = ch.hotbar.map(x => x && x.t === 'skill' && x.id === id ? null : x); } } g.recalc(); render(); ui.refreshAll(); }, { danger: true }) }));
      const pr = c().flags.presets || {}; const presets = h('div', { class: 'ds-row' }, h('b', { text: T('Activity presets', 'พรีเซ็ตกิจกรรม') }), ...[['farming', 'Farming', 'ฟาร์ม'], ['boss', 'Boss', 'บอส'], ['pvp', 'PvP', 'PvP']].map(([k, en, th]) => h('span', { class: 'ds-row' }, h('button', { class: 'ds-btn sm' + (c().flags.presetActive === k ? ' on' : ''), text: T(en, th), disabled: !pr[k], title: T('Apply (V cycles)', 'ใช้ (V สลับ)'), onclick: () => { g.applyPreset(k); render(); } }), h('button', { class: 'ds-btn sm', text: '💾', title: T('Save current hotbar into this preset', 'บันทึกแถบลัดปัจจุบันลงพรีเซ็ตนี้'), onclick: () => { g.savePreset(k); ui.toast(T('Preset saved: ', 'บันทึกพรีเซ็ต: ') + k); render(); } }))));
      const grid = h('div', { class: 'sk-grid' });
      list.filter(s => (tab === 'active' ? s.type === 'active' : s.type === tab)).sort((a, b) => (a.lvlReq || 0) - (b.lvlReq || 0)).forEach(sk => grid.append(skillCell(sk)));
      const hb = h('div', { class: 'sk-hotbar' }, h('span', { text: ui.t('ui.hotbarHint') })); c().hotbar.forEach((e, i) => { const b = h('button', { class: 'ds-slot hb sm', title: String((i + 1) % 10), onclick: () => { c().hotbar[i] = null; render(); }, 'aria-label': 'Clear slot ' + (i + 1) }); const ic = g.hud?.iconFor(e); if (ic) { const cv = h('canvas', { width: 32, height: 32 }); cv.getContext('2d').drawImage(ic, 0, 0); b.append(cv); } b.append(h('span', { class: 'key', text: (i + 1) % 10 })); hb.append(b); });
      const sinList = D0.SIN_SKILLS?.[c().sin] || D0.SIN_SKILLS?.filter?.(s => s.sin === c().sin) || []; const sinBox = h('div', { class: 'sin-sec' }, h('b', { style: { color: g.sinColor() }, text: `${T('SIN SKILLS', 'สกิลบาป')}: ${nm(D0.SIN_DEFS[c().sin].name).toUpperCase()} (${T('separate from class skills', 'แยกจากสกิลคลาส')})` }), h('div', { class: 'ds-row wrap' }, ...sinList.map(sk => { const lv = c().sinSkills[sk.id] || 0; const cv = h('canvas', { width: 32, height: 32 }); cv.getContext('2d').drawImage(g.art.skillIcon(sk, 32), 0, 0); const b = h('button', { class: 'ds-slot hb sm' + (lv ? '' : ' planned'), onclick: () => ui.show('sin') }, cv, h('span', { class: 'key', text: lv || '' })); ui.tipOn(b, () => ui.skillTip(sk)); return b; })));
      body.append(tabs, loads, presets, grid); body.append(sinBox); if (openEvo) body.append(evoPanel(openEvo)); body.append(hb);
    };
    const evoPanel = id => {
      const sk = g.getSkill(id), st = g.skillMod(id) || { xp: 0 }, rk = masteryRank(st.xp || 0); const box = h('div', { class: 'sin-sec' }, h('b', { text: `${nm(sk.name)} — ${T('Mastery', 'ความชำนาญ')} ${rk}/${MASTERY_XP.length - 1}` }), h('div', { class: 'ds-bar' }, h('div', { class: 'ds-bar-fill', style: { width: Math.min(100, ((st.xp || 0) - MASTERY_XP[rk]) / Math.max(1, ((MASTERY_XP[rk + 1] ?? MASTERY_XP[rk] + 1) - MASTERY_XP[rk])) * 100) + '%' } }), h('span', { class: 'ds-bar-text', text: (st.xp || 0) + ' ' + T('casts', 'ครั้ง') })));
      box.append(h('div', { class: 'tip-desc', text: T(`Each mastery rank: +4% damage, -2% cooldown. Evolve at rank ${EVOLVE_RANK} (skill Lv 3+, ${EVOLVE_COST_SP} skill points) to choose a branch and roll a mutation.`, `แต่ละขั้น: +4% ดาเมจ, -2% คูลดาวน์ วิวัฒนาการที่ขั้น ${EVOLVE_RANK} (สกิล Lv 3+, ใช้ ${EVOLVE_COST_SP} แต้ม) เลือกสาขาและสุ่มมิวเทชัน`) }));
      if (st.br) { const mu = MUTATIONS.find(m => m.id === st.mut); box.append(h('div', { class: 'tip-line', style: { color: '#ffe8a0' }, text: `${T('Branch', 'สาขา')}: ${nm(BRANCHES[st.br].name)} — ${nm(BRANCHES[st.br].desc)}` }), h('div', { class: 'tip-line', text: `${T('Mutation', 'มิวเทชัน')}: ${nm(mu?.name)} — ${nm(mu?.desc)}` }), h('button', { class: 'ds-btn sm', text: `${T('Re-roll mutation', 'สุ่มมิวเทชันใหม่')} (${MUTATE_COST_MATS} ${T('Sin Essence', 'แก่นบาป')})`, disabled: (c().materials?.['sinmat_' + c().sin] || 0) < MUTATE_COST_MATS, onclick: () => { g.rerollMutation(id); render(); } })); }
      else { const row = h('div', { class: 'ds-row wrap' }); for (const k in BRANCHES) row.append(h('button', { class: 'ds-btn sm', text: `${nm(BRANCHES[k].name)}: ${nm(BRANCHES[k].desc)}`, disabled: !g.canEvolve(id), onclick: () => { g.evolveSkill(id, k); render(); } })); box.append(row); }
      box.append(h('button', { class: 'ds-btn sm', text: T('Close', 'ปิด'), onclick: () => { openEvo = null; render(); } })); return box;
    };
    const skillCell = sk => {
      const lv = g.skillLevel(sk.id), learned = lv > 0, avail = c().lvl >= (sk.lvlReq || 1); const req = (sk.tree?.requires || []).filter(r => !g.skillLevel(r)); const lockedByReq = req.length > 0; const lockedUnlock = !g.skillUnlockedFor(sk);
      const ic = g.art.skillIcon(sk, 32); const cv = h('canvas', { width: 32, height: 32 }); cv.getContext('2d').drawImage(ic, 0, 0); const st = g.skillMod(sk.id); const rk = masteryRank(st?.xp || 0);
      const cell = h('div', { class: 'sk-cell' + (learned ? ' learned' : '') + (!avail || lockedByReq || lockedUnlock ? ' locked' : '') + (sk.status === 'planned' ? ' planned' : '') }, cv, h('div', { class: 'sk-info' }, h('b', { text: ui.name(sk.name) }), h('small', { text: `Lv ${sk.lvlReq || 1} · ${sk.status === 'implemented' ? '●' : sk.status === 'prototype' ? '◐' : '○'} ${lv ? ' · ' + ui.t('ui.skLv') + ' ' + lv : ''}${rk ? ' · ★' + rk : ''}${st?.br ? ' · ' + nm(BRANCHES[st.br].name) : ''}${lockedUnlock ? ' · 🔒' + g.skillUnlockText(sk) : ''}` })));
      const acts = h('div', { class: 'sk-act' });
      if (!learned) acts.append(h('button', { class: 'ds-btn sm', text: ui.t('ui.learn'), disabled: !avail || lockedByReq || lockedUnlock || c().skillPoints < 1 || sk.status === 'planned', onclick: () => { c().skillPoints--; c().skills[sk.id] = 1; g.recalc(); render(); ui.refreshAll(); } }));
      else { const cost = g.skillUpgradeCost(sk.id); acts.append(h('button', { class: 'ds-btn sm', text: '▲', title: `${ui.t('ui.upgrade')}: 1 SP + ${cost}◈`, disabled: c().skillPoints < 1 || lv >= 10 || c().gold < cost, onclick: () => { g.upgradeSkill(sk.id); render(); } })); if (sk.type !== 'passive') { acts.append(h('button', { class: 'ds-btn sm', text: '★', title: T('Mastery / evolution', 'ความชำนาญ / วิวัฒนาการ'), onclick: () => { openEvo = sk.id; render(); } })); acts.append(h('button', { class: 'ds-btn sm', text: ui.t('ui.equip'), onclick: () => { const free = c().hotbar.findIndex(x => !x); const i = free >= 0 ? free : 9; c().hotbar = c().hotbar.map(x => x && x.t === 'skill' && x.id === sk.id ? null : x); c().hotbar[i] = { t: 'skill', id: sk.id }; render(); } })); } }
      cell.append(acts); ui.tipOn(cell, () => { const t = ui.skillTip(sk); if (lockedByReq) t.append(h('div', { class: 'tip-line bad', text: ui.t('ui.requires') + ': ' + req.map(r => ui.name(D().SKILL_BY_ID[r]?.name) || r).join(', ') })); return t; }); return cell;
    };
    render(); return render; } });

  // ---------- sin menu -----------------------------------------------------------------------------------------------
  ui.register('sin', { title: 'win.sin', w: 760, build(body) {
    const c = () => g.char;
    const render = () => {
      body.innerHTML = ''; const sd = D().SIN_DEFS[c().sin]; const col = g.sinColor(); const cls = D().CLASS_DEFS[c().cls];
      const head = h('div', { class: 'sin-head', style: { borderColor: col } }, h('canvas', { width: 48, height: 48, class: 'sin-glyph' }), h('div', null, h('h3', { style: { color: col }, text: ui.name(sd.name) }), h('p', { text: ui.name(sd.desc) })));
      const gl = head.querySelector('canvas'); const gi = g.art.sinIcon(c().sin, 48); if (gi) gl.getContext('2d').drawImage(gi, 0, 0);
      body.append(head);
      const bl = h('div', { class: 'sin-sec' }, h('b', { text: ui.t('ui.blessing') + ' (' + ui.t('ui.permanent') + ')' })); for (const k in sd.blessing) { if (k === 'special') bl.append(h('div', { class: 'tip-line', text: '★ ' + ui.name(sd.blessing.special.desc || sd.blessing.special.name) })); else if (typeof sd.blessing[k] === 'number') bl.append(h('div', { class: 'tip-line', text: `${ui.t('stat.' + k)} +${sd.blessing[k] < 1 && sd.blessing[k] > -1 ? Math.round(sd.blessing[k] * 1000) / 10 + '%' : sd.blessing[k]}` })); } body.append(bl);
      const tf = sd.transformation; body.append(h('div', { class: 'sin-sec' }, h('b', { text: ui.t('ui.transformation') + ' [R]' }), h('div', { class: 'tip-line', text: ui.name(tf?.name) + ' · ' + (tf?.dur || 15) + 's' }), h('div', { class: 'tip-desc', text: ui.t('ui.tfHint') }), h('div', { class: 'ds-bar' }, h('div', { class: 'ds-bar-fill sin', style: { width: g.sinGauge + '%', background: col } }), h('span', { class: 'ds-bar-text', text: Math.floor(g.sinGauge) + '%' }))));
      const sy = sd.synergy?.[c().cls]; if (sy) body.append(h('div', { class: 'sin-sec' }, h('b', { text: ui.t('ui.synergy') + ': ' + ui.name(sy.name) }), h('div', { class: 'tip-desc', text: ui.name(sy.desc) })));
      body.append(h('div', { class: 'ds-meter', text: `${ui.t('ui.sinLevel')} ${c().sinLvl} · EXP ${Math.floor(c().sinExp)} · ${ui.t('ui.sinPoints')}: ${c().sinPoints || 0}` }));
      const list = (D().SIN_SKILLS?.[c().sin] || D().SIN_SKILLS?.filter?.(s => s.sin === c().sin) || []); const grid = h('div', { class: 'sk-grid' });
      const mats = c().materials?.['sinmat_' + c().sin] || 0; body.append(h('div', { class: 'ds-meter', text: `${ui.t('sin.materials')}: ${mats} ${T('Sin Essence (bosses, mini-bosses, dungeons)', 'แก่นบาป (บอส มินิบอส ดันเจี้ยน)')}` }), h('div', { class: 'tip-desc', text: T('Sin Chain: cast a class skill then a sin skill (or the reverse) within 3s: +12% damage per link, finisher at 3 links.', 'คอมโบบาป: ร่ายสกิลคลาสแล้วสกิลบาป (หรือกลับกัน) ภายใน 3 วิ +12% ต่อลิงก์ ฟินิชเชอร์ที่ 3 ลิงก์') }));
      list.forEach(sk => { const lv = c().sinSkills[sk.id] || 0, avail = c().sinLvl >= (sk.lvlReq || 1); const cv = h('canvas', { width: 32, height: 32 }); cv.getContext('2d').drawImage(g.art.skillIcon(sk, 32), 0, 0); const reqS = (sk.tree?.requires || []).filter(r => !(c().sinSkills[r] > 0)); const cell = h('div', { class: 'sk-cell' + (lv ? ' learned' : '') + (!avail || reqS.length ? ' locked' : '') + (sk.status === 'planned' ? ' planned' : '') }, cv, h('div', { class: 'sk-info' }, h('b', { text: ui.name(sk.name) }), h('small', { text: `T${sk.tree?.tier || 1} · ${ui.t('ui.sinLevel')} ${sk.lvlReq || 1} · ${sk.status === 'implemented' ? '●' : sk.status === 'prototype' ? '◐' : '○'}${lv ? ' · ' + ui.t('ui.skLv') + ' ' + lv : ''}${reqS.length ? ' · ⇠ ' + reqS.map(r => ui.name(D().SKILL_BY_ID[r]?.name)).join(' + ') : ''}` })));
        const acts = h('div', { class: 'sk-act' }); if (!lv) acts.append(h('button', { class: 'ds-btn sm', text: ui.t('ui.learn'), disabled: !avail || reqS.length > 0 || !(c().sinPoints > 0) || sk.status === 'planned', onclick: () => { c().sinPoints--; c().sinSkills[sk.id] = 1; g.recalc(); render(); } })); else { acts.append(h('button', { class: 'ds-btn sm', text: '▲', title: `${ui.t('ui.upgrade')}: ${SIN_UPGRADE_COST(lv)} ${T('Sin Essence', 'แก่นบาป')}`, disabled: lv >= SIN_SKILL_MAX || mats < SIN_UPGRADE_COST(lv), onclick: () => { g.upgradeSinSkill(sk.id); render(); } })); } if (lv && sk.type !== 'passive') acts.append(h('button', { class: 'ds-btn sm', text: ui.t('ui.equip'), onclick: () => { const free = c().hotbar.findIndex(x => !x); const i = free >= 0 ? free : 9; c().hotbar[i] = { t: 'skill', id: sk.id }; render(); } })); cell.append(acts); ui.tipOn(cell, () => ui.skillTip(sk)); grid.append(cell); });
      body.append(h('b', { text: ui.t('ui.sinSkills') }), grid);
    }; render(); return render; } });

  // ---------- status & element guide (glossary of debuffs, sin statuses, elemental reactions, rarities) ----------------
  const STATUS_INFO = {
    burn: ['Burn', 'เผาไหม้', 'Fire damage over time.', 'ความเสียหายไฟต่อเนื่อง'], poison: ['Poison', 'พิษ', 'Poison damage over time.', 'ความเสียหายพิษต่อเนื่อง'], bleed: ['Bleed', 'เลือดไหล', 'Physical damage over time.', 'ความเสียหายกายภาพต่อเนื่อง'],
    slow: ['Slow', 'ช้าลง', 'Reduces movement speed by up to 45%.', 'ลดความเร็วเดินสูงสุด 45%'], freeze: ['Freeze', 'แช่แข็ง', 'Cannot act. Fire melts it, earth shatters it.', 'ขยับไม่ได้ ไฟละลาย ดินทุบแตก'], stun: ['Stun', 'มึนงง', 'Cannot act for a short time.', 'ขยับไม่ได้ชั่วครู่'],
    root: ['Root', 'ตรึงเท้า', 'Cannot move but can still attack.', 'เดินไม่ได้แต่ยังโจมตีได้'], fear: ['Fear', 'หวาดกลัว', 'Flees in panic. Holy damage purges it.', 'วิ่งหนีด้วยความกลัว พลังศักดิ์สิทธิ์กำจัดได้'], silence: ['Silence', 'ผนึกเวท', 'Cannot cast skills. Arcane overloads it.', 'ร่ายสกิลไม่ได้ อาร์เคนทำให้โอเวอร์โหลด'], blind: ['Blind', 'มืดบอด', 'Attacks often miss.', 'โจมตีพลาดบ่อย'],
    humbled: ['Humbled (Pride)', 'ถ่อมตน (หยิ่ง)', 'Takes +15% damage.', 'รับดาเมจเพิ่ม 15%'], plundered: ['Plundered (Greed)', 'ถูกปล้น (โลภ)', 'Drops +40% gold when killed.', 'ดรอปทองเพิ่ม 40% เมื่อตาย'], enthralled: ['Enthralled (Lust)', 'ถูกตรึงใจ (ราคะ)', 'Deals 40% less damage.', 'สร้างดาเมจน้อยลง 40%'],
    envied: ['Envied (Envy)', 'ถูกริษยา (ริษยา)', 'Heals you for 3% of your hits.', 'ฟื้นฟูคุณ 3% ของการโจมตี'], devoured: ['Devoured (Gluttony)', 'ถูกกลืน (ตะกละ)', 'Loses 3% max HP/s, feeding you.', 'เสีย 3% HP สูงสุดต่อวินาที ป้อนให้คุณ'], vengeance: ['Wrath Curse (Wrath)', 'คำสาปโกรธา (โกรธ)', 'Explodes on death.', 'ระเบิดเมื่อตาย'], torpor: ['Torpor (Sloth)', 'เฉื่อยชา (เกียจคร้าน)', '-35% speed, deals 20% less.', 'ช้าลง 35% ดาเมจน้อยลง 20%'],
  };
  ui.register('statusguide', { title: 'win.statusguide', w: 720, build(body) {
    const render = () => {
      body.innerHTML = '';
      const mine = Object.keys(g.player?.status || {}).filter(k => g.player.status[k]);
      body.append(h('div', { class: 'ds-meter', text: T('Active on you: ', 'สถานะบนตัวคุณ: ') + (mine.length ? mine.map(k => (STATUS_INFO[k] || [k, k])[g.lang === 'th' ? 1 : 0]).join(', ') : T('none', 'ไม่มี')) }));
      body.append(h('b', { text: T('STATUS EFFECTS // สถานะผิดปกติ', 'สถานะผิดปกติ // STATUS EFFECTS') }));
      const grid = h('div', { class: 'sg-grid' });
      for (const k of Object.keys(STATUS_COLORS)) { const i = STATUS_INFO[k]; if (!i) continue; grid.append(h('div', { class: 'sg-cell', style: { borderLeftColor: STATUS_COLORS[k] } }, h('b', { style: { color: STATUS_COLORS[k] }, text: T(i[0], i[1]) }), h('small', { text: T(i[2], i[3]) }))); }
      body.append(grid, h('b', { text: T('ELEMENTAL REACTIONS // ปฏิกิริยาธาตุ', 'ปฏิกิริยาธาตุ // ELEMENTAL REACTIONS') }));
      const rg = h('div', { class: 'sg-grid' });
      for (const [el, st, id, mul] of REACTIONS) rg.append(h('div', { class: 'sg-cell', style: { borderLeftColor: EL_COLOR[el] || '#999' } }, h('b', { text: T(...(REACTION_NAME[id] || [id, id])) + ' +' + Math.round((mul - 1) * 100) + '%' }), h('small', { text: `${el} + ${st}` })));
      body.append(rg, h('b', { text: T('RARITIES // ระดับความหายาก', 'ระดับความหายาก // RARITIES') }));
      const rr = h('div', { class: 'sg-grid' }); RNAME.forEach((n, i) => rr.append(h('div', { class: 'sg-cell', style: { borderLeftColor: RCOL[i] } }, h('b', { style: { color: RCOL[i] }, text: `${i + 1}. ${n.en} // ${n.th}` }))));
      body.append(rr, h('small', { class: 'hint', text: T('Defense also reduces damage; resist (RES) lowers elemental damage up to 75%.', 'ค่าป้องกันลดดาเมจ ค่าต้านธาตุ (RES) ลดดาเมจธาตุสูงสุด 75%') }));
    }; render(); return render; } });
}
