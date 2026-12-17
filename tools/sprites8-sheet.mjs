// Export labelled contact sheets (8 directions x idle/walk/attack/death) for one class, one monster and one boss.
// usage: node tools/sprites8-sheet.mjs [tag=r1] [outDir=reports]
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const { Canvas } = await import('@napi-rs/canvas');
globalThis.OffscreenCanvas = Canvas;
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const tag = process.argv[2] || 'r1', out = path.resolve(process.argv[3] || path.join(root, 'reports'));
const spr = await import(pathToFileURL(path.join(root, 'src/art/sprites.js')).href);
const mons = await import(pathToFileURL(path.join(root, 'src/data/monsters.js')).href).catch(() => ({}));
const ALL_ANIMS = ['idle', 'walk', 'attack', 'death'];
function contact(name, sheet, scale) {
  const m = sheet.meta, ANIMS = ALL_ANIMS.filter((a) => m.anims[a]),  pad = 4, lab = 56, head = 18;
  const cw = (m.fw * 2 + pad) * scale, ch = m.fh * scale + pad;
  const W = lab + m.dirs.length * cw, H = head + ANIMS.length * ch + 16;
  const c = new Canvas(W, H), x = c.getContext('2d'); x.imageSmoothingEnabled = false;
  x.fillStyle = '#1c1826'; x.fillRect(0, 0, W, H); x.font = '12px sans-serif'; x.textBaseline = 'middle';
  x.fillStyle = '#e8c050'; x.fillText(name, 4, 8);
  m.dirs.forEach((d, i) => { x.fillStyle = '#9cf'; x.textAlign = 'center'; x.fillText(d, lab + i * cw + cw / 2, head - 4); });
  x.textAlign = 'left';
  ANIMS.forEach((an, ai) => {
    x.fillStyle = '#ccc'; x.fillText(an, 4, head + ai * ch + ch / 2);
    m.dirs.forEach((d, di) => {
      const n = m.anims[an].frames, fr = [0, Math.floor(n / 2) + (an === 'death' ? n - 1 - Math.floor(n / 2) : 0)];
      fr.forEach((f, k) => {
        const r = spr.frameRect(m, d, an, f);
        x.fillStyle = '#2a2536'; x.fillRect(lab + di * cw + k * m.fw * scale, head + ai * ch, m.fw * scale, m.fh * scale);
        x.drawImage(sheet.canvas, r.sx, r.sy, r.sw, r.sh, lab + di * cw + k * m.fw * scale, head + ai * ch, m.fw * scale, m.fh * scale);
      });
    });
  });
  x.fillStyle = '#888'; x.fillText(`dirs=${m.dirs.length} cell=${m.fw}x${m.fh} sheet=${sheet.canvas.width}x${sheet.canvas.height}`, 4, H - 8);
  fs.mkdirSync(out, { recursive: true });
  const f = path.join(out, `sprites8-${name}-${tag}.png`); fs.writeFileSync(f, c.toBuffer('image/png')); console.log('wrote', f);
}
const cls = process.env.CLS || 'swordsman';
contact('class-' + cls, spr.makeCharacterSheet(cls, { seed: 1, sin: 'wrath' }), 3);
const mdef = (mons.MONSTERS || []).find((m) => m.id === process.env.MON) || (mons.MONSTERS || [])[0] || { id: 'fx', size: 24, look: { body: 'goblin', seed: 1 } };
contact('monster-' + mdef.id, spr.makeMonsterSheet(mdef), 3);
const bdef = (mons.BOSSES || []).find((m) => m.id === process.env.BOSS) || (mons.BOSSES || [])[0] || { id: 'fx', size: 60, look: { body: 'dragon', seed: 1 } };
contact('boss-' + bdef.id, spr.makeBossSheet(bdef), 1.5);
