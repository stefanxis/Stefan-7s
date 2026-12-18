# Class balance pass (F21)

Tool: `node tools/build-sim.mjs [--boss] [--json] [--strict]` (tests: `tests/build-sim.test.js`). Per class x sin x level (30/60/100), greedy rotation vs a fixed dummy, no gear, all attribute points in the class's primary stat. `--boss` adds a geared-build time-to-kill (TTK) per class.

## Root causes
1. **Mana model (biggest).** Mana regen was `2 + int * 0.05` and the pool grew with `int`, so int casters (mage, necromancer) kept casting skills while str/dex classes ran dry and fell back on basic attacks (skills were 75% of mage DPS, ~25% of swordsman/archer DPS at Lv60). Regen is now `mpRegen(stats, lvl) = 2 + 0.14*lvl + 0.02*int` (`src/systems/stats.js`, used by `game.js` and the sim).
2. **Paladin skills are holy (magic) but its stat line was physical.** Basics scale with ATK, skills with MATK; paladin MATK was ~170 at Lv60 vs ~460 for casters. New per-class `powerMul` (`CLASS_DEFS`, applied in `computeStats` to the derived atk/matk, fading in over Lv1-30 so the early game is unchanged) lifts paladin MATK x2.2 and leaves ATK untouched (paladin ATK 483 vs swordsman 468 at Lv60 ungeared).
3. **Weapon bases.** `scythe` (necromancer) gave ATK although necromancer scales on MATK (now MATK, x1.05); `shield-sword` base raised 0.9 -> 1.2 (paladin weapon was the weakest by ~20%).
4. **Class power tuning** (`powerMul`): mage matk x0.78, archer atk x1.15, assassin matk x0.92, necromancer matk x1.12, paladin matk x2.2.
5. **Boss HP.** `900 * lvl^1.45` ignored that geared players out-scale it: median geared Lv100 build killed Demiurge in ~110 s (sim) and far faster with divine gear/affixes. Bosses above Lv60 now get `x(1 + 1.7*(lvl-60)/40)` HP (x2.7 at Lv100, bosses <= Lv60 unchanged).

Note: the "paladin ATK ~1000" figure could not be reproduced; ungeared Lv60 paladin ATK was 483 (vs 468 swordsman, 345 archer). The paladin outlier was its low MATK-vs-skill mismatch (cause 2), not inflated ATK.

## Ungeared DPS relative to level median (mean of 7 sins, range in brackets)
| Class | Lv30 before | Lv30 after | Lv60 before | Lv60 after | Lv100 before | Lv100 after |
|---|---|---|---|---|---|---|
| swordsman | 1.12 | 1.03 | 1.04 | 0.93 | 0.94 | 0.96 |
| archer | 0.86 | 0.97 | 0.81 | 0.97 | 0.71 | 0.95 |
| mage | 1.23 | 0.90 | 1.41 | 1.00 | 1.39 | 1.03 |
| assassin | 1.33 | 1.10 | 1.23 | 1.03 | 1.06 | 0.92 |
| paladin | 0.89 | 1.06 | 0.80 | 1.01 | 0.71 | 1.01 |
| necromancer | 0.74 | 0.78 | 0.95 | 1.00 | 1.17 | 1.27 |

After: every build is within 0.77x-1.29x of the median (test bound 0.74-1.35). Level medians (DPS): Lv30 477 -> 543, Lv60 1021 -> 1162, Lv100 1996 -> 2231.

## Final boss (Demiurge, Lv100, geared: best non-divine item per slot, +10, no affixes, expected crits, 70% uptime, class-neutral resist)
| Class | DPS before | TTK before | DPS after | TTK after |
|---|---|---|---|---|
| swordsman | 6292 | 114 s | 6788 | 284 s |
| archer | 6758 | 106 s | 8628 | 224 s |
| mage | 11021 | 65 s | 8715 | 221 s |
| assassin | 7335 | 97 s | 7746 | 249 s |
| paladin | 3949 | 181 s | 8499 | 227 s |
| necromancer | 6301 | 113 s | 10853 | 178 s |
| median | | 110 s | | 225 s |

Demiurge HP 714,895 -> 1,930,218. Boss median TTK by level now rises with progression (Lv60 ~100 s, Lv72 ~130 s, Lv86 ~150 s, Lv97 ~210 s, Lv100 ~225 s). Demiurge is holy: paladin/holy skills take 0.5x and dark 1.3x in the real fight (not in the table).

