// Skill behaviour layer: every active/ultimate/movement skill gets one concrete MECHANIC (a distinct runtime behaviour chosen from its kind, name and
// element), plus the evolution / branching / mutation / mastery data. Pure data + pure helpers, no engine imports. Runtime lives in game/combat.js.
import { hashStr } from '../core/rng.js';

const L = (en, th) => ({ en, th });
const ST_FOR_EL = { physical: 'bleed', fire: 'burn', ice: 'slow', lightning: 'stun', poison: 'poison', holy: 'blind', dark: 'fear', arcane: 'silence', earth: 'root', wind: 'slow' };

// id -> { kinds, p(h): params, en(p), th(p) }.  `h` is a per-skill hash so values differ between skills sharing a mechanic.
const M = {};
const def = (id, kinds, p, en, th) => { M[id] = { id, kinds, p, en, th }; };
const pc = x => Math.round(x * 100);
// ---- slash
def('whirl', ['slash'], h => ({ spins: 2 + (h % 2), mul: 0.55 }), p => `Spins ${p.spins} times in a full circle.`, p => `หมุนฟันรอบตัวเต็มวง ${p.spins} ครั้ง`);
def('cleave_wave', ['slash'], h => ({ mul: 0.5 + (h % 3) * 0.1, pierce: 3 }), p => `Sends a piercing shockwave (${pc(p.mul)}% damage) down the swing.`, p => `ปล่อยคลื่นพลังทะลุเป้าหมาย (${pc(p.mul)}%) ตามแนวฟัน`);
def('bleed_finisher', ['slash'], h => ({ bonus: 0.3 + (h % 3) * 0.1 }), p => `Causes bleeding; +${pc(p.bonus)}% damage to bleeding foes.`, p => `ทำให้เลือดออก; +${pc(p.bonus)}% ใส่ศัตรูที่เลือดออก`);
def('execute', ['slash', 'thrust'], h => ({ bonus: 0.5 + (h % 3) * 0.15, thr: 0.3 }), p => `+${pc(p.bonus)}% damage to foes below ${pc(p.thr)}% HP.`, p => `+${pc(p.bonus)}% ใส่ศัตรูที่ HP ต่ำกว่า ${pc(p.thr)}%`);
def('lifetap', ['slash', 'thrust', 'beam', 'projectile'], h => ({ leech: 0.06 + (h % 3) * 0.02 }), p => `Heals ${pc(p.leech)}% of damage dealt.`, p => `ฟื้น HP ${pc(p.leech)}% ของดาเมจ`);
def('sunder', ['slash', 'thrust', 'ground'], h => ({ amp: 0.15 + (h % 3) * 0.05, dur: 5 }), p => `Sunders armor: foes hit take +${pc(p.amp)}% damage for ${p.dur}s.`, p => `ทำลายเกราะ: ศัตรูรับดาเมจ +${pc(p.amp)}% นาน ${p.dur} วิ`);
// ---- thrust
def('lunge', ['thrust'], h => ({ dist: 36 + (h % 3) * 12 }), p => `Lunges ${Math.round(p.dist / 16)} tiles forward as you strike.`, p => `พุ่งตัวไปข้างหน้า ${Math.round(p.dist / 16)} ช่องขณะแทง`);
def('impale', ['thrust'], h => ({ stun: 0.8 + (h % 3) * 0.2 }), p => `Impales the farthest foe, stunning it for ${p.stun}s.`, p => `เสียบเป้าหมายไกลสุด มึนงง ${p.stun} วิ`);
def('skewer', ['thrust'], h => ({ per: 0.12 }), p => `+${pc(p.per)}% damage for each foe already pierced.`, p => `+${pc(p.per)}% ต่อเป้าหมายที่ทะลุผ่านแล้ว`);
// ---- projectile
def('ricochet', ['projectile'], h => ({ jumps: 1 + (h % 2), mul: 0.6, range: 90 }), p => `Ricochets to ${p.jumps} nearby foe(s) for ${pc(p.mul)}% damage.`, p => `เด้งไปยังศัตรูใกล้เคียง ${p.jumps} ตัว (${pc(p.mul)}%)`);
def('explode', ['projectile'], h => ({ radius: 38 + (h % 3) * 6, mul: 0.6 }), p => `Explodes on impact for ${pc(p.mul)}% area damage.`, p => `ระเบิดเมื่อโดน ดาเมจพื้นที่ ${pc(p.mul)}%`);
def('split', ['projectile'], h => ({ n: 3, mul: 0.35 }), p => `Splits into ${p.n} shards on first hit (${pc(p.mul)}% each).`, p => `แตกเป็นสะเก็ด ${p.n} ชิ้นเมื่อโดน (ชิ้นละ ${pc(p.mul)}%)`);
def('boomerang', ['projectile'], h => ({ mul: 0.7, t: 0.45 }), p => `Returns along its path for a second hit (${pc(p.mul)}%).`, p => `ย้อนกลับตามทางเดิมโจมตีอีกครั้ง (${pc(p.mul)}%)`);
def('mark', ['projectile', 'beam', 'drain'], h => ({ amp: 0.2 + (h % 3) * 0.05, dur: 6 }), p => `Marks foes: +${pc(p.amp)}% damage taken from you for ${p.dur}s.`, p => `ตีตรา: รับดาเมจจากคุณ +${pc(p.amp)}% นาน ${p.dur} วิ`);
def('chain', ['projectile', 'beam'], h => ({ jumps: 2 + (h % 2), mul: 0.5, range: 80 }), p => `Chains to ${p.jumps} extra foes (${pc(p.mul)}%).`, p => `ต่อเนื่องไปอีก ${p.jumps} ตัว (${pc(p.mul)}%)`);
// ---- nova
def('pulse', ['nova'], h => ({ n: 3, mul: 0.55, gap: 0.22 }), p => `Pulses ${p.n} times, ${pc(p.mul)}% each after the first.`, p => `ปล่อยคลื่น ${p.n} ครั้ง ครั้งถัดไปครั้งละ ${pc(p.mul)}%`);
def('implode', ['nova', 'ground'], h => ({ pull: 46, mul: 0.7 }), p => `Pulls foes in, then blasts them for ${pc(p.mul)}%.`, p => `ดูดศัตรูเข้ามาแล้วระเบิดอีก ${pc(p.mul)}%`);
def('shockring', ['nova'], h => ({ kb: 70, slow: 2.5 }), p => `Heavy knockback and ${p.slow}s slow.`, p => `ผลักถอยแรงและทำให้ช้า ${p.slow} วิ`);
def('echo', ['nova', 'ground'], h => ({ mul: 0.7, scale: 1.4, t: 0.55 }), p => `Echoes a wider blast (${pc(p.mul)}%) after ${p.t}s.`, p => `สะท้อนระเบิดกว้างขึ้น (${pc(p.mul)}%) หลัง ${p.t} วิ`);
// ---- ground
def('lingering', ['ground', 'nova'], h => ({ dur: 3 + (h % 3), mul: 0.25 }), p => `Leaves a zone burning for ${p.dur}s (${pc(p.mul)}% per second).`, p => `ทิ้งพื้นที่อันตราย ${p.dur} วิ (${pc(p.mul)}% ต่อวินาที)`);
def('barrage', ['ground'], h => ({ n: 3 + (h % 2), mul: 0.5 }), p => `Calls ${p.n} extra impacts around the target (${pc(p.mul)}%).`, p => `เรียกการโจมตีเพิ่ม ${p.n} จุดรอบเป้าหมาย (${pc(p.mul)}%)`);
def('seal', ['ground'], h => ({ root: 2 + (h % 2) }), p => `Roots every foe hit for ${p.root}s.`, p => `ตรึงศัตรูทุกตัวที่โดน ${p.root} วิ`);
def('column_chain', ['ground'], h => ({ mul: 0.8, t: 0.6 }), p => `A second strike lands on the same spot (${pc(p.mul)}%).`, p => `โจมตีซ้ำที่จุดเดิมอีกครั้ง (${pc(p.mul)}%)`);
// ---- dash
def('trail', ['dash'], h => ({ mul: 0.5 + (h % 3) * 0.1, w: 14 }), p => `Leaves a damaging trail along the dash (${pc(p.mul)}%).`, p => `ทิ้งรอยทำความเสียหายตามเส้นทางพุ่ง (${pc(p.mul)}%)`);
def('blink_strike', ['dash'], h => ({ mul: 1.0 + (h % 3) * 0.2, range: 120 }), p => `Blinks behind the nearest foe and strikes for ${pc(p.mul)}%.`, p => `วาร์ปไปด้านหลังศัตรูที่ใกล้สุดแล้วโจมตี ${pc(p.mul)}%`);
def('exit_burst', ['dash'], h => ({ radius: 44, mul: 0.8 }), p => `Bursts at the destination for ${pc(p.mul)}% area damage.`, p => `ระเบิดที่จุดหมาย ดาเมจพื้นที่ ${pc(p.mul)}%`);
def('phase', ['dash'], h => ({ extra: 0.25, spd: 25, dur: 3 }), p => `+${p.extra}s invulnerability and +${p.spd}% speed for ${p.dur}s.`, p => `อมตะเพิ่ม ${p.extra} วิ และความเร็ว +${p.spd}% นาน ${p.dur} วิ`);
def('smoke', ['dash'], h => ({ radius: 70, dur: 3 }), p => `Blinds nearby foes for ${p.dur}s at the start point.`, p => `ทำให้ศัตรูรอบจุดเริ่มตาบอด ${p.dur} วิ`);
// ---- buff
def('bloodlust', ['buff'], h => ({ ls: 0.04 + (h % 3) * 0.01 }), p => `Also grants ${pc(p.ls)}% lifesteal.`, p => `เพิ่มดูดเลือด ${pc(p.ls)}% ด้วย`);
def('precision', ['buff'], h => ({ crit: 0.06 + (h % 3) * 0.02 }), p => `Also grants +${pc(p.crit)}% critical chance.`, p => `เพิ่มคริติคอล +${pc(p.crit)}% ด้วย`);
def('warding', ['buff'], h => ({ res: 0.08 + (h % 3) * 0.03 }), p => `Also grants +${pc(p.res)}% resistance.`, p => `เพิ่มต้านทาน +${pc(p.res)}% ด้วย`);
def('cleanse', ['buff', 'heal'], h => ({}), () => 'Cleanses all harmful status effects.', () => 'ล้างสถานะเลวร้ายทั้งหมด');
def('surge', ['buff'], h => ({ mp: 0.2 + (h % 3) * 0.05 }), p => `Restores ${pc(p.mp)}% of max MP.`, p => `ฟื้นมานา ${pc(p.mp)}% ของสูงสุด`);
def('haste', ['buff'], h => ({ cspd: 0.1 + (h % 3) * 0.03 }), p => `Also grants +${pc(p.cspd)}% cast speed.`, p => `เพิ่มความเร็วร่าย +${pc(p.cspd)}% ด้วย`);
// ---- heal
def('regen', ['heal'], h => ({ ticks: 5, pct: 0.02 + (h % 3) * 0.01 }), p => `Then regenerates ${pc(p.pct)}% max HP per second for ${p.ticks}s.`, p => `จากนั้นฟื้น ${pc(p.pct)}% HP สูงสุดต่อวินาที นาน ${p.ticks} วิ`);
def('barrier', ['heal'], h => ({ conv: 0.8 }), p => `Overhealing becomes a shield (${pc(p.conv)}%).`, p => `HP ส่วนเกินกลายเป็นโล่ (${pc(p.conv)}%)`);
def('revitalize', ['heal'], h => ({ mp: 0.15 + (h % 3) * 0.05 }), p => `Also restores ${pc(p.mp)}% max MP.`, p => `ฟื้นมานา ${pc(p.mp)}% ด้วย`);
def('rally', ['heal'], h => ({ pct: 0.5 }), p => `Heals your minions and allies for ${pc(p.pct)}% of their HP.`, p => `ฟื้น HP บริวารและพันธมิตร ${pc(p.pct)}%`);
// ---- summon
def('martyr', ['summon'], h => ({ mul: 1.2, radius: 52 }), p => `Minions explode on expiry (${pc(p.mul)}%).`, p => `บริวารระเบิดเมื่อหมดเวลา (${pc(p.mul)}%)`);
def('guard', ['summon'], h => ({ hp: 2 }), p => `Minions have ${p.hp}x HP and draw enemy attention.`, p => `บริวารมี HP ${p.hp} เท่า และดึงความสนใจศัตรู`);
def('swarm', ['summon'], h => ({ extra: 2, dur: 0.6 }), p => `+${p.extra} minions that live ${pc(p.dur)}% as long.`, p => `บริวารเพิ่ม ${p.extra} ตัว อยู่ ${pc(p.dur)}% ของเวลาเดิม`);
def('elite', ['summon'], h => ({ pow: 1.8 }), p => `A single minion with ${p.pow}x power.`, p => `บริวารตัวเดียวแข็งแกร่ง ${p.pow} เท่า`);
// ---- beam
def('sweep', ['beam'], h => ({ arc: 70 + (h % 3) * 15 }), p => `The beam sweeps across a ${p.arc}° arc.`, p => `ลำแสงกวาดเป็นมุม ${p.arc}°`);
def('ramp', ['beam'], h => ({ max: 1.8 + (h % 3) * 0.2 }), p => `Damage ramps up to ${p.max}x while channelling.`, p => `ดาเมจเพิ่มสูงสุด ${p.max} เท่าขณะร่าย`);
def('fork', ['beam'], h => ({ n: 3, spread: 22, mul: 0.6 }), p => `Splits into ${p.n} beams (${pc(p.mul)}% each).`, p => `แตกเป็นลำแสง ${p.n} ลำ (ลำละ ${pc(p.mul)}%)`);
def('chill', ['beam', 'nova'], h => ({ slow: 2 }), p => `Slows foes caught for ${p.slow}s.`, p => `ทำให้ศัตรูที่โดนช้า ${p.slow} วิ`);
// ---- shield
def('reflect', ['shield'], h => ({ pct: 0.3 + (h % 3) * 0.1 }), p => `Reflects ${pc(p.pct)}% of damage taken to the attacker.`, p => `สะท้อนดาเมจที่ได้รับ ${pc(p.pct)}% กลับไปยังผู้โจมตี`);
def('nova_break', ['shield'], h => ({ mul: 1.2, radius: 56 }), p => `Releases a ${pc(p.mul)}% blast when the shield ends.`, p => `ปล่อยระเบิด ${pc(p.mul)}% เมื่อโล่หมดอายุ`);
def('mend_shield', ['shield'], h => ({ pct: 0.015 }), p => `While the shield holds, regenerate ${pc(p.pct * 10) / 10}% max HP per second.`, p => `ขณะโล่คงอยู่ ฟื้น ${pc(p.pct * 10) / 10}% HP ต่อวินาที`);
def('fortify', ['shield'], h => ({ def: 25 }), p => `Also grants +${p.def}% defense.`, p => `เพิ่มป้องกัน +${p.def}% ด้วย`);
// ---- taunt
def('bulwark', ['taunt'], h => ({ def: 40 }), p => `+${p.def}% defense while the taunt lasts.`, p => `ป้องกัน +${p.def}% ตลอดเวลายั่ว`);
def('slow_aura', ['taunt'], h => ({ slow: 3 }), p => `Foes in range are slowed for ${p.slow}s.`, p => `ศัตรูในระยะช้าลง ${p.slow} วิ`);
def('shockwave', ['taunt'], h => ({ stun: 1, mul: 0.6 }), p => `Ends with a stunning shockwave (${pc(p.mul)}%).`, p => `จบด้วยคลื่นกระแทกทำให้มึนงง (${pc(p.mul)}%)`);
// ---- drain
def('mana_siphon', ['drain', 'beam', 'slash'], h => ({ mp: 0.06 + (h % 3) * 0.02 }), p => `Leeches mana equal to ${pc(p.mp)}% of damage dealt.`, p => `ดูดมานาเท่า ${pc(p.mp)}% ของดาเมจ`);
def('curse', ['drain'], h => ({ sil: 3 }), p => `Silences foes for ${p.sil}s.`, p => `ปิดเวทศัตรู ${p.sil} วิ`);
def('overheal', ['drain'], h => ({ conv: 0.5 }), p => `Excess healing becomes a shield (${pc(p.conv)}%).`, p => `การฟื้นส่วนเกินกลายเป็นโล่ (${pc(p.conv)}%)`);
def('plague', ['drain', 'nova'], h => ({ dur: 4 }), p => `Infects foes with poison for ${p.dur}s.`, p => `ติดพิษศัตรู ${p.dur} วิ`);
export const MECHS = M;

