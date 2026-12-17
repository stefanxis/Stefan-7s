// Zoomed strip of monsters: 8 directions x idle frame 0. usage: N=8 node tools/sprites8-zoom-mon.mjs [tag] [startIndex] [anim]
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
const { Canvas } = await import('@napi-rs/canvas'); globalThis.OffscreenCanvas = Canvas;
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const spr = await import(pathToFileURL(path.join(root, 'src/art/sprites.js')).href);
const { MONSTERS } = await import(pathToFileURL(path.join(root, 'src/data/monsters.js')).href);
const tag = process.argv[2] || 'm', st = +(process.argv[3] || 0), anim = process.argv[4] || 'idle', N = +(process.env.N || 8), S = 3;
// one monster per distinct body
const seen = new Set(), list = []; for (const m of MONSTERS) { const b = m.look?.body; if (b && !seen.has(b)) { seen.add(b); list.push(m); } }
const pick = list.slice(st, st + N); const fw = 40;
const c = new Canvas(8 * fw * S, pick.length * fw * S), x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.fillStyle = '#2a2536'; x.fillRect(0, 0, c.width, c.height);
pick.forEach((m, ci) => { const sh = spr.makeMonsterSheet(m); const M = sh.meta; sh.meta.dirs.forEach((d, i) => { const r = spr.frameRect(M, d, anim, 0); x.drawImage(sh.canvas, r.sx, r.sy, r.sw, r.sh, i * fw * S, ci * fw * S + (fw - M.fh) * S, r.sw * S, r.sh * S); }); x.fillStyle = '#fff'; x.font = '11px sans-serif'; x.fillText(m.look.body, 2, ci * fw * S + 10); });
const f = path.join(root, `reports/sprites8-mon-${tag}.png`); fs.writeFileSync(f, c.toBuffer('image/png')); console.log(f, list.length, 'bodies');
