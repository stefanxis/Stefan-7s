// ENV agent: dark-fantasy (gold/crimson) UI kit. 9-slice border images are generated on canvas and embedded as data URLs.
import { Pix, canvasToURL, mix, shade, hash2, bayer } from './env-color.js';
import { THEME_CSS } from '../ui/theme_gold.js';
import { makeBackground, makeLogo, makeCursor, textMask, BG_KINDS } from './env-bg.js';
export { makeBackground, makeLogo, makeCursor, textMask, BG_KINDS };

const K = {
  void: '#000000', ink: '#0a0a0b', panel1: '#1d1d21', panel2: '#0e0e10', gold: ['#6a4806', '#b8800e', '#e8b83a', '#ffd95a', '#fff1b0'],
  crim: ['#0a0a0a', '#1a1a1c', '#8a8a8a', '#e0e0e0', '#ffffff'],
};
const vgrad = (a, b, y, h) => mix(a, b, h <= 1 ? 0 : y / (h - 1));

// concentric frame; returns Pix with interior gradient
function frame(w, h, o) {
  const P = new Pix(w, h), inner = o.inner || [K.panel1, K.panel2];
  P.rect(0, 0, w, h, (x, y) => { const n = (hash2(x, y, 11) - 0.5) * (o.noise ?? 0.06); return shade(vgrad(inner[0], inner[1], y, h), n + (bayer(x, y) - 0.5) * 0.02); });
  const ring = (i, cTL, cBR) => { for (let x = i; x < w - i; x++) { P.set(x, i, cTL); P.set(x, h - 1 - i, cBR); } for (let y = i; y < h - i; y++) { P.set(i, y, cTL); P.set(w - 1 - i, y, cBR); } };
  const layers = o.layers; layers.forEach((l, i) => ring(i, l[0], l[1]));
  // chop corner pixel for rounded look
  const dk = layers[0][0]; if (o.round) for (const [x, y] of [[0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1]]) P.set(x, y, [0, 0, 0], 0);
  return P;
}
function jewel(P, cx, cy, rad, col) {
  for (let y = -rad; y <= rad; y++) for (let x = -rad; x <= rad; x++) if (Math.abs(x) + Math.abs(y) <= rad) { const k = (x + y) / (rad * 2); P.set(cx + x, cy + y, K.gold[Math.max(0, Math.min(4, Math.round(3 - k * 3)))]); }
  if (rad >= 2) { P.set(cx, cy, col); P.set(cx - 1, cy - 1, shade(col, 0.4)); }
  P.set(cx - Math.floor(rad / 2), cy - Math.floor(rad / 2) - 1, '#fffbe0');
}

