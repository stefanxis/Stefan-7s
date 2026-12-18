// Party rules (pure, DOM-free): who can join, how shared EXP is split, how the member list is presented.
// The runtime glue (invite / leave / kick buttons, carry-over between maps) lives in game/partyplay.js; the UI in ui/party_ui.js.
export const PARTY_MAX = 3;            // bot members besides the player (a full party is 4)
export const PARTY_RANGE = 420;        // px: members this close to the kill share EXP
export const PARTY_NEARBY = 520;       // px: bots listed under "Players nearby"
export const PARTY_TIME = 300;         // seconds a window-invited member stays before leaving on their own
export const SHARE_FRAC = 0.5;         // a member's kill gives the player this fraction of the normal EXP (at the same level rules)
export const BONUS_PER_MEMBER = 0.08;  // modest group bonus per member in range (stacks, capped by PARTY_MAX)

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/** EXP multiplier for a kill made while `n` party members are in range (1 = solo). */
export const partyExpMul = n => 1 + BONUS_PER_MEMBER * Math.max(0, Math.min(PARTY_MAX, n | 0));

/** how many of the (already filtered) party members stand within range of a point */
export function membersInRange(members, at, range = PARTY_RANGE) { let n = 0; for (const m of members || []) if (m && !m.dead && dist(m, at) <= range) n++; return n; }

/** EXP the player gains for a kill. `killer` is 'player' or 'member'. A member's kill only pays when player and kill are both in range. */
export function sharedKillExp(baseExp, { killer = 'player', members = [], player, at, range = PARTY_RANGE } = {}) {
  const base = Math.max(0, Math.round(baseExp)); const near = membersInRange(members, at || player, range);
  if (killer === 'member') { if (base <= 0 || !player || !at || dist(player, at) > range || near < 1) return 0; return Math.max(1, Math.round(base * SHARE_FRAC * partyExpMul(near))); }
  return Math.round(base * partyExpMul(near));
}

/** accept chance for an invited bot: social ones say yes more often, prudent ones less; very different levels refuse */
export function inviteChance(adv, playerLvl) {
  const gap = Math.abs((adv.lvl || 1) - (playerLvl || 1)); if (gap > 20) return 0;
  const p = adv.pers || {}; return Math.max(0.5, Math.min(0.95, 0.55 + (p.social ?? 0.5) * 0.4 - (p.prudence ?? 0.5) * 0.1));
}

/** why an invite cannot be sent (null = fine) */
export function inviteBlock(bot, members, max = PARTY_MAX) {
  if (!bot || !bot.adv) return 'invalid'; if (bot.pp) return 'already'; if (bot.dead || bot.mode === 'dead' || bot.mode === 'leave' || bot.gone) return 'unavailable';
  if ((members || []).length >= max) return 'full'; return null;
}

/** bots that can be invited right now, nearest first */
export function nearbyPlayers(npcs, player, range = PARTY_NEARBY, max = 12) {
  const out = []; for (const n of npcs || []) { if (!n.adv || n.pp || n.dead || n.mode === 'dead' || n.mode === 'leave' || n.gone) continue; const d = dist(n, player); if (d <= range) out.push({ n, d }); }
  return out.sort((a, b) => a.d - b.d).slice(0, max).map(o => o.n);
}

/** current members (bots flagged with `pp`, alive in the world), stable order */
export function partyMembers(npcs) { return (npcs || []).filter(n => n.adv && n.pp && n.mode !== 'leave' && !n.gone).sort((a, b) => (a.adv.id < b.adv.id ? -1 : 1)); }

/** presentation model of a member for the window / HUD strip */
export function memberView(n, player, now = 0) {
  const maxHp = Math.max(1, n.maxHp || 1), hp = Math.max(0, Math.min(maxHp, n.hp ?? maxHp));
  return { id: n.adv.id, name: n.adv.name, cls: n.adv.cls, lvl: n.lvl || n.adv.lvl, hp: Math.round(hp), maxHp: Math.round(maxHp), frac: hp / maxHp, dead: !!(n.dead || n.mode === 'dead'), dist: player ? Math.round(dist(n, player)) : 0, inRange: player ? dist(n, player) <= PARTY_RANGE : true, left: n.pp?.until ? Math.max(0, Math.round(n.pp.until - now)) : 0 };
}
