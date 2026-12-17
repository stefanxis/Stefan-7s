/* systems/dungeon.js — hybrid procedural dungeons.
 * API: generateDungeon(seed, opts={size:'small'|'medium'|'large', biome, depth, sideModules}) -> d
 *   d = {seed,gridW,gridH,cell, rooms:[{id,type,x,y,w,h,doors:[{dir,to}],critical,gx,gy}], edges:[{a,b,dir,locked?,secret?,key?}], entrance, boss, secret?, keyRoom?, critical:[ids], biome}
 *   validateDungeon(d) -> {ok, errors[]}   reachability entrance->boss (with key logic), no isolated mandatory rooms, boss door accessible, unique ids, rooms in bounds & non-overlapping.
 * Deterministic by seed. Critical path: hand-designed beats (entrance, hall, trap corridor, key vault, mini-boss gate, boss) + random side modules (treasure/trap/puzzle/secret/elite/event).
 */
import { rng, hashStr } from '../core/rng.js';

export const CELL = 16;
export const ROOM_TYPES = ['entrance', 'combat', 'hall', 'treasure', 'trap', 'puzzle', 'secret', 'elite', 'event', 'key', 'checkpoint', 'miniboss', 'boss'];
const SIZES = { small: { len: 5, side: 3, w: 6, h: 6 }, medium: { len: 8, side: 6, w: 9, h: 9 }, large: { len: 12, side: 10, w: 12, h: 12 }, huge: { len: 17, side: 14, w: 13, h: 13 } };
const DIRS = { N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0] }; const OPP = { N: 'S', S: 'N', E: 'W', W: 'E' };
const CRIT_BEATS = ['hall', 'combat', 'trap', 'checkpoint', 'combat', 'elite', 'puzzle', 'combat', 'hall', 'trap', 'combat', 'checkpoint'];

