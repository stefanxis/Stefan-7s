// UI strings (flat key -> {en,th}), t(), language state. Self-contained (no data imports).
const RAW = `
menu.title|DIVINE SINS|ดิไวน์ซินส์
menu.subtitle|The Fall of God|การล่มสลายของพระเจ้า
menu.new_game|New Game|เริ่มเกมใหม่
menu.continue|Continue|เล่นต่อ
menu.load|Load Game|โหลดเกม
menu.save|Save Game|บันทึกเกม
menu.settings|Settings|ตั้งค่า
menu.gallery|Asset Gallery|แกลเลอรีภาพ
menu.credits|Credits|เครดิต
menu.quit|Quit|ออกจากเกม
menu.resume|Resume|กลับสู่เกม
menu.back|Back|ย้อนกลับ
menu.confirm|Confirm|ยืนยัน
menu.cancel|Cancel|ยกเลิก
menu.ok|OK|ตกลง
menu.yes|Yes|ใช่
menu.no|No|ไม่
menu.close|Close|ปิด
menu.apply|Apply|นำไปใช้
menu.reset|Reset|รีเซ็ต
menu.default|Default|ค่าเริ่มต้น
menu.select|Select|เลือก
menu.next|Next|ถัดไป
menu.prev|Previous|ก่อนหน้า
menu.press_any_key|Press any key to start|กดปุ่มใดก็ได้เพื่อเริ่ม
menu.loading|Loading...|กำลังโหลด...
menu.version|Version {v}|เวอร์ชัน {v}
menu.main_menu|Main Menu|เมนูหลัก
menu.return_to_title|Return to Title|กลับสู่หน้าชื่อเกม
charselect.title|Choose Your Fate|เลือกชะตากรรมของท่าน
charselect.slot|Character Slot {n}|ช่องตัวละคร {n}
charselect.empty|Empty Slot|ช่องว่าง
charselect.create|Create Character|สร้างตัวละคร
charselect.delete|Delete Character|ลบตัวละคร
charselect.delete_confirm|Delete this character permanently?|ลบตัวละครนี้อย่างถาวรหรือไม่?
charselect.name|Character Name|ชื่อตัวละคร
charselect.choose_class|Choose a Class|เลือกคลาส
charselect.choose_sin|Choose Your Sin|เลือกบาปของท่าน
charselect.sin_warning|Your sin blessing is permanent.|พรบาปของท่านเป็นถาวร
charselect.start|Begin the Descent|เริ่มการก้าวลง
charselect.name_taken|That name is unavailable.|ชื่อนี้ใช้ไม่ได้
charselect.name_invalid|Name must be 3-16 characters.|ชื่อต้องมี 3-16 ตัวอักษร
hud.hp|HP|พลังชีวิต (HP)
hud.mp|MP|มานา (MP)
hud.exp|EXP|ประสบการณ์ (EXP)
hud.level|Lv. {n}|เลเวล {n}
hud.gold|Gold|ทอง
hud.hotbar|Hotbar|แถบทางลัด
hud.minimap|Minimap|แผนที่ย่อ
hud.target|Target|เป้าหมาย
hud.boss|Boss|บอส
hud.quest_tracker|Quest Tracker|ตัวติดตามภารกิจ
hud.combo|Combo x{n}|คอมโบ x{n}
hud.cooldown|Cooldown {s}s|คูลดาวน์ {s} วินาที
hud.no_mana|Not enough mana|มานาไม่พอ
hud.not_ready|Not ready|ยังไม่พร้อม
hud.autosave|Autosaved|บันทึกอัตโนมัติแล้ว
hud.saving|Saving...|กำลังบันทึก...
hud.level_up|Level Up!|เลเวลอัป!
hud.quest_complete|Quest Complete|ภารกิจสำเร็จ
hud.achievement|Achievement Unlocked|ปลดล็อกความสำเร็จ
hud.zone_enter|Entering {map}|เข้าสู่ {map}
hud.safe_zone|Safe Zone|เขตปลอดภัย
hud.danger_zone|Danger Zone|เขตอันตราย
hud.you_died|You Died|ท่านตายแล้ว
hud.respawn|Respawn in Town|ฟื้นคืนชีพที่เมือง
hud.revive_here|Revive Here|ฟื้นคืนชีพตรงนี้
hud.exp_lost|Lost {n} EXP|สูญเสีย {n} EXP
hud.loot|Loot|ของที่ได้
hud.picked_up|Picked up {item}|เก็บ {item}
hud.inventory_full|Inventory is full|ช่องเก็บของเต็ม
hud.overweight|You are overweight|น้ำหนักเกิน
hud.press_interact|Press {key} to interact|กด {key} เพื่อโต้ตอบ
hud.damage_dealt|Damage dealt|ความเสียหายที่ทำ
hud.damage_taken|Damage taken|ความเสียหายที่ได้รับ
hud.fps|FPS|เฟรมต่อวินาที (FPS)
hud.ping|Ping|ปิง
hud.paused|Paused|หยุดชั่วคราว
inv.title|Inventory|ช่องเก็บของ
inv.equipment|Equipment|อุปกรณ์
inv.stash|Stash|คลังเก็บของ
inv.sort|Sort|เรียง
inv.search|Search|ค้นหา
inv.lock|Lock|ล็อก
inv.unlock|Unlock|ปลดล็อก
inv.drop|Drop|ทิ้ง
inv.use|Use|ใช้
inv.equip|Equip|สวมใส่
inv.unequip|Unequip|ถอด
inv.sell|Sell|ขาย
inv.sell_all|Sell Junk|ขายขยะ
inv.buy|Buy|ซื้อ
inv.compare|Compare|เปรียบเทียบ
inv.weight|Weight {a}/{b}|น้ำหนัก {a}/{b}
inv.slots|Slots {a}/{b}|ช่อง {a}/{b}
inv.stack|Stack|ซ้อน
inv.split|Split Stack|แยกกอง
inv.quantity|Quantity|จำนวน
inv.deposit|Deposit|ฝาก
inv.withdraw|Withdraw|ถอน
inv.empty|Empty|ว่าง
inv.locked_item|This item is locked.|ไอเทมนี้ถูกล็อก
inv.cannot_equip|You cannot equip this.|ไม่สามารถสวมใส่ได้
inv.level_required|Requires level {n}|ต้องการเลเวล {n}
inv.sockets|Sockets|ช่องฝัง
inv.set_bonus|Set Bonus ({n} pieces)|โบนัสเซ็ต ({n} ชิ้น)
inv.sell_price|Sell price {n}|ราคาขาย {n}
inv.unidentified|Unidentified|ยังไม่ตรวจสอบ
inv.enhance_level|Enhancement +{n}|ตีบวก +{n}
tooltip.base_stats|Base Stats|ค่าสถานะพื้นฐาน
tooltip.affixes|Affixes|ออฟฟิกซ์
tooltip.prefix|Prefix|คำนำหน้า
tooltip.suffix|Suffix|คำต่อท้าย
tooltip.requirements|Requirements|เงื่อนไข
tooltip.description|Description|คำอธิบาย
tooltip.item_power|Item Power {n}|พลังไอเทม {n}
tooltip.droppable_by|Dropped by|ดรอปจาก
tooltip.craftable|Craftable|คราฟต์ได้
tooltip.unique|Unique|เฉพาะตัว
tooltip.boss_exclusive|Boss Exclusive|เฉพาะบอส
tooltip.tradable|Tradable|แลกเปลี่ยนได้
tooltip.bound|Bound to character|ผูกกับตัวละคร
skills.title|Skills|สกิล
skills.class_skills|Class Skills|สกิลคลาส
skills.sin_skills|Sin Skills|สกิลบาป
skills.skill_tree|Skill Tree|ผังสกิล
skills.points|Skill Points: {n}|แต้มสกิล: {n}
skills.learn|Learn|เรียนรู้
skills.upgrade|Upgrade|อัปเกรด
skills.equip|Equip to Hotbar|ติดตั้งลงแถบทางลัด
skills.loadout|Loadout {n}|ชุดสกิล {n}
skills.quick_swap|Quick Swap|สลับด่วน
skills.preset_farm|Farming Preset|ชุดฟาร์ม
skills.preset_boss|Boss Preset|ชุดบอส
skills.preset_pvp|PvP Preset|ชุด PvP
skills.locked|Locked|ล็อก
skills.requires|Requires {skill}|ต้องมี {skill}
skills.level_req|Requires level {n}|ต้องการเลเวล {n}
skills.mp_cost|MP Cost {n}|ค่า MP {n}
skills.cooldown|Cooldown {n}s|คูลดาวน์ {n} วินาที
skills.type.active|Active|แอคทีฟ
skills.type.passive|Passive|พาสซีฟ
skills.type.ultimate|Ultimate|อัลติเมต
skills.type.movement|Movement|การเคลื่อนที่
skills.status.implemented|Ready|พร้อมใช้
skills.status.prototype|Prototype|ต้นแบบ
skills.status.planned|Planned|วางแผนไว้
skills.mastery|Mastery|ความชำนาญ
skills.evolve|Evolve|วิวัฒนาการ
skills.reset|Reset Skills|รีเซ็ตสกิล
skills.no_loadout_in_combat|You cannot change loadout in combat.|ไม่สามารถเปลี่ยนชุดสกิลระหว่างต่อสู้
sin.title|Sin|บาป
sin.blessing|Sin Blessing|พรบาป
sin.transformation|Sin Transformation|การแปลงร่างบาป
sin.synergy|Sin Synergy|ซินเนอร์จีบาป
sin.level|Sin Level {n}|ระดับบาป {n}
sin.resonance|Sin Resonance|เรโซแนนซ์บาป
sin.awakening|Sin Awakening|การตื่นรู้ของบาป
sin.materials|Sin Materials|วัตถุดิบบาป
sin.transform_ready|Transformation ready|พร้อมแปลงร่าง
sin.transform_active|Transformed ({s}s)|แปลงร่างอยู่ ({s} วินาที)
sin.transform_cooldown|Transformation cooldown {s}s|คูลดาวน์การแปลงร่าง {s} วินาที
sin.blessing_permanent|Permanent blessing|พรถาวร
sin.trial|Sin Trial|บททดสอบบาป
char.title|Character|ตัวละคร
char.stats|Stats|ค่าสถานะ
char.allocate|Allocate Points|แจกแต้ม
char.points|Stat Points: {n}|แต้มสถานะ: {n}
char.combat_power|Combat Power|พลังต่อสู้
char.paragon|Paragon|พารากอน
char.title_label|Title|ฉายา
char.class|Class|คลาส
char.main_sin|Main Sin|บาปหลัก
char.playtime|Play Time|เวลาเล่น
char.kills|Monsters Slain|มอนสเตอร์ที่สังหาร
char.deaths|Deaths|จำนวนครั้งที่ตาย
craft.title|Crafting|การคราฟต์
craft.recipes|Recipes|สูตร
craft.craft|Craft|สร้าง
craft.materials|Materials|วัตถุดิบ
craft.missing|Missing materials|วัตถุดิบไม่พอ
craft.success|Crafted {item}|สร้าง {item} สำเร็จ
craft.fail|Crafting failed|การสร้างล้มเหลว
craft.station.forge|Forge|เตาตีเหล็ก
craft.station.alchemy|Alchemy Table|โต๊ะเล่นแร่แปรธาตุ
craft.station.kitchen|Kitchen|ห้องครัว
craft.station.tailor|Tailor|ร้านตัดเย็บ
craft.station.enchant|Enchanting Altar|แท่นเอนชานท์
craft.enhance|Enhance|ตีบวก
craft.enhance_chance|Success chance {n}%|โอกาสสำเร็จ {n}%
craft.enhance_success|Enhancement succeeded! +{n}|ตีบวกสำเร็จ! +{n}
craft.enhance_fail|Enhancement failed.|ตีบวกล้มเหลว
craft.enhance_break|The item shattered!|ไอเทมแตกสลาย!
craft.protect|Use Protection|ใช้ตัวป้องกัน
craft.reforge|Reforge|หลอมใหม่
craft.socket|Socket|ฝังช่อง
craft.gem|Insert Gem|ฝังอัญมณี
craft.rune|Insert Rune|ฝังรูน
craft.remove_socket|Remove Socketed|ถอดสิ่งที่ฝัง
craft.secret_recipe|Secret Recipe|สูตรลับ
craft.known_recipes|Known recipes {a}/{b}|สูตรที่รู้ {a}/{b}
craft.cost|Cost {n} gold|ค่าใช้จ่าย {n} ทอง
shop.title|Shop|ร้านค้า
shop.buy|Buy|ซื้อ
shop.sell|Sell|ขาย
shop.buyback|Buyback|ซื้อคืน
shop.price|Price|ราคา
shop.not_enough_gold|Not enough gold|ทองไม่พอ
shop.purchased|Purchased {item}|ซื้อ {item} แล้ว
shop.sold|Sold {item} for {n}|ขาย {item} ได้ {n}
shop.stock|Stock {n}|สินค้าคงเหลือ {n}
shop.secret_open|The secret shop is open tonight.|ร้านลับเปิดคืนนี้
market.title|Market|ตลาด
market.listings|Listings|รายการขาย
market.my_listings|My Listings|รายการของฉัน
market.list_item|List Item|ลงขายสินค้า
market.price_index|Price Index|ดัชนีราคา
market.supply|Supply|อุปทาน
market.demand|Demand|อุปสงค์
market.tax|Market Tax {n}%|ภาษีตลาด {n}%
market.bid|Place Bid|เสนอราคา
market.cancel_listing|Cancel Listing|ยกเลิกรายการ
market.sold_out|Sold out|ขายหมดแล้ว
quest.title|Quests|ภารกิจ
quest.active|Active|กำลังทำ
quest.available|Available|รับได้
quest.completed|Completed|สำเร็จแล้ว
quest.accept|Accept|รับภารกิจ
quest.abandon|Abandon|ยกเลิกภารกิจ
quest.turn_in|Turn In|ส่งภารกิจ
quest.reward|Reward|รางวัล
quest.progress|Progress {a}/{b}|ความคืบหน้า {a}/{b}
quest.category.main|Main|เนื้อเรื่องหลัก
quest.category.side|Side|เควสต์รอง
quest.category.daily|Daily|รายวัน
quest.category.weekly|Weekly|รายสัปดาห์
quest.category.hunting|Hunting|ล่าสัตว์
quest.category.dungeon|Dungeon|ดันเจี้ยน
quest.category.secret|Secret|ลับ
quest.category.unlock|Unlock|ปลดล็อก
quest.bounty|Bounty Board|กระดานค่าหัว
quest.bounty_expires|Expires in {h}h|หมดอายุใน {h} ชม.
quest.type.kill|Kill|สังหาร
quest.type.collect|Collect|รวบรวม
quest.type.boss|Boss|บอส
quest.type.explore|Explore|สำรวจ
quest.type.dungeon|Dungeon|ดันเจี้ยน
ach.title|Achievements|ความสำเร็จ
ach.hidden|Hidden Achievement|ความสำเร็จซ่อนเร้น
ach.unlocked|Unlocked|ปลดล็อกแล้ว
ach.locked|Locked|ยังไม่ปลดล็อก
ach.titles|Titles|ฉายา
ach.category.combat|Combat|การต่อสู้
ach.category.boss|Boss Hunting|ล่าบอส
ach.category.exploration|Exploration|การสำรวจ
ach.category.crafting|Crafting|การคราฟต์
ach.category.collection|Collection|การสะสม
ach.category.pvp|PvP|การต่อสู้ผู้เล่น (PvP)
ach.category.sin|Sin|บาป
ach.category.hidden|Hidden|ซ่อนเร้น
ach.tier|Tier {n}|ระดับ {n}
codex.title|Codex|โคเด็กซ์
codex.discovered|Discovered {a}/{b}|ค้นพบ {a}/{b}
codex.unknown|???|??? (ไม่ทราบ)
codex.completion|Completion Bonus|โบนัสความสมบูรณ์
codex.milestone|Milestone {n}%|หมุดหมาย {n}%
codex.weaknesses|Weaknesses|จุดอ่อน
codex.drops|Drops|ของดรอป
codex.habitat|Habitat|ถิ่นอาศัย
codex.kills|Kills {n}|สังหาร {n}
map.title|World Map|แผนที่โลก
map.waypoint|Waypoint|จุดวาร์ป
map.waypoint_unlocked|Waypoint unlocked|ปลดล็อกจุดวาร์ป
map.travel|Travel|เดินทาง
map.not_discovered|Not yet discovered|ยังไม่ค้นพบ
map.recommended_level|Recommended Lv. {a}-{b}|แนะนำเลเวล {a}-{b}
map.connected_to|Connected to {map}|เชื่อมต่อกับ {map}
map.weather|Weather|สภาพอากาศ
map.hazard|Hazard|อันตราย
map.boss_here|Boss lair|ถิ่นบอส
map.secret_found|Secret area discovered!|ค้นพบพื้นที่ลับ!
map.dangerous_route|Dangerous route|เส้นทางอันตราย
map.travel_blocked|Travel is blocked.|การเดินทางถูกปิดกั้น
weather.clear|Clear|แจ่มใส
weather.fog|Fog|หมอก
weather.sandstorm|Sandstorm|พายุทราย
weather.blizzard|Blizzard|พายุหิมะ
weather.miasma|Miasma|หมอกพิษ
weather.ashfall|Ashfall|เถ้าถ่านโปรยปราย
weather.dust|Dust|ฝุ่น
weather.embers|Embers|ประกายไฟ
weather.godrays|Godrays|ลำแสงเทพ
weather.rain|Rain|ฝน
weather.none|None|ไม่มี
boss.phase|Phase {n}|เฟส {n}
boss.enraged|Enraged!|คลั่ง!
boss.part_broken|{part} destroyed!|ทำลาย {part} แล้ว!
boss.defeated|{boss} defeated|สังหาร {boss} แล้ว
boss.warning|Warning!|คำเตือน!
boss.rematch|Rematch|ท้าใหม่
boss.grade|Performance Grade|เกรดผลงาน
boss.mvp|MVP|ผู้ทำผลงานดีเด่น (MVP)
boss.contribution|Contribution|ผลงาน
boss.kill_time|Kill Time|เวลาสังหาร
boss.leaderboard|Boss Records|สถิติบอส
guild.title|Guild|กิลด์
guild.members|Members|สมาชิก
guild.funds|Funds|เงินกองกลาง
guild.relations|Relations|ความสัมพันธ์
guild.war|Guild War|สงครามกิลด์
guild.ally|Ally|พันธมิตร
guild.rival|Rival|คู่แข่ง
guild.neutral|Neutral|เป็นกลาง
guild.hostile|Hostile|ศัตรู
guild.join|Join|เข้าร่วม
guild.leave|Leave|ออก
guild.create|Create Guild|สร้างกิลด์
merc.title|Mercenary Hall|หอทหารรับจ้าง
merc.hire|Hire|จ้าง
merc.dismiss|Dismiss|ปลด
merc.loyalty|Loyalty|ความภักดี
merc.contract|Contract {d} days|สัญญา {d} วัน
merc.cost|Cost {n}/day|ค่าจ้าง {n}/วัน
settings.title|Settings|ตั้งค่า
settings.graphics|Graphics|กราฟิก
settings.audio|Audio|เสียง
settings.controls|Controls|การควบคุม
settings.gameplay|Gameplay|การเล่น
settings.accessibility|Accessibility|การเข้าถึง
settings.language|Language|ภาษา
settings.master_volume|Master Volume|ระดับเสียงรวม
settings.music_volume|Music Volume|ระดับเสียงดนตรี
settings.sfx_volume|SFX Volume|ระดับเสียงเอฟเฟกต์
settings.mute|Mute|ปิดเสียง
settings.ui_scale|UI Scale|ขนาด UI
settings.text_scale|Text Scale|ขนาดตัวอักษร
settings.zoom|Zoom|การซูม
settings.screen_shake|Screen Shake|หน้าจอสั่น
settings.damage_numbers|Damage Numbers|ตัวเลขความเสียหาย
settings.show_fps|Show FPS|แสดง FPS
settings.vsync|Frame Cap|จำกัดเฟรม
settings.particles|Particle Quality|คุณภาพอนุภาค
settings.low_perf|Low Performance Mode|โหมดประสิทธิภาพต่ำ
settings.high_contrast|High Contrast|คอนทราสต์สูง
settings.reduced_motion|Reduced Motion|ลดการเคลื่อนไหว
settings.colorblind|Colorblind Mode|โหมดตาบอดสี
settings.auto_target|Auto Target|เล็งอัตโนมัติ
settings.auto_pickup|Auto Pickup|เก็บของอัตโนมัติ
settings.loot_filter|Loot Filter|ตัวกรองของดรอป
settings.keybinds|Key Bindings|การตั้งปุ่ม
settings.rebind|Press a key to rebind|กดปุ่มเพื่อตั้งใหม่
settings.reset_keys|Reset Keys|รีเซ็ตปุ่ม
settings.language_en|English|อังกฤษ (English)
settings.language_th|Thai|ไทย (Thai)
settings.saved|Settings saved|บันทึกการตั้งค่าแล้ว
settings.confirm_discard|Discard unsaved changes?|ทิ้งการเปลี่ยนแปลงที่ยังไม่บันทึกหรือไม่?
key.move|Move|เคลื่อนที่
key.attack|Attack|โจมตี
key.interact|Interact|โต้ตอบ
key.dodge|Dodge|หลบ
key.inventory|Inventory|ช่องเก็บของ
key.skills|Skills|สกิล
key.map|Map|แผนที่
key.quests|Quests|ภารกิจ
key.character|Character|ตัวละคร
key.hotbar|Hotbar {n}|แถบทางลัด {n}
key.pause|Pause|หยุดชั่วคราว
save.title|Save & Load|บันทึกและโหลด
save.slot|Slot {n}|ช่อง {n}
save.saved|Game saved|บันทึกเกมแล้ว
save.loaded|Game loaded|โหลดเกมแล้ว
save.failed|Save failed|บันทึกล้มเหลว
save.corrupted|Save data is corrupted. Restoring backup...|ข้อมูลเซฟเสียหาย กำลังกู้คืนจากข้อมูลสำรอง...
save.backup_restored|Backup restored|กู้คืนข้อมูลสำรองแล้ว
save.quota_exceeded|Storage is full.|พื้นที่จัดเก็บเต็ม
save.version_mismatch|Save from a different version.|เซฟจากเวอร์ชันอื่น
save.export|Export Save|ส่งออกเซฟ
save.import|Import Save|นำเข้าเซฟ
save.overwrite|Overwrite this slot?|เขียนทับช่องนี้หรือไม่?
save.last_saved|Last saved {t}|บันทึกล่าสุด {t}
status.burn|Burn|เผาไหม้
status.freeze|Freeze|แช่แข็ง
status.poison|Poison|พิษ
status.stun|Stun|มึนงง
status.slow|Slow|ช้าลง
status.bleed|Bleed|เลือดออก
status.silence|Silence|ปิดเวท
status.fear|Fear|หวาดกลัว
status.blind|Blind|ตาบอด
status.root|Root|ตรึงเท้า
status.desc.burn|Takes fire damage over time.|รับความเสียหายไฟต่อเนื่อง
status.desc.freeze|Cannot move or act.|เคลื่อนไหวและกระทำการไม่ได้
status.desc.poison|Takes poison damage over time and reduced healing.|รับพิษต่อเนื่องและการรักษาลดลง
status.desc.stun|Cannot act for a short time.|กระทำการไม่ได้ชั่วครู่
status.desc.slow|Movement and attack speed reduced.|ความเร็วเคลื่อนที่และโจมตีลดลง
status.desc.bleed|Takes physical damage while moving.|รับความเสียหายกายภาพเมื่อเคลื่อนที่
status.desc.silence|Cannot cast skills.|ใช้สกิลไม่ได้
status.desc.fear|Flees uncontrollably.|หนีอย่างควบคุมไม่ได้
status.desc.blind|Attacks may miss.|การโจมตีอาจพลาด
status.desc.root|Cannot move but can act.|เคลื่อนที่ไม่ได้แต่ยังกระทำการได้
status.resisted|Resisted|ต้านทานได้
status.immune|Immune|ภูมิคุ้มกัน
element.physical|Physical|กายภาพ
element.fire|Fire|ไฟ
element.ice|Ice|น้ำแข็ง
element.lightning|Lightning|สายฟ้า
element.poison|Poison|พิษ
element.holy|Holy|ศักดิ์สิทธิ์
element.dark|Dark|ความมืด
element.arcane|Arcane|อาคม
element.earth|Earth|ดิน
element.wind|Wind|ลม
admin.title|Admin Console|คอนโซลผู้ดูแล
admin.denied|Access denied.|ปฏิเสธการเข้าถึง
admin.granted|Admin session started.|เริ่มเซสชันผู้ดูแลแล้ว
admin.help|Type /help for a list of commands.|พิมพ์ /help เพื่อดูรายการคำสั่ง
admin.confirm_required|This command is dangerous. Confirm to continue.|คำสั่งนี้อันตราย ยืนยันเพื่อดำเนินการต่อ
admin.backup_created|Backup created before action.|สร้างข้อมูลสำรองก่อนดำเนินการแล้ว
admin.audit_log|Audit Log|บันทึกการตรวจสอบ
admin.unknown_command|Unknown command: {cmd}|ไม่รู้จักคำสั่ง: {cmd}
admin.category.player|Player|ผู้เล่น
admin.category.items|Items|ไอเทม
admin.category.world|World|โลก
admin.category.monsters|Monsters|มอนสเตอร์
admin.category.economy|Economy|เศรษฐกิจ
admin.category.ai|AI Simulation|การจำลอง AI
admin.category.events|Events|เหตุการณ์
admin.category.quests|Quests|ภารกิจ
admin.category.save|Save Data|ข้อมูลเซฟ
admin.category.debug|Debug|ดีบัก
admin.category.audit|Audit|การตรวจสอบ
admin.status|Status|สถานะ
admin.whoami|Who am I|ฉันคือใคร
admin.not_available|Admin tools are not available in production.|เครื่องมือผู้ดูแลไม่พร้อมใช้งานในเวอร์ชันจริง
error.generic|Something went wrong.|เกิดข้อผิดพลาดบางอย่าง
error.network|Network is unavailable.|ไม่มีการเชื่อมต่อเครือข่าย
error.not_found|Not found.|ไม่พบ
error.invalid_input|Invalid input.|ข้อมูลไม่ถูกต้อง
error.not_enough_gold|Not enough gold.|ทองไม่พอ
error.not_enough_items|Not enough items.|ไอเทมไม่พอ
error.inventory_full|Inventory is full.|ช่องเก็บของเต็ม
error.level_too_low|Your level is too low.|เลเวลต่ำเกินไป
error.in_combat|You cannot do that in combat.|ทำสิ่งนี้ระหว่างต่อสู้ไม่ได้
error.on_cooldown|That is on cooldown.|อยู่ในคูลดาวน์
error.out_of_range|Out of range.|อยู่นอกระยะ
error.no_target|No target.|ไม่มีเป้าหมาย
error.save_corrupt|Save file is corrupted.|ไฟล์เซฟเสียหาย
error.storage_unavailable|Storage is unavailable.|ใช้พื้นที่จัดเก็บไม่ได้
error.asset_failed|Failed to generate assets.|สร้างภาพไม่สำเร็จ
error.permission|You do not have permission.|ท่านไม่มีสิทธิ์
error.timeout|The request timed out.|หมดเวลาการร้องขอ
error.safe_zone|You cannot do that in a safe zone.|ทำสิ่งนี้ในเขตปลอดภัยไม่ได้
world.event.title|World Event|เหตุการณ์โลก
world.event.invasion|Monster Invasion|การบุกของมอนสเตอร์
world.event.blood_moon|Blood Moon|จันทร์เลือด
world.event.merchant_caravan|Merchant Caravan|กองคาราวานพ่อค้า
world.event.boss_roaming|Roaming Boss|บอสเร่ร่อน
world.event.plague|Plague|กาฬโรค
world.event.divine_sign|Divine Sign|นิมิตเทพ
world.event.faction_war|Faction War|สงครามฝ่าย
world.event.treasure_rift|Treasure Rift|รอยแยกสมบัติ
world.event.eclipse|Eclipse|สุริยุปราคา
world.event.festival|Festival of Penitents|เทศกาลผู้สำนึก
npc.talk|Talk|พูดคุย
npc.trade|Trade|ค้าขาย
npc.heal|Heal|รักษา
npc.farewell|Farewell|ลาก่อน
npc.greeting|Greetings, traveler.|สวัสดีผู้เดินทาง
death.title|You have fallen|ท่านล้มลงแล้ว
death.penalty|Death penalty: lose {n}% EXP|บทลงโทษ: สูญเสีย EXP {n}%
death.mercy|Mercy feather used|ใช้ขนนกแห่งเมตตา
loot.rarity_filter|Show rarity {r} and above|แสดงระดับ {r} ขึ้นไป
loot.pity|Pity protection active|การป้องกันโชคร้ายทำงาน
tutorial.move|Use WASD or arrow keys to move.|ใช้ WASD หรือปุ่มลูกศรเพื่อเคลื่อนที่
tutorial.attack|Click or press J to attack.|คลิกหรือกด J เพื่อโจมตี
tutorial.skill|Press 1-0 to use hotbar skills.|กด 1-0 เพื่อใช้สกิลบนแถบทางลัด
tutorial.dodge|Press Space to dodge.|กด Space เพื่อหลบ
tutorial.interact|Press E near people and objects.|กด E ใกล้ผู้คนและวัตถุ
tutorial.sin|Your sin grants a permanent blessing.|บาปของท่านให้พรถาวร
lore.intro|God punished mankind, and mankind took the seven sins as weapons.|พระเจ้าลงทัณฑ์มนุษย์ และมนุษย์ก็หยิบบาปทั้งเจ็ดมาเป็นอาวุธ
lore.quote|If God made us to serve, we will use the sins He hated to kill Him.|หากพระเจ้าสร้างเราเพื่อเป็นผู้รับใช้ เราจะใช้บาปที่พระองค์เกลียดชังเพื่อสังหารพระองค์เอง
credits.engine|Made with pure JavaScript and Canvas.|สร้างด้วย JavaScript และ Canvas ล้วน
credits.pixelfx|Visual effects: in-house procedural VFX engine.|เอฟเฟกต์: ระบบ VFX โปรซีเดอรัลที่สร้างเอง
`;

