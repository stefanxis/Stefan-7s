// Monster families (shared by monsters.js and items.js for material generation). Pure data.
// [id, en, th, materialClass, faction]
export const FAMILY_ROWS = [
  ['slime', 'Slime', 'สไลม์', 'ooze', 'verdant'], ['wolf', 'Wolf', 'หมาป่า', 'organic', 'beasts'], ['goblin', 'Goblin', 'ก็อบลิน', 'organic', 'outlaws'],
  ['plant', 'Thornbeast', 'พืชหนาม', 'plant', 'verdant'], ['hornet', 'Hornet', 'ต่อ', 'insect', 'vermin'], ['bandit', 'Bandit', 'โจร', 'organic', 'outlaws'],
  ['boar', 'Boar', 'หมูป่า', 'organic', 'beasts'], ['crab', 'Crab', 'ปู', 'insect', 'tide'], ['drowned', 'Drowned', 'ศพจมน้ำ', 'undead', 'undead'],
  ['harpy', 'Harpy', 'ฮาร์ปี้', 'organic', 'beasts'], ['wisp', 'Wisp', 'วิญญาณลอย', 'spirit', 'elementals'], ['fish', 'Razorfish', 'ปลาฟันมีด', 'organic', 'tide'],
  ['siren', 'Siren', 'ไซเรน', 'organic', 'tide'], ['serpent', 'Serpent', 'งูใหญ่', 'organic', 'drakes'], ['bat', 'Bat', 'ค้างคาว', 'organic', 'vermin'],
  ['spider', 'Spider', 'แมงมุม', 'insect', 'vermin'], ['golem', 'Golem', 'โกเลม', 'construct', 'constructs'], ['fungus', 'Fungus', 'เห็ด', 'plant', 'verdant'],
  ['beetle', 'Beetle', 'ด้วง', 'insect', 'vermin'], ['kobold', 'Kobold', 'โคโบลด์', 'organic', 'outlaws'], ['wyrm', 'Wyrmling', 'ลูกวายเวิร์น', 'organic', 'drakes'],
  ['scorpion', 'Scorpion', 'แมงป่อง', 'insect', 'vermin'], ['ghoul', 'Ghoul', 'กูล', 'undead', 'undead'], ['mummy', 'Mummy', 'มัมมี่', 'undead', 'undead'],
  ['cultist', 'Cultist', 'สาวกลัทธิ', 'organic', 'cultists'], ['elemental', 'Elemental', 'ธาตุวิญญาณ', 'spirit', 'elementals'], ['jackal', 'Jackal', 'หมาจิ้งจอก', 'organic', 'beasts'],
  ['toad', 'Toad', 'คางคก', 'organic', 'verdant'], ['rat', 'Plague Rat', 'หนูกาฬโรค', 'organic', 'vermin'], ['leech', 'Leech', 'ทาก', 'ooze', 'vermin'],
  ['hag', 'Hag', 'แม่มดเฒ่า', 'organic', 'cultists'], ['lizard', 'Lizardfolk', 'มนุษย์กิ้งก่า', 'organic', 'drakes'], ['hydra', 'Hydra', 'ไฮดรา', 'organic', 'drakes'],
  ['imp', 'Imp', 'อิมป์', 'demon', 'demons'], ['yeti', 'Yeti', 'เยติ', 'organic', 'beasts'], ['revenant', 'Revenant', 'ผู้คืนชีพ', 'undead', 'undead'],
  ['giant', 'Giant', 'ยักษ์', 'organic', 'outlaws'], ['sphinx', 'Sphinx', 'สฟิงซ์', 'construct', 'constructs'], ['skeleton', 'Skeleton', 'โครงกระดูก', 'undead', 'undead'],
  ['gargoyle', 'Gargoyle', 'การ์กอยล์', 'construct', 'constructs'], ['knight', 'Fallen Knight', 'อัศวินตกอับ', 'undead', 'undead'], ['hound', 'Hellhound', 'สุนัขนรก', 'demon', 'demons'],
  ['demon', 'Demon', 'ปีศาจ', 'demon', 'demons'], ['wraith', 'Wraith', 'วิญญาณพยาบาท', 'spirit', 'undead'], ['salamander', 'Salamander', 'ซาลาแมนเดอร์', 'organic', 'drakes'],
  ['angel', 'Fallen Angel', 'เทวทูตตกสวรรค์', 'holy', 'fallen_host'], ['sentinel', 'Sentinel', 'ผู้พิทักษ์', 'construct', 'fallen_host'], ['lich', 'Lich', 'ลิช', 'undead', 'cultists'],
];
export const MAT_PARTS = {
  organic: [['Hide', 'หนัง', 'hide'], ['Fang', 'เขี้ยว', 'bone'], ['Heart', 'หัวใจ', 'crystal']],
  insect: [['Chitin', 'เปลือกแข็ง', 'hide'], ['Venom Gland', 'ต่อมพิษ', 'herb'], ['Carapace Core', 'แก่นเปลือก', 'crystal']],
  undead: [['Bone Shard', 'เศษกระดูก', 'bone'], ['Grave Dust', 'ผงสุสาน', 'herb'], ['Soul Essence', 'แก่นวิญญาณ', 'crystal']],
  construct: [['Fragment', 'เศษชิ้นส่วน', 'ore'], ['Rune Plate', 'แผ่นรูน', 'ore'], ['Animus Core', 'แกนชีวา', 'crystal']],
  plant: [['Fiber', 'เส้นใย', 'herb'], ['Sap', 'ยางไม้', 'herb'], ['Seed Core', 'เมล็ดแก่น', 'crystal']],
  ooze: [['Gel', 'เจล', 'herb'], ['Residue', 'กากเมือก', 'herb'], ['Prism Core', 'แกนปริซึม', 'crystal']],
  spirit: [['Wisp Dust', 'ผงวิญญาณ', 'crystal'], ['Ether Shard', 'เศษอีเธอร์', 'crystal'], ['Essence', 'แก่นสาร', 'orb']],
  demon: [['Horn', 'เขา', 'bone'], ['Brimstone', 'กำมะถัน', 'ore'], ['Infernal Heart', 'หัวใจนรก', 'crystal']],
  holy: [['Feather', 'ขนนก', 'herb'], ['Halo Shard', 'เศษรัศมี', 'crystal'], ['Grace Essence', 'แก่นพระคุณ', 'orb']],
};
export const FAMILIES = FAMILY_ROWS.map(([id, en, th, mc, faction]) => ({ id, name: { en, th }, mc, faction }));
export const FAMILY_BY_ID = Object.fromEntries(FAMILIES.map(f => [f.id, f]));
export const matId = (family, i) => `mat_${family}_${i}`;