let _override = null;
/** Run-scoped generator override (size/depth) used by dungeon modes (endless floors, challenge size). Deterministic: callers pass pure data. */
export function setDungeonOverride(o) { _override = o || null; }
export function generateDungeon(seed, opts = {}) {
  if (_override) opts = { ...opts, ..._override };
  const size = SIZES[opts.size] || SIZES.medium;
  for (let attempt = 0; attempt < 40; attempt++) {
    const r = rng(hashStr('dg:' + seed + ':' + attempt));
    const d = tryGen(seed, r, size, opts, attempt); if (d) { const v = validateDungeon(d); if (v.ok) return d; }
  }
  return fallback(seed, size, opts); // guaranteed linear dungeon
}
function mkRoom(id, type, gx, gy, r, size, critical) {
  const w = r.int(Math.min(5, size.w), size.w), h = r.int(Math.min(5, size.h), size.h);
  const x = gx * CELL + r.int(1, CELL - w - 1), y = gy * CELL + r.int(1, CELL - h - 1);
  return { id, type, x, y, w, h, gx, gy, doors: [], critical: !!critical };
}
function connect(d, a, b, extra) {
  const dx = b.gx - a.gx, dy = b.gy - a.gy; const dir = dx === 1 ? 'E' : dx === -1 ? 'W' : dy === 1 ? 'S' : 'N';
  d.edges.push({ a: a.id, b: b.id, dir, ...(extra || {}) });
  a.doors.push({ dir, to: b.id }); b.doors.push({ dir: OPP[dir], to: a.id });
}
function tryGen(seed, r, size, opts, attempt) {
  const L = size.len + (opts.depth ? Math.min(3, opts.depth >> 2) : 0);
  const occ = new Map(); const key = (x, y) => x + ',' + y;
  const gx0 = 0, gy0 = 0; const path = [[gx0, gy0]]; occ.set(key(gx0, gy0), true);
  let cur = [gx0, gy0];
  for (let i = 0; i < L; i++) { // self-avoiding walk with bias away from straight lines
    const cand = Object.values(DIRS).map(([dx, dy]) => [cur[0] + dx, cur[1] + dy]).filter(c => !occ.has(key(c[0], c[1])));
    if (!cand.length) return null; cur = r.pick(cand); occ.set(key(cur[0], cur[1]), true); path.push(cur);
  }
  const d = { seed, cell: CELL, rooms: [], edges: [], critical: [], biome: opts.biome || 'crypt', depth: opts.depth || 1 };
  let id = 0; const crit = [];
  const beats = []; for (let i = 1; i < path.length - 1; i++) beats.push(CRIT_BEATS[(i - 1 + attempt) % CRIT_BEATS.length]);
  if (path.length > 5) beats[Math.floor(beats.length * 0.7)] = 'miniboss';
  if (path.length > 9) beats[Math.floor(beats.length * 0.4)] = 'miniboss'; // large dungeons: a 2-step mini boss chain before the boss
  path.forEach((p, i) => { const type = i === 0 ? 'entrance' : i === path.length - 1 ? 'boss' : beats[i - 1]; const room = mkRoom('r' + id++, type, p[0], p[1], r, size, true); if (type === 'boss') { room.w = Math.max(room.w, Math.min(size.w, 8)); room.h = Math.max(room.h, Math.min(size.h, 8)); } d.rooms.push(room); crit.push(room); });
  for (let i = 0; i + 1 < crit.length; i++) connect(d, crit[i], crit[i + 1]);
  d.entrance = crit[0].id; d.boss = crit[crit.length - 1].id; d.critical = crit.map(c => c.id);
  d.chain = crit.filter(c => c.type === 'miniboss').map(c => c.id); // boss chain order (mini bosses first, then d.boss)
  // side modules
  const types = ['treasure', 'trap', 'puzzle', 'elite', 'event', 'treasure', 'combat'];
  let sides = size.side, placed = 0, secretDone = false, keyRoom = null;
  const roomAt = new Map(d.rooms.map(rm => [key(rm.gx, rm.gy), rm]));
  for (let g = 0; g < sides * 8 && placed < sides + 1; g++) {
    const anchors = d.rooms.filter(rm => rm.type !== 'boss' && rm.doors.length < 4);
    const a = r.pick(anchors); const [dn, [dx, dy]] = r.pick(Object.entries(DIRS)); const nx = a.gx + dx, ny = a.gy + dy; if (occ.has(key(nx, ny))) continue;
    if (a.doors.some(dd => dd.dir === dn)) continue;
    let type = types[placed % types.length];
    if (placed === 0) type = 'key';          // first side module is the key vault (opens boss door)
    else if (!secretDone && placed === 1 && size.side >= 3) { type = 'secret'; secretDone = true; }
    const room = mkRoom('r' + id++, type, nx, ny, r, size, false); occ.set(key(nx, ny), true); d.rooms.push(room); roomAt.set(key(nx, ny), room);
    connect(d, a, room, type === 'secret' ? { secret: true } : {}); if (type === 'key') keyRoom = room.id; if (type === 'secret') d.secret = room.id; placed++;
    // keep side rooms reachable from non-secret anchors only
    if (type === 'secret' && !a.critical && a.type === 'secret') return null;
  }
  if (!keyRoom) return null; d.keyRoom = keyRoom; d.hidden = d.secret || null; // hidden boss chamber = the secret room
  // extra loop edges between adjacent non-secret rooms (not to boss) for non-linearity
  for (const a of d.rooms) for (const [dn, [dx, dy]] of Object.entries(DIRS)) {
    const b = roomAt.get(key(a.gx + dx, a.gy + dy)); if (!b || a.id >= b.id || a.type === 'boss' || b.type === 'boss' || a.type === 'secret' || b.type === 'secret') continue;
    if (d.edges.some(e => (e.a === a.id && e.b === b.id) || (e.a === b.id && e.b === a.id))) continue;
    if (r.chance(0.35)) connect(d, a, b);
  }
  // lock the boss door: the edge into the boss room requires the key
  const bossEdge = d.edges.find(e => e.b === d.boss || e.a === d.boss); bossEdge.locked = true; bossEdge.key = d.keyRoom;
  // normalise grid to positive coordinates
  const minX = Math.min(...d.rooms.map(q => q.gx)), minY = Math.min(...d.rooms.map(q => q.gy));
  for (const q of d.rooms) { q.gx -= minX; q.gy -= minY; q.x -= minX * CELL; q.y -= minY * CELL; }
  d.gridW = Math.max(...d.rooms.map(q => q.gx)) + 1; d.gridH = Math.max(...d.rooms.map(q => q.gy)) + 1;
  return d;
}
function fallback(seed, size, opts) {
  const r = rng(hashStr('fb' + seed)); const d = { seed, cell: CELL, rooms: [], edges: [], critical: [], biome: opts.biome || 'crypt', depth: opts.depth || 1, fallback: true };
  const n = 4; for (let i = 0; i < n; i++) d.rooms.push(mkRoom('r' + i, i === 0 ? 'entrance' : i === n - 1 ? 'boss' : i === 1 ? 'hall' : 'combat', i, 0, r, size, true));
  d.rooms.push(mkRoom('r' + n, 'key', 1, 1, r, size, false));
  for (let i = 0; i < n - 1; i++) connect(d, d.rooms[i], d.rooms[i + 1]); connect(d, d.rooms[1], d.rooms[n]);
  d.entrance = 'r0'; d.boss = 'r' + (n - 1); d.keyRoom = 'r' + n; d.critical = ['r0', 'r1', 'r2', 'r3'];
  const be = d.edges.find(e => e.b === d.boss); be.locked = true; be.key = d.keyRoom; d.gridW = n; d.gridH = 2; return d;
}
/** Validate structural guarantees. */
export function validateDungeon(d) {
  const errors = []; if (!d || !Array.isArray(d.rooms) || !Array.isArray(d.edges)) return { ok: false, errors: ['malformed'] };
  const ids = new Set(d.rooms.map(r => r.id)); if (ids.size !== d.rooms.length) errors.push('duplicate-room-id');
  if (!ids.has(d.entrance)) errors.push('no-entrance'); if (!ids.has(d.boss)) errors.push('no-boss');
  for (const e of d.edges) if (!ids.has(e.a) || !ids.has(e.b)) errors.push('dangling-edge');
  if (errors.length) return { ok: false, errors };
  // overlap + bounds
  for (let i = 0; i < d.rooms.length; i++) { const a = d.rooms[i]; if (a.x < 0 || a.y < 0 || a.w < 3 || a.h < 3) errors.push('bad-room-' + a.id);
    for (let j = i + 1; j < d.rooms.length; j++) { const b = d.rooms[j]; if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) errors.push('overlap-' + a.id + '-' + b.id); } }
  const adj = new Map(d.rooms.map(r => [r.id, []])); for (const e of d.edges) { adj.get(e.a).push(e); adj.get(e.b).push(e); }
  // reachability helper: open = non-secret edges (secret optional), locked edge needs key room visited
  const reach = (haveKey, allowSecret) => { const seen = new Set([d.entrance]); const q = [d.entrance];
    while (q.length) { const c = q.pop(); for (const e of adj.get(c)) { if (e.locked && !haveKey) continue; if (e.secret && !allowSecret) continue; const o = e.a === c ? e.b : e.a; if (!seen.has(o)) { seen.add(o); q.push(o); } } } return seen; };
  const noKey = reach(false, false);
  if (d.keyRoom && !noKey.has(d.keyRoom)) errors.push('key-unreachable-without-key');
  const full = reach(true, false);
  if (!full.has(d.boss)) errors.push('boss-unreachable');
  // boss door accessible: at least one edge to boss, locked edge's key room exists
  const bossEdges = adj.get(d.boss); if (!bossEdges.length) errors.push('boss-no-door');
  for (const e of d.edges) if (e.locked && (!e.key || !ids.has(e.key))) errors.push('locked-without-key');
  // mandatory rooms (critical + key + non-secret) must be reachable
  for (const r of d.rooms) { if (r.type === 'secret') { if (!reach(true, true).has(r.id)) errors.push('secret-disconnected'); continue; } if (!full.has(r.id)) errors.push('disconnected-' + r.id); }
  // door consistency
  for (const e of d.edges) { const a = d.rooms.find(r => r.id === e.a), b = d.rooms.find(r => r.id === e.b); if (!a.doors.some(x => x.to === b.id) || !b.doors.some(x => x.to === a.id)) errors.push('door-mismatch'); }
  // critical path chain
  if (d.critical && d.critical[0] !== d.entrance) errors.push('critical-start');
  return { ok: errors.length === 0, errors };
}

