# DIVINE SINS: The Fall of God

## เอกสารออกแบบเกมฉบับรวม (Game Design Document)

**ประเภทเกม:** 2D Top-down Pixel Art Action RPG / Dark Fantasy\
**รูปแบบการเล่น:** Single-player เป็นหลัก พร้อมโลกจำลองที่ขับเคลื่อนด้วย AI\
**แพลตฟอร์มเป้าหมาย:** Web Browser\
**โมเดลธุรกิจ:** Free-to-Play ไม่มีการซื้อเงินจริง\
**สถานะเอกสาร:** รวมข้อกำหนดที่ผู้ใช้ยืนยันและแนวทางออกแบบส่วนที่มอบหมายให้ทีมออกแบบ\
**หมายเหตุ:** เอกสารนี้เป็นข้อกำหนดการออกแบบ
ไม่ใช่เกมที่เขียนเสร็จแล้วหรือโค้ดที่พร้อมเปิดให้เล่น
ตัวเลขบาลานซ์และรายละเอียดทางเทคนิคที่ยังไม่ผ่านการทดสอบจะระบุเป็นค่าเริ่มต้นสำหรับการพัฒนาและปรับภายหลัง

------------------------------------------------------------------------

# สารบัญ

1.  วิสัยทัศน์และแกนหลักของเกม
2.  Lore และโลกของ DIVINE SINS
3.  โครงสร้างการเล่นและประสบการณ์ผู้เล่น
4.  คลาสตัวละคร
5.  ระบบบาปทั้งเจ็ดและ Sin Synergy
6.  ระบบสกิล
7.  ค่าสถานะและการเติบโตตัวละคร
8.  ระบบต่อสู้
9.  ธาตุและสถานะผิดปกติ
10. อุปกรณ์ ไอเทม และ Loot
11. การตีบวก รูน อัญมณี และการคราฟต์
12. Inventory และเศรษฐกิจ
13. โลก แผนที่ และการเดินทาง
14. มอนสเตอร์และ AI
15. การดรอปและการกลายพันธุ์ของมอนสเตอร์
16. ฝ่ายมอนสเตอร์และพฤติกรรมเป็นกลุ่ม
17. การล่าและค่าหัว
18. ดันเจี้ยน
19. บอสและ Raid
20. ระบบ Mercenary
21. ระบบกิลด์และการเมือง
22. World Simulation และ AI Adventurers
23. Living Economy
24. World Events และ World Persistence
25. PvP กับ AI และ Guild War
26. Endgame และ Challenge
27. เควสต์ Achievement Ranking และ Codex
28. ระบบรางวัลและการเข้าสู่เกม
29. UI, HUD และ Hotbar
30. ภาพ เสียง และการนำเสนอ
31. Save/Load และ Character Slots
32. Settings, Accessibility และ Performance
33. Security และ Data Integrity
34. Update และการขยายเกม
35. สิ่งที่ไม่มีในเกม
36. ข้อเสนอการออกแบบเพิ่มเติม Q108--Q109 และหลักการสนุก
37. โครงสร้างการพัฒนาและลำดับความสำคัญ
38. รายการที่ยังไม่กำหนดและต้องทดสอบ
39. เกณฑ์ตรวจรับเกม

------------------------------------------------------------------------

# 1. วิสัยทัศน์และแกนหลักของเกม

DIVINE SINS เป็นเกม Action RPG แฟนตาซีมืดที่ให้ผู้เล่นรับพรจากบาปหนึ่งในเจ็ด
เพื่อใช้พลังที่พระเจ้ารังเกียจต่อสู้กับผู้สร้าง
โลกมีเมืองปลอดภัยหนึ่งเมืองและเครือข่ายแผนที่ฟาร์มมากกว่า 40 แผนที่
ผู้เล่นพัฒนาตัวละครผ่านการล่ามอนสเตอร์ เก็บอุปกรณ์ สร้าง Build ต่อสู้กับบอส ลงดันเจี้ยน
และท้าทายกิจกรรม Endgame

## เสาหลักการออกแบบ

1.  **Gameplay First:** การต่อสู้ การฟาร์ม Loot และการสร้าง Build เป็นแกนหลัก
    เนื้อเรื่องเป็นส่วนเสริม ไม่บังคับให้อ่านบทสนทนายาว
2.  **Build Freedom:** ทุกคลาสเลือกพรบาปได้ทั้งเจ็ด ใช้อาวุธได้อย่างยืดหยุ่น และผสม
    Class Skills กับ Sin Skills ได้
3.  **Meaningful Loot:** มอนสเตอร์แต่ละชนิด แผนที่ และบอสมีตารางดรอปเฉพาะ
    ไอเทมมี Affix และระดับความหายาก
4.  **Fair Challenge:** AI ฉลาดและตอบสนองต่อสถานการณ์
    แต่ไม่อ่านอินพุตล่วงหน้าและไม่โกง
5.  **Living World:** AI Adventurers, กิลด์, ตลาด
    และเหตุการณ์โลกดำเนินต่อได้โดยไม่ต้องรอผู้เล่น
6.  **Solo-Friendly:** ผู้เล่นไม่จำเป็นต้องมีคนจริงร่วมเล่น สามารถจ้าง Mercenary
    และร่วมกิจกรรมกับ AI ได้
7.  **Long-Term Progression:** หลังจบเนื้อหาหลักยังมี Paragon, Mastery, Boss
    Challenge, Dungeon Challenge และการฟาร์มต่อเนื่อง
8.  **No Pay-to-Win:** ทุกความก้าวหน้าปลดล็อกได้จากการเล่น
    ไม่มีร้านเงินจริงหรือสกุลเงินพรีเมียม

## วงจรการเล่นหลัก

เลือกแผนที่หรือกิจกรรม → ต่อสู้กับมอนสเตอร์ → เก็บ EXP เงิน และ Loot → ปรับอุปกรณ์และ
Build → ล่ามอนสเตอร์หายาก/บอส → คราฟต์และพัฒนาสกิล → ปลดล็อกพื้นที่และความยากสูงขึ้น
→ เข้าสู่ Endgame

------------------------------------------------------------------------

# 2. Lore และโลกของ DIVINE SINS

## Lore หลัก

พระเจ้าลงโทษมนุษย์อย่างรุนแรง มนุษย์ได้รับพรจากบาปทั้งเจ็ด
เพื่อนำพลังนั้นไปโค่นล้มพระเจ้าและทำสงครามกับผู้สร้าง

> "หากพระเจ้าสร้างเราเพื่อเป็นผู้รับใช้ งั้นเราจะใช้บาปที่พระองค์เกลียดชัง
> เพื่อสังหารพระองค์เอง"

บาปทั้งเจ็ด: - Pride --- ความหยิ่งทะนง - Greed --- ความโลภ - Lust --- ราคะ -
Envy --- ความริษยา - Gluttony --- ความตะกละ - Wrath --- ความโกรธ - Sloth
--- ความเกียจคร้าน

## แนวทางเล่าเรื่อง

-   โทน Dark Fantasy, เทพ ปีศาจ คำสาป และซากอารยธรรม
-   โครงสร้าง Lore สามารถแบ่งเป็น Acts หรือบทตามแนว ARPG
-   เมืองหลักมี NPC, ร้านค้า, ตลาด, โรงตีเหล็ก และบอร์ดกิจกรรม
-   เนื้อเรื่องหลักไม่ควรขัดขวางการฟาร์ม ผู้เล่นสามารถเลือกทำกิจกรรมหลักได้อย่างอิสระ
-   Lore ของบอส แผนที่ ไอเทม และ Codex ใช้เล่าเรื่องเสริม
-   รายละเอียดตัวละครพระเจ้า เทพ ปีศาจ และบทสรุปเนื้อเรื่องยังเปิดให้พัฒนาภายหลัง

------------------------------------------------------------------------

# 3. โครงสร้างการเล่นและประสบการณ์ผู้เล่น

-   เกมเป็น Single-player เป็นหลัก
-   โลกจำลองผู้เล่นอื่นด้วย AI Adventurers ที่เดินทาง ทำกิจกรรม เติบโต
    และแข่งขันกันเอง
-   มีเมืองหลักเพียงหนึ่งเมือง เป็น Safe Zone ไม่มีมอนสเตอร์
-   มีแผนที่ฟาร์มและพื้นที่กิจกรรมมากกว่า 40 แผนที่
-   การเดินทางใช้เส้นทางเชื่อมต่อและจุดวาร์ปที่ปลายทางเดิน
    ไม่ใช่เลือกวาร์ปไปทุกแห่งจากเมนูได้ทันที
-   มีดันเจี้ยนแบบเดี่ยว/ปาร์ตี้ AI, World Boss และกิจกรรมพิเศษ
-   ผู้เล่นสามารถจ้าง Mercenary เพื่อช่วยต่อสู้ โดยเฉพาะ World Boss
-   มี PvP กับ AI หลายโหมดและหลายสนามแยกจากแผนที่หลัก
-   มีระบบกิลด์ที่ผู้เล่นสร้างหรือเข้าร่วมได้ โดยกิลด์ AI จำลองพฤติกรรมสมาชิกจริง

------------------------------------------------------------------------

# 4. คลาสตัวละคร

## คลาสเริ่มต้น 6 คลาส

1.  Swordsman --- นักดาบ
2.  Archer --- นักธนู
3.  Mage --- นักเวท
4.  Assassin --- นักฆ่า
5.  Paladin --- อัศวินศักดิ์สิทธิ์
6.  Necromancer --- เนโครแมนเซอร์

คลาสใหม่สามารถเพิ่มผ่าน Major Update ได้โดยไม่จำเป็นต้องเริ่มตัวละครใหม่

## กฎคลาส

-   ทุกคลาสเลือก Sin Blessing ได้ทั้งเจ็ด
-   แต่ละคลาสมี 50 Class Skills
-   แต่ละคลาสมีจุดเด่น จุดอ่อน และรูปแบบการต่อสู้ของตนเอง
-   ความสามารถ Animation, VFX และ FX ต้องมีเอกลักษณ์แตกต่างกันระหว่างคลาส
-   ไม่มี Class Awakening และไม่มีการเปลี่ยนคลาสเป็นอาชีพขั้นสูง
-   ตัวละครพัฒนาผ่าน Level, Equipment, Skill Tree, Mastery และ Sin System
-   รูปลักษณ์พื้นฐานตายตัวตามคลาส ไม่มีระบบปรับใบหน้า สีผิว ทรงผม หรือเพศ
-   อุปกรณ์อาจเปลี่ยนรูปลักษณ์บน Sprite ได้ตามความเหมาะสมของระบบภาพ

## อาวุธ

-   ทุกคลาสใช้อาวุธได้เกือบทุกประเภท ไม่ล็อกตามคลาสอย่างเข้มงวด
-   อาวุธแต่ละชนิดมีระยะ ความเร็ว รูปแบบโจมตี และสกิลเฉพาะ
-   Build และ Skill Compatibility เป็นตัวกำหนดประสิทธิภาพมากกว่าข้อห้ามตามคลาส

------------------------------------------------------------------------

# 5. ระบบบาปทั้งเจ็ดและ Sin Synergy

ผู้เล่นเลือกบาปหลักหนึ่งอย่างตั้งแต่เริ่มเกม บาปที่เลือกเป็นพรติดตัวถาวร ไม่ใช่บัฟชั่วคราว

## ส่วนประกอบ

-   **Sin Blessing:** โบนัสค่าสถานะหรือความสามารถติดตัวถาวรจากบาปที่เลือก
-   **Sin Skills:** ชุดสกิลเฉพาะของบาป แยกจาก Class Skills
-   **Sin Skill Tree:** ผังพัฒนาสกิลบาป
-   **Sin Level:** เก็บ EXP เพื่อเพิ่มระดับพลังบาป
-   **Sin Materials:** วัตถุดิบจากบอสและดันเจี้ยน
-   **Sin Combo Chains:** คอมโบระหว่าง Class Skills และ Sin Skills
-   **Sin Transformation:** สถานะเปลี่ยนร่าง/เพิ่มพลังชั่วคราว
-   **Sin Awakening:** ปลดล็อกพลังบาปขั้นสูง
-   **Sin Resonance:** ปฏิกิริยาระหว่างพลังบาปกับสกิล
-   **Sin Synergy:** ปฏิกิริยาเฉพาะระหว่างคลาสกับบาปทั้งเจ็ด

