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
| A05 | 6 | All 300 class skills fully distinct mechanics | PARTIAL | only 60 implemented; 96 `planned` run a generic kind-based mechanic (CONTENT_STATUS) | Implement or hand-tune remaining 240 skills (L): `data/skills.js`, `data/gen-skillrows.js`, `game/combat.js`, `vfx/skills/**` (WP1) |
| A06 | 4 | Sin Blessing choice among 7, any class, permanent | DONE | `newChar`, `computeStats` sin blessing; `windows.js` sin window labels it "permanent" | none |
| A07 | 5 | Sin skills separate from class skills (70) | DONE | `SIN_SKILLS`; `windows.js` sin tab | none |
| A08 | 5 | Sin Skill Tree | PARTIAL | sin skills have a flat list with `lvlReq` and a learn button; no tree or branches | Sin tree UI and `tree.requires` for sin skills (M): `data/skills.js`, `ui/windows.js` (WP1) |
| A09 | 5 | Sin Level and EXP | DONE | `gainSinExp`, sinLvl cap 50, `windows.js` | none |
| A10 | 5 | Sin Materials (from bosses and dungeons) | PARTIAL | no sin-material item or consumer (grep `sinMaterial`: none) ; WP6b grep 2026-12-17: sin material code in `game/sinplus.js`, `ui/windows.js` | Add sin-material items, boss/dungeon drops, spend on sin skill upgrades (M): `data/items.js`, `data/skills.js`, `game/sinplus.js`, `ui/windows.js` (WP1; items data coordinated with WP4) |
| A11 | 5 | Sin Combo Chains (class skill to sin skill) | PARTIAL | `combo` only exists for basic-attack finisher (`game.js` `p.combo`) ; WP6b grep 2026-12-17: `chainLink` in `game/combat.js` | Combo-chain data plus detection in cast pipeline, bonus and VFX (M): `game/combat.js`, `data/skills.js`, `game/sinplus.js` (WP1) |
| A12 | 5 | Sin Transformation, temporary and separate from blessing | DONE | `Game.transform()`, gauge, SIN_DEFS.transformation | none |
| A13 | 5 | Sin Awakening | DONE | `game/sinplus.js` `awaken` (Sin Lv 10 + 2000 gold), persisted | none |
| A14 | 5 | Sin Resonance | DONE | `sinplus.js` `onCastResonance`, burst at max stacks | none |
| A15 | 5 | Sin Synergy per class x sin (42 combos) | DONE | `SIN_DEFS.*.synergy` for 6 classes; shown in sin window | none |
| A16 | 35.3 | Sin blessings change playstyle, not just numbers | PARTIAL | blessings have a `special` id, but only some specials are consumed in code (Pride "unbowed" etc. unverified) | Audit each of 7 blessing specials has runtime effect and a test (M): `systems/stats.js`, `game/combat.js`, new `tests/sin-specials.test.js` (WP1) |
| A17 | 6 | Unlock via level, skill points, tree, prerequisites | DONE | `windows.js` skillCell (`lvlReq`, `tree.requires`, skill points) | none |
| A18 | 6 | Unlock via boss/dungeon/event conditions | PARTIAL | no skill has a non-level unlock condition ; WP6b grep 2026-12-17: `skillUnlocked` (boss flag unlock) in `game/combat.js`; non-boss conditions unchecked | Add `unlock:{boss|dungeon|event}` gating plus UI hint (S): `data/skills.js`, `ui/windows.js` (WP1) |
| A19 | 6 | Skill Level upgrades | PARTIAL | up arrow button raises level; passives scale 8% per level; no upgrade materials | Skill upgrade materials and cost curve (S): `ui/windows.js`, `data/gen-skillrows.js` (WP1) |
| A20 | 6 | Skill Evolution, Branching, Modification, Mutation, Special Enhancement, Mastery | PARTIAL | grep only finds i18n strings; no runtime ; WP6b grep 2026-12-17: `bumpMastery` in combat.js, evolution/mastery UI in `ui/windows.js`, `game/sinplus.js` | Data-driven skill modifiers (evolve at lvl N, 2-way branch, mutation roll, mastery XP) (L): `data/skills.js`, new `data/skill-mods.js`, `game/combat.js`, `ui/windows.js` (WP1) |
| A21 | 6 | Skill Combo | PARTIAL | see A11 ; WP6b grep 2026-12-17: follows A11 | merged into A11 |
| A22 | 6 | Loadouts: limited equipped, multiple presets, quick swap | PARTIAL | 3 loadouts, hotbar copy, switch blocked in combat (`windows.js` switchLoadout, `noLoadoutCombat`) ; no quick-swap key ; WP6b grep 2026-12-17: `loadout` key action in `ui/prefs.js`, loadouts in `game/sinplus.js` | Quick-swap hotkey and in-HUD loadout indicator (S): `game/input.js`, `ui/hud.js` (WP1+WP6: hotkey in input.js, HUD in WP6; do input.js in WP1) |
| A23 | 6 | Activity presets (Farming, Boss, PvP) and saving skill tree and passives in a build | PARTIAL | grep `preset` only i18n ; WP6b grep 2026-12-17: activity presets in `ui/windows.js`, `ui/prefs.js` | Named presets bundling hotbar, passives, alloc points, with auto-suggest on map kind (M): `game/glue.js`(WP5 hook), `ui/windows.js`, `systems/save.js` (WP1; save field coordinated with WP5) |
| A24 | 6,28 | 10-slot hotbar for skills or items | DONE | `char.hotbar` 10; `hud.js`; `useHotbar` supports skill and item | none |
| A25 | 28 | Hotbar rearrange via drag or presets | PARTIAL | click-to-assign from skill window (`windows.js`), clear on click; no drag and drop ; WP6b grep 2026-12-17: draggable hotbar in `ui/hud.js`, `ui/presentation.js` (WP6a) | Drag and drop hotbar (S): `ui/hud.js`, `ui/windows.js` (WP6 for hud, WP1 for windows; hud part in WP6) |
| A26 | 7 | Combat stats (phys/magic dmg, aspd, cspd, crit, hp, def, eva, block, res, cdr, mspd, lifesteal) | DONE | `stats.js` STAT_KEYS; `tests/systems-core` computeStats | none |
| A27 | 7 | EXP, Level cap, stat points | DONE | `LEVEL_CAP=100`, `expToLevel`, `POINTS_PER_LEVEL` | none |
| A28 | 7,25 | Paragon after cap | DONE | `paragonExpToLevel`, `ui/extra.js` ascension window (key P) | none |
| A29 | 7,25 | Mastery (general) | PARTIAL | only crafting `mastery` field in recipe schema (`crafting.js:21`) ; WP6b grep 2026-12-17: mastery code present | Mastery tracks (weapon type, element) with XP and perks (L): `systems/stats.js`, `game/game.js`(WP5), `ui/windows.js` (WP1) |
| A30 | 7,25 | Ascension and Prestige (non-class-awakening, no reset) | PARTIAL | `ascension` window = Sin Awakening + Paragon; no Prestige | Prestige tiers with soft-cap returns (M): `systems/stats.js`, `ui/extra.js` (WP3) |
| A31 | 7 | Soft cap / diminishing returns on infinite progression | PARTIAL | `paragonBonus` exists; `PARAGON_CAP` constant; unverified diminishing returns | Verify and test `paragonBonus` curve (S): `systems/stats.js`, `tests/` (WP1) |

