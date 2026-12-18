// Item catalog (1500+) generated deterministically from base tables x tiers x themes.
import { hashStr } from '../core/rng.js';
import { mkIndex, SINS, WEAPON_TYPE_IDS, STATUSES } from './gen-util.js';
import { FAMILIES, MAT_PARTS, matId } from './gen-families.js';
import { SET_ROWS, SET_SLOTS, setPieceId } from './gen-sets.js';
import { MONSTERS, BOSSES } from './monsters.js';

const L = (en, th) => ({ en, th });
const sd = s => hashStr(s) % 100000;
const sz = n => Math.round(n * 10) / 10;

export const RARITIES = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic', 'divine'].map((id, index) => ({
  id, index, name: L(['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary', 'Mythic', 'Divine'][index], ['ทั่วไป', 'ไม่ธรรมดา', 'หายาก', 'มหากาพย์', 'ตำนาน', 'มิธิค', 'เทวา'][index]),
  color: ['#9d9d9d', '#5fd35f', '#4a90ff', '#b45cff', '#ff9a2e', '#ff4d6a', '#fff3a8'][index],
  affixes: [[0, 0], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 6]][index], statMult: [1, 1.1, 1.25, 1.45, 1.7, 2.0, 2.4][index],
  dropWeight: [1000, 400, 150, 45, 10, 2, 0.3][index], maxSockets: [0, 1, 2, 3, 4, 5, 6][index],
}));
export const ITEM_TYPES = ['weapon', 'helmet', 'armor', 'gloves', 'boots', 'belt', 'ring', 'amulet', 'potion', 'food', 'material', 'rune', 'gem', 'card', 'scroll', 'key', 'recipe', 'misc'];

// ---- stat scaling ----
const SC = { atk: 2.4, matk: 2.4, def: 1.6, mdef: 1.5, hp: 14, mp: 8, str: 0.3, dex: 0.3, int: 0.3, vit: 0.3 };
const PCT = { crit: [1, 0.06], critDmg: [3, 0.25], aspd: [2, 0.05], cspd: [2, 0.05], eva: [1, 0.04], block: [1, 0.05], res: [1, 0.06], cdr: [1, 0.04], mspd: [2, 0.03], lifesteal: [0.5, 0.03] };
function S(stat, lvl, m = 1) {
  if (SC[stat]) return Math.max(1, Math.round((SC[stat] * (lvl + 4)) * m));
  const [a, b] = PCT[stat]; return sz((a + b * lvl) * m);
}
const price = (lvl, rar, mult = 1) => Math.max(1, Math.round(Math.pow(lvl + 3, 1.55) * (1 + rar * 0.9) * mult));

// ---- tiers ----
const TIERS = [
  ['Rusted', 'ขึ้นสนิม', 1, 0, 25, 'worn and pitted by neglect', 'ผุกร่อนและเป็นหลุมจากการถูกทิ้งร้าง'],
  ['Iron', 'เหล็ก', 8, 0, 20, 'honest iron from the last smithy of Haven', 'เหล็กแท้จากโรงตีเหล็กสุดท้ายแห่งเฮเวน'],
  ['Steel', 'เหล็กกล้า', 16, 1, 210, 'folded steel that holds a keen edge', 'เหล็กกล้าพับชั้นที่คงความคมไว้ได้'],
  ['Silvered', 'เคลือบเงิน', 25, 1, 195, 'silver-washed, hateful to the restless dead', 'เคลือบเงิน เป็นที่เกลียดชังของคนตายที่ไม่สงบ'],
  ['Mithril', 'มิธริล', 35, 2, 185, 'light as a prayer, hard as a vow', 'เบาดั่งคำอธิษฐาน แกร่งดั่งคำสาบาน'],
  ['Obsidian', 'ออบซิเดียน', 45, 2, 270, 'black glass quenched in volcanic fire', 'แก้วดำที่ชุบด้วยไฟภูเขาไฟ'],
  ['Dragonbone', 'กระดูกมังกร', 56, 3, 40, 'carved from the bones of a fallen wyrm', 'แกะสลักจากกระดูกมังกรที่ล้มลง'],
  ['Abyssal', 'ห้วงอเวจี', 68, 4, 290, 'forged where light has never been', 'หลอมขึ้นในที่ที่แสงไม่เคยไปถึง'],
  ['Sinforged', 'หลอมบาป', 82, 5, 345, 'tempered in the sins of seven nations', 'ชุบด้วยบาปของเจ็ดอาณาจักร'],
  ['Divine', 'เทวา', 95, 6, 50, 'a relic of the God who fell', 'พระธาตุแห่งพระเจ้าผู้ล่มสลาย'],
];
const TIER_NAMES_ORE = [['Rusted Scrap', 'เศษเหล็กสนิม'], ['Iron Ore', 'แร่เหล็ก'], ['Steel Ingot', 'แท่งเหล็กกล้า'], ['Silver Ingot', 'แท่งเงิน'], ['Mithril Ore', 'แร่มิธริล'], ['Obsidian Shard', 'เศษออบซิเดียน'], ['Dragonbone Slab', 'แผ่นกระดูกมังกร'], ['Abyssal Ingot', 'แท่งอเวจี'], ['Sinforged Alloy', 'โลหะผสมหลอมบาป'], ['Divine Ichor Ingot', 'แท่งโลหิตเทพ']];
const TIER_LEATHER = [['Tattered Hide', 'หนังขาดวิ่น'], ['Tanned Leather', 'หนังฟอก'], ['Studded Leather', 'หนังหมุด'], ['Silverthread Hide', 'หนังด้ายเงิน'], ['Wyvern Leather', 'หนังวายเวิร์น'], ['Cinder Hide', 'หนังเถ้าถ่าน'], ['Drake Scale', 'เกล็ดดราก้อน'], ['Voidskin', 'หนังห้วงว่าง'], ['Sinscale', 'เกล็ดบาป'], ['Seraphic Hide', 'หนังเสราฟ']];
const TIER_CLOTH = [['Rag Cloth', 'ผ้าขี้ริ้ว'], ['Linen', 'ผ้าลินิน'], ['Wool', 'ผ้าขนสัตว์'], ['Silk', 'ไหม'], ['Moonweave', 'ผ้าทอจันทรา'], ['Ashen Silk', 'ไหมเถ้า'], ['Dreadweave', 'ผ้าทอสยอง'], ['Voidthread', 'ด้ายห้วงว่าง'], ['Sinweave', 'ผ้าทอบาป'], ['Halo Fabric', 'ผ้ารัศมี']];

