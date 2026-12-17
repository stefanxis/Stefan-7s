// Importer for hand-made (external) character sprite sheets. The art is reduced at build time by tools/import-sheets.mjs
// (box-filter downscale to the game's character cell, palette quantised, RLE packed into src/art/custom-data/*.js) and composed
// here, synchronously, into the same {canvas, meta} shape the procedural generators return.
//
// Format of a custom-sheet class: only the NATIVE facings (meta.dirs = down,left,right,up) and the anims the artist drew
// (idle, walk, attack, cast). There are no diagonal rows and no death/hit/dodge rows; resolveDir() maps any facing to the
// nearest native row and the renderer falls back to `idle` for anims the sheet does not have (death = idle frame + engine fade).
import { mkCanvas, ctx2d } from '../core/canvas.js';
import swordsman from './custom-data/swordsman.js';
import archer from './custom-data/archer.js';
import mage from './custom-data/mage.js';
import assassin from './custom-data/assassin.js';
import paladin from './custom-data/paladin.js';
import necromancer from './custom-data/necromancer.js';
const PACKS = { swordsman, archer, mage, assassin, paladin, necromancer };

const SRC = { cols: 3, rows: 4, rowDirs: ['down', 'left', 'right', 'up'] }; // every supplied sheet: 3 frames x (front, left, right, back)
/** Spec shared by the build tool and the runtime. `src` describes the source sheets (grid + which row is which facing),
 *  `anims` how game animations pick cells from them: [sourceSheet, column]. All 6 classes share the same layout. */
const chibiSpec = (pack) => ({
  cell: 48, pivot: { x: 24, y: 43 }, charHeight: 30, // game px: standing body height (feet to top of hat/hood/hair, thin extras excluded) = same for all 12 class/gender sets (old procedural chars were 25-30); feet sit on pivot.y
  dirs: ['down', 'left', 'right', 'up'],
  genders: ['male', 'female'],
  src: { walk: SRC, attack: SRC, cast: SRC },
  anims: [
    { name: 'idle', cells: [['walk', 1]], fps: 6, loop: true }, // middle column of the walk sheet, one still frame
    { name: 'walk', cells: [['walk', 0], ['walk', 1], ['walk', 2], ['walk', 1]], fps: 8, loop: true },
    { name: 'attack', cells: [['attack', 0], ['attack', 1], ['attack', 2]], fps: 9, loop: false },
    { name: 'cast', cells: [['cast', 0], ['cast', 1], ['cast', 2]], fps: 8, loop: false },
  ],
  portrait: { x: 8, y: 12, w: 32, h: 32 }, // crop used for 32px HUD/window/class-card portraits (character fills the cell at 1:1)
  preview: { x: 4, y: 6, w: 40, h: 40 }, // crop for the large create-screen previews
  pack,
});
export const CUSTOM_SPECS = {
  swordsman: chibiSpec(PACKS.swordsman), archer: chibiSpec(PACKS.archer), mage: chibiSpec(PACKS.mage),
  assassin: chibiSpec(PACKS.assassin), paladin: chibiSpec(PACKS.paladin), necromancer: chibiSpec(PACKS.necromancer),
};
export const CUSTOM_CLASSES = Object.keys(CUSTOM_SPECS);
export const isCustomClass = (cls) => !!CUSTOM_SPECS[cls];

/** Atlas layout (shared with the tool): one 48x48 cell per (gender, source sheet, facing row, column). */
export function atlasLayout(spec) {
  const sheets = Object.keys(spec.src); const rowsPer = Math.max(...sheets.map((s) => spec.src[s].rows));
  const cols = Math.max(...sheets.map((s) => spec.src[s].cols));
  const cell = (gender, sheet, dir, col) => {
    const gi = spec.genders.indexOf(gender), si = sheets.indexOf(sheet), di = spec.src[sheet].rowDirs.indexOf(dir);
    return { x: col * spec.cell, y: ((gi * sheets.length + si) * rowsPer + di) * spec.cell };
  };
  return { cols, rows: spec.genders.length * sheets.length * rowsPer, cell, w: cols * spec.cell, h: spec.genders.length * sheets.length * rowsPer * spec.cell };
}

