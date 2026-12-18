// Performance layer (WP6b): adaptive quality driven by measured frame cost, interpolated rendering between fixed sim steps,
// debug overlay (fps / entities / particles / draw calls / frame graph), admin QA hooks. Installed once from main.js; it wraps
// Game.prototype.{step,frame,render,applySettings,setupAdmin} so game logic files stay untouched.
//
// Settings read (all optional, defaults shown): quality 'high'|'medium'|'low', adaptiveQuality true, interpolate true,
// lighting true, debugOverlay false.  Runtime state lives in `g.perf` ({ level, offset, lowEnd, noLight, weatherMul, ... }).
const STEP = 1 / 60;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

/** Quality ladder. Level 0-2 equal the three menu qualities (glue.js caps were 40/26/14 effects); level 3 is the emergency floor. */
export const LEVELS = [
  { name: 'high', maxFx: 40, maxParts: 900, glow: true, weatherMul: 1, noLight: false },
  { name: 'medium', maxFx: 26, maxParts: 650, glow: true, weatherMul: 0.6, noLight: false },
  { name: 'low', maxFx: 14, maxParts: 400, glow: false, weatherMul: 0.3, noLight: false },
  { name: 'minimum', maxFx: 8, maxParts: 200, glow: false, weatherMul: 0, noLight: true },
];
/** Phone ladder (same names): fewer effects / particles, hard cap ~300 live particles, weather thinned early. Used when g.mob.mobile (src/game/mobileperf.js). */
export const MOBILE_LEVELS = [
  { name: 'high', maxFx: 18, maxParts: 300, glow: true, weatherMul: 0.5, noLight: false },
  { name: 'medium', maxFx: 12, maxParts: 200, glow: false, weatherMul: 0.3, noLight: false },
  { name: 'low', maxFx: 8, maxParts: 120, glow: false, weatherMul: 0.15, noLight: true },
  { name: 'minimum', maxFx: 5, maxParts: 70, glow: false, weatherMul: 0, noLight: true },
];
export const BASE_LEVEL = { high: 0, medium: 1, low: 2 };

/**
 * Pure hysteresis controller (unit-tested without a browser). Feed one sample per rendered frame: workMs = CPU ms spent in
 * sim+render, intervalMs = time since the previous frame. Every `windowN` frames it compares the window averages with the
 * thresholds: `downWin` consecutive slow windows => offset+1 (lower quality); `upWin` consecutive fast windows => offset-1.
 */
export class QualityController {
  constructor(o = {}) {
    this.o = { windowN: 45, workHi: 11, intHi: 24, workLo: 6, intLo: 18.5, downWin: 2, upWin: 8, maxOffset: 3, stallMs: 250, ...o };
    this.offset = 0; this.n = 0; this.sw = 0; this.si = 0; this.slow = 0; this.fast = 0; this.changes = 0;
  }
  push(workMs, intervalMs) {
    if (!(workMs >= 0) || intervalMs > this.o.stallMs) return 0; // tab switch / debugger stall: not a quality signal
    const o = this.o; this.sw += workMs; this.si += intervalMs; if (++this.n < o.windowN) return 0;
    const w = this.sw / this.n, i = this.si / this.n; this.n = 0; this.sw = 0; this.si = 0;
    if (w > o.workHi || i > o.intHi) { this.fast = 0; if (++this.slow >= o.downWin && this.offset < o.maxOffset) { this.slow = 0; this.offset++; this.changes++; return 1; } if (this.slow >= o.downWin) this.slow = 0; return 0; }
    this.slow = 0; if (w < o.workLo && i < o.intLo) { if (++this.fast >= o.upWin && this.offset > 0) { this.fast = 0; this.offset--; this.changes++; return -1; } if (this.fast >= o.upWin) this.fast = 0; } else this.fast = 0;
    return 0;
  }
  reset() { this.offset = 0; this.n = 0; this.sw = 0; this.si = 0; this.slow = 0; this.fast = 0; }
}

/** ring buffer of recent per-frame numbers with cheap stats (no per-frame allocation) */
export class Ring {
  constructor(n = 240) { this.a = new Float32Array(n); this.n = 0; this.i = 0; this.tmp = new Float32Array(n); }
  push(v) { this.a[this.i] = v; this.i = (this.i + 1) % this.a.length; if (this.n < this.a.length) this.n++; }
  stats() {
    const n = this.n; if (!n) return { samples: 0, avg: 0, p95: 0, max: 0 }; const t = this.tmp.subarray(0, n); let s = 0, mx = 0; for (let k = 0; k < n; k++) { const v = this.a[k]; t[k] = v; s += v; if (v > mx) mx = v; }
    t.sort(); return { samples: n, avg: s / n, p95: t[Math.min(n - 1, Math.floor(n * 0.95))], max: mx };
  }
}

