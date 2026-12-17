/* systems/worldfx.js — pure (node-testable) rules for the core loop: version/patch notes, weather modifiers,
 * death penalty, save anomaly detection, checkpoint lookup, ambient-adventurer presentation helpers.
 * Everything here is deterministic and free of DOM / Game references; game/worldplay.js applies it to the running game.
 */
import { hashStr } from '../core/rng.js';
import { genderOf } from '../art/gender.js';

export const VERSION = '0.2.0';
export const BUILD_CHANNEL = 'dev';
export const SAVE_SCHEMA_NOTE = 'Saves from v0.1 load unchanged; new fields (anomaly flags, presets, reward mercs, world chronicle) are optional and default when missing.';
export const PATCH_NOTES = [
  { v: '0.2.0', date: '2026-12', en: ['Death now costs EXP (never a level) and equipment durability; dungeon checkpoints are real respawn points.', 'World events change gameplay: spawn rates, EXP and gold, drops, plague damage, meteor chests, invasion waves, demon portals, caravans.', 'Weather has gameplay effects: movement speed, vision, elemental damage affinity.', 'AI adventurers walk the world; talk to them to read profiles. World news and history log added.', 'World boss raids: AI adventurers chip the awakened boss; your damage share sets the reward grade.', 'Mercenaries: gear slots, signature skills, follow/hold/focus/guard orders, and reward-only recruits.', 'Guilds: weekly goals, leader succession and rebellions, betrayals, territory ownership.', 'Traveling merchants with personalities and scarcity-driven prices.', 'Admin diagnostics: frame graph, low-end simulation.'], th: ['ตายแล้วเสีย EXP (ไม่ลดเลเวล) และความทนทานอุปกรณ์ เช็คพอยต์ในดันเจี้ยนเป็นจุดเกิดจริง', 'เหตุการณ์โลกมีผลต่อเกม: อัตราเกิด EXP ทอง ดรอป พิษระบาด อุกกาบาต กองทัพบุก ประตูปีศาจ ขบวนพ่อค้า', 'สภาพอากาศมีผล: ความเร็ว ทัศนวิสัย ธาตุเสริม/อ่อน', 'นักผจญภัย AI เดินในโลก คุยเพื่อดูโปรไฟล์ มีข่าวโลกและประวัติศาสตร์', 'เรด บอสโลก: นักผจญภัย AI ช่วยโจมตีบอสที่ตื่น ส่วนแบ่งดาเมจของคุณกำหนดเกรดรางวัล', 'ทหารรับจ้าง: ช่องอุปกรณ์ สกิลประจำตัว คำสั่งตาม/อยู่/โฟกัส/อารักขา และทหารรางวัลพิเศษ', 'กิลด์: เป้าหมายรายสัปดาห์ การสืบทอดผู้นำ กบฏ การทรยศ ดินแดน', 'พ่อค้าเร่ร่อนมีนิสัยและราคาตามความขาดแคลน', 'เครื่องมือแอดมิน: กราฟเฟรม จำลองเครื่องสเปกต่ำ'] },
  { v: '0.1.0', date: '2026-10', en: ['First playable build: 6 classes, 7 sins, 240 skills, procedural world and dungeons, arena, economy simulation.'], th: ['เวอร์ชันเล่นได้ครั้งแรก: 6 อาชีพ 7 บาป 240 สกิล โลกและดันเจี้ยนสุ่ม สังเวียน ระบบเศรษฐกิจจำลอง'] },
];
export const ROADMAP = [
  { en: 'Playable guild war map and raid arena (arena agent).', th: 'แมปสงครามกิลด์และสนามเรดที่เล่นได้' },
  { en: 'More classes via CLASS_DEFS (old saves keep loading).', th: 'เพิ่มอาชีพผ่าน CLASS_DEFS (เซฟเก่ายังโหลดได้)' },
  { en: 'Web Worker for the world simulation.', th: 'ย้ายการจำลองโลกไป Web Worker' },
];
export function versionString() { return VERSION + '-' + BUILD_CHANNEL; }

