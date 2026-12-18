// Combat resolution: skill execution by kind, projectiles, zones, status effects, damage application.
// All functions take the Game `g` (see game.js). Damage math is delegated to systems/stats.damage (pure).
import * as MS from '../systems/mastery.js';
import { damage as calcDamage, effectiveCooldown } from '../systems/stats.js';
import { tryMove, blocked, TS } from './worldgen.js';
import { castVfx, groundVfx } from '../vfx/skillvfx.js';
import { modsOf, masteryRank, COMBO, statusForElement } from '../data/skill-mods.js';

export const EL_COLOR = { physical: '#e8e0d0', fire: '#ff7a2a', ice: '#7fd8ff', lightning: '#ffe85a', poison: '#7fe05a', holy: '#fff3a8', dark: '#a05cff', arcane: '#d77bff', earth: '#c8a060', wind: '#bff5e0' };
export const EL_HIT_FX = { fire: 'fire/fire-ring', ice: 'ice/ice-shatter', lightning: 'lightning/zap-hit', poison: 'nature/acid-splash', holy: 'holy/heal', dark: 'shadow/dark-explosion', arcane: 'arcane/mana-burst', earth: 'impacts/ground-slam', wind: 'impacts/hit-flash', physical: 'impacts/hit-spark' };
export const WEAPON_RANGED = new Set(['bow', 'crossbow', 'staff', 'wand', 'tome']);
const DEG = Math.PI / 180;
const STATUS_DEF = {
  burn: { dps: 0.06, color: '#ff7a2a', cc: false }, poison: { dps: 0.04, color: '#7fe05a', cc: false }, bleed: { dps: 0.05, color: '#d22', cc: false },
  slow: { cc: false, color: '#8ad' }, freeze: { cc: true, color: '#9ef' }, stun: { cc: true, color: '#fe5' }, root: { cc: true, move: true, color: '#8a5' },
  fear: { cc: true, color: '#c8f' }, silence: { cc: false, color: '#aaa' }, blind: { cc: false, color: '#444' },
  // sin statuses (GDD 9): applied by sin skills. humbled: +15% damage taken; plundered: +40% gold on kill; enthralled: deals 40% less; envied: heals you 3% of hits;
  // devoured: eats 3% max HP/s and feeds you; vengeance: explodes on death; torpor: -35% speed and deals 20% less
  humbled: { cc: false, color: '#ffd24a', sin: 'pride' }, plundered: { cc: false, color: '#e8c030', sin: 'greed' }, enthralled: { cc: false, color: '#ff5fa8', sin: 'lust' },
  envied: { cc: false, color: '#4fd08a', sin: 'envy' }, devoured: { dps: 0.03, color: '#c27a3a', cc: false, sin: 'gluttony' }, vengeance: { cc: false, color: '#ff3a3a', sin: 'wrath' }, torpor: { cc: false, color: '#8aa0c0', sin: 'sloth' },
};
export const SIN_STATUS = Object.fromEntries(Object.entries(STATUS_DEF).filter(([, v]) => v.sin).map(([k, v]) => [v.sin, k]));
export const STATUS_COLORS = Object.fromEntries(Object.entries(STATUS_DEF).map(([k, v]) => [k, v.color]));

export function skillAngleArc(p) { const a = p.arc ?? 90; return (a > 6.3 ? a * DEG : a); }

/** apply a status to an entity (with diminishing returns for crowd control) */
export function applyStatus(g, e, id, dur, power = 1, src) {
  const d = STATUS_DEF[id]; if (!d || e.dead) return false;
  if (e.immune || (e.boss && d.cc)) { dur *= 0.25; if (e.boss && d.cc && dur < 0.3) return false; }
  const res = e.stats?.res || e.def?.resist?.[id] || 0; dur *= (1 - Math.min(0.75, res));
  if (e !== g.player && src === g.player && d.cc) dur *= g.sinCcMul?.() || 1; // Lust: enthrall
  if (d.cc) { e.ccDR = e.ccDR || 0; dur *= Math.max(0.2, 1 - e.ccDR * 0.35); e.ccDR++; e.ccDRt = 6; }
  e.status = e.status || {}; const s = e.status[id];
  if (s) { s.t = Math.max(s.t, dur); s.power = Math.max(s.power, power); } else e.status[id] = { t: dur, power, src, tick: 0 };
  if (e === g.player) g.hudFlash?.(id);
  return true;
}
const ST_VFX = { burn: ['fire', 'ember', -34], poison: ['poison', 'bubble', -18], bleed: ['blood', 'px', 30], freeze: ['ice', 'shard', -6], slow: ['ice', 'px', -10], stun: ['gold', 'star', -14], root: ['nature', 'leaf', -6], fear: ['dark', 'wisp', -22], silence: ['arcane', 'plus', -16], blind: ['dark', 'smoke', -12] };
function statusVfx(g, e, id, dt, s) {
  const v = ST_VFX[id]; if (!v || !g.fxm || g.settings?.particles <= 0) return;
  s.vt = (s.vt || 0) - dt; if (s.vt > 0) return; s.vt = id === 'freeze' ? 0.18 : 0.08;
  const h = e.boss ? 26 : 12, w = e.boss ? 14 : 6;
  if (id === 'stun') { const a = g.time * 6; g.fxm.burst({ x: e.x + Math.cos(a) * 7, y: e.y - h - 4 + Math.sin(a) * 2, n: 1, speed: 2, el: v[0], shape: v[1], life: .3 }); return; }
  g.fxm.burst({ x: e.x, y: e.y - h * 0.5, n: 2, speed: 10, up: Math.abs(v[2]) + 10, rx: w * 3, ry: h, el: v[0], shape: v[1], life: .7, size: 3, glow: .8 });
}
/** %-max-HP DoT limits: bosses take at most 0.25% maxHP per tick and 3% per 5 s window; elites/champions 1% per tick; normal monsters and the player are uncapped. */
export const DOT_CAP = { boss: { tick: 0.0025, win: 0.03, winT: 5 }, elite: { tick: 0.01 } };
function dotCap(g, e, amt) {
  if (e === g.player || !e.maxHp) return amt;
  const c = e.boss ? DOT_CAP.boss : (e.rank && e.rank !== 'normal') ? DOT_CAP.elite : null; if (!c) return amt;
  amt = Math.min(amt, Math.max(1, Math.round(e.maxHp * c.tick)));
  if (c.win) { const w = e._dotWin && g.time - e._dotWin.t0 < c.winT ? e._dotWin : (e._dotWin = { t0: g.time || 0, sum: 0 }); const room = Math.max(0, Math.round(e.maxHp * c.win) - w.sum); amt = Math.min(amt, Math.max(1, room)); if (room <= 0) amt = 1; w.sum += amt; }
  return amt;
}
export function tickStatus(g, e, dt) {
  if (!e.status) return;
  if (e.ccDRt > 0) { e.ccDRt -= dt; if (e.ccDRt <= 0) e.ccDR = 0; }
  for (const id in e.status) {
    const s = e.status[id], d = STATUS_DEF[id]; s.t -= dt;
    statusVfx(g, e, id, dt, s);
    if (d.dps) { s.tick += dt; if (s.tick >= 0.5) { s.tick = 0; const base = (e.maxHp || e.stats?.hp || 100) * d.dps * s.power * 0.5 + 1 + (s.src?.stats?.atk || 5) * 0.3;
      dealRaw(g, e, dotCap(g, e, Math.max(1, Math.round(base))), d.color, { dot: true, src: s.src }); } }
    if (id === 'silence' && e !== g.player && e.state === 'windup' && e.curAi && (e.curAi.zone || e.curAi.proj || e.curAi.beam || e.curAi.self)) interrupt(g, e, { silence: true });
    if (id === 'devoured' && d.dps && s.tick === 0 && s.src === g.player) g.healPlayer?.(Math.max(1, Math.round((e.maxHp || 100) * 0.01)));
    if (s.t <= 0) delete e.status[id];
  }
}
/** cancel a monster's wind-up (interrupt / silence). Bosses resist unless o.force. */
export function interrupt(g, m, o = {}) {
  if (!m || m.dead || m.state !== 'windup' || (m.boss && !o.force)) return false;
  m.tele = null; m.curAi = null; m.curAtk = null; m.state = 'recover'; m.st = o.silence ? 1.0 : 0.8; m.atkCd = Math.max(m.atkCd || 0, 1.2); m.anim = 'hit'; m.animT = 0;
  g.floatText(m.x, m.y - (m.h || 16) - 8, g.lang === 'th' ? (o.silence ? 'ปิดเวท' : 'ขัดจังหวะ') : (o.silence ? 'SILENCED' : 'INTERRUPT'), '#9ff', 1.1); g.stats.interrupts = (g.stats.interrupts || 0) + 1; return true;
}
export const hasCC = e => !!(e.status && (e.status.freeze || e.status.stun || e.status.fear || e.status.root && false));
export const isStunned = e => !!(e.status && (e.status.freeze || e.status.stun));
export const moveMul = e => (e.status?.slow ? 1 - 0.45 * Math.min(1, e.status.slow.power || 1) : 1) * (e.status?.torpor ? 0.65 : 1) * (e.status?.root ? 0 : 1) * (e.status?.freeze || e.status?.stun ? 0 : 1);

