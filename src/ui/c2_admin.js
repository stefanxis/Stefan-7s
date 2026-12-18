// GM menu (concept 27): click-driven dev tool. /gm0123 in chat, the gold GM button in the HUD menu, or F2 open it (dev build only).
// Every action calls AdminService (auth, audit, confirmation, backup); this file never mutates game state itself.
import { CATEGORIES } from '../systems/admin.js';
import { GM_LISTS } from '../systems/admin_gm.js';
import { WORLD_EVENT_TYPES, EVENT_GAMEPLAY } from '../systems/aisim.js';
import { WEATHER_MODS } from '../systems/worldfx.js';
import { MERC_CATALOG } from '../systems/mercenary.js';
import { DIFFICULTIES, MODE_IDS, DUNGEON_MODES } from '../systems/dungeon.js';
import * as R from '../systems/rewards.js';
import { mapThumb, uiIcon, classIcon } from './gm_icons.js';
import { mapName } from '../data/maps.js';

// readable labels for the raw enum values shown in pickers / filters (en, th)
const GM_ENUM = {
  city: ['City', 'เมือง'], field: ['Field', 'ทุ่งฟาร์ม'], dungeon: ['Dungeon', 'ดันเจี้ยน'], arena: ['Arena', 'สังเวียน'], secret: ['Secret', 'ลับ'],
  cave: ['Cave', 'ถ้ำ'], coast: ['Coast', 'ชายฝั่ง'], crypt: ['Crypt', 'สุสาน'], desert: ['Desert', 'ทะเลทราย'], forest: ['Forest', 'ป่า'], heaven: ['Heaven', 'สวรรค์'], hell: ['Hell', 'นรก'], ruins: ['Ruins', 'ซากปรักหักพัง'], snow: ['Snow', 'หิมะ'], swamp: ['Swamp', 'หนองน้ำ'], volcano: ['Volcano', 'ภูเขาไฟ'],
  normal: ['Normal', 'ปกติ'], elite: ['Elite', 'อีลิท'], champion: ['Champion', 'แชมเปียน'], miniboss: ['Mini-boss', 'มินิบอส'], boss: ['Boss', 'บอส'],
  tank: ['Tank', 'แทงค์'], dps: ['Damage', 'สายโจมตี'], support: ['Support', 'ซัพพอร์ต'], healer: ['Healer', 'ฮีลเลอร์'],
  main: ['Main', 'เนื้อเรื่อง'], side: ['Side', 'เควสต์รอง'], hunting: ['Hunting', 'ล่า'], daily: ['Daily', 'รายวัน'], weekly: ['Weekly', 'รายสัปดาห์'], repeatable: ['Repeatable', 'ทำซ้ำได้'], dynamic: ['World event', 'เหตุการณ์โลก'],
  duel: ['Duel', 'ดวล'], tournament: ['Tournament', 'ทัวร์นาเมนต์'], team: ['Team', 'ทีม'], survival: ['Survival', 'เอาชีวิตรอด'], dummy: ['Dummy', 'หุ่นซ้อม'], guildwar: ['Guild war', 'สงครามกิลด์'],
  auto: ['Auto', 'อัตโนมัติ'], dawn: ['Dawn', 'รุ่งอรุณ'], day: ['Day', 'กลางวัน'], dusk: ['Dusk', 'พลบค่ำ'], night: ['Night', 'กลางคืน'],
  easy: ['Easy', 'ง่าย'], hard: ['Hard', 'ยาก'],
};

const CSS = `
.gm-tabs{display:flex;gap:3px;flex-wrap:wrap;margin:0 0 6px}.gm-tabs .ds-btn{font-size:.78em;padding:.25em .55em}
.gm-sec{background:#0a0a0b;border:1px solid #e8b83a;padding:6px 8px;margin:0 0 6px;border-radius:2px}
.gm-sec>h4{margin:0 0 5px;color:#ffd04a;font-size:.84em;letter-spacing:.05em;text-transform:uppercase;border-bottom:1px solid #4a3a10;padding-bottom:3px}
.gm-row{display:flex;gap:5px;flex-wrap:wrap;align-items:center;margin:3px 0}.gm-row>label{color:#c2bba8;font-size:.8em}
.gm-num{width:5.5em}.gm-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(112px,1fr));gap:4px;max-height:250px;overflow:auto;padding:3px;background:#050506;border:1px solid #3a3010;scrollbar-width:thin}
.gm-card{display:flex;flex-direction:column;align-items:center;gap:2px;padding:4px 3px;background:#131316;border:2px solid #3a3a40;border-radius:2px;cursor:pointer;color:#fff;text-align:center;font:inherit;min-width:0}
.gm-card:hover{background:#26262b}.gm-card.sel{outline:2px solid #ffd04a;background:#2a2410}.gm-card canvas{width:40px;height:40px;image-rendering:pixelated;background:#050506;border:1px solid #2a2a30}
.gm-card b{font-size:.72em;line-height:1.1;max-width:100%;overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;word-break:break-word}.gm-card small{font-size:.62em;color:#c2bba8}
.gm-card small.gm-id{font-size:.56em;color:#7d7766;word-break:break-all;opacity:.85}
.gm-more{grid-column:1/-1;text-align:center;font-size:.7em;color:#c2bba8;padding:3px}
.gm-sel{font-size:.82em;color:#ffd04a;min-height:1.3em;margin:3px 0}.gm-out{background:#050506;border:1px solid #3a3010;color:#e8e0c8;font-size:.72em;padding:4px 6px;margin:6px 0 0;min-height:2.6em;max-height:5.5em;overflow:auto;white-space:pre-wrap}
.gm-hdr{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;margin:0 0 6px;padding:4px 8px;border:1px solid #e8b83a;background:linear-gradient(90deg,#0a0a0b,#2a2410 50%,#0a0a0b);color:#ffd04a;font-size:.8em;font-weight:700}
.gm-btn-gold{background:#0a0a0b!important;border:1px solid #e8b83a!important;color:#ffd04a!important}.gm-btn-gold:hover{background:#ffd04a!important;color:#000!important}
.gm-sec .ds-btn.on,.gm-tabs .ds-btn.on,.gm-row .ds-btn.on{background:#2a2410!important;color:#ffd04a!important;box-shadow:0 0 0 2px #ffd04a,inset 0 0 8px rgba(255,208,74,.35)!important;filter:none;text-shadow:none!important}
.gm-sec .ds-btn.on:hover,.gm-tabs .ds-btn.on:hover,.gm-row .ds-btn.on:hover{background:#ffd04a!important;color:#000!important}
.gm-row select{min-width:13em;width:auto!important}.gm-row input[aria-label=search]{flex:1 1 13em;min-width:13em;width:auto!important}
.gm-list .adm-cmd{display:flex;gap:6px;align-items:center;border-bottom:1px solid #26262b;padding:3px 0}
@media (max-width:700px){.gm-grid{grid-template-columns:repeat(auto-fill,minmax(88px,1fr));max-height:190px}.gm-card canvas{width:32px;height:32px}.gm-tabs .ds-btn{font-size:.7em;padding:.2em .4em}.gm-num{width:4.6em}}
`;

