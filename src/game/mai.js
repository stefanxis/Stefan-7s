// Monster tactical AI ("plays like a person"). Pure helpers used by game/monsters.js; every random draw goes through g.rnd (seeded),
// never an unseeded generator, so a run is reproducible. Fairness rules that are NEVER relaxed here:
//   * every attack keeps a visible telegraph and a wind-up of at least MIN_WINDUP seconds (combos are separate telegraphed attacks);
//   * damage numbers are never scaled by "skill": rank only buys better decisions (positioning, timing, move choice);
//   * a monster aims at where its target stood when the wind-up began (no input prediction);
//   * at most `tokens` monsters of one role may be winding up on the same target at the same time.
import { tryMove, hasLOS, blocked, TS } from './worldgen.js';
import { steerTo } from './nav.js';

export const MIN_WINDUP = 0.4;
export const RANK_SKILL = { normal: 0.28, elite: 0.55, champion: 0.8, miniboss: 0.9, boss: 1 };
const TAU = Math.PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; return d; };

/** archetype table: role decides spacing/target preference; numbers are fractions of the attack range unless noted */
export const PROF = {
  melee: { role: 'front', lo: 0, hover: 14, strafe: 0.55, lowW: 0.5, combo: 0.20, retreat: 0.22, maxCombo: 2 },
  swarm: { role: 'front', lo: 0, hover: 0, strafe: 0.3, lowW: 0.3, combo: 0, retreat: 0, maxCombo: 0, tokens: 3 },
  tank: { role: 'front', lo: 0, hover: 0, strafe: 0.2, lowW: 0.1, combo: 0.1, retreat: 0, maxCombo: 1 },
  charger: { role: 'assassin', lo: 0.5, hi: 0.85, strafe: 0.8, lowW: 0.95, combo: 0.3, retreat: 0.26, maxCombo: 2 },
  ranged: { role: 'back', lo: 0.5, hi: 0.8, strafe: 0.6, lowW: 0.9, combo: 0.2, retreat: 0.35, maxCombo: 2 },
  caster: { role: 'back', lo: 0.55, hi: 0.85, strafe: 0.35, lowW: 0.8, combo: 0.12, retreat: 0.35, maxCombo: 1 },
};
export const SUMMONERS = new Set(['sun_cultist', 'swamp_hag', 'death_acolyte', 'mad_scholar']);
export function archOf(m, ai) {
  if (m.doppel) return ai && (ai.proj || ai.beam || ai.zone) ? 'ranged' : 'melee';
  return PROF[m.def.ai] ? m.def.ai : 'melee';
}
/** per-monster tactical state (lazy, seeded) */
export function mst(g, m) {
  let s = m.mai; if (s) return s;
  const base = RANK_SKILL[m.rank] ?? 0.28, sk = clamp(base + (g.rnd() - 0.5) * 0.24, 0.05, 1);
  s = m.mai = { id: g._maiN = (g._maiN || 0) + 1, skill: sk, side: g.rnd() < 0.5 ? -1 : 1, strafeT: 0.6 + g.rnd() * 1.4, tgt: null, tgtUntil: 0, last: '', comboN: 0, chain: null, stuck: 0, lx: m.x, ly: m.y, lt: 0, cover: null, coverT: -9, backT: 0, lastPunish: -9, sumT: 6 + g.rnd() * 10, slot: g.rnd() * TAU };
  return s;
}

