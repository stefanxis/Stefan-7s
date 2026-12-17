# Progress state (for resuming after a usage limit)

Standing orders from the user: finish every unfinished part; play-test every time; find and fix bugs; send report images and an updated artifact after each finished item; if a limit is hit, remember where work stopped and resume without waiting for a command.

Do NOT push to stefanxis/gake any more. Push only to stefanxis/stefan-7s branch claude/divine-sins (clone at /home/user/stefan-7s; copy tracked files except node_modules, dist, reports). Artifact slug b0deb772-ca4c-4d1c-b6dc-72c5c80f36a9 (update with publish_files from a copied dist/index.html). No PR unless asked.

## Done
WP1-WP5, WP6a, WP6b, per-skill VFX, boss sprite redo (Pharaoh, Ignarok front), procedural audio system.

## Running sub-agents (resume with SendMessage if they died on a limit)
- a89067a367d1c2e9f gameplay gaps (3v3 ranged, outskirts, raid arena, event routes, guild war win, gamepad analog, boss tier UI, durability bar)
- a7ff8b7fcbb71665c browser QA bug hunt
- af9a340c6e9234989 VFX weak-spot review + Ignarok side view
- a80fa44f545881acf 8-direction sprite sheets (all chars, monsters, bosses)
- a69908f3d99d53619 UI windows for concept 01-14 (concept art = feature guide only, own design)
- a34ce0d5794e7b998 UI windows for concept 15-28 (same rule)

## After agents report
Run: node tools/build.mjs; node --test tests/*.test.js; tools/playtest.mjs for several classes; /tmp/allmaps.mjs; /tmp/monkey.mjs. Fix failures, screenshot, update artifact, send Thai report with images, push to stefan-7s.
Concept art zip extracted at /tmp/concept (re-extract from /root/.claude/uploads/.../24b0a028-DIVINE_SINS_28_Systems_Concept_Art.zip if missing).
