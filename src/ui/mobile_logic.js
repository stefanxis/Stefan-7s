// Pure (DOM-free) logic for the mobile touch UI: device detection, joystick maths, thumb-arc HUD layout, skill pages.
// Unit-tested in tests/mobile.test.js; the DOM glue lives in mobile.js.

export const TOUCH_DEFAULTS = { mode: 'auto', hand: 'right', scale: 1, opacity: 0.85, haptics: true, floatJoy: true };
export const MIN_TAP = 48, MIN_ATK = 64, MIN_GAP = 8;

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/** merge saved touch prefs over the defaults and clamp every field into its legal range */
export function normalizeTouch(t) {
  const o = { ...TOUCH_DEFAULTS, ...(t && typeof t === 'object' ? t : {}) };
  o.mode = ['auto', 'on', 'off'].includes(o.mode) ? o.mode : 'auto'; o.hand = o.hand === 'left' ? 'left' : 'right';
  o.scale = Math.round(clamp(+o.scale || 1, 0.7, 1.5) * 100) / 100; o.opacity = Math.round(clamp(Number.isFinite(+o.opacity) ? +o.opacity : TOUCH_DEFAULTS.opacity, 0.3, 1) * 100) / 100;
  o.haptics = o.haptics !== false; o.floatJoy = o.floatJoy !== false; return o;
}

/**
 * Should the touch UI be used? A real phone/tablet (coarse primary pointer or a mobile UA / the Android shell) gets it;
 * a desktop or a laptop with a touch screen (fine primary pointer, hover) keeps the mouse UI. `pref` and `?touch=` override.
 */
export function detectTouchUI({ coarse = false, anyCoarse = false, hover = true, hasTouch = false, mobileUA = false, pref = 'auto', query = '' } = {}) {
  const q = /[?&]touch=(\d)/.exec(query || ''); if (q) return q[1] === '1';
  if (pref === 'on') return true; if (pref === 'off') return false;
  if (coarse || mobileUA) return true;
  return !!(anyCoarse && hasTouch && !hover);
}

// ---------------------------------------------------------------------------------------------------------------------
// Joystick
// ---------------------------------------------------------------------------------------------------------------------
/**
 * Raw thumb offset (dx, dy in px from the stick centre) -> analog vector. `dead` is the dead-zone as a fraction of the radius,
 * the remaining range is re-mapped to 0..1 and reaches full speed at 90% of the radius. Direction is smooth (not 8-way snapped).
 */
export function joystick(dx, dy, radius, dead = 0.14) {
  const m = Math.hypot(dx, dy), r = Math.max(1, radius); const f = Math.min(1, m / r);
  if (f <= dead) return { x: 0, y: 0, mag: 0, ang: 0, active: false, knobX: dx / Math.max(1, m) * Math.min(m, r), knobY: dy / Math.max(1, m) * Math.min(m, r) };
  const mag = clamp((f - dead) / (0.9 - dead), 0, 1); const ux = dx / m, uy = dy / m;
  return { x: ux * mag, y: uy * mag, mag, ang: Math.atan2(dy, dx), active: true, knobX: ux * Math.min(m, r), knobY: uy * Math.min(m, r) };
}
/** nearest of the 8 compass directions (index 0 = east, clockwise on screen) for HUD cues / tests */
export const dir8 = ang => ((Math.round(ang / (Math.PI / 4)) % 8) + 8) % 8;
/** floating stick: put the base where the thumb landed but keep the whole ring inside the zone rect */
export function floatBase(px, py, zone, r) { return { x: clamp(px, zone.x + r, zone.x + zone.w - r), y: clamp(py, zone.y + r, zone.y + zone.h - r) }; }
/** tap (not drag) test used to turn a short touch on the playfield into "select target" */
export const isTap = (dt, dist) => dt < 280 && dist < 12;

// ---------------------------------------------------------------------------------------------------------------------
// Skill pages
// ---------------------------------------------------------------------------------------------------------------------
export const PER_PAGE = 5;
/** hotbar (10 slots) -> number of pages that actually hold something (always >= 1) */
export function pageCount(hotbar, per = PER_PAGE) { let last = -1; (hotbar || []).forEach((e, i) => { if (e) last = i; }); return Math.max(1, Math.ceil((last + 1) / per)); }
export const pageSlots = (page, per = PER_PAGE) => Array.from({ length: per }, (_, i) => page * per + i);

