// Archer: every non-passive skill has its own hand-built VFX (see ./archer/*). Split by kind to keep files manageable.
import * as shots from './archer/shots.js';
import * as ground from './archer/ground.js';
import * as misc from './archer/misc.js';
export const cast = { ...shots.cast, ...ground.cast, ...misc.cast };
export const ground_ = ground.ground;
export { ground_ as ground };
export const proj = { ...shots.proj };