พรบาปเป็นโบนัสถาวร ส่วน Transformation เป็นสถานะชั่วคราวและต้องแยกกันอย่างชัดเจน

## แนวทางเอกลักษณ์บาป

แนวทางด้านล่างเป็นทิศทางการออกแบบ ไม่ใช่ตัวเลขบาลานซ์สุดท้าย: - Pride:
พลังโจมตี/ความแม่นยำ/การยืนหยัดและการท้าทายศัตรู - Greed: การสะสมทรัพยากร
การโจมตีต่อเนื่อง และผลประโยชน์จากการสังหาร - Lust: การควบคุม เปลี่ยนสถานะ
และเอฟเฟกต์เสริมพลัง - Envy: การเลียนแบบ/ปรับตัว/ใช้ประโยชน์จากคุณสมบัติศัตรู -
Gluttony: ดูดกลืนพลัง ฟื้นฟู และแปลงทรัพยากร - Wrath: พลังระเบิด ความเสียหายสูง
และการตอบโต้ - Sloth: ควบคุมจังหวะ ลดความเร็วศัตรู และใช้พลังอย่างมีประสิทธิภาพ

------------------------------------------------------------------------

# 6. ระบบสกิล

## จำนวนและประเภท

50 สกิลต่อคลาส รวม 300 Class Skills สำหรับ 6 คลาสเริ่มต้น: - Active Skills
35 - Passive Skills 5 - Ultimate Skills 5 - Movement Skills 5

Sin Skills เป็นระบบแยกจาก 50 Class Skills

## การปลดล็อก

ผสมผสาน: - Level Unlock - Skill Points - Skill Tree -
เงื่อนไขปลดล็อกสกิลก่อนหน้า - เงื่อนไขพิเศษจากบอส ดันเจี้ยน หรือกิจกรรม

## การพัฒนา

-   Skill Level
-   Skill Upgrade Materials
-   Skill Evolution
-   Skill Branching
-   Skill Modification
-   Skill Mutation
-   Special Enhancement
-   Skill Mastery
-   Skill Combo
-   ปลดล็อกความสามารถพิเศษตามเงื่อนไข

## Loadout

-   จำกัดจำนวนสกิลที่ติดตั้งพร้อมกัน
-   มี Skill Loadout หลายชุด
-   Quick Swap
-   Activity Presets สำหรับ Farming, Boss Hunting และ PvP
-   บันทึก Build, Skill Tree และ Passive Skills
-   จัดวางสกิลลง Hotbar 10 ช่อง
-   จำกัดการเปลี่ยน Loadout ระหว่างต่อสู้เพื่อป้องกันการสลับ Build
    กลางคอมโบอย่างไม่สมดุล

------------------------------------------------------------------------

# 7. ค่าสถานะและการเติบโตตัวละคร

## Combat Stats

**Offensive** - Physical Damage - Magic Damage - Attack Speed - Cast
Speed

**Critical** - Critical Chance - Critical Damage

**Defensive** - HP - Defense - Evasion - Block - Resistance

**Utility** - Cooldown Reduction - Movement Speed - Life Steal

## Progression

-   EXP และ Character Level
-   Level Cap
-   แต้มค่าสถานะ
-   Equipment Progression
-   Skill Tree และ Passive
-   Paragon หลังถึง Level Cap
-   Mastery
-   Awakening ของตัวละคร/ระบบ Endgame ที่ไม่ใช่ Class Awakening
-   Advanced Progression, Ascension และ Prestige
-   ไม่มี New Game+ และไม่มีการรีเซ็ตเนื้อเรื่องเพื่อเริ่มรอบใหม่

ตัวเลข Level Cap, EXP Curve, Stat Scaling
และสูตรคำนวณยังต้องกำหนดผ่านการทดสอบ

------------------------------------------------------------------------

# 8. ระบบต่อสู้

## Combat Feel

-   Animation Cancel
-   Combo System
-   Hit Stop
-   Skill Buffer
-   Dynamic Animation
-   Perfect Timing
-   Advanced Cancel
-   Impact Feedback
-   Adaptive Responsiveness

## การเคลื่อนที่และหลบหลีก

-   Dodge Roll
-   Dash
-   Blink
-   I-Frames
-   Stamina
-   Perfect Dodge
-   Counter Attack
-   Chain Dash
-   Air Movement ตามความเหมาะสมของเกม 2D
-   Movement Skills เฉพาะบาปและอาวุธ

## Targeting

-   Auto Target
-   Manual Target
-   Lock-on
-   Target Priority
-   Position Targeting
-   Multi-target
-   Weak Point Targeting
-   Boss Part Lock
-   Smart Target Switching

## Camera

-   Top-down 2D
-   เคลื่อนที่ 4 หรือ 8 ทิศทาง (ยังไม่ตัดสิน)
-   รองรับมอนสเตอร์จำนวนมาก สกิลวงกว้าง และ Telegraph ของบอส

------------------------------------------------------------------------

# 9. ธาตุและสถานะผิดปกติ

## Elemental System

-   ธาตุหลักและธาตุพิเศษหลายประเภท
-   Elemental Damage
-   Resistance
-   Weakness
-   Elemental Interaction
-   Elemental Builds

รายชื่อธาตุและสูตรปฏิกิริยาจะออกแบบให้สัมพันธ์กับมอนสเตอร์และบอสแต่ละภูมิภาค

## Status Effects

**Basic:** Burn, Freeze, Poison, Stun, Slow, Bleed\
**Crowd Control:** Silence, Fear, Blind, Root, Interrupt\
**Elemental:** สถานะเฉพาะธาตุ\
**Sin Status:** สถานะพิเศษจากบาปทั้งเจ็ด

ใช้กับผู้เล่น มอนสเตอร์ บอส และ PvP กับ AI โดยต้องมีความต้านทานและ Diminishing
Returns เพื่อป้องกันการล็อกสถานะต่อเนื่องเกินสมดุล

## Recovery

-   HP/Mana Potions พร้อม Cooldown
-   Life Steal
-   Mana Leech
-   Regeneration
-   Healing Skills
-   Special Recovery Items จากบอสและดันเจี้ยน
-   Food Buffs เพิ่ม HP, Mana, Attack, Defense, Critical, Resistance และ
    Movement Speed
-   อาหารหลายระดับความหายาก รวมอาหารเฉพาะบอส ชุดอาหาร และ Secret Recipes

------------------------------------------------------------------------

# 10. อุปกรณ์ ไอเทม และ Loot (ไอเทมมากกว่า1500ชิ้น รวมทุกอย่าง อุปกรณ์ ของใช้ สวมใส่  วัตถุดิบ และ ไอเทมอื่นๆที่นอกเหนือจากนั้น เพิ่มมาให้มีมากกว่า1500ชิ้น)

## Rarity 7 ระดับ

1.  Common
2.  Uncommon
3.  Rare
4.  Epic
5.  Legendary
6.  Mythic
7.  Divine

## Affixes

-   Base Stats เช่น Damage, HP, Defense, Critical
-   Special Affixes เช่น Life Steal, Elemental Damage, Explode on Kill
-   Prefix และ Suffix หลายช่อง
-   Affix Tiers และระดับความแรง
-   ไอเทมชื่อเดียวกันมีคุณสมบัติแตกต่างกันได้

## Equipment Slots 9 ช่อง

1.  Weapon
2.  Helmet
3.  Armor
4.  Gloves
5.  Boots
6.  Belt
7.  Ring
8.  Ring
9.  Amulet

## Set Equipment

-   โบนัสเมื่อสวม 2/4/6 ชิ้น
-   Boss Sets และ Dungeon Sets
-   โบนัสอาจเพิ่ม Critical, Sin Skill Damage หรือปลดล็อกเอฟเฟกต์เฉพาะ

## Loot System

-   Drop Tables และ Drop Rates
-   Boss Exclusive Items
-   Rare Materials
-   Set Items และ Unique Items
-   Random Affixes
-   World Drops
-   Treasure Hunts
-   Loot Filter และ Rarity Highlight
-   Conditional Drops
-   Monster Exclusive Equipment
-   Collection Drops และ Material Drops
-   Rare/Ultra Rare Drops
-   ระบบป้องกัน Loot ซ้ำซ้อนและระบบช่วยลดความโชคร้าย (Pity/Protection)
    ที่ต้องออกแบบโดยไม่ทำลายความหายากของไอเทม

------------------------------------------------------------------------

# 11. การตีบวก รูน อัญมณี และการคราฟต์

## Enhancement

-   Enhancement/ตีบวก
-   Affix Reforge
-   Rune System
-   Gem System
-   Material Upgrade
-   มีโอกาสล้มเหลว
-   ไอเทมป้องกันความเสียหายและเพิ่มโอกาสสำเร็จ
-   ความเสี่ยงต้องท้าทายแต่ไม่ทำให้การฟาร์มสูญเปล่าโดยไร้เหตุผล

## Crafting

-   สร้างอาวุธ ชุดเกราะ เครื่องประดับ ยา รูน และอัญมณี
-   สูตรสร้างไอเทมระดับสูงถึง Divine
-   สุ่ม Affixes และคุณภาพ
-   Secret Recipes
-   Unique Equipment
-   Crafting Mastery
-   วัตถุดิบมาจากมอนสเตอร์ บอส และดันเจี้ยน ไม่ใช้ Gathering

------------------------------------------------------------------------

# 12. Inventory และเศรษฐกิจ

## Inventory

-   กระเป๋าตัวละครและคลังส่วนกลาง
-   หมวดหมู่ไอเทม
-   Item Weight จำกัดน้ำหนัก
-   แยกอุปกรณ์ ยา วัตถุดิบ การ์ด และหมวดอื่น
-   Auto/Manual Sort
-   Search
-   ป้องกันขาย/ลบไอเทมสำคัญ
-   Item Stacking

## Economy

-   เงินหลายประเภท
-   NPC Shops
-   Blacksmith
-   Potion/Special Shops
-   Secret Shops
-   ตลาดกลางและระบบซื้อขายแลกเปลี่ยน
-   วัตถุดิบจากกิจกรรม
-   Dynamic Market และ AI Trading ตามระบบ Living Economy
-   ไม่มีสกุลเงินพรีเมียมและไม่มีการซื้อเงินจริง

------------------------------------------------------------------------

# 13. โลก แผนที่ และการเดินทาง

## World Layout

-   เมืองหลัก 1 เมือง เป็น Safe Zone ไม่มีมอนสเตอร์
-   แผนที่อื่นอย่างน้อย 40 แผนที่ เป็นพื้นที่ฟาร์ม/สำรวจ/กิจกรรม
-   แต่ละแผนที่มีธีม มอนสเตอร์ และ Drop Table แตกต่างกัน
-   Biomes เช่น ป่า ทะเลทราย ภูเขาหิมะ หนองน้ำ ภูเขาไฟ และพื้นที่พิเศษ
-   Unique Monsters และ Regional Bosses
-   Dynamic Environment, Weather และ Hazards
-   Secret Areas, Danger Zones และ Progression Unlocks

## Navigation

-   แผนที่เชื่อมต่อกันเป็นโครงข่าย
-   จุดวาร์ปอยู่บริเวณปลายทางเดินหรือทางเชื่อม
-   ไม่สามารถเปิดเมนูแล้ววาร์ปไปทุกแผนที่ที่ยังไม่เคยเดินทางถึงได้
-   World Map, Waypoints, Teleport Gates และ Route Discovery
-   Dangerous Routes และ Travel Restrictions
-   เส้นทางบางส่วนเปลี่ยนได้ตามเหตุการณ์โลก
-   จุดวาร์ปที่ปลดล็อกแล้วช่วยให้เดินทางสะดวก แต่ต้องรักษาความรู้สึกของโลกที่เชื่อมต่อกัน