// ---- interpolation ---------------------------------------------------------------------------------------------------
const SNAP2 = 40 * 40; // moved farther than this per step => teleport/knockback snap, do not smear
function lists(g) { return [g.monsters, g.minions, g.projectiles, g.drops, g.npcs, g.advNpcs, g._ghosts]; }
function snapOne(e) { e._px = e.x; e._py = e.y; }
export function snapshotPositions(g) {
  if (g.player) snapOne(g.player); if (g.mercenary?.ent) snapOne(g.mercenary.ent); if (g.cam) { g.cam._px = g.cam.x; g.cam._py = g.cam.y; }
  for (const L of lists(g)) if (L) for (let i = 0; i < L.length; i++) snapOne(L[i]);
}
function lerpOne(e, a) {
  e._ip = false; if (e._px === undefined) return; const dx = e.x - e._px, dy = e.y - e._py; if (dx * dx + dy * dy > SNAP2 || (dx === 0 && dy === 0)) return;
  e._ox = e.x; e._oy = e.y; e.x = e._px + dx * a; e.y = e._py + dy * a; e._ip = true;
}
function unlerpOne(e) { if (e._ip) { e.x = e._ox; e.y = e._oy; e._ip = false; } }
export function applyInterpolation(g, a) {
  if (g.player) lerpOne(g.player, a); if (g.mercenary?.ent) lerpOne(g.mercenary.ent, a);
  const c = g.cam; if (c) { c._ip = false; if (c._px !== undefined) { const dx = c.x - c._px, dy = c.y - c._py; if (dx * dx + dy * dy <= SNAP2 && (dx || dy)) { c._ox = c.x; c._oy = c.y; c.x = c._px + dx * a; c.y = c._py + dy * a; c._ip = true; } } }
  for (const L of lists(g)) if (L) for (let i = 0; i < L.length; i++) lerpOne(L[i], a);
}
export function restoreInterpolation(g) {
  if (g.player) unlerpOne(g.player); if (g.mercenary?.ent) unlerpOne(g.mercenary.ent); if (g.cam) unlerpOne(g.cam);
  for (const L of lists(g)) if (L) for (let i = 0; i < L.length; i++) unlerpOne(L[i]);
}

// ---- level application -----------------------------------------------------------------------------------------------
export function levelFor(settings, offset, lowEnd) {
  const base = BASE_LEVEL[settings.quality] ?? 0; return clamp(lowEnd ? 3 : base + (settings.adaptiveQuality === false ? 0 : offset), 0, LEVELS.length - 1);
}
function applyLevel(g) {
  const p = g.perf, L = levelFor(g.settings, p.ctl.offset, p.lowEnd), d = (g.mob?.mobile ? MOBILE_LEVELS : LEVELS)[L]; p.level = L; p.name = d.name; p.noLight = d.noLight; p.weatherMul = d.weatherMul;
  if (g.fxm) { g.fxm.maxFx = d.maxFx; g.fxm.maxParts = d.maxParts; g.fxm.glow = d.glow && g.settings.glow !== false; }
  p.offset = p.ctl.offset;
  // hi-res backing store: the classic pixel canvas is used for quality 'low' / low-end, and sticky once the adaptive controller has hit its floor (no flip-flopping between looks)
  if (p.ctl.offset >= p.ctl.o.maxOffset && !g._stickyStd && g.S > 1) g._stickyStd = true;
  // graded step-down before the pixel-canvas floor: from the second adaptive step the backing store is capped at half the device scale (largest divisor of it, so pixels stay even): 6 -> 3, 4 -> 2, 3 -> 1; floor => 1
  g._sCap = p.ctl.offset >= 2 ? 0.5 : 0;
  if (typeof g.pickBackingScale === 'function' && g.canvas && g.W && g.S !== g.pickBackingScale(g.W, g.H, g.scale)) g.resizeView(g.W, g.H, g.scale);
}