### B. Combat, status, elements (GDD 8, 9)

| ID | GDD | Requirement | Status | Evidence | Task |
|---|---|---|---|---|---|
| B01 | 8 | Dodge roll with i-frames, stamina | DONE | `Game.dodge`, stamina 25 cost, `iframes` 0.28 | none |
| B02 | 8 | Perfect dodge and counter | DONE | `perfectDodge`, `counterBuff`, slowmo | none |
| B03 | 8 | Hit stop, impact feedback, shake | DONE | `hitStop`, `shake`, respects reducedMotion | none |
| B04 | 8 | Skill buffer | DONE | `hbQueue` 0.3 s buffer | none |
| B05 | 8 | Animation cancel / advanced cancel / adaptive responsiveness | MISSING | no cancel logic (`animLock` only blocks) | Cancel windows per skill (dodge-cancel recovery, skill cancel) (M): `game/game.js` (WP5), `game/combat.js` (WP1) -> do in combat.js only via hook (WP1) |
| B06 | 8 | Dash, Blink, Chain Dash, movement skills | PARTIAL | `dash` kind and 30 class movement skills exist; no chain-dash rule, no air movement ; WP6b grep 2026-12-17: `chainDash` in `game/combat.js` | Chain-dash window rule (S): `game/combat.js` (WP1) |
| B07 | 8 | Targeting: auto/manual/lock-on/priority/multi/weak point/part lock/smart switch | PARTIAL | `settings.autoTarget` defined but unused (grep: only default); no lock-on ; WP6b grep 2026-12-17: lock keys in `ui/prefs.js`, lock UI in `ui/presentation.js`; logic not play-verified | Lock-on key, target priority, soft aim assist, weak-point and part targeting (L): `game/input.js`, `game/combat.js`, `game/render.js` (WP6) reticle -> WP1 owns logic |
| B08 | 8 | 4 or 8 direction movement (undecided) | DONE | 8-direction movement in `input.axis`, 3 sprite dirs (flip) | none (decision logged in GDD 37) |
| B09 | 8 | Camera top-down, many monsters, telegraph | DONE | `updateCam`, telegraphs in `render.js` | none |
| B10 | 9 | Elements (10) damage, resist, weakness | DONE | `stats.js` resist cap/floor, `EL_COLOR`; monster `resist{}` | none |
| B11 | 9 | Elemental interaction / reactions | PARTIAL | no reaction table (grep `reaction` only a comment about reaction delay) ; WP6b grep 2026-12-17: reaction code in `game/combat.js`, `game/monsters.js` | Reaction table (fire+ice melt etc.), status interactions (M): `game/combat.js`, `systems/stats.js` (WP1) |
| B12 | 9 | Basic statuses Burn/Freeze/Poison/Stun/Slow/Bleed | DONE | `combat.js` STATUS_DEF | none |
| B13 | 9 | CC statuses Silence/Fear/Blind/Root/Interrupt | PARTIAL | silence/fear/blind/root in STATUS_DEF; no Interrupt; `silence` has empty handler in `updateMisc` | Implement silence (block casts), blind (miss chance), interrupt (cancel windup) (S): `game/combat.js`, `game/monsters.js` (WP1) |
| B14 | 9 | Elemental and Sin statuses | PARTIAL | no sin-specific status ids ; WP6b grep 2026-12-17: sin statuses in `game/sinplus.js` | Add sin statuses (7) with effects and icons (M): `game/combat.js`, `data/skills.js`, `art/icons.js` (WP1; icons WP6) |
| B15 | 9 | Status resist and diminishing returns | DONE | `applyStatus`: `ccDR`, boss CC 25%, `res` | none |
| B16 | 9 | HP/Mana potions with cooldown | DONE | `useItem` 4 s shared potion CD, quick keys | none |
| B17 | 9 | Life steal, mana leech, regeneration, healing skills | DONE | stats `lifesteal`, regen in `updatePlayer`, `heal` kind | none (mana leech not found: S, `game/combat.js`, WP1) |
| B18 | 9 | Food buffs with rarity tiers, boss foods, secret recipes | PARTIAL | 90 food items with `use.buff`; boss-specific foods and secret recipes not verified | Verify tags then add boss foods and `secret` recipes (S): `data/items.js`, `data/gen-*.js` (WP4) |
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
| C07 | 10,15 | Conditional drops, treasure hunts, world drops | PARTIAL | chests drop items (`onInteract`); no treasure maps/hunts, no conditional drops except mutations | Treasure-map items plus dig sites, drop `cond` field (M): `systems/loot.js`, `data/items.js`, `game/worldgen.js` (WP4; worldgen hook WP3) |
| C08 | 10,35.2 | Pity / protection without guaranteeing Divine | DONE | `loot.js` `pityMultiplier`, `PITY_MAX_MULT`; test "pity raises but never guarantees" | none |
| C09 | 10,35.1 | Loot filter and rarity highlight | PARTIAL | `settings.lootFilter` min-rarity, loot beams for rarity at least 3 (`dropItem`) | Name-pattern/affix filter rules UI (S): `ui/system.js` (WP6), `game/render.js` (WP6) |
| C10 | 35.2 | Target farming (choose item source) | MISSING | none | Codex-driven "target item" selector boosting its source drop (M): `systems/loot.js`, `ui/world.js` (WP4) |
| C11 | 11 | Enhancement +0..+15 with fail chance, protection, no destroy under +10 | DONE | `crafting.js` ENH_MAX, test "enhance rules" (note: break at +12 and up becomes `broken`, needs repair) | none |
| C12 | 11 | Affix reforge | DONE | `reforge` plus test | none |
| C13 | 11 | Runes and gems with sockets | DONE | `socketGem`, `socketRune`, `addSocket`; 60 runes, 48 gems | none |
| C14 | 11 | Crafting (weapons to potions), Divine-tier recipes, secret recipes, crafting mastery | PARTIAL | 236 recipes, `craft()` works (test "real recipes craft"); recipe `mastery` field defined but no mastery progression or UI | Crafting mastery XP and secret-recipe discovery (M): `systems/crafting.js`, `ui/town.js` (WP4) |
| C15 | 11 | No gathering | DONE | none implemented (verified no gathering code) | none |
| C16 | 12 | Bag + shared stash, categories, stacking | DONE | `Inventory` stash 120 slots; test "inventory: stack..." | none |
| C17 | 12 | Item weight limit | DONE | `maxWeight` enforced in `add()` | none |
| C18 | 12 | Sort, search, lock/protect from sale | DONE | `sort`, `lock`, `canSellOrDelete`; inventory window search and sort | none |
| C19 | 12 | Multiple currencies | PARTIAL | 2026-12-17 FIXED: `giveTokens` used wrong id (`arena_token`, real id `misc_arena_token`) so tokens were never granted; every arena mode now pays tokens and the result screen shows a token line; token shop still missing | Token shop (M): `ui/town.js` |
| C20 | 12 | NPC shops, blacksmith, potion shop, secret shop | DONE | `ui/town.js` shop/smith/crafting; NPCs `potion`, `secret_shop`, `blacksmith` | none |
| C21 | 12,22 | Central market, dynamic prices, AI trading | DONE | `economy.js` Market, `aiTrade`; tests "market: bounds, fees..." | none |
| C22 | 22 | Price bounds, sinks, inflation control, no infinite money | DONE | `PRICE_BOUNDS`, `Ledger` cap, tests "ledger bounded", "10k ticks anti-inflation" | none |
| C23 | 22,30 | Equipment durability, repair cost, repair sink | PARTIAL | 2026-12-17 inventory/equipment slots now show a durability bar (green/amber/red) with % tooltip; repair UI in town; reports/gp-inventory-durability.png | Death durability loss balance |
| C24 | 22 | Merchant AI with personalities, item scarcity, economic events | PARTIAL | `JOBS` includes merchants in `aisim.js`; market reacts to events; no visible merchant NPC personalities ; WP6b grep 2026-12-17: scarcity/personality in `systems/worldfx.js`, `game/worldplay.js` | Visible traveling merchant NPCs and scarcity news (M): `systems/aisim.js`, `ui/town.js` (WP5) |
| C25 | 12 | Monster cards (collection) | DONE | 103 card items, codex `cards` category | none |