// ---- pack codec: palette (RGB, 3 bytes each; index 0 = transparent) + RLE of u16 palette indices, run as LEB128 varint
const b64 = (u8) => (typeof Buffer !== 'undefined' ? Buffer.from(u8).toString('base64') : btoa(String.fromCharCode(...u8)));
const unb64 = (s) => { if (typeof Buffer !== 'undefined') return new Uint8Array(Buffer.from(s, 'base64')); const t = atob(s), u = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) u[i] = t.charCodeAt(i); return u; };
/** RGBA Uint8ClampedArray (alpha already binary) -> pack {w,h,pal,rle}. */
export function encodePack(rgba, w, h) {
  const map = new Map(); const pal = []; const idx = new Uint16Array(w * h);
  for (let i = 0; i < w * h; i++) {
    if (!rgba[i * 4 + 3]) continue; const k = (rgba[i * 4] << 16) | (rgba[i * 4 + 1] << 8) | rgba[i * 4 + 2];
    let v = map.get(k); if (v === undefined) { v = pal.length + 1; map.set(k, v); pal.push(k); } idx[i] = v;
  }
  const out = []; let i = 0;
  while (i < idx.length) { let j = i + 1; while (j < idx.length && idx[j] === idx[i]) j++; let run = j - i; out.push(idx[i] & 255, idx[i] >> 8); while (run >= 128) { out.push((run & 127) | 128); run >>= 7; } out.push(run); i = j; }
  const p = new Uint8Array(pal.length * 3); pal.forEach((k, n) => { p[n * 3] = k >> 16; p[n * 3 + 1] = (k >> 8) & 255; p[n * 3 + 2] = k & 255; });
  return { w, h, pal: b64(p), rle: b64(Uint8Array.from(out)) };
}
export function decodePack(pack) {
  const { w, h } = pack, pal = unb64(pack.pal), r = unb64(pack.rle), px = new Uint8ClampedArray(w * h * 4); let o = 0;
  for (let i = 0; i < r.length;) {
    const v = r[i] | (r[i + 1] << 8); i += 2; let run = 0, sh = 0; for (;;) { const b = r[i++]; run |= (b & 127) << sh; if (!(b & 128)) break; sh += 7; }
    if (v) { const c = (v - 1) * 3; for (let k = 0; k < run; k++, o++) { px[o * 4] = pal[c]; px[o * 4 + 1] = pal[c + 1]; px[o * 4 + 2] = pal[c + 2]; px[o * 4 + 3] = 255; } } else o += run;
  }
  return px;
}
const atlasCache = new WeakMap();
function atlasCanvas(pack) {
  let c = atlasCache.get(pack); if (c) return c;
  c = mkCanvas(pack.w, pack.h); const x = ctx2d(c); const img = x.createImageData(pack.w, pack.h); img.data.set(decodePack(pack)); x.putImageData(img, 0, 0);
  atlasCache.set(pack, c); return c;
}

/** Nearest native facing of a sheet for any direction name (incl. the 8-way diagonals used by the engine). */
export function resolveDir(dirs, dir) {
  if (dirs.includes(dir)) return dir;
  const s = String(dir || 'down'); const horiz = s.endsWith('left') ? 'left' : s.endsWith('right') ? 'right' : null;
  if (s === 'side') return dirs.includes('right') ? 'right' : dirs[0];
  // diagonals: show the profile (bow side) so the facing reads clearly, whether moving up or down
  if (horiz && dirs.includes(horiz)) return horiz;
  return dirs.includes(s) ? s : dirs[0];
}

/** Compose the game sheet for a custom class + gender: rows = dir*animCount+anim, columns = frames. */
export function makeCustomSheet(cls, gender = 'male') {
  const spec = CUSTOM_SPECS[cls]; if (!spec) throw new Error('no custom sheet for ' + cls);
  const g = spec.genders.includes(gender) ? gender : spec.genders[0];
  const lay = atlasLayout(spec), atlas = atlasCanvas(spec.pack), S = spec.cell;
  const cols = Math.max(...spec.anims.map((a) => a.cells.length));
  const meta = { fw: S, fh: S, pivot: { ...spec.pivot }, dirs: spec.dirs.slice(), anims: {}, animList: spec.anims.map((a) => a.name), cols, cls, gender: g, custom: true, portrait: spec.portrait, preview: spec.preview };
  spec.anims.forEach((a, index) => { meta.anims[a.name] = { index, frames: a.cells.length, fps: a.fps, loop: a.loop }; });
  const canvas = mkCanvas(cols * S, spec.dirs.length * spec.anims.length * S), ctx = ctx2d(canvas);
  spec.dirs.forEach((dir, di) => spec.anims.forEach((a, ai) => a.cells.forEach(([sheet, col], f) => {
    const c = lay.cell(g, sheet, dir, col); ctx.drawImage(atlas, c.x, c.y, S, S, f * S, (di * spec.anims.length + ai) * S, S, S);
  })));
  return { canvas, meta };
}
