// Skill catalogs: 300 class skills (6x50), 70 sin skills, class/sin definitions. Names are hand-written rows; params/desc/fx are generated.
import { hashStr } from '../core/rng.js';
import { mkIndex, CLASSES, SINS, STATUSES, WEAPON_TYPE_IDS } from './gen-util.js';
import { CLASS_ROWS, SIN_ROWS } from './gen-skillrows.js';
import { applyMechs, SIN_TREE, UNLOCK_BOSS } from './skill-mods.js';

const L = (en, th) => ({ en, th });
const r2 = n => Math.round(n * 100) / 100;
// multi-hit / multi-projectile skills: total damage grows as n^0.65 (engine slash rule: per hit = mul / hits^0.35), so the per-hit value is divided by n^0.35
const multi = n => Math.pow(Math.max(1, n), -0.35);
const ULT_HITS = 8, ULT_PROJ = 12;

export const WEAPON_TYPES = [
  ['sword', 'Sword', 'ดาบ', 2.2, 1.0, 1], ['greatsword', 'Greatsword', 'ดาบใหญ่', 2.8, 0.7, 2], ['dagger', 'Dagger', 'กริช', 1.4, 1.5, 1], ['bow', 'Bow', 'ธนู', 9, 1.0, 2], ['crossbow', 'Crossbow', 'หน้าไม้', 10, 0.8, 2],
  ['staff', 'Staff', 'ไม้เท้า', 8, 0.85, 2], ['wand', 'Wand', 'คทา', 7, 1.2, 1], ['mace', 'Mace', 'กระบอง', 2.0, 0.9, 1], ['hammer', 'Hammer', 'ค้อน', 2.4, 0.7, 2], ['spear', 'Spear', 'หอก', 3.2, 0.95, 2],
  ['scythe', 'Scythe', 'เคียว', 3.0, 0.85, 2], ['tome', 'Tome', 'คัมภีร์', 7, 1.0, 1], ['shield-sword', 'Sword & Shield', 'ดาบและโล่', 2.0, 0.95, 1], ['claws', 'Claws', 'กรงเล็บ', 1.5, 1.4, 1],
].map(([id, en, th, range, aspd, hands]) => ({ id, name: L(en, th), range, aspd, hands, attack: ['bow', 'crossbow', 'staff', 'wand', 'tome'].includes(id) ? 'projectile' : ['spear'].includes(id) ? 'thrust' : 'slash', stat: ['staff', 'wand', 'tome'].includes(id) ? 'matk' : 'atk' }));

const EL_TH = { physical: 'กายภาพ', fire: 'ไฟ', ice: 'น้ำแข็ง', lightning: 'สายฟ้า', poison: 'พิษ', holy: 'ศักดิ์สิทธิ์', dark: 'ความมืด', arcane: 'อาคม', earth: 'ดิน', wind: 'ลม' };
const ST_TH = { burn: 'เผาไหม้', freeze: 'แช่แข็ง', poison: 'พิษ', stun: 'มึนงง', slow: 'เชื่องช้า', bleed: 'เลือดออก', silence: 'ปิดเวท', fear: 'หวาดกลัว', blind: 'ตาบอด', root: 'ตรึงเท้า' };
const STAT_TH = { atk: 'พลังโจมตี', matk: 'พลังเวท', def: 'ป้องกัน', mdef: 'ป้องกันเวท', hp: 'HP', mp: 'MP', crit: 'คริติคอล', critDmg: 'ดาเมจคริ', aspd: 'ความเร็วโจมตี', cspd: 'ความเร็วร่าย', eva: 'หลบหลีก', block: 'บล็อก', res: 'ต้านทาน', cdr: 'ลดคูลดาวน์', mspd: 'ความเร็วเดิน', lifesteal: 'ดูดเลือด', str: 'STR', dex: 'DEX', int: 'INT', vit: 'VIT' };
const MINION_TH = { hawk: 'เหยี่ยววิญญาณ', wolf: 'หมาป่า', spirit: 'วิญญาณป่า', blade: 'ใบมีดผี', clone: 'ร่างแยกเงา', angel: 'ทูตสวรรค์', sword: 'ดาบวิญญาณ', skeleton: 'โครงกระดูก', ghoul: 'กูล', skelmage: 'ผู้วิเศษโครงกระดูก', ghostwolf: 'หมาป่าผี', wraith: 'วิญญาณพยาบาท', bonegolem: 'โกเลมกระดูก' };

