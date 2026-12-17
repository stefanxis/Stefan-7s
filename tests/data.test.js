import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ITEMS, ITEM_BY_ID, ITEM_SETS, AFFIXES, RARITIES, ITEM_TYPES } from '../src/data/items.js';
import { CLASS_SKILLS, SIN_SKILLS, SKILL_BY_ID, SIN_DEFS, CLASS_DEFS, WEAPON_TYPES } from '../src/data/skills.js';
import { MONSTERS, BOSSES, MONSTER_BY_ID, FACTIONS, MUTATIONS } from '../src/data/monsters.js';
import { MAPS, MAP_BY_ID, WORLD_GRAPH } from '../src/data/maps.js';
import { QUESTS, ACHIEVEMENTS, CODEX_CATEGORIES, BOUNTY_TEMPLATES, NPCS } from '../src/data/quests.js';
import { STRINGS, t, setLang, getLang } from '../src/data/i18n.js';

const CLASSES = ['swordsman', 'archer', 'mage', 'assassin', 'paladin', 'necromancer'];
const SINS = ['pride', 'greed', 'lust', 'envy', 'gluttony', 'wrath', 'sloth'];
const ELEMENTS = ['physical', 'fire', 'ice', 'lightning', 'poison', 'holy', 'dark', 'arcane', 'earth', 'wind'];
const STATUS = ['burn', 'freeze', 'poison', 'stun', 'slow', 'bleed', 'silence', 'fear', 'blind', 'root'];
const BIOMES = ['city', 'forest', 'desert', 'snow', 'swamp', 'volcano', 'ruins', 'crypt', 'hell', 'heaven', 'cave', 'coast'];
const STATS = ['atk', 'matk', 'def', 'mdef', 'hp', 'mp', 'crit', 'critDmg', 'aspd', 'cspd', 'eva', 'block', 'res', 'cdr', 'mspd', 'lifesteal', 'str', 'dex', 'int', 'vit'];
const WTYPES = ['sword', 'greatsword', 'dagger', 'bow', 'crossbow', 'staff', 'wand', 'mace', 'hammer', 'spear', 'scythe', 'tome', 'shield-sword', 'claws'];
const ICON_KINDS = new Set([...WTYPES, 'armor', 'helm', 'gloves', 'boots', 'belt', 'ring', 'amulet', 'potion', 'food', 'ore', 'hide', 'bone', 'herb', 'crystal', 'rune', 'gem', 'card', 'scroll', 'key', 'orb', 'book', 'coin']);
const SKILL_KINDS = new Set(['slash', 'thrust', 'projectile', 'nova', 'ground', 'dash', 'buff', 'heal', 'summon', 'beam', 'passive', 'shield', 'taunt', 'drain']);
const THAI = /[฀-๿]/;
const loc = o => o && typeof o.en === 'string' && o.en.length > 0 && typeof o.th === 'string' && o.th.length > 0;
const uniq = (arr, f = x => x.id) => { const s = new Set(); for (const x of arr) { const k = f(x); assert.ok(!s.has(k), 'duplicate id ' + k); s.add(k); } };

