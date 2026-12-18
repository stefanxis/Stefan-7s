// Contact sheet of every town building / street prop (node + @napi-rs/canvas). Usage: node tools/buildings-sheet.mjs [out.png] [scale]
import * as napi from '@napi-rs/canvas';
globalThis.OffscreenCanvas = class { constructor(w, h) { return napi.createCanvas(w, h); } };
const { makeProp } = await import('../src/art/env.js');
const { BUILDING_KINDS } = await import('../src/art/buildings.js');
const out = process.argv[2] || 'reports/town-buildings.png', S = +(process.argv[3] || 3);
const props = BUILDING_KINDS.map(k => makeProp(k, 3));
let x = 8, y = 8, rowH = 0; const W = 1600; const items = [];
for (const p of props) { const w = p.fw * S, h = p.fh * S; if (x + w + 8 > W) { x = 8; y += rowH + 8; rowH = 0; } items.push([p, x, y]); x += w + 8; rowH = Math.max(rowH, h); }
const cv = napi.createCanvas(W, y + rowH + 16), c = cv.getContext('2d'); c.imageSmoothingEnabled = false; c.fillStyle = '#4a8a3a'; c.fillRect(0, 0, cv.width, cv.height);
for (const [p, px, py] of items) { c.drawImage(p.canvas, 0, 0, p.fw, p.fh, px, py, p.fw * S, p.fh * S); c.fillStyle = '#fff'; c.font = '10px sans-serif'; c.fillText(p.kind, px, py + p.fh * S + 9); }
(await import('node:fs')).writeFileSync(out, cv.toBuffer('image/png')); console.log(out, cv.width, cv.height);
