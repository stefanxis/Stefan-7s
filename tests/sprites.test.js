// Sprite generator tests. Needs a canvas implementation: uses @napi-rs/canvas if installed (tooling only), otherwise skips.
import { test } from 'node:test';
import assert from 'node:assert/strict';

let ok = false;
try {
  const { Canvas } = await import('@napi-rs/canvas');
  globalThis.OffscreenCanvas = Canvas;
  ok = true;
} catch { /* no node canvas -> skip */ }
const opts = { skip: ok ? false : '@napi-rs/canvas not installed (npm i --no-save @napi-rs/canvas)' };

const spr = ok ? await import('../src/art/sprites.js') : null;
const pal = await import('../src/art/palette.js');
const D8 = ['down', 'down_right', 'right', 'up_right', 'up', 'up_left', 'left', 'down_left'];

const frameData = (sheet, dir, anim, f) => {
  const r = spr.frameRect(sheet.meta, dir, anim, f);
  return sheet.canvas.getContext('2d').getImageData(r.sx, r.sy, r.sw, r.sh).data;
};
const nonEmpty = (d) => { let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; return n; };
const same = (a, b) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; };
const hashSheet = (c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let h = 2166136261; for (let i = 0; i < d.length; i++) h = Math.imul(h ^ d[i], 16777619); return h >>> 0; };

test('palette helpers', () => {
  assert.equal(pal.mix('#000000', '#ffffff', 0.5), '#808080');
  assert.equal(pal.ramp('#44aa44', 4).length, 4);
  assert.match(pal.hsl(120, 0.5, 0.5), /^#[0-9a-f]{6}$/);
  assert.ok(pal.shade('#808080', 0.5) > '#808080' && pal.shade('#808080', -0.5) < '#808080');
  assert.equal(pal.RARITY_COLORS.length, 7);
  for (const s of ['pride', 'greed', 'lust', 'envy', 'gluttony', 'wrath', 'sloth']) assert.ok(pal.SIN_COLORS[s]);
  for (const c of ['swordsman', 'archer', 'mage', 'assassin', 'paladin', 'necromancer']) assert.ok(pal.CLASS_COLORS[c]);
});

test('hand-made class sheets (6 classes x 2 genders): contract is data-driven by meta.dirs / meta.anims', opts, () => {
  assert.deepEqual(spr.CLASS_LIST, ['swordsman', 'archer', 'mage', 'assassin', 'paladin', 'necromancer']);
  for (const cls of spr.CLASS_LIST) {
  assert.ok(spr.isCustomClass(cls));
  const sheets = {};
  for (const gender of ['male', 'female']) {
    const sh = sheets[gender] = spr.makeCharacterSheet(cls, { sin: 'wrath', seed: 5, gender }), m = sh.meta;
    assert.deepEqual(m.dirs, ['down', 'left', 'right', 'up']); assert.deepEqual(m.animList, ['idle', 'walk', 'attack', 'cast']);
    assert.equal(m.anims.idle.frames, 1); assert.equal(m.anims.walk.frames, 4); assert.equal(m.anims.attack.frames, 3); assert.equal(m.anims.cast.frames, 3);
    assert.equal(sh.canvas.width, m.cols * m.fw); assert.equal(sh.canvas.height, m.dirs.length * m.animList.length * m.fh);
    assert.ok(!m.anims.death && !m.dirs.includes('down_right')); // no fake diagonal / death rows
    for (const dir of m.dirs) for (const a of m.animList) for (let f = 0; f < m.anims[a].frames; f++) {
      const d = frameData(sh, dir, a, f); assert.ok(nonEmpty(d) > 150, `${cls} ${gender} ${dir} ${a} ${f}`);
      // feet stay on the pivot row and nothing touches the cell border (bow/arrow fit)
      let bottom = 0; for (let y = 0; y < m.fh; y++) for (let x = 0; x < m.fw; x++) { if (d[(y * m.fw + x) * 4 + 3]) { bottom = Math.max(bottom, y); assert.ok(x > 0 && y > 0 && x < m.fw - 1, `${cls} ${gender} ${dir} ${a} ${f} touches border`); } }
      assert.ok(Math.abs(bottom - m.pivot.y) <= 2, `${cls} ${gender} ${dir} ${a} ${f} feet at ${bottom}`);
    }
    // any 8-way facing resolves to a native row: diagonals reuse the profile, unknown names fall back to down
    for (const [q, want] of [['down_right', 'right'], ['up_right', 'right'], ['down_left', 'left'], ['up_left', 'left'], ['side', 'right'], ['nonsense', 'down']]) assert.equal(spr.resolveDir(m.dirs, q), want);
    assert.ok(same(frameData(sh, 'down_left', 'walk', 1), frameData(sh, 'left', 'walk', 1)));
    // death / hit / dodge are not drawn: the renderer falls back to idle
    assert.ok(same(frameData(sh, 'down', 'death', 3), frameData(sh, 'down', 'idle', 0)));
    assert.ok(!same(frameData(sh, 'down', 'attack', 1), frameData(sh, 'down', 'idle', 0)));
    assert.ok(!same(frameData(sh, 'left', 'idle', 0), frameData(sh, 'right', 'idle', 0)));
  }
  assert.ok(!same(frameData(sheets.male, 'down', 'idle', 0), frameData(sheets.female, 'down', 'idle', 0)), cls + ' male == female');
  assert.equal(sheets.male.meta.gender, 'male'); assert.equal(sheets.female.meta.gender, 'female');
  }
  // unknown gender -> male, unknown class -> swordsman sheet
  assert.ok(same(frameData(spr.makeCharacterSheet('mage', { gender: 'x' }), 'down', 'idle', 0), frameData(spr.makeCharacterSheet('mage', { gender: 'male' }), 'down', 'idle', 0)));
});

test('classes have distinct silhouettes', opts, () => {
  const sil = (cls) => { const d = frameData(spr.makeCharacterSheet(cls, { seed: 1 }), 'down', 'idle', 0); const s = []; for (let i = 3; i < d.length; i += 4) s.push(d[i] ? 1 : 0); return s; };
  const all = ['swordsman', 'archer', 'mage', 'assassin', 'paladin', 'necromancer'].map(sil);
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    let diff = 0; for (let k = 0; k < all[i].length; k++) if (all[i][k] !== all[j][k]) diff++;
    assert.ok(diff > 40, `silhouettes ${i} and ${j} too similar (${diff})`);
  }
});