test('items: count, uniqueness, schema', () => {
  assert.ok(ITEMS.length >= 1500, 'items ' + ITEMS.length);
  uniq(ITEMS);
  for (const it of ITEMS) {
    assert.ok(loc(it.name) && loc(it.desc), it.id);
    assert.ok(THAI.test(it.name.th) && THAI.test(it.desc.th), 'thai ' + it.id);
    assert.ok(ITEM_TYPES.includes(it.type), it.id + ' type ' + it.type);
    assert.ok(Number.isInteger(it.rarity) && it.rarity >= 0 && it.rarity <= 6, it.id);
    assert.ok(Number.isInteger(it.lvl) && it.lvl >= 1 && it.lvl <= 100, it.id + ' lvl ' + it.lvl);
    assert.ok(it.price >= 0 && it.weight >= 0 && it.stack >= 1, it.id);
    assert.ok(ICON_KINDS.has(it.icon.kind) && Number.isInteger(it.icon.seed) && it.icon.hue >= 0 && it.icon.hue <= 359, it.id + ' icon');
    assert.ok(Array.isArray(it.tags), it.id);
    for (const [k, v] of Object.entries(it.base)) { assert.ok(STATS.includes(k), it.id + ' stat ' + k); assert.ok(Number.isFinite(v), it.id); }
    if (it.type === 'weapon') assert.ok(WTYPES.includes(it.weaponType) && it.slot === 'weapon', it.id);
    if (['helmet', 'armor', 'gloves', 'boots', 'belt'].includes(it.type)) assert.equal(it.slot, it.type, it.id);
    if (it.type === 'potion' || it.type === 'food') assert.ok(it.use, it.id + ' use');
    if (it.use?.buff) assert.ok(STATS.includes(it.use.buff.stat) && it.use.buff.dur > 0, it.id);
    if (it.type !== 'potion' && it.type !== 'food' && it.type !== 'recipe' && it.type !== 'material' && it.type !== 'misc' && it.type !== 'scroll' && it.type !== 'key') assert.ok(Object.keys(it.base).length > 0, it.id + ' no base');
  }
  assert.equal(ITEM_BY_ID['w_sword_0_1'].id, 'w_sword_0_1');
  assert.ok(ITEM_BY_ID.get('pot_hp_1') && ITEM_BY_ID.has('pot_hp_1'));
  assert.equal(RARITIES.length, 7);
  for (const t of ITEM_TYPES) assert.ok(ITEMS.some(i => i.type === t), 'no items of type ' + t);
  for (const wt of WTYPES) assert.ok(ITEMS.some(i => i.weaponType === wt), wt);
});

test('items: affixes and sets', () => {
  for (const k of ['prefix', 'suffix']) {
    assert.ok(AFFIXES[k].length >= 60, k + ' ' + AFFIXES[k].length);
    uniq(AFFIXES[k]);
    for (const a of AFFIXES[k]) { assert.ok(loc(a.name) && THAI.test(a.name.th), a.id); assert.ok(STATS.includes(a.stat)); assert.ok(a.min > 0 && a.max > a.min); assert.ok(a.tier >= 1 && a.tier <= 5); assert.ok(a.minLvl >= 1); }
    assert.deepEqual([...new Set(AFFIXES[k].map(a => a.tier))].sort(), [1, 2, 3, 4, 5]);
  }
  assert.ok(ITEM_SETS.length >= 12);
  uniq(ITEM_SETS);
  for (const s of ITEM_SETS) {
    assert.ok(loc(s.name) && THAI.test(s.name.th));
    assert.ok(s.pieces.length >= 6, s.id);
    for (const p of s.pieces) { const it = ITEM_BY_ID[p]; assert.ok(it, 'set piece ' + p); assert.equal(it.set, s.id); }
    for (const n of [2, 4, 6]) { assert.ok(s.bonus[n] && Object.keys(s.bonus[n]).length, s.id + ' bonus ' + n); for (const k of Object.keys(s.bonus[n])) assert.ok(STATS.includes(k)); }
  }
});

test('items: recipes link to real items', () => {
  const rec = ITEMS.filter(i => i.type === 'recipe');
  assert.ok(rec.length >= 150, 'recipes ' + rec.length);
  for (const r of rec) {
    assert.ok(r.recipe && ITEM_BY_ID[r.recipe.out], r.id + ' out');
    assert.ok(r.recipe.mats.length >= 2);
    for (const m of r.recipe.mats) { assert.ok(ITEM_BY_ID[m.id], r.id + ' mat ' + m.id); assert.ok(m.qty >= 1); }
  }
  assert.ok(ITEMS.some(i => i.tags.includes('secret-recipe') && i.type === 'recipe'));
  assert.ok(ITEMS.filter(i => i.tags.includes('boss-food')).length >= 12);
});

