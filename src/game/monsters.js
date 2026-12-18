// Monster runtime: spawn, fair telegraphed AI (no input prediction: aims at position sampled at wind-up start),
// boss phases, minions. Reaction delay is enforced (monsters re-target at most every `react` seconds).
import { tryMove, hasLOS, TS } from './worldgen.js';
import { dirFromAngle } from '../art/sprite-dirs.js';
import { steerTo, floorNear, navBeginFrame } from './nav.js';
import { BOSS_TIERS, BOSS_AFFIXES } from '../data/monsters.js';
import * as VK from '../vfx/kit.js';
import { hitPlayer, isStunned, moveMul, tickStatus, applyStatus, EL_COLOR } from './combat.js';
import * as MAI from './mai.js';

const RANK_MUL = { normal: 1, elite: 2.2, champion: 3.2, miniboss: 6 };
const RANK_NAME = { elite: 'Elite', champion: 'Champion', miniboss: 'Mini Boss' };

export function makeMonster(g, def, x, y, o = {}) {
  const lvl = o.lvl || def.lvl || 1, rank = o.rank || def.rank || 'normal', rm = RANK_MUL[rank] || 1;
  const hp = Math.round(def.hp * (rank === 'normal' ? 1 : rm) * (g.difficultyMul || 1));
  const m = { def, id: def.id, x, y, lvl, rank, hp, maxHp: hp, r: Math.max(4, Math.min(14, (def.size || 16) / 3.2)), h: def.size || 16, boss: false,
    stats: { atk: def.atk * (1 + (rank === 'normal' ? 0 : 0.25)), matk: def.atk, def: def.def, mdef: def.def * 0.8, crit: 0.05, critDmg: 1.5, eva: 0, res: 0, hp },
    spd: (def.spd || 40), state: 'idle', st: 0, dir: 'down', flip: false, anim: 'idle', animT: g.rnd() * 3, atkCd: 0.5 + g.rnd(), react: 0, aggro: false, hitT: 0, spawnT: 0.6,
    home: { x, y }, wander: { x, y, t: 0 }, tele: null, status: {}, dead: false, kbx: 0, kby: 0, variant: o.variant || null };
  if (rank !== 'normal') { m.stats.def *= 1.2; }
  if (o.mutation) {
    const mu = m.mutation = o.mutation, S = mu.stats || {};
    if (S.hp) { m.hp = m.maxHp = Math.round(m.hp * S.hp); m.stats.hp = m.maxHp; } if (S.atk) { m.stats.atk *= S.atk; m.stats.matk *= S.atk; } if (S.def) { m.stats.def *= S.def; m.stats.mdef *= S.def; }
    if (S.spd) m.spd *= S.spd; if (S.eva) m.stats.eva = Math.min(0.5, (m.stats.eva || 0) + 0.1 * (S.eva - 1) * 5); if (S.size) { m.h *= S.size; m.r *= S.size; }
    m.stage = 1; m.stages = mu.multiStage || 1;
  }
  return m;
}

// data gives ranges in tiles (<=20); engine works in px
const tpx = (v, d) => v == null ? d : (v <= 20 ? v * 16 : v);

