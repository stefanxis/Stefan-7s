// World map catalog: 49 maps in a connected, symmetric graph rising in level outward from town.
import { hashStr } from '../core/rng.js';
import { mkIndex } from './gen-util.js';
import { MONSTERS, BOSSES } from './monsters.js';

const L = (en, th) => ({ en, th });
// id, en, th, biome, [lo,hi], kind, parent(s), gx, gy, boss
const ROWS = [
  ['town', 'Haven of Penitents', 'เฮเวนผู้สำนึกผิด', 'city', [1, 1], 'city', [], 0, 0],
  ['emerald_edge', 'Emerald Edge', 'ชายขอบมรกต', 'forest', [1, 5], 'field', ['town'], 0, -1],
  ['whispering_woods', 'Whispering Woods', 'ป่ากระซิบ', 'forest', [4, 9], 'field', ['emerald_edge'], 0, -2],
  ['hollow_oak_grove', 'Hollow Oak Grove', 'ดงโอ๊คกลวง', 'forest', [8, 13], 'field', ['whispering_woods'], 0, -3],
  ['root_warren', 'Root Warren', 'โพรงรากไม้', 'forest', [11, 16], 'dungeon', ['hollow_oak_grove'], 0, -4, 'verdant_warden'],
  ['pebble_shore', 'Pebble Shore', 'หาดกรวด', 'coast', [3, 8], 'field', ['town'], 1, 0],
  ['saltwind_cliffs', 'Saltwind Cliffs', 'หน้าผาลมเค็ม', 'coast', [7, 13], 'field', ['pebble_shore'], 2, 0],
  ['drowned_harbor', 'Drowned Harbor', 'ท่าเรือจมน้ำ', 'coast', [12, 19], 'field', ['saltwind_cliffs'], 3, 0],
  ['kraken_depths', 'Kraken Depths', 'ห้วงลึกคราเคน', 'coast', [18, 24], 'dungeon', ['drowned_harbor'], 4, 0, 'kraken'],
  ['glimmer_tunnels', 'Glimmer Tunnels', 'อุโมงค์แสงระยิบ', 'cave', [10, 16], 'field', ['hollow_oak_grove', 'saltwind_cliffs'], 1, -3],
  ['crystal_hollow', 'Crystal Hollow', 'โพรงผลึก', 'cave', [15, 22], 'field', ['glimmer_tunnels'], 2, -3],
  ['matriarch_nest', 'Matriarch Nest', 'รังมารดาผลึก', 'cave', [21, 27], 'dungeon', ['crystal_hollow'], 3, -3, 'matriarch'],
  ['scorched_road', 'Scorched Road', 'ถนนไหม้เกรียม', 'desert', [8, 14], 'field', ['town'], 0, 1],
  ['mirage_flats', 'Mirage Flats', 'ทุ่งมายาทราย', 'desert', [13, 20], 'field', ['scorched_road'], 0, 2],
  ['sunken_oasis', 'Sunken Oasis', 'โอเอซิสจม', 'desert', [18, 25], 'field', ['mirage_flats'], 0, 3],
  ['pharaoh_tomb', "Pharaoh's Tomb", 'สุสานฟาโรห์', 'desert', [24, 30], 'dungeon', ['sunken_oasis'], 0, 4, 'pharaoh'],
  ['mire_edge', 'Mire Edge', 'ชายขอบโคลนตม', 'swamp', [20, 27], 'field', ['drowned_harbor', 'sunken_oasis'], 3, 2],
  ['bogwater_hollow', 'Bogwater Hollow', 'แอ่งน้ำเน่า', 'swamp', [25, 32], 'field', ['mire_edge'], 4, 2],
  ['rotting_fen', 'Rotting Fen', 'หนองเน่าเปื่อย', 'swamp', [30, 36], 'field', ['bogwater_hollow'], 5, 2],
  ['hydra_lair', 'Hydra Lair', 'รังไฮดรา', 'swamp', [34, 40], 'dungeon', ['rotting_fen'], 6, 2, 'hydra'],
  ['frostbite_pass', 'Frostbite Pass', 'ช่องเขาเยือกกัด', 'snow', [28, 35], 'field', ['matriarch_nest'], 4, -3],
  ['whiteout_plateau', 'Whiteout Plateau', 'ที่ราบหิมะมืดมิด', 'snow', [34, 41], 'field', ['frostbite_pass'], 5, -3],
  ['glacier_spine', 'Glacier Spine', 'สันธารน้ำแข็ง', 'snow', [40, 47], 'field', ['whiteout_plateau'], 6, -3],
  ['frost_citadel', 'Frost Citadel', 'ป้อมน้ำแข็ง', 'snow', [46, 52], 'dungeon', ['glacier_spine'], 7, -3, 'frost_colossus'],
  ['broken_causeway', 'Broken Causeway', 'ทางหลวงที่แตกหัก', 'ruins', [40, 47], 'field', ['rotting_fen'], 5, 3],
  ['forsaken_forum', 'Forsaken Forum', 'ลานชุมนุมร้าง', 'ruins', [46, 54], 'field', ['broken_causeway'], 5, 4],
  ['arcane_scriptorium', 'Arcane Scriptorium', 'ห้องคัดลอกอาคม', 'ruins', [52, 58], 'field', ['forsaken_forum'], 5, 5],
  ['mad_archive', 'The Mad Archive', 'หอจดหมายเหตุวิปลาส', 'ruins', [57, 63], 'dungeon', ['arcane_scriptorium'], 5, 6, 'mad_archmage'],
  ['graveyard_gate', 'Graveyard Gate', 'ประตูสุสาน', 'crypt', [50, 57], 'field', ['forsaken_forum'], 6, 4],
  ['catacombs_upper', 'Upper Catacombs', 'สุสานใต้ดินชั้นบน', 'crypt', [56, 63], 'field', ['graveyard_gate'], 7, 4],
  ['catacombs_deep', 'Deep Catacombs', 'สุสานใต้ดินชั้นลึก', 'crypt', [62, 69], 'field', ['catacombs_upper'], 8, 4],
  ['bone_throne', 'The Bone Throne', 'บัลลังก์กระดูก', 'crypt', [68, 74], 'dungeon', ['catacombs_deep'], 9, 4, 'bone_king'],
  ['ashen_slopes', 'Ashen Slopes', 'เนินเถ้าถ่าน', 'volcano', [64, 71], 'field', ['arcane_scriptorium', 'catacombs_deep'], 6, 5],
  ['magma_caverns', 'Magma Caverns', 'ถ้ำแมกมา', 'volcano', [70, 77], 'field', ['ashen_slopes'], 7, 5],
  ['obsidian_rift', 'Obsidian Rift', 'หุบแยกออบซิเดียน', 'volcano', [75, 82], 'field', ['magma_caverns'], 8, 5],
  ['ignarok_core', 'Core of Ignarok', 'แกนอิกนารอก', 'volcano', [80, 86], 'dungeon', ['obsidian_rift'], 9, 5, 'ignarok'],
  ['gates_of_perdition', 'Gates of Perdition', 'ประตูแห่งความพินาศ', 'hell', [76, 84], 'field', ['obsidian_rift'], 8, 6],
  ['river_of_wails', 'River of Wails', 'แม่น้ำโหยหวน', 'hell', [82, 90], 'field', ['gates_of_perdition'], 8, 7],
  ['pit_of_sin', 'Pit of Sin', 'หลุมบาป', 'hell', [88, 94], 'field', ['river_of_wails'], 8, 8],
  ['baalzeth_keep', "Baalzeth's Keep", 'ปราสาทบาอัลเซธ', 'hell', [92, 97], 'dungeon', ['pit_of_sin'], 8, 9, 'baalzeth'],
  ['shattered_stair', 'Shattered Stair', 'บันไดแตกร้าว', 'heaven', [86, 92], 'field', ['river_of_wails'], 9, 7],
  ['hollow_firmament', 'Hollow Firmament', 'ฟากฟ้ากลวง', 'heaven', [91, 96], 'dungeon', ['shattered_stair'], 10, 7, 'fallen_seraph'],
  ['throne_of_ruin', 'Throne of Ruin', 'บัลลังก์แห่งความล่มสลาย', 'heaven', [96, 100], 'arena', ['hollow_firmament', 'baalzeth_keep'], 10, 8, 'demiurge'],
  ['colosseum_of_sins', 'Colosseum of Sins', 'โคลอสเซียมแห่งบาป', 'ruins', [10, 60], 'arena', ['town'], -1, 0],
  ['gluttons_table', "Glutton's Table", 'โต๊ะเลี้ยงผู้ตะกละ', 'swamp', [40, 48], 'arena', ['bogwater_hollow'], 4, 3, 'gluttony_maw'],
  ['hidden_grotto', 'Hidden Grotto', 'ถ้ำซ่อนเร้น', 'coast', [6, 12], 'secret', ['pebble_shore'], 1, 1],
  ['gilded_vault', 'Gilded Vault', 'ห้องนิรภัยทองอร่าม', 'desert', [30, 40], 'secret', ['mirage_flats'], 1, 2],
  ['sleepers_vault', "Sleeper's Vault", 'ห้องนิรภัยผู้หลับใหล', 'ruins', [50, 58], 'secret', ['forsaken_forum'], 4, 5, 'sloth_colossus'],
  ['mirror_sanctum', 'Mirror Sanctum', 'ห้องกระจกศักดิ์สิทธิ์', 'ruins', [56, 64], 'secret', ['arcane_scriptorium'], 6, 6, 'pride_echo'],
];
const WEATHER = { city: 'clear', forest: 'fog', desert: 'sandstorm', snow: 'blizzard', swamp: 'miasma', volcano: 'ashfall', ruins: 'dust', crypt: 'fog', hell: 'embers', heaven: 'godrays', cave: 'none', coast: 'rain' };
const HAZARD = { city: null, forest: 'thorn-brambles', desert: 'quicksand', snow: 'frostbite', swamp: 'poison-pools', volcano: 'lava-vents', ruins: 'collapsing-floor', crypt: 'curse-circles', hell: 'brimstone-geysers', heaven: 'smiting-light', cave: 'falling-rocks', coast: 'tidal-surge' };
// Map footprints in tiles (TS=16px). OLD_SIZE is the pre-expansion footprint: sizeK = area ratio, used to scale monster counts,
// hazard caps and respawn pools so density per tile stays the same on the bigger maps. Dungeons are room-driven: DUNGEON_SIZE picks the generator size.
export const OLD_SIZE = { city: [64, 48], field: [80, 60], dungeon: [64, 64], arena: [48, 48], secret: [40, 40] };
// dungeon w/h is only the generator's minimum footprint: buildMap grows the grid to the room extents (ignarok_core builds 224x192, hollow_firmament 194x192)
const SIZE = { city: [160, 120], field: [400, 300], dungeon: [192, 192], arena: [80, 80], secret: [96, 96] };
export const DUNGEON_SIZE = 'huge';
const DIRS = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };
const OPP = { n: 's', s: 'n', e: 'w', w: 'e' };