function panelImg() {
  const g = K.gold, P = frame(48, 48, { layers: [[K.void, K.void], [g[4], g[2]], [g[3], g[1]], [g[1], g[0]], [K.crim[1], K.crim[0]], [K.void, K.void]], round: true });
  for (const [x, y] of [[5, 5], [42, 5], [5, 42], [42, 42]]) jewel(P, x, y, 3, K.crim[3]);
  // edge studs
  for (const t of [16, 24, 32]) { for (const [x, y] of [[t, 3], [t, 44], [3, t], [44, t]]) P.set(x, y, g[3]); }
  return P;
}
function btnImg(state) {
  const g = K.gold;
  const pal = {
    normal: { fill: ['#2c2c30', '#111113'], hi: '#6a5a2a', layers: [[K.void, K.void], [g[4], g[1]], [g[2], g[0]]] },
    hover: { fill: ['#ffe27a', '#e8a81c'], hi: '#ffffff', layers: [[K.void, K.void], [g[4], g[2]], [g[3], g[1]]] },
    down: { fill: ['#b88410', '#e0a828'], hi: '#ffe27a', layers: [[K.void, K.void], [g[1], g[4]], [g[0], g[2]]] },
    disabled: { fill: ['#2a2a2c', '#1a1a1c'], hi: '#3a3a3c', layers: [[K.void, K.void], ['#5a5a5e', '#34343a'], ['#3c3c40', '#26262a']] },
  }[state];
  const P = frame(36, 20, { inner: pal.fill, noise: 0.02, layers: pal.layers, round: true });
  for (let x = 3; x < 33; x++) P.set(x, 3, pal.hi); // top gloss
  for (let x = 3; x < 33; x++) if (state !== 'down') P.set(x, 16, shade(pal.fill[1], -0.3));
  return P;
}
function slotImg(selected) {
  const g = K.gold;
  const P = frame(24, 24, { inner: ['#0c0c0e', '#1a1a1e'], noise: 0.03, layers: selected ? [[K.void, K.void], [g[4], g[3]], [g[3], g[2]], [K.crim[3], K.crim[2]]] : [[K.void, K.void], ['#8a7440', '#4a3c1c'], ['#1c1c20', '#34343a']], round: true });
  for (let i = 3; i < 21; i++) { P.blend(i, 3, '#000', 0.5); P.blend(3, i, '#000', 0.5); }
  if (selected) for (let i = 4; i < 20; i++) { P.blend(i, 4, K.crim[4], 0.25); P.blend(4, i, K.crim[4], 0.25); }
  return P;
}
function barImg() {
  const g = K.gold, P = frame(24, 12, { inner: ['#08080a', '#1a1a1e'], noise: 0.02, layers: [[K.void, K.void], [g[3], g[1]], [g[1], g[0]]], round: true });
  for (let x = 3; x < 21; x++) P.blend(x, 3, '#000', 0.5);
  return P;
}
function fillImg(c) { const P = new Pix(8, 8), r = [c[4], c[3], c[2], c[2], c[1], c[1], c[0], c[0]]; r.forEach((col, y) => P.hline(0, y, 8, col)); for (let x = 0; x < 8; x += 4) P.set(x, 1, '#ffffff66'.slice(0, 7)); return P; }
function tabImg(active) {
  const g = K.gold, P = frame(32, 22, { inner: active ? ['#ffe27a', '#e8a81c'] : ['#24242a', '#121214'], noise: 0.03, layers: active ? [[K.void, K.void], [g[4], g[3]], [g[3], g[1]]] : [[K.void, K.void], ['#7a6a3a', '#3a3018'], ['#121214', '#121214']], round: true });
  for (let x = 0; x < 32; x++) { P.set(x, 21, active ? '#e8a81c' : K.void); if (active) P.set(x, 20, '#e8a81c'); }
  return P;
}
function tooltipImg() { const g = K.gold; return frame(24, 24, { inner: ['#16161a', '#08080a'], noise: 0.03, layers: [[K.void, K.void], [g[2], g[1]], [K.void, K.void], ['#6a5a2a', '#3a3018']], round: true }); }
function inputImg() { return frame(24, 20, { inner: ['#050506', '#101012'], noise: 0.02, layers: [[K.void, K.void], ['#5a4a22', '#e8b83a'], ['#0a0a0a', '#1a1a1c']], round: true }); }
function thumbImg() { const g = K.gold; return frame(10, 24, { inner: [g[3], g[1]], noise: 0.04, layers: [[K.void, K.void], [g[4], g[1]]], round: true }); }
function trackImg() { return frame(10, 10, { inner: ['#050506', '#101012'], noise: 0.02, layers: [[K.void, K.void], ['#2a2a2e', '#2a2a2e']] }); }
function dividerImg() { const P = new Pix(16, 8); for (let x = 0; x < 16; x++) { P.set(x, 3, K.gold[2]); P.set(x, 4, K.gold[0]); } for (const [x, y, c] of [[8, 1, K.gold[4]], [7, 2, K.gold[3]], [8, 2, K.crim[3]], [9, 2, K.gold[2]], [6, 3, K.gold[3]], [7, 3, K.crim[2]], [8, 3, K.crim[4]], [9, 3, K.crim[2]], [10, 3, K.gold[2]], [7, 4, K.gold[2]], [8, 4, K.crim[2]], [9, 4, K.gold[1]], [8, 5, K.gold[1]], [8, 6, K.gold[0]]]) P.set(x, y, c); return P; }
function cornerImg() { const P = new Pix(16, 16); for (let i = 0; i < 16; i++) { P.set(i, 0, K.gold[3]); P.set(0, i, K.gold[3]); if (i < 12) { P.set(i, 1, K.gold[1]); P.set(1, i, K.gold[1]); } } jewel(P, 5, 5, 3, K.crim[3]); for (let i = 8; i < 15; i += 3) { P.set(i, 3, K.gold[2]); P.set(3, i, K.gold[2]); } return P; }

