import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../src/systems/ladder.js';

test('tier lookup and progress', () => {
  assert.equal(L.tierInfo(0).id, 'bronze'); assert.equal(L.tierInfo(999).id, 'bronze'); assert.equal(L.tierInfo(1000).id, 'silver');
  assert.equal(L.tierInfo(1799).id, 'master'); assert.equal(L.tierInfo(1800).id, 'mythic'); assert.equal(L.tierInfo(5000).progress, 1);
  const t = L.tierInfo(1075); assert.equal(t.next, 'gold'); assert.equal(t.progress, 0.5); assert.equal(t.toNext, 75);
  for (const r of [0, 500, 1000, 1500, 2500]) { const p = L.tierInfo(r).progress; assert.ok(p >= 0 && p <= 1); }
  assert.equal(L.TIERS.length, L.TIER_REWARDS.length);
});
test('elo and team elo', () => {
  assert.equal(L.eloDelta(1000, 1000, true), 16); assert.equal(L.eloDelta(1000, 1000, false), -16);
  assert.ok(L.eloDelta(800, 1200, true) > L.eloDelta(1200, 800, true));
  assert.equal(L.teamAvg([1000, 1100, 1200]), 1100);
  assert.equal(L.teamEloDelta([1000, 1000, 1000], [1000, 1000, 1000], true), 14);
  assert.ok(L.teamEloDelta([1000, 1000], [1400, 1400], true) > 14);
  assert.equal(L.teamEloDelta([], [], true), 14);
});
test('history capped newest-first', () => {
  let h = []; for (let i = 0; i < 15; i++) h = L.pushHistory(h, { win: i % 3 === 0, n: i });
  assert.equal(h.length, 10); assert.equal(h[0].n, 14); assert.deepEqual(L.record(h), { w: 3, l: 7 });
  assert.deepEqual(L.pushHistory(undefined, { win: true }), [{ win: true }]);
});
test('season clock', () => {
  assert.equal(L.seasonOf(0), 0); assert.equal(L.seasonOf(29), 0); assert.equal(L.seasonOf(30), 1); assert.equal(L.dayInSeason(65), 5); assert.equal(L.seasonOf(-4), 0);
});
test('leaderboard is deterministic, sorted, drifts per day', () => {
  const a = L.leaderboard(0, 5), b = L.leaderboard(0, 5), c = L.leaderboard(0, 6);
  assert.deepEqual(a, b); assert.equal(a.length, 20);
  for (let i = 1; i < a.length; i++) assert.ok(a[i - 1].rating >= a[i].rating);
  assert.notDeepEqual(a.map(r => r.rating), c.map(r => r.rating));
  assert.notDeepEqual(L.leaderboard(1, 5).map(r => r.rating), a.map(r => r.rating));
  assert.equal(new Set(a.map(r => r.id)).size, 20);
  for (const r of a) assert.ok(r.rating > 300 && r.rating < 3500);
});
test('player placement', () => {
  const board = L.leaderboard(0, 3); const hi = L.withPlayer(board, 'Me', 99999), lo = L.withPlayer(board, 'Me', 0);
  assert.equal(hi.rank, 1); assert.equal(lo.rank, 21); assert.equal(hi.rows.length, 21);
  const mid = L.withPlayer(board, 'Me', board[9].rating); assert.equal(mid.rank, 10); assert.ok(mid.rows[9].me);
});
test('reward claiming once per tier per season', () => {
  let c = L.claimable(1160, {}, 0); assert.equal(c.length, 3); assert.ok(c.every(x => !x.claimed));
  c = L.claimable(1160, { [L.claimKey(0, 1)]: true }, 0); assert.equal(c.filter(x => x.claimed).length, 1);
  assert.ok(L.claimable(1160, { [L.claimKey(0, 1)]: true }, 1).every(x => !x.claimed));
  assert.equal(L.claimable(10, {}, 0).length, 1);
});
