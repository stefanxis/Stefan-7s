// DIVINE SINS — procedural sprite sheets (characters, monsters, bosses, NPCs). All pixels drawn by code.
import { mkCanvas, ctx2d } from '../core/canvas.js';
import { Buf } from './sprite-buf.js';
import { DIRS8, LEGACY_DIR, quarterView } from './sprite-dirs.js';
import { CUSTOM_CLASSES, isCustomClass, makeCustomSheet, resolveDir, drawHiPortrait, drawHiFrame, hiCrops } from './custom-sheets.js';
import { drawMonsterFrame, drawBossFrame, drawNpcFrame, MONSTER_BODIES, monsterFrameSize, bossFrameSize } from './sprite-mon.js';

export { MONSTER_BODIES };
/** All playable classes (game order); every one uses the hand-made male/female sheets of src/art/custom-sheets.js. */
export const CLASS_LIST = CUSTOM_CLASSES.slice();
export { CUSTOM_CLASSES, isCustomClass, resolveDir, drawHiPortrait, drawHiFrame, hiCrops };

export const DIRS = DIRS8;
export { DIRS8, dirFromAngle, dirFromVec, vecFromDir } from './sprite-dirs.js';
/** Player character animations (contract order). */
export const ANIMS = [
  { name: 'idle', frames: 4, fps: 6, loop: true },
  { name: 'walk', frames: 6, fps: 10, loop: true },
  { name: 'attack', frames: 5, fps: 14, loop: false },
  { name: 'cast', frames: 5, fps: 12, loop: false },
  { name: 'hit', frames: 2, fps: 10, loop: false },
  { name: 'death', frames: 6, fps: 8, loop: false },
  { name: 'dodge', frames: 4, fps: 14, loop: false },
];
export const MONSTER_ANIMS = [
  { name: 'idle', frames: 4, fps: 6, loop: true },
  { name: 'walk', frames: 4, fps: 8, loop: true },
  { name: 'attack', frames: 4, fps: 10, loop: false },
  { name: 'hit', frames: 2, fps: 10, loop: false },
  { name: 'death', frames: 5, fps: 8, loop: false },
];
export const BOSS_ANIMS = [
  { name: 'idle', frames: 4, fps: 6, loop: true },
  { name: 'walk', frames: 4, fps: 8, loop: true },
  { name: 'attack', frames: 5, fps: 10, loop: false },
  { name: 'slam', frames: 6, fps: 10, loop: false },
  { name: 'cast', frames: 5, fps: 10, loop: false },
  { name: 'hit', frames: 2, fps: 10, loop: false },
  { name: 'death', frames: 6, fps: 8, loop: false },
];
export const NPC_ANIMS = [{ name: 'idle', frames: 4, fps: 4, loop: true }];

function makeMeta(fw, fh, anims, dirs, pivot) {
  const m = { fw, fh, pivot, dirs: dirs.slice(), anims: {}, animList: anims.map((a) => a.name), cols: Math.max(...anims.map((a) => a.frames)) };
  anims.forEach((a, index) => { m.anims[a.name] = { index, frames: a.frames, fps: a.fps, loop: a.loop }; });
  return m;
}

/** Source rect of one frame inside a sheet. dir may be a name or index; anim a name or index. */
export function frameRect(meta, dir, anim, frame = 0) {
  const di = typeof dir === 'number' ? dir : Math.max(0, meta.dirs.indexOf(meta.dirs.length >= 8 ? (LEGACY_DIR[dir] || dir) : resolveDir(meta.dirs, dir)));
  const ai = typeof anim === 'number' ? anim : (meta.anims[anim] ? meta.anims[anim].index : 0);
  const name = meta.animList[ai];
  const n = meta.anims[name].frames;
  const fr = ((frame % n) + n) % n;
  return { sx: fr * meta.fw, sy: (di * meta.animList.length + ai) * meta.fh, sw: meta.fw, sh: meta.fh };
}

/** Source rect for a small portrait (HUD, windows, class cards): the full cell, or the sheet's portrait crop. */
export function portraitRect(meta) { const p = meta.portrait; return p ? { sx: p.x, sy: p.y, sw: p.w, sh: p.h, abs: !!p.abs, cv: p.abs ? meta.uiCanvas : null } : { sx: 0, sy: 0, sw: meta.fw, sh: meta.fh }; }

/** Build the 8 facings of one frame from the three natively drawn ones (down, up, side=right). */
function eightWay(draw, post, anim, f, n, native) {
  const g = (d) => { let B = draw(d, anim, f, n); if (post) B = post(B); return B; };
  const down = g('down'), up = g('up'), right = g('side');
  const dr = native ? g('dq') : quarterView(down, right, false), ur = native ? g('uq') : quarterView(up, right, true);
  return { down, 'down_right': dr, right, 'up_right': ur, up, 'up_left': ur.mirrored(), left: right.mirrored(), 'down_left': dr.mirrored() };
}

