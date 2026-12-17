/* systems/ending.js — the Fall of God ending: story pages, one epilogue per Sin, credits (pure data + helpers, no DOM, JSON-safe).
 * GDD s.2 leaves the conclusion open and s.25 forbids New Game+, so the ending is a *milestone*: it plays once when Demiurge falls
 * (and can be replayed from Ascension), then the character keeps playing: Paragon, Prestige, Mastery, Boss Challenges, dungeon tiers.
 *   ENDING_SINS                 the 7 sin ids
 *   endingPages(sin, o)         -> [{h:{en,th}, p:{en,th}}]  prologue + the sin epilogue (+ the secret page when o.hidden)
 *   endingTitle(sin, o)         -> {en,th}  the name of the ending reached
 *   endingStats(char, flags)    -> [{k:{en,th}, v:string}] summary lines for the last screen
 *   recordEnding(flags, sin, info) -> true when this is the first time this sin's ending was recorded
 *   endingsSeen(flags)          -> number of distinct sin endings recorded on this character
 *   CREDITS                     -> [{h:{en,th}, lines:[{en,th}|string]}]
 */
const L = (en, th) => ({ en, th });
export const ENDING_SINS = ['pride', 'greed', 'lust', 'envy', 'gluttony', 'wrath', 'sloth'];
export const FINAL_BOSS = 'demiurge';

/** story pages shared by every ending (before the sin epilogue) */
export const COMMON_PAGES = [
  { h: L('THE CROWN BREAKS', 'มงกุฎแตกสลาย'), p: L('Demiurge, the Creator, kneels on a throne that was never meant to bear a ruler. The Crown of Dawn cracks, and the light that made the world drains out of the sky like water out of a dropped cup.', 'ดีมีเออร์จ ผู้สร้าง คุกเข่าบนบัลลังก์ที่ไม่เคยถูกสร้างมาให้มีผู้ครอง มงกุฎแห่งรุ่งอรุณร้าวราน และแสงที่หล่อหลอมโลกก็ไหลออกจากท้องฟ้าเหมือนน้ำจากถ้วยที่ตกแตก') },
  { h: L('"I MADE YOU TO SERVE."', '"ข้าสร้างเจ้ามาเพื่อรับใช้"') , p: L('"And you used the sins I hated to unmake me," he whispers. "Then perhaps I made you well." The Heart of Creation goes quiet. Baalzeth\'s fires gutter out below. Auriel, the fallen seraph, sings one last note and is gone.', '"เจ้าใช้บาปที่ข้าเกลียดมาล้มข้า" เขากระซิบ "บางทีข้าอาจสร้างเจ้าได้ดีแล้ว" หัวใจแห่งการสร้างเงียบลง ไฟของบาอัลเซธมอดดับเบื้องล่าง และอูริเอล เสราฟที่ร่วงหล่น ขับขานโน้ตสุดท้ายแล้วจากไป') },
];

