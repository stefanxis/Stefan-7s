// Gamepad support (browser Gamepad API, "standard" mapping). Pure mapping lives in mapPad()/pickFocus() for unit tests;
// installGamepad() wires it to Input (analog move, aim, attack, synthetic key presses) and to DOM UI focus navigation.
export const PAD = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, BACK: 8, START: 9, L3: 10, R3: 11, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };
export const DEADZONE = 0.22, TRIGGER = 0.4, NAV_STICK = 0.6;

/** radial deadzone with rescale so output magnitude goes 0..1 smoothly. */
export function deadzone(x, y, dz = DEADZONE) {
  const m = Math.hypot(x, y); if (m < dz) return { x: 0, y: 0, m: 0 };
  const s = Math.min(1, (m - dz) / (1 - dz)) / m; return { x: x * s, y: y * s, m: Math.min(1, (m - dz) / (1 - dz)) };
}
/** analog stick magnitude (0..1, post-deadzone) to a speed multiplier: gentle tilt walks slowly, full tilt runs. */
export const analogSpeed = (m) => Math.max(0.25, Math.min(1, m));
const isDown = (b) => !!b && (typeof b === 'object' ? (b.pressed || b.value > TRIGGER) : b > TRIGGER);
export const downList = (pad) => Array.from({ length: 16 }, (_, i) => isDown(pad && pad.buttons && pad.buttons[i]));

/**
 * Map one gamepad snapshot to game intent.
 * @param pad  {axes:number[], buttons:[{pressed,value}]}
 * @param prev boolean[16] button-down list from previous poll (edge detection)
 * @param o    {mode:'play'|'ui', nearInteract:boolean, dz:number}
 * returns {move, aim, attack, actions[], navDir, down[]}
 * actions (play): slot:N (0-based), dodge, interact, win:<name>, potion1, swap, menu, map. (ui): accept, back, menu, map.
 */
export function mapPad(pad, prev, o = {}) {
  const dz = o.dz ?? DEADZONE, down = downList(pad), ax = (pad && pad.axes) || [];
  const edge = (i) => down[i] && !(prev && prev[i]);
  const L = deadzone(ax[0] || 0, ax[1] || 0, dz), R = deadzone(ax[2] || 0, ax[3] || 0, dz);
  const out = { move: { x: L.x, y: L.y }, aim: { x: R.x, y: R.y, active: R.m > 0.35, angle: Math.atan2(R.y, R.x) }, attack: false, actions: [], navDir: null, down };
  const mode = o.mode || 'play';
  if (edge(PAD.START)) out.actions.push('menu');
  if (edge(PAD.BACK)) out.actions.push('map');
  if (mode === 'ui') {
    if (edge(PAD.A)) out.actions.push('accept'); if (edge(PAD.B)) out.actions.push('back');
    out.move = { x: 0, y: 0 };
    if (down[PAD.UP]) out.navDir = 'up'; else if (down[PAD.DOWN]) out.navDir = 'down'; else if (down[PAD.LEFT]) out.navDir = 'left'; else if (down[PAD.RIGHT]) out.navDir = 'right';
    else if (Math.hypot(ax[0] || 0, ax[1] || 0) > NAV_STICK) out.navDir = Math.abs(ax[0]) > Math.abs(ax[1]) ? (ax[0] < 0 ? 'left' : 'right') : (ax[1] < 0 ? 'up' : 'down');
    return out;
  }
  out.attack = down[PAD.RB] || isDown(pad && pad.buttons && pad.buttons[PAD.RT]);
  const shift = down[PAD.LB] ? 4 : 0;
  if (edge(PAD.A)) out.actions.push('dodge');
  if (edge(PAD.X)) out.actions.push(!shift && o.nearInteract ? 'interact' : 'slot:' + (shift + 1));
  if (edge(PAD.B)) out.actions.push('slot:' + shift);
  if (edge(PAD.Y)) out.actions.push('slot:' + (shift + 2));
  if (edge(PAD.LT)) out.actions.push('slot:' + (shift + 3));
  if (edge(PAD.UP)) out.actions.push('win:skills'); if (edge(PAD.LEFT)) out.actions.push('win:inventory'); if (edge(PAD.RIGHT)) out.actions.push('win:character');
  if (edge(PAD.DOWN)) out.actions.push('potion1'); if (edge(PAD.R3)) out.actions.push('swap');
  return out;
}