test('skills: counts, schema, tree', () => {
  assert.deepEqual(Object.keys(CLASS_SKILLS).sort(), [...CLASSES].sort());
  let total = 0;
  for (const cls of CLASSES) {
    const arr = CLASS_SKILLS[cls]; total += arr.length;
    assert.equal(arr.length, 50, cls);
    const c = t => arr.filter(s => s.type === t).length;
    assert.deepEqual([c('active'), c('passive'), c('ultimate'), c('movement')], [35, 5, 5, 5], cls);
    const impl = arr.filter(s => s.status === 'implemented');
    assert.ok(impl.length >= 8, cls + ' implemented ' + impl.length);
    assert.ok(impl.some(s => s.type === 'movement') && impl.some(s => s.type === 'ultimate'), cls);
    assert.ok(new Set(impl.map(s => s.kind)).size >= 4, cls + ' kind mix');
    assert.ok(arr.every(s => s.cls === cls));
    assert.ok(CLASS_DEFS[cls].startSkills.every(id => SKILL_BY_ID[id] && SKILL_BY_ID[id].cls === cls), cls + ' startSkills');
  }
  assert.equal(total, 300);
  for (const sin of SINS) {
    const arr = SIN_SKILLS[sin]; assert.ok(arr.length >= 10, sin);
    assert.ok(arr.filter(s => s.status === 'implemented').length >= 4, sin);
    assert.ok(arr.every(s => s.sin === sin && !s.cls));
  }
  assert.ok(Object.values(SIN_SKILLS).flat().length >= 70);
  const all = [...Object.values(CLASS_SKILLS).flat(), ...Object.values(SIN_SKILLS).flat()];
  uniq(all);
  for (const s of all) {
    assert.ok(loc(s.name) && loc(s.desc) && THAI.test(s.name.th) && THAI.test(s.desc.th), s.id);
    assert.ok(['active', 'passive', 'ultimate', 'movement'].includes(s.type), s.id);
    assert.ok(['implemented', 'prototype', 'planned'].includes(s.status), s.id);
    assert.ok(SKILL_KINDS.has(s.kind), s.id + ' kind ' + s.kind);
    assert.ok(s.lvlReq >= 1 && s.lvlReq <= 100 && s.mp >= 0 && s.cd >= 0, s.id);
    assert.ok(ICON_KINDS.has(s.icon.kind) || SKILL_KINDS.has(s.icon.kind) || ['ultimate', 'movement'].includes(s.icon.kind), s.id);
    assert.ok(Array.isArray(s.tree.requires) && s.tree.tier >= 1);
    for (const r of s.tree.requires) assert.ok(SKILL_BY_ID[r], s.id + ' requires ' + r);
    const p = s.params; assert.ok(p && ELEMENTS.includes(p.element), s.id + ' element');
    if (p.status) assert.ok(STATUS.includes(p.status.id) && p.status.chance > 0 && p.status.dur > 0, s.id);
    if (s.kind === 'passive') { assert.equal(s.type, 'passive'); assert.ok(Object.keys(p.bonus).every(k => STATS.includes(k)), s.id); }
    else { assert.ok(s.fx, s.id + ' fx'); }
    if (s.kind === 'buff') assert.ok(STATS.includes(p.stat) && p.pct > 0 && p.dur > 0, s.id);
    if (['slash', 'projectile', 'nova', 'ground', 'beam', 'drain', 'thrust'].includes(s.kind)) assert.ok(p.dmg > 0, s.id);
    if (s.type === 'passive') assert.equal(s.kind, 'passive');
  }
});

test('skills: fx hint ids well-formed', () => {
  const ids = new Set([...Object.values(CLASS_SKILLS).flat(), ...Object.values(SIN_SKILLS).flat()].map(s => s.fx).filter(Boolean));
  assert.ok(ids.size >= 40);
  for (const id of ids) { assert.ok(/^[a-z]+\/[a-z0-9-]+$/.test(id), id); }
});