let CACHE = null;
export function buildUIKit(opts = {}) {
  if (!CACHE) {
    const raw = { panel: panelImg(), button: btnImg('normal'), buttonHover: btnImg('hover'), buttonDown: btnImg('down'), buttonDisabled: btnImg('disabled'), slot: slotImg(false), slotSelected: slotImg(true), barFrame: barImg(), barHp: fillImg(['#8a8a8a', '#c4c4c4', '#ececec', '#ffffff', '#ffffff']), barMp: fillImg(['#6a4806', '#b8800e', '#e8b83a', '#ffd95a', '#fff1b0']), barXp: fillImg(['#8a6008', '#d8a020', '#ffd04a', '#ffe88a', '#fffbe0']), barSt: fillImg(['#3a3a3e', '#6a6a70', '#9a9aa0', '#c4c4c8', '#e8e8ec']), tab: tabImg(false), tabActive: tabImg(true), tooltip: tooltipImg(), input: inputImg(), scrollThumb: thumbImg(), scrollTrack: trackImg(), divider: dividerImg(), corner: cornerImg() };
    const assets = {};
    for (const k of Object.keys(raw)) assets[k] = canvasToURL(raw[k].toCanvas());
    assets.cursor = canvasToURL(makeCursor('arrow')); assets.cursorAttack = canvasToURL(makeCursor('attack'));
    CACHE = { assets, css: makeCSS(assets) };
  }
  const kit = { css: CACHE.css, assets: CACHE.assets, injected: false };
  if (opts.inject !== false && typeof document !== 'undefined') {
    let st = document.getElementById('ds-uikit-style');
    if (!st) { st = document.createElement('style'); st.id = 'ds-uikit-style'; (document.head || document.documentElement).appendChild(st); }
    if (st.textContent !== CACHE.css) st.textContent = CACHE.css;
    kit.injected = true;
  }
  return kit;
}