// --- per-frame cache: spatial grid, wind-up tokens, engaged pack lists, player read -----------------------------------
const CELL = 32, ck = (x, y) => ((x / CELL) | 0) * 8192 + ((y / CELL) | 0);
export function maiBeginFrame(g) { g._maiFrame = (g._maiFrame || 0) + 1; }
export function frame(g) {
  const key = g._maiFrame ?? g.time, L = g.monsters; let F = g._maiF;
  if (F && F.key === key && F.L === L && F.n === L.length && F.t === g.time) return F;
  const src = (g.activeMonsters && g.activeMonsters()) || L, grid = new Map(), wind = new Map(), eng = new Map();
  for (const o of src) {
    if (o.dead || o.ally) continue;
    const k = ck(o.x, o.y); let c = grid.get(k); if (!c) grid.set(k, c = []); c.push(o);
    if (o.boss) continue; const T = o.mt || g.player;
    if (o.state === 'windup') { let w = wind.get(T); if (!w) wind.set(T, w = { front: 0, back: 0 }); (PROF[o.def.ai]?.role === 'back' ? (w.back++) : (w.front++)); }
    if (o.aggro) { let e = eng.get(T); if (!e) eng.set(T, e = []); e.push(o); }
  }
  F = g._maiF = { key, L, n: L.length, t: g.time, grid, wind, eng, read: readPlayer(g), cover: 3 };
  return F;
}
/** what a human opponent would notice about the player right now */
export function readPlayer(g) {
  const p = g.player, d = p.dodgeAge ?? 9, sta = p.sta ?? 100, now = g.time || 0, R = g._maiPR || (g._maiPR = { x: p.x, y: p.y, t: now, v: 0 });
  if (now - R.t >= 0.2) { R.v = Math.hypot(p.x - R.x, p.y - R.y) / Math.max(0.05, now - R.t); R.x = p.x; R.y = p.y; R.t = now; }
  const dashing = (p.iframes || 0) > 0.02 || (p.dodgeT || 0) > 0, spent = sta < 25;                   // no stamina = no dodge
  const swinging = (p.atkT || 0) > 0.05 || (p.castLock || 0) > 0.1 || (p.animLock || 0) > 0.12 || (p.castT || 0) > 0;
  const recovering = !dashing && d > 0.2 && d < 0.8;                                                 // just spent a dodge: next one is not instant
  return { dashing, recovering, spent, swinging, moving: R.v > 20, still: R.v < 8, speed: R.v, vulnerable: !dashing && (recovering || spent || swinging), hpPct: p.maxHp ? p.hp / p.maxHp : 1, aim: p.aim };
}
function neighbours(F, x, y, fn) { const cx = (x / CELL) | 0, cy = (y / CELL) | 0; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const c = F.grid.get((cx + i) * 8192 + (cy + j)); if (c) for (const o of c) fn(o); } }

// --- target selection ----------------------------------------------------------------------------------------------------
/** score one candidate: closer, weaker and already-focused targets win; the current target is sticky */
export function scoreTarget(m, c, d, reach, opt = {}) {
  const P = PROF[m.def.ai] || PROF.melee, sk = m.mai?.skill ?? 0.3, hp = clamp((c.hp ?? 1) / (c.maxHp || c.hp || 1), 0, 1);
  let s = 1 - d / Math.max(60, reach);
  s += (1 - hp) * P.lowW * (0.6 + sk);
  if (opt.player) s += 0.12;
  if (opt.focus === c) s += 0.35 * (0.4 + sk);
  if (opt.cur === c) s += 0.25;
  return s;
}
export function pickTarget(g, m) {
  const p = g.player; if (m.teamTarget && !m.teamTarget.dead) return m.mt = m.teamTarget;
  if (g.arena || m.arena) return m.mt = p;
  const mins = g.minions; if (!mins || !mins.length) return m.mt = p;
  const s = mst(g, m); if (s.tgt && !s.tgt.dead && g.time < s.tgtUntil) return m.mt = s.tgt;
  const reach = (m.def.aggro || 120) * 1.3, pk = m.pack ?? 'x', FO = g._maiFocus || (g._maiFocus = {}), f = FO[pk], focus = f && g.time < f.until && !f.t.dead ? f.t : null;
  let best = p, bs = p.dead ? -9 : scoreTarget(m, p, Math.hypot(p.x - m.x, p.y - m.y), reach, { player: true, focus, cur: s.tgt });
  for (const c of mins) { if (c.dead || c.teamAlly || c.invuln || (c.spawnT || 0) > 0) continue; const d = Math.hypot(c.x - m.x, c.y - m.y); if (d > reach) continue; const sc = scoreTarget(m, c, d, reach, { focus, cur: s.tgt }); if (sc > bs) { bs = sc; best = c; } }
  s.tgt = best; s.tgtUntil = g.time + 1.1 + g.rnd() * 1.1; if (!focus || focus !== best && g.rnd() < 0.3) FO[pk] = { t: best, until: g.time + 3 };
  return m.mt = best;
}

