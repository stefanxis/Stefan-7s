// Phone / WebView performance layer. Installed once from main.js (before the Game is constructed). Keeps desktop behaviour untouched:
// everything here is gated on g.mob.mobile (touch device / Android WebView / iOS), set by detectDevice().
//
//  * device detection + first-run preset ("auto"): weak/mid phone -> Standard (pixel canvas), strong phone -> High with a pixel budget;
//  * Performance modes auto | high | standard | low (settings.perfMode) -> concrete settings (quality, charDetail, lighting, vivid, fpsCap...);
//  * backing-store budget (render.js pickBackingScale uses g.bkBudget) and capped text-overlay resolution (g.textK, render.js setupCrispText);
//  * integer device scale that always has a small divisor (sp 5/7/11 -> next even number) so pixels stay even at S < sp;
//  * lazy hi-res atlas decode: only the class being played (ensureHiRes), the other classes' bots use the pixel pack;
//  * frame pacing knobs: max 2 sim steps / frame and dt <= 50 ms (slow motion instead of a death spiral).
import { ensureHiRes, releaseHiRes } from '../art/hires.js';
import { hasHiAtlas } from '../art/custom-sheets.js';

export const PERF_MODES = ['auto', 'high', 'standard', 'low'];
/** concrete settings written by each mode (the Graphics tab keeps working on top of them) */
export const MODE_SETTINGS = {
  high: { quality: 'high', charDetail: 'high', lighting: true, vivid: true, fpsCap: 0, particles: 1, adaptiveQuality: true },
  standard: { quality: 'medium', charDetail: 'standard', lighting: true, vivid: false, fpsCap: 0, particles: 0.7, adaptiveQuality: true },
  low: { quality: 'low', charDetail: 'standard', lighting: false, vivid: false, fpsCap: 30, particles: 0.5, shake: 0.6, adaptiveQuality: true },
};
/** backing-store pixel budget (device px of the main canvas) per device class; desktop keeps the 6.2 Mpx default */
export const MOBILE_BUDGET = 0.75e6;
export const MOBILE_TEXT_K = 3; // max text-layer pixels per game pixel on phones

/** Pure device classification (unit-tested). nav = { userAgent, deviceMemory, hardwareConcurrency, maxTouchPoints }, coarse = (pointer: coarse) */
export function classifyDevice(nav = {}, coarse = false, dpr = 1, search = '') {
  const ua = String(nav.userAgent || ''), wv = /; wv\)|\bwv\b/.test(ua) || /Version\/[\d.]+ Chrome\/[\d.]+ Mobile/.test(ua) && /Android/.test(ua);
  const android = /Android/i.test(ua), ios = /iPhone|iPad|iPod/i.test(ua), forced = /[?&]mobile=1/.test(search), off = /[?&]mobile=0/.test(search);
  const mobile = off ? false : forced || android || ios || (coarse && (nav.maxTouchPoints || 0) > 0 && /Mobile|Tablet/i.test(ua));
  const mem = +nav.deviceMemory || 0, cores = +nav.hardwareConcurrency || 0;
  // strong = enough RAM and cores to afford smooth hi-res sprites; unknown values (iOS Safari reports neither) count as "mid"
  const strong = mobile && mem >= 6 && cores >= 8 && dpr <= 3.6;
  return { mobile, wv, android, ios, mem, cores, dpr, strong, tier: !mobile ? 'desktop' : strong ? 'high' : 'standard' };
}
export function detectDevice() {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return classifyDevice();
  let coarse = false; try { coarse = matchMedia('(pointer: coarse)').matches; } catch (e) { }
  return classifyDevice(navigator, coarse, window.devicePixelRatio || 1, location.search);
}
/** the concrete mode "auto" resolves to */
export const autoMode = (mob) => (mob.mobile ? mob.tier : 'high');
/** integer device px per game px for phones: 5/7/11 have no useful divisor -> bump to the next even number (world view stays ~430 px wide) */
export const phoneSp = (sp) => (sp === 5 || sp === 7 || sp === 11 || sp === 13 ? sp + 1 : sp);
/** largest divisor of sp not above max (>= 2 when sp allows) */
export function textScaleFor(sp, max = MOBILE_TEXT_K) { for (let k = Math.min(max, sp); k > 1; k--) if (sp % k === 0) return k; return sp > max ? 2 : sp; }