/** spatial focus pick. rects: [{l,t,r,b}], cur: index or -1. Returns new index. */
export function pickFocus(rects, cur, dir) {
  if (!rects.length) return -1; if (cur < 0 || cur >= rects.length) return 0;
  const c = rects[cur], cx = (c.l + c.r) / 2, cy = (c.t + c.b) / 2; let best = -1, bs = Infinity;
  rects.forEach((r, i) => {
    if (i === cur) return; const dx = (r.l + r.r) / 2 - cx, dy = (r.t + r.b) / 2 - cy;
    const pri = dir === 'right' ? dx : dir === 'left' ? -dx : dir === 'down' ? dy : -dy, perp = dir === 'left' || dir === 'right' ? Math.abs(dy) : Math.abs(dx);
    if (pri <= 1) return; const s = pri + 2.5 * perp; if (s < bs) { bs = s; best = i; }
  });
  return best < 0 ? cur : best;
}

const FOCUS_SEL = 'button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';
const CSS = '.pad-focus{outline:2px solid #ffd84a!important;outline-offset:2px;box-shadow:0 0 8px #ffd84a!important}';

export function installGamepad(g, ui, nav = navigator) {
  const st = { prev: [], padIndex: -1, hold: { dir: null, t: 0 }, lastHit: 0, connected: false, last: null };
  const style = document.createElement('style'); style.textContent = CSS; document.head.append(style);
  if (g.settings.gamepad === undefined) g.settings.gamepad = true; if (g.settings.rumble === undefined) g.settings.rumble = true;
  const enabled = () => g.settings.gamepad !== false;
  const getPad = () => { const l = (nav.getGamepads && nav.getGamepads()) || []; for (const p of l) if (p && p.connected) return p; return null; };
  const root = () => ui.modalHost.lastElementChild || (ui.open.length ? ui.windows[ui.open[ui.open.length - 1]]._win : null) || ui.screen || null;
  const items = () => { const r = root(); return r ? [...r.querySelectorAll(FOCUS_SEL)].filter(e => e.offsetParent !== null && e.type !== 'hidden') : []; };
  const focusMove = (dir) => {
    const list = items(); if (!list.length) return; const cur = list.indexOf(document.activeElement);
    const rects = list.map(e => { const b = e.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom }; });
    const el = document.activeElement;
    if (el && el.type === 'range' && (dir === 'left' || dir === 'right')) { const stp = +el.step || 1; el.value = +el.value + (dir === 'left' ? -stp : stp); el.dispatchEvent(new Event('input', { bubbles: true })); return; }
    const n = pickFocus(rects, cur, dir); if (list[n]) { document.querySelectorAll('.pad-focus').forEach(e => e.classList.remove('pad-focus')); list[n].classList.add('pad-focus'); list[n].focus({ preventScroll: false }); }
  };
  const key = (code) => window.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true }));
  const uiBack = () => { if (ui.modalHost.lastElementChild) { const b = ui.modalHost.lastElementChild.querySelectorAll('button'); b[b.length - 1]?.click(); } else if (ui.open.length) ui.close(ui.open[ui.open.length - 1]); };
  const doAction = (a, inp) => {
    const K = inp.keys;
    if (a === 'accept') { const el = document.activeElement; if (el && el !== document.body && el.click) el.click(); }
    else if (a === 'back') uiBack();
    else if (a === 'menu') { if (g.state === 'play') key(K.menu); }
    else if (a === 'map') { if (g.state === 'play') key(K.map); }
    else if (a === 'dodge') inp.pressed.add(K.dodge);
    else if (a === 'interact') inp.pressed.add(K.interact);
    else if (a === 'potion1') inp.pressed.add(K.potion1);
    else if (a === 'swap') inp.pressed.add(K.swap);
    else if (a.startsWith('slot:')) inp.pressed.add(K.hotbar[+a.slice(5)]);
    else if (a.startsWith('win:')) key(K[a.slice(4)]);
  };
  addEventListener('gamepadconnected', e => { if (!enabled()) return; st.connected = true; ui.toast(ui.t('pad.connected') + ': ' + String(e.gamepad?.id || '').slice(0, 32)); });
  addEventListener('gamepaddisconnected', () => { if (!enabled()) return; st.connected = false; st.prev = []; g.input.padMove = null; st.last = null; g.input.padAimOn = false; releaseAttack(); ui.toast(ui.t('pad.disconnected'), 'bad'); });
  const releaseAttack = () => { if (st.atk) { g.input.mouse.left = false; st.atk = false; } };
  // aim/attack hook, called by Input.updateMouse each tick before aimWorld is computed
  g.input.padHook = () => {
    const a = st.last; if (!a || !enabled() || g.state !== 'play' || !g.player) return;
    const dir = a.aim.active ? a.aim.angle : (a.move.x || a.move.y) ? Math.atan2(a.move.y, a.move.x) : null;
    if (dir != null) { g.input.mouse.x = g.player.x - g.cam.x + Math.cos(dir) * 60; g.input.mouse.y = g.player.y - g.cam.y + Math.sin(dir) * 60; g.input.padAimOn = true; }
    else g.input.padAimOn = false;
    if (a.attack && !g.uiBlocking) { g.input.mouse.left = true; st.atk = true; } else releaseAttack();
  };
  const tick = (now) => {
    requestAnimationFrame(tick);
    const dt = Math.min(0.1, (now - (st.t || now)) / 1000); st.t = now;
    if (!enabled()) { st.last = null; g.input.padMove = null; g.input.padAimOn = false; releaseAttack(); return; }
    const pad = getPad(); if (!pad) { st.last = null; g.input.padMove = null; g.input.padAimOn = false; releaseAttack(); return; }
    const inGame = g.state === 'play' && !ui.blocking && !g.paused;
    const a = mapPad(pad, st.prev, { mode: inGame ? 'play' : 'ui', nearInteract: !!g.nearInteract }); st.prev = a.down; st.last = a;
    g.input.padMove = inGame && (a.move.x || a.move.y) ? a.move : null;
    if (!inGame) releaseAttack();
    for (const act of a.actions) doAction(act, g.input);
    if (!inGame) { // navigation with repeat
      if (a.navDir !== st.hold.dir) { st.hold = { dir: a.navDir, t: 0.38 }; if (a.navDir) focusMove(a.navDir); }
      else if (a.navDir && (st.hold.t -= dt) <= 0) { st.hold.t = 0.12; focusMove(a.navDir); }
      if (!document.activeElement || document.activeElement === document.body) { const l = items(); if (l.length && (a.navDir || a.actions.includes('accept'))) { l[0].classList.add('pad-focus'); l[0].focus(); } }
    } else st.hold.dir = null;
    // vibration on taking a hit (rising edge of player.hitT)
    const p = g.player, hit = p && p.hitT > 0 && p.hitT > st.lastHit; st.lastHit = p ? p.hitT : 0;
    if (hit && g.settings.rumble !== false && pad.vibrationActuator && pad.vibrationActuator.playEffect) pad.vibrationActuator.playEffect('dual-rumble', { duration: 120, strongMagnitude: 0.6, weakMagnitude: 0.4 }).catch(() => { });
  };
  requestAnimationFrame(tick);
  g.gamepad = st; return st;
}
