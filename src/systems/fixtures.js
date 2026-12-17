/* systems/fixtures.js — tiny deterministic data fixture for tests/dev (NOT game content). Exports FIXTURE_DATA. */
const L = s => ({ en: s, th: s });
const mk = (id, type, rarity, lvl, base, extra = {}) => ({ id, name: L(id), desc: L(id), type, rarity, lvl, base, price: 100 * (rarity + 1) * lvl, weight: type === 'material' ? 0.1 : 2, stack: ['material', 'potion', 'gem', 'rune'].includes(type) ? 99 : 1, tags: [], ...extra });
const ITEMS = [
  mk('iron-sword', 'weapon', 0, 1, { atk: 12 }, { weaponType: 'sword', tags: ['weapon'] }),
  mk('steel-helm', 'helmet', 1, 5, { def: 8 }, { set: 'knight' }), mk('steel-armor', 'armor', 1, 5, { def: 20 }, { set: 'knight' }),
  mk('steel-gloves', 'gloves', 1, 5, { def: 5 }, { set: 'knight' }), mk('steel-boots', 'boots', 1, 5, { def: 6 }, { set: 'knight' }),
  mk('gold-ring', 'ring', 2, 10, { crit: 2 }), mk('doom-blade', 'weapon', 5, 40, { atk: 220 }, { weaponType: 'greatsword', tags: ['unique'] }),
  mk('hp-potion', 'potion', 0, 1, {}, { use: { heal: 50 } }), mk('mat-bone', 'material', 0, 1, {}), mk('mat-ore', 'material', 1, 10, {}), mk('mat-hide', 'material', 0, 1, {}),
  mk('ruby', 'gem', 2, 1, { atk: 5 }), mk('rune-fire', 'rune', 2, 1, { matk: 8 }), mk('quest-key', 'key', 0, 1, {}),
];
const aff = (kind, id, stat, min, max, tier, minLvl = 1) => ({ id, name: L(id), stat, min, max, tier, minLvl });
export const FIXTURE_DATA = {
  ITEMS, ITEM_BY_ID: Object.fromEntries(ITEMS.map(i => [i.id, i])),
  AFFIXES: { prefix: [aff('p', 'sharp', 'atk', 2, 8, 1), aff('p', 'keen', 'crit', 1, 4, 2), aff('p', 'sturdy', 'def', 2, 9, 1), aff('p', 'vital', 'hp', 10, 40, 1), aff('p', 'arcane', 'matk', 2, 8, 2), aff('p', 'swift', 'aspd', 2, 8, 3)],
    suffix: [aff('s', 'of-bear', 'vit', 1, 6, 1), aff('s', 'of-fox', 'dex', 1, 6, 1), aff('s', 'of-owl', 'int', 1, 6, 1), aff('s', 'of-haste', 'mspd', 2, 6, 2), aff('s', 'of-leech', 'lifesteal', 0.5, 2, 3), aff('s', 'of-wall', 'block', 1, 5, 2)] },
  ITEM_SETS: [{ id: 'knight', name: L('knight'), pieces: ['steel-helm', 'steel-armor', 'steel-gloves', 'steel-boots'], bonus: { 2: { def: 10 }, 4: { hp: 100, crit: 3 } } }],
  CLASS_DEFS: { swordsman: { baseStats: { hp: 120, mp: 40, atk: 14, matk: 4, def: 8, mdef: 4, crit: 5, critDmg: 50, aspd: 100, cspd: 100, mspd: 100, str: 8, dex: 5, int: 2, vit: 7 }, growth: { hp: 14, mp: 3, atk: 1.6, matk: 0.3, def: 1, mdef: 0.5 } },
    mage: { baseStats: { hp: 80, mp: 100, atk: 4, matk: 16, def: 4, mdef: 9, crit: 5, critDmg: 50, aspd: 100, cspd: 100, mspd: 100, str: 2, dex: 4, int: 9, vit: 4 }, growth: { hp: 8, mp: 8, atk: 0.3, matk: 1.8, def: 0.5, mdef: 1 } } },
  SIN_DEFS: { wrath: { blessing: { atk: 10, crit: 2 } } },
  MONSTERS: [
    { id: 'wolf', lvl: 3, rank: 'normal', drops: [{ id: 'mat-hide', chance: 0.6, min: 1, max: 2 }, { id: 'iron-sword', chance: 0.2 }, { tag: 'weapon', chance: 0.1 }] },
    { id: 'lich', lvl: 40, rank: 'miniboss', drops: [{ id: 'doom-blade', chance: 0.05 }, { id: 'gold-ring', chance: 0.5 }, { id: 'mat-ore', chance: 0.8, min: 2, max: 4 }] },
  ],
  QUESTS: [{ id: 'q1', type: 'kill', target: 'wolf', count: 3, reward: { exp: 50, gold: 20, items: [] }, reqLvl: 1, next: 'q2' }, { id: 'q2', type: 'collect', target: 'mat-hide', count: 2, reward: { exp: 80, gold: 30, items: [] }, reqLvl: 1 }, { id: 'q3', type: 'boss', target: 'lich', count: 1, reward: { exp: 500, gold: 100, items: [] }, reqLvl: 20 }],
  ACHIEVEMENTS: [{ id: 'a-kill5', counter: 'kill', count: 5 }, { id: 'a-boss', counter: 'boss', count: 1 }],
};
