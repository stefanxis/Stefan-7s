# Skill balance notes

Tool: `node tools/skill-audit.mjs [--json] [--top N] [--strict]` (logic exported as `run`, `audit`, `castDamage`; covered by `tests/skill-audit.test.js`).

Metrics per damaging skill (engine-equivalent, single target, see `src/game/combat.js`):
`dpc` = damage multiple per cast (slash: `dmg*hits^0.65`; projectile: `dmg*count`; beam: `dmg*2.2`; others `dmg`), `dps = dpc/cd`, `dpm = dpc/mp`.
Outliers: relDps/relDpm vs the median of peers (same kind + type + tree tier; fallback kind + type); ultimates additionally vs all ultimates, level-adjusted (`dmg` scales `1+lvl/45`).
Thresholds: relDps > 2.2 or < 0.4, relDpm > 3.5 or < 0.35, ultimate > 1.6x or < 0.6x of median.
Description check (EN and TH): every param number (range/arc/radius/delay/dur/pct/count/pierce/status chance+dur, beam total damage) must appear in the text; no placeholder text. Param check: units (range/radius/len/dist/width in tiles, arc in degrees), finite numbers, known element/status/stat, positive cooldown.

## Findings (baseline a31f81d) and fixes (`src/data/skills.js`)

| Issue | Before | After |
|---|---|---|
| Negative `count`/`hits` (generator used `(h >> 3) % 3` on an unsigned hash, so `>>` produced negative values). 24 projectile skills had `count` 0/-1 (fired no projectiles) and 8 slash skills had `hits` -1 | 32 skills | 0 (use `>>>`; counts/hits 1..3) |
| Multi-projectile skills did full `dmg` per projectile (count 3 = 3x damage, relDps up to 3.4x peers) | assassin_a24/a25, necromancer_a26, mage_a01, paladin_a02, sin_greed_03, sin_envy_03 flagged | per-projectile dmg divided by `count^0.35` (same rule the engine applies to multi-hit slashes); 0 flagged |
| Ultimate slash (8 hits) and ultimate projectile (12 shots) 3.5x-7x the damage of other ultimates (dpc 38 / 72 vs median ~10) | swordsman_u03 29.8, assassin_u05 38.3, archer_u02 72.0 | dmg divided by `hits^0.65` / `count^0.8`; dpc 9.9 / 9.8 |
| Beam skills 4x lower dps than other actives | beam dpc 2.2 (median) | `dmg` 0.5 -> 0.65 per scale unit: dpc 2.86 |
| Beam description said "per tick" while engine deals `dmg*2.2` total over the beam | 7+3 skills | text now says total damage (`pct(dmg*2.2)`) |
| Slash/thrust descriptions omitted reach; multi-projectile text did not say "each" | 38 skills with 66 missing numbers | slash text includes range; projectile text says "each"/"ต่อลูก"; 0 issues |

Aggregate (audit counts): damage outliers 10 -> 0, skills with description issues 38 -> 0, skills with param issues 32 -> 0. Params changed on 70 skills, descriptions regenerated on 79.

Median dpc / dps (before -> after):

| kind/type | n | dpc | dps | max dpc |
|---|---|---|---|---|
| slash/active | 34 | 2.55 -> 3.08 | 0.616 -> 0.824 | 6.0 -> 6.2 |
| projectile/active | 49 | 2.36 -> 2.55 | 0.522 -> 0.700 | 7.4 -> 5.3 |
| beam/active | 7 | 2.20 -> 2.86 | 0.133 -> 0.173 | 3.1 -> 4.1 |
| slash/ultimate | 2 | 38.25 -> 9.89 | 0.255 -> 0.066 | 38.3 -> 9.9 |
| projectile/ultimate | 1 | 72.0 -> 9.84 | 0.686 -> 0.094 | 72.0 -> 9.8 |

Notes / caveats
- The slash median rises because the 8 slash skills that had `hits: -1` (engine clamps to 1 hit) now have 1-3 hits; projectile skills that had count <= 0 now really fire.
- Starter skills with count 3 (e.g. `mage_a01`, dpc 3.06 -> 2.1) are a deliberate nerf; revisit if early game feels slow.
- Ultimates keep `cd = 60 + lvl` and `mp = 60 + lvl/2`; only damage was normalised. Cooldown median over all non-passive skills is 11s (3s..150s).
- Not changed (by design, reported only): cheap tier-1 mana costs, dash movement skills (31, mostly 0.5x damage), per-kind dps spread (slash/projectile ~0.7-0.8 dps vs nova/ground ~0.2 dps with AoE).
- Skills with status `planned`/`prototype` are generated like implemented ones; descriptions describe the parameters, not whether the effect is wired in.
