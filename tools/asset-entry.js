// Bundled by tools/asset-manifest.mjs (esbuild, IIFE) and loaded into a blank page: exposes the art/VFX generators and data lists.
import * as SPR from '../src/art/sprites.js';
import * as ENV from '../src/art/env.js';
import * as ENVC from '../src/art/env-color.js';
import * as PROPS from '../src/art/env-props.js';
import * as TEX from '../src/art/textures.js';
import * as ICO from '../src/art/icons.js';
import * as UIK from '../src/art/uikit.js';
import * as MONS from '../src/data/monsters.js';
import * as NPCD from '../src/data/quests.js';
import * as SKILLS from '../src/data/skills.js';
import { REG } from '../src/vfx/skills/index.js';
import { RAMPS } from '../src/vfx/engine.js';
window.__A = { SPR, ENV, ENVC, PROPS, TEX, ICO, UIK, MONS, NPCD, SKILLS, REG, RAMPS };
