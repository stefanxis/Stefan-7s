// Interactive tutorial: advances only when the player really performs each action. Skippable; shown once per new character.
import { h } from './core.js';
import { keyLabel } from './prefs.js';

const STEPS = [
  { id: 'move', key: 'tut.move' }, { id: 'attack', key: 'tut.attack' }, { id: 'skill', key: 'tut.skill' }, { id: 'dodge', key: 'tut.dodge' },
  { id: 'potion', key: 'tut.potion' }, { id: 'interact', key: 'tut.interact' }, { id: 'inventory', key: 'tut.inventory' },
];
export function installTutorial(g, ui) {
  const box = h('div', { id: 'tutorial', class: 'ds-panel', style: { position: 'absolute', top: '64px', maxWidth: 'calc(100vw - 20px)', left: '50%', transform: 'translateX(-50%)', display: 'none', zIndex: 5, minWidth: '300px', textAlign: 'center' } });
  ui.layer.append(box);
  let step = 0, active = false, moved = 0, clicks = 0, lx = 0, ly = 0, padClicks = 0;
  const flags = () => (g.char.flags || (g.char.flags = {}));
  const padOn = () => !!(g.gamepad && g.gamepad.connected && g.gamepad.last);
  /** step text: gamepad wording when a pad is connected, otherwise keyboard wording using the player's real (remapped) keys */
  const textFor = id => { if (padOn()) return ui.t('p6.tutpad.' + id); const K = g.input.keys, L = c => keyLabel(c);
    const v = { move: { k: [K.up, K.down, K.left, K.right].map(L).join(' ') }, skill: { k: L(K.hotbar[0]) + '-' + L(K.hotbar[3]) }, dodge: { k: L(K.dodge) }, potion: { k: L(K.potion1) }, interact: { k: L(K.interact) }, inventory: { k: L(K.inventory) } }[id];
    return v ? ui.t('p6.tutkb.' + id, v) : ui.t('tut.' + id); };
  /** narrow screens: stack the popup directly above the HUD menu (never over it) and clamp to the safe area */
  const place = () => { if (innerWidth > 560) { box.style.bottom = ''; return; } const m = ui.root.querySelector('.hud-menu'); const top = m ? m.getBoundingClientRect().top : innerHeight - 80; box.style.bottom = Math.max(8, Math.round(innerHeight - top + 6)) + 'px'; box.style.top = 'auto'; };
  let drawnPad = null;
  const draw = () => {
    box.innerHTML = ''; const s = STEPS[step]; drawnPad = padOn();
    box.append(h('div', { class: 'dim', text: `${ui.t('tut.title')} ${step + 1}/${STEPS.length}` }), h('div', { style: { fontSize: '15px', margin: '6px 0' }, text: textFor(s.id) }),
      h('button', { class: 'ds-btn sm', text: ui.t('tut.skip'), onclick: () => finish(true) }));
  };
  const finish = skipped => { active = false; box.style.display = 'none'; if (g.char) flags().tutorial = 'done'; if (!skipped) { g.announce(ui.t('tut.done'), '#9f9'); g.fx('ui/confetti', g.player.x, g.player.y - 10); } };
  const next = id => { if (!active || STEPS[step].id !== id) return; step++; if (step >= STEPS.length) finish(false); else { draw(); g.fx('pickups/collect-burst', g.player.x, g.player.y - 6, { light: 0.3 }); } };
  const onKey = c => { if (!active) return; const K = g.input.keys; if (c === K.dodge) next('dodge'); if (c === K.potion1 || c === K.potion2) next('potion'); if (c === K.inventory) next('inventory'); if (K.hotbar.includes(c) && step >= 2) next('skill'); };
  const add0 = g.input.pressed.add.bind(g.input.pressed); g.input.pressed.add = c => { try { onKey(c); } catch (e) { } return add0(c); };
  window.addEventListener('keydown', e => { if (active && e.code === g.input.keys.inventory) next('inventory'); });
  document.addEventListener('mousedown', e => { if (active && e.button === 0 && e.target.closest?.('#game, canvas') && !g.uiBlocking && ++clicks >= 3) next('attack'); });
  g.on('interact', () => next('interact'));
  setInterval(() => {
    if (g.state !== 'play' || !g.char || !g.player) { if (active) { active = false; box.style.display = 'none'; } return; }
    if (!active) { if (flags().tutorial === 'pending' && !g.paused && !ui.open.length) { active = true; step = 0; moved = 0; clicks = 0; lx = g.player.x; ly = g.player.y; box.style.display = 'block'; draw(); } return; }
    box.style.display = g.paused || ui.open.length ? 'none' : 'block'; place(); if (padOn() !== drawnPad) draw(); if (padOn() && g.input.mouse.left && !g.uiBlocking && ++padClicks >= 3) { padClicks = 0; next('attack'); }
    if (STEPS[step].id === 'move') { moved += Math.hypot(g.player.x - lx, g.player.y - ly); if (moved > 60) next('move'); }
    lx = g.player.x; ly = g.player.y;
  }, 200);
}
