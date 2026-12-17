// Visual effects manager: the game's own procedural VFX engine (src/vfx). No external effect assets.
import { VfxManager } from '../vfx/engine.js';
import { resolve } from '../vfx/recipes.js';

export class FxManager extends VfxManager { constructor(w, h) { super(w, h); this.resolve = resolve; } }
