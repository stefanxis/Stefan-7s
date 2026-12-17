// Concept-art UI pass for systems 15-28: bilingual titles, concept layouts, extra panels wired to real game data.
import { h, RCOL } from './core.js';
import { getGameData } from '../systems/data.js';
import { wrapC2I18n } from './c2_strings.js';
import { installAdminUI } from './c2_admin.js';
import { installWorldUI } from './c2_world.js';
import { installHudOverlays } from './c2_hud.js';

export const C2_CSS = `
.adm-navb{text-align:left;width:100%;font-size:.8em}.adm-nav{gap:4px}.adm-perf{font-size:.9em}.adm-out{height:120px;max-height:120px;overflow:auto;background:#07040b;border:1px solid #3a3050;padding:4px;font-size:.72em;white-space:pre-wrap;margin:0}.adm-list{max-height:220px;overflow:auto}
.c2-grid{display:grid;gap:8px}.c2-col{display:flex;flex-direction:column;gap:6px}
.c2-pane{background:linear-gradient(180deg,#1b1424,#120d1a);border:2px solid #4a3a2a;box-shadow:inset 0 0 0 1px #000,inset 0 0 0 2px #6a553040;padding:6px 8px;border-radius:3px;min-width:0}
.c2-pane>.c2-h{margin:-6px -8px 6px;padding:4px 8px;background:linear-gradient(180deg,#2c2038,#1d1428);border-bottom:2px solid #4a3a2a;color:#ffe0a0;font-weight:700;font-size:.82em;letter-spacing:.05em;text-align:center;text-transform:uppercase}
.c2-card{display:flex;gap:8px;align-items:flex-start;background:#120c19;border:2px solid #3a2e4a;border-radius:3px;padding:6px}.c2-card.hot{border-color:#c9a24a;background:#1e1810}.c2-card.rare{border-color:#4a90ff}.c2-card .grow{min-width:0}
.c2-card b.t{color:#ffe0a0}.c2-card .tg{font-size:.82em;font-weight:700}.c2-card small,.c2-dim{color:#a99fb6;font-size:.82em}.c2-ic{width:48px;height:48px;flex:none;background:#0a0710;border:2px solid #4a90ff;image-rendering:pixelated;display:flex;align-items:center;justify-content:center}
.c2-ic canvas{width:44px;height:44px;image-rendering:pixelated}
.c2-foot{margin-top:8px;padding:6px 8px;text-align:center;background:#0f0a15;border:2px solid #4a3a2a;color:#ffd890;font-weight:700;font-size:.85em}
.c2-stat{display:flex;gap:6px;align-items:center;font-size:.86em;margin:3px 0}.c2-stat i{font-style:normal;width:1.4em;text-align:center}
.c2-bar{height:9px;background:#0a0710;border:1px solid #3a3050;border-radius:2px;overflow:hidden}.c2-bar>div{height:100%}
.c2-kv{display:flex;justify-content:space-between;gap:8px;font-size:.86em;padding:1px 0}.c2-kv b{color:#ffe0a0}
.set-foot{justify-content:center;margin-top:10px}.set-seg{display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end}.set-h{margin:.6em 0 .3em;color:#ffe0a0;font-size:.95em}.set-preview{padding:6px 8px;margin-top:6px}
.c2-btn-row{display:flex;gap:6px;flex-wrap:wrap}.c2-tag{display:inline-block;padding:0 6px;border:1px solid #6a5530;border-radius:2px;font-size:.78em;color:#ffe0a0;background:#1a1220}
.c2-hdr{margin:0 0 6px;padding:5px 8px;text-align:center;color:#ffe0a0;font-weight:700;border:2px solid #4a3a2a;background:#0f0a15;font-size:.88em}
.c2-ovl{position:absolute;pointer-events:none;color:#e8e0d0;text-shadow:0 1px 2px #000;font-size:11px;z-index:6}
.c2-ovl .c2-pane{pointer-events:none;background:#0e0914e8}
@media (max-width:700px){.ds-title{font-size:.72em!important}.set-row{flex-wrap:wrap}.set-seg{justify-content:flex-start}.attr-grid,.stat-grid{grid-template-columns:1fr!important}.ds-window .attr-row{flex-wrap:wrap}.c2-grid.c3{grid-template-columns:1fr!important}.c2-grid.c2c{grid-template-columns:1fr!important}}
`;

const TITLE_OF = { hunter: 'hunter', dungeonEntry: 'dungeonEntry', bossChallenge: 'bossChallenge', world: 'world', mercenary: 'mercenary', merccmd: 'merccmd', ascension: 'ascension', guild: 'guild', arena: 'arena', ladder: 'ladder', quests: 'quests', codex: 'codex', menu: 'menu', death: 'death', admin: 'admin', settings: 'settings' };

export function installConcept2(ui) {
  const g = ui.g; wrapC2I18n(g);
  const st = document.createElement('style'); st.textContent = C2_CSS; document.head.append(st);
  for (const id in TITLE_OF) { const d = ui.windows[id]; if (d) d.title = 'c2.t.' + TITLE_OF[id]; }
  const D = () => getGameData(); const tx = (en, t) => (g.lang === 'th' ? t : en); const nm = o => ui.name(o);
  const wrap = (id, fn) => { const d = ui.windows[id]; if (!d || d._c2) return; d._c2 = true; const b0 = d.build; d.build = function (body, u, a) { return fn(b0.bind(this), body, u, a, d) || b0.call(this, body, u, a); }; };
  const ctx = { ui, g, D, tx, nm, h, RCOL, wrap };
  ui.c2 = ctx; installAdminUI(ctx); installWorldUI(ctx); installHudOverlays(ctx); return ctx;
}
