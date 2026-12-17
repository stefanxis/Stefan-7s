// Pure rules for two living-world features (no DOM, no Game): town-outskirts damage / restoration (GDD 23: city destruction happens
// outside the safe main city) and event-driven routes (world events close or open travel routes, GDD 13/23).
import { hashStr } from '../core/rng.js';

// ---------------------------------------------------------------- outskirts ------------------------------------------------------
export const SIEGE_EVENTS = ['monster-invasion', 'demon-portal', 'blood-moon', 'plague'];
export const OUTSKIRT = { maxLevel: 3, safeR: 44, scorchR: 120, killsPerLevel: 8, burnPct: 0.01, restoreGold: 45 };
/** field maps that connect straight to the main city. defs: [{id,kind,connections:[{to}]}] */
export function outskirtMaps(defs, city = 'town') { return defs.filter(m => m.kind === 'field' && (m.connections || []).some(c => (c.to || c) === city)).map(m => m.id); }
/** which outskirt a siege event hits: the event's own map when it is one, else a deterministic pick (type + sim time) */
export function pickOutskirt(list, ev, simTime = 0) { if (!list.length) return null; if (ev && ev.map && list.includes(ev.map)) return ev.map; return list[hashStr(String((ev && ev.type) || '') + ':' + Math.floor(simTime)) % list.length]; }
export const blankState = () => ({ lvl: 0, prog: 0 });
/** a siege event worsens an outskirt by one level (capped). returns the new state */
export function applySiege(st, type) { st = { ...blankState(), ...(st || {}) }; if (!SIEGE_EVENTS.includes(type)) return st; return { lvl: Math.min(OUTSKIRT.maxLevel, st.lvl + 1), prog: 0 }; }
/** a kill in the damaged outskirts pushes restoration; every killsPerLevel kills repairs one level. returns {state, restored} */
export function applyKill(st) { st = { ...blankState(), ...(st || {}) }; if (st.lvl <= 0) return { state: st, restored: false }; const prog = st.prog + 1; if (prog >= OUTSKIRT.killsPerLevel) return { state: { lvl: st.lvl - 1, prog: 0 }, restored: true }; return { state: { lvl: st.lvl, prog }, restored: false }; }
/** zone of a point relative to the town gate: 'safe' (guards keep monsters out, regen), 'scorched' (burning ground when damaged), 'wild' */
export function zoneAt(dist, lvl) { if (dist < OUTSKIRT.safeR) return 'safe'; if (lvl > 0 && dist < OUTSKIRT.scorchR) return 'scorched'; return 'wild'; }
/** burn damage per second (fraction of max HP) for the player standing in a zone */
export function burnRate(zone, lvl) { return zone === 'scorched' ? OUTSKIRT.burnPct * lvl : 0; }
/** push a point at distance d from the gate out to the safe radius; returns the extra distance to travel (0 if already outside) */
export function leashPush(d) { return d < OUTSKIRT.safeR ? OUTSKIRT.safeR - d : 0; }

// ---------------------------------------------------------------- event routes --------------------------------------------------
/** events that CLOSE the routes into their map; routes into low-level maps never close (a new character must never be locked out) */
export const CLOSING = { 'monster-invasion': 'blockade', plague: 'quarantine', 'demon-portal': 'rift-seal' };
/** events that OPEN a temporary shortcut from the city to their map */
export const OPENING = { 'merchant-caravan': 'caravan-road', festival: 'pilgrim-road', 'treasure-rain': 'gold-road' };
export const ROUTE_NAMES = {
  blockade: { en: 'Blockade', th: 'ปิดล้อม' }, quarantine: { en: 'Quarantine', th: 'กักกันโรค' }, 'rift-seal': { en: 'Rift Seal', th: 'ผนึกรอยแยก' },
  'caravan-road': { en: 'Caravan Road', th: 'ถนนขบวนเกวียน' }, 'pilgrim-road': { en: 'Pilgrim Road', th: 'ทางแสวงบุญ' }, 'gold-road': { en: 'Gold Road', th: 'ถนนทองคำ' },
};
export const MIN_CLOSE_LVL = 8;
/** is the route into `mapDef` closed by a map-scoped event? events: [{type,map}] */
export function routeClosed(mapDef, events) {
  if (!mapDef || mapDef.kind !== 'field' || !mapDef.lvl || mapDef.lvl[0] < MIN_CLOSE_LVL) return null;
  for (const e of events || []) if (e.map === mapDef.id && CLOSING[e.type]) return { route: CLOSING[e.type], type: e.type };
  return null;
}
/** shortcut routes opened right now: [{to, route, type}] (one per destination, field maps only, never into a closed route) */
export function openShortcuts(defsById, events) {
  const out = [], seen = new Set();
  for (const e of events || []) { const r = OPENING[e.type], d = e.map && defsById[e.map]; if (!r || !d || d.kind !== 'field' || seen.has(d.id) || routeClosed(d, events)) continue; seen.add(d.id); out.push({ to: d.id, route: r, type: e.type }); }
  return out;
}
/** stable signature of the route state (used to announce only real changes) */
export function routeSignature(defsById, events) {
  const closed = []; for (const e of events || []) { const d = e.map && defsById[e.map]; if (d && routeClosed(d, events)) closed.push(d.id + ':' + CLOSING[e.type]); }
  return closed.sort().join(',') + '|' + openShortcuts(defsById, events).map(s => s.to + ':' + s.route).sort().join(',');
}