test('frameRect', () => {
  const meta = { fw: 32, fh: 32, dirs: ['down', 'up', 'side'], animList: ['idle', 'walk'], anims: { idle: { index: 0, frames: 4 }, walk: { index: 1, frames: 6 } }, cols: 6 };
  assert.deepEqual(spr.frameRect(meta, 'side', 'walk', 3), { sx: 96, sy: (2 * 2 + 1) * 32, sw: 32, sh: 32 });
  assert.deepEqual(spr.frameRect(meta, 'down', 'idle', 5), { sx: 32, sy: 0, sw: 32, sh: 32 });
});

const BODIES = ['blob', 'beast', 'humanoid', 'undead', 'bat', 'insect', 'elemental', 'demon', 'dragon', 'golem', 'plant', 'fish', 'wisp', 'skull'];
test('monster sheets: 14 bodies, meta, non-empty, frames differ, determinism', opts, () => {
  for (const [i, body] of BODIES.entries()) {
    const def = { id: 'fx-' + body, size: 20 + i, look: { body, seed: i + 3, palette: ['#102030', '#305070', '#5080a0', '#80b0d0', '#c0e0f0'] } };
    const sh = spr.makeMonsterSheet(def);
    const m = sh.meta, fw = Math.ceil((def.size + 8) / 8) * 8;
    assert.equal(m.fw, fw); assert.equal(m.fh, fw); assert.equal(m.cols, 5);
    assert.deepEqual(Object.keys(m.anims), ['idle', 'walk', 'attack', 'hit', 'death']);
    assert.equal(m.anims.idle.frames, 4); assert.equal(m.anims.walk.frames, 4); assert.equal(m.anims.attack.frames, 4); assert.equal(m.anims.hit.frames, 2); assert.equal(m.anims.death.frames, 5);
    assert.equal(sh.canvas.height, 8 * 5 * fw);
    for (const dir of m.dirs) for (const a of Object.keys(m.anims)) {
      const frames = [];
      for (let f = 0; f < m.anims[a].frames; f++) { const d = frameData(sh, dir, a, f); assert.ok(nonEmpty(d) > 5, `${body} ${dir} ${a} ${f} empty`); frames.push(d); }
      for (let x = 0; x < frames.length; x++) for (let y = x + 1; y < frames.length; y++) assert.ok(!same(frames[x], frames[y]), `${body} ${dir} ${a}: frames ${x}/${y} identical`);
    }
    assert.equal(hashSheet(sh.canvas), hashSheet(spr.makeMonsterSheet(def).canvas), body + ' determinism');
  }
});

