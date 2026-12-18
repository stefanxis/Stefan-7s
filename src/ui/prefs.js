// Pure presentation logic (no DOM): key remap rules, settings presets, colour-blind matrices, HUD layout model, loot-filter rules,
// minimap fog bit-packing. Everything here is unit-tested in tests/presentation.test.js; the DOM glue lives in presentation.js / settings_ui.js.
import { DEFAULT_KEYS } from '../game/input.js';

// ---------------------------------------------------------------------------------------------------------------------
// Key remapping
// ---------------------------------------------------------------------------------------------------------------------
/** Every remappable action, grouped for the controls grid. `hotbar` is an array of 10 codes. */
export const KEY_GROUPS = [
  { id: 'move', actions: ['up', 'down', 'left', 'right', 'dodge', 'interact'] },
  { id: 'combat', actions: ['attack', 'potion1', 'potion2', 'swap', 'lock', 'lockPrio', 'loadout', 'preset', 'autofarm'] },
  { id: 'hotbar', actions: ['hotbar'] },
  { id: 'windows', actions: ['inventory', 'character', 'skills', 'sin', 'map', 'quests', 'codex', 'crafting', 'mercenary', 'guild', 'ascension', 'world', 'ladder', 'merccmd', 'combatlog'] },
  { id: 'system', actions: ['menu', 'chat'] },
];
export const ALL_ACTIONS = KEY_GROUPS.flatMap(g => g.actions);

/** merge saved keys over the defaults so new actions (world, ladder, merccmd, combatlog...) always exist for old saves */
export function mergeKeys(saved) {
  const out = JSON.parse(JSON.stringify(DEFAULT_KEYS));
  if (!saved || typeof saved !== 'object') return out;
  for (const a of Object.keys(out)) {
    if (a === 'hotbar') { if (Array.isArray(saved.hotbar)) for (let i = 0; i < 10; i++) if (typeof saved.hotbar[i] === 'string' && saved.hotbar[i]) out.hotbar[i] = saved.hotbar[i]; }
    else if (typeof saved[a] === 'string' && saved[a]) out[a] = saved[a];
  }
  return out;
}
/** flat list of [slotId, code] where slotId is 'action' or 'hotbar:3' */
export function flatKeys(keys) { const r = []; for (const a of ALL_ACTIONS) { if (a === 'hotbar') (keys.hotbar || []).forEach((c, i) => r.push(['hotbar:' + i, c])); else r.push([a, keys[a]]); } return r; }
/** codes bound to more than one action => { code: [slotIds] } (empty object when clean) */
export function findConflicts(keys) {
  const by = {}; for (const [s, c] of flatKeys(keys)) (by[c] || (by[c] = [])).push(s);
  const out = {}; for (const c in by) if (by[c].length > 1) out[c] = by[c]; return out;
}
export const getSlot = (keys, slot) => slot.startsWith('hotbar:') ? keys.hotbar[+slot.slice(7)] : keys[slot];
export const setSlot = (keys, slot, code) => { if (slot.startsWith('hotbar:')) keys.hotbar[+slot.slice(7)] = code; else keys[slot] = code; };
/**
 * Bind `code` to `slot`. If another slot already uses the code the two slots swap codes, so the result never has a conflict.
 * Returns { keys (new object), swapped: slotId|null }.
 */
export function rebind(keys, slot, code) {
  const k = JSON.parse(JSON.stringify(keys)); const old = getSlot(k, slot); let swapped = null;
  for (const [s, c] of flatKeys(k)) if (s !== slot && c === code) { swapped = s; setSlot(k, s, old); break; }
  setSlot(k, slot, code); return { keys: k, swapped };
}
/** human label for a KeyboardEvent.code */
export function keyLabel(code) {
  if (!code) return '—'; if (/^Key[A-Z]$/.test(code)) return code.slice(3); if (/^Digit\d$/.test(code)) return code.slice(5);
  const m = { Space: 'Space', Escape: 'Esc', Enter: 'Enter', Tab: 'Tab', ShiftLeft: 'LShift', ShiftRight: 'RShift', ControlLeft: 'LCtrl', ControlRight: 'RCtrl', AltLeft: 'LAlt', AltRight: 'RAlt', Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Backspace: 'Bksp', CapsLock: 'Caps' };
  return m[code] || code.replace(/^Numpad/, 'Num');
}