## Farming Zones

-   Level-Based Zones
-   Monster-Based Zones
-   Drop-Based Zones
-   Elite Zones
-   Rare Monster Spawns
-   Mini Boss Locations
-   Secret Farming Areas
-   High-Density Zones
-   Build-Specific Farming

## Spawn & Respawn

-   Fixed Spawn
-   Timed Respawn
-   Dynamic Spawn
-   Spawn Groups
-   Monster Population
-   Rare Spawn Conditions
-   Elite Spawn
-   Mini Boss Timers
-   Dynamic Density
-   Spawn Protection ป้องกันจำนวนมอนสเตอร์ล้นหรือเกิดผิดตำแหน่ง

------------------------------------------------------------------------

# 14. มอนสเตอร์และ AI

## Monster Types

-   Normal
-   Elite
-   Champion
-   Mini Boss
-   Dungeon Boss
-   World Boss
-   Demon
-   Angel
-   Divine Enemy
-   Monster Mutations
-   Secret Bosses

## AI Behavior

-   Aggro, Threat, Patrol, Chase, Retreat
-   Group Behavior
-   Skill Rotation
-   Boss Phases
-   Adaptive Difficulty
-   Unique Behavior
-   Limited Learning
-   AI ต้องไม่อ่านอินพุตผู้เล่นล่วงหน้า ไม่หลบทุกสกิลอย่างไร้เหตุผล และต้องมี
    Telegraph/ช่องโต้ตอบที่ยุติธรรม

------------------------------------------------------------------------

# 15. การดรอปและการกลายพันธุ์ของมอนสเตอร์

## Monster Loot Distribution (Q93)

-   มอนสเตอร์แต่ละชนิดมี Drop Table ของตน
-   Level-Based Drops
-   Unique Monster Drops
-   Drop Rate และ Rarity
-   Random Affixes
-   Elite/Rare Monster Bonus
-   Rare Drop และ Ultra Rare Drop
-   Monster Exclusive Equipment
-   Collection Drops
-   Material Drops
-   Treasure Rewards
-   Conditional Drops
-   Anti-Duplicate Loot Rules

## Monster Variants & Mutation (Q94)

-   Basic Variants
-   Elite และ Champion Variants
-   Elemental Mutations
-   Sin Mutations
-   Corrupted Monsters
-   Ancient Variants
-   Mythic Monsters
-   Random และ Multi-Stage Mutations
-   Hidden Mutations
-   Boss Mutations
-   การกลายพันธุ์เปลี่ยนรูปร่าง สถานะ สกิล และพฤติกรรม
-   Variant แต่ละชนิดมีรางวัลและ Drop Table เฉพาะ

------------------------------------------------------------------------

# 16. ฝ่ายมอนสเตอร์และพฤติกรรมเป็นกลุ่ม

## Monster Factions (Q95)

-   Monster Groups และการช่วยเหลือกัน
-   Monster Factions ตามเผ่าพันธุ์
-   Monster Hierarchy
-   Alpha Leaders
-   Territory Control
-   Rival Factions
-   Alliances
-   Invasions
-   Hunting Packs
-   Defensive Behavior
-   Dynamic Faction Events
-   ฝ่ายมอนสเตอร์สามารถเปลี่ยนกำลังและพื้นที่ครอบครองตามเหตุการณ์โลก

## Monster Intelligence & Combat AI (Q96)

-   Basic/Tactical/Adaptive AI
-   Behavior Profiles
-   Threat Assessment
-   Tactical Coordination
-   Skill Rotation
-   Learning Limits
-   Boss Intelligence
-   Weakness Exploitation
-   ข้อจำกัดด้านความยุติธรรม: AI ไม่อ่านอินพุต ไม่รู้อนาคต
    และต้องมีจุดอ่อนให้เรียนรู้และตอบโต้ได้

## Monster Hunting & Bounty (Q97)

-   Hunting Missions
-   Monster Bounties
-   Rare Monster Hunting
-   Legendary Hunts
-   World Targets
-   Dynamic Bounties
-   Hunting Contracts
-   Tracking
-   Monster Research
-   Rival Hunters
-   Special Rewards
-   Hunter Rankings

## ไม่มี Monster Capture (Q98)

-   ไม่มีระบบจับมอนสเตอร์
-   ไม่มีระบบฝึกมอนสเตอร์
-   ไม่มี Monster Companion
-   ไม่มี Monster Breeding หรือการครอบครองมอนสเตอร์
-   Mercenary เป็นระบบผู้ช่วยต่อสู้เพียงระบบหนึ่งที่แยกจากมอนสเตอร์

------------------------------------------------------------------------

# 17. ดันเจี้ยน

## ประเภทดันเจี้ยน

-   Normal
-   Elite
-   Boss
-   Endless
-   Challenge
-   Seasonal/กิจกรรมตามโอกาส (แต่ไม่มี Battle Pass หรือ Season Reset)
-   Procedural Generation
-   Hidden Rooms
-   Secret Bosses
-   Dungeon Modifiers
-   Difficulty Modes

## Dungeon & Boss Integration (Q108)

แนวทางที่เลือกใช้: - ดันเจี้ยนแต่ละแห่งมีธีม กลไก และบอสเฉพาะตัว - Boss Chains
และลำดับการเผชิญหน้าที่มีเหตุผล - Secret Bosses และ Hidden Boss Chambers -
Hidden Rooms, Puzzle Rooms, Trap Rooms และ Treasure Rooms - Dungeon
Mutations และ Random Events - Legendary Rewards และ Endgame Challenges -
ดันเจี้ยนบางแห่งมีเส้นทางทางเลือกและเงื่อนไขลับ - ดันเจี้ยนมีทั้งแบบตายตัวเพื่อสร้างเอกลักษณ์
และส่วนสุ่มเพื่อเพิ่ม Replayability - ไม่สุ่มจนทำให้ผู้เล่นหลงทางหรือทำให้ความสมดุลพัง

## Dungeon Exploration & Procedural Generation (Q109)

ผสม Fixed Layout กับ Procedural Modules: - ห้องหลักและบอสสำคัญออกแบบตายตัว -
ห้องย่อย เส้นทาง เหตุการณ์ กับดัก และสมบัติสุ่มจากชุดที่ผ่านการออกแบบ - มี Secret
Routes, Puzzle Rooms, Trap Rooms, Treasure Rooms และ Random Encounters -
มี Hidden Boss Chambers และเงื่อนไขเปิดห้องลับ - แต่ละดันเจี้ยนมีธีมและกฎเฉพาะ
ไม่ใช้การสุ่มแบบเดียวกันทุกแห่ง - สุ่มแบบ Seed เพื่อให้บันทึกผลและตรวจสอบข้อผิดพลาดได้ -
ความยากและรางวัลสัมพันธ์กัน - มีระบบป้องกัน Layout ที่ตัน เข้าถึงไม่ได้
หรือเกิดบอสในตำแหน่งผิด - มีจุดพัก/Checkpoint ตามความยาวดันเจี้ยนที่เหมาะสม -
ผู้เล่นเลือกความยากก่อนเข้า และเห็นคำเตือน Modifier สำคัญ

## รูปแบบการเล่นดันเจี้ยนที่แนะนำ

1.  **Short Run:** 5--10 นาที สำหรับฟาร์มเร็ว
2.  **Standard Run:** 10--20 นาที มีหลายห้องและบอส
3.  **Deep Dungeon:** 20--35 นาที มีเส้นทางลับและบอสหลายช่วง
4.  **Endless/Challenge:** ความยากเพิ่มขึ้นเป็นชั้นและทดสอบ Build

เวลาเป็นเป้าหมายการออกแบบเบื้องต้น ต้องทดสอบกับความเร็วการเล่นจริง

------------------------------------------------------------------------

# 18. บอสและ Raid

## World Boss & Raid (Q99)

-   Global Boss Events
-   Regional Bosses
-   Legendary Raid
-   Boss Phases
-   Destructible Parts
-   Enrage Mode
-   Secret Mechanics
-   AI Adventurer Participation
-   Mercenary Support
-   Difficulty Scaling
-   Exclusive Loot

## Boss Ranking & Contribution (Q100)

คำนวณผลงานหลายมิติ: - Damage - Healing - Support - การทำกลไกสำคัญ -
การทำลายชิ้นส่วน - การหลบกลไกและเอาตัวรอด - Kill Time - MVP - Performance
Grades - Boss Clear Records - AI Adventurer Rankings - Personal Loot -
Milestone Rewards - Seasonal Records แบบไม่รีเซ็ตตัวละคร - Anti-Exploit
Calculation

## Boss Challenge & Trials (Q101)

-   Basic Boss Challenge
-   Time Attack
-   Endless Boss Challenge
-   Advanced Boss Trials
-   Boss Gauntlet
-   Survival Trials
-   No-Hit Challenges
-   Restricted Build Trials
-   Random Boss Modifiers
-   Legendary Trials
-   Challenge Rewards และ Records

## Boss Difficulty & Scaling (Q102)

-   Fixed Difficulty
-   Level Scaling
-   Selectable Difficulty
-   HP/Damage/Resistance/Speed Scaling
-   Ascended Boss
-   Nightmare Boss
-   Mythic Boss
-   Progressive Scaling
-   Boss Affixes
-   Dynamic Mechanics
-   Challenge Modifiers
-   Reward Scaling
-   หลีกเลี่ยงการเพิ่ม HP อย่างเดียว ควรเพิ่มกลไกหรือรูปแบบโจมตีที่อ่านได้และโต้ตอบได้

## Boss Phase & Transformation (Q103)

-   หลายเฟสและ Enrage
-   Transformation
-   Hidden Phases
-   Multiple Transformations
-   Berserk Forms
-   Desperation Attacks
-   Environmental Changes
-   Phase-Specific Weaknesses
-   Adaptive Enrage
-   Secret Final Forms

**ข้อกำหนดพิเศษที่ยืนยัน:** บอสบางตัวมีร่างสุดท้ายที่ซ่อนอยู่
ต้องทำลายชิ้นส่วนเฉพาะหรือผ่านเงื่อนไขลับก่อนจึงปลดล็อกได้ ร่างสุดท้ายมีรูปลักษณ์ สกิล กลไก
และอาจมี Exclusive Drops แตกต่างจากเฟสก่อนหน้า

## Boss Weakness & Destruction (Q104)

-   Basic Weakness
-   Weak Point Targeting
-   Break & Stagger
-   Part Destruction
-   Armor Break
-   Part-Specific Loot
-   Weakness Exposure
-   Stagger Windows
-   Regeneration
-   Adaptive Weakness
-   Hidden Weak Points
-   Unique Break Mechanics
-   การทำลายชิ้นส่วนอาจปิดสกิล เปลี่ยนการเคลื่อนที่ หรือเปิด Secret Phase

## Boss Arena & Environment (Q105)

-   Environmental Hazards
-   Interactive Arena
-   Dynamic Arena
-   Destructible Environment
-   Arena Transformation
-   Weather Effects
-   Interactive Objects
-   Environmental Puzzles
-   Hazard Combos
-   Secret Arena Mechanics
-   Unique Arena Events

## Boss Rewards (Q106)

-   Basic Rewards
-   Boss Exclusive Drops
-   Randomized Loot
-   Legendary, Mythic และ Divine Items
-   Unique Boss Sets
-   Hidden Rewards
-   First-Kill Rewards
-   Conditional Loot
-   Part-Specific Equipment
-   Guaranteed Milestones
-   Rare Drop Protection

## Boss Rematch & Replay (Q107)