const BY_KIND = {}; for (const m of Object.values(M)) for (const k of m.kinds) (BY_KIND[k] = BY_KIND[k] || []).push(m.id);
// name keywords steer the choice so that e.g. "Fire Wall" lingers and "Chain Lightning" chains
const KEYS = [
  [/wall|field|zone|pool|blizzard|rain|storm|swamp|garden|ember|inferno|aura/i, 'lingering'], [/vortex|gravity|singularity|black hole|maelstrom|whirlpool/i, 'implode'],
  [/chain|lightning|arc\b|spark/i, 'chain'], [/shatter|scatter|volley|shrapnel|fan|multi|split/i, 'split'], [/ricochet|bounce|rebound/i, 'ricochet'],
  [/bomb|blast|explo|fireball|grenade|detonat|burst/i, 'explode'], [/mark|hunter|brand|hex|prey/i, 'mark'], [/whirl|spin|tornado|cyclone|reaping|dance/i, 'whirl'],
  [/execut|guillotine|assassinat|finish|judg|culling|reap/i, 'execute'], [/rend|lacerat|rip|gash|bleed|savage/i, 'bleed_finisher'], [/vampir|leech|siphon|blood|soul|life/i, 'lifetap'],
  [/blink|teleport|shadow step|warp|phase shift|step/i, 'blink_strike'], [/smoke|veil|fog|vanish/i, 'smoke'], [/meteor|barrage|rain of|hail|salvo/i, 'barrage'], [/lunge|charge|rush|impale|spear/i, 'lunge'],
  [/boomerang|return|glaive|chakram/i, 'boomerang'], [/freeze|frost|ice|glacial|cold/i, 'chill'], [/plague|pestilence|toxic|venom|blight/i, 'plague'], [/reflect|mirror|thorn|retribution/i, 'reflect'],
  [/regenerat|renew|bloom|rejuven/i, 'regen'], [/martyr|bomb|kamikaze|doom/i, 'martyr'], [/guard|bulwark|wall of|fortress|aegis/i, 'bulwark'], [/pulse|ripple|wave/i, 'pulse'],
];
/** pick the mechanic id for a skill row (deterministic) */
export function pickMech(sk) {
  const kind = sk.kind; const list = BY_KIND[kind]; if (!list || kind === 'passive') return null;
  const nm = sk.name?.en || '';
  for (const [re, id] of KEYS) if (re.test(nm) && M[id].kinds.includes(kind)) return id;
  const h = hashStr('mech:' + sk.id); return list[h % list.length];
}
/** concrete mechanic for a skill: { id, ...params } */
export function mechOf(sk) { const id = pickMech(sk); if (!id) return null; return { id, ...M[id].p(hashStr('mp:' + sk.id)) }; }
export const mechDesc = mech => { const d = M[mech.id]; return L(d.en(mech), d.th(mech)); };
/** stamp every non-passive skill with its mechanic and promote status; passives keep their (real) stat bonus */
export function applyMechs(skills) {
  for (const sk of skills) {
    if (sk.kind === 'passive') { sk.status = 'implemented'; continue; }
    const m = mechOf(sk); if (!m) continue; sk.mech = m; const d = mechDesc(m);
    const cost = sk.type === 'ultimate' ? 'Ultimate. ' : ''; const costTh = sk.type === 'ultimate' ? 'อัลติเมท ' : '';
    sk.desc = L(`${sk.desc.en} Special: ${d.en} ${cost}Costs ${sk.mp} MP, ${sk.cd}s cooldown.`, `${sk.desc.th} พิเศษ: ${d.th} ${costTh}ใช้ ${sk.mp} MP คูลดาวน์ ${sk.cd} วินาที`);
    sk.status = 'implemented';
  }
}

