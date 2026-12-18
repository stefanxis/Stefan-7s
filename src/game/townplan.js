// Town planner: a walled hexagonal town after the reference art (central cobbled plaza with a fountain, a main boulevard between a stone
// north gate and an iron south gate, diagonal lanes into every quarter, blocks of houses / shops around them, fence, trees, lamps).
// Everything is laid out in tile offsets from the town centre and is deterministic for a given seed (R is the map's seeded rng).
// planTown(ctx) paints cls/solid through ctx.set and props through ctx.addProp; it returns {start, npcs, buildings, ...}.
import { buildingSize } from '../art/buildings.js';

export const C = { FLOOR: 0, WALL: 1, WATER: 2, LAVA: 3, PATH: 4, DOOR: 5, ACCENT: 6 };
const RX = 70, RY = 44, SL = 0.45; // hexagon half extents and side slope (dx per dy)
export const hexInside = (dx, dy, m = 0) => Math.abs(dy) <= RY - m && Math.abs(dx) <= RX - m - SL * Math.abs(dy);
const plazaIn = (dx, dy) => Math.abs(dx) <= 26 && Math.abs(dy) <= 12 && Math.abs(dx) + Math.abs(dy) * 1.2 <= 36.5;

/** Rows of buildings: every row is 8 tiles deep, doors face south onto a 3-tile lane (rows b+1..b+3) that runs across the town. */
export const ROWS_N = [-37, -29, -21, -13, -5], ROWS_S = [6, 14, 22, 30, 38];
/** NPC ids (data/quests.js NPCS order) -> service building. [id, kind, dx, dy] = door tile offset from the centre (bottom row of the footprint). */
export const SERVICE_BUILDINGS = [
  ['blacksmith', 'bld-forge', -37, 6],
  ['potion', 'bld-alchemy', 36, 6],
  ['secret_shop', 'bld-secret', -45, -29],
  ['guild', 'bld-guild', 14, -13],
  ['mercenary', 'bld-merc', 36, -5],
  ['market', 'bld-stall', -32, -5],
  ['quest_board', 'bld-board', 12, -4],
  ['stash', 'bld-stash', -37, 22],
  ['healer', 'bld-chapel', 32, 14],
  ['tailor', 'bld-tailor', 47, 6],
  ['cook', 'bld-kitchen', -49, 14],
  ['sin_priest', 'bld-booth', 26, 14], // confessional booth beside the chapel
  ['scribe', 'bld-library', -14, -13],
  ['arena_master', 'bld-arena', -57, -5],
  ['waygate_keeper', null, 0, 0],  // at the iron arch of the southern gate
];
const EXTRA_STALLS = [-38, -26], HOUSE_KINDS = ['bld-house-a', 'bld-house-b', 'bld-house-c', 'bld-house-d', 'bld-house-e', 'bld-manor', 'bld-longhouse', 'bld-townhouse', 'bld-manor', 'bld-house-d', 'bld-longhouse'];

