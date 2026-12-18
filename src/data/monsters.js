// Monster, boss, faction & mutation catalogs. Generated deterministically from compact tables.
import { rng, hashStr } from '../core/rng.js';
import { mkIndex, palette5 } from './gen-util.js';
import { FAMILY_BY_ID, matId } from './gen-families.js';
import { SET_BOSS, SET_SLOTS, setPieceId } from './gen-sets.js';

const L = (en, th) => ({ en, th });
export const BIOME_LEVELS = { forest: [1, 15], coast: [6, 22], cave: [12, 28], desert: [10, 30], swamp: [20, 40], snow: [28, 50], ruins: [40, 62], crypt: [50, 72], volcano: [64, 86], hell: [78, 96], heaven: [88, 100] };
const HUE = { fire: 10, ice: 195, lightning: 52, poison: 100, holy: 48, dark: 275, arcane: 290, earth: 30, wind: 160 };
const OPP = { fire: 'ice', ice: 'fire', holy: 'dark', dark: 'holy', lightning: 'earth', earth: 'lightning', poison: 'wind', wind: 'poison', arcane: 'physical' };
const SIZE_BY_BODY = { blob: 18, beast: 22, humanoid: 24, undead: 24, bat: 18, insect: 18, elemental: 24, demon: 28, dragon: 30, golem: 30, plant: 26, fish: 20, wisp: 18, skull: 20 };
const FEATURES = { demon: 'horns', dragon: 'wings', bat: 'wings', golem: 'cracks', wisp: 'glow', elemental: 'glow', plant: 'thorns', insect: 'spikes', undead: 'rags', skull: 'crown' };

