// General mastery tracks (A29): weapon-type and element mastery. XP comes from damage dealt (hits), ranks give a small damage perk.
// Pure data + helpers; stored in char.flags.mastery = { weapon:{type:xp}, element:{el:xp} }. Skill mastery lives in data/skill-mods.js.
export const TRACK_XP = [0, 60, 200, 500, 1000, 2000];       // cumulative hits for rank 0..5
export const TRACK_MAX = TRACK_XP.length - 1;
export const PERK_PER_RANK = 0.02;                           // +2% damage per rank, max +10% per track
export const rankOf = xp => { let r = 0; for (let i = 1; i < TRACK_XP.length; i++) if (xp >= TRACK_XP[i]) r = i; return r; };
export const blank = () => ({ weapon: {}, element: {} });
/** add one hit of xp to the weapon and element track; returns [{track,key,rank}] for every rank-up */
export function addHit(state, weapon, element) {
  const ups = [];
  for (const [track, key] of [['weapon', weapon], ['element', element]]) {
    if (!key) continue; const t = state[track] || (state[track] = {}); const r0 = rankOf(t[key] || 0); t[key] = (t[key] || 0) + 1; const r1 = rankOf(t[key]);
    if (r1 > r0) ups.push({ track, key, rank: r1 });
  }
  return ups;
}
/** damage multiplier from both tracks (weapon applies to every hit, element only if the hit has that element) */
export function damageMul(state, weapon, element) {
  const w = rankOf(state?.weapon?.[weapon] || 0), e = element && element !== 'physical' ? rankOf(state?.element?.[element] || 0) : 0;
  return 1 + PERK_PER_RANK * (w + e);
}
export const progress = (state, track, key) => { const xp = state?.[track]?.[key] || 0, r = rankOf(xp); return { xp, rank: r, next: r >= TRACK_MAX ? null : TRACK_XP[r + 1] }; };