/** raw damage (dots, hazards) with no formula */
export function dealRaw(g, e, amount, color, o = {}) {
  if (e.dead || e.invuln) return 0; e.hp -= amount; g.floatText(e.x, e.y - (e.h || 16), String(amount), color || '#fff', o.dot ? 0.7 : 1);
  if (e.hp <= 0) { if (e === g.player) { if (!e.dead) g.playerDie(); } else g.kill(e, o.src); } return amount; // a DoT (burn/poison/bleed) that kills the player must go through playerDie, not the monster kill path (crashed on m.def.look)
}

// --- elemental reactions (GDD 9): an element hitting a target that carries a matching status triggers a bonus effect -------------------
// [incoming element, required status, id, damage multiplier, statuses consumed]
export const REACTIONS = [
  ['fire', 'freeze', 'melt', 1.5, ['freeze']], ['fire', 'slow', 'melt', 1.25, ['slow']], ['ice', 'burn', 'quench', 1.3, ['burn']], ['lightning', 'freeze', 'superconduct', 1.25, ['freeze']],
  ['lightning', 'poison', 'toxicshock', 1.1, ['poison']], ['fire', 'poison', 'blightblast', 1.2, ['poison']], ['wind', 'burn', 'spread', 1.15, []], ['earth', 'freeze', 'shatter', 1.6, ['freeze']],
  ['dark', 'poison', 'plague', 1.15, []], ['holy', 'fear', 'purge', 1.3, ['fear']], ['arcane', 'silence', 'overload', 1.35, ['silence']],
];
export const REACTION_NAME = { melt: ['Melt', 'หลอมละลาย'], quench: ['Quench', 'ดับเพลิง'], superconduct: ['Superconduct', 'ตัวนำยิ่งยวด'], toxicshock: ['Toxic Shock', 'ช็อกพิษ'], blightblast: ['Blight Blast', 'ระเบิดพิษ'], spread: ['Wildfire', 'ไฟลามทุ่ง'], shatter: ['Shatter', 'แตกสลาย'], plague: ['Plague', 'โรคระบาด'], purge: ['Purge', 'ชำระล้าง'], overload: ['Overload', 'โอเวอร์โหลด'] };
function reactionOf(m, el) { if (!m.status) return null; for (const r of REACTIONS) if (r[0] === el && m.status[r[1]]) return r; return null; }
function spreadStatus(g, m, id, n) { let k = 0; for (const o of g.monstersIn(m.x, m.y, 56)) if (o !== m && !o.ally && k < n) { applyStatus(g, o, id, 3, 1, g.player); k++; } }
function runReaction(g, m, r, amt, atk) {
  const id = r[2]; for (const c of r[4]) delete m.status[c]; m.rxT = g.time + 0.3; g.stats.reactions = (g.stats.reactions || 0) + 1;
  const nm = REACTION_NAME[id]; g.floatText(m.x, m.y - (m.h || 16) - 12, g.lang === 'th' ? nm[1] : nm[0], EL_COLOR[r[0]] || '#fff', 1.2);
  g.fx(EL_HIT_FX[r[0]] || 'impacts/hit-flash', m.x, m.y - 6);
  const side = (fn) => g.later(0.05, fn);
  if (id === 'quench') applyStatus(g, m, 'slow', 3, 1, atk);
  else if (id === 'superconduct') side(() => { let k = 0; for (const o of g.monstersIn(m.x, m.y, 70)) if (o !== m && k++ < 3) hitMonster(g, o, { kind: 'nova', params: { dmg: 0.5, element: 'lightning' } }, 0.5, { noReact: true, noMech: true, kb: 0 }); });
  else if (id === 'toxicshock') applyStatus(g, m, 'stun', 1.0, 1, atk);
  else if (id === 'blightblast') side(() => { for (const o of g.monstersIn(m.x, m.y, 48)) if (o !== m) hitMonster(g, o, { kind: 'nova', params: { dmg: 0.6, element: 'fire' } }, 0.6, { noReact: true, noMech: true, kb: 10 }); });
  else if (id === 'spread') spreadStatus(g, m, 'burn', 3); else if (id === 'plague') spreadStatus(g, m, 'poison', 3);
  else if (id === 'shatter') side(() => { for (const o of g.monstersIn(m.x, m.y, 40)) if (o !== m) hitMonster(g, o, { kind: 'nova', params: { dmg: 0.4, element: 'physical' } }, 0.4, { noReact: true, noMech: true, kb: 14 }); });
}

