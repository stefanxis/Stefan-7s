// Interactive tutorial: advances only when the player really performs each action. Skippable; shown once per new character.
import { h } from './core.js';
import { keyLabel } from './prefs.js';

const STEPS = [
  { id: 'move', key: 'tut.move' }, { id: 'attack', key: 'tut.attack' }, { id: 'skill', key: 'tut.skill' }, { id: 'dodge', key: 'tut.dodge' },
  { id: 'potion', key: 'tut.potion' }, { id: 'interact', key: 'tut.interact' }, { id: 'inventory', key: 'tut.inventory' },
];
export function installTutorial(g, ui) {
  const box = h('div', { id: 'tutorial', class: 'ds-panel', style: { position: 'absolute', top: '64px', maxWidth: 'calc(calc(100 * var(--uvw)) - 20px)', left: '50%', transform: 'translateX(-50%)', display: 'none', zIndex: 5, minWidth: '300px', textAlign: 'center' } });
  ui.layer.append(box);
  let step = 0, stepT = 0, active = false, moved = 0, clicks = 0, lx = 0, ly = 0, padClicks = 0;
  const flags = () => (g.char.flags || (g.char.flags = {}));
  const padOn = () => !!(g.gamepad && g.gamepad.connected && g.gamepad.last);
  /** step text: gamepad wording when a pad is connected, otherwise keyboard wording using the player's real (remapped) keys */
  const TOUCH = { move: ['Drag on the left side of the screen to move', 'ลากนิ้วที่ครึ่งซ้ายของจอเพื่อเดิน'], attack: ['Hold the big ATTACK button (or tap an enemy to lock it) a few times', 'กดปุ่มโจมตีใหญ่ค้างไว้ (หรือแตะศัตรูเพื่อล็อก) สักสองสามครั้ง'], skill: ['Tap a round skill button next to ATTACK', 'แตะปุ่มสกิลวงกลมข้างปุ่มโจมตี'], dodge: ['Tap the lightning DASH button to dodge', 'แตะปุ่มสายฟ้า DASH เพื่อหลบ'], potion: ['Tap the heart button to drink a health potion', 'แตะปุ่มรูปหัวใจเพื่อดื่มยาเลือด'], interact: ['Walk up to an NPC, then tap the glowing button', 'เดินไปหา NPC แล้วแตะปุ่มที่เรืองแสง'], inventory: ['Tap the menu button (top-right), then Inventory', 'แตะปุ่มเมนู (มุมขวาบน) แล้วเลือก ช่องเก็บของ'] };
  const TOUCH_HL = { move: '.m-joy.hint', attack: '[data-touch=atk]', skill: '[data-touch=skill0]', dodge: '[data-touch=dodge]', potion: '[data-touch=hp]', inventory: '[data-touch=menu]' };
  const hl = id => { document.querySelectorAll('.m-hl').forEach(e => e.classList.remove('m-hl')); if (!active || !g.touch?.isOn()) return; const q = TOUCH_HL[id]; const e = q && document.querySelector(q); if (e) e.classList.add('m-hl'); };
  const textFor = id => { if (g.touch?.isOn() && !padOn() && TOUCH[id]) return g.lang === 'th' ? TOUCH[id][1] : TOUCH[id][0]; if (padOn()) return ui.t('p6.tutpad.' + id); const K = g.input.keys, L = c => keyLabel(c);
    const v = { move: { k: [K.up, K.down, K.left, K.right].map(L).join(' ') }, skill: { k: L(K.hotbar[0]) + '-' + L(K.hotbar[3]) }, dodge: { k: L(K.dodge) }, potion: { k: L(K.potion1) }, interact: { k: L(K.interact) }, inventory: { k: L(K.inventory) } }[id];
    return v ? ui.t('p6.tutkb.' + id, v) : ui.t('tut.' + id); };
  /** narrow screens: park the popup right under the (compact) HUD panels, clear of the touch buttons (joystick / ATK / DASH live in the lower half) */
  const place = () => { if (g.touch?.isOn()) { box.style.bottom = 'auto'; return; } if (innerWidth > 560 && innerHeight > 500) { box.style.bottom = ''; box.style.top = '64px'; return; } let top = 40; for (const sel of ['.hud-left', '.hud-right']) { const e = ui.root.querySelector(sel); if (e) top = Math.max(top, e.getBoundingClientRect().bottom); } box.style.bottom = 'auto'; box.style.top = Math.round(top + 6) + 'px'; };
  let drawnPad = null;
  const draw = () => {
    box.innerHTML = ''; const s = STEPS[step]; drawnPad = padOn(); stepT = 0;
    hl(s.id); box.append(h('div', { class: 'dim', text: `${ui.t('tut.title')} ${step + 1}/${STEPS.length}` }), h('div', { style: { fontSize: '15px', margin: '6px 0' }, text: textFor(s.id) }), h('div', { id: 'tut-hint', class: 'dim', style: { margin: '2px 0 6px' } }),
      h('button', { class: 'ds-btn sm', text: ui.t('tut.skip'), onclick: () => finish(true) }));
  };
  const finish = skipped => { active = false; hl(null); box.style.display = 'none'; if (g.char) flags().tutorial = 'done'; if (!skipped) { g.announce(ui.t('tut.done'), '#9f9'); g.fx('ui/confetti', g.player.x, g.player.y - 10); } };
  const next = id => { if (!active || STEPS[step].id !== id) return; step++; if (step >= STEPS.length) finish(false); else { draw(); g.fx('pickups/collect-burst', g.player.x, g.player.y - 6, { light: 0.3 }); } };
  const onKey = c => { if (!active) return; const K = g.input.keys; if (c === K.dodge) next('dodge'); if (c === K.potion1 || c === K.potion2) next('potion'); if (c === K.inventory) next('inventory'); if (K.hotbar.includes(c) && step >= 2) next('skill'); if (c === K.interact && STEPS[step].id === 'interact' && !g.nearInteract && stepT >= 8) next('interact'); };
  const add0 = g.input.pressed.add.bind(g.input.pressed); g.input.pressed.add = c => { try { onKey(c); } catch (e) { } return add0(c); };
  window.addEventListener('keydown', e => { if (active && e.code === g.input.keys.inventory) next('inventory'); });
  document.addEventListener('mousedown', e => { if (active && e.button === 0 && e.target.closest?.('#game, canvas') && !g.uiBlocking && ++clicks >= 3) next('attack'); });
  g.on('interact', () => next('interact'));
  setInterval(() => {
    if (g.state !== 'play' || !g.char || !g.player) { if (active) { active = false; box.style.display = 'none'; } return; }
    if (!active) { if (flags().tutorial === 'pending' && !g.paused && !ui.open.length) { active = true; step = 0; moved = 0; clicks = 0; lx = g.player.x; ly = g.player.y; box.style.display = 'block'; draw(); } return; }
    box.style.display = g.paused || ui.open.length ? 'none' : 'block'; place(); if (padOn() !== drawnPad) draw(); if ((padOn() || g.touch?.isOn()) && g.input.mouse.left && !g.uiBlocking && ++padClicks >= 3) { padClicks = 0; next('attack'); }
    if (STEPS[step].id === 'inventory' && ui.isOpen('inventory')) next('inventory');
    stepT += 0.2; if (STEPS[step].id === 'interact') { const hint = box.querySelector('#tut-hint'); if (hint) { let bn = null, bd = 1e9; for (const n of g.npcs || []) { if (n.adv) continue; const d = Math.hypot(n.x - g.player.x, n.y - g.player.y); if (d < bd) { bd = d; bn = n; } } const th = g.lang === 'th'; hint.textContent = bn && bd > 28 ? (th ? 'เดินไปหา ' : 'Walk to ') + (bn.def?.name?.[g.lang] || bn.def?.name?.en || '') + ' ' + (Math.abs(bn.x - g.player.x) > Math.abs(bn.y - g.player.y) ? (bn.x > g.player.x ? '\u2192' : '\u2190') : (bn.y > g.player.y ? '\u2193' : '\u2191')) + ' (' + Math.round(bd / 16) + (th ? ' ช่อง)' : ' tiles)') : ''; } }
    if (STEPS[step].id === 'move') { moved += Math.hypot(g.player.x - lx, g.player.y - ly); if (moved > 60) next('move'); }
    lx = g.player.x; ly = g.player.y;
  }, 200);
}