// ---------------------------------------------------------------------------------------------------------------------
// Settings: defaults for the new options + presets (Low-end / Default / Accessibility)
// ---------------------------------------------------------------------------------------------------------------------
export const PRES_DEFAULTS = {
  lighting: true, fpsCap: 0, pixelScale: 0, charDetail: 'high', colorblind: 'off', colorblindSim: false, gameSpeed: 1, minimapFog: true, minimapMode: 'full', logPanel: true,
  reticle: true, uiScaleMode: 'auto', targetPriority: 'nearest', hud: {}, lootRules: [], lootHideDim: true,
};
export const FPS_CAPS = [0, 30, 45, 60, 90, 120];
export const PIXEL_SCALES = [0, 2, 3, 4, 5, 6];
export const GAME_SPEEDS = [0.5, 0.75, 1, 1.25, 1.5];
export const UI_SCALE_MODES = ['auto', '1', '1.25', '1.5', '2'];
/** viewport-driven UI zoom: 1x on small screens, 1.25x from 1440x810, 1.5x from 1600x900, 2x from 2560x1440 (CSS px, so hi-dpi phones stay 1x) */
export function autoUiScale(w, hgt) { if (w >= 2560 && hgt >= 1400) return 2; if (w >= 1600 && hgt >= 900) return 1.5; if (w >= 1440 && hgt >= 810) return 1.25; return 1; }
/** effective UI zoom for the settings + viewport. Never lets the zoomed layout drop below ~640x360 CSS px. */
export function resolveUiScale(settings, w, hgt) { const m = settings.uiScaleMode; if ((m === undefined || m === 'auto') && typeof document !== 'undefined' && document.documentElement.classList.contains('tui')) return 1; /* touch UI sizes itself in CSS px */ let z = (m === undefined || m === 'auto') ? autoUiScale(w, hgt) : (+m || 1); z = Math.min(z, Math.max(1, w / 640, 1) , Math.max(1, hgt / 360)); return Math.round(z * 100) / 100; }
export const CB_MODES = ['off', 'protanopia', 'deuteranopia', 'tritanopia'];

export const SETTING_PRESETS = {
  lowend: { quality: 'low', particles: 0.5, shake: 0.5, flashes: 0.5, lighting: false, fpsCap: 30, pixelScale: 0, charDetail: 'standard', showDamage: true, minimapFog: true, highContrast: false, reducedMotion: false },
  default: { quality: 'high', particles: 1, shake: 1, flashes: 1, lighting: true, fpsCap: 0, pixelScale: 0, charDetail: 'high', uiScaleMode: 'auto', textScale: 1, highContrast: false, reducedMotion: false, colorblind: 'off', colorblindSim: false, gameSpeed: 1, autoTarget: true, showDamage: true, showHitbox: false, reticle: true, minimapFog: true },
  accessibility: { quality: 'medium', particles: 0.5, shake: 0, flashes: 0, lighting: true, highContrast: true, reducedMotion: true, uiScaleMode: '1.25', textScale: 1.4, autoTarget: true, showDamage: true, gameSpeed: 1, reticle: true },
};
/** apply a named preset onto `settings` (mutates, returns it). Language, keys, loot rules and HUD layout are never touched. */
export function applySettingsPreset(settings, id) { const p = SETTING_PRESETS[id]; if (!p) return settings; Object.assign(settings, JSON.parse(JSON.stringify(p))); return settings; }
export function ensureDefaults(settings) { if (settings.uiScaleMode === undefined && +settings.uiScale && Math.abs(+settings.uiScale - 1) > 0.01) settings.uiScaleMode = UI_SCALE_MODES.reduce((b, v) => v !== 'auto' && Math.abs(+v - +settings.uiScale) < Math.abs(+b - +settings.uiScale) ? v : b, '1'); for (const k in PRES_DEFAULTS) if (settings[k] === undefined) settings[k] = JSON.parse(JSON.stringify(PRES_DEFAULTS[k])); return settings; }

