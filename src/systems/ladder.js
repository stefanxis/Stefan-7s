// Ranked ladder: pure rating / tier / season / leaderboard logic (no DOM, no Math.random). Node-testable.
import { rng, hashStr } from '../core/rng.js';

export const BASE_RATING = 1000;
export const SEASON_DAYS = 30;
export const HISTORY_MAX = 10;
export const TIERS = [
  { id: 'bronze', min: 0, color: '#c58a55' },
  { id: 'silver', min: 1000, color: '#c9d1dc' },
  { id: 'gold', min: 1150, color: '#ffd84a' },
  { id: 'platinum', min: 1300, color: '#5fe0d0' },
  { id: 'diamond', min: 1450, color: '#7fb4ff' },
  { id: 'master', min: 1600, color: '#c27bff' },
  { id: 'mythic', min: 1800, color: '#ff4d6a' },
];
// Season reward per tier (claimable once per tier per season). items are existing catalog ids.
export const TIER_REWARDS = [
  { gold: 150, items: [] },
  { gold: 400, items: [{ id: 'pot_hp_1', qty: 5 }] },
  { gold: 900, items: [{ id: 'pot_hp_2', qty: 5 }, { id: 'pot_mp_2', qty: 5 }] },
  { gold: 1800, items: [{ id: 'pot_hp_3', qty: 8 }, { id: 'pot_elixir_1', qty: 1 }] },
  { gold: 3500, items: [{ id: 'pot_elixir_2', qty: 2 }] },
  { gold: 7000, items: [{ id: 'pot_elixir_3', qty: 3 }] },
  { gold: 15000, items: [{ id: 'pot_elixir_4', qty: 3 }] },
];

export const tierIndex = r => { let i = 0; for (let k = 0; k < TIERS.length; k++) if (r >= TIERS[k].min) i = k; return i; };
export function tierInfo(r) {
  const i = tierIndex(r), t = TIERS[i], nx = TIERS[i + 1] || null;
  const progress = nx ? Math.max(0, Math.min(1, (r - t.min) / (nx.min - t.min))) : 1;
  return { idx: i, id: t.id, color: t.color, min: t.min, next: nx ? nx.id : null, nextMin: nx ? nx.min : null, progress, toNext: nx ? Math.max(0, nx.min - r) : 0 };
}

// Standard Elo expectation + delta. Team battles use the average rating of each side.
export const expected = (a, b) => 1 / (1 + 10 ** ((b - a) / 400));
export const eloDelta = (rating, opp, win, K = 32) => Math.round(K * ((win ? 1 : 0) - expected(rating, opp)));
export const teamAvg = rs => rs.length ? rs.reduce((s, x) => s + x, 0) / rs.length : BASE_RATING;
export const teamEloDelta = (myTeam, oppTeam, win, K = 28) => eloDelta(teamAvg(myTeam), teamAvg(oppTeam), win, K);

// Win/loss history: newest first, capped.
export function pushHistory(hist, e, max = HISTORY_MAX) { return [e, ...(Array.isArray(hist) ? hist : [])].slice(0, max); }
export function record(hist) { let w = 0, l = 0; for (const e of hist || []) e.win ? w++ : l++; return { w, l }; }

// Season clock from a day counter.
export const seasonOf = day => Math.floor(Math.max(0, day) / SEASON_DAYS);
export const dayInSeason = day => Math.max(0, day) % SEASON_DAYS;

