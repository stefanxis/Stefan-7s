// Quests, achievements, codex, bounty templates, NPCs.
import { BOSSES, MONSTER_BY_ID } from './monsters.js';
import { mkIndex } from './gen-util.js';

const L = (en, th) => ({ en, th });
export const NPCS = [
  ['blacksmith', 'Gorm the Anvil', 'กอร์ม ทั่งเหล็ก', 'blacksmith', 20, 14, 'forge', 'Steel remembers every hand that held it. Bring me ore and I will give it a purpose.', 'เหล็กจำมือทุกคู่ที่จับมัน เอาแร่มา แล้วข้าจะให้มันมีจุดหมาย'],
  ['potion', 'Mira Nightbloom', 'มีร่า ไนต์บลูม', 'potion', 26, 14, 'alchemy', 'Every sin has a cure, and every cure has a price.', 'ทุกบาปมียาแก้ และทุกยาแก้มีราคา'],
  ['secret_shop', 'The Veiled Merchant', 'พ่อค้าผู้คลุมหน้า', 'secret shop', 8, 6, 'secret', 'Hush. What I sell was never made by honest hands.', 'ชู่ว์ สิ่งที่ข้าขายไม่เคยทำด้วยมือซื่อสัตย์'],
  ['guild', 'Guildmaster Varek', 'กิลด์มาสเตอร์ วาเรก', 'guild master', 32, 20, 'guild', 'The fallen sky has no guards. We are what remains.', 'ฟ้าที่ล่มสลายไม่มียามเฝ้า พวกเราคือสิ่งที่เหลืออยู่'],
  ['mercenary', 'Captain Lysa Redhand', 'กัปตันไลซา มือแดง', 'mercenary hall', 38, 22, 'mercenary', 'Swords for hire, loyalty by the week.', 'ดาบให้เช่า ความภักดีรายสัปดาห์'],
  ['market', 'Clerk Odo', 'เสมียนโอโด', 'market', 24, 28, 'market', 'Prices rise and fall like the tide, friend. Watch the board.', 'ราคาขึ้นลงเหมือนคลื่น เพื่อนเอ๋ย จงดูกระดาน'],
  ['quest_board', 'Quest Board', 'กระดานภารกิจ', 'quest board', 30, 16, 'quests', 'Contracts of blood and bread, posted daily.', 'สัญญาแห่งเลือดและขนมปัง ติดทุกวัน'],
  ['stash', 'Stashkeeper Brum', 'ผู้ดูแลคลัง บรัม', 'stash', 14, 22, 'stash', 'Your things will be here. Mine too, if I forget which are which.', 'ของของท่านจะอยู่ที่นี่ ของข้าก็เหมือนกัน ถ้าข้าลืมว่าอะไรเป็นของใคร'],
  ['healer', 'Sister Elenne', 'ซิสเตอร์ เอเลน', 'healer', 18, 8, 'heal', 'God may be dead, but mercy keeps working.', 'พระเจ้าอาจสิ้นพระชนม์ แต่เมตตายังคงทำงาน'],
  ['tailor', 'Seamstress Yue', 'ช่างเย็บยูเอะ', 'tailor', 30, 26, 'tailor', 'Cloth and leather mend more than bodies.', 'ผ้าและหนังซ่อมแซมได้มากกว่าร่างกาย'],
  ['cook', 'Chef Somsak', 'เชฟสมศักดิ์', 'cook', 22, 26, 'kitchen', 'A hungry hero is a dead hero. Eat, then fight.', 'ฮีโร่ที่หิวคือฮีโร่ที่ตาย กินก่อนแล้วค่อยสู้'],
  ['sin_priest', 'Confessor Malachi', 'ผู้รับสารภาพ มาลาไค', 'sin confessor', 4, 12, 'sins', 'Choose the sin that fits your soul. It will not let go.', 'จงเลือกบาปที่เข้ากับวิญญาณ มันจะไม่ปล่อยท่าน'],
  ['scribe', 'Scribe Ilves', 'อาลักษณ์อิลเวส', 'codex scribe', 36, 8, 'codex', 'I record what the world forgets.', 'ข้าบันทึกสิ่งที่โลกลืม'],
  ['arena_master', 'Arena Master Kuro', 'เจ้าสังเวียน คุโระ', 'arena master', 10, 30, 'arena', 'Blood on sand, glory in the ledger.', 'เลือดบนทราย เกียรติยศในบัญชี'],
  ['waygate_keeper', 'Waygate Keeper Tov', 'ผู้เฝ้าประตูวาร์ป โทฟ', 'waygate keeper', 36, 30, 'waypoints', 'Only roads you have walked will open for you.', 'มีเพียงเส้นทางที่ท่านเคยเดินที่จะเปิดให้'],
].map(([id, en, th, role, x, y, service, dEn, dTh]) => ({ id, name: L(en, th), role: L(role, { blacksmith: 'ช่างตีเหล็ก', potion: 'พ่อค้ายา', 'secret shop': 'ร้านลับ', 'guild master': 'หัวหน้ากิลด์', 'mercenary hall': 'หอทหารรับจ้าง', market: 'ตลาด', 'quest board': 'กระดานภารกิจ', stash: 'คลังเก็บของ', healer: 'ผู้รักษา', tailor: 'ช่างเย็บ', cook: 'พ่อครัว', 'sin confessor': 'ผู้รับสารภาพบาป', 'codex scribe': 'อาลักษณ์โคเด็กซ์', 'arena master': 'เจ้าสังเวียน', 'waygate keeper': 'ผู้เฝ้าประตูวาร์ป' }[role]), x, y, service, map: 'town', dialog: { greet: L(dEn, dTh) }, sprite: { body: id === 'quest_board' ? 'prop' : 'humanoid', seed: id.length * 977 + x * 31 + y, hue: (x * 13 + y * 7) % 360 } }));
export const NPC_BY_ID = mkIndex(NPCS);