// --- Doppelganger mutation: a mirror of the player (sprite, scaled stats, a few of the player's equipped attack skills) -----------
const DOPPEL_KINDS = new Set(['slash', 'thrust', 'projectile', 'nova', 'ground', 'beam', 'drain']);
const DEG = Math.PI / 180;
/** convert a player skill into a telegraphed monster attack (distances in px) */
export function doppelAttackFromSkill(sk) {
  const P = sk.params || {}, el = P.element || 'physical', k = sk.kind, nm = sk.name;
  const hitMul = 1 + 0.25 * Math.min(3, Math.max(0, (P.hits || 1) - 1));
  const dmg = Math.min(1.6, Math.max(0.4, (P.dmg ?? 1) * 0.5 * hitMul));
  const base = { skill: sk.id, kind: k, el, name: nm, dmg };
  switch (k) {
    case 'slash': return { ...base, windup: 0.6, range: tpx(P.range, 2.5) + 4, cone: (P.arc || 120) * DEG, rec: 0.5, cd: 1.5 };
    case 'thrust': return { ...base, windup: 0.6, range: tpx(P.range, 3.2) + 6, cone: 0.55, rec: 0.5, cd: 1.7 };
    case 'projectile': return { ...base, windup: 0.6, range: 150, proj: true, count: Math.min(5, P.count || 1), spread: (P.spread || 10) * DEG, pierce: P.pierce || 0, rec: 0.4, cd: 1.9 };
    case 'nova': return { ...base, windup: 0.8, range: tpx(P.radius, 3) * 0.8, self: true, radius: tpx(P.radius, 3), rec: 0.5, cd: 2.6 };
    case 'drain': return { ...base, windup: 0.8, range: tpx(P.radius, 3) * 0.8, self: true, radius: tpx(P.radius, 3), leech: 0.5, rec: 0.5, cd: 2.8 };
    case 'ground': return { ...base, windup: 0.7 + (P.delay || 0.5) * 0.5, range: 140, zone: true, radius: tpx(P.radius, 2.5), rec: 0.5, cd: 2.8 };
    case 'beam': return { ...base, windup: 0.9, range: Math.min(150, tpx(P.len, 7)), beam: true, w: 6, rec: 0.6, cd: 3 };
  }
}
/** pick up to `n` attack skills from the player's hotbar (distinct), with a weapon-basic fallback */
export function pickDoppelAttacks(g, n = 3) {
  const c = g.char, out = [], seen = new Set();
  for (const e of c.hotbar || []) {
    if (out.length >= n) break; if (!e || e.t !== 'skill' || seen.has(e.id)) continue; seen.add(e.id);
    const sk = g.getSkill(e.id); if (!sk || sk.type === 'passive' || sk.kind === 'passive' || !DOPPEL_KINDS.has(sk.kind)) continue;
    out.push(doppelAttackFromSkill(sk));
  }
  if (!out.length) { const ranged = ['bow', 'crossbow', 'staff', 'wand', 'tome'].includes(g.weaponType); out.push(ranged ? { skill: 'basic', kind: 'projectile', el: 'physical', name: { en: 'Mirror Shot', th: 'กระสุนเงา' }, dmg: 0.8, windup: 0.6, range: 150, proj: true, count: 1, spread: 0.2, rec: 0.4, cd: 1.7 } : { skill: 'basic', kind: 'slash', el: 'physical', name: { en: 'Mirror Strike', th: 'ฟันเงา' }, dmg: 0.9, windup: 0.55, range: 28, cone: 1.8, rec: 0.5, cd: 1.3 }); }
  return out;
}
export function makeDoppelganger(g, x, y, mu) {
  const p = g.player, c = g.char, S = p.stats || {}, lvl = c.lvl || 1; const atks = pickDoppelAttacks(g, mu?.skillCount || 3);
  const el0 = (atks.find(a => a.el !== 'physical') || {}).el || 'physical';
  const def = { id: 'doppelganger', name: { en: `${c.name}'s Doppelganger`, th: `ร่างเลียนแบบของ ${c.name}` }, lvl, rank: 'elite', hp: Math.round(Math.max(40, p.maxHp * 0.55))  /* x2.2 elite x1.5 mutation = ~1.8x player HP */, atk: S.atk || 10, def: S.def || 5, spd: 62, size: 24, aggro: 220,
    ai: 'melee', exp: Math.round(30 + lvl * 12), gold: Math.round(10 + lvl * 4), element: el0, drops: mu?.drops || [], doppel: true, look: { palette: ['#201020', '#403060', '#6a5a9a', '#b8a8ff', '#e8e0ff'] } };
  const m = makeMonster(g, def, x, y, { lvl, rank: 'elite', mutation: { ...mu } });
  m.doppel = true; m.dAtks = atks; m.curAi = null; m.aggro = true; m.spawnT = 0.9;
  m.stats.atk = (S.atk || 10) * 0.6; m.stats.matk = (S.matk || 10) * 0.6; m.stats.def = (S.def || 5) * 0.8; m.stats.mdef = (S.mdef || 5) * 0.8; m.stats.hp = m.maxHp;
  m.cls = c.cls; m.spd = Math.min(78, 48 + (S.mspd || 100) * 0.14);
  return m;
}
function doppelAi(g, m, d) {
  if (m.curAi) return m.curAi;
  const L = m.dAtks, fit = L.filter(a => a.range >= d * 0.8), pool = fit.length ? fit : L;
  return (m.curAi = pool[Math.floor(g.rnd() * pool.length)]);
}
function doppelTele(m, ai, p, a) {
  const tele = { dur: m.st, t: 0, a, x: m.x, y: m.y };
  if (ai.zone) { tele.kind = 'circle'; tele.x = p.x; tele.y = p.y; tele.r = ai.radius; }
  else if (ai.self) { tele.kind = 'nova'; tele.r = ai.radius; }
  else if (ai.beam) { tele.kind = 'line'; tele.len = ai.range; tele.w = ai.w; }
  else if (ai.proj) { tele.kind = 'line'; tele.len = ai.range + 20; tele.w = 4; }
  else { tele.kind = 'cone'; tele.r = ai.range + m.r; tele.arc = ai.cone; }
  return tele;
}
function resolveDoppel(g, m, ai) {
  const t = m.tele, p = g.player, el = ai.el !== 'physical' ? ai.el : undefined, o = { element: el, magic: !!el }, ELF = el || 'physical';
  if (ai.zone) { VK.strike(g.fxm, { x: t.x, y: t.y, r: t.r, el: ELF, dmg: 3 }); if (Math.hypot(p.x - t.x, p.y - t.y) < t.r + 4) hitPlayer(g, m, ai.dmg, o); }
  else if (ai.self) { VK.nova(g.fxm, { x: m.x, y: m.y, r: t.r, el: ELF }); if (Math.hypot(p.x - m.x, p.y - m.y) < t.r + 4) { const n = hitPlayer(g, m, ai.dmg, o); if (ai.leech && n) m.hp = Math.min(m.maxHp, m.hp + n * ai.leech); } }
  else if (ai.beam) { const dx = p.x - m.x, dy = p.y - m.y, along = dx * Math.cos(t.a) + dy * Math.sin(t.a), side = Math.abs(-dx * Math.sin(t.a) + dy * Math.cos(t.a)); VK.beam(g.fxm, { x: m.x, y: m.y, angle: t.a, len: t.len, w: t.w, el: ELF, dur: .35 }); if (along > 0 && along < t.len && side < t.w + 4) hitPlayer(g, m, ai.dmg, o); }
  else if (ai.proj) { const n = ai.count || 1; for (let i = 0; i < n; i++) g.spawnProjectile({ x: m.x, y: m.y - 4, a: t.a + (n > 1 ? (i / (n - 1) - 0.5) * ai.spread * (n - 1) : 0), speed: 140, dmg: ai.dmg, hostile: true, src: m, el: ELF, life: 1.8, color: EL_COLOR[ELF] }); }
  else { const d = Math.hypot(p.x - m.x, p.y - m.y), ang = Math.atan2(p.y - m.y, p.x - m.x) - t.a; VK.slash(g.fxm, { x: m.x, y: m.y, angle: t.a, r: t.r, arc: t.arc, el: ELF, hits: 1 }); if (d < t.r + 6 && Math.abs(Math.atan2(Math.sin(ang), Math.cos(ang))) < t.arc / 2) hitPlayer(g, m, ai.dmg, o); }
}
const ATK_BY_AI = {
  melee: { windup: 0.55, range: 20, cone: 1.3, rec: 0.5, cd: 1.3, dmg: 1 },
  swarm: { windup: 0.35, range: 16, cone: 1.2, rec: 0.3, cd: 0.9, dmg: 0.7 },
  tank: { windup: 0.9, range: 26, cone: 2.0, rec: 0.9, cd: 2.2, dmg: 1.6 },
  charger: { windup: 0.8, range: 92, dash: true, dashT: 0.42, rec: 0.7, cd: 2.6, dmg: 1.4 },
  ranged: { windup: 0.6, range: 150, proj: true, rec: 0.4, cd: 1.7, dmg: 0.9 },
  caster: { windup: 0.95, range: 170, zone: true, rec: 0.5, cd: 2.6, dmg: 1.3 },
};

