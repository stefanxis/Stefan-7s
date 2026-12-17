// Builds a real TrueType font in memory from the bitmap glyph data (1 pixel = 100 font units, em = 10 pixels) and registers it
// as the CSS family "DSPixel". Thai marks are zero-advance glyphs drawn to the left (over the previous cell). No external files.
import { GLYPHS, adv, UNITS } from './pixfont.js';
const S = 100, ASC = 11, DESC = 3;
const u16 = n => [(n >> 8) & 255, n & 255], s16 = n => u16(n & 65535), u32 = n => [(n >>> 24) & 255, (n >> 16) & 255, (n >> 8) & 255, n & 255];
const pad4 = a => { while (a.length % 4) a.push(0); return a; };
const csum = a => { let s = 0; for (let i = 0; i < a.length; i += 4) s = (s + (((a[i] << 24) | (a[i + 1] << 16) | (a[i + 2] << 8) | a[i + 3]) >>> 0)) >>> 0; return s; };
function glyphRects(g) {
  const rects = [], h = g.rows.length, xo = g.mark ? -6 : 0;
  g.rows.forEach((row, r) => { for (let c = 0; c < row.length; c++) if (row[c] === '#') { let c2 = c; while (c2 + 1 < row.length && row[c2 + 1] === '#') c2++; const y0 = (h - 1 - r) - g.b; rects.push([(c + xo) * S, y0 * S, (c2 + 1 + xo) * S, (y0 + 1) * S]); c = c2; } });
  return rects;
}
export function buildFontBytes() {
  const codes = Object.keys(GLYPHS).map(c => c.codePointAt(0)).filter(c => c < 0xFFFF).sort((a, b) => a - b);
  const order = ['.notdef', ...codes.map(c => String.fromCodePoint(c))], n = order.length;
  const glyf = [], loca = [0], hmtx = []; let maxPts = 0, maxCont = 0, advMax = 0, xMax = 0, minL = 0;
  order.forEach((ch, gi) => {
    const g = gi ? GLYPHS[ch] : null, a = g ? adv(ch) * S : 6 * S; advMax = Math.max(advMax, a);
    const rects = g && !g.blank ? glyphRects(g) : [];
    let lsb = 0;
    if (rects.length) {
      const xs = Math.min(...rects.map(r => r[0])), ys = Math.min(...rects.map(r => r[1])), xe = Math.max(...rects.map(r => r[2])), ye = Math.max(...rects.map(r => r[3]));
      lsb = xs; minL = Math.min(minL, xs); xMax = Math.max(xMax, xe); maxPts = Math.max(maxPts, rects.length * 4); maxCont = Math.max(maxCont, rects.length);
      const b = [...s16(rects.length), ...s16(xs), ...s16(ys), ...s16(xe), ...s16(ye)]; rects.forEach((_, i) => b.push(...u16(i * 4 + 3))); b.push(0, 0);
      const pts = []; rects.forEach(([x0, y0, x1, y1]) => pts.push([x0, y0], [x0, y1], [x1, y1], [x1, y0]));
      pts.forEach(() => b.push(1)); let px = 0, py = 0; pts.forEach(([x]) => { b.push(...s16(x - px)); px = x; }); pts.forEach(([, y]) => { b.push(...s16(y - py)); py = y; });
      pad4(b); glyf.push(...b);
    }
    loca.push(glyf.length); hmtx.push(...u16(a), ...s16(lsb));
  });
  const T = {};
  T['head'] = [...u32(0x00010000), ...u32(0x00010000), ...u32(0), ...u32(0x5F0F3CF5), ...u16(0x000B), ...u16(UNITS * S), ...u32(0), ...u32(0), ...u32(0), ...u32(0), ...s16(minL), ...s16(-DESC * S), ...s16(xMax), ...s16(ASC * S), ...u16(0), ...u16(8), ...s16(2), ...s16(1), ...s16(0)];
  T['hhea'] = [...u32(0x00010000), ...s16(ASC * S), ...s16(-DESC * S), ...s16(0), ...u16(advMax), ...s16(minL), ...s16(0), ...s16(xMax), ...s16(1), ...s16(0), ...s16(0), 0, 0, 0, 0, 0, 0, 0, 0, ...s16(0), ...u16(n)];
  T['maxp'] = [...u32(0x00010000), ...u16(n), ...u16(maxPts), ...u16(maxCont), ...u16(0), ...u16(0), ...u16(2), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u16(0)];
  T['hmtx'] = hmtx; T['glyf'] = glyf; T['loca'] = loca.flatMap(v => u32(v));
  const os = [...u16(3), ...s16(600), ...u16(400), ...u16(5), ...u16(0), ...s16(500), ...s16(500), ...s16(0), ...s16(300), ...s16(500), ...s16(500), ...s16(0), ...s16(300), ...s16(50), ...s16(250), ...s16(0), 2, 0, 0, 0, 9, 0, 0, 0, 0, 0, ...u32(0x00000003), ...u32(0x00000000), ...u32(0), ...u32(0), 80, 73, 88, 32, ...u16(0x0040), ...u16(32), ...u16(0xFFFD), ...s16(ASC * S), ...s16(-DESC * S), ...s16(0), ...u16(ASC * S), ...u16(DESC * S), ...u32(1), ...u32(0), ...s16(500), ...s16(700), ...u16(32), ...u16(32), ...u16(1)];
  T['OS/2'] = os;
  // cmap format 4, one segment per code point
  const segs = codes.map((c, i) => [c, c, (i + 1 - c) & 65535]); segs.push([0xFFFF, 0xFFFF, 1]); const sc = segs.length;
  let sr = 1, es = 0; while (sr * 2 <= sc) { sr *= 2; es++; } sr *= 2;
  const f4 = [...u16(4), ...u16(16 + sc * 8), ...u16(0), ...u16(sc * 2), ...u16(sr), ...u16(es), ...u16(sc * 2 - sr), ...segs.flatMap(s => u16(s[1])), ...u16(0), ...segs.flatMap(s => u16(s[0])), ...segs.flatMap(s => u16(s[2])), ...segs.flatMap(() => u16(0))];
  T['cmap'] = [...u16(0), ...u16(1), ...u16(3), ...u16(1), ...u32(12), ...f4];
  const str = 'DSPixel', utf = [...str].flatMap(ch => u16(ch.charCodeAt(0))), recs = [[1, str], [2, 'Regular'], [4, str], [6, str]];
  let off = 0; const nm = [...u16(0), ...u16(recs.length), ...u16(6 + recs.length * 12)], strs = [];
  recs.forEach(([id, s]) => { const b = [...s].flatMap(ch => u16(ch.charCodeAt(0))); nm.push(...u16(3), ...u16(1), ...u16(0x409), ...u16(id), ...u16(b.length), ...u16(off)); off += b.length; strs.push(...b); });
  T['name'] = [...nm, ...strs]; void utf;
  T['post'] = [...u32(0x00030000), ...u32(0), ...s16(-100), ...s16(50), ...u32(0), ...u32(0), ...u32(0), ...u32(0), ...u32(0)];
  const tags = Object.keys(T).sort(), nt = tags.length; let sr2 = 1, e2 = 0; while (sr2 * 2 <= nt) { sr2 *= 2; e2++; }
  const out = [...u32(0x00010000), ...u16(nt), ...u16(sr2 * 16), ...u16(e2), ...u16(nt * 16 - sr2 * 16)]; let o = 12 + nt * 16; const body = [];
  tags.forEach(t => { const d = pad4([...T[t]]); out.push(...[...t].map(c => c.charCodeAt(0)), ...u32(csum(d)), ...u32(o), ...u32(T[t].length)); o += d.length; body.push(...d); });
  return new Uint8Array([...out, ...body]);
}
export async function registerPixelFont(css = true) {
  if (typeof document === 'undefined' || typeof FontFace === 'undefined') return false;
  try {
    const bytes = buildFontBytes(); const ff = new FontFace('DSPixel', bytes.buffer, { weight: '100 900', style: 'normal' }); await ff.load(); document.fonts.add(ff);
  } catch (e) { console.warn('pixel font failed, using fallback font', e); return false; }
  if (css) installPixelCss();
  return true;
}
export function installPixelCss() {
  if (document.getElementById('ds-pixfont-css')) return; const st = document.createElement('style'); st.id = 'ds-pixfont-css';
  const fam = '"DSPixel","Sarabun","Noto Sans Thai","Segoe UI",system-ui,sans-serif';
  st.textContent = `:root{--ds-font:${fam};--ds-title-font:${fam}}body,body *:not(canvas){font-family:${fam}!important;font-synthesis:none;font-variant-ligatures:none;text-rendering:optimizeSpeed;-webkit-font-smoothing:none;font-smooth:never}`;
  document.head.append(st);
}