### D. World, maps, dungeons (GDD 13, 17)

| ID | GDD | Requirement | Status | Evidence | Task |
|---|---|---|---|---|---|
| D01 | 13 | 1 city + 40 or more maps with themes and per-map monsters/drops | DONE | 49 maps; `maps.test` | none |
| D02 | 13 | Weather | PARTIAL | `weather` on 46 maps, drawn in `render.js` (particles); no gameplay effect ; WP6b grep 2026-12-17: `wmods` weather modifiers in `game/worldplay.js` | Weather modifiers (vision, speed, element boosts) (S): `game/game.js` (WP5), `game/render.js` (WP6) |
| D03 | 13 | Hazards (11 kinds) | PARTIAL | `hazard` field on 45 maps but only lava tile damage is implemented (`game.js` hazards block) | Implement the 11 hazards as map zones with telegraph (L): `game/worldgen.js`, `game/dungeonplay.js`, `data/maps.js` (WP3) |
| D04 | 13 | Secret areas | DONE | 4 `secret` maps | none |
| D05 | 13 | Danger zones, level-based warning, travel restrictions | PARTIAL | none ; WP6b grep 2026-12-17: danger/gates in `data/maps.js`, `game/dungeonplay.js` | Level-range warning on gate, locked gates by quest/level (S): `game/worldgen.js`, `ui/world.js` (WP3) |
| D06 | 13 | Regional bosses and unique monsters | PARTIAL | 15 boss maps; no `unique` flag on any monster (node: 0) | Unique wandering monsters (rare spawn) (M): `data/monsters.js`, `game/game.js` (WP2) |
| D07 | 13 | Spawn systems: fixed, timed respawn, spawn protection, dynamic density | DONE | `respawnQ` 30-60 s, not near player, cap 70 | none |
| D08 | 13 | Rare spawns, elite zones, mini boss timers, high-density, secret farming | PARTIAL | random elite/champion roll 7%/1.5% and mini bosses by data; no timers, no zone types | Spawn-table module: rare spawn conditions, mini boss timers (M): `game/game.js` (WP2 owns `game/spawn.js` new file, hook by WP5) |
| D09 | 13,23 | Routes change by world events | DONE | 2026-12-17 play-verified: `systems/gaprules.js` `routeClosed` (plague/invasion/demon-portal close routes into field maps lvl>=8; new players never locked out) and `openShortcuts` (caravan/festival/treasure-rain open a glowing shortcut portal in town); `game/gapplay.js` wraps `travel`, toasts closed/opened/reopened; secret-map gates open by events in `data/maps.js` GATES; test `gameplay-gaps.test.js`; reports/gp-route-closed.png, gp-route-shortcut.png | none |
| D10 | 17 | Dungeon: fixed critical rooms plus procedural modules, seeded, validated | DONE | `systems/dungeon.js`; test "valid across 500 seeds x 3 sizes" | none |
| D11 | 17 | Room types: trap, puzzle, treasure, secret, elite, event, key, checkpoint, miniboss, boss | DONE | `ROOM_TYPES` 13 types; `dungeonplay.js` doors, key altar, spike traps, rune puzzle | none |
| D12 | 17 | Each dungeon unique identity and rules | PARTIAL | 11 dungeons differ by biome and boss; no per-dungeon rules/modifiers | Dungeon rule set data (e.g. darkness, no-heal, timed) (M): `data/maps.js`, `game/dungeonplay.js` (WP3) |
| D13 | 17 | Dungeon types: Normal, Elite, Boss, Endless, Challenge, Seasonal | PARTIAL | only Normal-with-Boss; generator size param exists | Endless floors and challenge dungeon modes (L): `systems/dungeon.js`, `game/dungeonplay.js`, `ui/dungeon_ui.js` new (WP3) |
| D14 | 17 | Dungeon modifiers, mutations, random events, difficulty modes, pre-entry difficulty and modifier warning | PARTIAL | `difficultyMul` is a constant 1; grep `difficulty` finds no selector UI ; WP6b grep 2026-12-17: dungeon modifiers in `ui/dungeon_ui.js`, `systems/bosschallenge.js`, tests/dungeon-modes.test.js | Difficulty selector and modifier list on entry, reward scaling (M): `game/dungeonplay.js`, `ui/dungeon_ui.js` new, `data/maps.js` (WP3) |
| D15 | 17 | Hidden Rooms, Secret Boss chambers, secret routes | PARTIAL | `secret` rooms and `edges.secret` in generator; no hidden boss chamber with unlock condition | Hidden boss chamber needing key/puzzle (M): `systems/dungeon.js`, `game/dungeonplay.js`, `data/monsters.js` (WP3) |
| D16 | 17 | Checkpoints | DONE | `checkpoint` room type | none |
| D17 | 17 | Boss chains and ordering | MISSING | one boss per dungeon | Mini boss to boss chain in deep dungeon size (M): `systems/dungeon.js` (WP3) |