/** melee reach follows body size (big brutes reach further, tiny swarmers bite short); ranged/casters/chargers keep their data ranges */
function sizedAi(m, base) {
  if (base.proj || base.zone || base.dash || base.beam || base.self) return base;
  const k = (m.id || m.def.id) + ':' + m.r; m._aiK === k || (m._aiK = k, m._ai = { ...base, range: Math.max(base.range * 0.7, base.range + (m.r - 7) * 0.9) });
  return m._ai;
}
// Team battle (3v3 / guild war): foes and allies fight each other as well as the player. The ally AI is this same monster AI
// aimed at m.teamTarget; all damage goes through real rules (hitPlayer / hitMonster / calcDamage in g.teamStrike).
const teamSide = (g, m) => (g.arena && (m.ally || m.teamFoe)) ? (m.ally ? 'ally' : 'foe') : null;
const victimsOf = (g, m) => {
  const s = teamSide(g, m); if (s) return g.teamVictims(m, s);
  const mt = m.mt; if (mt && mt !== g.player && !mt.dead && !m.teamTarget && g.minions?.length) return [g.player, ...g.minions.filter(q => !q.dead && !q.teamAlly && !q.invuln)];   // a monster that chose to fight a summon hits whatever stands in the zone
  return [g.player];
};
const strike = (g, m, v, mul, o) => v === g.player ? hitPlayer(g, m, mul, o) : g.teamStrike(m, v, mul, o);
export function updateMonster(g, m, dt) {
  const p = g.player; m.animT += dt; if (m.hitT > 0) m.hitT -= dt; if (m.spawnT > 0) { m.spawnT -= dt; return; }
  if (m.atkCd > 0) m.atkCd -= dt; if (m.tauntT > 0) m.tauntT -= dt;
  tickStatus(g, m, dt); if (m.dead) return;
  if (m.kbx || m.kby) { tryMove(g.map, m, m.kbx * dt, m.kby * dt, m.r); m.kbx *= 0.85; m.kby *= 0.85; if (Math.abs(m.kbx) + Math.abs(m.kby) < 4) m.kbx = m.kby = 0; }
  if (isStunned(m)) { m.tele = null; if (m.state === 'windup') m.state = 'idle'; m.anim = 'hit'; return; }
  if (m.boss) return updateBoss(g, m, dt);
  const T = m.aggro || m.spawnT <= 0 ? MAI.pickTarget(g, m) : p;
  const d = Math.hypot(T.x - m.x, T.y - m.y); if (m.state === 'idle' && m.move) m.move = null;
  const ai = m.move || (m.doppel ? doppelAi(g, m, d) : sizedAi(m, ATK_BY_AI[m.def.ai] || ATK_BY_AI.melee));
  const aggroR = (m.def.aggro || 120) * (m.rank === 'normal' ? 1 : 1.3);
  const sees = d < (m.aggro && (m.def.ai === 'caster' || m.def.ai === 'ranged') ? Math.max(aggroR, ai.range) : aggroR) && hasLOS(g.map, m.x, m.y, T.x, T.y) && !T.dead && !g.safe;
  if (sees || m.tauntT > 0) m.aggro = true; if (m.aggro && d > aggroR * 2.2 && !m.arena && !m.ally) m.aggro = false;
  if (m.aggro && !m.wasAggro) callForHelp(g, m); m.wasAggro = m.aggro;
  if (m.alphaOf) { const al = m.alphaOf; const near = !al.dead && Math.hypot(al.x - m.x, al.y - m.y) < 120; if (near !== m.alphaBuff) { m.alphaBuff = near; m.stats.atk = (m.baseAtk ??= m.stats.atk) * (near ? 1.15 : 1); } }
  const sp = m.spd * moveMul(m) * (m.status.fear ? 1 : 1);
  const face = (tx, ty) => { const a = Math.atan2(ty - m.y, tx - m.x); m.dir = dirFromAngle(a); m.flip = false; };
  if (m.status.fear) { const a = Math.atan2(m.y - p.y, m.x - p.x); tryMove(g.map, m, Math.cos(a) * sp * dt, Math.sin(a) * sp * dt, m.r); m.anim = 'walk'; face(m.x + Math.cos(a), m.y + Math.sin(a)); return; }

  if (m.state === 'idle' && !m.doppel && !m.retreatT && lowHpRetreat(g, m)) startRetreat(g, m, 4.2);
  if (m.retreatT > 0) return retreatStep(g, m, dt, sp, face);
  if (m.state === 'windup' && !m.tele) { m.state = 'idle'; m.curAi = null; }
  if (m.state === 'windup') {
    if (m.holdT > 0 && m.st < m.tele.dur * 0.22) { m.holdT -= dt; m.anim = 'attack'; return; }        // feint: the telegraph stays up a moment longer (readable, never shortened)
    m.st -= dt; m.anim = 'attack'; m.tele.t = 1 - m.st / m.tele.dur;
    if (m.st <= 0) { resolveAttack(g, m, ai); m.state = 'recover'; m.st = ai.rec; m.tele = null; m.curAi = null; if (m.doppel) m.atkCd = ai.cd * (0.8 + g.rnd() * 0.5); else MAI.afterAttack(g, m, ai); }
    else if (m.tele.kind === 'dash') { /* telegraph only; locked direction */ }
    return;
  }
  if (m.state === 'recover') { m.st -= dt; m.anim = 'idle'; if (m.dashing) { tryMove(g.map, m, Math.cos(m.dashA) * 190 * dt, Math.sin(m.dashA) * 190 * dt, m.r); m.dashT -= dt; if (m.dashT <= 0) m.dashing = false; else if (!m.dashHit) { const v = victimsOf(g, m).find(q => !q.dead && Math.hypot(q.x - m.x, q.y - m.y) < (q.r || 8) + 8 + (q === p ? 0 : m.r)); if (v) { m.dashHit = true; strike(g, m, v, ai.dmg, { status: m.def.statusOn }); } } } if (m.st <= 0) { m.state = 'idle'; m.dashHit = false; m.dashing = false; } return; }

  if (m.aggro) {
    const dd = MAI.move(g, m, T, ai, dt, sp, face);
    if (!T.dead && MAI.gate(g, m, ai, T, dd, sees)) beginAttack(g, m, ai, T);
  } else if (m.patrol && patrolStep(g, m, dt, sp, face)) { /* patrolling */
  } else { // idle wander
    m.wander.t -= dt; if (m.wander.t <= 0) { m.wander.t = 1.5 + g.rnd() * 3; const a = g.rnd() * 6.28, r = g.rnd() * 40; m.wander.x = m.home.x + Math.cos(a) * r; m.wander.y = m.home.y + Math.sin(a) * r; m.wander.go = g.rnd() < 0.6; }
    const dx = m.wander.x - m.x, dy = m.wander.y - m.y, dist = Math.hypot(dx, dy);
    if (m.wander.go && dist > 3) { tryMove(g.map, m, dx / dist * sp * 0.4 * dt, dy / dist * sp * 0.4 * dt, m.r); m.anim = 'walk'; face(m.wander.x, m.wander.y); } else m.anim = 'idle';
  }
}

function beginAttack(g, m, base, T) {
  const dd = Math.hypot(T.x - m.x, T.y - m.y), ai = m.doppel ? base : MAI.chooseMove(g, m, base, T, dd); m.move = ai;
  const a = Math.atan2(T.y - m.y, T.x - m.x); m.state = 'windup'; m.st = MAI.windupFor(g, m, ai); m.faceA = a; m.holdT = MAI.rollFeint(g, m, ai); MAI.noteWindup(g, m, T);
  const tele = { dur: m.st, t: 0, a, x: m.x, y: m.y };
  if (m.doppel) { m.tele = doppelTele(m, ai, T, a); m.dir = dirFromAngle(a); m.flip = false; m.animT = 0; return; }
  if (ai.summon) { tele.kind = 'nova'; tele.r = 30; }                                                    // summoning: a small ring around the caster
  else if (ai.zone) { tele.kind = 'circle'; tele.x = T.x; tele.y = T.y; tele.r = 34; }          // locks position when wind-up starts → dodgeable
  else if (ai.self) { tele.kind = 'nova'; tele.r = ai.radius || 40; }
  else if (ai.dash) { tele.kind = 'dash'; tele.len = (ai.dashT || 0.32) * 190 + 8; tele.w = 10; }
  else if (ai.volley) { tele.kind = 'cone'; tele.r = ai.range + 20; tele.arc = ai.spread * (ai.count - 1) + 0.3; tele.volley = true; }
  else if (ai.proj) { tele.kind = 'line'; tele.len = ai.range + 20; tele.w = 5; }
  else { tele.kind = 'cone'; tele.r = ai.range + m.r; tele.arc = ai.cone; }
  if (ai.rain) {                                                                                           // extra warned zones around the first one (positions fixed now, all visible, all dodgeable)
    const el = m.def.element && m.def.element !== 'physical' ? m.def.element : 'dark', col = EL_COLOR[el] || '#b070ff';
    for (let i = 0; i < ai.rain; i++) { const ang = a + (i ? 1 : -1) * (1.2 + g.rnd() * 1.0) + Math.PI / 2, x = T.x + Math.cos(ang) * 38, y = T.y + Math.sin(ang) * 38; if (!hasLOS(g.map, T.x, T.y, x, y)) continue;
      g.addZone({ x, y, r: 26, t: m.st + 0.12 * (i + 1), color: col, hazard: true, onFire() { VK.strike(g.fxm, { x, y, r: 26, el, dmg: 3 }); for (const q of victimsOf(g, m).filter(q => !q.dead)) if (Math.hypot(q.x - x, q.y - y) < 26 + 4 && !m.dead) strike(g, m, q, ai.dmg * 0.8, { element: el === 'dark' && !m.def.element ? undefined : el, magic: true }); } }); }
  }
  g.emit?.('telegraph', { boss: false }); m.tele = tele; m.dir = dirFromAngle(a); m.flip = false; m.animT = 0;
}
function resolveAttack(g, m, ai) {
  if (m.doppel) return resolveDoppel(g, m, ai);
  const t = m.tele, p = g.player, V = victimsOf(g, m).filter(q => !q.dead); const el = m.def.element && m.def.element !== 'physical' ? m.def.element : undefined; const st = m.def.statusOn;
  if (ai.summon) { summonHelp(g, m); return; }
  if (t.kind === 'circle' || t.kind === 'nova') { VK.strike(g.fxm, { x: t.x, y: t.y, r: t.r, el: el || 'dark', dmg: 3 }); for (const q of V) if (Math.hypot(q.x - t.x, q.y - t.y) < t.r + 4) strike(g, m, q, ai.dmg, { element: el, magic: t.kind === 'circle', status: st }); }
  else if (t.kind === 'dash') { m.dashing = true; m.dashA = t.a; m.dashT = ai.dashT || 0.32; m.dashHit = false; }
  else if (t.kind === 'line') { g.spawnProjectile({ x: m.x, y: m.y - 4, a: t.a, speed: ai.speed || 130, dmg: ai.dmg, hostile: true, team: teamSide(g, m), src: m, el: el || 'physical', life: 1.8, status: st, color: m.def.look?.palette?.[3] }); }
  else if (t.volley) { const n = ai.count || 3; for (let i = 0; i < n; i++) g.spawnProjectile({ x: m.x, y: m.y - 4, a: t.a + (i - (n - 1) / 2) * ai.spread, speed: 130, dmg: ai.dmg, hostile: true, team: teamSide(g, m), src: m, el: el || 'physical', life: 1.6, status: st, color: m.def.look?.palette?.[3] }); }
  else { for (const q of V) { const d = Math.hypot(q.x - m.x, q.y - m.y), ang = Math.atan2(q.y - m.y, q.x - m.x) - t.a; if (d < t.r + 6 && Math.abs(Math.atan2(Math.sin(ang), Math.cos(ang))) < t.arc / 2) strike(g, m, q, ai.dmg, { element: el, status: st }); } g.fx('impacts/hit-flash', m.x + Math.cos(t.a) * 12, m.y - 6 + Math.sin(t.a) * 12); }
}
/** caster/summoner call: two weak minions of the local pack appear next to the caster (rationed, never respawn) */
function summonHelp(g, m) {
  m.sumCd = g.time + 22; const id = g.mapDef?.monsters?.[0], D = g.monsters; if (!id || D.length > 400) return; let n = 0;
  for (const o of D) if (o.summonedBy === m && !o.dead) n++; if (n >= 3) return;
  for (let i = 0; i < 2; i++) { const a = g.rnd() * 6.28, q = g.spawnMonsterById(id, m.x + Math.cos(a) * 26, m.y + Math.sin(a) * 26, { lvl: m.lvl, noMutation: true, rank: 'normal' }); if (q) { q.summonedBy = m; q.noRespawn = true; q.aggro = true; q.spawnT = 0.5; q.pack = m.pack; } }
  g.fx?.('spawn/spawn-portal', m.x, m.y);
}