// id, category, en, th, giver, type, target, count, reqLvl, exp, gold, items, next, flavorEn, flavorTh
const QROWS = [
  ['main_arrival', 'main', 'Embers of a Fallen Sky', 'เถ้าถ่านแห่งฟ้าที่ล่มสลาย', 'guild', 'explore', 'emerald_edge', 1, 1, 100, 50, ['pot_hp_1'], 'main_wolves', 'The sky has been silent since God fell. Scout the Emerald Edge.', 'ฟ้าเงียบงันตั้งแต่พระเจ้าล่มสลาย จงสำรวจชายขอบมรกต'],
  ['main_wolves', 'main', 'Wolves at the Gate', 'หมาป่าที่ประตูเมือง', 'guild', 'kill', 'forest_wolf', 8, 2, 220, 80, ['w_sword_0_1', 'pot_hp_1'], 'main_oak', 'Packs prowl the forest road. Thin their numbers.', 'ฝูงหมาป่าเดินเตร่ริมทางป่า จงลดจำนวนมัน'],
  ['main_oak', 'main', 'The Warden Awakens', 'ผู้พิทักษ์ตื่นขึ้น', 'guild', 'boss', 'verdant_warden', 1, 14, 1800, 600, ['pot_hp_3', 'misc_skill_book'], 'main_tide', 'Something ancient stirs in the Root Warren.', 'บางสิ่งโบราณขยับตัวในโพรงรากไม้'],
  ['main_tide', 'main', 'What the Tide Dragged In', 'สิ่งที่คลื่นลากมา', 'guild', 'boss', 'kraken', 1, 20, 3200, 1100, ['pot_hp_4', 'misc_skill_book'], 'main_nest', 'The harbor is drowned. A kraken coils beneath.', 'ท่าเรือจมน้ำ และคราเคนขดตัวอยู่เบื้องล่าง'],
  ['main_nest', 'main', 'The Crystal Matriarch', 'มารดาผลึก', 'guild', 'boss', 'matriarch', 1, 25, 4800, 1600, ['pot_elixir_1', 'misc_skill_book'], 'main_sun', 'Silk and crystal choke the tunnels.', 'ใยและผลึกอุดตันอุโมงค์'],
  ['main_sun', 'main', 'The Sunless Pharaoh', 'ฟาโรห์ผู้ไร้สุริยัน', 'guild', 'boss', 'pharaoh', 1, 28, 6500, 2200, ['pot_elixir_2', 'misc_stat_potion'], 'main_hydra', 'Pharaoh Amunhotep rises again beneath the dunes.', 'ฟาโรห์อามุนตื่นอีกครั้งใต้เนินทราย'],
  ['main_hydra', 'main', 'Nine Maws', 'เก้าปาก', 'guild', 'boss', 'hydra', 1, 38, 11000, 3600, ['pot_elixir_2', 'misc_skill_book'], 'main_frost', 'The swamp bleeds poison into the rivers.', 'หนองน้ำปล่อยพิษลงแม่น้ำ'],
  ['main_frost', 'main', 'The Frozen Colossus', 'ยักษ์เยือกแข็ง', 'guild', 'boss', 'frost_colossus', 1, 50, 20000, 6000, ['pot_elixir_3', 'misc_stat_potion'], 'main_ruins', 'A giant of ice stands guard over the pass.', 'ยักษ์น้ำแข็งเฝ้าช่องเขา'],
  ['main_ruins', 'main', 'The Mad Archmage', 'จอมเวทผู้บ้าคลั่ง', 'guild', 'boss', 'mad_archmage', 1, 60, 30000, 9000, ['pot_elixir_3', 'misc_skill_book'], 'main_bone', 'Zerathul reads the books of a dead God.', 'เซราทูลอ่านตำราของพระเจ้าที่ตายแล้ว'],
  ['main_bone', 'main', 'King of Bones', 'ราชาแห่งกระดูก', 'guild', 'boss', 'bone_king', 1, 70, 42000, 13000, ['pot_elixir_4', 'misc_stat_potion'], 'main_fire', 'The crypts stand and salute a dead king.', 'สุสานลุกขึ้นคารวะราชาผู้ล่วงลับ'],
  ['main_fire', 'main', 'The Heart of Magma', 'หัวใจแห่งแมกมา', 'guild', 'boss', 'ignarok', 1, 84, 70000, 22000, ['pot_elixir_5', 'misc_skill_book'], 'main_hell', 'Ignarok burns beneath the world.', 'อิกนารอกลุกไหม้ใต้โลก'],
  ['main_hell', 'main', 'The Archdemon', 'อาร์คดีมอน', 'guild', 'boss', 'baalzeth', 1, 95, 110000, 36000, ['pot_elixir_5', 'misc_stat_potion'], 'main_god', 'Baalzeth holds the last gate to the sky.', 'บาอัลเซธถือประตูสุดท้ายสู่ฟ้า'],
  ['main_god', 'main', 'Slay the Creator', 'สังหารผู้สร้าง', 'guild', 'boss', 'demiurge', 1, 98, 200000, 80000, ['uniq_demiurge_w', 'misc_godtear'], null, 'He made us to serve. We will use the sins he hated to unmake him.', 'เขาสร้างเราเพื่อรับใช้ เราจะใช้บาปที่เขาเกลียดเพื่อล้มเขา'],
  ['side_slimes', 'side', 'Gel for the Alchemist', 'เจลสำหรับนักเล่นแร่', 'potion', 'collect', 'mat_slime_1', 10, 1, 120, 60, ['pot_hp_1', 'pot_mp_1'], null, 'Mira needs slime gel for her tonics.', 'มีร่าต้องการเจลสไลม์ทำยา'],
  ['side_goblin_camp', 'side', 'Goblin Camp Cleanup', 'กวาดล้างค่ายก็อบลิน', 'guild', 'kill', 'goblin_scout', 12, 3, 260, 120, ['a_light_helmet_1'], null, 'Goblin scouts have been raiding caravans.', 'ก็อบลินสอดแนมปล้นกองคาราวาน'],
  ['side_hornets', 'side', 'The Hornets Nest', 'รังต่อยักษ์', 'cook', 'kill', 'giant_hornet', 15, 5, 300, 140, ['food_2_1'], null, 'Chef Somsak wants honey, not stings.', 'เชฟสมศักดิ์อยากได้น้ำผึ้ง ไม่ใช่เหล็กใน'],
  ['side_crabs', 'side', 'Shell Collector', 'นักสะสมเปลือก', 'blacksmith', 'collect', 'mat_crab_1', 12, 8, 400, 200, ['mat_ore_2'], null, 'Chitin makes sturdy rivets.', 'เปลือกแข็งใช้ทำหมุดได้แข็งแรง'],
  ['side_bats', 'side', 'Silence the Chorus', 'ปิดเสียงประสาน', 'guild', 'kill', 'cave_bat', 20, 12, 700, 300, ['pot_mp_2'], null, 'The cave bats scream through the night.', 'ค้างคาวถ้ำกรีดร้องทั้งคืน'],
  ['side_scorpions', 'side', 'Sting of the Dunes', 'เหล็กในแห่งเนินทราย', 'potion', 'collect', 'mat_scorpion_2', 8, 14, 900, 400, ['pot_cure_poison'], null, 'Venom glands, fresh. For antidotes.', 'ต่อมพิษสด ๆ สำหรับทำยาถอนพิษ'],
  ['side_mummies', 'side', 'Wrappings and Dust', 'ผ้าพันและผงฝุ่น', 'healer', 'kill', 'mummy_guard', 15, 22, 2000, 700, ['pot_hp_3'], null, 'Sister Elenne asks you to lay the dead to rest.', 'ซิสเตอร์เอเลนขอให้ท่านส่งคนตายสู่ความสงบ'],
  ['side_hag', 'side', 'The Swamp Hag', 'แม่มดหนองน้ำ', 'guild', 'kill', 'swamp_hag', 10, 28, 3200, 1200, ['mat_herb_4'], null, 'She curses travellers who pass the fen.', 'นางสาปผู้เดินทางที่ผ่านหนอง'],
  ['side_yeti', 'side', 'Footprints in the Snow', 'รอยเท้าในหิมะ', 'tailor', 'collect', 'mat_yeti_1', 10, 32, 3600, 1300, ['mat_cloth_5'], null, 'Yeti hide makes the warmest cloaks.', 'หนังเยติทำเสื้อคลุมอุ่นที่สุด'],
  ['side_wraiths', 'side', 'Whispers Without Mouths', 'เสียงกระซิบไร้ปาก', 'scribe', 'kill', 'rime_wraith', 12, 36, 4500, 1600, ['mat_sin_envy_2'], null, 'Ilves hears them in the margins of every book.', 'อิลเวสได้ยินพวกมันในขอบของหนังสือทุกเล่ม'],
  ['side_golems', 'side', 'Stone Hearts', 'หัวใจศิลา', 'blacksmith', 'collect', 'mat_golem_3', 5, 42, 5200, 2000, ['mat_ore_6'], null, 'Animus cores for a masterwork forge.', 'แกนชีวาสำหรับเตาหลอมชั้นเลิศ'],
  ['side_ghouls', 'side', 'Hunger of the Grave', 'ความหิวแห่งหลุมศพ', 'healer', 'kill', 'crypt_ghoul', 20, 54, 9000, 3000, ['pot_elixir_3'], null, 'The ghouls grow bolder each night.', 'กูลกล้าหาญขึ้นทุกคืน'],
  ['side_imps', 'side', 'Fire and Brimstone', 'ไฟและกำมะถัน', 'cook', 'collect', 'mat_demon_2', 10, 68, 14000, 5000, ['food_boss_ignarok'], null, 'Brimstone for a very spicy curry.', 'กำมะถันสำหรับแกงเผ็ดจัด'],
  ['side_cherubs', 'side', 'Fallen Choir', 'คณะประสานเสียงที่ตกลง', 'sin_priest', 'kill', 'fallen_cherub', 15, 88, 28000, 9000, ['mat_sin_pride_3'], null, 'Malachi weeps for the angels who fell with God.', 'มาลาไคร้องไห้ให้ทูตสวรรค์ที่ตกพร้อมพระเจ้า'],
  ['hunt_treant', 'hunting', 'Hunt: Elder Treant', 'ล่า: ต้นไม้เฒ่า', 'quest_board', 'kill', 'elder_treant', 1, 12, 800, 400, ['card_elder_treant'], null, 'A champion of the wood; its heartwood is prized.', 'แชมเปี้ยนแห่งป่า แก่นไม้ของมันมีค่ามาก'],
  ['hunt_sphinx', 'hunting', 'Hunt: Sphinx Guardian', 'ล่า: สฟิงซ์ผู้พิทักษ์', 'quest_board', 'kill', 'sphinx_guardian', 1, 27, 2800, 1000, ['card_sphinx_guardian'], null, 'It asks a riddle. You answer with steel.', 'มันถามปริศนา ท่านตอบด้วยเหล็ก'],
  ['hunt_frostfang', 'hunting', 'Hunt: Frostfang Alpha', 'ล่า: จ่าฝูงเขี้ยวเยือกแข็ง', 'quest_board', 'kill', 'frostfang_alpha', 1, 46, 7000, 2500, ['card_frostfang_alpha'], null, 'The pack follows only one.', 'ฝูงตามเพียงตัวเดียว'],
  ['hunt_harvester', 'hunting', 'Hunt: Sin Harvester', 'ล่า: ผู้เก็บเกี่ยวบาป', 'quest_board', 'kill', 'sin_harvester', 1, 90, 40000, 12000, ['mat_sin_wrath_4'], null, 'It reaps what the sinners sow.', 'มันเก็บเกี่ยวสิ่งที่ผู้บาปหว่าน'],
  ['dungeon_warren', 'dungeon', 'Into the Warren', 'ลงสู่โพรงราก', 'guild', 'dungeon', 'root_warren', 1, 11, 700, 300, ['key_root_warren'], null, 'Descend and survive the Root Warren.', 'ลงไปและรอดจากโพรงรากไม้'],
  ['dungeon_tomb', 'dungeon', 'Tomb Raider', 'นักปล้นสุสาน', 'guild', 'dungeon', 'pharaoh_tomb', 1, 24, 2500, 1000, ['key_pharaoh_tomb'], null, 'Reach the burial chamber of the Sunless Pharaoh.', 'ไปให้ถึงห้องฝังพระศพฟาโรห์ผู้ไร้สุริยัน'],
  ['dungeon_citadel', 'dungeon', 'Citadel of Frost', 'ป้อมแห่งความเยือกเย็น', 'guild', 'dungeon', 'frost_citadel', 1, 46, 9000, 3000, ['key_frost_citadel'], null, 'Storm the frozen keep.', 'บุกป้อมน้ำแข็ง'],
  ['explore_coast', 'side', 'Salt and Stone', 'เกลือและศิลา', 'waygate_keeper', 'explore', 'saltwind_cliffs', 1, 7, 400, 150, ['misc_waystone'], null, 'Light the waypoint on the cliffs.', 'จุดวาร์ปบนหน้าผา'],
  ['explore_oasis', 'side', 'A Mirage That Is Real', 'มายาที่เป็นจริง', 'waygate_keeper', 'explore', 'sunken_oasis', 1, 18, 1400, 500, ['misc_waystone'], null, 'The oasis exists. Mark it.', 'โอเอซิสมีอยู่จริง จงทำเครื่องหมาย'],
  ['secret_grotto', 'secret', 'The Hidden Grotto', 'ถ้ำซ่อนเร้น', 'secret_shop', 'explore', 'hidden_grotto', 1, 6, 600, 250, ['key_hidden_grotto'], null, 'A merchant whispers of a cave behind the tide.', 'พ่อค้ากระซิบถึงถ้ำหลังคลื่น'],
  ['secret_vault', 'secret', 'Gilded Whispers', 'เสียงกระซิบทองอร่าม', 'secret_shop', 'explore', 'gilded_vault', 1, 30, 4000, 3000, ['gem_ruby_3'], null, 'Gold remembers where it was hidden.', 'ทองจำได้ว่าถูกซ่อนไว้ที่ใด'],
  ['secret_sloth', 'secret', 'Do Not Wake the Sleeper', 'อย่าปลุกผู้หลับใหล', 'scribe', 'boss', 'sloth_colossus', 1, 52, 16000, 5000, ['set_slumbering_colossus_belt'], null, 'It has dreamed for ten thousand years.', 'มันฝันมาหมื่นปี'],
  ['secret_pride', 'secret', 'The Mirror of Pride', 'กระจกแห่งความหยิ่ง', 'sin_priest', 'boss', 'pride_echo', 1, 58, 22000, 7000, ['set_hubris_crown_helmet'], null, 'Look into the mirror, and be unbowed.', 'จงมองกระจกและไม่ก้มหัว'],
  ['arena_feast', 'unlock', 'A Seat at the Table', 'ที่นั่งที่โต๊ะอาหาร', 'arena_master', 'boss', 'gluttony_maw', 1, 42, 9500, 3500, ['set_gluttons_feast_helmet'], null, 'Kuro has seen the thing that eats champions.', 'คุโระเคยเห็นสิ่งที่กินแชมเปี้ยน'],
  ['daily_hunt', 'daily', 'Daily Hunt', 'ล่าประจำวัน', 'quest_board', 'kill', 'green_slime', 30, 1, 150, 100, ['pot_hp_1'], null, 'Posted every dawn. Slimes always return.', 'ติดทุกรุ่งสาง สไลม์กลับมาเสมอ'],
  ['weekly_boss', 'weekly', 'Weekly Boss Contract', 'สัญญาบอสประจำสัปดาห์', 'guild', 'boss', 'verdant_warden', 3, 14, 5000, 2500, ['misc_boss_token'], null, 'The Warden grows back. So do contracts.', 'ผู้พิทักษ์งอกกลับมา สัญญาก็เช่นกัน'],
];
export const QUESTS = QROWS.map(([id, category, en, th, giver, type, target, count, reqLvl, exp, gold, items, next, fEn, fTh]) => ({
  id, category, name: L(en, th), desc: L(fEn, fTh), giver, type, target, count, reward: { exp, gold, items }, reqLvl, ...(next ? { next } : {}), ...(category === 'daily' ? { repeat: 'daily' } : category === 'weekly' ? { repeat: 'weekly' } : {}),
}));
export const QUEST_BY_ID = mkIndex(QUESTS);