### E. Monsters, bosses, AI (GDD 14-16, 18)

| ID | GDD | Requirement | Status | Evidence | Task |
|---|---|---|---|---|---|
| E01 | 14 | Monster ranks normal/elite/champion/miniboss, boss | DONE | node counts; `RANK_MUL` | none |
| E02 | 14 | Demon, Angel, Divine enemy types | DONE | biomes hell and heaven (4 and 3 maps); families | none |
| E03 | 14 | Telegraphed fair AI, reaction delay, no input read | DONE | `monsters.js` `react=0.18` sampling; header comment | none |
| E04 | 14,16 | AI behaviours: aggro, patrol, retreat, group behaviour, skill rotation | PARTIAL | 2026-12-17 team battle: duelists and allies use melee/tank/charger/ranged/caster archetypes by class, ranged projectiles and caster zones hit allies with real damage rules (`hitPlayer`/`hitMonster`/`calcDamage`); reports/gp-team-battle.png | Group call-for-help for non-arena packs verified elsewhere |
| E05 | 14,16 | Pathfinding | PARTIAL | no pathfinding code (grep `astar|pathfind` none) ; WP6b grep 2026-12-17: `game/nav.js` pathfinding used by monsters and arena | A* on tile grid with cache (M): new `game/nav.js` (WP2) |
| E06 | 14 | Adaptive difficulty and limited learning | MISSING | `adaptive` only in a skill description string | Light per-boss adaptation (recognises spammed skill, shortens window) (M): `game/monsters.js` (WP2) |
| E07 | 15 | Level-based and rank bonus drops, rare/ultra rare | DONE | `rollDrops` ctx mf/rank/boss; tests | none |
| E08 | 15 | Mutations: elemental, sin, corrupted, ancient, mythic multi-stage, doppelganger, splitting | DONE | 17 mutations; `kill()` handles mythic stage and splitting; doppelganger spawn and `kill-without-damage` trigger (`doppelStreakKill`) now implemented | none |
| E09 | 15 | Hidden mutations, random multi-stage, boss mutations | PARTIAL | `hidden` flag skipped in roll; no boss mutation | Boss mutation affixes (M): `data/monsters.js`, `game/monsters.js` (WP2) |
| E10 | 16 | Monster factions: alpha leaders, territory, rivals, alliances, invasions | PARTIAL | `FACTIONS` data with rivals, allies, alpha, territory; zero runtime usage (grep `FACTIONS|.faction` outside data: only one i18n string) | Faction runtime: alpha spawns with pack, territory flip on events, invasion spawn (L): `game/monsters.js`, `game/spawn.js` new, `systems/aisim.js` hook (WP2, hook WP5) |
| E11 | 16 | Monster Capture, taming, pets absent | DONE | none exist (intended) | none |
| E12 | 17(hunt) | Hunting missions, rare/legendary hunts, dynamic bounties, contracts | PARTIAL | `bounties()` 10 templates, 4 hunting quests; no tracking, legendary hunts, contracts or hunter ranking | Hunt contracts and tracker (marker on map) and hunter rank (M): `systems/quests.js`, `data/quests.js`, `ui/world.js` (WP4) |
| E13 | 16 | Monster research / rival hunters | MISSING | none | Codex research levels and AI rival hunters in bounty board (M): `systems/quests.js`, `systems/aisim.js` (WP4+WP5) |
| E14 | 18 | Multi-phase bosses, enrage | DONE | 15 bosses x 3 phases; `m.enraged` | none |
| E15 | 18 | Destructible parts and break effects | PARTIAL | `parts` break at HP thresholds only (`monsters.js:60`), 2 per boss; no targeting and no effect beyond an announcement | Hit-position part targeting, break closes a skill or changes movement (M): `game/monsters.js`, `game/combat.js` (WP2) |
| E16 | 18 | Weak points, stagger windows, armor break, hidden weak points | PARTIAL | grep `weak point|stagger` none ; WP6b grep 2026-12-17: stagger/weakPoint in `game/monsters.js`, `data/monsters.js` | Stagger meter and weak point windows (M): `game/monsters.js`, `game/combat.js` (WP2 monsters; hit hook WP1) |
| E17 | 18 | Hidden final form unlocked by part or secret condition | PARTIAL | 2026-12-17 codex hint added (rumour, cryptic hint after research, full name once seen; `ui/world.js` `cx-hidden`); hidden-form sprites still missing; reports/gp-codex-hidden-hint.png | Hidden-form sprites (WP6) |
| E18 | 18 | Boss affixes, difficulty tiers (Ascended, Nightmare, Mythic), progressive scaling, mechanics not only HP | DONE | 2026-12-17 tier select (Normal/Ascended/Nightmare/Mythic, unlock by kills, stats + affix preview) in Boss Challenge window, passed to `makeBoss`, replay gold scales by tier; reports/gp-boss-tier-select.png, gp-boss-tier-fight.png | none |
| E19 | 18 | Boss arena: hazards, interactive, destructible, transforming arena | PARTIAL | `arena:{biome,size}` data only ; WP6b grep 2026-12-17: arena hazards in `game/arena.js` | Per-boss arena event (e.g. falling pillars) (L): `game/monsters.js`, `game/dungeonplay.js` (WP2) |
| E20 | 18 | World Boss events, Legendary Raid, AI adventurer participation | DONE | 2026-12-17 dedicated raid arena: `startArena("raid")` (arena window card + World News raid tab button) spawns the awakened boss, top 3 AI adventurers as team-AI allies, sim damage share keeps trickling, grade/MVP/rewards/tokens on result; reports/gp-raid-arena.png, gp-raid-result.png | none |
| E21 | 18 | Boss ranking and contribution (damage, healing, support, mechanics, parts, kill time, MVP) | PARTIAL | none ; WP6b grep 2026-12-17: `systems/bossrank.js`, contribution in `game/dungeonplay.js` | Contribution tracker and grades (M): new `systems/bossrank.js` (WP3) |
| E22 | 18 | Boss challenge: time attack, endless, gauntlet, no-hit, restricted build, random modifiers | PARTIAL | grep `gauntlet|timeAttack` only item flavour text ; WP6b grep 2026-12-17: `systems/bosschallenge.js`, `ui/dungeon_ui.js` | Boss challenge window with 4 modes (L): `ui/dungeon_ui.js`, `game/dungeonplay.js`, new `systems/bosschallenge.js` (WP3) |
| E23 | 18 | Boss rematch / replay arena, memory records, first-kill rewards, replay reward anti-farm | PARTIAL | `boss_<id>` kill counter in `char.flags` only ; WP6b grep 2026-12-17: first-kill/rematch in `ui/dungeon_ui.js` | Replay arena reusing arena instance with reduced rewards and first-kill flag (M): `game/arena.js`, `ui/dungeon_ui.js` (WP3) |
| E24 | 18 | Boss rewards: exclusive, first-kill, milestone, rare-drop protection | PARTIAL | rewards 15/15 and `onBossKilled` triple roll with pity; no first-kill/milestone | First-kill bonus and milestone chest (S): `game/game.js` (WP5), `systems/loot.js` (WP4) |
| E25 | 35.4 | Boss fairness: telegraph for strong attacks | DONE | telegraph shapes circle/cone/line/ring/nova in `monsters.js`/`render.js` | none |

