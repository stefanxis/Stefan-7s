// Boss contribution tracking, grades, personal records and speedrun boards. Pure logic (no DOM, no Math.random): Node-testable.
// A tracker is created when a boss fight starts, fed by game hooks (damage, healing, support, mechanics, part breaks) and finalized on the kill.
import { rng } from '../core/rng.js';

export const GRADES = ['S', 'A', 'B', 'C', 'D'];
export const GRADE_MIN = { S: 85, A: 70, B: 55, C: 40, D: 0 };
export const GRADE_COLOR = { S: '#ffd84a', A: '#7fd05a', B: '#6ab0ff', C: '#c9d1dc', D: '#a08070' };
export const WEIGHTS = { dmg: 0.55, heal: 0.1, support: 0.1, mech: 0.15, parts: 0.1 };

export function parTime(def) { return 120 + 40 * Math.max(1, (def?.phases || []).length); }
export function createTracker(o) { return { bossId: o.bossId, maxHp: o.maxHp || 1, par: o.par || 240, phases: o.phases || 1, parts: o.parts || 0, t: 0, who: {}, taken: 0, perfect: 0, partsBroken: 0, deaths: 0, noHit: true }; }
const slot = (tr, id, name) => tr.who[id] || (tr.who[id] = { id, name: name || id, dmg: 0, heal: 0, support: 0, mech: 0, parts: 0 });
export const addDamage = (tr, id, amt, name) => { if (amt > 0) slot(tr, id, name).dmg += amt; };
export const addHeal = (tr, id, amt, name) => { if (amt > 0) slot(tr, id, name).heal += amt; };
export const addSupport = (tr, id, amt, name) => { if (amt > 0) slot(tr, id, name).support += amt; };
export const addMech = (tr, id, pts, name) => { if (pts > 0) slot(tr, id, name).mech += pts; };
export function addTaken(tr, amt) { if (amt > 0) { tr.taken += amt; tr.noHit = false; } }
export function addPerfect(tr, id, name) { tr.perfect++; addMech(tr, id, 3, name); }
export function addPart(tr, id, name) { tr.partsBroken++; slot(tr, id, name).parts++; addMech(tr, id, 4, name); }

/** Final result. ctx: {time (s), playerId, playerMaxHp}. Returns {participants[], mvp, grade, score, parts:{speed,surv,mech,dmg}, time}. */
export function finalize(tr, ctx) {
  const time = ctx.time ?? tr.t, ids = Object.keys(tr.who); const tot = { dmg: 0, heal: 0, support: 0, mech: 0, parts: 0 };
  for (const id of ids) for (const k in tot) tot[k] += tr.who[id][k];
  let wsum = 0; for (const k in tot) if (tot[k] > 0) wsum += WEIGHTS[k];
  const participants = ids.map(id => { const w = tr.who[id]; let c = 0; for (const k in tot) if (tot[k] > 0) c += WEIGHTS[k] * (w[k] / tot[k]); return { ...w, contrib: wsum > 0 ? Math.round(c / wsum * 1000) / 10 : 0 }; }).sort((a, b) => b.contrib - a.contrib);
  const me = tr.who[ctx.playerId] || { dmg: 0 };
  const speed = 100 * Math.max(0, Math.min(1, (2 * tr.par - time) / tr.par));
  const surv = 100 * Math.max(0, Math.min(1, 1 - tr.taken / Math.max(1, (ctx.playerMaxHp || 1) * 2)));
  const mech = Math.min(100, tr.perfect * 12 + tr.partsBroken * 18 + (tr.noHit ? 30 : 0));
  const dmgShare = tot.dmg > 0 ? 100 * (me.dmg / tot.dmg) : 0;
  const score = Math.round((0.4 * speed + 0.3 * surv + 0.15 * mech + 0.15 * dmgShare) * 10) / 10;
  const grade = GRADES.find(g => score >= GRADE_MIN[g]) || 'D';
  return { bossId: tr.bossId, time: Math.round(time * 10) / 10, par: tr.par, participants, mvp: participants[0]?.id || null, grade, score, parts: { speed: Math.round(speed), surv: Math.round(surv), mech: Math.round(mech), dmg: Math.round(dmgShare) }, taken: Math.round(tr.taken), perfect: tr.perfect, partsBroken: tr.partsBroken, noHit: tr.noHit, totals: tot };
}

/** Personal record book: flags.bossRecords[bossId]. Returns {first, bestTime, bestGrade, bestScore} flags describing what improved. */
export function recordResult(book, res, day = 0) {
  const r = book[res.bossId] || (book[res.bossId] = { kills: 0, bestTime: 0, bestGrade: 'D', bestScore: 0, firstDay: day, noHit: false, history: [] });
  const first = r.kills === 0; r.kills++;
  const out = { first, newTime: !r.bestTime || res.time < r.bestTime, newGrade: GRADES.indexOf(res.grade) < GRADES.indexOf(r.bestGrade) || first, newScore: res.score > r.bestScore };
  if (out.newTime) r.bestTime = res.time; if (out.newGrade) r.bestGrade = res.grade; if (out.newScore) r.bestScore = res.score; if (res.noHit) r.noHit = true;
  r.history = [{ t: res.time, g: res.grade, s: res.score, day }, ...(r.history || [])].slice(0, 5);
  return out;
}
/** Anti-farm: reward factor for a replay kill (first kill pays in full via first-kill bonus). dailyReplays = replay kills already rewarded today. */
export function replayFactor(kills, dailyReplays) { if (dailyReplays >= 5) return 0; return Math.max(0.1, 0.35 * Math.pow(0.88, Math.max(0, kills - 1))); }
export const FIRST_KILL_MUL = 4;

/** Deterministic AI adventurer speedrun board for a boss (seeded by boss id and season). Player entry inserted by time (lower is better). */
export function speedBoard(bossId, season, par, playerTime, playerName, n = 12) {
  const rows = []; for (let i = 0; i < n; i++) { const r = rng('bossboard:' + bossId + ':' + season + ':' + i); rows.push({ id: i, name: 'AI-' + (100 + r.int(0, 899)), time: Math.round(par * (0.45 + r() * r() * 1.4) * 10) / 10 }); }
  if (playerTime > 0) rows.push({ id: -1, name: playerName, time: playerTime, me: true });
  rows.sort((a, b) => a.time - b.time || a.id - b.id); rows.forEach((r, i) => r.rank = i + 1); return rows;
}
