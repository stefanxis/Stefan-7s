# QA share B: end game (level 100, bosses, ending, achievements)

Method: scripted Playwright (headless chromium) against a dev bundle, driving `window.__g` (Game) and `window.__ui`; boss sweeps step the real game loop (`g.step`, `g.worldTick`). Screenshots: `reports/qa-b-*.png`.

## Bugs found and fixed
1. **No ending at all.** Killing Demiurge (final main quest boss) only paid drops; there was no final storyline, no 7 sin endings, no credits. Added `src/systems/ending.js` (pages, one epilogue per sin in EN/TH, hidden-form "True" variant, credits), `src/game/ending.js` (triggers on the real Demiurge kill, not boss-arena rematches; stored in `char.flags.endings`, saved), `src/ui/ending_ui.js` (full-screen cinematic with typewriter, summary card with 7 sin dots, scrolling credits, Continue / Return to town). Replay from Ascension window; QA command `/admin run story.ending`. Per GDD s.25 there is no New Game+: the character continues into Paragon/Prestige/Mastery.
2. **Most achievements were unreachable.** Metrics crit, gold_earned, sin_level, sin_transform, codex_monsters, cards, sets_completed, enhance_max, cook, socket, pvp_win, guild_war_win, death, pacifist_map, mythic_kill, doppel_kill, divine_item, boss_flawless, boss_speedkill had no emitter. Added `metric` event to `QuestState`, `src/systems/achmetrics.js` (pure derivation) and `src/game/achfeed.js` (hooks + 2 s sync). Two new achievements: Godslayer (ending) and Wordbearer (hidden-form ending).
3. `allocParagon` accepted arbitrary stat keys (and non-integer counts); now whitelisted.

## Verified OK (no bug found)
- All 15 bosses incl. phases 0-2, part breaking, 5 hidden forms (parts and perfect-dodge conditions), first-kill flags/codex/drops, no NaN, no errors (`boss.mjs` sweep, swordsman and mage).
- Throne of Ruin gate (needs Baalzeth + Fallen Seraph), map load, Demiurge spawn.
- Paragon to 500, prestige (reset + bonus), sin awakening, 40+ windows open at max level without NaN/undefined, save/load of ending flags and achievements, Esc closes the cinematic and unpauses.
- Full-gear swordsman kills Demiurge in about 30 s with no deaths (balance note only: endgame boss is easy with set/unique gear).

## Not fixed / not covered
- Balance of the final boss and gear (note above). World boss raid, endless dungeon tiers, mythic crafting chains, mastery, New Game+ (excluded by GDD) were not played in depth in this pass.
- Ending text is original (GDD leaves the conclusion open); Thai copy not reviewed by a native speaker.
- Ending cinematic uses inline styles and is not themed to the new white/black/gold kit.

## Tests
`tests/endgame-qa.test.js` (ending data, recordEnding, metric event, deriveMetrics, no unreachable achievement metric).
