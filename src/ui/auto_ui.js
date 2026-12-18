// UI for AUTO-FARM and AUTO BUILD: HUD toggle button (F6), "AUTO" overlay, settings window, session summary window,
// Auto Build preview dialog (before / after + Apply / Cancel) and the buttons injected into the Skills and Presets windows.
// White / black / gold, simple rows. Game logic: game/autofarm.js, systems/autofarm_logic.js, systems/autoskill.js.
import { h } from './core.js';
import { getGameData } from '../systems/data.js';
import * as L from '../systems/autofarm_logic.js';
import * as AS from '../systems/autoskill.js';

const CSS = `
.af-btn.on{color:#000!important;background:linear-gradient(180deg,#ffe27a,#e8a81c)!important;box-shadow:0 0 0 1px #fff1b0,0 0 10px rgba(255,208,74,.6)}
.af-ovl{position:fixed;left:50%;top:6px;transform:translateX(-50%);z-index:14;pointer-events:none;display:none;background:#0a0a0bee;border:1px solid #e8b83a;border-left:5px solid #ffd04a;color:#fff;padding:3px 10px;font-size:12px;border-radius:2px;white-space:nowrap;text-shadow:0 1px 0 #000;max-width:calc(94 * var(--uvw))}
.af-ovl b{color:#ffd04a;letter-spacing:.12em;margin-right:8px}.af-ovl i.gi{animation:af-spin 2.4s linear infinite;margin-right:4px}.af-ovl span{color:#c2bba8;margin:0 6px}.af-ovl em{font-style:normal;color:#fff}.af-ovl.pause{border-left-color:#fff}.af-ovl .af-hint{color:#ffd04a}
@keyframes af-spin{to{transform:rotate(360deg)}}
.af-sec{border:1px solid #6a5a2a;background:#0a0a0b;padding:6px 8px;margin:0 0 6px}.af-sec>h4{margin:0 0 5px;color:#ffd04a;font-size:.86em;letter-spacing:.06em;text-transform:uppercase;border-bottom:1px solid #4a3a10;padding-bottom:3px}
.af-row{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:3px 0;font-size:.88em}.af-row>label{color:#e8e0c8;flex:1}.af-row input[type=range]{width:150px}.af-row .v{min-width:3em;text-align:right;color:#ffd04a;font-weight:700}
.af-row input[type=number]{width:5em}.af-cols{display:grid;grid-template-columns:1fr 1fr;gap:6px 10px}@media (max-width:900px){.af-cols{grid-template-columns:1fr}}
.af-stat{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin:4px 0}.af-stat div{background:#050506;border:1px solid #6a5a2a;padding:5px 6px;text-align:center}.af-stat b{display:block;color:#ffd04a;font-size:1.25em}.af-stat small{color:#c2bba8}
.af-foot{display:flex;gap:6px;justify-content:center;margin-top:6px}
.ab-row{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin:0 0 6px;padding:4px 6px;border:1px solid #e8b83a;background:linear-gradient(90deg,#0a0a0b,#2a2410 50%,#0a0a0b)}.ab-row small{color:#c2bba8}
.ab-table{width:100%;border-collapse:collapse;font-size:.85em;margin:4px 0}.ab-table td,.ab-table th{border:1px solid #3a3010;padding:2px 5px;text-align:left}.ab-table th{color:#ffd04a;background:#0a0a0b}.ab-table tr.chg td{background:#2a2410}
.ab-cell{display:flex;align-items:center;gap:5px}.ab-cell canvas{width:24px;height:24px;image-rendering:pixelated;background:#050506;border:1px solid #3a3a40}
.ab-pre{display:flex;gap:2px;margin:2px 0 6px}.ab-pre canvas{width:20px;height:20px;image-rendering:pixelated;background:#050506;border:1px solid #3a3a40}.ab-pre .em{width:20px;height:20px;border:1px dashed #3a3a40}
.af-win-scroll,#win-autobuild .ds-body,#win-autofarm .ds-body{max-height:calc(calc(100 * var(--uvh)) - 80px);overflow:auto}#win-autobuild .ab-table td{padding:1px 5px}#win-autobuild .ab-cell canvas{width:20px;height:20px}.ab-top{display:flex;gap:6px;justify-content:flex-end;position:sticky;top:-8px;z-index:2;background:#0a0a0b;padding:3px 0}.ab-list{font-size:.82em;color:#e8e0c8;line-height:1.5;max-height:120px;overflow:auto}.ab-list b{color:#ffd04a}.ab-cost{color:#ffd04a;font-weight:700}

#win-autofarm input[type=range],#win-autosummary input[type=range]{-webkit-appearance:none;appearance:none;height:18px;background:transparent;accent-color:#ffd04a;cursor:pointer;margin:0;--p:50%}
#win-autofarm input[type=range]::-webkit-slider-runnable-track{height:8px;background:linear-gradient(90deg,#ffd04a var(--p),#000 var(--p));border:1px solid #e8b83a;box-shadow:inset 0 0 0 1px #000}
#win-autofarm input[type=range]::-moz-range-track{height:8px;background:#000;border:1px solid #e8b83a}#win-autofarm input[type=range]::-moz-range-progress{height:8px;background:#ffd04a}
#win-autofarm input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:12px;height:18px;margin-top:-6px;background:#fff;border:2px solid #000;box-shadow:0 0 0 1px #ffd04a;border-radius:0}
#win-autofarm input[type=range]::-moz-range-thumb{width:10px;height:16px;background:#fff;border:2px solid #000;box-shadow:0 0 0 1px #ffd04a;border-radius:0}
#win-autofarm input[type=range]:focus-visible{outline:2px solid #fff;outline-offset:2px}
#win-autofarm input[type=checkbox],#win-autosummary input[type=checkbox]{accent-color:#ffd04a;width:16px;height:16px}
#win-autofarm .ds-row{display:flex;align-items:center;gap:8px}
.af-sum .af-stat{grid-template-columns:repeat(4,1fr);gap:8px;margin:8px 0}.af-sum .af-stat div{padding:9px 6px;background:#000;border:1px solid #e8b83a}.af-sum .af-stat b{font-size:1.7em;color:#fff1b0;line-height:1.1}.af-sum .af-stat small{display:block;margin-top:3px;font-size:.95em;color:#fff}
.af-sum .af-why{margin:0 0 4px;font-size:1.05em;color:#fff}.af-sum .af-why b{color:#ffd04a}.af-sum .af-sub{margin:0 0 6px;font-size:.95em;color:#d8d0b8}
.af-sum .af-time{display:flex;height:14px;border:1px solid #e8b83a;background:#000;margin:6px 0 4px}.af-sum .af-time i{display:block;height:100%}
.af-sum .af-leg{display:flex;flex-wrap:wrap;gap:4px 14px;font-size:.9em;color:#fff;margin:0 0 8px}.af-sum .af-leg span:before{content:"";display:inline-block;width:9px;height:9px;margin-right:5px;background:var(--c);border:1px solid #000;vertical-align:-1px}
.af-sum .af-det{display:grid;grid-template-columns:1fr 1fr;gap:2px 18px;font-size:.95em;margin:4px 0 8px}.af-sum .af-det div{display:flex;justify-content:space-between;border-bottom:1px solid #3a3010;padding:2px 0;color:#d8d0b8}.af-sum .af-det b{color:#ffd04a}
`;
const STR = { 'af.title': ['Auto-Farm', 'ออโต้ฟาร์ม'], 'af.summary': ['Auto-Farm summary', 'สรุปออโต้ฟาร์ม'], 'ab.title': ['Auto Build', 'จัดสกิลอัตโนมัติ'], 'p6.key.autofarm': ['Auto-farm on/off', 'เปิด/ปิดออโต้ฟาร์ม'], 'key.autofarm': ['Auto-farm on/off', 'เปิด/ปิดออโต้ฟาร์ม'] };