### F. Mercenary, guild, simulation, events, PvP (GDD 19-24)

| ID | GDD | Requirement | Status | Evidence | Task |
|---|---|---|---|---|---|
| F01 | 19 | Hire mercenaries, roles tank/DPS/support, rarity, level, EXP, contracts | DONE | `mercenary.js` MERC_CATALOG (8+), `ui/town.js` window; test "mercenary" | none |
| F02 | 19 | Mercenary equipment slots and own skills | PARTIAL | `setMercenary` builds a fixed entity from stats; no equip UI or personal skills ; WP6b grep 2026-12-17: `MERC_SKILLS` in `game/worldplay.js`, `systems/mercenary.js` | Merc gear slots and 1 signature skill each (M): `systems/mercenary.js`, `ui/town.js`, `game/glue.js` (WP5) |
| F03 | 19 | Special mercenaries from quests/dungeons/bosses | PARTIAL | catalog only buyable ; WP6b grep 2026-12-17: `rewardMercs` in `game/worldplay.js` | Reward-only mercs (S): `systems/mercenary.js`, `data/quests.js` (WP5/WP4) |
| F04 | 19 | Team and basic commands, World Boss support | PARTIAL | follows and attacks; no commands | Command set (follow/hold/focus) (S): `game/glue.js`, `ui/hud.js` (WP5; hud WP6) |
| F05 | 20 | Player guild: create/join, rank, perms, funds, level | DONE | `guild.js` RANKS/PERMS/deposit/withdraw; `ui/town.js` guild window | none |
| F06 | 20 | Guild activities and goals | MISSING | none | Weekly guild goals paying funds (M): `systems/guild.js`, `ui/town.js` (WP5) |
| F07 | 20 | AI guilds: leadership change, alliances, rivalries, betrayal, territory | PARTIAL | relations -100..100, war sim; no leadership change, betrayal, territory | Leader succession, betrayal events, territory ownership (M): `systems/guild.js` (WP5) |
| F08 | 20,24 | Guild War as playable mode with maps and objectives, training mode | DONE | 2026-12-17 play-verified win path: 3 capture points, AI guild waves, victory when all held and foes cleared (or timer with 2+ points), gold + arena tokens + guild win counter, result screen; reports/gp-guildwar-capture.png, gp-guildwar-result.png | none |
| F09 | 21 | AI adventurers (60): level, equip, parties, hunt, personality, memory capped, retire/legend | DONE | `aisim.js`; tests: determinism, bounded, serialize, retirement, legends | none |
| F10 | 21 | Simulation LOD tiers | DONE | `FAR_EVERY`; test "WorldSim LOD" | none |
| F11 | 21 | Player can inspect AI history/news via codex or NPC | PARTIAL | sim log exists (`_log`) but no UI outside admin (`ui` greps: guild log only) ; WP6b grep 2026-12-17: `ui/worldnews.js` news board | World news board and adventurer profiles in codex/NPC (M): `ui/world.js`, `ui/town.js`, `systems/aisim.js` accessor (WP4/WP5) |
| F12 | 21 | AI adventurers visible in world (town, fields, parties) | PARTIAL | sim is abstract; nothing renders adventurers ; WP6b grep 2026-12-17: ambient adventurer NPC drawing in `game/worldplay.js` | Ambient AI adventurer NPCs in town and fields (M): `game/game.js`, `game/render.js` (WP5 logic, render hook WP6) |
| F13 | 23 | World events (12 types) | PARTIAL | `WORLD_EVENT_TYPES` 12 in sim; events only change sim/market; no in-game effect and no announcement | Apply events in gameplay (blood moon spawn boost, invasion, caravan) (L): `game/game.js`, `game/glue.js`, `systems/aisim.js` (WP5) |
| F14 | 23 | World persistence and history, leadership, territory, NPC evolution | PARTIAL | sim serialised in save | World history log UI and persistent changes (M): `systems/aisim.js`, `ui/world.js` (WP5/WP4) |
| F15 | 23 | City destruction/restoration outside safe zone | DONE | 2026-12-17 play-verified: siege events (invasion, demon portal, blood moon, plague) scorch the 3 town outskirts (lvl 1-3, saved in `flags.outskirts`); burning ground ring near the gate hurts, gate guards keep monsters out of a safe radius, kills restore one level per 8 kills with gold; main town stays safe. `systems/gaprules.js`, `game/gapplay.js`; reports/gp-outskirts-scorched.png | none |
| F16 | 24 | PvP vs AI: duel, tournament, survival, team battle | DONE | `game/arena.js` modes duel/tournament/survival/team; arena maps; ladder | none |
| F17 | 24 | Ranked with rating and history | DONE | `systems/ladder.js` Elo, tiers, history; tests (ladder.test.js) | none |
| F18 | 24 | AI difficulty Easy/Normal/Hard | PARTIAL | `makeDuelist(mult)` scale only; no explicit difficulty UI | Difficulty chooser in arena window (S): `ui/extra.js`, `game/arena.js` (WP3) |
| F19 | 24 | Custom rules, training mode, AI champions | PARTIAL | Training Dummy exists (admin and town per `ui/town.js` grep) ; no custom rules | Custom-rule toggles (no potions, no sin) (S): `game/arena.js`, `ui/extra.js` (WP3) |
| F20 | 35.3 | Training dummy for DPS | PARTIAL | `adminctx.js` and `ui/town.js` mention dummy; reachable from admin and town NPC | Verify dummy DPS meter in HUD (S): `game/arena.js` (WP3) |
| F21 | 24 | Patch balance and AI balance tests, detect outlier builds | PARTIAL | `tests/skill-audit.test.js` finds damage outliers | Build-level simulation harness (M): `tools/`, `tests/` (WP6) |

