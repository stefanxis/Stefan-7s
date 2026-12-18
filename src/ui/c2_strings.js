// EN + TH strings for the concept-art UI pass (systems 15-28). Merged over the main table by wrapC2I18n(game).
export const C2 = {};
const add = rows => { for (const [k, en, th] of rows) C2[k] = { en, th }; };
const bi = (en, th) => ({ en: en + ' // ' + th, th: en + ' // ' + th });
// bilingual window titles (same in both languages, like the concept art)
const TITLES = {
  'c2.t.hunter': ['MONSTER HUNTING & BOUNTY SYSTEM', 'ระบบล่ามอนสเตอร์และค่าหัว'],
  'c2.t.dungeonEntry': ['DUNGEON EXPLORATION & PROCEDURAL GENERATION', 'ดันเจี้ยนและการสุ่มห้อง'],
  'c2.t.bossChallenge': ['BOSS FIGHT & PART DESTRUCTION', 'บอสและการทำลายชิ้นส่วน'],
  'c2.t.world': ['WORLD SIMULATION & WORLD EVENTS', 'ระบบจำลองโลกและกิจกรรมโลก'],
  'c2.t.mercenary': ['MERCENARY SYSTEM', 'ระบบทหารรับจ้าง (ผู้ช่วยต่อสู้)'],
  'c2.t.merccmd': ['MERCENARY SYSTEM: ORDERS & GEAR', 'ระบบทหารรับจ้าง: คำสั่งและอุปกรณ์'],
  'c2.t.ascension': ['ENDGAME CHALLENGE & SIN AWAKENING', 'ระบบท้ายเกมและการตื่นรู้แห่งบาป'],
  'c2.t.guild': ['AI GUILDS & GUILD WAR SYSTEM', 'ระบบกิลด์และสงครามกิลด์ AI'],
  'c2.t.arena': ['PVP ARENA WITH AI', 'ระบบประลอง PvP และอันดับแรงก์'],
  'c2.t.ladder': ['ARENA RANKINGS', 'อันดับสังเวียน'],
  'c2.t.quests': ['QUESTS, ACHIEVEMENTS & CODEX', 'เควสต์ ความสำเร็จ และบันทึกคลังข้อมูล'],
  'c2.t.codex': ['QUESTS, ACHIEVEMENTS & CODEX', 'เควสต์ ความสำเร็จ และบันทึกคลังข้อมูล'],
  'c2.t.menu': ['SAVE/LOAD, CHARACTER SLOTS & DEATH PENALTY', 'ระบบบันทึก ช่องตัวละคร และการตาย'],
  'c2.t.death': ['YOU DIED', 'คุณเสียชีวิต'],
  'c2.t.admin': ['ADMIN MENU & DEV TOOLS (/gm0123)', 'เมนูผู้ดูแลระบบและเครื่องมือ QA'],
  'c2.t.settings': ['GAME SETTINGS, LOCALIZATION & ACCESSIBILITY', 'การตั้งค่า ภาษา และการเข้าถึง'],
};
for (const k in TITLES) C2[k] = bi(...TITLES[k]);
add([
  ['p6.textSize', 'UI text size', 'ขนาดตัวอักษร UI'],
  ['p6.lowEnd', 'Low-end device mode', 'โหมดเครื่องสเปกต่ำ'], ['p6.lowEndNote', 'Reduces particles, lighting and frame rate.', 'ลดพาร์ติเคิล แสง และเฟรมเรต'],
  ['p6.reduceFlash', 'Reduce flashes & particles', 'ลดแสงวาบและพาร์ติเคิล'], ['p6.reduceFlashNote', 'Helps light sensitivity.', 'ช่วยผู้ไวต่อแสง'],
  ['p6.teleContrast', 'Attack telegraph contrast', 'ความคมชัดของเขตโจมตี'], ['p6.teleContrastNote', 'High-contrast red zones with white edges.', 'โซนแดงเข้มพร้อมขอบขาว'],
]);
add([
  ['p6.vivid', 'Vivid colors', 'สีสดใส'], ['err.full', 'Bag is full', 'กระเป๋าเต็ม'], ['ui.unequip', 'Unequip', 'ถอดออก'], ['ui.noGold', 'Not enough gold', 'เงินไม่พอ'],
  ['element.fire', 'Fire', 'ไฟ'], ['element.ice', 'Ice', 'น้ำแข็ง'], ['element.lightning', 'Lightning', 'สายฟ้า'], ['element.poison', 'Poison', 'พิษ'], ['element.holy', 'Holy', 'ศักดิ์สิทธิ์'], ['element.dark', 'Dark', 'ความมืด'],
  ['element.physical', 'Physical', 'กายภาพ'], ['element.earth', 'Earth', 'ดิน'], ['element.wind', 'Wind', 'ลม'], ['element.arcane', 'Arcane', 'อาร์เคน'], ['element.water', 'Water', 'น้ำ'], ['element.blood', 'Blood', 'เลือด'],
]);
/** Wrap game.i18n so C2 keys resolve (idempotent). */
export function wrapC2I18n(g) {
  if (g._c2i || !g.i18n) return; g._c2i = true; const old = g.i18n;
  g.i18n = (k, lang, v) => { const e = C2[k]; if (!e) return old(k, lang, v); let s = e[lang] || e.en; if (v) for (const x in v) s = s.replace('{' + x + '}', v[x]); return s; };
}