// ---- fx hint ids (legacy labels; the in-house engine src/vfx builds visuals from kind/element/params) ----
const FX = {
  slash: { physical: ['melee/sword-slash', 'melee/double-slash', 'melee/heavy-cleave', 'melee/uppercut'], fire: ['fire/fire-breath', 'melee/sword-slash'], ice: ['ice/ice-shatter', 'melee/double-slash'], lightning: ['lightning/zap-hit', 'lightning/spark-arc'], poison: ['nature/vine-whip', 'melee/dagger-flurry'], holy: ['holy/smite', 'melee/heavy-cleave'], dark: ['melee/scythe-reap', 'shadow/shadow-tendrils'], arcane: ['melee/double-slash', 'arcane/spell-charge'], earth: ['melee/hammer-smash'], wind: ['melee/spin-slash', 'melee/sword-slash'] },
  thrust: { physical: ['melee/thrust', 'melee/spear-sweep'], fire: ['fire/flamethrower'], holy: ['holy/smite', 'melee/thrust'], dark: ['melee/thrust', 'shadow/shadow-tendrils'], arcane: ['melee/thrust', 'arcane/arcane-missiles'], poison: ['melee/thrust'], lightning: ['melee/thrust'], ice: ['ice/ice-spikes'], earth: ['nature/earth-spike'], wind: ['melee/thrust'] },
  projectile: { physical: ['projectiles/arrow', 'projectiles/bullet-tracer', 'moves/arrow-shot'], fire: ['fire/fireball', 'moves/fireball-throw'], ice: ['ice/ice-lance', 'moves/ice-lance-throw'], lightning: ['lightning/ball-lightning', 'lightning/zap-hit'], poison: ['nature/acid-splash', 'projectiles/plasma-shot'], holy: ['projectiles/magic-missile', 'holy/smite'], dark: ['shadow/void-orb', 'shadow/curse'], arcane: ['arcane/arcane-orb', 'arcane/arcane-missiles', 'projectiles/magic-missile'], earth: ['nature/boulder'], wind: ['projectiles/energy-disc', 'projectiles/arrow'] },
  nova: { physical: ['impacts/ground-slam', 'melee/spin-slash'], fire: ['fire/fire-ring', 'explosions/small-explosion'], ice: ['ice/frost-nova', 'ice/snowflake-burst'], lightning: ['lightning/thunderclap'], poison: ['nature/spore-burst', 'nature/poison-cloud'], holy: ['holy/sunburst', 'holy/heal-aoe'], dark: ['shadow/dark-explosion', 'shadow/eclipse'], arcane: ['arcane/mana-burst', 'arcane/rune-circle'], earth: ['nature/quake'], wind: ['nature/tornado', 'melee/spin-slash'] },
  ground: { physical: ['impacts/ground-slam', 'moves/ground-pound'], fire: ['fire/flame-pillar', 'fire/meteor', 'moves/meteor-call'], ice: ['ice/icicle-fall', 'ice/blizzard-vortex', 'ice/ice-spikes'], lightning: ['lightning/lightning-strike', 'lightning/storm-cloud', 'moves/lightning-call'], poison: ['nature/poison-cloud', 'nature/toxic-puddle'], holy: ['holy/holy-pillar', 'moves/holy-smite'], dark: ['shadow/black-hole', 'shadow/hex-sigil', 'shadow/grasping-hands'], arcane: ['arcane/star-fall', 'arcane/rune-circle', 'arcane/time-stop'], earth: ['nature/earth-spike', 'moves/earth-stomp', 'nature/root-snare'], wind: ['nature/tornado', 'nature/leaf-storm'] },
  dash: { physical: ['moves/dash-strike', 'spawn/poof'], fire: ['moves/dash-strike'], ice: ['ice/snowflake-burst', 'moves/dash-strike'], lightning: ['lightning/spark-arc', 'moves/dash-strike'], poison: ['spawn/poof'], holy: ['holy/feather-burst', 'moves/dash-strike'], dark: ['arcane/blink-out', 'spawn/poof'], arcane: ['arcane/blink-in', 'arcane/blink-out'], earth: ['impacts/heavy-landing'], wind: ['nature/leaf-storm', 'moves/dash-strike'] },
  buff: { _: ['status/rage', 'status/haste', 'holy/blessing', 'ui/level-up'] },
  heal: { _: ['holy/heal', 'holy/heal-aoe', 'nature/healing-bloom', 'holy/resurrection'] },
  summon: { _: ['spawn/summon-rise', 'shadow/necro-skulls', 'spawn/spawn-portal', 'spawn/soul-rise'] },
  beam: { physical: ['arcane/arcane-beam'], fire: ['fire/flamethrower'], ice: ['ice/frost-breath'], lightning: ['lightning/chain-lightning', 'lightning/tesla-coil'], holy: ['holy/holy-pillar', 'holy/sunburst'], dark: ['shadow/soul-drain', 'shadow/life-steal'], arcane: ['arcane/arcane-beam', 'scifi/laser-grid'], poison: ['nature/poison-cloud'], earth: ['nature/quake'], wind: ['nature/tornado'] },
  shield: { _: ['holy/divine-shield', 'scifi/force-field', 'impacts/shield-block'] },
  taunt: { _: ['status/rage', 'impacts/parry', 'ui/exclamation'] },
  drain: { _: ['shadow/life-steal', 'shadow/soul-drain', 'shadow/curse'] },
};
function fxFor(kind, el, id) {
  const m = FX[kind]; const list = m[el] || m._ || m.physical; return list[hashStr(id) % list.length];
}