// ---------------------------------------------------------------------------------------------------------------------
// Thumb-arc layout (CSS px). All rects are {x,y,w,h} with the top-left origin; `left:true` mirrors the whole HUD.
// ---------------------------------------------------------------------------------------------------------------------
const rect = (cx, cy, s) => ({ x: Math.round(cx - s / 2), y: Math.round(cy - s / 2), w: s, h: s });
export const overlap = (a, b, gap = 0) => a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h + gap && b.y < a.y + a.h + gap;
/** gap between two controls: circles (round buttons) by centre distance, otherwise by bounding box */
export function gapBetween(a, b, round = true) { if (round) { const ax = a.x + a.w / 2, ay = a.y + a.h / 2, bx = b.x + b.w / 2, by = b.y + b.h / 2; return Math.hypot(ax - bx, ay - by) - a.w / 2 - b.w / 2; } const dx = Math.max(b.x - (a.x + a.w), a.x - (b.x + b.w)), dy = Math.max(b.y - (a.y + a.h), a.y - (b.y + b.h)); return Math.max(dx, dy); }
const pol = (cx, cy, r, deg) => [cx + r * Math.cos(deg * Math.PI / 180), cy - r * Math.sin(deg * Math.PI / 180)];

/**
 * Right-handed layout (mirrored for left-handed):
 *   ATK big in the bottom-right corner; inner ring (HP potion / dodge / MP potion); outer arc with 5 skill buttons;
 *   a utility row to the left on the bottom edge (interact, skill page, target lock); top-right row (auto-farm, chat, menu);
 *   minimap under that row; vitals top-left; joystick zone = left ~42% of the screen below the vitals.
 * Sizes never drop below 48 px (64 for ATK) and neighbours keep >= 8 px. If the requested HUD scale does not fit the
 * viewport the scale is stepped down until it does (reported as `scale`).
 */
export function layoutTouchHud({ w, h, left = false, scale = 1, inset = {} } = {}) {
  const ins = { t: inset.t || 0, r: inset.r || 0, b: inset.b || 0, l: inset.l || 0 };
  let s = clamp(scale, 0.7, 1.5), out;
  for (let i = 0; i < 12; i++) { out = build(w, h, ins, s); if (!out.problems.length || s <= 0.7) break; s = Math.max(0.7, Math.round((s - 0.05) * 100) / 100); }
  out.scale = s; if (left) mirror(out, w); return out;
}
function build(W, H, ins, s) {
  const gap = MIN_GAP, M = 16, A = Math.max(MIN_ATK, Math.round(76 * s)), B = Math.max(MIN_TAP, Math.round(50 * s)), U = Math.max(MIN_TAP, Math.round(48 * s));
  const cx = W - ins.r - M - A / 2, cy = H - ins.b - M - A / 2; const R = {}; const problems = [];
  R.atk = rect(cx, cy, A);
  const rIn = Math.max(A / 2 + B / 2 + gap, (B + gap) / (2 * Math.sin(Math.PI / 8))); // 3 buttons 45 deg apart never touch
  [[180, 'hp'], [135, 'dodge'], [90, 'mp']].forEach(([a, k]) => { const [x, y] = pol(cx, cy, rIn, a); R[k] = rect(x, y, B); });
  const rOut = rIn + B + gap, step = 2 * Math.asin((B + gap) / (2 * rOut)) * 180 / Math.PI; R.skills = [];
  for (let i = 0; i < PER_PAGE; i++) { const [x, y] = pol(cx, cy, rOut, 180 - i * step); R.skills.push(rect(x, y, B)); }
  const rowX = n => cx - rOut - n * (U + gap), rowY = cy; // utility row on the bottom edge, nearest the thumb first
  // utility row: when it would run off the left edge (narrow portrait) the rest wraps onto a second row above it
  const util = [], x0 = rowX(1); let rowN = 0, ux = x0, uy = rowY; for (let n = 0; n < 3; n++) { if (ux - U / 2 < ins.l + gap) { rowN++; ux = x0; uy = rowY - rowN * (U + gap); } util.push(rect(ux, uy, U)); ux -= U + gap; }
  R.interact = util[0]; R.page = util[1]; R.lock = util[2];
  const top = ins.t + 8, rx = W - ins.r - 8; R.menu = { x: rx - U, y: top, w: U, h: U }; R.chat = { x: rx - 2 * U - gap, y: top, w: U, h: U }; R.auto = { x: rx - 3 * U - 2 * gap, y: top, w: U, h: U };
  const mw = H < 400 ? 88 : 112, mh = Math.round(mw * 0.75); R.mini = { x: rx - mw, y: top + U + gap, w: mw, h: mh };
  R.vitals = { x: ins.l + 8, y: ins.t + 6, w: 214, h: 50 };
  R.joyZone = { x: ins.l, y: Math.round(H * 0.26), w: Math.max(120, Math.min(Math.round((W - ins.l - ins.r) * 0.42), Math.round(R.lock.x - ins.l - 6))), h: H - Math.round(H * 0.26) };
  const jr = 62; R.joyRest = { x: ins.l + 24 + jr, y: H - ins.b - 22 - jr, r: jr };
  // validation: inside the safe viewport, >= gap between every pair of controls
  const keys = ['atk', 'hp', 'dodge', 'mp', 'interact', 'page', 'lock', 'menu', 'chat', 'auto', 'mini']; const items = keys.map(k => [k, R[k]]); R.skills.forEach((r, i) => items.push(['skill' + i, r]));
  for (const [k, r] of items) { if (r.x < ins.l || r.y < ins.t || r.x + r.w > W - ins.r + 0.5 || r.y + r.h > H - ins.b + 0.5) problems.push(k + ':out'); const m = k === 'atk' ? MIN_ATK : k === 'mini' ? 1 : MIN_TAP; if (r.w < m || r.h < m) problems.push(k + ':small'); }
  for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) if (gapBetween(items[i][1], items[j][1], items[i][0] !== 'mini' && items[j][0] !== 'mini') < gap - 0.6) problems.push(items[i][0] + '~' + items[j][0]);
  if (R.skills[PER_PAGE - 1].y < R.mini.y + R.mini.h + gap) problems.push('skills~mini');
  if (R.joyZone.w > 120 && R.lock.x < R.joyZone.x + R.joyZone.w + 4) problems.push('lock~joyzone'); // (a clamped 120 px zone under the buttons is fine: buttons sit above the zone)
  return { ...R, problems, atkCenter: { x: cx, y: cy } };
}
function mirror(o, W) {
  const m = r => { r.x = W - r.x - r.w; }; for (const k of Object.keys(o)) { const v = o[k]; if (k === 'skills') v.forEach(m); else if (k === 'joyRest') v.x = W - v.x; else if (k === 'atkCenter') v.x = W - v.x; else if (v && typeof v === 'object' && 'w' in v) m(v); }
  o.mirrored = true;
}
/** the pad is "free" at (x,y) when no control rect sits under it (used so a thumb landing on empty HUD space starts the stick) */
export function hitRect(rects, x, y, pad = 0) { return rects.some(r => x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad); }

