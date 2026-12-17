// Export all generated sprite sheets as PNG + meta JSON (needs @napi-rs/canvas; skipped otherwise).
// usage: node tools/export-sprites.mjs [outDir=dist/sprites]
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

let Canvas;
try { ({ Canvas } = await import('@napi-rs/canvas')); } catch {
  console.log('export-sprites: @napi-rs/canvas not installed -> skipped (npm i --no-save @napi-rs/canvas)');
  process.exit(0);
}
globalThis.OffscreenCanvas = Canvas;
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const out = path.resolve(process.argv[2] || path.join(root, 'dist/sprites'));
fs.mkdirSync(out, { recursive: true });
const spr = await import(pathToFileURL(path.join(root, 'src/art/sprites.js')).href);

const save = (name, sheet) => {
  fs.writeFileSync(path.join(out, name + '.png'), sheet.canvas.toBuffer('image/png'));
  fs.writeFileSync(path.join(out, name + '.json'), JSON.stringify(sheet.meta));
  if (sheet.enrageCanvas) fs.writeFileSync(path.join(out, name + '-enrage.png'), sheet.enrageCanvas.toBuffer('image/png'));
  console.log('wrote', name);
};

for (const cls of spr.CLASS_LIST) save('char-' + cls, spr.makeCharacterSheet(cls, { seed: 1 }));
let monsters = [], bosses = [];
try { const d = await import(pathToFileURL(path.join(root, 'src/data/monsters.js')).href); monsters = d.MONSTERS || []; bosses = d.BOSSES || []; } catch { /* data missing */ }
if (!monsters.length) monsters = spr.MONSTER_BODIES.map((b, i) => ({ id: 'fixture-' + b, size: 24, look: { body: b, seed: i + 1 } }));
if (!bosses.length) bosses = ['dragon', 'golem', 'demon'].map((b, i) => ({ id: 'fixture-boss-' + b, size: 60, look: { body: b, seed: i + 1 } }));
for (const m of monsters) save('mon-' + m.id, spr.makeMonsterSheet(m));
for (const b of bosses) save('boss-' + b.id, spr.makeBossSheet(b));
for (const id of ['blacksmith', 'potion', 'guild', 'healer', 'quest', 'stash']) save('npc-' + id, spr.makeNpcSheet({ id }));
