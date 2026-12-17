# Implementation plan (as built)
1. Data catalogs (`src/data`): items, skills, monsters, bosses, maps, quests, i18n (EN/TH).
2. Pure systems (`src/systems`): stats, inventory, crafting, quests, economy; node-tested.
3. Engine (`src/game`): worldgen, combat, monsters/bosses, dungeons, arena, sin resonance/awakening, render, glue, admin.
4. Procedural art (`src/art`): sprites, tiles, props, UI textures, all generated in code.
5. In-house VFX (`src/vfx`): engine (particles, palettes per element), shapes, kit (element-aware builders), recipes (legacy id mapping), skillvfx (per-skill visuals from kind/params/element).
6. UI (`src/ui`): DOM over canvas; tutorial; windows.
7. Verification: `node --test tests/*.test.js`, `tools/playtest.mjs`, map sweep, skill sweep, VFX lab.
Remaining: team battle/ranked UI, gamepad, doppelganger mutation trigger, skill balance, boss sprite polish (Pharaoh, Ignarok front, Demiurge arms).
