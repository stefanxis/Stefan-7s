// Mage group: per-skill hand-designed VFX. Sub-files hold the individual skills; this module merges them into cast/ground/proj.
import * as fire from './mage/fire.js';
import * as ice from './mage/ice.js';
import * as storm from './mage/storm.js';
import * as arcane from './mage/arcane.js';
import * as dark from './mage/dark.js';
const parts = [fire, ice, storm, arcane, dark];
export const cast = Object.assign({}, ...parts.map(p => p.cast || {}));
export const ground = Object.assign({}, ...parts.map(p => p.ground || {}));
export const proj = Object.assign({}, ...parts.map(p => p.proj || {}));