// --- attack tokens & timing --------------------------------------------------------------------------------------------------
function tokensOf(m, s) { const P = PROF[m.def.ai] || PROF.melee; return P.tokens || (s.skill >= 0.78 ? 3 : 2); }
/** may this monster start its wind-up now? (cooldown, range, taking turns, not into a dodge, early punish) */
export function gate(g, m, ai, T, dd, sees, F = frame(g)) {
  const s = mst(g, m), rd = F.read;
  if (!sees || dd > ai.range || T.dead || g.safe) return false;
  if (m.atkCd > 0) {
    if (T === g.player && s.skill > 0.3 && m.atkCd < 0.55 && rd.vulnerable && g.time - s.lastPunish > 1.4 + s.skill) { s.lastPunish = g.time; m.atkCd = 0; m.punish = (m.punish || 0) + 1; }
    else return false;
  }
  if (T === g.player && rd.dashing && s.skill > 0.4 && !m.tauntT) return false;                       // never swing into an active dodge: wait for it to end
  const w = F.wind.get(T), grp = (PROF[m.def.ai]?.role === 'back') ? 'back' : 'front';
  if (w && w[grp] >= tokensOf(m, s)) return false;                                                   // others are already attacking: take your turn
  return true;
}
export function noteWindup(g, m, T) { const F = frame(g); let w = F.wind.get(T); if (!w) F.wind.set(T, w = { front: 0, back: 0 }); (PROF[m.def.ai]?.role === 'back' ? w.back++ : w.front++); }

