// Assassin skill VFX: every skill is individually composed in assassin/*.js (see README.md for the contract).
import * as melee from './assassin/melee.js';
import * as support from './assassin/support.js';
import * as ranged from './assassin/ranged.js';
const parts = [melee, support, ranged];
export const cast = Object.assign({}, ...parts.map(p => p.cast || {}));
export const ground = Object.assign({}, ...parts.map(p => p.ground || {}));
export const proj = Object.assign({}, ...parts.map(p => p.proj || {}));