/** one epilogue per sin: title, and a page in the voice of that sin */
export const SIN_ENDINGS = {
  pride: { title: L('The Unbowed Throne', 'บัลลังก์ผู้ไม่ก้มหัว'), h: L('PRIDE: THE UNBOWED', 'ความหยิ่งทะนง: ผู้ไม่ก้มหัว'),
    p: L('You look at the empty throne and do not sit. Kings will ask why. You will say that a head that never bowed to God has no need to be crowned by men. Statues of you rise in every town of the fallen sky; you have them taken down, one by one, and the world finally learns that pride can be a spine instead of a crown.', 'คุณมองบัลลังก์ว่างเปล่าและไม่นั่งลง เหล่ากษัตริย์จะถามว่าเพราะเหตุใด คุณจะตอบว่าศีรษะที่ไม่เคยก้มให้พระเจ้า ไม่จำเป็นต้องให้มนุษย์สวมมงกุฎ รูปปั้นของคุณผุดขึ้นในทุกเมืองของท้องฟ้าที่ล่มสลาย คุณสั่งรื้อมันทีละตัว และโลกก็ได้เรียนรู้ว่าความหยิ่งทะนงเป็นกระดูกสันหลังได้ ไม่ใช่แค่มงกุฎ') },
  greed: { title: L('The Open Vault', 'คลังที่เปิดกว้าง'), h: L('GREED: THE OPEN VAULT', 'ความโลภ: คลังที่เปิดกว้าง'),
    p: L('The treasury of heaven has no door now. You carry out what you can, and then, to your own surprise, you stop counting. Gold buys bread for a continent of the hungry; the rest buys a bell for the harbor town the kraken drowned. Greed wanted everything, and for one morning everything was enough.', 'คลังสมบัติแห่งสวรรค์ไร้ประตูแล้ว คุณขนออกไปเท่าที่ขนได้ แล้วเหนือความคาดหมายของตัวเอง คุณหยุดนับ ทองคำซื้อขนมปังให้ทั้งทวีปที่หิวโหย ที่เหลือซื้อระฆังให้เมืองท่าที่ถูกคราเคนจมลง ความโลภต้องการทุกสิ่ง และเพียงเช้าเดียว ทุกสิ่งก็เพียงพอ') },
  lust: { title: L('The Wanting Heart', 'หัวใจที่โหยหา'), h: L('LUST: THE WANTING HEART', 'ราคะ: หัวใจที่โหยหา'),
    p: L('God made the world to be obeyed, never to be wanted. You want it: the salt wind, the bitter wine, every face that ever looked at you and meant it. The sky heals slowly around your desire. Where gods demanded worship, you ask only to be near, and the world, startled, says yes.', 'พระเจ้าสร้างโลกเพื่อให้เชื่อฟัง ไม่เคยเพื่อให้ถูกปรารถนา คุณปรารถนามัน ทั้งลมเค็ม ไวน์ขม และทุกใบหน้าที่เคยมองคุณอย่างจริงใจ ท้องฟ้าสมานตัวช้าๆ รอบความปรารถนาของคุณ ที่ซึ่งเหล่าเทพเรียกร้องการบูชา คุณขอเพียงได้อยู่ใกล้ และโลกที่ตกใจก็ตอบรับ') },
  envy: { title: L('The Borrowed Crown', 'มงกุฎที่ยืมมา'), h: L('ENVY: THE BORROWED CROWN', 'ความริษยา: มงกุฎที่ยืมมา'),
    p: L('You envied the Creator his making. Now the throne is yours for the taking, and you see what he envied in return: the ones who simply lived. You leave the crown where it fell, learn the names of the smiths and the bakers of the town, and begin, clumsily, to make small things of your own.', 'คุณริษยาผู้สร้างที่สร้างได้ บัดนี้บัลลังก์พร้อมให้คุณครอบครอง และคุณเห็นสิ่งที่เขาริษยาตอบ นั่นคือผู้ที่เพียงแค่มีชีวิตอยู่ คุณปล่อยมงกุฎไว้ที่มันตก เรียนรู้ชื่อของช่างตีเหล็กและคนทำขนมปังในเมือง และเริ่มสร้างสิ่งเล็กๆ ของตัวเองอย่างงุ่มง่าม') },
  gluttony: { title: L('The Last Feast', 'งานเลี้ยงสุดท้าย'), h: L('GLUTTONY: THE LAST FEAST', 'ความตะกละ: งานเลี้ยงสุดท้าย'),
    p: L('You have devoured gods, and you are, absurdly, still hungry. So you set a table on the shattered stair and invite everyone: soldiers, demons, the guildmaster who never smiles. The Creator never once shared a meal with what he made. Tonight the world eats together, and nobody asks who won.', 'คุณกลืนกินเหล่าเทพ และยังคงหิวอย่างน่าขัน คุณจึงตั้งโต๊ะบนบันไดแตกร้าวและเชิญทุกคน ทั้งทหาร ปีศาจ และกิลด์มาสเตอร์ผู้ไม่เคยยิ้ม ผู้สร้างไม่เคยร่วมโต๊ะกับสิ่งที่ตนสร้างสักครั้ง คืนนี้โลกกินด้วยกัน และไม่มีใครถามว่าใครชนะ') },
  wrath: { title: L('The Quiet After', 'ความเงียบหลังพายุ'), h: L('WRATH: THE QUIET AFTER', 'ความโกรธ: ความเงียบหลังพายุ'),
    p: L('Your hands are still shaking, and for the first time there is nothing left to strike. The fury that carried you across the burning world has nowhere to go. You sit in the ashes and listen to the silence a god leaves behind. Slowly you understand it was never rage that you had been carrying. It was grief.', 'มือของคุณยังสั่น และเป็นครั้งแรกที่ไม่มีสิ่งใดให้ฟาด ความเดือดดาลที่พาคุณข้ามโลกที่ลุกไหม้ไม่มีที่ไป คุณนั่งในเถ้าถ่านและฟังความเงียบที่พระเจ้าทิ้งไว้ ค่อยๆ เข้าใจว่าสิ่งที่คุณแบกมาไม่เคยเป็นความโกรธ แต่เป็นความโศกเศร้า') },
  sloth: { title: L('The Long Rest', 'การพักผ่อนอันยาวนาน'), h: L('SLOTH: THE LONG REST', 'ความเกียจคร้าน: การพักผ่อนอันยาวนาน'),
    p: L('The Creator never rested; that was his whole mistake. You lie down in the ruined firmament and watch the first stars come back, one at a time, in no hurry at all. The world will mend. Not today. Tomorrow, maybe, or the day after, and until then there is nothing you must do.', 'ผู้สร้างไม่เคยพักผ่อน นั่นคือความผิดพลาดทั้งหมดของเขา คุณนอนลงบนฟากฟ้าที่พังทลายและมองดาวดวงแรกๆ กลับมาทีละดวงโดยไม่รีบร้อน โลกจะสมานตัว ไม่ใช่วันนี้ พรุ่งนี้ หรือมะรืน และจนกว่าจะถึงตอนนั้นก็ไม่มีสิ่งใดที่คุณต้องทำ') },
};
/** the secret page: the Demiurge hidden form (Unmade: The First Word) was defeated */
export const HIDDEN_PAGE = { h: L('THE FIRST WORD', 'ถ้อยคำแรก'), p: L('Before the silence closes, you hear it: the word the world was spoken with. It is not a command. It is a name, and it is yours. You were never made to serve. You were asked to begin.', 'ก่อนความเงียบจะปิดลง คุณได้ยินมัน ถ้อยคำที่ใช้เอ่ยโลกขึ้นมา มันไม่ใช่คำสั่ง มันเป็นชื่อ และเป็นชื่อของคุณ คุณไม่เคยถูกสร้างมาเพื่อรับใช้ คุณถูกขอให้เริ่มต้น') };
export const AFTERWORD = { h: L('THE WORLD GOES ON', 'โลกยังดำเนินต่อไป'), p: L('The ending is only a door. The sky is still broken, the vaults are still locked, and the old bosses will rise again for anyone with the nerve. Paragon, Prestige and Mastery wait on the other side.', 'ตอนจบเป็นเพียงประตู ท้องฟ้ายังแตกร้าว คลังสมบัติยังปิดสนิท และเหล่าบอสเก่าจะลุกขึ้นอีกครั้งเพื่อผู้ที่กล้าพอ พารากอน เพรสทีจ และมาสเตอรีรออยู่อีกฟากหนึ่ง') };

