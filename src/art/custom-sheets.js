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
const CH = 40, K = CH / 30; // standing body height in game px
const chibiSpec = (pack) => ({
  cell: Math.round(48 * K / 2) * 2, pivot: { x: Math.round(48 * K / 2), y: Math.round(43 * K) }, charHeight: CH, // game px: standing body height (feet to top of hat/hood/hair, thin extras excluded) = same for all 12 class/gender sets (old procedural chars were 25-30); feet sit on pivot.y
  dirs: ['down', 'left', 'right', 'up'],
  genders: ['male', 'female'],
  src: { walk: SRC, attack: SRC, cast: SRC },
  anims: [
    { name: 'idle', cells: [['walk', 1]], fps: 6, loop: true }, // middle column of the walk sheet, one still frame
    { name: 'walk', cells: [['walk', 0], ['walk', 1], ['walk', 2], ['walk', 1]], fps: 8, loop: true },
    { name: 'attack', cells: [['attack', 0], ['attack', 1], ['attack', 2]], fps: 9, loop: false },
    { name: 'cast', cells: [['cast', 0], ['cast', 1], ['cast', 2]], fps: 8, loop: false },
  ],
  pack,
});
export const CUSTOM_SPECS = {
  swordsman: chibiSpec(PACKS.swordsman), archer: chibiSpec(PACKS.archer), mage: chibiSpec(PACKS.mage),
  assassin: chibiSpec(PACKS.assassin), paladin: chibiSpec(PACKS.paladin), necromancer: chibiSpec(PACKS.necromancer),
};
export const CUSTOM_CLASSES = Object.keys(CUSTOM_SPECS);
export const isCustomClass = (cls) => !!CUSTOM_SPECS[cls];

/** Hi-res UI atlas (shared with the tool): per gender 4 preview cells (96px, body 2x, idle, one per facing) + one 48px portrait (body 2x, head and chest).
 *  They are reduced straight from the artist's art (not upscaled from the game cell), so the create screen / HUD / windows are as sharp as the source allows. */
export function hiLayout(spec) {
  const PV = 96, PO = 48, BH = spec.dirs.length * PV + PO;
  return { w: PV, h: spec.genders.length * BH, previewMul: 2, portraitMul: 2,
    preview: (g, dir) => ({ x: 0, y: spec.genders.indexOf(g) * BH + spec.dirs.indexOf(dir) * PV, size: PV }),
    portrait: (g) => ({ x: 0, y: spec.genders.indexOf(g) * BH + spec.dirs.length * PV, size: PO }) };
}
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

