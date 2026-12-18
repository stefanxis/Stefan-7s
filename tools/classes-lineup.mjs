// Lineup of all 12 class/gender idle sprites (+ attack/cast mid frames) with a height guide line -> reports/classes-lineup.png
// usage: node tools/classes-lineup.mjs [outDir=reports]
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const { Canvas } = await import('@napi-rs/canvas');
globalThis.OffscreenCanvas = Canvas;
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const out = path.resolve(process.argv[2] || path.join(root, 'reports'));
const spr = await import(pathToFileURL(path.join(root, 'src/art/sprites.js')).href);
const CS = await import(pathToFileURL(path.join(root, 'src/art/custom-sheets.js')).href);
const S = 3, rows = [['idle', 0, 'down'], ['attack', 1, 'right'], ['cast', 1, 'left']], CELL = CS.CUSTOM_SPECS.archer.cell, cw = CELL * S, n = spr.CLASS_LIST.length * 2;
const c = new Canvas(n * cw, rows.length * CELL * S + 30), x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.fillStyle = '#4a6a50'; x.fillRect(0, 0, c.width, c.height); x.font = '12px sans-serif';
let i = 0;
for (const cls of spr.CLASS_LIST) for (const g of ['male', 'female']) {
  const sh = spr.makeCharacterSheet(cls, { gender: g });
  rows.forEach(([a, f, d], ri) => { const r = spr.frameRect(sh.meta, d, a, f); x.drawImage(sh.canvas, r.sx, r.sy, r.sw, r.sh, i * cw, ri * CELL * S, cw, CELL * S); });
  x.fillStyle = '#fff'; x.fillText(cls + ' ' + g, i * cw + 4, rows.length * CELL * S + 18); i++;
}
const H = CS.CUSTOM_SPECS.archer.charHeight, pv = CS.CUSTOM_SPECS.archer.pivot.y;
x.strokeStyle = '#ffee00'; x.lineWidth = 1; for (let ri = 0; ri < rows.length; ri++) for (const hh of [0, H]) { const y = ri * CELL * S + (pv + 1 - hh) * S; x.beginPath(); x.moveTo(0, y + .5); x.lineTo(c.width, y + .5); x.stroke(); }
fs.mkdirSync(out, { recursive: true }); const f = path.join(out, 'classes-lineup.png'); fs.writeFileSync(f, c.toBuffer('image/png')); console.log('wrote', f, 'target height', H);