## Early game (Lv1-10)
`powerMul` is 0% at Lv1 and 31% at Lv10; mana regen at Lv1 changes by -0.3..+0.05/s. Hits-to-kill on a Forest Wolf (Lv3) at Lv1/5/10 are identical for all six classes before/after; hit damage differs by at most -7% (mage Lv10) / +4% (archer Lv10).

## Status DoT cap and transformation scaling (QA4-C fixes)
- **%-max-HP DoT (burn/poison/bleed/devoured).** A 3 s bleed used to remove ~12.5% of *every* target's max HP, bosses included. `combat.js` `DOT_CAP` now limits a tick (0.5 s) to 0.25% of max HP for bosses (plus 3% per rolling 5 s window) and 1% for elites/champions; normal monsters and the player are unchanged. A 3 s bleed on a boss now costs <= 3% (was 12.5%), on an elite ~6%, on a normal monster still ~12.5%.
- **Boss TTK table above is unchanged** (re-run `node tools/build-sim.mjs --boss`: median 225 s at Lv100 Demiurge; the sim models direct damage only, so the DoT cap removes an unmodelled shortcut rather than moving the table).
- **Sin transformations** are bounded buffs (`applyTransformBonus` in `game.js`): atk/matk x1.30-1.40 (data value as percent, min 30%), def/mdef x(1 + 2v%), max HP x(1 + v/1000) (Gluttony x1.6, was x600), other stats add their data value. Test `tests/fixc.test.js` asserts every sin/class/level stays within x1.8.

## Early-game pace (Lv1-15), auto-farm and manual
Problem: auto-farm from Lv1 reached only Lv3-7 in 10 sim-minutes (15.5k exp needed for Lv9, 11-45 exp/kill, 15-25 kills/min, 30-40% of the time walking or fleeing, 100-260 s/10 min spent in "flee" from above-level alphas/elites in Emerald Edge). Measured with `node tools/autofarm-sim.mjs --minutes=10` (Lv1 start, 0 deaths all runs).
- **Curve** (`src/systems/stats.js`): `expToLevel(l)` is multiplied by `earlyExpFactor(l)`: 0.42 at Lv1 smoothstep-blended to exactly 1.0 at Lv19 (Lv20+ untouched). Total exp to reach Lv9 22.9k -> 12.6k (x0.55), Lv20 x0.89, Lv30 x0.97 (later pace essentially unchanged). Cumulative: Lv5 1.5k, Lv8 4.9k, Lv9 8.1k, Lv10 12.6k... Lv11 18.8k.
- **Kill exp** (`earlyKillExpMul`, used in `Game.killMonster`): x1.9 at Lv1 falling linearly to x1.0 at Lv15 (none from Lv15).
- **Early fields** (map level start <= 5, i.e. Emerald Edge): density x1.5 and population cap x1.35 (`populate`), 4 packs placed 110-420 px from the entrance, respawn delay x0.4, monster level capped at `player lvl + 2` (never below the map minimum), alpha packs 15% instead of 70% while the player is below the map's top level (`spawn.js`).
- **Auto-farm**: elites/alphas up to 2 levels above are fought (not fled from) while Lv <= 12 (`isDangerous`); the town trip for durability is skipped at Lv <= 10 until durability < 6% (it cost ~100 s per run).

Result (autofarm-sim, 10 sim-min from Lv1, 3 runs x 6 classes, 0 deaths in all 18 runs; end level / kills):
| Class | before (1 run) | after run1 | run2 | run3 |
|---|---|---|---|---|
| swordsman | 4 / 92 (270 exp/min) | 8 / 182 | 8 / 184 | 8 / 170 |
| archer | 4 / 63 (249) | 8 / 155 | 8 / 195 | 8 / 134 |
| mage | 5 / 139 (551) | 10 / 294 | 8 / 188 | 10 / 299 |
| assassin | 5 / 168 (585) | 10 / 248 | 10 / 242 | 9 / 204 |
| paladin | 5 / 170 (588) | 8 / 138 | 8 / 191 | 4 / 22 (stuck outlier) |
| necromancer | 5 / 69 (344) | 8 / 156 | 10 / 233 | 9 / 231 |
After exp/min is 860-2700 (was 250-590). Remaining outlier: one paladin run spent 580 s in travel/flee near the town exit (pre-existing pathing/chase issue, also seen at baseline as 412 s flee). Manual play (tools/playtest.mjs): Lv3 after 7 kills.
