// Procedural map builder: MapDef -> runtime grid (classes, solidity, props, spawns, portals). Deterministic by map seed.
import { rng, hashStr } from '../core/rng.js';

export const TS = 16;
export const C = { FLOOR: 0, WALL: 1, WATER: 2, LAVA: 3, PATH: 4, DOOR: 5, ACCENT: 6 };

// biome -> decoration tables (prop kinds are validated against env art at runtime via opts.hasProp)
export const BIOME_PROPS = {
  city: { solid: ['lamp', 'barrel', 'crate'], deco: ['signpost'], dens: 0.01 },
  forest: { solid: ['tree-oak', 'tree-birch', 'tree-oak', 'rock-mossy', 'bush', 'stump'], deco: ['mushroom', 'flowers', 'bush-berry', 'rock-small', 'log'], dens: 0.08 },
  desert: { solid: ['cactus', 'rock-large', 'tree-dead', 'obelisk'], deco: ['bones', 'dry-bush', 'skull-pile', 'rock-small'], dens: 0.035 },
  snow: { solid: ['tree-pine-snow', 'tree-pine-snow', 'rock-large', 'ice-spike'], deco: ['bones', 'rock-small', 'stump'], dens: 0.06 },
  swamp: { solid: ['tree-willow', 'tree-dead', 'mushroom-big', 'rock-mossy'], deco: ['bones', 'sinkhole', 'web', 'mushroom'], dens: 0.06 },
  volcano: { solid: ['lava-rock', 'rock-large', 'boulder', 'obelisk'], deco: ['bones', 'crystal-red', 'skull-pile'], dens: 0.04 },
  ruins: { solid: ['pillar', 'pillar-broken', 'statue', 'ruin-wall', 'obelisk'], deco: ['bones', 'banner', 'tombstone', 'rock-small'], dens: 0.05 },
  crypt: { solid: ['pillar', 'coffin', 'sarcophagus', 'statue'], deco: ['bones', 'torch', 'ribcage', 'web', 'gravestone-cross'], dens: 0.05 },
  hell: { solid: ['lava-rock', 'obelisk', 'statue', 'totem'], deco: ['bones', 'torch', 'brazier', 'skull-pile'], dens: 0.045 },
  heaven: { solid: ['pillar', 'statue-angel', 'fountain', 'obelisk'], deco: ['banner-blue', 'crystal', 'flowers'], dens: 0.03 },
  cave: { solid: ['rock-large', 'boulder', 'crystal', 'mushroom-big'], deco: ['bones', 'torch', 'rock-small', 'crystal-red'], dens: 0.05 },
  coast: { solid: ['rock-large', 'rock-small', 'tree-palm', 'boulder'], deco: ['bones', 'bush', 'log', 'stump'], dens: 0.04 },
};
const WALLY = new Set(['cave', 'crypt', 'ruins', 'hell', 'volcano']);

function noise2(seed) { // smooth value noise
  const R = rng(seed), g = new Float32Array(1024); for (let i = 0; i < 1024; i++) g[i] = R();
  const h = (x, y) => g[((x * 73856093) ^ (y * 19349663)) & 1023];
  return (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi; const s = t => t * t * (3 - 2 * t);
    const a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), d = h(xi + 1, yi + 1); const u = s(xf), v = s(yf);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
}

function flood(solid, w, h, sx, sy) {
  const seen = new Uint8Array(w * h), st = [sx + sy * w]; seen[st[0]] = 1;
  while (st.length) { const i = st.pop(), x = i % w, y = (i / w) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue; const j = nx + ny * w; if (!seen[j] && !solid[j]) { seen[j] = 1; st.push(j); } } }
  return seen;
}

