// Sin Resonance (cast variety builds stacks, burst at max) and Sin Awakening (permanent endgame upgrade of the chosen sin).
import { dealRaw, applyStatus, hitMonster } from './combat.js';
import { getGameData } from '../systems/data.js';
import { rollDrops } from '../systems/loot.js';
import { BRANCHES, MASTERY_XP, EVOLVE_RANK, EVOLVE_COST_SP, MUTATE_COST_MATS, UPGRADE_MIN_LVL, SIN_UPGRADE_COST, SIN_SKILL_MAX, masteryRank, mutationFor, sinMat } from '../data/skill-mods.js';

export const AWAKEN_REQ = { sinLvl: 10, gold: 2000 };

export function installSinPlus(Game) {
  const P = Game.prototype;
  P.resMax = function () { return this.char?.awakened ? 6 : 5; };
  P.resMul = function () { const s = this.res?.stacks || 0; return 1 + s * (this.char?.awakened ? 0.05 : 0.03); };
  P.onCastResonance = function (sk) {
    const r = this.res || (this.res = { stacks: 0, t: 0, last: null, cd: 0 }); const p = this.player;
    if (sk.id !== r.last) { r.stacks = Math.min(this.resMax(), r.stacks + 1); r.last = sk.id; r.t = 6; this.fx('pickups/collect-burst', p.x, p.y - 6, { light: 0.3 }); }
    else { r.t = Math.max(r.t, 3); }
    if (r.stacks >= this.resMax() && r.cd <= 0) {
      const col = getGameData().SIN_DEFS[this.char.sin]?.color || '#ff5a5a'; r.cd = 8; const n = r.stacks; r.stacks = 0; r.last = null;
      const amt = Math.max(1, Math.round((p.stats.atk + p.stats.matk) * 1.6)); let hits = 0;
      for (const m of [...this.monsters]) if (!m.dead && Math.hypot(m.x - p.x, m.y - p.y) < 80) { dealRaw(this, m, amt, col, { src: p }); m.aggro = true; hits++; }
      this.fx('shadow/dark-explosion', p.x, p.y); this.shake(0.5, 5); this.hitStop(0.08, 0.6);
      this.announce(this.t('res.burst') || 'Sin Resonance!', col, hits + ' ×' + amt);
    }
  };
  P.updateResonance = function (dt) { tickCombat(this, dt); const r = this.res; if (!r) return; r.cd -= dt; if (r.stacks > 0) { r.t -= dt; if (r.t <= 0) { r.stacks = 0; r.last = null; } } };
  P.drawResonance = function (ctx, cx, cy) {
    drawLock(this, ctx, cx, cy);
    const r = this.res; if (!r || !r.stacks || !this.player || this.player.dead) return; const x = Math.round(this.player.x - cx), y = Math.round(this.player.y - cy) - 34; const col = getGameData().SIN_DEFS[this.char.sin]?.color || '#ff5a5a'; const n = this.resMax();
    for (let i = 0; i < n; i++) { const px = x - (n * 4) / 2 + i * 4 + 1; ctx.fillStyle = i < r.stacks ? col : 'rgba(0,0,0,.55)'; ctx.fillRect(px, y, 3, 3); ctx.fillStyle = 'rgba(255,255,255,.35)'; if (i < r.stacks) ctx.fillRect(px, y, 3, 1); }
  };
  installCombatExtras(Game);
  P.canAwaken = function () { const c = this.char; return !c.awakened && c.sinLvl >= AWAKEN_REQ.sinLvl && c.gold >= AWAKEN_REQ.gold; };
  P.awaken = function () {
    const c = this.char; if (!this.canAwaken()) return false; c.gold -= AWAKEN_REQ.gold; c.awakened = true; this.recalc(); const p = this.player;
    this.fx('explosions/big-explosion', p.x, p.y); this.shake(0.8, 8); this.announce(this.t('res.awakened') || 'Sin Awakened', '#ff5aa0'); this.emit('autosave'); return true;
  };
  P.allocParagon = function (k, n = 1) {
    const c = this.char, pg = c.paragon; if (!pg || pg.points <= 0 || !['hp', 'atk', 'matk', 'def', 'mdef', 'crit', 'critDmg', 'cdr'].includes(k)) return false; n = Math.max(1, Math.min(n | 0, pg.points)); pg.alloc[k] = (pg.alloc[k] || 0) + n; pg.points -= n; this.recalc(); return true;
  };
  P.resetParagon = function () {
    const c = this.char, pg = c.paragon; if (!pg) return; const cost = 500 * Math.max(1, pg.lvl); if (c.gold < cost) return false;
    let tot = 0; for (const k in pg.alloc) tot += pg.alloc[k]; c.gold -= cost; pg.points += tot; pg.alloc = {}; this.recalc(); return true;
  };
}

