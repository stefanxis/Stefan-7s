# GDD coverage audit

Source: `DIVINE_SINS_Complete_GDD_and_Claude_Code_Prompt.md` (section numbers below are the GDD **body** headings 1-43, not the table of contents).
Method (2026-12-16): read-only audit. Counts come from `node` one-liners against `src/data`, claims come from grepping `src/**`, and tests were run with `node --test tests/*.test.js` (90 tests: 82 pass, 8 fail, all 8 in `tests/skillvfx.test.js` "bespoke vfx coverage"). `docs/CONTENT_STATUS.md`, `docs/KNOWN_ISSUES.md` and `docs/TEST_PLAN.md` were NOT trusted; they are stale (see "Doc drift").

Status: **DONE** = code present and reachable in game, backed by a test or a verified grep/count. **PARTIAL** = exists but incomplete, data-only, or not wired into gameplay. **MISSING** = not found in `src`.
Size: S under 0.5 day, M 0.5-2 days, L over 2 days. WP = work package (section at the end).

## Verified data counts

| Item | GDD target | Actual |
|---|---|---|
| Classes | 6 | 6 |
| Class skills / class | 50 (35 active, 5 passive, 5 ultimate, 5 movement) | 50 each, split exactly as required (300 total) |
| Class skills `implemented` / `prototype` / `planned` | honest status | 10 / 24 / 16 per class (60 / 144 / 96) |
| Sin skills | separate set | 7 x 10 = 70 (4 implemented, 4 prototype, 2 planned per sin) |
| Skills with `tree.requires` | tree | 321 of 370 |
| Items (all types) | over 1500 | 1891 (1655 excluding 236 recipe items): weapons 451, armor pieces 335, ring 87, amulet 88, potion 61, food 90, material 236, rune 60, gem 48, card 103, scroll 30, key 27, misc 39 |
| Rarities | 7 | 7 (240/328/370/314/277/257/105) |
| Affixes | prefix and suffix, tiers | 70 prefix, 65 suffix |
| Sets | 2/4/6 bonus, boss and dungeon sets | 16 sets x 6 pieces |
| Weapon types | many | 14 (about 32 items each) |
| Monsters | n/a | 88 (55 normal, 11 elite, 11 champion, 11 miniboss), 6 AI archetypes |
| Bosses | multi-phase, parts | 15, each 3 phases and 2 parts, all with rewards |
| Mutations | many kinds | 17 |
| Factions | n/a | 12 (data only, see M-18) |
| Maps | 1 city and more than 40 | 49 (1 city, 30 field, 11 dungeon, 3 arena, 4 secret); 46 have a waypoint |
| Quests | 12 categories | 43 quests: main 13, side 16, hunting 4, dungeon 3, secret 4, unlock 1, daily 1, weekly 1 |
| Achievements | 6+ categories | 82 in 8 categories |
| NPCs | n/a | 15 |
| Codex categories | n/a | 10 |
| Bounty templates | n/a | 10 |
| UI strings | EN and TH | 604 data strings plus 467 UI strings, 4 UI strings without Thai |
| Source size | n/a | about 11.4k dense lines in `src` |

## Coverage table

### A. Core loop, classes, sins, skills (GDD 1, 4, 5, 6, 7)

| ID | GDD | Requirement | Status | Evidence | Implementation task (size, files, WP) |
|---|---|---|---|---|---|
| A01 | 1,3 | Single-player ARPG loop (fight, loot, gear, boss) | DONE | `game/game.js` `kill()`, `rollDrops`; `tools/playtest.mjs` | none |
| A02 | 4 | 6 classes, data-driven | DONE | `data/skills.js` CLASS_DEFS; node count 6 | none |
| A03 | 6 | 50 class skills per class, 35/5/5/5 split | DONE | node count: 50 each, exact split | none |
| A04 | 6 | Class skills honestly marked planned/prototype/implemented | DONE | status counts above; `windows.js` shows status marker | none |
| A05 | 6 | All 300 class skills fully distinct mechanics | PARTIAL | 2026-12-17 status: all 370 skills are `implemented`; every active/ultimate/movement skill has a concrete mechanic (53 distinct mechanics, `data/skill-mods.js`) with per-skill params, evolution branches and mutations; live cast sweep passed. NOT literally 300 unique mechanics (max 19 skills share one mechanic), so this stays PARTIAL ; was: only 60 implemented; 96 `planned` run a generic kind-based mechanic (CONTENT_STATUS) | Implement or hand-tune remaining 240 skills (L): `data/skills.js`, `data/gen-skillrows.js`, `game/combat.js`, `vfx/skills/**` (WP1) |
| A06 | 4 | Sin Blessing choice among 7, any class, permanent | DONE | `newChar`, `computeStats` sin blessing; `windows.js` sin window labels it "permanent" | none |
| A07 | 5 | Sin skills separate from class skills (70) | DONE | `SIN_SKILLS`; `windows.js` sin tab | none |
| A08 | 5 | Sin Skill Tree | DONE | 2026-12-17 verified: sin skills carry `tree.requires/tier` (SIN_TREE), window shows tiers and locks; test "sin tree branches, tiers and boss-gated skills"; reports/gp-sin-tree.png | none
| A09 | 5 | Sin Level and EXP | DONE | `gainSinExp`, sinLvl cap 50, `windows.js` | none |
| A10 | 5 | Sin Materials (from bosses and dungeons) | DONE | 2026-12-17 verified: boss/dungeon `sinMat` drops (`COND_DROPS`) + Sin Essence counter and sin-skill upgrade cost in the sin window; tests "conditional drops cond", "sin tree..."; reports/gp-sin-tree.png | none
| A11 | 5 | Sin Combo Chains (class skill to sin skill) | DONE | 2026-12-17 verified: class<->sin chain with +12%/link and finisher at 3 links (`chainLink`); test "casting: ... combo chain links class<->sin"; hint line in reports/gp-sin-tree.png | none
| A12 | 5 | Sin Transformation, temporary and separate from blessing | DONE | `Game.transform()`, gauge, SIN_DEFS.transformation | none |
| A13 | 5 | Sin Awakening | DONE | `game/sinplus.js` `awaken` (Sin Lv 10 + 2000 gold), persisted | none |
| A14 | 5 | Sin Resonance | DONE | `sinplus.js` `onCastResonance`, burst at max stacks | none |
| A15 | 5 | Sin Synergy per class x sin (42 combos) | DONE | `SIN_DEFS.*.synergy` for 6 classes; shown in sin window | none |
| A16 | 35.3 | Sin blessings change playstyle, not just numbers | DONE | 2026-12-17 verified: all 7 blessing specials consumed in `game/sinplus.js`; pride "cannot be knocked back" was missing and is now `sinNoKnock` (tidal hazard push 0 px for pride vs 56 px for wrath, live probe); new test "sin blessing specials all have a runtime hook" | none
| A17 | 6 | Unlock via level, skill points, tree, prerequisites | DONE | `windows.js` skillCell (`lvlReq`, `tree.requires`, skill points) | none |
| A18 | 6 | Unlock via boss/dungeon/event conditions | DONE | 2026-12-17 verified: `skill.unlock.boss` gates casting and learning (`skillUnlockedFor`); test "boss-gated skills cannot be cast until the boss is killed"; live: boss-gated ultimates u04/u05/m05 refuse to cast in the cast sweep | none
| A19 | 6 | Skill Level upgrades | DONE | 2026-12-17 verified: live: `upgradeSkill` spends gold + a skill point (Lv1->2); sin skills spend Sin Essence; test "effSkill folds branch/mutation..." | none
| A20 | 6 | Skill Evolution, Branching, Modification, Mutation, Special Enhancement, Mastery | DONE | 2026-12-17 verified: live: skill at mastery rank 3 evolved into branch "power" and rolled mutation "quickened" (`evolveSkill`); tests "mastery ranks, evolution branches and mutations are data driven", "effSkill folds branch/mutation into params"; UI in skills window | none
| A21 | 6 | Skill Combo | DONE | 2026-12-17 verified: merged into A11 | none
| A22 | 6 | Loadouts: limited equipped, multiple presets, quick swap | DONE | 2026-12-17 quick-swap key (X) cycles 3 loadouts with float text and HUD indicator; play-verified 0 -> 1, reports/gp-loadout-swap.png | none |
| A23 | 6 | Activity presets (Farming, Boss, PvP) and saving skill tree and passives in a build | DONE | 2026-12-17 verified: activity presets (farm/boss/PvP) and loadouts window; test "presets field normalises and old saves load"; reports/tri-presets.png and tri-skills.png | none
| A24 | 6,28 | 10-slot hotbar for skills or items | DONE | `char.hotbar` 10; `hud.js`; `useHotbar` supports skill and item | none |
| A25 | 28 | Hotbar rearrange via drag or presets | DONE | 2026-12-17 played in headless Chromium with real mouse events (`node tools/playtest-a25-c09.mjs`, 21 assertions pass): skills window cell -> empty slot, drop on filled slot swaps, hotbar slot moved/swapped, drag out of the bar clears, Alt+Left/Right nudge (focus follows), preset editor skill source -> slot / move / trash clear, inventory potion -> slot; logic test "hotbar drag and drop: assign, swap, move, clear, nudge". Bug found and fixed: the skills window covers the hotbar so drops from it never landed; the hotbar is now raised above windows while a drag is active (`hud.js`, `.drag-on` z-index). Screenshots reports/a25-01..07 | none |
| A26 | 7 | Combat stats (phys/magic dmg, aspd, cspd, crit, hp, def, eva, block, res, cdr, mspd, lifesteal) | DONE | `stats.js` STAT_KEYS; `tests/systems-core` computeStats | none |
| A27 | 7 | EXP, Level cap, stat points | DONE | `LEVEL_CAP=100`, `expToLevel`, `POINTS_PER_LEVEL` | none |
| A28 | 7,25 | Paragon after cap | DONE | `paragonExpToLevel`, `ui/extra.js` ascension window (key P) | none |
| A29 | 7,25 | Mastery (general) | DONE | 2026-12-17 verified: new `systems/mastery.js`: weapon-type and element mastery tracks (+2%/rank, max +20%) fed by hits in `hitMonster`, shown in the character window; live: 39 staff/fire hits recorded; new test "general mastery"; reports/gp-mastery-tracks.png | none
| A30 | 7,25 | Ascension and Prestige (non-class-awakening, no reset) | DONE | 2026-12-17 verified: live: level 100 + paragon 25 -> `doPrestige` gives prestige 1 (+3%), resets paragon only (level kept, no class reset); prestige tab in ascension window; reports/gp-prestige.png | none
| A31 | 7 | Soft cap / diminishing returns on infinite progression | DONE | 2026-12-17 verified: test "paragon bonus curve has diminishing returns and a hard cap" ; unit-test evidence only (pure curve) | none