/** extra damage multiplier from the skill mechanic against this target */
function mechDmgMul(m, skill) {
  const k = skill.mech; if (!k) return 1; let x = 1;
  if (k.id === 'execute' && m.hp < (m.maxHp || 1) * k.thr) x *= 1 + k.bonus;
  if (k.id === 'bleed_finisher' && m.status?.bleed) x *= 1 + k.bonus;
  if (m.markT > 0) x *= 1 + (m.markAmp || 0.2); if (m.sunderT > 0) x *= 1 + (m.sunderAmp || 0.15);
  return x;
}
/** per-hit mechanic effects */
function onMechHit(g, m, skill, amt, mult, atk, o) {
  const k = skill.mech; if (!k) return; const p = g.player;
  switch (k.id) {
    case 'bleed_finisher': applyStatus(g, m, 'bleed', 4, 1, atk); break;
    case 'lifetap': g.healPlayer(Math.max(1, Math.round(amt * k.leech))); break;
    case 'mana_siphon': p.mp = Math.min(p.maxMp, p.mp + Math.max(1, Math.round(amt * k.mp))); break;
    case 'sunder': m.sunderT = k.dur; m.sunderAmp = k.amp; break;
    case 'mark': m.markT = k.dur; m.markAmp = k.amp; break;
    case 'seal': applyStatus(g, m, 'root', k.root, 1, atk); break;
    case 'curse': applyStatus(g, m, 'silence', k.sil, 1, atk); break;
    case 'plague': applyStatus(g, m, 'poison', k.dur, 1, atk); break;
    case 'chill': applyStatus(g, m, 'slow', k.slow, 1, atk); break;
    case 'explode': if (!skill._boom || g.time - skill._boom > 0.05) { skill._boom = g.time; g.fx('explosions/small-explosion', m.x, m.y - 6); for (const q of g.monstersIn(m.x, m.y, k.radius)) if (q !== m) hitMonster(g, q, skill, mult * k.mul, { noMech: true, kb: 14 }); } break;
    case 'split': if (!skill._split) { skill._split = true; const a0 = Math.atan2(m.y - p.y, m.x - p.x); for (let i = 0; i < k.n; i++) { const a = a0 + (i - (k.n - 1) / 2) * 0.7; g.spawnProjectile({ x: m.x, y: m.y - 6, a, speed: 220, dmg: mult * k.mul, sk: { ...skill, mech: null }, el: skill.params.element, life: 0.5, pierce: 0 }); } } break;
    case 'ricochet': case 'chain': { if (g.time - (skill._lc || -9) < 0.35) break; skill._lc = g.time; let from = m; const hitSet = new Set([m]);
      for (let j = 0; j < k.jumps; j++) { let best = null, bd = k.range; for (const q of g.monsters) { if (q.dead || q.ally || q.invuln || hitSet.has(q)) continue; const d = Math.hypot(q.x - from.x, q.y - from.y); if (d < bd) { bd = d; best = q; } } if (!best) break; hitSet.add(best);
        if (!(g._bespokeT > g.time)) g.fx(k.id === 'chain' ? 'lightning/spark-arc' : 'impacts/hit-spark', best.x, best.y - 6); const nxt = best, f = from; g.later(0.08 * (j + 1), () => { if (!nxt.dead) hitMonster(g, nxt, skill, mult * k.mul, { noMech: true, kb: 0 }); }); from = best; if (f === nxt) break; } break; }
  }
}

