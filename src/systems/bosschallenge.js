// Boss challenge modes: time attack, gauntlet, no-hit, endless boss rush. Pure state machine (the game drives it each frame).
import { rng, hashStr } from '../core/rng.js';
import { MODIFIERS, MODIFIER_IDS } from './dungeon.js';

export const CHALLENGE_MODES = {
  timeattack: { id: 'timeattack', name: { en: 'Time Attack', th: 'แข่งเวลา' }, desc: { en: 'Defeat the boss before the clock runs out. Faster is better.', th: 'พิชิตบอสก่อนเวลาหมด ยิ่งเร็วยิ่งดี' }, reward: 1.3 },
  gauntlet: { id: 'gauntlet', name: { en: 'Gauntlet', th: 'กลุ่มบอสติดต่อ' }, desc: { en: 'Three bosses back to back. Only a sliver of health returns between fights.', th: 'บอสสามตัวติดกัน ระหว่างสู้ฟื้นเลือดเพียงเล็กน้อย' }, reward: 2, count: 3 },
  nohit: { id: 'nohit', name: { en: 'No-Hit', th: 'ห้ามโดนตี' }, desc: { en: 'A single hit ends the attempt. Dodge everything.', th: 'โดนครั้งเดียวจบทันที หลบให้หมด' }, reward: 2.5 },
  endless: { id: 'endless', name: { en: 'Endless Rush', th: 'บอสไม่รู้จบ' }, desc: { en: 'Bosses keep coming, each stronger. Survive as long as you can.', th: 'บอสมาเรื่อยๆ แข็งแกร่งขึ้นเรื่อยๆ รอดให้นานที่สุด' }, reward: 1.6 },
};
export const CHALLENGE_IDS = Object.keys(CHALLENGE_MODES);
export const RESTRICTIONS = { noPotion: { name: { en: 'No potions', th: 'ห้ามใช้ยา' }, bonus: 0.25 }, noSin: { name: { en: 'No sin skills', th: 'ห้ามสกิลบาป' }, bonus: 0.2 } };

/** Time limit (s) for a boss by time attack. */
export const timeLimit = (par, mode) => mode === 'timeattack' ? Math.round(par * 1.0) : mode === 'gauntlet' ? Math.round(par * 2.2) : 0;
/** Gauntlet order: starts at bossId, then the closest-level other bosses (deterministic). */
export function gauntletOrder(bossId, bosses, n = 3) {
  const b = bosses.find(x => x.id === bossId) || bosses[0]; if (!b) return [bossId]; const rest = bosses.filter(x => x.id !== b.id).sort((p, q) => Math.abs(p.lvl - b.lvl) - Math.abs(q.lvl - b.lvl) || (p.id < q.id ? -1 : 1));
  return [b.id, ...rest.slice(0, n - 1).map(x => x.id)].slice(0, n);
}
/** Pick `n` random-modifier ids for a challenge (seeded). Only monster-side modifiers (applies to the boss). */
export function randomMods(seed, n = 2) { const r = rng(hashStr('bcmods:' + seed)); const pool = MODIFIER_IDS.filter(id => MODIFIERS[id].mon && !MODIFIERS[id].mon.extra); const out = []; while (out.length < n && pool.length) out.push(pool.splice(r.int(0, pool.length - 1), 1)[0]); return out; }
export const endlessScale = i => ({ hp: 1 + 0.35 * i, atk: 1 + 0.15 * i, reward: 1 + 0.2 * i });

/** createChallenge({mode, bossId, bosses, par, mods[], restrict[]}) */
export function createChallenge(o) {
  const mode = CHALLENGE_MODES[o.mode]; if (!mode) throw new Error('bad challenge mode');
  const queue = o.mode === 'gauntlet' ? gauntletOrder(o.bossId, o.bosses, mode.count) : [o.bossId];
  const bonus = (o.restrict || []).reduce((s, k) => s + (RESTRICTIONS[k]?.bonus || 0), 0) + (o.mods || []).length * 0.15;
  return { mode: o.mode, queue, idx: 0, t: 0, fightT: 0, limit: timeLimit(o.par, o.mode), mods: o.mods || [], restrict: o.restrict || [], hits: 0, failed: null, done: false, kills: [], bonus, score: 0, hpCarry: o.mode === 'gauntlet' };
}
export function tick(ch, dt) { if (ch.done) return ch; ch.t += dt; ch.fightT += dt; if (ch.limit && ch.fightT > ch.limit) { ch.failed = 'time'; ch.done = true; } return ch; }
export function onPlayerHit(ch) { if (ch.done) return ch; ch.hits++; if (ch.mode === 'nohit') { ch.failed = 'hit'; ch.done = true; } return ch; }
export function onPlayerDeath(ch) { if (!ch.done) { ch.failed = 'death'; ch.done = true; } return ch; }
/** Boss defeated. Returns {next: bossId|null, done}. For endless, the queue is unbounded. */
export function onBossDown(ch, bossId) {
  ch.kills.push({ id: bossId, time: Math.round(ch.fightT * 10) / 10 }); ch.score += 1;
  if (ch.mode === 'endless') { ch.fightT = 0; ch.idx++; return { next: 'cycle', done: false }; }
  ch.idx++; if (ch.idx >= ch.queue.length) { ch.done = true; return { next: null, done: true }; }
  ch.fightT = 0; return { next: ch.queue[ch.idx], done: false };
}
/** Rewards for the finished challenge: gold and arena tokens. refLvl = boss level. */
export function rewardOf(ch, refLvl) {
  const m = CHALLENGE_MODES[ch.mode], won = !ch.failed && ch.done, n = ch.kills.length;
  const base = refLvl * 90 * n, gold = Math.round(base * m.reward * (1 + ch.bonus) * (won ? 1 : 0.35)), tokens = Math.max(0, Math.round((n * 2 + (won ? 3 : 0)) * m.reward * (1 + ch.bonus)));
  return { gold, tokens, won, kills: n };
}
/** Personal records: book[mode+':'+bossId] = {best time (timeattack/nohit/gauntlet), bestKills (endless), runs}. Returns what improved. */
export function recordChallenge(book, ch) {
  const key = ch.mode + ':' + ch.queue[0], r = book[key] || (book[key] = { runs: 0, wins: 0, bestTime: 0, bestKills: 0 }); r.runs++;
  const total = ch.kills.reduce((s, k) => s + k.time, 0); let out = { newTime: false, newKills: false };
  if (ch.mode === 'endless') { if (ch.kills.length > r.bestKills) { r.bestKills = ch.kills.length; out.newKills = true; } }
  else if (!ch.failed && ch.done) { r.wins++; if (!r.bestTime || total < r.bestTime) { r.bestTime = Math.round(total * 10) / 10; out.newTime = true; } }
  return out;
}