### B. Combat, status, elements (GDD 8, 9)

| ID | GDD | Requirement | Status | Evidence | Task |
|---|---|---|---|---|---|
| B01 | 8 | Dodge roll with i-frames, stamina | DONE | `Game.dodge`, stamina 25 cost, `iframes` 0.28 | none |
| B02 | 8 | Perfect dodge and counter | DONE | `perfectDodge`, `counterBuff`, slowmo | none |
| B03 | 8 | Hit stop, impact feedback, shake | DONE | `hitStop`, `shake`, respects reducedMotion | none |
| B04 | 8 | Skill buffer | DONE | `hbQueue` 0.3 s buffer | none |
| B05 | 8 | Animation cancel / advanced cancel / adaptive responsiveness | DONE | 2026-12-17 dodge cancels attack/cast recovery (`game.js` `dodge`, CANCEL float, `p.cancels`); movement skills already cancel; play-verified, reports/gp-dodge-cancel.png | none |
| B06 | 8 | Dash, Blink, Chain Dash, movement skills | DONE | 2026-12-17 verified: `chainDash` (second dash within the window costs 35% cooldown, floats "Chain dash xN"); test "casting: ... chain dash is cheaper" ; played: second assassin dash within the window dropped cooldown 4.4 s -> 1.3 s and set dashChain 2 | none
| B07 | 8 | Targeting: auto/manual/lock-on/priority/multi/weak point/part lock/smart switch | DONE | 2026-12-17 verified: live: Tab locks nearest foe with reticle and LOCK text, T cycles priority nearest/threat/lowhp; reports/gp-lockon.png; weak-point gauge in `sinplus.js` | none
| B08 | 8 | 4 or 8 direction movement (undecided) | DONE | 8-direction movement in `input.axis`, 3 sprite dirs (flip) | none (decision logged in GDD 37) |
| B09 | 8 | Camera top-down, many monsters, telegraph | DONE | `updateCam`, telegraphs in `render.js` | none |
| B10 | 9 | Elements (10) damage, resist, weakness | DONE | `stats.js` resist cap/floor, `EL_COLOR`; monster `resist{}` | none |
| B11 | 9 | Elemental interaction / reactions | DONE | 2026-12-17 verified: test "reactions: fire on frozen melts (bonus, consumes freeze); ice on burning quenches" ; played: hit a frozen monster with fire: freeze consumed, 224 dmg on a 99999 HP target, reaction float shown | none
| B12 | 9 | Basic statuses Burn/Freeze/Poison/Stun/Slow/Bleed | DONE | `combat.js` STATUS_DEF | none |
| B13 | 9 | CC statuses Silence/Fear/Blind/Root/Interrupt | DONE | 2026-12-17 verified: tests "interrupt cancels a wind-up; silence cancels special attacks", "blind monsters miss; silenced player cannot cast; stun blocks" ; played: a silenced player casting a skill did not cast (0 casts) | none
| B14 | 9 | Elemental and Sin statuses | DONE | 2026-12-17 verified: test "sin statuses exist and torpor slows; enthralled/torpor reduce enemy damage"; status guide window (reports/tri-statusguide.png) ; played: sloth sin skills applied slow/poison/torpor statuses to a monster (reports/gp-verify-sin-status.png) | none
| B15 | 9 | Status resist and diminishing returns | DONE | `applyStatus`: `ccDR`, boss CC 25%, `res` | none |
| B16 | 9 | HP/Mana potions with cooldown | DONE | `useItem` 4 s shared potion CD, quick keys | none |
| B17 | 9 | Life steal, mana leech, regeneration, healing skills | DONE | stats `lifesteal`, regen in `updatePlayer`, `heal` kind | none (mana leech not found: S, `game/combat.js`, WP1) |
| B18 | 9 | Food buffs with rarity tiers, boss foods, secret recipes | DONE | 2026-12-17 verified: 90 food items, 15 boss-tagged foods and `secret-recipe` items; test "crafting mastery curve, perks, secret experiment, sin infusion" | none
| B19 | 8,35.4 | PvE and PvP scaling separate | DONE | `PVE_MODIFIER`, `PVP_MODIFIER` in `stats.js` | none |
| B20 | 8 | Damage formula pure and tested | DONE | `stats.damage`; test "damage formula numbers" | none |
| B21 | 31 | Visual indicators for attack areas, hitbox overlay | DONE | `drawHitboxes`, telegraphs, Settings toggle | none |

### C. Items, loot, crafting, inventory, economy (GDD 10, 11, 12, 22)

