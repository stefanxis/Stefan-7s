// Top-down overview of the whole town map (node + @napi-rs/canvas, no browser). Usage: node tools/town-overview.mjs [out.png] [scale] [mapId] [--labels] [--grid]
import * as napi from '@napi-rs/canvas';
import fs from 'node:fs';
globalThis.OffscreenCanvas = class { constructor(w, h) { return napi.createCanvas(w, h); } };
const args = process.argv.slice(2).filter(a => !a.startsWith('--')), flags = process.argv.slice(2).filter(a => a.startsWith('--'));
const out = args[0] || 'reports/town-overview.png', S = +(args[1] || 1), mapId = args[2] || 'town';
const { makeTileset, makeProp } = await import('../src/art/env.js');
const { MAP_BY_ID } = await import('../src/data/maps.js');
const { NPCS } = await import('../src/data/quests.js');
const { buildMap, TS, C } = await import('../src/game/worldgen.js');
const def = MAP_BY_ID[mapId]; const m = buildMap(def, { hasProp: k => { try { return !!makeProp(k, 1); } catch { return false; } } });
const ts = makeTileset(def.biome, def.seed || 1), idx = ts.index;
const cv = napi.createCanvas(m.w * TS, m.h * TS), c = cv.getContext('2d'); c.imageSmoothingEnabled = false;
const pick = (a, v) => a[v % a.length];
const draw = (n, x, y) => c.drawImage(ts.canvas, (n % ts.cols) * 16, ((n / ts.cols) | 0) * 16, 16, 16, x * 16, y * 16, 16, 16);
for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) { const i = x + y * m.w, k = m.cls[i], v = m.vr[i]; draw(pick(idx.floor, v), x, y);
  if (k === C.WALL) draw(y + 1 < m.h && m.cls[i + m.w] === C.WALL ? pick(idx.wallTop, v) : pick(idx.wall, v), x, y); else if (k === C.PATH) draw(pick(idx.path, v), x, y); else if (k === C.DOOR) draw(pick(idx.door, v), x, y); else if (k === C.ACCENT) draw(pick(idx.accent, v), x, y); else if (v === 3 || v === 6) draw(pick(idx.floorAlt, v), x, y); }
const cache = {}; const sp = p => { const k = p.kind + (p.seed % 4); return cache[k] || (cache[k] = makeProp(p.kind, p.seed % 4 + 1)); };
const ents = [...m.props.map(p => ({ y: p.y, p })), ...m.npcs.map((n, i) => ({ y: n.y * 16 + 8, n, i }))].sort((a, b) => a.y - b.y);
for (const e of ents) {
  if (e.p) { const s = sp(e.p), fw = s.fw; c.drawImage(s.canvas, 0, 0, fw, s.fh, Math.round(e.p.x - s.ax), Math.round(e.p.y - s.ay), fw, s.fh); }
  else { const x = e.n.x * 16 + 8, y = e.n.y * 16 + 8; c.fillStyle = '#ff2a8a'; c.fillRect(x - 4, y - 14, 8, 14); c.fillStyle = '#fff'; c.fillRect(x - 3, y - 13, 6, 4); }
}
if (flags.includes('--labels')) { c.font = '9px sans-serif'; c.textAlign = 'center'; for (const [i, n] of m.npcs.entries()) { const nm = NPCS[i]?.id || ''; const x = n.x * 16 + 8, y = n.y * 16 - 8; c.fillStyle = 'rgba(0,0,0,.75)'; c.fillRect(x - c.measureText(nm).width / 2 - 2, y - 17, c.measureText(nm).width + 4, 11); c.fillStyle = '#ffe'; c.fillText(nm, x, y - 8); } }
if (flags.includes('--grid')) { c.strokeStyle = 'rgba(255,255,255,.25)'; for (let x = 0; x < m.w; x += 10) { c.beginPath(); c.moveTo(x * 16 + .5, 0); c.lineTo(x * 16 + .5, m.h * 16); c.stroke(); } for (let y = 0; y < m.h; y += 10) { c.beginPath(); c.moveTo(0, y * 16 + .5); c.lineTo(m.w * 16, y * 16 + .5); c.stroke(); } }
const crop = (flags.find(f => f.startsWith('--crop=')) || '').slice(7).split(',').map(Number); // --crop=tx,ty,tw,th (tiles)
let o, oc;
if (crop.length === 4) { o = napi.createCanvas(crop[2] * TS * S, crop[3] * TS * S); oc = o.getContext('2d'); oc.imageSmoothingEnabled = false; oc.drawImage(cv, crop[0] * TS, crop[1] * TS, crop[2] * TS, crop[3] * TS, 0, 0, o.width, o.height); }
else { o = napi.createCanvas(m.w * TS * S, m.h * TS * S); oc = o.getContext('2d'); oc.imageSmoothingEnabled = S < 1; oc.drawImage(cv, 0, 0, o.width, o.height); }
fs.writeFileSync(out, o.toBuffer('image/png')); console.log(out, o.width, o.height, 'props', m.props.length, 'buildings', m.buildings.length);
