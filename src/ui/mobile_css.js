// Touch-UI stylesheet. Everything is scoped under `html.tui` (set by touch.js on phones / tablets / the Android shell) so the desktop UI is untouched.
// Palette: strictly white / black / gold; icons are the code-drawn masks (.gi); Thai stays on the vector font, Latin digits on the pixel font.
export const MOBILE_CSS = `
html.tui,html.tui body{touch-action:manipulation;-webkit-tap-highlight-color:transparent;-webkit-touch-callout:none;overscroll-behavior:none}
html.tui #game{touch-action:none}
html.tui .ds-btn,html.tui .ds-tab,html.tui .ds-slot,html.tui button{touch-action:manipulation;-webkit-tap-highlight-color:transparent}
html.tui .ds-btn:hover:not(:disabled){background:linear-gradient(180deg,#383838,#242424);border-color:#7a6430}
html.tui .ds-btn:active:not(:disabled),html.tui .ds-tab:active{filter:brightness(1.35);transform:scale(.97)}
/* ---------- in-game touch controls ---------- */
.m-root{position:fixed;inset:0;pointer-events:none;z-index:6;user-select:none;-webkit-user-select:none;touch-action:none}
.m-root>*{position:absolute}
.m-joyzone{pointer-events:auto;touch-action:none;background:transparent}
.m-joy{--d:calc(var(--jr,58px)*2);width:var(--d);height:var(--d);margin:calc(var(--jr,58px)*-1) 0 0 calc(var(--jr,58px)*-1);border-radius:50%;border:2px solid rgba(255,216,106,.65);background:radial-gradient(circle,rgba(0,0,0,.12) 0 58%,rgba(0,0,0,.34) 100%);box-shadow:0 0 0 1.5px rgba(0,0,0,.7),inset 0 0 12px rgba(0,0,0,.5);opacity:0;transition:opacity .12s;pointer-events:none}
.m-joy.on{opacity:var(--m-op,.85)}.m-joy.hint{opacity:.3}.m-joy.hint.hid{opacity:0}
.m-joyk{position:absolute;left:50%;top:50%;width:calc(var(--jr,58px)*.9);height:calc(var(--jr,58px)*.9);margin:calc(var(--jr,58px)*-.45) 0 0 calc(var(--jr,58px)*-.45);border-radius:50%;background:radial-gradient(circle at 34% 28%,#fff1b8,#d4a84a 58%,#7a5a14);border:2px solid #000;box-shadow:0 0 0 2px rgba(255,255,255,.55),0 2px 6px rgba(0,0,0,.6)}
.m-btn{pointer-events:auto;box-sizing:border-box;border-radius:50%;display:flex;align-items:center;justify-content:center;flex-direction:column;color:#fff;background:radial-gradient(circle at 34% 28%,rgba(78,64,32,.94),rgba(10,9,6,.92) 74%);border:2px solid #d4a84a;box-shadow:0 0 0 1.5px #000,0 3px 8px rgba(0,0,0,.65),inset 0 0 0 1px rgba(255,255,255,.14);opacity:var(--m-op,.85);transition:transform .06s,filter .06s;-webkit-tap-highlight-color:transparent;touch-action:none;font-family:inherit}
.m-ic{display:block;width:50%;height:50%;position:relative;pointer-events:none;z-index:1}.m-ic i{display:block;width:100%;height:100%;color:#fff;filter:drop-shadow(0 1px 0 #000)}
.m-ic canvas{position:absolute;left:-10%;top:-10%;width:120%;height:120%;image-rendering:pixelated;border-radius:50%}
.m-cd{position:absolute;inset:0;border-radius:50%;background:conic-gradient(from 0deg,rgba(0,0,0,.72) calc(var(--cd,0)*360deg),transparent 0);pointer-events:none;z-index:2}
.m-cdt{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font:700 16px/1 "Sarabun",system-ui,sans-serif;color:#fff;text-shadow:0 0 3px #000,0 1px 2px #000;pointer-events:none;z-index:3}
.m-badge{position:absolute;right:-3px;bottom:-3px;min-width:19px;height:19px;padding:0 4px;box-sizing:border-box;border-radius:10px;background:#000;border:1.5px solid #d4a84a;color:#fff;font:700 11px/16px system-ui,sans-serif;text-align:center;z-index:4;pointer-events:none}.m-badge:empty{display:none}
.m-lbl{position:absolute;bottom:4px;left:0;right:0;text-align:center;font:700 9px/1 system-ui,"Sarabun",sans-serif;letter-spacing:.04em;color:#ffe08a;text-shadow:0 1px 1px #000;pointer-events:none;z-index:3}
.m-btn.has-lbl .m-ic{margin-top:-7px;width:44%;height:44%}
.m-btn.atk{background:radial-gradient(circle at 34% 28%,#fff0b0,#d4a84a 56%,#7a5a14);border:3px solid #fff7d6;color:#000;box-shadow:0 0 0 2px #000,0 4px 12px rgba(0,0,0,.7),inset 0 0 14px rgba(255,255,255,.25)}
.m-btn.atk .m-ic{width:54%;height:54%}.m-btn.atk .m-ic i{color:#140e02;filter:drop-shadow(0 1px 0 rgba(255,255,255,.4))}
.m-btn.skill .m-ic{width:78%;height:78%}.m-btn.skill{overflow:visible}
.m-btn.skill.empty{background:rgba(0,0,0,.28);border-style:dashed;border-color:rgba(212,168,74,.6);opacity:calc(var(--m-op,.85)*.6)}
.m-btn.skill.empty::after{content:'+';font:700 24px/1 system-ui;color:#d4a84a}
.m-btn.nomana{filter:brightness(.55) saturate(.5)}.m-btn.unlearned{filter:grayscale(1) brightness(.6)}
.m-btn.down{transform:scale(.92);filter:brightness(1.3)}
.m-btn.rep{box-shadow:0 0 0 3px #ffe08a,0 0 14px 4px rgba(255,216,106,.7)}
.m-btn.active{border-color:#fff;background:radial-gradient(circle at 34% 28%,#c79a35,#5a420f 76%);box-shadow:0 0 0 1.5px #000,0 0 12px 3px rgba(255,216,106,.75)}
.m-btn.pot.hp .m-ic i{color:#ff8a8a}.m-btn.pot.mp .m-ic i{color:#8ac4ff}
.m-btn.ctx{display:none}.m-btn.ctx.show{display:flex;animation:m-pulse 1.1s ease-in-out infinite}
.m-btn.use.show{background:radial-gradient(circle at 34% 28%,#f2d681,#a8842f 72%);border-color:#fff}.m-btn.use .m-ic i{color:#140e02}.m-btn.use .m-lbl{color:#140e02}
.m-btn.xform.show{border-color:#fff;background:radial-gradient(circle at 34% 28%,#8a1c4a,#1a0510 76%)}
.m-btn.hid{display:none}
@keyframes m-pulse{50%{box-shadow:0 0 0 1.5px #000,0 0 14px 5px rgba(255,216,106,.85)}}
.m-aim{display:none;width:150px;height:4px;margin-top:-2px;transform-origin:0 50%;background:linear-gradient(90deg,rgba(255,224,138,.95),rgba(255,224,138,0));border-radius:2px;pointer-events:none}
/* ---------- compact HUD ---------- */
html.tui .hud-hotbar,html.tui .hud-potions,html.tui .hud-menu,html.tui .hud-farm,html.tui .hud-gold,html.tui .hud-set,html.tui .hud-fps,html.tui #gm-open{display:none!important}
html.tui #hud [data-hud]{translate:none!important;scale:none!important}
html.tui .hud-left{--s:var(--m-s,1);zoom:var(--s);left:calc((var(--m-ins-l,0px) + 8px)/var(--s))!important;top:calc((var(--m-ins-t,0px) + 6px)/var(--s))!important;width:196px;padding:4px 6px 5px;background:linear-gradient(180deg,rgba(14,12,8,.78),rgba(0,0,0,.66));border-width:1px;border-color:rgba(212,168,74,.7);box-shadow:0 0 0 1px #000;pointer-events:none;filter:none!important}
html.tui .hud-left .hud-head{gap:6px}html.tui .hud-left .ds-portrait{width:30px;height:30px;border-width:1px}
html.tui .hud-name{font-size:12px;line-height:1.1}html.tui .hud-lvl{font-size:10px;line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:150px}
html.tui .hud-left .ds-bar{height:13px;margin:3px 0 0;border-width:1px}html.tui .hud-left .ds-bar.st{display:none}
html.tui .hud-left .ds-bar::before{font-size:8px;line-height:13px;left:3px}html.tui .hud-left .ds-bar-text{font-size:9px;line-height:13px}
html.tui .hud-left .ds-bar.xp{height:6px}html.tui .hud-left .ds-bar.xp .ds-bar-text,html.tui .hud-left .ds-bar.xp::before{display:none}
html.tui .hud-left .ds-bar.sin{height:9px;pointer-events:auto}html.tui .hud-left .ds-bar.sin::before{font-size:7px;line-height:9px}html.tui .hud-left .ds-bar.sin .ds-bar-text{font-size:7px;line-height:9px}
html.tui .hud-left .hud-buffs{margin-top:3px;gap:2px}html.tui .buff{font-size:9px;padding:0 3px}
html.tui .hud-right{display:contents!important}
html.tui .hud-minip{position:absolute!important;top:var(--m-mini-top,64px);right:var(--m-mini-x,8px);width:var(--m-mini-w,88px);padding:2px;box-sizing:border-box;background:rgba(0,0,0,.6);border-width:1px;border-color:rgba(212,168,74,.8);box-shadow:0 0 0 1px #000;filter:none!important;pointer-events:auto}
html.tui .hud-minip .hud-mini{width:100%;height:auto;aspect-ratio:4/3;display:block}
html.tui .hud-map{position:absolute;left:0;right:0;bottom:2px;margin:0;font-size:9px;line-height:1.1;color:#fff;text-shadow:0 0 2px #000,0 1px 1px #000;pointer-events:none;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;padding:0 3px;text-align:center}
html.tui .hud-tracker{position:absolute;left:calc(var(--m-ins-l,0px) + 8px);top:var(--m-trk-top,64px);width:178px;pointer-events:auto;display:flex;flex-direction:column;gap:3px}
html.tui .hud-tracker:empty{display:none}
html.tui .hud-tracker .trk{margin:0;padding:5px 8px;font-size:11px;min-height:32px;box-sizing:border-box;align-items:center;background:rgba(0,0,0,.62);border-width:1px;border-color:rgba(212,168,74,.7);box-shadow:0 0 0 1px #000;filter:none!important}
html.tui .hud-tracker.collapsed .trk{display:none}
html.tui .hud-tracker.collapsed::before{content:'';display:block;width:48px;height:48px;box-sizing:border-box;border-radius:50%;border:2px solid #d4a84a;background:rgba(0,0,0,.7) var(--ic-scroll) center/50% no-repeat;-webkit-mask:none}
html.tui .hud-boss{top:calc(var(--m-ins-t,0px) + 56px)!important;width:min(300px,calc(100vw - 440px));padding:3px 8px;background:rgba(0,0,0,.72);filter:none!important}
html.tui .hud-boss .boss-name{font-size:11px;letter-spacing:.06em}html.tui .hud-boss .ds-bar.big{height:12px}
html.tui .hud-ann{top:32%!important}html.tui .ann-main{font-size:20px!important}html.tui .ann-sub{font-size:12px!important}
html.tui .hud-log{top:calc(var(--m-ins-t,0px) + 6px)!important;bottom:auto!important;left:calc(var(--m-ins-l,0px) + 216px)!important;width:min(330px,calc(100vw - var(--m-ins-l,0px) - var(--m-ins-r,0px) - 400px))!important;max-height:46px;font-size:11px;line-height:1.3;padding:2px 6px;background:rgba(0,0,0,.45)!important;border-left:2px solid rgba(212,168,74,.8);pointer-events:none}
html.tui .hud-log .lg{overflow:hidden}
html.tui .hud-console{position:fixed!important;left:calc(var(--m-ins-l,0px) + 8px)!important;right:calc(var(--m-ins-r,0px) + 128px)!important;width:auto!important;bottom:calc(var(--kb,0px) + var(--m-ins-b,0px) + 8px)!important;height:48px;font-size:16px;box-sizing:border-box;z-index:30}
.m-send{display:none;position:fixed!important;pointer-events:auto;z-index:31;width:52px;height:48px;padding:0!important;bottom:calc(var(--kb,0px) + var(--m-ins-b,0px) + 8px);right:calc(var(--m-ins-r,0px) + 8px);align-items:center;justify-content:center;font-size:22px}.m-send.x{right:calc(var(--m-ins-r,0px) + 68px)}
.m-send.show{display:flex}.m-send .gi{width:1.2em;height:1.2em}
html.tui-lh .hud-left{left:auto!important;right:calc((var(--m-ins-r,0px) + 8px)/var(--s))!important}
html.tui-lh .hud-minip{right:auto;left:var(--m-mini-x,8px)}
html.tui-lh .hud-tracker{left:auto;right:calc(var(--m-ins-r,0px) + 8px)}
html.tui-lh .hud-log{left:auto!important;right:calc(var(--m-ins-r,0px) + 216px)!important}
html.tui #tutorial{top:calc(var(--m-ins-t,0px) + 52px)!important;left:50%!important;min-width:0!important;width:min(360px,calc(100vw - 440px));max-width:none!important;padding:5px 10px!important;background:rgba(0,0,0,.82);filter:none!important;z-index:7}
html.tui #tutorial div{font-size:12px!important;margin:2px 0!important}html.tui #tutorial .ds-btn{min-height:40px;padding:2px 14px;font-size:13px}
.m-hl{animation:m-hl 0.9s ease-in-out infinite;z-index:2}.m-joy.hint.m-hl{opacity:.9}
@keyframes m-hl{50%{box-shadow:0 0 0 4px #fff,0 0 20px 8px rgba(255,216,106,.95)}}
/* ---------- windows = full-screen sheets ---------- */
html.tui .ds-window{position:fixed!important;left:var(--m-ins-l,0px)!important;top:var(--m-ins-t,0px)!important;right:var(--m-ins-r,0px)!important;bottom:var(--m-ins-b,0px)!important;width:auto!important;height:auto!important;max-width:none!important;max-height:none!important;margin:0!important;display:flex!important;flex-direction:column;translate:none!important;scale:none!important;border-radius:0;filter:none!important;animation:none!important;transform:none!important}
html.tui .ds-title{flex:none;min-height:52px;box-sizing:border-box;padding:0 0 0 14px!important;margin:0!important;font-size:17px!important;align-items:center}
html.tui .ds-title>span{flex:1;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
html.tui .ds-close{flex:none;width:60px;height:52px!important;min-height:52px!important;padding:0!important;font-size:22px!important;border-radius:0!important;border-width:0 0 0 2px!important;display:flex;align-items:center;justify-content:center}
html.tui .ds-body{flex:1 1 auto;min-height:0;max-height:none!important;overflow-y:auto;overflow-x:hidden;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;touch-action:pan-y;padding:8px 12px 16px!important}
html.tui .ds-tab{min-height:44px;padding:0 14px;font-size:14px}
html.tui .ds-btn{min-height:44px;font-size:14px}html.tui .ds-btn.sm{min-height:44px;font-size:13px;padding:0 12px}
html.tui .ds-input,html.tui select.ds-input{min-height:44px;font-size:16px;box-sizing:border-box}
html.tui input[type=range]{height:44px}html.tui input[type=checkbox]{width:28px;height:28px}
/* ---- inventory: grid + detail panel side by side, one scroller per pane ---- */
html.tui #win-inventory .ds-body{overflow:hidden;display:flex;padding:6px 8px!important}
html.tui #win-inventory .inv-layout{display:flex;flex-direction:row;gap:10px;flex:1;min-height:0;width:100%}
html.tui #win-inventory .inv-left{flex:1 1 0;min-width:0;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;padding-right:2px}
html.tui #win-inventory .inv-right{flex:0 0 clamp(240px,36%,360px);width:auto!important;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}
html.tui #win-inventory .inv-left>.ds-row{flex-wrap:wrap;margin:0 0 6px;gap:6px;padding:0}
html.tui #win-inventory .ds-tabs{flex-wrap:wrap;margin:0;flex:1 1 auto;gap:4px;overflow:visible}html.tui #win-inventory .ds-tab{border-bottom:2px solid #3a3a3a;white-space:nowrap;padding:0 10px;flex:1 1 auto}
html.tui #win-inventory .inv-left>.ds-row .ds-input{flex:1 1 90px;min-width:90px}html.tui #win-inventory .inv-left>.ds-row>.ds-btn{flex:1 1 auto}
html.tui #win-inventory .sel-tools{flex-wrap:wrap;gap:6px;margin:0 0 6px}html.tui #win-inventory .sel-tools .ds-btn{flex:1 1 auto;min-height:44px;white-space:nowrap;padding:0 8px}
html.tui #win-inventory .inv-grid,html.tui #win-inventory .inv-grid.sm{grid-template-columns:repeat(auto-fill,minmax(52px,1fr))!important;gap:6px!important;justify-content:stretch!important}
html.tui .inv-grid .ds-slot,html.tui .eq-grid .ds-slot{width:auto!important;height:auto!important;aspect-ratio:1/1;min-width:48px!important;min-height:48px!important}
html.tui .inv-grid .ds-slot canvas,html.tui .eq-grid .ds-slot canvas,html.tui .stash-layout .ds-slot canvas{width:calc(100% - 10px)!important;height:calc(100% - 10px)!important;left:5px!important;top:5px!important}
html.tui .inv-grid .ds-slot .cnt{font-size:12px;right:4px;bottom:2px}
html.tui .eq-grid{grid-template-columns:repeat(3,1fr);gap:6px}html.tui .eq-cell small{font-size:11px}
html.tui .inv-info .tip-item{font-size:13px}html.tui .inv-info .ds-row.wrap{display:grid;grid-template-columns:1fr 1fr;gap:6px}html.tui .inv-info .ds-btn{min-height:48px;margin:0}
html.tui #win-inventory .inv-bar{flex-wrap:wrap;font-size:12px}html.tui #win-inventory .rar-legend{display:none}
@media (max-aspect-ratio:1/1){html.tui #win-inventory .inv-layout{flex-direction:column;overflow-y:auto}html.tui #win-inventory .inv-left,html.tui #win-inventory .inv-right{flex:none;overflow:visible}html.tui #win-inventory .ds-body{overflow-y:auto}}
html.tui #win-stash .stash-layout{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:8px}html.tui #win-stash .stash-layout>div{min-width:0}
html.tui #win-stash .inv-grid,html.tui #win-stash .inv-grid.sm{grid-template-columns:repeat(auto-fill,minmax(48px,1fr))!important;gap:4px!important;justify-content:stretch!important}
html.tui .pe-hb,html.tui .pe-list{display:flex;flex-wrap:wrap;gap:6px}html.tui .pe-hb .ds-slot,html.tui .pe-list .ds-slot{width:48px!important;height:48px!important;min-width:48px;min-height:48px}
html.tui .pre-bar{gap:3px}
/* ---- skills / character / quests / lists ---- */
html.tui .sk-grid{grid-template-columns:repeat(auto-fill,minmax(240px,1fr))!important;gap:8px}
html.tui .sk-cell{min-height:64px;padding:6px}html.tui .sk-act{display:flex;gap:6px;flex-wrap:wrap}html.tui .sk-act .ds-btn{min-width:48px}
html.tui .sk-hotbar{display:flex;flex-wrap:wrap;gap:6px;align-items:center}html.tui .sk-hotbar .ds-slot{width:48px!important;height:48px!important;min-width:48px;min-height:48px}
html.tui .sk-hotbar .ds-slot.picked-slot{outline:3px solid #ffd04a;box-shadow:0 0 12px rgba(255,208,74,.85)}
html.tui .set-row{min-height:52px;display:flex;align-items:center;flex-wrap:wrap;gap:8px 12px}html.tui .set-row>label{flex:1 1 150px}
html.tui .set-tabs{flex-wrap:nowrap!important;overflow-x:auto;scrollbar-width:none;position:sticky;top:-8px;z-index:3;background:#16151a;margin:0 -12px 6px;padding:2px 12px}html.tui .set-tabs .ds-tab{flex:none;white-space:nowrap}
html.tui .set-seg .ds-btn{min-width:56px}
html.tui .q-row{min-height:52px;padding:6px 8px;display:flex;align-items:center;gap:8px}
html.tui .shop-row{min-height:52px;padding:4px 8px;display:flex;align-items:center;gap:8px}html.tui .shop-row .ds-btn{min-width:64px}
html.tui .ds-ctx{z-index:400}
html.tui .wm-cv{touch-action:none}
html.tui input[type=checkbox],html.tui input[type=radio]{width:44px!important;height:44px!important;margin:2px;flex:none}
html.tui input[type=range]{min-height:44px!important}html.tui .ds-slot.hb,html.tui .ds-slot.inv-slot{min-width:44px;min-height:44px}html.tui #win-stash .ds-body{overflow-x:hidden}
html.tui #win-autofarm .ds-body *,html.tui #win-presets .ds-body *{min-width:0}html.tui #win-autofarm .ds-body div,html.tui #win-presets .ds-body div{flex-wrap:wrap}
html.tui label{min-height:44px;display:inline-flex;align-items:center}html.tui .wm-bar .ds-btn{min-width:48px}
html.tui .set-range{display:flex;align-items:center;gap:10px;flex:1 1 240px;min-width:200px}html.tui .set-range input{flex:1;min-width:140px}html.tui .set-range .set-val{min-width:3.2em;text-align:right}
html.tui #win-skills .ds-body>.ds-row,html.tui #win-skills .ds-body>.ds-tabs{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;margin:0 0 6px}html.tui #win-skills .ds-body>.ds-row>*,html.tui #win-skills .ds-body>.ds-tabs>*{flex:none;white-space:nowrap}
html.tui #win-skills .ds-body>.ds-row .ds-row{flex-wrap:nowrap}html.tui #win-skills .sk-hotbar span:first-child{flex:1 1 100%}
/* ---- bottom sheets: context actions + long-press tooltips ---- */
.m-sheet-back{position:fixed;inset:0;z-index:420;background:rgba(0,0,0,.55);display:flex;align-items:flex-end;justify-content:center;pointer-events:auto}
.m-sheet{width:min(520px,100%);max-height:80%;overflow-y:auto;padding:10px 10px calc(10px + var(--m-ins-b,0px));background:#121114;border:2px solid #d4a84a;border-bottom:0;border-radius:14px 14px 0 0;display:grid;grid-template-columns:1fr 1fr;gap:8px}
.m-sheet .m-act{min-height:52px!important;font-size:15px!important;margin:0!important;display:flex!important;align-items:center;justify-content:center;width:auto!important;text-align:center!important}.m-sheet .m-act.cancel{grid-column:1/-1}
html.tui.tip-sheet .ds-tooltip{position:fixed!important;left:var(--m-ins-l,0px)!important;right:var(--m-ins-r,0px)!important;top:auto!important;bottom:0!important;width:auto!important;max-width:none!important;max-height:62vh;overflow:auto;margin:0 auto;border-radius:14px 14px 0 0;font-size:14px;z-index:430;padding:12px 16px calc(12px + var(--m-ins-b,0px));pointer-events:none}
/* ---- title / slots / character creation: fit the landscape screen, sticky action bar ---- */
html.tui .scr-body{max-width:min(1100px,calc(100vw - var(--m-ins-l,0px) - var(--m-ins-r,0px) - 16px));max-height:calc(100vh - var(--m-ins-t,0px) - var(--m-ins-b,0px) - 8px);-webkit-overflow-scrolling:touch;overscroll-behavior:contain;gap:8px}
html.tui .scr-body .ds-btn.big{min-height:52px;padding:.3em 1.2em;font-size:16px}
html.tui .scr-body h2{margin:0;font-size:18px}
html.tui .slot-card{width:min(230px,28vw);min-height:130px}
html.tui .scr-body.cc-screen{width:100%;max-width:none;max-height:none;height:100%;box-sizing:border-box;padding:4px max(10px,var(--m-ins-r,0px)) max(4px,var(--m-ins-b,0px)) max(10px,var(--m-ins-l,0px));gap:4px;display:flex;flex-direction:column;overflow:hidden}
html.tui .cc-screen>h2{display:none}
html.tui .cc-screen .cc-layout{flex:1 1 auto;min-height:0;display:grid;grid-template-columns:minmax(250px,36%) minmax(0,1fr);gap:10px;align-items:stretch;overflow:hidden;max-width:none;width:100%}
html.tui .cc-screen .cc-left{width:auto;overflow-y:auto;overscroll-behavior:contain;padding-right:2px}html.tui .cc-screen .cc-right{width:auto;overflow-y:auto;overscroll-behavior:contain;padding-right:2px;-webkit-overflow-scrolling:touch}
html.tui .cc-screen .cc-right{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,.85fr);grid-auto-rows:min-content;gap:4px 10px;align-content:start}
html.tui .cc-screen .cc-right>.cc-detail{grid-column:1;grid-row:1/span 6;margin:0;align-self:start}html.tui .cc-screen .cc-right>:not(.cc-detail){grid-column:2}
html.tui .cc-screen .cc-detail .prev{width:84px;height:84px}html.tui .cc-screen .cc-detail .cc-stat{margin:1px 0;font-size:11px;grid-template-columns:4.2em 1fr 2.4em}html.tui .cc-screen .cc-detail h3{font-size:14px;margin:0 0 4px}
html.tui .cc-screen .cc-detail .cc-dirs{display:none}html.tui .cc-screen .cc-detail p{font-size:11px;margin:3px 0}
html.tui .cc-screen .cc-classes{grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}
html.tui .cc-screen .cc-card{min-height:92px;padding:4px 2px;font-size:12px}html.tui .cc-screen .cc-card span{font-size:11px}
html.tui .cc-screen .cc-sins{flex-wrap:wrap;gap:6px}html.tui .cc-screen .cc-sin{flex:1 0 11%;min-width:56px;min-height:60px}
html.tui .cc-screen .cc-gbtn{min-height:44px;flex-direction:row;gap:8px;justify-content:center}html.tui .cc-screen .cc-sin{min-height:0;padding:3px 2px;font-size:10px;line-height:1.15}html.tui .cc-screen .cc-sin canvas{width:26px;height:26px}html.tui .cc-screen .cc-sin small{font-size:9px}
html.tui .cc-screen .cc-foot{flex:none;margin:0;gap:8px;background:rgba(0,0,0,.55);padding:4px 6px;border-top:2px solid #d4a84a}
html.tui .cc-screen .cc-foot label{display:none}html.tui .cc-screen .cc-foot .ds-input{flex:1 1 120px;min-width:0}
html.tui .cc-screen .cc-foot .ds-btn{min-width:0!important;font-size:14px;white-space:nowrap;padding:0 14px}html.tui .cc-screen .cc-foot .ds-btn.big{flex:1 1 auto}
/* ---------- quick menu ---------- */
#win-qmenu .qm-grid{display:grid;grid-template-columns:repeat(var(--qm-cols,5),1fr);grid-auto-rows:var(--qm-th,88px);gap:8px}
.qm-tile{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;font:600 14px "Sarabun",system-ui,sans-serif;color:#fff;background:linear-gradient(180deg,#2c2a24,#0e0d0a);border:2px solid #7a6430;border-radius:10px;min-height:56px;padding:6px}
.qm-tile .gi{width:34px;height:34px;color:#ffd04a}.qm-tile:active{background:linear-gradient(180deg,#7a6430,#3a2e10);border-color:#ffe08a}
`;
