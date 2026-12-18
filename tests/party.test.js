// Party rules: shared EXP split, invite gating, member list, runtime glue (invite / kick / leave / member kill exp) on a stub game.
import test from 'node:test'; import assert from 'node:assert/strict';
import * as PT from '../src/systems/party.js';
import { installPartyPlay } from '../src/game/partyplay.js';
import { MENU_TILES } from '../src/ui/mobile_logic.js';

const bot = (id, x = 0, y = 0, o = {}) => ({ adv: { id, name: 'Bot ' + id, cls: 'archer', lvl: 10, pers: { social: 0.8, prudence: 0.3 } }, x, y, hp: 80, maxHp: 100, lvl: 10, mode: 'plan', pp: null, ...o });
const P0 = { x: 0, y: 0 };

test('party: exp multiplier is modest and capped', () => {
  assert.equal(PT.partyExpMul(0), 1); assert.ok(PT.partyExpMul(1) > 1 && PT.partyExpMul(1) < 1.2); assert.equal(PT.partyExpMul(99), PT.partyExpMul(PT.PARTY_MAX)); assert.ok(PT.partyExpMul(PT.PARTY_MAX) <= 1.3);
});
test('party: player kill gets the bonus only from members in range', () => {
  const near = bot('a', 100, 0, { pp: {} }), far = bot('b', 5000, 0, { pp: {} });
  assert.equal(PT.sharedKillExp(100, { killer: 'player', members: [], player: P0, at: P0 }), 100);
  assert.equal(PT.sharedKillExp(100, { killer: 'player', members: [near], player: P0, at: P0 }), Math.round(100 * PT.partyExpMul(1)));
  assert.equal(PT.sharedKillExp(100, { killer: 'player', members: [far], player: P0, at: P0 }), 100);
  assert.equal(PT.sharedKillExp(100, { killer: 'player', members: [near, bot('c', 50, 50, { dead: true })], player: P0, at: P0 }), Math.round(100 * PT.partyExpMul(1)));
});
test('party: a member kill pays a fraction and only when the player is near it', () => {
  const m = bot('a', 100, 0, { pp: {} }); const at = { x: 120, y: 0 };
  const x = PT.sharedKillExp(100, { killer: 'member', members: [m], player: P0, at }); assert.equal(x, Math.round(100 * PT.SHARE_FRAC * PT.partyExpMul(1))); assert.ok(x > 0 && x < 100);
  assert.equal(PT.sharedKillExp(100, { killer: 'member', members: [m], player: { x: 3000, y: 0 }, at }), 0, 'player far from the kill');
  assert.equal(PT.sharedKillExp(100, { killer: 'member', members: [], player: P0, at }), 0, 'no members');
  assert.equal(PT.sharedKillExp(0, { killer: 'member', members: [m], player: P0, at }), 0);
});
test('party: invite gating (full, already, dead, invalid) and accept chance', () => {
  const ms = [1, 2, 3].map(i => bot('m' + i, 0, 0, { pp: {} }));
  assert.equal(PT.inviteBlock(bot('x'), ms), 'full'); assert.equal(PT.inviteBlock(bot('x'), ms.slice(0, 2)), null);
  assert.equal(PT.inviteBlock(bot('x', 0, 0, { pp: {} }), []), 'already'); assert.equal(PT.inviteBlock(bot('x', 0, 0, { mode: 'dead' }), []), 'unavailable'); assert.equal(PT.inviteBlock(null, []), 'invalid');
  const ch = PT.inviteChance(bot('x').adv, 10); assert.ok(ch >= 0.5 && ch <= 0.95); assert.equal(PT.inviteChance({ lvl: 60, pers: {} }, 5), 0, 'huge level gap refuses');
  assert.ok(PT.inviteChance({ lvl: 10, pers: { social: 1, prudence: 0 } }, 10) > PT.inviteChance({ lvl: 10, pers: { social: 0, prudence: 1 } }, 10));
});
test('party: nearby list excludes members/dead/far and sorts by distance', () => {
  const npcs = [bot('far', 900, 0), bot('b', 200, 0), bot('a', 50, 0), bot('m', 10, 0, { pp: {} }), bot('d', 20, 0, { mode: 'dead' }), { def: 'npc', x: 5, y: 5 }];
  assert.deepEqual(PT.nearbyPlayers(npcs, P0).map(n => n.adv.id), ['a', 'b']); assert.equal(PT.nearbyPlayers(npcs, P0, 520, 1).length, 1);
  assert.deepEqual(PT.partyMembers(npcs).map(n => n.adv.id), ['m']);
});
test('party: member view', () => {
  const v = PT.memberView(bot('a', 100, 0, { pp: { until: 130 } }), P0, 100); assert.equal(v.hp, 80); assert.equal(v.maxHp, 100); assert.equal(v.frac, 0.8); assert.equal(v.left, 30); assert.equal(v.inRange, true); assert.equal(v.dead, false);
  assert.equal(PT.memberView(bot('a', 9000, 0, { hp: 0, mode: 'dead' }), P0).inRange, false);
});
test('party: runtime glue invite / kick / leave / member kill exp', () => {
  class G { } installPartyPlay(G); const g = new G(); const log = []; let exp = 0;
  Object.assign(g, { lang: 'en', time: 0, npcs: [bot('a', 50, 0), bot('b', 60, 0), bot('c', 70, 0), bot('d', 80, 0)], player: { x: 0, y: 0 }, char: { lvl: 10 }, msgLog: { push: (...a) => log.push(a) }, rnd: () => 0.01,
    botSay() { }, botJoinPlayer(n, secs) { n.pp = { until: this.time + secs }; }, botLeavePlayer(n, kicked) { n.pp = null; log.push(['left', n.adv.id, !!kicked]); }, killExpFor: () => 100, gainExp(x) { exp += x; } });
  assert.equal(g.partyNearby().length, 4);
  for (const id of 'abc') { const r = g.partyInvite(g.npcs.find(n => n.adv.id === id)); assert.ok(r.ok, id); }
  assert.equal(g.partyMembers().length, 3); assert.equal(g.partyInvite(g.npcs[3]).reason, 'full'); assert.equal(g.partyInvite(g.npcs[0]).reason, 'already');
  assert.equal(g.partyNearby().length, 1);
  const x = g.partyKillExp(g.npcs[0], { x: 40, y: 0 }); assert.equal(x, exp); assert.equal(x, Math.round(100 * PT.SHARE_FRAC * PT.partyExpMul(3)));
  assert.equal(g.partyKillExp(g.npcs[3], { x: 40, y: 0 }), 0, 'non members earn nothing');
  assert.equal(g.partyKick(g.npcs[0]), true); assert.equal(g.partyKick(g.npcs[0]), false); assert.equal(g.partyMembers().length, 2); assert.deepEqual(log.at(-1), ['left', 'a', true]);
  assert.equal(g.partyLeave(), 2); assert.equal(g.partyMembers().length, 0);
  g.rnd = () => 0.999; const r = g.partyInvite(g.npcs[0]); assert.equal(r.ok, false); assert.equal(r.reason, 'declined');
});
test('party: quick menu has a Party tile and keeps the World tile', () => {
  assert.ok(MENU_TILES.some(t => t.id === 'party')); assert.ok(MENU_TILES.some(t => t.id === 'world'));
});