// id|en|th|family|body|ai|element  (8 per biome; index 5 = elite, 6 = champion, 7 = miniboss)
const ROWS = {
  forest: ['green_slime|Green Slime|สไลม์เขียว|slime|blob|melee|poison', 'forest_wolf|Forest Wolf|หมาป่าพงไพร|wolf|beast|charger|physical', 'goblin_scout|Goblin Scout|ก็อบลินสอดแนม|goblin|humanoid|ranged|physical', 'thornling|Thornling|ต้นหนามน้อย|plant|plant|melee|earth', 'giant_hornet|Giant Hornet|ต่อยักษ์|hornet|insect|swarm|poison', 'bandit_cutthroat|Bandit Cutthroat|โจรปาดคอ|bandit|humanoid|melee|physical', 'mossback_boar|Mossback Boar|หมูป่าหลังตะไคร่|boar|beast|charger|earth', 'elder_treant|Elder Treant|ต้นไม้เฒ่าผู้ตื่นรู้|plant|plant|tank|earth'],
  coast: ['shore_crab|Shore Crab|ปูชายหาด|crab|insect|tank|physical', 'drowned_sailor|Drowned Sailor|ลูกเรือจมน้ำ|drowned|undead|melee|dark', 'storm_harpy|Storm Harpy|ฮาร์ปี้พายุ|harpy|bat|ranged|wind', 'tide_wisp|Tide Wisp|วิญญาณคลื่น|wisp|wisp|caster|ice', 'razorfish|Razorfish|ปลาฟันมีด|fish|fish|swarm|physical', 'whispering_siren|Whispering Siren|ไซเรนกระซิบ|siren|humanoid|caster|arcane', 'sea_serpent|Sea Serpent|งูทะเลเกล็ดเหล็ก|serpent|dragon|charger|ice', 'barnacle_brute|Barnacle Brute|ยักษ์เพรียงทะเล|crab|golem|tank|earth'],
  cave: ['cave_bat|Cave Bat|ค้างคาวถ้ำ|bat|bat|swarm|dark', 'tunnel_spider|Tunnel Spider|แมงมุมอุโมงค์|spider|insect|ranged|poison', 'rock_golem|Rock Golem|โกเลมศิลา|golem|golem|tank|earth', 'glow_mushroom|Glowcap Horror|เห็ดเรืองแสงอาถรรพ์|fungus|plant|caster|poison', 'crystal_beetle|Crystal Beetle|ด้วงผลึก|beetle|insect|charger|arcane', 'kobold_miner|Kobold Miner|โคโบลด์ขุดแร่|kobold|humanoid|melee|physical', 'gem_wyrmling|Gem Wyrmling|ลูกวายเวิร์นอัญมณี|wyrm|dragon|ranged|arcane', 'web_weaver|Web Weaver|ผู้ทอใยมรณะ|spider|insect|caster|poison'],
  desert: ['sand_scorpion|Sand Scorpion|แมงป่องทราย|scorpion|insect|melee|poison', 'dune_ghoul|Dune Ghoul|กูลเนินทราย|ghoul|undead|melee|dark', 'dune_jackal|Dune Jackal|หมาจิ้งจอกทะเลทราย|jackal|beast|swarm|physical', 'mummy_guard|Mummy Guard|มัมมี่ผู้พิทักษ์|mummy|undead|tank|dark', 'sun_cultist|Sun Cultist|สาวกสุริยัน|cultist|humanoid|caster|fire', 'sand_elemental|Sand Elemental|ธาตุทราย|elemental|elemental|charger|earth', 'cactus_horror|Cactus Horror|กระบองเพชรอาถรรพ์|plant|plant|ranged|poison', 'sphinx_guardian|Sphinx Guardian|สฟิงซ์ผู้พิทักษ์|sphinx|golem|tank|arcane'],
  swamp: ['bog_toad|Bog Toad|คางคกบึง|toad|beast|melee|poison', 'plague_rat|Plague Rat|หนูกาฬโรค|rat|beast|swarm|poison', 'leech_swarm|Leech Swarm|ฝูงทากดูดเลือด|leech|blob|swarm|dark', 'swamp_hag|Swamp Hag|แม่มดหนองน้ำ|hag|humanoid|caster|poison', 'marsh_wisp|Marsh Wisp|วิญญาณหนองน้ำ|wisp|wisp|caster|dark', 'lizard_spearman|Lizardfolk Spearman|นักหอกมนุษย์กิ้งก่า|lizard|humanoid|melee|poison', 'rotwood_golem|Rotwood Golem|โกเลมไม้ผุ|golem|plant|tank|earth', 'hydra_spawn|Hydra Spawn|ลูกไฮดรา|hydra|dragon|melee|poison'],
  snow: ['frost_wolf|Frost Wolf|หมาป่าน้ำแข็ง|wolf|beast|charger|ice', 'ice_imp|Ice Imp|อิมป์น้ำแข็ง|imp|demon|ranged|ice', 'snow_yeti|Snow Yeti|เยติหิมะ|yeti|beast|tank|ice', 'frozen_revenant|Frozen Revenant|ผู้คืนชีพเยือกแข็ง|revenant|undead|melee|ice', 'rime_wraith|Rime Wraith|วิญญาณน้ำค้างแข็ง|wraith|wisp|caster|ice', 'ice_golem|Ice Golem|โกเลมน้ำแข็ง|golem|golem|tank|ice', 'frost_giant_thrall|Frost Giant Thrall|ทาสยักษ์น้ำแข็ง|giant|humanoid|melee|ice', 'frostfang_alpha|Frostfang Alpha|จ่าฝูงเขี้ยวเยือกแข็ง|wolf|beast|charger|ice'],
  ruins: ['ruin_sentinel|Ruin Sentinel|ผู้เฝ้าซากปรักหักพัง|sentinel|golem|melee|arcane', 'mad_scholar|Mad Scholar|นักปราชญ์วิปลาส|cultist|humanoid|caster|arcane', 'ruin_gargoyle|Ruin Gargoyle|การ์กอยล์ซากเมือง|gargoyle|demon|charger|earth', 'statue_archer|Statue Archer|รูปปั้นนักธนู|sentinel|golem|ranged|physical', 'cursed_knight|Cursed Knight|อัศวินต้องสาป|knight|undead|melee|dark', 'mana_eater|Mana Eater|ผู้กลืนมานา|wisp|wisp|caster|arcane', 'tome_wraith|Tome Wraith|วิญญาณคัมภีร์|wraith|wisp|caster|dark', 'rune_golem|Rune Golem|โกเลมรูนโบราณ|golem|golem|tank|arcane'],
  crypt: ['skeleton_warrior|Skeleton Warrior|โครงกระดูกนักรบ|skeleton|undead|melee|physical', 'bone_archer|Bone Archer|โครงกระดูกนักธนู|skeleton|undead|ranged|physical', 'crypt_ghoul|Crypt Ghoul|กูลสุสาน|ghoul|undead|charger|dark', 'grave_wraith|Grave Wraith|วิญญาณหลุมศพ|wraith|wisp|caster|dark', 'blood_bat|Blood Bat|ค้างคาวโลหิต|bat|bat|swarm|dark', 'death_acolyte|Death Acolyte|สาวกมรณะ|cultist|humanoid|caster|dark', 'bone_colossus|Bone Colossus|ยักษ์กระดูก|skeleton|skull|tank|dark', 'crypt_lich|Crypt Lich|ลิชผู้เฝ้าสุสาน|lich|skull|caster|dark'],
  volcano: ['magma_slime|Magma Slime|สไลม์แมกมา|slime|blob|melee|fire', 'fire_imp|Fire Imp|อิมป์เพลิง|imp|demon|ranged|fire', 'lava_hound|Lava Hound|สุนัขลาวา|hound|beast|charger|fire', 'cinder_elemental|Cinder Elemental|ธาตุเถ้าถ่าน|elemental|elemental|caster|fire', 'obsidian_golem|Obsidian Golem|โกเลมออบซิเดียน|golem|golem|tank|fire', 'salamander_drake|Salamander Drake|เดรกซาลาแมนเดอร์|salamander|dragon|ranged|fire', 'flame_zealot|Flame Zealot|ผู้คลั่งเปลวไฟ|cultist|humanoid|melee|fire', 'infernal_juggernaut|Infernal Juggernaut|ยักษ์นรกเหล็กหลอม|demon|demon|tank|fire'],
  hell: ['hellhound|Hellhound|เฮลล์ฮาวนด์|hound|beast|charger|fire', 'imp_tormentor|Imp Tormentor|อิมป์ทรมาน|imp|demon|ranged|dark', 'lust_fiend|Fiend of Lust|ปีศาจราคะ|demon|demon|caster|dark', 'gluttonbeast|Gluttonbeast|อสูรตะกละ|demon|blob|charger|poison', 'brimstone_knight|Brimstone Knight|อัศวินกำมะถัน|knight|undead|melee|fire', 'soul_flayer|Soul Flayer|ผู้ถลกวิญญาณ|wraith|wisp|caster|dark', 'chain_devil|Chain Devil|ปีศาจโซ่ตรวน|demon|demon|melee|dark', 'sin_harvester|Sin Harvester|ผู้เก็บเกี่ยวบาป|demon|skull|tank|dark'],
  heaven: ['fallen_cherub|Fallen Cherub|เชรูบตกสวรรค์|angel|humanoid|ranged|holy', 'gilded_sentinel|Gilded Sentinel|ผู้พิทักษ์ทองคำ|sentinel|golem|tank|holy', 'choir_of_wails|Choir of Wails|ขับร้องโหยหวน|wisp|wisp|caster|holy', 'corrupted_paladin|Corrupted Paladin|พาลาดินแปดเปื้อน|knight|undead|melee|holy', 'thronebound_guard|Thronebound Guard|ทหารเฝ้าบัลลังก์|sentinel|golem|melee|holy', 'hollow_seraphim|Hollow Seraphim|เสราฟิมกลวงเปล่า|angel|demon|caster|holy', 'radiant_horror|Radiant Horror|ความสยองเรืองรอง|angel|elemental|charger|arcane', 'archon_of_ruin|Archon of Ruin|อาร์คอนแห่งความพินาศ|angel|dragon|ranged|holy'],
};
const RANKS = ['normal', 'normal', 'normal', 'normal', 'normal', 'elite', 'champion', 'miniboss'];
const AI_HP = { melee: 1, ranged: 0.75, charger: 0.95, caster: 0.7, swarm: 0.55, tank: 1.7 };
const AI_ATK = { melee: 1, ranged: 1.1, charger: 1.2, caster: 1.3, swarm: 0.7, tank: 0.8 };
const AI_SPD = { melee: 1, ranged: 0.9, charger: 1.25, caster: 0.8, swarm: 1.3, tank: 0.7 };
const RANK_MUL = { normal: 1, elite: 1.8, champion: 2.6, miniboss: 4.5 };
const RANK_EXP = { normal: 1, elite: 2.2, champion: 3.5, miniboss: 8 };