/** player/minion hits monster */
export function hitMonster(g, m, skill, mult = 1, o = {}) {
  if (m.dead || m.invuln || m.spawnT > 0 && false) return 0;
  const p = g.player; const atk = o.attacker || p; const mine = atk === p; const mods = skill._mods;
  const sk = { kind: skill.kind, params: { ...skill.params, dmg: (skill.params?.dmg ?? 1) * mult, element: skill.params?.element || atk.element || 'physical', magic: skill.params?.magic ?? atk.magic } };
  // weak point window (lock-on): foes with an exposed weak point take extra damage and always crit
  const weak = mine && m.weakT > 0; const luck = mine && mods?.crit && g.rnd() < mods.crit;
  const r = calcDamage({ lvl: atk.lvl, stats: atk.stats, element: sk.params.element }, { lvl: m.lvl, stats: m.stats, resist: m.def.resist || {}, element: m.def.element }, sk, { rng: g.rnd, mode: 'pve', forceCrit: o.forceCrit || weak || luck });
  const el0 = r.element || 'physical';
  const rx = !o.noReact && mine && (m.rxT || 0) <= g.time ? reactionOf(m, el0) : null;
  let f = (m.status?.freeze ? 1.2 : 1) * (g.player.counterBuff > 0 && !o.noCounter ? 1.8 : 1) * (rx ? rx[3] : 1) * (m.status?.humbled ? 1.15 : 1);
  if (mine) { f *= mechDmgMul(m, skill) * (g.sinDmgMul?.(m) || 1) * (weak ? 1.35 : 1); const mf = g.char?.flags; if (mf) { const ms = mf.mastery || (mf.mastery = MS.blank()); f *= MS.damageMul(ms, g.weaponType, el0); for (const u of MS.addHit(ms, g.weaponType, el0)) g.floatText?.(p.x, p.y - 46, (g.lang === 'th' ? 'ชำนาญ ' : 'Mastery ') + u.key + ' ' + u.rank, '#ffe8a0', 1.2); } }
  let amt = Math.max(1, Math.round(r.amount * f));
  if (m.shield > 0) { m.shield -= amt; if (m.shield < 0) { amt = -m.shield; m.shield = 0; } else amt = 0; }
  m.hp -= amt; m.hitT = 0.12; m.aggro = true; m.lastHitBy = atk; g.totalDamage += amt;
  const el = el0; g.emit?.('hit', { crit: !!r.crit, el, boss: !!m.boss });
  g.floatText(m.x + (g.rnd() - 0.5) * 8, m.y - m.h, String(amt), r.crit ? '#ffe45a' : (el === 'physical' ? '#fff' : EL_COLOR[el]), r.crit ? 1.5 : 1);
  g.addThreat?.(m, amt);
  g.codexSeen?.(m);
  if (mine) {
    g.sinGauge = Math.min(100, g.sinGauge + (r.crit ? 3 : 1.5));
    const ls = (p.stats.lifesteal || 0) + (mods?.leech || 0); if (ls > 0) g.healPlayer(Math.max(1, Math.round(amt * ls)));
    const ml = (p.stats.mleech || 0); if (ml > 0) p.mp = Math.min(p.maxMp, p.mp + Math.max(1, Math.round(amt * ml)));
    if (o.mpLeech) p.mp = Math.min(p.maxMp, p.mp + 2);
    if (m.status?.envied) g.healPlayer(Math.max(1, Math.round(p.maxHp * 0.03)));
    g.log?.push?.({ t: g.time, k: 'hit', amt, crit: r.crit, el, m: m.id });
    g.onPlayerHit?.(m, amt, r.crit, weak);
    if (g.sinSlow?.() && !m.boss) applyStatus(g, m, 'slow', 1.6, g.sinSlow(), atk);
  }
  g.fxHit(m.x, m.y - m.h * 0.5, el, r.crit, mine ? Math.atan2(m.y - p.y, m.x - p.x) : 0);
  if (r.crit) g.hitStop(0.07, 1); else if (amt > 0) g.hitStop(0.025, 0.4);
  if (rx) runReaction(g, m, rx, amt, atk);
  if (mine) { g.streak = (g.streakT > 0 ? g.streak : 0) + 1; g.streakT = 3; g.streakBest = Math.max(g.streakBest || 0, g.streak); }
  // interrupt: crits and stunning thrusts break a normal monster's wind-up
  if (mine && m.state === 'windup' && (r.crit || skill.mech?.id === 'impale' || o.interrupt)) interrupt(g, m);
  // knockback
  if (!m.boss && o.kb !== 0) { const a = Math.atan2(m.y - atk.y, m.x - atk.x), k = (o.kb ?? 22) * (m.def.rank === 'normal' ? 1 : 0.4); tryMove(g.map, m, Math.cos(a) * k * 0.2, Math.sin(a) * k * 0.2, m.r); m.kbx = Math.cos(a) * k * 4; m.kby = Math.sin(a) * k * 4; }
  const st = skill.params?.status; if (st && g.rnd() < (st.chance ?? 0.3)) applyStatus(g, m, st.id, st.dur ?? 3, 1, atk);
  if (mine && skill.sin && g.rnd() < 0.3) applyStatus(g, m, SIN_STATUS[skill.sin], 4, 1, atk);
  if (mine && !o.noMech) onMechHit(g, m, skill, amt, mult, atk, o);
  if (m.hp <= 0) g.kill(m, atk);
  return amt;
}

/** monster/boss/hazard hits player */
export function hitPlayer(g, src, dmgMul, o = {}) {
  const p = g.player; if (p.dead) return 0;
  if (p.iframes > 0 || p.invuln) { if (p.dodgeT > 0 && !o.noPerfect && !p.perfectUsed) { /* perfect dodge: window check */ if (p.dodgeAge < 0.12 || true) { g.perfectDodge(src); } } return 0; }
  if (src?.status?.blind && !o.noBlind && g.rnd() < 0.5) { g.floatText(p.x, p.y - 22, g.lang === 'th' ? 'พลาด (ตาบอด)' : 'MISS (blinded)', '#9cf'); return 0; }
  if (src?.status) dmgMul *= (src.status.torpor ? 0.8 : 1) * (src.status.enthralled ? 0.6 : 1);
  const atkStats = { lvl: src.lvl, stats: src.stats, element: o.element || src.mutation?.element || src.def?.element };
  const sk = { kind: o.kind || 'melee', params: { dmg: dmgMul, element: o.element || 'physical', magic: !!o.magic } };
  const r = calcDamage(atkStats, { lvl: p.lvl, stats: p.stats, resist: p.resist || {} }, sk, { rng: g.rnd, mode: 'pve' });
  let amt = Math.max(1, Math.round(r.amount));
  if (g.rnd() < (p.stats.eva || 0)) { g.floatText(p.x, p.y - 22, g.t('hud.dodged') || 'MISS', '#9cf'); return 0; }
  if (g.rnd() < (p.stats.block || 0)) { amt = Math.round(amt * 0.4); g.floatText(p.x, p.y - 28, g.t('hud.block') || 'BLOCK', '#cde'); g.fx('impacts/shield-block', p.x, p.y - 8); }
  if (p.reflectT > 0 && src && !src.dead && src.hp != null && amt > 0) { const rf = Math.max(1, Math.round(amt * p.reflect)); g.fx('impacts/parry', src.x, src.y - 6); dealRaw(g, src, rf, '#cde', { src: p }); }
  if (p.shield > 0) { const s = Math.min(p.shield, amt); p.shield -= s; amt -= s; }
  if (amt > 0) { g.emit?.('hurt', amt); p.hp -= amt; p.hitT = 0.18; g.floatText(p.x, p.y - 20, String(amt), '#ff5a5a', 1.2); g.shake(0.18 * g.settings.shake, 3); g.hitStop(0.05, 0.5); g.fx('impacts/blunt-hit', p.x, p.y - 8); g.flashHurt = 0.25;
    g.log?.push?.({ t: g.time, k: 'hurt', amt }); p.hurtRecent = 1.2; p.combo = 0; p.castT = Math.min(p.castT, 0); }
  { const ms = src.mutation?.status; if (ms && g.rnd() < (ms.chance ?? 0.3)) applyStatus(g, p, ms.id, ms.dur ?? 3, 1, src); }
  if (o.status) applyStatus(g, p, o.status.id, o.status.dur ?? 2, 1, src);
  if (p.hp <= 0) g.playerDie();
  return amt;
}