-   Boss Rematch และ Replay Arena
-   เลือกบอสที่เคยพบ/เคยชนะกลับมาต่อสู้
-   เลือกความยากและ Modifier
-   Boss Memory Records
-   Historical Boss Versions
-   Secret Phase Replay
-   Training Replay
-   Repeatable Rewards
-   ป้องกันการฟาร์มซ้ำที่ทำลายเศรษฐกิจ
-   Replay เป็นสนามจำลอง ไม่เปลี่ยนสถานะบอสในโลกจริง เว้นแต่กิจกรรมระบุไว้ชัดเจน

------------------------------------------------------------------------

# 19. ระบบ Mercenary

-   จ้างทหารทั่วไปจาก NPC ด้วยเงินในเกม
-   Mercenary พิเศษจากเควสต์ ดันเจี้ยน และบอส
-   มี Rarity และความสามารถต่างกัน
-   บทบาท Tank, DPS, Support
-   มี Level และ EXP
-   มีสกิลประจำตัว
-   สวมอาวุธ ชุดเกราะ และเครื่องประดับ
-   พัฒนาค่าสถานะและความสามารถ
-   มีระบบจัดทีมและคำสั่งพื้นฐาน
-   World Boss สามารถจ้างทหารช่วยได้
-   ไม่ใช่ Pet System และไม่ใช่ Monster Capture

ระบบ Loyalty, Traits หรือ Awakening เฉพาะ Mercenary ยังไม่ถูกยืนยัน
ไม่ควรเพิ่มเป็นข้อบังคับโดยไม่มีการตัดสินใจภายหลัง

------------------------------------------------------------------------

# 20. ระบบกิลด์และการเมือง

## Player Guild

-   ผู้เล่นสร้างกิลด์หรือเข้าร่วมกิลด์ได้
-   มีระดับกิลด์ ตำแหน่งสมาชิก และสิทธิ์
-   มีคลัง/เงินทุนกิลด์ตามความเหมาะสม
-   มีกิจกรรมและเป้าหมายกิลด์

## AI Guilds

-   กิลด์ AI มีสมาชิกและพฤติกรรมสมจริง
-   Guild Leadership และการเปลี่ยนผู้นำ
-   Guild Hierarchy
-   Alliances และ Rivalries
-   Betrayal และ Rebellion
-   Territory Control และ Expansion
-   Guild Wars หลายรูปแบบ
-   Dynamic Politics
-   AI Guilds ทำกิจกรรมได้แม้ผู้เล่นไม่อยู่ในโลก

## Guild War

-   หลายโหมดและหลายสนาม
-   สนามแยกจากแผนที่ฟาร์มหลัก
-   เล่นกับ AI ได้ทั้งหมด
-   มีเป้าหมายยึดพื้นที่ ป้องกันจุดสำคัญ หรือทำภารกิจตามกติกา
-   ผลสงครามส่งผลต่อชื่อเสียงและสถานะกิลด์ในโลกจำลอง
-   ต้องมีโหมดฝึกและระดับความยากเพื่อให้เล่นคนเดียวได้

------------------------------------------------------------------------

# 21. World Simulation และ AI Adventurers

โลกมี AI Adventurers ที่ทำหน้าที่เสมือนผู้เล่นอื่น: - เดินทางไปตามแผนที่ -
จัดปาร์ตี้และลงดันเจี้ยน - ล่าบอสและสำรวจพื้นที่ - ได้รับ EXP และ Level - หา ซื้อ สวมใส่
และเปลี่ยนอุปกรณ์ - ปรับ Build ตามประสบการณ์ - เปลี่ยนกิลด์ตามเหตุการณ์ - มีอาชีพ เช่น
นักล่าบอส นักผจญภัย พ่อค้า นักสำรวจ - มีเป้าหมายส่วนตัวระยะสั้นและระยะยาว -
สร้างกลุ่มและความสัมพันธ์ - มี Reputation, Rivalry และ Friendship - มี Memory
และ Personality Growth - มี Life Events, Retirement และ Departure - AI
บางตัวอาจเติบโตเป็น Legendary AI

## AI Personality

แต่ละ AI มี: - บุคลิกเฉพาะ - Memory ของเหตุการณ์ - Reputation - Rivalry -
Friendship - Dynamic Decisions - Personality Growth - Individual Goals -
Social Behavior

## ข้อจำกัดการจำลอง

เพื่อให้เว็บเกมทำงานได้จริง ไม่ควรจำลอง AI ทุกตัวทุกเฟรม: - ใช้ Simulation Tiers:
ใกล้ผู้เล่นจำลองละเอียด ไกลผู้เล่นจำลองแบบสรุป - บันทึกผลลัพธ์สำคัญเป็น World State -
ใช้รอบเวลา/เหตุการณ์แทนการคำนวณต่อเนื่องทั้งหมด - จำกัดจำนวน AI
ที่ทำงานเชิงลึกพร้อมกัน - AI
ที่ไม่ได้อยู่ใกล้ผู้เล่นยังเติบโตได้ผ่านการจำลองแบบประหยัดทรัพยากร -
ให้ผู้เล่นตรวจสอบประวัติ/ข่าวสารโลกได้ผ่าน Codex หรือ NPC

------------------------------------------------------------------------

# 22. Living Economy

-   AI Trading ซื้อขายระหว่างกัน
-   Dynamic Market ราคาเปลี่ยนตามอุปสงค์/อุปทาน
-   Merchant AI มีบุคลิกและความเชี่ยวชาญ
-   Guild Economy มีเงินทุนและกิจกรรมเศรษฐกิจ
-   Market Competition
-   Item Scarcity
-   Economic Events จากบอสและเหตุการณ์โลก
-   Rare Item Trading
-   ตลาดเปลี่ยนแปลงได้แม้ผู้เล่นไม่ได้เข้าไปยุ่งเกี่ยว

ต้องมี Price Bounds, Market Sinks และการควบคุมเงินเฟ้อเพื่อไม่ให้เงินในเกมไร้ค่า: -
ค่าซ่อมอุปกรณ์ - ค่าจ้าง Mercenary - ค่าคราฟต์/ตีบวก -
ภาษีตลาดหรือค่าธรรมเนียมที่เหมาะสม - NPC ซื้อขายในราคาที่มีขอบเขต - ป้องกัน AI
สร้างเงินหรือไอเทมไม่จำกัด

------------------------------------------------------------------------

# 23. World Events และ World Persistence

## Living World Events

-   Scheduled Events
-   Random Events
-   Dynamic Events
-   AI-Driven Events
-   Wars & Invasions
-   City Destruction
-   City Restoration
-   Monster Invasions
-   World Boss Events
-   Persistent World Changes ทั้งชั่วคราวและถาวร

## World Persistence

-   World History
-   Persistent Consequences
-   City Restoration
-   Leadership Changes
-   Territory Ownership
-   Economic Consequences
-   NPC Evolution
-   Permanent Changes
-   Dynamic World History แม้ผู้เล่นไม่ได้อยู่ในพื้นที่

**ข้อกำหนดด้านความปลอดภัยของการออกแบบ:** เมืองหลักเป็น Safe Zone
ที่ไม่มีมอนสเตอร์ตามที่กำหนด
เหตุการณ์ทำลายเมืองจึงควรเกิดกับพื้นที่นอกเมืองหลักหรือเป็นเหตุการณ์เชิงภาพ/เนื้อเรื่องที่ไม่ทำลายฟังก์ชัน
Safe Zone ถาวร

------------------------------------------------------------------------

# 24. PvP กับ AI และ Guild War

-   ไม่มีข้อบังคับให้เล่นกับผู้เล่นจริง
-   PvP หลายโหมด: Arena 1v1, Ranked, Tournament, Survival, Team Battle
-   Boss-like AI Champions
-   Custom Rules
-   Build Testing
-   Training Mode
-   Adaptive AI
-   หลายสนาม หลายแผนที่ แยกจากแผนที่หลัก
-   บอทต้องสมจริงเหมือนผู้เล่นจริง แต่ไม่โกงหรืออ่านอินพุตล่วงหน้า
-   มีระดับความยาก Easy/Normal/Hard หรือระดับเทียบเท่า
-   ค่าสถานะ AI เทียบเท่าหรือสูงกว่าผู้เล่นตามระดับ แต่ไม่เกินขอบเขตที่ยุติธรรม
-   PvE/PvP Scaling แยกกัน
-   Class, Skill และ Build Balance
-   AI Balance Testing
-   Patch Balance และตรวจจับ Build ที่แรงผิดปกติ

------------------------------------------------------------------------

# 25. Endgame และ Challenge

-   Level Cap
-   Paragon
-   Mastery
-   Character Awakening/Ascension ที่ไม่ใช่ Class Awakening
-   Endgame Maps
-   Boss Challenges
-   Ascension
-   Prestige
-   Infinite Progression แบบมี Soft Cap/ผลตอบแทนลดลงเพื่อรักษาสมดุล
-   ไม่มี New Game+
-   ไม่มี Battle Pass และไม่มี Season Reset
-   Endgame Seasons ในแง่กิจกรรม/สถิติอาจใช้ได้ แต่ต้องไม่รีเซ็ตตัวละครหรือบังคับซื้อ
    Pass
-   Difficulty Scaling และ Challenge Modifiers

------------------------------------------------------------------------

# 26. เควสต์ Achievement Ranking และ Codex

## Quest System

-   Main
-   Side
-   Daily
-   Weekly
-   Hunting
-   Bounty
-   Boss Hunt
-   Dynamic
-   Repeatable
-   Secret
-   Achievement
-   Unlock Quests

## Achievement

-   Combat
-   Boss Hunting
-   Exploration
-   Crafting
-   Collection
-   PvP
-   Achievement Tiers
-   Titles
-   Hidden Achievements
-   Rare Titles
-   Legendary Feats
-   Collection Milestones
-   Leaderboards

## Ranking

-   Global
-   Class
-   Sin
-   Boss Speedrun
-   Damage
-   Combat Power
-   Boss Kill
-   PvP
-   Seasonal Records
-   Rank Rewards
-   Rank History

## Codex & Collection

-   Monster Codex
-   Boss Codex พร้อมรูปแบบโจมตีและประวัติการล่า
-   Item Collection
-   Material Collection
-   World Codex
-   Discovery Records
-   Collection Rewards
-   Completion Bonus
-   Secret Entries

------------------------------------------------------------------------

# 27. ระบบรางวัลและการเข้าสู่เกม

## Login Rewards

-   Daily Rewards
-   Weekly Rewards
-   Monthly Rewards
-   Milestone Rewards
-   เงิน ไอเทม วัตถุดิบ อุปกรณ์ และไอเทมหายาก
-   เชื่อมกับกิจกรรมและ Achievement
-   ทำงานกับ Local Save โดยไม่ต้องมีเซิร์ฟเวอร์ออนไลน์

**ข้อจำกัด:** เนื่องจากใช้ Local Save ผู้เล่นอาจเปลี่ยนเวลาระบบเพื่อรับรางวัลซ้ำได้
การป้องกันทำได้เพียงระดับหนึ่ง เช่น บันทึก timestamp ล่าสุด ตรวจจับเวลาย้อนหลัง
และเตือนเมื่อเวลาผิดปกติ ไม่สามารถรับประกันความปลอดภัยแบบเซิร์ฟเวอร์กลางได้

## ไม่มี Battle Pass

-   ไม่มี Free/Premium Track
-   ไม่มี Season Reset
-   ไม่มี Seasonal Progression ที่บังคับให้เริ่มใหม่
-   Daily/Weekly/Monthly/Milestone Rewards ยังคงมี

------------------------------------------------------------------------

# 28. UI, HUD และ Hotbar

## HUD

-   HP, Mana และ Resource
-   EXP และ Level
-   Skill Bar และ Cooldowns
-   Mini-map
-   Inventory
-   Character Panel
-   Skill Interface
-   Quest Interface
-   Damage Numbers
-   Combat Log
-   Buff/Debuff Display
-   Notifications
-   Customizable UI

## Hotbar

-   มี 10 ช่องจริง
-   ใช้กำหนดสกิลหรือไอเทม
-   จัดเรียงและเปลี่ยนชุดได้
-   เชื่อมกับ Skill Loadout Presets
-   ปุ่มลัดและตำแหน่งหน้าจอยังต้องกำหนดในขั้น UI Implementation