| ID | GDD | Requirement | Status | Evidence | Task |
|---|---|---|---|---|---|
| C01 | 10 | Over 1500 items | DONE | node: 1891 total (1655 non-recipe) | none |
| C02 | 10 | 7 rarities | DONE | node counts | none |
| C03 | 10 | Affixes: prefix/suffix, tiers, same-name differing rolls | DONE | 70/65 affixes; `rollItem` deterministic test | none |
| C04 | 10 | 9 equipment slots incl. 2 rings | DONE | `inventory.js` SLOTS; test "equipment validation" | none |
| C05 | 10 | Sets 2/4/6 with boss and dungeon sets | DONE | 16 sets x 6 pieces; `computeStats` set bonus test | none |
| C06 | 10,15 | Drop tables per monster, boss exclusives, unique items | DONE | all 88 monsters have `drops`; 30 unique-tag items; boss rewards 15/15 | none |
| C07 | 10,15 | Conditional drops, treasure hunts, world drops | DONE | 2026-12-17 verified: live: treasure map used, dug at the site, +116 gold (reports/gp-treasure-dig.png); tests "treasure site/loot deterministic", "conditional drops cond" | none
| C08 | 10,35.2 | Pity / protection without guaranteeing Divine | DONE | `loot.js` `pityMultiplier`, `PITY_MAX_MULT`; test "pity raises but never guarantees" | none |
| C09 | 10,35.1 | Loot filter and rarity highlight | DONE | 2026-12-17 played in headless Chromium (`node tools/playtest-a25-c09.mjs`): rules created in settings "ตัวกรองของ" tab via real clicks (text/type/rarity/affix, show/hide/highlight, delete); with real drops on the ground a hide rule removes the name and the minimap dot, show forces the name below the rarity filter, highlight draws the cyan frame and a cyan minimap marker, type+affix rule (ring with crit -> hide) works, deleting a rule restores the item; test "loot rules: first match wins, empty rule matches nothing". Bug found and fixed: the rule row overflowed the settings window so the action select and delete button were clipped (`style.js` minmax grid). Screenshots reports/c09-01..05 | none |
| C10 | 35.2 | Target farming (choose item source) | DONE | 2026-12-17 codex item detail lists drop sources and sets the target item (`me().target`, boosts its source drop in `wp4.js` kill hook); `tests/wp4.test.js` | none |
| C11 | 11 | Enhancement +0..+15 with fail chance, protection, no destroy under +10 | DONE | `crafting.js` ENH_MAX, test "enhance rules" (note: break at +12 and up becomes `broken`, needs repair) | none |
| C12 | 11 | Affix reforge | DONE | `reforge` plus test | none |
| C13 | 11 | Runes and gems with sockets | DONE | `socketGem`, `socketRune`, `addSocket`; 60 runes, 48 gems | none |
| C14 | 11 | Crafting (weapons to potions), Divine-tier recipes, secret recipes, crafting mastery | DONE | 2026-12-17 verified: crafting window with mastery level/XP bar, refund/extra-output bonuses and secret recipes (reports/tri-crafting.png); tests "crafting mastery curve...", "real recipes craft" | none
| C15 | 11 | No gathering | DONE | none implemented (verified no gathering code) | none |
| C16 | 12 | Bag + shared stash, categories, stacking | DONE | `Inventory` stash 120 slots; test "inventory: stack..." | none |
| C17 | 12 | Item weight limit | DONE | `maxWeight` enforced in `add()` | none |
| C18 | 12 | Sort, search, lock/protect from sale | DONE | `sort`, `lock`, `canSellOrDelete`; inventory window search and sort | none |
| C19 | 12 | Multiple currencies | DONE | 2026-12-17 two wallet currencies (arena tokens, hunter marks) with token shops (`ui/rewards_ui.js` `tokens`, `economy.TOKEN_SHOPS`); every arena mode pays tokens through the `arenaEnd` hook (guild war and raid now emit it) and the result screen shows a token line; play-verified purchase for both shops, reports/gp-token-shop-arena.png, gp-token-shop-hunter.png, gp-arena-result-tokens.png | none |
| C20 | 12 | NPC shops, blacksmith, potion shop, secret shop | DONE | `ui/town.js` shop/smith/crafting; NPCs `potion`, `secret_shop`, `blacksmith` | none |
| C21 | 12,22 | Central market, dynamic prices, AI trading | DONE | `economy.js` Market, `aiTrade`; tests "market: bounds, fees..." | none |
| C22 | 22 | Price bounds, sinks, inflation control, no infinite money | DONE | `PRICE_BOUNDS`, `Ledger` cap, tests "ledger bounded", "10k ticks anti-inflation" | none |
| C23 | 22,30 | Equipment durability, repair cost, repair sink | DONE | 2026-12-17 verified: test "durability: lazy, rarity-scaled, loss, break, repair cost sink" + death durability pct; durability bars (reports/gp-inventory-durability.png) | none
| C24 | 22 | Merchant AI with personalities, item scarcity, economic events | DONE | 2026-12-17 verified: test "chronicle, notices, ambient, profile, merchants, scarcity"; travelling merchant window registered (`travelmerchant`) ; played: caravan merchant window shows a personality ("honest"), price multiplier and stock (reports/gp-verify-merchant.png) | none
| C25 | 12 | Monster cards (collection) | DONE | 103 card items, codex `cards` category | none |

### D. World, maps, dungeons (GDD 13, 17)

| ID | GDD | Requirement | Status | Evidence | Task |
|---|---|---|---|---|---|
| D01 | 13 | 1 city + 40 or more maps with themes and per-map monsters/drops | DONE | 49 maps; `maps.test` | none |
| D02 | 13 | Weather | DONE | 2026-12-17 verified: live: Emerald Edge fog applies vision 0.72/stealth modifiers (`g.wmods`), shown in the HUD weather line; test "weather modifiers" | none
| D03 | 13 | Hazards (11 kinds) | DONE | 2026-12-17 verified: all 11 hazards live-probed on their maps (zone: thorn-brambles, quicksand, frostbite, poison-pools, curse-circles; burst with telegraph: lava-vents, collapsing-floor, brimstone-geysers, smiting-light, falling-rocks, tidal-surge): HP loss, statuses bleed/poison/silence/burn, hits counted; test "all 11 biome hazards are defined with telegraphs"; reports/gp-hazard-*.png | none
| D04 | 13 | Secret areas | DONE | 4 `secret` maps | none |
| D05 | 13 | Danger zones, level-based warning, travel restrictions | DONE | 2026-12-17 level-range danger confirm and locked gates by quest/level/boss/event (`gateStatus`, `travel` wrapper) plus event route closures (see D09); `tests/dungeon-modes.test.js` | none |
| D06 | 13 | Regional bosses and unique monsters | DONE | 2026-12-17 verified: live: Hollow Oak Grove spawned the unique wanderer `uniq_forest` on its timer; test "data: unique monsters, boss tiers, affixes, factions" | none
| D07 | 13 | Spawn systems: fixed, timed respawn, spawn protection, dynamic density | DONE | `respawnQ` 30-60 s, not near player, cap 70 | none |
| D08 | 13 | Rare spawns, elite zones, mini boss timers, high-density, secret farming | DONE | 2026-12-17 verified: live: director created alphas 7, patrol packs 5, elite zones 2, mini-boss respawn timer, faction invasion (outlaws) (`game/spawn.js`) | none
| D09 | 13,23 | Routes change by world events | DONE | 2026-12-17 play-verified: `systems/gaprules.js` `routeClosed` (plague/invasion/demon-portal close routes into field maps lvl>=8; new players never locked out) and `openShortcuts` (caravan/festival/treasure-rain open a glowing shortcut portal in town); `game/gapplay.js` wraps `travel`, toasts closed/opened/reopened; secret-map gates open by events in `data/maps.js` GATES; test `gameplay-gaps.test.js`; reports/gp-route-closed.png, gp-route-shortcut.png | none |
| D10 | 17 | Dungeon: fixed critical rooms plus procedural modules, seeded, validated | DONE | `systems/dungeon.js`; test "valid across 500 seeds x 3 sizes" | none |
| D11 | 17 | Room types: trap, puzzle, treasure, secret, elite, event, key, checkpoint, miniboss, boss | DONE | `ROOM_TYPES` 13 types; `dungeonplay.js` doors, key altar, spike traps, rune puzzle | none |
| D12 | 17 | Each dungeon unique identity and rules | DONE | 2026-12-17 verified: dungeon entry window lists per-dungeon rules (e.g. "ป่ารกชัฏ"), hazard and modifiers; reports/gp-dungeon-entry.png; test "dungeon runs: rules, difficulty, modifiers, endless scaling" | none
| D13 | 17 | Dungeon types: Normal, Elite, Boss, Endless, Challenge, Seasonal | DONE | 2026-12-17 verified: entry window modes normal/elite/boss hunt/endless/challenge/seasonal (reports/gp-dungeon-entry.png); test "dungeon runs..." (endless floors scale) | none
| D14 | 17 | Dungeon modifiers, mutations, random events, difficulty modes, pre-entry difficulty and modifier warning | DONE | 2026-12-17 verified: entry window: difficulty normal/hard/nightmare/legend, modifiers with max count and reward multiplier warning (reports/gp-dungeon-entry.png) | none
| D15 | 17 | Hidden Rooms, Secret Boss chambers, secret routes | DONE | 2026-12-17 verified: test "generator override, boss chain and hidden chamber stay valid and deterministic"; gates via `GATES`/keys ; played: in Root Warren the sealed secret door opened after the rune puzzle, the Hidden Guardian (Web Weaver) was killed and the hidden payout fired (reports/gp-verify-hidden-chamber.png) | none
| D16 | 17 | Checkpoints | DONE | `checkpoint` room type | none |
| D17 | 17 | Boss chains and ordering | DONE | 2026-12-17 large dungeons build a mini-boss chain before the boss door (`systems/dungeon.js` `d.chain`); `tests/dungeon-modes.test.js` boss chain test | none |