const maps = ROWS.map(([id, en, th, biome, lvl, kind, parents, gx, gy, boss]) => ({ id, name: L(en, th), biome, lvl, w: SIZE[kind][0], h: SIZE[kind][1], sizeK: kind === 'arena' ? 1 : (SIZE[kind][0] * SIZE[kind][1]) / (OLD_SIZE[kind][0] * OLD_SIZE[kind][1]), kind, monsters: [], density: kind === 'city' ? 0 : kind === 'arena' ? 0.4 : kind === 'dungeon' ? 0.9 : kind === 'secret' ? 0.7 : 0.55, ...(boss ? { boss } : {}), connections: [], weather: WEATHER[biome], ...(HAZARD[biome] && kind !== 'city' ? { hazard: HAZARD[biome] } : {}), seed: hashStr(id) % 1000000, _parents: parents, _g: [gx, gy] }));
const byId = Object.fromEntries(maps.map(m => [m.id, m]));
// edges (symmetric)
const edges = [];
for (const m of maps) for (const p of m._parents) edges.push([p, m.id]);
// extra loops/shortcuts
edges.push(['gluttons_table', 'mire_edge'], ['colosseum_of_sins', 'pebble_shore']);
const dirOf = (a, b) => {
  const dx = byId[b]._g[0] - byId[a]._g[0], dy = byId[b]._g[1] - byId[a]._g[1];
  return Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? 'e' : 'w') : (dy >= 0 ? 's' : 'n');
};
const slots = {};
const add = (a, b, dir) => { (slots[a + dir] ||= []).push({ a, b, dir }); };
const seen = new Set();
for (const [a, b] of edges) {
  const k = a + '|' + b; if (seen.has(k) || a === b) continue; seen.add(k);
  const d = dirOf(a, b); add(a, b, d); add(b, a, OPP[d]);
}
for (const list of Object.values(slots)) {
  list.forEach(({ a, b, dir }, i) => {
    const m = byId[a]; const frac = (i + 1) / (list.length + 1);
    const x = dir === 'e' ? m.w - 2 : dir === 'w' ? 1 : Math.round(m.w * frac), y = dir === 's' ? m.h - 2 : dir === 'n' ? 1 : Math.round(m.h * frac);
    m.connections.push({ to: b, x, y, dir });
  });
}
for (const m of maps) {
  m.connections.sort((p, q) => p.to < q.to ? -1 : 1);
  if (m.kind !== 'dungeon' && m.kind !== 'arena' && m.connections.length) { const c = m.connections[0]; m.waypoint = { x: c.dir === 'e' ? c.x - 2 : c.dir === 'w' ? c.x + 2 : c.x, y: c.dir === 's' ? c.y - 2 : c.dir === 'n' ? c.y + 2 : c.y }; }
  else if (m.kind === 'dungeon' && m.connections.length) { const c = m.connections[0]; m.waypoint = { x: c.dir === 'e' ? c.x - 2 : c.dir === 'w' ? c.x + 2 : c.x, y: c.dir === 's' ? c.y - 2 : c.dir === 'n' ? c.y + 2 : c.y }; }
}
// big fields: the waypoint stands beside the central hub (spawn clearing) so a warp always lands mid-map, never on an edge
for (const m of maps) if (m.kind === 'field') m.waypoint = { x: (m.w >> 1) + 5, y: (m.h >> 1) + 2 };
// monsters per map: same biome, level overlap (+/-2), closest-first, >=3 and <=7; ensure every monster used somewhere
const pool = MONSTERS;
const center = m => (m.lvl[0] + m.lvl[1]) / 2;
for (const m of maps) {
  if (m.kind === 'city') continue;
  const range = m.lvl; let cands = pool.filter(x => x.biome === m.biome && x.lvl >= range[0] - 2 && x.lvl <= range[1] + 2);
  if (m.id === 'colosseum_of_sins') cands = pool.filter(x => x.lvl >= 10 && x.lvl <= 60 && x.rank !== 'normal' || x.lvl % 9 === 0);
  if (cands.length < 3) cands = pool.filter(x => x.biome === m.biome).sort((p, q) => Math.abs(p.lvl - center(m)) - Math.abs(q.lvl - center(m))).slice(0, 4);
  cands.sort((p, q) => Math.abs(p.lvl - center(m)) - Math.abs(q.lvl - center(m)));
  m.monsters = cands.slice(0, 7).map(x => x.id);
}
{
  const used = new Set(maps.flatMap(m => m.monsters));
  for (const x of pool) if (!used.has(x.id)) {
    const cand = maps.filter(m => m.biome === x.biome && m.kind !== 'city').sort((p, q) => Math.abs(center(p) - x.lvl) - Math.abs(center(q) - x.lvl))[0];
    cand.monsters.push(x.id);
  }
  // keep level ranges honest: widen to include assigned monsters
  for (const m of maps) if (m.monsters.length) { const ls = m.monsters.map(id => pool.find(p => p.id === id).lvl); m.lvl = [Math.min(m.lvl[0], ...ls), Math.max(m.lvl[1], ...ls)]; }
}
for (const m of maps) { m.gx = m._g[0]; m.gy = m._g[1]; delete m._parents; delete m._g; } // gx,gy: zone cell on the world grid (drives the world map)
export const MAPS = maps;
export const MAP_BY_ID = mkIndex(MAPS);
/** localized map name for a map id (never the raw id for known maps). lang: 'th' | 'en' */
export function mapName(id, lang = 'en') { const m = MAP_BY_ID[id]; return m ? (m.name?.[lang] || m.name?.en || id) : (id || ''); }
export const WORLD_GRAPH = Object.fromEntries(MAPS.map(m => [m.id, m.connections.map(c => c.to)]));
export const BOSS_MAP = Object.fromEntries(MAPS.filter(m => m.boss).map(m => [m.boss, m.id]));

