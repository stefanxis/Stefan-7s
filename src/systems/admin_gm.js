/* systems/admin_gm.js - click-driven GM command set (registered into AdminService by admin.js).
 * Every command is validated here and executed through ctx.<method> (see game/adminctx_gm.js); no UI code mutates state.
 * Auth, audit, confirmation and backup-before-destructive are enforced by AdminService.run for all of these.
 */
const RANKS = ['normal', 'elite', 'champion', 'miniboss'];
const TOGGLES = ['god', 'invisible', 'oneHit', 'noclip', 'infinite', 'noCooldown'];
const TOD = ['auto', 'dawn', 'day', 'dusk', 'night'];
const UNLOCK = ['maps', 'waypoints', 'codex', 'achievements', 'titles', 'quests', 'recipes', 'everything'];
const ARENA_MODES = ['duel', 'tournament', 'team', 'survival', 'dummy', 'guildwar'];

/** h = { need, num, str, bool, C: category names by key } */
export function gmCommands(h) {
  const { need, num, str, bool, C: K } = h; const out = [];
  const add = (category, id, label, o, run) => out.push({ id, category, label, dangerous: !!o.dangerous, touchesSave: !!o.touchesSave, run });
  const oneOf = (v, list, name) => { if (!list.includes(v)) throw new Error(name + ' must be one of ' + list.join('|')); return v; };
  const P = K.player, I = K.item, M = K.monster, B = K.boss, S = K.lab, A = K.ai, W = K.world, E = K.econ, V = K.save;
  add(P, 'player.currency', 'Currency: add or set (gold, arena, hunter, gems, materials)', { touchesSave: true }, (ctx, a) =>
    need(ctx, 'currency')(oneOf(a.kind, ['gold', 'arena', 'hunter', 'gem', 'material'], 'kind'), num(a.amount, -1e9, 1e9, 'amount'), a.set === true || a.set === 'true'));
  add(P, 'player.setParagon', 'Set paragon level / points', { touchesSave: true }, (ctx, a) => need(ctx, 'setParagon')(a.level == null ? null : num(a.level, 0, 500, 'level'), a.points == null ? null : num(a.points, 0, 99999, 'points')));
  add(P, 'player.points', 'Add stat / skill / sin points', { touchesSave: true }, (ctx, a) => need(ctx, 'addPoints')(oneOf(a.kind, ['stat', 'skill', 'sin', 'paragon'], 'kind'), num(a.amount, -9999, 9999, 'amount')));
  add(P, 'player.skills', 'Skills: learn all / max all / class only / forget all', { touchesSave: true }, (ctx, a) => need(ctx, 'skillsAll')(oneOf(a.mode, ['learn', 'max', 'class', 'forget'], 'mode')));
  add(P, 'player.setClass', 'Change class', { touchesSave: true, dangerous: true }, (ctx, a) => need(ctx, 'setClass')(str(a.cls, 'cls')));
  add(P, 'player.setSin', 'Change sin', { touchesSave: true, dangerous: true }, (ctx, a) => need(ctx, 'setSin')(str(a.sin, 'sin')));
  add(P, 'player.setSinLevel', 'Set sin level', { touchesSave: true }, (ctx, a) => need(ctx, 'setSinLevel')(num(a.level, 1, 50, 'level')));
  add(P, 'player.awaken', 'Sin awakening on/off', { touchesSave: true }, (ctx, a) => need(ctx, 'awakenSet')(bool(a.on)));
  add(P, 'player.transform', 'Sin transformation on/off', {}, (ctx, a) => need(ctx, 'transformSet')(bool(a.on)));
  add(P, 'player.revive', 'Revive and fully restore', {}, ctx => need(ctx, 'revive')());
  add(P, 'player.unlock', 'Unlock maps / waypoints / codex / achievements / titles / quests / recipes', { touchesSave: true }, (ctx, a) => need(ctx, 'unlockAll')(oneOf(a.what, UNLOCK, 'what')));
  add(P, 'quest.set', 'Quests: accept / complete / reset (one or all)', { touchesSave: true }, (ctx, a) => need(ctx, 'questSet')(oneOf(a.op, ['accept', 'complete', 'reset', 'completeAll', 'resetAll'], 'op'), a.id ? str(a.id, 'id') : null));
  add(P, 'title.set', 'Grant / equip title', { touchesSave: true }, (ctx, a) => need(ctx, 'titleSet')(str(a.id, 'id'), a.equip !== false));
  add(I, 'item.spawn', 'Spawn item (qty, rarity, enchant, sockets, bag / equip / ground)', { touchesSave: true }, (ctx, a) =>
    need(ctx, 'spawnItem')({ id: str(a.id, 'id'), qty: num(a.qty == null ? 1 : a.qty, 1, 9999, 'qty'), rarity: a.rarity == null ? null : num(a.rarity, 0, 6, 'rarity'), enh: num(a.enh == null ? 0 : a.enh, 0, 30, 'enh'), sockets: num(a.sockets == null ? 0 : a.sockets, 0, 6, 'sockets'), dest: oneOf(a.dest || 'bag', ['bag', 'equip', 'ground'], 'dest') }));
  add(I, 'item.fillBag', 'Fill bag with consumables (potions, food, scrolls)', { touchesSave: true }, ctx => need(ctx, 'fillBag')());
  add(M, 'mon.spawnEx', 'Spawn monsters (count, level, rank, mutation)', {}, (ctx, a) =>
    need(ctx, 'spawnMonsters')({ id: str(a.id, 'id'), count: num(a.count == null ? 1 : a.count, 1, 40, 'count'), lvl: a.lvl == null ? null : num(a.lvl, 1, 200, 'lvl'), rank: a.rank ? oneOf(a.rank, RANKS, 'rank') : null, mutation: a.mutation ? str(a.mutation, 'mutation') : null }));
  add(M, 'mon.killAll', 'Kill all monsters (with drops and EXP)', {}, ctx => need(ctx, 'killAll')());
  add(M, 'mon.clearMap', 'Clear map (remove monsters, no rewards)', {}, ctx => need(ctx, 'despawnAll')());
  add(B, 'boss.spawn', 'Spawn boss (tier, phase)', {}, (ctx, a) => need(ctx, 'spawnBoss')(str(a.id, 'id'), num(a.tier == null ? 0 : a.tier, 0, 3, 'tier'), a.phase == null ? 0 : num(a.phase, 0, 20, 'phase')));
  add(B, 'dungeon.launch', 'Launch dungeon (map, mode, difficulty tier)', {}, (ctx, a) => need(ctx, 'launchDungeon')(str(a.map, 'map'), a.mode ? str(a.mode, 'mode') : 'normal', a.diff ? str(a.diff, 'diff') : 'normal'));
  add(B, 'arena.launch', 'Launch arena mode', {}, (ctx, a) => need(ctx, 'launchArena')(oneOf(a.mode, ARENA_MODES.concat(['boss', 'raid']), 'mode'), a.boss ? str(a.boss, 'boss') : null, a.diff ? oneOf(a.diff, ['easy', 'normal', 'hard'], 'diff') : null, a.kind ? oneOf(a.kind, ['replay', 'timeattack', 'gauntlet', 'nohit', 'endless'], 'kind') : null));
  add(B, 'story.credits', 'Play credits (ending screen, true ending)', {}, ctx => need(ctx, 'playEnding')(true));
  add(B, 'story.flag', 'Set story flag', { touchesSave: true }, (ctx, a) => need(ctx, 'storyFlag')(str(a.key, 'key'), bool(a.on)));
  add(S, 'gm.toggle', 'Toggle: god, invisible, one-hit-kill, infinite mana, no cooldown, noclip', {}, (ctx, a) => need(ctx, 'setToggle')(oneOf(a.flag, TOGGLES, 'flag'), bool(a.on)));
  add(S, 'gm.speed', 'Movement speed multiplier', {}, (ctx, a) => need(ctx, 'setSpeed')(num(a.mult, 0.25, 8, 'mult')));
  add(W, 'world.teleportTo', 'Teleport: map / waypoint / town / boss room', {}, (ctx, a) => need(ctx, 'teleportTo')(oneOf(a.where, ['map', 'waypoint', 'town', 'boss'], 'where'), a.id ? str(a.id, 'id') : null));
  add(W, 'world.eventStop', 'Stop world event', {}, (ctx, a) => need(ctx, 'stopEvent')(a.type ? str(a.type, 'type') : null));
  add(W, 'world.time', 'Time of day', {}, (ctx, a) => need(ctx, 'setTimeOfDay')(oneOf(a.tod, TOD, 'tod')));
  add(A, 'bot.spawn', 'Spawn bots (count, class, level)', {}, (ctx, a) => need(ctx, 'botSpawn')({ count: num(a.count == null ? 1 : a.count, 1, 20, 'count'), cls: a.cls ? str(a.cls, 'cls') : null, lvl: a.lvl == null ? null : num(a.lvl, 1, 100, 'lvl') }));
  add(A, 'bot.level', 'Set bot level (one or all)', {}, (ctx, a) => need(ctx, 'botLevel')(a.id ? str(a.id, 'id') : null, num(a.lvl, 1, 100, 'lvl')));
  add(A, 'bot.remove', 'Remove bots (one or all nearby)', { dangerous: true }, (ctx, a) => need(ctx, 'botRemove')(a.id ? str(a.id, 'id') : null));
  add(A, 'bot.party', 'Make nearby bots join the party', {}, (ctx, a) => need(ctx, 'botParty')(num(a.count == null ? 3 : a.count, 1, 8, 'count')));
  add(E, 'merc.hire', 'Hire mercenary (free)', { touchesSave: true }, (ctx, a) => need(ctx, 'mercHire')(str(a.type, 'type'), num(a.lvl == null ? 1 : a.lvl, 1, 100, 'lvl')));
  add(E, 'merc.set', 'Mercenary: level / renew / dismiss / loyalty', { touchesSave: true }, (ctx, a) => need(ctx, 'mercSet')(oneOf(a.op, ['level', 'renew', 'dismiss', 'loyalty'], 'op'), a.value == null ? 0 : num(a.value, 0, 1000, 'value')));
  add(E, 'guild.set', 'Guild: create / join / leave / rank / funds / declare war', { touchesSave: true }, (ctx, a) => need(ctx, 'guildSet')(oneOf(a.op, ['create', 'join', 'leave', 'rank', 'funds', 'war'], 'op'), a.id ? str(a.id, 'id') : null, a.value == null ? null : (typeof a.value === 'number' ? num(a.value, -1e9, 1e9, 'value') : String(a.value).slice(0, 24))));
  add(E, 'econ.market', 'Market: restock / clear / price index / crash / boom', { touchesSave: true }, (ctx, a) => need(ctx, 'marketTool')(oneOf(a.op, ['restock', 'clear', 'price', 'crash', 'boom'], 'op'), a.id ? str(a.id, 'id') : null, a.value == null ? null : num(a.value, 0.1, 10, 'value')));
  add(V, 'save.now', 'Save game now', {}, ctx => need(ctx, 'saveNow')());
  add(V, 'save.resetWorld', 'Reset world (market, guilds, sim) - keeps character', { dangerous: true, touchesSave: true }, ctx => need(ctx, 'resetWorld')());
  return out;
}
export const GM_LISTS = { TOGGLES, TOD, UNLOCK, ARENA_MODES, RANKS };
