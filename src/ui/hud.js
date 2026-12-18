import { portraitRect, frameRect, drawHiPortrait } from '../art/sprites.js';
import { installPixelText } from '../art/pixfont.js';
// HUD: bars, 10-slot hotbar, minimap, boss bar, buffs, quest tracker, announcements, console. Updated incrementally.
import { h, RCOL } from './core.js';
import { FACTIONS } from '../data/monsters.js';
import { getGameData } from '../systems/data.js';
import { C, TS } from '../game/worldgen.js';
import { hotbarDrop, hotbarClear, hotbarNudge, keyLabel, revealDisc, packBits, unpackBits, packFog, unpackFog, lootVerdict } from './prefs.js';

export class Hud {
  constructor(ui) {
    this.ui = ui; const g = ui.g; this.g = g; this.cache = {};
    const bar = (cls, label) => { const f = h('div', { class: 'ds-bar-fill ' + cls }), t = h('span', { class: 'ds-bar-text' }); return { root: h('div', { class: 'ds-bar ' + ({ sta: 'st', exp: 'xp' }[cls] || cls), 'data-label': label }, f, t), f, t }; };
    this.hp = bar('hp', 'HP'); this.mp = bar('mp', 'MP'); this.sta = bar('sta', 'ST'); this.exp = bar('exp', 'EXP'); this.sin = bar('sin', 'SIN');
    this.portrait = h('canvas', { width: 48, height: 48, class: 'ds-portrait' }); this.nameEl = h('div', { class: 'hud-name' }); this.lvlEl = h('div', { class: 'hud-lvl' }); this.setEl = h('div', { class: 'hud-set', title: ui.t('p6.setTip') });
    this.buffs = h('div', { class: 'hud-buffs' });
    this.left = h('div', { class: 'hud-left ds-panel' }, h('div', { class: 'hud-head' }, this.portrait, h('div', null, this.nameEl, this.lvlEl, this.setEl)), this.hp.root, this.mp.root, this.sta.root, this.sin.root, this.exp.root, this.buffs);
    // hotbar
    this.slots = []; const hb = h('div', { class: 'hud-hotbar ds-panel', role: 'toolbar', 'aria-label': 'Hotbar' });
    for (let i = 0; i < 10; i++) { const key = (i + 1) % 10; const ic = h('canvas', { width: 32, height: 32 }), cd = h('div', { class: 'cd' }), cdt = h('span', { class: 'cdt' }), cnt = h('span', { class: 'cnt' }); let kEl; const s = h('button', { class: 'ds-slot hb', draggable: 'true', 'data-i': i, 'aria-label': 'Slot ' + (i + 1), onclick: () => { g.useHotbar(i); }, oncontextmenu: e => { e.preventDefault(); } }, ic, cd, cdt, cnt, (kEl = h('span', { class: 'key', text: String(key) }))); hb.append(s); this.slots.push({ s, ic, cd, cdt, cnt, key: '', kEl }); ui.tipOn(s, () => this.slotTip(i)); this.wireSlot(s, i); }
    this.hotbar = hb;
    // drags that start in a window (skills, inventory, preset editor) must be able to reach the hotbar even when the window covers it
    addEventListener('dragstart', e => { const t = e.target; if (t?.closest && t.closest('[data-drag-src],.pe-list,.pe-hb')) hb.classList.add('drag-on'); }, true);
    addEventListener('dragend', () => hb.classList.remove('drag-on'), true); addEventListener('drop', () => hb.classList.remove('drag-on'), true);
    // top right
    this.mini = h('canvas', { width: 140, height: 105, class: 'hud-mini', tabindex: 0, role: 'button', 'aria-label': ui.t('p6.miniToggle'), title: ui.t('p6.miniTip'), onclick: () => this.cycleMini(), onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.cycleMini(); } } }); this.mapName = h('div', { class: 'hud-map' }); this.gold = h('div', { class: 'hud-gold' }); this.fps = h('div', { class: 'hud-fps' });
    this.farm = h('div', { class: 'hud-farm', id: 'hud-farm' }); this.kh = [];
    this.tracker = h('div', { class: 'hud-tracker' });
    this.right = h('div', { class: 'hud-right' }, h('div', { class: 'ds-panel hud-minip' }, this.mini, this.mapName, this.farm, this.gold, this.fps), this.tracker);
    // boss
    this.bossName = h('div', { class: 'boss-name' }), this.bossF = h('div', { class: 'ds-bar-fill hp' }), this.bossP = h('div', { class: 'boss-phases' });
    this.boss = h('div', { class: 'hud-boss ds-panel' }, this.bossName, h('div', { class: 'ds-bar big' }, this.bossF, this.bossP)); this.boss.style.display = 'none';
    // announce
    this.ann = h('div', { class: 'hud-ann' }); this.log = h('div', { class: 'hud-log' });
    // menu buttons
    this.mbs = []; const mk = (id, ic, act, label) => { const sm = h('small'); const b = h('button', { class: 'ds-btn hud-mb', 'aria-label': label, onclick: () => ui.toggle(id) }, h('span', ic.startsWith('gi-') ? { class: 'hud-gi' } : { text: ic }, ic.startsWith('gi-') ? h('i', { class: 'gi ' + ic, 'aria-hidden': 'true' }) : null), sm); this.mbs.push({ b, sm, act, label }); return b; };
    this.menu = h('div', { class: 'hud-menu' }, mk('inventory', ':bag:', 'inventory', ui.t('win.inventory')), mk('character', ':swords:', 'character', ui.t('win.character')), mk('skills', '✦', 'skills', ui.t('win.skills')), mk('sin', ':skull:', 'sin', ui.t('win.sin')), mk('map', ':map:', 'map', ui.t('win.map')), mk('quests', ':scroll:', 'quests', ui.t('win.quests')), mk('codex', ':book:', 'codex', ui.t('win.codex')), mk('crafting', ':hammers:', 'crafting', ui.t('win.crafting')), mk('mercenary', ':shield:', 'mercenary', ui.t('win.mercenary')), mk('guild', '⚑', 'guild', ui.t('win.guild')), mk('party', 'gi-person', null, ui.t('win.party')), mk('ascension', '✧', 'ascension', ui.t('win.ascension')), mk('presets', '☷', null, ui.t('win.presets')), mk('combatlog', '✎', 'combatlog', ui.t('win.combatlog')), mk('menu', '☰', 'menu', ui.t('win.menu')));
    // console
    this.con = h('input', { class: 'ds-input hud-console', placeholder: 'Chat... /help', maxlength: 80, 'aria-label': 'Command console' }); this.con.style.display = 'none';
    this.con.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); const v = this.con.value.trim(); this.con.value = ''; this.closeConsole(); if (v) ui.onCommand?.(v); } else if (e.key === 'Escape') { this.closeConsole(); } e.stopPropagation(); });
    this.root = h('div', { id: 'hud' }, this.left, this.hotbar, this.right, this.boss, this.ann, this.menu, this.log, this.con); ui.layer.append(this.root);
    this.potions = h('div', { class: 'hud-potions' }); this.hotbar.after(this.potions);
    this.pq = [0, 1].map(i => { const ic = h('canvas', { width: 32, height: 32 }), cnt = h('span', { class: 'cnt' }); const b = h('button', { class: 'ds-slot hb pot', onclick: () => g.quickPotion(i ? 'mana' : 'heal'), 'aria-label': i ? 'Mana potion' : 'Health potion' }, ic, cnt, h('span', { class: 'key', text: i ? 'E' : 'Q' })); this.potions.append(b); return { b, ic, cnt, kEl: b.querySelector('.key') }; });
    g.on('travel', to => { const d = getGameData().MAP_BY_ID?.[to]; if (d) this.mapName.textContent = this.ui.name(d.name); }); // new zone name right away, not after the fade + map build
    g.on('map', () => { this.drawMini(true); try { this.update(); } catch (e) { } });
  }
  openConsole() { this.con.style.display = 'block'; this.con.focus(); this.g.input.enabled = false; }
  closeConsole() { this.con.style.display = 'none'; this.con.blur(); this.g.input.enabled = !this.ui.open.length; }
  slotTip(i) { const e = this.g.char?.hotbar[i]; if (!e) return null; if (e.t === 'skill') { const s = this.g.getSkill(e.id); return s ? this.ui.skillTip(s) : null; } const inst = this.g.char.inv.slots.find(s => s && (s.uid === e.uid || s.id === e.id)); return inst ? this.ui.itemTip(inst) : null; }
  setVisible(v) { this.root.style.display = v ? '' : 'none'; }
  iconFor(e) { const g = this.g; if (!e) return null; if (e.t === 'skill') { const s = g.getSkill(e.id); return s ? g.art.skillIcon(s, 32) : null; } const b = getGameData().ITEM_BY_ID[e.id]; return b ? g.art.icon(b, { rarity: 0 }, 32) : null; }
  update() {
    const g = this.g, c = g.char, p = g.player; if (!c || !p || !p.stats) return; const C2 = this.cache; const set = (k, v, fn) => { if (C2[k] !== v) { C2[k] = v; fn(v); } };
    set('hp', Math.round(p.hp) + '/' + p.maxHp, v => { this.hp.t.textContent = v; this.hp.f.style.width = Math.max(0, p.hp / p.maxHp * 100) + '%'; }); this.hp.f.style.width = Math.max(0, p.hp / p.maxHp * 100) + '%';
    set('mp', Math.round(p.mp) + '/' + p.maxMp, v => { this.mp.t.textContent = v; }); this.mp.f.style.width = (p.mp / p.maxMp * 100) + '%';
    this.sta.f.style.width = (p.sta / p.maxSta * 100) + '%';
    const need = this.expNeed(c); set('exp', c.exp + '/' + need, v => { this.exp.t.textContent = v + (c.lvl >= 100 ? ' (Paragon ' + (c.paragon?.lvl || 0) + ')' : ''); }); this.exp.f.style.width = (c.exp / need * 100) + '%';
    const tf = p.transformT > 0; set('sin', Math.floor(g.sinGauge) + '|' + tf, () => { this.sin.t.textContent = tf ? Math.ceil(p.transformT) + 's' : Math.floor(g.sinGauge) + '%' + (g.sinGauge >= 100 ? ' [R]' : ''); }); this.sin.f.style.width = (tf ? p.transformT / (getGameData().SIN_DEFS[c.sin]?.transformation?.dur || 15) * 100 : g.sinGauge) + '%'; this.sin.root.classList.toggle('ready', g.sinGauge >= 100 || tf); this.sin.f.style.background = g.sinColor?.() || '';
    set('name', c.name + c.cls + c.lvl, () => { this.nameEl.textContent = c.name; this.lvlEl.textContent = `Lv ${c.lvl} · ${this.ui.name(getGameData().CLASS_DEFS[c.cls].name)} · ${this.ui.name(getGameData().SIN_DEFS[c.sin].name)}`; this.drawPortrait(); });
    // hotbar
    for (let i = 0; i < 10; i++) { const e = c.hotbar[i], sl = this.slots[i]; const key = e ? e.t + (e.id || '') + (e.uid || '') : ''; if (sl.key !== key) { sl.key = key; const ctx = sl.ic.getContext('2d'); ctx.clearRect(0, 0, 32, 32); const ic = this.iconFor(e); if (ic) ctx.drawImage(ic, 0, 0, 32, 32); sl.s.classList.toggle('empty', !e); }
      { const nl = e?.t === 'skill' && g.skillLevel(e.id) < 1; const f = nl ? 'grayscale(1) opacity(.4)' : ''; if (sl.ic.style.filter !== f) { sl.ic.style.filter = f; sl.s.classList.toggle('unlearned', nl); } }
      let cdv = 0, cdm = 1, txt = '', cnt = ''; if (e?.t === 'skill') { const sk = g.getSkill(e.id); cdv = g.cds[e.id] || 0; cdm = g.cdMax[e.id] || 1; txt = cdv > 0 ? cdv.toFixed(cdv < 10 ? 1 : 0) : ''; sl.s.classList.toggle('nomana', !!sk && p.mp < (sk.mp || 0)); sl.s.classList.toggle('planned', sk?.status === 'planned'); cnt = sk?.mp ? sk.mp : ''; } else if (e?.t === 'item') { const n = c.inv.count(e.id); cnt = n; sl.s.classList.toggle('nomana', n === 0); }
      sl.cd.style.height = cdv > 0 ? (cdv / cdm * 100) + '%' : '0'; if (sl.cdt.textContent !== txt) sl.cdt.textContent = txt; if (sl.cnt.textContent !== String(cnt)) sl.cnt.textContent = cnt; }
    // potions
    const D = getGameData(); [['heal'], ['mana']].forEach(([k], i) => { const slot = c.inv.slots.find(s => s && D.ITEM_BY_ID[s.id]?.type === 'potion' && D.ITEM_BY_ID[s.id].use?.[k]); const q = this.pq[i]; const id = slot ? slot.id : ''; if (q.id !== id) { q.id = id; const x = q.ic.getContext('2d'); x.clearRect(0, 0, 32, 32); if (slot) x.drawImage(g.art.icon(D.ITEM_BY_ID[slot.id], slot, 32), 0, 0); } q.cnt.textContent = slot ? c.inv.count(slot.id) : 0; });
    // top right
    set('gold', c.gold, v => this.gold.textContent = '◈ ' + v.toLocaleString()); set('map', g.mapDef.id + g.lang, () => { this.mapName.textContent = this.ui.name(g.mapDef.name); }); this.fps.style.display = g.settings.fpsCounter ? '' : 'none'; if (g.settings.fpsCounter) this.fps.textContent = Math.round(g.fps) + ' FPS · E' + g.monsters.length;
    { const now = performance.now(), k = g.stats.kills; if (!this.kh.length || now - this.kh[this.kh.length - 1][0] > 1000) { this.kh.push([now, k]); while (this.kh.length > 1 && now - this.kh[0][0] > 60000) this.kh.shift(); }
      const f = this.kh[0], kpm = f && now - f[0] > 3000 ? Math.round((k - f[1]) / ((now - f[0]) / 60000)) : 0; const th = g.lang === 'th', md = g.mapDef; const rq = (g.respawnQ || []).reduce((m, r) => Math.min(m, r.t), 99);
      const txt = g.safe ? '' : `${md.lvl ? 'Lv ' + md.lvl[0] + '-' + md.lvl[1] + ' · ' : ''}:skull: ${kpm}/${th ? 'นาที' : 'min'} · ${th ? 'ฟิลเตอร์ดรอป' : 'Loot filter'} ${(g.settings.lootRules || []).length ? (th ? 'เปิด' : 'ON') : (th ? 'ปิด' : 'OFF')}${rq < 99 ? ' · ' + (th ? 'เกิดใหม่' : 'Respawn') + ' ' + Math.ceil(rq) + 's' : ''}`;
      const D2 = g.dir2, lines = [txt]; if (D2 && !g.safe) { const fn = id => { const f = FACTIONS.find(x => x.id === id); return f ? (th ? f.name.th : f.name.en) : id; };
        if (D2.inv) lines.push(`:swords: ${th ? 'สงครามฝ่าย' : 'FACTION WAR'}: ${fn(D2.native)} vs ${fn(D2.inv.fac)} (${D2.inv.mem.filter(m => !m.dead).length})`);
        const mb = g.monsters.find(m => !m.dead && m.rank === 'miniboss' && !m.boss); if (mb) lines.push(`:skull: ${th ? 'มินิบอส' : 'MINI-BOSS'}: ${this.ui.name(mb.def.name)} Lv${mb.lvl}`); else if (D2.mini && D2.mini.at != null) { const r = Math.max(0, D2.mini.at - g.time); lines.push(`:skull: ${th ? 'มินิบอส' : 'MINI-BOSS'}: ${this.ui.name(D2.mini.def.name)} ${th ? 'เกิดใหม่ใน' : 'respawns in'} ${String(Math.floor(r / 60)).padStart(2, '0')}:${String(Math.floor(r % 60)).padStart(2, '0')}`); }
        if (D2.zones.some(z => z.kind === 'elite')) lines.push(`★ ${th ? 'มีกลุ่มชั้นยอดในแผนที่' : 'Elite pack on this map'}`); if (D2.zones.some(z => z.kind === 'nest')) lines.push(`◉ ${th ? 'พื้นที่ชุกชุม (รังมอนสเตอร์)' : 'High-density nest on this map'}`); }
      set('farm', lines.join('\n'), v => { this.farm.textContent = v; this.farm.style.display = g.safe ? 'none' : ''; }); }
    this.drawMini(false); this.refreshKeyLabels(); this.updateSetEl(); this.renderLog();
    // boss bar
    const b = g.boss; const show = b && !b.dead && b.aggro; if (show) { this.boss.style.display = ''; set('bn', b.def.name?.en + g.lang + (b.phase || 0), () => { this.bossName.textContent = this.ui.name(b.def.name) + (b.def.phases?.length ? '  —  ' + (b.phase + 1) + '/' + b.def.phases.length : ''); this.bossP.innerHTML = ''; (b.def.phases || []).slice(1).forEach(ph => this.bossP.append(h('i', { style: { left: ((ph.hpPct ?? 0.5) * 100) + '%' } }))); }); this.bossF.style.width = Math.max(0, b.hp / b.maxHp * 100) + '%'; this.boss.classList.toggle('inv', !!b.invuln); } else this.boss.style.display = 'none';
    // buffs
    const bk = c.buffs.map(x => x.id).join(',') + Object.keys(p.status).join(','); set('buffs', bk, () => { this.buffs.innerHTML = ''; for (const b of c.buffs) this.buffs.append(h('span', { class: 'buff', title: this.ui.name(b.name) || b.id, text: (this.ui.name(b.name) || b.id).slice(0, 2) })); for (const s in p.status) this.buffs.append(h('span', { class: 'buff bad', title: s, text: s.slice(0, 2).toUpperCase() })); });
    // announce
    const a = g.announceQ[0]; set('ann', a ? a.text + a.t.toFixed(1).slice(0, 1) : '', () => { this.ann.innerHTML = ''; if (a) this.ann.append(h('div', { class: 'ann-main', style: { color: a.color }, text: a.text }), ...(a.sub ? [h('div', { class: 'ann-sub', text: a.sub })] : [])); });
    this.tracker.style.display = ''; this.updateTracker();
  }
  expNeed(c) { return this.g.expNeed(c); }
  drawPortrait() { const g = this.g, x = this.portrait.getContext('2d'); x.clearRect(0, 0, 48, 48); const s = g.charSheet(); if (s && drawHiPortrait(this.portrait, s.meta, 144)) return; if (s) { const r = portraitRect(s.meta); x.imageSmoothingEnabled = false; x.drawImage(r.cv || s.canvas, r.sx, r.sy, r.sw, r.sh, 0, 0, 48, 48); } }
  updateTracker() { const g = this.g, c = g.char; const q = g.qs; if (!q) return; const act = Object.keys(q.active).slice(0, 3); const key = act.map(id => id + ':' + (q.progressOf(id)?.have ?? q.progressOf(id)) + (q.isComplete(id) ? '!' : '')).join('|') + g.lang; if (this.cache.tr === key) return; this.cache.tr = key; this.tracker.innerHTML = ''; for (const id of act) { const d = q.def(id); const pr = q.progressOf(id); this.tracker.append(h('div', { class: 'trk ds-panel' }, h('b', { text: this.ui.name(d.name) }), h('span', { text: `${Math.min(d.count || 1, typeof pr === 'object' && pr ? pr.have ?? pr.count ?? 0 : pr || 0)}/${d.count || 1}` }))); } }
  // ---------------------------------------------------------------------------------------------------------------------
  // hotbar drag and drop (HTML5 DnD + keyboard Alt+Left/Right), live key labels, loadout/preset indicator, log panel
  // ---------------------------------------------------------------------------------------------------------------------
  setHotbar(hb) { const c = this.g.char; if (!c) return; c.hotbar = hb; this.cache = {}; for (const sl of this.slots) sl.key = null; this.ui.refreshAll?.(); }
  /** drop a payload ({src:'hotbar'|'skill'|'item'}) on slot i; validates skills/items so passives or unlearned skills can't be placed */
  dropOn(i, payload) {
    const g = this.g, c = g.char; if (!c || !payload) return false; const D = getGameData();
    if (payload.src === 'skill') { const sk = g.getSkill(payload.id); if (!sk || !g.skillLevel(payload.id)) { this.ui.toast(this.ui.t('p6.dragNotLearned'), 'bad'); return false; } if (sk.type === 'passive' || sk.kind === 'passive') { this.ui.toast(this.ui.t('p6.dragPassive'), 'bad'); return false; } }
    if (payload.src === 'item') { const b = D.ITEM_BY_ID[payload.id]; if (!b || !b.use) { this.ui.toast(this.ui.t('p6.dragNotUsable'), 'bad'); return false; } }
    this.setHotbar(hotbarDrop(c.hotbar, i, payload)); return true;
  }
  wireSlot(s, i) {
    const read = e => { try { return JSON.parse(e.dataTransfer.getData('application/x-ds-hotbar') || e.dataTransfer.getData('text/plain')); } catch { return null; } };
    s.addEventListener('dragstart', e => { this.ui.hideTip(); if (!this.g.char?.hotbar[i]) { e.preventDefault(); return; } this.dragFrom = i; this.dragDone = false; e.dataTransfer.effectAllowed = 'move'; const pl = JSON.stringify({ src: 'hotbar', i }); e.dataTransfer.setData('application/x-ds-hotbar', pl); e.dataTransfer.setData('text/plain', pl); s.classList.add('dragging'); this.hotbar.classList.add('drag-on'); });
    s.addEventListener('dragend', e => { s.classList.remove('dragging'); this.hotbar.classList.remove('drag-on'); this.hotbar.querySelectorAll('.dropt').forEach(x => x.classList.remove('dropt')); const from = this.dragFrom; this.dragFrom = null; if (from != null && !this.dragDone && e.dataTransfer.dropEffect === 'none') { const c = this.g.char; if (c?.hotbar[from]) { this.setHotbar(hotbarClear(c.hotbar, from)); this.ui.toast(this.ui.t('p6.dragCleared')); } } });
    s.addEventListener('dragover', e => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; s.classList.add('dropt'); });
    s.addEventListener('dragleave', () => s.classList.remove('dropt'));
    s.addEventListener('drop', e => { e.preventDefault(); s.classList.remove('dropt'); const pl = read(e); this.dragDone = true; if (pl) this.dropOn(i, pl); });
    s.addEventListener('keydown', e => { if (!e.altKey || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return; e.preventDefault(); e.stopPropagation(); const c = this.g.char; if (!c) return; const d = e.key === 'ArrowLeft' ? -1 : 1; if (i + d < 0 || i + d > 9) return; this.setHotbar(hotbarNudge(c.hotbar, i, d)); this.slots[i + d].s.focus(); });
  }
  refreshKeyLabels() {
    const K = this.g.input.keys, sig = JSON.stringify(K); if (this.keySig === sig) return; this.keySig = sig;
    this.slots.forEach((sl, i) => { sl.kEl.textContent = keyLabel(K.hotbar[i]); sl.s.setAttribute('aria-keyshortcuts', K.hotbar[i]); });
    this.pq.forEach((q, i) => { q.kEl.textContent = keyLabel(K[i ? 'potion2' : 'potion1']); });
    for (const m of this.mbs) { const lb = m.act ? keyLabel(K[m.act]) : ''; m.sm.textContent = lb; m.b.title = m.label + (lb ? ' [' + lb + ']' : ''); }
  }
  updateSetEl() {
    const g = this.g, c = g.char, f = c.flags || {}; const pa = f.presetActive; const sug = g.suggestPreset?.(); const key = (c.activeLoadout | 0) + '|' + pa + '|' + sug + '|' + g.lang + '|' + (g.input.keys.loadout) + (g.input.keys.preset);
    if (this.cache.setEl === key) return; this.cache.setEl = key; const K = g.input.keys;
    this.setEl.textContent = `${g.lang === 'th' ? 'ชุด' : 'Set'} ${(c.activeLoadout | 0) + 1} [${keyLabel(K.loadout)}]` + (pa ? ` · ${g.lang === 'th' ? 'พรีเซ็ต' : 'Preset'}: ${this.ui.t('p6.pk.' + pa)} [${keyLabel(K.preset)}]` : '');
  }
  renderLog() {
    const g = this.g, L = g.msgLog; if (!L) return; const show = g.settings.logPanel !== false; this.log.style.display = show ? '' : 'none'; if (!show) return;
    const items = L.recent(6, 'panel').filter(e => g.time - e.t < 14 || this.ui.isOpen('combatlog')); const key = items.map(e => e.id).join(',') + Math.floor(g.time / 2); if (this.cache.log === key) return; this.cache.log = key;
    this.log.innerHTML = ''; for (const e of items) this.log.append(h('div', { class: 'lg lg-' + e.kind, style: { color: e.color, opacity: Math.max(0.35, 1 - (g.time - e.t) / 16) }, text: e.text }));
  }
  // ---------------------------------------------------------------------------------------------------------------------
  // minimap: tile canvas (1px per tile) + persistent fog of war + markers; click cycles full / local zoom
  // ---------------------------------------------------------------------------------------------------------------------
  // big open fields default to the zoomed local view (a 400x300 map squeezed into 140px shows nothing); once the player clicks, their choice sticks
  isLocalMini() { const S = this.g.settings, m = this.g.map; return !!m && Math.max(m.w, m.h) > 40 && (S.minimapMode === 'local' || (!S.minimapUser && Math.max(m.w, m.h) > 160)); }
  cycleMini() { const S = this.g.settings; const loc = this.isLocalMini(); S.minimapUser = true; S.minimapMode = loc ? 'full' : 'local'; this.g.saves?.saveSettings?.(S); this.drawMini(true); }
  miniSetup(m) {
    this.miniKey = m.id; const n = m.w * m.h; const tc = this.tileCv = document.createElement('canvas'); tc.width = m.w; tc.height = m.h; const x = tc.getContext('2d'); const img = x.createImageData(m.w, m.h); const px = img.data;
    const col = (c, sol) => c === C.WALL ? [42, 34, 54] : c === C.WATER ? [29, 74, 120] : c === C.LAVA ? [160, 58, 20] : c === C.PATH || c === C.DOOR ? [106, 90, 58] : sol ? [42, 58, 42] : [61, 74, 52];
    for (let i = 0; i < n; i++) { const k = col(m.cls[i], m.solid[i] && m.cls[i] !== C.WALL); px[i * 4] = k[0]; px[i * 4 + 1] = k[1]; px[i * 4 + 2] = k[2]; px[i * 4 + 3] = 255; } x.putImageData(img, 0, 0);
    this.fogOn = this.g.settings.minimapFog !== false && this.g.mapDef?.kind !== 'city'; const persist = this.g.mapDef?.kind === 'field';
    const saved = persist ? this.g.char.flags?.fog?.[m.id] : null; this.fogBits = unpackFog(saved, m.w, m.h); this.fogDirty = false; this.fogTile = -1;
    const fc = this.fogCv = document.createElement('canvas'); fc.width = m.w; fc.height = m.h; const fx = fc.getContext('2d'); const fi = fx.createImageData(m.w, m.h); for (let i = 0; i < n; i++) { fi.data[i * 4 + 3] = this.fogBits[i] ? 0 : 255; fi.data[i * 4] = 8; fi.data[i * 4 + 1] = 5; fi.data[i * 4 + 2] = 14; } fx.putImageData(fi, 0, 0); this.fogImg = fi;
  }
  saveFog(force) { const g = this.g, m = g.map; if (!m || !this.fogDirty || g.mapDef?.kind !== 'field') return; if (!force && g.time - (this.fogSaveT || 0) < 4) return; this.fogSaveT = g.time; this.fogDirty = false; const f = g.char.flags || (g.char.flags = {}); (f.fog || (f.fog = {}))[m.id] = packFog(this.fogBits, m.w, m.h); }
  isExplored(tx, ty) { const m = this.g.map; if (!this.fogOn) return true; if (tx < 0 || ty < 0 || tx >= m.w || ty >= m.h) return false; return !!this.fogBits[(tx | 0) + (ty | 0) * m.w]; }
  drawMini(force) {
    const g = this.g, m = g.map; if (!m || !g.player) return; const cv = this.mini, x = installPixelText(cv.getContext('2d')); const CW = cv.width, CH = cv.height;
    if (this.miniKey !== m.id || this.miniFog !== (g.settings.minimapFog !== false)) { if (this.miniKey && this.miniKey !== m.id) this.saveFog(true); this.miniFog = g.settings.minimapFog !== false; this.miniSetup(m); }
    const ptx = g.player.x / TS, pty = g.player.y / TS;
    if (this.fogOn) { const ti = Math.floor(ptx) + Math.floor(pty) * m.w; if (ti !== this.fogTile) { this.fogTile = ti; const R = Math.max(12, Math.round(Math.max(m.w, m.h) / 20)); const b = this.fogBits, w = m.w; const x0 = Math.max(0, Math.floor(ptx - R)), x1 = Math.min(m.w - 1, Math.ceil(ptx + R)), y0 = Math.max(0, Math.floor(pty - R)), y1 = Math.min(m.h - 1, Math.ceil(pty + R)); const fx = this.fogCv.getContext('2d'); let ch = 0; for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) { const dx = tx + 0.5 - ptx, dy = ty + 0.5 - pty; if (dx * dx + dy * dy <= R * R && !b[tx + ty * w]) { b[tx + ty * w] = 1; fx.clearRect(tx, ty, 1, 1); ch++; } } if (ch) this.fogDirty = true; } this.saveFog(false); }
    const local = this.isLocalMini();
    let vx = 0, vy = 0, vw = m.w, vh = m.h, dx0 = 0, dy0 = 0, sc;
    if (local) { vw = Math.min(m.w, m.w > 120 ? 56 : 36); vh = Math.min(m.h, Math.round(vw * CH / CW)); vx = Math.max(0, Math.min(m.w - vw, Math.round(ptx - vw / 2))); vy = Math.max(0, Math.min(m.h - vh, Math.round(pty - vh / 2))); sc = Math.min(CW / vw, CH / vh); }
    else sc = Math.min(CW / m.w, CH / m.h); const dw = vw * sc, dh = vh * sc; dx0 = (CW - dw) / 2; dy0 = (CH - dh) / 2;
    x.fillStyle = '#0b0b0b'; x.fillRect(0, 0, CW, CH); x.imageSmoothingEnabled = sc < 1; x.drawImage(this.tileCv, vx, vy, vw, vh, dx0, dy0, dw, dh); if (this.fogOn) x.drawImage(this.fogCv, vx, vy, vw, vh, dx0, dy0, dw, dh);
    const P = (wx, wy) => [dx0 + (wx / TS - vx) * sc, dy0 + (wy / TS - vy) * sc]; const inView = (px, py) => px >= dx0 - 2 && px <= dx0 + dw + 2 && py >= dy0 - 2 && py <= dy0 + dh + 2;
    const dot = (wx, wy, col, s, shape) => { const [px, py] = P(wx, wy); if (!inView(px, py)) return; x.fillStyle = col; if (shape === 'dia') { x.beginPath(); x.moveTo(px, py - s); x.lineTo(px + s, py); x.lineTo(px, py + s); x.lineTo(px - s, py); x.closePath(); x.fill(); } else x.fillRect(Math.round(px - s / 2), Math.round(py - s / 2), s, s); };
    const near = (wx, wy, r) => Math.hypot(wx - g.player.x, wy - g.player.y) <= r * TS;
    for (const p of m.portals) if (this.isExplored(p.x | 0, p.y | 0)) dot(p.x * TS, p.y * TS, '#ffd84a', 3, 'dia');
    for (const pr of m.props) if (pr.chest && !pr.chest.opened && this.isExplored(pr.x / TS | 0, pr.y / TS | 0)) dot(pr.x, pr.y, '#ff9a2e', 3);
    for (const n of g.npcs) if (!n.adv && this.isExplored(n.x / TS | 0, n.y / TS | 0)) dot(n.x, n.y, '#6cf', 3);
    for (const n of g.npcs) if (n.adv && n.mode !== 'dead' && n.mode !== 'leave' && (!this.fogOn || n.pp || n.adv.party || near(n.x, n.y, 24) || this.isExplored(n.x / TS | 0, n.y / TS | 0))) { const [bx, by] = P(n.x, n.y); if (inView(bx, by)) { x.fillStyle = n.pp ? '#7dff7d' : n.adv.party ? '#ffb86b' : '#e8f4ff'; x.fillRect(Math.round(bx) - 1, Math.round(by) - 1, 3, 3); x.strokeStyle = '#2a7bd8'; x.lineWidth = 1; x.strokeRect(Math.round(bx) - 2.5, Math.round(by) - 2.5, 5, 5); } }
    const rules = g.settings.lootRules; for (const d of g.drops) { const r = d.inst?.rarity || 0; const v = lootVerdict(rules, d.inst, d.base, g.settings.lootFilter); if (v.highlight || (v.show && r >= 3 && near(d.x, d.y, 16))) dot(d.x, d.y, v.highlight ? '#5ff' : ['#9d9d9d', '#5fd35f', '#4a90ff', '#b45cff', '#ff9a2e', '#ff4d6a', '#fff3a8'][r], 2); }
    for (const mo of g.monsters) if (!mo.dead) { if (this.fogOn && !near(mo.x, mo.y, 14) && !(mo.boss && this.isExplored(mo.x / TS | 0, mo.y / TS | 0))) continue; dot(mo.x, mo.y, mo.boss ? '#f0f' : mo.rank && mo.rank !== 'normal' ? '#fa3' : '#e33', mo.boss ? 5 : 2); }
    for (const a of g.minions || []) if (!a.dead) dot(a.x, a.y, '#6f6', 2);
    const lt = g.lockTarget; if (lt && !lt.dead) { const [px, py] = P(lt.x, lt.y); if (inView(px, py)) { x.strokeStyle = '#ff4a4a'; x.lineWidth = 1; x.strokeRect(Math.round(px) - 4.5, Math.round(py) - 4.5, 9, 9); } }
    const [qx, qy] = P(g.player.x, g.player.y); x.fillStyle = '#fff'; x.fillRect(Math.round(qx) - 2, Math.round(qy) - 2, 4, 4); if (((g.time * 2) | 0) % 2) { x.strokeStyle = '#fff'; x.lineWidth = 1; x.strokeRect(Math.round(qx) - 3.5, Math.round(qy) - 3.5, 7, 7); }
    if (local) { x.fillStyle = '#ffffffaa'; x.font = '8px sans-serif'; x.fillText('x' + Math.round(sc * 10) / 10, 3, 9); }
  }
}
