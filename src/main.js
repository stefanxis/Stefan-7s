// DIVINE SINS: The Fall of God — browser entry. Wires data, art, game, UI, input dispatch and the main loop.
import * as ITEMS from './data/items.js';
import * as SKILLS from './data/skills.js';
import * as MONS from './data/monsters.js';
import * as MAPS from './data/maps.js';
import * as QUESTS from './data/quests.js';
import { STRINGS as DATA_STRINGS } from './data/i18n.js';
import { UI_STRINGS } from './ui/strings.js';
import { setGameData } from './systems/data.js';
import { Game } from './game/game.js';
import { installRender } from './game/render.js';
import { installGlue, DEV_BUILD } from './game/glue.js';
import { installDungeon } from './game/dungeonplay.js';
import { installSinPlus } from './game/sinplus.js';
import { installArena } from './game/arena.js';
import { installWP4 } from './game/wp4.js';
import { installSpawn } from './game/spawn.js';
import { installWorldPlay } from './game/worldplay.js';
import { installBotPlay } from './game/botplay.js';
import { installPartyPlay } from './game/partyplay.js';
import { installGapPlay } from './game/gapplay.js';
import { installAutoFarm } from './game/autofarm.js';
import { installAutoUI } from './ui/auto_ui.js';
import { installWorldNews } from './ui/worldnews.js';
import { installPartyUI } from './ui/party_ui.js';
import { versionString } from './systems/worldfx.js';
import { installTutorial } from './ui/tutorial.js';
import * as VfxSkill from './vfx/skillvfx.js';
import * as VfxKit from './vfx/kit.js';
import { installExtra } from './ui/extra.js';
import { installDungeonUI } from './ui/dungeon_ui.js';
import { installAdmin } from './game/adminctx.js';
import { createArt } from './game/art.js';
import { UI, h } from './ui/core.js';
import { Hud } from './ui/hud.js';
import { installWindows } from './ui/windows.js';
import { installWorldWindows } from './ui/world.js';
import { installTown } from './ui/town.js';
import { installSystem } from './ui/system.js';
import { BASE_CSS } from './ui/style.js';
import { registerPixelFont } from './art/pixfont-ttf.js';
import { buildUIKit } from './art/uikit.js';
import { installGlyphIcons } from './art/uiicons.js';
import { DEFAULT_KEYS } from './game/input.js';
import { installGamepad } from './game/gamepad.js';
import { installPerf } from './game/perf.js';
import { installAudio } from './audio/install.js';
import { installPresentation } from './ui/presentation.js';
import { installTouch, touchWanted } from './ui/touch.js';
import { installConcept2 } from './ui/c2_ui.js';
import { installEnding } from './game/ending.js';
import { installAchFeed } from './game/achfeed.js';
import { installEndingUI } from './ui/ending_ui.js';
import { preloadHiRes } from './art/hires.js';
import { installMobilePerf } from './game/mobileperf.js';