test('skills: class and sin defs', () => {
  for (const cls of CLASSES) {
    const d = CLASS_DEFS[cls]; assert.ok(loc(d.name) && loc(d.desc) && THAI.test(d.name.th) && THAI.test(d.desc.th));
    for (const k of ['hp', 'mp', 'atk', 'matk', 'def', 'mdef']) { assert.ok(d.baseStats[k] > 0 && d.growth[k] > 0, cls + k); }
    assert.ok(ITEM_BY_ID[d.startWeapon], cls + ' start weapon'); assert.equal(ITEM_BY_ID[d.startWeapon].type, 'weapon');
    assert.equal(d.colors.primary[0], '#');
  }
  let syn = 0;
  for (const sin of SINS) {
    const d = SIN_DEFS[sin]; assert.ok(loc(d.name) && loc(d.desc) && d.color);
    assert.ok(d.blessing.special.id && loc(d.blessing.special.desc));
    assert.ok(Object.keys(d.blessing).length >= 3);
    const tr = d.transformation; assert.ok(loc(tr.name) && tr.dur > 0 && tr.cd > tr.dur && Object.keys(tr.bonus).length);
    for (const cls of CLASSES) { const s = d.synergy[cls]; assert.ok(s && loc(s.name) && loc(s.desc) && Object.keys(s.bonus).length && THAI.test(s.desc.th), sin + cls); syn++; for (const k of Object.keys(s.bonus)) assert.ok(STATS.includes(k)); }
  }
  assert.equal(syn, 42);
  assert.equal(WEAPON_TYPES.length, 14);
  for (const w of WEAPON_TYPES) assert.ok(WTYPES.includes(w.id) && loc(w.name));
});

