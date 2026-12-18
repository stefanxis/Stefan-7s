// Touch controls for phones/tablets: a virtual joystick (WASD), an attack pad, dodge / interact / potion / skill buttons,
// and tap-to-aim on the canvas. Everything feeds the normal Input state, so remapped keys and gamepad code are untouched.
import { h } from './core.js';

export function touchWanted() { try { return !!(matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window || /[?&]touch=1/.test(location.search)); } catch (e) { return false; } }

export function installTouch(g) {
  if (g.touch) return g.touch;
  const inp = g.input, keys = () => ({ ...inp.keys }); const KEY = a => { const k = inp.keys[a] ?? a; return Array.isArray(k) ? k[0] : k; };
  const root = h('div', { id: 'touch-ui', style: { position: 'fixed', inset: '0', pointerEvents: 'none', zIndex: 5, userSelect: 'none', touchAction: 'none' } });
  const pressKey = code => { if (!inp.down.has(code)) inp.pressed.add(code); inp.down.add(code); };
  const releaseKey = code => { inp.down.delete(code); inp.released.add(code); };
  // joystick
  const base = h('div', { id: 'touch-joy', style: { position: 'absolute', left: '14px', bottom: '110px', width: '112px', height: '112px', borderRadius: '50%', border: '2px solid rgba(212,168,74,.7)', background: 'rgba(0,0,0,.35)', pointerEvents: 'auto', touchAction: 'none' } });
  const nub = h('div', { style: { position: 'absolute', left: '36px', top: '36px', width: '40px', height: '40px', borderRadius: '50%', background: 'rgba(212,168,74,.85)', border: '2px solid #fff', pointerEvents: 'none' } });
  base.append(nub); let jid = null; const held = { up: false, down: false, left: false, right: false };
  const setDir = (dx, dy) => { const m = Math.hypot(dx, dy), dead = 14; const want = { up: dy < -dead, down: dy > dead, left: dx < -dead, right: dx > dead }; if (m < dead) want.up = want.down = want.left = want.right = false;
    for (const k of Object.keys(held)) { if (want[k] && !held[k]) pressKey(KEY(k)); else if (!want[k] && held[k]) releaseKey(KEY(k)); held[k] = want[k]; } };
  const jpos = e => { const r = base.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2; let dx = e.clientX - cx, dy = e.clientY - cy; const m = Math.hypot(dx, dy), max = r.width / 2; if (m > max) { dx *= max / m; dy *= max / m; } nub.style.left = 36 + dx + 'px'; nub.style.top = 36 + dy + 'px'; setDir(dx, dy); };
  base.addEventListener('pointerdown', e => { jid = e.pointerId; base.setPointerCapture(e.pointerId); jpos(e); e.preventDefault(); });
  base.addEventListener('pointermove', e => { if (e.pointerId === jid) jpos(e); });
  const jend = e => { if (e.pointerId !== jid) return; jid = null; nub.style.left = nub.style.top = '36px'; setDir(0, 0); };
  base.addEventListener('pointerup', jend); base.addEventListener('pointercancel', jend);
  // buttons
  const mk = (label, right, bottom, size, onDown, onUp, big) => { const b = h('div', { text: label, 'data-touch': label, style: { position: 'absolute', right: right + 'px', bottom: bottom + 'px', width: size + 'px', height: size + 'px', borderRadius: '50%', border: '2px solid ' + (big ? '#d4a84a' : 'rgba(255,255,255,.7)'), background: big ? 'rgba(212,168,74,.35)' : 'rgba(0,0,0,.45)', color: '#fff', font: 'bold 13px sans-serif', display: 'flex', alignItems: 'center', justifyContent: 'center', pointerEvents: 'auto', touchAction: 'none' } });
    let pid = null; b.addEventListener('pointerdown', e => { pid = e.pointerId; b.setPointerCapture(e.pointerId); b.style.background = 'rgba(212,168,74,.7)'; onDown(); e.preventDefault(); });
    const up = e => { if (e.pointerId !== pid) return; pid = null; b.style.background = big ? 'rgba(212,168,74,.35)' : 'rgba(0,0,0,.45)'; onUp && onUp(); }; b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); root.append(b); return b; };
  const aimNearest = () => { const c = g.canvasRect || g.canvas.getBoundingClientRect(); let best = null, bd = 1e9; for (const m of g.monsters || []) { if (m.dead || m.ally) continue; const d = Math.hypot(m.x - g.player.x, m.y - g.player.y); if (d < bd && d < 260) { bd = d; best = m; } }
    if (best) { inp.mouse.cx = c.left + (best.x - g.cam.x) * g.scale; inp.mouse.cy = c.top + (best.y - g.cam.y) * g.scale; return; }
    const fx = Math.cos(g.player.facing ?? 0), fy = Math.sin(g.player.facing ?? 0); inp.mouse.cx = c.left + (g.player.x - g.cam.x) * g.scale + fx * 60; inp.mouse.cy = c.top + (g.player.y - g.cam.y) * g.scale + fy * 60; };
  let atk = false, atkTimer = 0;
  const B = {}; B.ATK = mk('ATK', 12, 232, 76, () => { atk = true; aimNearest(); inp.mouse.left = true; inp.mouse.leftPressed = true; }, () => { atk = false; inp.mouse.left = false; }, true);
  B.DASH = mk('DASH', 96, 250, 52, () => pressKey(KEY('dodge')), () => releaseKey(KEY('dodge')));
  B.USE = mk('USE', 96, 306, 44, () => pressKey(KEY('interact')), () => releaseKey(KEY('interact')));
  B.HP = mk('HP', 150, 306, 44, () => pressKey(KEY('potion1')), () => releaseKey(KEY('potion1')));
  // short landscape screens (phones turned sideways): keep the pads in the bottom corners, clear of the HUD panels / menu column
  const POS = { tall: { joy: [14, 110], ATK: [12, 232, 76], DASH: [96, 250, 52], USE: [96, 306, 44], HP: [150, 306, 44] }, short: { joy: [14, 12], ATK: [88, 14, 66], DASH: [158, 14, 46], USE: [100, 88, 42], HP: [158, 66, 42] } };
  const layout = () => { const P = POS[innerHeight < 500 ? 'short' : 'tall']; base.style.left = P.joy[0] + 'px'; base.style.bottom = P.joy[1] + 'px'; for (const k of ['ATK', 'DASH', 'USE', 'HP']) { const [r, b, sz] = P[k]; Object.assign(B[k].style, { right: r + 'px', bottom: b + 'px', width: sz + 'px', height: sz + 'px' }); } };
  layout(); addEventListener('resize', layout);
  // while the attack pad is held keep re-aiming at the nearest foe
  const tick = () => { if (atk) { atkTimer++; if (atkTimer % 6 === 0) aimNearest(); } requestAnimationFrame(tick); }; requestAnimationFrame(tick);
  // tap on canvas = aim and attack that spot
  const cv = g.canvas; const tapEnd = () => { inp.mouse.left = false; };
  cv.addEventListener('touchstart', e => { if (!inp.enabled) return; const t = e.changedTouches[0]; inp.mouse.cx = t.clientX; inp.mouse.cy = t.clientY; inp.mouse.left = true; inp.mouse.leftPressed = true; e.preventDefault(); }, { passive: false });
  cv.addEventListener('touchmove', e => { const t = e.changedTouches[0]; inp.mouse.cx = t.clientX; inp.mouse.cy = t.clientY; e.preventDefault(); }, { passive: false });
  cv.addEventListener('touchend', tapEnd); cv.addEventListener('touchcancel', tapEnd);
  root.append(base);
  const sync = () => { const on = g.state === 'play' && !g.paused && !g.ui.blocking; root.style.display = on ? '' : 'none'; if (!on) { setDir(0, 0); } };
  setInterval(sync, 200);
  document.body.append(root); g.touch = { root, setDir };
  return g.touch;
}