// ---- weapons ----
const W_BASES = {
  sword: [['Shortsword', 'ดาบสั้น'], ['Longsword', 'ดาบยาว'], ['Saber', 'ดาบเซเบอร์']],
  greatsword: [['Claymore', 'ดาบแคลย์มอร์'], ['Zweihander', 'ดาบสองมือ'], ['Executioner Blade', 'ดาบเพชฌฆาต']],
  dagger: [['Dirk', 'กริชเดิร์ก'], ['Stiletto', 'มีดสติเลตโต'], ['Kris', 'กริชคริส']],
  bow: [['Shortbow', 'ธนูสั้น'], ['Longbow', 'ธนูยาว'], ['Recurve Bow', 'ธนูโค้งกลับ']],
  crossbow: [['Light Crossbow', 'หน้าไม้เบา'], ['Heavy Crossbow', 'หน้าไม้หนัก'], ['Repeater', 'หน้าไม้กลไกรัว']],
  staff: [['Oak Staff', 'ไม้เท้าโอ๊ค'], ['Quarterstaff', 'ไม้พลอง'], ['Archmage Staff', 'ไม้เท้าจอมเวท']],
  wand: [['Twig Wand', 'คทาก้านไม้'], ['Crystal Wand', 'คทาผลึก'], ['Rune Wand', 'คทารูน']],
  mace: [['Flanged Mace', 'กระบองหยัก'], ['Morning Star', 'กระบองหนาม'], ['Warmace', 'กระบองศึก']],
  hammer: [['Smith Hammer', 'ค้อนช่างตี'], ['Warhammer', 'ค้อนศึก'], ['Maul', 'ค้อนยักษ์']],
  spear: [['Javelin', 'หอกซัด'], ['Pike', 'หอกยาว'], ['Trident', 'ตรีศูล']],
  scythe: [['Sickle', 'เคียวสั้น'], ['Harvest Scythe', 'เคียวเก็บเกี่ยว'], ['Death Scythe', 'เคียวมรณะ']],
  tome: [['Prayer Book', 'หนังสือสวด'], ['Grimoire', 'คัมภีร์อาคม'], ['Forbidden Codex', 'โคเด็กซ์ต้องห้าม']],
  'shield-sword': [['Buckler Blade', 'ดาบโล่เล็ก'], ['Kite Blade-Shield', 'ดาบโล่ว่าว'], ['Tower Blade-Shield', 'ดาบโล่หอคอย']],
  claws: [['Cestus', 'กรงเล็บมือ'], ['Tiger Claws', 'กรงเล็บเสือ'], ['Shadow Talons', 'กรงเล็บเงา']],
};
// stat, mult, aspd bonus, weight
const W_PROF = { sword: ['atk', 1, 4, 3], greatsword: ['atk', 1.6, -18, 7], dagger: ['atk', 0.7, 22, 1.5], bow: ['atk', 1.05, 6, 2], crossbow: ['atk', 1.25, -6, 4], staff: ['matk', 1.4, -10, 4], wand: ['matk', 0.9, 8, 1.2], mace: ['atk', 1.15, -4, 5], hammer: ['atk', 1.5, -16, 8], spear: ['atk', 1.1, 0, 4], scythe: ['matk', 1.05, -8, 5], tome: ['matk', 1.1, 2, 2], 'shield-sword': ['atk', 1.2, 0, 5], claws: ['atk', 0.8, 18, 2] };
const W_SUB = { sword: 'crit', greatsword: 'critDmg', dagger: 'crit', bow: 'dex', crossbow: 'crit', staff: 'int', wand: 'cspd', mace: 'vit', hammer: 'str', spear: 'dex', scythe: 'lifesteal', tome: 'cdr', 'shield-sword': 'block', claws: 'critDmg' };
const W_DESC = { sword: ['A balanced blade.', 'ดาบสมดุล'], greatsword: ['Slow but devastating.', 'ช้าแต่รุนแรง'], dagger: ['Quick and cruel.', 'เร็วและเหี้ยมโหด'], bow: ['Strikes from afar.', 'โจมตีจากระยะไกล'], crossbow: ['Heavy bolts that punch through armor.', 'ลูกดอกหนักทะลุเกราะ'], staff: ['A conduit for sinful magic.', 'ตัวนำเวทแห่งบาป'], wand: ['Fast-casting focus.', 'เครื่องรวมพลังร่ายเร็ว'], mace: ['Crushes bone and faith alike.', 'บดทั้งกระดูกและศรัทธา'], hammer: ['Shatters shields and doubts.', 'ทุบโล่และความลังเลให้แหลก'], spear: ['Long reach, steady thrust.', 'ระยะไกล แทงมั่นคง'], scythe: ['Reaps souls with each sweep.', 'เก็บเกี่ยววิญญาณทุกการกวาด'], tome: ['Whispers forbidden verses.', 'กระซิบบทต้องห้าม'], 'shield-sword': ['Sword in one hand, defiance in the other.', 'ดาบในมือหนึ่ง ความดื้อรั้นในอีกมือ'], claws: ['Tears flesh in a flurry.', 'ฉีกเนื้อในพริบตา'] };
const TIER_HUE = [25, 30, 210, 200, 185, 270, 45, 295, 350, 52];
const slug = s => s.replace(/-/g, '_');

export const ITEMS = [];
const push = o => { ITEMS.push(o); return o; };
function item(o) {
  const r = {
    id: o.id, name: o.name, desc: o.desc, type: o.type, rarity: o.rarity ?? 0, lvl: o.lvl ?? 1, base: o.base ?? {}, price: o.price ?? 1,
    weight: o.weight ?? 0.1, stack: o.stack ?? 1, icon: o.icon, tags: o.tags ?? [],
  };
  if (o.slot) r.slot = o.slot; if (o.weaponType) r.weaponType = o.weaponType; if (o.set) r.set = o.set; if (o.use) r.use = o.use; if (o.recipe) r.recipe = o.recipe;
  return push(r);
}
const ic = (kind, key, hue) => ({ kind, seed: sd(key), hue: ((hue % 360) + 360) % 360 });

// weapons: 14 types x 3 bases x 10 tiers
for (const wt of WEAPON_TYPE_IDS) {
  const [stat, mult, aspd, wgt] = W_PROF[wt];
  W_BASES[wt].forEach(([ben, bth], bi) => {
    TIERS.forEach(([ten, tth, lvl, rar], ti) => {
      const id = `w_${slug(wt)}_${bi}_${ti + 1}`;
      const pw = Math.round((6 + lvl * 2.4) * mult * (1 + bi * 0.08) * RARITIES[rar].statMult);
      const base = { [stat]: pw, aspd: aspd + bi * 2, [W_SUB[wt]]: S(W_SUB[wt], lvl, 0.5 + bi * 0.15) };
      item({ id, name: L(`${ten} ${ben}`, `${bth}${tth}`), desc: L(`${W_DESC[wt][0]} ${TIERS[ti][5]}.`, `${W_DESC[wt][1]} ${TIERS[ti][6]}`), type: 'weapon', slot: 'weapon', weaponType: wt, rarity: rar, lvl, base, price: price(lvl, rar, 3 + bi), weight: wgt, icon: ic(wt, id, TIER_HUE[ti]), tags: ['equipment', 'weapon', wt, `tier${ti + 1}`] });
    });
  });
}

// armor: 3 weight classes x 5 slots x 10 tiers
const ARMOR_SLOTS = [['helmet', 0.55, 'helm'], ['armor', 1, 'armor'], ['gloves', 0.4, 'gloves'], ['boots', 0.45, 'boots'], ['belt', 0.3, 'belt']];
const ARMOR_WC = {
  heavy: { names: [['Helm', 'หมวกเกราะ'], ['Plate Armor', 'เกราะแผ่น'], ['Gauntlets', 'ถุงมือเกราะ'], ['Greaves', 'รองเท้าเกราะ'], ['Girdle', 'เข็มขัดเกราะ']], st: { def: 1, mdef: 0.4, vit: 0.15 }, w: 1 },
  light: { names: [['Hood', 'ฮู้ดหนัง'], ['Leather Vest', 'เสื้อหนัง'], ['Leather Gloves', 'ถุงมือหนัง'], ['Leather Boots', 'รองเท้าหนัง'], ['Sash', 'สายคาดเอว']], st: { def: 0.6, mdef: 0.5, eva: 0.35 }, w: 0.5 },
  robe: { names: [['Circlet', 'มงกุฎเวท'], ['Robe', 'เสื้อคลุมเวท'], ['Mitts', 'ถุงมือผ้า'], ['Sandals', 'รองเท้าแตะเวท'], ['Cord', 'สายรัดเวท']], st: { def: 0.35, mdef: 1, mp: 0.6 }, w: 0.3 },
};
const WC_DESC = { heavy: ['Heavy protection for those who stand in the front.', 'เกราะหนักสำหรับผู้ยืนแนวหน้า'], light: ['Light gear for those who strike and vanish.', 'ชุดเบาสำหรับผู้โจมตีแล้วหายตัว'], robe: ['Threaded with wards for the learned.', 'ถักด้วยอาคมป้องกันสำหรับผู้รู้'] };
function armorBase(wcStat, lvl, slotMult, rm) {
  const b = {};
  for (const [k, v] of Object.entries(wcStat)) b[k] = k === 'mp' ? Math.round(S('mp', lvl, v * slotMult * rm)) : k === 'eva' || k === 'vit' ? S(k, lvl, v * slotMult * rm * (k === 'vit' ? 1.5 : 1)) : S(k, lvl, v * slotMult * rm);
  return b;
}
for (const [wc, def] of Object.entries(ARMOR_WC)) {
  ARMOR_SLOTS.forEach(([slot, sm, ik], si) => {
    TIERS.forEach(([ten, tth, lvl, rar], ti) => {
      const id = `a_${wc}_${slot}_${ti + 1}`; const [nen, nth] = def.names[si];
      item({ id, name: L(`${ten} ${nen}`, `${nth}${tth}`), desc: L(`${WC_DESC[wc][0]} ${TIERS[ti][5]}.`, `${WC_DESC[wc][1]} ${TIERS[ti][6]}`), type: slot, slot, rarity: rar, lvl, base: armorBase(def.st, lvl, sm, RARITIES[rar].statMult), price: price(lvl, rar, 2 * sm + 0.5), weight: sz(def.w * 8 * sm), icon: ic(ik, id, TIER_HUE[ti]), tags: ['equipment', slot, wc, `tier${ti + 1}`] });
    });
  });
}

