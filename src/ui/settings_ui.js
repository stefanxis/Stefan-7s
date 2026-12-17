// Tabbed settings window: general / graphics / gameplay / accessibility / controls (full remap) / HUD / loot filter / audio (honest: not implemented).
import { h } from './core.js';
import * as P from './prefs.js';
import { DEFAULT_KEYS } from '../game/input.js';

export function installSettingsUI(ui, hooks = {}) {
  const g = ui.g; let tab = 'general'; let capture = null;
  ui.register('settings', { title: 'menu.settings', w: 680, pause: true, build(body) {
    const S = () => g.settings; const T = (k) => ui.t(k);
    const keyName = a => a.startsWith('hotbar:') ? T('p6.key.hotbar') + ' ' + ((+a.slice(7) + 1) % 10) : (ui.t('key.' + a) !== a ? ui.t('key.' + a) : T('p6.key.' + a));
    const save = () => { g.applySettings(); g.saves?.saveSettings?.(g.settings); };
    const row = (label, ctl, note) => h('div', { class: 'set-row' }, h('label', { text: T(label) }), ctl, note ? h('small', { class: 'dim', text: T(note) }) : null);
    const range = (k, min, max, step) => h('input', { type: 'range', min, max, step, value: S()[k], 'aria-label': k, oninput: e => { S()[k] = +e.target.value; save(); } });
    const chk = (k, after) => h('input', { type: 'checkbox', checked: !!S()[k], onchange: e => { S()[k] = e.target.checked; save(); after?.(); } });
    const sel = (k, opts, after) => h('select', { class: 'ds-input', 'aria-label': k, onchange: e => { const v = e.target.value; S()[k] = isNaN(+v) || v === '' ? v : +v; save(); after?.(); } }, ...opts.map(([v, l]) => h('option', { value: v, selected: String(S()[k]) === String(v), text: l })));
    const render = () => {
      body.innerHTML = ''; const tabs = h('div', { class: 'set-tabs', role: 'tablist' });
      for (const t of ['general', 'graphics', 'gameplay', 'access', 'controls', 'hud', 'loot', 'audio']) tabs.append(h('button', { class: 'ds-tab' + (tab === t ? ' on' : ''), role: 'tab', 'aria-selected': tab === t ? 'true' : 'false', 'data-tab': t, text: T('p6.tab.' + t), onclick: () => { tab = t; render(); } }));
      body.append(tabs); const c = h('div', { class: 'set-body', 'data-tab': tab }); body.append(c); TABS[tab](c);
    };
    const TABS = {
      general(c) {
        c.append(h('div', { class: 'set-presets' }, h('b', { text: T('p6.setPresets') + ': ' }), ...['lowend', 'default', 'accessibility'].map(id => h('button', { class: 'ds-btn sm', 'data-preset': id, text: T('p6.preset.' + id), title: T('p6.presetTip.' + id), onclick: () => { g.settingsPreset(id); ui.toast(T('p6.presetApplied') + ': ' + T('p6.preset.' + id)); render(); } }))),
          row('set.lang', sel('lang', [['th', 'ภาษาไทย'], ['en', 'English']])), row('set.uiScale', range('uiScale', 0.8, 1.5, 0.1)), row('set.textScale', range('textScale', 0.8, 1.6, 0.1)), row('set.dmgNums', chk('showDamage')), row('p6.logPanel', chk('logPanel')), row('p6.minimapFog', chk('minimapFog')),
          row('p6.minimapMode', sel('minimapMode', [['full', T('p6.mm.full')], ['local', T('p6.mm.local')]])));
      },
      graphics(c) {
        c.append(row('set.quality', sel('quality', [['high', T('set.high')], ['medium', T('set.medium')], ['low', T('set.low')]])),
          row('p6.fpsCap', sel('fpsCap', P.FPS_CAPS.map(v => [v, v ? v + ' FPS' : T('p6.off')]))), row('p6.pixelScale', sel('pixelScale', P.PIXEL_SCALES.map(v => [v, v ? v + 'x' : T('p6.auto')])), 'p6.pixelScaleNote'),
          row('p6.lighting', chk('lighting')), row('set.particles', range('particles', 0, 1, 0.5)), row('set.shake', range('shake', 0, 1, 0.1)), row('set.flashes', range('flashes', 0, 1, 0.5)), row('set.fps', chk('fpsCounter')), row('set.hitbox', chk('showHitbox')));
      },
      gameplay(c) {
        c.append(row('p6.assist', chk('autoTarget'), 'p6.assistNote'), row('p6.prio', sel('targetPriority', [['nearest', T('p6.prio.nearest')], ['threat', T('p6.prio.threat')], ['lowhp', T('p6.prio.lowhp')]])), row('p6.reticle', chk('reticle')),
          row('p6.speed', sel('gameSpeed', P.GAME_SPEEDS.map(v => [v, v + 'x']))), h('p', { class: 'set-note', text: T('p6.speedNote') }),
          h('div', { class: 'ds-row' }, h('button', { class: 'ds-btn sm', text: T('win.presets'), onclick: () => ui.show('presets') })));
      },
      access(c) {
        c.append(row('set.highContrast', chk('highContrast')), row('set.reducedMotion', chk('reducedMotion')), row('p6.cb', sel('colorblind', P.CB_MODES.map(m => [m, T('p6.cb.' + m)]))), row('p6.cbSim', chk('colorblindSim')), h('p', { class: 'set-note', text: T('p6.cbNote') }),
          row('set.textScale', range('textScale', 0.8, 1.6, 0.1)), row('set.uiScale', range('uiScale', 0.8, 1.5, 0.1)), row('set.shake', range('shake', 0, 1, 0.1)), row('set.flashes', range('flashes', 0, 1, 0.5)), row('pad.enable', chk('gamepad')), row('pad.rumble', chk('rumble')));
      },
      controls(c) {
        const grid = h('div', { class: 'key-grid2' }); const conf = P.findConflicts(g.input.keys); const confSlots = new Set(Object.values(conf).flat());
        const btn = (slot) => { const code = P.getSlot(g.input.keys, slot); const cap = capture === slot; return h('button', { class: 'ds-btn sm kb' + (confSlots.has(slot) ? ' conf' : '') + (cap ? ' cap' : ''), 'data-slot': slot, text: cap ? '…' : P.keyLabel(code), title: code, onclick: () => startCapture(slot) }); };
        for (const grp of P.KEY_GROUPS) { grid.append(h('h4', { class: 'key-h', text: T('p6.kg.' + grp.id) }));
          for (const a of grp.actions) { if (a === 'hotbar') for (let i = 0; i < 10; i++) grid.append(h('span', { text: T('p6.key.hotbar') + ' ' + ((i + 1) % 10) }), btn('hotbar:' + i)); else grid.append(h('span', { text: keyName(a) }), btn(a)); } }
        c.append(h('p', { class: 'set-note', text: T('p6.keysHelp') }), grid, h('div', { class: 'ds-row' }, h('button', { class: 'ds-btn sm', text: T('set.resetKeys'), onclick: () => { g.input.keys = JSON.parse(JSON.stringify(DEFAULT_KEYS)); S().keys = null; save(); g.saves?.saveSettings?.(g.settings); render(); } })));
      },
      hud(c) { c.append(h('p', { class: 'set-note', text: T('p6.hudEditHelp') }), h('div', { class: 'ds-row' }, h('button', { class: 'ds-btn', 'data-act': 'hudedit', text: T('p6.hudEdit'), disabled: g.state !== 'play', onclick: () => ui.show('hudedit') }), h('button', { class: 'ds-btn', text: T('p6.hudResetAll'), onclick: () => { S().hud = {}; hooks.applyHud?.(); save(); } })), g.state !== 'play' ? h('p', { class: 'set-note', text: T('p6.hudNeedGame') }) : null); },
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
      audio(c) { c.append(h('div', { class: 'set-disabled', 'data-audio': 'none' }, h('b', { text: T('p6.audioTitle') }), h('p', { text: T('p6.audioNone') }))); },
    };
    const startCapture = slot => {
      if (capture) return; capture = slot; render();
      const fn = e => { e.preventDefault(); e.stopImmediatePropagation(); removeEventListener('keydown', fn, true); capture = null;
        if (e.code !== 'Escape') { const r = P.rebind(g.input.keys, slot, e.code); g.input.keys = r.keys; S().keys = JSON.parse(JSON.stringify(r.keys)); save(); if (r.swapped) ui.toast(T('p6.keySwapped') + ': ' + keyName(r.swapped)); }
        render(); };
      addEventListener('keydown', fn, true);
    };
    render(); return render;
  }, onClose() { capture = null; g.saves?.saveSettings?.(g.settings); } });
}
