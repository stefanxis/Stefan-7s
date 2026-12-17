# UI / UX research summary (DIVINE SINS)

Web research was thin on ARPG-specific specifics (search returned general HUD articles); the points below combine those sources with established ARPG/MMO conventions (Diablo, Path of Exile, Lost Ark, MapleStory, Ragnarok).

## Principles applied
- Hierarchy: rank HUD elements by importance; build the high-priority ones first (HP/MP, hotbar), keep the rest small and peripheral. Remove clutter (gdeveloper / uxdesign.cc HUD articles).
- Layout (genre norm): vitals top-left, minimap top-right, hotbar bottom-centre, system menu bottom-right, chat/log bottom-left, quest tracker under the minimap. Information close to the focus point to reduce eye travel (ESO "look at the world, not the hotbar").
- Colour: high-contrast white text on near-black; one accent (gold) for interactive/selected state; rarity colours (grey / green / blue / purple / orange / pink / pale-gold) kept on item slots, names and tooltips only; frames and containers stay neutral.
- Slots: uniform square grid, 1px dark inset, rarity-tinted glow on the inner edge, stack count bottom-right, hotkey top-left, cooldown as darkening overlay + number.
- Tooltips: item name in rarity colour, type/level line, then stats, comparison against equipped item; pointer-events none; keyboard-focus parity.
- Typography: 3 levels (window title, section header, body); title tracked/spaced, body >= 13px, numbers bold; text shadows/outlines on every overlay text.
- States: every control needs rest / hover / pressed / focus-visible / disabled; subtle 80-160 ms motion (lift on hover, 1px press), reduced-motion respected.
- Touch: targets >= 36-44 px on coarse pointers (Apple 44pt / Material 48dp guidance), hotbar shrinks on 360 px width, windows fit the viewport.
- Accessibility: high-contrast mode, text scale, reduced motion, colour-blind filter (already in settings).
- Icons: one consistent vector style, drawn by code, mono masks that inherit text colour; no emoji.

## Implementation map
- `src/ui/theme_gold.js`: strict white / black / gold theme layer + per-window header identity (icon + ornament variant).
- `src/art/uikit.js`: 9-slice frame/button/slot/tab/bar/tooltip images recoloured black + gold.
- `src/art/uiicons.js`: ~90 procedural vector icons and a glyph-to-icon DOM replacer (`installGlyphIcons`).

Sources: https://gamedeveloper.com/audio/6-examples-of-ui-design-that-every-game-developer-should-study , https://bootcamp.uxdesign.cc/7-obvious-beginner-mistakes-with-your-games-hud-from-a-ui-ux-art-director-d852e255184a , https://www.pcgamer.com/how-the-elder-scrolls-online-plans-to-improve-mmos-i-look-at-the-world-not-at-my-hotbar , https://unity.com/blog/video-game-ui-ux-basics