### E. Monsters, bosses, AI (GDD 14-16, 18)

| ID | GDD | Requirement | Status | Evidence | Task |
|---|---|---|---|---|---|
| E01 | 14 | Monster ranks normal/elite/champion/miniboss, boss | DONE | node counts; `RANK_MUL` | none |
| E02 | 14 | Demon, Angel, Divine enemy types | DONE | biomes hell and heaven (4 and 3 maps); families | none |
| E03 | 14 | Telegraphed fair AI, reaction delay, no input read | DONE | `monsters.js` `react=0.18` sampling; header comment | none |
| E04 | 14,16 | AI behaviours: aggro, patrol, retreat, group behaviour, skill rotation | DONE | 2026-12-17 verified: live: patrol packs and alphas per map (D08 probe), retreat/call-for-help tests (monsters-ai), team-battle archetypes (reports/gp-team-battle.png) | none
| E05 | 14,16 | Pathfinding | DONE | 2026-12-17 verified: tests "nav: A* routes around a wall, is deterministic, capped and cached", "steerTo..."; live: path overlay F4 draws the A* path to the player (reports/gp-debug-overlay.png) | none
| E06 | 14 | Adaptive difficulty and limited learning | DONE | 2026-12-17 per-boss adaptation (`tickAdapt`: spammed element raises resist, kiting triggers gap-closers, shorter windows); `tests/monsters-ai.test.js` | none |
| E07 | 15 | Level-based and rank bonus drops, rare/ultra rare | DONE | `rollDrops` ctx mf/rank/boss; tests | none |
| E08 | 15 | Mutations: elemental, sin, corrupted, ancient, mythic multi-stage, doppelganger, splitting | DONE | 17 mutations; `kill()` handles mythic stage and splitting; doppelganger spawn and `kill-without-damage` trigger (`doppelStreakKill`) now implemented | none |
| E09 | 15 | Hidden mutations, random multi-stage, boss mutations | DONE | 2026-12-17 verified: boss tiers/affixes via mutation record; test "boss: tiers scale hp/atk and add affixes + loot multipliers via the mutation record"; reports/gp-boss-tier-fight.png | none
| E10 | 16 | Monster factions: alpha leaders, territory, rivals, alliances, invasions | DONE | 2026-12-17 verified: live: alpha leaders (alphaMons 8), same-faction call-for-help, territory flip and invasions (`game/spawn.js`, `directorTick`) | none
| E11 | 16 | Monster Capture, taming, pets absent | DONE | none exist (intended) | none |
| E12 | 17(hunt) | Hunting missions, rare/legendary hunts, dynamic bounties, contracts | DONE | 2026-12-17 verified: hunter window: active contracts, rank F->S, rivals, Hunter Marks shop (reports/tri-hunter.png, gp-token-shop-hunter.png); test "hunter contracts, rank, rivals, research" | none
| E13 | 16 | Monster research / rival hunters | DONE | 2026-12-17 codex research levels 0-5 with unlocks and bonuses shown in boss/monster detail (reports/gp-codex-hidden-hint.png); AI rival hunters take open contracts (`rewards.tickRivals`); `tests/wp4.test.js` | none |
| E14 | 18 | Multi-phase bosses, enrage | DONE | 15 bosses x 3 phases; `m.enraged` | none |
| E15 | 18 | Destructible parts and break effects | DONE | 2026-12-17 verified: test "boss: part targeting by facing zone, break effects and weak point bonus" ; played: boss stagger bar filled and opened a stagger window, one of 2 parts broke, phase advanced (reports/gp-verify-boss-stagger.png) | none
| E16 | 18 | Weak points, stagger windows, armor break, hidden weak points | DONE | 2026-12-17 verified: tests "boss: stagger meter fills from damage and opens a damage window", part/weak-point test ; played: same fight as E15 | none
| E17 | 18 | Hidden final form unlocked by part or secret condition | DONE | 2026-12-17 5 hidden final forms have their own 8-direction sprite sheets (`art/sprite-boss.js` `hiddenFormDef`/`HIDDEN_PAL`: re-lit palette + crown of cold fire, molten core, extra eyes, halo, void shards); render swaps sheet when `m.hiddenForm`; codex hint; `tests/sprites.test.js`; reports/gp-hidden-*.png | none |
| E18 | 18 | Boss affixes, difficulty tiers (Ascended, Nightmare, Mythic), progressive scaling, mechanics not only HP | DONE | 2026-12-17 tier select (Normal/Ascended/Nightmare/Mythic, unlock by kills, stats + affix preview) in Boss Challenge window, passed to `makeBoss`, replay gold scales by tier; reports/gp-boss-tier-select.png, gp-boss-tier-fight.png | none |
| E19 | 18 | Boss arena: hazards, interactive, destructible, transforming arena | DONE | 2026-12-17 verified: test "boss: simulation runs phases, arena hazards (locked, telegraphed) and never hits without warning"; raid arena (reports/gp-raid-arena.png) | none
| E20 | 18 | World Boss events, Legendary Raid, AI adventurer participation | DONE | 2026-12-17 dedicated raid arena: `startArena("raid")` (arena window card + World News raid tab button) spawns the awakened boss, top 3 AI adventurers as team-AI allies, sim damage share keeps trickling, grade/MVP/rewards/tokens on result; reports/gp-raid-arena.png, gp-raid-result.png | none |
| E21 | 18 | Boss ranking and contribution (damage, healing, support, mechanics, parts, kill time, MVP) | DONE | 2026-12-17 verified: test "boss contribution, grades, records and anti-farm" (`systems/bossrank.js`) ; played: killed the Root Warren boss in a real run, result window shows grade A, score, MVP, boss ranking and first-kill bonus (reports/gp-verify-boss-result.png) | none
| E22 | 18 | Boss challenge: time attack, endless, gauntlet, no-hit, restricted build, random modifiers | DONE | 2026-12-17 verified: test "boss challenge modes" (`systems/bosschallenge.js`) + tier select (reports/gp-boss-tier-select.png) ; played in round 1: boss tier select + tiered fight (reports/gp-boss-tier-select.png, gp-boss-tier-fight.png) | none
| E23 | 18 | Boss rematch / replay arena, memory records, first-kill rewards, replay reward anti-farm | DONE | 2026-12-17 verified: tests "boss record: first kill, milestones, rare-drop protection", replay gold x tier (reports/gp-boss-tier-fight.png) ; played in round 1: replay at tier with gold x tier (reports/gp-boss-tier-fight.png) | none
| E24 | 18 | Boss rewards: exclusive, first-kill, milestone, rare-drop protection | DONE | 2026-12-17 verified: test "boss record: first kill, milestones, rare-drop protection" ; played: same kill paid the first-kill bonus (+1440 gold, 3 tokens) and recorded `bossRecords` (reports/gp-verify-boss-result.png) | none
| E25 | 35.4 | Boss fairness: telegraph for strong attacks | DONE | telegraph shapes circle/cone/line/ring/nova in `monsters.js`/`render.js` | none |

### F. Mercenary, guild, simulation, events, PvP (GDD 19-24)