/* ---------------------------------------------------------------------------------------------------------------
 * Dungeon modes, rule sets, difficulty tiers and modifiers (pure data + pure functions; Node-testable).
 * A "run" is the configuration a player confirms in the Dungeon Entry window; game code (game/dungeonplay.js) applies it.
 * ------------------------------------------------------------------------------------------------------------- */
const T = (en, th) => ({ en, th });
/** Per-dungeon identity rules. `fx` keys are consumed by dungeonplay.js (darkness, bloodthirst, noHeal, manaDrain, glass, haunted, brood, collapse, hazardMul). */
export const DUNGEON_RULES = {
  overgrowth: { name: T('Overgrowth', 'ป่ารกชัฏ'), desc: T('Thorn and spore hazards cover twice as much of the floor.', 'หนามและสปอร์ปกคลุมพื้นที่เป็นสองเท่า'), fx: { hazardMul: 2 } },
  drowning: { name: T('Drowning Pressure', 'แรงอัดใต้น้ำ'), desc: T('Mana drains steadily. Spend it wisely.', 'มานารั่วไหลต่อเนื่อง ใช้ให้คุ้ม'), fx: { manaDrain: 0.025 } },
  brood: { name: T('Brood Calls', 'เสียงเรียกฝูง'), desc: T('Reinforcements hatch every 50 seconds.', 'กองหนุนฟักออกมาทุก 50 วินาที'), fx: { brood: 50 } },
  sandcurse: { name: T('Curse of Sands', 'คำสาปทราย'), desc: T('All healing is blocked, potions included.', 'ฟื้นฟูเลือดไม่ได้เลย รวมถึงยา'), fx: { noHeal: true } },
  venom: { name: T('Venom Thirst', 'กระหายพิษ'), desc: T('You bleed life steadily; kills restore a little.', 'เลือดไหลต่อเนื่อง แต่การสังหารฟื้นฟูบางส่วน'), fx: { bloodthirst: 0.006, killHeal: 0.04 } },
  whiteout: { name: T('Whiteout', 'พายุหิมะบัง'), desc: T('Vision is limited to a small circle around you.', 'มองเห็นได้เพียงวงแคบรอบตัว'), fx: { darkness: 70 } },
  flux: { name: T('Arcane Flux', 'กระแสอาคมปั่นป่วน'), desc: T('You take 30% more damage.', 'คุณรับความเสียหายเพิ่ม 30%'), fx: { glass: 0.3 } },
  restless: { name: T('Restless Dead', 'ผู้ตายไม่สงบ'), desc: T('Wraiths rise near you every 40 seconds.', 'วิญญาณผุดใกล้ตัวทุก 40 วินาที'), fx: { haunted: 40 } },
  inferno: { name: T('Collapsing Core', 'แกนกำลังพังทลาย'), desc: T('A 9 minute countdown. When it ends the dungeon collapses.', 'นับถอยหลัง 9 นาที เมื่อหมดดันเจี้ยนจะถล่ม'), fx: { collapse: 540 } },
  sinpressure: { name: T('Sin Pressure', 'แรงกดบาป'), desc: T('Bloodthirst plus 30% more damage taken.', 'เลือดไหล และรับความเสียหายเพิ่ม 30%'), fx: { bloodthirst: 0.004, glass: 0.3, killHeal: 0.05 } },
  smiting: { name: T('Blinding Light', 'แสงบดบัง'), desc: T('Doubled hazards and a narrow field of vision.', 'อันตรายสองเท่าและมองเห็นแคบ'), fx: { hazardMul: 2, darkness: 110 } },
};
export const DUNGEON_RULE_OF = {
  root_warren: ['overgrowth'], kraken_depths: ['drowning'], matriarch_nest: ['brood'], pharaoh_tomb: ['sandcurse'], hydra_lair: ['venom'],
  frost_citadel: ['whiteout'], mad_archive: ['flux'], bone_throne: ['restless'], ignarok_core: ['inferno'], baalzeth_keep: ['sinpressure'], hollow_firmament: ['smiting'],
};
export const rulesFor = mapId => (DUNGEON_RULE_OF[mapId] || []).map(id => ({ id, ...DUNGEON_RULES[id] }));