/** opts: { hasProp(kind), dungeon (from systems/dungeon.js generateDungeon), fromMap } */
export function buildMap(def, opts = {}) {
  const ext = opts.dungeon ? [Math.max(...opts.dungeon.rooms.map(r => r.x + r.w)) + 3, Math.max(...opts.dungeon.rooms.map(r => r.y + r.h)) + 3] : [0, 0];
  const w = Math.max(def.w || 60, ext[0]), h = Math.max(def.h || 44, ext[1]), R = rng((def.seed >>> 0) ^ hashStr(def.id));
  const cls = new Uint8Array(w * h), solid = new Uint8Array(w * h), vr = new Uint8Array(w * h);
  const props = [], portals = [], npcs = [], decoSpots = [];
  const has = opts.hasProp || (() => true);
  const bp = BIOME_PROPS[def.biome] || BIOME_PROPS.forest;
  const set = (x, y, c, s) => { if (x < 0 || y < 0 || x >= w || y >= h) return; const i = x + y * w; cls[i] = c; solid[i] = s ? 1 : 0; };
  const noise = noise2(R.int(1, 1e9));
  for (let i = 0; i < w * h; i++) vr[i] = R.int(0, 7);
  const addProp = (kind, tx, ty, o = {}) => { if (!has(kind)) return false; props.push({ kind, seed: R.int(1, 1e6), x: tx * TS + TS / 2, y: ty * TS + TS, tx, ty, interactive: ['altar', 'well', 'fountain', 'portal'].includes(kind), ...o }); return true; };
  let start = { x: (w / 2) | 0, y: (h / 2) | 0 };
  const rooms = [];

  if (def.kind === 'city') {
    // walled plaza town with cobbled paths, buildings, fountain, NPC spots
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) set(x, y, C.FLOOR, false);
    const cx = (w / 2) | 0, cy = (h / 2) | 0, F = Math.max(1, w / 64), S = v => Math.round(v * F); // F: town scale vs the original 64-wide layout
    for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) if (x < 2 || y < 2 || x >= w - 2 || y >= h - 2) set(x, y, C.WALL, true);
    for (let x = 2; x < w - 2; x++) { for (let k = -1; k <= 1; k++) set(x, cy + k, C.PATH, false); }
    for (let y = 2; y < h - 2; y++) { for (let k = -1; k <= 1; k++) set(cx + k, y, C.PATH, false); }
    for (let y = cy - S(5); y <= cy + S(5); y++) for (let x = cx - S(6); x <= cx + S(6); x++) if (Math.hypot((x - cx) / S(6), (y - cy) / S(5)) < 1) set(x, y, C.PATH, false);
    addProp('fountain', cx, cy + 1, { solid: { w: 24, h: 12 } });
    // outer districts: a ring of extra houses and market stalls on the avenues (only when the town is bigger than the original)
    const extraHouses = F > 1.2 ? [[-28, -16], [-20, -17], [20, -17], [28, -16], [-28, 16], [-20, 17], [20, 17], [28, 16], [-36, -8], [36, -8], [-36, 8], [36, 8], [-14, -20], [14, -20], [-14, 20], [14, 20]].map(([dx, dy], i) => [Math.round(dx * F / 1.75), Math.round(dy * F / 1.75), 'house-' + (1 + i % 3)]) : [];
    const houses = [[-14, -8, 'house-1'], [-6, -9, 'house-2'], [6, -9, 'house-3'], [14, -8, 'house-1'], [-14, 8, 'house-2'], [-6, 9, 'house-3'], [6, 9, 'house-1'], [14, 8, 'house-2']].map(([dx, dy, k]) => [S(dx), S(dy), k]).concat(extraHouses);
    houses.forEach(([dx, dy, k]) => addProp(k, cx + dx, cy + dy, { solid: { w: 48, h: 28 } }));
    [['anvil', -10, -3], ['stall', 10, -3], ['stall', -10, 3], ['stall', 10, 3], ['altar', 0, -11], ['well', 0, 12]].forEach(([k, dx, dy]) => addProp(k, cx + S(dx), cy + S(dy), { solid: { w: 14, h: 8 } }));
    for (let i = 0, nl = Math.round(14 * F * F); i < nl; i++) { const x = R.int(4, w - 5), y = R.int(4, h - 5); if (cls[x + y * w] === C.FLOOR && !solid[x + y * w]) addProp(R.pick(['lamp', 'barrel', 'crate', 'banner']), x, y, { solid: { w: 8, h: 6 } }); }
    start = { x: cx, y: cy - 3 };
    // NPC slots: around the plaza; engine assigns by NPCS order
    const slots = [[-9, -5], [9, -5], [-9, 5], [9, 5], [-4, -7], [4, -7], [-4, 7], [4, 7], [-13, 0], [13, 0], [0, -6], [0, 6], [-7, 0], [7, 0], [0, 9]];
    slots.forEach(([dx, dy]) => npcs.push({ x: cx + S(dx), y: cy + S(dy) }));
    def._cityCenter = { x: cx, y: cy };
  } else if (opts.dungeon) {
    // rasterize dungeon rooms/edges into a grid
    const d = opts.dungeon; solid.fill(1); cls.fill(C.WALL);
    const carve = (x, y, c = C.FLOOR) => set(x, y, c, false);
    for (const r of d.rooms) { for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) carve(x, y, (x + y) % 11 === 0 && r.type !== 'boss' ? C.ACCENT : C.FLOOR); rooms.push(r); }
    const mid = r => ({ x: (r.x + r.w / 2) | 0, y: (r.y + r.h / 2) | 0 });
    const byId = Object.fromEntries(d.rooms.map(r => [r.id, r]));
    for (const e of d.edges) { const a = mid(byId[e[0] ?? e.a]), b = mid(byId[e[1] ?? e.b]); let x = a.x, y = a.y; const step = (nx, ny) => { for (let k = -1; k <= 0; k++) { carve(nx + (ny === y ? 0 : k), ny + (ny === y ? k : 0), C.PATH); } };
      while (x !== b.x) { x += Math.sign(b.x - x); step(x, y); } while (y !== b.y) { y += Math.sign(b.y - y); step(x, y); } }
    const en = byId[d.entrance]; start = mid(en);
  } else if (def.kind === 'arena') {
    solid.fill(1); cls.fill(C.WALL); const cx = (w / 2) | 0, cy = (h / 2) | 0, rr = Math.min(w, h) / 2 - 2;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (Math.hypot(x - cx, (y - cy) * 1.15) < rr) set(x, y, Math.hypot(x - cx, (y - cy)) < rr * 0.35 ? C.ACCENT : C.FLOOR, false);
    for (let a = 0; a < 8; a++) { const ang = a / 8 * Math.PI * 2; addProp(R.pick(bp.solid.filter(has)) || 'pillar', Math.round(cx + Math.cos(ang) * (rr - 3)), Math.round(cy + Math.sin(ang) * (rr - 3) / 1.15), { solid: { w: 10, h: 8 } }); }
    start = { x: cx, y: cy + ((rr * 0.7) | 0) };
  } else {
    const wally = WALLY.has(def.biome), sc = 0.11, sc2 = 0.2;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const n = noise(x * sc, y * sc), n2 = noise(x * sc2 + 99, y * sc2 + 99), nl = noise(x * 0.03 + 500, y * 0.03 + 500); // nl: macro regions so a big map has massifs / lakes / open plains, not one repeated texture
      let c = C.FLOOR, s = false;
      if ((n > 0.69 || (nl > 0.7 && n > 0.5)) && (wally || def.biome === 'mountain')) { c = C.WALL; s = true; }
      else if ((n < 0.2 && n2 > 0.38 || nl < 0.24 && n < 0.45 && n2 > 0.3) && (def.biome === 'swamp' || def.biome === 'coast' || def.biome === 'forest')) { c = C.WATER; s = true; }
      else if (n < 0.22 && n2 > 0.42 && (def.biome === 'volcano' || def.biome === 'hell')) { c = C.LAVA; s = true; }
      else if (n2 > 0.74 && !wally) c = C.ACCENT;
      set(x, y, c, s);
    }
    for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) if (x < 2 || y < 2 || x >= w - 2 || y >= h - 2) set(x, y, C.WALL, true);
    start = { x: (w / 2) | 0, y: (h / 2) | 0 };
  }

  // carve a spawn clearing + connection portals with corridors
  const clear = (cx0, cy0, r) => { for (let y = cy0 - r; y <= cy0 + r; y++) for (let x = cx0 - r; x <= cx0 + r; x++) if (x > 0 && y > 0 && x < w - 1 && y < h - 1 && Math.hypot(x - cx0, y - cy0) <= r + 0.5) set(x, y, C.FLOOR, false); };
  if (def.kind !== 'city') clear(start.x, start.y, 3);
  const conns = (def.connections || []);
  conns.forEach((cn, i) => {
    let px = cn.x, py = cn.y;
    if (px == null || py == null || px < 0 || py < 0 || px >= w || py >= h) { const side = cn.dir || ['N', 'E', 'S', 'W'][i % 4]; px = side === 'W' ? 2 : side === 'E' ? w - 3 : (w / 4 + (i * w / 4)) % (w - 8) + 4 | 0; py = side === 'N' ? 2 : side === 'S' ? h - 3 : (h / 3 + (i * h / 5)) % (h - 8) + 4 | 0; px |= 0; py |= 0; }
    if (opts.dungeon) { // portals in dungeon: entrance room edge
      const en = opts.dungeon.rooms.find(r => r.id === opts.dungeon.entrance); px = en.x + 1; py = en.y + 1; }
    px = Math.max(2, Math.min(w - 3, px)); py = Math.max(2, Math.min(h - 3, py));
    // corridor from portal toward start (L-shaped), carved as path
    if (def.kind !== 'city' && !opts.dungeon) { let x = px, y = py; const tx = start.x, ty = start.y; while (x !== tx || y !== ty) { if (Math.abs(tx - x) > Math.abs(ty - y) ? true : false) x += Math.sign(tx - x); else y += Math.sign(ty - y); for (let k = -1; k <= 1; k++) { set(x + k, y, C.PATH, false); set(x, y + k, C.PATH, false); } } }
    clear(px, py, 1); set(px, py, C.DOOR, false);
    portals.push({ to: cn.to, x: px, y: py, dir: cn.dir, id: i });
  });

  // keep only region reachable from start
  const seen = flood(solid, w, h, start.x, start.y);
  if (!opts.dungeon) for (let i = 0; i < w * h; i++) if (!solid[i] && !seen[i]) { cls[i] = C.WALL; solid[i] = 1; }
  // ensure portals reachable (carve straight toward start if not)
  const valid = new Set(); // reachable floor list for spawns
  const floors = []; for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) if (!solid[x + y * w] && seen[x + y * w]) floors.push([x, y]);

  // props
  const occupied = new Uint8Array(w * h);
  const near = (x, y, r) => { for (const p of portals) if (Math.hypot(p.x - x, p.y - y) < r) return true; return Math.hypot(start.x - x, start.y - y) < r; };
  if (def.kind !== 'city') {
    const solidKinds = bp.solid.filter(has), decoKinds = bp.deco.filter(has);
    const nProps = Math.floor(floors.length * bp.dens), clump = noise2(R.int(1, 1e9)), big = w * h > 12000; // big maps: props gather in groves / boulder fields with open plains between
    for (let i = 0; i < nProps * (big ? 1.7 : 1) && floors.length; i++) {
      const [x, y] = R.pick(floors); if (big) { const q = clump(x * 0.045, y * 0.045); if (R() > Math.max(0.08, Math.min(1, (q - 0.3) * 2.6))) continue; } if (occupied[x + y * w] || near(x, y, 4) || cls[x + y * w] === C.PATH || cls[x + y * w] === C.DOOR) continue;
      const solidProp = R.chance(0.6) && solidKinds.length;
      const k = solidProp ? R.pick(solidKinds) : (decoKinds.length ? R.pick(decoKinds) : null); if (!k) continue;
      occupied[x + y * w] = 1;
      addProp(k, x, y, solidProp ? { solid: { w: 10, h: 8 } } : { deco: true });
      if (solidProp) solid[x + y * w] = 1;
    }
    // re-check connectivity after props: convert newly isolated tiles
    const seen2 = flood(solid, w, h, start.x, start.y);
    for (let i = 0; i < w * h; i++) if (!solid[i] && !seen2[i]) { cls[i] = C.WALL; solid[i] = 1; }
    for (const p of props) if (p.solid && !seen2[p.tx + p.ty * w] && cls[p.tx + p.ty * w] === C.WALL) p.hidden = true;
  }
  if (def.waypoint && def.kind !== 'city') { let wx = Math.max(3, Math.min(w - 4, def.waypoint.x)), wy = Math.max(3, Math.min(h - 4, def.waypoint.y));
    if (opts.dungeon) { const en = opts.dungeon.rooms.find(r => r.id === opts.dungeon.entrance); wx = en.x + en.w - 2; wy = en.y + en.h - 2; } // dungeon: waypoint stands in the (safe) entrance room, never in rock
     if (!opts.dungeon) clear(wx, wy, 2); addProp('portal', wx, wy, { interactive: true, solid: { w: 10, h: 6 }, waypoint: true }); }
  // spawn points: reachable floor away from start/portals
  const spawnPoints = floors.filter(([x, y]) => !solid[x + y * w] && !occupied[x + y * w] && !near(x, y, 9) && cls[x + y * w] !== C.DOOR).map(([x, y]) => ({ x: x * TS + 8, y: y * TS + 8 }));
  return { id: def.id, def, w, h, cls, solid, vr, props: props.filter(p => !p.hidden), portals, npcs, start: { x: start.x * TS + 8, y: start.y * TS + 8 }, spawnPoints, rooms, dungeon: opts.dungeon || null };
}