// ---- weather -------------------------------------------------------------------------------------------------------
// vision 1 = full; speed multiplies player walk speed; el: elemental damage affinity (+ = those elements hit harder for BOTH sides' attacks
// through resist: monsters get -x resist (player deals more), the player gets -x resist (monsters deal more)); hpRegen multiplies regen.
export const WEATHER_MODS = {
  clear: { name: { en: 'Clear', th: 'ฟ้าใส' } },
  none: { name: { en: 'Still air', th: 'อากาศนิ่ง' } },
  fog: { name: { en: 'Fog', th: 'หมอก' }, vision: 0.72, speed: 1, el: { dark: 0.1, holy: -0.1 }, stealth: 0.75 },
  sandstorm: { name: { en: 'Sandstorm', th: 'พายุทราย' }, vision: 0.62, speed: 0.92, el: { physical: 0.05, ice: -0.1 }, stealth: 0.7 },
  blizzard: { name: { en: 'Blizzard', th: 'พายุหิมะ' }, vision: 0.7, speed: 0.9, el: { ice: 0.25, fire: -0.2 }, stealth: 0.75 },
  miasma: { name: { en: 'Miasma', th: 'ไอพิษ' }, vision: 0.85, speed: 0.96, el: { poison: 0.25, holy: -0.1 }, hpRegen: 0.5 },
  ashfall: { name: { en: 'Ashfall', th: 'เถ้าถ่านโปรยปราย' }, vision: 0.85, speed: 1, el: { fire: 0.2, ice: -0.15 } },
  dust: { name: { en: 'Dust', th: 'ฝุ่นคลุ้ง' }, vision: 0.88, speed: 1, el: {}, stealth: 0.9 },
  embers: { name: { en: 'Embers', th: 'ถ่านลุกโชน' }, vision: 0.9, speed: 1, el: { fire: 0.25, ice: -0.2 } },
  godrays: { name: { en: 'Godrays', th: 'แสงสวรรค์' }, vision: 1, speed: 1.04, el: { holy: 0.2, dark: -0.15 }, hpRegen: 1.3 },
  rain: { name: { en: 'Rain', th: 'ฝนตก' }, vision: 0.88, speed: 0.97, el: { lightning: 0.2, fire: -0.15 } },
};
const ZERO = { vision: 1, speed: 1, el: {}, stealth: 1, hpRegen: 1 };
/** normalised modifiers for a weather kind (unknown kinds are neutral) */
export function weatherMods(kind) { const w = WEATHER_MODS[kind] || {}; return { kind: kind || 'none', name: w.name || WEATHER_MODS.none.name, vision: w.vision ?? ZERO.vision, speed: w.speed ?? ZERO.speed, el: w.el || ZERO.el, stealth: w.stealth ?? ZERO.stealth, hpRegen: w.hpRegen ?? ZERO.hpRegen }; }
/** elemental resist adjustment table for entities in this weather: positive affinity => target takes more damage => resist is lowered */
export function weatherResist(mods) { const r = {}; for (const k in mods.el) r[k] = -mods.el[k]; return r; }
export function weatherSummary(mods, lang = 'en') {
  const bits = []; if (mods.vision < 0.97) bits.push((lang === 'th' ? 'ทัศนวิสัย ' : 'Vision ') + Math.round(mods.vision * 100) + '%'); if (Math.abs(mods.speed - 1) > 0.01) bits.push((lang === 'th' ? 'เร็ว ' : 'Speed ') + (mods.speed > 1 ? '+' : '') + Math.round((mods.speed - 1) * 100) + '%');
  for (const k in mods.el) bits.push(k + ' ' + (mods.el[k] > 0 ? '+' : '') + Math.round(mods.el[k] * 100) + '%'); if (mods.hpRegen !== 1) bits.push((lang === 'th' ? 'ฟื้น HP x' : 'HP regen x') + mods.hpRegen); return bits.join(' · ');
}
export function mergeResist(base, extra) { if (!extra || !Object.keys(extra).length) return base; const out = { ...(base || {}) }; for (const k in extra) out[k] = (out[k] || 0) + extra[k]; return out; }

// ---- death penalty (GDD 30: lose some EXP but never a level, equipment loses durability, no item loss) -----------------
export const DEATH = { expPct: 0.12, goldPct: 0.03, durabilityPct: 0.1, arenaFree: true };
/** returns { expLoss, goldLoss, durabilityPct }. expNeed = exp required for the current level (or paragon level). Never drops a level. */
export function deathPenalty(char, expNeed, o = {}) {
  if (o.free) return { expLoss: 0, goldLoss: 0, durabilityPct: 0 };
  const exp = Math.max(0, char.exp || 0); const want = Math.floor(expNeed * DEATH.expPct * (o.mul || 1));
  return { expLoss: Math.min(exp, want), goldLoss: Math.min(char.gold || 0, Math.floor((char.gold || 0) * DEATH.goldPct * (o.mul || 1))), durabilityPct: DEATH.durabilityPct * (o.mul || 1) };
}
/** apply a durability percentage loss to a list of item instances that carry `dur`/`durability` fields (items agent field names). returns number damaged */
export function applyDurabilityLoss(insts, pct) {
  let n = 0; for (const it of insts || []) { if (!it) continue; const key = typeof it.durability === 'number' ? 'durability' : typeof it.dur === 'number' ? 'dur' : null; if (!key) continue; const mk = key === 'durability' ? 'maxDurability' : 'maxDur'; const max = it[mk] || it.durMax || 100; it[key] = Math.max(0, Math.round(it[key] - max * pct)); n++; }
  return n;
}
/** the checkpoint room (tile rect) containing tile (tx,ty), if any */
export function checkpointAt(dungeon, tx, ty) { for (const r of (dungeon && dungeon.rooms) || []) if (r.type === 'checkpoint' && tx >= r.x && tx < r.x + r.w && ty >= r.y && ty < r.y + r.h) return r; return null; }

