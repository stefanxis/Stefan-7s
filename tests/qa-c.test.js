// QA round C (meta/social systems): regression tests for bugs found while play-testing guild, market, arena flows.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { rng } from '../src/core/rng.js';
import { Ledger, Market, PLAYER_SELLER } from '../src/systems/economy.js';
import { GuildWorld } from '../src/systems/guild.js';

test('market: player listings that expire are returned, not destroyed', () => {
  const m = new Market({ basePrices: { ore: 20 }, ledger: new Ledger() });
  assert.ok(m.list(PLAYER_SELLER, 'ore', 4, null).ok); m.list('ai1', 'ore', 2, null);
  m.tick(4 * 86400);
  assert.equal(m.listings.length, 0);
  const mail = m.takePlayerMail(); assert.deepEqual(mail.items.map(i => [i.itemId, i.qty]), [['ore', 4]]);
  assert.equal(m.takePlayerMail().items.length, 0, 'mail is cleared once taken');
});
test('market: gold from a player listing bought by an AI trader is credited to the player (not sunk as orphan)', () => {
  const led = new Ledger({ cap: 1e6 }); led.supply = 1000; const m = new Market({ basePrices: { ore: 100 }, ledger: led });
  const id = m.list(PLAYER_SELLER, 'ore', 2, 100).id; const ai = { id: 'ai1', gold: 1000, inv: {} };
  const r = m.buy(ai.id, id, ai, 2); assert.ok(r.ok);
  const mail = m.takePlayerMail(); assert.equal(mail.gold, r.sellerGets);
  // the AI trading loop must not sink the player's share either
  const m2 = new Market({ basePrices: { ore: 100 }, ledger: new Ledger({ cap: 1e6 }) }); m2.ledger.supply = 5000; m2.list(PLAYER_SELLER, 'ore', 3, 100);
  const a = { id: 'ai2', gold: 100000, inv: {} }, b = { id: 'ai3', gold: 100000, inv: {} }; const R = rng(5); let before = m2.ledger.byReason['-orphan'] || 0;
  for (let i = 0; i < 200; i++) m2.aiTrade([a, b], R, { steps: 5 });
  assert.equal(m2.ledger.byReason['-orphan'] || 0, before);
  const j = Market.fromJSON(JSON.parse(JSON.stringify(m2.toJSON())), m2.ledger); assert.equal(j.proceeds.player, m2.proceeds.player);
});
test('market: invalid quantities cannot mint gold', () => {
  const m = new Market({ basePrices: { ore: 10 }, ledger: new Ledger() }); const l = m.list('x', 'ore', 5, 10).id; const w = { gold: 100 };
  assert.equal(m.buy('me', l, w, -3).ok, false); assert.equal(w.gold, 100);
  assert.equal(m.buy('me', l, w, 0.4).ok ? 'x' : 'ok', 'ok'); assert.equal(m.list('x', 'ore', NaN, 10).ok, false);
  assert.ok(Number.isFinite(m.list('x', 'ore', 1, NaN).unit));
});
test('guild: a leader can disband; territory, relations, wars and funds are cleaned up', () => {
  const G = new GuildWorld({ rng: rng(3), count: 4 }); const w = { gold: 0 };
  assert.ok(G.createPlayerGuild('Mine', 'player', 5000, 1000).ok); G.deposit('gp', 'player', 0 + 1, { gold: 10 });
  G.guilds.gp.funds = 777; G.territory['town-gate'] = 'gp'; G.declareWar('gp', 'g1');
  G.join('gp', 'bot'); assert.equal(G.disband('gp', 'bot', w).ok, false, 'only the leader may disband');
  const r = G.disband('gp', 'player', w); assert.ok(r.ok); assert.equal(w.gold, 777);
  assert.equal(G.guilds.gp, undefined); assert.equal(G.playerGuildId, null); assert.equal(G.territory['town-gate'], null);
  assert.ok(!Object.keys(G.rel).some(k => k.includes('gp'))); assert.equal(G.wars.length, 0);
  assert.ok(G.createPlayerGuild('Again', 'player', 5000, 1000).ok, 'can found a new guild afterwards');
});
test('guild: AI guilds cannot be disbanded by the player', () => {
  const G = new GuildWorld({ rng: rng(3), count: 3 }); assert.equal(G.disband('g0', 'player').ok, false); assert.ok(G.guilds.g0);
});
test('arena: every arena result path shows the result screen even if the player died (source guard)', () => {
  const src = fs.readFileSync(new URL('../src/game/arena.js', import.meta.url), 'utf8');
  assert.ok(!/if \(!this\.player\.dead\) this\.ui\.show\('arenaResult'/.test(src));
  const glue = fs.readFileSync(new URL('../src/game/glue.js', import.meta.url), 'utf8');
  assert.match(glue, /on\('death', \(\) => \{ if \(this\.arena && !this\.arena\.over && this\.arena\.mode !== 'dummy'\) return;/);
});
test('console: Enter is default-prevented so a window opened by /gm0123 is not instantly closed by the same keypress (source guard)', () => {
  const src = fs.readFileSync(new URL('../src/ui/hud.js', import.meta.url), 'utf8');
  assert.match(src, /e\.key === 'Enter'\) \{ e\.preventDefault\(\);/);
});
test('touch controls module exists and is wired in main.js', () => {
  assert.match(fs.readFileSync(new URL('../src/main.js', import.meta.url), 'utf8'), /installTouch\(g\)/);
  assert.match(fs.readFileSync(new URL('../src/ui/touch.js', import.meta.url), 'utf8'), /export function installTouch/);
});
