// Regenerates src/art/custom-data/<class>.js from the artist's hand-made sprite sheets.
// usage: node tools/import-sheets.mjs <class> <source folder>   (classes: swordsman archer mage assassin paladin necromancer)
//   the folder holds the artist files (see FILES). Each source sheet is a grid (spec.src[sheet].cols x rows) of square cells, fully aligned
//   (same feet baseline / centre in every cell). Cells are box-filtered to the game cell (48px) with ONE scale for everything
//   (idle height -> spec.charHeight), alpha is binarised, colours are quantised to 5 bits/channel, then packed (see encodePack).
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const { createCanvas, loadImage } = await import('@napi-rs/canvas');
globalThis.OffscreenCanvas = createCanvas;
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const CS = await import(pathToFileURL(path.join(root, 'src/art/custom-sheets.js')).href);
// HI_FMT=<quality|lossless>, HI_OUTDIR override the hi-res output.
// HI_ONLY=1 skips the legacy 64px pixel pack and only writes the hi-res atlas (src/art/custom-data/hi/<class>.js). HI_SCALE (default 3) = atlas px per game px.
// File names (relative to the class' source folder) of every supplied sheet. Unnamed (uuid) files were identified by content (docs/PROGRESS_STATE.md).
const FILES = {
  archer: { male: { walk: 'ชาย/เดิน1.png', attack: 'ชาย/โจมตี1.png', cast: 'ชาย/รายเวท1.png' }, female: { walk: 'หญิง/เดิน.png', attack: 'หญิง/โจมต.png', cast: 'หญิง/ร่ายเวท.png' } },
  swordsman: { male: { walk: 'f42aff6a-76c9-4a41-9519-df04eaf97738.webp', attack: '96d1b4a5-dcf2-45ed-9902-784b187435ba.webp', cast: '5c753632-1c7b-4468-baba-5731a4808d78.webp' }, female: { walk: '8604aabe-7b20-4b94-b3a5-7ff90d784ee6.webp', attack: '1c2fbc21-64b9-48ae-8e55-bccf747438e8.webp', cast: '3e3af804-a6fe-42fb-9713-535e82535958.webp' } },
  mage: { male: { walk: 'ชาย/เดิน.webp', attack: 'ชาย/โจมตี.webp', cast: 'ชาย/รายเวท.webp' }, female: { walk: 'หญิง/เดิน.webp', attack: 'หญิง/โจมตี.webp', cast: 'หญิง/รายเวท.webp' } },
  paladin: { male: { walk: 'c31b5834-e921-435d-a906-9536845ef7e0.webp', attack: 'aad0b69f-00c9-4d13-90ed-350136502d31.webp', cast: 'a0c37a88-5a3e-45e4-8e42-63fd124c317c.webp' }, female: { walk: 'f4cdd703-42d0-4060-a1a7-921ea52b26a1.webp', attack: 'e62cf6db-4a56-46f1-9306-331319271f60.webp', cast: '1bad3de9-fe52-4e06-9d7b-475ad4f0bf9b.webp' } },
  assassin: { male: { walk: 'เดิน.webp', attack: 'โจมตี.webp', cast: 'ร่ายเวท.webp' }, female: { walk: 'd10d8d34-4da4-4bca-a03e-ab367d1e4fe7.webp', attack: '5c437fbd-8dc0-4a93-834d-b6a06cabfda4.webp', cast: '9a3878db-d591-4ba1-9430-5996dd51c2b8.webp' } },
  necromancer: { male: { walk: 'de9e94d1-088e-4aed-8052-ded620da828a.webp', attack: 'a78cb56d-1893-4fcb-b47e-2aa83688dcc9.webp', cast: '685af2e1-2a07-46db-8c90-816b1d5f09e2.webp' }, female: { walk: '26ae526b-37dc-4739-ba74-6e9417571c0f.webp', attack: '57c407ed-82c5-450d-a224-a6afb09e772b.webp', cast: '73c44d0f-3283-41da-bff2-1183e85b17fd.webp' } },
};
const cls = process.argv[2], srcDir = process.argv[3];
if (!FILES[cls] || !srcDir) { console.error('usage: node tools/import-sheets.mjs <class> <source folder of that class>'); process.exit(1); }
const spec = CS.CUSTOM_SPECS[cls], files = FILES[cls];
const REF = 576; // reference cell size; a smaller sheet (288px cells, or a half-res cast) is the same layout scaled
const lay = CS.atlasLayout(spec), S = spec.cell;
const atlas = createCanvas(lay.w, lay.h).getContext('2d'); const out = atlas.createImageData(lay.w, lay.h);