// ---- param + description generation ----
function mkParams(kind, el, hint, lvl, id, type) {
  const s = 1 + lvl / 45, h = hashStr(id), ult = type === 'ultimate' ? 3 : 1; const P = { element: el };
  switch (kind) {
    case 'slash': { const hits = type === 'ultimate' ? ULT_HITS : 1 + ((h >>> 3) % 3); Object.assign(P, { range: r2(2 + (h % 3) * 0.5), arc: [90, 120, 150, 180][h % 4], dmg: r2(1.1 * s * ult * (type === 'ultimate' ? Math.pow(hits, -0.65) : 1)), hits }); break; }
    case 'thrust': Object.assign(P, { range: r2(3 + (h % 3) * 0.6), width: 0.8, dmg: r2(1.3 * s * ult), pierce: 2 + (h % 3) }); break;
    case 'projectile': { const count = type === 'ultimate' ? ULT_PROJ : 1 + ((h >>> 2) % 3); Object.assign(P, { speed: 260 + (h % 5) * 30, dmg: r2(1.0 * s * ult * (type === 'ultimate' ? Math.pow(count, -0.8) : multi(count))), pierce: (h % 4 === 0 ? 2 : 0), count, spread: 8 + (h % 3) * 6, homing: kind === 'projectile' && (el === 'arcane' || h % 7 === 0) ? 0.35 : 0 }); break; }
    case 'nova': Object.assign(P, { radius: r2(2.5 + (h % 4) * 0.4 + (type === 'ultimate' ? 3 : 0)), dmg: r2(1.2 * s * ult) }); break;
    case 'ground': Object.assign(P, { radius: r2(2.2 + (h % 4) * 0.4 + (type === 'ultimate' ? 3 : 0)), dmg: r2(1.5 * s * ult), delay: r2(0.4 + (h % 4) * 0.15) }); break;
    case 'dash': Object.assign(P, { dist: 4 + (h % 4), dmg: hint === 'x' ? 0 : r2(0.5 * s), iframes: r2(0.2 + (h % 3) * 0.1) }); break;
    case 'buff': P.stat = hint || 'atk'; Object.assign(P, { pct: Math.round((10 + (h % 4) * 5 + lvl / 6) * (type === 'ultimate' ? 2 : 1)), dur: 8 + (h % 4) * 4 + (type === 'ultimate' ? 12 : 0) }); if (P.stat === 'mspd') P.pct = Math.round(P.pct * 1.5); break;
    case 'heal': Object.assign(P, { amount: Math.round(40 * s * (1 + (h % 3) * 0.3)), pct: 8 + (h % 4) * 3 }); break;
    case 'summon': Object.assign(P, { minion: hint || 'wraith', count: type === 'ultimate' ? 6 : 1 + (h % 3), dur: 20 + (h % 3) * 10 }); break;
    case 'beam': Object.assign(P, { len: 7 + (h % 3), dmg: r2(0.65 * s * ult), dur: r2(1.5 + (h % 3) * 0.5) }); break;
    case 'shield': Object.assign(P, { amount: Math.round(60 * s * (1 + (h % 3) * 0.3)), dur: 8 + (h % 4) * 2 }); break;
    case 'taunt': Object.assign(P, { radius: 5 + (h % 3), dur: 5 + (h % 3) }); break;
    case 'drain': Object.assign(P, { radius: r2(3 + (h % 3) * 0.5), dmg: r2(0.9 * s * ult), leech: r2(0.3 + (h % 3) * 0.1) }); break;
  }
  if (STATUSES.includes(hint)) P.status = { id: hint, chance: r2(0.2 + (h % 4) * 0.05), dur: 2 + (h % 4) };
  return P;
}
function describe(kind, P, el, flavor, type, name) {
  const pct = n => Math.round(n * 100);
  const E = el === 'physical' ? '' : el + ' ', T = el === 'physical' ? '' : `ธาตุ${EL_TH[el]} `;
  const st = P.status ? [` Inflicts ${P.status.id} (${pct(P.status.chance)}%, ${P.status.dur}s).`, ` มีโอกาส ${pct(P.status.chance)}% ทำให้${ST_TH[P.status.id]} ${P.status.dur} วินาที`] : ['', ''];
  const ex = {
    slash: [`Slash ${P.range} tiles ahead in a ${P.arc}° arc for ${pct(P.dmg)}% ${E}damage${P.hits > 1 ? ` x${P.hits} hits` : ''}.`, `ฟันระยะ ${P.range} ช่อง เป็นวงโค้ง ${P.arc}° สร้างความเสียหาย${T}${pct(P.dmg)}%${P.hits > 1 ? ` x${P.hits} ครั้ง` : ''}`],
    thrust: [`Thrust forward ${P.range} tiles for ${pct(P.dmg)}% ${E}damage, piercing ${P.pierce} foes.`, `แทงไปข้างหน้า ${P.range} ช่อง ความเสียหาย${T}${pct(P.dmg)}% ทะลุ ${P.pierce} เป้าหมาย`],
    projectile: [`Fire ${P.count > 1 ? P.count + ' projectiles' : 'a projectile'} for ${pct(P.dmg)}% ${E}damage${P.count > 1 ? ' each' : ''}${P.pierce ? `, piercing ${P.pierce}` : ''}${P.homing ? ', homing' : ''}.`, `ยิง ${P.count > 1 ? P.count + ' ลูก' : 'หนึ่งลูก'} ความเสียหาย${T}${pct(P.dmg)}%${P.count > 1 ? ' ต่อลูก' : ''}${P.pierce ? ` ทะลุ ${P.pierce}` : ''}${P.homing ? ' ติดตามเป้า' : ''}`],
    nova: [`Unleash ${E}energy around you (radius ${P.radius}) for ${pct(P.dmg)}% damage.`, `ปลดปล่อยพลัง${T}รอบตัว (รัศมี ${P.radius}) ความเสียหาย ${pct(P.dmg)}%`],
    ground: [`Strike the target area (radius ${P.radius}) after ${P.delay}s for ${pct(P.dmg)}% ${E}damage.`, `โจมตีพื้นที่เป้าหมาย (รัศมี ${P.radius}) หลัง ${P.delay} วินาที ความเสียหาย${T}${pct(P.dmg)}%`],
    dash: [`Dash ${P.dist} tiles with ${P.iframes}s of invulnerability${P.dmg ? `, dealing ${pct(P.dmg)}% damage` : ''}.`, `พุ่ง ${P.dist} ช่อง อมตะ ${P.iframes} วินาที${P.dmg ? ` ทำความเสียหาย ${pct(P.dmg)}%` : ''}`],
    buff: [`Increase ${P.stat} by ${P.pct}% for ${P.dur}s.`, `เพิ่ม${STAT_TH[P.stat]} ${P.pct}% นาน ${P.dur} วินาที`],
    heal: [`Restore ${P.amount} HP plus ${P.pct}% of max HP.`, `ฟื้นฟู ${P.amount} HP และ ${P.pct}% ของ HP สูงสุด`],
    summon: [`Summon ${P.count} ${P.minion} for ${P.dur}s.`, `เรียก${MINION_TH[P.minion] || P.minion} ${P.count} ตัว นาน ${P.dur} วินาที`],
    beam: [`Channel a ${E}beam ${P.len} tiles long for ${P.dur}s, dealing ${pct(P.dmg * 2.2)}% total damage.`, `ปล่อยลำแสง${T}ยาว ${P.len} ช่อง นาน ${P.dur} วินาที ความเสียหายรวม ${pct(P.dmg * 2.2)}%`],
    shield: [`Absorb ${P.amount} damage for ${P.dur}s.`, `ดูดซับความเสียหาย ${P.amount} นาน ${P.dur} วินาที`],
    taunt: [`Force enemies within ${P.radius} tiles to attack you for ${P.dur}s.`, `บังคับศัตรูในระยะ ${P.radius} ช่องให้โจมตีคุณ ${P.dur} วินาที`],
    drain: [`Drain life from foes within ${P.radius} tiles for ${pct(P.dmg)}% damage, healing ${pct(P.leech)}% of it.`, `ดูดชีวิตศัตรูในระยะ ${P.radius} ช่อง ความเสียหาย ${pct(P.dmg)}% ฟื้นฟู ${pct(P.leech)}% ของดาเมจ`],
  }[kind];
  return L(`${ex[0]}${st[0]} ${flavor[0]}`, `${ex[1]}${st[1]} ${flavor[1]}`);
}
const bonusDesc = b => [Object.entries(b).map(([k, v]) => `+${v} ${k}`).join(', '), Object.entries(b).map(([k, v]) => `+${v} ${STAT_TH[k] || k}`).join(', ')];