// --- skill execution ---------------------------------------------------------------------------------------------
/** skill with its evolution branch, mutation and mastery folded in: params scaled, cost/cooldown modifiers attached */
export function effSkill(g, sk) {
  const st = g.char?.flags?.skillMods?.[sk.id]; const mods = modsOf(st); const P = { ...sk.params };
  if (mods.area !== 1) for (const k of ['range', 'radius', 'len', 'width', 'dist']) if (P[k] != null) P[k] = Math.round(P[k] * mods.area * 100) / 100;
  if (mods.extra) { if (P.count) P.count += mods.extra; else if (P.hits) P.hits += mods.extra; else if (P.minion) P.count = (P.count || 1) + mods.extra; }
  if (mods.status && !P.status && sk.kind !== 'passive') P.status = { id: statusForElement(P.element), chance: 0.35, dur: 3 };
  return { ...sk, params: P, _mods: mods };
}
export const skillMp = (g, sk) => { const st = g.char?.flags?.skillMods?.[sk.id]; return Math.max(0, Math.round((sk.mp || 0) * (st ? modsOf(st).mp : 1) * (g.sinMpMul?.() || 1))); };
export function skillCd(g, sk) { const st = g.char?.flags?.skillMods?.[sk.id]; return effectiveCooldown((sk.cd || 1) * (st ? modsOf(st).cd : 1), g.player.stats.cdr || 0); }

export function canCast(g, sk) {
  const p = g.player; if (p.dead || isStunned(p) || p.status?.silence && sk.type !== 'movement') return false;
  if ((g.cds[sk.id] || 0) > 0) return false; if (p.mp < skillMp(g, sk)) return false; if (p.castLock > 0 && sk.type !== 'movement') return false;
  if (sk.unlock && !skillUnlocked(g, sk)) return false; return true;
}
/** non-level unlock conditions (boss kill) */
export function skillUnlocked(g, sk) { const u = sk.unlock; if (!u) return true; const f = g.char?.flags || {}; if (u.boss && !(f['boss_' + u.boss] > 0)) return false; return true; }

/** skill data gives distances in tiles (<=20); engine works in px */
export const tpx = (v, d) => v == null ? d : (v <= 20 ? v * TS : v);
const inArc = (m, ox, oy, a, arc, extra = 0.2) => { const d = Math.atan2(m.y - oy, m.x - ox) - a; return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) <= arc / 2 + extra; };
const inLine = (m, ox, oy, a, len, wd) => { const dx = m.x - ox, dy = m.y - oy, along = dx * Math.cos(a) + dy * Math.sin(a), side = Math.abs(-dx * Math.sin(a) + dy * Math.cos(a)); return along > -4 && along < len + m.r && side < wd + m.r ? along : null; };

/** aim assist (settings.autoTarget): snap a cast to the nearest foe inside a narrow cone around the cursor; lock-on overrides it entirely */
export function assistAim(g, a) {
  const p = g.player; if (g.lockTarget && !g.lockTarget.dead && g.monsters.includes(g.lockTarget)) return Math.atan2(g.lockTarget.y - p.y, g.lockTarget.x - p.x);
  if (!g.settings?.autoTarget) return a; let best = null, bs = 1e9;
  for (const m of g.monsters) { if (m.dead || m.ally || m.invuln) continue; const d = Math.hypot(m.x - p.x, m.y - p.y); if (d > 230) continue; let da = Math.atan2(m.y - p.y, m.x - p.x) - a; da = Math.abs(Math.atan2(Math.sin(da), Math.cos(da))); if (da > 0.22) continue; const s = da * 120 + d * 0.2; if (s < bs) { bs = s; best = m; } }
  return best ? Math.atan2(best.y - p.y, best.x - p.x) : a;
}

/** Sin combo chain: alternating class -> sin -> class ... casts inside a 3s window add +12% per link; 3 links trigger the sin's finisher */
function chainLink(g, sk) {
  const kind = sk.sin ? 'sin' : 'class'; const c = g.chain || (g.chain = { n: 0, t: -9, last: null });
  if (g.time - c.t <= COMBO.window && c.last && c.last !== kind) c.n = Math.min(COMBO.maxLinks, c.n + 1); else c.n = 1;
  c.t = g.time; c.last = kind; c.fin = false; const bonus = 1 + COMBO.perLink * (c.n - 1);
  if (c.n >= 2) { g.floatText(g.player.x, g.player.y - 34, (g.lang === 'th' ? 'คอมโบบาป x' : 'Sin Chain x') + c.n, g.sinColor?.() || '#ff8', 1.2); g.sinGauge = Math.min(100, g.sinGauge + 4); }
  if (c.n >= COMBO.finisherAt) { c.fin = true; g.onChainFinisher?.(c.n); c.n = 0; c.last = null; }
  return bonus;
}
/** mastery XP: every cast, rank thresholds in skill-mods */
function bumpMastery(g, sk) {
  const f = g.char.flags || (g.char.flags = {}); const all = f.skillMods || (f.skillMods = {}); const st = all[sk.id] || (all[sk.id] = { xp: 0 });
  const r0 = masteryRank(st.xp); st.xp++; const r1 = masteryRank(st.xp);
  if (r1 > r0) { g.floatText(g.player.x, g.player.y - 40, (g.lang === 'th' ? 'ชำนาญขั้น ' : 'Mastery rank ') + r1, '#ffe8a0', 1.2); g.emit?.('mastery', { id: sk.id, rank: r1 }); }
}

