// Debug gallery for sprites: renderSpriteGallery(root) fills a DOM element with animated previews of all sheets.
import { makeCharacterSheet, makeMonsterSheet, makeBossSheet, makeNpcSheet, frameRect, CLASS_LIST, MONSTER_BODIES } from './sprites.js';

export function renderSpriteGallery(root, opts = {}) {
  const scale = opts.scale || 3;
  const items = []; // {sheet, dir, anim}
  const section = (title) => { const h = document.createElement('h3'); h.textContent = title; h.style.cssText = 'color:#e8c050;margin:12px 0 4px;font:14px monospace'; root.appendChild(h); const g = document.createElement('div'); g.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px'; root.appendChild(g); return g; };
  const add = (grid, label, sheet, dir, anim) => {
    const w = document.createElement('div'); w.style.cssText = 'background:#2a2536;padding:4px;text-align:center;color:#ccc;font:10px monospace';
    const c = document.createElement('canvas'); c.width = sheet.meta.fw * scale; c.height = sheet.meta.fh * scale; c.style.imageRendering = 'pixelated';
    w.appendChild(c); const l = document.createElement('div'); l.textContent = label; w.appendChild(l); grid.appendChild(w);
    items.push({ sheet, dir, anim, ctx: c.getContext('2d') });
  };
  const gc = section('Characters (idle/walk/attack/cast, down/up/side)');
  for (const cls of CLASS_LIST) { const sh = makeCharacterSheet(cls, { seed: 1, sin: 'wrath' }); for (const a of ['idle', 'walk', 'attack', 'cast']) for (const d of ['down', 'up', 'side']) add(gc, `${cls} ${a} ${d}`, sh, d, a); }
  const gm = section('Monsters (one per body)');
  MONSTER_BODIES.forEach((b, i) => { const sh = makeMonsterSheet({ id: b, size: 24, look: { body: b, seed: i + 1 } }); for (const a of ['idle', 'walk', 'attack']) add(gm, `${b} ${a}`, sh, 'down', a); });
  const gb = section('Bosses');
  ['dragon', 'golem', 'demon'].forEach((b, i) => { const sh = makeBossSheet({ id: b, size: 64, look: { body: b, seed: i + 1 } }); for (const a of ['idle', 'attack', 'slam', 'cast']) add(gb, `${b} ${a}`, sh, 'down', a); });
  const gn = section('NPCs');
  for (const id of ['blacksmith', 'potion', 'guild', 'healer']) add(gn, id, makeNpcSheet({ id }), 'down', 'idle');
  let t0 = 0, raf = 0;
  const tick = (t) => {
    const k = Math.floor(t / 100);
    if (k !== t0) {
      t0 = k;
      for (const it of items) {
        const a = it.sheet.meta.anims[it.anim]; const r = frameRect(it.sheet.meta, it.dir, it.anim, k % a.frames);
        it.ctx.clearRect(0, 0, it.ctx.canvas.width, it.ctx.canvas.height); it.ctx.imageSmoothingEnabled = false;
        it.ctx.drawImage(it.sheet.canvas, r.sx, r.sy, r.sw, r.sh, 0, 0, r.sw * scale, r.sh * scale);
      }
    }
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(raf);
}