// Deterministic AI rivals. Rating = seeded base + cumulative seeded daily drift (mean-reverting), per season.
const FIRST = ['Kael', 'Moira', 'Dreth', 'Sylra', 'Voss', 'Ilya', 'Brannock', 'Nyx', 'Torvald', 'Ember', 'Hask', 'Lyra', 'Orin', 'Zephyr', 'Mara', 'Quill', 'Rurik', 'Selene', 'Thane', 'Vex'];
const EPI = ['the Bold', 'Ironhand', 'of Ash', 'Stormcaller', 'the Pale', 'Duskblade', 'Oathbreaker', 'the Quiet', 'Hellward', 'Gravewalker'];
export function rivalBase(i) { const r = rng('ladder-rival:' + i); return { id: i, name: FIRST[r.int(0, FIRST.length - 1)] + ' ' + EPI[r.int(0, EPI.length - 1)], base: Math.round(850 + r() * r() * 1100 + r() * 150) }; }
export function rivalRating(i, season, day) {
  const b = rivalBase(i); let v = b.base;
  for (let d = 1; d <= day; d++) { const r = rng('ladder-drift:' + i + ':' + season + ':' + d); v += (r() - 0.5) * 36 + (b.base - v) * 0.06; }
  return Math.max(0, Math.round(v));
}
export function leaderboard(season, day, n = 20) {
  const rows = []; for (let i = 0; i < n; i++) rows.push({ id: i, name: rivalBase(i).name, rating: rivalRating(i, season, day) });
  rows.sort((a, b) => b.rating - a.rating || a.id - b.id); return rows;
}
// Insert the player into a board; returns {rows (with rank), rank}. Player wins ties.
export function withPlayer(board, name, rating) {
  const rows = board.map(r => ({ ...r })); const me = { id: -1, name, rating, me: true };
  let at = rows.findIndex(r => r.rating > rating ? false : true); if (at < 0) at = rows.length;
  rows.splice(at, 0, me); rows.forEach((r, i) => r.rank = i + 1); return { rows, rank: at + 1 };
}

// Reward claiming: a key per season+tier stored in flags.ladderClaimed.
export const claimKey = (season, tierIdx) => season + ':' + TIERS[tierIdx].id;
export function claimable(rating, claimed, season) {
  const top = tierIndex(rating), out = []; for (let i = 0; i <= top; i++) out.push({ idx: i, id: TIERS[i].id, key: claimKey(season, i), claimed: !!(claimed && claimed[claimKey(season, i)]), reward: TIER_REWARDS[i] });
  return out;
}

// ---- Extra leaderboards (G04): class, sin, combat power, damage, boss speedrun. AI adventurers are deterministic per season/day. ----
export const BOARD_CLASSES = ['swordsman', 'archer', 'mage', 'assassin', 'paladin', 'necromancer'];
export const BOARD_SINS = ['pride', 'greed', 'lust', 'envy', 'gluttony', 'wrath', 'sloth'];
export const rivalClass = i => BOARD_CLASSES[hashStr('rc:' + i) % BOARD_CLASSES.length];
export const rivalSin = i => BOARD_SINS[hashStr('rs:' + i) % BOARD_SINS.length];
const insertPlayer = (rows, me, higherBetter = true) => { rows = rows.map(r => ({ ...r })); if (me) rows.push({ id: -1, me: true, ...me }); rows.sort((a, b) => higherBetter ? (b.value - a.value || a.id - b.id) : (a.value - b.value || a.id - b.id)); rows.forEach((r, i) => r.rank = i + 1); return rows; };
/** Combat power from a computed stats object. */
export const combatPower = (st, lvl = 1) => Math.round(((st.atk || 0) + (st.matk || 0)) * 1.0 + (st.def || 0) * 0.8 + (st.mdef || 0) * 0.5 + (st.hp || 0) * 0.12 + (st.mp || 0) * 0.03 + ((st.crit || 0) * 400) + ((st.critDmg || 0) * 60) + lvl * 6);
export function powerBoard(season, day, me, n = 20) {
  const rows = []; for (let i = 0; i < n; i++) { const r = rng('pwr:' + i); const base = 600 + r() * r() * 52000; rows.push({ id: i, name: rivalBase(i).name, cls: rivalClass(i), value: Math.round(base * (1 + Math.min(day, 29) * 0.004 + season * 0.02)) }); }
  return insertPlayer(rows, me);
}
export function damageBoard(season, day, me, n = 20) {
  const rows = []; for (let i = 0; i < n; i++) { const r = rng('dmg:' + i); const base = 400 + r() * r() * 30000; rows.push({ id: i, name: rivalBase(i).name, cls: rivalClass(i), value: Math.round(base * (1 + Math.min(day, 29) * 0.005 + season * 0.02)) }); }
  return insertPlayer(rows, me);
}
/** Class or sin board filtered from a 120-rival arena rating pool. key = 'class'|'sin', value = class or sin id. */
export function groupBoard(kind, value, season, day, me, n = 12) {
  const pool = leaderboard(season, day, 120), pick = kind === 'class' ? rivalClass : rivalSin; const rows = pool.filter(r => pick(r.id) === value).slice(0, n).map(r => ({ id: r.id, name: r.name, value: r.rating }));
  return insertPlayer(rows, me);
}
export { speedBoard as bossSpeedBoard } from './bossrank.js';