// ---- pack codec: palette (RGB, 3 bytes each; index 0 = transparent) + RLE of u8 palette indices, run as LEB128 varint
const b64 = (u8) => (typeof Buffer !== 'undefined' ? Buffer.from(u8).toString('base64') : btoa(String.fromCharCode(...u8)));
const unb64 = (s) => { if (typeof Buffer !== 'undefined') return new Uint8Array(Buffer.from(s, 'base64')); const t = atob(s), u = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) u[i] = t.charCodeAt(i); return u; };
/** RGBA Uint8ClampedArray (alpha already binary) -> pack {w,h,pal,rle}. */
export function encodePack(rgba, w, h) {
  const map = new Map(); const pal = []; const idx = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    if (!rgba[i * 4 + 3]) continue; const k = (rgba[i * 4] << 16) | (rgba[i * 4 + 1] << 8) | rgba[i * 4 + 2];
    let v = map.get(k); if (v === undefined) { if (pal.length >= 255) throw new Error('pack palette > 255 colours'); v = pal.length + 1; map.set(k, v); pal.push(k); } idx[i] = v;
  }
  const out = []; let i = 0;
  while (i < idx.length) { let j = i + 1; while (j < idx.length && idx[j] === idx[i]) j++; let run = j - i; out.push(idx[i]); while (run >= 128) { out.push((run & 127) | 128); run >>= 7; } out.push(run); i = j; }
  const p = new Uint8Array(pal.length * 3); pal.forEach((k, n) => { p[n * 3] = k >> 16; p[n * 3 + 1] = (k >> 8) & 255; p[n * 3 + 2] = k & 255; });
  return { w, h, pal: b64(p), rle: b64(Uint8Array.from(out)) };
}
export function decodePack(pack) {
  const { w, h } = pack, pal = unb64(pack.pal), r = unb64(pack.rle), px = new Uint8ClampedArray(w * h * 4); let o = 0;
  for (let i = 0; i < r.length;) {
    const v = r[i++]; let run = 0, sh = 0; for (;;) { const b = r[i++]; run |= (b & 127) << sh; if (!(b & 128)) break; sh += 7; }
    if (v) { const c = (v - 1) * 3; for (let k = 0; k < run; k++, o++) { px[o * 4] = pal[c]; px[o * 4 + 1] = pal[c + 1]; px[o * 4 + 2] = pal[c + 2]; px[o * 4 + 3] = 255; } } else o += run;
  }
  return px;
}
const atlasCache = new WeakMap(), hiCache = new WeakMap();
function hiCanvas(pack) { let c = hiCache.get(pack); if (c) return c; const hp = pack.hi; c = mkCanvas(hp.w, hp.h); const x = ctx2d(c), img = x.createImageData(hp.w, hp.h); img.data.set(decodePack(hp)); x.putImageData(img, 0, 0); hiCache.set(pack, c); return c; }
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

// ---- hi-res atlases (smooth art, loaded asynchronously by src/art/hires.js before the game starts; absent in node/tests -> pixel pack only)
// An atlas has the SAME layout as the pixel atlas (atlasLayout) with every cell `scale` times larger (feet pivot * scale), so one world unit = `scale` atlas px.
const HI = new Map();
/** src = decoded canvas / ImageBitmap / Image of the class' hi-res atlas; scale = atlas px per world unit */
export function setHiAtlas(cls, src, scale) { HI.set(cls, { src, scale }); }
export const hasHiAtlas = (cls) => HI.has(cls);
export function clearHiAtlases() { HI.clear(); }
/** drop one class' decoded atlas (frees the bitmap); sheets built from it fall back to the pixel pack */
export function dropHiAtlas(cls) { const h = HI.get(cls); HI.delete(cls); try { h?.src?.close?.(); } catch (e) { } }
/** hi-res source rect (atlas px) of one frame: same dir/anim/frame resolution as frameRect on the pixel sheet. null when the sheet has no hi-res atlas. */
export function hiFrameRect(meta, dir, anim, frame = 0) {
  const hi = meta.hi; if (!hi) return null;
  const d = resolveDir(meta.dirs, dir), di = Math.max(0, meta.dirs.indexOf(d)), ai = typeof anim === 'number' ? anim : (meta.anims[anim] ? meta.anims[anim].index : 0), n = meta.anims[meta.animList[ai]].frames;
  return hi.rects[di][ai][((frame % n) + n) % n];
}
/** Draw one hi-res frame (optionally a crop given in WORLD units relative to the cell's top-left) into the box dx,dy,dw,dh of ctx. Returns false when the sheet has no hi-res art. */
export function drawHiFrame(ctx, meta, dir, anim, frame, dx, dy, dw, dh, crop) {
  const r = hiFrameRect(meta, dir, anim, frame); if (!r) return false; const k = meta.hi.scale;
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  if (crop) ctx.drawImage(meta.hi.src, r.sx + crop.x * k, r.sy + crop.y * k, crop.w * k, crop.h * k, dx, dy, dw, dh); else ctx.drawImage(meta.hi.src, r.sx, r.sy, r.sw, r.sh, dx, dy, dw, dh);
  return true;
}
/** head-and-chest crop (world units) used for HUD / window portraits, and the create-screen preview crop (whole standing body) */
/** HUD / window / card portrait: sets the canvas to px x px (once) and draws the head-and-chest crop from the hi-res atlas. false -> caller falls back to the pixel portrait. */
export function drawHiPortrait(cv, meta, px = 144) {
  if (!meta.hi) return false; if (cv.width !== px) { cv.width = cv.height = px; cv.classList?.add('hi-cv'); }
  const x = cv.getContext('2d'); x.clearRect(0, 0, px, px); return drawHiFrame(x, meta, 'down', 'idle', 0, 0, 0, px, px, hiCrops(meta).portrait);
}
export const hiCrops = (meta) => { const pv = meta.pivot, bh = 40; return { portrait: { x: pv.x - 14, y: pv.y - bh - 3, w: 28, h: 28 }, preview: { x: pv.x - 24, y: pv.y - 44, w: 48, h: 48 } }; };

