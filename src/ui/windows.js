// Core gameplay windows: inventory/equipment, character stats, skills + loadouts, sin menu.
import { h, RCOL, RNAME } from './core.js';
import { getGameData } from '../systems/data.js';
import { describeItem, itemPower } from '../systems/loot.js';
import { SLOTS } from '../systems/inventory.js';
import { POINTS_PER_LEVEL } from '../systems/stats.js';
import { BRANCHES, MUTATIONS, MASTERY_XP, masteryRank, EVOLVE_RANK, EVOLVE_COST_SP, MUTATE_COST_MATS, SIN_UPGRADE_COST, SIN_SKILL_MAX } from '../data/skill-mods.js';

const STAT_ROWS = [['atk', 0], ['matk', 0], ['def', 0], ['mdef', 0], ['hp', 0], ['mp', 0], ['crit', 1], ['critDmg', 1], ['aspd', 1], ['cspd', 1], ['eva', 1], ['block', 1], ['res', 1], ['cdr', 1], ['mspd', 1], ['lifesteal', 1]];
const SLOT_LABEL = { weapon: 'Weapon', helmet: 'Helmet', armor: 'Armor', gloves: 'Gloves', boots: 'Boots', belt: 'Belt', ring1: 'Ring', ring2: 'Ring', amulet: 'Amulet' };