export function endingTitle(sin, o = {}) { const e = SIN_ENDINGS[sin] || SIN_ENDINGS.wrath; return o.hidden ? L(e.title.en + ' (True)', e.title.th + ' (แท้จริง)') : e.title; }
export function endingPages(sin, o = {}) {
  const e = SIN_ENDINGS[sin] || SIN_ENDINGS.wrath; const pages = COMMON_PAGES.slice(); pages.push({ h: e.h, p: e.p, sin });
  if (o.hidden) pages.push(HIDDEN_PAGE); pages.push(AFTERWORD); return pages;
}
const fmtTime = s => { s = Math.max(0, Math.round(s || 0)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return h + 'h ' + String(m).padStart(2, '0') + 'm'; };
export function endingStats(char, flags = {}, o = {}) {
  const c = char || {}; const f = flags || {};
  return [
    { k: L('Level', 'เลเวล'), v: String(c.lvl || 1) + (c.paragon?.lvl ? ' (+' + c.paragon.lvl + ')' : '') },
    { k: L('Play time', 'เวลาเล่น'), v: fmtTime(c.playtime) },
    { k: L('Bosses defeated', 'บอสที่สังหาร'), v: String(f.boss_total || 0) },
    { k: L('Hidden forms', 'ร่างซ่อนเร้น'), v: String(Object.keys(c.codex || {}).filter(k => k.startsWith('boss_secret:')).length) + '/5' },
    { k: L('Deaths', 'ตาย'), v: String(o.deaths != null ? o.deaths : 0) },
    { k: L('Endings found', 'ตอนจบที่พบ'), v: endingsSeen(f) + '/7' },
  ];
}
/** flags.endings = { [sin]: { t, lvl, hidden } }; returns true if the entry is new (or upgraded to the hidden/true variant) */
export function recordEnding(flags, sin, info = {}) {
  if (!flags || !ENDING_SINS.includes(sin)) return false; const e = flags.endings || (flags.endings = {}); const had = e[sin];
  if (!had) { e[sin] = { t: info.t || 0, lvl: info.lvl || 0, hidden: !!info.hidden }; flags.ending = sin; return true; }
  if (info.hidden && !had.hidden) { had.hidden = true; return true; } return false;
}
export const endingsSeen = flags => Object.keys((flags && flags.endings) || {}).filter(k => ENDING_SINS.includes(k)).length;

export const CREDITS = [
  { h: L('DIVINE SINS', 'DIVINE SINS'), lines: [L('The Fall of God', 'การล่มสลายของพระเจ้า')] },
  { h: L('You', 'คุณ'), lines: [L('The one who carried a sin to the throne of God', 'ผู้แบกบาปไปยังบัลลังก์ของพระเจ้า')] },
  { h: L('The Fallen', 'ผู้ล่มสลาย'), lines: ['Verdant Warden Oakheart', 'Leviathan Kraken Thalassor', 'Crystal Matriarch Vyrsha', 'Pharaoh Amunhotep the Sunless', 'Nine-Maw Hydra Nyxhydra', 'Frost Colossus Jotnar', 'Archmage Zerathul the Mad', 'Bone King Mortuus', 'Ignarok, Heart of Magma', 'Archdemon Baalzeth', 'Seraph Auriel the Fallen', 'Demiurge, God Fallen'] },
  { h: L('The Seven', 'บาปทั้งเจ็ด'), lines: [L('Pride, Greed, Lust, Envy, Gluttony, Wrath, Sloth', 'ความหยิ่งทะนง ความโลภ ราคะ ความริษยา ความตะกละ ความโกรธ ความเกียจคร้าน')] },
  { h: L('Game Design and Systems', 'ออกแบบเกมและระบบ'), lines: [L('Six classes, seven sins, three hundred skills, one fallen sky', 'หกอาชีพ เจ็ดบาป สามร้อยสกิล และฟ้าที่ล่มสลายหนึ่งผืน')] },
  { h: L('Art, Audio and Worlds', 'ภาพ เสียง และโลก'), lines: [L('Every sprite, tile, sound and song drawn and synthesised in code', 'ทุกสไปรต์ กระเบื้อง เสียง และเพลง วาดและสังเคราะห์ด้วยโค้ด')] },
  { h: L('Thank you for playing', 'ขอบคุณที่เล่น'), lines: [L('The world goes on. So do you.', 'โลกยังดำเนินต่อ และคุณก็เช่นกัน')] },
];