// ---------------------------------------------------------------------------------------------------------------------
// Quick menu (hamburger) tiles + misc
// ---------------------------------------------------------------------------------------------------------------------
export const MENU_TILES = [
  { id: 'inventory', icon: 'bag', en: 'Inventory', th: 'ช่องเก็บของ' }, { id: 'character', icon: 'swords', en: 'Character', th: 'ตัวละคร' },
  { id: 'skills', icon: 'spark', en: 'Skills', th: 'สกิล' }, { id: 'quests', icon: 'scroll', en: 'Quests', th: 'ภารกิจ' },
  { id: 'map', icon: 'map', en: 'Map', th: 'แผนที่' }, { id: 'crafting', icon: 'hammers', en: 'Crafting', th: 'คราฟต์' },
  { id: 'guild', icon: 'flag', en: 'Guild', th: 'กิลด์' }, { id: 'party', icon: 'person', en: 'Party', th: 'ปาร์ตี้' }, { id: 'world', icon: 'globe', en: 'World', th: 'โลก' },
  { id: 'sin', icon: 'skull', en: 'Sin', th: 'บาป' }, { id: 'mercenary', icon: 'shield', en: 'Mercenary', th: 'ทหารรับจ้าง' },
  { id: 'codex', icon: 'book', en: 'Codex', th: 'สารานุกรม' }, { id: 'autofarm', icon: 'refresh', en: 'Auto', th: 'ออโต้' },
  { id: 'settings', icon: 'gear', en: 'Settings', th: 'ตั้งค่า' }, { id: 'menu', icon: 'menu', en: 'System', th: 'ระบบ' },
];
/** columns for the quick-menu grid so every tile stays >= 96 px wide and the grid fits the viewport height */
export function menuGrid(w, h, n = MENU_TILES.length) {
  const availW = w - 32, availH = h - 96; let best = { cols: 3, rows: Math.ceil(n / 3), tw: 96, th: 72 };
  for (let cols = 2; cols <= 8; cols++) { const rows = Math.ceil(n / cols), tw = (availW - (cols - 1) * 8) / cols, th = (availH - (rows - 1) * 8) / rows; if (tw >= 96 && th >= 56 && (best.th < 56 || Math.min(tw, th * 1.3) > Math.min(best.tw, best.th * 1.3))) best = { cols, rows, tw: Math.floor(tw), th: Math.floor(Math.min(th, 120)) }; }
  return best;
}
/** keyboard-aware height: when the on-screen keyboard opens, visualViewport shrinks; returns the covered bottom px */
export const keyboardInset = (layoutH, vvH, vvTop = 0) => Math.max(0, Math.round(layoutH - vvH - vvTop));
