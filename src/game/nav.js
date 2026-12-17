// Tile-grid pathfinding for monsters. A* (8-way, no corner cutting) with a binary heap, a per-search node cap, a
// per-frame global node budget and a short-lived path cache so dozens of chasers stay cheap.
// Deterministic: no randomness, ties broken by insertion order.
import { TS, tileSolid, hasLOS } from './worldgen.js';

const D8 = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.4142], [1, -1, 1.4142], [-1, 1, 1.4142], [-1, -1, 1.4142]];
export const NAV = { maxNodes: 1600, frameBudget: 5000, cacheTtl: 1.5, spent: 0, searches: 0, hits: 0, fails: 0 };

class Heap {
  constructor() { this.a = []; }
  get size() { return this.a.length; }
  push(k, v) { const a = this.a; a.push([k, v]); let i = a.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (a[p][0] <= a[i][0]) break; [a[p], a[i]] = [a[i], a[p]]; i = p; } }
  pop() { const a = this.a, top = a[0], last = a.pop(); if (a.length) { a[0] = last; let i = 0; for (;;) { let l = 2 * i + 1, r = l + 1, m = i; if (l < a.length && a[l][0] < a[m][0]) m = l; if (r < a.length && a[r][0] < a[m][0]) m = r; if (m === i) break; [a[m], a[i]] = [a[i], a[m]]; i = m; } } return top; }
}

/** call once per frame (the monster director does) to reset the shared node budget */
export function navBeginFrame() { NAV.spent = 0; }

const free = (m, x, y) => !tileSolid(m, x, y);
/** nearest walkable tile to (tx,ty) within radius 3, or null */
function snap(m, tx, ty) {
  if (free(m, tx, ty)) return [tx, ty];
  for (let r = 1; r <= 3; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (Math.max(Math.abs(dx), Math.abs(dy)) === r && free(m, tx + dx, ty + dy)) return [tx + dx, ty + dy];
  return null;
}
function cacheOf(m) { return m._navCache || (m._navCache = new Map()); }

/**
 * Find a path in pixel space. Returns an array of waypoints [{x,y}...] (tile centres, string-pulled), [] when start==goal-ish,
 * or null when unreachable / over the node cap / over the frame budget. `now` (seconds) drives cache expiry.
 */
export function findPath(map, sx, sy, gx, gy, now = 0, opts = {}) {
  const maxNodes = opts.maxNodes || NAV.maxNodes, w = map.w, h = map.h;
  let s = snap(map, Math.floor(sx / TS), Math.floor(sy / TS)), t = snap(map, Math.floor(gx / TS), Math.floor(gy / TS));
  if (!s || !t) return null;
  if (s[0] === t[0] && s[1] === t[1]) return [];
  const key = s[0] + ',' + s[1] + '>' + t[0] + ',' + t[1], cache = cacheOf(map), c = cache.get(key);
  if (c && now - c.t < NAV.cacheTtl) { NAV.hits++; return c.p && c.p.map(q => ({ ...q })); }
  if (NAV.spent >= NAV.frameBudget) return undefined; // budget exhausted this frame: caller keeps its old path and retries later
  NAV.searches++;
  const idx = (x, y) => x + y * w, gScore = new Map(), from = new Map(), closed = new Set(), open = new Heap();
  const hf = (x, y) => { const dx = Math.abs(x - t[0]), dy = Math.abs(y - t[1]); return (dx + dy) + (1.4142 - 2) * Math.min(dx, dy); };
  gScore.set(idx(s[0], s[1]), 0); open.push(hf(s[0], s[1]), [s[0], s[1]]);
  let nodes = 0, found = false;
  while (open.size) {
    const [, [x, y]] = open.pop(), ci = idx(x, y); if (closed.has(ci)) continue; closed.add(ci);
    if (x === t[0] && y === t[1]) { found = true; break; }
    if (++nodes > maxNodes) break;
    const g0 = gScore.get(ci);
    for (const [dx, dy, cost] of D8) {
      const nx = x + dx, ny = y + dy; if (!free(map, nx, ny)) continue;
      if (dx && dy && (!free(map, x + dx, y) || !free(map, x, y + dy))) continue; // no corner cutting
      const ni = idx(nx, ny); if (closed.has(ni)) continue;
      const ng = g0 + cost; if (ng < (gScore.get(ni) ?? 1e9)) { gScore.set(ni, ng); from.set(ni, ci); open.push(ng + hf(nx, ny), [nx, ny]); }
    }
  }
  NAV.spent += nodes;
  let path = null;
  if (found) {
    const raw = []; let ci = idx(t[0], t[1]); const si = idx(s[0], s[1]);
    while (ci !== si) { raw.push({ x: (ci % w) * TS + TS / 2, y: ((ci / w) | 0) * TS + TS / 2 }); ci = from.get(ci); }
    raw.reverse(); path = pull(map, sx, sy, raw);
  } else NAV.fails++;
  if (cache.size > 160) cache.clear();
  cache.set(key, { t: now, p: path });
  return path && path.map(q => ({ ...q }));
}

/** string pulling: drop waypoints that are directly reachable from an earlier one (keeps the path short and smooth) */
function pull(map, sx, sy, raw) {
  if (raw.length < 2) return raw;
  const out = []; let ax = sx, ay = sy, i = 0;
  while (i < raw.length) {
    let j = raw.length - 1; while (j > i && !hasLOS(map, ax, ay, raw[j].x, raw[j].y)) j--;
    out.push(raw[j]); ax = raw[j].x; ay = raw[j].y; i = j + 1;
  }
  return out;
}

/**
 * Steering helper. Keeps `e.path` toward (gx,gy), repathing at most every `every` seconds; returns the point to walk to
 * (the goal itself if there is clear line of sight, the next waypoint if a path exists) or null if there is none.
 */
export function steerTo(map, e, gx, gy, now, every = 0.7) {
  if (hasLOS(map, e.x, e.y, gx, gy)) { e.path = null; return { x: gx, y: gy, direct: true }; }
  const gk = (gx / TS | 0) + ',' + (gy / TS | 0);
  if (!e.path || e.pathGoal !== gk && now >= (e.pathT || 0) || now >= (e.pathT || 0) + every * 3) {
    if (now >= (e.pathT || 0)) {
      const p = findPath(map, e.x, e.y, gx, gy, now); e.pathT = now + every + (((e.x * 7 + e.y * 13) | 0) % 10) * 0.02;
      if (p !== undefined) { e.path = p; e.pathGoal = gk; }
    }
  }
  if (!e.path || !e.path.length) return null;
  while (e.path.length && Math.hypot(e.path[0].x - e.x, e.path[0].y - e.y) < 5) e.path.shift();
  return e.path.length ? { x: e.path[0].x, y: e.path[0].y, direct: false } : null;
}

/** deterministic-friendly random floor point near (x,y): uses the caller's rng; returns {x,y} on a free tile or null */
export function floorNear(map, x, y, rad, rnd) {
  for (let i = 0; i < 8; i++) { const a = rnd() * 6.2832, r = rad * (0.4 + rnd() * 0.6), px = x + Math.cos(a) * r, py = y + Math.sin(a) * r; if (free(map, Math.floor(px / TS), Math.floor(py / TS)) && hasLOS(map, x, y, px, py)) return { x: px, y: py }; }
  return null;
}