function mkResist(el) { const r = {}; if (el !== 'physical') { r[el] = 0.5; if (OPP[el]) r[OPP[el]] = -0.3; } return r; }
function potTier(lvl) { return Math.max(1, Math.min(8, Math.ceil(lvl / 12.5))); }

function buildMonster(row, lvl, rank) {
  const [id, en, th, family, body, ai, element] = row.split('|');
  const hue = (HUE[element] ?? hashStr(id) % 360) + (hashStr(id) % 24) - 12;
  const rm = RANK_MUL[rank];
  const hp = Math.round((28 + lvl * 17 + Math.pow(lvl, 1.5) * 3.5) * AI_HP[ai] * rm);
  const size = Math.min(32, SIZE_BY_BODY[body] + (rank === 'miniboss' ? 4 : rank === 'champion' ? 2 : 0));
  const fam = FAMILY_BY_ID[family];
  const drops = [
    { id: matId(family, 1), chance: 0.55, min: 1, max: 2 },
    { id: matId(family, 2), chance: 0.22 + (rank === 'normal' ? 0 : 0.1), min: 1, max: 1 },
    { id: matId(family, 3), chance: 0.05 + (rank === 'normal' ? 0 : 0.07), min: 1, max: 1 },
    { id: `pot_hp_${potTier(lvl)}`, chance: 0.08 },
    { id: `pot_mp_${potTier(lvl)}`, chance: 0.05 },
    { tag: 'equipment', chance: rank === 'normal' ? 0.07 : rank === 'elite' ? 0.2 : 0.35 },
    { tag: 'food', chance: 0.04 }, { tag: 'gem', chance: 0.02 + (rank === 'normal' ? 0 : 0.03) },
    { tag: 'rune', chance: 0.012 }, { id: `card_${id}`, chance: rank === 'normal' ? 0.004 : 0.02 },
  ];
  if (rank === 'miniboss') drops.push({ tag: 'set', chance: 0.06 }, { id: 'misc_sin_shard', chance: 0.35, min: 1, max: 3 });
  return {
    id, name: L(en, th), family, biome: null, lvl, hp, atk: Math.round((4 + lvl * 2.1) * AI_ATK[ai] * (1 + (rm - 1) * 0.3)),
    def: Math.round((1 + lvl * 1.15) * (ai === 'tank' ? 1.5 : 1) * (1 + (rm - 1) * 0.15)), spd: Math.round(60 * AI_SPD[ai] + lvl * 0.2),
    ai, rank, size, look: { body, palette: palette5(hue, element === 'physical' ? 0.3 : 0.5), seed: hashStr(id) % 100000, ...(FEATURES[body] && rank !== 'normal' ? { feature: FEATURES[body] } : {}) },
    exp: Math.round((6 + lvl * 4.5) * RANK_EXP[rank]), gold: Math.round((2 + lvl * 1.8) * (1 + (rm - 1) * 0.6)), drops, element, resist: mkResist(element),
    faction: fam.faction,
  };
}

export const MONSTERS = [];
for (const [biome, rows] of Object.entries(ROWS)) {
  const [lo, hi] = BIOME_LEVELS[biome];
  rows.forEach((row, i) => {
    const m = buildMonster(row, Math.round(lo + (i * (hi - lo)) / (rows.length - 1)), RANKS[i]);
    m.biome = biome; MONSTERS.push(m);
  });
}