// ---------------------------------------------------------------------------------------------------------------------
// Colour-blind filters: 3x3 simulation matrices (Machado et al. 2009, severity 1.0) and a daltonisation correction built from them
// ---------------------------------------------------------------------------------------------------------------------
export const CB_SIM = {
  protanopia: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  deuteranopia: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.011820, 0.042940, 0.968881]],
  tritanopia: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.303900]],
};
// where the information lost by each deficiency is pushed to (rows = output channel, cols = error channel)
const CB_SHIFT = {
  protanopia: [[0, 0, 0], [0.7, 1, 0], [0.7, 0, 1]], deuteranopia: [[0, 0, 0], [0.7, 1, 0], [0.7, 0, 1]],
  tritanopia: [[1, 0, 0.7], [0, 1, 0.7], [0, 0, 0]],
};
const mul = (A, B) => A.map(r => B[0].map((_, j) => r.reduce((s, v, k) => s + v * B[k][j], 0)));
const sub = (A, B) => A.map((r, i) => r.map((v, j) => v - B[i][j]));
const add = (A, B) => A.map((r, i) => r.map((v, j) => v + B[i][j]));
const I3 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
/** 3x3 matrix the filter applies. sim=true -> what a colour-blind player sees; false -> correction that makes colours separable. */
export function cbMatrix(mode, sim = false) {
  if (!CB_SIM[mode]) return I3.map(r => r.slice());
  if (sim) return CB_SIM[mode].map(r => r.slice());
  return add(I3, mul(CB_SHIFT[mode], sub(I3, CB_SIM[mode])));
}
/** 20-value feColorMatrix string (row-major 4x5, alpha untouched) */
export function cbMatrixValues(mode, sim = false) {
  const m = cbMatrix(mode, sim); const f = v => (+v.toFixed(5)).toString();
  return [...m[0].map(f), '0', '0', ...m[1].map(f), '0', '0', ...m[2].map(f), '0', '0', '0', '0', '0', '1', '0'].join(' ');
}
export function applyColor(mode, sim, rgb) { const m = cbMatrix(mode, sim); return m.map(r => Math.max(0, Math.min(255, Math.round(r[0] * rgb[0] + r[1] * rgb[1] + r[2] * rgb[2])))); }

// ---------------------------------------------------------------------------------------------------------------------
// HUD layout model: per element { x, y (CSS px offset), s (scale), hide }
// ---------------------------------------------------------------------------------------------------------------------
export const HUD_ELEMENTS = ['left', 'hotbar', 'potions', 'right', 'menu', 'log'];
export const HUD_ORIGIN = { left: '0 0', hotbar: '50% 100%', potions: '0 100%', right: '100% 0', menu: '100% 100%', log: '0 100%' };
export const HUD_SCALE_MIN = 0.6, HUD_SCALE_MAX = 1.6;
export function normalizeHud(hud) {
  const out = {}; if (!hud || typeof hud !== 'object') return out;
  for (const id of HUD_ELEMENTS) { const e = hud[id]; if (!e || typeof e !== 'object') continue; const o = {};
    const n = (v, lo, hi) => Number.isFinite(+v) ? Math.max(lo, Math.min(hi, +v)) : undefined;
    const x = n(e.x, -4000, 4000), y = n(e.y, -4000, 4000), s = n(e.s, HUD_SCALE_MIN, HUD_SCALE_MAX);
    if (x) o.x = Math.round(x); if (y) o.y = Math.round(y); if (s && Math.abs(s - 1) > 1e-6) o.s = +s.toFixed(2); if (e.hide === true) o.hide = true;
    if (Object.keys(o).length) out[id] = o; }
  return out;
}
/** clamp a rect [l,t,r,b] (already including the offset) so it stays inside the viewport; returns the correction {dx,dy} */
export function clampRect(rect, vw, vh, margin = 4) {
  let dx = 0, dy = 0; if (rect.l < margin) dx = margin - rect.l; else if (rect.r > vw - margin) dx = vw - margin - rect.r; if (rect.t < margin) dy = margin - rect.t; else if (rect.b > vh - margin) dy = vh - margin - rect.b;
  if (rect.r - rect.l > vw - 2 * margin) dx = margin - rect.l; if (rect.b - rect.t > vh - 2 * margin) dy = margin - rect.t; return { dx, dy };
}