test('monster sheet robust to missing fields', opts, () => {
  for (const def of [{}, { look: {} }, { size: 99, look: { body: 'nope' } }, { id: 'x', size: 3 }]) {
    const sh = spr.makeMonsterSheet(def);
    assert.ok(sh.meta.fw >= 24 && sh.meta.fw % 8 === 0);
    assert.ok(nonEmpty(frameData(sh, 'down', 'idle', 0)) > 5);
  }
});

test('boss sheets', opts, () => {
  for (const body of ['dragon', 'golem', 'demon', 'undead', 'beast']) {
    const sh = spr.makeBossSheet({ id: 'b-' + body, size: 56, look: { body, seed: 4 } });
    const m = sh.meta;
    assert.ok(m.fw >= 64 && m.fw <= 96);
    assert.deepEqual(Object.keys(m.anims), ['idle', 'walk', 'attack', 'slam', 'cast', 'hit', 'death']);
    assert.ok(sh.enrageCanvas && sh.enrageCanvas.width === sh.canvas.width);
    assert.notEqual(hashSheet(sh.canvas), hashSheet(sh.enrageCanvas));
    for (const dir of m.dirs) for (const a of Object.keys(m.anims)) {
      const frames = [];
      for (let f = 0; f < m.anims[a].frames; f++) { const d = frameData(sh, dir, a, f); assert.ok(nonEmpty(d) > 30, `${body} ${dir} ${a} ${f}`); frames.push(d); }
      for (let x = 0; x < frames.length; x++) for (let y = x + 1; y < frames.length; y++) assert.ok(!same(frames[x], frames[y]), `${body} ${dir} ${a}: ${x}/${y} identical`);
    }
  }
  assert.equal(spr.makeBossSheet({ size: 64 }).meta.fw, 96);
  assert.equal(spr.makeBossSheet({ size: 40 }).meta.fw, 64);
  assert.equal(spr.makeBossSheet({ size: 200 }).meta.fw <= 96, true);
});

test('every data boss draws non-empty frames for down/up/side (bespoke sprites)', opts, async () => {
  const { BOSSES } = await import('../src/data/monsters.js');
  assert.ok(BOSSES.length >= 15);
  for (const def of BOSSES) {
    const sh = spr.makeBossSheet(def);
    const m = sh.meta;
    assert.deepEqual(m.dirs, D8);
    for (const dir of D8) for (const a of Object.keys(m.anims)) for (let f = 0; f < m.anims[a].frames; f++) {
      assert.ok(nonEmpty(frameData(sh, dir, a, f)) > 150, `${def.id} ${dir} ${a} ${f} empty/too sparse`);
    }
    // directions must differ visibly
    const d = frameData(sh, 'down', 'idle', 0), u = frameData(sh, 'up', 'idle', 0), sd = frameData(sh, 'side', 'idle', 0);
    assert.ok(!same(d, u) && !same(d, sd), `${def.id} directions identical`);
  }
});