// ---- save anomaly flags (soft: recorded for QA, never punished, never blocks play) -------------------------------------
export const ANOMALY_LIMITS = { goldJump: 2_000_000, goldRatio: 50, levelJump: 12, expMax: 1e9 };
/** compare a loaded save with the last known save meta; returns [{code, detail}] */
export function detectAnomalies(data, prev) {
  const out = []; if (!data || !data.char) return out; const c = data.char; const lvl = c.lvl | 0, gold = data.gold || 0;
  if (gold > 1e9) out.push({ code: 'gold-huge', detail: gold });
  if (c.exp > ANOMALY_LIMITS.expMax) out.push({ code: 'exp-huge', detail: c.exp });
  if (lvl >= 90 && (data.records?.playtime || data.world?.playtime || 0) < 600) out.push({ code: 'level-vs-playtime', detail: lvl });
  const inv = (data.inventory && data.inventory.slots) || []; for (const it of inv) if (it && (it.qty > 9999 || (it.enh | 0) > 12 && !it.test)) { out.push({ code: 'item-odd', detail: it.id }); break; }
  if (prev) { if (gold - (prev.gold || 0) > ANOMALY_LIMITS.goldJump && gold > (prev.gold || 1) * ANOMALY_LIMITS.goldRatio) out.push({ code: 'gold-jump', detail: (prev.gold || 0) + '->' + gold }); if (lvl - (prev.lvl || 1) > ANOMALY_LIMITS.levelJump) out.push({ code: 'level-jump', detail: (prev.lvl || 1) + '->' + lvl }); }
  return out;
}
/** merge new anomaly flags into the record kept in save (cap 30, dedupe by code+detail) */
export function recordAnomalies(list, found, when) { const out = (list || []).slice(); for (const f of found) if (!out.some(o => o.code === f.code && String(o.detail) === String(f.detail))) out.push({ ...f, t: when || 0 }); return out.slice(-30); }

// ---- presets (A23 save field) -------------------------------------------------------------------------------------------
export const PRESET_KINDS = ['farming', 'boss', 'pvp'];
export function newPresets() { return { v: 1, slots: PRESET_KINDS.map(k => ({ kind: k, name: k, hotbar: null, loadout: null, alloc: null })) }; }
export function normalizePresets(p) { const base = newPresets(); if (!p || typeof p !== 'object' || !Array.isArray(p.slots)) return base; for (const s of p.slots) { const i = base.slots.findIndex(x => x.kind === s.kind); if (i >= 0 && s && typeof s === 'object') base.slots[i] = { ...base.slots[i], ...s }; else if (s && typeof s.kind === 'string' && base.slots.length < 9) base.slots.push(s); } return base; }
export function suggestPreset(mapKind, bossPresent) { return bossPresent ? 'boss' : mapKind === 'arena' ? 'pvp' : 'farming'; }

// ---- ambient adventurers (presentation seed) ---------------------------------------------------------------------
const SINS = ['pride', 'greed', 'lust', 'envy', 'gluttony', 'wrath', 'sloth'];
const WEAPON = { swordsman: 'sword', archer: 'bow', mage: 'staff', assassin: 'dagger', paladin: 'mace', necromancer: 'tome' };
export function adventurerLook(a) { const h = hashStr(a.id); return { cls: a.cls, sin: SINS[h % SINS.length], weaponType: WEAPON[a.cls] || 'sword', seed: h % 9973, gender: genderOf(a) }; }
export const ADV_TITLES = { legend: { en: 'Legend', th: 'ตำนาน' }, bossbane: { en: 'Bossbane', th: 'ผู้ล้มบอส' }, renowned: { en: 'Renowned', th: 'ชื่อเสียงโด่งดัง' }, notorious: { en: 'Notorious', th: 'ฉาวโฉ่' } };
