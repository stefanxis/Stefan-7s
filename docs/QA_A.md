# QA round A (progression, classes/sins, town services, items, maps, dungeons)

Scripts used (not committed, ad hoc Playwright/headless): per class x sin sweep (42 combos), shop/craft/smith UI click tests, flood-fill reachability of all 49 maps, scripted dungeon clears (key -> mini-boss chain -> boss door -> boss kill), quest completion by event injection, a naive level-up bot.

## Bugs found and fixed
1. Boss/monster crash `Cannot read properties of null (reading 'dur')` in `updateBoss` / windup: a stun or stagger cleared `m.tele` but left `state='windup'`. Reproduced in frost_citadel. Fixed in `src/game/monsters.js` (state reset on stun/stagger plus a guard). Regression test.
2. Player killed by a DoT (burn/poison/bleed) crashed in `Game.kill` (`m.def.look`): `dealRaw` routed the player to the monster kill path. Fixed in `src/game/combat.js` (calls `playerDie`). Regression test.
3. Generic crafting materials (ore/leather/cloth/herb tiers 7-10, herb 10-12) had no source at all, so 81 of 236 recipes (tier 7+ gear) were uncraftable. Added a level-matched generic material roll to `rollDrops` (`src/systems/loot.js`) and made materials of every rarity stockable in the general shop. Test checks every recipe ingredient is obtainable.
4. Town: 15 NPCs but 14 slots, so the Waygate Keeper stood exactly on the Blacksmith. Added a slot in `worldgen.js`. Test added.
5. Shops: secret shop was empty at Lv 1-9 and the general shop shrank to 11 items at Lv 60 and 2 at Lv 100 (narrow level window). Window now widens until >= 16 items; stock also refreshes on level-up (`src/ui/town.js`).
6. NPC dialog: Sin Confessor, Codex Scribe and Waygate Keeper had no button for their own service (sin window / codex / map). Added.

## Verified OK (no bug found)
- All 6 classes x 7 sins: create, level 1 -> 60 (SP 60, 295 stat points), allocate, learn/upgrade every available skill, cast every active class skill and every sin skill; no NaN, no exceptions.
- All 236 recipes craft through the real UI buttons; buy/sell clicks; smith window opens, enhance to +9 works (confirm modal beyond that not automated).
- 43 static quests all completable by events and claimable; dynamic daily/weekly types are wired in wp4.js.
- All 49 maps: every portal, NPC, chest and monster reachable from start (field/arena/secret). Dungeons (11): key altar, mini-bosses, rune puzzles reachable before the boss door; boss, hidden boss and portals reachable once door/seal open (3 seeds each).
- Scripted clears of 11 dungeons' bosses with god-ish character: boss result window shows.

## Not fixed / observations
- Paladin Lv60 atk is about 2x other classes (about 1000 vs 400-560); may be intended STR scaling, balance owner should look.
- Vendor header in the general shop always shows Mira Nightbloom (the potion seller) regardless of who opened it.
- Every NPC offers the general shop button (design choice?).
- Naive level-up bot (no pathing, poor gear logic, 10 sim-minutes per map) stalled at Lv 10 with 1 equipped item; that is mostly bot weakness, so no balance conclusion. A real player pace test is still needed.

## Coverage honesty
Not done: Lv 60-100 / end game is another agent's share; real mouse-driven play of every window; text-overflow screenshot review (UI is being restyled by other agents); stash, guild, mercenary, market, enchant confirm flows only opened/not exhaustively clicked; screenshots saved only in scratch (`/tmp/claude-0/s/568070570587/scratchpad/qaA/*.png`: town.png, shop-*.png, smith0.png, dg-*.png, npc-*.png), not committed.