const images = {};
for (const g of spec.genders) for (const sh of Object.keys(spec.src)) { const im = await loadImage(fs.readFileSync(path.join(srcDir, files[g][sh]))); const c = createCanvas(im.width, im.height), x = c.getContext('2d'); x.drawImage(im, 0, 0); images[g + sh] = { w: im.width, h: im.height, d: x.getImageData(0, 0, im.width, im.height).data }; }
// per gender: feet anchor (centre of the feet in the middle column, median baseline) and scale (idle height -> spec.charHeight)
const alphaBox = (im, r, c, cs) => { let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1; for (let y = 0; y < cs; y++) for (let x = 0; x < cs; x++) if (im.d[((r * cs + y) * im.w + c * cs + x) * 4 + 3] > 40) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return { x0, x1, y0, y1 }; };
// top of the BODY (hat/hood/hair included, thin extras such as a staff tip, feather, sword point or raven wing excluded): first row holding >= 14% of the widest row
const bodyTop = (im, r, c, cs, b) => { const cnt = []; let mx = 0; for (let y = b.y0; y <= b.y1; y++) { let n = 0; for (let x = 0; x < cs; x++) if (im.d[((r * cs + y) * im.w + c * cs + x) * 4 + 3] > 40) n++; cnt.push(n); mx = Math.max(mx, n); } const i = cnt.findIndex((n) => n >= mx * 0.14); return b.y0 + Math.max(0, i); };
const feetX = (im, r, c, cs, y1) => { let sx = 0, n = 0; for (let y = y1 - Math.round(cs * 0.03); y <= y1; y++) for (let x = 0; x < cs; x++) if (im.d[((r * cs + y) * im.w + c * cs + x) * 4 + 3] > 40) { sx += x; n++; } return n ? sx / n : null; };
const SET = {};
for (const g of spec.genders) {
  const ys = [], fx = []; let idleH = 0;
  for (const sh of Object.keys(spec.src)) { const im = images[g + sh], sp = spec.src[sh], cs = im.w / sp.cols, u = REF / cs;
    for (let r = 0; r < sp.rows; r++) for (let c = 0; c < sp.cols; c++) { const b = alphaBox(im, r, c, cs); ys.push(b.y1 * u); if (c === 1) { const f = feetX(im, r, c, cs, b.y1); if (f != null) fx.push(f * u); } if (sh === 'walk' && r === 0 && c === 1) idleH = (b.y1 - bodyTop(im, r, c, cs, b) + 1) * u; } }
  ys.sort((a, b) => a - b);
  SET[g] = { ax: fx.reduce((a, b) => a + b) / fx.length, ay: ys[ys.length >> 1], k: spec.charHeight / idleH }; // k = game px per REF unit
  console.log(cls, g, 'anchor', SET[g].ax.toFixed(0), SET[g].ay.toFixed(0), 'scale', SET[g].k.toFixed(4));
}
// ---- pipeline knobs. Goal: pixel-crisp output. (1) area-average to the game cell from a 8x8 sub-sample grid, (2) hard alpha threshold (no semi-transparent edge pixels),
// (3) unsharp mask over opaque neighbours (edges between colour areas regain their step), (4) colour lift + 5-bit quantise, (5) 1px dark edge tone on the silhouette,
// (6) palette reduction to PAL colours with no dithering (flat colour areas).
const ALPHA_T = +(process.env.ALPHA_T ?? 0.45), SHARP = +(process.env.SHARP ?? 0.5), OUTLINE = +(process.env.OUTLINE ?? 1), PAL = +(process.env.PAL ?? 32), N = +(process.env.N ?? 8);
const q = (v) => { const r = Math.round(v / 8) * 8; return Math.max(0, Math.min(255, r)); };
// averaging over many source px darkens/greys the art; restore punch with a mild saturation + contrast lift before quantising
const lift = (R, G, B) => { const m = (R + G + B) / 3, S = 1.32, C = 1.12; const f = (v) => (m + (v - m) * S - 118) * C + 118 + 6; return [f(R), f(G), f(B)]; };
const lumOf = (R, G, B) => R * 0.3 + G * 0.59 + B * 0.11;

