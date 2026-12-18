// Boss contact sheet: usage node tools/boss-sheet.mjs out.png scale id1,id2 [anim:frame,...]  -> rows = bosses, columns = 8 dirs per anim cell
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
const { Canvas } = await import('@napi-rs/canvas'); globalThis.OffscreenCanvas = Canvas;
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const spr = await import(pathToFileURL(path.join(root, 'src/art/sprites.js')).href);
const { BOSSES } = await import(pathToFileURL(path.join(root, 'src/data/monsters.js')).href);
const [out, sc, ids, cl] = process.argv.slice(2); const S = +sc || 3;
const cells = (cl || 'idle:0').split(',').map((s) => s.split(':'));
const dirs = (process.env.DIRS || 'down,down_right,right,up_right,up').split(',');
const list = ids.split(',').map((i) => BOSSES.find((b) => b.id === i));
const sheets = list.map((d) => spr.makeBossSheet(d)); const FW = Math.max(...sheets.map((s) => s.meta.fw));
const c = new Canvas(dirs.length * cells.length * FW * S, list.length * FW * S), x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.fillStyle = '#3a3548'; x.fillRect(0, 0, c.width, c.height);
sheets.forEach((sh, bi) => dirs.forEach((d, di) => cells.forEach(([a, f], ci) => { const r = spr.frameRect(sh.meta, d, a, +f); x.drawImage(sh.canvas, r.sx, r.sy, r.sw, r.sh, (di * cells.length + ci) * FW * S + (FW - r.sw) / 2 * S, bi * FW * S + (FW - r.sh) / 2 * S, r.sw * S, r.sh * S); })));
fs.writeFileSync(out, c.toBuffer('image/png')); console.log(out, list.map((d, i) => d.id + ':' + sheets[i].meta.fw + '/' + d.size));