// sin-themed families: 7 sins x 5 slots x 3 grades
const SIN_FAM = {
  pride: ['Hubris', 'ความหยิ่ง', 'atk', 'Gilded', 'ทองอร่าม'], greed: ['Avarice', 'ความโลภ', 'crit', 'Coin-laden', 'ถ่วงเหรียญ'], lust: ['Desire', 'ราคะ', 'cspd', 'Velvet', 'กำมะหยี่'], envy: ['Jealousy', 'ความริษยา', 'eva', 'Verdigris', 'สนิมเขียว'],
  gluttony: ['Gorge', 'ความตะกละ', 'lifesteal', 'Bloated', 'พองโต'], wrath: ['Fury', 'ความโกรธ', 'critDmg', 'Blood-red', 'แดงเลือด'], sloth: ['Torpor', 'ความเกียจคร้าน', 'res', 'Ashen', 'เถ้าเฉื่อย'],
};
const SIN_NOUN = { helmet: [['Crown', 'มงกุฎ'], 'helm'], armor: [['Vestments', 'อาภรณ์'], 'armor'], gloves: [['Grips', 'ถุงมือ'], 'gloves'], boots: [['Treads', 'รองเท้า'], 'boots'], belt: [['Sash', 'สายคาด'], 'belt'] };
const SIN_GRADES = [['Penitent', 'ผู้สำนึก', 40, 3], ['Damned', 'ผู้ต้องสาป', 65, 4], ['Sovereign', 'ราชัน', 90, 5]];
for (const sin of SINS) for (const [slot, sm] of ARMOR_SLOTS) SIN_GRADES.forEach(([gen, gth, lvl, rar], k) => {
  const [sen, sth, stat] = SIN_FAM[sin]; const id = `sin_${sin}_${slot[0] === 'h' ? 'helmet' : slot}_${k + 1}`; const [nn, ik] = SIN_NOUN[slot];
  const rm = RARITIES[rar].statMult;
  item({ id, name: L(`${gen} ${sen} ${nn[0]}`, `${nn[1]}${sth} ${gth}`), desc: L(`Gear steeped in the sin of ${sin}. ${SIN_FAM[sin][3]} and unholy.`, `เครื่องแต่งกายอาบด้วยบาปแห่ง${sth} ${SIN_FAM[sin][4]}และไม่บริสุทธิ์`), type: slot, slot, rarity: rar, lvl, base: { def: S('def', lvl, 0.7 * sm * rm), mdef: S('mdef', lvl, 0.6 * sm * rm), [stat]: S(stat, lvl, 0.9 * sm * rm) }, price: price(lvl, rar, 3 * sm + 1), weight: sz(6 * sm), icon: ic(ik, id, { pride: 48, greed: 40, lust: 330, envy: 140, gluttony: 25, wrath: 0, sloth: 215 }[sin]), tags: ['equipment', slot, `sin:${sin}`, 'sinwear'] });
});

// rings & amulets: 8 themes x 10 tiers
const RING_K = [['Might', 'พลัง', 'atk'], ['Wisdom', 'ปัญญา', 'matk'], ['Vitality', 'ชีวิต', 'hp'], ['Swiftness', 'ว่องไว', 'aspd'], ['Fortune', 'โชคลาภ', 'crit'], ['Warding', 'พิทักษ์', 'def'], ['Vampirism', 'โลหิต', 'lifesteal'], ['Ruin', 'ความพินาศ', 'critDmg']];
const AMU_K = [['Resolve', 'ความมั่นคง', 'def'], ['Insight', 'ญาณหยั่งรู้', 'int'], ['Life', 'ชีวา', 'hp'], ['Haste', 'ความรีบเร่ง', 'mspd'], ['Precision', 'ความแม่นยำ', 'crit'], ['Aegis', 'โล่เอจิส', 'res'], ['Grace', 'พระคุณ', 'cdr'], ['Spirit', 'จิตวิญญาณ', 'mp']];
for (const [kinds, type, nen, nth, ik] of [[RING_K, 'ring', 'Ring', 'แหวน', 'ring'], [AMU_K, 'amulet', 'Amulet', 'สร้อย', 'amulet']]) {
  kinds.forEach(([ken, kth, stat], ki) => TIERS.forEach(([ten, tth, lvl, rar], ti) => {
    const id = `${type === 'ring' ? 'ring' : 'amu'}_${ki}_${ti + 1}`; const rm = RARITIES[rar].statMult;
    const base = { [stat]: S(stat, lvl, 0.9 * rm) }; if (stat !== 'mp' && stat !== 'hp') base.mp = S('mp', lvl, 0.2 * rm); else base.def = S('def', lvl, 0.2 * rm);
    item({ id, name: L(`${ten} ${nen} of ${ken}`, `${nth}${kth}${tth}`), desc: L(`A trinket of ${ken.toLowerCase()}, ${TIERS[ti][5]}.`, `เครื่องประดับแห่ง${kth} ${TIERS[ti][6]}`), type, slot: type === 'ring' ? 'ring1' : 'amulet', rarity: rar, lvl, base, price: price(lvl, rar, 4), weight: 0.2, icon: ic(ik, id, TIER_HUE[ti] + ki * 20), tags: ['equipment', type, `tier${ti + 1}`] });
  }));
}

// sets
const SET_WC = { heavy: ARMOR_WC.heavy, light: ARMOR_WC.light, robe: ARMOR_WC.robe };
export const ITEM_SETS = SET_ROWS.map(([sid, en, th, lvl, rar, wt, wc, boss, el, st]) => {
  const pieces = [];
  const rm = RARITIES[rar].statMult;
  SET_SLOTS.forEach((slot, si) => {
    const id = setPieceId(sid, slot); pieces.push(id);
    if (slot === 'weapon') {
      const [stat, mult, aspd, wgt] = W_PROF[wt];
      item({ id, name: L(`${en} ${W_BASES[wt][2][0]}`, `${W_BASES[wt][2][1]}${th}`), desc: L(`Piece of the ${en} set. Aligned to ${el}.`, `ส่วนหนึ่งของชุด${th} ธาตุ${el}`), type: 'weapon', slot: 'weapon', weaponType: wt, rarity: rar, lvl, base: { [stat]: Math.round((6 + lvl * 2.4) * mult * 1.15 * rm), aspd, [st[0]]: S(st[0], lvl, 0.6) }, price: price(lvl, rar, 6), weight: wgt, icon: ic(wt, id, sd(sid) % 360), set: sid, tags: ['equipment', 'weapon', wt, 'set', `set:${sid}`] });
    } else {
      const k = ARMOR_SLOTS.findIndex(a => a[0] === slot); const [, sm, ik] = ARMOR_SLOTS[k]; const def = SET_WC[wc]; const [nen, nth] = def.names[k];
      item({ id, name: L(`${en} ${nen}`, `${nth}${th}`), desc: L(`Piece of the ${en} set. Aligned to ${el}.`, `ส่วนหนึ่งของชุด${th} ธาตุ${el}`), type: slot, slot, rarity: rar, lvl, base: { ...armorBase(def.st, lvl, sm, rm * 1.1), [st[1]]: S(st[1], lvl, 0.4 * sm) }, price: price(lvl, rar, 5 * sm + 1), weight: sz(def.w * 8 * sm), icon: ic(ik, id, sd(sid) % 360), set: sid, tags: ['equipment', slot, wc, 'set', `set:${sid}`] });
    }
  });
  const sp = { id: `${sid}_fx`, desc: L(`Full set empowers ${el} skills with a signature effect.`, `ครบชุดเสริมสกิลธาตุ${el}ด้วยเอฟเฟกต์เฉพาะตัว`) };
  return {
    id: sid, name: L(en, th), lvl, rarity: rar, source: boss ? { boss } : { dungeon: 'gilded_vault' }, pieces,
    bonus: { 2: { [st[0]]: S(st[0], lvl, 0.6) }, 4: { [st[1]]: S(st[1], lvl, 0.9), hp: S('hp', lvl, 0.5) }, 6: { [st[2]]: S(st[2], lvl, 1.4), crit: sz(2 + lvl * 0.05), cdr: sz(3 + lvl * 0.04) } }, special: { 6: sp },
  };
});

// uniques, boss foods, boss materials
const UNIQ_GRADE = id => (id === 'demiurge' ? 6 : 5);
for (const b of BOSSES) {
  const rar = UNIQ_GRADE(b.id); const rm = RARITIES[rar].statMult; const wt = b.unique.weapon.weaponType; const [stat, mult, aspd, wgt] = W_PROF[wt];
  item({ id: `uniq_${b.id}_w`, name: b.unique.weapon.name, desc: L(`Exclusive spoils of ${b.name.en}.`, `ของรางวัลเฉพาะจาก${b.name.th}`), type: 'weapon', slot: 'weapon', weaponType: wt, rarity: rar, lvl: b.lvl, base: { [stat]: Math.round((6 + b.lvl * 2.4) * mult * 1.4 * rm), aspd, [W_SUB[wt]]: S(W_SUB[wt], b.lvl, 1.1), crit: sz(3 + b.lvl * 0.05) }, price: price(b.lvl, rar, 12), weight: wgt, icon: ic(wt, `uniq_${b.id}_w`, sd(b.id) % 360), tags: ['equipment', 'weapon', wt, 'unique', `boss:${b.id}`] });
  const tk = b.unique.trinket.kind;
  item({ id: `uniq_${b.id}_t`, name: b.unique.trinket.name, desc: L(`Exclusive spoils of ${b.name.en}.`, `ของรางวัลเฉพาะจาก${b.name.th}`), type: tk, slot: tk === 'ring' ? 'ring1' : 'amulet', rarity: rar, lvl: b.lvl, base: { hp: S('hp', b.lvl, 1.2 * rm), matk: S('matk', b.lvl, 0.7 * rm), cdr: sz(4 + b.lvl * 0.05), res: sz(3 + b.lvl * 0.06) }, price: price(b.lvl, rar, 10), weight: 0.2, icon: ic(tk, `uniq_${b.id}_t`, sd(b.id) % 360), tags: ['equipment', tk, 'unique', `boss:${b.id}`] });
}

