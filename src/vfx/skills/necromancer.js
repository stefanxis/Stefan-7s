// Necromancer skill VFX: every skill is hand-composed in src/vfx/skills/necromancer/*.js and merged here.
import * as summons from './necromancer/summons.js';
import * as strikes from './necromancer/strikes.js';
import * as areas from './necromancer/areas.js';
import * as groundMod from './necromancer/ground.js';
import * as projbuff from './necromancer/projbuff.js';

const parts = [summons, strikes, areas, groundMod, projbuff];
export const cast = Object.assign({}, ...parts.map(p => p.cast || {}));
export const ground = Object.assign({}, ...parts.map(p => p.ground || {}));
export const proj = Object.assign({}, ...parts.map(p => p.proj || {}));