/** reduce one source cell into a size x size block at (dx,dy) of buffer `buf` (width W). kk = target px per REF unit; (pvx,pvy) = where the feet anchor lands in the block. */
function reduceCell(buf, W, dx, dy, size, g, sh, r, c, kk, pvx, pvy) {
  const { ax, ay } = SET[g], im = images[g + sh], sp = spec.src[sh], cs = im.w / sp.cols, u = cs / REF;
  for (let oy = 0; oy < size; oy++) for (let ox = 0; ox < size; ox++) {
    let mr = 0, mg = 0, mb = 0, n = 0;
    for (let sy = 0; sy < N; sy++) for (let sx = 0; sx < N; sx++) {
      const rx = ax + (ox + (sx + .5) / N - pvx) / kk, ry = ay + (oy + (sy + .5) / N - pvy) / kk;
      const px = Math.floor(rx * u), py = Math.floor(ry * u); if (px < 0 || py < 0 || px >= cs || py >= cs) continue;
      const i = (((r * cs) + py) * im.w + c * cs + px) * 4; if (im.d[i + 3] < 128) continue; mr += im.d[i]; mg += im.d[i + 1]; mb += im.d[i + 2]; n++;
    }
    if (n / (N * N) < ALPHA_T) continue; const o = ((dy + oy) * W + dx + ox) * 4;
    buf[o] = mr / n; buf[o + 1] = mg / n; buf[o + 2] = mb / n; buf[o + 3] = 255;
  }
}
/** sharpen + lift + quantise + edge tone, per block */
function polish(buf, W, blocks) {
  const raw = Uint8ClampedArray.from(buf);
  for (const { dx, dy, size: S } of blocks) {
    const at = (x, y) => ((dy + y) * W + dx + x) * 4, has = (x, y) => x >= 0 && y >= 0 && x < S && y < S && raw[at(x, y) + 3] > 0;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const o = at(x, y); if (!raw[o + 3]) continue;
      const nb = []; for (const [ex, ey] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (has(x + ex, y + ey)) nb.push(at(x + ex, y + ey));
      const col = [0, 0, 0]; for (let ch = 0; ch < 3; ch++) { let v = raw[o + ch]; if (nb.length) { const m = nb.reduce((a, o2) => a + raw[o2 + ch], 0) / nb.length; v += (v - m) * SHARP; } col[ch] = v; }
      const L = lift(col[0], col[1], col[2]); buf[o] = q(L[0]); buf[o + 1] = q(L[1]); buf[o + 2] = q(L[2]);
    }
    if (OUTLINE) { const sh2 = Uint8ClampedArray.from(buf); // snapshot after sharpen so neighbours are not tinted twice
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        if (!has(x, y) || (has(x - 1, y) && has(x + 1, y) && has(x, y - 1) && has(x, y + 1))) continue;
        const o = at(x, y), R = sh2[o], G = sh2[o + 1], B = sh2[o + 2], l = lumOf(R, G, B); if (l < 70) continue;
        const f = Math.max(0.32, 0.5 - (l - 70) / 600); buf[o] = q(R * f); buf[o + 1] = q(G * f); buf[o + 2] = q(B * f);
      } }
  }
}
/** weighted median-cut + k-means palette reduction, no dithering */
function reducePalette(buf, pal) {
  if (!(pal > 0)) return; const cnt = new Map(); for (let i = 0; i < buf.length; i += 4) if (buf[i + 3]) { const k2 = (buf[i] << 16) | (buf[i + 1] << 8) | buf[i + 2]; cnt.set(k2, (cnt.get(k2) || 0) + 1); }
  const pts = [...cnt].map(([k2, n]) => ({ c: [k2 >> 16, (k2 >> 8) & 255, k2 & 255], n })); if (pts.length <= pal) return;
  const tn = (b) => b.reduce((a, p) => a + p.n, 0), rangeOf = (b, ch) => { let mn = 255, mx = 0; for (const p of b) { mn = Math.min(mn, p.c[ch]); mx = Math.max(mx, p.c[ch]); } return mx - mn; };
  let boxes = [pts];
  while (boxes.length < pal) {
    let bi = -1, bv = 0; boxes.forEach((b, i) => { if (b.length < 2) return; const v = Math.max(rangeOf(b, 0), rangeOf(b, 1), rangeOf(b, 2)) * Math.sqrt(tn(b)); if (v > bv) { bv = v; bi = i; } }); if (bi < 0) break;
    const b = boxes[bi]; let ch = 0; for (let c2 = 1; c2 < 3; c2++) if (rangeOf(b, c2) > rangeOf(b, ch)) ch = c2; b.sort((a, c2) => a.c[ch] - c2.c[ch]);
    let acc = 0, cut = 1; const t = tn(b); for (let i = 0; i < b.length; i++) { acc += b[i].n; if (acc >= t / 2) { cut = Math.max(1, Math.min(b.length - 1, i + 1)); break; } }
    boxes.splice(bi, 1, b.slice(0, cut), b.slice(cut));
  }
  let cen = boxes.map((b) => [0, 1, 2].map((ch) => b.reduce((a, p) => a + p.c[ch] * p.n, 0) / tn(b)));
  const nearest = (p) => { let bi = 0, bd = 1e9; cen.forEach((c2, i) => { const d = (c2[0] - p.c[0]) ** 2 + (c2[1] - p.c[1]) ** 2 + (c2[2] - p.c[2]) ** 2; if (d < bd) { bd = d; bi = i; } }); return bi; };
  for (let it = 0; it < 6; it++) { const sum = cen.map(() => [0, 0, 0, 0]); for (const p of pts) { const bi = nearest(p); for (let ch = 0; ch < 3; ch++) sum[bi][ch] += p.c[ch] * p.n; sum[bi][3] += p.n; } cen = cen.map((c2, i) => (sum[i][3] ? [sum[i][0] / sum[i][3], sum[i][1] / sum[i][3], sum[i][2] / sum[i][3]] : c2)); }
  const map = new Map(); for (const p of pts) map.set((p.c[0] << 16) | (p.c[1] << 8) | p.c[2], cen[nearest(p)].map(Math.round));
  for (let i = 0; i < buf.length; i += 4) if (buf[i + 3]) { const m = map.get((buf[i] << 16) | (buf[i + 1] << 8) | buf[i + 2]); buf[i] = m[0]; buf[i + 1] = m[1]; buf[i + 2] = m[2]; }
}