------------------------------------------------------------------------

# 29. ภาพ เสียง และการนำเสนอ

## Graphics

-   2D Top-down Pixel Art
-   Dark Fantasy Palette
-   Pixel Sprites สำหรับตัวละคร มอนสเตอร์ บอส และสภาพแวดล้อม
-   อุปกรณ์มีรูปลักษณ์แตกต่างกัน
-   Skill VFX และ FX แยกเอกลักษณ์แต่ละคลาส
-   Sprite Animation และจำนวนทิศทางยังไม่ต้องออกแบบในช่วงนี้

## Audio

-   ยังไม่พัฒนาระบบเสียงในช่วงนี้
-   สามารถวางหมวด Audio Settings ไว้ในเมนู แต่การทำเสียงจริงเป็นงานภายหลัง

------------------------------------------------------------------------

# 30. Save/Load และ Character Slots

## Local Save

บันทึกใน Browser เท่านั้น ไม่มี Cloud Save และไม่ซิงก์ข้ามอุปกรณ์

ข้อมูลที่ต้องบันทึก: - ตัวละคร Level และ Stats - Skill Build และ Loadouts -
Equipment และ Inventory - เงินและวัตถุดิบ - Quest Progress - Dungeon/Boss
Records - Achievements - Codex/Collection - World State ที่จำเป็น

## Character Slots

-   มีหลาย Character Slots
-   สร้าง ลบ เปลี่ยนชื่อ และเลือกตัวละคร
-   แต่ละตัวมีคลาส เลเวล ค่าสถานะ สกิล และอุปกรณ์ของตน
-   บันทึกแยกกันใน Local Save
-   จำนวนช่องและการมีคลังร่วมยังไม่กำหนด

## Death & Penalty

-   เกิดใหม่ที่เมืองหรือจุดเกิด
-   เสีย EXP บางส่วน แต่ไม่ลดเลเวล
-   อุปกรณ์เสียความทนทานและต้องซ่อม
-   ไม่ทำไอเทมหายถาวร
-   บางดันเจี้ยนมี Checkpoint
-   ไม่มีกฎ Hardcore และไม่มีตัวละครตายถาวร

------------------------------------------------------------------------

# 31. Settings, Accessibility และ Performance

## Game Settings

-   Graphics และ Resolution
-   Controls และ Key Remapping
-   Gameplay
-   UI
-   Audio Category (ยังไม่พัฒนาระบบเสียง)
-   Accessibility
-   Custom HUD
-   Settings Presets

## Language

-   ภาษาไทยและภาษาอังกฤษ
-   สลับภาษาใน Game Settings
-   แปล UI/HUD, ไอเทม, อาวุธ, ชุดเกราะ, สกิล, Stats, Effects, Quests,
    Dungeons, Bosses และบทสนทนา
-   รองรับฟอนต์ไทยและอังกฤษ

## Accessibility

-   ปรับขนาด UI และข้อความ
-   Contrast และ Color Filters
-   ปรับ Controls
-   Visual Indicators สำหรับพื้นที่โจมตี
-   Combat Assistance ช่วยเลือกเป้าหมาย
-   ปรับความเร็ว/ความลื่นไหลของการต่อสู้
-   ลด/ปิด Screen Effects
-   ลดแสงแฟลชและเอฟเฟกต์โจมตี
-   ตัวเลือกช่วยเหลือเพิ่มเติม

## Performance

-   ปรับ FPS, Resolution และ Rendering
-   ปรับคุณภาพกราฟิก/เอฟเฟกต์
-   ลด Particle
-   Adaptive Quality
-   Object Pooling
-   Asset Loading Optimization
-   จัดการ CPU/GPU/Memory
-   รองรับมอนสเตอร์จำนวนมาก
-   Low-Spec Options

------------------------------------------------------------------------

# 32. Security และ Data Integrity

-   ตรวจสอบเงิน ไอเทม เลเวล Stats และ Damage ที่ผิดปกติ
-   Data Integrity Check
-   Save Validation
-   Backup & Recovery
-   ป้องกัน Save เสียหาย
-   ตรวจจับการแก้ไขข้อมูลผิดปกติ
-   ไม่รบกวนการเล่น Single-player ปกติ

เนื่องจากเกมใช้ Local Save
การป้องกันการแก้ไขข้อมูลไม่สามารถเทียบเท่าเกมออนไลน์ที่ตรวจสอบจากเซิร์ฟเวอร์ได้
ควรเน้นการตรวจสอบความเสียหาย การสำรอง และการกู้คืน
มากกว่าการอ้างว่าป้องกันการโกงได้สมบูรณ์

------------------------------------------------------------------------

# 33. Update และการขยายเกม

-   Content Updates เพิ่มไอเทม มอนสเตอร์ บอส และดันเจี้ยน
-   Major Updates เพิ่มคลาส แผนที่ และ Gameplay Systems
-   Expansions เพิ่มพื้นที่ โลก และเนื้อหาขนาดใหญ่
-   Update Roadmap
-   Patch Notes
-   Version Management
-   ตรวจสอบความเข้ากันได้กับ Save เก่า
-   เพิ่มคลาสใหม่โดยไม่ต้องเริ่มตัวละครใหม่
-   ไม่มี Mod Support

------------------------------------------------------------------------

# 34. สิ่งที่ไม่มีในเกม

ข้อกำหนดที่ยืนยันชัดเจน: - ไม่มี Pet System - ไม่มี Monster Capture/Taming - ไม่มี
Housing - ไม่มี Gathering เช่น ตกปลา ขุดแร่ หรือเก็บสมุนไพร - ไม่มี Hardcore
Mode - ไม่มี New Game+ - ไม่มี Class Awakening - ไม่มี Battle Pass -
ไม่มีระบบซื้อเงินจริง/Microtransactions - ไม่มี Pay-to-Win - ไม่มี Mod Support -
ไม่มี Cloud Save - ไม่มีการบังคับเล่น Multiplayer กับคนจริง -
ไม่มีระบบเสียงในช่วงพัฒนาแรก - ไม่มีการปรับแต่งรูปลักษณ์พื้นฐานตัวละคร

------------------------------------------------------------------------

# 35. ข้อเสนอการออกแบบเพิ่มเติมและหลักการสนุก

ส่วนนี้เป็นแนวทางที่ทีมออกแบบรับผิดชอบเพิ่มเติมตามที่ผู้ใช้มอบหมาย
ไม่ใช่ข้อกำหนดที่ผู้ใช้เลือกแยกทีละข้อ

## 35.1 ทำให้การฟาร์มมีเป้าหมาย

ทุกแผนที่ควรมีเหตุผลให้กลับไป: - ไอเทมเฉพาะแผนที่ - มอนสเตอร์หายาก -
วัตถุดิบคราฟต์เฉพาะ - การ์ด/Collection หรือ Codex Entry - Mini Boss และ World
Event - Build ที่เหมาะกับแผนที่นั้น

ควรมี Loot Filter ที่ช่วยให้ผู้เล่นเห็นของสำคัญโดยไม่ต้องเก็บทุกชิ้น

## 35.2 ลดความน่าเบื่อจากการฟาร์มซ้ำ

-   ใช้ Rare Spawn และ Dynamic Events เป็นระยะ
-   มีเส้นทางฟาร์มหลายแบบ
-   มีโบนัสกิจกรรมที่เปลี่ยนไปโดยไม่ทำให้แผนที่เดิมไร้ค่า
-   เพิ่มระบบ Target Farming ให้ผู้เล่นเลือกฟาร์มแหล่งไอเทมที่ต้องการได้
-   ใช้ Pity แบบจำกัดเฉพาะรางวัลบางประเภท เพื่อไม่ให้ผู้เล่นโชคร้ายตลอดไป
    แต่ไม่รับประกัน Divine ทุกชิ้นง่ายเกินไป

## 35.3 ทำให้ Build มีความหมาย

-   ทุกคลาสควรมีหลายแนว Build ที่เล่นได้จริง
-   Sin Blessing แต่ละแบบต้องเปลี่ยนแนวทางการเล่น ไม่ใช่เพียงเพิ่มตัวเลขเล็กน้อย
-   อุปกรณ์และสกิลควรมี Synergy
-   มี Training Dummy ให้ทดสอบ Damage/DPS
-   แยก PvE/PvP Scaling เพื่อไม่ให้การปรับ PvP ทำลาย Build PvE

## 35.4 ความยุติธรรมของบอส

-   Telegraph ต้องอ่านได้ชัด
-   การโจมตีรุนแรงต้องมีช่องหลบหรือวิธีรับมือ
-   บอสไม่ควรใช้ท่าที่หลบไม่ได้โดยไม่มีสัญญาณ
-   Secret Phase ต้องมีเงื่อนไขที่ค้นพบได้จากการสังเกตหรือ Codex
    ไม่ใช่สุ่มเดาอย่างไร้เหตุผล
-   Part Destruction ต้องมีผลต่อการต่อสู้จริง
-   ความยากสูงควรเพิ่มกลไก ไม่ใช่แค่เพิ่ม HP มหาศาล

## 35.5 AI โลกที่สมจริงแต่ไม่กินทรัพยากร

-   จำลอง AI ใกล้ผู้เล่นอย่างละเอียด
-   AI ที่อยู่ไกลใช้ Simulation แบบสรุป
-   เหตุการณ์สำคัญถูกบันทึกลง World History
-   AI ต้องมีเป้าหมายและข้อจำกัด ไม่สามารถสร้างไอเทม/เงินจากความว่างเปล่า
-   โลกต้องไม่ต้องรัน NPC หลายพันตัวทุกเฟรมเพื่อให้ดูมีชีวิต

## 35.6 ความคืบหน้าระยะยาว

-   มีเป้าหมายระยะสั้นจาก Daily/Weekly
-   มีเป้าหมายระยะกลางจาก Set, Mastery และ Dungeon
-   มีเป้าหมายระยะยาวจาก Divine Gear, Legendary Bosses และ Codex
-   ไม่มีระบบรีเซ็ตความก้าวหน้าที่บังคับให้ผู้เล่นเริ่มใหม่
-   รางวัลจาก Endgame ควรมีทั้งพลัง ความสวยงาม ฉายา และความสำเร็จ

## 35.7 ความสะดวกในการเล่น

-   Hotbar 10 ช่องต้องใช้งานได้จริง
-   Loadout Presets ต้องเปลี่ยนได้ง่ายนอกการต่อสู้
-   Inventory ต้องมี Sort, Search และ Lock
-   แผนที่ต้องแสดงทางเชื่อมและจุดวาร์ป
-   บอสและดันเจี้ยนต้องแสดงระดับความยากและรางวัลสำคัญก่อนเข้า

------------------------------------------------------------------------

# 36. โครงสร้างการพัฒนาและลำดับความสำคัญ

เกมมีขอบเขตใหญ่มาก การสร้างทุกระบบพร้อมกันจะทำให้ตรวจสอบคุณภาพไม่ได้
จึงควรพัฒนาเป็นช่วง

## Phase 1: Playable Core

-   ตัวละคร 6 คลาสในรูปแบบต้นแบบ
-   Top-down Movement และ Combat
-   Hotbar 10 ช่อง
-   มอนสเตอร์พื้นฐานและ AI
-   EXP, Level, Stats
-   Inventory และ Equipment
-   Local Save
-   เมืองหลักและแผนที่ฟาร์มต้นแบบ 2--3 แผนที่

**เป้าหมาย:** เล่นวนลูปต่อสู้ เก็บของ สวมใส่ และบันทึกเกมได้จริง

## Phase 2: Build & Loot

-   7 Sin Blessings
-   Class Skills และ Sin Skills โครงสร้างหลัก
-   Skill Tree และ Loadout
-   Rarity, Affixes, Drop Tables
-   Enhancement, Crafting
-   Potion และ Food Buff
-   Training Dummy

**เป้าหมาย:** Build มีความแตกต่างและการฟาร์มให้รางวัลที่จับต้องได้