/** Death frames: if any filled pixel touches the cell border (derived diagonals can), shrink the frame about the feet until a 1px margin is clear. */
function fitCell(B, piv) {
  const inside = (X) => { for (let y = 0; y < X.h; y++) for (let x = 0; x < X.w; x++) if (X.d[y * X.w + x] && (x < 1 || y < 1 || x >= X.w - 1 || y >= X.h - 1)) return false; return true; };
  let k = 1, R = B;
  while (!inside(R) && k > 0.4) { k -= 0.03; R = B.scaled(k, k, piv.x, piv.y); }
  return R;
}

function buildSheet(meta, anims, drawFrame, post, native) {
  const rows = meta.dirs.length * anims.length;
  const canvas = mkCanvas(meta.cols * meta.fw, rows * meta.fh);
  const ctx = ctx2d(canvas);
  const bufs = [];
  const multi = meta.dirs.length > 1;
  anims.forEach((a, ai) => {
    for (let f = 0; f < a.frames; f++) {
      const set = multi ? eightWay(drawFrame, post, a.name, f, a.frames, native) : null;
      meta.dirs.forEach((dir, di) => {
        let B = set ? set[dir] : drawFrame(dir, a.name, f, a.frames);
        if (!set && post) B = post(B);
        if (a.name === 'death' && multi) B = fitCell(B, meta.pivot);
        B.toCtx(ctx, f * meta.fw, (di * anims.length + ai) * meta.fh);
        bufs.push(B);
      });
    }
  });
  return { canvas, ctx, bufs };
}

/** Player character sheet (hand-made art): makeCharacterSheet(cls, {gender:'male'|'female'}); sin/weapon/seed options no longer change the sprite (sin colours come from the overlay effects). */
export function makeCharacterSheet(cls, opts = {}) {
  return makeCustomSheet(isCustomClass(cls) ? cls : 'swordsman', opts.gender);
}

/** Monster sheet from a monster def ({look:{body,palette,seed,feature}, size, ...}); robust to missing fields. */
export function makeMonsterSheet(def = {}) {
  const S = monsterFrameSize(def);
  const meta = makeMeta(S.fw, S.fh, MONSTER_ANIMS, DIRS, { x: S.fw >> 1, y: S.fh - 3 });
  meta.body = S.body; meta.size = S.size;
  const { canvas } = buildSheet(meta, MONSTER_ANIMS, (dir, anim, f, n) => drawMonsterFrame(def, S, dir, anim, f, n));
  return { canvas, meta };
}

/** Boss sheet (frame 64..96). Also returns enrageCanvas (red-shifted copy). */
export function makeBossSheet(def = {}) {
  const S = bossFrameSize(def);
  const meta = makeMeta(S.fw, S.fh, BOSS_ANIMS, DIRS, { x: S.fw >> 1, y: S.fh - 4 });
  meta.body = S.body; meta.size = S.size; meta.boss = true;
  const { canvas } = buildSheet(meta, BOSS_ANIMS, (dir, anim, f, n) => drawBossFrame(def, S, dir, anim, f, n, false));
  const enr = buildSheet(meta, BOSS_ANIMS, (dir, anim, f, n) => drawBossFrame(def, S, dir, anim, f, n, true));
  return { canvas, enrageCanvas: enr.canvas, meta };
}

/** NPC sheet: idle 4 frames, dir down. npcDef: {id, role, seed, palette?, look?}. */
export const NPC_SCALE = 1.5, NPC_CELL = 48;
/** Procedural NPC frame (32px drawing, ~26px body) re-sampled with nearest-neighbour x1.5 into a 48px cell: the figure is ~39px tall like the 40px class sprites, edges stay hard (no blur). */
function upNpc(B) {
  const o = new Buf(NPC_CELL, NPC_CELL), k = NPC_SCALE;
  for (let y = 0; y < NPC_CELL; y++) for (let x = 0; x < NPC_CELL; x++) o.d[y * NPC_CELL + x] = B.get(Math.floor(x / k), Math.floor(y / k));
  return o;
}
export function makeNpcSheet(npcDef = {}) {
  const meta = makeMeta(NPC_CELL, NPC_CELL, NPC_ANIMS, ['down'], { x: 24, y: 43 });
  meta.scaleUp = NPC_SCALE;
  const { canvas } = buildSheet(meta, NPC_ANIMS, (dir, anim, f, n) => upNpc(drawNpcFrame(npcDef, f, n)));
  return { canvas, meta };
}

/** Canvas -> PNG dataURL (browser/OffscreenCanvas-safe where possible). */
export function exportSheetPNG(canvas) {
  if (typeof canvas.toDataURL === 'function') return canvas.toDataURL('image/png');
  if (typeof canvas.toBuffer === 'function') return 'data:image/png;base64,' + canvas.toBuffer('image/png').toString('base64');
  throw new Error('exportSheetPNG: canvas has no toDataURL (use convertToBlob on OffscreenCanvas)');
}

export { Buf };