// --- boss ---------------------------------------------------------------------------------------------------------
const TWO_PI = Math.PI * 2, angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= TWO_PI; while (d < -Math.PI) d += TWO_PI; return d; };
const pick = (g, o) => (g.lang === 'th' ? o?.th : o?.en) || o?.en || String(o || '');
const loc = o => ({ en: o.en, th: o.th });

/** Boss tier from (in order) explicit option, g.bossTier, map def. 0 normal, 1 Ascended, 2 Nightmare, 3 Mythic. */
export function bossTierOf(g, o = {}) { return Math.max(0, Math.min(BOSS_TIERS.length - 1, (o.tier ?? g.bossTier ?? g.mapDef?.bossTier ?? 0) | 0)); }

export function makeBoss(g, def0, x, y, o = {}) {
  const tier = bossTierOf(g, o), T = BOSS_TIERS[tier];
  const def = { ...def0, resist: { ...(def0.resist || {}) } };                 // own copy: adaptive resist must never leak into shared data
  const m = makeMonster(g, def, x, y, { rank: 'miniboss' });
  m.def = def; m.baseResist = { ...(def0.resist || {}) };
  m.hp = m.maxHp = Math.round(def.hp * T.hp * (g.difficultyMul || 1)); m.boss = true; m.rank = 'boss'; m.r = Math.min(26, (def.size || 48) / 2.6); m.h = def.size || 48; m.phase = 0; m.phaseT = 0;
  m.stats.atk = def.atk * T.atk; m.stats.hp = m.hp; m.tier = tier; m.windupMul = T.windup;
  m.spawnT = 1.2; m.invuln = false; m.bossCd = 2; m.summoned = []; m.faceA = Math.PI / 2; m.disabled = new Set(); m.weakBonus = 0; m.dodges = 0;
  m.parts = (def.parts || []).map((p, i) => { const mx = Math.max(1, Math.round(m.maxHp * (p.hpPct || 10) / 100)); return { ...p, broken: false, zone: i % 2 === 0 ? 'cw' : 'ccw', max: mx, hp: mx }; });
  m.stagger = 0; m.staggerMax = Math.round(m.maxHp * 0.1); m.staggerT = 0; m.staggerCd = 0; m.lastHurt = -99; m.arenaT = 10; m.adapt = { hist: [], el: null, lvl: 0, farT: 0, lungeCd: 4 };
  // affixes: tier decides how many; a plain boss has a small chance of a single "mutated" affix
  let n = T.affixes, mutated = false; if (n === 0 && g.rnd() < 0.12) { n = 1; mutated = true; } if (o.affixes) n = o.affixes.length;
  const pool = BOSS_AFFIXES.slice(), ax = [];
  if (o.affixes) for (const id of o.affixes) { const a = pool.find(q => q.id === id); if (a) ax.push(a); }
  else for (let i = 0; i < n && pool.length; i++) ax.push(pool.splice(Math.floor(g.rnd() * pool.length), 1)[0]);
  m.affixes = ax.map(a => a.id); m.affixT = { bulwark: 12, summoner: 15 };
  if (tier > 0 || ax.length) {
    const nm = [tier > 0 ? T.name : null, mutated ? { en: 'Mutated', th: 'กลายพันธุ์' } : null, ...ax.map(a => a.name)].filter(Boolean);
    m.mutation = { id: 'boss_tier', type: 'boss', name: { en: nm.map(q => q.en).join(' · '), th: nm.map(q => q.th).join(' · ') }, tint: T.tint || '#ffb04a', stats: {}, dropMult: T.dropMult * (mutated ? 1.25 : 1) * (1 + 0.1 * ax.length), expMult: T.expMult, rarityBoost: T.rarityBoost + (ax.length ? 0.25 : 0) };
  }
  return m;
}