// ---------------- Bosses ----------------
const EL_ADJ = { fire: ['Inferno', 'เพลิงนรก'], ice: ['Glacial', 'น้ำแข็ง'], lightning: ['Storm', 'พายุฟ้า'], poison: ['Plague', 'พิษร้าย'], holy: ['Radiant', 'รัศมี'], dark: ['Umbral', 'เงามืด'], arcane: ['Arcane', 'อาคม'], earth: ['Quake', 'ธรณี'], wind: ['Gale', 'วายุ'], physical: ['Brutal', 'โหด'] };
const ATK_KINDS = [['Slam', 'ทุบพื้น', 'circle', 'slam'], ['Sweep', 'กวาดฟัน', 'cone', 'melee'], ['Lance', 'หอกพุ่ง', 'line', 'projectile'], ['Nova', 'โนวาระเบิด', 'nova', 'slam'], ['Barrage', 'กระสุนห่าฝน', 'ring', 'barrage'], ['Summon', 'เรียกบริวาร', 'circle', 'summon']];
const PHASE_NAMES = [['Awakened', 'ตื่นขึ้น'], ['Wrathful', 'เดือดดาล'], ['Ruinous', 'พินาศ']];
// id,en,th,family,body,biome,lvl,element,size,[partA en,th,effect],[partB en,th,effect],weapon[en,th,type],trinket[en,th,kind],food[en,th]
const BOSS_ROWS = [
  ['verdant_warden', 'Verdant Warden Oakheart', 'ผู้พิทักษ์พงไพรโอ๊คฮาร์ต', 'plant', 'plant', 'forest', 15, 'earth', 56, ['Strangling Roots', 'รากรัดวิญญาณ', 'disable:root_slam'], ['Heartwood Crown', 'มงกุฎแก่นไม้', 'stagger'], ['Oakheart Branch', 'กิ่งโอ๊คฮาร์ต', 'staff'], ['Seed of the Warden', 'เมล็ดผู้พิทักษ์', 'amulet'], ['Heartwood Stew', 'สตูว์แก่นไม้']],
  ['kraken', 'Leviathan Kraken Thalassor', 'คราเคนเลวีอาธานธาลัสซอร์', 'fish', 'fish', 'coast', 22, 'ice', 64, ['Left Tentacle', 'หนวดซ้าย', 'disable:sweep'], ['Ink Sac', 'ถุงหมึกยักษ์', 'stagger'], ['Thalassor Trident', 'ตรีศูลธาลัสซอร์', 'spear'], ['Pearl of the Deep', 'ไข่มุกห้วงลึก', 'amulet'], ['Kraken Calamari Feast', 'หมึกยักษ์ย่างเลิศรส']],
  ['matriarch', 'Crystal Matriarch Vyrsha', 'มารดาผลึกเวียร์ชา', 'spider', 'insect', 'cave', 27, 'arcane', 56, ['Crystal Fangs', 'เขี้ยวผลึก', 'disable:lance'], ['Egg Sac', 'ถุงไข่ผลึก', 'stagger'], ['Vyrsha Fang Wand', 'คทาเขี้ยวเวียร์ชา', 'wand'], ['Geode Heart Ring', 'แหวนหัวใจจีโอด', 'ring'], ['Glowcap Hotpot', 'หม้อไฟเห็ดเรืองแสง']],
  ['pharaoh', 'Pharaoh Amunhotep the Sunless', 'ฟาโรห์อามุนผู้ไร้สุริยัน', 'mummy', 'undead', 'desert', 30, 'dark', 48, ['Sun Disc', 'จานสุริยัน', 'disable:nova'], ['Burial Wrappings', 'ผ้าพันศพ', 'stagger'], ['Sunless Khopesh', 'ดาบโคเปชไร้สุริยัน', 'scythe'], ['Scarab of Amun', 'สการับแห่งอามุน', 'ring'], ['Embalmed Date Cake', 'ขนมอินทผลัมศพ']],
  ['hydra', 'Nine-Maw Hydra Nyxhydra', 'ไฮดราเก้าปากนิกซ์ไฮดรา', 'hydra', 'dragon', 'swamp', 40, 'poison', 64, ['Venom Heads', 'หัวพิษ', 'disable:barrage'], ['Regenerating Heart', 'หัวใจฟื้นฟู', 'stagger'], ['Nyx Fang Dagger', 'กริชเขี้ยวนิกซ์', 'dagger'], ['Hydra Scale Amulet', 'สร้อยเกล็ดไฮดรา', 'amulet'], ['Hydra Head Roast', 'หัวไฮดราย่าง']],
  ['frost_colossus', 'Frost Colossus Jotnar', 'ยักษ์น้ำแข็งโยตนาร์', 'giant', 'golem', 'snow', 52, 'ice', 64, ['Frozen Fists', 'กำปั้นเยือกแข็ง', 'disable:slam'], ['Rime Core', 'แกนน้ำค้างแข็ง', 'stagger'], ['Jotnar Cleaver', 'ดาบสับยักษ์โยตนาร์', 'greatsword'], ['Glacier Heart', 'หัวใจธารน้ำแข็ง', 'amulet'], ['Frozen Giant Steak', 'สเต็กยักษ์แช่แข็ง']],
  ['mad_archmage', 'Archmage Zerathul the Mad', 'จอมเวทเซราทูลผู้บ้าคลั่ง', 'cultist', 'humanoid', 'ruins', 63, 'arcane', 40, ['Grimoire', 'คัมภีร์บ้า', 'disable:barrage'], ['Mana Crown', 'มงกุฎมานา', 'stagger'], ['Zerathul Codex', 'โคเด็กซ์เซราทูล', 'tome'], ['Mad Eye Ring', 'แหวนตาวิกลจริต', 'ring'], ['Arcane Ratatouille', 'ราตาตูยอาคม']],
  ['bone_king', 'Bone King Mortuus', 'ราชาโครงกระดูกมอร์ทัส', 'skeleton', 'skull', 'crypt', 72, 'dark', 56, ['Bone Crown', 'มงกุฎกระดูก', 'stagger'], ['Soul Phylactery', 'หีบวิญญาณ', 'disable:summon'], ['Mortuus Blade', 'ดาบมอร์ทัส', 'sword'], ['Ring of the Ossuary', 'แหวนแห่งสุสาน', 'ring'], ['Marrow Broth', 'ซุปไขกระดูก']],
  ['ignarok', 'Ignarok, Heart of Magma', 'อิกนารอก หัวใจแห่งแมกมา', 'salamander', 'dragon', 'volcano', 86, 'fire', 64, ['Magma Wings', 'ปีกแมกมา', 'disable:nova'], ['Molten Core', 'แกนหลอมเหลว', 'stagger'], ['Ignarok Maul', 'ค้อนอิกนารอก', 'hammer'], ['Ember Heart Amulet', 'สร้อยหัวใจเถ้าถ่าน', 'amulet'], ['Dragonfire Grilled Wyrm', 'มังกรย่างไฟนรก']],
  ['baalzeth', 'Archdemon Baalzeth', 'อาร์คดีมอนบาอัลเซธ', 'demon', 'demon', 'hell', 97, 'dark', 56, ['Twin Horns', 'เขาคู่', 'disable:lance'], ['Chained Heart', 'หัวใจพันธนาการ', 'stagger'], ['Baalzeth Talons', 'กรงเล็บบาอัลเซธ', 'claws'], ['Seal of Damnation', 'ตราแห่งการสาปแช่ง', 'ring'], ['Hellfire Banquet', 'งานเลี้ยงไฟนรก']],
  ['fallen_seraph', 'Seraph Auriel the Fallen', 'เสราฟอูริเอลผู้ตกสวรรค์', 'angel', 'humanoid', 'heaven', 94, 'holy', 48, ['Broken Wings', 'ปีกหัก', 'disable:sweep'], ['Shattered Halo', 'รัศมีแตกร้าว', 'stagger'], ['Auriel Mace', 'กระบองอูริเอล', 'mace'], ['Halo of Sorrow', 'รัศมีแห่งโศก', 'amulet'], ['Ambrosia of Ruin', 'อัมโบรเซียแห่งความพินาศ']],
  ['demiurge', 'Demiurge, God Fallen', 'ดีมีเออร์จ พระเจ้าผู้ล่มสลาย', 'angel', 'elemental', 'heaven', 100, 'holy', 64, ['Divine Crown', 'มงกุฎเทพ', 'stagger'], ['Heart of Creation', 'หัวใจแห่งการสร้าง', 'disable:nova'], ['Sword of the Creator', 'ดาบแห่งผู้สร้าง', 'sword'], ['Tear of God', 'น้ำตาแห่งพระเจ้า', 'amulet'], ['Manna of the Fallen God', 'มานาแห่งพระเจ้าผู้ล่มสลาย']],
  ['sloth_colossus', 'Sloth Colossus Acedia', 'ยักษ์เกียจคร้านอะซีเดีย', 'golem', 'golem', 'ruins', 55, 'earth', 64, ['Dreaming Mind', 'จิตฝัน', 'stagger'], ['Stone Shell', 'เปลือกศิลา', 'disable:slam'], ['Acedia Bulwark', 'โล่ดาบอะซีเดีย', 'shield-sword'], ['Slumber Charm', 'เครื่องรางนิทรา', 'amulet'], ['Lazy Afternoon Pie', 'พายบ่ายเกียจคร้าน']],
  ['pride_echo', 'Echo of Lucifer, Pride Unbowed', 'เสียงสะท้อนลูซิเฟอร์ ผู้ไม่ก้มหัว', 'angel', 'humanoid', 'ruins', 60, 'holy', 40, ['Mirror Shards', 'เศษกระจกหยิ่ง', 'stagger'], ['Crown of Pride', 'มงกุฎหยิ่งทะนง', 'disable:lance'], ['Unbowed Edge', 'ดาบไม่ก้มหัว', 'greatsword'], ['Ring of Hubris', 'แหวนฮับริส', 'ring'], ['Proud Feast', 'งานเลี้ยงผู้ทะนง']],
  ['gluttony_maw', 'Maw of Gluttony Behemoth', 'เบฮีมอธปากตะกละ', 'demon', 'blob', 'swamp', 45, 'poison', 56, ['Gaping Maw', 'ปากอ้ากว้าง', 'stagger'], ['Bloated Belly', 'ท้องป่อง', 'disable:slam'], ['Maw Splitter', 'ค้อนผ่าปาก', 'mace'], ['Glutton Ring', 'แหวนตะกละ', 'ring'], ['Endless Stew', 'สตูว์ไม่รู้จบ']],
];