// ---- debug overlay ---------------------------------------------------------------------------------------------------
function drawOverlay(g) {
  const p = g.perf, ctx = g.ctx, W = g.W, H = g.H; if (!ctx || !p) return; const w = p.work.stats(), iv = p.interval.stats(), fx = g.fxm;
  const fps = iv.avg > 0 ? 1000 / iv.avg : 0; const vis = g.monsters.reduce((n, m) => n + (m.dead ? 0 : 1), 0);
  const lines = [
    `FPS ${fps.toFixed(0)}  frame ${iv.avg.toFixed(1)}ms  work ${w.avg.toFixed(1)}/${w.p95.toFixed(1)}p95/${w.max.toFixed(0)}max ms`,
    `quality ${p.name} (L${p.level}${p.offset ? ' adapt+' + p.offset : ''}${p.lowEnd ? ' lowEnd' : ''})  interp ${g.settings.interpolate !== false ? 'on' : 'off'}  light ${p.noLight || g.settings.lighting === false ? 'off' : 'on'}`,
    `mon ${vis}/${g.monsters.length}  minion ${g.minions.length}  proj ${g.projectiles.length}  drops ${g.drops.length}  props ${g.map?.props?.length ?? 0}  floats ${g.floats?.length ?? 0}`,
    `particles ${fx.parts.length}/${fx.maxParts} (drawn ${fx.stats.drawn})  fx ${fx.list.length}/${fx.maxFx}  pool ${fx.free.length}`,
    `draw calls ${g.lastDrawCalls ?? '-'}  canvas ${W}x${H} x${(g.scale || 1).toFixed?.(2)}  map ${g.mapDef?.id ?? ''}`,
  ];
  // graph on the pixel canvas: last 120 frames of CPU work, bars; lines at 16.7ms and 33ms
  const n = 120, gx = 4, gy = H - 4, gh = 36, a = p.work.a, len = p.work.a.length, head = p.work.i, cnt = p.work.n;
  ctx.save(); ctx.globalAlpha = 0.55; ctx.fillStyle = '#000'; ctx.fillRect(gx - 1, gy - gh - 1, n + 2, gh + 2); ctx.globalAlpha = 1;
  for (let k = 0; k < Math.min(n, cnt); k++) { const v = a[(head - 1 - k + len * 2) % len], h = Math.min(gh, Math.round(v * gh / 40)); ctx.fillStyle = v > 33 ? '#ff4a4a' : v > 16.7 ? '#ffd84a' : '#4aff7a'; ctx.fillRect(gx + n - 1 - k, gy - h, 1, h); }
  ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(gx, gy - Math.round(16.7 * gh / 40), n, 1); ctx.fillRect(gx, gy - Math.round(33 * gh / 40), n, 1); ctx.restore();
  const tc = g.tcv; if (tc) { const x = tc.getContext('2d'), k = tc.width / W; x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.font = `${(6.5 * k).toFixed(1)}px monospace`; x.textAlign = 'left'; x.textBaseline = 'alphabetic'; x.globalAlpha = 0.6; x.fillStyle = '#000'; x.fillRect(2 * k, 2 * k, 232 * k, (lines.length * 8 + 2) * k); x.globalAlpha = 1; x.fillStyle = '#9fffb0'; lines.forEach((t, i) => x.fillText(t, 4 * k, (9 + i * 8) * k)); x.restore(); }
  p.overlayLines = lines;
}

/** phone thresholds: the aim is a steady 30+ fps (not 60): step down when a frame costs > 22 ms of CPU / the average interval is > 40 ms (< 25 fps), step back up only well below that */
export const MOBILE_CTL = { windowN: 40, workHi: 20, intHi: 38, workLo: 10, intLo: 26, downWin: 2, upWin: 10, stallMs: 900 };
function initPerf(g) {
  if (g._perfInit) return; g._perfInit = true;
  g.perf = { ctl: new QualityController(g.mob?.mobile ? MOBILE_CTL : {}), work: new Ring(240), interval: new Ring(240), level: 0, name: 'high', offset: 0, noLight: false, weatherMul: 1, lowEnd: false, lastT: 0, simMs: 0, renderMs: 0, changes: 0 };
  if (typeof window !== 'undefined') {
    window.__perf = g.perf;
    addEventListener('keydown', e => { if (e.code === 'F4' && g.state === 'play') { e.preventDefault(); g.settings.debugGrid = !g.settings.debugGrid; } if (e.code === 'F3' && g.state === 'play') { e.preventDefault(); g.settings.debugOverlay = !g.settings.debugOverlay; g.diag = g.diag || {}; g.diag.graph = !!g.settings.debugOverlay; g.saves?.saveSettings?.(g.settings); } });
  }
  applyLevel(g);
}