// --- boss: stagger, weak points, targeted parts ----------------------------------------------------------------------
/** facing-relative zone of the attacker: 'rear' (weak point), 'cw' / 'ccw' flanks, or 'front' */
export function hitZone(m, ax, ay) {
  const rel = angDiff(Math.atan2(ay - m.y, ax - m.x), m.faceA ?? 0), ab = Math.abs(rel);
  if (ab > 2.3) return 'rear'; if (ab > 0.75) return rel > 0 ? 'cw' : 'ccw'; return 'front';
}
export function startStagger(g, m, dur = 2.6) {
  if (m.dead || m.staggerT > 0) return; m.staggerT = dur; m.stagger = 0; m.staggerCd = dur + 9; m.tele = null; m.state = 'idle'; m.anim = 'hit'; m.bossCd = Math.max(m.bossCd, 1);
  g.floatText(m.x, m.y - m.h - 14, g.lang === 'th' ? 'เสียหลัก!' : 'STAGGERED!', '#ffd84a', 1.5); g.fx('impacts/impact-frame', m.x, m.y - 10); g.shake(0.3, 4);
}
export function breakPart(g, m, part) {
  if (part.broken) return; part.broken = true; part.hp = 0;
  g.announce(`${g.t('boss.partBreak')}: ${pick(g, part.name) || part.id}`, '#ffd84a'); g.fx('impacts/impact-frame', m.x, m.y - 10); g.shake(0.4, 5);
  const eff = String(part.breaks || ''); m.stats.def *= 0.93; m.weakBonus += 0.1;
  if (eff.startsWith('disable:')) {
    const key = eff.slice(8).replace(/^root_/, ''), left = bossAttackList(m).filter(a => !a.id.endsWith('_' + key));
    if (left.length) { m.disabled.add(key); g.floatText(m.x, m.y - m.h - 24, (g.lang === 'th' ? 'ปิดท่า: ' : 'Disabled: ') + key, '#ff9a3a', 1.1); }
    startStagger(g, m, 1.6);
  } else startStagger(g, m, 3.4);
  g.dropBossPart?.(m, part);
}
function bossAttackList(m) { const ph = m.hiddenForm ? m.def.hidden.phase : (m.def.phases || [])[m.phase]; return (ph?.attacks || []).filter(a => !m.disabled.has(String(a.id).replace(/^.*?_(slam|sweep|lance|nova|barrage|summon)(_final)?$/, '$1'))); }

/** called from every player hit (Game.addThreat, installed by game/spawn.js). `amt` is damage already applied. */
export function onMonsterHit(g, m, amt) {
  if (!m.boss || m.dead || !(amt > 0)) return;
  const a = m.lastHitBy || g.player; m.lastHurt = g.time;
  const zone = hitZone(m, a.x, a.y); let extra = 0, sg = amt;
  if (zone === 'rear') { extra += amt * (0.22 + m.weakBonus); sg *= 2; if (!m.weakShown || g.time - m.weakShown > 2.5) { m.weakShown = g.time; g.floatText(m.x, m.y - m.h - 8, g.lang === 'th' ? 'จุดอ่อน!' : 'WEAK POINT', '#ffd84a', 1.1); } }
  if (m.staggerT > 0) extra += amt * 0.3;
  for (const pt of m.parts) if (!pt.broken && pt.zone === zone) { pt.hp -= amt * 0.6; if (pt.hp <= 0) breakPart(g, m, pt); else if (!pt.shown || g.time - pt.shown > 3) { pt.shown = g.time; g.floatText(m.x, m.y - m.h - 2, `${pick(g, pt.name)} ${Math.max(0, Math.round(pt.hp / pt.max * 100))}%`, '#ff9a3a', 0.9); } }
  if (extra > 0 && !m.invuln) m.hp -= Math.round(extra);
  if (m.staggerT <= 0 && m.staggerCd <= 0) { m.stagger += sg; if (m.stagger >= m.staggerMax) startStagger(g, m); }
  if (m.affixes?.includes('thorned') && !g.player.dead && Math.hypot(g.player.x - m.x, g.player.y - m.y) < m.r + 40 && g.time - (m.thornT || -9) > 0.7) { m.thornT = g.time; hitPlayer(g, m, 0.12, { kind: 'thorns', element: m.def.element }); }
}
/** element bookkeeping for adaptive AI (fed by the fxHit wrapper) */
export function noteHitElement(g, el) { const m = g.boss; if (!m || m.dead || !m.adapt) return; const h = m.adapt.hist; h.push({ t: g.time, el }); if (h.length > 24) h.shift(); }
function tickAdapt(g, m, dt, d) {
  const A = m.adapt; A.lungeCd -= dt;
  const recent = A.hist.filter(h => g.time - h.t < 20); let top = null, cnt = 0;
  if (recent.length >= 10) { const c = {}; for (const h of recent) c[h.el] = (c[h.el] || 0) + 1; for (const k in c) if (c[k] > cnt) { cnt = c[k]; top = k; } }
  const spam = top && cnt / recent.length >= 0.75 ? top : null;
  if (spam && A.el !== spam) { if (A.el) m.def.resist[A.el] = m.baseResist[A.el] || 0; A.el = spam; A.lvl = 0; g.floatText(m.x, m.y - m.h - 30, (g.lang === 'th' ? 'ปรับตัวต้าน ' : 'ADAPTING: ') + spam, '#b9a0ff', 1.2); }
  A.lvl = Math.max(0, Math.min(1, A.lvl + (spam ? dt / 6 : -dt / 5)));
  if (A.el) { if (A.el === 'physical') m.stats.def = (m.baseDef ??= m.stats.def) * (1 + 0.15 * A.lvl); else m.def.resist[A.el] = Math.min(0.9, (m.baseResist[A.el] || 0) + 0.3 * A.lvl); if (A.lvl <= 0 && !spam) { if (A.el !== 'physical') m.def.resist[A.el] = m.baseResist[A.el] || 0; A.el = null; } }
  A.farT = d > 130 ? Math.min(12, A.farT + dt) : Math.max(0, A.farT - dt * 0.6);   // kiting is noticed after a while: the boss answers with gap-closers
  A.windowMul = 1 - 0.15 * A.lvl;
}

// --- boss: arena events (hazards matched to the boss element) ------------------------------------------------------
const ARENA_EVENTS = {
  fire: { name: { en: 'Meteor Rain', th: 'ฝนอุกกาบาต' }, n: 3, r: 26, warn: 1.5, color: '#ff6a30', dmg: 1.1 },
  ice: { name: { en: 'Frost Shards', th: 'เสี้ยนน้ำแข็ง' }, n: 4, r: 22, warn: 1.4, color: '#7fd8ff', dmg: 0.9, status: 'slow' },
  lightning: { name: { en: 'Thunder Strikes', th: 'อสนีบาต' }, n: 5, r: 16, warn: 1.0, color: '#ffe45a', dmg: 0.9 },
  poison: { name: { en: 'Toxic Pools', th: 'บ่อพิษ' }, n: 3, r: 28, warn: 1.3, color: '#8be34a', dmg: 0.6, pool: 7, status: 'poison' },
  holy: { name: { en: 'Pillars of Judgment', th: 'เสาแห่งการพิพากษา' }, n: 4, r: 20, warn: 1.3, color: '#fff2a0', dmg: 1.0 },
  dark: { name: { en: 'Void Rifts', th: 'รอยแยกว่างเปล่า' }, n: 2, r: 30, warn: 1.3, color: '#7a3aa0', dmg: 0.5, pool: 6, status: 'slow' },
  earth: { name: { en: 'Falling Boulders', th: 'ก้อนหินร่วง' }, n: 4, r: 24, warn: 1.4, color: '#c8a060', dmg: 1.1 },
  arcane: { name: { en: 'Rune Detonation', th: 'รูนระเบิด' }, n: 6, r: 20, warn: 1.0, color: '#d08aff', dmg: 0.9, ring: true },
};
export function arenaEventFor(el) { return ARENA_EVENTS[el] || ARENA_EVENTS.fire; }
function fireArenaEvent(g, m) {
  const ev = arenaEventFor(m.def.element), p = g.player, n = ev.n + Math.min(2, m.phase) + (m.tier >= 2 ? 1 : 0);
  g.announce(pick(g, ev.name), ev.color);
  for (let i = 0; i < n; i++) {
    let x, y, warn = ev.warn;
    if (ev.ring) { const a = i / n * TWO_PI + g.time * 0.3; x = m.x + Math.cos(a) * 70; y = m.y + Math.sin(a) * 70; warn += i * 0.22; }
    else if (i === 0) { x = p.x; y = p.y; }                                  // positions are locked now: moving away is always enough
    else { const a = g.rnd() * TWO_PI, r = 28 + g.rnd() * 56; x = p.x + Math.cos(a) * r; y = p.y + Math.sin(a) * r; }
    if (hasWall(g.map, x, y)) { x = m.x; y = m.y + 40; }
    g.addZone({ x, y, r: ev.r, t: warn, color: ev.color, hazard: true, onFire() {
      VK.strike(g.fxm, { x, y, r: ev.r, el: m.def.element || 'physical', dmg: 3 }); if (g.shake) g.shake(0.2, 3);
      if (ev.pool) g.addZone({ x, y, r: ev.r, t: ev.pool, color: ev.color, pool: { dmg: ev.dmg, status: ev.status, el: m.def.element, boss: m, next: 0.8 } });
      else if (!g.player.dead && Math.hypot(g.player.x - x, g.player.y - y) < ev.r + 4) { hitPlayer(g, m, ev.dmg, { element: m.def.element, kind: 'hazard' }); if (ev.status) applyStatus(g, g.player, ev.status, 2, 1, m); }
    } });
  }
}
function hasWall(map, x, y) { return !hasLOS(map, x, y, x, y) || tileSolidAt(map, x, y); }
const tileSolidAt = (map, x, y) => { const tx = Math.floor(x / TS), ty = Math.floor(y / TS); return tx < 0 || ty < 0 || tx >= map.w || ty >= map.h || map.solid[tx + ty * map.w] === 1; };
/** persistent hazard pools tick here (cheap: only scans zones flagged `pool`) */
export function tickHazards(g, dt) {
  const p = g.player; if (!p || p.dead) return;
  for (const z of g.zones) if (z.pool) { z.pool.next -= dt; if (z.pool.next <= 0 && Math.hypot(p.x - z.x, p.y - z.y) < z.r) { z.pool.next = 0.8; hitPlayer(g, z.pool.boss, z.pool.dmg, { element: z.pool.el, kind: 'hazard' }); if (z.pool.status) applyStatus(g, p, z.pool.status, 1.5, 1, z.pool.boss); } }
}