export const DIFFICULTIES = [
  { id: 'normal', name: T('Normal', 'ปกติ'), hp: 1, atk: 1, spd: 1, reward: 1, maxMods: 2, color: '#9fd0ff' },
  { id: 'hard', name: T('Hard', 'ยาก'), hp: 1.5, atk: 1.25, spd: 1.04, reward: 1.5, maxMods: 3, color: '#ffd84a', tier: T('Ascended', 'อะเซนเดด') },
  { id: 'nightmare', name: T('Nightmare', 'ฝันร้าย'), hp: 2.4, atk: 1.6, spd: 1.08, reward: 2.3, maxMods: 4, color: '#ff8a4a', tier: T('Nightmare', 'ฝันร้าย') },
  { id: 'mythic', name: T('Mythic', 'ตำนาน'), hp: 4, atk: 2.2, spd: 1.12, reward: 3.6, maxMods: 5, color: '#ff4d6a', tier: T('Mythic', 'มิธิค') },
];
export const DIFF_BY_ID = Object.fromEntries(DIFFICULTIES.map(d => [d.id, d]));
/** Boss affixes added by difficulty tier (mechanics, not just HP). Consumed by dungeonplay.js updateBossAffixes. */
export const BOSS_AFFIXES = {
  regenerating: { name: T('Regenerating', 'ฟื้นฟูตัว'), desc: T('Heals 0.6% max HP per second out of reach.', 'ฟื้น 0.6% ต่อวินาที') },
  hasted: { name: T('Hasted', 'ว่องไว'), desc: T('Moves and attacks 20% faster.', 'เคลื่อนที่และโจมตีไวขึ้น 20%') },
  warded: { name: T('Warded', 'มีเกราะอาคม'), desc: T('Renews a damage shield every 25 seconds.', 'สร้างโล่ซ้ำทุก 25 วินาที') },
  summoner: { name: T('Summoner', 'ผู้เรียกลูกสมุน'), desc: T('Calls minions every 18 seconds.', 'เรียกลูกสมุนทุก 18 วินาที') },
  scorching: { name: T('Scorching', 'แผดเผา'), desc: T('Marks the ground under you with delayed fire.', 'ทิ้งเปลวไฟหน่วงเวลาใต้เท้าคุณ') },
};
export const AFFIXES_BY_DIFF = { normal: [], hard: ['regenerating'], nightmare: ['regenerating', 'hasted', 'summoner'], mythic: ['regenerating', 'hasted', 'summoner', 'warded', 'scorching'] };