// ---- achievements ----
const A = [];
const ach = (id, cat, en, th, metric, goal, tier, o = {}) => A.push({ id, cat, name: L(en, th), desc: L(o.dEn || en, o.dTh || th), metric, goal, tier, reward: o.reward || { gold: goal > 1 ? 100 * tier : 100 * tier, exp: 50 * tier * tier }, ...(o.title ? { title: L(o.title[0], o.title[1]) } : {}), ...(o.hidden ? { hidden: true } : {}) });
const TN = ['Bronze', 'Silver', 'Gold', 'Platinum', 'Mythic'];
const TNth = ['ทองแดง', 'เงิน', 'ทอง', 'แพลตินัม', 'มิธิค'];
[10, 100, 1000, 10000, 100000].forEach((n, i) => ach(`kills_${n}`, 'combat', `Slayer ${TN[i]}`, `ผู้สังหาร${TNth[i]}`, 'kill', n, i + 1, { dEn: `Defeat ${n.toLocaleString('en')} monsters.`, dTh: `สังหารมอนสเตอร์ ${n.toLocaleString('en')} ตัว`, ...(i === 4 ? { title: ['Slayer of Legions', 'ผู้สังหารกองทัพ'] } : {}) }));
[10, 25, 50, 75, 100].forEach((n, i) => ach(`level_${n}`, 'combat', `Level ${n}`, `เลเวล ${n}`, 'level', n, i + 1, { dEn: `Reach level ${n}.`, dTh: `ถึงเลเวล ${n}`, ...(n === 100 ? { title: ['The Ascended', 'ผู้ก้าวข้าม'] } : {}) }));
[100, 1000, 10000].forEach((n, i) => ach(`crits_${n}`, 'combat', `Critical Mass ${i + 1}`, `คริติคอลมหาศาล ${i + 1}`, 'crit', n, i + 2, { dEn: `Land ${n.toLocaleString('en')} critical hits.`, dTh: `ทำคริติคอล ${n.toLocaleString('en')} ครั้ง` }));
ach('gold_1m', 'combat', 'Fortune Hunter', 'นักล่าโชคลาภ', 'gold_earned', 1000000, 3, { dEn: 'Earn 1,000,000 gold.', dTh: 'หาทองได้ 1,000,000' });
for (const b of BOSSES) ach(`boss_${b.id}`, 'boss', `Slayer of ${b.name.en.split(',')[0]}`, `ผู้สังหาร${b.name.th}`, `boss_kill:${b.id}`, 1, Math.min(5, 1 + Math.floor(b.lvl / 25)), { dEn: `Defeat ${b.name.en}.`, dTh: `สังหาร${b.name.th}`, title: [`Bane of ${b.name.en.split(/[ ,]/).slice(-1)[0]}`, `ผู้ปราบ${b.name.th.split(' ')[0]}`] });
[5, 10, 15].forEach((n, i) => ach(`bosses_${n}`, 'boss', `Boss Hunter ${i + 1}`, `นักล่าบอส ${i + 1}`, 'bosses_killed', n, i + 2, { dEn: `Defeat ${n} different bosses.`, dTh: `สังหารบอสต่างชนิด ${n} ตัว` }));
ach('boss_flawless', 'boss', 'Untouched', 'ไม่ต้องแตะต้อง', 'boss_flawless', 1, 4, { dEn: 'Defeat a boss without taking damage.', dTh: 'สังหารบอสโดยไม่ได้รับความเสียหาย', hidden: true, title: ['The Untouched', 'ผู้ไร้รอยขีดข่วน'] });
ach('boss_speed', 'boss', 'Speed Demon', 'ปีศาจความเร็ว', 'boss_speedkill', 1, 3, { dEn: 'Defeat any boss in under 2 minutes.', dTh: 'สังหารบอสภายใน 2 นาที' });
['forest', 'desert', 'snow', 'swamp', 'volcano', 'ruins', 'crypt', 'hell', 'heaven', 'cave', 'coast'].forEach((b, i) => ach(`explore_${b}`, 'exploration', `Wanderer of the ${b[0].toUpperCase() + b.slice(1)}`, `นักท่องเที่ยว${{ forest: 'ป่า', desert: 'ทะเลทราย', snow: 'หิมะ', swamp: 'หนองน้ำ', volcano: 'ภูเขาไฟ', ruins: 'ซากปรัก', crypt: 'สุสาน', hell: 'นรก', heaven: 'สวรรค์', cave: 'ถ้ำ', coast: 'ชายฝั่ง' }[b]}`, `visit_biome:${b}`, 1, 1 + Math.floor(i / 3), { dEn: `Visit every ${b} map.`, dTh: `เยือนทุกแผนที่ในพื้นที่ ${b}` }));
ach('explore_all', 'exploration', 'World Walker', 'ผู้เดินทั่วโลก', 'maps_visited', 48, 5, { dEn: 'Visit all 48 non-town maps.', dTh: 'เยือนทุกแผนที่ 48 แห่ง', title: ['World Walker', 'ผู้เดินทั่วโลก'] });
for (const [id, en, th] of [['hidden_grotto', 'Hidden Grotto', 'ถ้ำซ่อนเร้น'], ['gilded_vault', 'Gilded Vault', 'ห้องนิรภัยทองอร่าม'], ['sleepers_vault', "Sleeper's Vault", 'ห้องนิรภัยผู้หลับใหล'], ['mirror_sanctum', 'Mirror Sanctum', 'ห้องกระจกศักดิ์สิทธิ์']]) ach(`secret_${id}`, 'exploration', `Secret: ${en}`, `ความลับ: ${th}`, `visit_map:${id}`, 1, 3, { hidden: true, dEn: `Discover the ${en}.`, dTh: `ค้นพบ${th}` });
[10, 100, 1000].forEach((n, i) => ach(`craft_${n}`, 'crafting', `Artisan ${i + 1}`, `ช่างฝีมือ ${i + 1}`, 'craft', n, i + 1, { dEn: `Craft ${n} items.`, dTh: `สร้างไอเทม ${n} ชิ้น` }));
[5, 10, 15].forEach((n, i) => ach(`enhance_${n}`, 'crafting', `Enhancer +${n}`, `นักตีบวก +${n}`, 'enhance_max', n, i + 2, { dEn: `Enhance an item to +${n}.`, dTh: `ตีบวกไอเทมถึง +${n}`, ...(n === 15 ? { title: ['Perfectionist', 'ผู้สมบูรณ์แบบ'] } : {}) }));
ach('cook_50', 'crafting', 'Culinary Hero', 'ฮีโร่แห่งการครัว', 'cook', 50, 2, { dEn: 'Cook 50 dishes.', dTh: 'ปรุงอาหาร 50 จาน' });
ach('socket_10', 'crafting', 'Gemcutter', 'ช่างอัญมณี', 'socket', 10, 2, { dEn: 'Socket 10 gems or runes.', dTh: 'ฝังอัญมณีหรือรูน 10 ชิ้น' });
[25, 50, 100].forEach((n, i) => ach(`codex_${n}`, 'collection', `Monster Scholar ${i + 1}`, `นักวิชาการมอนสเตอร์ ${i + 1}`, 'codex_monsters', n, i + 2, { dEn: `Record ${n} monsters in the codex.`, dTh: `บันทึกมอนสเตอร์ ${n} ชนิดในโคเด็กซ์` }));
[100, 500, 1000].forEach((n, i) => ach(`items_${n}`, 'collection', `Hoarder ${i + 1}`, `นักสะสม ${i + 1}`, 'items_collected', n, i + 1, { dEn: `Collect ${n} different items.`, dTh: `สะสมไอเทมต่างชนิด ${n} ชิ้น` }));
[1, 5, 16].forEach((n, i) => ach(`sets_${n}`, 'collection', `Set Collector ${i + 1}`, `นักสะสมเซ็ต ${i + 1}`, 'sets_completed', n, i + 2, { dEn: `Complete ${n} equipment set${n > 1 ? 's' : ''}.`, dTh: `สะสมอุปกรณ์เซ็ตครบ ${n} ชุด` }));
[10, 50].forEach((n, i) => ach(`cards_${n}`, 'collection', `Card Master ${i + 1}`, `เจ้าแห่งการ์ด ${i + 1}`, 'cards', n, i + 2, { dEn: `Own ${n} monster cards.`, dTh: `มีการ์ดมอนสเตอร์ ${n} ใบ` }));
[1, 10, 100].forEach((n, i) => ach(`pvp_${n}`, 'pvp', `Duelist ${i + 1}`, `นักดวล ${i + 1}`, 'pvp_win', n, i + 1, { dEn: `Win ${n} PvP match${n > 1 ? 'es' : ''} against AI adventurers.`, dTh: `ชนะ PvP กับนักผจญภัย AI ${n} ครั้ง` }));
ach('guild_war', 'pvp', 'War Banner', 'ธงสงคราม', 'guild_war_win', 1, 3, { dEn: 'Win a guild war.', dTh: 'ชนะสงครามกิลด์' });
[10, 25, 50].forEach((n, i) => ach(`sin_level_${n}`, 'sin', `Sin Level ${n}`, `ระดับบาป ${n}`, 'sin_level', n, i + 2, { dEn: `Reach sin level ${n}.`, dTh: `ถึงระดับบาป ${n}` }));
ach('sin_transform', 'sin', 'Embrace the Sin', 'โอบรับบาป', 'sin_transform', 1, 2, { dEn: 'Use a sin transformation.', dTh: 'ใช้การแปลงร่างบาป', title: ['The Transformed', 'ผู้แปรเปลี่ยน'] });
ach('death_100', 'hidden', 'Persistent', 'ไม่ยอมแพ้', 'death', 100, 2, { hidden: true, dEn: 'Die 100 times.', dTh: 'ตาย 100 ครั้ง', title: ['The Persistent', 'ผู้ไม่ยอมแพ้'] });
ach('hidden_pacifist', 'hidden', 'Peaceful Walk', 'เดินอย่างสงบ', 'pacifist_map', 1, 3, { hidden: true, dEn: 'Cross a hostile map without killing anything.', dTh: 'ข้ามแผนที่อันตรายโดยไม่สังหารสิ่งใด' });
ach('hidden_mutation', 'hidden', 'Mutant Hunter', 'นักล่าผู้กลายพันธุ์', 'mythic_kill', 1, 4, { hidden: true, dEn: 'Slay a Mythic mutated monster.', dTh: 'สังหารมอนสเตอร์กลายพันธุ์ระดับมิธิค' });
ach('hidden_doppel', 'hidden', 'Face Your Self', 'เผชิญหน้าตัวเอง', 'doppel_kill', 1, 3, { hidden: true, dEn: 'Defeat a Doppelganger.', dTh: 'เอาชนะร่างเลียนแบบ' });
ach('hidden_divine', 'hidden', 'Touched by God', 'ถูกพระเจ้าแตะต้อง', 'divine_item', 1, 5, { hidden: true, dEn: 'Obtain a Divine rarity item.', dTh: 'ได้ไอเทมระดับเทวา', title: ['Godtouched', 'ผู้ถูกเทพสัมผัส'] });
ach('story_ending', 'boss', 'The Fall of God', 'การล่มสลายของพระเจ้า', 'ending', 1, 5, { dEn: 'Defeat Demiurge and witness the ending.', dTh: 'สังหารดีมีเออร์จและเป็นสักขีพยานของตอนจบ', title: ['Godslayer', 'ผู้สังหารพระเจ้า'] });
ach('story_ending_true', 'hidden', 'The First Word', 'ถ้อยคำแรก', 'ending_true', 1, 5, { hidden: true, dEn: 'Defeat Demiurge in his hidden form and hear the first word.', dTh: 'เอาชนะดีมีเออร์จในร่างซ่อนเร้นและได้ยินถ้อยคำแรก', title: ['Wordbearer', 'ผู้ถือถ้อยคำ'] });
export const ACHIEVEMENTS = A;
export const ACHIEVEMENT_BY_ID = mkIndex(A);