export const STRINGS = {};
for (const line of RAW.split('\n')) { const p = line.split('|'); if (p.length >= 3) STRINGS[p[0]] = { en: p[1], th: p[2] }; }
const add = (prefix, list) => { for (const [k, en, th] of list) STRINGS[`${prefix}.${k}`] = { en, th }; };
add('stat', [['atk', 'Attack', 'พลังโจมตี'], ['matk', 'Magic Attack', 'พลังเวท'], ['def', 'Defense', 'ป้องกัน'], ['mdef', 'Magic Defense', 'ป้องกันเวท'], ['hp', 'Max HP', 'HP สูงสุด'], ['mp', 'Max MP', 'MP สูงสุด'], ['crit', 'Critical Rate', 'อัตราคริติคอล'], ['critDmg', 'Critical Damage', 'ความเสียหายคริติคอล'], ['aspd', 'Attack Speed', 'ความเร็วโจมตี'], ['cspd', 'Cast Speed', 'ความเร็วร่ายเวท'], ['eva', 'Evasion', 'หลบหลีก'], ['block', 'Block', 'บล็อก'], ['res', 'Resistance', 'ต้านทาน'], ['cdr', 'Cooldown Reduction', 'ลดคูลดาวน์'], ['mspd', 'Move Speed', 'ความเร็วเดิน'], ['lifesteal', 'Life Steal', 'ดูดเลือด'], ['str', 'Strength', 'พลัง (STR)'], ['dex', 'Dexterity', 'ความคล่อง (DEX)'], ['int', 'Intelligence', 'สติปัญญา (INT)'], ['vit', 'Vitality', 'ความอึด (VIT)']]);
add('stat.tip', [['atk', 'Increases physical damage.', 'เพิ่มความเสียหายกายภาพ'], ['matk', 'Increases magical damage.', 'เพิ่มความเสียหายเวท'], ['def', 'Reduces physical damage taken.', 'ลดความเสียหายกายภาพที่ได้รับ'], ['mdef', 'Reduces magical damage taken.', 'ลดความเสียหายเวทที่ได้รับ'], ['crit', 'Chance to deal critical hits.', 'โอกาสโจมตีคริติคอล'], ['critDmg', 'Extra damage on critical hits.', 'ความเสียหายเพิ่มเมื่อคริติคอล'], ['eva', 'Chance to avoid attacks.', 'โอกาสหลบการโจมตี'], ['block', 'Chance to block attacks.', 'โอกาสบล็อกการโจมตี'], ['res', 'Reduces status effect duration.', 'ลดระยะเวลาสถานะผิดปกติ'], ['cdr', 'Reduces skill cooldowns.', 'ลดคูลดาวน์สกิล'], ['lifesteal', 'Heals for part of damage dealt.', 'ฟื้นฟูตามส่วนของความเสียหายที่ทำ']]);
add('rarity', [['common', 'Common', 'ทั่วไป'], ['uncommon', 'Uncommon', 'ไม่ธรรมดา'], ['rare', 'Rare', 'หายาก'], ['epic', 'Epic', 'มหากาพย์'], ['legendary', 'Legendary', 'ตำนาน'], ['mythic', 'Mythic', 'มิธิค'], ['divine', 'Divine', 'เทวา']]);
add('slot', [['weapon', 'Weapon', 'อาวุธ'], ['helmet', 'Helmet', 'หมวก'], ['armor', 'Armor', 'เกราะ'], ['gloves', 'Gloves', 'ถุงมือ'], ['boots', 'Boots', 'รองเท้า'], ['belt', 'Belt', 'เข็มขัด'], ['ring1', 'Ring I', 'แหวน 1'], ['ring2', 'Ring II', 'แหวน 2'], ['amulet', 'Amulet', 'สร้อยคอ']]);
add('biome', [['city', 'City', 'เมือง'], ['forest', 'Forest', 'ป่า'], ['desert', 'Desert', 'ทะเลทราย'], ['snow', 'Snowland', 'แดนหิมะ'], ['swamp', 'Swamp', 'หนองน้ำ'], ['volcano', 'Volcano', 'ภูเขาไฟ'], ['ruins', 'Ruins', 'ซากปรักหักพัง'], ['crypt', 'Crypt', 'สุสาน'], ['hell', 'Hell', 'นรก'], ['heaven', 'Heaven', 'สวรรค์'], ['cave', 'Cave', 'ถ้ำ'], ['coast', 'Coast', 'ชายฝั่ง']]);
add('class', [['swordsman', 'Swordsman', 'นักดาบ'], ['archer', 'Archer', 'นักธนู'], ['mage', 'Mage', 'นักเวท'], ['assassin', 'Assassin', 'นักฆ่า'], ['paladin', 'Paladin', 'อัศวินศักดิ์สิทธิ์'], ['necromancer', 'Necromancer', 'เนโครแมนเซอร์']]);
add('sinname', [['pride', 'Pride', 'ความหยิ่งทะนง'], ['greed', 'Greed', 'ความโลภ'], ['lust', 'Lust', 'ราคะ'], ['envy', 'Envy', 'ความริษยา'], ['gluttony', 'Gluttony', 'ความตะกละ'], ['wrath', 'Wrath', 'ความโกรธ'], ['sloth', 'Sloth', 'ความเกียจคร้าน']]);
add('itemtype', [['weapon', 'Weapon', 'อาวุธ'], ['helmet', 'Helmet', 'หมวก'], ['armor', 'Armor', 'เกราะ'], ['gloves', 'Gloves', 'ถุงมือ'], ['boots', 'Boots', 'รองเท้า'], ['belt', 'Belt', 'เข็มขัด'], ['ring', 'Ring', 'แหวน'], ['amulet', 'Amulet', 'สร้อยคอ'], ['potion', 'Potion', 'ยา'], ['food', 'Food', 'อาหาร'], ['material', 'Material', 'วัตถุดิบ'], ['rune', 'Rune', 'รูน'], ['gem', 'Gem', 'อัญมณี'], ['card', 'Card', 'การ์ด'], ['scroll', 'Scroll', 'ม้วนคัมภีร์'], ['key', 'Key', 'กุญแจ'], ['recipe', 'Recipe', 'สูตร'], ['misc', 'Misc', 'เบ็ดเตล็ด']]);
add('weapontype', [['sword', 'Sword', 'ดาบ'], ['greatsword', 'Greatsword', 'ดาบใหญ่'], ['dagger', 'Dagger', 'กริช'], ['bow', 'Bow', 'ธนู'], ['crossbow', 'Crossbow', 'หน้าไม้'], ['staff', 'Staff', 'ไม้เท้า'], ['wand', 'Wand', 'คทา'], ['mace', 'Mace', 'กระบอง'], ['hammer', 'Hammer', 'ค้อน'], ['spear', 'Spear', 'หอก'], ['scythe', 'Scythe', 'เคียว'], ['tome', 'Tome', 'คัมภีร์'], ['shield-sword', 'Sword & Shield', 'ดาบและโล่'], ['claws', 'Claws', 'กรงเล็บ']]);
add('rank', [['normal', 'Normal', 'ธรรมดา'], ['elite', 'Elite', 'ชั้นยอด'], ['champion', 'Champion', 'แชมเปี้ยน'], ['miniboss', 'Mini-boss', 'มินิบอส']]);
add('family', [['slime','Slime','สไลม์'],['wolf','Wolf','หมาป่า'],['goblin','Goblin','ก็อบลิน'],['plant','Plant','พืช'],['hornet','Hornet','ต่อ'],['bandit','Bandit','โจร'],['boar','Boar','หมูป่า'],['crab','Crab','ปู'],['drowned','Drowned','ผู้จมน้ำ'],['harpy','Harpy','ฮาร์ปี้'],['wisp','Wisp','วิสป์'],['fish','Fish','ปลา'],['siren','Siren','ไซเรน'],['serpent','Serpent','งู'],['bat','Bat','ค้างคาว'],['spider','Spider','แมงมุม'],['golem','Golem','โกเลม'],['fungus','Fungus','เห็ด'],['beetle','Beetle','ด้วง'],['kobold','Kobold','โคโบลด์'],['wyrm','Wyrm','ไวร์ม'],['scorpion','Scorpion','แมงป่อง'],['ghoul','Ghoul','กูล'],['jackal','Jackal','หมาจิ้งจอก'],['mummy','Mummy','มัมมี่'],['cultist','Cultist','ลัทธิบูชา'],['elemental','Elemental','ธาตุ'],['sphinx','Sphinx','สฟิงซ์'],['toad','Toad','คางคก'],['rat','Rat','หนู'],['leech','Leech','ทาก'],['hag','Hag','แม่มดเฒ่า'],['lizard','Lizard','กิ้งก่า'],['hydra','Hydra','ไฮดรา'],['imp','Imp','อิมป์'],['yeti','Yeti','เยติ'],['revenant','Revenant','วิญญาณคืนชีพ'],['wraith','Wraith','เรไรธ์'],['giant','Giant','ยักษ์'],['sentinel','Sentinel','ผู้พิทักษ์'],['gargoyle','Gargoyle','การ์กอยล์'],['knight','Knight','อัศวิน'],['skeleton','Skeleton','โครงกระดูก'],['lich','Lich','ลิช'],['hound','Hound','สุนัขล่า'],['salamander','Salamander','ซาลาแมนเดอร์'],['demon','Demon','ปีศาจ'],['angel','Angel','เทวดา']]);
add('ai', [['melee', 'Melee', 'ประชิด'], ['ranged', 'Ranged', 'ระยะไกล'], ['charger', 'Charger', 'พุ่งชน'], ['caster', 'Caster', 'ร่ายเวท'], ['swarm', 'Swarm', 'ฝูง'], ['tank', 'Tank', 'ถึก']]);
add('mutation', [['elemental', 'Elemental', 'ธาตุ'], ['sin', 'Sin', 'บาป'], ['corrupted', 'Corrupted', 'แปดเปื้อน'], ['ancient', 'Ancient', 'โบราณ'], ['mythic', 'Mythic', 'ตำนาน'], ['hidden', 'Hidden', 'ซ่อนเร้น'], ['random', 'Random', 'สุ่ม']]);

let lang = 'en';
export function setLang(l) { if (l === 'en' || l === 'th') lang = l; return lang; }
export function getLang() { return lang; }
export function t(key, l, vars) {
  if (l && typeof l === 'object') { vars = l; l = undefined; }
  const e = STRINGS[key]; if (!e) return key;
  let s = e[l || lang] ?? e.en;
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
  return s;
}