export const MODIFIERS = {
  swarm: { name: T('Swarm', 'ฝูงล้น'), desc: T('+40% monsters.', 'มอนสเตอร์เพิ่ม 40%'), reward: 0.25, mon: { extra: 0.4 } },
  swift: { name: T('Swift', 'ว่องไว'), desc: T('Monsters move 25% faster.', 'มอนสเตอร์เร็วขึ้น 25%'), reward: 0.2, mon: { spd: 1.25 } },
  brutal: { name: T('Brutal', 'โหดเหี้ยม'), desc: T('Monsters deal 35% more damage.', 'มอนสเตอร์ทำดาเมจเพิ่ม 35%'), reward: 0.25, mon: { atk: 1.35 } },
  armored: { name: T('Armored', 'เกราะหนา'), desc: T('Monsters have 50% more HP.', 'มอนสเตอร์เลือดเพิ่ม 50%'), reward: 0.2, mon: { hp: 1.5 } },
  regen: { name: T('Regenerating', 'ฟื้นตัวเอง'), desc: T('Monsters recover 1% HP per second.', 'มอนสเตอร์ฟื้น 1% ต่อวินาที'), reward: 0.2, mon: { regen: 0.01 } },
  explosive: { name: T('Explosive', 'ระเบิดตอนตาย'), desc: T('Monsters explode shortly after dying.', 'มอนสเตอร์ระเบิดหลังตายไม่นาน'), reward: 0.3, mon: { explode: true } },
  frail: { name: T('Frail', 'ร่างเปราะ'), desc: T('Your max HP is reduced by 30%.', 'เลือดสูงสุดลด 30%'), reward: 0.3, plr: { hp: 0.7 } },
  dull: { name: T('Dulled', 'ทื่อ'), desc: T('Your attack and magic are reduced by 15%.', 'พลังโจมตีและเวทลด 15%'), reward: 0.25, plr: { atk: 0.85 } },
  nopotion: { name: T('No Potions', 'ห้ามใช้ยา'), desc: T('Potions cannot be used.', 'ใช้ยาไม่ได้'), reward: 0.3, plr: { noPotion: true } },
};
export const MODIFIER_IDS = Object.keys(MODIFIERS);