test('npc sheet', opts, () => {
  for (const id of ['blacksmith', 'potion-seller', 'guild-master', 'someone']) {
    const sh = spr.makeNpcSheet({ id });
    assert.equal(sh.meta.anims.idle.frames, 4); assert.deepEqual(sh.meta.dirs, ['down']);
    assert.equal(sh.canvas.width, 4 * 48); assert.equal(sh.canvas.height, 48); assert.equal(sh.meta.pivot.y, 43);
    { const fd = frameData(sh, 'down', 'idle', 0); let top = 99, bot = -1; for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) if (fd[(y * 48 + x) * 4 + 3] > 0) { top = Math.min(top, y); bot = Math.max(bot, y); } assert.ok(bot - top + 1 >= 34 && bot - top + 1 <= 46, `npc height ${bot - top + 1}`); }
    for (let f = 0; f < 4; f++) assert.ok(nonEmpty(frameData(sh, 'down', 'idle', f)) > 20);
  }
});

test('exportSheetPNG', opts, () => {
  const url = spr.exportSheetPNG(spr.makeNpcSheet({ id: 'x' }).canvas);
  assert.ok(url.startsWith('data:image/png;base64,'));
});

test('hidden final forms: 5 bosses get their own 8-direction sheets that differ from the base form', opts, async () => {
  const { BOSSES, HIDDEN_BOSSES } = await import('../src/data/monsters.js');
  const { hiddenFormDef, HIDDEN_PAL } = await import('../src/art/sprite-boss.js');
  assert.equal(HIDDEN_BOSSES.length, 5);
  for (const id of HIDDEN_BOSSES) {
    assert.ok(HIDDEN_PAL[id], id + ' has a hidden palette'); const def = BOSSES.find(b => b.id === id), hd = hiddenFormDef(def);
    assert.notEqual(hd.id, def.id); assert.equal(hd.hiddenBase, id);
    const a = spr.makeBossSheet(def), b = spr.makeBossSheet(hd);
    assert.equal(b.meta.dirs.length, 8);
    for (const dir of b.meta.dirs) for (const an of ['idle', 'attack', 'death']) assert.ok(nonEmpty(frameData(b, dir, an, 0)) > 20, `${id} ${dir} ${an}`);
    assert.notEqual(hashSheet(a.canvas), hashSheet(b.canvas), id + ' hidden differs');
    assert.equal(hashSheet(b.canvas), hashSheet(spr.makeBossSheet(hiddenFormDef(def)).canvas), id + ' deterministic');
  }
});

test('death frames of every boss and monster sheet stay inside the cell (1px margin)', opts, async () => {
  const { MONSTERS, BOSSES } = await import('../src/data/monsters.js');
  const bad = [];
  const chk = (id, sh) => {
    const m = sh.meta, ctx = sh.canvas.getContext('2d');
    for (const d of m.dirs) for (let f = 0; f < m.anims.death.frames; f++) {
      const r = spr.frameRect(m, d, 'death', f), px = ctx.getImageData(r.sx, r.sy, r.sw, r.sh).data;
      for (let y = 0; y < r.sh; y++) for (let x = 0; x < r.sw; x++) {
        if (px[(y * r.sw + x) * 4 + 3] && (x < 1 || y < 1 || x >= r.sw - 1 || y >= r.sh - 1)) { bad.push(`${id} ${d} f${f}`); y = r.sh; break; }
      }
    }
  };
  for (const b of BOSSES) chk(b.id, spr.makeBossSheet(b));
  for (const mo of MONSTERS) chk(mo.id, spr.makeMonsterSheet(mo));
  assert.deepEqual(bad, []);
});