// --- boss: affixes -------------------------------------------------------------------------------------------------
function tickAffixes(g, m, dt) {
  const ax = m.affixes; if (!ax?.length) return; const pct = m.hp / m.maxHp;
  if (ax.includes('bulwark')) { m.affixT.bulwark -= dt; if (m.affixT.bulwark <= 0) { m.affixT.bulwark = 18; m.shield = Math.round(m.maxHp * 0.05); g.floatText(m.x, m.y - m.h - 20, g.lang === 'th' ? 'เกราะ!' : 'SHIELD', '#9fd0ff', 1.1); g.fx('impacts/shield-block', m.x, m.y - 8); } }
  if (ax.includes('regenerating') && g.time - m.lastHurt > 4 && pct < 1) m.hp = Math.min(m.maxHp, m.hp + m.maxHp * 0.008 * dt);
  if (ax.includes('summoner')) { m.affixT.summoner -= dt; if (m.affixT.summoner <= 0) { m.affixT.summoner = 25; const id = g.mapDef?.monsters?.[0]; if (id) { for (let i = 0; i < 2 + m.tier; i++) { const a = i * 2.1 + g.time; g.spawnMonsterById(id, m.x + Math.cos(a) * 54, m.y + Math.sin(a) * 54, { lvl: m.lvl, noMutation: true, rank: 'normal' }); } g.fx('spawn/spawn-portal', m.x, m.y); } } }
  if (ax.includes('frenzied') && pct < 0.5) m.bossCd -= dt * 0.5;
}

// --- hidden final form ---------------------------------------------------------------------------------------------
export function hiddenUnlocked(m) {
  const h = m.def.hidden; if (!h || m.hiddenForm) return false; const c = h.cond || {};
  if (c.parts) return m.parts.filter(p => p.broken).length >= c.parts;
  if (c.dodges) return (m.dodges || 0) >= c.dodges; return false;
}
/** intercepts the lethal blow; returns true when the boss rises again in its secret form */
export function tryHiddenForm(g, m) {
  if (!hiddenUnlocked(m)) return false; const h = m.def.hidden;
  m.hiddenForm = true; m.hp = Math.round(m.maxHp * h.reviveHp); m.phase = (m.def.phases || []).length; m.transT = 2.2; m.invuln = true; m.tele = null; m.state = 'idle'; m.enraged = true; m.shield = 0;
  m.h *= 1.1; m.r *= 1.05; for (const pt of m.parts) { pt.broken = false; pt.hp = pt.max = Math.round(m.maxHp * 0.05); } m.disabled.clear(); m.stagger = 0; m.staggerCd = 0; m.atkReset = true;
  g.announce(pick(g, h.phase.name), '#ff4d6a'); g.fx('explosions/big-explosion', m.x, m.y - 6); g.shake(0.8, 8); g.hitStop?.(0.25, 1);
  g.markCodex?.('boss_secret:' + m.id);
  return true;
}