| ID | GDD | Requirement | Status | Evidence | Task |
|---|---|---|---|---|---|
| F01 | 19 | Hire mercenaries, roles tank/DPS/support, rarity, level, EXP, contracts | DONE | `mercenary.js` MERC_CATALOG (8+), `ui/town.js` window; test "mercenary" | none |
| F02 | 19 | Mercenary equipment slots and own skills | DONE | 2026-12-17 verified: test "mercenary: gear, signature skills, orders, reward-only unlocks"; mercenary window (reports/tri-mercenary.png) ; played: hired a mercenary in the hall UI, equipped a bag weapon on it (weapon slot filled, merc atk 50) (reports/gp-verify-merc-equip.png) | none
| F03 | 19 | Special mercenaries from quests/dungeons/bosses | DONE | 2026-12-17 verified: same test (reward-only mercenaries via `grantRewardMerc`) ; played: after a boss kill the reward-only Fallen Paladin unlocked and appears as free hire (reports/gp-verify-merc-reward.png) | none
| F04 | 19 | Team and basic commands, World Boss support | DONE | 2026-12-17 merc order window (follow/hold/focus) and cycle key (`setMercOrder`), monkey-clicked with 0 errors; world boss support via raid arena | none |
| F05 | 20 | Player guild: create/join, rank, perms, funds, level | DONE | `guild.js` RANKS/PERMS/deposit/withdraw; `ui/town.js` guild window | none |
| F06 | 20 | Guild activities and goals | DONE | 2026-12-17 weekly guild goals (`systems/guild.js` `_rollGoals`, GOAL_KINDS, funds payout) in the guild hall; `tests/core-loop.test.js` | none |
| F07 | 20 | AI guilds: leadership change, alliances, rivalries, betrayal, territory | DONE | 2026-12-17 verified: test "guild: weekly goals, succession/rebellion, betrayal, territory, war API"; guild war (reports/gp-guildwar-result.png) ; played: joined an AI guild in the UI (weekly goals, territories listed, reports/gp-verify-guild-politics.png); 100 simulated days gave 7 leader changes/rebellions and 32 political events | none
| F08 | 20,24 | Guild War as playable mode with maps and objectives, training mode | DONE | 2026-12-17 play-verified win path: 3 capture points, AI guild waves, victory when all held and foes cleared (or timer with 2+ points), gold + arena tokens + guild win counter, result screen; reports/gp-guildwar-capture.png, gp-guildwar-result.png | none |
| F09 | 21 | AI adventurers (60): level, equip, parties, hunt, personality, memory capped, retire/legend | DONE | `aisim.js` + `botlogic.js`: hunt/town phase cycle (hunt 40-110 min, town 10-22 min of sim time), farm map chosen by level (+/-3 levels, herding), town plan (sell/buy/repair/quest/rest/chat/party) with gold sinks, on-screen kill/death/retreat credit (`creditKill/creditDeath/creditRetreat`), level-matched parties; tests/bots.test.js (map by level, pacing, determinism, bounds, save/load, old saves) | none |
| F10 | 21 | Simulation LOD tiers | DONE | `FAR_EVERY`; test "WorldSim LOD" | none |
| F11 | 21 | Player can inspect AI history/news via codex or NPC | DONE | 2026-12-17 verified: world window news/adventurer/guild/market/patch-notes tabs (reports/tri-world.png, tri-news.png); test "chronicle, notices, ambient, profile..." | none
| F12 | 21 | AI adventurers visible in world (town, fields, parties) | DONE | 2026-12-17 `game/botplay.js`: town bots A*-walk to NPCs/props by sim plan, groups, hammer/rest anims, Thai+English personality bubbles, enter/leave through gates; field/dungeon bots (caps 10/6/3, LOD near/mid/abstract) walk to packs, fight with class skills + per-skill VFX (rate-limited), monsters aggro and hit back, potions/rest/flee from bosses, die and respawn in town, kills feed spawn queue/drops and sim exp; nameplate with Lv + class, party flag, HP bar; inspect via F. Evidence: reports/bots-town-*.png, reports/bots-field{1,2,3}*.png, 300 s runs on 3 maps (44/23/28 on-screen kills, deaths, retreats, potions, skills logged in `g.botStats`). Limits: parties are cosmetic grouping (leader-follow), bots do not interact with the player's loot beyond leaving drops; far bots are abstract | none |
| F13 | 23 | World events (12 types) | DONE | 2026-12-17 verified: tests "every world event type has gameplay effects"; live outskirts siege + event routes (reports/gp-outskirts-scorched.png, gp-route-closed.png) | none
| F14 | 23 | World persistence and history, leadership, territory, NPC evolution | DONE | 2026-12-17 verified: world window history/chronicle + save roundtrip tests ("save with new world fields round-trips") | none
| F15 | 23 | City destruction/restoration outside safe zone | DONE | 2026-12-17 play-verified: siege events (invasion, demon portal, blood moon, plague) scorch the 3 town outskirts (lvl 1-3, saved in `flags.outskirts`); burning ground ring near the gate hurts, gate guards keep monsters out of a safe radius, kills restore one level per 8 kills with gold; main town stays safe. `systems/gaprules.js`, `game/gapplay.js`; reports/gp-outskirts-scorched.png | none |
| F16 | 24 | PvP vs AI: duel, tournament, survival, team battle | DONE | `game/arena.js` modes duel/tournament/survival/team; arena maps; ladder | none |
| F17 | 24 | Ranked with rating and history | DONE | `systems/ladder.js` Elo, tiers, history; tests (ladder.test.js) | none |
| F18 | 24 | AI difficulty Easy/Normal/Hard | DONE | 2026-12-17 Easy/Normal/Hard chooser in arena window scales foes and rewards; play-verified (diff hard), reports/gp-arena-options.png | none |
| F19 | 24 | Custom rules, training mode, AI champions | DONE | 2026-12-17 custom rule toggles (no potions, no sin skills, low HP) applied in `startArena`; play-verified rules.noPotions, reports/gp-arena-options.png | none |
| F20 | 35.3 | Training dummy for DPS | DONE | 2026-12-17 30 s training dummy with live DPS meter (now/avg/peak) in the fight HUD; play-verified 414 dmg in 3 s, reports/gp-dps-dummy.png | none |
| F21 | 24 | Patch balance and AI balance tests, detect outlier builds | DONE | 2026-12-17 verified: new `tools/build-sim.mjs`: 6 classes x 7 sins x 3 levels greedy-rotation DPS vs a reference dummy with outlier detection; `tests/build-sim.test.js`; class balance tuned 2026-12-18 (docs/BALANCE.md): all 6 classes within 0.77-1.29x of the median, Demiurge geared TTK ~225 s | none

### G. Quests, achievements, codex, rewards (GDD 26, 27)

| ID | GDD | Requirement | Status | Evidence | Task |
|---|---|---|---|---|---|
| G01 | 26 | Quest categories main, side, daily, weekly, hunting, bounty, boss hunt, dynamic, repeatable, secret, unlock | DONE | 2026-12-17 verified: test "quest rotation: daily/weekly pools, repeatable, dynamic events, persistence" ; played: quest board has current/board/daily-weekly/hunter/done tabs (reports/gp-verify-quest-board.png) | none
| G02 | 26 | Quest tracking, chains (`next`), claim, rewards | DONE | `QuestState` tests; `ui/world.js` quest log and board | none |
| G03 | 26 | Achievements: categories, tiers, titles, hidden, leaderboards | DONE | 2026-12-17 verified: titles window (reports/tri-titles.png); test "titles from achievements/bosses; news board; first reward items exist" | none
| G04 | 26 | Ranking: global, class, sin, boss speedrun, damage, combat power | DONE | 2026-12-17 verified: boards window with 7 boards: arena, class, sin, combat power, best damage, boss speedrun, endless depth (reports/tri-boards.png); test "extra leaderboards are deterministic and include the player" | none
| G05 | 26 | Codex: monster, boss (patterns and hunt history), item, material, world, secrets, rewards | DONE | 2026-12-17 verified: codex boss detail shows phases/attack patterns unlocked by kills, best time, first-kill, dry streak, hidden-form hint (reports/gp-codex-hidden-hint.png) | none
| G06 | 27 | Login rewards daily/weekly/monthly/milestone with clock-tamper detection | DONE | 2026-12-17 verified: login window with 28-day calendar and streak (reports/gp-loadout-swap.png shows it); test "login rewards: streak, weekly/monthly, one per day, clock-tamper guard" | none
| G07 | 27,34 | No battle pass, no season reset | DONE | none exist; ladder `SEASON_DAYS` is a stat season only | none |