const CLASS_FLAVOR = {
  swordsman: [['A blade-saint technique.', 'เพลงดาบแห่งจอมยุทธ์'], ['Footwork first, steel second.', 'ก้าวเท้ามาก่อน เหล็กตามมา'], ['Drilled a thousand times, used once.', 'ฝึกพันครั้ง ใช้ครั้งเดียว']], archer: [['A hunter of the wilds.', 'ทักษะนักล่าแห่งป่าเขา'], ['Breathe out, then release.', 'หายใจออก แล้วปล่อย'], ['The wind keeps no secrets from the quiver.', 'สายลมไม่มีความลับต่อลูกธนู']], mage: [['Forbidden arcana of the fallen age.', 'เวทต้องห้ามแห่งยุคล่มสลาย'], ['Words the sky stopped answering.', 'ถ้อยคำที่ท้องฟ้าเลิกตอบ'], ['Power borrowed, interest due in blood.', 'พลังที่ยืมมา ดอกเบี้ยจ่ายด้วยเลือด']],
  assassin: [['Strike from shadow.', 'ลอบโจมตีจากเงามืด'], ['Quiet feet, quieter intent.', 'เท้าเงียบ ใจเงียบยิ่งกว่า'], ['Every target has one bad second.', 'ทุกเป้าหมายมีหนึ่งวินาทีที่พลาด']], paladin: [['Faith turned to steel.', 'ศรัทธาที่กลายเป็นเหล็กกล้า'], ['A prayer with a shield rim.', 'คำอธิษฐานที่มีขอบโล่'], ['Mercy for the weak, judgment for the rest.', 'เมตตาแก่ผู้อ่อนแอ ตัดสินผู้ที่เหลือ']], necromancer: [['Death obeys.', 'ความตายเชื่อฟัง'], ['The grave keeps ledgers too.', 'หลุมศพก็มีบัญชี'], ['What was buried can be borrowed.', 'สิ่งที่ฝังไว้ยืมมาใช้ได้']],
};
const SIN_FLAVOR = { pride: ['Pride refuses to kneel.', 'ความหยิ่งไม่ยอมคุกเข่า'], greed: ['Greed takes what it wants.', 'ความโลภเอาสิ่งที่ต้องการ'], lust: ['Lust binds the will.', 'ราคะจองจำเจตจำนง'], envy: ['Envy wears another face.', 'ความริษยาสวมหน้าอื่น'], gluttony: ['Gluttony devours all.', 'ความตะกละกลืนกินทุกสิ่ง'], wrath: ['Wrath burns without end.', 'ความโกรธลุกไหม้ไม่สิ้นสุด'], sloth: ['Sloth bends time itself.', 'ความเกียจคร้านบิดเบือนเวลา'] };