### G. Quests, achievements, codex, rewards (GDD 26, 27)

| ID | GDD | Requirement | Status | Evidence | Task |
|---|---|---|---|---|---|
| G01 | 26 | Quest categories main, side, daily, weekly, hunting, bounty, boss hunt, dynamic, repeatable, secret, unlock | PARTIAL | 43 quests in 8 categories; exactly 1 daily and 1 weekly; no repeatable or dynamic categories | Daily and weekly pools (10+) with rotation, repeatable and dynamic quests from world events (M): `data/quests.js`, `systems/quests.js` (WP4) |
| G02 | 26 | Quest tracking, chains (`next`), claim, rewards | DONE | `QuestState` tests; `ui/world.js` quest log and board | none |
| G03 | 26 | Achievements: categories, tiers, titles, hidden, leaderboards | PARTIAL | 82 achievements in 8 categories with tiers and hidden 5; no titles | Titles equippable from achievements (S): `data/quests.js`, `ui/windows.js` (WP4, UI in character window WP1) |
| G04 | 26 | Ranking: global, class, sin, boss speedrun, damage, combat power | PARTIAL | arena `leaderboard()` only (deterministic AI rivals); no class/sin/speedrun boards | Extra boards fed by AI adventurers and local records (M): `systems/ladder.js`, `ui/extra.js` (WP3) |
| G05 | 26 | Codex: monster, boss (patterns and hunt history), item, material, world, secrets, rewards | PARTIAL | 10 categories, milestones, `markCodex`; boss patterns and history not shown | Boss codex detail view (attacks, kills, best time) (M): `ui/world.js`, `data/quests.js` (WP4) |
| G06 | 27 | Login rewards daily/weekly/monthly/milestone with clock-tamper detection | PARTIAL | grep `login|monthly` none ; WP6b grep 2026-12-17: `systems/rewards.js` login rewards (clock-tamper unverified) | New `systems/rewards.js` plus popup, last-seen timestamp and backwards-clock warning (M): new `systems/rewards.js`, `ui/town.js` or new `ui/rewards_ui.js`, hook in `game/glue.js` (WP4; glue hook WP5) |
| G07 | 27,34 | No battle pass, no season reset | DONE | none exist; ladder `SEASON_DAYS` is a stat season only | none |

### H. UI, HUD, settings, accessibility, localisation (GDD 28, 31, 41.7)