export const CODEX_CATEGORIES = [
  ['monsters', 'Monster Codex', 'โคเด็กซ์มอนสเตอร์', 'Every creature slain, with stats and drops.', 'ทุกสิ่งมีชีวิตที่สังหาร พร้อมค่าสถานะและของดรอป'], ['bosses', 'Boss Codex', 'โคเด็กซ์บอส', 'Attack patterns, phases and hunt history of every boss.', 'รูปแบบการโจมตี เฟส และประวัติการล่าของบอสทุกตัว'],
  ['items', 'Item Collection', 'คอลเลกชันไอเทม', 'Every item you have owned.', 'ไอเทมทุกชิ้นที่เคยครอบครอง'], ['materials', 'Material Collection', 'คอลเลกชันวัตถุดิบ', 'Crafting materials gathered across the world.', 'วัตถุดิบการคราฟต์ที่เก็บได้ทั่วโลก'],
  ['world', 'World Codex', 'โคเด็กซ์โลก', 'Maps, waypoints and discovered routes.', 'แผนที่ จุดวาร์ป และเส้นทางที่ค้นพบ'], ['cards', 'Card Album', 'อัลบั้มการ์ด', 'Monster cards collected.', 'การ์ดมอนสเตอร์ที่สะสม'],
  ['sets', 'Set Archive', 'คลังเซ็ตอุปกรณ์', 'Complete equipment sets and their bonuses.', 'เซ็ตอุปกรณ์ครบชุดและโบนัส'], ['sins', 'Sin Records', 'บันทึกบาป', 'Lore of the seven sins and your resonance with them.', 'ตำนานของบาปทั้งเจ็ดและเรโซแนนซ์ของท่าน'],
  ['recipes', 'Recipe Book', 'สมุดสูตร', 'Known recipes, including secret ones.', 'สูตรที่รู้จัก รวมถึงสูตรลับ'], ['secrets', 'Secret Entries', 'บันทึกลับ', 'Entries revealed only through discovery.', 'บันทึกที่เปิดเผยเฉพาะผู้ค้นพบ'],
].map(([id, en, th, dEn, dTh]) => ({ id, name: L(en, th), desc: L(dEn, dTh), milestones: [25, 50, 75, 100].map(p => ({ pct: p, reward: { gold: p * 100, items: p === 100 ? ['misc_sin_shard'] : [] } })) }));