const MOVE_IDX = 0;
const VAL = { active: 'active', passive: 'passive', ultimate: 'ultimate', movement: 'movement' };
function baseCd(kind, type, lvl) {
  const c = { slash: 3, thrust: 4, projectile: 3, nova: 8, ground: 9, dash: 6, buff: 18, heal: 14, summon: 25, beam: 12, shield: 16, taunt: 14, drain: 8 }[kind] || 6;
  return type === 'ultimate' ? 60 + lvl : type === 'movement' ? Math.max(3, c - 1) : Math.round(c * (1 + lvl / 120) * 10) / 10;
}
function buildSkill({ idBase, owner, row, type, i, n, lvlReq, prev, implemented, status }) {
  const [en, th, kind, el, hint] = row;
  const id = idBase; const fl = owner.cls ? CLASS_FLAVOR[owner.cls] : SIN_FLAVOR[owner.sin]; const flavor = Array.isArray(fl[0]) ? fl[hashStr(id) % fl.length] : fl;
  let params, desc;
  if (kind === 'passive') {
    const stats = (hint || 'atk,def').split(','); const bonus = {}; const s = 1 + lvlReq / 45;
    stats.forEach((st, k) => { const pctStat = ['crit', 'critDmg', 'aspd', 'eva', 'res', 'cdr', 'mspd', 'lifesteal', 'block'].includes(st); bonus[st] = pctStat ? r2((2 + lvlReq / 12) * (k ? 0.7 : 1)) : Math.round((6 + lvlReq / 4) * s * (st === 'hp' ? 6 : st === 'mp' ? 3 : 0.6)); });
    params = { bonus, element: el }; const [be, bt] = bonusDesc(bonus); desc = L(`Passive: ${be}. ${flavor[0]}`, `ติดตัว: ${bt} ${flavor[1]}`);
  } else { params = mkParams(kind, el, hint, lvlReq, id, type); desc = describe(kind, params, el, flavor, type, en); }
  const mp = type === 'passive' ? 0 : type === 'ultimate' ? 60 + Math.round(lvlReq * 0.5) : Math.round((12 + lvlReq * 0.7) * (kind === 'dash' ? 0.6 : kind === 'buff' ? 1.2 : 1));
  const sk = {
    id, ...owner, name: L(en, th), desc, type, lvlReq, mp, cd: type === 'passive' ? 0 : baseCd(kind, type, lvlReq), status, kind, params,
    icon: { kind: kind === 'passive' ? 'passive' : type === 'ultimate' ? 'ultimate' : type === 'movement' ? 'movement' : kind, element: el, seed: hashStr(id) % 100000, hue: { physical: 30, fire: 10, ice: 195, lightning: 52, poison: 100, holy: 48, dark: 275, arcane: 290, earth: 28, wind: 160 }[el] },
    tree: { requires: prev ? [prev] : [], tier: Math.min(7, Math.floor(i / 5) + 1) },
  };
  if (kind !== 'passive') sk.fx = fxFor(kind, el, id);
  return sk;
}

