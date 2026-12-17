// Art adapter: caches all code-generated assets (sprites, tilesets, props, icons) behind a tiny API for the engine.
import { makeCharacterSheet, makeMonsterSheet, makeBossSheet, makeNpcSheet } from '../art/sprites.js';
import { makeTileset, makeProp } from '../art/env.js';
import { makeBackground, makeLogo } from '../art/uikit.js';
import { makeIcon } from '../art/icons.js';
import { renderGallery } from '../art/gallery.js';
import { hashStr } from '../core/rng.js';
import { mkCanvas } from '../core/canvas.js';

const SKILL_STYLE = { slash: 'slash', thrust: 'thrust', projectile: 'arrow', nova: 'nova', ground: 'ground', dash: 'dash', buff: 'buff', heal: 'heal', summon: 'summon', beam: 'beam', passive: 'passive', shield: 'shield', taunt: 'shield', drain: 'drain' };
export function createArt() {
  const cache = new Map(); const memo = (k, f) => { let v = cache.get(k); if (v === undefined) { try { v = f(); } catch (e) { console.warn('art', k, e.message); v = null; } cache.set(k, v); } return v; };
  const ok = new Set();
  const cacheStats = () => { const by = {}; let nulls = 0, px = 0; for (const [k, v] of cache) { const pre = k.split(':')[0]; by[pre] = (by[pre] || 0) + 1; if (v == null) nulls++; else { const c = v.canvas || v; if (c && c.width) px += c.width * c.height; } } return { entries: cache.size, byKind: by, failed: nulls, approxPixels: px, approxMB: +(px * 4 / 1048576).toFixed(2) }; };
  return {
    stats: cacheStats,
    char: (cls, o) => memo('c:' + cls + (o.sin || '') + (o.weaponType || '') + (o.seed || '') + '|' + (o.gender || 'male'), () => makeCharacterSheet(cls, o)),
    monster: def => memo('m:' + def.id, () => makeMonsterSheet(def)), boss: def => memo('b:' + def.id, () => makeBossSheet(def)), npc: def => memo('n:' + def.id, () => makeNpcSheet(def)),
    tileset: (biome, seed) => memo('t:' + biome + seed, () => makeTileset(biome, seed)),
    prop: (kind, seed) => memo('p:' + kind + seed, () => makeProp(kind, seed)),
    hasProp: kind => { const k = 'hp:' + kind; if (!cache.has(k)) { let r = false; try { const p = makeProp(kind, 1); r = !!(p && p.canvas); } catch (e) { } cache.set(k, r); } return cache.get(k); },
    icon: (base, inst, size = 32) => memo(`i:${base?.id}:${inst?.rarity ?? base?.rarity ?? 0}:${size}`, () => makeIcon(base?.icon?.kind || base?.type || 'orb', { seed: base?.icon?.seed ?? hashStr(base?.id || 'x'), hue: base?.icon?.hue ?? 0, rarity: inst?.rarity ?? base?.rarity ?? 0 }, size)) || memo('i:fb' + size, () => { const c = mkCanvas(size, size); c.getContext('2d').fillStyle = '#888'; c.getContext('2d').fillRect(4, 4, size - 8, size - 8); return c; }),
    skillIcon: (sk, size = 32) => memo(`s:${sk.id}:${size}`, () => { const style = sk.type === 'ultimate' ? 'ultimate' : sk.type === 'movement' ? 'movement' : (SKILL_STYLE[sk.kind] || 'orb'); return makeIcon('skill-' + style, { seed: sk.icon?.seed ?? hashStr(sk.id), hue: sk.icon?.hue ?? 0, rarity: 0 }, size); }),
    sinIcon: (sin, size = 48) => memo('si:' + sin + size, () => makeIcon('sin-' + sin, { seed: 1, hue: 0, rarity: 0 }, size)),
    monsterPortrait: (def, size = 32) => memo('mp:' + def.id + size, () => { const s = def.phases ? makeBossSheet(def) : makeMonsterSheet(def); const c = mkCanvas(size, size), x = c.getContext('2d'); x.imageSmoothingEnabled = false; const fw = s.meta.fw, fh = s.meta.fh; x.drawImage(s.canvas, 0, 0, fw, fh, 0, 0, size, size); return c; }),
    background: (kind, w, h, seed) => memo('bg:' + kind + w + h, () => makeBackground(kind, w, h, seed)), logo: () => memo('logo', () => makeLogo('DIVINE SINS')), gallery: root => renderGallery(root),
  };
}
