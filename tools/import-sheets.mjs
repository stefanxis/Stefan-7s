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
const q = (v) => { const r = Math.round(v / 8) * 8; return Math.max(0, Math.min(255, r)); };
// averaging over ~15 source px darkens/greys the art; restore punch with a mild saturation + contrast lift before quantising
const lift = (R, G, B) => { const m = (R + G + B) / 3, S = 1.32, C = 1.12; const f = (v) => (m + (v - m) * S - 118) * C + 118 + 6; return [f(R), f(G), f(B)]; };
for (const g of spec.genders) for (const sh of Object.keys(spec.src)) {
  const { ax: ANCHOR_X, ay: ANCHOR_Y, k } = SET[g];
  const im = images[g + sh], sp = spec.src[sh], cs = im.w / sp.cols, u = cs / REF; // source px per REF unit
  sp.rowDirs.forEach((dir, r) => { for (let c = 0; c < sp.cols; c++) {
    const dst = lay.cell(g, sh, dir, c), N = 6;
    for (let oy = 0; oy < S; oy++) for (let ox = 0; ox < S; ox++) {
      let a = 0, R = 0, G = 0, B = 0;
      for (let sy = 0; sy < N; sy++) for (let sx = 0; sx < N; sx++) {
        const rx = ANCHOR_X + (ox + (sx + .5) / N - spec.pivot.x) / k, ry = ANCHOR_Y + (oy + (sy + .5) / N - spec.pivot.y) / k;
        const px = Math.floor(rx * u), py = Math.floor(ry * u); if (px < 0 || py < 0 || px >= cs || py >= cs) continue;
        const i = (((r * cs) + py) * im.w + c * cs + px) * 4, al = im.d[i + 3] / 255; a += al; R += im.d[i] * al; G += im.d[i + 1] * al; B += im.d[i + 2] * al;
      }
      if (a / (N * N) < 0.45 || !a) continue; const o = ((dst.y + oy) * lay.w + dst.x + ox) * 4;
      const L = lift(R / a, G / a, B / a); out.data[o] = q(L[0]); out.data[o + 1] = q(L[1]); out.data[o + 2] = q(L[2]); out.data[o + 3] = 255;
    }
  } });
}
// warn when a frame (long weapon, raised bow...) reaches the cell border (it would be clipped)
{ let bad = 0; for (let cy = 0; cy < lay.h / S; cy++) for (let cx = 0; cx < lay.cols; cx++) { let hit = false; for (let i = 0; i < S; i++) for (const [x, y] of [[i, 0], [0, i], [S - 1, i]]) if (out.data[(((cy * S + y) * lay.w) + cx * S + x) * 4 + 3]) hit = true; if (hit) { bad++; console.warn('  cell touches border:', cls, 'atlas row', cy, 'col', cx); } } if (bad) console.warn(bad, 'clipped cells -> enlarge spec.cell or lower charHeight'); }
const pack = CS.encodePack(out.data, lay.w, lay.h);
const file = path.join(root, 'src/art/custom-data', cls + '.js');
fs.writeFileSync(file, `// GENERATED by tools/import-sheets.mjs from the artist's hand-made ${cls} sheets. Do not edit.\nexport default ${JSON.stringify(pack)};\n`);
console.log('wrote', file, (fs.statSync(file).size / 1024).toFixed(1) + ' KB');