// ---- class skills ----
const IMPL_ACTIVE = new Set([0, 1, 2, 3, 4, 6, 8]);
export const CLASS_SKILLS = {};
for (const cls of CLASSES) {
  const R = CLASS_ROWS[cls]; const out = []; const ids = { active: [], passive: [], ultimate: [], movement: [] };
  const lvlOf = { active: i => 1 + Math.round(i * 88 / 34), passive: i => [5, 20, 40, 60, 80][i], ultimate: i => [30, 45, 60, 75, 90][i], movement: i => [1, 12, 28, 45, 65][i] };
  for (const type of ['active', 'passive', 'ultimate', 'movement']) {
    R[type].forEach((rowStr, i) => {
      const row = rowStr.split('|'); const id = `${cls}_${type === 'active' ? 'a' : type === 'passive' ? 'p' : type === 'ultimate' ? 'u' : 'm'}${String(i + 1).padStart(2, '0')}`;
      let prev = null;
      if (type === 'active' && i >= 5) prev = ids.active[i - 5]; else if (type === 'passive' && i > 0) prev = ids.passive[i - 1]; else if (type === 'movement' && i > 0) prev = ids.movement[i - 1]; else if (type === 'ultimate') prev = ids.active[10 + i * 5];
      const implemented = type === 'active' ? IMPL_ACTIVE.has(i) : i === 0;
      const status = implemented ? 'implemented' : (type === 'active' && i >= 26) || (type === 'ultimate' && i >= 2) || (type === 'passive' && i >= 3) || (type === 'movement' && i >= 3) ? 'planned' : 'prototype';
      ids[type].push(id);
      out.push(buildSkill({ idBase: id, owner: { cls }, row, type, i, lvlReq: lvlOf[type](i), prev, implemented, status }));
    });
  }
  CLASS_SKILLS[cls] = out;
}
// ---- sin skills ----
export const SIN_SKILLS = {};
for (const sin of SINS) {
  const ids = []; const out = [];
  SIN_ROWS[sin].forEach((rowStr, i) => {
    const [en, th, type, kind, el, hint] = rowStr.split('|'); const id = `sin_${sin}_${String(i + 1).padStart(2, '0')}`;
    const lvlReq = 5 + i * 9; const implemented = i < 4 || type === 'ultimate' && false;
    const status = i < 4 ? 'implemented' : i < 8 ? 'prototype' : 'planned';
    const prev = i === 0 || i >= 9 ? (i === 9 ? ids[4] : null) : ids[i - 1];
    ids.push(id);
    const sk = buildSkill({ idBase: id, owner: { sin }, row: [en, th, kind, el, hint], type, i, lvlReq, prev, implemented, status });
    sk.tree.requires = SIN_TREE[i].map(j => ids[j]).filter(Boolean); sk.tree.tier = SIN_TREE[i].length ? 1 + Math.max(...SIN_TREE[i].map(j => out[j].tree.tier)) : 1;
    out.push(sk);
  });
  SIN_SKILLS[sin] = out;
}
export const ALL_SKILLS = [...Object.values(CLASS_SKILLS).flat(), ...Object.values(SIN_SKILLS).flat()];
for (const sk of ALL_SKILLS) { const b = sk.cls && UNLOCK_BOSS[sk.id.slice(sk.cls.length + 1)]; if (b) sk.unlock = { boss: b }; }
applyMechs(ALL_SKILLS); // every active/ultimate/movement skill gets a distinct runtime mechanic (see skill-mods.js + game/combat.js)
export const SKILL_BY_ID = mkIndex(ALL_SKILLS);