// --- move variants (what a person would mix up) -------------------------------------------------------------------------------------
const wu = (base, k) => Math.max(MIN_WINDUP, base.windup * k);
function variants(m, base, ctx) {
  const { dd, rd, sk } = ctx, arch = ctx.arch, out = [{ id: 'base', w: 1, ai: base }];
  const add = (id, w, patch) => { if (w > 0) out.push({ id, w, ai: { ...base, ...patch, id } }); };
  switch (arch) {
    case 'melee':
      add('heavy', (0.2 + 0.45 * sk + (rd.vulnerable ? 0.7 : 0)) * (dd <= base.range + 4 ? 1 : 0), { windup: wu(base, 1.4), dmg: base.dmg * 1.55, range: base.range + 4, cone: 1.1, rec: base.rec * 1.25, cd: base.cd * 1.1 });
      add('thrust', (dd > base.range * 0.8 ? 0.7 : 0.12) + 0.3 * sk, { windup: wu(base, 0.95), range: base.range * 1.28, cone: 0.5, dmg: base.dmg * 1.05 });
      add('sweep', 0.12 + (rd.moving ? 0.3 : 0) + 0.2 * sk, { windup: wu(base, 1.1), range: base.range * 0.92, cone: 2.5, dmg: base.dmg * 0.85 });
      break;
    case 'swarm': if (dd > 22 && dd < 52 && sk > 0.2) add('pounce', 0.45, { windup: 0.5, range: 54, dash: true, dmg: 0.75, rec: 0.55, cd: 1.3, dashT: 0.26 }); break;
    case 'tank': add('slam', dd < base.range ? 0.55 + 0.2 * sk : 0, { windup: wu(base, 1.1), range: base.range + 6, self: true, radius: base.range + 14, dmg: base.dmg * 0.9, rec: base.rec, cd: base.cd }); break;
    case 'charger':
      if (dd < 34) add('slash', 3, { windup: 0.5, range: 24, dash: false, cone: 1.4, dmg: 0.85, rec: 0.5, cd: 1.2 });
      add('longdash', dd > 78 ? 0.5 : 0.1, { windup: wu(base, 1.1), range: base.range * 1.2, dmg: base.dmg * 1.2, dashT: 0.5 });
      break;
    case 'ranged':
      add('volley', 0.3 + 0.5 * sk + (rd.moving ? 0.2 : 0), { windup: wu(base, 1.2), count: 3, spread: 0.26, volley: true, dmg: base.dmg * 0.75, cd: base.cd * 1.15 });
      add('snipe', (rd.still ? 0.6 : 0.1) + 0.3 * sk, { windup: wu(base, 1.45) + 0.1, range: base.range * 1.2, speed: 190, dmg: base.dmg * 1.5, cd: base.cd * 1.2, rec: base.rec * 1.2 });
      break;
    case 'caster':
      add('rain', 0.25 + 0.45 * sk, { windup: wu(base, 0.95) + 0.1, rain: 2 });
      add('nova', dd < 62 ? 1.6 : 0, { windup: 0.8, range: 62, zone: false, self: true, radius: 50, dmg: base.dmg * 0.8, rec: 0.55, cd: base.cd * 0.9 });
      if (SUMMONERS.has(m.def.id) && ctx.canSummon) add('summon', 2.5, { windup: 1.0, range: base.range, zone: false, summon: true, dmg: 0, rec: 0.7, cd: base.cd });
      break;
  }
  return out;
}
export function chooseMove(g, m, base, T, dd, F = frame(g)) {
  if (m.doppel) return base;
  const s = mst(g, m), arch = archOf(m, base), canSummon = m.sumCd === undefined || g.time >= m.sumCd;
  const V = variants(m, base, { dd, rd: F.read, sk: s.skill, arch, canSummon });
  if (V.length === 1) return V[0].ai;
  let tot = 0; for (const v of V) { v.k = v.w * (v.id === s.last ? 0.4 : 1) * (s.chain && s.chain.includes(v.id) ? 3 : 1); tot += v.k; }
  let r = g.rnd() * tot, pick = V[0]; for (const v of V) { r -= v.k; if (r <= 0) { pick = v; break; } }
  s.last = pick.id; s.chain = null; return pick.ai;
}
/** windup length with human timing jitter; never below the readable floor */
export function windupFor(g, m, ai) {
  const s = mst(g, m), jit = 0.94 + g.rnd() * 0.2, rank = m.rank === 'normal' ? 1 : 0.92;
  return Math.max(MIN_WINDUP, ai.windup * rank * jit);
}
/** feint: a skilled monster sometimes holds a full telegraph for a moment (bait for panic dodges); at most 0.35 s extra, telegraph stays visible */
export function rollFeint(g, m, ai) { const s = mst(g, m); if (s.skill > 0.5 && !ai.dash && !s.comboNow && g.rnd() < 0.2 * s.skill) return 0.18 + g.rnd() * 0.17; return 0; }
/** after an attack resolves: maybe chain a quick second one, else a normal (jittered) cooldown */
export function afterAttack(g, m, ai, F = frame(g)) {
  const s = mst(g, m), P = PROF[m.def.ai] || PROF.melee, rd = F.read, id = ai.id || 'base';
  const prob = P.combo * (0.4 + 1.2 * s.skill) * (rd.vulnerable ? 1.6 : 1);
  if (!m.doppel && s.comboN < P.maxCombo && m.hp / m.maxHp > 0.3 && g.rnd() < prob) {
    s.comboN++; s.comboNow = true; m.combo = true; m.atkCd = 0.22 + g.rnd() * 0.18;
    s.chain = m.def.ai === 'charger' ? ['slash'] : m.def.ai === 'melee' ? (id === 'thrust' ? ['heavy', 'sweep'] : ['thrust', 'heavy']) : m.def.ai === 'ranged' ? ['volley', 'base'] : m.def.ai === 'caster' ? ['rain'] : null;
    return;
  }
  s.comboN = 0; s.comboNow = false; m.combo = false; m.atkCd = ai.cd * (0.8 + g.rnd() * 0.5) + g.rnd() * 0.35 * (1 - 0.6 * s.skill);
}