// ---- potions ----
const HP_TIERS = [['Minor', 'เล็กน้อย'], ['Lesser', 'ย่อย'], ['Standard', 'มาตรฐาน'], ['Greater', 'ใหญ่'], ['Superior', 'เหนือกว่า'], ['Grand', 'ยิ่งใหญ่'], ['Supreme', 'สูงสุด'], ['Divine', 'เทวา']];
HP_TIERS.forEach(([en, th], i) => {
  const lvl = [1, 10, 22, 36, 52, 68, 84, 96][i], amt = Math.round(40 * Math.pow(1.75, i));
  item({ id: `pot_hp_${i + 1}`, name: L(`${en} Healing Potion`, `ยาฟื้นพลัง${th}`), desc: L(`Restores ${amt} HP.`, `ฟื้นฟู HP ${amt}`), type: 'potion', rarity: Math.min(6, Math.floor(i * 0.8)), lvl, price: price(lvl, 0, 0.6), weight: 0.3, stack: 99, icon: ic('potion', `pot_hp_${i}`, 0), tags: ['potion', 'heal', 'consumable'], use: { heal: amt } });
  item({ id: `pot_mp_${i + 1}`, name: L(`${en} Mana Potion`, `ยามานา${th}`), desc: L(`Restores ${Math.round(amt * 0.6)} MP.`, `ฟื้นฟู MP ${Math.round(amt * 0.6)}`), type: 'potion', rarity: Math.min(6, Math.floor(i * 0.8)), lvl, price: price(lvl, 0, 0.7), weight: 0.3, stack: 99, icon: ic('potion', `pot_mp_${i}`, 215), tags: ['potion', 'mana', 'consumable'], use: { mana: Math.round(amt * 0.6) } });
});
for (let i = 1; i <= 5; i++) item({ id: `pot_elixir_${i}`, name: L(`Elixir of Life ${'I'.repeat(i)}`, `อิลิกเซอร์แห่งชีวิต ${i}`), desc: L('Restores both HP and MP.', 'ฟื้นฟูทั้ง HP และ MP'), type: 'potion', rarity: Math.min(6, i + 1), lvl: i * 18, price: price(i * 18, i + 1, 1.2), weight: 0.4, stack: 50, icon: ic('potion', `elx${i}`, 300), tags: ['potion', 'heal', 'mana', 'consumable'], use: { heal: 300 * i * i, mana: 180 * i * i } });
const BUFF_STATS = [['atk', 'Might', 'พลังโจมตี'], ['matk', 'Sorcery', 'พลังเวท'], ['def', 'Stoneskin', 'ผิวหิน'], ['mdef', 'Warding', 'ป้องกันเวท'], ['crit', 'Precision', 'ความแม่นยำ'], ['aspd', 'Frenzy', 'คลั่งความเร็ว'], ['mspd', 'Fleetfoot', 'ฝีเท้าเร็ว'], ['res', 'Resolve', 'ความต้านทาน'], ['lifesteal', 'Bloodthirst', 'กระหายเลือด'], ['cdr', 'Clarity', 'ความกระจ่าง']];
BUFF_STATS.forEach(([st, en, th], si) => [['Weak', 'อ่อน', 5, 2, 60], ['Strong', 'แรง', 15, 4, 120], ['Potent', 'เข้มข้น', 25, 6, 180]].forEach(([gen, gth, pct, rar, dur], gi) => {
  const lvl = [10, 40, 75][gi]; item({ id: `pot_buff_${st}_${gi + 1}`, name: L(`${gen} Potion of ${en}`, `ยา${th}${gth}`), desc: L(`+${pct + gi * 5}% ${st} for ${dur}s.`, `+${pct + gi * 5}% ${st} นาน ${dur} วินาที`), type: 'potion', rarity: gi + 1, lvl, price: price(lvl, gi + 1, 0.8), weight: 0.3, stack: 30, icon: ic('potion', `pb${st}${gi}`, si * 36), tags: ['potion', 'buff', 'consumable'], use: { buff: { stat: st, pct: pct + gi * 5, dur } } });
}));
const CURE_NAMES = { burn: ['Salve of Cooling', 'ครีมดับร้อน'], freeze: ['Thawing Draught', 'ยาละลายน้ำแข็ง'], poison: ['Antidote', 'ยาถอนพิษ'], stun: ['Smelling Salts', 'เกลือดมสติ'], slow: ['Quickstep Tonic', 'ยาคล่องแคล่ว'], bleed: ['Clotting Powder', 'ผงห้ามเลือด'], silence: ['Throat Elixir', 'ยาบำรุงลำคอ'], fear: ['Courage Draught', 'ยาเพิ่มความกล้า'], blind: ['Eyebright Drops', 'ยาหยอดตา'], root: ['Loosening Oil', 'น้ำมันคลายพันธนาการ'] };
STATUSES.forEach((s, i) => item({ id: `pot_cure_${s}`, name: L(...CURE_NAMES[s]), desc: L(`Cures ${s} and grants brief immunity.`, `รักษา ${s} และให้ภูมิคุ้มกันชั่วคราว`), type: 'potion', rarity: 1, lvl: 5 + i * 8, price: price(5 + i * 8, 1, 0.8), weight: 0.2, stack: 50, icon: ic('potion', `cure${s}`, 120 + i * 20), tags: ['potion', 'cure', 'consumable'], use: { heal: 20, cure: s, buff: { stat: 'res', pct: 20, dur: 10 } } }));

// ---- generic materials ----
TIER_NAMES_ORE.forEach(([en, th], i) => item({ id: `mat_ore_${i + 1}`, name: L(en, th), desc: L(`Smithing material (tier ${i + 1}).`, `วัตถุดิบการตีเหล็ก (ระดับ ${i + 1})`), type: 'material', rarity: TIERS[i][3], lvl: TIERS[i][2], price: price(TIERS[i][2], TIERS[i][3], 0.5), weight: 1, stack: 999, icon: ic('ore', `ore${i}`, TIER_HUE[i]), tags: ['material', 'ore', `tier${i + 1}`] }));
TIER_LEATHER.forEach(([en, th], i) => item({ id: `mat_leather_${i + 1}`, name: L(en, th), desc: L(`Tailoring material (tier ${i + 1}).`, `วัตถุดิบการตัดเย็บ (ระดับ ${i + 1})`), type: 'material', rarity: TIERS[i][3], lvl: TIERS[i][2], price: price(TIERS[i][2], TIERS[i][3], 0.5), weight: 0.6, stack: 999, icon: ic('hide', `lea${i}`, TIER_HUE[i]), tags: ['material', 'leather', `tier${i + 1}`] }));
TIER_CLOTH.forEach(([en, th], i) => item({ id: `mat_cloth_${i + 1}`, name: L(en, th), desc: L(`Weaving material (tier ${i + 1}).`, `วัตถุดิบการทอผ้า (ระดับ ${i + 1})`), type: 'material', rarity: TIERS[i][3], lvl: TIERS[i][2], price: price(TIERS[i][2], TIERS[i][3], 0.5), weight: 0.3, stack: 999, icon: ic('hide', `clo${i}`, TIER_HUE[i] + 40), tags: ['material', 'cloth', `tier${i + 1}`] }));
const HERBS = [['Bloodmoss', 'มอสเลือด'], ['Silverleaf', 'ใบเงิน'], ['Dragon Pepper', 'พริกมังกร'], ['Nightshade', 'ไนต์เชด'], ['Sunpetal', 'กลีบสุริยัน'], ['Frostbloom', 'ดอกน้ำค้างแข็ง'], ['Mandrake Root', 'รากแมนเดรก'], ['Wyrmthistle', 'หนามวายเวิร์ม'], ['Angel Trumpet', 'ดอกแตรเทวา'], ['Ghostcap', 'เห็ดผี'], ['Honeydew', 'น้ำผึ้งน้ำค้าง'], ['Ashroot', 'รากเถ้า']];
HERBS.forEach(([en, th], i) => item({ id: `mat_herb_${i + 1}`, name: L(en, th), desc: L('Alchemy and cooking ingredient.', 'วัตถุดิบเล่นแร่แปรธาตุและปรุงอาหาร'), type: 'material', rarity: Math.min(4, Math.floor(i / 3)), lvl: 1 + i * 8, price: price(1 + i * 8, 0, 0.4), weight: 0.1, stack: 999, icon: ic('herb', `herb${i}`, 80 + i * 20), tags: ['material', 'herb'] }));
// family materials
for (const f of FAMILIES) MAT_PARTS[f.mc].forEach(([pen, pth, ik], i) => {
  const rar = [0, 1, 3][i]; const lvl = 1;
  item({ id: matId(f.id, i + 1), name: L(`${f.name.en} ${pen}`, `${pth}${f.name.th}`), desc: L(`Dropped by ${f.name.en} monsters.`, `ดรอปจากมอนสเตอร์ตระกูล${f.name.th}`), type: 'material', rarity: rar, lvl, price: 0, weight: 0.4, stack: 999, icon: ic(ik, `${f.id}${i}`, sd(f.id) % 360), tags: ['material', `family:${f.id}`, f.mc] });
});
// fix material price/lvl from the monsters that drop them
{
  const minLvl = {}; for (const m of MONSTERS) minLvl[m.family] = Math.min(minLvl[m.family] ?? 999, m.lvl);
  for (const it of ITEMS) if (it.id.startsWith('mat_') && it.tags.some(t => t.startsWith('family:'))) { const fam = it.tags.find(t => t.startsWith('family:')).slice(7); it.lvl = minLvl[fam] ?? 1; it.price = price(it.lvl, it.rarity, 0.6); }
}
for (const b of BOSSES) item({ id: `mat_boss_${b.id}`, name: L(`Essence of ${b.name.en.split(/[ ,]/)[0] === 'Pharaoh' ? 'Pharaoh Amunhotep' : b.name.en}`, `แก่นสารของ${b.name.th}`), desc: L('A rare essence dropped only by this boss.', 'แก่นสารหายากที่บอสนี้เท่านั้นที่ดรอป'), type: 'material', rarity: 4, lvl: b.lvl, price: price(b.lvl, 4, 3), weight: 0.5, stack: 99, icon: ic('orb', `boss${b.id}`, sd(b.id) % 360), tags: ['material', 'boss-material', `boss:${b.id}`] });
const SIN_TH = { pride: 'ความหยิ่งทะนง', greed: 'ความโลภ', lust: 'ราคะ', envy: 'ความริษยา', gluttony: 'ความตะกละ', wrath: 'ความโกรธ', sloth: 'ความเกียจคร้าน' };
const SIN_PART = [['Dust', 'ผง'], ['Shard', 'เศษ'], ['Sigil', 'ตรา'], ['Core', 'แกน'], ['Crown Essence', 'แก่นมงกุฎ']];
SINS.forEach((s, si) => SIN_PART.forEach(([pen, pth], i) => item({ id: `mat_sin_${s}_${i + 1}`, name: L(`${s[0].toUpperCase() + s.slice(1)} ${pen}`, `${pth}${SIN_TH[s]}`), desc: L(`Sin material of ${s}. Used for sin upgrades and resonance.`, `วัตถุดิบบาปแห่ง${SIN_TH[s]} ใช้อัปเกรดบาปและเรโซแนนซ์`), type: 'material', rarity: i + 1, lvl: 10 + i * 20, price: price(10 + i * 20, i + 1, 1.5), weight: 0.2, stack: 999, icon: ic(i < 2 ? 'crystal' : 'orb', `sm${s}${i}`, [48, 40, 330, 140, 25, 0, 215][si]), tags: ['material', 'sin-material', `sin:${s}`] })));