function bossPhases(id, element, r) {
  const [adjEn, adjTh] = EL_ADJ[element];
  const atks = ATK_KINDS.map(([en, th, tele, kind], i) => {
    const a = { id: `${id}_${en.toLowerCase()}`, name: L(`${adjEn} ${en}`, `${th}${adjTh}`), tele, kind, dmg: 1.0 + i * 0.15, windup: 0.9 + (i % 3) * 0.2, cd: 4 + i };
    if (tele === 'circle') a.radius = 3 + (i % 2); else if (tele === 'cone') { a.arc = 100; a.radius = 5; } else if (tele === 'line') a.len = 9; else a.radius = 7 + i % 2;
    return a;
  });
  const sets = [[0, 1, 2], [1, 2, 3, 5], [0, 2, 3, 4, 5]];
  return sets.map((idx, p) => ({
    hpPct: [100, 65, 30][p], name: L(PHASE_NAMES[p][0], PHASE_NAMES[p][1]), enrage: p === 2,
    attacks: idx.map(i => ({ ...atks[i], dmg: Math.round(atks[i].dmg * (1 + p * 0.25) * 100) / 100, windup: Math.max(0.5, Math.round((atks[i].windup - p * 0.12) * 100) / 100), cd: Math.max(2.5, atks[i].cd - p) })),
  }));
}

export const BOSSES = BOSS_ROWS.map(([id, en, th, family, body, biome, lvl, element, size, pa, pb, wp, tr, food]) => {
  const hue = HUE[element] ?? 0;
  const sp = SET_BOSS[id];
  // late-game bosses get extra HP (up to 2.7x at Lv100): geared players out-scale the base curve, and the final boss should take minutes, not seconds (docs/BALANCE.md)
  const hpv = Math.round(900 * Math.pow(lvl, 1.45) * (1 + 1.7 * Math.max(0, (lvl - 60) / 40)));
  return {
    id, name: L(en, th), family, biome, lvl, hp: hpv, atk: Math.round(lvl * 3.4 + 12), def: Math.round(lvl * 1.9 + 6), spd: 70, ai: 'tank', rank: 'miniboss', boss: true, size,
    look: { body, palette: palette5(hue, 0.55), seed: hashStr(id) % 100000, feature: FEATURES[body] || 'crown' },
    exp: Math.round(lvl * 220), gold: Math.round(lvl * 90), element, resist: mkResist(element), faction: FAMILY_BY_ID[family].faction,
    drops: [{ id: `mat_boss_${id}`, chance: 1, min: 1, max: 3 }, { id: `pot_hp_${potTier(lvl)}`, chance: 0.5, min: 1, max: 3 }, { id: `card_${id}`, chance: 0.03 }, { tag: 'equipment', chance: 0.8 }],
    phases: bossPhases(id, element),
    parts: [pa, pb].map(([pen, pth, eff], i) => ({ id: `${id}_part${i + 1}`, name: L(pen, pth), hpPct: i === 0 ? 12 : 8, breaks: eff })),
    arena: { biome, size: size >= 64 ? 48 : 40 },
    rewards: [
      { id: `mat_boss_${id}`, chance: 1 }, { id: `food_boss_${id}`, chance: 0.6 }, { id: `uniq_${id}_w`, chance: 0.12 }, { id: `uniq_${id}_t`, chance: 0.12 }, { id: `recipe_secret_${id}`, chance: 0.08 },
      ...(sp ? SET_SLOTS.map(s => ({ id: setPieceId(sp, s), chance: 0.1 })) : []),
    ],
    unique: { weapon: { name: L(wp[0], wp[1]), weaponType: wp[2] }, trinket: { name: L(tr[0], tr[1]), kind: tr[2] }, food: L(food[0], food[1]) },
    cardOnly: undefined,
  };
}).map(b => { delete b.cardOnly; return b; });