// ---- Map hazards (D03): the 11 biome hazards. mode 'zone' = lingering area effect, 'burst' = telegraphed strike that repeats.
// tele = warning seconds before damage lands; dmg = fraction of player max HP per hit (burst) or per second (zone).
export const HAZARDS = {
  'thorn-brambles': { id: 'thorn-brambles', mode: 'zone', color: '#4a8a2a', name: L('Thorn Brambles', 'พงหนาม'), desc: L('Slows and makes you bleed while inside.', 'ทำให้ช้าและเลือดไหลขณะอยู่ภายใน'), r: 26, dmg: 0.012, slow: 0.55, status: 'bleed', n: 1.0 },
  quicksand: { id: 'quicksand', mode: 'zone', color: '#c9a45a', name: L('Quicksand', 'ทรายดูด'), desc: L('Heavily slows you; stay too long and you get rooted.', 'ทำให้ช้ามาก อยู่นานจะถูกตรึง'), r: 30, dmg: 0.004, slow: 0.35, root: 2.2, n: 0.9 },
  frostbite: { id: 'frostbite', mode: 'zone', color: '#9fe0ff', name: L('Frostbite Patches', 'น้ำแข็งกัด'), desc: L('Cold builds up while inside until you freeze.', 'ความเย็นสะสมจนแข็งตัว'), r: 28, dmg: 0.008, slow: 0.7, freeze: 3.0, n: 0.9 },
  'poison-pools': { id: 'poison-pools', mode: 'zone', color: '#7fe05a', name: L('Poison Pools', 'บ่อพิษ'), desc: L('Poisons you while you stand in it.', 'ทำให้ติดพิษขณะยืนอยู่'), r: 28, dmg: 0.015, status: 'poison', n: 1.1 },
  'lava-vents': { id: 'lava-vents', mode: 'burst', color: '#ff6a2a', name: L('Lava Vents', 'ปล่องลาวา'), desc: L('Vents erupt after a red warning ring.', 'ปล่องพุหลังวงแดงเตือน'), r: 22, dmg: 0.16, tele: 1.3, period: 4.2, status: 'burn', n: 1.0 },
  'collapsing-floor': { id: 'collapsing-floor', mode: 'burst', color: '#8a7a6a', name: L('Collapsing Floor', 'พื้นถล่ม'), desc: L('Cracked tiles collapse; leave before they fall.', 'พื้นร้าวจะถล่ม รีบออก'), r: 24, dmg: 0.18, tele: 1.6, period: 5.5, stun: 0.8, n: 0.9 },
  'curse-circles': { id: 'curse-circles', mode: 'zone', color: '#a050ff', name: L('Curse Circles', 'วงคำสาป'), desc: L('Drains mana and silences you while inside.', 'ดูดมานาและผนึกสกิลขณะอยู่ภายใน'), r: 28, dmg: 0.006, mpDrain: 0.08, status: 'silence', n: 0.9 },
  'brimstone-geysers': { id: 'brimstone-geysers', mode: 'burst', color: '#ff3a1a', name: L('Brimstone Geysers', 'น้ำพุกำมะถัน'), desc: L('Geysers burst with scalding fire after a warning.', 'น้ำพุระเบิดไฟร้อนหลังเตือน'), r: 26, dmg: 0.22, tele: 1.1, period: 3.8, status: 'burn', n: 1.0 },
  'smiting-light': { id: 'smiting-light', mode: 'burst', color: '#fff3a8', name: L('Smiting Light', 'แสงพิพากษา'), desc: L('Beams of holy light strike marked ground.', 'ลำแสงศักดิ์สิทธิ์ตกลงบนพื้นที่ถูกมาร์ก'), r: 20, dmg: 0.2, tele: 1.2, period: 3.2, n: 1.1 },
  'falling-rocks': { id: 'falling-rocks', mode: 'burst', color: '#9a8a7a', name: L('Falling Rocks', 'หินร่วง'), desc: L('A shadow grows, then rocks fall and stun.', 'เงาขยายก่อนหินจะตกใส่และทำให้มึน'), r: 18, dmg: 0.14, tele: 1.0, period: 3.0, stun: 0.6, n: 1.2 },
  'tidal-surge': { id: 'tidal-surge', mode: 'burst', color: '#4aa0ff', name: L('Tidal Surge', 'คลื่นซัด'), desc: L('Waves rush in after a ripple warning and push you back.', 'คลื่นซัดหลังริ้วเตือน ผลักคุณถอยหลัง'), r: 34, dmg: 0.1, tele: 1.4, period: 5.0, push: 56, n: 0.9 },
};
export const HAZARD_IDS = Object.keys(HAZARDS);