// ======================================================================================================================================
// Combat extras (WP1): lock-on / weak points, sin blessing specials, sin materials, skill evolution, chain finishers, presets, quick swap.
// ======================================================================================================================================
const TXT = (g, en, th) => (g.lang === 'th' ? th : en);
const SPECIAL = g => getGameData().SIN_DEFS[g.char?.sin]?.blessing?.special?.id;
const PRIO = ['nearest', 'threat', 'lowhp'];
const RANKV = { boss: 5, miniboss: 4, champion: 3, elite: 2, normal: 1 };

function candidates(g) {
  const p = g.player, mode = g.settings.targetPriority || 'nearest'; const out = g.monsters.filter(m => !m.dead && !m.ally && !m.invuln && Math.hypot(m.x - p.x, m.y - p.y) < 300);
  const d = m => Math.hypot(m.x - p.x, m.y - p.y);
  if (mode === 'threat') out.sort((a, b) => (RANKV[b.rank] || 1) - (RANKV[a.rank] || 1) || d(a) - d(b)); else if (mode === 'lowhp') out.sort((a, b) => a.hp / (a.maxHp || 1) - b.hp / (b.maxHp || 1)); else out.sort((a, b) => d(a) - d(b));
  return out;
}
export function cycleLock(g) {
  const list = candidates(g); if (!list.length) { g.lockTarget = null; return null; }
  const i = g.lockTarget ? list.indexOf(g.lockTarget) : -1; g.lockTarget = list[(i + 1) % list.length]; g.floatText(g.lockTarget.x, g.lockTarget.y - (g.lockTarget.h || 16) - 14, TXT(g, 'LOCK', 'ล็อก'), '#ff6', 1); return g.lockTarget;
}
export function clearLock(g) { g.lockTarget = null; }
function lockAim(g, m) {
  const t = g.lockTarget; if (!t || t.dead || !g.cam || !g.monsters.includes(t)) return; m.x = t.x - g.cam.x; m.y = t.y - (t.h || 12) * 0.45 - g.cam.y;
}
function drawLock(g, ctx, cx, cy) {
  const t = g.lockTarget; if (!t || t.dead) return; const x = Math.round(t.x - cx), y = Math.round(t.y - (t.h || 12) * 0.5 - cy), r = Math.round((t.r || 8) + 6 + Math.sin(g.time * 6) * 1.5);
  ctx.save(); ctx.strokeStyle = t.weakT > 0 ? '#ff4a4a' : '#ffe45a'; ctx.lineWidth = 1; ctx.globalAlpha = 0.9;
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + g.time * 1.2; ctx.beginPath(); ctx.arc(x, y, r, a, a + 0.9); ctx.stroke(); }
  if (t.weakT > 0) { ctx.fillStyle = '#ff4a4a'; ctx.fillRect(x - 2, y - r - 8, 4, 4); }
  const gw = t.weakG || 0; if (gw > 0 && !(t.weakT > 0)) { ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(x - 10, y + r + 3, 20, 3); ctx.fillStyle = '#ffa040'; ctx.fillRect(x - 10, y + r + 3, Math.min(20, gw / 5), 3); }
  ctx.restore();
}
/** called by combat.hitMonster for every player hit: weak-point gauge on the locked target, envy's covet */
function onPlayerHit(g, m, amt, crit, wasWeak) {
  if (g.lockTarget === m && !(m.weakT > 0)) { m.weakG = (m.weakG || 0) + (crit ? 14 : 8) * (m.boss ? 0.6 : 1); if (m.weakG >= 100) { m.weakG = 0; m.weakT = 4; g.floatText(m.x, m.y - (m.h || 16) - 12, TXT(g, 'WEAK POINT!', 'จุดอ่อน!'), '#ff6a4a', 1.3); g.fx('impacts/hit-flash', m.x, m.y - 6); } }
  if (SPECIAL(g) === 'covet' && g.time - (g._covetT || -9) > 1) { g._covetT = g.time; let best = null; for (const o of g.monsters) if (!o.dead && !o.ally && Math.hypot(o.x - m.x, o.y - m.y) < 100 && (!best || (o.stats?.atk || 0) > (best.stats?.atk || 0))) best = o;
    if (best?.stats) { g.addBuff({ id: 'sin_covet', stat: 'atk', flat: Math.round(best.stats.atk * 0.1), dur: 8, name: { en: 'Covet', th: 'ริษยา' } }); } }
}
const sinFinisher = (g, n) => {
  const p = g.player, sin = g.char.sin, col = g.sinColor?.() || '#ff8'; g.fx('shadow/dark-explosion', p.x, p.y); g.shake(0.3, 4); g.announce(TXT(g, 'Sin Chain Finisher', 'ฟินิชเชอร์คอมโบบาป'), col, 'x' + n);
  const near = R => g.monstersIn(p.x, p.y, R);
  switch (sin) {
    case 'pride': p.shield = (p.shield || 0) + Math.round(p.maxHp * 0.15); p.shieldT = 8; break;
    case 'greed': { const v = 20 + g.char.lvl * 6; g.char.gold += v; g.floatText(p.x, p.y - 30, '+' + v + 'g', '#ffd84a'); break; }
    case 'lust': for (const m of near(110)) applyStatus(g, m, 'fear', 2, 1, p); break;
    case 'envy': p.mp = Math.min(p.maxMp, p.mp + p.maxMp * 0.2); break;
    case 'gluttony': g.healPlayer(Math.round(p.maxHp * 0.12)); break;
    case 'wrath': for (const m of near(90)) dealRaw(g, m, Math.round((p.stats.atk + p.stats.matk) * 1.2), '#f55', { src: p }); break;
    case 'sloth': for (const m of near(120)) applyStatus(g, m, 'slow', 3, 1, p); break;
  }
};
function onKill(g, m, gold0) {
  const c = g.char, p = g.player, sp = SPECIAL(g);
  const dg = c.gold - gold0;
  if (sp === 'plunderer' && dg > 0) { const b = Math.max(1, Math.round(dg * 0.15)); c.gold += b; if (g.rnd() < 0.08) { try { const D = getGameData(); const items = rollDrops({ ...m.def, rank: m.rank, lvl: m.lvl }, { mf: 0, lvl: m.lvl, data: D, partySize: 1, boss: false }, g.rnd, c.pity); items.slice(0, 1).forEach(it => g.dropItem(it, m.x + 8, m.y)); g.floatText(m.x, m.y - 24, TXT(g, 'Plunder!', 'ปล้นสะดม!'), '#e8c030'); } catch (e) { /* loot tables optional */ } } }
  if (m.status?.plundered && dg > 0) { const b = Math.max(1, Math.round(dg * 0.4)); c.gold += b; }
  if (sp === 'feast') g.healPlayer(Math.max(1, Math.round(p.maxHp * 0.01)));
  if (m.status?.vengeance) { const amt = Math.max(1, Math.round((m.maxHp || 100) * 0.25)); for (const o of g.monstersIn(m.x, m.y, 60)) if (o !== m) dealRaw(g, o, amt, '#ff3a3a', { src: p }); g.fx('explosions/small-explosion', m.x, m.y); }
  // sin materials
  const n = { boss: 4 + Math.floor(g.rnd() * 3), miniboss: 2, champion: g.rnd() < 0.4 ? 1 : 0, elite: g.rnd() < 0.15 ? 1 : 0, normal: 0 }[m.rank] || 0;
  if (n > 0) grantSinMat(g, Math.round(n * (g.mapDef?.kind === 'dungeon' ? 1.5 : 1)), m);
}
export function grantSinMat(g, n, at) {
  const c = g.char; if (!c.sin || n <= 0) return; c.materials = c.materials || {}; const id = sinMat(c.sin); c.materials[id] = (c.materials[id] || 0) + n;
  const p = at || g.player; g.floatText(p.x, p.y - 30, `+${n} ${TXT(g, 'Sin Essence', 'แก่นบาป')}`, g.sinColor?.() || '#fff', 1);
}
export const sinMatCount = g => (g.char?.materials?.[sinMat(g.char.sin)]) || 0;