// ---- evolution / branching / mutation / mastery ----------------------------------------------------------------------------------------
export const MASTERY_XP = [0, 20, 60, 130, 250, 420];           // cumulative casts needed for rank 0..5
export const MASTERY_MAX = MASTERY_XP.length - 1;
export const EVOLVE_RANK = 3, EVOLVE_COST_SP = 2, MUTATE_COST_MATS = 3, UPGRADE_MIN_LVL = 3;
export const masteryRank = xp => { let r = 0; for (let i = 1; i < MASTERY_XP.length; i++) if (xp >= MASTERY_XP[i]) r = i; return r; };
export const BRANCHES = {
  power: { name: L('Empowered', 'เสริมพลัง'), desc: L('+25% damage, +15% area.', '+25% ความเสียหาย, +15% พื้นที่'), dmg: 1.25, area: 1.15 },
  swift: { name: L('Swift', 'ว่องไว'), desc: L('-20% cooldown, -20% mana cost.', 'คูลดาวน์ -20%, ค่ามานา -20%'), cd: 0.8, mp: 0.8 },
  afflict: { name: L('Afflicting', 'สร้างสถานะ'), desc: L('+10% damage and a 35% chance to inflict an element-matching status.', '+10% ความเสียหาย และ 35% สร้างสถานะตามธาตุ'), dmg: 1.1, status: true },
};
export const MUTATIONS = [
  { id: 'volatile', name: L('Volatile', 'ผันผวน'), desc: L('+30% damage, +40% mana cost.', '+30% ความเสียหาย, ค่ามานา +40%'), dmg: 1.3, mp: 1.4 },
  { id: 'efficient', name: L('Efficient', 'ประหยัด'), desc: L('-35% mana cost.', 'ค่ามานา -35%'), mp: 0.65 },
  { id: 'quickened', name: L('Quickened', 'เร่งรัด'), desc: L('-25% cooldown.', 'คูลดาวน์ -25%'), cd: 0.75 },
  { id: 'wide', name: L('Wide', 'กว้างขวาง'), desc: L('+30% area / range.', 'พื้นที่/ระยะ +30%'), area: 1.3 },
  { id: 'multi', name: L('Multiplied', 'ทวีคูณ'), desc: L('+1 projectile / hit.', 'กระสุน/ครั้งโจมตี +1'), extra: 1 },
  { id: 'vampiric', name: L('Vampiric', 'ดูดเลือด'), desc: L('Heals 5% of damage dealt.', 'ฟื้น 5% ของดาเมจ'), leech: 0.05 },
  { id: 'lucky', name: L('Lucky', 'โชคดี'), desc: L('25% of hits are guaranteed crits.', '25% ของการโจมตีคริติคอลแน่นอน'), crit: 0.25 },
];
export const mutationFor = (charName, skillId, reroll = 0) => MUTATIONS[hashStr(`${charName}|${skillId}|${reroll}`) % MUTATIONS.length];
export const statusForElement = el => ST_FOR_EL[el] || 'bleed';