const HI_ONLY = !!process.env.HI_ONLY;
if (!HI_ONLY) {
// ---- main atlas: every (gender, sheet, facing, column) cell at game size
const blocks = [];
for (const g of spec.genders) for (const sh of Object.keys(spec.src)) {
  const sp = spec.src[sh];
  sp.rowDirs.forEach((dir, r) => { for (let c = 0; c < sp.cols; c++) { const dst = lay.cell(g, sh, dir, c); reduceCell(out.data, lay.w, dst.x, dst.y, S, g, sh, r, c, SET[g].k, spec.pivot.x, spec.pivot.y); blocks.push({ dx: dst.x, dy: dst.y, size: S }); } });
}
polish(out.data, lay.w, blocks); reducePalette(out.data, PAL);
// warn when a frame (long weapon, raised bow...) reaches the cell border (it would be clipped)
{ let bad = 0; for (let cy = 0; cy < lay.h / S; cy++) for (let cx = 0; cx < lay.cols; cx++) { let hit = false; for (let i = 0; i < S; i++) for (const [x, y] of [[i, 0], [0, i], [S - 1, i]]) if (out.data[(((cy * S + y) * lay.w) + cx * S + x) * 4 + 3]) hit = true; if (hit) { bad++; console.warn('  cell touches border:', cls, 'atlas row', cy, 'col', cx); } } if (bad) console.warn(bad, 'clipped cells -> enlarge spec.cell or lower charHeight'); }
const pack = CS.encodePack(out.data, lay.w, lay.h);

// ---- hi-res atlas for UI: big create-screen preview (3x body, one cell per facing, idle) and 48px HUD/window/card portrait (2x body, head + chest)
const hl = CS.hiLayout(spec), hout = createCanvas(hl.w, hl.h).getContext('2d').createImageData(hl.w, hl.h), hblocks = [];
for (const g of spec.genders) {
  const put = (cell, kmul, pvx, pvy) => { reduceCell(hout.data, hl.w, cell.x, cell.y, cell.size, g, 'walk', cell.row ?? 0, 1, SET[g].k * kmul, pvx, pvy); hblocks.push({ dx: cell.x, dy: cell.y, size: cell.size }); };
  spec.dirs.forEach((dir, di) => { const cell = hl.preview(g, dir); put({ ...cell, row: spec.src.walk.rowDirs.indexOf(dir) }, hl.previewMul, cell.size / 2, cell.size - 4); });
  const pc = hl.portrait(g); put({ ...pc, row: 0 }, hl.portraitMul, pc.size / 2, 4 + Math.round(spec.charHeight * hl.portraitMul));
}
polish(hout.data, hl.w, hblocks); reducePalette(hout.data, PAL + 16);
pack.hi = CS.encodePack(hout.data, hl.w, hl.h);
const file = process.env.OUTFILE || path.join(root, 'src/art/custom-data', cls + '.js');
fs.writeFileSync(file, `// GENERATED by tools/import-sheets.mjs from the artist's hand-made ${cls} sheets. Do not edit.\nexport default ${JSON.stringify(pack)};\n`);
console.log('wrote', file, (fs.statSync(file).size / 1024).toFixed(1) + ' KB');
}