// ---- runes ----
const RUNES = [['Ash', 'แอช', 'atk'], ['Bel', 'เบล', 'matk'], ['Cor', 'คอร์', 'def'], ['Dun', 'ดัน', 'mdef'], ['Eth', 'เอธ', 'hp'], ['Fal', 'ฟัล', 'mp'], ['Gor', 'กอร์', 'crit'], ['Hel', 'เฮล', 'critDmg'], ['Ith', 'อิธ', 'aspd'], ['Jor', 'จอร์', 'cspd'], ['Kar', 'คาร์', 'eva'], ['Lum', 'ลูม', 'block'], ['Mor', 'มอร์', 'res'], ['Nox', 'น็อกซ์', 'cdr'], ['Ori', 'โอริ', 'mspd'], ['Pyr', 'ไพร์', 'lifesteal'], ['Qua', 'ควา', 'str'], ['Rha', 'รา', 'dex'], ['Sol', 'โซล', 'int'], ['Tor', 'ทอร์', 'vit']];
RUNES.forEach(([en, th, st], ri) => [['Lesser', 'ย่อย', 1, 1], ['Rune', 'ปกติ', 2, 3], ['Greater', 'ใหญ่', 3, 5]].forEach(([g, gth, k, rar], gi) => {
  const lvl = [5, 35, 70][gi]; item({ id: `rune_${en.toLowerCase()}_${gi + 1}`, name: L(g === 'Rune' ? `${en} Rune` : `${g} ${en} Rune`, `รูน${th}${gi === 1 ? '' : gth}`), desc: L(`Socket into gear: +${st}.`, `ฝังในอุปกรณ์: +${st}`), type: 'rune', rarity: rar, lvl, base: { [st]: S(st, lvl, 0.5 * k) }, price: price(lvl, rar, 2.5), weight: 0.1, stack: 99, icon: ic('rune', `rn${en}${gi}`, ri * 18), tags: ['rune', `rune:${en.toLowerCase()}`, 'socketable'] });
}));
// ---- gems ----
const GEMS = [['Ruby', 'ทับทิม', 'atk', 0], ['Sapphire', 'ไพลิน', 'mp', 215], ['Emerald', 'มรกต', 'vit', 130], ['Topaz', 'บุษราคัม', 'aspd', 48], ['Amethyst', 'อเมทิสต์', 'matk', 285], ['Diamond', 'เพชร', 'def', 190], ['Onyx', 'โอนิกซ์', 'lifesteal', 260], ['Opal', 'โอปอล', 'res', 170]];
const GEM_GR = [['Chipped', 'บิ่น'], ['Flawed', 'มีตำหนิ'], ['Regular', 'ธรรมดา'], ['Flawless', 'ไร้ตำหนิ'], ['Perfect', 'สมบูรณ์แบบ'], ['Radiant', 'เรืองรอง']];
GEMS.forEach(([en, th, st, hue]) => GEM_GR.forEach(([gen, gth], gi) => {
  const lvl = 5 + gi * 18; item({ id: `gem_${en.toLowerCase()}_${gi + 1}`, name: L(`${gen} ${en}`, `${th}${gth}`), desc: L(`Socket into gear: +${st}.`, `ฝังในอุปกรณ์: +${st}`), type: 'gem', rarity: Math.min(6, gi + (gi > 3 ? 0 : 0)), lvl, base: { [st]: S(st, lvl, 0.7 + gi * 0.3) }, price: price(lvl, gi, 2), weight: 0.1, stack: 99, icon: ic('gem', `gem${en}${gi}`, hue), tags: ['gem', `gem:${en.toLowerCase()}`, 'socketable'] });
}));

// ---- cards ----
const CARD_STATS = ['atk', 'matk', 'def', 'mdef', 'hp', 'mp', 'crit', 'aspd', 'eva', 'res'];
for (const m of [...MONSTERS, ...BOSSES]) {
  const rar = m.boss ? 5 : { normal: 2, elite: 3, champion: 3, miniboss: 4 }[m.rank]; const st = CARD_STATS[sd(m.id) % CARD_STATS.length];
  item({ id: `card_${m.id}`, name: L(`${m.name.en} Card`, `การ์ด${m.name.th}`), desc: L(`Collectible card. Grants ${st} when slotted.`, `การ์ดสะสม ให้ ${st} เมื่อติดตั้ง`), type: 'card', rarity: rar, lvl: m.lvl, base: { [st]: S(st, m.lvl, 0.5 + rar * 0.15) }, price: price(m.lvl, rar, 4), weight: 0.01, stack: 99, icon: ic('card', `card${m.id}`, sd(m.id) % 360), tags: ['card', 'collection', `monster:${m.id}`] });
}