function makeCSS(A) {
  const bi = (img, slice, width, extra = '') => `border-style:solid;border-width:${width};border-image:url(${img}) ${slice} fill / ${width} / 0 stretch;image-rendering:pixelated;${extra}`;
  const S = 'var(--ui-scale)';
  return `/* DIVINE SINS UI kit (generated) */
:root{--ui-scale:1;--text-scale:1;--ds-gold:#e8b83a;--ds-gold-hi:#fbe488;--ds-gold-dim:#8a5e14;--ds-crimson:#e8b83a;--ds-crimson-dark:#5a0c1c;--ds-ink:#120a14;--ds-text:#eadfc4;--ds-text-dim:#a89c80;--ds-font:"Trebuchet MS","Segoe UI","Noto Sans Thai","Tahoma",system-ui,-apple-system,sans-serif;--ds-title-font:"Palatino Linotype","Book Antiqua","Noto Serif Thai",Georgia,serif;--rc:#9d9d9d;--ds-focus:#7ad8ff}
.ds-root,.ds-panel,.ds-btn,.ds-slot,.ds-tab,.ds-tooltip,.ds-input,.ds-title{font-family:var(--ds-font);font-size:calc(14px * var(--text-scale));color:var(--ds-text);box-sizing:border-box}
.ds-root{line-height:1.35;-webkit-font-smoothing:none}
.ds-cursor,.ds-cursor *{cursor:url(${A.cursor}) 2 2,auto}
.ds-cursor.ds-attack,.ds-cursor.ds-attack *{cursor:url(${A.cursorAttack}) 2 2,crosshair}
.ds-panel{${bi(A.panel, 12, `calc(12px * ${S})`)}padding:calc(6px * ${S});position:relative;text-shadow:0 1px 0 #000}
.ds-panel.ds-window{position:absolute}
.ds-panel.ds-flat{border-width:calc(6px * ${S});border-image-slice:12}
.ds-btn{${bi(A.button, 6, `calc(6px * ${S})`)}display:inline-flex;align-items:center;justify-content:center;gap:calc(6px * ${S});min-height:calc(28px * ${S});padding:calc(2px * ${S}) calc(14px * ${S});font-weight:700;letter-spacing:.04em;text-shadow:0 1px 0 #000,0 0 6px #5a0c1c;cursor:pointer;user-select:none;background:none;outline:none;margin:0;transition:filter .12s}
.ds-btn:hover{border-image-source:url(${A.buttonHover});filter:brightness(1.08);color:var(--ds-gold-hi)}
.ds-btn:active,.ds-btn.active{border-image-source:url(${A.buttonDown});padding-top:calc(4px * ${S});padding-bottom:0}
.ds-btn:disabled,.ds-btn.disabled,.ds-btn[aria-disabled=true]{border-image-source:url(${A.buttonDisabled});color:#6a6a76;text-shadow:none;cursor:not-allowed;filter:none}
.ds-btn:focus-visible,.ds-slot:focus-visible,.ds-tab:focus-visible,.ds-input:focus-visible,.ds-scroll:focus-visible{outline:calc(2px * ${S}) solid var(--ds-focus);outline-offset:calc(2px * ${S});box-shadow:0 0 0 calc(4px * ${S}) rgba(122,216,255,.25)}
.ds-slot{${bi(A.slot, 4, `calc(4px * ${S})`)}display:inline-block;width:calc(40px * ${S});height:calc(40px * ${S});position:relative;padding:0;cursor:pointer;background:none}
.ds-slot:hover{filter:brightness(1.25)}
.ds-slot.selected,.ds-slot[aria-selected=true]{border-image-source:url(${A.slotSelected})}
.ds-slot.disabled{filter:grayscale(1) brightness(.6)}
.ds-slot>canvas,.ds-slot>img{display:block;width:100%;height:100%;image-rendering:pixelated}
.ds-slot .ds-count{position:absolute;right:calc(2px * ${S});bottom:0;font-size:calc(11px * var(--text-scale));font-weight:700;text-shadow:1px 1px 0 #000,-1px -1px 0 #000,1px -1px 0 #000,-1px 1px 0 #000}
${[0, 1, 2, 3, 4, 5, 6].map((i) => `.ds-r${i}{--rc:${['#dfe6ff', '#6dff7a', '#58b4ff', '#d49cff', '#ffae3a', '#ff6fa8', '#fff08a'][i]}}`).join('\n')}
.ds-slot[class*=ds-r]{box-shadow:inset 0 0 calc(8px * ${S}) -1px var(--rc),0 0 calc(5px * ${S}) -1px var(--rc)}
.ds-slot.ds-r0{box-shadow:none}
.ds-r6{animation:ds-shimmer 2.2s ease-in-out infinite alternate}
@keyframes ds-shimmer{from{filter:brightness(1)}to{filter:brightness(1.35) saturate(1.2)}}
.ds-bar{${bi(A.barFrame, 4, `calc(4px * ${S})`)}position:relative;height:calc(20px * ${S});min-width:calc(60px * ${S});background:none;overflow:visible}
.ds-bar>.ds-bar-fill{position:absolute;left:0;top:0;bottom:0;width:calc(var(--pct,100) * 1%);background:url(${A.barHp}) 0 0/auto 100% repeat-x;image-rendering:pixelated;transition:width .25s steps(8)}
.ds-bar.mp>.ds-bar-fill{background-image:url(${A.barMp})}.ds-bar.xp>.ds-bar-fill{background-image:url(${A.barXp})}.ds-bar.st>.ds-bar-fill{background-image:url(${A.barSt})}
.ds-bar>.ds-bar-text{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:calc(11px * var(--text-scale));font-weight:700;text-shadow:1px 1px 0 #000,-1px -1px 0 #000;pointer-events:none}
.ds-bar.sm{height:calc(12px * ${S})}
.ds-tab{${bi(A.tab, '6 6 0 6', `calc(6px * ${S}) calc(6px * ${S}) 0 calc(6px * ${S})`)}display:inline-flex;align-items:center;min-height:calc(28px * ${S});padding:0 calc(12px * ${S});cursor:pointer;color:var(--ds-text-dim);background:none;font-weight:700;margin-right:calc(2px * ${S})}
.ds-tab:hover{color:var(--ds-text)}
.ds-tab.active,.ds-tab.on,.ds-tab[aria-selected=true]{border-image-source:url(${A.tabActive});color:var(--ds-gold-hi)}
.ds-tooltip{${bi(A.tooltip, 6, `calc(6px * ${S})`)}position:absolute;z-index:1000;pointer-events:none;max-width:calc(280px * ${S});padding:calc(4px * ${S}) calc(6px * ${S});font-size:calc(13px * var(--text-scale));text-shadow:0 1px 0 #000}
.ds-tooltip .ds-tt-name{font-weight:700;color:var(--rc);font-size:calc(15px * var(--text-scale))}
.ds-scroll{overflow:auto;scrollbar-width:thin;scrollbar-color:#c28c1e #120a14}
.ds-scroll::-webkit-scrollbar{width:calc(10px * ${S});height:calc(10px * ${S})}
.ds-scroll::-webkit-scrollbar-track{background:url(${A.scrollTrack}) 0 0/100% 100%;image-rendering:pixelated}
.ds-scroll::-webkit-scrollbar-thumb{background:url(${A.scrollThumb}) 0 0/100% 100%;image-rendering:pixelated;min-height:calc(24px * ${S})}
.ds-scroll::-webkit-scrollbar-corner{background:#120a14}
.ds-title{font-family:var(--ds-title-font);font-size:calc(20px * var(--text-scale));font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:var(--ds-gold);text-shadow:0 2px 0 #3a0612,0 0 8px rgba(192,36,56,.7),0 -1px 0 #fbe488;margin:0 0 calc(6px * ${S});text-align:center}
.ds-title.sm{font-size:calc(15px * var(--text-scale))}
.ds-input{${bi(A.input, 4, `calc(4px * ${S})`)}background:none;min-height:calc(28px * ${S});padding:0 calc(6px * ${S});outline:none;color:var(--ds-text);caret-color:var(--ds-gold)}
.ds-input::placeholder{color:#6a5e48}
.ds-divider{height:calc(8px * ${S});margin:calc(6px * ${S}) 0;background:url(${A.divider}) center/auto 100% repeat-x;image-rendering:pixelated;border:0}
.ds-corner{position:absolute;width:calc(16px * ${S});height:calc(16px * ${S});background:url(${A.corner}) 0 0/100% 100% no-repeat;image-rendering:pixelated;pointer-events:none}
.ds-corner.tr{transform:scaleX(-1);right:0;top:0}.ds-corner.bl{transform:scaleY(-1);left:0;bottom:0}.ds-corner.br{transform:scale(-1,-1);right:0;bottom:0}.ds-corner.tl{left:0;top:0}
.ds-text-dim{color:var(--ds-text-dim)}.ds-gold{color:var(--ds-gold)}.ds-crimson{color:var(--ds-crimson)}
.ds-fade-in{animation:ds-fade .25s ease-out}@keyframes ds-fade{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}
${THEME_CSS}
/* high contrast: flat, thick borders, pure colours, no ornaments */
.hc{--ds-text:#ffffff;--ds-text-dim:#e0e0e0;--ds-gold:#ffe45a;--ds-gold-hi:#ffffff;--ds-focus:#00ffff}
.hc .ds-panel,.hc .ds-tooltip{border-image:none;border:calc(3px * ${S}) solid #fff;background:#000;padding:calc(8px * ${S})}
.hc .ds-btn{border-image:none;border:calc(3px * ${S}) solid #fff;background:#000;color:#fff;text-shadow:none}
.hc .ds-btn:hover{background:#ffe45a;color:#000}.hc .ds-btn:disabled,.hc .ds-btn.disabled{border-color:#888;color:#aaa;background:#222}
.hc .ds-slot{border-image:none;border:calc(2px * ${S}) solid #fff;background:#000}.hc .ds-slot.selected{border-color:#ffe45a;outline:calc(2px * ${S}) solid #ffe45a}
.hc .ds-bar{border-image:none;border:calc(2px * ${S}) solid #fff;background:#000}
.hc .ds-tab,.hc .ds-input{border-image:none;border:calc(2px * ${S}) solid #fff;background:#000;color:#fff}.hc .ds-tab.active{background:#ffe45a;color:#000}
.hc .ds-corner,.hc .ds-divider{display:none}.hc .ds-title{text-shadow:none;color:#ffe45a}
/* reduced motion */
.reduced-motion *,.reduce-motion *{animation:none!important;transition:none!important}
@media (prefers-reduced-motion:reduce){.ds-fade-in,.ds-r6{animation:none!important}.ds-bar>.ds-bar-fill,.ds-btn{transition:none!important}}
/* text scale helpers */
.ds-text-sm{--text-scale:.85}.ds-text-lg{--text-scale:1.2}.ds-text-xl{--text-scale:1.45}
.ds-ui-1x{--ui-scale:1}.ds-ui-2x{--ui-scale:2}.ds-ui-3x{--ui-scale:3}
`;
}

export function setUIScale(scale = 1, root = typeof document !== 'undefined' ? document.documentElement : null) { if (root) root.style.setProperty('--ui-scale', String(scale)); }
export function setTextScale(scale = 1, root = typeof document !== 'undefined' ? document.documentElement : null) { if (root) root.style.setProperty('--text-scale', String(scale)); }
export function setHighContrast(on, root = typeof document !== 'undefined' ? document.documentElement : null) { if (root) root.classList.toggle('hc', !!on); }
export function setReducedMotion(on, root = typeof document !== 'undefined' ? document.documentElement : null) { if (root) root.classList.toggle('reduced-motion', !!on); }