// ======================= hi-res atlas (smooth art, not pixel art) =======================
// The artist's cells (288/576 px) are resampled with a premultiplied-alpha Lanczos-3 filter straight to HS = HI_SCALE x the game cell (feet on the
// same pivot, same ONE scale per class/gender so body height / proportions are identical to the pixel pack). Full colour, soft alpha edges, no
// quantising / sharpening / outline. The result is stored as lossless WebP (data URI) and drawn with smoothing at 1/HS world scale.
const HS = +(process.env.HI_SCALE ?? 3), HQ = process.env.HI_FMT || '85'; // WebP quality of the shipped atlases ('lossless' = exact, ~2.7x larger)
const lanczos = (x) => { x = Math.abs(x); if (x < 1e-6) return 1; if (x >= 3) return 0; const px = Math.PI * x; return 3 * Math.sin(px) * Math.sin(px / 3) / (px * px); };
/** weights of a 1-D resample: for dest index o -> {i0, w[]} (src pixels i0.. ) ; X(o) = src coord of dest centre; step = src px per dest px */
function taps(n, X0, step, srcN) {
  const out = [], rad = 3 * Math.max(1, step), inv = 1 / Math.max(1, step);
  for (let o = 0; o < n; o++) {
    const X = X0 + (o + 0.5) * step, i0 = Math.max(0, Math.ceil(X - rad - 0.5)), i1 = Math.min(srcN - 1, Math.floor(X + rad - 0.5)), w = []; let sum = 0;
    for (let i = i0; i <= i1; i++) { const v = lanczos((i + 0.5 - X) * inv); w.push(v); sum += v; }
    if (i1 < i0) { out.push({ i0: 0, w: [] }); continue; }
    // normalise over the full (unclipped) kernel so the border reads as transparent, not as an extended edge
    let full = 0; for (let i = Math.ceil(X - rad - 0.5); i <= Math.floor(X + rad - 0.5); i++) full += lanczos((i + 0.5 - X) * inv);
    out.push({ i0, w: w.map((v) => v / full) });
  }
  return out;
}
function resampleCell(buf, W, dx, dy, size, g, sh, r, c, kkA, pvxA, pvyA) {
  const { ax, ay } = SET[g], im = images[g + sh], sp = spec.src[sh], cs = im.w / sp.cols, u = cs / REF, step = u / kkA;
  const X0 = u * ax - pvxA * step, Y0 = u * ay - pvyA * step; // src coord of dest pixel edge 0
  const tx = taps(size, X0, step, cs), ty = taps(size, Y0, step, cs);
  let ymin = cs, ymax = -1; for (const t of ty) if (t.w.length) { ymin = Math.min(ymin, t.i0); ymax = Math.max(ymax, t.i0 + t.w.length - 1); }
  if (ymax < ymin) return;
  const rows = ymax - ymin + 1, H = new Float32Array(rows * size * 4);
  for (let y = 0; y < rows; y++) {
    const base = ((r * cs) + ymin + y) * im.w + c * cs;
    for (let ox = 0; ox < size; ox++) {
      const t = tx[ox]; let R = 0, G = 0, B = 0, A = 0;
      for (let k = 0; k < t.w.length; k++) { const i = (base + t.i0 + k) * 4, a = im.d[i + 3] / 255 * t.w[k]; R += im.d[i] * a; G += im.d[i + 1] * a; B += im.d[i + 2] * a; A += a; }
      const o = (y * size + ox) * 4; H[o] = R; H[o + 1] = G; H[o + 2] = B; H[o + 3] = A;
    }
  }
  for (let oy = 0; oy < size; oy++) {
    const t = ty[oy]; if (!t.w.length) continue;
    for (let ox = 0; ox < size; ox++) {
      let R = 0, G = 0, B = 0, A = 0;
      for (let k = 0; k < t.w.length; k++) { const o = ((t.i0 + k - ymin) * size + ox) * 4, w = t.w[k]; R += H[o] * w; G += H[o + 1] * w; B += H[o + 2] * w; A += H[o + 3] * w; }
      if (A < 0.012) continue; A = Math.min(1, A);
      const o = ((dy + oy) * W + dx + ox) * 4, inv = 1 / A; buf[o] = Math.max(0, Math.min(255, R * inv)); buf[o + 1] = Math.max(0, Math.min(255, G * inv)); buf[o + 2] = Math.max(0, Math.min(255, B * inv)); buf[o + 3] = Math.round(A * 255);
    }
  }
}
{
  const hw = lay.w * HS, hh = lay.h * HS, HC = S * HS, hbuf = new Uint8ClampedArray(hw * hh * 4);
  for (const g of spec.genders) for (const sh of Object.keys(spec.src)) {
    const sp = spec.src[sh];
    sp.rowDirs.forEach((dir, r) => { for (let c = 0; c < sp.cols; c++) { const dst = lay.cell(g, sh, dir, c); resampleCell(hbuf, hw, dst.x * HS, dst.y * HS, HC, g, sh, r, c, SET[g].k * HS, spec.pivot.x * HS, spec.pivot.y * HS); } });
  }
  const cv = createCanvas(hw, hh), cx = cv.getContext('2d'), id = cx.createImageData(hw, hh); id.data.set(hbuf); cx.putImageData(id, 0, 0);
  const tmp = path.join(process.env.TMPDIR || '/tmp', `hi-${cls}-${process.pid}`); fs.writeFileSync(tmp + '.png', cv.toBuffer('image/png'));
  const { execFileSync } = await import('node:child_process');
  // PIL (libwebp): lossless, or lossy RGB with a lossless alpha channel at quality HI_FMT
  const py = `from PIL import Image\nim = Image.open(${JSON.stringify(tmp + '.png')})\nim.save(${JSON.stringify(tmp + '.webp')}, 'WEBP', ${HQ === 'lossless' ? 'lossless=True, quality=100, method=6, exact=False' : 'quality=' + (+HQ || 92) + ', alpha_quality=100, method=6, exact=False'})`;
  execFileSync('python3', ['-I', '-c', py]);
  const webp = fs.readFileSync(tmp + '.webp'); fs.rmSync(tmp + '.png'); fs.rmSync(tmp + '.webp');
  const hiDir = process.env.HI_OUTDIR || path.join(root, 'src/art/custom-data/hi'); fs.mkdirSync(hiDir, { recursive: true });
  const hfile = path.join(hiDir, cls + '.js');
  fs.writeFileSync(hfile, `// GENERATED by tools/import-sheets.mjs (hi-res atlas of the artist's ${cls} sheets, ${HS}x the game cell, ${HQ} WebP). Do not edit.\nexport default ${JSON.stringify({ scale: HS, w: hw, h: hh, uri: 'data:image/webp;base64,' + webp.toString('base64') })};\n`);
  console.log('hi-res', hfile, `${hw}x${hh}`, (fs.statSync(hfile).size / 1024).toFixed(0) + ' KB');
}