## Phase 3: World & Dungeon

-   เมืองหลักสมบูรณ์
-   เครือข่ายแผนที่และจุดวาร์ป
-   ขยายแผนที่มากกว่า 40 แผนที่เป็นแผนงานเนื้อหา
-   Dungeon Generation
-   Monster Variants/Factions
-   Hunting/Bounty
-   Boss Phases และ Part Destruction

**เป้าหมาย:** โลกมีพื้นที่และกิจกรรมหลากหลาย

## Phase 4: AI Simulation

-   AI Adventurers
-   AI Guilds
-   Personality/Memory/Reputation
-   Guild Politics
-   Living Economy
-   World Events และ Persistence

**เป้าหมาย:** โลกเปลี่ยนแปลงได้โดยไม่ต้องมีผู้เล่นจริง

## Phase 5: Endgame

-   World Boss/Raid
-   Boss Challenge
-   Difficulty Scaling
-   Ranking
-   PvP กับ AI
-   Guild War
-   Paragon/Mastery/Ascension
-   Codex และ Collection

**เป้าหมาย:** มีความก้าวหน้าระยะยาวและกิจกรรมท้ายเกม

## Phase 6: Polish & Release

-   Localization ไทย/อังกฤษ
-   Accessibility
-   Performance Optimization
-   Save Backup/Recovery
-   Security Validation
-   Tutorial
-   Settings
-   QA และ Balance Testing

**เป้าหมาย:** เกมเสถียร เข้าใจง่าย และเล่นได้บน Browser ตามสเปกเป้าหมาย

------------------------------------------------------------------------

# 37. รายการที่ยังไม่กำหนดและต้องทดสอบ

สิ่งต่อไปนี้ไม่ควรเดาเป็นข้อสรุปถาวร: - สูตร Damage, Defense, Resistance และ
Critical - Level Cap และ EXP Curve - จำนวน Character Slots - รายละเอียด
Shared Storage - จำนวนสกิลที่ติดตั้งพร้อมกัน - ปุ่มลัด Hotbar และ Layout สุดท้าย -
จำนวนทิศทาง Sprite (4 หรือ 8) - รายละเอียด Sprite Animation -
รายชื่อธาตุทั้งหมดและสูตร Elemental Reaction -
จำนวนระดับความยากและตัวคูณแต่ละระดับ - Drop Rates และโอกาส Divine/Mythic -
ราคาตลาดและสูตร Dynamic Economy - ระยะเวลา Respawn ของมอนสเตอร์และบอส -
จำนวน AI ที่จำลองพร้อมกัน - รายละเอียด Mount System (ยังไม่ได้ตัดสินใจว่ามีหรือไม่มี) -
วิธีป้องกันการปรับเวลาเพื่อ Login Rewards - รายละเอียด Mercenary
Traits/Loyalty/ระบบขั้นสูงที่ยังไม่ยืนยัน - สเปก Browser ขั้นต่ำและงบประมาณ
Performance

ตัวเลขทุกค่าควรผ่านการทดสอบ Playtest และ Balance ก่อนล็อกเป็นค่าจริง

------------------------------------------------------------------------

# 38. เกณฑ์ตรวจรับเกม

เกมจะถือว่าผ่านแกนหลักเมื่อ: 1. ผู้เล่นสร้างตัวละครและเลือกหนึ่งในหกคลาสได้ 2. ผู้เล่นเลือก
Sin Blessing หนึ่งในเจ็ดได้ และโบนัสเป็นแบบถาวร 3. ผู้เล่นเคลื่อนที่ ต่อสู้ ใช้สกิล
และหลบหลีกได้ตอบสนอง 4. Hotbar มี 10 ช่องและใช้งานสกิล/ไอเทมได้ 5. มอนสเตอร์มี
AI, Drop Table และ Respawn 6. ไอเทมมี Rarity และ Affixes 7. ผู้เล่นเก็บ สวมใส่
คราฟต์ และพัฒนาอุปกรณ์ได้ 8. มีเมืองปลอดภัยและแผนที่เชื่อมต่อกัน 9. มีดันเจี้ยน บอสหลายเฟส
และรางวัลเฉพาะ 10. ผู้เล่นจ้าง Mercenary ได้ 11. Save/Load ทำงานใน Browser
และมีระบบสำรอง/กู้คืน 12. AI ไม่อ่านอินพุตล่วงหน้าและไม่ใช้พฤติกรรมโกง 13.
เกมรองรับภาษาไทยและอังกฤษ 14. เกมทำงานได้ใน Performance Budget ที่กำหนด 15.
ระบบสำคัญไม่ทำให้ Save เก่าเสียเมื่ออัปเดต

------------------------------------------------------------------------

# 39. บทสรุป

DIVINE SINS: The Fall of God คือ 2D Top-down Dark Fantasy ARPG
ที่ให้ผู้เล่นสร้างตัวละครจากหนึ่งในหกคลาส เลือกพรจากบาปทั้งเจ็ด และพัฒนาตัวเองผ่านการต่อสู้
การฟาร์ม การล่าบอส การสร้างอุปกรณ์ และการสร้าง Build

จุดเด่นของเกมคือการผสมระบบ ARPG ที่มี Loot และ Build ลึก เข้ากับโลกจำลองที่ AI
Adventurers, กิลด์, เศรษฐกิจ และเหตุการณ์ต่าง ๆ เปลี่ยนแปลงได้เอง
ผู้เล่นยังคงเล่นคนเดียวได้โดยไม่ถูกบังคับให้พึ่งผู้เล่นจริง

**หลักการสุดท้าย:** ทุกระบบต้องเพิ่มความสนุกหรือเพิ่มทางเลือกให้ผู้เล่น
หากระบบใดซับซ้อนแต่ไม่สร้างประสบการณ์ที่ดี ให้ลดความซับซ้อนนั้นลง
ความใหญ่ของเกมไม่มีความหมายหากการเล่นจริงไม่น่าสนุก

เอกสารนี้เป็นฐานข้อกำหนดสำหรับการออกแบบรายละเอียด การทำ Prototype การพัฒนา
และการทดสอบในขั้นต่อไป

------------------------------------------------------------------------

# 40. Admin System และคำสั่ง /gm0123

## 40.1 วัตถุประสงค์

เกมมีเมนูผู้ดูแลระบบสำหรับผู้พัฒนาและผู้ทดสอบ ใช้ตรวจสอบสถานะเกม ทดสอบระบบ
สร้างสถานการณ์ QA และแก้ไขข้อมูลทดสอบ โดยไม่เป็นช่องทางโกงสำหรับผู้เล่นทั่วไป

คำสั่งที่กำหนด:

`/gm0123`

เมื่อพิมพ์คำสั่งในช่อง Chat/Command Console ที่รองรับ ให้ระบบตรวจสิทธิ์ก่อนเปิด Admin
Menu

## 40.2 ข้อกำหนดความปลอดภัย

-   คำสั่ง `/gm0123` เป็นเพียงตัวกระตุ้น UI ไม่ใช่รหัสผ่านหรือหลักฐานยืนยันตัวตน
-   ห้ามฝัง Admin Secret, Master Password หรือ Private Key ไว้ใน
    JavaScript/ไฟล์ที่ส่งให้ Browser
-   การอนุญาตสิทธิ์ต้องตรวจจากฝั่ง Server หรือ Development Gateway ที่เชื่อถือได้
-   ในโหมด Local Development สามารถใช้ Developer Build Flag และ Local
    Admin Session ได้
-   ใน Production ต้องปิด Admin Tools เป็นค่าเริ่มต้น และเปิดเฉพาะบัญชีที่ได้รับอนุญาต
-   ทุกคำสั่งเปลี่ยนแปลงข้อมูลต้องตรวจสอบสิทธิ์และความถูกต้องของข้อมูล
-   มี Audit Log บันทึกผู้สั่ง เวลา การกระทำ และผลลัพธ์
-   คำสั่งอันตราย เช่น ลบตัวละคร รีเซ็ตข้อมูล หรือแก้เศรษฐกิจ ต้องมี Confirmation
-   Admin Action ที่กระทบ Save ต้องสร้าง Backup ก่อน
-   ห้ามให้ผู้เล่นทั่วไปเรียก Admin API โดยตรงได้ แม้จะรู้ชื่อ Endpoint
-   Local Single-player mode ต้องแสดงคำเตือนว่า Client-side Save
    สามารถถูกแก้ไขได้ และไม่ใช่ระบบป้องกันโกงแบบ Server Authoritative

## 40.3 หมวดเมนู Admin

1.  **Dashboard**
    -   เวอร์ชันเกม
    -   FPS และ Frame Time
    -   Memory Usage
    -   จำนวน Entity/Monster/AI ที่กำลังทำงาน
    -   Save Status
    -   Error/Warning Summary
2.  **Player Management**
    -   ดู Character Level, Stats, Equipment, Inventory
    -   ปรับ Level/EXP ใน Development Mode
    -   เพิ่ม/ลบเงินและวัตถุดิบสำหรับทดสอบ
    -   ปลดล็อกแผนที่และ Codex
    -   ฟื้นฟู HP/Mana
    -   Teleport ไปยังแผนที่หรือจุดทดสอบ
    -   Reset Test Character
3.  **Item & Loot Tools**
    -   สร้างไอเทมตาม Item ID
    -   เลือก Rarity และ Affix สำหรับ QA
    -   จำลอง Drop Table
    -   ตรวจสอบ Drop Rate
    -   ล้างไอเทมทดสอบ
    -   ตรวจสอบ Unique/Boss Exclusive Items
4.  **Monster Tools**
    -   Spawn/Despawn Monster
    -   เลือก Variant/Mutation
    -   ปรับ Level และ Difficulty
    -   แสดง Aggro/Threat/AI State
    -   Force Respawn
    -   Freeze AI เฉพาะโหมดทดสอบ
5.  **Boss & Dungeon Tools**
    -   เริ่ม/จบ Encounter
    -   เลือก Boss Phase
    -   เปิด Hidden Phase สำหรับ QA
    -   ทำลาย/คืนสภาพ Boss Parts
    -   สร้าง Dungeon Seed
    -   แสดง Dungeon Layout Graph
    -   เปิด/ปิด Trap, Puzzle และ Secret Room
    -   จำลอง Clear/Fail
6.  **Skill & Combat Lab**
    -   ทดสอบ Class Skill และ Sin Skill
    -   ปรับ Cooldown/Resource ใน Test Session
    -   เปิด Training Dummy
    -   แสดง Damage Formula Breakdown
    -   ตรวจสอบ Hitbox, Hurtbox และ Telegraph
    -   แสดง Combat Event Log
7.  **AI World Simulation**
    -   ดู AI Adventurer
    -   ดู Personality/Memory/Goals
    -   ดู Guild/Faction State
    -   เร่ง/หยุด Simulation Clock ใน Development Mode
    -   จำลอง World Event
    -   ตรวจสอบ AI Pathfinding และ Economy Transactions
8.  **World & Event Control**
    -   Teleport
    -   เปิด/ปิด Dynamic Event
    -   เปลี่ยนสภาพอากาศใน Test Map
    -   ตรวจสอบ Map Connections
    -   ตรวจสอบ Spawn Density
    -   Reset Test Instance
9.  **Economy & Guild**
    -   ตรวจสอบ Market Listings
    -   ดู Supply/Demand
    -   จำลอง Transaction
    -   ตรวจสอบ Guild Funds
    -   จำลอง Guild War
    -   ตรวจสอบ Currency Sinks
10. **Save & Diagnostics**
    -   ดู Save Metadata
    -   Validate Save
    -   Backup/Restore
    -   Export/Import เฉพาะเมื่อระบบนี้ได้รับการอนุมัติและออกแบบความปลอดภัยแล้ว
    -   ตรวจสอบ Schema Version
    -   แสดง Error Log โดยไม่เปิดเผยข้อมูลลับ