export const DUNGEON_MODES = {
  normal: { id: 'normal', name: T('Normal', 'ปกติ'), desc: T('Clear the dungeon and defeat its boss.', 'ผ่านดันเจี้ยนและพิชิตบอส'), reward: 1 },
  elite: { id: 'elite', name: T('Elite', 'อีลีท'), desc: T('Elite and champion packs fill every room.', 'มอนสเตอร์อีลีทและแชมเปี้ยนเต็มทุกห้อง'), reward: 1.5, elite: true },
  boss: { id: 'boss', name: T('Boss Rush', 'ล่าบอส'), desc: T('Boss door is open and the halls are empty. Pure boss fight.', 'ประตูบอสเปิด ทางเดินว่าง เน้นสู้บอส'), reward: 0.8, bossOnly: true },
  endless: { id: 'endless', name: T('Endless', 'ไม่รู้จบ'), desc: T('Descend floor after floor. Each floor is harder. Death ends the run.', 'ลงไปเรื่อยๆ ยิ่งลึกยิ่งยาก ตายแล้วจบ'), reward: 1.2, endless: true },
  challenge: { id: 'challenge', name: T('Challenge', 'ท้าทาย'), desc: T('Timed, no potions, forced modifiers, large rewards.', 'จับเวลา ห้ามยา มีม็อดเดอร์บังคับ รางวัลสูง'), reward: 2, timeLimit: 600, forceMods: ['nopotion', 'brutal'], size: 'huge' },
  seasonal: { id: 'seasonal', name: T('Seasonal', 'ประจำฤดูกาล'), desc: T('This ladder season’s featured modifier set with a bonus.', 'ม็อดเดอร์ประจำฤดูกาลพร้อมโบนัส'), reward: 1.4, seasonal: true },
};
export const MODE_IDS = Object.keys(DUNGEON_MODES);
/** Seasonal featured modifiers rotate with the ladder season (deterministic). */
export function seasonalMods(season) { const a = MODIFIER_IDS.filter(id => id !== 'nopotion'); const i = ((season | 0) * 3 + 1) % a.length; return [a[i], a[(i + 4) % a.length]]; }

/** Floor scaling for Endless mode. floor starts at 1. */
export function endlessFloor(floor) {
  const f = Math.max(1, floor | 0);
  return { floor: f, hp: 1 + 0.2 * (f - 1), atk: 1 + 0.12 * (f - 1), reward: 1 + 0.15 * (f - 1), size: f <= 2 ? 'medium' : f <= 5 ? 'large' : 'huge', depth: f, seedOffset: f * 7919 };
}

/**
 * Build the run description. input: {mapId, mode, diff, mods[], season, floor}. mapDef: map record (lvl, kind).
 * Returns {mapId, mode, diff, mods[], rules[], mul:{hp,atk,spd,reward,exp}, timeLimit, size, floor, affixes[], noPotion, extraMonsters, elite, bossOnly, endless, plrHp, plrAtk}.
 */
