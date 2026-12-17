// EN + TH strings for the WP3 world/dungeon/endgame features. Merged at runtime over the main string table by wrapI18n(game).
export const WP3 = {};
const add = rows => { for (const [k, en, th] of rows) WP3[k] = { en, th }; };
add([
  // gates + danger warnings
  ['gate.locked', 'Locked', 'ถูกล็อก'], ['gate.lockedTitle', 'The way is sealed', 'ทางนี้ถูกผนึก'], ['gate.lvl', 'reach level {n}', 'ถึงเลเวล {n}'], ['gate.quest', 'accept quest: {n}', 'รับเควสต์: {n}'],
  ['gate.event', 'world event: {n}', 'อีเวนต์โลก: {n}'], ['gate.boss', 'defeat {n}', 'พิชิต {n}'],
  ['danger.caution', 'Caution: {map} is recommended for Lv {rec}. You are Lv {lvl}. Enter anyway?', 'ระวัง: {map} เหมาะกับเลเวล {rec} คุณเลเวล {lvl} จะเข้าต่อหรือไม่?'],
  ['danger.deadly', 'DEADLY ZONE: {map} is recommended for Lv {rec}. You are Lv {lvl} and will likely die. Enter anyway?', 'เขตอันตรายถึงชีวิต: {map} เหมาะกับเลเวล {rec} คุณเลเวล {lvl} มีโอกาสตายสูง จะเข้าต่อหรือไม่?'],
  ['event.blood-moon', 'Blood Moon', 'จันทร์โลหิต'], ['event.merchant-caravan', 'Merchant Caravan', 'ขบวนพ่อค้า'], ['event.monster-invasion', 'Monster Invasion', 'มอนสเตอร์บุก'], ['event.treasure-rain', 'Treasure Rain', 'ฝนสมบัติ'],
  ['event.plague', 'Plague', 'โรคระบาด'], ['event.festival', 'Festival', 'เทศกาล'], ['event.meteor-fall', 'Meteor Fall', 'อุกกาบาตตก'], ['event.demon-portal', 'Demon Portal', 'ประตูปีศาจ'],
  ['event.guild-tournament', 'Guild Tournament', 'ศึกกิลด์'], ['event.eclipse', 'Eclipse', 'สุริยุปราคา'], ['event.harvest-bounty', 'Harvest Bounty', 'ผลผลิตล้นเหลือ'], ['event.boss-awakening', 'Boss Awakening', 'บอสตื่น'],
  // hazards
  ['hz.title', 'Hazard', 'อันตราย'], ['hz.dodged', 'DODGED', 'หลบได้'],
  // rules and run
  ['rule.noHealText', 'No healing', 'ฟื้นฟูไม่ได้'], ['rule.noPotionText', 'Potions are forbidden here', 'ห้ามใช้ยาที่นี่'], ['rule.collapse60', 'The dungeon trembles. 60 seconds left!', 'ดันเจี้ยนสั่นสะเทือน เหลือ 60 วินาที!'],
  ['rule.collapsed', 'THE DUNGEON COLLAPSES! Get out or defeat the boss!', 'ดันเจี้ยนถล่ม! รีบหนีหรือพิชิตบอส!'], ['rule.broodHatch', 'The brood hatches!', 'ฝูงฟักตัว!'], ['rule.wraiths', 'Wraiths rise!', 'วิญญาณผุดขึ้น!'], ['rule.collapseIn', 'Collapse in', 'ถล่มใน'],
  ['run.failed', 'Run failed', 'ภารกิจล้มเหลว'], ['run.fail.time', 'Time ran out', 'เวลาหมด'], ['run.30s', '30 seconds left!', 'เหลือ 30 วินาที!'], ['run.time', 'Time', 'เวลา'],
  ['affix.warded', 'The boss renews its ward!', 'บอสสร้างเกราะใหม่!'],
  ['cp.reached', 'Checkpoint reached', 'ถึงจุดเช็คพอยต์'], ['cp.respawn', 'Respawned at checkpoint', 'เกิดใหม่ที่เช็คพอยต์'], ['cp.revives', 'Revives left: {n}', 'เกิดใหม่ได้อีก: {n}'],
  ['death.respawn.cp', 'Respawn at checkpoint', 'เกิดใหม่ที่เช็คพอยต์'],
  ['endless.floor', 'Floor {n}', 'ชั้น {n}'], ['endless.floorClear', 'Floor {n} cleared', 'ผ่านชั้น {n}'], ['endless.stairs', 'Take the stairs near the boss room.', 'ใช้บันไดใกล้ห้องบอส'],
  ['dg.chainDone', 'The mini boss chain is broken. The boss door can open.', 'โซ่มินิบอสถูกทำลาย ประตูบอสเปิดได้'], ['dg.chainLocked', 'The boss door resists: {n} mini boss(es) still alive.', 'ประตูบอสยังไม่เปิด: มินิบอสเหลือ {n} ตัว'],
  ['dg.chainHud', 'Mini bosses left: {n}', 'มินิบอสที่เหลือ: {n}'],
  ['dg.secretDone', 'The hidden guardian falls!', 'ผู้พิทักษ์ลับล้มลง!'], ['dg.secretRewards', 'Hidden chamber rewards', 'รางวัลห้องลับ'],
  ['dg.sealOpen', 'A hidden wall crumbles open', 'กำแพงลับพังเปิดออก'], ['dg.sealPuzzle', 'A sealed wall hums. Solve a rune puzzle to open it.', 'กำแพงผนึกสั่นไหว ไขปริศนารูนเพื่อเปิด'], ['dg.sealKey', 'A sealed wall hums. The boss key may open it.', 'กำแพงผนึกสั่นไหว กุญแจบอสอาจเปิดได้'],
  ['boss.allies', 'Allies', 'พันธมิตร'], ['boss.firstKill', 'FIRST KILL!', 'พิชิตครั้งแรก!'],
  ['prestige.done', 'Prestige {n} reached', 'เพรสทีจ {n}'],
  // dungeon entry window
  ['win.dungeonEntry', 'Dungeon Entry', 'เข้าดันเจี้ยน'], ['entry.denied', 'Cannot enter', 'เข้าไม่ได้'], ['entry.mode', 'Mode', 'โหมด'], ['entry.diff', 'Difficulty', 'ความยาก'], ['entry.mods', 'Modifiers', 'ม็อดเดอร์'], ['entry.rules', 'Dungeon rules', 'กฎของดันเจี้ยน'],
  ['entry.hazard', 'Hazard', 'อันตรายพื้นที่'], ['entry.boss', 'Boss', 'บอส'], ['entry.rec', 'Recommended level', 'เลเวลแนะนำ'], ['entry.you', 'You', 'คุณ'], ['entry.reward', 'Reward multiplier', 'ตัวคูณรางวัล'], ['entry.enter', 'Enter dungeon', 'เข้าดันเจี้ยน'], ['entry.cancel', 'Cancel', 'ยกเลิก'],
  ['entry.monsterBuff', 'Monsters', 'มอนสเตอร์'], ['entry.affixes', 'Boss affixes', 'แอฟฟิกซ์บอส'], ['entry.forced', 'forced', 'บังคับ'], ['entry.best', 'Best clear', 'เคลียร์ที่ดีที่สุด'], ['entry.endlessBest', 'Deepest floor', 'ชั้นลึกสุด'], ['entry.timeLimit', 'Time limit', 'เวลาจำกัด'],
  ['entry.hp', 'HP', 'เลือด'], ['entry.atk', 'DMG', 'ดาเมจ'], ['entry.reqLvl', 'Requires Lv {n}', 'ต้องเลเวล {n}'], ['entry.warnUnder', 'WARNING: you are under-leveled for this dungeon.', 'คำเตือน: เลเวลของคุณต่ำกว่าที่ดันเจี้ยนนี้ต้องการ'],
  ['entry.warnNoPotion', 'WARNING: no potions and you are not at the recommended level.', 'คำเตือน: ห้ามใช้ยาและเลเวลต่ำกว่าที่แนะนำ'], ['entry.none', 'None', 'ไม่มี'], ['entry.maxMods', 'Max modifiers for this difficulty: {n}', 'ม็อดเดอร์สูงสุดของความยากนี้: {n}'],
  // results
  ['win.bossResult', 'Boss Result', 'ผลการสู้บอส'], ['win.dungeonResult', 'Dungeon Cleared', 'ผ่านดันเจี้ยน'], ['res.grade', 'Grade', 'เกรด'], ['res.score', 'Score', 'คะแนน'], ['res.time', 'Kill time', 'เวลาที่ใช้'], ['res.par', 'Par', 'เวลามาตรฐาน'],
  ['res.contrib', 'Contribution', 'การมีส่วนร่วม'], ['res.dmg', 'Damage', 'ดาเมจ'], ['res.heal', 'Healing', 'ฟื้นฟู'], ['res.support', 'Support', 'สนับสนุน'], ['res.mech', 'Mechanics', 'กลไก'], ['res.parts', 'Parts', 'ชิ้นส่วน'],
  ['res.mvp', 'MVP', 'MVP'], ['res.speed', 'Speed', 'ความเร็ว'], ['res.surv', 'Survival', 'การเอาตัวรอด'], ['res.perfect', 'Perfect dodges', 'หลบสมบูรณ์'], ['res.taken', 'Damage taken', 'ดาเมจที่รับ'],
  ['res.firstKill', 'First kill bonus', 'โบนัสพิชิตครั้งแรก'], ['res.newBest', 'New personal best!', 'สถิติใหม่!'], ['res.noHit', 'No-hit kill', 'ชนะโดยไม่โดนตี'], ['res.close', 'Close', 'ปิด'], ['res.chests', 'Chests', 'หีบ'], ['res.gold', 'Gold', 'ทอง'], ['res.floor', 'Floor', 'ชั้น'],
  ['res.replay', 'Replay arena', 'สนามรีเพลย์'], ['res.board', 'Boss ranking', 'อันดับบอส'], ['res.secret', 'Hidden chamber cleared', 'เคลียร์ห้องลับ'], ['res.deaths', 'Deaths', 'ตาย'],
  // boss challenge window + arena boss modes
  ['win.bossChallenge', 'Boss Challenge', 'ท้าทายบอส'], ['bc.pick', 'Choose a boss', 'เลือกบอส'], ['bc.mode', 'Challenge mode', 'โหมดท้าทาย'], ['bc.replay', 'Replay arena (reduced rewards)', 'สนามรีเพลย์ (รางวัลลดลง)'], ['bc.random', 'Random modifiers (+15% each)', 'ม็อดเดอร์สุ่ม (+15% ต่อตัว)'],
  ['bc.noPotion', 'Restrict: no potions', 'จำกัด: ห้ามใช้ยา'], ['bc.noSin', 'Restrict: no sin skills', 'จำกัด: ห้ามสกิลบาป'], ['bc.start', 'Start', 'เริ่ม'], ['bc.records', 'Records', 'สถิติ'], ['bc.kills', 'Kills', 'พิชิตแล้ว'], ['bc.locked', 'Defeat this boss once to challenge it', 'ต้องพิชิตบอสนี้ก่อน'],
  ['bc.firstKill', 'First kill', 'พิชิตครั้งแรก'], ['bc.replayLeft', 'Rewarded replays today: {n}', 'รีเพลย์ที่ได้รางวัลวันนี้: {n}'], ['bc.bestTime', 'Best time', 'เวลาดีที่สุด'], ['bc.bestKills', 'Best streak', 'ชนะต่อเนื่องสูงสุด'], ['bc.board', 'Speed ranking', 'อันดับความเร็ว'],
  ['bc.failed.time', 'Time is up', 'หมดเวลา'], ['bc.failed.hit', 'You were hit', 'โดนโจมตี'], ['bc.failed.death', 'You fell', 'คุณล้มลง'], ['bc.complete', 'Challenge complete', 'ท้าทายสำเร็จ'], ['bc.over', 'Challenge over', 'จบการท้าทาย'], ['bc.next', 'Next boss', 'บอสถัดไป'],
  ['hud.cancel', 'CANCEL', 'ยกเลิกท่า'],
  ['outskirt.hit', 'outskirts are under siege', 'ชานเมืองถูกโจมตี'], ['outskirt.title', 'Scorched outskirts', 'ชานเมืองถูกเผา'], ['outskirt.sub', 'Burning ground near the gate. Clear monsters to restore the road.', 'พื้นลุกไหม้ใกล้ประตูเมือง กำจัดมอนสเตอร์เพื่อฟื้นฟูถนน'], ['outskirt.burning', 'Burning ground!', 'พื้นลุกไหม้!'], ['outskirt.restored', 'Outskirts restored', 'ฟื้นฟูชานเมืองสำเร็จ'], ['outskirt.better', 'Road partly restored', 'ฟื้นฟูถนนบางส่วน'],
  ['route.closed', 'Route closed', 'เส้นทางถูกปิด'], ['route.reopened', 'Route reopened', 'เส้นทางเปิดอีกครั้ง'], ['route.opened', 'Route opened', 'เปิดเส้นทางลัด'],
  ['arena.raid', 'World Boss Raid', 'เรดบอสโลก'], ['arena.raidDesc', 'Fight the awakened world boss in its own arena beside AI adventurers. Needs an active Boss Awakening raid.', 'สู้บอสโลกที่ตื่นในสนามเฉพาะ ร่วมกับนักผจญภัย AI ต้องมีเรดบอสตื่นอยู่'], ['arena.raidNone', 'No world boss raid is active right now.', 'ตอนนี้ไม่มีเรดบอสโลก'], ['ui.raidShare', 'Your share', 'ส่วนแบ่งคุณ'],
  ['bc.tier', 'Boss tier', 'ระดับบอส'], ['bc.tierLocked', 'Locked: defeat this boss {n} times', 'ล็อก: ต้องล้มบอสนี้ {n} ครั้ง'], ['bc.tierInfo', 'HP x{hp} · ATK x{atk} · {af} affix · loot x{dm}', 'HP x{hp} · ATK x{atk} · แอฟฟิกซ์ {af} · ของ x{dm}'], ['codex.hidden', 'Secret final form', 'ร่างสุดท้ายลับ'], ['codex.hiddenLocked', 'Rumour: a hidden form exists. Fight more to learn how to wake it.', 'ข่าวลือ: มีร่างสุดท้ายซ่อนอยู่ สู้ต่อเพื่อรู้วิธีปลุก'], ['codex.hiddenSeen', 'Unlocked in the {m} fight', 'ปลดล็อกในการสู้ครั้งที่ {m}'],
  ['bc.rewards', 'Rewards', 'รางวัล'], ['bc.tokens', 'Arena tokens', 'เหรียญสนามประลอง'], ['bc.boss', 'Boss', 'บอส'], ['bc.of', 'of', 'จาก'], ['bc.hpLeft', 'Boss HP', 'เลือดบอส'], ['bc.noHitHud', 'NO-HIT', 'ห้ามโดน'], ['bc.streak', 'Streak', 'ต่อเนื่อง'],
  ['bc.anti', 'Replay rewards shrink with each kill and stop after 5 per day.', 'รางวัลรีเพลย์ลดลงทุกครั้งและหยุดหลัง 5 ครั้งต่อวัน'],
  ['mode.timeattack', 'Time Attack', 'แข่งเวลา'], ['mode.gauntlet', 'Gauntlet', 'กลุ่มบอสติดต่อ'], ['mode.nohit', 'No-Hit', 'ห้ามโดนตี'], ['mode.endlessboss', 'Endless Rush', 'บอสไม่รู้จบ'],
  // arena
  ['arena.diff', 'AI difficulty', 'ความยากของ AI'], ['arena.diff.easy', 'Easy', 'ง่าย'], ['arena.diff.normal', 'Normal', 'ปกติ'], ['arena.diff.hard', 'Hard', 'ยาก'], ['arena.rules', 'Custom rules', 'กฎกำหนดเอง'],
  ['arena.rule.noPotions', 'No potions', 'ห้ามใช้ยา'], ['arena.rule.noSin', 'No sin skills / transformation', 'ห้ามสกิลบาป/แปลงร่าง'], ['arena.rule.lowHp', 'Start at 50% HP', 'เริ่มที่เลือด 50%'], ['arena.ratingNote', 'Rating gain: Easy x0.6, Hard x1.25, +15% with custom rules', 'คะแนน: ง่าย x0.6 ยาก x1.25 +15% เมื่อใช้กฎกำหนดเอง'],
  ['arena.boss', 'Boss Challenge', 'ท้าทายบอส'], ['arena.dummy', 'Training Dummy (DPS test)', 'หุ่นฝึก (ทดสอบ DPS)'], ['arena.dummyDesc', 'Hit a dummy for 30 seconds and read your DPS.', 'ตีหุ่นฝึก 30 วินาทีแล้วดู DPS'], ['arena.guildwar', 'Guild War (capture points)', 'สงครามกิลด์ (ยึดจุด)'], ['arena.guildwarDesc', 'Capture two of three points with your guild against an AI guild.', 'ยึดสองในสามจุดร่วมกับกิลด์ต่อสู้กับกิลด์ AI'],
  ['arena.boards', 'Leaderboards', 'อันดับ'], ['dps.title', 'DPS METER', 'ตัววัด DPS'], ['dps.now', 'DPS', 'DPS'], ['dps.avg', 'Average', 'เฉลี่ย'], ['dps.peak', 'Peak', 'สูงสุด'], ['dps.total', 'Total', 'รวม'], ['dps.timer', 'Time left', 'เวลาที่เหลือ'], ['dps.done', 'DPS test complete', 'ทดสอบ DPS เสร็จสิ้น'],
  ['gw.title', 'GUILD WAR', 'สงครามกิลด์'], ['gw.you', 'Your guild', 'กิลด์ของคุณ'], ['gw.foe', 'Enemy guild', 'กิลด์ศัตรู'], ['gw.point', 'Point', 'จุด'], ['gw.captured', 'captured', 'ยึดได้'], ['gw.lost', 'lost', 'เสียไป'], ['gw.win', 'Your guild wins the war!', 'กิลด์ของคุณชนะสงคราม!'], ['gw.lose', 'Your guild lost the war.', 'กิลด์ของคุณแพ้สงคราม'],
  ['gw.noGuild', 'Join or found a guild to enter a war. A training guild is used instead.', 'ต้องเข้ากิลด์ก่อน ใช้กิลด์ฝึกแทน'], ['gw.score', 'Score', 'คะแนน'],
  // leaderboards
  ['win.boards', 'Leaderboards', 'อันดับ'], ['board.arena', 'Arena', 'สนามประลอง'], ['board.class', 'Class', 'อาชีพ'], ['board.sin', 'Sin', 'บาป'], ['board.power', 'Combat power', 'พลังต่อสู้'], ['board.damage', 'Best hit', 'ดาเมจสูงสุด'], ['board.boss', 'Boss speedrun', 'บอสสปีดรัน'], ['board.endless', 'Endless depth', 'ความลึกดันเจี้ยนไม่รู้จบ'],
  ['board.rank', 'Rank', 'อันดับ'], ['board.name', 'Name', 'ชื่อ'], ['board.value', 'Value', 'ค่า'], ['board.pick', 'Select', 'เลือก'], ['board.you', 'You', 'คุณ'], ['board.noRecord', 'No record yet', 'ยังไม่มีสถิติ'],
  // prestige
  ['asc.prestige', 'Prestige', 'เพรสทีจ'], ['prestige.desc', 'Prestige resets your Paragon progress for a permanent bonus to all combat stats. Returns diminish with every tier and converge to about +16.7%.', 'เพรสทีจรีเซ็ตพารากอนเพื่อโบนัสถาวรกับสเตตัสต่อสู้ทั้งหมด ผลลดหลั่นในแต่ละขั้นและลู่เข้าประมาณ +16.7%'],
  ['prestige.tier', 'Prestige tier', 'ขั้นเพรสทีจ'], ['prestige.bonus', 'Current bonus', 'โบนัสปัจจุบัน'], ['prestige.next', 'Next tier bonus', 'โบนัสขั้นถัดไป'], ['prestige.need', 'Requires Lv {lvl} and Paragon level {n} (yours: {p})', 'ต้องเลเวล {lvl} และพารากอนเลเวล {n} (ของคุณ: {p})'], ['prestige.do', 'Ascend to the next Prestige', 'ยกระดับเพรสทีจ'], ['prestige.confirm', 'Reset Paragon level and points for +bonus? This cannot be undone.', 'รีเซ็ตพารากอนเพื่อโบนัส? ย้อนกลับไม่ได้'],
  ['hud.prestige', 'Prestige', 'เพรสทีจ'],
]);
export const DYNAMIC = {
  'death.respawn': g => (g.run && !g.run.ended && g.run.checkpoint && g.run.revives > 0 && g.mapDef?.kind === 'dungeon') ? WP3['death.respawn.cp'] : null,
};
/** Wrap game.i18n so WP3 keys resolve (idempotent). */
export function wrapI18n(g) {
  if (g._wp3i || !g.i18n) return; g._wp3i = true; const old = g.i18n;
  g.i18n = (k, lang, v) => { let e = DYNAMIC[k]?.(g) || WP3[k]; if (!e) return old(k, lang, v); let s = e[lang] || e.en; if (v) for (const x in v) s = s.replace('{' + x + '}', v[x]); return s; };
}