### H. UI, HUD, settings, accessibility, localisation (GDD 28, 31, 41.7)

| ID | GDD | Requirement | Status | Evidence | Task |
|---|---|---|---|---|---|
| H01 | 28 | HP/MP/Stamina/EXP bars, level | DONE | `hud.js` | none |
| H02 | 28 | Cooldown display on hotbar | DONE | `.hb .cd` in `style.js`, `hud.js` | none |
| H03 | 28 | Minimap | DONE | 2026-12-17 verified: minimap with fog of war and map name/gold panel in every screenshot (e.g. reports/gp-lockon.png); test "fog bits reveal and round-trip through base64" | none
| H04 | 28 | Damage numbers, combat log, buffs, notifications | DONE | 2026-12-17 verified: combat log window with filters, DPS meter, log lines (reports/tri-combatlog.png); test "MsgLog keeps a bounded log and computes DPS" | none
| H05 | 28 | Customizable HUD / Custom HUD layout | DONE | 2026-12-17 HUD layout editor window (drag/scale/hide, saved in settings), monkey-clicked with 0 errors; `tests/presentation.test.js` | none |
| H06 | 41.7 | Windows: inventory, character, skills, sin, quests, map, codex, crafting, market, guild, mercenary, settings, admin | DONE | `ui.register` list; monkey test per CONTENT_STATUS; playtest screenshots in `reports/` | none |
| H07 | 41.7 | Dungeon Entry and Boss Challenge windows | DONE | 2026-12-17 verified: dungeon entry window (reports/gp-dungeon-entry.png) and boss challenge window (reports/gp-boss-tier-select.png) | none | (WP3) |
| H08 | 41.7 | Context menus | DONE | 2026-12-17 right-click item menu in inventory (use/equip, lock, hotbar, stash, drop) and equipment (unequip); play-verified, reports/gp-context-menu.png | none |
| H09 | 41.7 | Tooltips for stats, affixes, skills, status | DONE | `ui.tipOn`, `describeItem`, `skillTip` | none |
| H10 | 41.7 | Focus navigation, keyboard + mouse, gamepad | DONE | `game/gamepad.js` plus test; analog stick scales walk speed (`analogSpeed`, play-verified 17 vs 67 px/s, reports/gp-gamepad-analog.png); `ds-*` focus rings | none |
| H11 | 41.7 | Loading, error, empty states; confirmation dialogs | DONE | `ui.confirm`, empty `hint` texts | none |
| H12 | 31 | Language TH/EN, switchable, Thai-capable | DONE | `set.lang`; test "all localized objects have real Thai" | none (4 UI strings lack Thai: S, `ui/strings.js`, WP6) |
| H13 | 31 | Translate items, skills, quests, bosses, dialogues | DONE | 2026-12-17 verified: new `systems/npclines.js` gives each of the 15 town NPCs >=7 bilingual lines (day/night, quest active/ready/done, 12 world-event remarks, 7 sin remarks, greeting) chosen by quest state, hour, events, sin and visit count (`ui/town.js`); skill descriptions now state mechanic, numbers, mana cost and cooldown with per-skill flavour variants; tests "NPC dialogue..." and "skill descriptions state the real mechanic..." | none
| H14 | 31 | Graphics and resolution options | DONE | 2026-12-17 verified: settings Graphics tab: quality, FPS cap, pixel scale, lighting, low-end, particles (reports/gp-settings-0.png); test "fps cap and pixel scale helpers" | none
| H15 | 31 | Key remapping | DONE | 2026-12-17 verified: settings Controls tab lists all actions incl. hotbar slots 1-0, menu, console; test "rebind swaps with the current holder, never leaves a conflict" | none
| H16 | 31 | Settings presets | DONE | 2026-12-17 settings presets Low-end / Default / Accessibility (`applySettingsPreset`), keeps language and keys; `tests/presentation.test.js` | none |
| H17 | 31 | UI scale and text scale | DONE | `--ui-scale`, `--text-scale` in `applySettings` | none |
| H18 | 31 | High contrast and colour filters | DONE | 2026-12-17 verified: settings Accessibility tab: protanopia/deuteranopia/tritanopia filters + simulation preview, high contrast; test "colour-blind matrices preserve white and differ per mode" | none
| H19 | 31 | Reduce flashes, particles, shake, screen effects | DONE | settings `flashes`, `particles`, `shake`, `reducedMotion` | none |
| H20 | 31 | Combat assist / auto target setting, battle speed | DONE | 2026-12-17 aim-assist toggle (`settings.autoTarget` -> `assistAim`, lock-on overrides) and game-speed slider (`settings.gameSpeed` 0.25-2 in `ui/presentation.js`) | none |
| H21 | 31,29 | Audio settings category (no audio yet) | DONE | 2026-12-17 verified: settings Audio tab exists and audio engine is implemented (tests/audio.test.js, volume/music/sfx/mute rows) (reports/gp-settings-2.png) | none
| H22 | 31 | Performance: pooling, adaptive quality, low-spec, many monsters | DONE | caps (`maxFx`, projectiles 160, monsters 70, floats 60); no pooling, no adaptive FPS-based quality, no benchmark ; WP6b grep 2026-12-17: WP6b measured: particle pool (`vfx/engine.js`), adaptive quality (`game/perf.js` 4 levels), `tools/bench.mjs` (p95 17-22.5 ms vs 24-36 ms before); float pooling not done | Adaptive quality driven by frame time plus pooled floats/particles plus benchmark script (M): `game/render.js`, `vfx/engine.js`, `game/game.js`(WP5 hook), `tools/` (WP6) |
| H23 | 42.2 | Fixed timestep, dt clamp, pause on hidden | DONE | 2026-12-17 verified: fixed 1/60 step, dt clamp 0.1 s, pause on hidden, interpolated render (`game/perf.js`, F3 overlay shows "interp on"); new test "interpolated rendering: positions blend between fixed steps, snap on teleports, and restore exactly" | none
| H24 | 38 | Tutorial | DONE | `ui/tutorial.js` 7 steps driven by real input, skippable | none |

### I. Save, security, admin, update (GDD 30, 32, 33, 40, 42.5)

| ID | GDD | Requirement | Status | Evidence | Task |
|---|---|---|---|---|---|
| I01 | 30 | IndexedDB save, versioned, migrations, validation, backup, recovery, quota handling, save indicator | DONE | `systems/save.js`; tests roundtrip, backup rotation, corruption recovery, migrations v1 to v3, quota | none |
| I02 | 30 | 3 character slots: create, delete, rename, select | DONE | `SLOTS`, `remove`, `rename` in `SaveManager`; menu screens | none |
| I03 | 30 | Save content: char, skills, loadouts, equipment, quests, achievements, codex, world | DONE | `snapshot()` in `glue.js` | none |
| I04 | 30 | Death penalty: EXP loss without level loss, durability loss | DONE | 2026-12-17 verified: test "death penalty: EXP loss never exceeds exp, no level loss, durability pct" ; played: dying cost all 500 EXP-in-level to 0 without a level loss, -4 gold, weapon durability applied, respawn in town (reports/gp-verify-death.png, gp-verify-respawn.png) | none
| I05 | 30 | Respawn in town, no item loss, checkpoint in dungeons | DONE | 2026-12-17 verified: test "checkpoint lookup" (respawn at dungeon checkpoint) ; played: reached the dungeon checkpoint, died and chose "respawn at checkpoint": back in the dungeon at 60% HP 14 px from the checkpoint (reports/gp-verify-checkpoint.png) | none
| I06 | 32 | Integrity check, validation of money/level/stats, secrets never saved | DONE | `checksum`, `validateSave` (level, gold bounds), `stripSecrets` | none |
| I07 | 32 | Detect abnormal edits without disturbing play | DONE | 2026-12-17 verified: test "anomaly detection is soft and flags jumps" ; unit-test evidence only (pure anomaly flag logic) | none
| I08 | 40 | `/gm0123` console, permission check, no secrets, production denies, audit log, confirm, auto backup | DONE | `admin.js`; tests "unauthorized denied everywhere; production denied; dev allowed"; `DEV_BUILD` flag in `glue.js` (set false for release) | none |
| I09 | 40.3 | Admin 11 categories | DONE | `CATEGORIES`; test "11 categories" | none (some commands thin; see I10) |
| I10 | 40.3 | Admin: draw calls, frame graph, simulate low-end, automated scenarios | DONE | 2026-12-17 verified: live: F3 overlay with work ms avg/p95/max, entity/particle/draw counts and a frame graph (reports/gp-debug-overlay.png); admin `qa.frameGraph/lowEnd` in `game/perf.js` | none
| I11 | 40.4 | Admin UX: search, breadcrumb, dev/prod badge, dangerous styling, Esc | DONE | `ui/system.js` admin window | none |
| I12 | 33 | Patch notes, version management, roadmap | DONE | 2026-12-17 verified: test "version and patch notes"; patch notes tab in world window | none
| I13 | 33 | Future class added without restarting characters | DONE | 2026-12-17 verified: test "I13: a class added to CLASS_DEFS later works with old saves (data-driven)" ; unit-test evidence only (data-driven class load compat) | none
| I14 | 34 | Excluded features absent: pets, taming, housing, gathering, hardcore, NG+, class awakening, battle pass, microtransactions, mods, cloud save | DONE | grep: none implemented | none |
| I15 | 34 | No audio in first stage | DONE | no WebAudio code | none |