// --- movement -------------------------------------------------------------------------------------------------------------------
function walk(g, m, ang, spd, dt) { const x = m.x, y = m.y; tryMove(g.map, m, Math.cos(ang) * spd * dt, Math.sin(ang) * spd * dt, m.r); return Math.abs(m.x - x) + Math.abs(m.y - y); }
function navAngle(g, m, tx, ty) {
  const a = Math.atan2(ty - m.y, tx - m.x), nav = steerTo(g.map, m, tx, ty, g.time), wa = nav && !nav.direct ? Math.atan2(nav.y - m.y, nav.x - m.x) : a;
  for (const off of [0, 0.5, -0.5, 1, -1, 1.6, -1.6]) { const aa = wa + off, nx = m.x + Math.cos(aa) * 6, ny = m.y + Math.sin(aa) * 6; if (hasLOS(g.map, m.x, m.y, nx, ny)) return aa; }
  return wa;
}
/** a position out of the target's sight within `maxD` of the monster (cached 1.5 s, budgeted per frame) */
export function findCover(g, m, T, maxR = 60, F = frame(g)) {
  const s = mst(g, m); if (s.cover && g.time < s.coverT + 1.5) return s.cover;
  if (F.cover <= 0) return s.cover; F.cover--; s.coverT = g.time; let best = null, bd = 1e9;
  for (let k = 0; k < 16; k++) for (const r of [20, 40, maxR]) {
    const a = k * TAU / 16 + s.slot * 0.03, x = m.x + Math.cos(a) * r, y = m.y + Math.sin(a) * r;
    if (blocked(g.map, x, y, m.r) || !hasLOS(g.map, m.x, m.y, x, y) || hasLOS(g.map, x, y, T.x, T.y)) continue;
    const d = r + (Math.hypot(x - T.x, y - T.y) < 30 ? 50 : 0); if (d < bd) { bd = d; best = { x, y }; }
  }
  return s.cover = best;
}
/** no line of sight to the target: a floor spot at casting distance (lo..hi) from which the target is visible, nearest to the monster (cached 1 s) */
export function findShotSpot(g, m, T, lo, hi) {
  const s = mst(g, m); if (s.shot && g.time < s.shotT + 1 && Math.hypot(T.x - s.shotFor.x, T.y - s.shotFor.y) < 24) return s.shot;
  s.shotT = g.time; s.shotFor = { x: T.x, y: T.y }; let best = null, bd = 1e9;
  for (let k = 0; k < 24; k++) for (const f of [0.5, 0.8, 1]) {
    const a = k * TAU / 24, r = lo + (hi - lo) * f, x = T.x + Math.cos(a) * r, y = T.y + Math.sin(a) * r;
    if (blocked(g.map, x, y, m.r) || !hasLOS(g.map, T.x, T.y, x, y)) continue; const d = Math.hypot(x - m.x, y - m.y); if (d < bd) { bd = d; best = { x, y }; }
  }
  return s.shot = best;
}
/** slot bearing around the target so a pack surrounds instead of queueing: rear first, then alternating flanks */
export function slotBearing(g, m, T, F = frame(g)) {
  const s = mst(g, m), e = F.eng.get(T); let i = 0, n = 1;
  if (e) for (const o of e) { if (o === m || o.dead || o.def.ai === 'ranged' || o.def.ai === 'caster') continue; n++; if (o.mai && o.mai.id < s.id) i++; }
  const base = T === g.player && g.player.aim != null ? g.player.aim + Math.PI : Math.atan2(m.y - T.y, m.x - T.x);
  if (n < 2) return { a: Math.atan2(m.y - T.y, m.x - T.x), n, i };
  const k = Math.ceil(i / 2) * (i % 2 ? 1 : -1), step = TAU / (n + 0.5);
  return { a: base + k * step, n, i };
}
/** one frame of aggro movement. returns the (sampled) distance to the target */
export function move(g, m, T, ai, dt, sp, face, F = frame(g)) {
  const s = mst(g, m), arch = archOf(m, ai), P = PROF[arch], sk = s.skill, rd = F.read, isP = T === g.player;
  m.react -= dt; if (m.react <= 0 || m.tx == null || m.ty == null) { m.react = 0.22 - 0.05 * sk; m.tx = T.x; m.ty = T.y; }   // reaction delay: the target is sampled, never predicted
  const tx = m.tx, ty = m.ty, dx = tx - m.x, dy = ty - m.y, dd = Math.hypot(dx, dy), toT = Math.atan2(dy, dx);
  s.strafeT -= dt; s.backT -= dt;
  if (s.strafeT <= 0) { s.strafeT = 0.9 + g.rnd() * 1.6; const aimSide = isP && rd.aim != null ? Math.sign(angDiff(Math.atan2(m.y - T.y, m.x - T.x), rd.aim)) || 1 : 0; s.side = aimSide && g.rnd() < sk ? aimSide : (g.rnd() < 0.5 ? -1 : 1); }   // smart side: circle toward the player's back
  const tan = toT + s.side * Math.PI / 2, ready = m.atkCd <= 0.45;
  let ang = null, mul = 1, mode = 'idle';
  const goto = (x, y, k = 1) => { ang = navAngle(g, m, x, y); mul = k; };
  if (arch === 'ranged' || arch === 'caster') {
    const lo = ai.range * P.lo, hi = ai.range * P.hi, los = hasLOS(g.map, m.x, m.y, T.x, T.y);
    if (dd < lo) { mode = 'kite'; ang = toT + Math.PI + s.side * 0.55; mul = 1 + 0.1 * sk; if (s.stuck > 0.35) { mode = 'cornered'; ang = tan; mul = 0.9; } }
    else if (dd > hi || !los) { mode = 'approach'; const sp0 = !los ? findShotSpot(g, m, T, lo, hi) : null; if (sp0) { mode = 'reposition'; goto(sp0.x, sp0.y); } else goto(tx, ty); }
    else if (!ready && sk > 0.45 && m.atkCd > 1.0 && (m.def.ai === 'ranged' || m.rank !== 'normal') && findCover(g, m, T, 60, F)) { mode = 'cover'; const c = s.cover; if (Math.hypot(c.x - m.x, c.y - m.y) > 4) goto(c.x, c.y, 0.9); else { ang = null; mode = 'hide'; } }
    else { mode = 'strafe'; ang = tan; mul = P.strafe * (0.6 + 0.6 * sk); }
  } else if (arch === 'charger') {
    const lo = ai.range * P.lo, hi = ai.range * P.hi;
    if (dd < lo * 0.6) { mode = 'back'; ang = toT + Math.PI + s.side * 0.4; mul = 0.8; }
    else if (dd > hi) { const sl = isP ? slotBearing(g, m, T, F) : null; mode = 'stalk'; if (sl && sk > 0.35) goto(tx + Math.cos(sl.a) * hi * 0.9, ty + Math.sin(sl.a) * hi * 0.9); else goto(tx, ty); }
    else { mode = 'circle'; ang = tan; mul = P.strafe * (0.7 + 0.4 * sk); }
  } else {                                                                                            // frontline: melee / swarm / tank
    const reach = ai.range, want = reach * 0.8;
    if (arch === 'tank' || arch === 'swarm') {
      if (dd > want * 0.9) { const sl = arch === 'swarm' && isP && dd < 150 && sk > 0.2 ? slotBearing(g, m, T, F) : null; mode = 'press'; if (sl && sl.n > 1) goto(tx + Math.cos(sl.a) * want * 0.8, ty + Math.sin(sl.a) * want * 0.8); else goto(tx, ty); }
      else { mode = 'hold'; if (arch === 'swarm' && !ready) { ang = tan; mul = P.strafe; } }
    } else if (dd > reach + 30) {
      mode = 'flank'; const sl = isP && sk > 0.3 && dd < 220 ? slotBearing(g, m, T, F) : null;
      if (sl && sl.n > 1) goto(tx + Math.cos(sl.a) * want, ty + Math.sin(sl.a) * want); else goto(tx, ty);
    } else if (ready || rd.vulnerable) { mode = 'engage'; if (dd > want * 0.9) goto(tx, ty); }
    else if (isP && rd.swinging && dd < reach + 26 && sk > 0.3 && s.backT <= 0 && g.rnd() < 0.5 * sk * dt * 6) { s.backT = 0.35; }
    else if (s.backT > 0) { mode = 'whiff-bait'; ang = toT + Math.PI + s.side * 0.3; mul = 0.9; }
    else { const hoverR = reach + P.hover * (0.6 + sk * 0.8); if (dd < hoverR - 4) { mode = 'space'; ang = toT + Math.PI + s.side * 0.5; mul = 0.6; } else if (dd > hoverR + 14) { mode = 'close'; goto(tx, ty, 0.9); } else { mode = 'strafe'; ang = tan; mul = P.strafe * (0.6 + 0.6 * sk); } }
  }
  if (ang != null) {
    let moved = walk(g, m, ang, sp * mul, dt); m.anim = 'walk';
    if (moved < sp * mul * dt * 0.25 && s.stuck > 0.25 && (mode === 'reposition' || mode === 'approach')) for (const off of [0.7, -0.7, 1.4, -1.4, 2.2, -2.2]) { moved = walk(g, m, ang + off, sp * mul, dt); if (moved > sp * mul * dt * 0.25) { ang += off; break; } }   // clipped a wall corner: slide off it face(m.x + Math.cos(ang), m.y + Math.sin(ang));
    if (mode !== 'approach' && mode !== 'press' && mode !== 'flank' && mode !== 'stalk' && mode !== 'close' && (mode === 'kite' || mode === 'strafe' || mode === 'circle' || mode === 'back' || mode === 'space')) face(tx, ty);
    s.lt += dt; if (s.lt >= 0.3) { s.stuck = moved < sp * mul * dt * 0.25 ? s.stuck + s.lt : 0; if (s.stuck > 0.5) { s.side = -s.side; } s.lt = 0; }
  } else { m.anim = 'idle'; face(tx, ty); }
  m.tac = mode;
  // soft spacing from neighbours (grid lookup instead of scanning every monster)
  neighbours(F, m.x, m.y, o => { if (o === m || o.boss) return; const ex = m.x - o.x, ey = m.y - o.y, dist = Math.hypot(ex, ey), need = m.r + o.r + 2; if (dist < need && dist > 0.1) tryMove(g.map, m, ex / dist * 22 * dt, ey / dist * 22 * dt, m.r); });
  return dd;
}

