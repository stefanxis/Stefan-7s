// Keyboard / mouse input state, separated from simulation. Rebindable keys, pressed-edge detection per tick.
export const DEFAULT_KEYS = {
  up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', dodge: 'Space', interact: 'KeyF', attack: 'Period',
  inventory: 'KeyI', character: 'KeyC', skills: 'KeyK', sin: 'KeyN', map: 'KeyM', quests: 'KeyJ', codex: 'KeyB',
  crafting: 'KeyU', mercenary: 'KeyH', guild: 'KeyG', ascension: 'KeyP', menu: 'Escape', lock: 'Tab', chat: 'Enter', potion1: 'KeyQ', potion2: 'KeyE',
  swap: 'KeyR', loadout: 'KeyX', lockPrio: 'KeyT', preset: 'KeyV', world: 'KeyO', ladder: 'KeyL', merccmd: 'KeyY', combatlog: 'KeyZ', autofarm: 'F6', hotbar: ['Digit1','Digit2','Digit3','Digit4','Digit5','Digit6','Digit7','Digit8','Digit9','Digit0'],
};
export class Input {
  constructor(target) {
    this.keys = { ...DEFAULT_KEYS }; this.down = new Set(); this.pressed = new Set(); this.released = new Set();
    this.mouse = { x: 0, y: 0, left: false, right: false, leftPressed: false, rightPressed: false, wheel: 0 };
    this.enabled = true; this.textFocus = false; this.canvas = target; this.scale = 1; this.rect = null;
    this._kd = e => { if (this._skip(e)) return; if (!this.down.has(e.code)) this.pressed.add(e.code); this.down.add(e.code); if (this.enabled && /^(Space|Tab|Arrow)/.test(e.code)) e.preventDefault(); };
    this._ku = e => { this.down.delete(e.code); this.released.add(e.code); };
    this._md = e => { if (!this.enabled || e.target !== this.canvas) return; if (e.button === 0) { this.mouse.left = true; this.mouse.leftPressed = true; } if (e.button === 2) { this.mouse.right = true; this.mouse.rightPressed = true; } };
    this._mu = e => { if (e.button === 0) this.mouse.left = false; if (e.button === 2) this.mouse.right = false; };
    this._mm = e => { this.mouse.cx = e.clientX; this.mouse.cy = e.clientY; this.lastMouseT = performance.now(); };
    this._cm = e => { if (e.target === this.canvas) e.preventDefault(); };
    this._blur = () => { this.down.clear(); this.mouse.left = this.mouse.right = false; };
    addEventListener('keydown', this._kd); addEventListener('keyup', this._ku); addEventListener('mousedown', this._md);
    addEventListener('mouseup', this._mu); addEventListener('mousemove', this._mm); addEventListener('contextmenu', this._cm); addEventListener('blur', this._blur);
  }
  _skip(e) { const t = e.target; return !!(t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) && e.code !== 'Escape'; }
  /** convert client mouse to internal canvas pixel coords */
  updateMouse(canvasRect, scale) { this.padHook?.(); if (!this.padAimOn && this.mouse.cx != null) { this.mouse.x = (this.mouse.cx - canvasRect.left) / scale; this.mouse.y = (this.mouse.cy - canvasRect.top) / scale; } this.aimHook?.(this.mouse); /* lock-on override (sinplus.js) */ }
  isDown(a) { const k = this.keys[a] ?? DEFAULT_KEYS[a]; return Array.isArray(k) ? k.some(c => this.down.has(c)) : this.down.has(k); }
  wasPressed(a) { const k = this.keys[a] ?? DEFAULT_KEYS[a]; return Array.isArray(k) ? k.some(c => this.pressed.has(c)) : this.pressed.has(k); }
  hotbarPressed() { for (let i = 0; i < 10; i++) if (this.pressed.has(this.keys.hotbar[i])) return i; return -1; }
  axis() { if (this.padMove) return { x: this.padMove.x, y: this.padMove.y }; let x = 0, y = 0; if (this.isDown('left') || this.down.has('ArrowLeft')) x--; if (this.isDown('right') || this.down.has('ArrowRight')) x++; if (this.isDown('up') || this.down.has('ArrowUp')) y--; if (this.isDown('down') || this.down.has('ArrowDown')) y++; return { x, y }; }
  endTick() { this.pressed.clear(); this.released.clear(); this.mouse.leftPressed = false; this.mouse.rightPressed = false; }
  /** synthetic input for automated tests */
  press(code) { this.pressed.add(code); this.down.add(code); }
  release(code) { this.down.delete(code); }
}