11. **QA & Performance**
    -   FPS Counter
    -   Frame Time Graph
    -   Entity Count
    -   Draw Call/Render Statistics ตามความสามารถของ Renderer
    -   Particle Count
    -   Asset Cache Status
    -   Simulate Low-End Device
    -   Automated Test Scenarios

## 40.4 UX ของ Admin Menu

-   เปิดด้วย `/gm0123` หลังผ่าน Permission Check
-   มีแถบค้นหาคำสั่ง
-   มีหมวดหมู่และ Breadcrumb
-   แสดงสถานะ Development/Production ชัดเจน
-   ปุ่ม Dangerous Action แยกจากคำสั่งทั่วไป
-   มี Undo เฉพาะคำสั่งที่ย้อนกลับได้
-   มี Confirmation Dialog สำหรับการกระทำถาวร
-   ปิดด้วยปุ่ม Close หรือ Escape
-   Admin Menu ต้องไม่บังการเล่นโดยไม่ตั้งใจ
-   คำสั่งทั้งหมดต้องเรียกผ่าน Service Layer ไม่แก้ State กระจัดกระจายจาก UI

## 40.5 ตัวอย่าง Command Routing

-   `/gm0123` --- เปิด Admin Menu หลังตรวจสิทธิ์
-   `/help` --- แสดงคำสั่งที่ผู้ใช้มีสิทธิ์ใช้
-   `/whoami` --- แสดงสถานะสิทธิ์ของ Session
-   `/admin status` --- แสดงสถานะระบบ เฉพาะ Admin
-   `/admin help` --- แสดงคำสั่ง Admin ที่ได้รับอนุญาต

คำสั่งตัวอย่างเพิ่มเติมเป็นข้อเสนอสำหรับ Development Console
ไม่ใช่คำสั่งที่ต้องเปิดให้ผู้เล่นทั่วไป

------------------------------------------------------------------------

# 41. Code-Generated Art Pipeline: สร้าง Asset ด้วย Code เท่านั้น

## 41.1 กฎสูงสุด

Asset ภาพและองค์ประกอบภาพทั้งหมดของเกมต้องสร้างด้วย Code ภายในโปรเจกต์
ไม่ใช้ภาพสำเร็จรูปจากเว็บไซต์ ไม่ดาวน์โหลด Sprite Sheet, Texture, VFX, UI Pack
หรือ Asset Pack จากภายนอก และไม่ใช้ภาพจาก Image Generator เป็น Asset ของเกม

ขอบเขตที่ต้องสร้างด้วย Code: - Asset - Sprite Sheet - Texture - Particle -
VFX - FX - UI - UX Components - GUI - HUD - Material - Tile - Tilemap -
Object - Prop - Icon - Cursor - Button - Frame/Panel - Background -
Loading Screen - Map Decoration - Monster/Character/Boss Visuals

ฟอนต์เป็นข้อยกเว้นที่ต้องระวังเรื่อง License: ใช้ System Fonts ที่ติดตั้งในเครื่องหรือสร้าง
Bitmap Font ด้วยกระบวนการในโปรเจกต์ ห้ามนำไฟล์ฟอนต์ภายนอกเข้ามาโดยไม่มีสิทธิ์ชัดเจน

## 41.2 วิธีสร้างภาพด้วย Code

เลือกใช้เทคนิคตามชนิด Asset: - Procedural Pixel Drawing - Canvas 2D - SVG
ที่สร้างจาก Code - Shader/GLSL - WebGL หรือ WebGPU ตามความเหมาะสม -
Mathematical Noise - Deterministic Random Seed - Programmatic Palette
Generation - Vector Geometry - Pixel Grid Rasterization - Runtime
Texture Generation - Sprite Sheet Packing จากภาพที่โปรแกรมวาดเอง

ห้ามใช้ภาพภายนอกเป็นฐานแล้วเปลี่ยนสีหรือครอปเพื่ออ้างว่าเป็น Code-Generated

## 41.3 Sprite Sheet Generator

สร้างเครื่องมือภายในโปรเจกต์เพื่อ: - กำหนดขนาด Frame - กำหนดจำนวนแถวและคอลัมน์ -
สร้าง Character Silhouette - สร้าง Animation Frames - สร้างทิศทาง 4/8
ทิศทางเมื่อมีการตัดสินใจ - สร้าง Walk/Idle/Attack/Cast/Hit/Death Frames - สร้าง
Monster/Boss Animations - Export เป็น PNG หรือรูปแบบ Texture ที่ Renderer
รองรับ โดยไฟล์นั้นต้องมาจาก Generator ภายในโปรเจกต์ - เก็บ Metadata เช่น Frame
Width, Height, Pivot, Duration และ Animation Name

## 41.4 Procedural Pixel Art Rules

-   ใช้ Pixel Grid ที่สม่ำเสมอ
-   จำกัด Palette ต่อ Sprite เพื่อคุมภาพรวม
-   ใช้ Silhouette ที่อ่านออกแม้ Sprite มีขนาดเล็ก
-   แยก Outline, Shadow, Highlight และ Material Color
-   Animation ต้องรักษาสัดส่วนตัวละครและอุปกรณ์
-   VFX ต้องอ่านทิศทางและพื้นที่โจมตีได้
-   Telegraph ของบอสต้องเด่นกว่าเอฟเฟกต์ตกแต่ง
-   ห้ามใช้เอฟเฟกต์แสงจนบังศัตรูหรือพื้นอันตราย

## 41.5 Texture และ Material

สร้าง Texture จาก Code: - Tileable Noise - Procedural Stone - Metal -
Wood - Cloth - Bone - Lava - Ice - Water - Corruption - Divine Surface -
Sin-themed Surfaces

Material Parameters: - Base Color - Roughness - Emission - Pattern
Scale - Noise Strength - Animation Speed - Palette Variant

แม้เป็นเกม Pixel Art ก็ต้องใช้ Material/Shader อย่างระมัดระวัง
เพื่อไม่ให้ภาพแตกต่างจาก Art Direction

## 41.6 Particle, VFX และ FX

สร้าง Particle Engine หรือระบบเอฟเฟกต์แบบ Lightweight: - Spawn Rate -
Lifetime - Velocity - Acceleration - Gravity - Scale Over Life - Alpha
Over Life - Rotation - Color Over Life - Collision แบบจำกัด - Particle
Pooling - Deterministic Seed สำหรับ Replay/QA

VFX ที่ต้องมี: - Weapon Slash - Projectile - Magic Circle - Explosion -
Impact - Critical Hit - Heal - Buff/Debuff - Burn/Freeze/Poison - Sin
Skill Effects ทั้ง 7 - Boss Telegraph - Boss Phase Transition - Part
Break - Dungeon Trap - Loot Drop - Level Up - Portal/Warp

FX ต้องมีระดับคุณภาพให้ปรับได้ และสามารถลด Particle/Screen Shake/Flashes สำหรับ
Accessibility

## 41.7 UI/UX/GUI/HUD ด้วย Code

ทุก UI ต้องสร้างจาก Component และ Style ภายในโปรเจกต์: - Main Menu -
Character Select - Character Creation - Inventory - Equipment - Skill
Tree - Sin Menu - Quest Log - Map - Codex - Dungeon Entry - Boss
Challenge - Market - Crafting - Guild - Mercenary - Settings - Save/Load
Status - Admin Menu - HUD - Hotbar 10 Slots - Tooltips - Notifications -
Dialogs - Context Menus

UX Requirements: - รองรับ Mouse และ Keyboard - Focus Navigation - Clear
Feedback - Loading/Error/Empty States - Confirmation สำหรับการกระทำเสี่ยง -
Tooltip ที่อธิบาย Stat และ Affix - Responsive Layout สำหรับขนาดหน้าจอที่กำหนด -
UI Scale และ Text Scale - ไทย/อังกฤษ - Accessibility Contrast

## 41.8 Tile, Tilemap, Object และ Prop

-   Tile ทุกชนิดวาดด้วย Generator
-   Tilemap ใช้ข้อมูล Grid/Chunk
-   มี Collision Layer แยกจาก Visual Layer
-   Object และ Prop สร้างจาก Geometry/Pixel Drawing
-   มี Procedural Variants โดยใช้ Seed
-   แยก Interactive Objects จาก Decorative Props
-   รองรับ Occlusion/Depth Sorting
-   มี Editor หรือ Debug Overlay สำหรับตรวจสอบ Grid, Collision และ
    Pathfinding

## 41.9 Asset Manifest

ทุก Asset ที่สร้างได้ต้องมี Manifest: - Asset ID - Asset Type - Generator
Name - Generator Version - Seed - Dimensions - Palette - Animation
Metadata - Dependencies - Build Hash

ช่วยให้สร้างซ้ำได้ ตรวจสอบที่มาได้ และไม่ต้องสร้าง Texture ใหม่ทุกครั้งที่เปิดเกม

------------------------------------------------------------------------

# 42. Web Game Technical Architecture

## 42.1 แนวทางเทคโนโลยี

ให้ Claude Code ตรวจสอบ Repository ก่อนเลือก Framework และ Renderer
หากยังไม่มีโปรเจกต์ ให้เริ่มจาก Stack ที่เหมาะกับ Browser 2D: - TypeScript -
Vite - HTML5 Canvas 2D สำหรับ Renderer เริ่มต้น หรือ WebGL เมื่อจำเป็น - DOM/CSS
สำหรับ UI ที่เข้าถึงได้ง่าย - Web Workers สำหรับงานคำนวณที่แยกได้ - IndexedDB สำหรับ
Local Save ขนาดใหญ่ - LocalStorage เฉพาะ Settings/Small Metadata - Web
Audio API ยังไม่ต้องทำเสียงในช่วงแรก แต่ไม่ควรผูก Core Game กับ Audio - Vitest
หรือ Test Runner ที่เข้ากันได้สำหรับ Unit Tests - Playwright สำหรับ Browser E2E
Tests เมื่อ Environment รองรับ

อย่าเพิ่ม Dependency จำนวนมากโดยไม่มีเหตุผล
ให้ตรวจสอบเวอร์ชันปัจจุบันและความเข้ากันได้ก่อนติดตั้ง

## 42.2 Game Loop

-   Fixed Timestep สำหรับ Simulation
-   Interpolated Rendering
-   Delta Time Clamp ป้องกันกระโดดเมื่อ Tab กลับมา
-   Pause/Resume Handling
-   Visibility Change Handling
-   Input State ที่แยกจาก Render State
-   Deterministic Seed สำหรับ Procedural Systems ที่ต้อง Replay ได้

## 42.3 ระบบหลักแบบแยกโมดูล

-   Core
-   Game Loop
-   Input
-   Renderer
-   Camera
-   World
-   Tilemap
-   Collision
-   Pathfinding
-   Entity/Component Model
-   Combat
-   Skills
-   Sin System
-   Items
-   Inventory
-   Loot
-   Crafting
-   Economy
-   Monsters
-   Bosses
-   Dungeons
-   Mercenaries
-   Guilds
-   AI Simulation
-   Quest
-   Achievement
-   Codex
-   UI
-   Save
-   Settings
-   Localization
-   Admin/Developer Tools
-   Diagnostics

## 42.4 Performance Budgets

กำหนดเป้าหมายและวัดผลจริง: - เป้าหมาย 60 FPS บนอุปกรณ์ที่ผ่าน Minimum Spec - มี
Quality Options สำหรับอุปกรณ์ต่ำ - ใช้ Object Pooling กับ
Projectile/Particle/Damage Numbers - Chunk Tilemap
และโหลดเฉพาะบริเวณที่จำเป็น - จำกัด AI Update Frequency ตามระยะ - ลดการสร้าง
Object ชั่วคราวใน Hot Path - ใช้ Asset Cache และ Disposal Policy - ตรวจสอบ
Memory Leak - หลีกเลี่ยงการ Re-render UI ทั้งหมดทุก Frame

ตัวเลข Entity/Particle สูงสุดต้องกำหนดจาก Benchmark จริง ไม่กำหนดแบบเดาสุ่ม

## 42.5 Local Save Architecture