// ---- scrolls ----
const SCROLLS = [
  ['town_portal', 'Town Portal Scroll', 'ม้วนเวทเรียกกลับเมือง', 'return to town'], ['identify', 'Scroll of Identification', 'ม้วนเวทตรวจสอบ', 'identify an item'], ['waypoint_recall', 'Waypoint Recall', 'ม้วนเวทกลับจุดวาร์ป', 'recall to last waypoint'],
  ['protect_1', 'Minor Protection Scroll', 'ม้วนคุ้มกันเล็ก', 'protect enhancement up to +9'], ['protect_2', 'Protection Scroll', 'ม้วนคุ้มกัน', 'protect enhancement up to +12'], ['protect_3', 'Grand Protection Scroll', 'ม้วนคุ้มกันใหญ่', 'protect enhancement up to +15'],
  ['safe_death_1', 'Scroll of Safe Passage', 'ม้วนเวทผ่านภัย', 'no EXP loss on next death'], ['exp_boost_1', 'Scroll of Insight', 'ม้วนเวทปัญญา', '+25% EXP for 30 min'], ['exp_boost_2', 'Greater Scroll of Insight', 'ม้วนเวทปัญญาใหญ่', '+50% EXP for 30 min'], ['exp_boost_3', 'Scroll of Enlightenment', 'ม้วนเวทรู้แจ้ง', '+100% EXP for 30 min'],
  ['drop_boost_1', "Scroll of Fortune's Eye", 'ม้วนเวทตาโชค', '+25% drop rate for 30 min'], ['drop_boost_2', 'Greater Scroll of Fortune', 'ม้วนเวทโชคใหญ่', '+50% drop rate for 30 min'], ['drop_boost_3', 'Scroll of Treasure Lord', 'ม้วนเวทเจ้าสมบัติ', '+100% drop rate for 30 min'],
  ['curse_remove', 'Scroll of Absolution', 'ม้วนเวทปลดบาป', 'remove a curse'], ['reforge_1', 'Reforging Scroll', 'ม้วนเวทหลอมใหม่', 'reroll item affixes'], ['reforge_2', 'Greater Reforging Scroll', 'ม้วนเวทหลอมใหม่ใหญ่', 'reroll with higher tiers'], ['reforge_3', 'Divine Reforging Scroll', 'ม้วนเวทหลอมใหม่เทวา', 'reroll one affix, keep others'],
  ['socket_add', 'Scroll of Socketing', 'ม้วนเวทเจาะช่อง', 'add a socket'], ['skill_reset', 'Scroll of Rebirth (Skills)', 'ม้วนเวทเกิดใหม่ (สกิล)', 'reset skill points'], ['stat_reset', 'Scroll of Rebirth (Stats)', 'ม้วนเวทเกิดใหม่ (ค่าสถานะ)', 'reset stat points'],
  ['sin_resonance', 'Scroll of Sin Resonance', 'ม้วนเวทเรโซแนนซ์บาป', 'boost sin resonance'], ['monster_lure', 'Scroll of Lure', 'ม้วนเวทล่อสัตว์', 'attract monsters to you'], ['boss_summon', 'Scroll of Challenge', 'ม้วนเวทท้าทาย', 'summon boss rematch'], ['map_reveal', 'Scroll of Cartography', 'ม้วนเวทแผนที่', 'reveal the current map'],
];
SCROLLS.forEach(([k, en, th, ef], i) => item({ id: `scr_${k}`, name: L(en, th), desc: L(`Scroll: ${ef}.`, `ม้วนเวท: ${ef}`), type: 'scroll', rarity: Math.min(4, 1 + (i % 4)), lvl: 1 + i * 3, price: price(1 + i * 3, 1, 1.2), weight: 0.05, stack: 99, icon: ic('scroll', `scr${k}`, (i * 31) % 360), tags: ['scroll', 'consumable'] }));
['atk', 'matk', 'def', 'crit', 'aspd', 'hp'].forEach((st, i) => item({ id: `scr_enchant_${st}`, name: L(`Enchant Scroll: ${st}`, `ม้วนเวทเอนชานท์: ${st}`), desc: L(`Adds a ${st} affix when applied.`, `เพิ่มออฟฟิกซ์ ${st}`), type: 'scroll', rarity: 3, lvl: 20 + i * 10, price: price(20 + i * 10, 3, 1.5), weight: 0.05, stack: 50, icon: ic('scroll', `enc${st}`, i * 55), tags: ['scroll', 'enchant'] }));

// ---- keys ----
const KEYS = [['root_warren', 'Warren Key', 'กุญแจโพรงราก'], ['kraken_depths', 'Barnacled Key', 'กุญแจเพรียงเกาะ'], ['matriarch_nest', 'Crystal Key', 'กุญแจผลึก'], ['pharaoh_tomb', 'Scarab Key', 'กุญแจสการับ'], ['hydra_lair', 'Fang Key', 'กุญแจเขี้ยว'], ['frost_citadel', 'Rime Key', 'กุญแจน้ำค้างแข็ง'], ['mad_archive', 'Mad Sigil Key', 'กุญแจตรามหาบ้า'], ['bone_throne', 'Ossuary Key', 'กุญแจสุสาน'], ['ignarok_core', 'Magma Key', 'กุญแจแมกมา'], ['baalzeth_keep', 'Brimstone Key', 'กุญแจกำมะถัน'], ['hidden_grotto', 'Mossy Key', 'กุญแจมอสส์'], ['sleepers_vault', 'Dream Key', 'กุญแจความฝัน'], ['gilded_vault', 'Gilded Key', 'กุญแจทองอร่าม'], ['mirror_sanctum', 'Mirror Key', 'กุญแจกระจก'], ['gluttons_table', 'Feast Key', 'กุญแจงานเลี้ยง'], ['throne_of_ruin', 'Throne Key', 'กุญแจบัลลังก์']];
KEYS.forEach(([m, en, th], i) => item({ id: `key_${m}`, name: L(en, th), desc: L('Opens the sealed door of a dungeon or secret area.', 'เปิดประตูผนึกของดันเจี้ยนหรือพื้นที่ลับ'), type: 'key', rarity: 2 + (i > 9 ? 2 : 0), lvl: 10 + i * 5, price: price(10 + i * 5, 2, 2), weight: 0.1, stack: 20, icon: ic('key', `key${m}`, i * 22), tags: ['key', `map:${m}`] }));
[['skeleton', 'Skeleton Key', 'กุญแจผี'], ['chest_bronze', 'Bronze Chest Key', 'กุญแจหีบทองแดง'], ['chest_silver', 'Silver Chest Key', 'กุญแจหีบเงิน'], ['chest_gold', 'Gold Chest Key', 'กุญแจหีบทอง']].forEach(([k, en, th], i) => item({ id: `key_${k}`, name: L(en, th), desc: L('Opens locked chests.', 'เปิดหีบที่ล็อกอยู่'), type: 'key', rarity: i, lvl: 1 + i * 20, price: price(1 + i * 20, i, 1), weight: 0.1, stack: 50, icon: ic('key', `key${k}`, 40 + i * 30), tags: ['key', 'chest'] }));
SINS.forEach((s, i) => item({ id: `key_sin_${s}`, name: L(`Key of ${s[0].toUpperCase() + s.slice(1)}`, `กุญแจแห่ง${SIN_TH[s]}`), desc: L('Opens a sin trial chamber.', 'เปิดห้องทดสอบบาป'), type: 'key', rarity: 4, lvl: 30 + i * 8, price: price(30 + i * 8, 4, 2), weight: 0.1, stack: 5, icon: ic('key', `ks${s}`, [48, 40, 330, 140, 25, 0, 215][i]), tags: ['key', 'sin-trial', `sin:${s}`] }));

// ---- food ----
const DISHES = [['Grilled Fish', 'ปลาย่าง', 'hp'], ['Roast Boar', 'หมูป่าย่าง', 'atk'], ['Mushroom Stew', 'สตูว์เห็ด', 'def'], ['Honey Bread', 'ขนมปังน้ำผึ้ง', 'mspd'], ['Spiced Jerky', 'เนื้อแห้งเครื่องเทศ', 'crit'], ['Berry Pie', 'พายเบอร์รี่', 'mp'], ['Herb Soup', 'ซุปสมุนไพร', 'res'], ['Fried Lizard', 'กิ้งก่าทอด', 'aspd'], ['Cheese Platter', 'จานชีส', 'mdef'], ['Dragon Pepper Curry', 'แกงพริกมังกร', 'matk'], ['Apple Tart', 'ทาร์ตแอปเปิล', 'cdr'], ['Bone Broth', 'ซุปกระดูก', 'lifesteal'], ['Glazed Ham', 'แฮมเคลือบ', 'hp'], ['Seafood Noodles', 'ก๋วยเตี๋ยวทะเล', 'cspd'], ['Spicy Papaya Salad', 'ส้มตำรสแซ่บ', 'eva'], ['Green Curry', 'แกงเขียวหวาน', 'matk'], ['Pad Kra Pao', 'ผัดกะเพรา', 'atk'], ['Mango Sticky Rice', 'ข้าวเหนียวมะม่วง', 'mp'], ['Tom Yum Soup', 'ต้มยำ', 'res'], ['Roasted Chestnuts', 'เกาลัดคั่ว', 'block']];
const GRADES = [['Plain', 'ธรรมดา', 1, 0, 30, 5], ['Hearty', 'เต็มคำ', 30, 2, 90, 10], ['Gourmet', 'ชั้นเลิศ', 65, 4, 220, 16]];
DISHES.forEach(([en, th, st], di) => GRADES.forEach(([gen, gth, lvl, rar, heal, pct], gi) => item({ id: `food_${di}_${gi + 1}`, name: L(`${gen} ${en}`, `${th}${gth}`), desc: L(`A meal that restores ${heal * (gi + 1)} HP and boosts ${st} by ${pct}% for 5 minutes.`, `อาหารฟื้นฟู HP ${heal * (gi + 1)} และเพิ่ม ${st} ${pct}% นาน 5 นาที`), type: 'food', rarity: rar, lvl, price: price(lvl, rar, 1), weight: 0.3, stack: 30, icon: ic('food', `food${di}${gi}`, di * 18), tags: ['food', 'consumable', 'meal'], use: { heal: heal * (gi + 1), buff: { stat: st, pct, dur: 300 } } })));
const FBUFF = ['atk', 'matk', 'def', 'crit', 'mspd', 'hp', 'res', 'cdr', 'lifesteal', 'aspd', 'mdef', 'mp', 'eva', 'cspd', 'block'];
BOSSES.forEach((b, i) => {
  item({ id: `food_boss_${b.id}`, name: b.unique.food, desc: L(`A dish prepared from the remains of ${b.name.en}.`, `อาหารที่ปรุงจากซากของ${b.name.th}`), type: 'food', rarity: 4, lvl: b.lvl, price: price(b.lvl, 4, 2), weight: 0.4, stack: 10, icon: ic('food', `fb${b.id}`, sd(b.id) % 360), tags: ['food', 'consumable', 'boss-food', `boss:${b.id}`], use: { heal: 200 + b.lvl * 40, buff: { stat: FBUFF[i % FBUFF.length], pct: 20, dur: 600 } } });
  item({ id: `food_feast_${b.id}`, name: L(`Secret Feast: ${b.unique.food.en}`, `งานเลี้ยงลับ: ${b.unique.food.th}`), desc: L('Made from a secret recipe. Grants two powerful buffs.', 'ปรุงจากสูตรลับ ให้บัฟทรงพลังสองอย่าง'), type: 'food', rarity: 5, lvl: b.lvl, price: price(b.lvl, 5, 3), weight: 0.5, stack: 5, icon: ic('food', `ff${b.id}`, sd(b.id) % 360 + 20), tags: ['food', 'consumable', 'secret-recipe'], use: { heal: 500 + b.lvl * 60, mana: 200 + b.lvl * 20, buff: { stat: FBUFF[(i + 5) % FBUFF.length], pct: 30, dur: 900 } } });
});

