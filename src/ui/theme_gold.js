// Strict WHITE / BLACK / GOLD interface theme (generated CSS only). Appended after the UI-kit CSS so it wins over older rules.
// Tokens: near-black panels, white text, gold trim/accents. Icons are procedural masks (see art/uiicons.js) that inherit currentColor.
// Each window id gets its own header motif (icon + ornament variant) so systems are recognisable while sharing one palette.
const WIN_ICON = { inventory: 'bag', character: 'person', skills: 'spark', shop: 'coin', quests: 'scroll', map: 'map', settings: 'gear', guild: 'shield', sin: 'skull', codex: 'book', crafting: 'hammers', smith: 'hammer', mercenary: 'swords', merccmd: 'flag', titles: 'crown', help: 'book', stash: 'chest', market: 'scale', arena: 'swords', ladder: 'trophy', news: 'scroll', world: 'globe', npc: 'person', hunter: 'target', adventurer: 'person', tokens: 'coin', travelmerchant: 'bag', boards: 'scroll', ascension: 'crown', presets: 'grid', hudedit: 'grid', combatlog: 'scroll', statusguide: 'gem', admin: 'gear', death: 'skull', login: 'person', menu: 'menu' };
const V1 = ['inventory', 'stash', 'shop', 'market', 'smith', 'crafting', 'tokens', 'travelmerchant'];
const V2 = ['skills', 'character', 'titles', 'hunter', 'adventurer', 'mercenary', 'merccmd', 'presets', 'hudedit'];
const V3 = ['quests', 'news', 'boards', 'codex', 'help', 'statusguide', 'combatlog', 'settings', 'npc'];
const V4 = ['guild', 'arena', 'ladder', 'ascension', 'sin', 'world', 'map', 'death'];
const sel = (list, tail) => list.map((i) => `#win-${i}${tail}`).join(',');
export const THEME_CSS = `
:root{--panel:#18181b;--panel2:#26262b;--txt:#ffffff;--dim:#c2bba8;--gold:#ffd04a;--ds-text:#ffffff;--ds-text-dim:#c2bba8;--ds-gold:#ffd04a;--ds-gold-hi:#fff1b0;--ds-focus:#fff1b0;--good:#ffe27a;--bad:#ffffff;--ink-d:#000;--glass:rgba(8,8,10,.82)}
html,body{background:#000}
body:not(.no-vivid) .ds-panel{filter:none}
.ds-panel{color:#fff;text-shadow:0 1px 0 #000;box-shadow:0 10px 30px rgba(0,0,0,.6)}
.ds-window{animation:th-pop .16s ease-out}
@keyframes th-pop{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
.ds-body{padding:.85em;scrollbar-width:thin;scrollbar-color:#e8b83a #0a0a0b}
.ds-title{display:flex!important;background:linear-gradient(180deg,#26262b,#0a0a0b)!important;color:#ffd04a!important;border-bottom:1px solid #e8b83a!important;text-shadow:0 1px 0 #000!important;letter-spacing:.08em;text-transform:none!important;font-size:1.05em!important;margin:0 0 4px!important;padding:.45em .8em!important;text-align:left}
.ds-title>span{display:inline-flex;align-items:center}
.ds-title>span::before{content:'';width:1.25em;height:1.25em;margin-right:.55em;background:#ffd04a;-webkit-mask:var(--wi,var(--ic-gem)) center/contain no-repeat;mask:var(--wi,var(--ic-gem)) center/contain no-repeat}
${Object.entries(WIN_ICON).map(([k, v]) => `#win-${k}{--wi:var(--ic-${v})}`).join('')}
${sel(V1, ' .ds-title')}{border-bottom:3px double #e8b83a!important}
${sel(V2, ' .ds-title')}{border-left:4px solid #e8b83a;border-right:4px solid #e8b83a;border-bottom:1px solid #e8b83a!important;border-radius:2px}
${sel(V3, ' .ds-title')}{background:linear-gradient(90deg,#0a0a0b,#3a3010 50%,#0a0a0b)!important;border-bottom:1px solid #ffd04a!important}
${sel(V4, ' .ds-title')}{background:repeating-linear-gradient(135deg,#e8b83a 0 3px,transparent 3px 9px) bottom/100% 5px no-repeat,linear-gradient(180deg,#26262b,#0a0a0b)!important;padding-bottom:.7em!important;border-bottom:0!important}
.ds-close{background:#0a0a0b!important;color:#ffd04a!important;min-width:1.9em;border-radius:50%}
.ds-close:hover{background:#ffd04a!important;color:#000!important}
.ds-btn{color:#fff;text-shadow:0 1px 0 #000;transition:transform .08s,filter .12s}
.ds-btn:hover:not(:disabled){color:#000!important;text-shadow:none;transform:translateY(-1px)}
.ds-btn:active:not(:disabled){transform:translateY(1px)}
.ds-btn.on{filter:none;color:#000!important;text-shadow:none;background:linear-gradient(180deg,#ffe27a,#e8a81c)!important;box-shadow:0 0 0 1px #fff1b0,0 0 10px rgba(255,208,74,.5)}
.ds-btn.on .gi{color:#000}
.ds-btn.danger{border-color:#fff}
.ds-btn .gi,.ds-tab .gi{color:#ffd04a}.ds-btn:hover .gi{color:#000}
.ds-tab{color:#d8d2c0;text-shadow:0 1px 0 #000}.ds-tab.on,.ds-tab.active{color:#000;text-shadow:none;font-weight:700}.ds-tab.on .gi,.ds-tab.active .gi{color:#000}
.ds-input{color:#fff!important;background:#050506!important;border-color:#e8b83a!important}
.ds-slot.has{box-shadow:inset 0 0 8px -2px var(--rc),0 0 5px -2px var(--rc)}
.ds-slot:hover{filter:brightness(1.3)}
.ds-slot.sel{outline:2px solid #ffd04a;box-shadow:0 0 10px rgba(255,208,74,.6)}
.ds-slot .enh{color:#ffd04a;text-shadow:-1px 0 #000,1px 0 #000,0 -1px #000,0 1px #000}
.ds-bar{background:#050506!important;border-color:#e8b83a!important}
.ds-bar-fill{border-radius:1px}
.ds-bar-fill.hp{background:linear-gradient(180deg,#fff,#e8e8e8 50%,#a8a8a8)!important}
.ds-bar-fill.mp{background:linear-gradient(180deg,#fff1b0,#ffd04a 50%,#b8800e)!important}
.ds-bar-fill.sta{background:linear-gradient(180deg,#d8d8dc,#8a8a90)!important}
.ds-bar-fill.exp{background:linear-gradient(180deg,#fff,#ffd04a)!important}
.ds-bar-fill.sin{background:repeating-linear-gradient(135deg,#ffd04a 0 4px,#b8800e 4px 8px)!important}
.ds-bar-text{color:#fff;font-weight:700;text-shadow:-1px -1px 0 #000,1px -1px 0 #000,-1px 1px 0 #000,1px 1px 0 #000}
.ds-bar::before{color:#fff!important;text-shadow:-1px 0 #000,1px 0 #000,0 -1px #000,0 1px #000}
.ds-tooltip{background:linear-gradient(180deg,#1c1c20f8,#050506f8)!important;border-color:#e8b83a!important;box-shadow:0 6px 22px rgba(0,0,0,.7)}
.tip-name{font-size:1.1em;font-weight:700}
.ds-toast{background:#0a0a0bf2!important;border:1px solid #e8b83a!important;border-left:4px solid #ffd04a!important;border-radius:3px;font-weight:600;color:#fff}
.ds-toast.bad{border-left-color:#fff!important}.ds-toast.good{border-left-color:#ffd04a!important}
.ds-modal{background:rgba(0,0,0,.72)}
.ds-meter{background:#050506;border:1px solid #6a5a2a;color:#fff}.ds-meter.gold{color:#ffd04a;border-color:#e8b83a}
.hud-left{border-radius:2px}.hud-name{color:#ffd04a;font-size:1.05em}.hud-lvl{color:#c2bba8}
.ds-portrait{background:#050506;border:2px solid #e8b83a;border-radius:2px}
.hud-hotbar{gap:4px}
.hb .key{color:#ffd04a;font-weight:700;background:#000c;padding:0 3px;border-radius:2px}
.hb .cd{background:rgba(0,0,0,.72)}
.hb .cnt{color:#fff}
.hb.nomana canvas{filter:grayscale(1) brightness(.55)}
.hud-menu .hud-mb{background:#0a0a0b!important;border:1px solid #e8b83a;border-radius:2px;color:#ffd04a}
.hud-menu .hud-mb:hover{background:#ffd04a!important;color:#000!important}.hud-menu .hud-mb:hover .gi{color:#000}
.hud-menu .hud-mb small{color:#c2bba8}.hud-menu .hud-mb:hover small{color:#000}
.hud-mb .gi{color:#ffd04a;width:1.3em;height:1.3em}
.buff{background:#0a0a0b;border:1px solid #ffd04a;border-radius:2px;color:#fff}.buff.bad{border-color:#fff;border-style:dashed}
.hud-minip{border-radius:2px}.hud-mini{background:#050506;border:1px solid #6a5a2a}.hud-gold{color:#ffd04a}.hud-map{color:#ffd04a}
.hud-log,.lg{background:rgba(0,0,0,.6)!important;border-left:2px solid #e8b83a;color:#fff}
.trk{background:rgba(0,0,0,.65);border-left:3px solid #ffd04a;border-radius:0}
.rar-legend i{border:1px solid #000;border-radius:1px}
.stat-row,.sk-cell,.sin-sec,.q-row,.cx-cell,.shop-row,.adm-cmd,.pre-card,.sg-cell,.sock,kbd{background:rgba(255,255,255,.05)!important;border-color:rgba(232,184,58,.4)!important;border-radius:2px;color:#fff}
.sk-cell:hover,.shop-row:hover,.q-row:hover,.cx-cell:hover{background:rgba(255,208,74,.14)!important;border-color:#ffd04a!important}
.dim,.shop-row .dim,.q-row .dim{color:#c2bba8}
.cl-list,.gal-host,.adm-out{background:#050506!important;border-color:#6a5a2a!important}
.cc-bar{background:#050506;border-color:#6a5a2a}.cc-sin.on{background:rgba(255,208,74,.2)}
.vendor-cv,.prev,.cc-anims canvas,.pre-bar .em,.ds-portrait{background:#0a0a0b!important;border-color:#e8b83a!important;border-radius:2px!important}
.cc-bar i{background:linear-gradient(180deg,#fff1b0,#e8b83a)!important}
.cc-classes .ds-btn,.cc-sins .ds-btn,.cc-gender .ds-btn{color:#fff}
.cc-classes .ds-btn.on,.cc-sins .ds-btn.on,.cc-gender .ds-btn.on{background:linear-gradient(180deg,#2c2610,#0c0a04)!important;color:#fff!important;box-shadow:0 0 0 2px #ffd04a,0 0 14px rgba(255,208,74,.45)}
.cc-classes .ds-btn:hover,.cc-sins .ds-btn:hover,.cc-gender .ds-btn:hover{color:#000!important}
.scr{background:radial-gradient(ellipse at 50% 25%,#2a2410,#000 70%)}
.ds-dialog{border-radius:2px}
.gi{color:inherit}
.hud-mb .gi,.ds-title .gi{color:#ffd04a}
@media (max-width:560px){.hud-hotbar{padding:3px;gap:2px;max-width:100vw}.hud-hotbar .ds-slot{width:31px;height:31px}.hud-hotbar .ds-slot canvas{width:24px;height:24px}.hud-hotbar .hb .key{font-size:8px}.hud-left{width:172px;padding:4px 6px}.hud-right{width:112px}.hud-mini{width:100px;height:75px}.hud-log{display:none}
.ds-btn{min-height:36px}.ds-tab{min-height:34px}.ds-slot{min-width:40px;min-height:40px}.ds-close{min-width:36px!important;min-height:32px!important}.hud-hotbar .ds-slot{min-width:0;min-height:0}}
@media (hover:none){.ds-btn{min-height:40px}}
`;