export function installAdminUI(c2) {
  const { ui, g, h, D, tx, nm, RCOL } = c2; const d = ui.windows.admin; if (!d) return;
  const st = document.createElement('style'); st.textContent = CSS; document.head.append(st);
  d.w = 1040;
  const ev = v => { const e = GM_ENUM[v]; return e ? tx(e[0], e[1]) : (v === '' || v == null ? '-' : String(v)); };
  const tt = k => { const v = ui.t('type.' + k); return v === 'type.' + k ? k : v; };
  const stype = k => { const v = ui.t('skilltype.' + k); return v === 'skilltype.' + k ? ev(k) : v; };
  const isDev = () => !!g.admin && g.admin.env.mode === 'development' && g.adminSession?.localAdmin === true;
  // ---- entry points: HUD button + F2 (dev build session only) ----
  const openGM = async () => { if (g.state !== 'play' || !g.admin) return; const r = await g.admin.exec('/gm0123', g.adminSession); if (r.action === 'open-admin-menu') { if (ui.isOpen('admin')) ui.close('admin'); else ui.show('admin'); } else ui.toast(ui.t('adm.denied'), 'bad'); };
  g.openGM = openGM;
  addEventListener('keydown', e => { if (e.code !== 'F2' || e.repeat || !isDev()) return; const t = e.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return; e.preventDefault(); openGM(); });
  const hudBtn = h('button', { class: 'ds-btn hud-mb gm-btn-gold', id: 'gm-open', 'aria-label': 'GM menu (F2)', title: 'GM (F2)', onclick: openGM }, h('span', { text: '\u265B' }), h('small', { text: 'GM' }));
  const tryBtn = setInterval(() => { if (g.hud?.menu && isDev()) { if (!hudBtn.isConnected) g.hud.menu.append(hudBtn); } else if (hudBtn.isConnected) hudBtn.remove(); }, 600);

  d.build = function (body) {
    const svc = g.admin, sess = g.adminSession; const dev = svc.env.mode === 'development';
    const status = h('div', { class: 'gm-out', 'aria-live': 'polite', text: tx('Ready. Click an action.', 'พร้อมใช้งาน คลิกเพื่อสั่งงาน') }); const hdrInfo = h('span');
    const show = (label, r) => { const ok = r && r.ok !== false; const txt = (ok ? 'OK  ' : 'FAIL  ') + label + '  ' + (r && r.error ? r.error : JSON.stringify(r?.output ?? r ?? '').slice(0, 300)); status.textContent = txt; status.style.color = ok ? '#e8e0c8' : '#ff9a8a'; if (!ok) ui.toast(label + ': ' + (r?.error || 'failed'), 'bad'); info(); ui.refreshAll?.(); return r; };
    const run = async (id, args, label) => { const r = await svc.run(id, args || {}, sess, {}); if (r && r.needsConfirm) { ui.confirm((r.prompt || ui.t('adm.confirm')) + ' [' + (label || id) + ']', async () => show(label || id, await svc.confirm(r.token, sess)), { danger: true }); return r; } return show(label || id, r); };
    const info = () => { if (!g.char) return; hdrInfo.textContent = `${g.char.name} Lv${g.char.lvl} ${nm(data.CLASS_DEFS[g.char.cls]?.name) || g.char.cls}/${nm(data.SIN_DEFS[g.char.sin]?.name) || g.char.sin}  ◈${g.char.gold}  ${mapName(g.mapDef?.id, g.lang)}`; };
    const allowed = new Set(svc.listCommands(sess).map(c => c.id));
    const hdr = h('div', { class: 'gm-hdr' }, h('span', { text: dev ? tx('GM MENU - DEV BUILD (F2)', 'เมนู GM - บิลด์พัฒนา (F2)') : 'PRODUCTION: privileged actions denied' }), hdrInfo);
    // ---- widgets ----
    const sec = (title, ...kids) => h('div', { class: 'gm-sec' }, h('h4', { text: title }), ...kids);
    const row = (...kids) => h('div', { class: 'gm-row' }, ...kids);
    const lab = t => h('label', { text: t });
    const btn = (label, fn, o = {}) => { const b = h('button', { class: 'ds-btn sm' + (o.danger ? ' danger' : ''), 'data-gm': o.id || label, text: label, onclick: fn }); if (o.cmd && !allowed.has(o.cmd)) b.disabled = true; return b; };
    const numIn = (v, min, max, title) => { const i = h('input', { class: 'ds-input sm gm-num', type: 'number', min, max, value: v, 'aria-label': title || 'number' }); return { el: i, get: () => { const n = +i.value; return Math.max(min, Math.min(max, isFinite(n) ? n : v)); }, set: x => { i.value = x; } }; };
    const seg = (opts, cur, on) => { let val = cur; const box = h('div', { class: 'gm-row' }); const draw = () => { box.innerHTML = ''; for (const [v, l] of opts) box.append(h('button', { class: 'ds-btn sm' + (v === val ? ' on' : ''), 'data-v': v, text: l, onclick: () => { val = v; draw(); on?.(v); } })); }; draw(); return { el: box, get: () => val, set: v => { val = v; draw(); } }; };
    const sel = (opts, cur) => { const s = h('select', { class: 'ds-input sm' }); for (const [v, l] of opts) s.append(h('option', { value: v, text: l, selected: v === cur })); s.value = cur; return { el: s, get: () => s.value }; };
    const canvasOf = (src, size = 40) => { const cv = h('canvas', { width: 32, height: 32 }); try { if (src) { const x = cv.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(src, 0, 0, src.width, src.height, 0, 0, 32, 32); } } catch (e) { } return cv; };
    // icons are painted lazily (only when scrolled into view, a few per time slice) so heavy sprite generation never blocks opening a tab
    const iconQ = []; let iconBusy = false; const iconIO = typeof IntersectionObserver === 'function' ? new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { iconIO.unobserve(e.target); iconQ.push(e.target); } if (iconQ.length) pump(); }, { rootMargin: '120px' }) : null;
    const paintIcon = cv => { const it = cv._it; cv._it = null; if (!it || !cv.isConnected) return; try { const src = it.icon?.(); if (src) { const x = cv.getContext('2d'); x.imageSmoothingEnabled = false; x.clearRect(0, 0, 32, 32); x.drawImage(src, 0, 0, src.width, src.height, 0, 0, 32, 32); } } catch (e) { } };
    const pump = () => { if (iconBusy) return; iconBusy = true; const step = () => { const t0 = performance.now(); while (iconQ.length && performance.now() - t0 < 8) paintIcon(iconQ.shift()); if (iconQ.length) setTimeout(step, 0); else iconBusy = false; }; setTimeout(step, 0); };
    const lazyIcon = (cv, it) => { cv._it = it; if (iconIO) iconIO.observe(cv); else { iconQ.push(cv); pump(); } };
    // searchable, filterable, lazily rendered icon grid. items: [{id,name,sub,icon:()=>canvas,color,f:{key:value}}]
    const picker = (items, o = {}) => {
      let q = '', pick = null; const filt = {}; const grid = h('div', { class: 'gm-grid', role: 'listbox' }); const label = h('div', { class: 'gm-sel', text: tx('Nothing selected', 'ยังไม่ได้เลือก') });
      const search = h('input', { class: 'ds-input sm', placeholder: tx('Search name / id', 'ค้นหาชื่อ / รหัส'), 'aria-label': 'search', oninput: e => { q = e.target.value.toLowerCase().trim(); draw(); } });
      let shown = [], count = 0; const CH = 48;
      const addChunk = () => { const frag = document.createDocumentFragment(); const more = grid.querySelector('.gm-more'); more?.remove(); const end = Math.min(shown.length, count + CH);
        for (; count < end; count++) { const it = shown[count]; const cv = canvasOf(null); lazyIcon(cv, it); const c = h('button', { class: 'gm-card' + (pick === it ? ' sel' : ''), 'data-id': it.id, role: 'option', style: { borderColor: it.color || '#3a3a40' }, onclick: () => { pick = it; grid.querySelectorAll('.gm-card.sel').forEach(e => e.classList.remove('sel')); c.classList.add('sel'); label.textContent = it.name + '  [' + it.id + ']  ' + (it.sub || ''); o.onPick?.(it); } }, cv, h('b', { text: it.name }), h('small', { text: it.sub || '' }), h('small', { class: 'gm-id', text: it.id })); frag.append(c); }
        grid.append(frag); if (count < shown.length) grid.append(h('div', { class: 'gm-more', text: `${count}/${shown.length} - scroll for more` })); };
      const draw = () => { shown = items.filter(it => (!q || it.name.toLowerCase().includes(q) || it.id.toLowerCase().includes(q) || (it.sub || '').toLowerCase().includes(q)) && Object.entries(filt).every(([k, v]) => v === '*' || String(it.f?.[k]) === v)); grid.innerHTML = ''; count = 0; grid.scrollTop = 0; if (!shown.length) grid.append(h('div', { class: 'gm-more', text: tx('No results', 'ไม่พบ') })); else addChunk(); };
      grid.addEventListener('scroll', () => { if (count < shown.length && grid.scrollTop + grid.clientHeight > grid.scrollHeight - 60) addChunk(); });
      const bar = h('div', { class: 'gm-row' }, search); for (const f of o.filters || []) { const s = sel([['*', f.label + ': ' + tx('all', 'ทั้งหมด')], ...f.values], '*'); s.el.onchange = () => { filt[f.key] = s.el.value; draw(); }; filt[f.key] = '*'; bar.append(s.el); }
      draw(); return { el: h('div', null, bar, grid, label), get: () => pick, count: () => shown.length, setSearch: v => { search.value = v; q = v.toLowerCase(); draw(); } };
    };
    // ---- data lists ----
    const A = g.art, data = D();
    const tierOf = b => { const t = (b.tags || []).find(x => /^tier\d+$/.test(x)); return t ? +t.slice(4) : Math.ceil((b.lvl || 1) / 10); };
    const RN = [0, 1, 2, 3, 4, 5, 6].map(i => { const v = ui.t('rar.' + i); return v === 'rar.' + i ? ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary', 'Mythic', 'Divine'][i] : v; }); // localized (rar.5/6 have no string -> English)
    const itemList = () => data.ITEMS.map(b => ({ id: b.id, name: nm(b.name), sub: `${tt(b.type)} Lv${b.lvl || 1} T${tierOf(b)}`, color: RCOL[b.rarity | 0], icon: () => A.icon(b, { rarity: b.rarity }, 32), f: { type: b.type, rarity: String(b.rarity | 0), tier: String(tierOf(b)) }, d: b }));
    const types = [...new Set(data.ITEMS.map(i => i.type))].sort(); const tiers = [...new Set(data.ITEMS.map(tierOf))].sort((a, b) => a - b);
    const monList = () => data.MONSTERS.map(m => ({ id: m.id, name: nm(m.name), sub: `Lv${m.lvl} ${ev(m.rank)}`, color: m.rank === 'normal' ? '#3a3a40' : '#ffd04a', icon: () => A.monsterPortrait(m, 32), f: { rank: m.rank, biome: m.biome }, d: m }));
    const bossList = () => data.BOSSES.map(m => ({ id: m.id, name: nm(m.name), sub: `Lv${m.lvl} ${ev('boss')}`, color: '#ff4d6a', icon: () => uiIcon('skull', 32, '#ff4d6a'), f: { biome: m.biome }, d: m }));
    const mapList = kinds => data.MAPS.filter(m => !kinds || kinds.includes(m.kind)).map(m => ({ id: m.id, name: nm(m.name), sub: `${ev(m.kind)} Lv${[].concat(m.lvl).join('-')}${m.waypoint ? ' ' + tx('WP', 'วาร์ป') : ''}`, color: m.kind === 'dungeon' ? '#c46cff' : m.kind === 'city' ? '#ffd04a' : '#4a7a40', icon: () => mapThumb(m), f: { kind: m.kind, biome: m.biome }, d: m }));
    const biomes = [...new Set(data.MAPS.map(m => m.biome))].sort();
    const need1 = (p, what) => { const it = p.get(); if (!it) { ui.toast(tx('Select ' + what + ' first', 'เลือก' + what + 'ก่อน'), 'bad'); return null; } return it; };
    const tabs = {};
    // ============ ITEMS ============
    tabs.items = () => {
      let spawnHook = null; const p = picker(itemList(), { onPick: it => spawnHook?.(it), filters: [{ key: 'type', label: tx('Type', 'ชนิด'), values: types.map(t => [t, tt(t)]) }, { key: 'rarity', label: tx('Rarity', 'ระดับ'), values: RN.map((n, i) => [String(i), n]) }, { key: 'tier', label: tx('Tier', 'ขั้น'), values: tiers.map(t => [String(t), 'T' + t]) }] });
      const qty = numIn(1, 1, 9999, 'quantity'), enh = numIn(0, 0, 20, 'enchant'), soc = numIn(0, 0, 6, 'sockets'); const rar = seg([['base', tx('Base', 'พื้นฐาน')], ...RN.map((n, i) => [String(i), n])], 'base'); const dest = seg([['bag', tx('To bag', 'ใส่กระเป๋า')], ['equip', tx('Equip', 'สวมใส่')], ['ground', tx('Drop', 'ทิ้งพื้น')]], 'bag');
      const spawn1 = it => run('item.spawn', { id: it.id, qty: qty.get(), rarity: rar.get() === 'base' ? null : +rar.get(), enh: enh.get(), sockets: soc.get(), dest: dest.get() }, 'Spawn ' + it.name); spawnHook = spawn1; // one click on a card spawns it straight into the bag
      const go = () => { const it = need1(p, tx('an item', 'ไอเทม')); if (it) spawn1(it); };
      return [sec(tx('Item spawner - click an item to spawn it into your bag', 'เสกไอเทม - คลิกไอเทมเพื่อเข้าตัวทันที'), p.el, row(lab(tx('Quantity', 'จำนวน')), qty.el, lab(tx('Enchant +', 'เอ็นชานต์ +')), enh.el, lab(tx('Sockets', 'ซ็อกเก็ต')), soc.el), row(lab(tx('Rarity (gear)', 'ระดับ (อุปกรณ์)')), rar.el), row(dest.el, btn(tx('SPAWN ITEM', 'เสกไอเทม'), go, { id: 'spawn-item', cmd: 'item.spawn' }), btn(tx('Fill consumables', 'เติมของใช้'), () => run('item.fillBag', {}, 'Fill consumables'), { cmd: 'item.fillBag' })))];
    };
    // ============ CHARACTER ============
    tabs.char = () => {
      const lv = numIn(g.char.lvl, 1, 100, 'level'), exp = numIn(10000, 0, 1e9, 'exp'), pl = numIn(0, 0, 500, 'paragon level'), pp = numIn(0, 0, 99999, 'paragon points'), sl = numIn(g.char.sinLvl, 1, 50, 'sin level');
      const pts = numIn(10, -9999, 9999, 'points'); const classes = Object.keys(data.CLASS_DEFS), sins = Object.keys(data.SIN_DEFS);
      const cp = picker(classes.map(c => ({ id: c, name: nm(data.CLASS_DEFS[c].name) || c, sub: '', icon: () => classIcon(g, c), color: '#ffd04a' })), {});
      const sp = picker(sins.map(s => ({ id: s, name: nm(data.SIN_DEFS[s].name) || s, sub: '', icon: () => A.sinIcon(s, 32), color: data.SIN_DEFS[s].color || '#ffd04a' })), {});
      const skills = (data.ALL_SKILLS || []).filter(s => s.cls === g.char.cls).map(s => ({ id: s.id, name: nm(s.name), sub: stype(s.type || s.kind || ''), icon: () => A.skillIcon(s, 32), color: '#3a3a40' })); const skp = picker(skills, { onPick: it => run('lab.skill', { id: it.id }, 'Learn ' + it.name) });
      return [sec(tx('Level & points', 'เลเวลและแต้ม'), row(lab(tx('Level', 'เลเวล')), lv.el, btn(tx('Set level', 'ตั้งเลเวล'), () => run('player.setLevel', { level: lv.get() }, 'Set level'), { id: 'set-level', cmd: 'player.setLevel' }), btn('MAX 100', () => run('player.setLevel', { level: 100 }, 'Level 100'), { cmd: 'player.setLevel' })), row(lab('EXP'), exp.el, btn(tx('Add EXP', 'เพิ่ม EXP'), () => run('player.addExp', { amount: exp.get() }, 'Add EXP'), { id: 'add-exp', cmd: 'player.addExp' })),
        row(lab('Paragon Lv'), pl.el, lab('Paragon pts'), pp.el, btn(tx('Set paragon', 'ตั้ง paragon'), () => run('player.setParagon', { level: pl.get(), points: pp.get() }, 'Set paragon'), { cmd: 'player.setParagon' })),
        row(lab(tx('Points +/-', 'แต้ม +/-')), pts.el, ...[['stat', tx('Stat', 'สเตตัส')], ['skill', tx('Skill', 'สกิล')], ['sin', tx('Sin', 'บาป')], ['paragon', 'Paragon']].map(([k, l]) => btn('+ ' + l, () => run('player.points', { kind: k, amount: pts.get() }, l + ' points'), { cmd: 'player.points' })))),
      sec(tx('Skills - click a skill to learn it', 'สกิล - คลิกสกิลเพื่อเรียนทันที'), skp.el, row(btn(tx('Learn + equip selected', 'เรียน + ใส่ที่เลือก'), () => { const it = need1(skp, 'a skill'); if (it) run('lab.skill', { id: it.id }, 'Learn ' + it.name); }, { cmd: 'lab.skill' }), btn(tx('Learn all', 'เรียนทั้งหมด'), () => run('player.skills', { mode: 'learn' }, 'Learn all skills'), { id: 'skills-learn', cmd: 'player.skills' }), btn(tx('Max all', 'เต็มทุกสกิล'), () => run('player.skills', { mode: 'max' }, 'Max all skills'), { id: 'skills-max', cmd: 'player.skills' }), btn(tx('Forget all', 'ลืมทั้งหมด'), () => run('player.skills', { mode: 'forget' }, 'Forget skills'), { cmd: 'player.skills' }))),
      sec(tx('Class', 'อาชีพ'), cp.el, row(btn(tx('Set class', 'เปลี่ยนอาชีพ'), () => { const it = need1(cp, 'a class'); if (it) run('player.setClass', { cls: it.id }, tx('Class ', 'อาชีพ ') + it.name); }, { id: 'set-class', cmd: 'player.setClass' }))),
      sec(tx('Sin', 'บาป'), sp.el, row(btn(tx('Set sin', 'เปลี่ยนบาป'), () => { const it = need1(sp, 'a sin'); if (it) run('player.setSin', { sin: it.id }, tx('Sin ', 'บาป ') + it.name); }, { id: 'set-sin', cmd: 'player.setSin' }), lab(tx('Sin level', 'เลเวลบาป')), sl.el, btn(tx('Set', 'ตั้ง'), () => run('player.setSinLevel', { level: sl.get() }, 'Sin level'), { cmd: 'player.setSinLevel' }), btn(tx('Awaken ON', 'ตื่นรู้ เปิด'), () => run('player.awaken', { on: true }, 'Awaken on'), { cmd: 'player.awaken' }), btn(tx('Awaken OFF', 'ตื่นรู้ ปิด'), () => run('player.awaken', { on: false }, 'Awaken off'), { cmd: 'player.awaken' }), btn(tx('Transform', 'แปลงร่าง'), () => run('player.transform', { on: true }, 'Transform'), { cmd: 'player.transform' }), btn(tx('End transform', 'จบการแปลงร่าง'), () => run('player.transform', { on: false }, 'End transform'), { cmd: 'player.transform' })))];
    };
    // ============ CURRENCY ============
    tabs.cur = () => {
      const mk = (title, kind, color) => { const n = numIn(1000, 0, 1e9, title); return row(h('span', { style: { minWidth: '7em', color } }, title), n.el, btn('+ ' + tx('Add', 'เพิ่ม'), () => run('player.currency', { kind, amount: n.get() }, title + ' add'), { id: kind + '-add', cmd: 'player.currency' }), btn(tx('Set', 'ตั้งค่า'), () => run('player.currency', { kind, amount: n.get(), set: true }, title + ' set'), { cmd: 'player.currency' })); };
      const pack = numIn(99, 1, 9999, 'pack');
      return [sec(tx('Currencies', 'เงินตรา'), mk(tx('Gold', 'ทอง'), 'gold', '#ffd04a'), mk(tx('Arena tokens', 'เหรียญสังเวียน'), 'arena', '#ff9a8a'), mk(tx('Hunter tokens', 'เหรียญนักล่า'), 'hunter', '#9fd0ff')),
        sec(tx('Packs (every item of a kind)', 'แพ็ก (ทุกไอเทมชนิดนั้น)'), row(lab(tx('Each', 'ชิ้นละ')), pack.el, btn(tx('All gems', 'อัญมณีทั้งหมด'), () => run('player.currency', { kind: 'gem', amount: pack.get() }, 'Gem pack'), { id: 'gem-pack', cmd: 'player.currency' }), btn(tx('All materials', 'วัสดุทั้งหมด'), () => run('player.currency', { kind: 'material', amount: pack.get() }, 'Material pack'), { id: 'mat-pack', cmd: 'player.currency' })))];
    };
    // ============ CHEATS ============
    tabs.cheat = () => {
      const T = g.testFlags || {}; const defs = [['god', tx('God mode', 'อมตะ'), () => !!T.god, 'shield'], ['invisible', tx('Invisible (monsters ignore you)', 'ล่องหน'), () => !!T.invisible, 'ban'], ['oneHit', tx('One-hit kill (x1000 damage)', 'ฆ่าในหมัดเดียว'), () => !!T.oneHit, 'skull'], ['infinite', tx('Infinite mana / stamina', 'มานาไม่จำกัด'), () => !!T.infinite, 'inf'], ['noCooldown', tx('No cooldowns', 'ไม่มีคูลดาวน์'), () => T.cdScale === 0, 'refresh'], ['noclip', tx('Noclip (walk through walls)', 'ทะลุกำแพง'), () => !!T.noclip, 'ring']];
      const box = h('div', { class: 'gm-row' }); const draw = () => { box.innerHTML = ''; for (const [k, l, get] of defs) { const on = get(); box.append(h('button', { class: 'ds-btn gm-tog' + (on ? ' on' : ''), 'data-flag': k, text: (on ? 'ON  ' : 'OFF  ') + l, disabled: !allowed.has('gm.toggle'), onclick: async () => { await run('gm.toggle', { flag: k, on: !get() }, l); draw(); } })); } }; draw();
      const sp = seg([[1, 'x1'], [1.5, 'x1.5'], [2, 'x2'], [3, 'x3'], [5, 'x5'], [8, 'x8']], T.speedMul || 1, v => run('gm.speed', { mult: v }, 'Speed x' + v));
      return [sec(tx('Cheats', 'โหมดโกง'), box), sec(tx('Movement speed', 'ความเร็ว'), sp.el), sec(tx('Restore', 'ฟื้นฟู'), row(btn(tx('Heal HP/MP', 'ฟื้น HP/MP'), () => run('player.heal', {}, 'Heal'), { id: 'heal', cmd: 'player.heal' }), btn(tx('Revive', 'ชุบชีวิต'), () => run('player.revive', {}, 'Revive'), { id: 'revive', cmd: 'player.revive' })))];
    };
    // ============ TELEPORT ============
    tabs.tele = () => {
      const mp = picker(mapList(), { onPick: it => run('world.teleportTo', { where: 'map', id: it.id }, 'Teleport ' + it.name), filters: [{ key: 'kind', label: tx('Kind', 'ประเภท'), values: ['city', 'field', 'dungeon', 'arena', 'secret'].map(k => [k, ev(k)]) }, { key: 'biome', label: tx('Biome', 'ไบโอม'), values: biomes.map(b => [b, ev(b)]) }] });
      const bp = picker(bossList(), { filters: [{ key: 'biome', label: tx('Biome', 'ไบโอม'), values: biomes.map(b => [b, ev(b)]) }] });
      return [sec(tx('Maps - click a map to teleport there', 'แผนที่ - คลิกแผนที่เพื่อวาร์ปทันที'), mp.el, row(btn(tx('Teleport to map', 'วาร์ปไปแผนที่'), () => { const it = need1(mp, 'a map'); if (it) run('world.teleportTo', { where: 'map', id: it.id }, 'Teleport ' + it.name); }, { id: 'tp-map', cmd: 'world.teleportTo' }), btn(tx('To its waypoint', 'ไปจุดวาร์ป'), () => { const it = need1(mp, 'a map'); if (it) run('world.teleportTo', { where: 'waypoint', id: it.id }, 'Waypoint ' + it.name); }, { cmd: 'world.teleportTo' }), btn(tx('Town', 'เมือง'), () => run('world.teleportTo', { where: 'town' }, 'Town'), { id: 'tp-town', cmd: 'world.teleportTo' }))),
        sec(tx('Boss rooms', 'ห้องบอส'), bp.el, row(btn(tx('Teleport + start fight', 'วาร์ป + เริ่มสู้'), () => { const it = need1(bp, 'a boss'); if (it) run('world.teleportTo', { where: 'boss', id: it.id }, 'Boss room ' + it.name); }, { id: 'tp-boss', cmd: 'world.teleportTo' })))];
    };
    // ============ MONSTERS ============
    tabs.mon = () => {
      let monHook = null; const mons = picker(monList(), { onPick: it => monHook?.(it), filters: [{ key: 'rank', label: tx('Rank', 'แรงค์'), values: GM_LISTS.RANKS.map(r => [r, ev(r)]) }, { key: 'biome', label: tx('Biome', 'ไบโอม'), values: biomes.map(b => [b, ev(b)]) }] }); const bos = picker(bossList(), { filters: [{ key: 'biome', label: tx('Biome', 'ไบโอม'), values: biomes.map(b => [b, ev(b)]) }] });
      const cnt = numIn(5, 1, 40, 'count'), lv = numIn(0, 0, 200, 'level (0 = default)'); const rank = seg([['', tx('Default', 'ค่าเริ่มต้น')], ...GM_LISTS.RANKS.map(r => [r, ev(r)])], ''); const mut = sel([['', tx('No mutation', 'ไม่มีมิวเทชัน')], ...(data.MUTATIONS || []).map(m => [m.id, nm(m.name) || m.id])], ''); const spawnMon = it => run('mon.spawnEx', { id: it.id, count: cnt.get(), lvl: lv.get() || null, rank: rank.get() || null, mutation: mut.get() || null }, 'Spawn ' + it.name); monHook = spawnMon; const tier = seg([[0, 'Normal'], [1, 'Ascended'], [2, 'Nightmare'], [3, 'Mythic']], 0); const ph = numIn(0, 0, 5, 'phase');
      return [sec(tx('Monsters - click a monster to spawn it (count / level / rank below)', 'มอนสเตอร์ - คลิกเพื่อเสกทันที (ตามจำนวน/เลเวล/แรงค์ด้านล่าง)'), mons.el, row(lab(tx('Count', 'จำนวน')), cnt.el, lab(tx('Level', 'เลเวล')), lv.el, mut.el), row(lab(tx('Rank', 'แรงค์')), rank.el), row(btn(tx('SPAWN MONSTERS', 'เสกมอนสเตอร์'), () => { const it = need1(mons, 'a monster'); if (it) run('mon.spawnEx', { id: it.id, count: cnt.get(), lvl: lv.get() || null, rank: rank.get() || null, mutation: mut.get() || null }, 'Spawn ' + it.name); }, { id: 'spawn-mon', cmd: 'mon.spawnEx' }))),
        sec(tx('Bosses', 'บอส'), bos.el, row(lab(tx('Tier', 'ขั้น')), tier.el, lab(tx('Phase', 'เฟส')), ph.el), row(btn(tx('SPAWN BOSS', 'เสกบอส'), () => { const it = need1(bos, 'a boss'); if (it) run('boss.spawn', { id: it.id, tier: tier.get(), phase: ph.get() }, 'Boss ' + it.name); }, { id: 'spawn-boss', cmd: 'boss.spawn' }))),
        sec(tx('Clear', 'กวาดล้าง'), row(btn(tx('Kill all (drops + EXP)', 'ฆ่าทั้งหมด'), () => run('mon.killAll', {}, 'Kill all'), { id: 'kill-all', cmd: 'mon.killAll' }), btn(tx('Clear map (no rewards)', 'ล้างแผนที่'), () => run('mon.clearMap', {}, 'Clear map'), { id: 'clear-map', cmd: 'mon.clearMap' })))];
    };
    // ============ PROGRESS ============
    tabs.prog = () => {
      const U = [['maps', tx('Maps', 'แผนที่')], ['waypoints', tx('Waypoints', 'จุดวาร์ป')], ['codex', tx('Codex', 'สารานุกรม')], ['achievements', tx('Achievements', 'ความสำเร็จ')], ['titles', tx('Titles', 'ฉายา')], ['quests', tx('Quests (complete)', 'เควสต์ (สำเร็จ)')], ['recipes', tx('Recipes', 'สูตร')], ['everything', tx('EVERYTHING', 'ทั้งหมด')]];
      const qp = picker((data.QUESTS || []).map(q => ({ id: q.id, name: nm(q.name), sub: ev(q.category || ''), icon: () => uiIcon('scroll'), color: '#3a3a40', f: { cat: q.category || '' } })), { filters: [{ key: 'cat', label: tx('Category', 'หมวด'), values: [...new Set((data.QUESTS || []).map(q => q.category || ''))].map(c => [c, ev(c)]) }] });
      const titles = R.titleDefs(data); const tp = picker(titles.map(t => ({ id: t.id, name: nm(t.name) || t.id, sub: tx('Tier ', 'ขั้น ') + (t.tier || 1), icon: () => uiIcon('crown'), color: '#ffd04a' })), {});
      const ach = picker((data.ACHIEVEMENTS || []).map(a => ({ id: a.id, name: nm(a.name), sub: (g.qs?.achievements?.[a.id] ? tx('Unlocked', 'ปลดแล้ว') : tx('Locked', 'ล็อก')) + ' T' + (a.tier || 1), icon: () => uiIcon('trophy', 32, g.qs?.achievements?.[a.id] ? '#ffd04a' : '#6a6a70'), color: g.qs?.achievements?.[a.id] ? '#ffd04a' : '#3a3a40' })), {});
      return [sec(tx('Unlock', 'ปลดล็อก'), row(...U.map(([k, l]) => btn(l, () => run('player.unlock', { what: k }, 'Unlock ' + l), { id: 'unlock-' + k, cmd: 'player.unlock', danger: false })))),
        sec(tx('Quests', 'เควส'), qp.el, row(...[['accept', tx('Accept', 'รับ')], ['complete', tx('Complete', 'สำเร็จ')], ['reset', tx('Reset', 'รีเซ็ต')]].map(([op, l]) => btn(l, () => { const it = need1(qp, 'a quest'); if (it) run('quest.set', { op, id: it.id }, l + ' ' + it.name); }, { cmd: 'quest.set' })), btn(tx('Complete ALL', 'สำเร็จทั้งหมด'), () => run('quest.set', { op: 'completeAll' }, 'Complete all quests'), { id: 'quest-all', cmd: 'quest.set' }), btn(tx('Reset ALL', 'รีเซ็ตทั้งหมด'), () => run('quest.set', { op: 'resetAll' }, 'Reset all quests'), { cmd: 'quest.set' }))),
        sec(tx('Titles', 'ฉายา'), tp.el, row(btn(tx('Grant + equip', 'มอบ + สวม'), () => { const it = need1(tp, 'a title'); if (it) run('title.set', { id: it.id, equip: true }, 'Title ' + it.name); }, { cmd: 'title.set' }))),
        sec(tx('Achievements (locked = grey)', 'ความสำเร็จ'), ach.el, row(btn(tx('Unlock all achievements', 'ปลดทั้งหมด'), () => run('player.unlock', { what: 'achievements' }, 'Unlock achievements'), { cmd: 'player.unlock' })))];
    };
    // ============ ACTIVITIES ============
    tabs.act = () => {
      const dp = picker(mapList(['dungeon']), { filters: [{ key: 'biome', label: tx('Biome', 'ไบโอม'), values: biomes.map(b => [b, ev(b)]) }] }); const mode = seg(MODE_IDS.map(m => [m, nm(DUNGEON_MODES[m].name) || m]), 'normal'); const diff = seg(DIFFICULTIES.map(x => [x.id, nm(x.name)]), 'normal');
      const am = seg(GM_LISTS.ARENA_MODES.map(m => [m, ev(m)]), 'duel'), ad = seg([['easy', ev('easy')], ['normal', ev('normal')], ['hard', ev('hard')]], 'normal'); const bp = picker(bossList(), {});
      return [sec(tx('Dungeon', 'ดันเจี้ยน'), dp.el, row(lab(tx('Mode', 'โหมด')), mode.el), row(lab(tx('Tier', 'ระดับ')), diff.el), row(btn(tx('LAUNCH DUNGEON', 'เข้าดันเจี้ยน'), () => { const it = need1(dp, 'a dungeon'); if (it) run('dungeon.launch', { map: it.id, mode: mode.get(), diff: diff.get() }, 'Dungeon ' + it.name); }, { id: 'launch-dungeon', cmd: 'dungeon.launch' }))),
        sec(tx('Arena', 'สังเวียน'), row(am.el), row(lab(tx('Difficulty', 'ความยาก')), ad.el), row(btn(tx('LAUNCH ARENA', 'เข้าสังเวียน'), () => run('arena.launch', { mode: am.get(), diff: ad.get() }, 'Arena ' + am.get()), { id: 'launch-arena', cmd: 'arena.launch' }), btn(tx('World raid', 'ศึกเรด'), () => run('arena.launch', { mode: 'raid' }, 'Raid'), { id: 'launch-raid', cmd: 'arena.launch' })), bp.el, row(btn(tx('Boss arena (selected boss)', 'สังเวียนบอส'), () => { const it = need1(bp, 'a boss'); if (it) run('arena.launch', { mode: 'boss', boss: it.id, diff: ad.get() }, 'Boss arena ' + it.name); }, { id: 'launch-boss-arena', cmd: 'arena.launch' }))),
        sec(tx('Story', 'เนื้อเรื่อง'), row(btn(tx('Play ending', 'เล่นฉากจบ'), () => run('story.ending', {}, 'Ending'), { id: 'ending', cmd: 'story.ending' }), btn(tx('True ending + credits', 'ฉากจบจริง + เครดิต'), () => run('story.credits', {}, 'Credits'), { id: 'credits', cmd: 'story.credits' }), btn(tx('End boss fight', 'จบศึกบอส'), () => run('boss.end', {}, 'End boss'), { cmd: 'boss.end' })))];
    };
    // ============ WORLD ============
    tabs.world = () => {
      const ev = picker(WORLD_EVENT_TYPES.map(t => ({ id: t, name: nm(EVENT_GAMEPLAY[t]?.name) || t.replace(/-/g, ' '), sub: tx('World event', 'เหตุการณ์โลก'), icon: () => uiIcon(/moon|eclipse/.test(t) ? 'half' : /plague|invasion|portal/.test(t) ? 'skull' : /festival|treasure|harvest|caravan/.test(t) ? 'coin' : /meteor/.test(t) ? 'flame' : 'star'), color: '#ffd04a' })), {});
      const wp = picker(Object.keys(WEATHER_MODS).map(k => ({ id: k, name: nm(WEATHER_MODS[k].name) || k, sub: tx('Weather', 'สภาพอากาศ'), icon: () => uiIcon(/rain|fog|blizzard|miasma/.test(k) ? 'cloud' : /ash|embers|sand|dust/.test(k) ? 'flame' : 'spark'), color: '#9fd0ff' })), {});
      const tod = seg(GM_LISTS.TOD.map(t => [t, ev(t)]), g.tod || 'auto', v => run('world.time', { tod: v }, 'Time ' + v));
      return [sec(tx('World events', 'อีเวนต์โลก'), ev.el, row(btn(tx('Trigger', 'เริ่มอีเวนต์'), () => { const it = need1(ev, 'an event'); if (it) run('ai.event', { type: it.id }, 'Event ' + it.id); }, { id: 'event-start', cmd: 'ai.event' }), btn(tx('Stop selected', 'หยุดที่เลือก'), () => { const it = need1(ev, 'an event'); if (it) run('world.eventStop', { type: it.id }, 'Stop ' + it.id); }, { cmd: 'world.eventStop' }), btn(tx('Stop all', 'หยุดทั้งหมด'), () => run('world.eventStop', {}, 'Stop all events'), { id: 'event-stop-all', cmd: 'world.eventStop' }))),
        sec(tx('Weather', 'สภาพอากาศ'), wp.el, row(btn(tx('Apply weather', 'ใช้สภาพอากาศ'), () => { const it = need1(wp, 'weather'); if (it) run('world.weather', { kind: it.id }, 'Weather ' + it.id); }, { id: 'weather-apply', cmd: 'world.weather' }))), sec(tx('Time of day', 'ช่วงเวลา'), tod.el)];
    };
    // ============ SOCIAL ============
    tabs.soc = () => {
      const mp = picker(MERC_CATALOG.map(m => ({ id: m.id, name: nm(m.name), sub: `${ev(m.role)} R${m.rarity}`, icon: () => uiIcon(m.role === 'tank' ? 'shield' : m.role === 'support' ? 'spark' : 'swords'), color: RCOL[Math.min(6, m.rarity | 0)] })), {}); const ml = numIn(20, 1, 100, 'merc level');
      const gl = Object.values(g.guilds?.guilds || {}).filter(x => x.ai).map(x => ({ id: x.id, name: x.name, sub: 'Lv' + x.level + ' · ' + x.memberCount + tx(' members', ' สมาชิก'), icon: () => uiIcon('flag'), color: '#ffd04a' })); const gp = picker(gl, {}); const gname = h('input', { class: 'ds-input sm', placeholder: tx('Guild name', 'ชื่อกิลด์'), value: 'GM Guild', 'aria-label': 'guild name' }); const gf = numIn(10000, -1e9, 1e9, 'funds');
      const bc = numIn(3, 1, 20, 'bots'), bl = numIn(30, 1, 100, 'bot level'); const bcls = sel([['', tx('Any class', 'ทุกอาชีพ')], ...Object.keys(data.CLASS_DEFS).map(c => [c, nm(data.CLASS_DEFS[c].name) || c])], '');
      return [sec(tx('Mercenary', 'ทหารรับจ้าง'), mp.el, row(lab(tx('Lv', 'เลเวล')), ml.el, btn(tx('Hire (free)', 'จ้างฟรี'), () => { const it = need1(mp, 'a mercenary'); if (it) run('merc.hire', { type: it.id, lvl: ml.get() }, 'Hire ' + it.name); }, { id: 'merc-hire', cmd: 'merc.hire' }), btn(tx('Set level', 'ตั้งเลเวล'), () => run('merc.set', { op: 'level', value: ml.get() }, 'Merc level'), { cmd: 'merc.set' }), btn(tx('Renew contract', 'ต่อสัญญา'), () => run('merc.set', { op: 'renew' }, 'Renew'), { cmd: 'merc.set' }), btn(tx('Dismiss', 'ไล่ออก'), () => run('merc.set', { op: 'dismiss' }, 'Dismiss'), { cmd: 'merc.set' }))),
        sec(tx('Guild', 'กิลด์'), gp.el, row(gname, btn(tx('Create', 'สร้าง'), () => run('guild.set', { op: 'create', value: gname.value }, 'Create guild'), { id: 'guild-create', cmd: 'guild.set' }), btn(tx('Join selected', 'เข้าร่วม'), () => { const it = need1(gp, 'a guild'); if (it) run('guild.set', { op: 'join', id: it.id }, 'Join ' + it.name); }, { cmd: 'guild.set' }), btn(tx('Declare war', 'ประกาศสงคราม'), () => { const it = need1(gp, 'a guild'); if (it) run('guild.set', { op: 'war', id: it.id }, 'War ' + it.name); }, { cmd: 'guild.set' }), btn(tx('Leave', 'ออก'), () => run('guild.set', { op: 'leave' }, 'Leave guild'), { cmd: 'guild.set' })), row(lab('Funds'), gf.el, btn(tx('Add funds', 'เพิ่มเงินกิลด์'), () => run('guild.set', { op: 'funds', value: gf.get() }, 'Guild funds'), { cmd: 'guild.set' }), ...['member', 'officer', 'vice', 'leader'].map(r => btn(r, () => run('guild.set', { op: 'rank', value: r }, 'Rank ' + r), { cmd: 'guild.set' })))),
        sec(tx('Bots (AI players)', 'บอท (ผู้เล่น AI)'), row(lab(tx('Count', 'จำนวน')), bc.el, lab(tx('Lv', 'เลเวล')), bl.el, bcls.el, btn(tx('Spawn bots', 'เสกบอท'), () => run('bot.spawn', { count: bc.get(), lvl: bl.get(), cls: bcls.get() || null }, 'Spawn bots'), { id: 'bot-spawn', cmd: 'bot.spawn' }), btn(tx('Set ALL bot levels', 'ตั้งเลเวลบอททั้งหมด'), () => run('bot.level', { lvl: bl.get() }, 'Bot levels'), { cmd: 'bot.level' }), btn(tx('Party up (nearby)', 'ชวนเข้าปาร์ตี้'), () => run('bot.party', { count: bc.get() }, 'Bot party'), { id: 'bot-party', cmd: 'bot.party' }), btn(tx('Remove bots on map', 'ลบบอทในแมพ'), () => run('bot.remove', {}, 'Remove bots'), { id: 'bot-remove', cmd: 'bot.remove', danger: true })))];
    };
    // ============ ECONOMY ============
    tabs.eco = () => {
      const ip = picker(itemList().filter(i => i.d.price), { filters: [{ key: 'type', label: 'Type', values: types.map(t => [t, tt(t)]) }] }); const pv = numIn(1.5, 0.1, 10, 'price index');
      return [sec(tx('Market', 'ตลาด'), row(btn(tx('AI restock', 'ให้ AI ลงของ'), () => run('econ.market', { op: 'restock' }, 'Restock'), { id: 'mk-restock', cmd: 'econ.market' }), btn(tx('Clear AI listings', 'ล้างรายการ AI'), () => run('econ.market', { op: 'clear' }, 'Clear listings'), { cmd: 'econ.market' }), btn(tx('Crash prices', 'ราคาตก'), () => run('econ.market', { op: 'crash' }, 'Crash'), { cmd: 'econ.market' }), btn(tx('Boom prices', 'ราคาพุ่ง'), () => run('econ.market', { op: 'boom' }, 'Boom'), { cmd: 'econ.market' }), btn(tx('Reset market', 'รีเซ็ตตลาด'), () => run('econ.reset', {}, 'Reset market'), { cmd: 'econ.reset', danger: true }))),
        sec(tx('Price index of an item', 'ดัชนีราคาไอเทม'), ip.el, row(lab(tx('Index', 'ดัชนี')), pv.el, btn(tx('Set price index', 'ตั้งดัชนี'), () => { const it = need1(ip, 'an item'); if (it) run('econ.market', { op: 'price', id: it.id, value: pv.get() }, 'Price ' + it.name); }, { cmd: 'econ.market' }), btn(tx('Supply / demand', 'อุปสงค์'), () => { const it = need1(ip, 'an item'); if (it) run('econ.supply', { item: it.id }, 'Supply ' + it.name); }, { cmd: 'econ.supply' }))),
        sec(tx('Reports', 'รายงาน'), row(btn(tx('Money supply / sinks', 'เงินในระบบ'), () => run('econ.sinks', {}, 'Sinks'), { cmd: 'econ.sinks' }), btn(tx('Guild funds', 'เงินกิลด์'), () => run('econ.guildFunds', {}, 'Guild funds'), { cmd: 'econ.guildFunds' }), btn(tx('World history', 'ประวัติโลก'), () => run('ai.history', { n: 10 }, 'History'), { cmd: 'ai.history' })))];
    };
    // ============ SAVE ============
    tabs.save = () => [sec(tx('Save & backup', 'เซฟและสำรอง'), row(btn(tx('Save now', 'เซฟตอนนี้'), () => run('save.now', {}, 'Save'), { id: 'save-now', cmd: 'save.now' }), btn(tx('Create backup', 'สำรองข้อมูล'), () => run('save.backup', {}, 'Backup'), { id: 'backup', cmd: 'save.backup' }), btn(tx('Validate save', 'ตรวจเซฟ'), () => run('save.validate', {}, 'Validate'), { cmd: 'save.validate' }), btn(tx('Save info', 'ข้อมูลเซฟ'), () => run('save.meta', {}, 'Save meta'), { cmd: 'save.meta' }))),
      sec(tx('Destructive (asks for confirmation, auto-backup first)', 'อันตราย (ยืนยัน + สำรองก่อน)'), row(btn(tx('Restore backup', 'กู้คืนสำรอง'), () => run('save.restore', {}, 'Restore backup'), { id: 'restore', cmd: 'save.restore', danger: true }), btn(tx('Reset character', 'รีเซ็ตตัวละคร'), () => run('player.reset', {}, 'Reset character'), { id: 'reset-char', cmd: 'player.reset', danger: true }), btn(tx('Reset world', 'รีเซ็ตโลก'), () => run('save.resetWorld', {}, 'Reset world'), { id: 'reset-world', cmd: 'save.resetWorld', danger: true }), btn(tx('Clear GM items', 'ลบไอเทมทดสอบ'), () => run('item.clearTest', {}, 'Clear test items'), { cmd: 'item.clearTest', danger: true })))];
    // ============ ADVANCED ============
    tabs.adv = () => {
      let cat = CATEGORIES[0], q = ''; const list = h('div', { class: 'gm-list' }); const ct = sel(CATEGORIES.map(c => [c, c]), cat);
      const audit = h('pre', { class: 'gm-out', style: { maxHeight: '8em' } });
      const draw = () => { list.innerHTML = ''; const cmds = svc.listCommands(sess); if (!cmds.length) list.append(h('p', { class: 'hint bad', text: ui.t('adm.denied') })); cmds.filter(c => q ? (c.label + c.id).toLowerCase().includes(q) : c.category === ct.get()).forEach(cmd => { const arg = h('input', { class: 'ds-input sm', placeholder: '{"json":"args"}', 'aria-label': 'args ' + cmd.id }); list.append(h('div', { class: 'adm-cmd' + (cmd.dangerous ? ' danger' : '') }, h('div', { class: 'grow', style: { flex: 1 } }, h('b', { text: cmd.label }), h('small', { text: ' ' + cmd.id + (cmd.dangerous ? ' (dangerous)' : '') })), arg, btn('Run', () => { let a = {}; if (arg.value.trim()) { try { a = JSON.parse(arg.value); } catch (e) { ui.toast('bad JSON', 'bad'); return; } } run(cmd.id, a, cmd.label); }, { id: 'run-' + cmd.id }))); }); audit.textContent = svc.audit.slice(-25).reverse().map(a => `${new Date(a.t).toISOString().slice(11, 19)} ${a.cmd} ${a.args} -> ${a.outcome}`).join('\n'); };
      ct.el.onchange = draw; const s = h('input', { class: 'ds-input sm', placeholder: 'Search commands', 'aria-label': 'Search commands', oninput: e => { q = e.target.value.toLowerCase(); draw(); } }); draw();
      return [sec(tx('All commands', 'คำสั่งทั้งหมด'), row(ct.el, s, btn('Refresh log', draw)), list), sec(tx('Audit log (latest first)', 'บันทึกการใช้งาน'), audit)];
    };
    const TABS = [['items', 'Items', 'ไอเทม'], ['char', 'Character', 'ตัวละคร'], ['cur', 'Currency', 'เงินตรา'], ['cheat', 'Cheats', 'โกง'], ['tele', 'Teleport', 'วาร์ป'], ['mon', 'Monsters', 'มอนสเตอร์'], ['prog', 'Progress', 'ความคืบหน้า'], ['act', 'Activities', 'กิจกรรม'], ['world', 'World', 'โลก'], ['soc', 'Social', 'สังคม'], ['eco', 'Economy', 'เศรษฐกิจ'], ['save', 'Save', 'เซฟ'], ['adv', 'Advanced', 'ขั้นสูง']];
    const nav = h('div', { class: 'gm-tabs', role: 'tablist' }), content = h('div', { class: 'gm-content' }); let cur = d._gmTab && tabs[d._gmTab] ? d._gmTab : 'items';
    const render = () => { nav.innerHTML = ''; for (const [k, en, th] of TABS) nav.append(h('button', { class: 'ds-btn' + (cur === k ? ' on' : ''), role: 'tab', 'data-tab': k, text: tx(en, th), onclick: () => { cur = k; d._gmTab = k; render(); } })); content.innerHTML = ''; if (!allowed.size) { content.append(h('p', { class: 'hint bad', text: ui.t('adm.denied') })); return; } try { content.append(...tabs[cur]()); } catch (e) { content.append(h('pre', { class: 'gm-out', text: 'tab error: ' + e.message })); console.error(e); } info(); };
    body.append(hdr, nav, content, status); render();
    return info;
  };
}
