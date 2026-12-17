// Registry of hand-designed, per-skill VFX. One entry per skill id; no skill shares a composition with another.
// Each group file exports { cast, ground, proj } (all optional objects keyed by skill id):
//   cast[id]   = (c) => void           c = { m, K, g, sk, P, p, a, ox, oy, tx, ty, R, seed, el, T }  (see CONTRACT in src/vfx/skills/README.md)
//   ground[id] = (c) => void           ground detonation after the skill's delay, at c.tx/c.ty
//   proj[id]   = { draw(ctx,pr,x,y,t), trail(g,pr,dt), impact(g,pr,x,y) }   any subset
import * as swordsman from './swordsman.js';
import * as archer from './archer.js';
import * as mage from './mage.js';
import * as assassin from './assassin.js';
import * as paladin from './paladin.js';
import * as necromancer from './necromancer.js';
import * as sins from './sins.js';
import * as sins2 from './sins2.js';
export const GROUPS = { swordsman, archer, mage, assassin, paladin, necromancer, sins, sins2 };
export const REG = { cast: {}, ground: {}, proj: {} };
for (const g of Object.values(GROUPS)) for (const k of ['cast', 'ground', 'proj']) Object.assign(REG[k], g[k] || {});