export function installWindows(ui) {
  const g = ui.g, D = () => getGameData();
  const baseOf = inst => D().ITEM_BY_ID[inst.id] || {};
  const iname = inst => ui.name(baseOf(inst).name) || inst.id;

  ui.itemTip = (inst, cmp) => {
    const b = baseOf(inst); const root = h('div', { class: 'tip-item' });
    root.append(h('div', { class: 'tip-name', style: { color: RCOL[inst.rarity || 0] }, text: iname(inst) + (inst.enh ? ' +' + inst.enh : '') }), h('div', { class: 'tip-sub', text: `${ui.name(RNAME[inst.rarity || 0])} · ${ui.t('type.' + b.type)} · Lv ${inst.lvl || b.lvl || 1}${b.weaponType ? ' · ' + b.weaponType : ''}` }));
    let lines = []; try { lines = describeItem(inst, g.lang, D()) || []; } catch (e) { lines = []; }
    for (const l of lines.slice(1)) root.append(h('div', { class: 'tip-line', text: l }));
    if (b.desc) root.append(h('div', { class: 'tip-desc', text: ui.name(b.desc) }));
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
    document.querySelectorAll('.ds-ctx').forEach(n => n.remove()); const m = h('div', { class: 'ds-ctx', role: 'menu', style: { position: 'fixed', left: Math.min(e.clientX, innerWidth - 190) + 'px', top: Math.min(e.clientY, innerHeight - 30 - items.length * 30) + 'px', zIndex: 99999, minWidth: '170px', background: '#14101c', border: '1px solid #6b5a8a', padding: '3px', boxShadow: '0 4px 14px #000a' } });
    const close = () => { m.remove(); removeEventListener('mousedown', away, true); removeEventListener('keydown', esc, true); };
    const away = ev => { if (!m.contains(ev.target)) close(); }, esc = ev => { if (ev.key === 'Escape') close(); };
    items.forEach(it => m.append(h('button', { class: 'ds-btn sm' + (it.danger ? ' danger' : ''), role: 'menuitem', style: { display: 'block', width: '100%', textAlign: 'left', margin: '1px 0' }, text: it.text, disabled: !!it.disabled, onclick: () => { close(); it.fn(); } })));
    document.body.append(m); setTimeout(() => { addEventListener('mousedown', away, true); addEventListener('keydown', esc, true); }, 0);
  };
  // ---------- inventory + equipment --------------------------------------------------------------------------------
  ui.register('inventory', { title: 'win.inventory', w: 820, build(body) {
    let sel = -1, filter = '', search = ''; const c = () => g.char;
    const grid = h('div', { class: 'inv-grid', role: 'grid' }), eqEl = h('div', { class: 'eq-grid' }), info = h('div', { class: 'inv-info' }), bar = h('div', { class: 'inv-bar ds-row' });
    const si = h('input', { class: 'ds-input', placeholder: ui.t('ui.search'), 'aria-label': 'Search', oninput: e => { search = e.target.value; render(); } });
    const tabs = h('div', { class: 'ds-tabs' }); const cats = ['all', 'equipment', 'potion', 'material', 'misc'];
    const catOf = b => ['weapon', 'helmet', 'armor', 'gloves', 'boots', 'belt', 'ring', 'amulet'].includes(b.type) ? 'equipment' : ['potion', 'food'].includes(b.type) ? 'potion' : ['material', 'ore'].includes(b.type) ? 'material' : 'misc';
    cats.forEach(k => tabs.append(h('button', { class: 'ds-tab' + (k === filter || (k === 'all' && !filter) ? ' on' : ''), text: ui.t('cat.' + k), onclick: () => { filter = k === 'all' ? '' : k; tabs.querySelectorAll('.ds-tab').forEach(t => t.classList.remove('on')); event.target.classList.add('on'); render(); } })));
    const sortB = h('button', { class: 'ds-btn', text: ui.t('ui.sort'), onclick: () => { c().inv.sort('type'); render(); } });
    const slotEl = (inst, onclick, extra = {}) => { const b = h('button', { class: 'ds-slot inv-slot' + (extra.cls || ''), 'data-r': inst?.rarity ?? '', onclick, oncontextmenu: extra.ctx }); if (inst) { const base = baseOf(inst); const ic = g.art.icon(base, inst, 32); const cv = h('canvas', { width: 32, height: 32 }); cv.getContext('2d').drawImage(ic, 0, 0, 32, 32); b.style.setProperty('--rc', RCOL[inst.rarity || 0]); b.classList.add('has'); b.append(cv); if (inst.qty > 1) b.append(h('span', { class: 'cnt', text: inst.qty })); if (inst.enh) b.append(h('span', { class: 'enh', text: '+' + inst.enh })); if (extra.locked) b.append(h('span', { class: 'lock', text: '🔒' })); ui.tipOn(b, () => ui.itemTip(inst, extra.cmp)); } else if (extra.label) b.append(h('span', { class: 'slot-label', text: extra.label })); return b; };
    const render = () => {
      const inv = c().inv; grid.innerHTML = ''; const matches = new Set(search ? inv.find(search, g.lang) : []);
      inv.slots.forEach((inst, i) => { if (inst) { const b = baseOf(inst); if (filter && catOf(b) !== filter) { grid.append(h('div', { class: 'ds-slot inv-slot dim' })); return; } if (search && !matches.has(i)) { grid.append(h('div', { class: 'ds-slot inv-slot dim' })); return; } }
        const cmpItem = inst && slotFor(inst) ? c().equip.get(slotFor(inst)) : null; grid.append(slotEl(inst, () => { sel = sel === i ? -1 : i; showInfo(); render(); }, { cls: sel === i ? ' sel' : '', locked: inst && inv.isLocked(i), cmp: cmpItem, ctx: e => { e.preventDefault(); if (inst) { sel = i; showInfo(); itemMenu(e, i); } } })); });
      eqEl.innerHTML = ''; for (const s of SLOTS) { const inst = c().equip.get(s); eqEl.append(h('div', { class: 'eq-cell eq-' + s }, slotEl(inst, () => { if (inst) { const r = unequip(s); render(); } }, { label: SLOT_LABEL[s][0], cls: ' eq', ctx: e => { e.preventDefault(); if (inst) ui.ctxMenu(e, [{ text: ui.t('ui.unequip') !== 'ui.unequip' ? ui.t('ui.unequip') : (g.lang === 'th' ? 'ถอด' : 'Unequip'), fn: () => { unequip(s); render(); } }]); } }), h('small', { text: ui.t('slot.' + s) }))); }
      const wt = inv.totalWeight(); bar.innerHTML = ''; bar.append(h('span', { class: 'ds-meter', text: `${ui.t('ui.weight')} ${wt}/${inv.maxWeight}` }), h('span', { class: 'ds-meter', text: `${ui.t('ui.slots')} ${inv.size - inv.freeSlots()}/${inv.size}` }), h('span', { class: 'ds-meter gold', text: '◈ ' + c().gold }));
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
    body.append(h('div', { class: 'inv-layout' }, h('div', { class: 'inv-left' }, h('div', { class: 'ds-row' }, tabs, si, sortB), grid, bar), h('div', { class: 'inv-right' }, eqEl, info)));
    render(); return render;
  } });

  // ---------- character ---------------------------------------------------------------------------------------------
  ui.register('character', { title: 'win.character', w: 560, build(body) {
    const render = () => {
      body.innerHTML = ''; const c = g.char, st = c.stats; if (!st) return; const cd = D().CLASS_DEFS[c.cls], sd = D().SIN_DEFS[c.sin];
      body.append(h('div', { class: 'ch-head' }, h('b', { text: c.name }), h('span', { text: ` Lv ${c.lvl} ${ui.name(cd.name)} · ${ui.name(sd.name)}` })), h('div', { class: 'ds-meter', text: `${ui.t('ui.points')}: ${c.points || 0}` }));
      const attrs = h('div', { class: 'attr-grid' }); for (const k of ['str', 'dex', 'int', 'vit']) { const row = h('div', { class: 'attr-row' }, h('span', { class: 'attr-name', text: ui.t('stat.' + k) }), h('b', { text: Math.round(st[k]) }), h('button', { class: 'ds-btn sm', text: '+', 'aria-label': 'Add ' + k, disabled: !(c.points > 0), onclick: () => { c.alloc[k]++; c.points--; g.recalc(); ui.refreshAll(); } })); ui.tipOn(row, () => h('div', null, ui.t('tip.' + k))); attrs.append(row); } body.append(attrs);
      const sg = h('div', { class: 'stat-grid' }); for (const [k, pct] of STAT_ROWS) { const v = st[k] ?? 0; const row = h('div', { class: 'stat-row' }, h('span', { text: ui.t('stat.' + k) }), h('b', { text: pct ? (k === 'aspd' || k === 'cspd' || k === 'mspd' ? Math.round(v * 100) + '%' : (v * 100).toFixed(1) + '%') : Math.round(v) })); ui.tipOn(row, () => { const src = st._sources || {}; const w = h('div', null, h('b', { text: ui.t('stat.' + k) }), h('div', { class: 'tip-desc', text: ui.t('tip.' + k) })); for (const s in src) if (src[s][k]) w.append(h('div', { class: 'tip-line', text: s + ': ' + (Math.round(src[s][k] * 1000) / 1000) })); return w; }); sg.append(row); } body.append(sg);
      const eq = c.equip; const setCounts = {}; for (const s of SLOTS) { const i = eq.get(s); if (i) { const b = baseOf(i); if (b.set) setCounts[b.set] = (setCounts[b.set] || 0) + 1; } }
      if (Object.keys(setCounts).length) { const sb = h('div', { class: 'set-box' }, h('b', { text: ui.t('ui.sets') })); for (const sid in setCounts) { const set = (D().ITEM_SETS || []).find(x => x.id === sid); if (set) sb.append(h('div', { class: 'tip-line', text: `${ui.name(set.name)} (${setCounts[sid]}/${set.pieces.length})` })); } body.append(sb); }
      body.append(h('div', { class: 'ch-foot' }, h('span', { text: `${ui.t('ui.kills')}: ${g.stats.kills}` }), h('span', { text: `${ui.t('ui.playtime')}: ${Math.floor(c.playtime / 60)}m` }), h('span', { text: `${ui.t('ui.synergy')}: ${(() => { const sy = sd.synergy?.[c.cls]; return sy ? ui.name(sy.name) : '-'; })()}` })));
    }; render(); return render; } });

  // ---------- skills -----------------------------------------------------------------------------------------------
  const T = (en, th) => (g.lang === 'th' ? th : en);
  const nm = o => (o?.[g.lang] || o?.en || '');
  ui.skillTip0 = ui.skillTip;
  ui.skillTip = sk => {
    const root = ui.skillTip0(sk); const st = g.skillMod?.(sk.id);
    if (sk.mech) root.append(h('div', { class: 'tip-line', style: { color: '#9fd' }, text: '◆ ' + nm(sk.desc).split('Special:')[1]?.trim() || nm(sk.desc).split('พิเศษ:')[1]?.trim() || '' }));
    if (st) { const rk = masteryRank(st.xp || 0); root.append(h('div', { class: 'tip-line', text: `${T('Mastery', 'ความชำนาญ')} ${rk}/${MASTERY_XP.length - 1} (${st.xp || 0} ${T('casts', 'ครั้ง')})` })); if (st.br) root.append(h('div', { class: 'tip-line', style: { color: '#ffe8a0' }, text: `${nm(BRANCHES[st.br].name)} · ${nm(MUTATIONS.find(m => m.id === st.mut)?.name)}` })); }
    if (sk.unlock) root.append(h('div', { class: 'tip-line ' + (g.skillUnlockedFor(sk) ? '' : 'bad'), text: (g.skillUnlockedFor(sk) ? '✓ ' : '🔒 ') + g.skillUnlockText(sk) }));
    return root;
  };
  ui.register('skills', { title: 'win.skills', w: 860, build(body) {
    let tab = 'active', openEvo = null; const c = () => g.char;
    const render = () => {
      body.innerHTML = ''; const D0 = D(); const list = D0.CLASS_SKILLS[c().cls] || D0.CLASS_SKILLS.filter?.(s => s.cls === c().cls) || [];
      const tabs = h('div', { class: 'ds-tabs' }); ['active', 'ultimate', 'movement', 'passive'].forEach(k => tabs.append(h('button', { class: 'ds-tab' + (tab === k ? ' on' : ''), text: ui.t('skilltype.' + k), onclick: () => { tab = k; render(); } })));
      const loads = h('div', { class: 'ds-row' }, h('span', { class: 'ds-meter', text: `${ui.t('ui.skillPoints')}: ${c().skillPoints}` }), ...[0, 1, 2].map(i => h('button', { class: 'ds-btn sm' + (c().activeLoadout === i ? ' on' : ''), text: ui.t('ui.loadout') + ' ' + (i + 1), onclick: () => { g.switchLoadout(i); render(); } })), h('button', { class: 'ds-btn sm', text: ui.t('ui.saveLoadout'), onclick: () => { c().loadouts[c().activeLoadout] = c().hotbar.map(x => x && { ...x }); ui.toast(ui.t('ui.saved')); } }), h('small', { text: T('[X] quick swap', '[X] สลับด่วน') }));
      const pr = c().flags.presets || {}; const presets = h('div', { class: 'ds-row' }, h('b', { text: T('Activity presets', 'พรีเซ็ตกิจกรรม') }), ...[['farming', 'Farming', 'ฟาร์ม'], ['boss', 'Boss', 'บอส'], ['pvp', 'PvP', 'PvP']].map(([k, en, th]) => h('span', { class: 'ds-row' }, h('button', { class: 'ds-btn sm' + (c().flags.presetActive === k ? ' on' : ''), text: T(en, th), disabled: !pr[k], title: T('Apply (V cycles)', 'ใช้ (V สลับ)'), onclick: () => { g.applyPreset(k); render(); } }), h('button', { class: 'ds-btn sm', text: '💾', title: T('Save current hotbar into this preset', 'บันทึกแถบลัดปัจจุบันลงพรีเซ็ตนี้'), onclick: () => { g.savePreset(k); ui.toast(T('Preset saved: ', 'บันทึกพรีเซ็ต: ') + k); render(); } }))));
      const grid = h('div', { class: 'sk-grid' });
      list.filter(s => (tab === 'active' ? s.type === 'active' : s.type === tab)).sort((a, b) => (a.lvlReq || 0) - (b.lvlReq || 0)).forEach(sk => grid.append(skillCell(sk)));
      const hb = h('div', { class: 'sk-hotbar' }, h('span', { text: ui.t('ui.hotbarHint') })); c().hotbar.forEach((e, i) => { const b = h('button', { class: 'ds-slot hb sm', title: String((i + 1) % 10), onclick: () => { c().hotbar[i] = null; render(); }, 'aria-label': 'Clear slot ' + (i + 1) }); const ic = g.hud?.iconFor(e); if (ic) { const cv = h('canvas', { width: 32, height: 32 }); cv.getContext('2d').drawImage(ic, 0, 0); b.append(cv); } b.append(h('span', { class: 'key', text: (i + 1) % 10 })); hb.append(b); });
      body.append(tabs, loads, presets, grid); if (openEvo) body.append(evoPanel(openEvo)); body.append(hb);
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
}