export const ALL_MONSTERS = [...MONSTERS, ...BOSSES];
export const MONSTER_BY_ID = mkIndex(ALL_MONSTERS);

export const FACTIONS = [
  { id: 'beasts', name: L('Wild Beasts', 'สัตว์ป่า'), desc: L('Pack hunters led by alpha predators.', 'นักล่าเป็นฝูง นำโดยจ่าฝูงผู้ดุร้าย'), rivals: ['verdant', 'outlaws'], allies: ['vermin'], alpha: 'wolf', territory: ['forest', 'snow', 'desert'] },
  { id: 'vermin', name: L('Vermin Swarm', 'ฝูงแมลงและสัตว์รบกวน'), desc: L('Endless swarms that overwhelm the careless.', 'ฝูงไม่รู้จบที่กลืนกินผู้ประมาท'), rivals: ['verdant'], allies: ['beasts'], alpha: 'spider', territory: ['cave', 'swamp', 'desert'] },
  { id: 'undead', name: L('Legion of the Dead', 'กองทัพคนตาย'), desc: L('Risen souls bound to ancient crypts.', 'วิญญาณที่ฟื้นคืนผูกพันกับสุสานโบราณ'), rivals: ['fallen_host', 'elementals'], allies: ['cultists'], alpha: 'lich', territory: ['crypt', 'desert', 'coast'] },
  { id: 'demons', name: L('Infernal Court', 'ราชสำนักนรก'), desc: L('Demons that feed on sin and ambition.', 'ปีศาจที่เติบโตจากบาปและความทะเยอทะยาน'), rivals: ['fallen_host', 'constructs'], allies: ['cultists'], alpha: 'demon', territory: ['hell', 'volcano'] },
  { id: 'fallen_host', name: L('Fallen Host', 'กองทัพสวรรค์ผู้ตกต่ำ'), desc: L('Angels twisted after God fell.', 'ทูตสวรรค์ที่บิดเบี้ยวหลังพระเจ้าล่มสลาย'), rivals: ['demons', 'undead'], allies: ['constructs'], alpha: 'angel', territory: ['heaven'] },
  { id: 'elementals', name: L('Primal Elementals', 'ธาตุวิญญาณปฐมกาล'), desc: L('Raw elements given will.', 'ธาตุดิบที่ถูกประทานจิตสำนึก'), rivals: ['undead', 'constructs'], allies: ['verdant'], alpha: 'elemental', territory: ['volcano', 'snow', 'coast', 'desert'] },
  { id: 'constructs', name: L('Ancient Constructs', 'จักรกลโบราณ'), desc: L('Guardians still obeying dead masters.', 'ผู้พิทักษ์ที่ยังเชื่อฟังนายผู้ล่วงลับ'), rivals: ['demons', 'elementals'], allies: ['fallen_host'], alpha: 'golem', territory: ['ruins', 'cave', 'desert'] },
  { id: 'verdant', name: L('Verdant Court', 'ราชสำนักพงไพร'), desc: L('Plants and fey that defend the wilds.', 'พืชพรรณและภูตที่ปกป้องผืนป่า'), rivals: ['outlaws', 'beasts'], allies: ['elementals'], alpha: 'plant', territory: ['forest', 'swamp'] },
  { id: 'tide', name: L('Tidebound', 'ผู้ผูกพันกับคลื่น'), desc: L('Creatures of the drowned coast.', 'สิ่งมีชีวิตแห่งชายฝั่งจมน้ำ'), rivals: ['outlaws'], allies: ['undead'], alpha: 'fish', territory: ['coast'] },
  { id: 'outlaws', name: L('Outlaw Bands', 'แก๊งนอกกฎหมาย'), desc: L('Goblins, bandits and giants fighting over loot.', 'ก็อบลิน โจร และยักษ์ ที่แย่งชิงของปล้น'), rivals: ['beasts', 'verdant', 'tide'], allies: [], alpha: 'bandit', territory: ['forest', 'cave', 'snow'] },
  { id: 'drakes', name: L('Drakekin', 'เผ่ามังกร'), desc: L('Scaled hunters and lesser dragons.', 'นักล่าเกล็ดและมังกรชั้นต่ำ'), rivals: ['beasts'], allies: ['elementals'], alpha: 'hydra', territory: ['swamp', 'volcano', 'cave', 'coast'] },
  { id: 'cultists', name: L('Sin Cults', 'ลัทธิบาป'), desc: L('Mortals who worship sin and its gods.', 'มนุษย์ผู้บูชาบาปและเทพแห่งบาป'), rivals: ['fallen_host'], allies: ['demons', 'undead'], alpha: 'cultist', territory: ['desert', 'ruins', 'volcano', 'crypt'] },
];