function tickCombat(g, dt) {
  const p = g.player; if (!p || !g.char) return;
  if (p.reflectT > 0) { p.reflectT -= dt; if (p.reflectT <= 0) p.reflect = 0; }
  if (g.chain && g.time - g.chain.t > 3.2) { g.chain.n = 0; g.chain.last = null; }
  for (const m of g.monsters) { if (m.markT > 0) m.markT -= dt; if (m.sunderT > 0) m.sunderT -= dt; if (m.weakT > 0) { m.weakT -= dt; if (m.weakT <= 0) m.weakG = 0; } }
  for (const a of g.minions) if (a.martyr && a.dead && !a.martyrDone) { a.martyrDone = true; const mt = a.martyr; for (const q of g.monstersIn(a.x, a.y, mt.radius)) hitMonster(g, q, mt.sk, mt.mul, { noMech: true, kb: 30 }); g.fx('explosions/small-explosion', a.x, a.y); }
  // lock-on: drop dead / far targets and smart-switch
  const lt = g.lockTarget; if (lt && (lt.dead || !g.monsters.includes(lt) || Math.hypot(lt.x - p.x, lt.y - p.y) > 340)) { g.lockTarget = null; if (g.settings.autoTarget && !p.dead) { const c = candidates(g)[0]; if (c) g.lockTarget = c; } }
  // activity preset suggestion on map change
  const mid = g.mapDef?.id; if (mid && g._presetMap !== mid) { g._presetMap = mid; const k = g.suggestPreset?.(); const pr = g.char.flags?.presets; if (k && pr?.[k] && g.char.flags.presetActive !== k && !g.safe) g.ui?.toast?.(TXT(g, `Press V to switch to the ${k} preset`, `กด V เพื่อสลับพรีเซ็ต ${k}`)); }
}

