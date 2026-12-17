# QA round C: meta / social / persistence / platform systems

Scope: guild, arena (duel, tournament, 3v3, survival, dummy, guild war, boss, raid), ladder, mercenaries, market and economy, token shops,
login/daily/weekly, world events, admin panel, settings, key remap, save/load/export/import, mobile layout and touch, performance, long sessions.
Scripts are in `tools/qa-c/` (Playwright, headless chromium; run after `node tools/build.mjs --dev`). Regression tests: `tests/qa-c.test.js`.
Pets, mounts, mail, friends, party, battle pass and auctions-as-mail do not exist by design (GDD_COVERAGE I14); the market is the only trading system.

## Bugs found and fixed
| # | Bug | Fix |
|---|-----|-----|
| 1 | Arena survival result never shown: dying opened the generic death window and `arenaResult` was skipped (`if (!player.dead)`). Guild war, boss and raid showed both windows, and closing the death window left a stale paused `arenaResult` in town. | glue `death` handler skips the death window inside arena modes (except dummy); every arena end path shows `arenaResult` guarded by `this.arena === a` and closes `death`; `arenaResult` closing while dead respawns to town. |
| 2 | Guild leader pressing Leave left an orphan guild (leave() refuses leaders but UI cleared the player's guild id anyway) and territory/relations stayed. | `GuildWorld.disband` (leader only, refunds funds, frees territory, cleans relations/wars/alliances); both guild windows call it for leaders. |
| 3 | Market: player listings bought by AI traders paid nobody (sunk as `orphan`); expired listings (3 game days) destroyed the item. | `Market.proceeds` / `returned`, `takePlayerMail()`, collected in `Game.collectMarketMail` (gold to wallet, items to bag or stash); persisted in save. |
| 4 | Market: negative/fractional quantity in `buy` could mint gold, NaN price/qty in `list`. A full bag silently ate bought/cancelled items. | qty floor and `>0` guard; `Game.giveItemOrStash`. |
| 5 | `/gm0123` typed in the chat console opened the admin window and the same Enter keypress clicked its focused close button (window flashed and vanished). | `preventDefault()` on Enter in the console. |
| 6 | At UI scale 1.5 plus text scale the settings window (and others) was taller than the viewport and the close button/rows were unreachable. | `.ds-window` max-height/width divide by `--ui-scale`. |
| 7 | No touch controls at all. | `src/ui/touch.js`: joystick, ATK/DASH/USE/HP pads, tap-to-aim; enabled on coarse-pointer devices or `?touch=1`. |
| 8 | Prompt dialogs (guild name, slot number) appended to the default text. | `inp.select()` on open (landed in the UI agent's commit). |
| 9 | Save slot cards showed an empty sin/map line. | save envelope meta carries `sin` and `map`. |

## Verified OK (no bug found)
- All 40 registered windows: every button clicked, 0 page errors (`/tmp/monkey.mjs` pattern).
- Arena modes dummy/duel/tournament/team/survival/guild war: win path, rating deltas, tokens, gold, leave to town, no NaN.
- Long session: 12 simulated minutes over 12 maps with `step` + `worldTick` + render, then 10 minutes over 10 field maps: entity counts, particles, announce queue, market/sim logs all bounded; save size grows about 3 KB/min (log), no errors. Event types (12) all run 40 s each without errors.
- Guild politics sim 100k game seconds: no NaN, member counts consistent, serialization round trip.
- Save/load: round trip of gold, guild, market listing, rating, items; corrupt main falls back to the backup; export/import via real file chooser; tampered checksum and wrong shape rejected.
- Settings: all 9 tabs, every checkbox/select/range toggled, quality x colour-blind rendering, key remap (swap on conflict, Esc cancels, reset), persistence.
- Admin: 84 commands run without exceptions; production-style sessions are denied; chat trigger works after fix 5.
- Bench (mage, swordsman): p95 31 ms / 21.8 ms, PASS (headless software render).
- Mercenary: hire, map hops, arena, expiry, death and respawn; token shops buy; login claim is once per day.

## Not fixed / open
- Thai text in the new pixel font is illegible at small sizes on the 360x640 layout (glyphs overlap); also the HUD left panel plus minimap take about a third of a phone screen. Belongs to the UI/typography owner.
- Fields now spawn about 1150 monsters per map (map-size work in progress): the sim still runs but this is far above the old 40-120; watch performance on real hardware.
- `createChallenge('gauntlet')` throws when the boss list is empty (only reachable by script; UI gates on boss records).
- Guild "war" from the guild window is an instant simulation; the playable guild war is the arena mode. Training button only toasts.
- Market and guild windows were checked structurally and by scripted clicks, not by an end-to-end human-style buy/sell session with screenshots of every tab.
- Real touch hardware, gamepad hardware, and audible audio were not tested (audio hooks only checked for exceptions).

## Screenshots
`reports/qa-c-arenares-survival.png` (before fix: death window), `qa-c-guild3.png`, `qa-c-mob-play.png` (360x640 HUD), `qa-c-mob-touch2.png` (touch controls in combat), `qa-c-set-6.png` (settings at max UI scale, before fix).