/** Compose the game sheet for a custom class + gender: rows = dir*animCount+anim, columns = frames. */
export function makeCustomSheet(cls, gender = 'male') {
  const spec = CUSTOM_SPECS[cls]; if (!spec) throw new Error('no custom sheet for ' + cls);
  const g = spec.genders.includes(gender) ? gender : spec.genders[0];
  const lay = atlasLayout(spec), atlas = atlasCanvas(spec.pack), S = spec.cell;
  const cols = Math.max(...spec.anims.map((a) => a.cells.length));
  const meta = { fw: S, fh: S, pivot: { ...spec.pivot }, dirs: spec.dirs.slice(), anims: {}, animList: spec.anims.map((a) => a.name), cols, cls, gender: g, custom: true };
  // hi-res UI cells (create preview + portrait) live on their own canvas (this gender's slice of the hi atlas) so the game sheet keeps its plain dirs x anims layout
  const hl = hiLayout(spec), hh = hl.h / spec.genders.length, y0 = hl.preview(g, spec.dirs[0]).y, ui = mkCanvas(hl.w, hh); ctx2d(ui).drawImage(hiCanvas(spec.pack), 0, y0, hl.w, hh, 0, 0, hl.w, hh);
  const pv = hl.portrait(g); meta.uiCanvas = ui; meta.portrait = { x: 0, y: pv.y - y0, w: pv.size, h: pv.size, abs: true };
  meta.previewAbs = {}; for (const d of spec.dirs) { const c = hl.preview(g, d); meta.previewAbs[d] = { x: 0, y: c.y - y0, w: c.size, h: c.size, abs: true }; }
  spec.anims.forEach((a, index) => { meta.anims[a.name] = { index, frames: a.cells.length, fps: a.fps, loop: a.loop }; });
  // meta.hi is a lazy getter: atlases may be decoded AFTER this sheet was built (mobile decodes only the played class), and the sheet must pick them up without a rebuild.
  let hiMemo = null, hiFor = null;
  Object.defineProperty(meta, 'hi', { enumerable: true, configurable: true, get() {
    const ha = HI.get(cls); if (!ha) return undefined; if (hiFor === ha) return hiMemo;
    const k = ha.scale, rects = spec.dirs.map((dir) => spec.anims.map((a) => a.cells.map(([sheet, col]) => { const c = lay.cell(g, sheet, dir, col); return { sx: c.x * k, sy: c.y * k, sw: S * k, sh: S * k }; })));
    hiFor = ha; return (hiMemo = { src: ha.src, scale: k, rects });
  }, set(v) { hiMemo = v; hiFor = HI.get(cls) || null; } });
  const canvas = mkCanvas(cols * S, spec.dirs.length * spec.anims.length * S), ctx = ctx2d(canvas);
  spec.dirs.forEach((dir, di) => spec.anims.forEach((a, ai) => a.cells.forEach(([sheet, col], f) => {
    const c = lay.cell(g, sheet, dir, col); ctx.drawImage(atlas, c.x, c.y, S, S, f * S, (di * spec.anims.length + ai) * S, S, S);
  })));
  return { canvas, meta };
}