export function installAutoUI(ui) {
  const g = ui.g, T = (en, th) => (g.lang === 'th' ? th : en), D = () => getGameData();
  const i0 = g.i18n; g.i18n = (k, lang, v) => (STR[k] ? STR[k][lang === 'th' ? 1 : 0] : i0(k, lang, v));
  const st = document.createElement('style'); st.textContent = CSS; document.head.append(st);
  const nm = o => (o?.[g.lang] || o?.en || '');
  const cfg = () => g.afCfg(); const save = () => { g.afCfg(); g.saves?.saveSettings?.(g.settings); };
  const gi = n => h('i', { class: 'gi gi-' + n, 'aria-hidden': 'true' });

  // ---- HUD buttons --------------------------------------------------------------------------------------------------------
  const btn = h('button', { class: 'ds-btn hud-mb af-btn', id: 'af-toggle', 'aria-label': T('Auto-farm', 'ออโต้ฟาร์ม'), title: T('Auto-farm [F6]  (right-click: settings)', 'ออโต้ฟาร์ม [F6]  (คลิกขวา: ตั้งค่า)'), onclick: () => g.afToggle() }, h('span', null, gi('refreshR')), h('small', { text: 'F6' }));
  btn.addEventListener('contextmenu', e => { e.preventDefault(); ui.toggle('autofarm'); });
  const gbtn = h('button', { class: 'ds-btn hud-mb', id: 'af-settings', 'aria-label': T('Auto-farm settings', 'ตั้งค่าออโต้ฟาร์ม'), title: T('Auto-farm settings', 'ตั้งค่าออโต้ฟาร์ม'), onclick: () => ui.toggle('autofarm') }, h('span', null, gi('gear')), h('small', { text: 'AUTO' }));
  g.hud.menu.append(btn, gbtn);
  const kc = () => g.input.keys.autofarm || 'F6';
  addEventListener('keydown', e => { if (g.state !== 'play' || e.repeat || e.code !== kc()) return; const t = e.target; if (t && /INPUT|TEXTAREA|SELECT/.test(t.tagName)) return; e.preventDefault(); g.afToggle(); }, true);
  // ---- overlay ---------------------------------------------------------------------------------------------------------------
  const ovl = h('div', { class: 'af-ovl', id: 'af-overlay', role: 'status' }); ui.layer.append(ovl);
  const STATE = { hunt: ['Hunting', 'ล่ามอนสเตอร์'], toTown: ['Heading to town', 'กลับเมือง'], toTown2: ['Heading to town', 'กลับเมือง'], town: ['Town chores', 'จัดการในเมือง'], toMap: ['Travelling', 'เดินทางไปแมพ'], init: ['Starting', 'เริ่ม'] };
  const ACT = { fight: ['Fighting', 'กำลังสู้'], approach: ['Closing in', 'เข้าหาเป้าหมาย'], roam: ['Searching', 'ค้นหามอน'], loot: ['Picking up loot', 'เก็บของ'], rest: ['Resting', 'พัก'], flee: ['Evading danger', 'หลบอันตราย'] };
  const upd = () => {
    const af = g.af; btn.classList.toggle('on', !!(af && af.on)); if (!af || !af.on || g.state !== 'play') { ovl.style.display = 'none'; return; }
    const s = af.sess, c = g.char; const lab = af.pause ? T('Paused (window open)', 'หยุดชั่วคราว (เปิดหน้าต่าง)') : (g.player?.dead ? T('Dead - respawning', 'ตาย - รอเกิดใหม่') : T(...((af.state === 'hunt' || af.state === 'toTown' || af.state === 'toMap') && ACT[af.cat] && (af.cat === 'flee' || af.state === 'hunt') ? ACT[af.cat] : (STATE[af.state] || STATE.hunt))));
    const mp = D().MAP_BY_ID[af.farmMap]; ovl.className = 'af-ovl' + (af.pause ? ' pause' : ''); ovl.style.display = 'block';
    ovl.replaceChildren(gi('refreshR'), h('b', { text: 'AUTO' }), h('em', { text: lab }), h('span', { text: '|' }), h('em', { text: (mp ? nm(mp.name) : '-') }), h('span', { text: '|' }), document.createTextNode(`Lv ${c.lvl}  ${T('Kills', 'ฆ่า')} ${s.kills}  EXP/${T('min', 'นาที')} ${s.expPerMin.toLocaleString()}  ◈${(c.gold - af.goldStart) >= 0 ? '+' : ''}${c.gold - af.goldStart}  ${T('Drops', 'ดรอป')} ${s.drops}  :skull:${s.deaths}  ${L.fmtTime(s.elapsed)}`), h('span', { text: '|' }), h('span', { class: 'af-hint', text: T('move/attack to take control · F6 stop', 'กดเดิน/โจมตีเพื่อควบคุมเอง · F6 หยุด') }));
  };
  setInterval(upd, 250); g.on('autofarm', upd);
  setInterval(() => { if (g.state === 'play' && g.char) g.afKeepArranged?.(); }, 1000);
  g.on('levelup', () => { const f = g.char.flags?.autoSkill; if (f && f.spend && !(g.af && g.af.on)) { const plan = g.autoBuildPlan({ focus: f.focus || 'balanced' }); g.autoBuildApply(plan, { silent: true }); } });

  // ---- shared widgets --------------------------------------------------------------------------------------------------------
  const iconOf = e => { try { const ic = g.hud.iconFor(e); if (!ic) return null; const cv = h('canvas', { width: 32, height: 32 }); cv.getContext('2d').drawImage(ic, 0, 0, 32, 32); return cv; } catch { return null; } };
  const entryOf = id => (id ? (id.startsWith('item:') ? { t: 'item', id: id.slice(5) } : { t: 'skill', id }) : null);
  const labelOf = id => { if (!id) return T('(empty)', '(ว่าง)'); if (id.startsWith('item:')) return nm(D().ITEM_BY_ID[id.slice(5)]?.name) || id; return nm(g.getSkill(id)?.name) || id; };
  const cellOf = id => h('div', { class: 'ab-cell' }, iconOf(entryOf(id)) || h('span'), h('span', { text: labelOf(id) }));
  const row = (label, ctl, hint) => h('div', { class: 'af-row' }, h('label', { text: label, title: hint || '' }), ctl);
  const sel = (k, opts, after) => h('select', { class: 'ds-input', 'aria-label': k, onchange: e => { const v = e.target.value; cfg()[k] = isNaN(+v) || v === '' ? v : +v; save(); after?.(); } }, ...opts.map(([v, l]) => h('option', { value: v, selected: String(cfg()[k]) === String(v), text: l })));
  const chk = (k, after) => h('input', { type: 'checkbox', checked: !!cfg()[k], 'aria-label': k, onchange: e => { cfg()[k] = e.target.checked; save(); after?.(); } });
  const fill = (el, min, max) => el.style.setProperty('--p', ((el.value - min) / Math.max(1, max - min) * 100).toFixed(1) + '%');
  const pct = (k, min = 0, max = 90) => { const v = h('span', { class: 'v', text: Math.round(cfg()[k] * 100) + '%' }); const r = h('input', { type: 'range', min, max, step: 5, value: Math.round(cfg()[k] * 100), 'aria-label': k, oninput: e => { cfg()[k] = +e.target.value / 100; v.textContent = e.target.value + '%'; fill(e.target, min, max); save(); } }); fill(r, min, max); return h('div', { class: 'ds-row' }, r, v); };
  const num = (k, min, max) => h('input', { type: 'number', class: 'ds-input', min, max, value: cfg()[k], 'aria-label': k, onchange: e => { cfg()[k] = Math.max(min, Math.min(max, +e.target.value || 0)); e.target.value = cfg()[k]; save(); } });
  const RAR = [0, 1, 2, 3, 4, 5, 6].map(r => [r, nm(ui.windows && { en: ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary', 'Mythic', 'Divine'][r], th: ['ธรรมดา', 'ไม่ธรรมดา', 'หายาก', 'เอพิค', 'ตำนาน', 'มิธิค', 'เทพ'][r] }) + (r ? '+' : '')]);
  const stat = (b, s) => h('div', null, h('b', { text: b }), h('small', { text: s }));


  const TCAT = [['fight', 'Fighting', 'สู้', '#ffd04a'], ['approach', 'Closing in', 'เข้าหา', '#e8a81c'], ['roam', 'Searching', 'ค้นหา', '#b8860b'], ['loot', 'Looting', 'เก็บของ', '#fff'], ['travel', 'Travelling', 'เดินทาง', '#8a8a92'], ['town', 'Town', 'ในเมือง', '#5a5a62'], ['rest', 'Resting', 'พัก', '#3a3a40'], ['flee', 'Retreating', 'ถอย', '#c94a3a']];
  const sumBlock = j => {
    const per = j.elapsed >= 60 ? j.expPerMin : (j.exp && j.elapsed >= 5 ? Math.round(j.exp / j.elapsed * 60) : 0), tm = j.time || {}, tot = Object.values(tm).reduce((a, v) => a + v, 0) || 1;
    const bar = h('div', { class: 'af-time' }), leg = h('div', { class: 'af-leg' }); for (const [k, en, th, col] of TCAT) { const v = tm[k] || 0; if (!v) continue; bar.append(h('i', { style: `width:${(v / tot * 100).toFixed(1)}%;background:${col}`, title: T(en, th) })); const sp = h('span', { text: `${T(en, th)} ${Math.round(v / tot * 100)}%` }); sp.style.setProperty('--c', col); leg.append(sp); }
    const det = (a, b) => h('div', null, h('span', { text: a }), h('b', { text: String(b) }));
    return h('div', { class: 'af-sum' },
      h('div', { class: 'af-stat' }, stat(j.kills, T('Kills', 'ฆ่ามอน')), stat(per.toLocaleString(), 'EXP / ' + T('min', 'นาที')), stat((j.goldNet >= 0 ? '+' : '') + j.goldNet, T('Gold net', 'ทองสุทธิ')), stat(j.drops, T('Loot picked', 'ของที่เก็บ')),
        stat(j.startLvl + ' → ' + j.endLvl, T('Level', 'เลเวล')), stat(j.deaths, T('Deaths', 'ตาย')), stat(j.sold + ' / ' + j.trips, T('Sold / town trips', 'ขาย / เข้าเมือง')), stat(L.fmtTime(j.elapsed), T('Time', 'เวลา'))),
      bar, leg,
      h('div', { class: 'af-det' }, det(T('Gold from selling', 'ทองจากการขาย'), '◈' + (j.soldGold || 0)), det(T('Potions used / bought', 'ยาที่ใช้ / ซื้อ'), (j.potionsUsed || 0) + ' / ' + (j.bought || 0)), det(T('Dodges / dashes', 'หลบ / พุ่ง'), j.dodges || 0), det(T('Kites / retreats', 'ถอยยิง / ถอยหนี'), (j.kites || 0) + ' / ' + (j.retreats || 0))));
  };

  // ---- settings window ------------------------------------------------------------------------------------------------------------
  ui.register('autofarm', { title: 'af.title', w: 760, build(body) {
    const render = () => {
      body.innerHTML = ''; const af = g.afInit(), c = g.char, s = af.sess, on = af.on; const maps = D().MAPS.filter(m => L.mapAllowed(m, { allowDungeon: true }));
      const best = c ? L.chooseFarmMap(D().MAPS, c.lvl, cfg(), af.farmMap) : null; const bm = D().MAP_BY_ID[best];
      body.append(h('div', { class: 'ds-row af-foot' }, h('button', { class: 'ds-btn big' + (on ? ' on' : ''), id: 'af-start', text: on ? T('STOP AUTO-FARM', 'หยุดออโต้ฟาร์ม') : T('START AUTO-FARM', 'เริ่มออโต้ฟาร์ม'), onclick: () => { g.afToggle(); ui.close('autofarm'); } }), h('small', { class: 'dim', text: T(`Hotkey [${g.input.keys.autofarm || 'F6'}] · best map now: `, `ปุ่มลัด [${g.input.keys.autofarm || 'F6'}] · แมพที่เหมาะตอนนี้: `) + (bm ? `${nm(bm.name)} (Lv ${bm.lvl[0]}-${bm.lvl[1]})` : '-') })));
      const A = h('div', { class: 'af-sec' }, h('h4', { text: T('Where to farm', 'ฟาร์มที่ไหน') }),
        row(T('Map mode', 'โหมดเลือกแมพ'), sel('mapMode', [['auto', T('Auto (best for my level)', 'อัตโนมัติ (เหมาะกับเลเวล)')], ['advance', T('Auto-advance when level exceeds range', 'เลื่อนแมพเมื่อเลเวลเกินช่วง')], ['lock', T('Locked map', 'ล็อกแมพ')]], render)),
        row(T('Locked map', 'แมพที่ล็อก'), sel('lockMap', [['', '-'], ...maps.filter(m => m.kind === 'field' || cfg().allowDungeon).map(m => [m.id, `${nm(m.name)} (Lv ${m.lvl[0]}-${m.lvl[1]})`])]), T('Used when the map mode is Locked', 'ใช้เมื่อเลือกโหมดล็อกแมพ')),
        row(T('Max monster rank', 'ระดับมอนสเตอร์สูงสุดที่สู้'), sel('maxRank', [['normal', T('Normal', 'ธรรมดา')], ['elite', T('Elite', 'อีลิท')], ['champion', T('Champion', 'แชมเปี้ยน')], ['miniboss', T('Mini-boss', 'มินิบอส')]])),
        row(T('Fight bosses', 'สู้บอส'), chk('allowBoss')), row(T('Allow dungeons', 'อนุญาตดันเจี้ยน'), chk('allowDungeon')), row(T('Allow in PvP / arena (not advised)', 'อนุญาตใน PvP / สนาม (ไม่แนะนำ)'), chk('allowPvp')));
      const B = h('div', { class: 'af-sec' }, h('h4', { text: T('Potions & safety', 'ยาและความปลอดภัย') }), row(T('Drink HP potion below', 'ดื่มยา HP เมื่อต่ำกว่า'), pct('hpPotAt')), row(T('Drink MP potion below', 'ดื่มยา MP เมื่อต่ำกว่า'), pct('mpPotAt')), row(T('Flee to town below (no potions)', 'หนีกลับเมืองเมื่อต่ำกว่า (ไม่มียา)'), pct('fleeAt')), row(T('Keep mana reserve', 'เก็บมานาสำรอง'), pct('mpReserve', 0, 60)));
      const C = h('div', { class: 'af-sec' }, h('h4', { text: T('Loot & junk', 'ของดรอปและขยะ') }), row(T('Pick up items from', 'เก็บไอเทมตั้งแต่'), sel('pickRarity', RAR)), row(T('Sell items below', 'ขายไอเทมที่ต่ำกว่า'), sel('sellBelow', RAR.slice(0, 4))), row(T('Sell crafting materials', 'ขายวัตถุดิบ'), chk('sellMaterials')), row(T('Keep gear better than worn', 'เก็บของที่ดีกว่าที่ใส่'), chk('keepEquipUpgrades')), h('small', { class: 'dim', text: T('Locked items and Epic+ are never sold. Follows your loot filter.', 'ของที่ล็อกและระดับเอพิคขึ้นไปจะไม่ถูกขาย ใช้ตามตัวกรองดรอปของคุณ') }));
      const E = h('div', { class: 'af-sec' }, h('h4', { text: T('Return to town when', 'กลับเมืองเมื่อ') }), row(T('Free bag slots ≤', 'ช่องกระเป๋าว่าง ≤'), num('townBagFree', 0, 40)), row(T('Healing potions ≤', 'ยาฟื้นพลัง ≤'), num('townPotions', 0, 50)), row(T('Durability ≤ (%)', 'ความทนทาน ≤ (%)'), pct('townDurability', 0, 90)), row(T('Repair gear', 'ซ่อมอุปกรณ์'), chk('repair')), row(T('Buy HP potions up to', 'ซื้อยา HP ให้ถึง'), num('buyHeal', 0, 99)), row(T('Buy MP potions up to', 'ซื้อยา MP ให้ถึง'), num('buyMana', 0, 99)));
      const F = h('div', { class: 'af-sec' }, h('h4', { text: T('Progress', 'การเติบโต') }), row(T('Stop at level (0 = never)', 'หยุดที่เลเวล (0 = ไม่หยุด)'), num('stopLevel', 0, 100)), row(T('Auto respawn and resume', 'เกิดใหม่และเล่นต่อเอง'), chk('autoRespawn')), row(T('Stop after deaths', 'หยุดเมื่อตายเกิน'), num('maxDeaths', 0, 20)), row(T('Auto-allocate stat points', 'แจกแต้มสถานะอัตโนมัติ'), chk('autoStats')), row(T('Auto build skills (Farm preset)', 'จัดสกิลอัตโนมัติ (พรีเซ็ตฟาร์ม)'), chk('autoBuild')), h('div', { class: 'ds-row' }, h('button', { class: 'ds-btn sm', text: T('Auto Build preview...', 'ดูตัวอย่างจัดสกิล...'), onclick: () => ui.show('autobuild') })));
      body.append(h('div', { class: 'af-cols' }, h('div', null, A, B), h('div', null, C, E, F)));
      const sm = h('div', { class: 'af-sec' }, h('h4', { text: T('Session summary', 'สรุปรอบนี้') }));
      const j = on ? { ...s.toJSON(), startLvl: s.startLvl, endLvl: c.lvl, goldNet: c.gold - af.goldStart } : (af.last || null);
      if (j) sm.append(sumBlock(j)); else sm.append(h('small', { class: 'dim', text: T('Nothing yet. Start auto-farm to collect stats.', 'ยังไม่มีข้อมูล เริ่มออโต้ฟาร์มเพื่อเก็บสถิติ') }));
      body.append(sm);
    };
    render(); const iv = setInterval(() => { if (ui.isOpen('autofarm') && g.af?.on) { const keep = body.scrollTop; render(); body.scrollTop = keep; } }, 2500); return render;
  } });
  ui.register('autosummary', { title: 'af.summary', w: 640, build(body) {
    const af = g.afInit(), j = af.last; if (!j) { body.append(h('p', { text: '-' })); return; }
    const why = { input: T('You took control', 'คุณควบคุมเอง'), manual: T('Stopped', 'หยุดโดยผู้เล่น'), level: T('Target level reached', 'ถึงเลเวลเป้าหมาย'), deaths: T('Too many deaths', 'ตายเกินกำหนด'), pvp: T('PvP / arena', 'อยู่ใน PvP/สนาม'), bag: T('Bag full', 'กระเป๋าเต็ม'), nomap: T('No suitable map', 'ไม่มีแมพที่เหมาะสม') }[j.reason] || j.reason;
    body.append(h('p', { class: 'af-why af-sum' }, h('b', { text: T('Stopped: ', 'หยุดเพราะ: ') }), why), h('p', { class: 'af-sub af-sum', text: (nm(D().MAP_BY_ID[j.map]?.name) || '') + (j.elapsed ? '  ·  ' + L.fmtTime(j.elapsed) : '') }), sumBlock(j), h('div', { class: 'af-foot' }, h('button', { class: 'ds-btn', text: T('Settings', 'ตั้งค่า'), onclick: () => { ui.close('autosummary'); ui.show('autofarm'); } }), h('button', { class: 'ds-btn', text: T('Close', 'ปิด'), onclick: () => ui.close('autosummary') })));
  } });

  // ---- Auto Build preview dialog ---------------------------------------------------------------------------------------------------------
  const FOC = { balanced: ['Balanced', 'สมดุล'], single: ['Single target', 'เป้าหมายเดียว'], aoe: ['AoE', 'กลุ่มศัตรู'], survival: ['Survival', 'เอาตัวรอด'] };
  ui.register('autobuild', { title: 'ab.title', w: 780, build(body) {
    const c = () => g.char; const flags = () => (c().flags.autoSkill || (c().flags.autoSkill = {}));
    let focus = flags().focus || 'balanced', respec = false; const R = () => {
      body.innerHTML = ''; const plan = g.autoBuildPlan({ focus, respec });
      const fo = h('div', { class: 'ab-row' }, h('b', { text: T('Focus', 'โฟกัส') }), ...AS.FOCUSES.map(f => h('button', { class: 'ds-btn sm' + (focus === f ? ' on' : ''), 'data-focus': f, text: T(...FOC[f]), onclick: () => { focus = f; R(); } })),
        h('label', null, h('input', { type: 'checkbox', id: 'ab-respec', checked: respec, onchange: e => { respec = e.target.checked; R(); } }), ' ' + T(`Respec first (cost ◈${50 * c().lvl})`, `รีเซ็ตแต้มก่อน (ราคา ◈${50 * c().lvl})`)));
      const keep = h('div', { class: 'ab-row' }, h('label', null, h('input', { type: 'checkbox', id: 'ab-keep', checked: !!flags().keep, onchange: e => { flags().keep = e.target.checked; flags().focus = focus; flags().sig = AS.skillSetKey(c().skills, c().sinSkills); } }), ' ' + T('Keep auto-arranged (re-arrange when new skills are learned)', 'จัดอัตโนมัติต่อเนื่อง (จัดใหม่เมื่อเรียนสกิลใหม่)')),
        h('label', null, h('input', { type: 'checkbox', id: 'ab-spend', checked: !!flags().spend, onchange: e => { flags().spend = e.target.checked; } }), ' ' + T('Also spend new skill points on level-up', 'ใช้แต้มสกิลใหม่ตอนเลเวลอัพด้วย')));
      const t = h('table', { class: 'ab-table' }, h('tr', null, h('th', { text: T('Slot', 'ช่อง') }), h('th', { text: T('Before', 'ก่อน') }), h('th', { text: T('After', 'หลัง') })));
      AS.planDiff(plan).forEach(r => t.append(h('tr', { class: r.changed ? 'chg' : '' }, h('td', { text: (r.slot + 1) % 10 }), h('td', null, cellOf(r.before)), h('td', null, cellOf(r.after)))));
      const lst = h('div', { class: 'ab-list' }); const sk = id => nm(g.getSkill(id)?.name) || id;
      if (plan.respec && plan.respecCost) lst.append(h('div', null, h('b', { text: T('Respec: ', 'รีเซ็ต: ') }), `◈${plan.respecCost} · +${plan.refunded} SP`));
      lst.append(h('div', null, h('b', { text: T('Learn: ', 'เรียนใหม่: ') }), plan.learn.length ? plan.learn.map(l => sk(l.id)).join(', ') : '-'));
      lst.append(h('div', null, h('b', { text: T('Upgrade: ', 'อัปเกรด: ') }), plan.upgrade.length ? Object.entries(plan.upgrade.reduce((m, u) => (m[u.id] = u.to, m), {})).map(([id, to]) => `${sk(id)} → Lv${to}`).join(', ') : '-'));
      lst.append(h('div', null, h('b', { text: T('Skill points: ', 'แต้มสกิล: ') }), `${plan.spBefore} → ${plan.spAfter}` + (plan.reserve ? T(` (reserve ${plan.reserve} for: `, ` (เก็บ ${plan.reserve} ไว้สำหรับ: `) + plan.reserveFor.map(sk).join(', ') + ')' : '')));
      lst.append(h('div', null, h('b', { text: T('Gold cost: ', 'ค่าใช้จ่าย: ') }), h('span', { class: 'ab-cost', text: '◈' + plan.goldCost }), T(' (upgrades only; learning is free, nothing is reset unless ticked)', ' (เฉพาะอัปเกรด เรียนฟรี ไม่รีเซ็ตถ้าไม่ติ๊ก)')));
      const pre = h('div', null, h('b', { text: T('Presets generated', 'พรีเซ็ตที่จะสร้าง') })); for (const k of AS.PRESET_KINDS) { const bar = h('div', { class: 'ab-pre', 'data-kind': k }); plan.presets[k].forEach(e => bar.append(e ? (iconOf(e) || h('span', { class: 'em' })) : h('span', { class: 'em' }))); pre.append(h('small', { text: { farming: T('Farm', 'ฟาร์ม'), boss: T('Boss', 'บอส'), pvp: 'PvP' }[k] }), bar); }
      const acts = h('div', { class: 'ab-top' }, h('button', { class: 'ds-btn big', id: 'ab-apply', text: T('Apply', 'ใช้'), onclick: () => { flags().focus = focus; g.autoBuildApply(plan, {}); ui.close('autobuild'); } }), h('button', { class: 'ds-btn big', id: 'ab-cancel', text: T('Cancel', 'ยกเลิก'), onclick: () => ui.close('autobuild') }));
      body.append(acts, fo, keep, t, lst, pre);
    }; R(); return R;
  } });

  // ---- inject buttons: skills window, presets window, settings > gameplay ----------------------------------------------------------------------
  const inject = (id, mk, cls) => { const d = ui.windows[id]; if (!d || d._ab) return; d._ab = true; const b0 = d.build; d.build = function (body, u, a) { const r = b0.call(this, body, u, a); const run = () => { if (!body.querySelector('.' + cls)) body.prepend(mk()); }; new MutationObserver(run).observe(body, { childList: true }); run(); return r; }; };
  const abRow = () => h('div', { class: 'ab-row' }, h('button', { class: 'ds-btn sm', id: 'ab-open', onclick: () => ui.show('autobuild') }, gi('spark'), ' ' + T('Auto Build', 'จัดสกิลอัตโนมัติ')), h('label', null, h('input', { type: 'checkbox', checked: !!g.char.flags.autoSkill?.keep, onchange: e => { const f = g.char.flags.autoSkill || (g.char.flags.autoSkill = {}); f.keep = e.target.checked; f.sig = AS.skillSetKey(g.char.skills, g.char.sinSkills); } }), ' ' + T('Keep auto-arranged', 'จัดอัตโนมัติต่อเนื่อง')), h('small', { text: T('best skills, points, hotbar and Farm / Boss / PvP presets', 'เลือกสกิลที่ดีที่สุด แจกแต้ม จัดแถบลัด และพรีเซ็ตฟาร์ม/บอส/PvP') }));
  inject('skills', abRow, 'ab-row'); inject('presets', abRow, 'ab-row');
  const sw = ui.windows.settings; if (sw && !sw._af) { sw._af = true; const b0 = sw.build; sw.build = function (body, u, a) { const r = b0.call(this, body, u, a); const run = () => { const c = body.querySelector('.set-body[data-tab="gameplay"]'); if (c && !c.querySelector('#af-open-set')) c.append(h('div', { class: 'ds-row' }, h('button', { class: 'ds-btn sm', id: 'af-open-set', onclick: () => ui.show('autofarm') }, gi('refreshR'), ' ' + T('Auto-farm settings', 'ตั้งค่าออโต้ฟาร์ม')))); }; new MutationObserver(run).observe(body, { childList: true, subtree: true }); run(); return r; }; }
}