export const tileSolid = (m, tx, ty) => tx < 0 || ty < 0 || tx >= m.w || ty >= m.h || m.solid[tx + ty * m.w] === 1;
/** circle vs. tile-grid + solid prop footprints collision test */
export function blocked(m, px, py, r) {
  const x0 = Math.floor((px - r) / TS), x1 = Math.floor((px + r) / TS), y0 = Math.floor((py - r) / TS), y1 = Math.floor((py + r) / TS);
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
    if (!tileSolid(m, tx, ty)) continue; const cx = Math.max(tx * TS, Math.min(px, tx * TS + TS)), cy = Math.max(ty * TS, Math.min(py, ty * TS + TS));
    if ((px - cx) ** 2 + (py - cy) ** 2 < r * r) return true; }
  return false;
}
export function tryMove(m, e, dx, dy, r = 5) {
  if (e.noclip) { e.x = Math.max(4, Math.min(m.w * TS - 4, e.x + dx)); e.y = Math.max(4, Math.min(m.h * TS - 4, e.y + dy)); return; } // GM noclip (dev build toggle)
  if (!blocked(m, e.x + dx, e.y, r)) e.x += dx; if (!blocked(m, e.x, e.y + dy, r)) e.y += dy;
}
export function hasLOS(m, x0, y0, x1, y1) {
  const d = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(d / 6); for (let i = 1; i < n; i++) { const t = i / n; if (tileSolid(m, Math.floor((x0 + (x1 - x0) * t) / TS), Math.floor((y0 + (y1 - y0) * t) / TS))) return false; } return true;
}