export function buildRun(input, mapDef) {
  const mode = DUNGEON_MODES[input.mode] || DUNGEON_MODES.normal, diff = DIFF_BY_ID[input.diff] || DIFFICULTIES[0];
  let mods = [...new Set((input.mods || []).filter(m => MODIFIERS[m]))];
  if (mode.forceMods) for (const m of mode.forceMods) if (!mods.includes(m)) mods.push(m);
  if (mode.seasonal) for (const m of seasonalMods(input.season || 0)) if (!mods.includes(m)) mods.push(m);
  const floor = Math.max(1, input.floor | 0 || 1), ef = mode.endless ? endlessFloor(floor) : null;
  let hp = diff.hp, atk = diff.atk, spd = diff.spd, reward = diff.reward * mode.reward, extra = 0, plrHp = 1, plrAtk = 1, noPotion = false;
  for (const id of mods) { const m = MODIFIERS[id]; reward += diff.reward * m.reward * 0.5;
    if (m.mon) { hp *= m.mon.hp || 1; atk *= m.mon.atk || 1; spd *= m.mon.spd || 1; extra += m.mon.extra || 0; }
    if (m.plr) { plrHp *= m.plr.hp || 1; plrAtk *= m.plr.atk || 1; if (m.plr.noPotion) noPotion = true; } }
  if (ef) { hp *= ef.hp; atk *= ef.atk; reward *= ef.reward; }
  const rules = rulesFor(input.mapId); reward *= 1 + rules.length * 0.1;
  return { mapId: input.mapId, mode: mode.id, diff: diff.id, mods, rules: rules.map(r => r.id), floor, size: ef ? ef.size : mode.size || 'huge', depth: ef ? ef.depth : 1,
    mul: { hp, atk, spd, reward: Math.round(reward * 100) / 100, exp: Math.round(reward * 100) / 100 }, timeLimit: mode.timeLimit || 0, affixes: AFFIXES_BY_DIFF[diff.id] || [],
    noPotion, extraMonsters: extra, elite: !!mode.elite, bossOnly: !!mode.bossOnly, endless: !!mode.endless, plrHp, plrAtk, seedOffset: ef ? ef.seedOffset : 0 };
}
/** Entry checks: level requirement per tier, modifier cap, endless/challenge need level. Returns {ok, reasons[], warnings[]}. */
export function validateRun(run, mapDef, playerLvl) {
  const reasons = [], warnings = []; const diff = DIFF_BY_ID[run.diff]; if (!diff) reasons.push('bad-diff');
  if (!DUNGEON_MODES[run.mode]) reasons.push('bad-mode');
  const lo = mapDef?.lvl?.[0] || 1, hi = mapDef?.lvl?.[1] || lo;
  if (run.diff === 'nightmare' && playerLvl < lo) reasons.push('need-lvl:' + lo);
  if (run.diff === 'mythic' && playerLvl < hi) reasons.push('need-lvl:' + hi);
  if (run.mode === 'challenge' && playerLvl < lo) reasons.push('need-lvl:' + lo);
  const chosen = run.mods.filter(m => !(DUNGEON_MODES[run.mode].forceMods || []).includes(m) && !(DUNGEON_MODES[run.mode].seasonal && seasonalMods(0).includes(m)));
  if (diff && run.mods.length > diff.maxMods + (DUNGEON_MODES[run.mode].forceMods || []).length + (DUNGEON_MODES[run.mode].seasonal ? 2 : 0)) reasons.push('too-many-mods');
  if (playerLvl < lo - 4) warnings.push('under-level:' + lo);
  if (run.mods.includes('nopotion') && playerLvl < hi) warnings.push('no-potion-risky');
  void chosen; return { ok: reasons.length === 0, reasons, warnings };
}
/** Dungeon checkpoint selection: nearest 'checkpoint' room reached on the critical path. */
export function checkpointRooms(d) { return (d?.rooms || []).filter(r => r.type === 'checkpoint').map(r => r.id); }