export function castSkill(g, base, aim) {
  const p = g.player; const sk = effSkill(g, base); const P = sk.params || {}; const lvl = g.skillLevel(sk.id) || 1; const lvMul = 1 + (lvl - 1) * 0.08;
  let a = aim ?? p.aim; a = assistAim(g, a);
  if (p.status?.blind) a += (g.rnd() - 0.5) * 1.1; // blinded: wild aim
  const ox = p.x, oy = p.y - 6; const M = sk.mech; const mods = sk._mods;
  p.mp -= skillMp(g, base); g.cds[sk.id] = skillCd(g, base); g.cdMax[sk.id] = g.cds[sk.id];
  // chain dash: a movement skill right after a dodge or another dash skill is cheaper, longer, and chains up to 3 times
  let chainDash = 0; if (sk.kind === 'dash') { if (p.dodgeAge < 0.4 || g.time - (p.lastDashAt || -9) < 0.9) chainDash = Math.min(3, (p.dashChain || 0) + 1); p.dashChain = chainDash; p.lastDashAt = g.time; if (chainDash) { g.cds[sk.id] *= 0.35; g.cdMax[sk.id] = g.cds[sk.id]; g.floatText(p.x, p.y - 30, (g.lang === 'th' ? 'พุ่งต่อเนื่อง x' : 'Chain dash x') + chainDash, '#9ef', 1); } }
  if (sk.type === 'movement') { p.castT = 0; p.animLock = 0; p.castLock = 0; p.atkT = 0; } // movement skills cancel recovery
  else { p.castT = sk.type === 'ultimate' ? 0.55 : 0.28; p.animLock = p.castT; p.castLock = 0.12; }
  p.anim = sk.kind === 'slash' || sk.kind === 'thrust' ? 'attack' : 'cast'; p.animT = 0;
  g.setFacing(a);
  const chain = chainLink(g, sk);
  const mul = (P.dmg ?? 1) * lvMul * (g.player.sinAmp || 1) * (g.resMul?.() || 1) * (mods?.dmg || 1) * chain;
  const fxId = null; // visuals are generated from the skill itself (src/vfx/skillvfx.js)
  const el = P.element || 'physical';
  g.sinGauge = Math.min(100, g.sinGauge + 1);
  g.emit?.('cast', { el, kind: sk.kind }); g.stats.skillsCast++; g.onCastResonance?.(sk); bumpMastery(g, sk);
  if (sk.kind === 'ground') { /* target is resolved inside the case; the telegraph is drawn there */ } else castVfx(g, sk, a);
  const ctx = { sk, P, mul, a, ox, oy, el, M, lvl, chainDash, hitsAll: (fn, R, kb) => 0 };
  switch (sk.kind) {
    case 'slash': {
      const range = tpx(P.range, 48) + 6, arc = skillAngleArc(P), hits = Math.max(1, P.hits || 1);
      g.later(0.07, () => { for (let h = 0; h < hits; h++) g.later(h * 0.12, () => { for (const m of g.monstersIn(ox, oy, range + 8)) { if (inArc(m, ox, oy, a, arc)) hitMonster(g, m, sk, mul / hits ** 0.35, { forceCrit: false }); } g.shake(0.1, 1.5); }); });
      ctx.range = range; break; }
    case 'thrust': {
      const len = tpx(P.range, 64) + 8, wd = Math.max(8, tpx(P.width, 12));
      g.later(0.06, () => { const hit = []; for (const m of g.monsters) { if (m.dead || m.ally) continue; const al = inLine(m, ox, oy, a, len, wd); if (al != null) hit.push([al, m]); } hit.sort((x, y) => x[0] - y[0]); hit.forEach(([, m], i) => hitMonster(g, m, sk, mul * (M?.id === 'skewer' ? 1 + M.per * i : 1))); ctx.hit = hit;
        if (M?.id === 'impale' && hit.length) { const far = hit[hit.length - 1][1]; applyStatus(g, far, 'stun', M.stun, 1, p); } });
      tryMove(g.map, p, Math.cos(a) * 6, Math.sin(a) * 6, p.r);
      break; }
    case 'projectile': {
      const n = Math.max(1, P.count || 1), spread = (P.spread ?? (n > 1 ? 30 : 0)) * (P.spread > 6.3 || P.spread === undefined ? DEG : 1);
      for (let i = 0; i < n; i++) { const aa = a + (n > 1 ? (i / (n - 1) - 0.5) * spread : 0); g.spawnProjectile({ x: ox + Math.cos(aa) * 8, y: oy + Math.sin(aa) * 8, a: aa, speed: P.speed ?? 240, dmg: mul, pierce: P.pierce || 0, homing: P.homing || 0, sk, el, fx: fxId, life: P.life ?? 1.4, radius: P.radius ? tpx(P.radius, 0) : 0 }); }
      break; }
    case 'nova': {
      const R = tpx(P.radius, 56); ctx.R = R;
      if (M?.id === 'implode') pullIn(g, p.x, p.y, R, M.pull);
      g.later(M?.id === 'implode' ? 0.22 : 0.12, () => { for (const m of g.monstersIn(p.x, p.y, R)) hitMonster(g, m, sk, mul, { kb: M?.id === 'shockring' ? M.kb : 30 }); g.shake(0.2, 3); });
      break; }
    case 'ground': {
      const R = tpx(P.radius, 40), rng = tpx(P.range, 170); let tx = g.aimWorld.x, ty = g.aimWorld.y; if (g.lockTarget && !g.lockTarget.dead && g.monsters.includes(g.lockTarget)) { tx = g.lockTarget.x; ty = g.lockTarget.y; } const d = Math.hypot(tx - p.x, ty - p.y); if (d > rng) { tx = p.x + (tx - p.x) / d * rng; ty = p.y + (ty - p.y) / d * rng; }
      g._groundT = { x: tx, y: ty }; castVfx(g, sk, a); const delay = P.delay ?? 0.45; g.later(Math.max(0, delay - (el === 'fire' ? 0.32 : 0.02)), () => groundVfx(g, sk, tx, ty));
      g.addZone({ x: tx, y: ty, r: R, t: delay, color: EL_COLOR[el], friendly: true, onFire: () => { if (M?.id === 'implode') pullIn(g, tx, ty, R, M.pull); for (const m of g.monstersIn(tx, ty, R)) hitMonster(g, m, sk, mul, { kb: 24 }); g.shake(0.25, 4); } });
      ctx.tx = tx; ctx.ty = ty; ctx.R = R; ctx.delay = delay; break; }
    case 'dash': {
      let dist = tpx(P.dist, 80) * (chainDash ? 1 + 0.15 * chainDash : 1); let blinked = false;
      if (M?.id === 'blink_strike') { let best = null, bd = M.range; for (const m of g.monsters) { if (m.dead || m.ally || m.invuln) continue; const dd = Math.hypot(m.x - p.x, m.y - p.y); if (dd < bd) { bd = dd; best = m; } }
        if (best) { const ang = Math.atan2(best.y - p.y, best.x - p.x); const bx = best.x + Math.cos(ang) * (best.r + 9), by = best.y + Math.sin(ang) * (best.r + 9); if (!blocked(g.map, bx, by, p.r)) { g.fx('arcane/blink-out', p.x, p.y); p.x = bx; p.y = by; p.iframes = Math.max(p.iframes, 0.3); g.setFacing(ang + Math.PI); blinked = true; g.later(0.05, () => { if (!best.dead) hitMonster(g, best, sk, mul * M.mul, { kb: 10, noMech: true, forceCrit: true }); }); g.fx('arcane/blink-out', p.x, p.y); } } }
      if (!blinked) { p.dashT = 0.16; p.dashA = a; p.dashSpd = dist / 0.16; p.iframes = Math.max(p.iframes, (P.iframes ?? 0.2) + (M?.id === 'phase' ? M.extra : 0)); p.dodgeAge = 0; if (P.dmg) p.dashHit = { sk, mul, hit: new Set() }; }
      ctx.dist = dist; ctx.blinked = blinked; break; }
    case 'buff': { g.addBuff({ id: sk.id, stat: P.stat, pct: P.pct, flat: P.flat, dur: P.dur ?? 10, name: sk.name }); break; }
    case 'heal': { const amt = Math.round(((P.amount || 0) + (P.pct || 0) * p.maxHp + p.stats.matk * 0.8) * (mods?.dmg || 1)); const hp0 = p.hp; g.healPlayer(amt); ctx.over = Math.max(0, amt - (p.maxHp - hp0)); break; }
    case 'shield': { p.shield = (p.shield || 0) + (P.amount || 60) + p.stats.def * 2; p.shieldT = P.dur ?? 8; break; }
    case 'taunt': { for (const m of g.monstersIn(p.x, p.y, tpx(P.radius, 90))) { m.aggro = true; m.tauntT = P.dur ?? 3; } break; }
    case 'drain': {
      const R = tpx(P.radius, 64);
      g.later(0.15, () => { let tot = 0; for (const m of g.monstersIn(p.x, p.y, R)) tot += hitMonster(g, m, sk, mul, { kb: 0 }); const heal = Math.round(tot * (P.leech ?? 0.3)); const hp0 = p.hp; g.healPlayer(heal); if (M?.id === 'overheal') { const ex = Math.max(0, heal - (p.maxHp - hp0)); if (ex > 0) p.shield = (p.shield || 0) + Math.round(ex * M.conv); } });
      break; }
    case 'beam': {
      const len = tpx(P.len, 120), dur = P.dur ?? 0.8, tick = 0.15; let t = 0; const sweepA = M?.id === 'sweep' ? M.arc * DEG : 0; const nb = M?.id === 'fork' ? M.n : 1;
      const iv = () => { if (t >= dur) return; t += tick; const ramp = M?.id === 'ramp' ? 1 + (M.max - 1) * (t / dur) : 1;
        for (let b = 0; b < nb; b++) { const aa = a + (sweepA ? (t / dur - 0.5) * sweepA : 0) + (nb > 1 ? (b - (nb - 1) / 2) * (M.spread * DEG) : 0); const bm = nb > 1 ? M.mul : 1;
          for (const m of g.monsters) { if (m.dead || m.ally) continue; const dx = m.x - ox, dy = m.y - oy, along = dx * Math.cos(aa) + dy * Math.sin(aa), side = Math.abs(-dx * Math.sin(aa) + dy * Math.cos(aa)); if (along > 0 && along < len && side < 10 + m.r) hitMonster(g, m, sk, mul * tick / dur * 2.2 * ramp * bm, { kb: 0 }); } } g.later(tick, iv); };
      p.animLock = Math.min(dur, 0.6); iv(); break; }
    case 'summon': {
      const swarm = M?.id === 'swarm', n = Math.max(1, (P.count || 1) + (swarm ? M.extra : 0)) * (M?.id === 'elite' ? 0 : 1) || 1; const dur = (P.dur ?? 25) * (swarm ? M.dur : 1); const pw = M?.id === 'elite' ? M.pow : 1;
      for (let i = 0; i < (M?.id === 'elite' ? 1 : n); i++) { g.spawnMinion(P.minion || 'skeleton', p.x + (i - n / 2) * 14, p.y + 12, dur, mul * pw); const mi = g.minions[g.minions.length - 1]; if (mi) { if (M?.id === 'guard') { mi.hp = mi.maxHp = Math.round(mi.maxHp * M.hp); for (const e of g.monstersIn(mi.x, mi.y, 90)) e.tauntT = 2; } if (M?.id === 'elite') { mi.hp = mi.maxHp = Math.round(mi.maxHp * pw); mi.stats.atk *= pw; } if (M?.id === 'martyr') { mi.martyr = { mul: mul * M.mul, radius: M.radius, sk }; } } }
      break; }
    default: for (const m of g.monstersIn(ox, oy, 50)) hitMonster(g, m, sk, mul);
  }
  runMech(g, ctx);
  g.onSkillCast?.(sk);
}
function pullIn(g, x, y, R, strength) { for (const m of g.monstersIn(x, y, R + 20)) { if (m.boss) continue; const d = Math.hypot(x - m.x, y - m.y) || 1; const s = Math.min(strength, d); tryMove(g.map, m, (x - m.x) / d * s, (y - m.y) / d * s, m.r); } }
const blastAt = (g, sk, x, y, R, f, o = {}) => { for (const m of g.monstersIn(x, y, R)) hitMonster(g, m, sk, f, { kb: 16, noMech: true, ...o }); g.fx(EL_HIT_FX[sk.params.element] || 'explosions/small-explosion', x, y); g.shake(0.15, 2); };

