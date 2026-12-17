// Contact sheet of the hand-made archer sheets: every anim frame in the 4 native facings (+ a diagonal resolved to a native row).
// usage: node tools/archer-sheet.mjs [outDir=reports]
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const { Canvas } = await import('@napi-rs/canvas');
globalThis.OffscreenCanvas = Canvas;
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const out = path.resolve(process.argv[2] || path.join(root, 'reports'));
const spr = await import(pathToFileURL(path.join(root, 'src/art/sprites.js')).href);
const S = 3, dirs = ['down', 'left', 'right', 'up', 'down_right', 'up_left'];
for (const g of ['male', 'female']) {
  const sh = spr.makeCharacterSheet('archer', { gender: g }), m = sh.meta;
  const rows = []; for (const a of m.animList) for (let f = 0; f < m.anims[a].frames; f++) rows.push([a, f]);
  const cw = m.fw * S, W = 70 + dirs.length * cw, H = 20 + rows.length * m.fh * S;
  const c = new Canvas(W, H), x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.fillStyle = '#2a3a2e'; x.fillRect(0, 0, W, H); x.font = '12px sans-serif'; x.fillStyle = '#fff';
  dirs.forEach((d, i) => x.fillText(d, 70 + i * cw + 6, 14));
  rows.forEach(([a, f], ri) => { x.fillStyle = '#fff'; x.fillText(a + ' ' + f, 4, 20 + ri * m.fh * S + 20);
    dirs.forEach((d, di) => { const r = spr.frameRect(m, d, a, f); x.drawImage(sh.canvas, r.sx, r.sy, r.sw, r.sh, 70 + di * cw, 20 + ri * m.fh * S, cw, m.fh * S);
      x.fillStyle = 'rgba(255,255,0,.5)'; x.fillRect(70 + di * cw, 20 + ri * m.fh * S + m.pivot.y * S, cw, 1); }); });
  fs.mkdirSync(out, { recursive: true }); const f = path.join(out, `archer-sheet-${g}.png`); fs.writeFileSync(f, c.toBuffer('image/png')); console.log('wrote', f);
}