const M = (id, en, th, type, minLvl, chance, o) => ({ id, name: L(en, th), type, minLvl, chance, ...o });
export const MUTATIONS = [
  M('blazing', 'Blazing', 'ลุกโชน', 'elemental', 5, 0.04, { element: 'fire', stats: { atk: 1.2, hp: 1.15 }, dropMult: 1.3, expMult: 1.3, tint: '#ff6a30' }),
  M('frozen', 'Frozen', 'เยือกแข็ง', 'elemental', 5, 0.04, { element: 'ice', stats: { def: 1.25, spd: 0.9 }, dropMult: 1.3, expMult: 1.3, tint: '#7fd8ff', status: { id: 'slow', chance: 0.3, dur: 3 } }),
  M('stormcharged', 'Stormcharged', 'ประจุอสนี', 'elemental', 10, 0.035, { element: 'lightning', stats: { spd: 1.25, atk: 1.1 }, dropMult: 1.3, expMult: 1.3, tint: '#ffe45a', status: { id: 'stun', chance: 0.15, dur: 1 } }),
  M('toxic', 'Toxic', 'พิษร้าย', 'elemental', 8, 0.04, { element: 'poison', stats: { hp: 1.2 }, dropMult: 1.3, expMult: 1.3, tint: '#8be34a', status: { id: 'poison', chance: 0.4, dur: 5 } }),
  M('voidtouched', 'Voidtouched', 'สัมผัสห้วงว่าง', 'elemental', 20, 0.025, { element: 'dark', stats: { atk: 1.3, eva: 1.2 }, dropMult: 1.5, expMult: 1.5, tint: '#6a3aa0' }),
  ...[['pride', 'Prideful', 'หยิ่งทะนง', { def: 1.3, atk: 1.1 }, '#ffd24a'], ['greed', 'Avaricious', 'โลภมาก', { hp: 1.1 }, '#e8c030'], ['lust', 'Lustful', 'ราคะ', { spd: 1.15 }, '#ff5fa8'], ['envy', 'Envious', 'ริษยา', { atk: 1.15, def: 1.15 }, '#4fd08a'], ['gluttony', 'Gluttonous', 'ตะกละ', { hp: 1.5, spd: 0.85 }, '#c27a3a'], ['wrath', 'Wrathful', 'โกรธา', { atk: 1.5 }, '#ff3a3a'], ['sloth', 'Slothful', 'เกียจคร้าน', { hp: 1.4, spd: 0.7 }, '#8aa0c0']]
    .map(([s, en, th, st, tint]) => M(`sin_${s}`, en, th, 'sin', 25, 0.012, { sin: s, stats: st, dropMult: 2, expMult: 2, tint, drops: [{ id: 'misc_sin_shard', chance: 0.4 }] })),
  M('corrupted', 'Corrupted', 'แปดเปื้อน', 'corrupted', 30, 0.02, { stats: { atk: 1.35, hp: 1.35, def: 1.1 }, dropMult: 2, expMult: 2, tint: '#7a2a8a', skillAdd: 'corruption_aura' }),
  M('ancient', 'Ancient', 'โบราณ', 'ancient', 40, 0.012, { stats: { hp: 2, atk: 1.4, def: 1.4, size: 1.2 }, dropMult: 2.5, expMult: 3, tint: '#c8b080', rarityBoost: 1 }),
  M('mythic', 'Mythic', 'ตำนาน', 'mythic', 60, 0.004, { stats: { hp: 3, atk: 1.8, def: 1.6, size: 1.3 }, dropMult: 4, expMult: 6, tint: '#ff4d6a', rarityBoost: 2, multiStage: 3 }),
  M('doppelganger', 'Doppelganger', 'ร่างเลียนแบบ', 'hidden', 15, 0.003, { stats: { hp: 1.5 }, dropMult: 3, expMult: 3, tint: '#cfd8ff', hidden: true, trigger: 'kill-without-damage', triggerKills: 12, triggerCooldown: 120, skillCount: 3, rarityBoost: 1,
    drops: [{ tag: 'equipment', chance: 0.7, fixed: true }, { tag: 'equipment', chance: 0.25, fixed: true }, { id: 'misc_sin_shard', chance: 1, min: 1, max: 3, fixed: true }] }),
  M('splitting', 'Splitting', 'แยกร่าง', 'random', 12, 0.02, { stats: { hp: 0.8 }, dropMult: 1.2, expMult: 1.5, tint: '#a0e0ff', multiStage: 2, skillAdd: 'split_on_death' }),
];

// ---------------- WP2: unique / rare monsters, boss tiers, boss affixes, hidden final forms ----------------
// One named unique wanderer per biome (rare-spawn timer in game/spawn.js). Built from the biome's champion template, then made
// tougher and given a guaranteed equipment roll. They live in MONSTER_BY_ID (spawnable by id) but NOT in MONSTERS/ALL_MONSTERS
// so map pools, cards and the 88-monster roster are unchanged.
const UNIQUE_ROWS = {
  forest: ['Old Greymane', 'เกรย์เมนเฒ่า'], coast: ['Saltmaw the Drowner', 'ซอลต์มอว์ผู้จมน้ำ'], cave: ['Gloomweaver Skrith', 'สกริธผู้ถักความมืด'],
  desert: ['Dunescourge Kha-Ren', 'คา-เรนภัยทราย'], swamp: ['Mother Rotbloom', 'แม่รอตบลูม'], snow: ['Whitefang Hrimnir', 'ฮริมเนียร์เขี้ยวขาว'],
  ruins: ['Warden Eternal', 'ผู้พิทักษ์นิรันดร์'], crypt: ['Gravelord Ashmund', 'เจ้าสุสานแอชมันด์'], volcano: ['Cinderheart Vulkar', 'วัลการ์หัวใจเถ้า'],
  hell: ['Torment Prince Zagrul', 'เจ้าชายทรมานซาครูล'], heaven: ['Shattered Choirmaster', 'ผู้คุมคณะขับร้องผู้แตกสลาย'],
};
export const UNIQUE_MONSTERS = Object.entries(UNIQUE_ROWS).map(([biome, [en, th]]) => {
  const rows = ROWS[biome], [lo, hi] = BIOME_LEVELS[biome];
  const base = buildMonster(rows[6], Math.min(hi, Math.round(lo + (hi - lo) * 0.6)), 'champion');
  const hue = (HUE[base.element] ?? 0);
  return { ...base, id: `uniq_${biome}`, name: L(en, th), unique: true, rank: 'champion', hp: Math.round(base.hp * 2.4), atk: Math.round(base.atk * 1.25), def: Math.round(base.def * 1.2),
    exp: base.exp * 3, gold: base.gold * 4, size: Math.round(base.size * 1.25), aggro: 200, biome,
    look: { ...base.look, palette: palette5(hue, 0.8) },
    drops: [...base.drops.filter(d => d.id && !d.id.startsWith('card_')), { tag: 'equipment', chance: 1 }, { tag: 'equipment', chance: 0.35 }, { id: 'misc_sin_shard', chance: 0.8, min: 1, max: 3 }] };
});
for (const u of UNIQUE_MONSTERS) MONSTER_BY_ID[u.id] = u;