/** post-cast mechanics: the extra behaviour that makes each skill different from its kind's baseline */
function runMech(g, c) {
  const { sk, P, mul, a, ox, oy, M } = c; if (!M) return; const p = g.player; const nm = sk.id + '_';
  switch (M.id) {
    case 'whirl': { const R = (c.range || 56) + 8; for (let i = 1; i < M.spins; i++) g.later(0.07 + i * 0.16, () => { for (const m of g.monstersIn(p.x, p.y, R)) hitMonster(g, m, sk, mul * M.mul, { noMech: true, kb: 8 }); g.fx('melee/spin-slash', p.x, p.y - 4); }); break; }
    case 'cleave_wave': g.spawnProjectile({ x: ox + Math.cos(a) * 10, y: oy + Math.sin(a) * 10, a, speed: 210, dmg: mul * M.mul, pierce: M.pierce, sk: { ...sk, mech: null }, el: c.el, life: 0.55 }); break;
    case 'lunge': p.dashT = 0.12; p.dashA = a; p.dashSpd = M.dist / 0.12; break;
    case 'boomerang': { const sp = P.speed ?? 240; g.later(M.t, () => { const px = ox + Math.cos(a) * sp * M.t, py = oy + Math.sin(a) * sp * M.t; g.spawnProjectile({ x: px, y: py, a: a + Math.PI, speed: sp, dmg: mul * M.mul, pierce: 9, sk: { ...sk, mech: null }, el: c.el, life: M.t + 0.15 }); }); break; }
    case 'pulse': for (let i = 1; i < M.n; i++) g.later(0.12 + i * M.gap, () => blastAt(g, sk, p.x, p.y, c.R, mul * M.mul, { kb: 10 })); break;
    case 'implode': g.later(c.R ? 0.5 : (c.delay || 0.45) + 0.28, () => blastAt(g, sk, c.tx ?? p.x, c.ty ?? p.y, c.R || 56, mul * M.mul)); break;
    case 'shockring': g.later(0.13, () => { for (const m of g.monstersIn(p.x, p.y, c.R)) applyStatus(g, m, 'slow', M.slow, 1, p); }); break;
    case 'echo': g.later((c.delay || 0.12) + M.t, () => blastAt(g, sk, c.tx ?? p.x, c.ty ?? p.y, (c.R || 56) * M.scale, mul * M.mul)); break;
    case 'lingering': { const x = c.tx ?? p.x, y = c.ty ?? p.y, R = c.R || 56; const t0 = c.delay || 0.12; g.addZone({ x, y, r: R, t: t0 + M.dur, color: EL_COLOR[c.el], friendly: true, onFire: () => {} });
      for (let i = 1; i <= M.dur * 2; i++) g.later(t0 + i * 0.5, () => { for (const m of g.monstersIn(x, y, R)) hitMonster(g, m, sk, mul * M.mul * 0.5, { noMech: true, kb: 0 }); }); break; }
    case 'barrage': { const x = c.tx ?? p.x, y = c.ty ?? p.y, R = (c.R || 40); for (let i = 0; i < M.n; i++) { const ang = g.rnd() * Math.PI * 2, rr = R * (0.6 + g.rnd() * 0.9); const bx = x + Math.cos(ang) * rr, by = y + Math.sin(ang) * rr; g.later((c.delay || 0.3) + 0.12 * (i + 1), () => { g.addZone({ x: bx, y: by, r: R * 0.55, t: 0.05, color: EL_COLOR[c.el], friendly: true, onFire: () => blastAt(g, sk, bx, by, R * 0.6, mul * M.mul) }); groundVfx(g, sk, bx, by); }); } break; }
    case 'column_chain': g.later((c.delay || 0.3) + M.t, () => { groundVfx(g, sk, c.tx, c.ty); blastAt(g, sk, c.tx, c.ty, c.R, mul * M.mul, { kb: 20 }); }); break;
    case 'trail': { const L2 = c.dist || 80; g.later(0.1, () => { for (const m of g.monsters) { if (m.dead || m.ally) continue; const al = inLine(m, ox, oy, a, L2, M.w); if (al != null) hitMonster(g, m, sk, mul * M.mul, { noMech: true, kb: 6 }); } g.fx('moves/dash-strike', ox + Math.cos(a) * L2 / 2, oy + Math.sin(a) * L2 / 2); }); break; }
    case 'exit_burst': g.later(c.blinked ? 0.05 : 0.18, () => blastAt(g, sk, p.x, p.y, M.radius, mul * M.mul)); break;
    case 'phase': g.addBuff({ id: nm + 'phase', stat: 'mspd', pct: M.spd, dur: M.dur, name: sk.name }); break;
    case 'smoke': for (const m of g.monstersIn(ox, oy, M.radius)) applyStatus(g, m, 'blind', M.dur, 1, p); g.fx('spawn/poof', ox, oy); break;
    case 'bloodlust': g.addBuff({ id: nm + 'x', stat: 'lifesteal', pct: M.ls * 100, dur: P.dur ?? 10, name: sk.name }); break;
    case 'precision': g.addBuff({ id: nm + 'x', stat: 'crit', pct: M.crit * 100, dur: P.dur ?? 10, name: sk.name }); break;
    case 'warding': g.addBuff({ id: nm + 'x', stat: 'res', pct: M.res * 100, dur: P.dur ?? 10, name: sk.name }); break;
    case 'haste': g.addBuff({ id: nm + 'x', stat: 'cspd', pct: M.cspd * 100, dur: P.dur ?? 10, name: sk.name }); break;
    case 'surge': p.mp = Math.min(p.maxMp, p.mp + p.maxMp * M.mp); g.floatText(p.x, p.y - 30, '+MP', '#69f'); break;
    case 'cleanse': for (const k of Object.keys(p.status || {})) if (STATUS_DEF[k] && !STATUS_DEF[k].sin) delete p.status[k]; g.fx('holy/heal', p.x, p.y, { light: 0.4 }); break;
    case 'regen': for (let i = 1; i <= M.ticks; i++) g.later(i, () => { if (!p.dead) g.healPlayer(Math.max(1, Math.round(p.maxHp * M.pct))); }); break;
    case 'barrier': if (c.over > 0) { p.shield = (p.shield || 0) + Math.round(c.over * M.conv) + Math.round(p.maxHp * 0.05); p.shieldT = 8; } else { p.shield = (p.shield || 0) + Math.round(p.maxHp * 0.08); p.shieldT = 8; } break;
    case 'revitalize': p.mp = Math.min(p.maxMp, p.mp + p.maxMp * M.mp); break;
    case 'rally': for (const mi of g.minions) if (!mi.dead) mi.hp = Math.min(mi.maxHp, mi.hp + mi.maxHp * M.pct); break;
    case 'reflect': p.reflect = M.pct; p.reflectT = P.dur ?? 8; break;
    case 'nova_break': g.later(P.dur ?? 8, () => { if (!p.dead) blastAt(g, sk, p.x, p.y, M.radius, mul * M.mul, { kb: 40 }); }); break;
    case 'mend_shield': for (let i = 1; i <= (P.dur ?? 8); i++) g.later(i, () => { if (!p.dead && p.shield > 0) g.healPlayer(Math.max(1, Math.round(p.maxHp * M.pct))); }); break;
    case 'fortify': g.addBuff({ id: nm + 'x', stat: 'def', pct: M.def, dur: P.dur ?? 8, name: sk.name }); break;
    case 'bulwark': g.addBuff({ id: nm + 'x', stat: 'def', pct: M.def, dur: P.dur ?? 6, name: sk.name }); break;
    case 'slow_aura': for (const m of g.monstersIn(p.x, p.y, tpx(P.radius, 90))) applyStatus(g, m, 'slow', M.slow, 1, p); break;
    case 'shockwave': g.later(P.dur ?? 5, () => { for (const m of g.monstersIn(p.x, p.y, tpx(P.radius, 90))) { applyStatus(g, m, 'stun', M.stun, 1, p); hitMonster(g, m, sk, mul * M.mul, { noMech: true, kb: 40 }); } g.fx('impacts/ground-slam', p.x, p.y); }); break;
  }
}
