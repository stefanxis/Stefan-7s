# Technical architecture

Plain ES modules (no framework), bundled by esbuild (`tools/build.mjs`) into a single `dist/index.html`. Browser canvas 2D at
a low internal resolution (about 427x240) scaled by an integer factor; text is drawn on a second full-resolution canvas.
Node-testable logic is kept free of DOM: tests run with `node --test tests/*.test.js` (156 tests, 16 files).

## Layers (data flows downward, no upward imports except through `Game` prototype installers)
| Layer | Path | Role |
|---|---|---|
| core | `src/core` | seeded RNG (mulberry32, no `Math.random` in procedural logic), canvas factory |
| data | `src/data` | catalogs: items (1891), skills (370), monsters (88 + 15 bosses + 5 hidden), maps (49), quests (43), NPCs (15), bilingual i18n |
| systems | `src/systems` | pure logic: stats, inventory, crafting, loot, economy, quests, dungeon generation, ladder, rewards, boss ranking, AI world sim, guilds, mercenaries, save, admin service |
| game | `src/game` | engine: `game.js` (fixed-step loop, 60 Hz, dt clamp 0.1 s, max 5 steps/frame), combat, monsters/AI, worldgen, nav (A*), arena, dungeon play, spawn, world play, render, glue, admin context, input/gamepad |
| art | `src/art` | procedural sprites, tilesets, props, icons, UI kit, textures, gallery |
| vfx | `src/vfx` | in-house engine (pooled particles + shape effects), kit, recipes, per-skill VFX registry `skills/**` |
| ui | `src/ui` | DOM windows over the canvas, HUD, settings, tutorial |

`src/main.js` boots: builds data index (`window.__D`), installs prototype extensions (`installRender`, `installGlue`, `installAdmin`, ... `installPerf`), creates `Game`, `UI`, `Hud`, then runs the rAF loop (`g.frame(dt)`, `g.worldTick`, `g.render()`).
Extensions are installed as prototype mixins (`installX(Game)`) so work packages stay in separate files.

## Loop and rendering
Fixed timestep `STEP = 1/60`; `Game.frame` accumulates real time and runs `step`. Rendering order: ground cache blit, animated tiles, back effects,
dungeon/resonance, telegraphs, y-sorted entities, front effects (drawn directly into the main context), projectiles, lighting (prebuilt glow sprite, destination-out), weather, floats, text flush.
Hit-flash/tint variants are cached per sheet; ground is one pre-rendered canvas per map.

## Performance layer (`src/game/perf.js`)
- Adaptive quality: `QualityController` samples CPU work (sim+render) and frame interval; slow windows lower a 4-level ladder (particle cap 900/650/400/200, effect cap 40/26/14/8, glow, weather density, lighting); fast windows restore it with hysteresis. Settings: `quality`, `adaptiveQuality`, `lighting`; admin `qa.lowEnd` forces the floor and halves render rate.
- Interpolated rendering: positions are snapshotted before each sim step and lerped by `acc/STEP` at render (player, monsters, minions, projectiles, drops, NPCs, mercenary, camera), restored after; moves over 40 px snap. `settings.interpolate`.
- Pooling: `VfxManager.burst` recycles particle objects; entity draw list and text queue are reused arrays.
- Debug overlay: F3, `settings.debugOverlay`, or admin `qa.frameGraph` (fps, work ms avg/p95/max, quality level, entity counts, particles live/drawn/pool, draw calls, 120-frame graph).
- Benchmark: `node tools/bench.mjs` (see TEST_PLAN). Asset inventory: `node tools/asset-manifest.mjs` (see ASSET_MANIFEST).

## Persistence and admin
IndexedDB saves (3 slots + backups, settings separate), versioned. Admin: `AdminService` (`systems/admin.js`) with a context object built in `game/adminctx.js`; local dev session only when `DEV_BUILD` is true; privileged commands are denied otherwise.

## Deviations from the GDD's technical list (see DECISIONS_AND_ASSUMPTIONS.md)
No TypeScript/Vite/Vitest (ADR-6), no Entity-Component model, no Web Workers (world simulation runs on the main thread in short ticks), no audio.
