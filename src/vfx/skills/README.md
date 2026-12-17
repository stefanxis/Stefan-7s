# Per-skill VFX contract
Every non-passive skill gets its OWN hand-designed effect that visualises what that skill actually does
(its name, description, kind, element, params: radius/range/arc/hits/count/status/dur...). No copy-paste between skills,
no "same template with a different colour": compose the primitives differently (shapes, timing, motion, particle roles).

Context object `c` passed to cast/ground functions:
- `m` VfxManager (`m.add(fx)`, `m.burst({...})`, `m.emit(p)`, `m.later(sec, fn)`, `m.R()` seeded rng)
- `K` kit (`src/vfx/kit.js`) incl. primitive classes: Crescent, Ring, Lance, Bolt, Pillar, Spikes, Glyph, Dome, Flash, Emitter, Vortex, Tether, Beam, Fall, Rays, Streak, Blast. You may also import `src/vfx/shapes.js` / `engine.js` (RAMPS, ramp, px, pline, pdisc, pring ...) and write NEW Fx classes inside your own group file when a primitive does not fit.
- `g` game, `sk` skill def, `P` = sk.params, `p` player, `a` aim angle (rad), `ox,oy` = player centre (oy is chest height; feet = oy+6), `tx,ty` = target point (ground skills, or aim point at range), `R` seeded rng fn, `seed`, `el` element id, `T(v,d)` converts tile units to px (v<=20 => v*16)
- Skill units: range/radius/len/dist/width in TILES (x16 px); arc degrees if >6.3.
Effect size/duration MUST follow the real hitbox (radius/range/arc/len) so the visual matches the damage area. Hits/count => that many visible strikes/projectiles. status (burn/freeze/poison/stun/slow/...) => a visible signature of that status. dur => lingering visual for the buff/zone duration (cap particles; keep < ~120 live particles per skill).
Rules: no Math.random (use c.R / m.R), no external images, no pixelfx. `cast[id]` runs at cast time. For kind 'ground' the telegraph/windup goes in `cast[id]` and the detonation in `ground[id]`. For kind 'projectile' define `proj[id]` (distinct head shape, trail, impact) and the muzzle in `cast[id]`. Passive skills need no entry. Keep the effect readable at 426x240 internal resolution.
Registry: `src/vfx/skills/index.js`. Test: `tests/skillvfx.test.js` requires an entry for every non-passive skill in your group.
Preview: `node tools/skill-lab.mjs <skillId> [tag]` casts the real skill in the real game against dummies and writes /tmp/slab-<id>-<t>.png frames; LOOK at them.
