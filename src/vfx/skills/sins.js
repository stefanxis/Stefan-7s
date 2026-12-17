// Sin skills group 1: Pride, Greed, Lust, Envy. Each sin lives in ./sins/<sin>.js (own visual identity).
import * as pride from './sins/pride.js';
import * as greed from './sins/greed.js';
import * as lust from './sins/lust.js';
import * as envy from './sins/envy.js';
const parts = [pride, greed, lust, envy];
export const cast = Object.assign({}, ...parts.map(p => p.cast || {}));
export const ground = Object.assign({}, ...parts.map(p => p.ground || {}));
export const proj = Object.assign({}, ...parts.map(p => p.proj || {}));