// Boss difficulty tiers: scale + affix count + loot multipliers (consumed through the pseudo-mutation game.kill already reads).
export const BOSS_TIERS = [
  { id: 'normal', name: L('Normal', 'ปกติ'), hp: 1, atk: 1, windup: 1, affixes: 0, dropMult: 1, expMult: 1, rarityBoost: 0, tint: null },
  { id: 'ascended', name: L('Ascended', 'ผงาดขึ้น'), hp: 1.7, atk: 1.2, windup: 0.95, affixes: 1, dropMult: 1.6, expMult: 1.6, rarityBoost: 0.5, tint: '#8fd0ff' },
  { id: 'nightmare', name: L('Nightmare', 'ฝันร้าย'), hp: 2.8, atk: 1.45, windup: 0.9, affixes: 2, dropMult: 2.4, expMult: 2.5, rarityBoost: 1, tint: '#b45cff' },
  { id: 'mythic', name: L('Mythic', 'ตำนาน'), hp: 4.4, atk: 1.8, windup: 0.85, affixes: 3, dropMult: 3.6, expMult: 4, rarityBoost: 2, tint: '#ff4d6a' },
];
// Affixes change mechanics, not just numbers. Behaviour is implemented in game/monsters.js (tickAffixes).
export const BOSS_AFFIXES = [
  { id: 'bulwark', name: L('Bulwark', 'เกราะหนา'), desc: L('Raises a damage shield every 18s.', 'สร้างเกราะดูดซับความเสียหายทุก 18 วินาที') },
  { id: 'regenerating', name: L('Regenerating', 'ฟื้นฟู'), desc: L('Heals while not being hit.', 'ฟื้นพลังชีวิตเมื่อไม่ถูกโจมตี') },
  { id: 'summoner', name: L('Summoner', 'ผู้เรียกบริวาร'), desc: L('Calls minions every 25s.', 'เรียกบริวารทุก 25 วินาที') },
  { id: 'thorned', name: L('Thorned', 'หนามสะท้อน'), desc: L('Reflects damage to close-range attackers.', 'สะท้อนความเสียหายใส่ผู้โจมตีระยะประชิด') },
  { id: 'frenzied', name: L('Frenzied', 'คลั่ง'), desc: L('Attacks faster below half health.', 'โจมตีเร็วขึ้นเมื่อเลือดต่ำกว่าครึ่ง') },
  { id: 'arcing', name: L('Arcing', 'พลังแตกกระจาย'), desc: L('Every attack also fires a projectile ring.', 'ทุกการโจมตียังยิงกระสุนเป็นวงแหวน') },
  { id: 'volatile', name: L('Volatile', 'ระเบิดง่าย'), desc: L('Detonates on each phase change.', 'ระเบิดทุกครั้งที่เปลี่ยนเฟส') },
];
// Hidden final forms (5 bosses). cond.parts: break N parts before the boss drops under 30%; cond.dodges: land N perfect dodges.
const HIDDEN_ROWS = {
  bone_king: [{ parts: 2 }, 'Mortuus Reborn: The Hollow Crown', 'มอร์ทัสคืนชีพ: มงกุฎกลวง', 'A crown that was never broken may yet be lit.', 'มงกุฎที่ไม่เคยแตกยังอาจลุกโชนอีกครั้ง'],
  ignarok: [{ parts: 2 }, 'Ignarok Unbound: Heart of the World', 'อิกนารอกไร้พันธนาการ: หัวใจแห่งโลก', 'Sever the wings and the core, and the volcano wakes.', 'ตัดปีกและแกนกลาง ภูเขาไฟจะตื่น'],
  baalzeth: [{ dodges: 3 }, 'Baalzeth Ascendant: The Sin Within', 'บาอัลเซธผงาด: บาปภายใน', 'He tests those who flaunt his strikes.', 'เขาทดสอบผู้ที่หลบการโจมตีได้อย่างงดงาม'],
  fallen_seraph: [{ dodges: 3 }, 'Auriel Redeemed: Last Light', 'อูริเอลผู้ไถ่บาป: แสงสุดท้าย', 'Grace answers those who dance with judgment.', 'พระคุณตอบแทนผู้ร่ายรำท่ามกลางคำพิพากษา'],
  demiurge: [{ parts: 2 }, 'Demiurge, Unmade: The First Word', 'ดีมีเออร์จผู้ถูกลบ: ถ้อยคำแรก', 'Break the crown and the heart; hear the world begin again.', 'ทำลายมงกุฎและหัวใจ แล้วฟังโลกเริ่มต้นใหม่'],
};
for (const b of BOSSES) {
  const h = HIDDEN_ROWS[b.id]; if (!h) continue; const last = b.phases[b.phases.length - 1];
  b.hidden = { cond: h[0], hint: L(h[3], h[4]), reviveHp: 0.3, hpPct: 10,
    phase: { hpPct: 10, hidden: true, enrage: true, name: L(h[1], h[2]), attacks: last.attacks.map((a, i) => ({ ...a, id: a.id + '_final', dmg: Math.round(a.dmg * 1.3 * 100) / 100, windup: Math.max(0.5, a.windup - 0.1), cd: Math.max(2.2, a.cd - 1), ...(i === 0 ? { kind: 'summon', tele: 'circle', count: 3 } : {}) })) } };
}
export const HIDDEN_BOSSES = BOSSES.filter(b => b.hidden).map(b => b.id);