function updateBoss(g, m, dt) {
  const p = g.player, def = m.def; const phases = def.phases || [];
  m.staggerCd > 0 && (m.staggerCd -= dt);
  tickHazards(g, dt);
  if (m.transT > 0) { m.transT -= dt; m.invuln = m.transT > 0; m.anim = 'cast'; if (m.tele) m.tele.t = Math.min(1, 1 - m.transT / m.tele.dur); if (m.transT <= 0) { m.invuln = false; if (m.tele) { const t = m.tele; m.tele = null; VK.nova(g.fxm, { x: m.x, y: m.y, r: t.r, el: def.element || 'physical' }); if (!p.dead && Math.hypot(p.x - m.x, p.y - m.y) < t.r + 4) hitPlayer(g, m, 1.0, { element: def.element, kind: 'volatile' }); } } return; }
  const pct = m.hp / m.maxHp; let idx = 0; for (let i = 0; i < phases.length; i++) { const th = phases[i].hpPct ?? 1; if (pct <= (th > 1 ? th / 100 : th) + 1e-6) idx = i; }  // data gives percent (100/65/30)
  if (m.hiddenForm) idx = phases.length;
  if (idx > m.phase && !m.hiddenForm) { m.phase = idx; m.transT = 1.6; m.invuln = true; m.state = 'idle'; g.announce(`${pick(g, phases[idx].name) || 'Phase ' + (idx + 1)}`, '#ff5a5a'); g.fx('shadow/dark-explosion', m.x, m.y); g.shake(0.6, 6); g.hitStop(0.2, 1); if (phases[idx].enrage) m.enraged = true; m.atkCd = 1.5; m.tele = m.affixes?.includes('volatile') ? { kind: 'nova', dur: 1.6, t: 0, r: 90, x: m.x, y: m.y, a: 0 } : null; return; }
  if (m.staggerT > 0) { m.staggerT -= dt; m.anim = 'hit'; m.tele = null; if (m.state === 'windup') m.state = 'idle'; return; } // a staggered boss must also drop its wind-up state (tele=null + state=windup crashed updateBoss)
  if (m.stagger > 0 && g.time - m.lastHurt > 3) m.stagger = Math.max(0, m.stagger - m.staggerMax * 0.05 * dt);
  const ph = m.hiddenForm ? def.hidden.phase : (phases[m.phase] || { attacks: [{ id: 'swing', tele: 'cone', dmg: 1, windup: 0.8, radius: 50, arc: 1.6, cd: 2, kind: 'melee' }] });
  const face = () => { const a = Math.atan2(p.y - m.y, p.x - m.x); m.flip = false; m.dir = dirFromAngle(a); };
  // markers: gold ring = weak point (rear), orange rings = targetable parts (flanks); drawn through the zone renderer
  { const ba = m.faceA, rr = m.r + 7; g.addZone({ x: m.x - Math.cos(ba) * rr, y: m.y - Math.sin(ba) * rr, r: 5, t: 0.04, color: '#ffd84a' });
    for (const pt of m.parts) if (!pt.broken) { const a = ba + (pt.zone === 'cw' ? 1.57 : -1.57); g.addZone({ x: m.x + Math.cos(a) * rr, y: m.y + Math.sin(a) * rr, r: 6, t: 0.04, color: '#ff9a3a' }); } }
  tickAffixes(g, m, dt); tickAdapt(g, m, dt, Math.hypot(p.x - m.x, p.y - m.y));
  if (m.aggro && !p.dead && (m.phase >= 1 || m.tier >= 1)) { m.arenaT -= dt; if (m.arenaT <= 0) { m.arenaT = ([20, 15, 11, 8][Math.min(3, m.phase)]) * (m.tier >= 2 ? 0.8 : 1); fireArenaEvent(g, m); } }
  if (m.lunge) { const L = m.lunge; L.t -= dt; tryMove(g.map, m, Math.cos(L.a) * 260 * dt, Math.sin(L.a) * 260 * dt, m.r); m.anim = 'attack'; if (L.t <= 0) m.lunge = null; }
  if (m.state === 'windup' && (!m.tele || !m.curAtk)) { m.state = 'idle'; m.tele = null; }
  if (m.state === 'windup') { m.st -= dt; m.tele.t = 1 - m.st / m.tele.dur; m.anim = m.curAtk.kind === 'slam' ? 'slam' : 'attack'; if (m.st <= 0) { bossAttack(g, m, m.curAtk); m.state = 'recover'; m.st = 0.6; m.tele = null; } return; }
  if (m.state === 'recover') { m.st -= dt; if (!m.lunge) m.anim = 'idle'; if (m.st <= 0) m.state = 'idle'; return; }
  m.bossCd -= dt; const d = Math.hypot(p.x - m.x, p.y - m.y); face();
  if (m.aggro || d < 260) { m.aggro = true;
    if (!m.hintShown && def.hidden && (g.char?.kills?.[def.id] || 0) > 0) { m.hintShown = true; g.announce(pick(g, def.hidden.hint), '#b9a0ff'); }
    const turn = (def.size >= 56 ? 1.5 : 2.3) * (m.enraged ? 1.3 : 1) * dt, want = Math.atan2(p.y - m.y, p.x - m.x), df = angDiff(want, m.faceA);
    m.faceA += Math.max(-turn, Math.min(turn, df));                         // limited turn rate: circling to the rear is possible and fair
    const spd = (def.spd || 30) * moveMul(m) * (m.enraged ? 1.3 : 1);
    if (d > 70) { const a = Math.atan2(p.y - m.y, p.x - m.x); const tgt = steerTo(g.map, m, p.x, p.y, g.time); const aa = tgt && !tgt.direct ? Math.atan2(tgt.y - m.y, tgt.x - m.x) : a; tryMove(g.map, m, Math.cos(aa) * spd * dt, Math.sin(aa) * spd * dt, m.r); m.anim = 'walk'; } else if (!m.lunge) { if (m.phase >= 1 && d > 28 && m.bossCd > 0.7) { const side = ((g.time / 2.6) | 0) % 2 ? 1 : -1, ta = Math.atan2(p.y - m.y, p.x - m.x) + side * Math.PI / 2; tryMove(g.map, m, Math.cos(ta) * spd * 0.35 * dt, Math.sin(ta) * spd * 0.35 * dt, m.r); m.anim = 'walk'; } else m.anim = 'idle'; }   // phase 2+: circles its prey instead of standing still
    if (m.bossCd > 0 && m.bossCd < 0.5 && !p.dead && d < 190 && MAI.frame(g).read.vulnerable && g.time - (m.lastPunish || -9) > 3.5 - m.phase * 0.4) { m.lastPunish = g.time; m.bossCd = 0; }   // punish a spent dodge / long swing (still a full telegraph)
    if (m.bossCd <= 0 && !p.dead) {
      let atk, list = ph.attacks.filter(a => !m.disabled.has(String(a.id).replace(/^.*?_(slam|sweep|lance|nova|barrage|summon)(_final)?$/, '$1'))); if (!list.length) list = ph.attacks;
      if (m.adapt.farT > 7 && m.adapt.lungeCd <= 0) { m.adapt.lungeCd = 7; atk = { id: 'adapt_lunge', tele: 'line', kind: 'melee', lunge: true, dmg: 1.1, windup: 0.85, len: 11, cd: 2.4 }; g.floatText(m.x, m.y - m.h - 30, g.lang === 'th' ? 'เรียนรู้การถอยห่าง!' : 'IT LEARNED YOUR DISTANCE', '#b9a0ff', 1.1); }
      else atk = MAI.bossPick(g, m, list, d);
      m.curAtk = atk; m.state = 'windup'; m.st = (atk.windup || 0.9) * (m.enraged ? 0.8 : 1) * (m.windupMul || 1) * (m.adapt.windowMul || 1); m.faceA = Math.atan2(p.y - m.y, p.x - m.x);
      const a = Math.atan2(p.y - m.y, p.x - m.x); g.emit?.('telegraph', { boss: true }); m.tele = { dur: m.st, t: 0, kind: atk.tele || 'circle', a, x: atk.tele === 'circle' || atk.tele === 'nova' ? (atk.kind === 'slam' ? m.x : p.x) : m.x, y: atk.tele === 'circle' || atk.tele === 'nova' ? (atk.kind === 'slam' ? m.y : p.y) : m.y, r: tpx(atk.radius, 60) * (m.def.size > 50 ? 1.2 : 1), len: tpx(atk.len, 160), arc: atk.arc ? (atk.arc > 6.3 ? atk.arc * Math.PI / 180 : atk.arc) : 1.4, w: tpx(atk.width, 16) };
      m.bossCd = MAI.bossCooldown(g, m, atk); m.lastAtkId = atk.id; m.animT = 0; }
  }
}
function bossAttack(g, m, atk) {
  const p = g.player, t = m.tele; const dm = atk.dmg || 1;
  if (atk.lunge) m.lunge = { a: t.a, t: 0.3 };
  if (m.affixes?.includes('arcing')) { for (let i = 0; i < 8; i++) g.spawnProjectile({ x: m.x, y: m.y, a: i / 8 * TWO_PI + t.a, speed: 95, dmg: dm * 0.5, hostile: true, src: m, el: m.def.element || 'dark', life: 2.2, size: 3 }); }
  switch (atk.kind) {
    case 'summon': for (let i = 0; i < (atk.count || 3); i++) { const a = i / (atk.count || 3) * 6.28; g.spawnMonsterById(atk.minion || g.map.def.monsters?.[0], m.x + Math.cos(a) * 50, m.y + Math.sin(a) * 50, { lvl: m.lvl }); } g.fx('spawn/spawn-portal', m.x, m.y); break;
    case 'projectile': case 'barrage': { const n = atk.count || (atk.kind === 'barrage' ? 9 : 3), a0 = Math.atan2(p.y - m.y, p.x - m.x); for (let i = 0; i < n; i++) { const a = atk.kind === 'barrage' ? a0 + (i / n - 0.5) * 2.4 : a0 + (i - (n - 1) / 2) * 0.18; g.spawnProjectile({ x: m.x, y: m.y, a, speed: 120, dmg: dm, hostile: true, src: m, el: m.def.element || 'dark', life: 2.4, size: 4 }); } break; }
    case 'slam': VK.nova(g.fxm, { x: m.x, y: m.y, r: t.r, el: m.def.element || 'physical' }); g.shake(0.5, 6); if (Math.hypot(p.x - m.x, p.y - m.y) < t.r + 4) hitPlayer(g, m, dm, { element: m.def.element }); break;
    default: // melee
      if (t.kind === 'circle' || t.kind === 'nova' || t.kind === 'ring') { VK.nova(g.fxm, { x: t.x, y: t.y, r: t.r, el: m.def.element || 'dark' }); if (Math.hypot(p.x - t.x, p.y - t.y) < t.r + 4) hitPlayer(g, m, dm, { element: m.def.element }); }
      else if (t.kind === 'line') { const dx = p.x - m.x, dy = p.y - m.y, along = dx * Math.cos(t.a) + dy * Math.sin(t.a), side = Math.abs(-dx * Math.sin(t.a) + dy * Math.cos(t.a)); VK.beam(g.fxm, { x: m.x, y: m.y, angle: t.a, len: t.len, w: t.w, el: m.def.element || 'lightning', dur: .35 }); if (along > 0 && along < t.len && side < t.w) hitPlayer(g, m, dm, { element: m.def.element }); }
      else { const d = Math.hypot(p.x - m.x, p.y - m.y), ang = Math.atan2(p.y - m.y, p.x - m.x) - t.a; VK.slash(g.fxm, { x: m.x, y: m.y, angle: t.a, r: t.r, arc: t.arc, el: m.def.element || 'physical', hits: 1 }); if (d < t.r + 8 && Math.abs(Math.atan2(Math.sin(ang), Math.cos(ang))) < t.arc / 2) hitPlayer(g, m, dm, { element: m.def.element }); }
  }
}

