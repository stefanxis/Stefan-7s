# Progress state (for resuming after a usage limit)

Standing orders from the user: finish every unfinished part; play-test every time; find and fix bugs; send report images and an updated artifact after each finished item; if a limit is hit, remember where work stopped and resume without waiting for a command.

Do NOT push to stefanxis/gake any more. Push only to stefanxis/stefan-7s branch claude/divine-sins (clone at /home/user/stefan-7s; copy tracked files except node_modules, dist, reports). Artifact slug b0deb772-ca4c-4d1c-b6dc-72c5c80f36a9 (update with publish_files from a copied dist/index.html). No PR unless asked.

## Done
WP1-WP5, WP6a, WP6b, per-skill VFX, boss sprite redo (Pharaoh, Ignarok front), procedural audio system.

## Running sub-agents (resume with SendMessage if they died on a limit)
- a89067a367d1c2e9f gameplay gaps (3v3 ranged, outskirts, raid arena, event routes, guild war win, gamepad analog, boss tier UI, durability bar)
- a7ff8b7fcbb71665c browser QA bug hunt
- af9a340c6e9234989 VFX weak-spot review + Ignarok side view
- a80fa44f545881acf 8-direction sprite sheets (all chars, monsters, bosses)
- a69908f3d99d53619 UI windows for concept 01-14 (concept art = feature guide only, own design)
- a34ce0d5794e7b998 UI windows for concept 15-28 (same rule)

## After agents report
Run: node tools/build.mjs; node --test tests/*.test.js; tools/playtest.mjs for several classes; /tmp/allmaps.mjs; /tmp/monkey.mjs. Fix failures, screenshot, update artifact, send Thai report with images, push to stefan-7s.
Concept art zip extracted at /tmp/concept (re-extract from /root/.claude/uploads/.../24b0a028-DIVINE_SINS_28_Systems_Concept_Art.zip if missing).

## Update (after limit reset, 12:16 UTC)
Done and pushed to stefan-7s + artifact updated: audio, 8-dir sprites (hand-built class diagonals), UI windows for concept 01-28 (own design), gameplay gaps (3v3 ranged, outskirts, raid arena, routes, guild war win, gamepad analog, boss tier UI, durability bar), VFX review round 1 + Ignarok side, QA round 1.
Running: VFX round 2 (af9a340c6e9234989: faint buffs, fast projectiles, numeric radius check), QA round 2 (a7ff8b7fcbb71665c: remaining bugs, play-through of guild/merc/ladder/quests/prestige), gameplay round 2 (a89067a367d1c2e9f: hidden form sprites, token shop, remaining GDD_COVERAGE rows).
Known open: boss diagonals use auto quarterView; bench to re-run on a quiet machine; gamepad real hardware untested.

## Update (17:35 UTC)
Done: balance (all classes 0.625x-1.6x of median), bench passes headless, NPC dialogue, boss sprite polish round 2 (Pharaoh, Ignarok, Demiurge, Fallen Seraph native diagonals), VFX final pass, QA round 3, guild promotion, announce queue coalescing.
Still PARTIAL in docs/GDD_COVERAGE.md: A05 (53 shared mechanics), A25 hotbar drag gesture and C09 loot-rule name hiding (logic tested, gesture/render not played), J10 (Mad Archmage, Pride Echo, Fallen Seraph face, Matriarch/Hydra diagonals still weak; Ignarok death frame clips), J12 (no ECS/workers by decision).
No sub-agents running at this point. Remaining ideas: play A25/C09 in browser; polish the weak bosses; real-hardware gamepad and listening tests need the user.

## Update: monster AI plays like a person (src/game/mai.js)
Tactical layer under monsters.js: target scoring (weak/close/pack-focused, summons included), flank slots (rear first), hover/strafe spacing, kiting + cover for ranged/casters, per-archetype move variants and 1-2 hit combos, attack tokens (2-3 per role), punish of a spent dodge, feints, retreat to cover, boss move choice/phase chaining. Fairness floor: wind-up >= 0.4 s, telegraph always shown, no damage scaling, aim locked at wind-up start. Tests: tests/monster-ai.test.js. Evidence: tools/mai-eval.mjs (before/after json + reports/mai-*.png), tools/mai-perf.mjs.

## Update: bots feel like players (botx)
Added: per-bot human traits (reaction delay, miss, hesitation, AFK, potion threshold, dodge skill), skill rotation with per-skill cooldown + MP, telegraph dodges with i-frames, ranged kiting/strafing, party tank (taunt) / heal incl. the player, farming route loops avoiding too-strong spots, fair loot contest, town queues at NPCs, emotes, chat log lines for bubbles, world/guild channel chatter, join/leave system lines, reactions to boss kills / level ups / deaths, context-aware replies to typed chat (Thai+English, GM, party/trade accept-decline, bots invite the player and the player answers in chat), temporary party follower, minimap bot markers, "Players nearby" list in the World window (Adventurers tab). Check: tools/botx.mjs (screens reports/botx-*.png). Not done: gear visible on sprite by level, bot PvP/arena presence, real dungeon joining.

## GM menu (click-driven dev tool)
Open: `/gm0123` in chat, the gold GM button in the HUD menu, or F2 (dev build only; `node tools/build.mjs --prod` defines __DS_PROD__ and turns all of it off). 13 tabs (Items, Character, Currency, Cheats, Teleport, Monsters, Progress, Activities, World, Social, Economy, Save, Advanced) with icon grids (item icons, map thumbnails, monster portraits, skill/sin/class icons), search and filters, lazy chunked rendering. All actions run through AdminService (src/systems/admin_gm.js -> src/game/adminctx_gm.js): auth, audit, confirm modal for dangerous ones, backup before save-touching ones. Tests: tests/admin-gm.test.js. Playthrough: `node tools/playtest-gm.mjs [desktop|mobile]` (reports/gm-*.png).