// ---- class defs ----
const CD = (name, desc, base, growth, startWeapon, startSkills, colors, powerMul) => ({ name, desc, baseStats: base, growth, startWeapon, startSkills, colors, powerMul });
const BASE = { crit: 5, critDmg: 50, aspd: 100, cspd: 100, eva: 3, block: 0, res: 0, cdr: 0, mspd: 100, lifesteal: 0 };
export const CLASS_DEFS = {
  swordsman: CD(L('Swordsman', 'นักดาบ'), L('A balanced frontliner who wins through steel and stamina.', 'นักรบแนวหน้าสมดุล ชนะด้วยดาบและความอึด'), { hp: 150, mp: 40, atk: 14, matk: 4, def: 10, mdef: 4, str: 12, dex: 8, int: 3, vit: 10, ...BASE }, { hp: 16, mp: 3, atk: 2.6, matk: 0.6, def: 1.8, mdef: 0.7 }, 'w_sword_0_1', ['swordsman_a01', 'swordsman_a02', 'swordsman_a03', 'swordsman_a04', 'swordsman_a05', 'swordsman_m01'], { primary: '#c9ccd6', secondary: '#7c2a2a', accent: '#e6b34a' }, { atk: 1, matk: 1 }),
  archer: CD(L('Archer', 'นักธนู'), L('A ranged hunter who kites, marks and pierces.', 'นักล่าระยะไกล ถอยยิง ปักตรา ทะลวงเกราะ'), { hp: 110, mp: 50, atk: 13, matk: 5, def: 6, mdef: 5, str: 6, dex: 14, int: 4, vit: 7, ...BASE, crit: 8, aspd: 105 }, { hp: 11, mp: 3.5, atk: 2.7, matk: 0.8, def: 1.1, mdef: 0.9 }, 'w_bow_0_1', ['archer_a01', 'archer_a02', 'archer_a03', 'archer_a04', 'archer_a05', 'archer_m01'], { primary: '#3f7a46', secondary: '#7a5230', accent: '#d8e06a' }, { atk: 1.15, matk: 1 }),
  mage: CD(L('Mage', 'นักเวท'), L('A fragile conduit of devastating elemental and arcane power.', 'ผู้ร่ายเวทเปราะบางแต่ทรงพลัง ควบคุมธาตุและอาคม'), { hp: 90, mp: 120, atk: 4, matk: 15, def: 4, mdef: 10, str: 3, dex: 6, int: 15, vit: 5, ...BASE, cspd: 105 }, { hp: 8, mp: 5, atk: 0.6, matk: 2.6, def: 0.7, mdef: 1.8 }, 'w_staff_0_1', ['mage_a01', 'mage_a02', 'mage_a03', 'mage_a05', 'mage_a09', 'mage_m01'], { primary: '#4a5fd0', secondary: '#2a2358', accent: '#9de6ff' }, { atk: 1, matk: 0.78 }),
  assassin: CD(L('Assassin', 'นักฆ่า'), L('A shadow that trades defense for burst, poison and mobility.', 'เงาที่แลกเกราะกับพลังระเบิด พิษ และความคล่องตัว'), { hp: 100, mp: 60, atk: 15, matk: 5, def: 5, mdef: 5, str: 7, dex: 15, int: 5, vit: 6, ...BASE, crit: 10, critDmg: 70, eva: 8, mspd: 108 }, { hp: 9.5, mp: 4, atk: 3, matk: 0.8, def: 0.9, mdef: 0.9 }, 'w_dagger_0_1', ['assassin_a01', 'assassin_a02', 'assassin_a03', 'assassin_a04', 'assassin_a05', 'assassin_m01'], { primary: '#3b2f4f', secondary: '#1a1a22', accent: '#b6ff6a' }, { atk: 1, matk: 0.92 }),
  paladin: CD(L('Paladin', 'อัศวินศักดิ์สิทธิ์'), L('A holy bulwark who smites the wicked and mends allies.', 'ปราการศักดิ์สิทธิ์ ลงทัณฑ์ผู้ชั่วและเยียวยาพวกพ้อง'), { hp: 170, mp: 70, atk: 11, matk: 9, def: 14, mdef: 9, str: 10, dex: 5, int: 8, vit: 12, ...BASE, block: 8 }, { hp: 18, mp: 5, atk: 3, matk: 2.6, def: 2.2, mdef: 1.5 }, 'w_mace_0_1', ['paladin_a01', 'paladin_a02', 'paladin_a06', 'paladin_a08', 'paladin_a07', 'paladin_m01'], { primary: '#e8d890', secondary: '#4a6fb0', accent: '#fff3a8' }, { atk: 1.0, matk: 2.2 }),
  necromancer: CD(L('Necromancer', 'เนโครแมนเซอร์'), L('A lord of the dead who commands minions and drains the living.', 'เจ้าแห่งความตาย บัญชาบริวารและดูดชีวิตผู้เป็น'), { hp: 100, mp: 110, atk: 5, matk: 14, def: 5, mdef: 8, str: 4, dex: 5, int: 14, vit: 7, ...BASE, lifesteal: 2 }, { hp: 9, mp: 4.5, atk: 0.8, matk: 2.8, def: 0.8, mdef: 1.4 }, 'w_tome_0_1', ['necromancer_a01', 'necromancer_a02', 'necromancer_a03', 'necromancer_a05', 'necromancer_a08', 'necromancer_m01'], { primary: '#5a3a7a', secondary: '#1f2a1f', accent: '#8bff9a' }, { atk: 1, matk: 1.12 }),
};

