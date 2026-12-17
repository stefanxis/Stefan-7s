// System UI: main menu, character slots, creation, pause, settings (incl. key rebinding), admin console window.
import { h, RCOL } from './core.js';
import { getGameData } from '../systems/data.js';
import { CATEGORIES } from '../systems/admin.js';
import { DEFAULT_KEYS } from '../game/input.js';

export function installSystem(ui) {
  const g = ui.g, D = () => getGameData();

  // ---------- full screen overlays (menu / slots / creation) --------------------------------------------------------
  ui.screen = null;
  ui.showScreen = (name, arg) => {
    ui.screen?.remove(); const bg = h('canvas', { class: 'scr-bg', width: 480, height: 270 }); try { const b = g.art.background('menu', 480, 270, 7); bg.getContext('2d').drawImage(b, 0, 0); } catch (e) { }
    const root = h('div', { class: 'scr' }, bg); ui.screen = root; ui.layer.append(root); ui.hud && ui.hud.setVisible(name === 'play'); if (name === 'play') { root.remove(); ui.screen = null; ui.g.input.enabled = true; return; }
    g.input.enabled = false; g.state = name === 'menu' ? 'menu' : 'menu'; const c = h('div', { class: 'scr-body' }); root.append(c);
    if (name === 'menu') mainMenu(c); else if (name === 'slots') slots(c); else if (name === 'create') create(c, arg); else if (name === 'gallery') gallery(c);
    root.querySelector('button')?.focus();
  };
  const mainMenu = c => {
    const logo = g.art.logo(); const lg = h('canvas', { class: 'logo', width: logo.width, height: logo.height }); lg.getContext('2d').drawImage(logo, 0, 0);
    c.append(lg, h('p', { class: 'tagline', text: ui.t('menu.tagline') }), h('div', { class: 'menu-btns' },
      h('button', { class: 'ds-btn big', text: ui.t('menu.start'), onclick: () => ui.showScreen('slots') }),
      h('button', { class: 'ds-btn big', text: ui.t('menu.settings'), onclick: () => ui.show('settings') }),
      h('button', { class: 'ds-btn big', text: ui.t('menu.gallery'), onclick: () => ui.showScreen('gallery') }),
      h('button', { class: 'ds-btn big', text: g.lang === 'th' ? 'English' : 'ภาษาไทย', onclick: () => { g.setLang(g.lang === 'th' ? 'en' : 'th'); ui.showScreen('menu'); } })),
      h('p', { class: 'foot', text: ui.t('menu.localSave') }));
  };
  const slots = async c => {
    c.append(h('h2', { text: ui.t('menu.slots') })); const row = h('div', { class: 'slot-row' }); c.append(row, h('button', { class: 'ds-btn', text: ui.t('ui.back'), onclick: () => ui.showScreen('menu') }));
    const list = await g.saves.list(); for (let i = 0; i < 3; i++) { const m = list[i]?.meta; const card = h('div', { class: 'ds-panel slot-card' });
      if (m) { const cd = D().CLASS_DEFS[m.cls]; card.append(h('h3', { text: m.name }), h('div', { text: `Lv ${m.lvl} ${ui.name(cd?.name)}` }), h('div', { class: 'hint', text: `${ui.name(D().SIN_DEFS[m.sin]?.name)} · ${m.map || ''}` }), h('div', { class: 'hint', text: new Date(m.savedAt || m.time || 0).toLocaleString() }), h('div', { class: 'ds-row' }, h('button', { class: 'ds-btn', text: ui.t('menu.continue'), onclick: () => g.loadGame(i) }), h('button', { class: 'ds-btn danger', text: ui.t('ui.delete'), onclick: () => ui.confirm(ui.t('menu.confirmDelete') + ' ' + m.name + '?', async () => { await g.saves.remove(i); ui.showScreen('slots'); }, { danger: true }) }))); }
      else card.append(h('h3', { class: 'hint', text: ui.t('menu.emptySlot') }), h('button', { class: 'ds-btn', text: ui.t('menu.newChar'), onclick: () => ui.showScreen('create', { slot: i }) })); row.append(card); }
  };
  const create = (c, arg) => {
    let cls = 'swordsman', sin = 'pride'; const slot = arg?.slot ?? 0; const name = h('input', { class: 'ds-input', value: ui.t('menu.defaultName'), maxlength: 14, 'aria-label': 'Name' });
    const clsRow = h('div', { class: 'pick-row' }), sinRow = h('div', { class: 'pick-row' }), prev = h('canvas', { class: 'prev', width: 128, height: 128 }), info = h('div', { class: 'ds-panel create-info' });
    let t0 = 0, raf = 0; const loop = ts => { if (!prev.isConnected) return; const s = g.art.char(cls, { sin, weaponType: D().ITEM_BY_ID[D().CLASS_DEFS[cls].startWeapon]?.weaponType }); const x = prev.getContext('2d'); x.clearRect(0, 0, 128, 128); x.imageSmoothingEnabled = false; const m = s.meta, a = m.anims.idle, f = Math.floor(ts / 1000 * a.fps) % a.frames; const sx = f * m.fw, sy = (m.dirs.indexOf('down') * Object.keys(m.anims).length + a.index) * m.fh; x.drawImage(s.canvas, sx, sy, m.fw, m.fh, 0, 0, 128, 128); raf = requestAnimationFrame(loop); }; requestAnimationFrame(loop);
    const refresh = () => { clsRow.innerHTML = ''; sinRow.innerHTML = ''; for (const k of ['swordsman', 'archer', 'mage', 'assassin', 'paladin', 'necromancer']) clsRow.append(h('button', { class: 'ds-btn pick' + (cls === k ? ' on' : ''), text: ui.name(D().CLASS_DEFS[k].name), onclick: () => { cls = k; refresh(); } })); for (const k of ['pride', 'greed', 'lust', 'envy', 'gluttony', 'wrath', 'sloth']) { const col = { pride: '#ffd84a', greed: '#4ade80', lust: '#ff6ab0', envy: '#3ecf8e', gluttony: '#c98a3c', wrath: '#ff3a2a', sloth: '#6a8cff' }[k]; sinRow.append(h('button', { class: 'ds-btn pick' + (sin === k ? ' on' : ''), style: { borderColor: col, color: sin === k ? '#000' : col, background: sin === k ? col : '' }, text: ui.name(D().SIN_DEFS[k].name), onclick: () => { sin = k; refresh(); } })); }
      const cd = D().CLASS_DEFS[cls], sd = D().SIN_DEFS[sin]; info.innerHTML = ''; info.append(h('b', { text: ui.name(cd.name) }), h('p', { text: ui.name(cd.desc) }), h('b', { style: { color: g.sinColors?.[sin] }, text: ui.name(sd.name) }), h('p', { text: ui.name(sd.desc) }), h('div', { class: 'tip-line', text: ui.t('ui.blessing') + ': ' + Object.entries(sd.blessing).filter(([, v]) => typeof v === 'number').map(([k, v]) => `${ui.t('stat.' + k)} +${Math.abs(v) < 1 ? Math.round(v * 1000) / 10 + '%' : v}`).join(', ') }), h('div', { class: 'tip-line', text: ui.t('ui.synergy') + ': ' + (sd.synergy?.[cls] ? ui.name(sd.synergy[cls].name) + ' — ' + ui.name(sd.synergy[cls].desc) : '-') }), h('p', { class: 'hint', text: ui.t('create.permanent') })); };
    refresh();
    c.append(h('h2', { text: ui.t('menu.create') }), h('div', { class: 'create-layout' }, h('div', null, prev, h('label', null, ui.t('create.name')), name), h('div', { class: 'grow' }, h('b', { text: ui.t('create.class') }), clsRow, h('b', { text: ui.t('create.sin') }), sinRow, info)), h('div', { class: 'ds-row' }, h('button', { class: 'ds-btn big', id: 'create-go', text: ui.t('create.begin'), onclick: () => { const n = name.value.trim() || 'Hero'; ui.screen.remove(); ui.screen = null; g.startNew({ name: n, cls, sin, slot }); } }), h('button', { class: 'ds-btn', text: ui.t('ui.back'), onclick: () => ui.showScreen('slots') })));
  };
  const gallery = c => { c.append(h('h2', { text: ui.t('menu.gallery') }), h('button', { class: 'ds-btn', text: ui.t('ui.back'), onclick: () => ui.showScreen('menu') })); const host = h('div', { class: 'gal-host' }); c.append(host); try { g.art.gallery(host); } catch (e) { host.textContent = String(e); } };

  // ---------- pause menu ---------------------------------------------------------------------------------------------
  ui.register('menu', { title: 'win.menu', w: 360, pause: true, build(body) {
    const stat = h('div', { class: 'hint', id: 'save-stat', text: g.saveStatusText || '' });
    body.append(h('div', { class: 'menu-btns' }, h('button', { class: 'ds-btn big', text: ui.t('menu.resume'), onclick: () => ui.close('menu') }), h('button', { class: 'ds-btn big', text: ui.t('menu.save'), onclick: async () => { await g.saveGame(); } }), h('button', { class: 'ds-btn big', text: ui.t('menu.settings'), onclick: () => ui.show('settings') }), h('button', { class: 'ds-btn big', text: ui.t('menu.help'), onclick: () => ui.show('help') }), h('button', { class: 'ds-btn big danger', text: ui.t('menu.quitMenu'), onclick: () => ui.confirm(ui.t('menu.confirmQuit'), async () => { await g.saveGame(); g.quitToMenu(); }) })), stat); return () => { stat.textContent = g.saveStatusText || ''; }; } });
  ui.register('help', { title: 'menu.help', w: 560, pause: true, build(body) { const rows = [['WASD', 'move'], ['Mouse', 'aim'], ['LMB', 'attack'], ['RMB', 'slot 2'], ['1-0', 'hotbar'], ['Space', 'dodge'], ['Q / E', 'potions'], ['R', 'sin transform'], ['F', 'interact'], ['I C K N M J B U H G', 'windows'], ['Tab', 'p6.help.lock'], ['T', 'p6.help.prio'], ['X', 'p6.help.swapset'], ['V', 'p6.help.presets'], ['O / L / P', 'p6.help.world'], ['Y', 'p6.help.merc'], ['Z', 'p6.help.log'], ['Enter', 'console (/help)'], ['Esc', 'menu']]; body.append(h('table', { class: 'help-tbl' }, ...rows.map(([k, v]) => h('tr', null, h('td', null, h('kbd', { text: k })), h('td', { text: ui.t(v.startsWith('p6.') ? v : 'help.' + v) }))))); body.append(h('h4', { text: ui.t('pad.title') }), h('ul', { class: 'help-pad' }, ...['move', 'aim', 'attack', 'skills', 'dodge', 'interact', 'dpad', 'r3', 'menu', 'nav'].map(k => h('li', { text: ui.t('pad.' + k) })))); body.append(h('p', { class: 'hint', text: ui.t('help.tips') })); } });

  // ---------- admin console window ----------------------------------------------------------------------------------------
  ui.register('admin', { title: 'win.admin', w: 940, build(body) {
    const svc = g.admin; const sess = g.adminSession; let cat = CATEGORIES[0], q = ''; const out = h('pre', { class: 'adm-out', 'aria-live': 'polite' }); const hdr = h('div', { class: 'adm-mode ' + (svc.env.mode === 'development' ? 'dev' : 'prod'), text: `${ui.t('adm.mode')}: ${svc.env.mode.toUpperCase()} · ${ui.t('adm.clientWarn')}` });
    const tabs = h('div', { class: 'ds-tabs wrap' }), list = h('div', { class: 'adm-list' }), srch = h('input', { class: 'ds-input', placeholder: ui.t('adm.search'), oninput: e => { q = e.target.value.toLowerCase(); render(); }, 'aria-label': 'Search commands' }), crumb = h('div', { class: 'crumb' });
    const show = r => { out.textContent = (typeof r === 'string' ? r : JSON.stringify(r, null, 1)).slice(0, 4000); out.scrollTop = 0; ui.refreshAll?.(); };
    const run = async (cmd, argText) => { let args = {}; if (argText) { try { args = JSON.parse(argText); } catch { args = { value: argText }; } } let r = await svc.run(cmd.id, args, sess, {}); if (r.needsConfirm) { ui.confirm((r.prompt || ui.t('adm.confirm')) + ' [' + cmd.label + ']', async () => { show(await svc.confirm(r.token, sess)); }, { danger: true }); return; } show(r); };
    const render = () => { tabs.innerHTML = ''; CATEGORIES.forEach(k => tabs.append(h('button', { class: 'ds-tab' + (cat === k ? ' on' : ''), text: k, onclick: () => { cat = k; q = ''; srch.value = ''; render(); } }))); crumb.textContent = 'Admin › ' + cat; list.innerHTML = '';
      const cmds = svc.listCommands(sess); if (!cmds.length) list.append(h('p', { class: 'hint bad', text: ui.t('adm.denied') })); cmds.filter(c => (q ? (c.label + c.id).toLowerCase().includes(q) : c.category === cat)).forEach(cmd => { const arg = h('input', { class: 'ds-input sm', placeholder: ui.t('adm.args'), 'aria-label': 'args' }); list.append(h('div', { class: 'adm-cmd' + (cmd.dangerous ? ' danger' : '') }, h('div', { class: 'grow' }, h('b', { text: cmd.label }), h('small', { text: cmd.id + (cmd.dangerous ? ' ⚠' : '') })), arg, h('button', { class: 'ds-btn sm' + (cmd.dangerous ? ' danger' : ''), text: ui.t('adm.run'), onclick: () => run(cmd, arg.value.trim()) }))); }); };
    render(); body.append(hdr, crumb, h('div', { class: 'ds-row' }, srch), tabs, h('div', { class: 'adm-layout' }, list, out)); return render; } });
}
