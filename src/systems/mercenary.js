/* systems/mercenary.js — hire catalog + stats.
 * API: MERC_CATALOG (>=8 types), hireMercenary(typeId, {gold,lvl,rng,contractDays}) -> {ok,merc,cost}
 *   mercenaryStats(merc) -> stats obj (role scaled, level, equipment {slot:{base stats}} optional)
 *   tickMercenary(merc, dtSeconds, {winning?, paid?}) -> {expired,left} ; renew(merc, gold) ; addMercExp(merc, n)
 *   wagePerDay(merc) (currency sink); MERC_ROLES
 */
import { clamp } from './data.js';
import { expToLevel } from './stats.js';

export const MERC_ROLES = ['tank', 'dps', 'support'];
export const DAY = 86400;
export const MERC_CATALOG = [
  { id: 'militia', name: { en: 'Town Militia', th: 'ทหารอาสาเมือง' }, role: 'tank', rarity: 0, cost: 200, base: { hp: 160, atk: 8, def: 10 }, skill: 'shield-wall', special: false },
  { id: 'footman', name: { en: 'Footman', th: 'ทหารราบ' }, role: 'tank', rarity: 1, cost: 450, base: { hp: 220, atk: 11, def: 14 }, skill: 'taunt', special: false },
  { id: 'archer-for-hire', name: { en: 'Hired Archer', th: 'นักธนูรับจ้าง' }, role: 'dps', rarity: 0, cost: 260, base: { hp: 100, atk: 15, def: 5 }, skill: 'volley', special: false },
  { id: 'swordsman-for-hire', name: { en: 'Sellsword', th: 'ทหารรับจ้างดาบ' }, role: 'dps', rarity: 1, cost: 500, base: { hp: 140, atk: 18, def: 8 }, skill: 'cleave', special: false },
  { id: 'cleric', name: { en: 'Wandering Cleric', th: 'นักบวชพเนจร' }, role: 'support', rarity: 1, cost: 520, base: { hp: 110, atk: 6, def: 6, matk: 14 }, skill: 'mend', special: false },
  { id: 'hedge-mage', name: { en: 'Hedge Mage', th: 'จอมเวทพเนจร' }, role: 'dps', rarity: 2, cost: 900, base: { hp: 90, atk: 5, matk: 26, def: 4 }, skill: 'firebolt', special: false },
  { id: 'knight-errant', name: { en: 'Knight Errant', th: 'อัศวินพเนจร' }, role: 'tank', rarity: 2, cost: 1100, base: { hp: 320, atk: 16, def: 22 }, skill: 'bulwark', special: false },
  { id: 'bard', name: { en: 'Battle Bard', th: 'กวีสงคราม' }, role: 'support', rarity: 2, cost: 950, base: { hp: 120, atk: 8, matk: 16, def: 7 }, skill: 'inspire', special: false },
  { id: 'fallen-paladin', name: { en: 'Fallen Paladin', th: 'พาลาดินผู้ตกต่ำ' }, role: 'tank', rarity: 4, cost: 0, base: { hp: 520, atk: 28, def: 36 }, skill: 'judgement', special: true },
  { id: 'shadow-blade', name: { en: 'Shadow Blade', th: 'ใบมีดเงา' }, role: 'dps', rarity: 4, cost: 0, base: { hp: 210, atk: 52, def: 10 }, skill: 'umbral-strike', special: true },
  { id: 'soul-warden', name: { en: 'Soul Warden', th: 'ผู้พิทักษ์วิญญาณ' }, role: 'support', rarity: 4, cost: 0, base: { hp: 260, atk: 14, matk: 44, def: 14 }, skill: 'soul-ward', special: true },
  { id: 'dragonkin-lancer', name: { en: 'Dragonkin Lancer', th: 'ทหารหอกมังกร' }, role: 'dps', rarity: 5, cost: 0, base: { hp: 340, atk: 70, def: 20 }, skill: 'dragon-lance', special: true },
  { id: 'ancient-golem', name: { en: 'Ancient Golem', th: 'โกเลมโบราณ' }, role: 'tank', rarity: 5, cost: 0, base: { hp: 900, atk: 40, def: 60 }, skill: 'quake', special: true },
];
export const MERC_SLOTS = ['weapon', 'armor', 'trinket'];
export const MERC_ORDERS = ['follow', 'hold', 'focus', 'guard'];
export const MERC_ORDER_INFO = { follow: { en: 'Follow and assist', th: 'ตามและช่วยรบ' }, hold: { en: 'Hold position', th: 'ยืนประจำที่' }, focus: { en: 'Focus my target / boss', th: 'โฟกัสเป้าหมายฉัน / บอส' }, guard: { en: 'Guard me (stay close)', th: 'อารักขาฉัน (อยู่ใกล้)' } };
/** signature skills: kind drives game/glue.js mercSkill(); cd in seconds */
export const MERC_SKILLS = {
  'shield-wall': { name: { en: 'Shield Wall', th: 'กำแพงโล่' }, cd: 14, kind: 'guard', stat: 'def', pct: 25, dur: 6 },
  taunt: { name: { en: 'Taunt', th: 'ยั่วยุ' }, cd: 12, kind: 'taunt', radius: 90 },
  volley: { name: { en: 'Arrow Volley', th: 'ห่าธนู' }, cd: 10, kind: 'volley', n: 5, mul: 1.1 },
  cleave: { name: { en: 'Cleave', th: 'ฟันกวาด' }, cd: 9, kind: 'cleave', radius: 44, mul: 2.2 },
  mend: { name: { en: 'Mend', th: 'เยียวยา' }, cd: 12, kind: 'heal', pct: 0.3 },
  firebolt: { name: { en: 'Firebolt', th: 'ลูกไฟ' }, cd: 8, kind: 'bolt', el: 'fire', mul: 2.6, radius: 30 },
  bulwark: { name: { en: 'Bulwark', th: 'ปราการ' }, cd: 16, kind: 'guard', stat: 'def', pct: 40, dur: 7, taunt: true },
  inspire: { name: { en: 'Inspire', th: 'ปลุกใจ' }, cd: 18, kind: 'buff', stat: 'atk', pct: 18, dur: 10 },
  judgement: { name: { en: 'Judgement', th: 'การพิพากษา' }, cd: 13, kind: 'smite', el: 'holy', mul: 3.2, radius: 52, heal: 0.1 },
  'umbral-strike': { name: { en: 'Umbral Strike', th: 'จู่โจมเงา' }, cd: 9, kind: 'blink', el: 'dark', mul: 3.4 },
  'soul-ward': { name: { en: 'Soul Ward', th: 'วิญญาณพิทักษ์' }, cd: 15, kind: 'heal', pct: 0.4, buff: { stat: 'def', pct: 15, dur: 8 } },
  'dragon-lance': { name: { en: 'Dragon Lance', th: 'หอกมังกร' }, cd: 11, kind: 'volley', n: 3, mul: 2.0, el: 'fire' },
  quake: { name: { en: 'Quake', th: 'แผ่นดินไหว' }, cd: 12, kind: 'cleave', radius: 70, mul: 2.6, taunt: true },
};
/** reward-only mercenaries: cost 0, unlocked by deeds (never buyable). cond is evaluated by rewardMercUnlocks(char). */
export const REWARD_MERCS = [
  { id: 'fallen-paladin', cond: { kind: 'boss', n: 1 }, hint: { en: 'Defeat any boss', th: 'ปราบบอสตัวใดก็ได้' } },
  { id: 'shadow-blade', cond: { kind: 'boss', n: 3 }, hint: { en: 'Defeat 3 different bosses', th: 'ปราบบอส 3 ชนิด' } },
  { id: 'soul-warden', cond: { kind: 'kills', n: 400 }, hint: { en: 'Slay 400 monsters', th: 'สังหารมอนสเตอร์ 400 ตัว' } },
  { id: 'dragonkin-lancer', cond: { kind: 'level', n: 40 }, hint: { en: 'Reach level 40', th: 'ถึงเลเวล 40' } },
  { id: 'ancient-golem', cond: { kind: 'flag', n: 'merc_golem' }, hint: { en: 'Quest or dungeon reward', th: 'รางวัลเควสหรือดันเจี้ยน' } },
];
export const RARITY_SCALE = [1, 1.1, 1.25, 1.45, 1.7, 2, 2.5];
export function wagePerDay(m) { return Math.round(m.cost * 0.08 * (1 + (m.lvl - 1) * 0.04)); }
export function hireMercenary(typeId, o = {}) {
  const t = MERC_CATALOG.find(x => x.id === typeId); if (!t) return { ok: false, reason: 'unknown' };
  if (t.special && !o.unlockedSpecial) return { ok: false, reason: 'special-locked' };
  const lvl = Math.max(1, o.lvl || 1); const cost = Math.round(t.cost * (1 + (lvl - 1) * 0.1));
  if ((o.gold || 0) < cost) return { ok: false, reason: 'gold', cost };
  const days = o.contractDays || 7;
  const merc = { uid: 'm' + (o.rng ? o.rng.int(0, 2 ** 30).toString(36) : typeId), type: t.id, name: t.name, role: t.role, rarity: t.rarity, cost: t.cost, lvl, exp: 0, loyalty: 50, contractLeft: days * DAY, skill: t.skill, equipment: {}, order: 'follow', skillCdT: 0 };
  merc.wage = wagePerDay(merc);
  return { ok: true, merc, cost };
}
export function mercenaryStats(m) {
  const t = MERC_CATALOG.find(x => x.id === m.type); const b = (t && t.base) || { hp: 100, atk: 10, def: 5 };
  const lvlF = 1 + (m.lvl - 1) * 0.12, rs = RARITY_SCALE[m.rarity | 0] || 1;
  const loy = 0.9 + clamp(m.loyalty, 0, 100) / 500; // 0.9..1.1
  const s = { hp: 0, mp: 30, atk: 0, matk: 0, def: 0, mdef: 0, crit: 0.05, critDmg: 1.5, aspd: 1, eva: 0.03, mspd: 1.0 };
  for (const k in b) s[k] = (s[k] || 0) + b[k] * lvlF * rs * loy;
  s.mdef = (s.mdef || 0) + s.def * 0.6;
  for (const slot in m.equipment || {}) { const it = m.equipment[slot]; if (it && it.stats) for (const k in it.stats) s[k] = (s[k] || 0) + it.stats[k]; }
  for (const k of ['hp', 'atk', 'matk', 'def', 'mdef']) s[k] = Math.round(s[k]);
  return s;
}
/** which reward-only mercs the character has earned (ids), by deeds. char: {flags,kills,lvl}; returns ids not yet in char.rewardMercs */
export function rewardMercUnlocks(char) {
  const have = char.rewardMercs || []; const out = []; const flags = char.flags || {}; const bosses = Object.keys(flags).filter(k => k.startsWith('boss_') && k !== 'boss_any' && k !== 'boss_total' && flags[k]).length; const kills = Object.values(char.kills || {}).reduce((a, b) => a + b, 0);
  for (const r of REWARD_MERCS) { if (have.includes(r.id)) continue; const c = r.cond; const ok = c.kind === 'boss' ? bosses >= c.n : c.kind === 'kills' ? kills >= c.n : c.kind === 'level' ? (char.lvl || 1) >= c.n : c.kind === 'flag' ? !!flags[c.n] : false; if (ok) out.push(r.id); }
  return out;
}
/** equip an item instance into a mercenary slot (base = item base def). returns {ok, slot, old?} ; stats derive from the item's base + affixes */
export function mercSlotFor(base) { if (!base) return null; if (base.type === 'weapon') return 'weapon'; if (['armor', 'helmet', 'gloves', 'boots', 'belt'].includes(base.type)) return 'armor'; if (['ring', 'amulet'].includes(base.type)) return 'trinket'; return null; }
export function equipMerc(m, inst, base) {
  const slot = mercSlotFor(base); if (!slot) return { ok: false, reason: 'slot' }; const k = 1 + (inst.rarity | 0) * 0.15 + (inst.enh | 0) * 0.08; const st = {};
  for (const key of ['atk', 'matk', 'def', 'mdef', 'hp', 'mp']) { const v = (base.base && base.base[key]) || 0; if (v) st[key] = Math.round(v * k); }
  for (const a of inst.affixes || []) if (['atk', 'matk', 'def', 'mdef', 'hp', 'mp'].includes(a.stat) && a.value) st[a.stat] = (st[a.stat] || 0) + Math.round(a.value);
  m.equipment = m.equipment || {}; const old = m.equipment[slot] || null; m.equipment[slot] = { id: inst.id, uid: inst.uid, rarity: inst.rarity | 0, enh: inst.enh | 0, name: base.name, stats: st, inst: JSON.parse(JSON.stringify(inst)) }; return { ok: true, slot, old };
}
export function unequipMerc(m, slot) { const it = m.equipment && m.equipment[slot]; if (!it) return null; delete m.equipment[slot]; return it; }
export function setMercOrder(m, order) { if (!MERC_ORDERS.includes(order)) return false; m.order = order; return true; }
export function mercSkillOf(m) { return MERC_SKILLS[m.skill] || null; }
export function addMercExp(m, n) { m.exp += n; let up = 0; while (m.lvl < 60 && m.exp >= Math.round(expToLevel(m.lvl) * 0.6)) { m.exp -= Math.round(expToLevel(m.lvl) * 0.6); m.lvl++; up++; } if (up) m.wage = wagePerDay(m); return up; }
/** advance contract; loyalty drifts up when winning/paid, down otherwise. returns {expired}. leaves when loyalty<=5 */
export function tickMercenary(m, dt, o = {}) {
  m.contractLeft = Math.max(0, m.contractLeft - dt);
  m.loyalty = clamp(m.loyalty + (o.winning ? 0.002 : -0.0005) * dt + (o.paid === false ? -0.01 * dt : 0), 0, 100);
  const expired = m.contractLeft <= 0 || m.loyalty <= 5;
  return { expired, left: m.contractLeft, deserted: m.loyalty <= 5 };
}
export function renew(m, gold, days = 7) { const cost = m.wage * days; if (gold < cost) return { ok: false, cost }; m.contractLeft += days * DAY; m.loyalty = clamp(m.loyalty + 5, 0, 100); return { ok: true, cost }; }