// ---- misc ----
const MISC = [
  ['sin_shard', 'Sin Shard', 'เศษบาป', 3, 'Fragment of crystallized sin. Used to empower sin skills.'], ['enh_stone_1', 'Enhancement Stone', 'หินตีบวก', 0, 'Used to enhance gear (+0 to +5).'], ['enh_stone_2', 'Refined Enhancement Stone', 'หินตีบวกขัดเงา', 1, 'Enhance gear (+6 to +9).'], ['enh_stone_3', 'Blessed Enhancement Stone', 'หินตีบวกอำนวยพร', 2, 'Enhance gear (+10 to +12).'],
  ['enh_stone_4', 'Sacred Enhancement Stone', 'หินตีบวกศักดิ์สิทธิ์', 4, 'Enhance gear (+13 to +14).'], ['enh_stone_5', 'Divine Enhancement Stone', 'หินตีบวกเทวา', 6, 'Enhance gear (+15).'], ['protect_charm', 'Protection Charm', 'เครื่องรางคุ้มกัน', 3, 'Prevents breakage on a failed enhance.'], ['reroll_orb', 'Orb of Change', 'ลูกแก้วแปรเปลี่ยน', 3, 'Rerolls one affix.'],
  ['chaos_orb', 'Chaos Orb', 'ลูกแก้วโกลาหล', 4, 'Rerolls all affixes.'], ['cleansing_orb', 'Orb of Cleansing', 'ลูกแก้วชำระล้าง', 2, 'Removes corruption.'], ['skill_book', 'Skill Tome', 'ตำราสกิล', 2, 'Grants a skill point.'], ['stat_potion', 'Elixir of Growth', 'อิลิกเซอร์เติบโต', 3, 'Grants a stat point.'],
  ['treasure_map_1', 'Frayed Treasure Map', 'แผนที่สมบัติขาดวิ่น', 1, 'Leads to a buried cache.'], ['treasure_map_2', 'Faded Treasure Map', 'แผนที่สมบัติซีด', 2, 'Leads to a hidden hoard.'], ['treasure_map_3', 'Gilded Treasure Map', 'แผนที่สมบัติทอง', 3, 'Leads to a legendary vault.'],
  ['coin_pouch_1', 'Small Coin Pouch', 'ถุงเหรียญเล็ก', 0, 'Contains a handful of gold.'], ['coin_pouch_2', 'Coin Pouch', 'ถุงเหรียญ', 1, 'Contains a fair amount of gold.'], ['coin_pouch_3', 'Heavy Coin Pouch', 'ถุงเหรียญหนัก', 2, 'Contains a lot of gold.'], ['coin_pouch_4', 'Royal Treasury Chest', 'หีบคลังหลวง', 4, 'Contains a fortune.'],
  ['guild_token', 'Guild Token', 'เหรียญกิลด์', 1, 'Currency for guild shop.'], ['merc_contract', 'Mercenary Contract', 'สัญญาทหารรับจ้าง', 2, 'Hire a mercenary for a day.'], ['bounty_token', 'Bounty Token', 'เหรียญค่าหัว', 2, 'Currency for bounty shop.'], ['boss_token', 'Boss Token', 'เหรียญบอส', 3, 'Currency for boss shop.'],
  ['arena_token', 'Arena Token', 'เหรียญสนามประลอง', 2, 'Currency for arena shop.'], ['lucky_clover', 'Four-leaf Clover', 'ใบโคลเวอร์สี่แฉก', 3, 'Slightly increases luck.'], ['repair_kit', 'Repair Kit', 'ชุดซ่อมแซม', 1, 'Restores gear durability.'], ['whetstone', 'Whetstone', 'หินลับมีด', 0, 'Temporary weapon sharpening.'],
  ['incense', 'Pilgrim Incense', 'ธูปผู้แสวงบุญ', 1, 'Calms nearby monsters briefly.'], ['holy_water', 'Holy Water', 'น้ำมนต์', 2, 'Purifies cursed ground.'], ['broken_halo', 'Broken Halo', 'รัศมีที่แตกร้าว', 5, 'A relic of the Fallen Host.'], ['godtear', 'Tear of the Fallen God', 'น้ำตาของพระเจ้าผู้ล่มสลาย', 6, 'A priceless relic.'],
  ['sin_ledger', 'Ledger of Sins', 'สมุดบัญชีบาป', 4, 'Records your transgressions.'], ['waystone', 'Waystone', 'หินนำทาง', 2, 'Marks a waypoint.'], ['lockpick', 'Lockpick', 'ที่งัดกุญแจ', 0, 'Opens simple locks.'], ['gold_idol', 'Golden Idol', 'รูปเคารพทองคำ', 4, 'Sells for a high price.'],
  ['ancient_coin', 'Ancient Coin', 'เหรียญโบราณ', 2, 'A collectible coin.'], ['dragon_egg', 'Mystery Egg', 'ไข่ปริศนา', 5, 'A strange warm egg.'], ['mercy_feather', 'Feather of Mercy', 'ขนนกแห่งเมตตา', 5, 'Revives you once without penalty.'], ['rift_shard', 'Rift Shard', 'เศษรอยแยก', 4, 'Opens a challenge rift.'],
];
MISC.forEach(([k, en, th, rar, d], i) => item({ id: `misc_${k}`, name: L(en, th), desc: L(d, th + ' — ' + d), type: 'misc', rarity: rar, lvl: 1 + i * 2, price: price(1 + i * 2, rar, 1.2), weight: 0.1, stack: 99, icon: ic(k.startsWith('coin') || k.endsWith('token') || k === 'ancient_coin' ? 'coin' : k.includes('orb') ? 'orb' : k.includes('stone') ? 'crystal' : 'scroll', `misc${k}`, i * 24), tags: ['misc', ...(k.includes('enh_stone') ? ['enhance'] : []), ...(k.endsWith('token') ? ['currency'] : [])] }));
// fix thai desc for misc: keep clean Thai-only name + generic
for (const it of ITEMS) if (it.id.startsWith('misc_')) it.desc.th = `ไอเทมพิเศษ: ${it.name.th}`;