export function planTown(ctx) {
  const { w, h, R, cls, solid, addProp, set } = ctx, cx = (w / 2) | 0, cy = (h / 2) | 0;
  const T = (dx, dy) => [cx + dx, cy + dy];
  const inb = (x, y) => x >= 0 && y >= 0 && x < w && y < h;
  const idx = (x, y) => x + y * w;
  const buildings = [], npcs = {};
  const reserved = new Uint8Array(w * h), occ = new Uint8Array(w * h), keep = new Uint8Array(w * h); // roads / buildings (+1 tile margin) / tiles that must stay open (doors, aprons)
  // ---- ground: grass everywhere, map border wall
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const e = x < 2 || y < 2 || x >= w - 2 || y >= h - 2; set(x, y, e ? C.WALL : C.ACCENT, e); }
  const path = (x, y, res) => { if (inb(x, y) && x >= 2 && y >= 2 && x < w - 2 && y < h - 2 && cls[idx(x, y)] !== C.WALL) { set(x, y, C.PATH, false); if (res) reserved[idx(x, y)] = 1; } };
  const road = (dx0, dy0, dx1, dy1, wd) => { const n = Math.ceil(Math.hypot(dx1 - dx0, dy1 - dy0) * 2); for (let i = 0; i <= n; i++) { const px = dx0 + (dx1 - dx0) * i / n, py = dy0 + (dy1 - dy0) * i / n; for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) if (Math.hypot(a, b) <= wd / 2 + 0.2) { const [x, y] = T(Math.round(px) + a, Math.round(py) + b); path(x, y, true); } } };
  const rect = (dx0, dy0, dx1, dy1, res = true) => { for (let dy = dy0; dy <= dy1; dy++) for (let dx = dx0; dx <= dx1; dx++) { const [x, y] = T(dx, dy); path(x, y, res); } };
  // ---- roads: the whole interior is cobbled; ring road inside the fence, plaza, boulevard, avenue, diagonal lanes, lanes in front of every row of doors
  for (let dy = -RY; dy <= RY; dy++) for (let dx = -RX; dx <= RX; dx++) if (hexInside(dx, dy, 1)) { const [x, y] = T(dx, dy); if (inb(x, y)) set(x, y, C.FLOOR, false); }
  for (let dy = -RY; dy <= RY; dy++) for (let dx = -RX; dx <= RX; dx++) {
    if (hexInside(dx, dy, 1) && !hexInside(dx, dy, 4)) path(...T(dx, dy), true);
    if (plazaIn(dx, dy)) path(...T(dx, dy), true);
  }
  rect(-3, -RY - 14, 3, RY + 14); rect(-RX - 12, -2, RX + 12, 2);
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) road(sx * 23, sy * 10, sx * 47, sy * 38, 4);
  // market square in front of the stalls
  rect(-42, -9, -20, -3, false);
  // ---- fence along the hexagon (4-connected ring), gates leave gaps
  const gate = (dx, dy) => (Math.abs(dy) >= RY - 1 && Math.abs(dx) <= 3) || (Math.abs(dx) >= RX - 2 - SL * Math.abs(dy) && Math.abs(dy) <= 2);
  for (let dy = -RY; dy <= RY; dy++) for (let dx = -RX; dx <= RX; dx++) {
    if (!hexInside(dx, dy)) continue;
    if (hexInside(dx + 1, dy) && hexInside(dx - 1, dy) && hexInside(dx, dy + 1) && hexInside(dx, dy - 1)) continue;
    const [x, y] = T(dx, dy); reserved[idx(x, y)] = 1; if (gate(dx, dy)) { path(x, y, true); continue; }
    solid[idx(x, y)] = 1; addProp('bld-picket', x, y, { solid: { w: 16, h: 6 }, fence: true });
  }
  const solidTiles = (list) => { for (const [dx, dy] of list) { const [x, y] = T(dx, dy); if (inb(x, y)) { solid[idx(x, y)] = 1; reserved[idx(x, y)] = 1; } } };
  addProp('bld-gate-n', cx, cy - RY, { solid: { w: 176, h: 16 }, gate: 'n' }); solidTiles([[-5, -RY], [-4, -RY], [4, -RY], [5, -RY]]);
  addProp('bld-gate-s', cx, cy + RY, { solid: { w: 176, h: 16 }, gate: 's' }); solidTiles([[-5, RY], [-4, RY], [4, RY], [5, RY]]);
  for (const sgn of [-1, 1]) for (const oy of [-3, 3]) { const dx = sgn * (RX - 1), dy = oy; addProp('bld-gatepost', cx + dx, cy + dy, { solid: { w: 16, h: 16 }, gate: sgn < 0 ? 'w' : 'e' }); solidTiles([[dx, dy]]); }
  // ---- buildings
  const fits = (kind, X, Y, margin = 1) => { const sz = buildingSize(kind), x0 = X - Math.floor(sz.tw / 2); for (let dy = Y - sz.th + 1; dy <= Y + 1; dy++) for (let dx = x0 - margin; dx < x0 + sz.tw + margin; dx++) { if (!hexInside(dx, dy, 5)) return false; const [x, y] = T(dx, dy); if (!inb(x, y)) return false; const body = dy <= Y && dx >= x0 && dx < x0 + sz.tw; if (body && (reserved[idx(x, y)] || solid[idx(x, y)])) return false; if (occ[idx(x, y)]) return false; } return true; };
  const place = (kind, X, Y, id, o = {}) => {
    const sz = buildingSize(kind), tw = sz.tw, th = sz.th, x0 = X - Math.floor(tw / 2), y0 = Y - th + 1;
    for (let dy = y0; dy <= Y; dy++) for (let dx = x0; dx < x0 + tw; dx++) { const [x, y] = T(dx, dy); if (inb(x, y)) { solid[idx(x, y)] = 1; if (o.keepGround !== false) { /* grass under the building */ } } }
    for (let dy = y0 - 1; dy <= Y + 1; dy++) for (let dx = x0 - 1; dx <= x0 + tw; dx++) { const [x, y] = T(dx, dy); if (inb(x, y)) occ[idx(x, y)] = 1; }
    addProp(kind, cx + X, cy + Y, { solid: { w: tw * 16, h: th * 16 }, building: true, x: (cx + x0 + tw / 2) * 16 });
    for (let dx = x0 - 1; dx <= x0 + tw; dx++) { rect(dx, Y + 1, dx, Y + 2, false); } // pavement apron in front of the door
    for (let dx = X - 1; dx <= X + 1; dx++) for (let dy = Y + 1; dy <= Y + 3; dy++) { const [x, y] = T(dx, dy); if (inb(x, y)) keep[idx(x, y)] = 1; }
    const b = { id: id || null, kind, tx: cx + X, ty: cy + Y, tw, th, x0: cx + x0, y0: cy + y0, door: { x: cx + X, y: cy + Y }, stoop: { x: cx + X, y: cy + Y + 1 } };
    buildings.push(b); return b;
  };
  for (const [id, kind, dx, dy] of SERVICE_BUILDINGS) { if (!kind) continue; const b = place(kind, dx, dy, id); npcs[id] = { x: b.stoop.x, y: b.stoop.y, building: b }; }
  // props around the shops (offsets from the door tile; skipped when the spot is taken)
  const decor = (kind, X, Y, sol = true) => { const [x, y] = T(X, Y); if (!inb(x, y) || solid[idx(x, y)] || keep[idx(x, y)] || (occ[idx(x, y)] && sol)) return; addProp(kind, x, y, sol ? { solid: { w: 12, h: 6 } } : { deco: true }); if (sol) solid[idx(x, y)] = 1; };
  const DECOR = { blacksmith: [['barrel', -5, 0], ['crate', 5, 0], ['anvil', 5, 2]], potion: [['cauldron', 4, 1], ['barrel', -4, 0]], stash: [['bld-crates', -5, 0], ['bld-crates', 5, 0], ['barrel', 4, 1]], cook: [['barrel', -5, 0], ['bld-bench', 5, 2, 0], ['bld-bench', -5, 2, 0]], tailor: [['bld-planter', -3, 0], ['bld-planter', 3, 0]], guild: [['bld-planter', -6, 1], ['bld-planter', 6, 1]], mercenary: [['crate', -5, 0], ['barrel', 4, 0]], healer: [['bld-planter', -4, 1], ['altar', 5, 3], ['bld-planter', 4, 1]], scribe: [['bld-bench', 4, 2, 0], ['bld-planter', -4, 1]], arena_master: [['brazier', -6, 1], ['brazier', 6, 1]], secret_shop: [['barrel', -3, 0], ['crate', 3, 0]], market: [['bld-crates', -3, 2], ['barrel', 3, 2]] };
  for (const sv of SERVICE_BUILDINGS) { const b = buildings.find(q => q.id === sv[0]); if (b && DECOR[sv[0]]) for (const [k, dx, dy, sol] of DECOR[sv[0]]) decor(k, sv[2] + dx, sv[3] + dy, sol !== 0 && k !== 'bld-bench'); }
  // market: extra awning stalls around the clerk's stall
  for (const dx of EXTRA_STALLS) if (fits('bld-stall', dx, -5, 0)) place('bld-stall', dx, -5, 'stall');
  for (const dx of [-36, -28, -22]) if (fits('bld-stall', dx, -9, 0)) place('bld-stall', dx, -9, 'stall');
  // walled garden compound (hedges, lawn, flower beds, a cottage) north-east of the guild, like the reference's walled courtyard
  { const gx0 = 7, gx1 = 21, gy0 = -36, gy1 = -30, gap = [13, 14, 15];
    for (let dy = gy0 - 1; dy <= gy1 + 1; dy++) for (let dx = gx0 - 1; dx <= gx1 + 1; dx++) { const [x, y] = T(dx, dy); if (inb(x, y)) occ[idx(x, y)] = 1; }
    for (let dy = gy0; dy <= gy1; dy++) for (let dx = gx0; dx <= gx1; dx++) {
      const [x, y] = T(dx, dy), edge = dx === gx0 || dx === gx1 || dy === gy0 || dy === gy1;
      if (edge && !(dy === gy1 && gap.includes(dx))) { addProp('bld-hedge', x, y, { solid: { w: 16, h: 8 } }); solid[idx(x, y)] = 1; } else set(x, y, C.ACCENT, false);
      if (dy === gy1 && gap.includes(dx)) { set(x, y, C.PATH, false); keep[idx(x, y)] = 1; }
    }
    for (let dy = gy1 + 1; dy <= gy1 + 2; dy++) for (let dx = 13; dx <= 15; dx++) { const [x, y] = T(dx, dy); path(x, y, false); keep[idx(x, y)] = 1; }
    for (let dy = gy1 - 3; dy < gy1; dy++) for (let dx = 13; dx <= 15; dx++) { const [x, y] = T(dx, dy); path(x, y, false); keep[idx(x, y)] = 1; } // garden path to the gate
    place('bld-house-b', 14, gy1 - 4, 'garden');
    for (const [dx, dy] of [[9, -34], [19, -34], [9, -32], [19, -32]]) { const [x, y] = T(dx, dy); addProp('bld-flowerbed', x, y, { solid: { w: 48, h: 8 } }); for (let k = -1; k <= 1; k++) { const j = idx(x + k, y); solid[j] = 1; } }
    for (const [dx, dy] of [[8, -31], [20, -31], [11, -35], [17, -35]]) { const [x, y] = T(dx, dy); if (!solid[idx(x, y)]) { addProp(dx % 2 ? 'tree-oak' : 'tree-birch', x, y, { solid: { w: 10, h: 8 } }); solid[idx(x, y)] = 1; } }
  }
  // houses fill every row between the services (left to right, deterministic)
  const kindsFor = (b) => { const k = R.pick(HOUSE_KINDS); return (b === ROWS_N[0] && R() < 0.25) ? 'bld-tower' : k; };
  for (const b of [...ROWS_N, ...ROWS_S]) {
    for (let X = -RX; X <= RX;) {
      const k = kindsFor(b), sz = buildingSize(k), Xc = X + Math.floor(sz.tw / 2);
      if (fits(k, Xc, b)) { place(k, Xc, b); X += sz.tw + (R() < 0.35 ? 1 : 0); } else X += 1;
    }
  }
  // lawns: soft blobs of grass in the back yards (never in front of a door, never on a lane or road)
  const gv = new Float32Array(32 * 32); for (let i = 0; i < gv.length; i++) gv[i] = R();
  const vn = (u, v) => { const x0 = Math.floor(u), y0 = Math.floor(v), fx = u - x0, fy = v - y0, g = (a, b) => gv[((a & 31) + (b & 31) * 32)]; const sm = t => t * t * (3 - 2 * t); const a = g(x0, y0), b = g(x0 + 1, y0), c2 = g(x0, y0 + 1), d = g(x0 + 1, y0 + 1); return a + (b - a) * sm(fx) + (c2 - a) * sm(fy) + (a - b - c2 + d) * sm(fx) * sm(fy); };
  const laneRow = new Set(); for (const b of [...ROWS_N, ...ROWS_S]) for (let k = 1; k <= 3; k++) laneRow.add(b + k);
  for (let dy = -RY; dy <= RY; dy++) for (let dx = -RX; dx <= RX; dx++) {
    if (!hexInside(dx, dy, 4) || laneRow.has(dy)) continue; const [x, y] = T(dx, dy), i = idx(x, y);
    if (reserved[i] || keep[i] || solid[i] || occ[i] || cls[i] !== C.FLOOR) continue;
    if (vn(dx / 5 + 3, dy / 3.5 + 7) > 0.46) set(x, y, C.ACCENT, false);
  }
  // confessor beside the chapel door, waygate keeper under the iron arch
  addProp('bld-waystone', cx, cy + RY - 6, { deco: true });
  npcs.waygate_keeper = { x: cx + 3, y: cy + RY - 4, building: null, gate: 's' };
  // ---- plaza dressing: fountain, flower beds, benches, lamps
  addProp('bld-fountain', cx, cy + 2, { solid: { w: 80, h: 32 }, interactive: true, fountain: true, kindAlias: 'fountain' }); solidTiles([[-2, 1], [-1, 1], [0, 1], [1, 1], [2, 1], [-2, 2], [-1, 2], [0, 2], [1, 2], [2, 2]]);
  for (const [dx, dy] of [[-9, -5], [9, -5], [-9, 8], [9, 8]]) { addProp('bld-flowerbed', cx + dx, cy + dy, { solid: { w: 48, h: 8 } }); solidTiles([[dx - 1, dy], [dx, dy], [dx + 1, dy]]); }
  for (const [dx, dy] of [[-14, 2], [14, 2], [-5, 10], [5, 10], [-18, 8], [18, 8]]) addProp('bld-bench', cx + dx, cy + dy, { deco: true });
  for (const [dx, dy] of [[-16, -9], [-24, 2], [24, 2]]) addProp('bld-planter', cx + dx, cy + dy, { deco: true });
  addProp('well', cx - 21, cy + 9, { solid: { w: 14, h: 8 } }); solidTiles([[-21, 9]]);
  // ---- lamps along the boulevard / avenue / plaza ring
  const lamp = (dx, dy) => { const [x, y] = T(dx, dy); if (!inb(x, y) || solid[idx(x, y)] || keep[idx(x, y)] || occ[idx(x, y)]) return; addProp('lamp', x, y, { solid: { w: 6, h: 4 } }); solid[idx(x, y)] = 1; };
  for (let k = -40; k <= 40; k += 8) { if (Math.abs(k) < 14) continue; lamp(-4, k); lamp(4, k); }
  for (let k = -64; k <= 64; k += 9) { if (Math.abs(k) < 29) continue; lamp(k, -3); lamp(k, 3); }
  for (const [dx, dy] of [[-22, -10], [22, -10], [-22, 10], [22, 10], [-14, -12], [14, -12], [-14, 12], [14, 12], [0, -13], [0, 13]]) lamp(dx, dy);
  // ---- trees: gates (like the reference), outskirts, backyards
  const treeOk = (x, y) => inb(x, y) && x >= 4 && y >= 4 && x < w - 4 && y < h - 4 && !solid[idx(x, y)] && !keep[idx(x, y)] && !occ[idx(x, y)] && !reserved[idx(x, y)] && cls[idx(x, y)] === C.ACCENT;
  const tree = (x, y, k) => { if (!treeOk(x, y)) return; addProp(k, x, y, { solid: { w: 10, h: 8 } }); solid[idx(x, y)] = 1; };
  const kinds = ['tree-oak', 'tree-oak', 'tree-birch', 'bush'];
  for (const s of [-1, 1]) for (const [dx, dy] of [[-9, 4], [-13, 6], [-8, 9], [-12, 11], [-7, 13], [9, 4], [13, 6], [8, 9], [12, 11], [7, 13], [-17, 8], [17, 8]]) tree(cx + dx, cy + s * (RY + dy), R.pick(kinds));
  for (let i = 0; i < 360; i++) { const x = R.int(4, w - 5), y = R.int(4, h - 5), dx = x - cx, dy = y - cy; if (hexInside(dx, dy, 0)) continue; if (Math.abs(dx) < 8 && Math.abs(dy) > RY) continue; tree(x, y, R.pick(kinds)); }
  for (let i = 0; i < 400; i++) { const x = R.int(4, w - 5), y = R.int(4, h - 5), dx = x - cx, dy = y - cy; if (!hexInside(dx, dy, 4) || plazaIn(dx, dy)) continue; if (R() < 0.55) tree(x, y, R.pick(kinds)); }
  // ---- NPC slots (tile coords) in the NPCS order of data/quests.js
  const slots = SERVICE_BUILDINGS.map(sv => ({ x: npcs[sv[0]].x, y: npcs[sv[0]].y, id: sv[0] }));
  return { start: { x: cx, y: cy - 5 }, slots, buildings, npcs, center: { x: cx, y: cy } };
}
