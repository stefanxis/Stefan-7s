// Canvas factory usable in browser (and optionally node with @napi-rs/canvas for tooling).
export function mkCanvas(w, h) {
  if (typeof document !== 'undefined') { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  throw new Error('No canvas implementation available in this environment');
}
export function ctx2d(c) { const x = c.getContext('2d'); x.imageSmoothingEnabled = false; return x; }
