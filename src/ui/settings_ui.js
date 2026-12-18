// Tabbed settings window: general / graphics / gameplay / accessibility / controls (full remap) / HUD / loot filter / audio (honest: not implemented).
import { h } from './core.js';
import * as P from './prefs.js';
import { DEFAULT_KEYS } from '../game/input.js';
import { normalizeTouch } from './mobile_logic.js';

export function installSettingsUI(ui, hooks = {}) {
  const g = ui.g; let tab = 'graphics'; let capture = null; let capFn = null;
  ui.register('settings', { title: 'menu.settings', w: 680, pause: true, build(body) {
    const S = () => g.settings; const T = (k) => ui.t(k); const tx = (en, th) => (g.lang === 'th' ? th : en); const BI = (en, th) => en + ' // ' + th;
    const seg = (k, opts, after) => h('div', { class: 'set-seg', role: 'group', 'aria-label': k }, ...opts.map(([v, l]) => h('button', { class: 'ds-btn sm' + (Math.abs(+S()[k] - +v) < 0.001 || String(S()[k]) === String(v) ? ' on' : ''), 'data-seg': k, 'data-v': v, text: l, onclick: () => { S()[k] = v; save(); after?.(); render(); } })));
    const keyName = a => a.startsWith('hotbar:') ? T('p6.key.hotbar') + ' ' + ((+a.slice(7) + 1) % 10) : (ui.t('key.' + a) !== a ? ui.t('key.' + a) : T('p6.key.' + a));
    const save = () => { g.applySettings(); g.saves?.saveSettings?.(g.settings); };
    const row = (label, ctl, note) => h('div', { class: 'set-row' }, h('label', { text: T(label) }), ctl, note ? h('small', { class: 'dim', text: T(note) }) : null);
    const range = (k, min, max, step) => h('input', { type: 'range', min, max, step, value: S()[k], 'aria-label': k, oninput: e => { S()[k] = +e.target.value; save(); } });
    const chk = (k, after) => h('input', { type: 'checkbox', checked: !!S()[k], onchange: e => { S()[k] = e.target.checked; save(); after?.(); } });
    const sel = (k, opts, after) => h('select', { class: 'ds-input', 'aria-label': k, onchange: e => { const v = e.target.value; S()[k] = isNaN(+v) || v === '' ? v : +v; save(); after?.(); } }, ...opts.map(([v, l]) => h('option', { value: v, selected: String(S()[k]) === String(v), text: l })));
    const render = () => {
      body.innerHTML = ''; const tabs = h('div', { class: 'set-tabs', role: 'tablist' });
      for (const t of ['graphics', 'touch', 'controls', 'audio', 'access', 'lang', 'general', 'gameplay', 'hud', 'loot']) tabs.append(h('button', { class: 'ds-tab' + (tab === t ? ' on' : ''), role: 'tab', 'aria-selected': tab === t ? 'true' : 'false', 'data-tab': t, text: t === 'lang' ? tx('LANGUAGE', 'ภาษา') : t === 'touch' ? tx('TOUCH', 'ทัชสกรีน') : T('p6.tab.' + t), onclick: () => { tab = t; render(); } }));
      body.append(tabs); const c = h('div', { class: 'set-body', 'data-tab': tab }); body.append(c); TABS[tab](c);
      body.append(h('div', { class: 'ds-row set-foot' }, h('button', { class: 'ds-btn big', 'data-act': 'apply', text: BI('APPLY CHANGES', 'บันทึกการตั้งค่า'), onclick: async () => { save(); const r = await g.saves?.saveSettings?.(g.settings); ui.toast(r && r.ok === false ? tx('Could not save settings', 'บันทึกการตั้งค่าไม่สำเร็จ') : tx('Settings applied and saved', 'ใช้และบันทึกการตั้งค่าแล้ว'), r && r.ok === false ? 'bad' : 'good'); } }), h('button', { class: 'ds-btn big danger', 'data-act': 'reset', text: BI('RESET TO DEFAULT', 'ค่าเริ่มต้น'), onclick: () => ui.confirm(tx('Reset all settings to default? Key bindings are kept.', 'รีเซ็ตการตั้งค่าทั้งหมดเป็นค่าเริ่มต้น? (ปุ่มลัดคงเดิม)'), () => { g.settingsPreset('default'); S().lowEnd = false; ui.toast(T('p6.presetApplied') + ': ' + T('p6.preset.default')); render(); }, { danger: true }) })));
    };
    const TABS = {
      general(c) {
        c.append(h('div', { class: 'set-presets' }, h('b', { text: T('p6.setPresets') + ': ' }), ...['lowend', 'default', 'accessibility'].map(id => h('button', { class: 'ds-btn sm', 'data-preset': id, text: T('p6.preset.' + id), title: T('p6.presetTip.' + id), onclick: () => { g.settingsPreset(id); ui.toast(T('p6.presetApplied') + ': ' + T('p6.preset.' + id)); render(); } }))),
          row('set.lang', sel('lang', [['th', 'ภาษาไทย'], ['en', 'English']])), row('set.uiScale', h('select', { class: 'ds-input', 'aria-label': 'uiScaleMode', 'data-set': 'uiScaleMode', onchange: e => { S().uiScaleMode = e.target.value; save(); render(); } }, ...P.UI_SCALE_MODES.map(v => h('option', { value: v, selected: String(S().uiScaleMode ?? 'auto') === v, text: v === 'auto' ? tx('Auto', 'อัตโนมัติ') + ' (' + Math.round(S().uiScale * 100) + '%)' : Math.round(+v * 100) + '%' })))), row('set.textScale', range('textScale', 0.8, 1.6, 0.1)), row('set.dmgNums', chk('showDamage')), row('p6.logPanel', chk('logPanel')), row('p6.minimapFog', chk('minimapFog')),
          row('p6.minimapMode', sel('minimapMode', [['full', T('p6.mm.full')], ['local', T('p6.mm.local')]])));
      },
      graphics(c) {
        c.append(h('h4', { class: 'set-h', text: BI('GRAPHICS & PERFORMANCE', 'กราฟิกและประสิทธิภาพ') }), row(BI('Performance', 'ประสิทธิภาพ'), sel('perfMode', [['auto', tx('Auto (this device)', 'อัตโนมัติ (ตามเครื่อง)')], ['high', tx('High', 'สูง')], ['standard', tx('Standard (smooth)', 'มาตรฐาน (ลื่น)')], ['low', tx('Low (fastest)', 'ต่ำ (เร็วสุด)')]], () => { g.setPerfMode?.(S().perfMode); render(); })), row('set.quality', sel('quality', [['high', T('set.high')], ['medium', T('set.medium')], ['low', T('set.low')]])),
          row('p6.fpsCap', sel('fpsCap', P.FPS_CAPS.map(v => [v, v ? v + ' FPS' : T('p6.off')]))), row('p6.pixelScale', sel('pixelScale', P.PIXEL_SCALES.map(v => [v, v ? v + 'x' : T('p6.auto')])), 'p6.pixelScaleNote'), row('p6.charDetail', sel('charDetail', [['high', T('p6.cd.high')], ['standard', T('p6.cd.std')]]), 'p6.charDetailNote'),
          row('p6.vivid', chk('vivid', () => document.body.classList.toggle('no-vivid', S().vivid === false))), row('p6.lighting', chk('lighting')), row('p6.lowEnd', chk('lowEnd', () => { g.settingsPreset(S().lowEnd ? 'lowend' : 'default'); S().lowEnd = !!S().lowEnd; render(); }), 'p6.lowEndNote'), row('set.particles', range('particles', 0, 1, 0.5)), row('set.shake', range('shake', 0, 1, 0.1)), row('set.flashes', range('flashes', 0, 1, 0.5)), row('set.fps', chk('fpsCounter')), row('set.hitbox', chk('showHitbox')), row('set.debugGrid', chk('debugGrid')));
      },
      touch(c) { // mobile / touch controls (stored in settings.touch, see mobile_logic.js)
        const TP = () => normalizeTouch(S().touch); const set = (k, v) => { S().touch = { ...TP(), [k]: v }; save(); g.touch?.doLayout?.(); };
        const tseg = (k, opts) => h('div', { class: 'set-seg', role: 'group', 'aria-label': k }, ...opts.map(([v, l]) => h('button', { class: 'ds-btn sm' + (String(TP()[k]) === String(v) ? ' on' : ''), 'data-tseg': k, 'data-v': v, text: l, onclick: () => { set(k, v); render(); } })));
        const trange = (k, min, max, step, fmt) => { const out = h('b', { class: 'set-val', text: fmt(TP()[k]) }); return h('span', { class: 'set-range' }, h('input', { type: 'range', min, max, step, value: TP()[k], 'aria-label': k, 'data-trange': k, oninput: e => { set(k, +e.target.value); out.textContent = fmt(TP()[k]); } }), out); };
        const tchk = k => h('input', { type: 'checkbox', checked: !!TP()[k], 'data-tchk': k, onchange: e => set(k, e.target.checked) });
        c.append(h('h4', { class: 'set-h', text: BI('TOUCH CONTROLS', 'ปุ่มสัมผัส') }),
          row(BI('Touch interface', 'โหมดหน้าจอสัมผัส'), tseg('mode', [['auto', tx('Auto', 'อัตโนมัติ')], ['on', tx('On', 'เปิด')], ['off', tx('Off', 'ปิด')]]), BI('Auto = phones & tablets', 'อัตโนมัติ = มือถือและแท็บเล็ต')),
          row(BI('Handedness', 'มือที่ถนัด'), tseg('hand', [['right', tx('Right-handed', 'ถนัดขวา')], ['left', tx('Left-handed', 'ถนัดซ้าย')]]), BI('Left-handed mirrors the whole HUD', 'ถนัดซ้ายจะกลับด้านปุ่มทั้งหมด')),
          row(BI('HUD scale', 'ขนาดปุ่ม/HUD'), trange('scale', 0.7, 1.5, 0.05, v => Math.round(v * 100) + '%')),
          row(BI('Button opacity', 'ความโปร่งใสปุ่ม'), trange('opacity', 0.3, 1, 0.05, v => Math.round(v * 100) + '%')),
          row(BI('Vibration (haptics)', 'การสั่นตอบสนอง'), tchk('haptics')), row(BI('Floating joystick', 'จอยสติ๊กลอย (โผล่ตรงที่นิ้ววาง)'), tchk('floatJoy')),
          h('p', { class: 'set-note', text: tx('Drag in the left half to move. Tap a skill to cast, hold it to repeat, hold and drag to aim. Tap an enemy to lock it.', 'ลากครึ่งซ้ายเพื่อเดิน แตะสกิลเพื่อใช้ กดค้างเพื่อใช้ซ้ำ กดค้างแล้วลากเพื่อเล็ง แตะศัตรูเพื่อล็อกเป้า') }));
      },
      gameplay(c) {
        c.append(row('p6.assist', chk('autoTarget'), 'p6.assistNote'), row('p6.prio', sel('targetPriority', [['nearest', T('p6.prio.nearest')], ['threat', T('p6.prio.threat')], ['lowhp', T('p6.prio.lowhp')]])), row('p6.reticle', chk('reticle')),
          row('p6.speed', sel('gameSpeed', P.GAME_SPEEDS.map(v => [v, v + 'x']))), h('p', { class: 'set-note', text: T('p6.speedNote') }),
          h('div', { class: 'ds-row' }, h('button', { class: 'ds-btn sm', text: T('win.presets'), onclick: () => ui.show('presets') })));
      },
      access(c) {
        c.append(h('h4', { class: 'set-h', text: BI('ACCESSIBILITY', 'การเข้าถึง') }),
          row('p6.textSize', seg('textScale', [[0.9, tx('Small', 'เล็ก')], [1.1, tx('Medium', 'กลาง')], [1.4, tx('Large', 'ใหญ่')]])),
          row('set.shake', seg('shake', [[0, tx('0% / Off', '0% / ปิด')], [0.5, '50%'], [1, '100%']])),
          row('p6.cb', seg('colorblind', P.CB_MODES.map(m => [m, T('p6.cb.' + m)]))), row('p6.cbSim', chk('colorblindSim')), h('p', { class: 'set-note', text: T('p6.cbNote') }),
          row('p6.reduceFlash', chk('reducedMotion', () => { S().flashes = S().reducedMotion ? 0 : 1; save(); render(); }), 'p6.reduceFlashNote'),
          row('p6.teleContrast', chk('teleContrast'), 'p6.teleContrastNote'), row('p6.assist', chk('autoTarget'), 'p6.assistNote'),
          row('set.highContrast', chk('highContrast')), row('set.uiScale', h('select', { class: 'ds-input', 'aria-label': 'uiScaleMode', 'data-set': 'uiScaleMode', onchange: e => { S().uiScaleMode = e.target.value; save(); render(); } }, ...P.UI_SCALE_MODES.map(v => h('option', { value: v, selected: String(S().uiScaleMode ?? 'auto') === v, text: v === 'auto' ? tx('Auto', 'อัตโนมัติ') + ' (' + Math.round(S().uiScale * 100) + '%)' : Math.round(+v * 100) + '%' })))), row('set.flashes', range('flashes', 0, 1, 0.5)), row('pad.enable', chk('gamepad')), row('pad.rumble', chk('rumble')));
      },
      lang(c) {
        c.append(h('h4', { class: 'set-h', text: BI('LANGUAGE', 'ภาษา') }), h('div', { class: 'ds-row' }, h('button', { class: 'ds-btn big' + (g.lang === 'en' ? ' on' : ''), 'data-lang': 'en', text: 'English', onclick: () => { S().lang = 'en'; save(); render(); } }), h('button', { class: 'ds-btn big' + (g.lang === 'th' ? ' on' : ''), 'data-lang': 'th', text: 'ภาษาไทย', onclick: () => { S().lang = 'th'; save(); render(); } })),
          h('p', { class: 'set-note', text: tx('Full translation of UI/HUD, items, skills, quests and dialogue. Changes apply immediately and are saved with your settings.', 'แปลครบทั้ง UI/HUD ไอเทม สกิล เควสต์ และบทสนทนา มีผลทันทีและบันทึกพร้อมการตั้งค่า') }),
          h('div', { class: 'ds-panel set-preview' }, h('b', { text: tx('Preview', 'ตัวอย่าง') }), h('div', { text: T('win.inventory') + ' · ' + T('win.skills') + ' · ' + T('win.quests') + ' · ' + T('win.codex') })));
      },
      controls(c) {
        const grid = h('div', { class: 'key-grid2' }); const conf = P.findConflicts(g.input.keys); const confSlots = new Set(Object.values(conf).flat());
        const btn = (slot) => { const code = P.getSlot(g.input.keys, slot); const cap = capture === slot; return h('button', { class: 'ds-btn sm kb' + (confSlots.has(slot) ? ' conf' : '') + (cap ? ' cap' : ''), 'data-slot': slot, text: cap ? '…' : P.keyLabel(code), title: code, onclick: () => startCapture(slot) }); };
        for (const grp of P.KEY_GROUPS) { grid.append(h('h4', { class: 'key-h', text: T('p6.kg.' + grp.id) }));
          for (const a of grp.actions) { if (a === 'hotbar') for (let i = 0; i < 10; i++) grid.append(h('span', { text: T('p6.key.hotbar') + ' ' + ((i + 1) % 10) }), btn('hotbar:' + i)); else grid.append(h('span', { text: keyName(a) }), btn(a)); } }
        c.append(h('h4', { class: 'set-h', text: BI('CONTROLS', 'ปุ่มควบคุม') }), h('p', { class: 'set-note', text: T('p6.keysHelp') + ' ' + tx('Dodge i-frames: always ON.', 'ช่วงอมตะขณะหลบ: เปิดเสมอ') }), grid, h('div', { class: 'ds-row' }, h('button', { class: 'ds-btn sm', text: T('set.resetKeys'), onclick: () => { g.input.keys = JSON.parse(JSON.stringify(DEFAULT_KEYS)); S().keys = null; save(); g.saves?.saveSettings?.(g.settings); render(); } })));
      },
      hud(c) { c.append(h('p', { class: 'set-note', text: T('p6.hudEditHelp') }), h('div', { class: 'ds-row' }, h('button', { class: 'ds-btn', 'data-act': 'hudedit', text: T('p6.hudEdit'), disabled: g.state !== 'play', onclick: () => ui.show('hudedit') }), h('button', { class: 'ds-btn', text: T('p6.hudResetAll'), onclick: () => { S().hud = {}; hooks.applyHud?.(); save(); } })), ...(g.state !== 'play' ? [h('p', { class: 'set-note', text: T('p6.hudNeedGame') })] : [])); },
      loot(c) {
        const rules = () => S().lootRules || (S().lootRules = []); const bump = () => { g.lootRev++; save(); };
        c.append(row('set.lootFilter', sel('lootFilter', [0, 1, 2, 3, 4].map(r => [r, T('rar.' + r) + '+']), bump)), row('p6.lootDim', chk('lootHideDim', bump)), h('p', { class: 'set-note', text: T('p6.lootHelp') }));
        const list = h('div', { class: 'loot-rules' });
        const draw = () => { list.innerHTML = ''; rules().forEach((r0, i) => { const r = P.normalizeRule(r0); const upd = patch => { rules()[i] = P.normalizeRule({ ...rules()[i], ...patch }); bump(); };
          list.append(h('div', { class: 'loot-rule', 'data-rule': i }, h('input', { class: 'ds-input', value: r.text, placeholder: T('p6.rule.text'), 'aria-label': T('p6.rule.text'), onchange: e => upd({ text: e.target.value }) }),
            h('select', { class: 'ds-input', 'aria-label': T('p6.rule.type'), onchange: e => upd({ type: e.target.value }) }, ...P.LOOT_TYPES.map(t => h('option', { value: t, selected: r.type === t, text: t === 'any' ? T('p6.rule.anyType') : (T('type.' + t) !== 'type.' + t && T('type.' + t) !== t ? T('type.' + t) : t) }))),
            h('select', { class: 'ds-input', 'aria-label': T('p6.rule.minRar'), onchange: e => upd({ minRarity: +e.target.value }) }, ...[0, 1, 2, 3, 4, 5, 6].map(v => h('option', { value: v, selected: r.minRarity === v, text: T('rar.' + v) + (v ? '+' : '') }))),
            h('input', { class: 'ds-input', value: r.affix, placeholder: T('p6.rule.affix'), 'aria-label': T('p6.rule.affix'), onchange: e => upd({ affix: e.target.value }) }),
            h('select', { class: 'ds-input', 'aria-label': T('p6.rule.action'), onchange: e => upd({ action: e.target.value }) }, ...P.LOOT_ACTIONS.map(a => h('option', { value: a, selected: r.action === a, text: T('p6.rule.' + a) }))),
            h('button', { class: 'ds-btn sm danger', text: '✕', 'aria-label': T('p6.rule.del'), onclick: () => { rules().splice(i, 1); bump(); draw(); } }))); }); };
        draw(); c.append(list, h('button', { class: 'ds-btn sm', 'data-act': 'addrule', text: T('p6.rule.add'), disabled: rules().length >= 12, onclick: () => { rules().push(P.normalizeRule({ action: 'highlight', minRarity: 4 })); bump(); draw(); } }));
      },
      audio(c) {
        c.append(h('h4', { class: 'set-h', text: BI('AUDIO', 'เสียง') }));
        const A = () => (S().audio = { master: 0.7, music: 0.5, sfx: 0.8, mute: false, ...(S().audio || {}) }); A();
        const sl = k => h('input', { type: 'range', min: 0, max: 1, step: 0.05, value: A()[k], 'data-aud': k, 'aria-label': T('aud.' + k), oninput: e => { A()[k] = +e.target.value; save(); } });
        const st = h('small', { class: 'dim', 'data-aud': 'state' }); const upd = () => { st.textContent = T('aud.state') + ': ' + T('aud.st.' + (g.audio?.state === 'running' ? 'running' : g.audio?.state === 'suspended' ? 'suspended' : 'none')); }; upd();
        c.append(row('aud.master', sl('master')), row('aud.music', sl('music')), row('aud.sfx', sl('sfx')),
          row('aud.mute', h('input', { type: 'checkbox', checked: !!A().mute, 'data-aud': 'mute', 'aria-label': T('aud.mute'), onchange: e => { A().mute = e.target.checked; save(); } })),
          h('div', { class: 'ds-row' }, h('button', { class: 'ds-btn sm', 'data-act': 'audtest', text: T('aud.test'), onclick: () => { g.audio?.unlock(); g.audio?.play('levelup', { gap: 0 }); setTimeout(upd, 100); } }), st), h('p', { class: 'set-note', text: T('aud.note') }));
      },
    };
    const startCapture = slot => {
      if (capture) return; capture = slot; render();
      const fn = e => { e.preventDefault(); e.stopImmediatePropagation(); removeEventListener('keydown', fn, true); capFn = null; capture = null;
        if (e.code !== 'Escape') { const r = P.rebind(g.input.keys, slot, e.code); g.input.keys = r.keys; S().keys = JSON.parse(JSON.stringify(r.keys)); save(); if (r.swapped) ui.toast(T('p6.keySwapped') + ': ' + keyName(r.swapped)); }
        render(); };
      capFn = fn; addEventListener('keydown', fn, true);
    };
    render(); return render;
  }, onClose() { capture = null; if (capFn) { removeEventListener('keydown', capFn, true); capFn = null; } g.saves?.saveSettings?.(g.settings); } });
}