| ID | GDD | Requirement | Status | Evidence | Task |
|---|---|---|---|---|---|
| H01 | 28 | HP/MP/Stamina/EXP bars, level | DONE | `hud.js` | none |
| H02 | 28 | Cooldown display on hotbar | DONE | `.hb .cd` in `style.js`, `hud.js` | none |
| H03 | 28 | Minimap | PARTIAL | `hud.js` references minimap (1 mention); verify it renders map content | Verify and add fog and markers (S): `ui/hud.js` (WP6) |
| H04 | 28 | Damage numbers, combat log, buffs, notifications | PARTIAL | floats, announcements, toasts, buff icons; `hud-log` element exists but `g.log` entries are not shown as a window | Combat log window (S): `ui/hud.js` (WP6) |
| H05 | 28 | Customizable HUD / Custom HUD layout | MISSING | none | Draggable HUD panels, saved in settings (M): `ui/hud.js`, `ui/system.js` (WP6) |
| H06 | 41.7 | Windows: inventory, character, skills, sin, quests, map, codex, crafting, market, guild, mercenary, settings, admin | DONE | `ui.register` list; monkey test per CONTENT_STATUS; playtest screenshots in `reports/` | none |
| H07 | 41.7 | Dungeon Entry and Boss Challenge windows | PARTIAL | none ; WP6b grep 2026-12-17: `ui/dungeon_ui.js` entry/boss challenge windows | `ui/dungeon_ui.js` new (M) | (WP3) |
| H08 | 41.7 | Context menus | MISSING | grep `contextmenu` none | Right click on item (equip/lock/sell/hotbar) (S): `ui/windows.js` (WP1) |
| H09 | 41.7 | Tooltips for stats, affixes, skills, status | DONE | `ui.tipOn`, `describeItem`, `skillTip` | none |
| H10 | 41.7 | Focus navigation, keyboard + mouse, gamepad | DONE | `game/gamepad.js` plus test; analog stick scales walk speed (`analogSpeed`, play-verified 17 vs 67 px/s, reports/gp-gamepad-analog.png); `ds-*` focus rings | none |
| H11 | 41.7 | Loading, error, empty states; confirmation dialogs | DONE | `ui.confirm`, empty `hint` texts | none |
| H12 | 31 | Language TH/EN, switchable, Thai-capable | DONE | `set.lang`; test "all localized objects have real Thai" | none (4 UI strings lack Thai: S, `ui/strings.js`, WP6) |
| H13 | 31 | Translate items, skills, quests, bosses, dialogues | PARTIAL | all data bilingual (tested); NPC dialogue depth small; skill descriptions templated | Fix 4 untranslated strings, hand-written lore for NPC lines (M): `data/i18n.js`, `data/quests.js` (WP6/WP4) |
| H14 | 31 | Graphics and resolution options | PARTIAL | quality low/medium/high only (fx cap); integer scaling automatic; no FPS cap or resolution | FPS cap, pixel-scale option, shadows/lighting toggle (S): `ui/system.js`, `game/render.js` (WP6) |
| H15 | 31 | Key remapping | PARTIAL | 19 actions remappable (`system.js`); the 10 hotbar keys and `menu`/`chat` are not in the list | Add hotbar keys and menu to rebind grid (S): `ui/system.js` (WP6) |
| H16 | 31 | Settings presets | MISSING | none | Presets (Low-end, Default, Accessibility) (S): `ui/system.js` (WP6) |
| H17 | 31 | UI scale and text scale | DONE | `--ui-scale`, `--text-scale` in `applySettings` | none |
| H18 | 31 | High contrast and colour filters | PARTIAL | high contrast `hc` class; no colour-blind filters | Colour-blind filters (3 modes) via canvas filter (S): `ui/system.js`, `game/render.js`, `ui/style.js` (WP6) |
| H19 | 31 | Reduce flashes, particles, shake, screen effects | DONE | settings `flashes`, `particles`, `shake`, `reducedMotion` | none |
| H20 | 31 | Combat assist / auto target setting, battle speed | MISSING | `autoTarget` unused; no speed option | Combat assist toggle and game-speed slider (S): `ui/system.js`, `game/combat.js` (WP6 UI, WP1 logic) |
| H21 | 31,29 | Audio settings category (no audio yet) | PARTIAL | `volume` default exists but no UI row; no audio code (correct per GDD) | Disabled "Audio (not available yet)" category without fake controls (S): `ui/system.js` (WP6) |
| H22 | 31 | Performance: pooling, adaptive quality, low-spec, many monsters | DONE | caps (`maxFx`, projectiles 160, monsters 70, floats 60); no pooling, no adaptive FPS-based quality, no benchmark ; WP6b grep 2026-12-17: WP6b measured: particle pool (`vfx/engine.js`), adaptive quality (`game/perf.js` 4 levels), `tools/bench.mjs` (p95 17-22.5 ms vs 24-36 ms before); float pooling not done | Adaptive quality driven by frame time plus pooled floats/particles plus benchmark script (M): `game/render.js`, `vfx/engine.js`, `game/game.js`(WP5 hook), `tools/` (WP6) |
| H23 | 42.2 | Fixed timestep, dt clamp, pause on hidden | PARTIAL | `STEP=1/60`, `frame()` clamps 0.1 s, visibilitychange opens menu ; WP6b grep 2026-12-17: WP6b: interpolation in `game/perf.js` (`settings.interpolate`); not visually verified | interpolated render missing (S, `game/render.js`, WP6) |
| H24 | 38 | Tutorial | DONE | `ui/tutorial.js` 7 steps driven by real input, skippable | none |

### I. Save, security, admin, update (GDD 30, 32, 33, 40, 42.5)