/** effective modifiers from {branch, mut, rank} => { dmg, area, cd, mp, status, extra, leech, crit } */
export function modsOf(st) {
  const o = { dmg: 1, area: 1, cd: 1, mp: 1, extra: 0, leech: 0, crit: 0, status: false };
  if (!st) return o; const rank = masteryRank(st.xp || 0);
  o.dmg *= 1 + rank * 0.04; o.cd *= 1 - rank * 0.02;
  for (const src of [BRANCHES[st.br], MUTATIONS.find(m => m.id === st.mut)]) { if (!src) continue; for (const k of ['dmg', 'area', 'cd', 'mp']) if (src[k]) o[k] *= src[k]; o.extra += src.extra || 0; o.leech += src.leech || 0; o.crit += src.crit || 0; if (src.status) o.status = true; }
  return o;
}

// ---- sin tree / combos / materials -------------------------------------------------------------------------------------------------------
/** branching sin tree: index -> required indices (two branches from the root, rejoin at 8) */
export const SIN_TREE = [[], [0], [0], [1], [2], [3], [4], [5, 6], [7], [8]];
/** sin materials: kept in char.materials as `sinmat_<sin>` */
export const sinMat = sin => 'sinmat_' + sin;
export const SIN_UPGRADE_COST = lv => lv * 2;         // upgrading sin skill from lv to lv+1
export const SIN_SKILL_MAX = 5;
export const COMBO = { window: 3, perLink: 0.12, maxLinks: 5, finisherAt: 3 };
/** non-level unlocks: skill id suffix -> required boss kill */
export const UNLOCK_BOSS = { u04: 'hydra', u05: 'baalzeth', m05: 'kraken' };