export function installPerf(G) {
  const P = G.prototype, now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
  const step0 = P.step, frame0 = P.frame, render0 = P.render, apply0 = P.applySettings, admin0 = P.setupAdmin;

  P.step = function (dt) { if (this.settings.interpolate !== false && this.map) snapshotPositions(this); return step0.call(this, dt); };
  P.frame = function (dtMs) { initPerf(this); const t = now(); const r = frame0.call(this, dtMs); this.perf.simMs = now() - t; return r; };
  P.applySettings = function () {
    const r = apply0.apply(this, arguments); if (!this._perfInit) initPerf(this); this.perf.ctl.reset(); if (this.settings.adaptiveQuality === false) this.perf.ctl.offset = 0; applyLevel(this);
    if (this.settings.debugOverlay) { this.diag = this.diag || {}; this.diag.graph = true; } return r;
  };
  P.render = function () {
    initPerf(this); const pf = this.perf, t0 = now(); let ip = false;
    if (this.settings.interpolate !== false && this.state === 'play' && !this.paused && this.map && !(this.hitStopT > 0)) { applyInterpolation(this, clamp(this.acc / STEP, 0, 1)); ip = true; }
    this.fxm.stats.drawn = 0;
    try { render0.call(this); } finally { if (ip) restoreInterpolation(this); }
    const t1 = now(); pf.renderMs = t1 - t0; const work = pf.renderMs + pf.simMs; pf.simMs = 0; const iv = pf.lastT ? t0 - pf.lastT : 0; pf.lastT = t0;
    pf.work.push(work); if (iv > 0 && iv < 250) pf.interval.push(iv);
    if (this.settings.adaptiveQuality !== false && !pf.lowEnd) { const ch = pf.ctl.push(work, iv || work); if (ch) { pf.changes++; applyLevel(this); this.emit?.('perfLevel', pf.level); } }
    if (this.settings.debugOverlay) drawOverlay(this);
  };
  P.perfStats = function () { const p = this.perf; if (!p) return { samples: 0 }; const w = p.work.stats(), i = p.interval.stats(); return { fps: i.avg ? +(1000 / i.avg).toFixed(1) : 0, workAvgMs: +w.avg.toFixed(2), workP95Ms: +w.p95.toFixed(2), workMaxMs: +w.max.toFixed(1), samples: w.samples, level: p.level, quality: p.name, adaptiveOffset: p.offset, lowEnd: p.lowEnd, levelChanges: p.changes, interpolate: this.settings.interpolate !== false }; };
  P.setLowEnd = function (on) { initPerf(this); this.perf.lowEnd = !!on; this.lowEnd = !!on; applyLevel(this); return { lowEnd: !!on, level: this.perf.level, quality: this.perf.name }; };

  P.setupAdmin = function () {
    const r = admin0.apply(this, arguments), ctx = this.adminCtx, g = this; if (!ctx) return r; initPerf(g);
    ctx.lowEndMode = on => g.setLowEnd(on);
    const fg = ctx.frameGraph; ctx.frameGraph = b => { g.settings.debugOverlay = !!b; g.diag = g.diag || {}; g.diag.graph = !!b; const o = fg ? fg(b) : {}; return { ...o, overlay: !!b, perf: g.perfStats() }; };
    ctx.debugOverlay = b => ctx.frameGraph(b);
    ctx.particleCount = () => ({ live: g.fxm.parts.length, cap: g.fxm.maxParts, drawnLastFrame: g.fxm.stats.drawn, pooledFree: g.fxm.free.length, effects: g.fxm.list.length, effectCap: g.fxm.maxFx });
    ctx.renderStats = () => { g.diag = g.diag || {}; const had = g.diag.graph; g.diag.graph = true; return { drawCalls: g.lastDrawCalls ?? null, drawCallsNote: had ? undefined : 'sampling enabled; call again after one frame', canvas: [g.W, g.H], scale: g.scale, entities: { monsters: g.monsters.length, minions: g.minions.length, projectiles: g.projectiles.length, drops: g.drops.length, props: g.map?.props?.length ?? 0 }, perf: g.perfStats() }; };
    ctx.assetCache = () => (g.art?.stats ? g.art.stats() : { error: 'art.stats unavailable' });
    return r;
  };
}