// --- group & survival behaviour (WP2) --------------------------------------------------------------------------------
/** first-aggro shout: pack mates (and same-faction neighbours) wake up and turn on the player after their own reaction delay */
export function callForHelp(g, m) {
  if (m.boss || m.ally || m.doppel || m.arena) return; let n = 0;
  for (const o of g.monsters) {
    if (o === m || o.dead || o.aggro || o.boss || o.ally || o.arena || o.doppel) continue;
    const same = m.pack != null && o.pack === m.pack, fac = !same && m.def.faction && o.def.faction === m.def.faction;
    const d = Math.hypot(o.x - m.x, o.y - m.y); if (!(same ? d < 220 : fac && d < 100)) continue;
    o.aggro = true; o.react = 0.25 + n * 0.06; o.atkCd = Math.max(o.atkCd, 0.5 + n * 0.1); o.alerted = true; n++; if (n >= 8) break;
  }
  if (n) { g.floatText(m.x, m.y - m.h - 8, '!', '#ffd84a', 1.3); m.shouted = (m.shouted || 0) + 1; g.packAlerts = (g.packAlerts || 0) + 1; }
  return n;
}
const NO_RETREAT = new Set(['tank', 'swarm']);
function lowHpRetreat(g, m) {
  if (m.retreated || m.boss || m.ally || m.arena || m.rank === 'miniboss' || NO_RETREAT.has(m.def.ai) || !m.aggro) return false;
  if (m.hp / m.maxHp > MAI.retreatHpFrac(m)) return false; const p = g.player; return Math.hypot(p.x - m.x, p.y - m.y) > 24;   // cornered monsters fight on
}
export function startRetreat(g, m, dur) {
  m.retreatT = dur; m.retreated = true; m.tele = null; m.state = 'idle'; m.retreatHp = m.hp;
  if (!m.panic) { g.floatText(m.x, m.y - m.h - 8, g.lang === 'th' ? 'ถอย!' : 'RETREAT', '#9ad0ff', 1.0); callForHelp(g, m); }
}
function retreatStep(g, m, dt, sp, face) {
  const p = g.player; m.retreatT -= dt; m.anim = 'walk';
  let gx = m.home.x, gy = m.home.y; const mate = m.alphaOf && !m.alphaOf.dead ? m.alphaOf : null; if (mate) { gx = mate.x; gy = mate.y; }
  else if (!m.panic) { const cv = MAI.findCover(g, m, p, 70); if (cv) { gx = cv.x; gy = cv.y; } }                  // no leader to run to: break line of sight behind terrain
  const away = Math.atan2(m.y - p.y, m.x - p.x), atCover = !mate && !m.panic && m.mai?.cover && gx === m.mai.cover.x && Math.hypot(gx - m.x, gy - m.y) < 6, tg = Math.hypot(gx - m.x, gy - m.y) > (mate ? 20 : 6) ? steerTo(g.map, m, gx, gy, g.time) : null;
  if (atCover) { m.anim = 'idle'; face(p.x, p.y); if (m.hp < m.maxHp * 0.5) m.hp = Math.min(m.maxHp, m.hp + m.maxHp * 0.05 * dt); if (m.retreatT <= 0) { m.retreatT = 0; m.panic = false; m.atkCd = Math.max(m.atkCd, 0.8); m.spd *= 1.1; } return; }
  let a = tg ? Math.atan2(tg.y - m.y, tg.x - m.x) : away; if (Math.cos(a - away) < 0 && Math.hypot(p.x - m.x, p.y - m.y) < 70) a = away;   // never run into the player
  tryMove(g.map, m, Math.cos(a) * sp * 1.15 * dt, Math.sin(a) * sp * 1.15 * dt, m.r); face(m.x + Math.cos(a), m.y + Math.sin(a));
  if (!m.panic && m.hp < m.maxHp * 0.45) m.hp = Math.min(m.maxHp, m.hp + m.maxHp * 0.05 * dt);
  if (m.retreatT <= 0) { m.retreatT = 0; m.panic = false; m.atkCd = Math.max(m.atkCd, 0.8); m.spd *= 1.1; }
}
function patrolStep(g, m, dt, sp, face) {
  const P = m.patrol; if (!P.pts.length) return false;
  if (P.wait > 0) { P.wait -= dt; m.anim = 'idle'; return true; }
  const pt = P.pts[P.i], dx = pt.x - m.x, dy = pt.y - m.y, dist = Math.hypot(dx, dy);
  if (dist < 6) { P.i = (P.i + 1) % P.pts.length; P.wait = 1 + (P.i % 3) * 0.7; m.path = null; return true; }
  const tg = steerTo(g.map, m, pt.x, pt.y, g.time, 1.2); if (!tg) { P.i = (P.i + 1) % P.pts.length; return false; }
  const a = Math.atan2(tg.y - m.y, tg.x - m.x); tryMove(g.map, m, Math.cos(a) * sp * 0.5 * dt, Math.sin(a) * sp * 0.5 * dt, m.r); m.anim = 'walk'; face(m.x + Math.cos(a), m.y + Math.sin(a)); return true;
}
/** deterministic patrol loop of 2-3 reachable points around `home` */
export function assignPatrol(g, m, rad = 70) {
  const pts = []; for (let i = 0; i < 3; i++) { const q = floorNear(g.map, m.home.x, m.home.y, rad, g.rnd); if (q) pts.push(q); }
  if (pts.length >= 2) m.patrol = { pts, i: 0, wait: 0.5 }; return !!m.patrol;
}
export { navBeginFrame };
