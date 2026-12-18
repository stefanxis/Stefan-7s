// ENV agent public API for world art: tilesets + props. (textures/icons/uikit live in their own modules.)
import { makeTilesetImpl } from './env-tiles.js';
import { makePropImpl, PROP_KINDS as BASE_PROP_KINDS } from './env-props.js';
import { BIOMES } from './env-color.js';
import { makeBuildingImpl, BUILDING_KINDS } from './buildings.js';

export { BIOMES };
export const PROP_KINDS = [...BASE_PROP_KINDS, ...BUILDING_KINDS];
export const TILE_CLASSES = ['floor', 'floorAlt', 'path', 'wall', 'wallTop', 'water', 'lava', 'accent', 'door', 'void', 'shadow', 'blob'];
export const EDGE_KEYS = ['n', 's', 'w', 'e', 'nw', 'ne', 'sw', 'se', 'inNW', 'inNE', 'inSW', 'inSE'];

/** makeTileset(biome, seed) -> {canvas, tileSize:16, cols:16, rows, frames:2, frameOffset, index:{floor:[..],...,edge:{n,..}}, solid:{...}}
 *  Frame 1 (animated water/lava) lives at tile index + frameOffset (second block of rows in the same canvas). */
export function makeTileset(biome, seed = 1) {
  if (!BIOMES.includes(biome)) throw new Error('unknown biome: ' + biome);
  return makeTilesetImpl(biome, seed);
}
/** makeProp(kind, seed) -> {canvas, ax, ay, solid:{w,h}|null, interactive, frames, fw, fh}. Animated props are horizontal strips of `frames` frames (fw x fh each).
 *  Solid footprint: rectangle w x h whose bottom-centre is the anchor (ax,ay). */
export function makeProp(kind, seed = 1) { return makeBuildingImpl(kind, seed) || makePropImpl(kind, seed); }
// Draw one tile of a tileset (frame 0/1) onto a 2D context.
export function drawTile(ctx, ts, index, dx, dy, frame = 0, scale = 1) {
  const T = ts.tileSize, i = index + (frame ? ts.frameOffset : 0);
  ctx.drawImage(ts.canvas, (i % ts.cols) * T, Math.floor(i / ts.cols) * T, T, T, dx, dy, T * scale, T * scale);
}
