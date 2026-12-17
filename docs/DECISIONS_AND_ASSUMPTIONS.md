# Decisions and assumptions
- Single-file web build via esbuild; no external assets or fonts.
- Seeded RNG (`src/core/rng.js`) for all procedural systems; no `Math.random` there.
- Skill data units: range/radius/len/width in tiles (<=20 => x16 px); arc in degrees if >6.3.
- VFX are generated in-house from skill kind, element and params; the `fx` field on skills is a legacy hint only.
- Admin `/gm0123` is only a UI trigger; no secrets in the client; production denies privileged actions; dev build uses a local session with audit log, confirmations and backups.
- Lighting: ambient darkness is capped (max 0.4 alpha) with a large player light so the whole screen stays readable.
- Git push is pending GitHub App access; no PR created.

## ADR-6: Keep plain JavaScript (no TypeScript/Vite/Vitest migration) - 2026-12-17
Context: GDD 42.1 suggests TypeScript + Vite + Vitest/Playwright. The codebase is ~15k lines of ES modules built with esbuild, tested with `node --test`, and driven by Playwright scripts (`tools/playtest.mjs`, `tools/bench.mjs`, `tools/asset-manifest.mjs`).
Decision: stay on JavaScript. Reasons: zero-install node tests for pure logic, one-file build, many parallel contributors editing prototype mixins, and a type-only migration would not add behaviour. Esbuild and Playwright already cover bundling and E2E; `node --test` replaces Vitest.
Consequences: no compile-time type checking. Mitigation options if needed later: JSDoc plus `tsc --checkJs` on `src/systems` and `src/core` only. No linter is configured.

## ADR-7: Interpolation and quality control live in a wrapper module (`game/perf.js`)
Wrapping `step/frame/render/applySettings/setupAdmin` kept game logic files untouched; cost is an extra indirection. Quality is driven by measured CPU work, not only vsync interval, so a 30 Hz display is not mistaken for a slow machine.
