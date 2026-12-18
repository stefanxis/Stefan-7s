// Ending cinematic window: story pages with a typewriter, the sin epilogue, a summary card and scrolling credits.
// Self-contained (inline styles + one injected keyframes rule) so it does not depend on the shared theme sheet.
import { h } from './core.js';
import { STRINGS } from '../data/i18n.js';
import { getGameData } from '../systems/data.js';
import { endingPages, endingTitle, endingStats, endingsSeen, CREDITS, ENDING_SINS } from '../systems/ending.js';

const CSS = '@keyframes ds-credits{from{transform:translateY(calc(70 * var(--uvh)))}to{transform:translateY(-100%)}}@keyframes ds-endfade{from{opacity:0}to{opacity:1}}#win-ending.ds-window{position:fixed!important;left:0!important;top:0!important;width:calc(100 * var(--uvw))!important;height:calc(100 * var(--uvh))!important;max-width:none!important;border:0!important;max-height:none!important;margin:0!important;border-radius:0!important;background:#090909!important;box-shadow:none!important;z-index:9000!important;display:flex;flex-direction:column}#win-ending>header{display:none!important}#win-ending .ds-body{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:0;overflow:hidden;position:relative}';
export function installEndingUI(ui) {
  const g = ui.g; const tx = (en, t) => (g.lang === 'th' ? t : en); const nm = o => ui.name(o);
  STRINGS['win.ending'] = { en: 'The Fall of God', th: 'การล่มสลายของพระเจ้า' };
  if (typeof document !== 'undefined' && !document.getElementById('ds-ending-css')) { const s = document.createElement('style'); s.id = 'ds-ending-css'; s.textContent = CSS; document.head.append(s); }
  let cleanup = null;
  ui.register('ending', { title: 'win.ending', w: 960, pause: true, onClose: () => { cleanup?.(); cleanup = null; }, build(body, _, arg) {
    arg = arg || {}; const c = g.char; const sin = arg.sin || c?.sin || 'wrath'; const hidden = arg.hidden != null ? arg.hidden : !!c?.flags?.endings?.[sin]?.hidden;
    const sd = getGameData().SIN_DEFS?.[sin]; const col = sd?.color || '#ffd84a'; const pages = endingPages(sin, { hidden }); let step = 0, timer = null, shown = 0, phase = 'pages';
    const win = body.parentElement; const sizeFor = () => Math.max(14, Math.min(22, Math.round(innerWidth / 62)));
    const bg = h('div', { style: { position: 'absolute', inset: '0', background: `radial-gradient(ellipse at 50% 38%, ${col}33 0%, #0b0b0b 55%, #070707 100%)`, animation: 'ds-endfade 1.6s ease-out' } }); body.append(bg);
    const stage = h('div', { style: { position: 'relative', maxWidth: '760px', width: '86%', textAlign: 'center', color: '#e9e2f5', animation: 'ds-endfade .8s ease-out' } }); body.append(stage);
    const footer = h('div', { style: { position: 'absolute', bottom: '22px', left: '0', right: '0', textAlign: 'center', color: '#8a7fa0', fontSize: '13px' } }); body.append(footer);
    const skip = h('button', { class: 'ds-btn sm', id: 'end-skip', text: tx('Skip ▸▸', 'ข้าม ▸▸'), style: { position: 'absolute', right: '16px', top: '14px' }, onclick: () => (phase === 'credits' ? stage._back?.() : summary()) }); body.append(skip);
    const stopTimer = () => { if (timer) { clearInterval(timer); timer = null; } };
    const finish = () => { stopTimer(); ui.close('ending'); };
    const pageView = () => {
      phase = 'pages'; stopTimer(); stage.innerHTML = ''; skip.style.display = ''; const pg = pages[step]; const txt = nm(pg.p); shown = 0;
      const head = h('h2', { id: 'end-head', text: nm(pg.h), style: { fontSize: Math.round(sizeFor() * 1.7) + 'px', letterSpacing: '.14em', margin: '0 0 26px', color: pg.sin ? col : '#ffd84a', textShadow: `0 0 18px ${pg.sin ? col : '#ffd84a'}88` } });
      const p = h('p', { id: 'end-text', style: { fontSize: sizeFor() + 'px', lineHeight: '1.75', margin: '0', minHeight: '9em' } });
      stage.append(head, p); footer.textContent = tx('Click / Space to continue', 'คลิก / เว้นวรรคเพื่อไปต่อ') + '   ' + (step + 1) + '/' + pages.length;
      timer = setInterval(() => { shown = Math.min(txt.length, shown + 2); p.textContent = txt.slice(0, shown); if (shown >= txt.length) stopTimer(); }, 28);
      p.dataset.full = txt;
    };
    const advance = () => {
      if (phase === 'pages') { const pEl = stage.querySelector('#end-text'); const full = pEl?.dataset.full || ''; if (shown < full.length) { stopTimer(); shown = full.length; pEl.textContent = full; return; } if (step < pages.length - 1) { step++; pageView(); } else summary(); }
    };
    const summary = () => {
      phase = 'summary'; stopTimer(); stage.innerHTML = ''; skip.style.display = 'none'; footer.textContent = '';
      const title = endingTitle(sin, { hidden }); const stats = endingStats(c, c?.flags || {}, { deaths: c?.flags?.endingDeaths });
      const rows = stats.map(s => h('div', { style: { display: 'flex', justifyContent: 'space-between', gap: '24px', padding: '4px 0', borderBottom: '1px solid #ffffff18' } }, h('span', { text: nm(s.k), style: { color: '#c2bba8' } }), h('b', { text: s.v })));
      const dots = h('div', { style: { margin: '18px 0 4px', display: 'flex', gap: '8px', justifyContent: 'center' } }, ...ENDING_SINS.map(k => { const got = !!c?.flags?.endings?.[k]; const d = h('span', { title: nm(getGameData().SIN_DEFS?.[k]?.name), style: { width: '14px', height: '14px', borderRadius: '50%', background: got ? (getGameData().SIN_DEFS?.[k]?.color || '#fff') : '#2b2b2b', border: '1px solid #ffffff44', boxShadow: got ? `0 0 8px ${getGameData().SIN_DEFS?.[k]?.color || '#fff'}` : 'none' } }); return d; }));
      stage.append(h('div', { text: tx('ENDING', 'ตอนจบ'), style: { color: '#c2bba8', letterSpacing: '.3em', fontSize: '13px' } }), h('h1', { id: 'end-title', text: nm(title), style: { fontSize: Math.round(sizeFor() * 2.2) + 'px', margin: '10px 0 24px', color: col, textShadow: `0 0 24px ${col}99` } }),
        h('div', { style: { maxWidth: '420px', margin: '0 auto', textAlign: 'left', fontSize: sizeFor() - 2 + 'px' } }, ...rows), dots,
        h('div', { text: tx('Endings found: ', 'ตอนจบที่พบ: ') + endingsSeen(c?.flags || {}) + '/7', style: { color: '#8a7fa0', fontSize: '12px', marginBottom: '22px' } }),
        h('div', { class: 'ds-row', style: { display: 'flex', gap: '10px', justifyContent: 'center', flexWrap: 'wrap' } },
          h('button', { class: 'ds-btn', id: 'end-credits', text: tx('Credits', 'เครดิต'), onclick: () => credits() }),
          h('button', { class: 'ds-btn gold', id: 'end-continue', text: tx('Continue playing', 'เล่นต่อ'), onclick: finish }),
          arg.live ? h('button', { class: 'ds-btn', id: 'end-town', text: tx('Return to town', 'กลับเมือง'), onclick: () => { finish(); try { g.loadMap('town', g.mapDef?.id); } catch (e) { } } }) : null));
    };
    const credits = () => {
      phase = 'credits'; stage.innerHTML = ''; skip.style.display = ''; footer.textContent = '';
      const blocks = []; for (const sec of CREDITS) { blocks.push(h('div', { style: { margin: '48px 0 10px', color: '#ffd84a', letterSpacing: '.2em', fontSize: sizeFor() + 2 + 'px' }, text: nm(sec.h) })); for (const l of sec.lines) blocks.push(h('div', { style: { margin: '6px 0', fontSize: sizeFor() + 'px' }, text: typeof l === 'string' ? l : nm(l) })); }
      const n = CREDITS.reduce((a, s) => a + 2 + s.lines.length, 0);
      const roll = h('div', { id: 'end-roll', style: { position: 'absolute', left: '0', right: '0', top: '0', height: '100%', display: 'flex', justifyContent: 'center', alignItems: 'flex-start', overflow: 'hidden' } }, h('div', { style: { textAlign: 'center', animation: `ds-credits ${Math.max(24, n * 1.6)}s linear forwards`, width: '70%', paddingTop: '40px' } }, ...blocks, h('div', { style: { height: 'calc(30 * var(--uvh))' } })));
      body.append(roll); stage.style.display = 'none'; const back = () => { roll.remove(); stage.style.display = ''; summary(); }; roll.addEventListener('animationend', back); roll.addEventListener('click', back); stage._back = back;
    };
    const onKey = e => { if (!ui.isOpen('ending')) return; if (e.code === 'Space' || e.code === 'Enter' || e.code === 'ArrowRight') { if (phase === 'pages') { e.preventDefault(); advance(); } else if (phase === 'credits') { e.preventDefault(); stage._back?.(); } } };
    document.addEventListener('keydown', onKey); cleanup = () => { stopTimer(); document.removeEventListener('keydown', onKey); if (g.char) g.char.flags.endingSeen = (g.char.flags.endingSeen || 0) + 1; };
    stage.addEventListener('click', () => { if (phase === 'pages') advance(); }); bg.addEventListener('click', () => { if (phase === 'pages') advance(); });
    pageView(); return () => { };
  } });
}
