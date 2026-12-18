// Renderer: ground cache, y-sorted entities, telegraphs, pixelfx layers, lighting, weather, damage text.
import { HIDDEN_PAL, hiddenFormDef } from '../art/sprite-boss.js';
import { projectileDraw } from '../vfx/skillvfx.js';
import { mkCanvas } from '../core/canvas.js';
import { rng, hashStr } from '../core/rng.js';
import { TS, C, blocked } from './worldgen.js';
import { findPath } from './nav.js';
import { frameRect } from '../art/sprites.js';
import { hiFrameRect } from '../art/custom-sheets.js';
import { genderOf } from '../art/gender.js';
import { EL_COLOR, STATUS_COLORS } from './combat.js';
import { getGameData } from '../systems/data.js';
import { placeLabels, labelPrio } from '../systems/labelstack.js';
import * as PF from '../art/pixfont.js';

const AMBIENT = { city: 0, forest: 0, desert: 0, snow: 0, swamp: 0.1, volcano: 0.08, ruins: 0.08, crypt: 0.28, hell: 0.2, heaven: 0, cave: 0.26, coast: 0 };
const WEATHER = { snow: 'snow', volcano: 'ash', hell: 'ash', swamp: 'fog', forest: 'leaf', heaven: 'mote', crypt: 'dust', cave: 'dust', desert: 'dust' };

export function frameIndex(meta, anim, t) {
  const a = meta.anims[anim] || meta.anims.idle; const f = Math.floor(t * a.fps);
  return { a, f: a.loop ? f % a.frames : Math.min(a.frames - 1, f) };
}
// Hi-res class art: when the main canvas backing store is S x the world size (resizeView) and a sheet carries meta.hi, its frames are drawn from the smooth
// atlas (destination in world units, smoothing on, feet pivot unchanged) instead of the 64px pixel cell. Everything else keeps nearest-neighbour pixels.
let HI_ON = false, HI_S = 1;
export function setHiDraw(on, S) { HI_ON = !!on; HI_S = S || 1; }
function hiWhite(meta) { const h = meta.hi; if (h._white) return h._white; const w = h.src.width, hh = h.src.height, c = mkCanvas(w, hh), x = c.getContext('2d'); x.drawImage(h.src, 0, 0); x.globalCompositeOperation = 'source-atop'; x.fillStyle = '#fff'; x.fillRect(0, 0, w, hh); return (h._white = c); }
export function drawSprite(ctx, sheet, dir, anim, t, x, y, flip, o = {}) {
  const meta = sheet.meta; const { f } = frameIndex(meta, anim, t); const pv = meta.pivot || { x: meta.fw / 2, y: meta.fh - 3 };
  if (HI_ON && meta.hi && !o.tint) {
    const r = hiFrameRect(meta, dir, anim, f), S = HI_S;
    ctx.save(); ctx.translate(Math.round(x * S) / S, Math.round(y * S) / S); if (flip) ctx.scale(-1, 1); if (o.alpha != null) ctx.globalAlpha = o.alpha;
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = S >= 3 ? 'low' : 'high'; // atlas is 3 px per world unit: 1:1 or upscale needs only bilinear, a real downscale (S<3) gets the high-quality filter
    ctx.drawImage(o.white ? hiWhite(meta) : meta.hi.src, r.sx, r.sy, r.sw, r.sh, -pv.x, -pv.y, meta.fw, meta.fh); ctx.restore(); return;
  }
  const r = frameRect(meta, dir, anim, f);
  ctx.save(); ctx.translate(Math.round(x), Math.round(y)); if (flip) ctx.scale(-1, 1); if (o.alpha != null) ctx.globalAlpha = o.alpha;
  const src = o.white ? whiteVariant(sheet) : o.tint ? sheet.tinted(o.tint) : sheet.canvas;
  ctx.drawImage(src, r.sx, r.sy, r.sw, r.sh, Math.round(-pv.x), Math.round(-pv.y), r.sw, r.sh); ctx.restore();
}
function whiteVariant(sheet) { // lazily built hit-flash silhouette
  if (sheet._white) return sheet._white; const c = mkCanvas(sheet.canvas.width, sheet.canvas.height), x = c.getContext('2d'); x.drawImage(sheet.canvas, 0, 0); x.globalCompositeOperation = 'source-atop'; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); return (sheet._white = c);
}

let _glow = null; // one prebuilt soft-light sprite replaces a createRadialGradient per light per frame (no per-frame gradient allocations)
function glowSprite() {
  if (_glow) return _glow; const c = mkCanvas(128, 128), x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 64 * 0.15, 64, 64, 64);
  g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return (_glow = c);
}

