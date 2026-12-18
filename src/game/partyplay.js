// Party runtime: invite / leave / kick, shared kill EXP, carry-over between maps. Rules are in systems/party.js (unit-tested).
// A party member is an ambient bot flagged `n.pp = {until}` (botplay.js already makes those follow, tank and heal for the player).
import * as PT from '../systems/party.js';

export function installPartyPlay(G) {
  const P = G.prototype; const th = g => g.lang === 'th';
  const say = (g, en, t, col = '#9be37a') => g.msgLog?.push('sys', th(g) ? t : en, col, g.time);
  P.partyMembers = function () { return PT.partyMembers(this.npcs); };
  P.partyViews = function () { return this.partyMembers().map(n => PT.memberView(n, this.player, this.time)); };
  P.partyNearby = function () { return PT.nearbyPlayers(this.npcs, this.player); };
  /** invite a nearby bot from the window; returns { ok, reason, bot } (the bot may politely refuse) */
  P.partyInvite = function (n) {
    const block = PT.inviteBlock(n, this.partyMembers()); if (block) return { ok: false, reason: block };
    const chance = PT.inviteChance(n.adv, this.char.lvl); if (this.rnd() >= chance) { this.botSay?.(n, 'no', 1); say(this, '[Party] ' + n.adv.name + ' declined', '[ปาร์ตี้] ' + n.adv.name + ' ปฏิเสธคำเชิญ', '#ffb27a'); return { ok: false, reason: 'declined', bot: n }; }
    this.botJoinPlayer(n, PT.PARTY_TIME); this.botSay?.(n, 'partyjoin', 1); return { ok: true, bot: n };
  };
  /** the player leaves: every member goes their own way */
  P.partyLeave = function () { const ms = this.partyMembers(); for (const n of ms) this.botLeavePlayer(n); return ms.length; };
  P.partyKick = function (n) { if (!n || !n.pp) return false; this.botLeavePlayer(n, true); return true; };
  /** EXP for the player when party member `n` kills monster `m` (player must be near) */
  P.partyKillExp = function (n, m) {
    if (!n.pp || m.ally) return 0; const base = this.killExpFor?.(m) || 0; const x = PT.sharedKillExp(base, { killer: 'member', members: this.partyMembers().filter(o => o !== n).concat([n]), player: this.player, at: m });
    if (x > 0) this.gainExp(x, m); return x;
  };
}