// ---------------------------------------------------------------------------------------------------------------------
// Loot filter rules: ordered list, first match decides. { text, type, minRarity, affix, action: 'show'|'hide'|'highlight' }
// ---------------------------------------------------------------------------------------------------------------------
export const LOOT_ACTIONS = ['show', 'hide', 'highlight'];
export const LOOT_TYPES = ['any', 'weapon', 'helmet', 'armor', 'gloves', 'boots', 'belt', 'ring', 'amulet', 'potion', 'food', 'material', 'ore', 'misc'];
export function normalizeRule(r) {
  r = r && typeof r === 'object' ? r : {}; return { text: String(r.text || '').slice(0, 40), type: LOOT_TYPES.includes(r.type) ? r.type : 'any', minRarity: Math.max(0, Math.min(6, r.minRarity | 0)), affix: String(r.affix || '').slice(0, 24), action: LOOT_ACTIONS.includes(r.action) ? r.action : 'highlight' };
}
export function ruleMatches(rule, inst, base) {
  const r = normalizeRule(rule); if (!inst) return false;
  if ((inst.rarity || 0) < r.minRarity) return false;
  if (r.type !== 'any' && (base?.type || 'misc') !== r.type) return false;
  if (r.text) { const q = r.text.toLowerCase(); const names = [inst.id, base?.name?.en, base?.name?.th].filter(Boolean).map(s => String(s).toLowerCase()); if (!names.some(n => n.includes(q))) return false; }
  if (r.affix) { const q = r.affix.toLowerCase(); if (!(inst.affixes || []).some(a => String(a.stat || a.id || '').toLowerCase().includes(q))) return false; }
  return !!(r.text || r.type !== 'any' || r.minRarity > 0 || r.affix); // an empty rule matches nothing (prevents "hide everything" by accident)
}
/** -> { show:boolean, highlight:boolean, rule:index|-1 } */
export function lootVerdict(rules, inst, base, minRarity = 0) {
  const list = Array.isArray(rules) ? rules : [];
  for (let i = 0; i < list.length; i++) if (ruleMatches(list[i], inst, base)) { const a = normalizeRule(list[i]).action; return { show: a !== 'hide', highlight: a === 'highlight', rule: i }; }
  return { show: (inst?.rarity || 0) >= minRarity, highlight: false, rule: -1 };
}

// ---------------------------------------------------------------------------------------------------------------------
// Minimap fog of war: explored bitmap packed to base64 for the save file
// ---------------------------------------------------------------------------------------------------------------------
/** mark tiles within `r` tiles of (tx,ty) as explored; returns number of newly revealed tiles */
export function revealDisc(bits, w, h, tx, ty, r) {
  let n = 0; const r2 = r * r; const x0 = Math.max(0, Math.floor(tx - r)), x1 = Math.min(w - 1, Math.ceil(tx + r)), y0 = Math.max(0, Math.floor(ty - r)), y1 = Math.min(h - 1, Math.ceil(ty + r));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const dx = x + 0.5 - tx, dy = y + 0.5 - ty; if (dx * dx + dy * dy <= r2 && !bits[x + y * w]) { bits[x + y * w] = 1; n++; } }
  return n;
}
export function packBits(bits) {
  const bytes = new Uint8Array(Math.ceil(bits.length / 8)); for (let i = 0; i < bits.length; i++) if (bits[i]) bytes[i >> 3] |= 1 << (i & 7);
  let s = ''; for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]); return (typeof btoa === 'function' ? btoa(s) : Buffer.from(s, 'binary').toString('base64'));
}
/** Fog-of-war save format v2: "WxH:" + base64 of run-length pairs [byte, count] over the packed bits (a big field stays ~1-3 KB).
 *  Legacy saves (plain base64 of the packed bits, written when every field was `legacy` = [80,60]) are remapped onto the current grid. */