// ---- sin defs ----
const SIN_META = {
  pride: ['Pride', 'ความหยิ่งทะนง', '#ffd24a', 'atk', 'The unbowed ones who dared to look God in the eye.', 'ผู้ไม่ก้มหัวที่กล้าสบตาพระเจ้า', { atk: 6, crit: 2, block: 2 }, ['unbowed', 'Cannot be knocked back; +10% damage while above 75% HP.', 'ไม่ถูกผลักถอย; +10% ความเสียหายขณะ HP เกิน 75%'], ['Crown of Hubris', 'มงกุฎแห่งฮับริส', { atk: 25, def: 15, crit: 10 }], 'your skills crown your crits in golden light', 'สกิลของคุณทำให้คริติคอลเปล่งแสงทอง'],
  greed: ['Greed', 'ความโลภ', '#e8c030', 'crit', 'Those who took more than they were given.', 'ผู้ที่ฉกฉวยมากกว่าที่ได้รับ', { crit: 3, mspd: 3, dex: 4 }, ['plunderer', 'Kills grant +15% gold and a chance for an extra drop.', 'สังหารได้ทองเพิ่ม 15% และมีโอกาสดรอปเพิ่ม'], ['Dragon Hoard', 'สมบัติมังกร', { crit: 15, critDmg: 40, mspd: 15 }], 'your skills turn every kill into a plunder', 'สกิลของคุณเปลี่ยนทุกการสังหารเป็นการปล้น'],
  lust: ['Lust', 'ราคะ', '#ff5fa8', 'cspd', 'The hunger for the forbidden that bends the will of others.', 'ความกระหายสิ่งต้องห้ามที่บิดเจตจำนงผู้อื่น', { cspd: 4, eva: 3, int: 4 }, ['enthrall', 'Crowd-control effects last 15% longer.', 'เอฟเฟกต์ควบคุมนานขึ้น 15%'], ['Velvet Frenzy', 'คลั่งกำมะหยี่', { cspd: 30, eva: 15, mspd: 10 }], 'your skills enthrall foes and extend their ailments', 'สกิลของคุณตรึงศัตรูและยืดเวลาสถานะผิดปกติ'],
  envy: ['Envy', 'ความริษยา', '#4fd08a', 'eva', 'The ache to be what you are not, made into a weapon.', 'ความเจ็บปวดที่อยากเป็นสิ่งที่ไม่ใช่ แปรเป็นอาวุธ', { eva: 4, res: 3, dex: 3 }, ['covet', 'Gain 10% of the strongest nearby enemy stats for 8s after hitting it.', 'รับ 10% ค่าสถานะของศัตรูที่แข็งสุดใกล้ตัว 8 วินาทีหลังโจมตี'], ['Mirror Self', 'ตัวตนกระจก', { atk: 20, matk: 20, eva: 15 }], 'your skills copy a fraction of enemy strength', 'สกิลของคุณเลียนแบบพลังของศัตรูบางส่วน'],
  gluttony: ['Gluttony', 'ความตะกละ', '#c27a3a', 'lifesteal', 'The endless appetite that turns the world into a meal.', 'ความอยากไม่สิ้นสุดที่เปลี่ยนโลกเป็นอาหาร', { hp: 80, lifesteal: 2, vit: 4 }, ['feast', 'Food buffs last 50% longer; kills restore 1% max HP.', 'บัฟอาหารนานขึ้น 50%; สังหารฟื้น 1% HP สูงสุด'], ['Hunger Made Flesh', 'ความหิวที่เป็นกายา', { hp: 600, lifesteal: 12, vit: 25 }], 'your skills devour life and convert it to health', 'สกิลของคุณกลืนกินชีวิตแล้วแปรเป็นพลังกาย'],
  wrath: ['Wrath', 'ความโกรธ', '#ff3a3a', 'critDmg', 'Fury born of betrayal, burning brighter with every wound.', 'โทสะที่เกิดจากการทรยศ ลุกโชนยิ่งขึ้นทุกบาดแผล', { atk: 5, critDmg: 10, str: 4 }, ['fury', 'Gain up to +25% damage as HP falls.', 'ได้ความเสียหายสูงสุด +25% เมื่อ HP ลดลง'], ['Avatar of Fury', 'อวตารแห่งโทสะ', { atk: 40, critDmg: 60, aspd: 15 }], 'your skills detonate in retaliation when you are hurt', 'สกิลของคุณระเบิดตอบโต้เมื่อคุณบาดเจ็บ'],
  sloth: ['Sloth', 'ความเกียจคร้าน', '#8aa0c0', 'cdr', 'The calm of those who stopped running from the end.', 'ความสงบของผู้ที่หยุดหนีจากจุดจบ', { cdr: 4, res: 4, mp: 40 }, ['languor', 'Enemies hit are slowed 10%; mana costs reduced 8%.', 'ศัตรูที่โดนช้าลง 10%; ค่า MP ลด 8%'], ['Eternal Drowse', 'หลับใหลนิรันดร์', { cdr: 25, res: 25, mp: 200 }], 'your skills bend the tempo of battle', 'สกิลของคุณบิดจังหวะของการต่อสู้'],
};
const CLASS_SYN = { swordsman: ['Blade', 'ดาบ', 'def', 'Swordsman'], archer: ['Arrow', 'ศร', 'aspd', 'Archer'], mage: ['Spell', 'เวท', 'matk', 'Mage'], assassin: ['Dagger', 'กริช', 'eva', 'Assassin'], paladin: ['Shield', 'โล่', 'res', 'Paladin'], necromancer: ['Bone', 'กระดูก', 'mp', 'Necromancer'] };
export const SIN_DEFS = {};
for (const sin of SINS) {
  const [en, th, color, stat, desc, descTh, bless, [spId, spEn, spTh], [tn, tnTh, tb], phr, phrTh] = SIN_META[sin];
  const syn = {};
  CLASSES.forEach((cls, ci) => {
    const [cen, cth, cstat] = CLASS_SYN[cls]; const v1 = 4 + ((hashStr(sin + cls) % 4)), v2 = 3 + ((hashStr(cls + sin) % 4));
    const bonus = { [stat]: v1 }; bonus[cstat] = cstat === stat ? v1 + v2 : v2 * (cstat === 'mp' ? 8 : cstat === 'matk' ? 2 : 1);
    const [be, bt] = bonusDesc(bonus);
    syn[cls] = { name: L(`${cen} of ${en}`, `${cth}แห่ง${th}`), desc: L(`${en} empowers ${CLASS_DEFS[cls].name.en} skills: ${phr}. ${be}.`, `${th}เสริมสกิลของ${CLASS_DEFS[cls].name.th}: ${phrTh} ${bt}`), bonus };
  });
  SIN_DEFS[sin] = {
    name: L(en, th), desc: L(desc, descTh), color,
    blessing: { ...bless, special: { id: spId, desc: L(spEn, spTh) } },
    transformation: { name: L(tn, tnTh), dur: 20, cd: 120, bonus: tb },
    synergy: syn,
  };
}
export { WEAPON_TYPE_IDS };