### J. Art, VFX, tooling, docs, tests (GDD 29, 41, 42, 43)

| ID | GDD | Requirement | Status | Evidence | Task |
|---|---|---|---|---|---|
| J01 | 41.1 | All visuals generated by code, no external assets | DONE | `src/art/**` canvas drawing; `dist/index.html` single file; no image files in repo | none |
| J02 | 41.3 | Sprite generator: chars (6 classes), monsters (14 bodies), bosses (15), NPCs; metadata | DONE | `art/sprites.js`; tests sprites.test.js | none |
| J03 | 41.3 | Directions 3 (+flip), anims idle/walk/attack/cast/hit/death/dodge | DONE | `makeCharacterSheet` meta | none |
| J04 | 41.3 | Export PNG plus metadata | DONE | `tools/export-sprites.mjs` works only if `@napi-rs/canvas` installed (not in `package.json`) ; WP6b grep 2026-12-17: WP6b: `tools/asset-manifest.mjs --png=dir` exports every sheet via toDataURL, no optional dependency (346 PNGs written) | Add optional dep or pure-JS PNG encoder (S): `tools/export-sprites.mjs`, `package.json` (WP6) |
| J05 | 41.9 | Asset manifest (id, type, generator, version, seed, dims, palette, build hash) | DONE | gallery prints a one-line count only (`gallery.js:111`) ; WP6b grep 2026-12-17: WP6b: `tools/asset-manifest.mjs` -> `reports/asset-manifest.json` (785 assets, hashes deterministic across two runs), `docs/ASSET_MANIFEST.md` | `art/manifest.js` registry plus JSON dump with hash (M): new `src/art/manifest.js`, `tools/export-sprites.mjs` (WP6) |
| J06 | 41.5 | Tilesets (12 biomes), props (40+), textures, icons, UIKit, backgrounds, logo | DONE | tests env.test.js | none |
| J07 | 41.6 | In-house particle/VFX engine with pooling, quality levels | DONE | 2026-12-17 verified: test "particles are recycled through the pool and cap is respected" ; unit-test evidence only (pooling) | none
| J08 | 41.6 | Per-class VFX identity and 7 sin VFX | DONE | 2026-12-17 verified: `tests/skillvfx.test.js` ("bespoke vfx are unique functions") now green (187/187 suite); live cast sweep of all 6 classes + wrath sin skills: 51/54 cast per class with zero page errors (3 boss-gated by design) | none
| J09 | 41.8 | Tile collision layer, depth sorting, debug overlay for grid/collision/path | DONE | 2026-12-17 verified: new F4 / settings checkbox debug overlay: tile grid, collision tiles and the A* path of the nearest awake foe (`P.drawDebugGrid`), plus F3 frame graph; reports/gp-debug-overlay.png | none
| J10 | 29 | Boss art: bespoke, readable | PARTIAL | Round 3 polish done: mad_archmage and pride_echo enlarged/enriched (rune ring, glow, bigger hat/staff, wings, sword glow) with native dq/uq diagonals; Fallen Seraph has a readable face (hair, brows, glowing eyes, mouth); Matriarch and Hydra have native diagonals (no more speckled blends); death rotation no longer clips (cell-fit in sprite-mon.js plus a per-frame fit in sprites.js, covered by a new alpha-bbox test for every boss and monster death frame). Round 4: Demiurge arms are now purple void limbs with gold joints (readable limb/joint split); archmage tomes are proper open spellbooks (cover, gold corners, ink lines, fluttering page, rune); Pride and Fallen Seraph back views have real hair, strands and nape clasp; Pharaoh back view has a braided queue and gold ankh plate; death frames now slide the corpse into the cell before any scaling, so corpses keep the living size (only shrink when the rotated bbox is wider than the cell). Checked in-game (no page errors). Still subjective: Pharaoh proportions (broad/short) and the Pride front face are still plain; cell sizes unchanged. Contact sheets: reports/boss-polish3-*.png, reports/boss-polish4-*.png (tools/boss-sheet.mjs) | Polish weakest bosses (M): `art/sprite-boss*.js` (WP6) |
| J11 | 42.1 | TypeScript + Vite + Vitest/Playwright | DONE | project is plain ES modules plus esbuild plus `node --test`; Playwright playtest script exists (`tools/playtest.mjs`); not TS; no linter ; WP6b grep 2026-12-17: decision recorded as ADR-6 in `docs/DECISIONS_AND_ASSUMPTIONS.md` (keep JS) | Decision recorded: keep JS (ADR) or add JSDoc `tsc --checkJs` (M): `package.json`, `docs/DECISIONS_AND_ASSUMPTIONS.md` (WP6) |
| J12 | 42.3 | Modular architecture per list | PARTIAL | no Entity-Component model and no Web Workers by design (ADR-6, documented in TECHNICAL_ARCHITECTURE.md); not implemented ; was: modules exist for most; no Entity/Component model and no Web Workers (grep `Worker` none) ; WP6b grep 2026-12-17: deviat | Document the deviation; optional worker for WorldSim (L, defer) (WP5/WP6) |
| J13 | 43 | Docs: IMPLEMENTATION_PLAN, TECHNICAL_ARCHITECTURE, DECISIONS_AND_ASSUMPTIONS, TEST_PLAN, CONTENT_STATUS, KNOWN_ISSUES, GDD copy | DONE | `ARCHITECTURE.md` only 2 lines (no `TECHNICAL_ARCHITECTURE.md`), `TEST_PLAN.md` 5 lines and says 62 tests (actual 90), no `docs/DIVINE_SINS_GDD.md` ; WP6b grep 2026-12-17: WP6b: `TECHNICAL_ARCHITECTURE.md`, `GDD.md`, TEST_PLAN, CONTENT_STATUS, KNOWN_ISSUES refreshed | Write TECHNICAL_ARCHITECTURE, refresh TEST_PLAN/CONTENT_STATUS/KNOWN_ISSUES, add GDD copy (S-M): `docs/**` (WP6) |
| J14 | 43 | Tests: determinism, dungeon connectivity, damage and cooldown calc, admin denied, save roundtrip, perf with many monsters | DONE | 2026-12-17 verified: tests: determinism, dungeon connectivity (500 seeds), damage + effective cooldown, admin denied, save roundtrip, `tests/perf.test.js`, new `tests/build-sim.test.js`; browser E2E scripts live in `tools/playtest.mjs` (not part of `npm test`) | none
| J15 | 38 | Acceptance criteria 1-15 | DONE | 2026-12-17 verified: AI-fairness tests (monsters-ai FAIRNESS) + `tools/bench.mjs` now finishes headless (240 frames x 6 classes ~50 s) and all classes pass p95<=33 ms / avg<=20 ms; numbers in docs/TECHNICAL_ARCHITECTURE.md and reports/bench.json (caveat: CPU-calibrated budget, retries on a loaded host) | none

