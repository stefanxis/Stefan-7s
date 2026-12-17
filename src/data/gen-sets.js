// Set specs shared by items.js and monsters.js. [id, en, th, lvl, rarity, weaponType, weightClass, bossId|null, element, [stat2,stat4,stat6]]
export const SET_ROWS = [
  ['wardens_bough', "Warden's Bough", 'กิ่งไม้ผู้พิทักษ์', 15, 2, 'staff', 'light', 'verdant_warden', 'earth', ['vit', 'def', 'hp']],
  ['tidecaller', "Tidecaller's Regalia", 'ชุดผู้เรียกคลื่น', 24, 2, 'spear', 'light', 'kraken', 'ice', ['cspd', 'matk', 'mdef']],
  ['crystalweave', 'Crystalweaver', 'ผู้ถักผลึก', 27, 2, 'wand', 'robe', 'matriarch', 'arcane', ['int', 'mp', 'cdr']],
  ['sunscarred', 'Sunscarred Pharaoh', 'ฟาโรห์รอยแผลสุริยัน', 31, 3, 'scythe', 'heavy', 'pharaoh', 'fire', ['atk', 'crit', 'critDmg']],
  ['plaguebearer', 'Plaguebearer', 'ผู้แบกกาฬโรค', 40, 3, 'dagger', 'light', 'hydra', 'poison', ['dex', 'lifesteal', 'atk']],
  ['rimeheart', 'Rimeheart', 'หัวใจน้ำแข็ง', 52, 3, 'greatsword', 'heavy', 'frost_colossus', 'ice', ['def', 'res', 'hp']],
  ['madmage', "Archmage's Madness", 'ความบ้าคลั่งของจอมเวท', 63, 3, 'tome', 'robe', 'mad_archmage', 'arcane', ['matk', 'cspd', 'critDmg']],
  ['deathless', 'Deathless Regalia', 'เครื่องทรงอมตะ', 72, 4, 'sword', 'heavy', 'bone_king', 'dark', ['lifesteal', 'atk', 'hp']],
  ['ignarok_embers', "Ignarok's Embers", 'ถ่านแห่งอิกนารอก', 86, 4, 'hammer', 'heavy', 'ignarok', 'fire', ['atk', 'critDmg', 'str']],
  ['baalzeth_damnation', "Baalzeth's Damnation", 'คำสาปแห่งบาอัลเซธ', 97, 5, 'claws', 'light', 'baalzeth', 'dark', ['critDmg', 'lifesteal', 'atk']],
  ['seraph_grace', "Fallen Seraph's Grace", 'พระคุณเสราฟตกสวรรค์', 94, 5, 'mace', 'heavy', 'fallen_seraph', 'holy', ['res', 'mdef', 'cdr']],
  ['demiurge_remnant', 'Demiurge Remnant', 'เศษซากผู้สร้าง', 100, 6, 'sword', 'robe', 'demiurge', 'holy', ['atk', 'matk', 'crit']],
  ['slumbering_colossus', 'Slumbering Colossus', 'ยักษ์หลับใหล', 55, 3, 'shield-sword', 'heavy', 'sloth_colossus', 'earth', ['def', 'block', 'hp']],
  ['hubris_crown', 'Crown of Hubris', 'มงกุฎแห่งความหยิ่ง', 60, 4, 'greatsword', 'heavy', 'pride_echo', 'holy', ['atk', 'crit', 'str']],
  ['gluttons_feast', "Glutton's Feast", 'งานเลี้ยงผู้ตะกละ', 45, 3, 'mace', 'heavy', 'gluttony_maw', 'poison', ['hp', 'lifesteal', 'vit']],
  ['gilded_hoard', 'Gilded Hoard', 'สมบัติทองอร่าม', 35, 3, 'crossbow', 'light', null, 'physical', ['crit', 'atk', 'dex']],
];
export const SET_SLOTS = ['weapon', 'helmet', 'armor', 'gloves', 'boots', 'belt'];
export const setPieceId = (setId, slot) => `set_${setId}_${slot}`;
export const SET_BOSS = Object.fromEntries(SET_ROWS.filter(r => r[7]).map(r => [r[7], r[0]]));