// Colour grading baked ONCE into sprite sheets / tilesets / props (instead of the per-frame CSS filter on #game, which is costly on phone GPUs/WebViews):
// same saturate/brightness/contrast as the `vivid` CSS look. Only phones with vivid off use it (g.gradeOn()); WebViews without canvas filter simply skip it.
const GRADE = 'saturate(1.32) brightness(1.1) contrast(1.05)', gradeMemo = new WeakMap();
function gradeCanvas(src) {
  if (!src || !src.width) return src; let c = gradeMemo.get(src); if (c) return c;
  try { c = mkCanvas(src.width, src.height); const x = c.getContext('2d'); if (!('filter' in x)) return src; x.filter = GRADE; x.drawImage(src, 0, 0); x.filter = 'none'; } catch (e) { c = src; }
  gradeMemo.set(src, c); return c;
}
export function installRender(G) {
  const P = G.prototype;
  P.gradeOn = function () { return !!(this.mob?.mobile && this.settings?.vivid === false && this.settings?.grade !== false); };
  P.setupArt = function (art) { this.art = art; this.sheets = {}; this.propCache = {}; this.hasProp = k => art.hasProp ? art.hasProp(k) : true; };
  P.sheet = function (kind, key, def) {
    const k = kind + ':' + key; if (this.sheets[k]) return this.sheets[k];
    let s; try { s = kind === 'char' ? this.art.char(key.split('|')[0], def) : kind === 'boss' ? this.art.boss(def) : kind === 'npc' ? this.art.npc(def) : this.art.monster(def); } catch (e) { console.warn('sheet fail', k, e); s = null; }
    if (s && kind !== 'boss' && this.gradeOn() && s.canvas && !s._graded) { s = { ...s, canvas: gradeCanvas(s.canvas), _graded: true, _white: undefined, _t: undefined }; }
    if (s) { s.tinted = col => { s._t = s._t || {}; if (!s._t[col]) { const c = mkCanvas(s.canvas.width, s.canvas.height), x = c.getContext('2d'); x.drawImage(s.canvas, 0, 0); x.globalCompositeOperation = 'source-atop'; x.fillStyle = col; x.fillRect(0, 0, c.width, c.height); s._t[col] = c; } return s._t[col]; }; }
    return (this.sheets[k] = s);
  };
  P.charSheet = function () { const c = this.char; const gd = genderOf(c), key = c.cls + '|' + c.sin + '|' + (this.weaponType || '') + '|' + gd; if (this._csKey !== key) { this._csKey = key; this._cs = this.sheet('char', key, { sin: c.sin, weaponType: this.weaponType, gender: gd, seed: hashStr(c.name || 'x') }); } return this._cs; };
  P.buildMapArt = function () {
    const m = this.map, def = this.mapDef; let ts = this.art.tileset(def.biome, def.seed || hashStr(def.id)); if (this.gradeOn() && ts && ts.canvas) ts = { ...ts, canvas: gradeCanvas(ts.canvas) }; this.tileset = ts; this.tsInfo = ts;
    // ground is painted lazily in 32x32-tile chunks (512px canvases, LRU-capped) so a 400x300-tile field never allocates a 6400x4800 canvas
    const idx = ts.index || {}; const cols = ts.cols || 16; const tsz = ts.tileSize || 16, CH = 32;
    const pick = (arr, v) => (arr && arr.length ? arr[v % arr.length] : null);
    this.ground = { chunks: new Map(), n: 0 };
    this.paintChunk = (kx, ky) => {
      const cv = mkCanvas(CH * TS, CH * TS), x = cv.getContext('2d'); x.imageSmoothingEnabled = false;
      const draw = (n, tx, ty) => { if (n == null) return; x.drawImage(ts.canvas, (n % cols) * tsz, ((n / cols) | 0) * tsz, tsz, tsz, (tx - kx * CH) * TS, (ty - ky * CH) * TS, TS, TS); };
      const x0 = kx * CH, y0 = ky * CH, x1 = Math.min(m.w, x0 + CH), y1 = Math.min(m.h, y0 + CH);
      for (let ty = y0; ty < y1; ty++) for (let tx = x0; tx < x1; tx++) {
        const i = tx + ty * m.w, c = m.cls[i], v = m.vr[i]; let n;
        draw(pick(idx.floor, v), tx, ty);
        if (c === C.WALL) { const below = ty + 1 < m.h ? m.cls[i + m.w] : C.WALL; n = below === C.WALL ? pick(idx.wallTop, v) : pick(idx.wall, v); }
        else if (c === C.WATER) n = pick(idx.water, v); else if (c === C.LAVA) n = pick(idx.lava, v);
        else if (c === C.PATH) n = pick(idx.path, v); else if (c === C.DOOR) n = pick(idx.door, v) ?? pick(idx.path, v); else if (c === C.ACCENT) n = pick(idx.accent, v); else n = (v === 3 || v === 6) ? pick(idx.floorAlt, v) : null;
        draw(n, tx, ty);
      }
      x.fillStyle = 'rgba(0,0,0,0.18)'; for (let ty = Math.max(1, y0); ty < y1; ty++) for (let tx = x0; tx < x1; tx++) { const i = tx + ty * m.w; if (m.cls[i] !== C.WALL && m.cls[i - m.w] === C.WALL) x.fillRect((tx - x0) * TS, (ty - y0) * TS, TS, 3); }
      return cv;
    };
    this.drawGround = (ctx, cx, cy, W, H) => {
      const G = this.ground, kx0 = Math.max(0, Math.floor(cx / (CH * TS))), ky0 = Math.max(0, Math.floor(cy / (CH * TS))), kx1 = Math.min(Math.ceil(m.w / CH) - 1, Math.floor((cx + W) / (CH * TS))), ky1 = Math.min(Math.ceil(m.h / CH) - 1, Math.floor((cy + H) / (CH * TS)));
      for (let ky = ky0; ky <= ky1; ky++) for (let kx = kx0; kx <= kx1; kx++) {
        const key = kx + ky * 1000; let c = G.chunks.get(key); if (!c) { c = { cv: this.paintChunk(kx, ky), t: 0 }; G.chunks.set(key, c); if (G.chunks.size > 40) { let oldest = null; for (const [k, v] of G.chunks) if (!oldest || v.t < oldest[1].t) oldest = [k, v]; if (oldest && oldest[0] !== key) G.chunks.delete(oldest[0]); } }
        c.t = ++G.n; ctx.drawImage(c.cv, kx * CH * TS - cx, ky * CH * TS - cy);
      }
    };
    this.ambient = AMBIENT[def.biome] ?? 0; this.weatherKind = def.weather || WEATHER[def.biome] || null; this.wx = []; const WR = rng(7); for (let i = 0; i < 70; i++) this.wx.push({ x: WR() * 500, y: WR() * 300, s: 0.5 + WR(), p: WR() * 6.28 });
    this.lightCv = mkCanvas(this.W, this.H);
  };
  /** Backing-store scale S (device px per world px). S = 1 is the classic low-res canvas CSS-upscaled with nearest neighbour; with S > 1 the canvas is S x larger, render() applies
   *  setTransform(S,0,0,S,0,0) so all world-unit drawing is unchanged (pixel assets stay crisp: smoothing off, integer positions) while hi-res class sprites show their full detail. */
  P.pickBackingScale = function (w, h, scale) {
    if (this.settings?.charDetail === 'standard' || this.settings?.quality === 'low' || this.lowEnd || this._stickyStd || (typeof window === 'undefined')) return 1; // low quality / low-end / adaptive emergency => classic pixel canvas
    // device px per world px (sp) is an integer (see presentation.js resize). S = sp makes the canvas device-resolution (every world pixel stays an exact sp x sp block); otherwise the largest
    // divisor of sp that fits the pixel budget (~6.2 Mpx), so CSS upscaling stays an integer factor and pixel art never gets uneven rows/columns.
    const dpr = window.devicePixelRatio || 1, sp = Math.max(1, Math.round(scale * dpr)); let S = sp;
    const cap = this._sCap ? Math.max(1, Math.floor(sp * this._sCap)) : sp; // adaptive step-down: _sCap = fraction of device scale (perf.js)
    while (S > 1 && (sp % S !== 0 || S > cap || w * h * S * S > (this.bkBudget || 6.2e6))) S--;
    return S;
  };
  P.resizeView = function (w, h, scale) {
    this.W = w; this.H = h; this.scale = scale; const S = this.S = this.pickBackingScale(w, h, scale);
    this.canvas.width = Math.round(w * S); this.canvas.height = Math.round(h * S); this.canvas.style.width = Math.min(w * scale, innerWidth) + 'px'; this.canvas.style.height = Math.min(h * scale, innerHeight) + 'px'; // never wider than the viewport (ceil() rounding made it 1px too big)
    this.fxm.resize(w, h); this.lightCv = mkCanvas(w, h); this.ctx = this.canvas.getContext('2d'); this.ctx.imageSmoothingEnabled = false; setHiDraw(S > 1, S);
    this.setupCrispText(); this.canvasRect = this.canvas.getBoundingClientRect();
  };
  // Text is drawn on a second canvas at full device resolution so labels/damage numbers stay sharp (the pixel canvas is upscaled).
  P.setupCrispText = function () {
    const ctx = this.ctx, dpr = window.devicePixelRatio || 1;
    if (!this.tcv) { this.tcv = document.createElement('canvas'); this.tcv.id = 'gtext'; this.tcv.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none;display:block'; this.canvas.parentNode?.insertBefore(this.tcv, this.canvas.nextSibling); }
    // mobile: the text layer is capped (this.textK = text px per world px, an integer divisor of the device scale) and CSS-upscaled with nearest neighbour: 4x fewer pixels to clear/composite at dpr 3
    const tdpr = this.textK ? this.textK / this.scale : dpr; this.tcv.width = Math.round(this.W * this.scale * tdpr); this.tcv.height = Math.round(this.H * this.scale * tdpr); this.tcv.style.width = (this.W * this.scale) + 'px'; this.tcv.style.height = (this.H * this.scale) + 'px'; this.tcv.style.imageRendering = this.textK && tdpr < dpr - 0.01 ? 'pixelated' : '';
    this.tq = []; this.tqN = 0; const self = this, q = this.tq; ctx.fillText = (t, x, y) => { const e = q[self.tqN] || (q[self.tqN] = {}); self.tqN++; e.t = String(t); e.x = x; e.y = y; e.font = ctx.font; e.fill = ctx.fillStyle; e.al = ctx.textAlign; e.ga = ctx.globalAlpha; };
    // text metrics follow the pixel font (integer unit per device scale) so boxes sized from measureText fit the bitmap glyphs
    if (!ctx.__om) ctx.__om = ctx.measureText.bind(ctx); const om = ctx.__om; this.tk = this.tcv.width / this.W;
    ctx.measureText = t => { t = String(t); return PF.hasAll(t) ? { width: Math.max(0, PF.measureUnits(t) - 1) * pixUnit(ctx.font, self.tk) / self.tk } : om(t); };
  };
  const pixUnit = (font, k) => { const m = /(\d+(?:\.\d+)?)px/.exec(font); return Math.max(1, Math.round((m ? +m[1] : 8) * k / PF.UNITS - 0.1)); };
  P.flushText = function () {
    const tc = this.tcv; if (!tc) { this.tqN = 0; return; } if (!this.tqN && !this._tDirty) return; this._tDirty = this.tqN > 0; const x = tc.getContext('2d'), k = tc.width / this.W; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, tc.width, tc.height); x.textBaseline = 'alphabetic'; x.imageSmoothingEnabled = false;
    const fc = this._fontCache || (this._fontCache = new Map()); if (fc.k !== k) { fc.clear(); fc.k = k; } let lf = '', sf = '', un = 1;
    for (let i = 0, n = this.tqN; i < n; i++) {
      const q = this.tq[i]; x.globalAlpha = q.ga; if (q.font !== lf) { lf = q.font; sf = fc.get(lf); if (sf === undefined) { sf = { u: pixUnit(lf, k), f: lf.replace(/(\d+(?:\.\d+)?)px/, (m, n2) => Math.max(1, Math.round(n2 * k)) + 'px') }; fc.set(lf, sf); } }
      x.fillStyle = q.fill;
      // pixel bitmap font at an integer scale, no anti-aliasing; any missing glyph falls back to the vector font for that string
      if (PF.hasAll(q.t)) PF.drawPix(x, q.t, q.x * k, q.y * k, sf.u, q.al);
      else { x.font = sf.f; x.textAlign = q.al; x.fillText(q.t, Math.round(q.x * k), Math.round(q.y * k)); } // integer font size + whole device pixel position: vector glyphs never straddle pixels
    }
    x.globalAlpha = 1; this.tqN = 0;
  };
  P.propSprite = function (p) { const k = p.kind + ':' + (p.seed % 4); let s = this.propCache[k]; if (!s) { try { s = this.art.prop(p.kind, p.seed % 4 + 1); if (s && s.canvas && this.gradeOn()) s = { ...s, canvas: gradeCanvas(s.canvas) }; } catch (e) { s = { canvas: null }; } this.propCache[k] = s; } return s; };

  P.render = function () {
    const ctx = this.ctx, cam = this.cam, W = this.W, H = this.H; if (!this.map || !this.ground) return;
    const cx = Math.round(cam.x + cam.sx), cy = Math.round(cam.y + cam.sy);
    const S = this.S || 1; ctx.setTransform(S, 0, 0, S, 0, 0); ctx.imageSmoothingEnabled = false; ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#07050b'; ctx.fillRect(0, 0, W, H);
    this.drawGround(ctx, cx, cy, W, H);
    // animated tiles (cheap 2-frame shimmer)
    const idx = this.tsInfo.index || {}, ts = this.tsInfo, cols = ts.cols || 16, tsz = ts.tileSize || 16, ph = Math.floor(this.time * 2.5) % 2;
    if (ts.frameOffset) { const m = this.map, tx0 = Math.max(0, (cx / TS) | 0), ty0 = Math.max(0, (cy / TS) | 0), tx1 = Math.min(m.w - 1, ((cx + W) / TS) | 0), ty1 = Math.min(m.h - 1, ((cy + H) / TS) | 0); for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) { const i = tx + ty * m.w, c = m.cls[i]; if (c !== C.WATER && c !== C.LAVA) continue; const arr = idx[c === C.WATER ? 'water' : 'lava']; if (!arr || !arr.length) continue; const n = arr[m.vr[i] % arr.length] + (ph ? ts.frameOffset : 0); ctx.drawImage(ts.canvas, (n % cols) * tsz, ((n / cols) | 0) * tsz, tsz, tsz, tx * TS - cx, ty * TS - cy, TS, TS); } }
    this.drawFx(ctx, cam, 'back');
    this.drawDungeon(ctx, cx, cy);
    this.drawResonance(ctx, cx, cy);
    if (this.settings.showHitbox) this.drawHitboxes(ctx, cx, cy);
    if (this.settings.debugGrid) this.drawDebugGrid(ctx, cx, cy);
    this.drawTelegraphs(ctx, cx, cy);
    this.drawEntities(ctx, cx, cy);
    this.drawFx(ctx, cam, 'front');
    this.drawProjectiles(ctx, cx, cy);
    if (this.settings.lighting !== false && !this.perf?.noLight) this.drawLighting(ctx, cx, cy);
    this.drawWeather(ctx, cx, cy);
    this.drawFloats(ctx, cx, cy);
    if (this.flashHurt > 0 && this.settings.flashes > 0) { ctx.fillStyle = `rgba(255,0,0,${Math.min(0.35, this.flashHurt) * this.settings.flashes})`; ctx.fillRect(0, 0, W, H); }
    if (this.player.hp < this.player.maxHp * 0.25 && !this.player.dead) { const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.4, W / 2, H / 2, H * 0.85); g.addColorStop(0, 'rgba(120,0,0,0)'); g.addColorStop(1, `rgba(120,0,0,${0.35 + Math.sin(this.time * 6) * 0.1})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
    if (this.fadeT > 0) { ctx.fillStyle = `rgba(0,0,0,${Math.min(1, this.fadeT * 3)})`; ctx.fillRect(0, 0, W, H); }
    if (this.player.dead) { ctx.fillStyle = 'rgba(30,0,0,0.55)'; ctx.fillRect(0, 0, W, H); }
    this.flushText();
  };
  // Effects are drawn straight into the main context (no clear + full-screen composite of a second canvas): measured ~4 ms/frame saved in a busy fight.
  P.drawFx = function (ctx, cam, layer) {
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    if (this.settings.fxDirect === false) { this.fxm.render(cam.x + cam.sx, cam.y + cam.sy, layer); ctx.drawImage(this.fxm.canvas, 0, 0); return; }
    this.fxm.render(cam.x + cam.sx, cam.y + cam.sy, layer, ctx);
  };
  // Aliased (pixel-exact) ellipse: canvas arcs/ellipses are anti-aliased, which leaves semi-transparent edge pixels that look soft once the low-res canvas is upscaled.
  // filled: fillStyle spans; otherwise a 1px outline in `strokeStyle`. Centre/radii are snapped to whole game pixels. dash > 0 skips every other run of that many rows.
  const pxEll = (ctx, x, y, rx, ry, filled, dash = 0) => {
    x = Math.round(x); y = Math.round(y); rx = Math.max(1, Math.round(rx)); ry = Math.max(1, Math.round(ry)); const hwOf = (j) => Math.round(rx * Math.sqrt(Math.max(0, 1 - (j * j) / (ry * ry))));
    if (!filled) ctx.fillStyle = ctx.strokeStyle; let prev = -1;
    for (let j = -ry; j <= ry; j++) {
      const hw = hwOf(j); if (dash && ((j + ry) / dash | 0) % 2) { prev = hw; continue; }
      if (filled || j === -ry || j === ry) ctx.fillRect(x - hw, y + j, hw * 2 + 1, 1);
      else { const a = hwOf(j - (j > 0 ? 0 : 1)) , b = hwOf(j + (j > 0 ? 1 : 0)), lo = Math.min(hw, j > 0 ? b : a), hi = Math.max(hw, j > 0 ? b : a); const w = Math.max(1, hi - lo + (j === 0 ? 1 : 0)); ctx.fillRect(x - hi, y + j, w, 1); ctx.fillRect(x + lo, y + j, w, 1); }
      prev = hw;
    }
  };
  P.pxEll = pxEll;
  // shadows: the pixel-exact ellipse is rasterised once per radius and blitted (1 drawImage instead of ~2*ry fillRects per entity; identical pixels)
  const shCache = new Map();
  P.shadow = function (ctx, x, y, r) {
    const rx = Math.max(1, Math.round(r)), ry = Math.max(1, Math.round(r * 0.42)), k = rx * 64 + ry; let c = shCache.get(k);
    if (c === undefined) { try { c = mkCanvas(rx * 2 + 1, ry * 2 + 1); const cx = c.getContext('2d'); cx.fillStyle = 'rgba(0,0,0,0.32)'; pxEll(cx, rx, ry, rx, ry, true); } catch (e) { c = null; } if (shCache.size > 200) shCache.clear(); shCache.set(k, c); }
    if (c) { ctx.drawImage(c, Math.round(x) - rx, Math.round(y) - ry); return; }
    ctx.fillStyle = 'rgba(0,0,0,0.32)'; pxEll(ctx, x, y, r, r * 0.42, true);
  };

  P.drawEntities = function (ctx, cx, cy) {
    const W = this.W, H = this.H; const pool = this._elPool || (this._elPool = []); let n = 0; const list = this._elList || (this._elList = []);
    const add = (y, k, o) => { const e = pool[n] || (pool[n] = { y: 0, k: '', o: null }); e.y = y; e.k = k; e.o = o; list[n++] = e; };
    for (const pr of this.map.props) { if (pr.x - cx < -60 || pr.x - cx > W + 60 || pr.y - cy < -60 || pr.y - cy > H + 80) continue; add(pr.y, 'prop', pr); }
    for (const m of this.activeMonsters()) { if (m.x - cx < -70 || m.x - cx > W + 70 || m.y - cy < -70 || m.y - cy > H + 70) continue; add(m.y, 'mon', m); }
    for (const m of this.minions) add(m.y, 'mon', m);
    for (const nn of this.npcs) add(nn.y, 'npc', nn);
    this._dropLbl = []; for (const d of this.drops) add(d.y, 'drop', d);
    if (this.mercenary?.ent) add(this.mercenary.ent.y, 'merc', this.mercenary.ent);
    add(this.player.y, 'player', this.player);
    list.length = n; list.sort((a, b) => a.y - b.y);
    for (const g of this._gh || []) { const s = this.charSheet(); if (s) drawSprite(ctx, s, g.dir, 'dodge', g.f, g.x - cx, g.y - cy, g.flip, { alpha: g.t * 1.4 }); }
    this.placeOverheadLabels(list, ctx, cx, cy);
    for (const e of list) {
      if (e.k === 'prop') this.drawProp(ctx, e.o, cx, cy);
      else if (e.k === 'mon') this.drawMonster(ctx, e.o, cx, cy);
      else if (e.k === 'npc') this.drawNpc(ctx, e.o, cx, cy);
      else if (e.k === 'drop') this.drawDrop(ctx, e.o, cx, cy);
      else if (e.k === 'merc') this.drawMerc(ctx, e.o, cx, cy);
      else this.drawPlayer(ctx, e.o, cx, cy);
    }
  };
  /** one pass per frame: every overhead label (bots, NPCs, elite/mutated monster tags) gets a row offset / hide flag from the shared deterministic stack (systems/labelstack.js) */
  P.monTag = function (m) { const rk = m.rank && m.rank !== 'normal' ? String(m.rank).toUpperCase() : ''; return [rk && '[' + rk + ']', m.lvl ? 'Lv' + m.lvl : '', m.mutation ? this.ui.name(m.mutation.name) : ''].filter(Boolean).join(' '); };
  P.placeOverheadLabels = function (list, ctx, cx, cy) {
    this._lblFrame = (this._lblFrame | 0) + 1; const F = this._lblFrame, W = this.W, H = this.H, p = this.player, C = []; ctx.save(); ctx.font = '5px sans-serif';
    const tw = (o, str) => { if (o._lblS !== str) { o._lblS = str; o._lblW = ctx.measureText(str).width; } return o._lblW; };
    const tgt = new Set([this.nearMonster, this.aimTarget, this.nearInteract?.npc].filter(Boolean));
    for (const e of list) {
      const o = e.o; let c = null;
      if (e.k === 'mon') { if (o.dead || o.boss || o.ally || !(o.rank === 'elite' || o.rank === 'champion' || o.rank === 'ancient' || o.mutation)) continue; const x = o.x - cx, y = o.y - cy - o.h - 15; c = { x, y: y - 2.5, w: tw(o, this.monTag(o)) + 3, h: 8, bias: 0.3 }; }
      else if (e.k === 'npc') {
        const x = o.x - cx, y = o.y - cy; if (o.adv) { if (o.mode === 'dead') continue; const a = o.adv, nm = (a.party ? '\u2691 ' : '') + a.name; c = { x, y: y - 38, w: Math.max(tw(o, nm), 38) + 3, h: 16, party: !!a.party, bias: 0 }; }
        else c = { x, y: y - 46.5, w: tw(o, o.def.name?.[this.lang] || o.def.name?.en || o.id) + 4, h: 8, bias: -1.2, force: false };
      } else continue;
      if (c.x < -60 || c.x > W + 60 || c.y < -50 || c.y > H + 90) { o._lblF = 0; continue; }
      c.o = o; c.key = String(o.id ?? o.adv?.id ?? ''); c.targeted = tgt.has(o); c.dist = Math.hypot(o.x - p.x, o.y - p.y); c.prio = labelPrio(c); c.force = c.force || c.party || c.targeted; C.push(c); o._lblF = F;
    }
    ctx.restore(); placeLabels(C, this.time);
  };
  P.drawProp = function (ctx, p, cx, cy) {
    if (p.dg) return;
    const s = this.propSprite(p); if (!s.canvas) return; const x = p.x - cx, y = p.y - cy; const w = s.canvas.width, h = s.canvas.height;
    let frames = s.frames || 1, fi = 0; if (frames > 1) fi = Math.floor(this.time * 8 + p.seed) % frames; const fw = s.fw || w / frames;
    if (!/torch|lamp|brazier|campfire/.test(p.kind) && !p.deco) this.shadow(ctx, x, y - 1, Math.min(14, fw * 0.4));
    let o = 1; let sp = s; if (p.chest?.opened) { sp = this.propSprite({ kind: 'chest-open', seed: p.seed }); if (!sp.canvas) sp = s; }
    ctx.drawImage(sp.canvas, fi * fw, 0, fw, h, Math.round(x - (s.ax ?? fw / 2)), Math.round(y - (s.ay ?? h - 2)), fw, h); ctx.globalAlpha = 1;
    if (this.nearInteract && (this.nearInteract.prop === p)) this.drawPrompt(ctx, x, y - h - 4);
  };
  P.drawHitboxes = function (ctx, cx, cy) {
    ctx.lineWidth = 1; const ring = (x, y, r, col) => { ctx.strokeStyle = col; ctx.beginPath(); ctx.arc(Math.round(x - cx) + 0.5, Math.round(y - cy) + 0.5, r, 0, 6.2832); ctx.stroke(); };
    if (this.player && !this.player.dead) ring(this.player.x, this.player.y, this.player.r, '#4fff7a');
    for (const m of this.monsters) if (!m.dead) ring(m.x, m.y, m.r, m.boss ? '#ff4aff' : '#ff4a4a');
    for (const pr of this.projectiles) ring(pr.x, pr.y, pr.hostile ? 4 : 3, pr.hostile ? '#ffa04a' : '#4aa8ff');
    for (const pr of this.map.props) if (pr.solid && !pr.dg) { ctx.strokeStyle = '#ffee4a'; ctx.strokeRect(Math.round(pr.x - cx - pr.solid.w / 2) + 0.5, Math.round(pr.y - cy - pr.solid.h) + 0.5, pr.solid.w, pr.solid.h); }
  };
  /** debug overlay (J09): tile grid, collision tiles and the A* path from the nearest awake monster to the player */
  P.drawDebugGrid = function (ctx, cx, cy) {
    const m = this.map; if (!m) return; const W = this.W, H = this.H; const x0 = Math.max(0, Math.floor(cx / TS)), y0 = Math.max(0, Math.floor(cy / TS)), x1 = Math.min(m.w - 1, Math.ceil((cx + W) / TS)), y1 = Math.min(m.h - 1, Math.ceil((cy + H) / TS));
    ctx.save(); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath();
    for (let x = x0; x <= x1 + 1; x++) { const px = Math.round(x * TS - cx) + 0.5; ctx.moveTo(px, 0); ctx.lineTo(px, H); } for (let y = y0; y <= y1 + 1; y++) { const py = Math.round(y * TS - cy) + 0.5; ctx.moveTo(0, py); ctx.lineTo(W, py); } ctx.stroke();
    ctx.fillStyle = 'rgba(255,40,40,0.4)'; for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (blocked(m, tx * TS + TS / 2, ty * TS + TS / 2, 0.5)) ctx.fillRect(Math.round(tx * TS - cx), Math.round(ty * TS - cy), TS, TS);
    const p = this.player; let best = null, bd = 1e9; for (const o of this.monsters) { if (o.dead || o.ally || !o.aggro) continue; const d = Math.hypot(o.x - p.x, o.y - p.y); if (d < bd && d < 320) { bd = d; best = o; } }
    if (best) { const path = findPath(m, best.x, best.y, p.x, p.y, this.time); if (path && path.length) { ctx.strokeStyle = '#4af0ff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(Math.round(best.x - cx), Math.round(best.y - cy)); for (const q of path) ctx.lineTo(Math.round(q.x - cx), Math.round(q.y - cy)); ctx.stroke(); ctx.fillStyle = '#4af0ff'; for (const q of path) ctx.fillRect(Math.round(q.x - cx) - 2, Math.round(q.y - cy) - 2, 4, 4); } }
    ctx.restore();
  };
  P.drawPrompt = function (ctx, x, y) { const t = '[F] ' + (this.t('hud.interact') || 'Interact'); ctx.font = '8px sans-serif'; const w = ctx.measureText(t).width + 6; ctx.fillStyle = 'rgba(10,6,16,0.85)'; ctx.fillRect(Math.round(x - w / 2), Math.round(y - 10), w, 11); ctx.strokeStyle = '#d4a84a'; ctx.strokeRect(Math.round(x - w / 2) + 0.5, Math.round(y - 10) + 0.5, w - 1, 10); ctx.fillStyle = '#ffe8a0'; ctx.textAlign = 'center'; ctx.fillText(t, Math.round(x), Math.round(y - 2)); ctx.textAlign = 'left'; };
  P.drawPlayer = function (ctx, p, cx, cy) {
    const s = this.charSheet(); const x = p.x - cx, y = p.y - cy; this.shadow(ctx, x, y, 7);
    if (!s) { ctx.fillStyle = '#fff'; ctx.fillRect(x - 4, y - 16, 8, 16); return; }
    let anim = p.anim, t = p.animT; if (p.dead) anim = 'death';
    if (p.transformT > 0) { const sc = EL_COLOR[this.char.sin === 'wrath' ? 'fire' : 'dark']; ctx.fillStyle = this.sinColor(); ctx.globalAlpha = 0.25 + Math.sin(this.time * 8) * 0.1; pxEll(ctx, x, y - 10, 14, 18, true); ctx.globalAlpha = 1; }
    const blink = p.iframes > 0 && Math.floor(this.time * 20) % 2 === 0 && p.dodgeT <= 0 && !(p.dashT > 0);
    drawSprite(ctx, s, p.dir, anim, t, x, y, p.flip, { alpha: blink ? 0.5 : 1 });
    if (p.hitT > 0) { ctx.globalAlpha = 0.7; drawSprite(ctx, s, p.dir, anim, t, x, y, p.flip, { white: true }); ctx.globalAlpha = 1; }
    if (p.shield > 0) { ctx.strokeStyle = 'rgba(160,220,255,0.8)'; pxEll(ctx, x, y - 11, 11, 15, false); }
    if (p.counterBuff > 0) { ctx.fillStyle = '#9ef'; ctx.globalAlpha = 0.6; ctx.fillRect(x - 1, y - 30 + Math.sin(this.time * 12) * 1.5, 2, 2); ctx.globalAlpha = 1; }
    if (p.iframes > 0 && !p.dead) { ctx.save(); ctx.strokeStyle = 'rgba(120,220,255,0.85)'; pxEll(ctx, x, y - 10, 13, 17, false, 3); ctx.font = '7px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#9ef'; ctx.fillText('I-FRAME', Math.round(x), Math.round(y - 34)); ctx.restore(); }
    if (!p.dead && p.sta < p.maxSta - 0.5) { const w = 20, bx = Math.round(x - w / 2), by = Math.round(y + 4); ctx.fillStyle = '#100'; ctx.fillRect(bx - 1, by - 1, w + 2, 4); ctx.fillStyle = p.sta < 25 ? '#e66' : '#e8c840'; ctx.fillRect(bx, by, Math.max(0, w * p.sta / p.maxSta), 2); }
    if (!this.nearInteract && !p.dead && this.drops && this.drops.length) { const nd = this.nearbyDrops(); if (nd.length) { const t = '[F] ' + (this.lang === 'th' ? 'เก็บทั้งหมด' : 'COLLECT ALL') + ' (' + nd.length + ')' + (nd.some(d => d.base?.set) ? '  SET PIECE DETECTED!' : ''); ctx.save(); ctx.font = '7px sans-serif'; ctx.textAlign = 'center'; const w = ctx.measureText(t).width + 6; ctx.fillStyle = 'rgba(8,4,12,0.8)'; ctx.fillRect(Math.round(x - w / 2), Math.round(y + 10), w, 10); ctx.fillStyle = '#ffe8a0'; ctx.fillText(t, Math.round(x), Math.round(y + 18)); ctx.restore(); } }
    if ((this.streak || 0) >= 3 && this.streakT > 0) { ctx.save(); ctx.font = 'bold 8px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#000'; ctx.fillText('COMBO x' + this.streak, Math.round(x) + 1, Math.round(y - 41) + 1); ctx.fillStyle = '#ffd84a'; ctx.fillText('COMBO x' + this.streak, Math.round(x), Math.round(y - 41)); ctx.restore(); }
    if (p.say) { p.say.t += 1 / 60; if (p.say.t > p.say.dur) p.say = null; else { const sy = Math.round(y - 40), t = p.say.t, al = Math.min(1, t * 6, (p.say.dur - t) * 4); ctx.save(); ctx.font = '7px sans-serif'; ctx.textAlign = 'center'; const w = Math.min(160, ctx.measureText(p.say.text).width + 8); ctx.globalAlpha = al * 0.95; ctx.fillStyle = '#fff'; ctx.fillRect(Math.round(x - w / 2), sy - 10, w, 11); ctx.fillRect(Math.round(x - 2), sy + 1, 4, 2); ctx.fillStyle = '#111'; ctx.fillText(p.say.text, Math.round(x), sy - 2); ctx.restore(); } }
    this.drawStatusIcons(ctx, p, x, y - 26);
  };
  P.sinColor = function () { return { pride: '#ffd84a', greed: '#4ade80', lust: '#ff6ab0', envy: '#3ecf8e', gluttony: '#c98a3c', wrath: '#ff3a2a', sloth: '#6a8cff' }[this.char.sin] || '#fff'; };
  P.drawStatusIcons = function (ctx, e, x, y) { if (!e.status) return; let i = 0; for (const id in e.status) { ctx.fillStyle = STATUS_COLORS[id] || '#fff'; ctx.fillRect(Math.round(x - 8 + i * 4), Math.round(y), 3, 3); i++; } };
  P.drawMonster = function (ctx, m, cx, cy) {
    const x = m.x - cx, y = m.y - cy; const hf = m.boss && m.hiddenForm && HIDDEN_PAL[m.def.id]; const key = hf ? m.id + '_hidden' : m.id; let s = this.sheet(m.boss ? 'boss' : 'mon', key, hf ? hiddenFormDef(m.def) : m.def);
    this.shadow(ctx, x, y, Math.max(5, m.h / 3.4));
    if (m.spawnT > 0) ctx.globalAlpha = 1 - m.spawnT / 0.6;
    if (m.dead) ctx.globalAlpha = Math.max(0, 1 - Math.max(0, m.deathT - 0.6) / 0.6);
    if (!s) { ctx.fillStyle = m.def.look?.palette?.[2] || '#a33'; ctx.fillRect(x - 6, y - 12, 12, 12); }
    else {
      const anim = m.dead ? 'death' : (m.anim || 'idle'); const tint = m.ally ? '#6af' : null;
      drawSprite(ctx, s, m.dir, anim, m.animT, x, y, m.flip, m.rank === 'champion' || m.rank === 'elite' ? {} : {});
      if (m.hitT > 0) { ctx.globalAlpha = 0.75; const { f } = frameIndex(s.meta, anim, m.animT); const r = frameRect(s.meta, m.dir, anim, f); const pv = s.meta.pivot || { x: s.meta.fw / 2, y: s.meta.fh - 3 }; ctx.save(); ctx.translate(Math.round(x), Math.round(y)); if (m.flip) ctx.scale(-1, 1); ctx.drawImage(whiteVariant(s), r.sx, r.sy, r.sw, r.sh, -pv.x, -pv.y, r.sw, r.sh); ctx.restore(); }
    }
    ctx.globalAlpha = 1;
    if (m.rank !== 'normal' && !m.dead && !m.ally) { const col = m.rank === 'elite' ? '#4a90ff' : m.rank === 'champion' ? '#ff9a2e' : '#ff4d6a'; ctx.strokeStyle = col; ctx.globalAlpha = 0.5 + Math.sin(this.time * 5) * 0.2; pxEll(ctx, x, y, Math.max(7, m.h / 3), Math.max(3, m.h / 7), false); ctx.globalAlpha = 1; }
    if (m.shield > 0) { ctx.strokeStyle = '#9cf'; pxEll(ctx, x, y - m.h / 2, m.h / 2, m.h / 2, false); }
    if (!m.dead && !m.boss && (m.hp < m.maxHp || m.rank !== 'normal' || m.ally)) { const w = Math.max(14, Math.min(26, m.h)), bx = Math.round(x - w / 2), by = Math.round(y - m.h - 5); ctx.fillStyle = '#100'; ctx.fillRect(bx - 1, by - 1, w + 2, 4); ctx.fillStyle = m.ally ? '#5ac8ff' : (m.rank === 'normal' ? '#d33' : m.rank === 'elite' ? '#6ab0ff' : '#ffa030'); ctx.fillRect(bx, by, Math.max(0, w * m.hp / m.maxHp), 2); }
    if (!m.dead && !m.boss && !m.ally && (m.rank === 'elite' || m.rank === 'champion' || m.rank === 'ancient' || m.mutation)) { const rk = m.rank && m.rank !== 'normal' ? String(m.rank).toUpperCase() : ''; const col = m.mutation?.tint || (m.rank === 'elite' ? '#6ab0ff' : m.rank === 'champion' ? '#ffa030' : '#ff6a8a'); const tag = [rk && '[' + rk + ']', m.lvl ? 'Lv' + m.lvl : '', m.mutation ? this.ui.name(m.mutation.name) : ''].filter(Boolean).join(' '); ctx.save(); ctx.font = '5px sans-serif'; ctx.textAlign = 'center'; const bx0 = Math.round(x), ty = Math.round(y - m.h - 15) + (m._lblF === this._lblFrame ? m._lblDy : 0); if (!(m._lblF === this._lblFrame && m._lblHide)) { ctx.fillStyle = '#000'; ctx.fillText(tag, bx0 + 0.5, ty + 0.5); ctx.fillStyle = '#fff'; ctx.fillText(tag, bx0, ty); } ctx.restore(); }
    if (!m.dead) this.drawStatusIcons(ctx, m, x, y - m.h - 8);
    if (m.doppel && !m.dead) { ctx.save(); ctx.globalAlpha = 0.25 + Math.sin(this.time * 5) * 0.1; ctx.fillStyle = '#9fb4ff'; pxEll(ctx, x, y, Math.max(7, m.h / 2.6), Math.max(3, m.h / 6), true); ctx.globalAlpha = 1; ctx.font = '5px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.fillText(this.t('mut.doppelName') || 'Doppelganger', Math.round(x), Math.round(y - m.h - 13)); ctx.textAlign = 'left'; ctx.restore(); }
    if (m.mutation && !m.dead && m.mutation.tint) { const col = m.mutation.tint; ctx.save(); ctx.globalAlpha = 0.35 + Math.sin(this.time * 4 + m.x) * 0.15; ctx.fillStyle = col; pxEll(ctx, x, y, Math.max(6, m.h / 2.6), Math.max(3, m.h / 6), true); ctx.globalAlpha = 1; ctx.fillStyle = col; ctx.fillRect(Math.round(x) - 1, Math.round(y - m.h - 10), 3, 3); ctx.restore();
      if (this.nearMonster === m || (this.aimTarget === m)) { ctx.font = '5px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.fillText(this.ui.name(m.mutation.name), Math.round(x), Math.round(y - m.h - 13)); ctx.textAlign = 'left'; } }
  };
  P.drawNpc = function (ctx, n, cx, cy) {
    const x = n.x - cx, y = n.y - cy; this.shadow(ctx, x, y, 6); const s = this.sheet('npc', n.id, n.def);
    if (s) drawSprite(ctx, s, 'down', 'idle', n.animT + this.time, x, y, false); else { ctx.fillStyle = '#c9a'; ctx.fillRect(x - 4, y - 14, 8, 14); }
    const nm = n.def.name?.[this.lang] || n.def.name?.en || n.id; if (n._lblF === this._lblFrame && n._lblHide) { if (this.nearInteract?.npc === n) this.drawPrompt(ctx, x, y - 52); return; } ctx.font = '5px sans-serif'; ctx.textAlign = 'center'; const nw = ctx.measureText(nm).width + 4; let ny = y - 44 + (n._lblF === this._lblFrame ? n._lblDy : 0); const NL = this._dropLbl || (this._dropLbl = []); for (let k = 0, o; k < 6 && (o = NL.find(q => Math.abs(q.x - x) < (q.w + nw) / 2 && Math.abs(q.y - (ny - 7)) < 9)); k++) ny = o.y + 7 - 9; NL.push({ x, y: ny - 7, w: nw }); ctx.fillStyle = '#000'; ctx.fillText(nm, Math.round(x) + 0.5, Math.round(ny) + 0.5); ctx.fillStyle = '#fff'; ctx.fillText(nm, Math.round(x), Math.round(ny)); ctx.textAlign = 'left';
    if (this.nearInteract?.npc === n) this.drawPrompt(ctx, x, y - 52);
  };
  P.drawMerc = function (ctx, e, cx, cy) { const gd = genderOf(e), s = this.sheet('char', e.cls + '|' + e.sin + '||' + gd, { sin: e.sin, weaponType: e.weaponType, seed: 5, gender: gd }); const x = e.x - cx, y = e.y - cy; this.shadow(ctx, x, y, 6); if (s) drawSprite(ctx, s, e.dir || 'down', e.anim || 'idle', e.animT || this.time, x, y, e.flip); ctx.fillStyle = '#fff'; ctx.font = '5px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(e.name || 'Merc', Math.round(x), Math.round(y - 28)); ctx.textAlign = 'left'; };
  P.drawDrop = function (ctx, d, cx, cy) {
    const x = d.x - cx, y = d.y - cy + (d.z || 0); const r = d.inst.rarity || 0; const col = ['#9d9d9d', '#5fd35f', '#4a90ff', '#b45cff', '#ff9a2e', '#ff4d6a', '#fff3a8'][r];
    if (r >= 4 || d.base?.set) { const bc = d.base?.set ? '#ffd84a' : col, bh = 60 + (r - 3) * 10; ctx.save(); const gr = ctx.createLinearGradient(0, y - bh, 0, y); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, bc); ctx.globalAlpha = 0.35 + Math.sin(this.time * 3 + d.x) * 0.12; ctx.fillStyle = gr; ctx.fillRect(Math.round(x - 3), Math.round(y - bh), 6, bh); ctx.restore(); if (d.base?.set) { ctx.font = 'bold 7px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#ffd84a'; ctx.fillText('SET PIECE!', Math.round(x), Math.round(y - 30)); ctx.textAlign = 'left'; } }
    this.shadow(ctx, x, d.y - cy, 4); const ic = this.art.icon(d.base, d.inst, 16); const bob = Math.sin(this.time * 4 + d.x) * 1;
    if (ic) ctx.drawImage(ic, Math.round(x - 8), Math.round(y - 14 + bob), 16, 16); else { ctx.fillStyle = col; ctx.fillRect(x - 3, y - 6, 6, 6); }
    if (r >= this.settings.lootFilter) { const nm = (d.base?.name?.[this.lang] || d.base?.name?.en || d.inst.id) + (d.inst.qty > 1 ? ' x' + d.inst.qty : ''); ctx.font = '7px sans-serif'; ctx.textAlign = 'center'; const w = ctx.measureText(nm).width + 4; let ly = y - 25; const L = this._dropLbl || (this._dropLbl = []); for (let k = 0, o; k < 12 && (o = L.find(q => Math.abs(q.x - x) < (q.w + w) / 2 && Math.abs(q.y - ly) < 9)); k++) ly = o.y - 9; const crowded = L.some(q => Math.abs(q.x - x) < (q.w + w) / 2 && Math.abs(q.y - ly) < 9); L.push({ x, y: ly, w }); if (!crowded) { ctx.fillStyle = 'rgba(8,4,12,0.75)'; ctx.fillRect(Math.round(x - w / 2), Math.round(ly), w, 9); ctx.fillStyle = col; ctx.fillText(nm, Math.round(x), Math.round(ly + 7)); } ctx.textAlign = 'left'; }
  };
  P.drawTelegraphs = function (ctx, cx, cy) {
    const pulse = 0.5 + Math.sin(this.time * 14) * 0.15;
    const draw = (t, x, y, ang) => {
      const k = t.t; ctx.save(); ctx.translate(Math.round(x - cx), Math.round(y - cy));
      const hc = this.settings.teleContrast; const fillC = hc ? `rgba(255,20,20,${0.3 + 0.2 * k})` : `rgba(255,40,40,${0.14 + 0.16 * k})`, edge = hc ? `rgba(255,255,255,${0.9 + pulse * 0.1})` : `rgba(255,${80 + (k * 120) | 0},60,${0.65 + pulse * 0.3})`; ctx.fillStyle = fillC; ctx.strokeStyle = edge; ctx.lineWidth = hc ? 2 : 1;
      if (t.kind === 'circle' || t.kind === 'nova' || t.kind === 'ring') { const R = t.r || 40; pxEll(ctx, 0, 0, R, R, true); pxEll(ctx, 0, 0, R, R, false); pxEll(ctx, 0, 0, R * k, R * k, false); }
      else if (t.kind === 'cone') { const R = t.r || 40, ar = t.arc || 1.4; ctx.rotate(t.a); ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R, -ar / 2, ar / 2); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, R * k, -ar / 2, ar / 2); ctx.stroke(); }
      else { const L = t.len || 120, w = t.w || 8; ctx.rotate(t.a); ctx.fillRect(0, -w, L, w * 2); ctx.strokeRect(0.5, -w + 0.5, L, w * 2); ctx.fillStyle = 'rgba(255,120,80,0.45)'; ctx.fillRect(0, -w, L * k, w * 2); }
      ctx.restore();
    };
    for (const m of this.monsters) if (m.tele && !m.dead) draw(m.tele, m.tele.kind === 'circle' || m.tele.kind === 'nova' ? m.tele.x : m.x, m.tele.kind === 'circle' || m.tele.kind === 'nova' ? m.tele.y : m.y, m.tele.a);
    if (this.dir2 && this.dir2.zones) for (const z of this.dir2.zones) { const x = Math.round(z.x - cx), y = Math.round(z.y - cy); if (x < -140 || y < -140 || x > this.W + 140 || y > this.H + 140) continue; const nest = z.kind === 'nest', col = nest ? '#ff4d4d' : '#ffa030'; ctx.save(); ctx.strokeStyle = col; ctx.globalAlpha = 0.45 + Math.sin(this.time * 3) * 0.15; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.arc(x, y, z.r || 60, 0, 6.3); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1; ctx.font = 'bold 7px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = col; ctx.fillText(nest ? (this.lang === 'th' ? 'พื้นที่ชุกชุม' : 'HIGH DENSITY') : (this.lang === 'th' ? 'กลุ่มชั้นยอด' : 'ELITE PACK'), x, y - (z.r || 60) - 3); ctx.restore(); }
    for (const z of this.zones) { ctx.save(); ctx.translate(Math.round(z.x - cx), Math.round(z.y - cy)); ctx.strokeStyle = z.color || '#8cf'; ctx.globalAlpha = 0.6; pxEll(ctx, 0, 0, z.r, z.r, false, 3); ctx.restore(); }
  };
  P.drawProjectiles = function (ctx, cx, cy) {
    for (const pr of this.projectiles) {
      const x = pr.x - cx, y = pr.y - cy; const col = pr.hostile ? (pr.color || EL_COLOR[pr.el] || '#f66') : (EL_COLOR[pr.el] || '#fff');
      if (pr.hostile && pr.trail) for (let i = 0; i < pr.trail.length; i++) { const t = pr.trail[i]; ctx.globalAlpha = (i + 1) / pr.trail.length * 0.5; ctx.fillStyle = col; ctx.fillRect(Math.round(t.x - cx), Math.round(t.y - cy), 2, 2); }
      ctx.globalAlpha = 1;
      if (pr.arrow) { ctx.save(); ctx.translate(Math.round(x), Math.round(y)); ctx.rotate(pr.a); ctx.fillStyle = '#d8c8a0'; ctx.fillRect(-6, -0.5, 10, 1); ctx.fillStyle = '#fff'; ctx.fillRect(4, -1, 3, 2); ctx.fillStyle = '#a66'; ctx.fillRect(-7, -1.5, 3, 3); ctx.restore(); }
      else { projectileDraw(ctx, pr, x, y, this.time + (pr.t || 0)); if (pr.hostile) { ctx.strokeStyle = '#f33'; pxEll(ctx, x, y, (pr.size || 3) + 3.5, (pr.size || 3) + 3.5, false); } }
    }
  };
  P.drawLighting = function (ctx, cx, cy) {
    const amb = this.ambient * (this.settings.highContrast ? 0.4 : 1); if (amb <= 0.01) return; const L = this.lightCv, l = L.getContext('2d');
    l.globalCompositeOperation = 'source-over'; l.fillStyle = `rgba(40,34,70,${Math.min(0.2, amb * 0.4)})`; l.fillRect(0, 0, this.W, this.H); l.globalCompositeOperation = 'destination-out';
    const spr = glowSprite(); const glow = (x, y, r, a) => { l.globalAlpha = a; l.drawImage(spr, x - r, y - r, r * 2, r * 2); };
    glow(this.player.x - cx, this.player.y - cy - 8, 320 + Math.sin(this.time * 3) * 4, 1);
    for (const p of this.map.props) if (p.kind === 'torch' || p.kind === 'campfire' || p.kind === 'lamp' || p.kind === 'crystal' || p.kind === 'portal') { const x = p.x - cx, y = p.y - cy - 8; if (x > -80 && x < this.W + 80 && y > -80 && y < this.H + 80) glow(x, y, 70 + Math.sin(this.time * 7 + p.x) * 3, 0.95); }
    for (const f of this.fxm.list) { const o = f.options; if (!o) continue; const x = (o.x || 0) - cx, y = (o.y || 0) - cy; if (x < -40 || y < -40 || x > this.W + 40 || y > this.H + 40) continue; glow(x, y, 40, 0.5); }
    l.globalAlpha = 1; l.globalCompositeOperation = 'source-over'; if (this.S > 1) { ctx.save(); ctx.imageSmoothingEnabled = true; ctx.drawImage(L, 0, 0); ctx.restore(); } else ctx.drawImage(L, 0, 0);
  };
  P.drawWeather = function (ctx, cx, cy) {
    if (!this.weatherKind || this.settings.particles <= 0 || this.settings.reducedMotion) return; const W = this.W, H = this.H, k = this.weatherKind, n = Math.round((this.settings.particles >= 1 ? 70 : 30) * (this.perf?.weatherMul ?? 1)); if (n <= 0) return;
    for (let i = 0; i < n; i++) { const p = this.wx[i]; let x, y;
      if (k === 'snow') { x = (p.x + this.time * 8 * p.s + Math.sin(this.time + p.p) * 6) % W; y = (p.y + this.time * 22 * p.s) % H; ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.fillRect(Math.round(x), Math.round(y), 1 + (p.s > 1 ? 1 : 0), 1 + (p.s > 1 ? 1 : 0)); }
      else if (k === 'ash') { x = (p.x - this.time * 6 * p.s + Math.sin(this.time + p.p) * 5 + W * 2) % W; y = (p.y - this.time * 14 * p.s + H * 4) % H; ctx.fillStyle = i % 3 ? 'rgba(255,140,50,0.8)' : 'rgba(70,60,60,0.7)'; ctx.fillRect(Math.round(x), Math.round(y), 1, 1); }
      else if (k === 'leaf') { x = (p.x + this.time * 14 * p.s) % W; y = (p.y + this.time * 9 * p.s + Math.sin(this.time * 2 + p.p) * 8) % H; ctx.fillStyle = 'rgba(160,200,80,0.7)'; ctx.fillRect(Math.round(x), Math.round(y), 2, 1); }
      else if (k === 'mote') { x = (p.x + Math.sin(this.time * 0.5 + p.p) * 20 + W) % W; y = (p.y - this.time * 6 * p.s + H * 4) % H; ctx.fillStyle = `rgba(255,240,170,${0.4 + Math.sin(this.time * 3 + p.p) * 0.3})`; ctx.fillRect(Math.round(x), Math.round(y), 1, 1); }
      else if (k === 'rain') { x = (p.x + this.time * 40) % W; y = (p.y + this.time * 160 * p.s) % H; ctx.fillStyle = 'rgba(160,190,255,0.6)'; ctx.fillRect(Math.round(x), Math.round(y), 1, 4); }
      else { x = (p.x + this.time * 5 * p.s) % W; y = (p.y + Math.sin(this.time * 0.7 + p.p) * 10 + H) % H; ctx.fillStyle = 'rgba(180,170,200,0.25)'; ctx.fillRect(Math.round(x), Math.round(y), 2, 1); } }
    if (k === 'fog') { ctx.fillStyle = 'rgba(80,110,90,0.10)'; ctx.fillRect(0, 0, W, H); }
  };
  P.drawFloats = function (ctx, cx, cy) {
    ctx.textAlign = 'center'; const fl = this.floats, nf = fl.length, cheap = !!this.floatCap; for (let fi = 0; fi < nf; fi++) { const f = fl[fi]; if (cheap && (f.x - cx < -30 || f.x - cx > this.W + 30 || f.y - cy < -20 || f.y - cy > this.H + 20)) continue; const a = Math.min(1, (1.1 - f.t) * 3), sz = Math.round(8 * f.size * (f.t < 0.1 ? 1.3 : 1)); ctx.font = `bold ${sz}px sans-serif`; ctx.globalAlpha = a; const x = Math.round(f.x - cx), y = Math.round(f.y - cy); if (!cheap || fi >= nf - 12) { ctx.fillStyle = '#000'; ctx.fillText(f.text, x + 1, y + 1); } ctx.fillStyle = f.color; ctx.fillText(f.text, x, y); }
    ctx.globalAlpha = 1; ctx.textAlign = 'left';
  };
}
