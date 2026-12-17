// Zoomed strip of one class: 8 directions x one anim frame. usage: CLS=mage node tools/sprites8-zoom.mjs [tag] [anim=idle] [frame=0]
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
const { Canvas } = await import('@napi-rs/canvas'); globalThis.OffscreenCanvas = Canvas;
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const spr = await import(pathToFileURL(path.join(root, 'src/art/sprites.js')).href);
const tag = process.argv[2] || 'z', anim = process.argv[3] || 'idle', fr = +(process.argv[4] || 0);
const classes = (process.env.CLS || spr.CLASS_LIST.join(',')).split(','), S = 6;
const c = new Canvas(8 * 32 * S, classes.length * 32 * S), x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.fillStyle = '#2a2536'; x.fillRect(0, 0, c.width, c.height);
classes.forEach((cls, ci) => { const sh = spr.makeCharacterSheet(cls, { seed: 1, sin: 'wrath' }); sh.meta.dirs.forEach((d, i) => { const r = spr.frameRect(sh.meta, d, anim, fr); x.drawImage(sh.canvas, r.sx, r.sy, r.sw, r.sh, i * 32 * S, ci * 32 * S, 32 * S, 32 * S); }); });
const f = path.join(root, `reports/sprites8-zoom-${tag}.png`); fs.writeFileSync(f, c.toBuffer('image/png')); console.log(f);