// --- retreat -------------------------------------------------------------------------------------------------------------------------
export function retreatHpFrac(m) { const P = PROF[m.def.ai] || PROF.melee; if (!P.retreat) return 0; const s = m.mai; return P.retreat * (0.85 + 0.35 * (s ? s.skill : 0.3)); }

// --- bosses --------------------------------------------------------------------------------------------------------------------------
const bossRange = a => a.kind === 'slam' ? (a.radius || 60) : a.kind === 'melee' ? (a.radius || a.len || 50) : 999;
/** weighted boss move choice: melee when close, ranged/zone when far, no immediate repeat, summons rationed */
export function bossPick(g, m, list, d, F = frame(g)) {
  const rd = F.read; let tot = 0; const ws = list.map(a => {
    let w = 1; const close = d < bossRange(a) + 36;
    if (a.kind === 'melee' || a.kind === 'slam') w *= close ? 2.4 : (d > 120 ? 0.4 : 1); else if (a.kind === 'projectile' || a.kind === 'barrage') w *= d > 100 ? 1.9 : (rd.still ? 1.2 : 0.8);
    else if (a.kind === 'summon') w *= (m.summoned?.filter(q => !q.dead).length || 0) > 4 ? 0 : 0.6;
    if (m.lastAtkId === a.id) w *= 0.25; if (rd.vulnerable && (a.kind === 'slam' || a.kind === 'melee') && close) w *= 1.4;
    tot += w; return w;
  });
  if (tot <= 0) return list[Math.floor(g.rnd() * list.length)];
  let r = g.rnd() * tot; for (let i = 0; i < list.length; i++) { r -= ws[i]; if (r <= 0) return list[i]; } return list[list.length - 1];
}
/** boss cooldown after an attack: phases tighten it, a read of the player can chain a quick follow-up (still a full telegraph) */
export function bossCooldown(g, m, atk, F = frame(g)) {
  const rd = F.read, phase = m.phase || 0, tier = m.tier || 0;
  const chain = clamp(0.1 + 0.09 * phase + 0.05 * tier + (rd.vulnerable ? 0.12 : 0), 0, 0.5);
  if (!m.enraged && (m.comboN || 0) < 2 && g.rnd() < chain) { m.comboN = (m.comboN || 0) + 1; return 0.6 + g.rnd() * 0.3; }
  m.comboN = 0; return (atk.cd || 2) * (m.enraged ? 0.75 : 1) * (1.04 - 0.06 * Math.min(2, phase)) * (0.9 + g.rnd() * 0.25);
}

/** hostile projectile meets a summon standing in its path (only when the shooter chose a summon as its target) */
export function projectileHitsMinion(g, pr) {
  const src = pr.src; if (!src || !src.mt || src.mt === g.player || !g.teamStrike) return false;
  for (const c of g.minions) { if (c.dead || c.teamAlly || c.invuln) continue; if (Math.hypot(c.x - pr.x, c.y - pr.y) < (c.r || 6) + 4) { g.teamStrike(src, c, pr.dmg * 0.7, { element: pr.el, kind: 'projectile', magic: pr.el !== 'physical' }); return true; } }
  return false;
}
