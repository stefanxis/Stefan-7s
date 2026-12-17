// Concept 27: admin menu and dev tools (/gm0123 is only the UI trigger; every action goes through AdminService: auth, audit, confirm).
import { CATEGORIES } from '../systems/admin.js';

export function installAdminUI(c2) {
  const { ui, g, h, D, tx, nm } = c2; const d = ui.windows.admin; if (!d) return;
  d.w = 960;
  d.build = function (body) {
    const svc = g.admin, sess = g.adminSession; let cat = CATEGORIES[0], q = ''; const BI = (en, th) => en + ' // ' + th;
    const dev = svc.env.mode === 'development';
    const out = h('pre', { class: 'adm-out', 'aria-live': 'polite' }), perf = h('div', { class: 'c2-pane adm-perf' }), featured = h('div', { class: 'c2-col' });
    const hdr = h('div', { class: 'c2-hdr adm-mode ' + (dev ? 'dev' : 'prod'), text: `[Console] /gm0123 - ${dev ? 'ADMIN MODE ACTIVE (DEV BUILD)' : 'PRODUCTION: privileged actions denied'} · ${ui.t('adm.clientWarn')}` });
    const show = r => { out.textContent = (typeof r === 'string' ? r : JSON.stringify(r, null, 1)).slice(0, 4000); out.scrollTop = 0; ui.refreshAll?.(); return r; };
    const run = async (id, args, label) => { const r = await svc.run(id, args || {}, sess, {}); if (r && r.needsConfirm) { ui.confirm((r.prompt || ui.t('adm.confirm')) + ' [' + (label || id) + ']', async () => { show(await svc.confirm(r.token, sess)); }, { danger: true }); return r; } show(r); return r; };
    const allowed = new Set(svc.listCommands(sess).map(c => c.id));
    const btn = (label, fn, o = {}) => h('button', { class: 'ds-btn sm' + (o.on ? ' on' : ''), disabled: o.disabled, text: label, onclick: fn });
    const nav = h('div', { class: 'c2-col adm-nav' });
    // ---- featured tools ----
    const itemTool = () => {
      const pane = h('div', { class: 'c2-pane' }, h('div', { class: 'c2-h', text: 'ITEM & LOOT SPAWNER (QA TOOL)' })); let rar = 4, qty = 1, sel = null;
      const search = h('input', { class: 'ds-input', placeholder: tx('Search item name / id', 'ค้นหาชื่อ/รหัสไอเทม'), 'aria-label': 'item search', value: '' });
      const pick = h('select', { class: 'ds-input', 'aria-label': 'item pick', style: { maxWidth: '260px' } }); const chips = h('div', { class: 'c2-btn-row' });
      const fill = () => { const s = search.value.trim().toLowerCase(); const list = D().ITEMS.filter(i => !s || i.id.toLowerCase().includes(s) || (nm(i.name) || '').toLowerCase().includes(s)).sort((a, b) => b.rarity - a.rarity).slice(0, 60); pick.innerHTML = ''; list.forEach(i => pick.append(h('option', { value: i.id, text: `${nm(i.name)} (ID: ${i.id})` }))); sel = list[0]?.id || null; };
      search.oninput = fill; pick.onchange = () => { sel = pick.value; }; fill();
      const RN = ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary', 'Mythic', 'Divine']; const drawChips = () => { chips.innerHTML = ''; [6, 5, 4, 3, 2, 1, 0].forEach(r => chips.append(h('button', { class: 'ds-btn sm' + (rar === r ? ' on' : ''), style: { color: c2.RCOL[r] }, 'data-rar': r, text: RN[r], onclick: () => { rar = r; drawChips(); } }))); }; drawChips();
      const qtyI = h('input', { class: 'ds-input sm', type: 'number', min: 1, max: 99, value: 1, 'aria-label': 'qty', oninput: e => { qty = Math.max(1, Math.min(99, +e.target.value || 1)); } });
      pane.append(h('div', { class: 'ds-row wrap' }, h('span', { text: tx('Search:', 'ค้นหา:') }), search, h('span', { text: '→' }), pick), h('div', { class: 'ds-row wrap' }, h('span', { text: tx('Rarity toggle:', 'ระดับความหายาก:') }), chips), h('div', { class: 'ds-row wrap' }, h('span', { text: tx('Spawn quantity:', 'จำนวน:') }), qtyI, btn('SPAWN TO INVENTORY', () => sel && run('player.giveItem', { id: sel, rarity: rar, qty })), btn('SPAWN ON GROUND', () => sel && run('item.drop', { id: sel, rarity: rar, qty }))));
      return pane; };
    const monTool = () => {
      const pane = h('div', { class: 'c2-pane' }, h('div', { class: 'c2-h', text: 'MONSTER SPAWNER' })); let lvl = 50, phase = 0;
      const sel = h('select', { class: 'ds-input', 'aria-label': 'monster pick', style: { maxWidth: '280px' } }); const all = [...D().BOSSES.map(b => ({ id: b.id, boss: true, n: nm(b.name), lvl: b.lvl })), ...D().MONSTERS.map(m => ({ id: m.id, boss: false, n: nm(m.name), lvl: m.lvl }))]; all.slice(0, 600).forEach(m => sel.append(h('option', { value: m.id, text: `${m.n}${m.boss ? ' (Boss)' : ''} Lv${m.lvl}` })));
      const lv = h('input', { class: 'ds-input sm', type: 'number', min: 1, max: 200, value: lvl, 'aria-label': 'level', oninput: e => { lvl = Math.max(1, Math.min(200, +e.target.value || 1)); } });
      const ph = h('select', { class: 'ds-input sm', 'aria-label': 'phase', onchange: e => { phase = +e.target.value; } }, ...[0, 1, 2, 3].map(p => h('option', { value: p, text: 'Phase ' + (p + 1) })));
      const spawn = async () => { const m = all.find(x => x.id === sel.value); if (!m) return; if (m.boss) { const r = await run('boss.start', { id: m.id }); if (phase > 0 && r?.ok) await run('boss.phase', { phase }); } else await run('mon.spawn', { id: m.id, lvl }); };
      pane.append(h('div', { class: 'ds-row wrap' }, h('span', { text: tx('Select:', 'เลือก:') }), sel, h('span', { text: tx('Level:', 'เลเวล:') }), lv, ph, btn('SPAWN NEAR PLAYER', spawn)), h('small', { class: 'c2-dim', text: tx('Level applies to normal monsters; bosses spawn at their own level (phase uses boss.phase).', 'เลเวลใช้กับมอนสเตอร์ทั่วไป บอสเกิดตามเลเวลของตัวเอง (เฟสใช้ boss.phase)') }));
      return pane; };
    const toggles = () => {
      const pane = h('div', { class: 'c2-pane' }, h('div', { class: 'c2-h', text: 'QA TOGGLES' })); const T = g.testFlags || {};
      const defs = [['God Mode (Invulnerable)', 'qa.god', () => !!T.god, a => ({ on: a })], ['Infinite Mana', 'lab.resource', () => !!T.infinite, a => ({ on: a })], ['Cooldown Toggle: OFF', 'lab.cooldown', () => T.cdScale === 0, a => ({ scale: a ? 0 : 1 })], ['Disable AI Aggro (freeze AI)', 'mon.freeze', () => !!T.freezeAI, a => ({ on: a })], ['Show Hitboxes & Telegraphs', 'lab.hitbox', () => !!T.hitbox, a => ({ on: a })]];
      for (const [label, id, get, args] of defs) { const cb = h('input', { type: 'checkbox', checked: get(), disabled: !allowed.has(id), 'data-qa': id, onchange: async e => { const r = await run(id, args(e.target.checked)); if (!r || r.ok === false) e.target.checked = !e.target.checked; } }); pane.append(h('label', { class: 'c2-stat' }, cb, h('span', { text: label }))); }
      return pane; };
    const drawPerf = async () => { if (!d._win || !d._win.isConnected) return; const P = (await svc.run('dash.perf', {}, sess, {})).output || {}, C = (await svc.run('dash.counts', {}, sess, {})).output || {}, R = (await svc.run('qa.render', {}, sess, {})).output || {}, V = await svc.run('save.validate', {}, sess, {});
      perf.innerHTML = ''; const kv = (k, v, c) => h('div', { class: 'c2-kv' }, h('span', { text: k }), h('b', { style: c ? { color: c } : {}, text: String(v) }));
      perf.append(h('div', { class: 'c2-h', text: 'PERFORMANCE' }), kv('FPS', P.fps ?? '-'), kv('Frame ms', P.frameMs ?? '-'), kv('Draw Calls', R.drawCalls ?? 'n/a'), kv('Active Entities', C.entities ?? '-'), kv('Memory', (P.memMB ?? '-') + 'MB'), kv('Save Hash', V.output?.ok ? 'VALID' : 'CHECK', V.output?.ok ? '#6fe08a' : '#ff6a6a')); };
    const render = () => {
      nav.innerHTML = ''; CATEGORIES.forEach((k, i) => nav.append(h('button', { class: 'ds-btn adm-navb' + (cat === k ? ' on' : ''), 'data-cat': k, text: `${i + 1}. ${k.toUpperCase()}`, onclick: () => { cat = k; q = ''; srch.value = ''; render(); } })));
      featured.innerHTML = ''; if (cat === 'Item & Loot Tools') featured.append(itemTool()); if (cat === 'Monster Tools') featured.append(monTool()); if (cat === 'QA & Performance' || cat === 'Skill & Combat Lab' || cat === 'Dashboard') featured.append(toggles());
      list.innerHTML = ''; const cmds = svc.listCommands(sess); if (!cmds.length) list.append(h('p', { class: 'hint bad', text: ui.t('adm.denied') }));
      cmds.filter(c => (q ? (c.label + c.id).toLowerCase().includes(q) : c.category === cat)).forEach(cmd => { const arg = h('input', { class: 'ds-input sm', placeholder: ui.t('adm.args'), 'aria-label': 'args ' + cmd.id }); list.append(h('div', { class: 'adm-cmd' + (cmd.dangerous ? ' danger' : '') }, h('div', { class: 'grow' }, h('b', { text: cmd.label }), h('small', { text: cmd.id + (cmd.dangerous ? ' ⚠' : '') })), arg, h('button', { class: 'ds-btn sm' + (cmd.dangerous ? ' danger' : ''), 'data-cmd': cmd.id, text: ui.t('adm.run'), onclick: () => { let a = {}; if (arg.value) { try { a = JSON.parse(arg.value); } catch { a = { value: arg.value }; } } run(cmd.id, a, cmd.label); } }))); });
    };
    const list = h('div', { class: 'adm-list' }), srch = h('input', { class: 'ds-input', placeholder: ui.t('adm.search'), 'aria-label': 'Search commands', oninput: e => { q = e.target.value.toLowerCase(); render(); } });
    body.append(hdr, h('div', { class: 'c2-grid c2c', style: { gridTemplateColumns: '190px 1fr', alignItems: 'start' } }, nav, h('div', { class: 'c2-col' }, srch, featured, h('div', { class: 'c2-grid c2c', style: { gridTemplateColumns: '1fr 180px', alignItems: 'start' } }, list, h('div', { class: 'c2-col' }, perf, out))), ), h('div', { class: 'c2-foot', text: 'DEV ONLY: For testing & balance verification // เฉพาะนักพัฒนา: ใช้ทดสอบและปรับบาลานซ์ · Actions are audited; dangerous actions ask for confirmation; production denies all.' }));
    render(); drawPerf(); const iv = setInterval(drawPerf, 1500); const oc = d.onClose; d.onClose = function () { clearInterval(iv); return oc?.call(this); };
    return render;
  };
}