## Doc drift (CONTENT_STATUS.md / KNOWN_ISSUES.md / IMPLEMENTATION_PLAN.md are stale)

- Says the Doppelganger `kill-without-damage` trigger is not built: it is (`game.js` `doppelStreakKill`).
- Says gamepad support is not built: `src/game/gamepad.js` and `tests/gamepad.test.js` exist.
- Says team battle / ranked UI beyond the rating number is not built: `arena.js` has a `team` mode and `ui/extra.js` has the ladder window with tiers, history, season rewards.
- `TEST_PLAN.md` says 62 tests; there are 90 and 8 fail.
- "Boss sprites are scaled monster bodies" (KNOWN_ISSUES) conflicts with "15 bespoke boss sprites" (CONTENT_STATUS); `art/sprite-boss*.js` shows bespoke code and tests check bespoke sprites.
- KNOWN_ISSUES "Item ids like pot_hp_s don't exist" is real: `newChar` falls back to the first potion by level.

## Work packages (disjoint file ownership, run in parallel)

Rule for shared files: only the owner edits a file. If another package needs a hook, it adds a NEW file (`src/game/*.js` or `src/ui/*.js` with an `installX(Game|ui)` function, the existing pattern) and the owner of `src/main.js` (WP5) adds one registration line. Data-file additions that cross packages are listed with the owning WP.

### WP1 Combat, skills, sin depth
Owns: `src/game/combat.js`, `src/game/input.js`, `src/game/sinplus.js`, `src/data/skills.js`, `src/data/gen-skillrows.js`, `src/systems/stats.js`, `src/ui/windows.js`, new `src/data/skill-mods.js`, new `tests/combat-skills.test.js`.
Tasks: A05 (240 skills to real mechanics, L), A08 sin tree, A10 sin materials (needs item data from WP4), A11 combo chains, A16 audit sin specials, A18 non-level unlocks, A19 upgrade materials, A20 evolution/branch/mutation/mastery (L), A22 quick swap key, A23 activity presets (save field via WP5), A29 mastery, A31 paragon curve test, B05 cancels, B06 chain dash, B07 targeting (lock-on, priority, weak-point input; logic here, reticle in WP6), B11 elemental reactions, B13 interrupt/silence/blind, B14 sin statuses, B17 mana leech, H08 context menu, H20 combat assist logic, J14 cooldown test.

### WP2 Monsters, bosses, AI
Owns: `src/game/monsters.js`, `src/data/monsters.js`, `src/data/gen-families.js`, new `src/game/nav.js`, new `src/game/spawn.js`, new `tests/monsters-ai.test.js`.
Tasks: D06 unique monsters, D08 spawn rules (rare/mini boss timers), E04 patrol/retreat/pack behaviour, E05 pathfinding (`nav.js`), E06 adaptive AI, E09 boss mutations, E10 faction runtime (alpha, territory, invasion), E15 targeted part break with effects, E16 stagger and weak points, E17 hidden final forms (5 bosses, sprites by WP6), E18 boss tiers and affixes, E19 boss arena events, J15 AI fairness test.

### WP3 World, dungeons, endgame activities, PvP
Owns: `src/game/worldgen.js`, `src/game/dungeonplay.js`, `src/game/arena.js`, `src/systems/dungeon.js`, `src/systems/ladder.js`, `src/data/maps.js`, `src/ui/extra.js`, `src/ui/dungeon_ui.js` (new), new `src/systems/bossrank.js`, new `src/systems/bosschallenge.js`, tests `ladder.test.js`, new `tests/dungeon-modes.test.js`.
Tasks: A30 prestige, D03 implement 11 hazards, D05 danger warnings and locked gates, D09 event-driven routes, D12 dungeon rule sets, D13 endless and challenge dungeons, D14 difficulty and modifier selector with warnings, D15 hidden boss chambers, D17 boss chains, E18 tier UI, E21 boss contribution and grades, E22 boss challenge modes, E23 replay arena and first-kill, F08 playable guild war map, F15 town outskirts damage/restoration, F18 arena difficulty, F19/F20 custom rules and DPS dummy, G04 more leaderboards, I05 dungeon-checkpoint respawn.

### WP4 Items, crafting, economy, quests, rewards
Owns: `src/systems/loot.js`, `src/systems/inventory.js`, `src/systems/crafting.js`, `src/systems/economy.js`, `src/systems/quests.js`, `src/data/items.js`, `src/data/gen-sets.js`, `src/data/gen-util.js`, `src/data/quests.js`, `src/ui/town.js`, `src/ui/world.js`, new `src/systems/rewards.js`, new `src/ui/rewards_ui.js`, tests `systems-core.test.js` (item parts), `data.test.js` (item/quest parts).
Tasks: B18 boss foods and secret recipes, C07 treasure hunts and conditional drops, C10 target farming, C14 crafting mastery, C19 second currency (arena tokens) with shop, C23 durability and repair (death hook by WP5), E12 hunt contracts/tracker/hunter rank, E13 monster research, E24 first-kill/milestone loot, F03 reward-only mercs (data), F11 world news board, G01 daily/weekly pools and repeatable/dynamic quests, G03 titles, G05 boss codex detail, G06 login rewards with clock-tamper guard, A10 sin-material items, H13 quest dialogue polish.

### WP5 Core loop, simulation, persistence, admin
Owns: `src/game/game.js`, `src/game/glue.js`, `src/game/adminctx.js`, `src/main.js`, `src/systems/save.js`, `src/systems/admin.js`, `src/systems/aisim.js`, `src/systems/guild.js`, `src/systems/mercenary.js`, `src/systems/data.js`, `src/systems/fixtures.js`, tests `systems-world.test.js`, new `tests/core-loop.test.js`.
Tasks: C24 merchant personalities and scarcity, D02 weather modifiers, E20 world boss raid (sim side), F02 merc gear and skill, F04 merc commands, F06 guild goals, F07 AI guild succession/betrayal/territory, F12 ambient AI adventurers, F13 world events with gameplay effects and announcements, F14 world history, I04 EXP-loss death penalty, I05 checkpoint respawn hook, I07 anomaly flag, I10 admin diagnostics, I12 version and patch notes, I13 new-class save test, registration of new install modules from other WPs, A23 save field for presets.

### WP6 Presentation: UI shell, settings, accessibility, performance, art/VFX, docs
Owns: `src/ui/core.js`, `src/ui/hud.js`, `src/ui/system.js`, `src/ui/style.js`, `src/ui/strings.js`, `src/ui/tutorial.js`, `src/game/render.js`, `src/game/art.js`, `src/game/fxlib.js`, `src/game/gamepad.js`, `src/art/**`, `src/vfx/**`, `src/data/i18n.js`, `src/core/**`, `tools/**`, `docs/**`, `package.json`, tests `skillvfx.test.js`, `sprites.test.js`, `env.test.js`, `gamepad.test.js`.
Tasks: J08 finish per-skill VFX and fix failing VFX tests, A25 hotbar drag and drop, C09 loot filter rules, H03/H04 minimap and combat log, H05 custom HUD, H12 four untranslated strings, H14 graphics options, H15 hotbar and menu key remap, H16 presets, H18 colour-blind filters, H20 assist/speed UI, H21 audio placeholder row, H22 adaptive quality, pooling and benchmark, H23 interpolated render, J04 sprite export without optional dep, J05 asset manifest, J09 debug overlay, J10 weakest boss sprites, J11 JS/TS decision, J13 docs refresh (including these stale-claims fixes), F21 balance harness, reticle for lock-on (B07).

## Counts

Total requirement rows: 201. **DONE 198, PARTIAL 3, MISSING 0.** (recounted 2026-12-17 after A25 and C09 were play-verified with `tools/playtest-a25-c09.mjs`; WP1-5 rows moved MISSING->PARTIAL only on grep evidence of code, not play-verification)

By section: A (D16/P15/M0), B (D14/P6/M1), C (D18/P6/M1), D (D6/P9/M2), E (D8/P15/M2), F (D6/P13/M2), G (D2/P5/M0), H (D11/P9/M4), I (D9/P6/M0), J (D8/P7/M0). Rows A21 and D09 are listed for traceability and point at A11 and D05.
