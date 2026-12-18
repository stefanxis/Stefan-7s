// Deterministic overhead-label stacking for bots, NPCs and monsters (pure logic, no canvas).
// Candidates are placed greedily in priority order; each takes the lowest row (a stack of `h`-tall slots going up) that does not
// overlap an already placed label. Hysteresis: a label only drops to a lower row after HOLD seconds of that row being free, and a
// hide/show flip is held for HIDE_HOLD seconds, so labels do not jitter when entities move past each other.
// cand: { o: entity (receives _lblDy / _lblHide state), x, y (screen anchor: top of the label block), w, h, prio (lower = more important), force }
export const MAX_ROWS = 4, HOLD = 0.5, HIDE_HOLD = 0.35, CROWD = 7, KEEP = 10;

export function placeLabels(cands, time, opt = {}) {
  const maxRows = opt.maxRows ?? MAX_ROWS, crowd = opt.crowd ?? CROWD, keep = opt.keep ?? KEEP;
  const list = cands.slice().sort((a, b) => (a.prio - b.prio) || (a.key > b.key ? 1 : a.key < b.key ? -1 : 0));
  const crowded = list.length > crowd, placed = [];
  const hit = (x, y, w, h) => placed.some(p => Math.abs(p.x - x) < (p.w + w) / 2 && Math.abs(p.y - y) < (p.h + h) / 2);
  list.forEach((c, i) => {
    const o = c.o, cx = c.x, w = c.w, h = c.h, y0 = c.y;
    const free = r => !hit(cx, y0 - r * h, w, h);
    let rmin = 0; while (rmin <= maxRows && !free(rmin)) rmin++;
    let hide = !c.force && (rmin > maxRows || (crowded && i >= keep));
    let r = Math.min(rmin, maxRows);
    if (!hide) {
      const prev = o._lblRow;
      if (prev !== undefined && r < prev && time < (o._lblRowT || 0) && prev <= maxRows && free(prev)) r = prev; // hold the old row a moment before dropping
      else if (r !== prev) o._lblRowT = time + HOLD;
      o._lblRow = r;
    }
    const was = !!o._lblHide;
    if (hide !== was) { if (time < (o._lblHideT || 0)) hide = was; else o._lblHideT = time + HIDE_HOLD; }
    o._lblHide = hide;
    if (hide) { o._lblDy = 0; return; }
    o._lblDy = r ? -r * h : 0;
    placed.push({ x: cx, y: y0 - r * h, w, h });
  });
}

/** priority value: party/targeted first, then nearest to the player (distance in px) */
export function labelPrio({ party, targeted, dist, bias = 0 }) { return (party ? 0 : targeted ? 1 : 2 + bias) + Math.min(0.999, dist / 1500); }