function boot() {
  registerPixelFont(); // code-built pixel TTF for all DOM text (canvas text uses the bitmap renderer directly)
  const D = { ...ITEMS, ...SKILLS, ...MONS, ...MAPS, ...QUESTS }; D.BOSS_BY_ID = Object.fromEntries((D.BOSSES || []).map(b => [b.id, b]));
  if (!D.MONSTER_BY_ID) D.MONSTER_BY_ID = Object.fromEntries([...(D.MONSTERS || []), ...(D.BOSSES || [])].map(m => [m.id, m]));
  setGameData(D); window.__D = D;
  const strings = { ...DATA_STRINGS, ...UI_STRINGS };
  const t = (k, lang, v) => { const e = strings[k]; let s = e ? (e[lang] || e.en || k) : (k.includes('.') ? k.split('.').pop() : k); if (v) for (const x in v) s = s.replace('{' + x + '}', v[x]); return s; };
  // styles
  const st = document.createElement('style'); st.textContent = BASE_CSS; document.head.append(st);
  let kit = null; try { kit = buildUIKit(); } catch (e) { console.warn('uikit', e); }
  const app = document.getElementById('app'); const canvas = h('canvas', { id: 'game', tabindex: 0 }); app.append(canvas);
  installRender(Game); installGlue(Game); installAdmin(Game); installDungeon(Game); installSinPlus(Game); installArena(Game); installSpawn(Game); installWP4(Game);
  installWorldPlay(Game); installBotPlay(Game); installPartyPlay(Game); installGapPlay(Game); installAutoFarm(Game); // WP5: weather/events/raid/ambient/death/merc orders (needs render + glue installed first)
  installEnding(Game); installAchFeed(Game); installAudio(Game); installPerf(Game); installMobilePerf(Game); // WP6b: adaptive quality, interpolation, debug overlay (wraps render/step/frame/applySettings/setupAdmin)
  const g = new Game(canvas); g.initMobile(); g.i18n = t; window.__g = g; g.art = createArt(); g.hasProp = k => g.art.hasProp(k); g.setupArt(g.art);
  const ui = new UI(app, g); g.ui = ui; installWindows(ui); installWorldWindows(ui); installTown(ui); installSystem(ui); installExtra(ui); installDungeonUI(ui);
  installWorldNews(ui); // WP5: world/news/adventurer/merchant/merc windows + death window + world chip
  installGlyphIcons(app); // procedural vector icons replace every unicode/emoji glyph in the DOM
  g.hud = new Hud(ui); g.hud.setVisible(false); installTutorial(g, ui);
  installPresentation(g, ui); // WP6a: colour-blind filter, graphics opts, HUD layout, combat log, loot rules, reticle, presets window, tabbed settings
  installEndingUI(ui); installConcept2(ui); installAutoUI(ui); installPartyUI(ui); // concept-art pass (systems 15-28): bilingual titles + concept panels
  g.setupStorage(); g.setupAdmin(); g.setupAudio();
  g.sinColors = { pride: '#ffd84a', greed: '#4ade80', lust: '#ff6ab0', envy: '#3ecf8e', gluttony: '#c98a3c', wrath: '#ff3a2a', sloth: '#6a8cff' };
  // resize
  g.resize = () => { g.canvasRect = null; const dpr = window.devicePixelRatio || 1; const sp = Math.max(2, Math.round(innerWidth * dpr / 430)); /* integer device-pixel scale => every game pixel is exactly sp x sp device pixels (no uneven/blurry pixels) */ const s = sp / dpr; const w = Math.ceil(innerWidth / s), hh = Math.ceil(innerHeight / s); g.resizeView(w, hh, s); if (g.map) g.clampCam(); };
  addEventListener('resize', () => g.resize()); g.resize();
  // settings
  // hi-res class art is decoded BEFORE the first screen (no sprite is ever built without it); a failure just keeps the pixel pack
  const hiReady = window.__hiReady = (g.mob.mobile ? Promise.resolve([]) : preloadHiRes()).catch(() => []); // phones decode only the played class (ensureHiRes in startNew/loadGame)
  g.saves.loadSettings().then(s => { if (s && typeof s === 'object') { Object.assign(g.settings, s); if (s.keys) g.input.keys = s.keys; } if (g.firstRunPerf()) g.saves.saveSettings?.(g.settings); }).catch(() => { }).then(() => hiReady).then(() => { g.applySettings(); ui.showScreen('menu'); });
  // key dispatch (windows & console), independent from game input
  const WIN = { world: 'world', merccmd: 'merccmd', inventory: 'inventory', character: 'character', skills: 'skills', sin: 'sin', map: 'map', quests: 'quests', codex: 'codex', crafting: 'crafting', mercenary: 'mercenary', guild: 'guild', ascension: 'ascension', ladder: 'ladder' };
  addEventListener('keydown', e => {
    if (g.state !== 'play') return; const tgt = e.target; if (tgt && (tgt.tagName === 'INPUT' || tgt.tagName === 'SELECT' || tgt.tagName === 'TEXTAREA')) return;
    const K = g.input.keys;
    if (e.code === K.menu) { e.preventDefault(); if (ui.modalHost.children.length) return; if (ui.open.length) ui.close(ui.open[ui.open.length - 1]); else ui.show('menu'); return; }
    if (e.code === K.chat && !e.repeat && !ui.modalHost.children.length && ui.open.every(o => o === 'login')) { e.preventDefault(); if (ui.open.length) ui.closeAll(); g.hud.openConsole(); return; } // a pending daily-login popup / tutorial never swallows the chat key
    for (const a in WIN) if (e.code === (K[a] || ({ ladder: 'KeyL', world: 'KeyO', merccmd: 'KeyV' })[a] || null) && !e.repeat) { if (a === 'crafting' && !ui.isOpen('crafting') && !g.safe) { ui.toast(ui.t('ui.craftTown'), 'bad'); return; } e.preventDefault(); ui.toggle(WIN[a]); return; }
    if (e.code === K.interact && ui.open.length === 0) { } // handled by game
  });
  installGamepad(g, ui);
  ui.onCommand = line => g.runCommand(line);
  // main loop
  let last = performance.now(); let hudT = 0, rectT = 0;
  const hudEvery = () => (g.mob.mobile ? 125 : 33); // DOM HUD refresh: 10 Hz on phones (hud.update caches per field), ~30 Hz on desktop
  const loop = now => {
    const dt = now - last; last = now;
    try {
      if (document.hidden) { requestAnimationFrame(loop); return; } // background tab / app switched away: no sim, no render
      if (g.state === 'play' && g.char) {
        g.uiBlocking = ui.blocking; if ((rectT -= dt) <= 0 || !g.canvasRect) { rectT = 500; g.canvasRect = canvas.getBoundingClientRect(); } // layout read at 2 Hz instead of every frame
        g.frame(dt); if (!g.paused) g.worldTick(Math.min(0.1, dt / 1000)); if (!(g.lowEnd && (g._lf = !g._lf))) g.render(); hudT += dt; if (hudT > hudEvery()) { hudT = 0; g.hud.update(); } }
      else if (g.state === 'menu') { /* menu screens are DOM driven */ }
    } catch (err) { console.error(err); g.lastError = String(err && err.stack || err); g.errors = (g.errors || 0) + 1; if (g.errors > 50) { g.paused = true; ui.toast('Fatal error: ' + err.message, 'bad'); } }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  document.addEventListener('visibilitychange', () => { if (document.hidden && g.state === 'play') { g.input.down.clear(); if (!ui.open.length) ui.show('menu'); } });
  addEventListener('beforeunload', () => { try { g.saveGame(true); } catch (e) { } });
  window.__ui = ui; if (touchWanted()) installTouch(g); window.__version = versionString(); window.__vfx = { SV: VfxSkill, K: VfxKit };
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