/** Hazard zone placement (D03). Deterministic by map id + salt. def.hazard is a key of data/maps.js HAZARDS (passed as `hz`).
 *  Zones are placed on reachable floor, away from the start, portals and waypoint so every map entry stays safe.
 *  Returns [{x,y,r,kind,mode,phase}] in world pixels. */
export function placeHazards(m, def, hz, opts = {}) {
  if (!hz) return []; const R = rng(hashStr('hz:' + def.id + ':' + (opts.salt || 0)));
  const pts = m.spawnPoints || []; if (!pts.length) return [];
  const mul = opts.mul || 1, area = pts.length;
  let n = Math.round(area / 330 * hz.n * mul * (def.kind === 'dungeon' ? 1.1 : 1)); n = Math.max(3, Math.min(opts.max || 26, n));
  const way = def.waypoint ? { x: def.waypoint.x * TS, y: def.waypoint.y * TS } : null;
  const roomOf = p => (m.rooms || []).find(r => p.x >= r.x * TS && p.x < (r.x + r.w) * TS && p.y >= r.y * TS && p.y < (r.y + r.h) * TS);
  const out = []; let guard = 0;
  while (out.length < n && guard++ < n * 40) {
    const p = pts[R.int(0, pts.length - 1)]; const room = roomOf(p);
    if (def.kind === 'dungeon' && (!room || ['entrance', 'boss', 'checkpoint', 'key', 'secret'].includes(room.type))) continue;
    if (Math.hypot(p.x - m.start.x, p.y - m.start.y) < 14 * TS) continue;
    if (way && Math.hypot(p.x - way.x, p.y - way.y) < 7 * TS) continue;
    if (m.portals.some(q => Math.hypot(q.x * TS - p.x, q.y * TS - p.y) < 8 * TS)) continue;
    if (out.some(z => Math.hypot(z.x - p.x, z.y - p.y) < (z.r + hz.r) * 1.6)) continue;
    // keep the zone footprint on open ground
    let ok = true; for (const [dx, dy] of [[hz.r * 0.7, 0], [-hz.r * 0.7, 0], [0, hz.r * 0.7], [0, -hz.r * 0.7]]) if (tileSolid(m, Math.floor((p.x + dx) / TS), Math.floor((p.y + dy) / TS))) ok = false; if (!ok) continue;
    out.push({ x: p.x, y: p.y, r: hz.r, kind: hz.id, mode: hz.mode, phase: R() * (hz.period || 3), state: 'idle', t: 0 });
  }
  return out;
}