// ---- recipes ----
const byId0 = Object.fromEntries(ITEMS.map(i => [i.id, i]));
const ex = id => { if (!byId0[id]) throw new Error('recipe ingredient missing ' + id); return id; };
function recipe(out, mats, station, goldMul = 3) {
  const o = byId0[out]; if (!o) throw new Error('recipe output missing ' + out);
  item({ id: `recipe_${out}`, name: L(`Recipe: ${o.name.en}`, `สูตร: ${o.name.th}`), desc: L(`Teaches how to craft ${o.name.en}.`, `สอนวิธีสร้าง ${o.name.th}`), type: 'recipe', rarity: Math.max(1, o.rarity), lvl: o.lvl, price: price(o.lvl, o.rarity, 2), weight: 0.05, stack: 1, icon: ic('scroll', `rec${out}`, sd(out) % 360), tags: ['recipe', station], recipe: { out, qty: 1, mats: mats.map(([id, n]) => ({ id: ex(id), qty: n })), gold: Math.round(o.price * 0.4 * goldMul / 3), station, lvl: o.lvl } });
}
for (const wt of WEAPON_TYPE_IDS) for (let t = 2; t <= 10; t++) recipe(`w_${slug(wt)}_0_${t}`, [[`mat_ore_${t}`, 3 + t], [`mat_leather_${t}`, 2], [`mat_herb_${Math.min(12, t + 1)}`, 1]], 'forge');
for (const wc of ['heavy', 'light', 'robe']) for (let t = 2; t <= 10; t++) recipe(`a_${wc}_armor_${t}`, [[wc === 'heavy' ? `mat_ore_${t}` : wc === 'light' ? `mat_leather_${t}` : `mat_cloth_${t}`, 5 + t], [`mat_cloth_${t}`, 2]], wc === 'heavy' ? 'forge' : 'tailor');
for (let t = 2; t <= 8; t++) { recipe(`pot_hp_${t}`, [[`mat_herb_${Math.min(12, t + 2)}`, 2], [`mat_herb_1`, 1]], 'alchemy'); recipe(`pot_mp_${t}`, [[`mat_herb_${Math.min(12, t + 1)}`, 2], [`mat_herb_2`, 1]], 'alchemy'); }
for (let t = 2; t <= 5; t++) recipe(`pot_elixir_${t}`, [[`pot_hp_${t + 2}`, 1], [`pot_mp_${t + 2}`, 1], [`mat_herb_${t + 6}`, 2]], 'alchemy');
BUFF_STATS.forEach(([st], i) => recipe(`pot_buff_${st}_2`, [[`mat_herb_${(i % 12) + 1}`, 3], [`mat_herb_${((i + 4) % 12) + 1}`, 2]], 'alchemy'));
const FAM_FOOD = ['boar_1', 'wolf_1', 'fish_1', 'slime_1', 'hornet_1', 'goblin_1', 'crab_1', 'toad_1', 'jackal_1', 'lizard_1', 'rat_1', 'harpy_1', 'serpent_1', 'yeti_1', 'scorpion_1', 'plant_1', 'fungus_1', 'beetle_1', 'bat_1', 'kobold_1'];
DISHES.forEach((d, di) => [2, 3].forEach(g => recipe(`food_${di}_${g}`, [[`mat_${FAM_FOOD[di]}`, 2 + g], [`mat_herb_${(di % 12) + 1}`, g]], 'kitchen')));
for (const b of BOSSES) item({ id: `recipe_secret_${b.id}`, name: L(`Secret Recipe: ${b.unique.food.en}`, `สูตรลับ: ${b.unique.food.th}`), desc: L('A hidden recipe known only to the few who slay this boss.', 'สูตรลับที่รู้กันเฉพาะผู้ที่สังหารบอสนี้'), type: 'recipe', rarity: 5, lvl: b.lvl, price: price(b.lvl, 5, 4), weight: 0.05, stack: 1, icon: ic('scroll', `rs${b.id}`, 40), tags: ['recipe', 'kitchen', 'secret-recipe'], recipe: { out: `food_feast_${b.id}`, qty: 1, mats: [{ id: ex(`food_boss_${b.id}`), qty: 2 }, { id: ex(`mat_boss_${b.id}`), qty: 1 }, { id: ex('mat_herb_9'), qty: 3 }], gold: b.lvl * 40, station: 'kitchen', lvl: b.lvl } });

// ---- WP4 usable-item hooks: treasure maps start a dig hunt, repair kits restore durability, recipe scrolls teach their recipe ----
for (const it of ITEMS) {
  if (it.id.startsWith('misc_treasure_map_')) it.use = { treasure: +it.id.slice(-1) };
  else if (it.id === 'misc_repair_kit') it.use = { repair: 0.5 };
  else if (it.type === 'recipe' && it.recipe) it.use = { learn: it.recipe.out };
}
export const ITEM_BY_ID = mkIndex(ITEMS);

// ---- affixes ----
const AFF_UNIT = { atk: 3, matk: 3, def: 3, mdef: 3, hp: 20, mp: 12, crit: 1, critDmg: 3, aspd: 1.5, cspd: 1.5, eva: 1, block: 1, res: 1.5, cdr: 1, mspd: 1.5, lifesteal: 0.6, str: 2, dex: 2, int: 2, vit: 2 };
const PRE = {
  atk: ['Dull|Sharp|Keen|Vicious|Merciless', 'ทื่อ|คม|เฉียบ|ดุดัน|ไร้ปรานี'], matk: ['Faint|Charged|Arcane|Potent|Cataclysmic', 'จาง|เต็มประจุ|อาคม|ทรงพลัง|มหาวิบัติ'], def: ['Sturdy|Reinforced|Fortified|Bulwark|Impregnable', 'ทนทาน|เสริมแกร่ง|เป็นป้อม|กำแพงเหล็ก|ไม่อาจทะลวง'],
  mdef: ['Warded|Shielded|Runed|Sanctified|Aegis', 'มีเวทคุ้ม|มีโล่เวท|จารึกรูน|ศักดิ์สิทธิ์|เอจิส'], crit: ['Lucky|Precise|Deadly|Lethal|Assassin', 'โชคดี|แม่นยำ|อันตราย|ถึงตาย|นักฆ่า'], critDmg: ['Brutal|Savage|Ruthless|Gruesome|Annihilating', 'โหด|ป่าเถื่อน|เหี้ยมโหด|น่าสยอง|ทำลายล้าง'],
  aspd: ['Quick|Nimble|Swift|Blurring|Windlike', 'ไว|คล่องแคล่ว|เร็วรวด|พร่ามัว|ดั่งสายลม'], cspd: ['Fluent|Attuned|Focused|Harmonic|Transcendent', 'ลื่นไหล|เข้าจังหวะ|จดจ่อ|ประสานเสียง|เหนือขอบเขต'], eva: ['Slippery|Evasive|Elusive|Phantom|Ghostly', 'ลื่น|หลบเก่ง|หลีกเร้น|ภูต|วิญญาณ'],
  block: ['Braced|Stalwart|Unyielding|Steadfast|Immovable', 'ตั้งรับ|มั่นคง|ไม่ยอมแพ้|แน่วแน่|ไม่ขยับ'], str: ['Strong|Mighty|Titanic|Gigantic|Colossal', 'แข็งแรง|ทรงพลัง|ดั่งไททัน|ดั่งยักษ์|มหึมา'], dex: ['Spry|Deft|Adroit|Masterful|Flawless', 'ปราดเปรียว|ชำนาญ|เชี่ยวชาญ|ยอดฝีมือ|ไร้ที่ติ'],
  int: ['Clever|Learned|Brilliant|Sagely|Omniscient', 'ฉลาด|รอบรู้|เฉียบแหลม|ปราชญ์|รู้แจ้ง'], vit: ['Hardy|Robust|Vigorous|Stout|Indomitable', 'อึด|ทนทาน|มีพลัง|บึกบึน|ไม่ย่อท้อ'],
};
const SUF = {
  hp: ['the Boar|the Bear|the Troll|the Giant|the Leviathan', 'หมูป่า|หมี|โทรลล์|ยักษ์|เลวีอาธาน'], mp: ['the Acolyte|the Adept|the Sage|the Magus|the Archmage', 'ผู้ฝึกหัด|ผู้ชำนาญ|ปราชญ์|จอมเวท|จอมเวทสูงสุด'], res: ['Hardening|Tempering|Resilience|Immunity|Invulnerability', 'ความแกร่ง|การชุบ|ความยืดหยุ่น|ภูมิคุ้มกัน|อยู่ยงคงกระพัน'],
  cdr: ['Recall|Rhythm|Tempo|Eternity|Timelessness', 'การระลึก|จังหวะ|ทำนอง|นิรันดร์|ไร้กาลเวลา'], mspd: ['the Hare|the Stag|the Wolf|the Falcon|the Wind', 'กระต่าย|กวาง|หมาป่า|เหยี่ยว|สายลม'], lifesteal: ['Leeching|the Leech|the Vampire|the Bloodlord|the Crimson Moon', 'การดูดซับ|ปลิง|แวมไพร์|จอมเลือด|จันทร์แดงฉาน'],
  atk: ['Slaying|Carnage|Slaughter|Ruin|Oblivion', 'การสังหาร|การนองเลือด|การเชือดเฉือน|ความพินาศ|ความว่างเปล่า'], matk: ['Sparks|Flames|the Tempest|the Stars|the Void', 'ประกายไฟ|เปลวเพลิง|พายุ|ดวงดาว|ห้วงว่าง'], def: ['the Stone|the Wall|the Mountain|the Fortress|the World', 'หิน|กำแพง|ภูเขา|ป้อมปราการ|โลก'],
  crit: ['Precision|Sniping|Death|Execution|the Reaper', 'ความแม่นยำ|การซุ่มยิง|ความตาย|การประหาร|ยมทูต'], aspd: ['Frenzy|Fury|Haste|Bloodlust|the Berserker', 'ความคลั่ง|ความดุดัน|ความเร่งรี่|กระหายเลือด|นักรบคลั่ง'], eva: ['Evasion|Mist|Shadows|Phantoms|the Ghost', 'การหลบ|หมอก|เงา|ภูต|วิญญาณ'],
  block: ['Parrying|Guarding|Deflecting|the Aegis|the Bastion', 'การปัด|การป้องกัน|การสะท้อน|เอจิส|ปราการ'],
};
function mkAffix(prefix, stat, [en, th]) {
  const E = en.split('|'), T = th.split('|'); const u = AFF_UNIT[stat];
  return E.map((e, i) => ({ id: `${prefix ? 'pre' : 'suf'}_${stat}_${i + 1}`, name: prefix ? L(e, T[i]) : L(`of ${e}`, `แห่ง${T[i]}`), stat, min: sz(u * (i + 1) * 0.7), max: sz(u * (i + 1) * 1.3), tier: i + 1, minLvl: i * 20 + 1 }));
}
export const AFFIXES = { prefix: Object.entries(PRE).flatMap(([s, n]) => mkAffix(true, s, n)), suffix: Object.entries(SUF).flatMap(([s, n]) => mkAffix(false, s, n)) };