export function installMobilePerf(G) {
  const P = G.prototype, resize0 = P.resizeView, new0 = P.startNew, load0 = P.loadGame;
  /** called by main.js after construction: g.mob, budgets, pacing */
  P.initMobile = function () {
    const m = this.mob = detectDevice(); window.__mob = m;
    if (m.mobile) { this.bkBudget = MOBILE_BUDGET; this.maxSteps = 2; this.maxDt = 0.05; this.floatCap = 32; }
    return m;
  };
  /** first run (no saved settings): choose the preset for this device. Later runs keep whatever the player saved. */
  P.firstRunPerf = function () {
    if (!this.mob?.mobile) return false; if (this.settings.perfMode) return false;
    this.settings.perfMode = 'auto'; Object.assign(this.settings, MODE_SETTINGS[autoMode(this.mob)]); return true;
  };
  /** Settings > Performance: auto | high | standard | low. 'auto' on desktop leaves everything as it is. */
  P.setPerfMode = function (mode) {
    if (!PERF_MODES.includes(mode)) mode = 'auto'; const s = this.settings; s.perfMode = mode;
    const eff = mode === 'auto' ? autoMode(this.mob || {}) : mode; if (mode === 'auto' && !this.mob?.mobile) { this.applySettings?.(); return eff; }
    Object.assign(s, MODE_SETTINGS[eff]); document.body?.classList.toggle('no-vivid', s.vivid === false); this._stickyStd = false; this.sheets = {}; this.propCache = {}; this.ground?.chunks?.clear?.(); this.perf?.ctl?.reset(); this.applySettings?.(); this.saves?.saveSettings?.(s); return eff;
  };
  // switching Character detail to High later (Settings) on a phone: decode the played class' atlas on demand, then re-pick the backing scale
  const apply0 = P.applySettings;
  P.applySettings = function () {
    const r = apply0.apply(this, arguments), c = this.char?.cls;
    if (this.mob?.mobile && c && this.settings.charDetail !== 'standard' && this.settings.quality !== 'low' && !hasHiAtlas(c) && !this._hiWait) { this._hiWait = true; ensureHiRes(c).then(ok => { this._hiWait = false; if (ok) this.resize?.(); }); }
    return r;
  };
  // integer device scale: avoid sp values with no divisor (see phoneSp). resizeView receives scale = sp / dpr.
  P.resizeView = function (w, h, scale) {
    if (this.mob?.mobile && typeof window !== 'undefined') {
      const dpr = window.devicePixelRatio || 1, sp = Math.round(scale * dpr), sp2 = this.settings?.pixelScale > 0 ? sp : phoneSp(sp);
      if (sp2 !== sp) { scale = sp2 / dpr; w = Math.ceil(innerWidth / scale); h = Math.ceil(innerHeight / scale); }
      this.textK = textScaleFor(sp2);
    }
    return resize0.call(this, w, h, scale);
  };
  // hi-res atlas of the class being played is decoded before the world appears (menu/create screens do not need it); other classes stay on the pixel pack
  const pre = async (g, cls) => { if (!g.mob?.mobile || !cls) return; releaseHiRes([cls]); if (g.settings?.charDetail !== 'standard' && g.settings?.quality !== 'low') await ensureHiRes(cls); };
  P.startNew = function (o) { if (!this.mob?.mobile) return new0.call(this, o); const g = this; return pre(g, o?.cls).then(() => new0.call(g, o)); };
  P.loadGame = async function (slot) {
    if (this.mob?.mobile) { try { const r = await this.saves.load(slot); const cls = r?.ok && r.data?.char?.cls; if (cls) await pre(this, cls); } catch (e) { } }
    return load0.call(this, slot);
  };
}
