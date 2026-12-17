# VFX review

Lab frames for 121 skills (all classes, sins, ultimates, buffs, fast projectiles) were rendered and inspected.
Contact sheets: `reports/vfx-review-before-NN.png` and `reports/vfx-review-after-NN.png` (NN = 01..16).
Radius audit: `node tools/vfx-radius-audit.mjs [idRegex] [--json]` compares drawn extent against the real hit radius.

## Fixed (selection)
Time Warp, Spell Echo, Time Stop, Haste, Frost Armor, Stone Skin, Boots of Wind, Lich Form, Shadow Clone,
Phantom Wolves, archer/mage/paladin/assassin fast projectiles (bigger heads, trails, lingering impacts),
modest buffs/heals (paladin a07/a12/a15, swordsman a08/a09/a16, necromancer a30, assassin a16/a17/a32/m05),
assassin hardcoded hit radii now use `P.radius`. Ignarok side view redrawn.

## Remaining weak (honest list)
- Fast projectiles (archer a01/a03/a05/a07, mage a10/a14, assassin a11) are on screen for only a few frames; they are readable via impact, not in flight.
- assassin_a22 clones and necromancer_a20 wolves were enlarged but are still small at 430px on busy backgrounds.
- mage_a04 Meteor: audit reports 1.77x because of the falling rock; ground ring equals the hit radius (intentional).
- Audit overshoots of 1.3-2.6x elsewhere are decoration (rays, particles, caster flourish); echo/implode undershoots are mechanic extra hits (1.4x).
- Lab frames are sampled at 3 times per skill, so short effects can be missed; not verified in live play.
