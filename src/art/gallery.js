// ENV agent: debug gallery of every generated asset. renderGallery(root, opts) -> {dispose()}
import { mkCanvas } from '../core/canvas.js';
import { makeTileset, makeProp, drawTile, PROP_KINDS, BIOMES } from './env.js';
import { makeTexture, TEXTURE_KINDS } from './textures.js';
import { makeIcon, ITEM_ICONS, SKILL_STYLES, STATUS_ICONS, UI_ICONS, SIN_ICONS, ELEMENT_ICONS, CLASS_ICONS } from './icons.js';
import { buildUIKit, makeBackground, makeLogo, makeCursor, BG_KINDS } from './uikit.js';
import { RARITY_NAMES, ELEMENTS } from './env-color.js';

const el = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) { if (k === 'style') e.style.cssText = v; else if (k === 'class') e.className = v; else e[k] = v; }
  for (const k of kids) if (k != null) e.append(k.nodeType ? k : document.createTextNode(String(k)));
  return e;
};
const zoomed = (cv, z) => { cv.style.width = cv.width * z + 'px'; cv.style.height = cv.height * z + 'px'; cv.style.imageRendering = 'pixelated'; return cv; };

export function renderGallery(root, opts = {}) {
  const timers = []; let disposed = false;
  const kit = buildUIKit();
  root.innerHTML = '';
  root.classList.add('ds-root', 'ds-cursor');
  root.style.cssText += ';background:#0d0912;color:#eadfc4;padding:16px;min-height:100%';
  const section = (title, note = '') => { const s = el('section', { style: 'margin:0 0 28px' }, el('h2', { class: 'ds-title', style: 'text-align:left;border-bottom:1px solid #5a3a0a;padding-bottom:4px' }, title, note ? el('span', { style: 'font-size:11px;letter-spacing:0;text-transform:none;color:#a89c80;margin-left:12px' }, note) : null)); root.append(s); return s; };
  const grid = (parent, gap = 10) => { const g = el('div', { style: `display:flex;flex-wrap:wrap;gap:${gap}px;align-items:flex-end` }); parent.append(g); return g; };
  const cell = (cv, label, z = 1, bg = '#1b1424') => el('div', { style: `text-align:center;font:10px/1.2 monospace;color:#a89c80;background:${bg};padding:4px;border:1px solid #2a2034` }, zoomed(cv, z), el('div', { style: 'margin-top:3px;max-width:' + Math.max(48, cv.width * z) + 'px;overflow:hidden;text-overflow:ellipsis' }, label));
  const t0 = performance.now();

  // ---- header + logo
  const head = el('div', { style: 'display:flex;gap:24px;align-items:center;margin-bottom:20px' }); root.append(head);
  head.append(zoomed(makeLogo('DIVINE SINS'), 1), zoomed(makeCursor('arrow'), 3), zoomed(makeCursor('attack'), 3));

  // ---- backgrounds
  let s = section('Backgrounds', 'makeBackground(kind,w,h,seed)'); let g = grid(s, 12);
  for (const k of BG_KINDS) g.append(cell(makeBackground(k, 384, 216, 3), k, 1));

  // ---- tilesets
  s = section('Tilesets', '16px tiles · floor ×8 floorAlt ×4 path ×4 wall ×4 wallTop ×4 water ×4(anim) hazard ×4(anim) accent ×8 door ×4 edge ×12 + sample map');
  const maps = [];
  for (const b of BIOMES) {
    const ts = makeTileset(b, 1), wrap = el('div', { style: 'display:flex;gap:14px;margin-bottom:14px;align-items:flex-start;flex-wrap:wrap' });
    const sheet = mkCanvas(ts.cols * 16, ts.rows * 16); sheet.getContext('2d').drawImage(ts.canvas, 0, 0);
    wrap.append(cell(sheet, `${b} sheet (${ts.hazardName})`, 2));
    const idx = ts.index, MW = 16, MH = 8, map = mkCanvas(MW * 16, MH * 16), ctx = map.getContext('2d'); ctx.imageSmoothingEnabled = false;
    const draw = (frame) => {
      for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
        let c = 'floor', k = (x * 7 + y * 3) % 8;
        if (y === 0) { c = 'wallTop'; k = x; } else if (y === 1) { c = 'wall'; k = x; if (x === 3) { c = 'door'; k = 0; } if (x === 8) { c = 'door'; k = 1; } if (x === 12) { c = 'door'; k = 2; } }
        else if (x >= 9 && x <= 12 && y >= 3 && y <= 5) { c = 'water'; k = x + y; } else if (x >= 13 && y >= 3 && y <= 5) { c = 'lava'; k = x + y; }
        else if (y >= 3 && y <= 4 && x >= 2 && x <= 5) { c = 'path'; k = x * 3 + y; } else if (y === 6 && x > 0 && x < 9 && x % 2) { c = 'accent'; k = x >> 1; } else if (y === 6 && x === 12) { c = 'door'; k = 3; }
        drawTile(ctx, ts, idx[c][k % idx[c].length], x * 16, y * 16, c === 'water' || c === 'lava' ? frame : 0);
        if ((c === 'water') && x === 9) drawTile(ctx, ts, idx.edge.w, x * 16, y * 16, frame); if (c === 'water' && y === 3) drawTile(ctx, ts, idx.edge.n, x * 16, y * 16, frame);
        if (c === 'lava' && y === 3) drawTile(ctx, ts, idx.edge.n, x * 16, y * 16, frame);
      }
    };
    draw(0); maps.push({ draw, f: 0 });
    wrap.append(cell(map, `${b} sample map (anim)`, 3)); s.append(wrap);
  }
  if (!opts.static) timers.push(setInterval(() => { if (disposed) return; for (const m of maps) { m.f ^= 1; m.draw(m.f); } }, 500));

  // ---- props
  s = section('Props', `${PROP_KINDS.length} kinds · red dot = anchor, cyan = solid footprint · animated props cycle`); g = grid(s, 8);
  const anims = [];
  for (const k of PROP_KINDS) {
    const p = makeProp(k, 3), view = mkCanvas(p.fw + 8, p.fh + 8), vc = view.getContext('2d'); vc.imageSmoothingEnabled = false;
    const draw = (f) => { vc.clearRect(0, 0, view.width, view.height); vc.fillStyle = '#3f7d3a'; vc.fillRect(0, 0, view.width, view.height); for (let y = 0; y < view.height; y += 8) for (let x = 0; x < view.width; x += 8) if (((x + y) / 8) % 2) { vc.fillStyle = '#438340'; vc.fillRect(x, y, 8, 8); } vc.drawImage(p.canvas, f * p.fw, 0, p.fw, p.fh, 4, 4, p.fw, p.fh); vc.fillStyle = '#f33'; vc.fillRect(4 + p.ax - 1, 4 + p.ay - 1, 2, 2); if (p.solid) { vc.strokeStyle = '#0ff'; vc.lineWidth = 1; vc.strokeRect(4 + p.ax - p.solid.w / 2 + 0.5, 4 + p.ay - p.solid.h + 0.5, p.solid.w - 1, p.solid.h - 1); } };
    draw(0); if (p.frames > 1) anims.push({ draw, n: p.frames, f: 0 });
    g.append(cell(view, k + (p.frames > 1 ? ` ×${p.frames}` : ''), 2));
  }
  if (!opts.static) timers.push(setInterval(() => { if (disposed) return; for (const a of anims) { a.f = (a.f + 1) % a.n; a.draw(a.f); } }, 140));

  // ---- textures
  s = section('Textures', 'makeTexture(kind,size,seed) · shown 2×2 tiled to prove seamlessness'); g = grid(s, 10);
  for (const k of TEXTURE_KINDS) { const t = makeTexture(k, 64, 5), c = mkCanvas(128, 128), x = c.getContext('2d'); for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) x.drawImage(t, a * 64, b * 64); g.append(cell(c, k, 1)); }

  // ---- icons
  s = section('Item icons', 'rows: every item icon.kind at a rotating rarity (hue varies)'); g = grid(s, 6);
  ITEM_ICONS.forEach((k, i) => g.append(cell(makeIcon(k, { seed: i + 1, hue: (i * 47) % 360, rarity: i % 7 }, 32), k, 2)));
  s = section('Rarity frames', 'common … divine · same sword, same potion'); g = grid(s, 6);
  for (let r = 0; r < 7; r++) g.append(cell(makeIcon('sword', { seed: 4, hue: 200, rarity: r }, 32), RARITY_NAMES[r], 3));
  for (let r = 0; r < 7; r++) g.append(cell(makeIcon('potion', { seed: 4, hue: 330, rarity: r }, 32), RARITY_NAMES[r], 3));
  s = section('Icon sizes', '16 / 24 / 32 / 48 / 64'); g = grid(s, 6);
  for (const sz of [16, 24, 32, 48, 64]) g.append(cell(makeIcon('amulet', { seed: 2, hue: 280, rarity: 3 }, sz), String(sz), 64 / sz > 2 ? 2 : 3));
  s = section('Skill icons', 'skill-<style>[-<element>]'); g = grid(s, 6);
  SKILL_STYLES.forEach((k, i) => g.append(cell(makeIcon('skill-' + k, { seed: i, hue: (i * 40) % 360 }, 32), k, 2)));
  ELEMENTS.forEach((e) => g.append(cell(makeIcon('skill-' + e, { seed: 1 }, 32), 'skill-' + e, 2)));
  s = section('Status / UI / Sins / Elements / Classes'); g = grid(s, 6);
  for (const k of [...STATUS_ICONS, ...UI_ICONS, ...SIN_ICONS, ...ELEMENT_ICONS, ...CLASS_ICONS]) g.append(cell(makeIcon(k, { seed: 1 }, 32), k, 2));

  // ---- UI kit
  s = section('UI kit', 'ds-panel ds-btn ds-slot ds-bar ds-tab ds-tooltip ds-scroll ds-title ds-input · toggles below');
  const ctl = el('div', { style: 'margin-bottom:10px;display:flex;gap:14px;align-items:center;font:12px monospace' });
  const mkChk = (label, fn) => { const c = el('input', { type: 'checkbox' }); c.onchange = () => fn(c.checked); return el('label', {}, c, ' ' + label); };
  const demo = el('div', { class: 'ds-root', style: 'display:flex;gap:18px;flex-wrap:wrap;align-items:flex-start;padding:12px;background:#07050a' });
  const sc = el('input', { type: 'range', min: 1, max: 3, step: 0.5, value: 1 }); sc.oninput = () => demo.style.setProperty('--ui-scale', sc.value);
  const ts2 = el('input', { type: 'range', min: 0.8, max: 1.5, step: 0.1, value: 1 }); ts2.oninput = () => demo.style.setProperty('--text-scale', ts2.value);
  ctl.append(mkChk('high-contrast (.hc)', (v) => demo.classList.toggle('hc', v)), mkChk('reduced-motion', (v) => demo.classList.toggle('reduced-motion', v)), el('span', {}, 'ui-scale '), sc, el('span', {}, 'text-scale '), ts2);
  s.append(ctl, demo);
  const panel = el('div', { class: 'ds-panel', style: 'width:260px' }, el('div', { class: 'ds-title' }, 'Inventory'), el('div', { class: 'ds-divider' }), el('p', {}, 'The sins of the fallen echo through the ash. ภาษาไทยแสดงผลได้'),
    el('div', { style: 'display:flex;gap:6px;margin:8px 0;flex-wrap:wrap' }, ...[0, 1, 2, 3, 4, 5, 6].map((r) => { const sl = el('div', { class: `ds-slot ds-r${r}` + (r === 3 ? ' selected' : ''), tabIndex: 0 }); const ic = makeIcon(ITEM_ICONS[(r * 5) % ITEM_ICONS.length], { seed: r, hue: r * 50, rarity: r, frame: false }, 32); sl.append(ic, el('span', { class: 'ds-count' }, r + 1)); return sl; })),
    el('div', { class: 'ds-bar', style: '--pct:72' }, el('div', { class: 'ds-bar-fill' }), el('div', { class: 'ds-bar-text' }, 'HP 720 / 1000')), el('div', { style: 'height:6px' }),
    el('div', { class: 'ds-bar mp', style: '--pct:45' }, el('div', { class: 'ds-bar-fill' }), el('div', { class: 'ds-bar-text' }, 'MP 45 / 100')), el('div', { style: 'height:6px' }),
    el('div', { class: 'ds-bar xp sm', style: '--pct:30' }, el('div', { class: 'ds-bar-fill' })), el('div', { class: 'ds-corner tl' }), el('div', { class: 'ds-corner tr' }), el('div', { class: 'ds-corner bl' }), el('div', { class: 'ds-corner br' }));
  const col2 = el('div', { class: 'ds-panel', style: 'width:300px' }, el('div', { style: 'display:flex;margin-bottom:6px' }, el('span', { class: 'ds-tab active' }, 'Items'), el('span', { class: 'ds-tab' }, 'Skills'), el('span', { class: 'ds-tab' }, 'Quests')),
    el('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px' }, el('button', { class: 'ds-btn' }, 'Confirm'), el('button', { class: 'ds-btn', style: 'border-image-source:url(' + kit.assets.buttonHover + ')' }, 'Hover'), el('button', { class: 'ds-btn', disabled: true }, 'Disabled')),
    el('input', { class: 'ds-input', placeholder: 'Search…', style: 'width:100%;margin-bottom:8px' }),
    el('div', { class: 'ds-scroll', style: 'height:90px;padding:4px' }, ...Array.from({ length: 12 }, (_, i) => el('div', {}, `Scroll row ${i + 1} – Sin shard of ${['Pride', 'Greed', 'Lust', 'Envy', 'Gluttony', 'Wrath', 'Sloth'][i % 7]}`))));
  const tip = el('div', { class: 'ds-tooltip ds-r4', style: 'position:static;width:230px' }, el('div', { class: 'ds-tt-name' }, 'Emberfang Greatsword'), el('div', { class: 'ds-text-dim' }, 'Legendary · Two-handed'), el('div', { class: 'ds-divider' }), el('div', {}, '+148 ATK'), el('div', { style: 'color:#5fd35f' }, '+12% Crit'), el('div', { style: 'color:#ff9a2e' }, 'Wrath: burns foes on hit'));
  demo.append(panel, col2, tip);

  // ---- manifest
  root.append(el('div', { style: 'font:11px monospace;color:#6a5e48;margin-top:12px' }, `generated in ${Math.round(performance.now() - t0)} ms · ${BIOMES.length} biomes · ${PROP_KINDS.length} props · ${TEXTURE_KINDS.length} textures`));
  return { dispose() { disposed = true; timers.forEach(clearInterval); } };
}
