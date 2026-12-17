# Content & system status (honest)

Legend: **Playable** = exercised by an automated test/playtest; **Partial** = works but limited; **Not built** = absent.

## Playable (verified)
- Boot, menu, 3 save slots (save -> reload -> load verified), character creation (6 classes x 7 sins), Thai/English.
- Town NPC windows (shop, smith, crafting, market, mercenary, guild, stash): every button of every window clicked by a monkey test, no errors.
- Combat: weapon basic attacks, 10-slot hotbar, dodge/perfect dodge, potions, sin gauge + transformation; all 13 skill kinds; telegraphed AI; status effects.
- **Passive skills now apply to stats.** All active skills are castable (110 marked `planned` run on a generic kind-based mechanic, labelled as such).
- 49 maps load/simulate/render. **Dungeons were being clipped to 64x64; fixed** (map grows to the dungeon size).
- **Dungeon gameplay:** locked boss door + key altar, timed spike traps (telegraph then strike), rune-sequence puzzles that reward a chest.
- Bosses: 15, 3 phases, part breaks.
- **Arena:** Duel and 3-round Tournament vs AI adventurers (Elo-style rating, saved), Survival waves (best wave saved). No loss penalty.
- **Sin Resonance** (cast variety stacks, burst at max) and **Sin Awakening** (Sin Lv 10 + 2000 gold), **Paragon** allocation window (key P). Awakening and Paragon persist in saves.
- **Monster mutations** apply stats, level gating, on-hit status, split-on-death, 3-stage Mythic, corruption aura, reward multipliers and tint.
- **Interactive tutorial** (7 steps driven by real input, skippable) and **hitbox overlay** (Settings).
- Asset gallery, `/gm0123` admin (dev build only).

## Partial
- 370 skills: many share generic mechanics; descriptions are templated; balance untuned.
- Economy / guild / AI-adventurer simulation ticks but is lightly exercised.
- Doppelganger mutation `kill-without-damage` trigger not implemented (acts as a tougher monster).
- Boss/monster art: bosses are still scaled monster bodies (a redesign was started but not completed).

## Not built
- Team battle / ranked ladder UI beyond the rating number, gamepad support, PvP vs real players.

## VFX & sprites (latest)
- In-house VFX engine `src/vfx` (no third-party library): per-skill visuals, projectiles, basic attacks, status particles, boss telegraph/attack effects.
- 15 bespoke boss sprites; weakest: Pharaoh, Ignarok front, Demiurge arms.
- Skill unit (tiles vs px) bug fixed.

## Counts (node one-liners, 2026-12-17)
Skills 370 (333 active, 37 passive), items 1891 in 16 sets, monsters 88 + 15 bosses (+5 hidden-boss definitions, 11 unique monsters), maps 49, quests 43, NPCs 15, boss affixes 7, boss tiers 4, mutations 17, hazards 11, factions 12.
Per-skill bespoke VFX: 333 cast + 56 ground + 50 projectile entries (tests require one per active skill). Generated art: 785 manifest entries (docs/ASSET_MANIFEST.md).
Tests: 156 passing. Performance benchmark: see TEST_PLAN.md.

## Status corrections to earlier text
- "Bosses are still scaled monster bodies" is outdated: 15 bespoke boss sprites exist (weakest: Pharaoh, Ignarok front, Demiurge arms).
- WP1-5 added (code present, grep-verified, see GDD_COVERAGE.md): skill chains/mastery, boss affixes and tiers, world events and weather modifiers, ambient adventurers, mercenary skills, login rewards, ranking, dungeon modes. They are Partial until play-verified.
- WP6b added: adaptive quality, particle pooling, interpolated render, debug overlay, benchmark, asset manifest.
