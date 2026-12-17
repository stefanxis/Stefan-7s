# Test plan (measured 2026-12-17)

- Unit/integration: `node --test tests/*.test.js` - 16 files, 156 tests, all passing. Covers data integrity and bilingual strings, sprites/env art, skill audit and VFX coverage for every non-passive skill, combat skills, monsters/AI, systems (core/data/world), core loop, dungeon modes, ladder, WP4 items/economy, gamepad, perf controller and particle pool.
- Build: `node tools/build.mjs --dev` (dev build enables the local admin session).
- Benchmark: `node tools/bench.mjs [--classes= --frames= --monsters= --budget-p95= --adaptive=1]`. Busy fight (40 monsters, a skill cast every 4 frames across each class's 54 skills), fails if p95 > 33 ms or avg > 20 ms. Last result (400 frames, software-rendered headless Chromium): p95 17.0-22.5 ms, avg 10.6-13.4 ms, particles saturating the 900 cap. Not part of `npm test` (needs a browser).
- Asset regression: `node tools/asset-manifest.mjs --check=reports/asset-manifest.json` (785 assets, deterministic hashes).
- E2E: `node tools/playtest.mjs <class> <sin> <tag>` drives real input, opens windows, fights, saves; map sweep via a Playwright page loop; `tools/skill-lab.mjs <skillId>` screenshots a skill's VFX.
- Not automated: visual check of interpolation smoothness, debug overlay layout, Thai text overflow, keyboard focus, UI scale, real-GPU frame rates, admin console run of the new `qa.*` hooks.
