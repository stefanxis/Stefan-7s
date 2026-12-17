/* systems/data.js — lazy data registry so systems stay node-testable without src/data.
 * API: setGameData(obj) merge-in {ITEM_BY_ID,ITEMS,AFFIXES,ITEM_SETS,CLASS_DEFS,SIN_DEFS,MONSTER_BY_ID,MONSTERS,MAPS,WORLD_GRAPH,QUESTS,ACHIEVEMENTS,BOUNTY_TEMPLATES}
 *      getGameData() -> current registry; async loadGameData() dynamic-imports ../data/*.js (missing files ignored).
 */
const REG = {};
export function setGameData(obj) { Object.assign(REG, obj || {}); return REG; }
export function getGameData() { return REG; }
export function clearGameData() { for (const k of Object.keys(REG)) delete REG[k]; }
export async function loadGameData() {
  const files = ['items', 'skills', 'monsters', 'maps', 'quests'];
  for (const f of files) {
    try { Object.assign(REG, await import(`../data/${f}.js`)); } catch (e) { /* not available yet */ }
  }
  return REG;
}
/** helper: look up item base def by id from data or registry */
export function itemBase(id, data) {
  const d = data || REG;
  if (d.ITEM_BY_ID) return d.ITEM_BY_ID instanceof Map ? d.ITEM_BY_ID.get(id) : d.ITEM_BY_ID[id];
  if (d.ITEMS) return d.ITEMS.find(i => i.id === id);
  return undefined;
}
export const RARITY_NAMES = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic', 'divine'];
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