-   Versioned Save Schema
-   Atomic Save Pattern เท่าที่ Browser Storage รองรับ
-   Backup Slot
-   Migration Functions
-   Validation ก่อน Load
-   Recovery จาก Save เสีย
-   Autosave ตามเหตุการณ์สำคัญ
-   Save Indicator
-   Handle Quota/Storage Errors
-   ห้ามบันทึก Admin Secret หรือข้อมูลยืนยันตัวตนลง Local Save

------------------------------------------------------------------------

# 43. Claude Code Master Prompt

Prompt ต่อไปนี้ใช้เป็นคำสั่งหลักสำหรับ Claude Code ให้สร้างเกมจากเอกสารนี้
ควรวางไฟล์เอกสาร GDD ไว้ใน Repository เช่น `docs/DIVINE_SINS_GDD.md` แล้วส่ง
Prompt นี้ให้ Claude Code

## MASTER PROMPT

You are the lead game architect, senior TypeScript engineer, gameplay
programmer, procedural pixel-art engineer, UI/UX engineer, technical
artist, QA engineer, and performance engineer for a browser-based action
RPG.

Your task is to build **DIVINE SINS: The Fall of God**, a 2D top-down
dark-fantasy pixel-art ARPG, using the game design document at
`docs/DIVINE_SINS_GDD.md` as the primary product specification.

### Absolute project rules

1.  The game must run in a modern web browser.
2.  Use TypeScript and a maintainable modular architecture.
3.  All visual game assets must be generated by code inside this
    repository.
4.  Do not download, import, copy, trace, or depend on external image
    assets, sprite sheets, textures, particle packs, VFX packs, UI kits,
    tile sets, props, or illustrations.
5.  Generate sprites, sprite sheets, textures, particles, VFX, FX, UI,
    UX, GUI, HUD, materials, tiles, tilemaps, objects, props, icons,
    backgrounds, and visual effects using procedural drawing, Canvas,
    SVG generated by code, shaders, mathematical geometry, deterministic
    noise, and in-project generators.
6.  Do not use AI-generated images or external stock images as game
    assets.
7.  Do not claim a system is implemented unless it actually works and
    has tests or a reproducible manual verification procedure.
8.  Do not create fake buttons or decorative controls that imply
    functionality.
9.  Do not put secrets, admin credentials, or privileged authorization
    logic in client-side code.
10. Preserve the design constraints in the GDD. If a detail is
    undecided, document the assumption instead of silently treating it
    as confirmed.

### First: inspect and plan

-   Inspect the entire repository before changing files.
-   Identify existing framework, scripts, tests, and conventions.
-   Read `docs/DIVINE_SINS_GDD.md` completely.
-   Create `docs/IMPLEMENTATION_PLAN.md`.
-   Create `docs/TECHNICAL_ARCHITECTURE.md`.
-   Create `docs/DECISIONS_AND_ASSUMPTIONS.md`.
-   Break work into small, testable milestones.
-   Do not attempt to implement every large system in one giant
    unreviewable change.
-   If the repository is empty, initialize a suitable TypeScript browser
    game project with minimal dependencies.

### Core game requirements

Implement a playable vertical slice first:

-   Main menu
-   Character selection and creation
-   Six starting classes: Swordsman, Archer, Mage, Assassin, Paladin,
    Necromancer
-   Seven Sin Blessings
-   Top-down movement and camera
-   Keyboard and mouse input
-   Basic attacks, active skills, cooldowns, resource costs, dodge and
    targeting
-   Ten-slot hotbar
-   Player HP, Mana, EXP, Level and combat stats
-   Basic monsters with fair telegraphed AI
-   Monster drops, rarity, inventory and equipment
-   One safe main city
-   A connected test field map
-   One dungeon with fixed boss-critical rooms and procedurally selected
    side-room modules
-   One multi-phase boss
-   Local browser save/load with schema versioning and recovery
-   Thai and English localization
-   Settings for graphics, controls, UI scale and accessibility

The vertical slice must be fun and playable before building the full
content catalog.

### Combat architecture

-   Use a fixed-timestep simulation and interpolated rendering.
-   Separate input, simulation, collision, combat resolution, and
    rendering.
-   Implement readable hitboxes, hurtboxes, invulnerability windows, hit
    stop, skill buffering, cooldowns, and resource costs.
-   Implement damage calculation as pure, testable functions.
-   Keep PvE and PvP balance modifiers separate.
-   Telegraph dangerous enemy attacks clearly.
-   Never let AI read future player input or use impossible reaction
    times.
-   Ensure every powerful attack has a readable counterplay unless a
    clearly documented special mechanic says otherwise.

### Classes and skills

-   Implement the six classes as data-driven definitions.
-   The GDD specifies 50 Class Skills per class: 35 active, 5 passive, 5
    ultimate, and 5 movement skills.
-   Do not create 300 shallow placeholder skills and claim completion.
-   Build a reusable skill framework first, then implement a small
    number of polished representative skills for the vertical slice.
-   Keep the remaining skill definitions in structured data with
    explicit `planned`, `prototype`, or `implemented` status.
-   Keep Sin Skills separate from Class Skills.
-   Support skill trees, upgrades, evolution, branching, mutations,
    combos, mastery, and loadout presets through extensible data
    structures.

### Sin system

Implement seven distinct Sin Blessings: Pride, Greed, Lust, Envy,
Gluttony, Wrath, and Sloth.

-   Blessing is a permanent starting choice.
-   Sin Skills are separate from Class Skills.
-   Support Sin Level, materials, skill trees, combo chains, temporary
    transformation, awakening, resonance, and class-specific synergy.
-   Do not make the seven choices mere cosmetic labels. Their mechanics
    must create different build decisions.
-   Keep tuning values data-driven.

### Procedural visual generation: mandatory

Create an in-project procedural art toolchain.

Required generators: - Pixel sprite generator - Character sprite-sheet
generator - Monster sprite generator - Boss sprite generator - Tile and
tilemap generator - Procedural texture/material generator - Particle and
VFX generator - UI panel, button, icon, frame and HUD generator - Prop
and object generator - Palette and theme generator

Requirements: - Every generator must be deterministic when given the
same seed and configuration. - Store generator configuration and
metadata. - Support export to generated PNG/SVG/JSON as appropriate. -
Keep source generator code in the repository. - Use coherent pixel grids
and limited palettes. - Maintain readable silhouettes at actual gameplay
scale. - Keep boss telegraphs visually distinct from decorative VFX. -
Add a gallery/debug page to inspect generated assets. - Add tests for
dimensions, frame metadata, deterministic output, and missing assets. -
Never silently fall back to external image URLs.

### Dungeon generation

Use a hybrid approach: - Hand-designed critical rooms, boss rooms, and
landmark rooms. - Procedurally selected and connected side-room
modules. - Secret routes, puzzle rooms, trap rooms, treasure rooms,
random encounters, events, and hidden boss chambers. - Deterministic
seeds for reproducibility. - Graph validation to guarantee a valid
entrance-to-exit route. - Reachability validation for required
objectives. - No impossible traps, disconnected mandatory rooms, or
inaccessible boss doors. - Each dungeon must have a distinct identity
and encounter rules. - Difficulty and rewards must scale together.

### World and AI simulation

Build AI in tiers: - Nearby entities use detailed simulation. - Distant
entities use lower-frequency or abstract simulation. - AI adventurers
can level, equip items, form parties, join guilds, hunt bosses, trade,
and change goals. - AI personalities, memory, reputation, friendship,
rivalry, and guild politics must use bounded data structures. - Do not
simulate every AI every frame. - Use deterministic event records and a
world-state model. - Prevent AI from generating unlimited currency or
items.

### Admin command and menu

Implement the command `/gm0123` as the entry point to a developer/admin
menu.

Security requirements: - The command itself is not authentication. -
Never hardcode an admin password or secret in browser JavaScript. - In
local development, gate the menu behind an explicit development build
flag and local developer session. - In production, privileged operations
must be authorized by a trusted server-side permission check. - If no
trusted backend exists, disable privileged production actions and
clearly label the menu as unavailable. - Add audit logs for privileged
actions. - Require confirmation for destructive operations. - Create a
save backup before destructive data changes.

Admin menu modules: - Dashboard and performance - Player/character
inspection - Item and loot spawning for QA - Monster spawning and AI
inspection - Boss phase and part testing - Dungeon seed/layout
inspection - Skill/combat laboratory - AI world simulation inspection -
World event controls - Guild and economy inspection - Save validation
and backup/restore - QA diagnostics

All admin actions must go through a centralized service layer with
permission checks. Do not mutate arbitrary game state directly from UI
components.

### Save system

-   Use IndexedDB for structured local game data where appropriate.
-   Use LocalStorage only for small settings or metadata.
-   Version all save schemas.
-   Validate data before loading.
-   Implement migration functions.
-   Implement backup and recovery.
-   Handle quota errors and corrupted records gracefully.
-   Show save status to the player.
-   Never promise cloud sync; this game uses local browser saves unless
    a future approved backend changes the design.

### UI and UX

Build functional interfaces: - Main menu - Character selection -
Character status - Inventory - Equipment - Skill tree - Sin interface -
Quest log - Map - Codex - Dungeon entry - Boss challenge - Market -
Crafting - Guild - Mercenary - Settings - Admin menu - HUD and ten-slot
hotbar

Requirements: - Responsive layouts for supported browser sizes. -
Keyboard and mouse support. - Focus states and keyboard navigation. -
Tooltips for stats, affixes, skills and status effects. - Clear loading,
empty, error and confirmation states. - Thai and English localization. -
UI scale and text scale options. - Reduced flashes, reduced particles
and screen-shake controls. - Avoid rebuilding the entire UI every frame.

### Testing and quality gates

For every milestone: - Run type checking. - Run linting if configured. -
Run unit tests. - Run browser tests when available. - Fix regressions
before proceeding. - Test save/load across refresh. - Test keyboard
focus and UI scaling. - Test procedural generator determinism. - Test
dungeon connectivity and reachability. - Test combat damage and cooldown
calculations. - Test that unauthorized users cannot invoke admin
actions. - Test performance with many monsters and projectiles.

Create: - `docs/TEST_PLAN.md` - `docs/CONTENT_STATUS.md` -
`docs/KNOWN_ISSUES.md`

### Development workflow

1.  Work in small milestones.
2.  Before each milestone, state its goal and acceptance criteria.
3.  Implement the smallest complete playable feature.
4.  Run the relevant checks.
5.  Fix failures before moving on.
6.  Update documentation and content status.
7.  Do not replace real functionality with mock buttons.
8.  Do not mark planned systems as complete.
9.  Do not delete existing working code without a clear reason.
10. Keep the project runnable after each milestone.

### Initial milestone order

Milestone 1: Repository inspection, project setup, architecture, and a
running browser shell.

Milestone 2: Procedural pixel-art generator, palette system, asset
manifest, and generated asset gallery.

Milestone 3: Game loop, input, camera, tilemap, collision, and player
movement.

Milestone 4: Character classes, Sin Blessings, combat stats, basic
attacks, dodge, and hotbar.

Milestone 5: Monster AI, combat resolution, drops, inventory, equipment,
and local save.

Milestone 6: Skill framework, representative class skills, Sin Skills,
and build loadouts.

Milestone 7: Main city, connected maps, dungeon hybrid generation, and
first boss.

Milestone 8: Quest, Codex, crafting, enhancement, mercenary, and economy
foundations.

Milestone 9: AI adventurers, guild simulation, world events, and PvP AI.

Milestone 10: Endgame, content expansion, localization, accessibility,
performance, security, and release QA.

Start by inspecting the repository and reading the GDD. Then produce the
implementation plan and architecture documents. After that, implement
Milestone 1 only. Do not skip ahead or claim the whole game is complete
after scaffolding.

### Final quality principle

Build a small amount of real, polished, testable gameplay before
expanding content. The goal is a genuinely playable and maintainable
browser ARPG, not a large collection of disconnected menus and
placeholder systems.