export const BOUNTY_TEMPLATES = [
  ['hunt_normal', 'Hunt: {target}', 'ล่า: {target}', 'kill', [10, 30], 'normal', 1], ['hunt_elite', 'Elite Hunt: {target}', 'ล่าตัวเก่ง: {target}', 'kill', [3, 8], 'elite', 2], ['hunt_champion', 'Champion Hunt: {target}', 'ล่าแชมเปี้ยน: {target}', 'kill', [1, 3], 'champion', 3],
  ['hunt_miniboss', 'Wanted: {target}', 'ค่าหัว: {target}', 'kill', [1, 1], 'miniboss', 4], ['gather_mats', 'Gather: {target}', 'รวบรวม: {target}', 'collect', [8, 25], 'normal', 1], ['gather_rare', 'Rare Gathering: {target}', 'รวบรวมของหายาก: {target}', 'collect', [2, 6], 'rare', 3],
  ['boss_contract', 'Boss Contract: {target}', 'สัญญาบอส: {target}', 'boss', [1, 1], 'boss', 5], ['clear_map', 'Purge: {target}', 'กวาดล้าง: {target}', 'explore', [1, 1], 'normal', 2], ['mutation_hunt', 'Mutant Menace: {target}', 'ภัยกลายพันธุ์: {target}', 'kill', [1, 3], 'mutation', 4], ['sin_hunt', 'Sinbound: {target}', 'ผูกบาป: {target}', 'kill', [2, 5], 'sin', 4],
].map(([id, en, th, type, count, tier, rank]) => ({ id, name: L(en, th), type, count: { min: count[0], max: count[1] }, tier, rank, reward: { goldPerLvl: 12 * rank, expPerLvl: 30 * rank, token: 'misc_bounty_token', tokens: rank }, expiresHours: type === 'boss' ? 48 : 24 }));