export const FOG_LEGACY = [80, 60];
export function packFog(bits, w, h) {
  const raw = atob(packBits(bits)), out = []; let i = 0;
  while (i < raw.length) { const b = raw.charCodeAt(i); let j = i + 1; while (j < raw.length && j - i < 255 && raw.charCodeAt(j) === b) j++; out.push(String.fromCharCode(b, j - i)); i = j; }
  return w + 'x' + h + ':' + btoa(out.join(''));
}
export function unpackFog(str, w, h) {
  const bits = new Uint8Array(w * h); if (!str || typeof str !== 'string') return bits;
  const m = /^(\d+)x(\d+):(.*)$/.exec(str); let ow, oh, old;
  if (m) { ow = +m[1]; oh = +m[2]; let r = ''; try { r = atob(m[3]); } catch { return bits; } let raw = ''; for (let i = 0; i + 1 < r.length; i += 2) raw += String.fromCharCode(r.charCodeAt(i)).repeat(r.charCodeAt(i + 1)); old = unpackBits(btoa(raw), ow * oh); }
  else { [ow, oh] = FOG_LEGACY; old = unpackBits(str, ow * oh); }
  if (ow === w && oh === h) return old;
  for (let y = 0; y < h; y++) { const oy = Math.min(oh - 1, Math.floor(y * oh / h)); for (let x = 0; x < w; x++) if (old[Math.min(ow - 1, Math.floor(x * ow / w)) + oy * ow]) bits[x + y * w] = 1; }
  return bits;
}
export function unpackBits(str, n) {
  const bits = new Uint8Array(n); if (!str) return bits; let s = ''; try { s = typeof atob === 'function' ? atob(str) : Buffer.from(str, 'base64').toString('binary'); } catch { return bits; }
  for (let i = 0; i < n; i++) { const b = s.charCodeAt(i >> 3); if (b && (b >> (i & 7)) & 1) bits[i] = 1; } return bits;
}

// ---------------------------------------------------------------------------------------------------------------------
// misc
// ---------------------------------------------------------------------------------------------------------------------
/** should a render at time `now` (ms) be skipped to honour an fps cap? */
export function skipFrame(now, last, cap) { if (!cap || cap <= 0) return false; return now - last < 1000 / cap - 1.5; }
/** integer pixel scale used by the renderer: forced value or the automatic one (device pixels per game pixel) */
export function pixelScaleFor(innerWidth, dpr, forced) { return forced > 0 ? forced : Math.max(2, Math.round(innerWidth * dpr / 430)); }

// ---------------------------------------------------------------------------------------------------------------------
// Hotbar drag and drop. Payload: {src:'hotbar', i} | {src:'skill', id} | {src:'item', id, uid}. Returns a NEW 10-slot array.
// ---------------------------------------------------------------------------------------------------------------------
const same = (a, b) => !!a && !!b && a.t === b.t && a.id === b.id && (a.t !== 'item' || (a.uid || '') === (b.uid || ''));
export function hotbarDrop(hotbar, to, payload) {
  const hb = Array.from({ length: 10 }, (_, i) => hotbar[i] ? { ...hotbar[i] } : null);
  if (!payload || to < 0 || to > 9) return hb;
  if (payload.src === 'hotbar') { const f = payload.i | 0; if (f < 0 || f > 9 || f === to) return hb; [hb[f], hb[to]] = [hb[to], hb[f]]; return hb; }
  const e = payload.src === 'skill' ? { t: 'skill', id: payload.id } : payload.src === 'item' ? { t: 'item', id: payload.id, uid: payload.uid } : null; if (!e) return hb;
  const dup = hb.findIndex(x => same(x, e)); if (dup === to) return hb;
  if (dup >= 0) hb[dup] = hb[to]; // already on the bar: swap places instead of duplicating
  hb[to] = e; return hb;
}
/** dropping a hotbar slot anywhere outside the bar clears it */
export function hotbarClear(hotbar, i) { const hb = Array.from({ length: 10 }, (_, k) => hotbar[k] ? { ...hotbar[k] } : null); if (i >= 0 && i < 10) hb[i] = null; return hb; }
/** keyboard alternative to dragging: move slot i by dir (-1 / +1) */
export function hotbarNudge(hotbar, i, dir) { const to = i + dir; if (to < 0 || to > 9) return hotbarDrop(hotbar, i, null); return hotbarDrop(hotbar, to, { src: 'hotbar', i }); }