test('monsters: counts, schema, references', () => {
  assert.ok(MONSTERS.length >= 80, 'monsters ' + MONSTERS.length);
  assert.ok(BOSSES.length >= 12);
  uniq([...MONSTERS, ...BOSSES]);
  const levels = MONSTERS.map(m => m.lvl); assert.ok(Math.min(...levels) === 1 && Math.max(...levels) >= 95);
  const bodies = new Set(['blob', 'beast', 'humanoid', 'undead', 'bat', 'insect', 'elemental', 'demon', 'dragon', 'golem', 'plant', 'fish', 'wisp', 'skull']);
  const biomesSeen = new Set(MONSTERS.map(m => m.biome));
  for (const b of BIOMES.filter(b => b !== 'city')) assert.ok(biomesSeen.has(b), 'no monsters in ' + b);
  const factionIds = new Set(FACTIONS.map(f => f.id));
  for (const m of [...MONSTERS, ...BOSSES]) {
    assert.ok(loc(m.name) && THAI.test(m.name.th), m.id);
    assert.ok(BIOMES.includes(m.biome) && ELEMENTS.includes(m.element), m.id);
    assert.ok(m.lvl >= 1 && m.lvl <= 100 && m.hp > 0 && m.atk > 0 && m.def >= 0 && m.spd > 0 && m.exp > 0 && m.gold > 0, m.id);
    assert.ok(['melee', 'ranged', 'charger', 'caster', 'swarm', 'tank'].includes(m.ai), m.id);
    assert.ok(['normal', 'elite', 'champion', 'miniboss'].includes(m.rank), m.id);
    assert.ok(m.size >= 16 && m.size <= 64, m.id);
    assert.ok(bodies.has(m.look.body) && m.look.palette.length === 5 && m.look.palette.every(c => /^#[0-9a-f]{6}$/.test(c)), m.id);
    assert.ok(factionIds.has(m.faction), m.id + ' faction ' + m.faction);
    for (const [k, v] of Object.entries(m.resist)) assert.ok(ELEMENTS.includes(k) && typeof v === 'number');
    assert.ok(m.drops.length > 0);
    for (const d of m.drops) {
      assert.ok(d.chance > 0 && d.chance <= 1, m.id);
      if (d.id) assert.ok(ITEM_BY_ID[d.id], `${m.id} drop ${d.id}`);
      else assert.ok(d.tag && ITEMS.some(i => i.tags.includes(d.tag)), `${m.id} tag ${d.tag}`);
    }
  }
  for (const b of bodies) assert.ok(MONSTERS.some(m => m.look.body === b) || BOSSES.some(m => m.look.body === b), 'body ' + b);
  assert.ok(MONSTERS.filter(m => m.rank === 'elite').length >= 5 && MONSTERS.some(m => m.rank === 'champion') && MONSTERS.some(m => m.rank === 'miniboss'));
  for (const f of FACTIONS) { assert.ok(loc(f.name) && THAI.test(f.name.th)); f.rivals.concat(f.allies).forEach(x => assert.ok(factionIds.has(x), f.id + '->' + x)); }
  assert.ok(MUTATIONS.length >= 12); uniq(MUTATIONS);
  for (const mu of MUTATIONS) assert.ok(loc(mu.name) && THAI.test(mu.name.th) && mu.chance > 0 && mu.dropMult >= 1);
  assert.ok(['elemental', 'sin', 'corrupted', 'ancient', 'mythic', 'hidden'].every(ty => MUTATIONS.some(m => m.type === ty)));
  assert.ok(MONSTER_BY_ID.get('green_slime'));
});

test('bosses: phases, parts, rewards', () => {
  for (const b of BOSSES) {
    assert.ok(b.phases.length >= 3, b.id);
    let last = 101;
    for (const p of b.phases) {
      assert.ok(p.hpPct < last && loc(p.name) && THAI.test(p.name.th)); last = p.hpPct;
      assert.ok(p.attacks.length >= 3);
      for (const a of p.attacks) {
        assert.ok(['circle', 'cone', 'line', 'ring', 'nova'].includes(a.tele), a.id);
        assert.ok(['melee', 'projectile', 'summon', 'slam', 'barrage'].includes(a.kind), a.id);
        assert.ok(a.dmg > 0 && a.windup >= 0.4 && a.cd > 0 && (a.radius || a.len), a.id);
        assert.ok(loc(a.name) && THAI.test(a.name.th));
      }
    }
    assert.ok(b.phases.some(p => p.enrage));
    assert.ok(b.parts.length >= 2 && b.parts.every(p => loc(p.name) && p.hpPct > 0 && p.breaks));
    assert.ok(b.arena && BIOMES.includes(b.arena.biome) && b.arena.size > 0);
    assert.ok(b.rewards.length >= 5);
    for (const r of b.rewards) assert.ok(ITEM_BY_ID[r.id], `${b.id} reward ${r.id}`);
    assert.ok(b.size >= 40 && b.size <= 64);
  }
});

test('maps: counts, schema, graph', () => {
  assert.ok(MAPS.length >= 42, 'maps ' + MAPS.length);
  uniq(MAPS);
  assert.equal(MAPS.filter(m => m.kind === 'city').length, 1);
  assert.ok(MAP_BY_ID.town && MAP_BY_ID.town.kind === 'city' && MAP_BY_ID.town.monsters.length === 0);
  for (const k of ['field', 'dungeon', 'arena', 'secret']) assert.ok(MAPS.some(m => m.kind === k), k);
  const monsterIds = new Set(); const bossMaps = {};
  for (const m of MAPS) {
    assert.ok(loc(m.name) && THAI.test(m.name.th), m.id);
    assert.ok(BIOMES.includes(m.biome) && m.w >= 32 && m.h >= 32 && m.lvl[0] <= m.lvl[1] && m.lvl[0] >= 1 && m.lvl[1] <= 100, m.id);
    if (m.kind !== 'city') assert.ok(m.monsters.length >= 3, m.id + ' monsters');
    for (const mid of m.monsters) { assert.ok(MONSTER_BY_ID[mid] && !MONSTER_BY_ID[mid].boss, m.id + ' monster ' + mid); monsterIds.add(mid); }
    if (m.boss) { assert.ok(BOSSES.some(b => b.id === m.boss), m.id); (bossMaps[m.boss] ||= []).push(m.id); }
    assert.ok(m.connections.length >= 1, m.id + ' isolated');
    for (const c of m.connections) {
      assert.ok(MAP_BY_ID[c.to], m.id + '->' + c.to); assert.ok(['n', 's', 'e', 'w'].includes(c.dir));
      assert.ok(c.x >= 0 && c.x < m.w && c.y >= 0 && c.y < m.h, m.id + ' conn pos');
      assert.ok(MAP_BY_ID[c.to].connections.some(r => r.to === m.id), `asymmetric ${m.id}->${c.to}`);
    }
    assert.equal(new Set(m.connections.map(c => c.to)).size, m.connections.length, m.id + ' dup conn');
    if (m.waypoint) assert.ok(m.waypoint.x >= 0 && m.waypoint.x < m.w && m.waypoint.y >= 0 && m.waypoint.y < m.h);
    assert.ok(Number.isInteger(m.seed));
    assert.deepEqual(WORLD_GRAPH[m.id].slice().sort(), m.connections.map(c => c.to).sort());
  }
  for (const mo of MONSTERS) assert.ok(monsterIds.has(mo.id), 'monster not on any map: ' + mo.id);
  for (const b of BOSSES) { assert.equal((bossMaps[b.id] || []).length, 1, 'boss map ' + b.id); const m = MAP_BY_ID[bossMaps[b.id][0]]; assert.ok(b.lvl >= m.lvl[0] - 5 && b.lvl <= m.lvl[1] + 5, b.id + ' lvl vs map'); }
  // connectivity + level progression from town
  const dist = { town: 0 }; const q = ['town'];
  while (q.length) { const a = q.shift(); for (const n of WORLD_GRAPH[a]) if (!(n in dist)) { dist[n] = dist[a] + 1; q.push(n); } }
  assert.equal(Object.keys(dist).length, MAPS.length, 'graph not connected');
  for (const m of MAPS) if (m.id !== 'town') assert.ok(WORLD_GRAPH[m.id].some(n => dist[n] < dist[m.id] && MAP_BY_ID[n].lvl[0] <= m.lvl[0]), `level progression broken at ${m.id}`);
  const deep = MAPS.filter(m => dist[m.id] >= 8); assert.ok(deep.every(m => m.lvl[1] >= 40));
  assert.ok(MAP_BY_ID.town.connections.every(c => MAP_BY_ID[c.to].lvl[0] <= 10));
});

test('quests, achievements, npcs, codex, bounties', () => {
  assert.ok(QUESTS.length >= 40); uniq(QUESTS);
  const npcIds = new Set(NPCS.map(n => n.id));
  for (const n of ['blacksmith', 'potion', 'secret_shop', 'guild', 'mercenary', 'market', 'quest_board', 'stash', 'healer']) assert.ok(npcIds.has(n), n);
  uniq(NPCS); for (const n of NPCS) assert.ok(loc(n.name) && THAI.test(n.name.th) && loc(n.dialog.greet) && THAI.test(n.dialog.greet.th));
  const qids = new Set(QUESTS.map(q => q.id));
  for (const q of QUESTS) {
    assert.ok(loc(q.name) && loc(q.desc) && THAI.test(q.name.th) && THAI.test(q.desc.th), q.id);
    assert.ok(['kill', 'collect', 'boss', 'explore', 'dungeon'].includes(q.type), q.id);
    assert.ok(q.count >= 1 && q.reqLvl >= 1 && q.reward.exp > 0 && q.reward.gold >= 0, q.id);
    assert.ok(npcIds.has(q.giver), q.id + ' giver ' + q.giver);
    if (q.type === 'kill') assert.ok(MONSTER_BY_ID[q.target] && !MONSTER_BY_ID[q.target].boss, q.id);
    if (q.type === 'boss') assert.ok(BOSSES.some(b => b.id === q.target), q.id);
    if (q.type === 'collect') assert.ok(ITEM_BY_ID[q.target], q.id);
    if (q.type === 'explore' || q.type === 'dungeon') assert.ok(MAP_BY_ID[q.target], q.id);
    if (q.type === 'dungeon') assert.equal(MAP_BY_ID[q.target].kind, 'dungeon');
    for (const i of q.reward.items) assert.ok(ITEM_BY_ID[i], q.id + ' reward ' + i);
    if (q.next) assert.ok(qids.has(q.next), q.id + ' next');
  }
  assert.ok(QUESTS.filter(q => q.category === 'main').length >= 10);
  assert.ok(ACHIEVEMENTS.length >= 60); uniq(ACHIEVEMENTS);
  const cats = new Set(ACHIEVEMENTS.map(a => a.cat)); for (const c of ['combat', 'boss', 'exploration', 'crafting', 'collection', 'pvp']) assert.ok(cats.has(c), c);
  assert.ok(ACHIEVEMENTS.some(a => a.hidden) && ACHIEVEMENTS.some(a => a.title));
  for (const a of ACHIEVEMENTS) { assert.ok(loc(a.name) && loc(a.desc) && THAI.test(a.name.th) && THAI.test(a.desc.th), a.id); assert.ok(a.goal >= 1 && a.tier >= 1 && a.tier <= 5 && a.metric); if (a.title) assert.ok(THAI.test(a.title.th)); if (a.metric.startsWith('boss_kill:')) assert.ok(BOSSES.some(b => 'boss_kill:' + b.id === a.metric)); if (a.metric.startsWith('visit_map:')) assert.ok(MAP_BY_ID[a.metric.slice(10)]); }
  assert.ok(CODEX_CATEGORIES.length >= 8); for (const c of CODEX_CATEGORIES) assert.ok(loc(c.name) && THAI.test(c.name.th));
  assert.ok(BOUNTY_TEMPLATES.length >= 8); for (const b of BOUNTY_TEMPLATES) { assert.ok(loc(b.name) && THAI.test(b.name.th) && b.count.min <= b.count.max); assert.ok(ITEM_BY_ID[b.reward.token]); }
});

test('i18n: keys, Thai, t()', () => {
  const keys = Object.keys(STRINGS); assert.ok(keys.length >= 400, 'keys ' + keys.length);
  const EXEMPT = new Set([]);
  for (const k of keys) { assert.ok(loc(STRINGS[k]), k); if (!EXEMPT.has(k)) assert.ok(THAI.test(STRINGS[k].th), 'no Thai: ' + k); }
  for (const g of ['menu.', 'hud.', 'inv.', 'skills.', 'stat.', 'status.', 'element.', 'settings.', 'admin.', 'error.', 'rarity.', 'slot.', 'biome.']) assert.ok(keys.some(k => k.startsWith(g)), g);
  assert.equal(t('hud.level', 'en', { n: 7 }), 'Lv. 7'); assert.equal(t('hud.level', 'th', { n: 7 }), 'เลเวล 7');
  assert.equal(t('nope.key', 'en'), 'nope.key');
  const prev = getLang(); setLang('th'); assert.ok(THAI.test(t('menu.new_game'))); setLang('en'); assert.equal(t('menu.new_game'), 'New Game'); setLang(prev);
  for (const s of STATS) assert.ok(STRINGS['stat.' + s]);
  for (const s of STATUS) assert.ok(STRINGS['status.' + s]);
  for (const e of ELEMENTS) assert.ok(STRINGS['element.' + e]);
});

test('all localized objects across data have real Thai', () => {
  const bad = [];
  const walk = (o, path, depth = 0) => {
    if (!o || typeof o !== 'object' || depth > 8) return;
    if (typeof o.en === 'string' && 'th' in o) { if (!THAI.test(o.th)) bad.push(path); return; }
    for (const [k, v] of Object.entries(o)) walk(v, path + '.' + k, depth + 1);
  };
  walk(ITEMS, 'items'); walk(ITEM_SETS, 'sets'); walk(CLASS_SKILLS, 'cs'); walk(SIN_SKILLS, 'ss'); walk(SIN_DEFS, 'sin'); walk(CLASS_DEFS, 'cls');
  walk(MONSTERS, 'm'); walk(BOSSES, 'b'); walk(MAPS, 'maps'); walk(QUESTS, 'q'); walk(NPCS, 'npc'); walk(ACHIEVEMENTS, 'ach');
  assert.deepEqual(bad.slice(0, 10), []);
});

test('determinism', async () => {
  const a = await import('../src/data/items.js?x=1'); assert.equal(JSON.stringify(a.ITEMS), JSON.stringify(ITEMS));
});