// ---- Locked gates and event-driven routes (D05, D09). Conditions: {lvl}, {quest} (accepted/done/claimed), {flag} (char.flags truthy), {event} (active world event), {all:[]}, {any:[]}.
const gateLvl = m => Math.max(1, m.lvl[0] - 5);
export const GATES = {
  hidden_grotto: { any: [{ quest: 'secret_grotto' }, { event: 'merchant-caravan' }] },
  gilded_vault: { any: [{ quest: 'secret_vault' }, { event: 'treasure-rain' }] },
  sleepers_vault: { any: [{ quest: 'secret_sloth' }, { event: 'eclipse' }] },
  mirror_sanctum: { any: [{ quest: 'secret_pride' }, { event: 'eclipse' }] },
  gluttons_table: { any: [{ event: 'harvest-bounty' }, { event: 'festival' }, { lvl: 44 }] },
  throne_of_ruin: { all: [{ flag: 'boss_baalzeth' }, { flag: 'boss_fallen_seraph' }] },
};
for (const m of maps) if ((m.kind === 'dungeon' || m.kind === 'arena') && m.id !== 'colosseum_of_sins' && !GATES[m.id]) GATES[m.id] = { lvl: gateLvl(m) };
else if (m.kind === 'dungeon' && GATES[m.id]) { /* explicit gate kept */ }
/** ctx: {lvl, questState(id)->bool, flags, events:string[]}. Returns {open, missing:[leaf]} (missing lists the unmet leaf conditions; for `any`, all alternatives). */
export function gateStatus(mapId, ctx) {
  const g = GATES[mapId]; if (!g) return { open: true, missing: [] };
  const leaf = c => c.lvl != null ? (ctx.lvl >= c.lvl) : c.quest ? !!ctx.questState?.(c.quest) : c.flag ? !!(ctx.flags && ctx.flags[c.flag]) : c.event ? (ctx.events || []).includes(c.event) : true;
  const ev = c => c.all ? c.all.every(ev) : c.any ? c.any.some(ev) : leaf(c);
  const flat = c => c.all ? c.all.flatMap(flat) : c.any ? c.any.flatMap(flat) : [c]; const open = ev(g);
  return { open, missing: open ? [] : flat(g).filter(c => !leaf(c)), any: !!g.any };
}
/** Level-based danger warning: recommended level range vs player level. 0 = safe, 1 = caution (>=4 under), 2 = deadly (>=9 under). */
export function dangerLevel(mapId, playerLvl) { const m = MAP_BY_ID[mapId]; if (!m || !m.lvl || m.kind === 'city') return { level: 0, rec: null }; const under = m.lvl[0] - playerLvl; return { level: under >= 9 ? 2 : under >= 4 ? 1 : 0, rec: m.lvl, under }; }