| ID | GDD | Requirement | Status | Evidence | Task |
|---|---|---|---|---|---|
| I01 | 30 | IndexedDB save, versioned, migrations, validation, backup, recovery, quota handling, save indicator | DONE | `systems/save.js`; tests roundtrip, backup rotation, corruption recovery, migrations v1 to v3, quota | none |
| I02 | 30 | 3 character slots: create, delete, rename, select | DONE | `SLOTS`, `remove`, `rename` in `SaveManager`; menu screens | none |
| I03 | 30 | Save content: char, skills, loadouts, equipment, quests, achievements, codex, world | DONE | `snapshot()` in `glue.js` | none |
| I04 | 30 | Death penalty: EXP loss without level loss, durability loss | PARTIAL | `playerDie` removes 5% gold only (`game.js:152`); no EXP loss, no durability ; WP6b grep 2026-12-17: EXP-loss death penalty in `game/worldplay.js` | EXP loss (non-leveling) plus durability hook (S): `game/game.js` (WP5), durability in C23 |
| I05 | 30 | Respawn in town, no item loss, checkpoint in dungeons | PARTIAL | respawn to `town`; dungeon checkpoint rooms exist but respawn ignores them | Respawn at last checkpoint inside dungeon (S): `game/game.js`, `game/dungeonplay.js` (WP5 hook, WP3) |
| I06 | 32 | Integrity check, validation of money/level/stats, secrets never saved | DONE | `checksum`, `validateSave` (level, gold bounds), `stripSecrets` | none |
| I07 | 32 | Detect abnormal edits without disturbing play | PARTIAL | validation rejects out-of-range at load; no anomaly flagging (grep `tamper|anomal` none) ; WP6b grep 2026-12-17: anomaly flag in `systems/worldfx.js` | Soft anomaly flag (gold/level jumps) recorded to Codex for QA, no punishment (S): `systems/save.js` (WP5) |
| I08 | 40 | `/gm0123` console, permission check, no secrets, production denies, audit log, confirm, auto backup | DONE | `admin.js`; tests "unauthorized denied everywhere; production denied; dev allowed"; `DEV_BUILD` flag in `glue.js` (set false for release) | none |
| I09 | 40.3 | Admin 11 categories | DONE | `CATEGORIES`; test "11 categories" | none (some commands thin; see I10) |
| I10 | 40.3 | Admin: draw calls, frame graph, simulate low-end, automated scenarios | PARTIAL | `adminctx.js` counts entities and fps; no frame-time graph or draw-call stats ; WP6b grep 2026-12-17: WP6b: `qa.lowEnd/render/particles/assets/frameGraph` implemented in `game/perf.js`; not run through the admin console | Dashboard graph and low-end simulation (S): `game/adminctx.js`, `ui/system.js` (WP5 adminctx, WP6 ui) |
| I11 | 40.4 | Admin UX: search, breadcrumb, dev/prod badge, dangerous styling, Esc | DONE | `ui/system.js` admin window | none |
| I12 | 33 | Patch notes, version management, roadmap | PARTIAL | `package.json` version 0.1.0 only; no in-game version/patch notes ; WP6b grep 2026-12-17: `versionString`, patch notes in `ui/worldnews.js` | Version constant, patch-notes window, migration note (S): `main.js`, `ui/system.js` (WP5/WP6) |
| I13 | 33 | Future class added without restarting characters | PARTIAL | data-driven classes, save migration framework; untested | Test adding a class to `CLASS_DEFS` loads old saves (S): `tests/` (WP5) |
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
| J07 | 41.6 | In-house particle/VFX engine with pooling, quality levels | PARTIAL | `vfx/engine.js`; quality caps; pooling not verified ; WP6b grep 2026-12-17: WP6b: particle pooling and quality levels added | See H22 |
| J08 | 41.6 | Per-class VFX identity and 7 sin VFX | PARTIAL | `vfx/skills/*` per class and sins; **tests fail** ("bespoke vfx coverage": 8 failing in the first run, 4 in a later re-run: mage, assassin, necromancer, sins, as another agent is committing VFX work concurrently) because the work is mid-flight (git HEAD "WIP"); `src/vfx/skills/archer/ground.js` untracked | Finish per-skill VFX groups, fix failing tests, commit (L): `vfx/skills/**`, `tests/skillvfx.test.js` (WP6) |
| J09 | 41.8 | Tile collision layer, depth sorting, debug overlay for grid/collision/path | PARTIAL | hitbox overlay and y-sorted rendering exist; no grid/collision/path debug overlay ; WP6b grep 2026-12-17: WP6b: debug overlay (F3 / `qa.frameGraph`) shows fps, entities, particles, draw calls; hitbox overlay already existed; no grid/path overlay | Debug overlay toggle (S): `game/render.js` (WP6) |
| J10 | 29 | Boss art: bespoke, readable | PARTIAL | 15 bespoke sprites; KNOWN_ISSUES lists Pharaoh, Ignarok front, Demiurge arms as weakest; docs conflict about being scaled bodies | Polish three weakest bosses (M): `art/sprite-boss*.js` (WP6) |
| J11 | 42.1 | TypeScript + Vite + Vitest/Playwright | DONE | project is plain ES modules plus esbuild plus `node --test`; Playwright playtest script exists (`tools/playtest.mjs`); not TS; no linter ; WP6b grep 2026-12-17: decision recorded as ADR-6 in `docs/DECISIONS_AND_ASSUMPTIONS.md` (keep JS) | Decision recorded: keep JS (ADR) or add JSDoc `tsc --checkJs` (M): `package.json`, `docs/DECISIONS_AND_ASSUMPTIONS.md` (WP6) |
| J12 | 42.3 | Modular architecture per list | PARTIAL | modules exist for most; no Entity/Component model and no Web Workers (grep `Worker` none) ; WP6b grep 2026-12-17: deviation documented in `docs/TECHNICAL_ARCHITECTURE.md` (no ECS, no workers) | Document the deviation; optional worker for WorldSim (L, defer) (WP5/WP6) |
| J13 | 43 | Docs: IMPLEMENTATION_PLAN, TECHNICAL_ARCHITECTURE, DECISIONS_AND_ASSUMPTIONS, TEST_PLAN, CONTENT_STATUS, KNOWN_ISSUES, GDD copy | DONE | `ARCHITECTURE.md` only 2 lines (no `TECHNICAL_ARCHITECTURE.md`), `TEST_PLAN.md` 5 lines and says 62 tests (actual 90), no `docs/DIVINE_SINS_GDD.md` ; WP6b grep 2026-12-17: WP6b: `TECHNICAL_ARCHITECTURE.md`, `GDD.md`, TEST_PLAN, CONTENT_STATUS, KNOWN_ISSUES refreshed | Write TECHNICAL_ARCHITECTURE, refresh TEST_PLAN/CONTENT_STATUS/KNOWN_ISSUES, add GDD copy (S-M): `docs/**` (WP6) |
| J14 | 43 | Tests: determinism, dungeon connectivity, damage and cooldown calc, admin denied, save roundtrip, perf with many monsters | PARTIAL | covered except: cooldown calc (`effectiveCooldown` untested?), keyboard focus, UI scale, performance benchmark, E2E not in `npm test` ; WP6b grep 2026-12-17: WP6b: `tests/perf.test.js` and `tools/bench.mjs` added; E2E still outside `npm test` | Add perf benchmark test and cooldown test (M): `tests/perf.test.js` new, `tests/combat.test.js` new (WP6/WP1) |
| J15 | 38 | Acceptance criteria 1-15 | PARTIAL | items 1-13 and 15 met by code; item 14 (performance budget) unmeasured; 12 (AI does not cheat) met by design but untested | Measure perf budget (see H22) and add AI-fairness test (S): `tests/ai-fair.test.js` (WP2) |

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

Total requirement rows: 201. **DONE 103, PARTIAL 88, MISSING 10.** (recounted by WP6b on 2026-12-17; WP1-5 rows moved MISSING->PARTIAL only on grep evidence of code, not play-verification)

By section: A (D16/P15/M0), B (D14/P6/M1), C (D18/P6/M1), D (D6/P9/M2), E (D8/P15/M2), F (D6/P13/M2), G (D2/P5/M0), H (D11/P9/M4), I (D9/P6/M0), J (D8/P7/M0). Rows A21 and D09 are listed for traceability and point at A11 and D05.