function installCombatExtras(Game) {
  const P = Game.prototype;
  P.onPlayerHit = function (m, amt, crit, weak) { onPlayerHit(this, m, amt, crit, weak); };
  P.onChainFinisher = function (n) { sinFinisher(this, n); };
  P.sinDmgMul = function () { const sp = SPECIAL(this), p = this.player; if (sp === 'unbowed') return p.hp > p.maxHp * 0.75 ? 1.1 : 1; if (sp === 'fury') return 1 + 0.25 * (1 - Math.max(0, p.hp) / (p.maxHp || 1)); return 1; };
  P.sinNoKnock = function () { return SPECIAL(this) === 'unbowed'; };
  P.sinCcMul = function () { return SPECIAL(this) === 'enthrall' ? 1.15 : 1; };
  P.sinSlow = function () { return SPECIAL(this) === 'languor' ? 0.22 : 0; };
  P.sinMpMul = function () { return SPECIAL(this) === 'languor' ? 0.92 : 1; };
  const kill0 = P.kill; P.kill = function (m, src) { const was = m.dead, g0 = this.char.gold; kill0.call(this, m, src); if (!was && m.dead && !m.ally) onKill(this, m, g0); };
  const buff0 = P.addBuff; P.addBuff = function (b) { if (SPECIAL(this) === 'feast' && /^food_/.test(b.id || '')) b = { ...b, dur: (b.dur || 60) * 1.5 }; return buff0.call(this, b); };
  const up0 = P.updatePlayer; P.updatePlayer = function (dt) {
    const inp = this.input; if (inp && !inp.aimHook) inp.aimHook = m => lockAim(this, m);
    // keyboard-only play: the attack key auto-locks the nearest enemy so basic attacks / hotbar skills aim without a mouse
    if (inp && inp.enabled && !this.uiBlocking && !this.player.dead && (inp.isDown('attack') || (inp.hotbarPressed() >= 0 && performance.now() - (inp.lastMouseT || 0) > 4000)) && !(this.lockTarget && !this.lockTarget.dead && this.monsters.includes(this.lockTarget)) && !(inp.mouse.left || inp.mouse.right)) cycleLock(this);
    if (inp && !this.player.dead && !this.uiBlocking && this.state !== 'menu') {
      if (inp.wasPressed('lock')) { if (inp.down.has('ShiftLeft') || inp.down.has('ShiftRight')) clearLock(this); else cycleLock(this); }
      if (inp.wasPressed('lockPrio')) { const i = PRIO.indexOf(this.settings.targetPriority || 'nearest'); this.settings.targetPriority = PRIO[(i + 1) % PRIO.length]; this.floatText(this.player.x, this.player.y - 36, TXT(this, 'Target: ', 'เป้าหมาย: ') + this.settings.targetPriority, '#ff6'); }
      if (inp.wasPressed('loadout')) this.switchLoadout((this.char.activeLoadout + 1) % 3, true);
      if (inp.wasPressed('preset')) this.cyclePreset();
    }
    return up0.call(this, dt);
  };
  // ---- loadouts (shared by the skills window and the quick-swap key) ----
  P.switchLoadout = function (i, announce) {
    const c = this.char; if (i === c.activeLoadout) return true; if (this.inCombat?.()) { this.ui?.toast?.(this.t('ui.noLoadoutCombat'), 'bad'); return false; }
    c.loadouts[c.activeLoadout] = c.hotbar.map(x => x && { ...x }); c.activeLoadout = i; const l = c.loadouts[i]; if (l && l.length) c.hotbar = l.map(x => x && { ...x });
    while (c.hotbar.length < 10) c.hotbar.push(null); if (announce) this.floatText(this.player.x, this.player.y - 36, TXT(this, 'Loadout ', 'ชุดสกิล ') + (i + 1), '#9ef'); this.emit?.('loadout', { i }); return true;
  };
  // ---- activity presets (farming / boss / pvp): hotbar bundles, with map-kind suggestion ----
  const KINDS = ['farming', 'boss', 'pvp'];
  P.suggestPreset = function () { const k = this.mapDef?.kind; if (k === 'arena') return 'pvp'; if (k === 'dungeon' || this.mapDef?.boss) return 'boss'; if (k === 'field') return 'farming'; return null; };
  P.savePreset = function (k) { if (!KINDS.includes(k)) return false; const f = this.char.flags; (f.presets || (f.presets = {}))[k] = { hotbar: this.char.hotbar.map(x => x && { ...x }), loadout: this.char.activeLoadout }; f.presetActive = k; return true; };
  P.applyPreset = function (k) {
    const pr = this.char.flags.presets?.[k]; if (!pr) return false; if (this.inCombat?.()) { this.ui?.toast?.(this.t('ui.noLoadoutCombat'), 'bad'); return false; }
    this.char.hotbar = pr.hotbar.map(x => x && { ...x }); while (this.char.hotbar.length < 10) this.char.hotbar.push(null); this.char.flags.presetActive = k; this.floatText(this.player.x, this.player.y - 36, TXT(this, 'Preset: ', 'พรีเซ็ต: ') + k, '#9ef'); return true;
  };
  P.cyclePreset = function () { const pr = this.char.flags.presets || {}; const have = KINDS.filter(k => pr[k]); if (!have.length) { this.floatText(this.player.x, this.player.y - 36, TXT(this, 'No presets saved', 'ยังไม่มีพรีเซ็ต'), '#aaa'); return false; } const sug = this.suggestPreset(); const cur = this.char.flags.presetActive; const next = sug && have.includes(sug) && cur !== sug ? sug : have[(have.indexOf(cur) + 1) % have.length]; return this.applyPreset(next); };
  // ---- skill progression: upgrade (gold curve), evolve (branch + mutation), reroll, sin skill upgrade (materials) ----
  P.skillUpgradeCost = function (id) { const lv = this.char.skills[id] || 0; return Math.ceil(25 * lv ** 1.8); };
  P.upgradeSkill = function (id) { const c = this.char, lv = c.skills[id] || 0; const cost = this.skillUpgradeCost(id); if (!lv || lv >= 10 || c.skillPoints < 1) return false; if (c.gold < cost) return false; c.gold -= cost; c.skillPoints--; c.skills[id] = lv + 1; this.recalc(); return true; };
  P.skillMod = function (id) { return this.char.flags?.skillMods?.[id] || null; };
  P.canEvolve = function (id) { const c = this.char, st = this.skillMod(id), sk = this.getSkill(id); return !!sk && sk.type !== 'passive' && sk.kind !== 'passive' && (c.skills[id] || 0) >= UPGRADE_MIN_LVL && !st?.br && masteryRank(st?.xp || 0) >= EVOLVE_RANK && c.skillPoints >= EVOLVE_COST_SP; };
  P.evolveSkill = function (id, br) { if (!BRANCHES[br] || !this.canEvolve(id)) return false; const c = this.char; const st = this.skillMod(id); c.skillPoints -= EVOLVE_COST_SP; st.br = br; st.rr = 0; st.mut = mutationFor(c.name, id, 0).id; this.announce(TXT(this, 'Skill evolved', 'สกิลวิวัฒนาการ'), '#ffe8a0', (BRANCHES[br].name[this.lang] || BRANCHES[br].name.en)); return true; };
  P.rerollMutation = function (id) { const st = this.skillMod(id), c = this.char; if (!st?.br) return false; const mat = sinMat(c.sin); if ((c.materials?.[mat] || 0) < MUTATE_COST_MATS) return false; c.materials[mat] -= MUTATE_COST_MATS; st.rr = (st.rr || 0) + 1; st.mut = mutationFor(c.name, id, st.rr).id; return true; };
  P.sinUpgradeCost = function (id) { return SIN_UPGRADE_COST(this.char.sinSkills[id] || 1); };
  P.upgradeSinSkill = function (id) { const c = this.char, lv = c.sinSkills[id] || 0; if (!lv || lv >= SIN_SKILL_MAX) return false; const cost = this.sinUpgradeCost(id), mat = sinMat(c.sin); if ((c.materials?.[mat] || 0) < cost) return false; c.materials[mat] -= cost; c.sinSkills[id] = lv + 1; this.recalc(); return true; };
  P.skillUnlockText = function (sk) { return sk.unlock?.boss ? TXT(this, 'Defeat ', 'พิชิต ') + (getGameData().MONSTER_BY_ID?.[sk.unlock.boss]?.name?.[this.lang] || sk.unlock.boss) : ''; };
  P.skillUnlockedFor = function (sk) { return !sk.unlock || (this.char.flags?.['boss_' + sk.unlock.boss] || 0) > 0; };
}
