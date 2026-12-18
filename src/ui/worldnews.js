// WP5 UI: world news/history, adventurer profiles, traveling merchants, mercenary orders+gear, guild goals/territory,
// raid status, patch notes, death window and the small world chip (weather + events). Bilingual labels are inline.
import { h, RCOL } from './core.js';
import { getGameData } from '../systems/data.js';
import { PATCH_NOTES, ROADMAP, VERSION, versionString, weatherSummary, ADV_TITLES, SAVE_SCHEMA_NOTE } from '../systems/worldfx.js';
import { EVENT_GAMEPLAY, MERCHANT_TYPES } from '../systems/aisim.js';
import { GOAL_KINDS, TERRITORY_INFO } from '../systems/guild.js';
import { MERC_ORDERS, MERC_ORDER_INFO, MERC_SKILLS, MERC_SLOTS, REWARD_MERCS, MERC_CATALOG, mercSlotFor } from '../systems/mercenary.js';
import { rollItem, makeInstance } from '../systems/loot.js';
import { rng, hashStr } from '../core/rng.js';
import { repairQuote } from '../systems/economy.js';

export function installWorldNews(ui) {
  const g = ui.g, D = () => getGameData(); const th = () => g.lang === 'th'; const tx = (en, t) => (th() ? t : en); const nm = o => ui.name(o);
  const mapName = id => { const m = D().MAP_BY_ID?.[id]; return m ? nm(m.name) : (id || '?'); };
  const bossName = id => { const b = D().BOSS_BY_ID?.[id] || D().MONSTER_BY_ID?.[id]; return b ? nm(b.name) : id; };
  const itemName = id => { const b = D().ITEM_BY_ID?.[id]; return b ? nm(b.name) : id; };
  const when = t => { const d = Math.floor(t / 86400) + 1, hh = Math.floor((t % 86400) / 3600), mm = Math.floor((t % 3600) / 60); return tx('Day ', 'วัน ') + d + ' ' + String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0'); };
  const PERS_L = { bravery: ['Bravery', 'ความกล้าหาญ'], greed: ['Greed', 'ความโลภ'], social: ['Sociability', 'ความช่างเข้าสังคม'], curiosity: ['Curiosity', 'ความอยากรู้'], prudence: ['Prudence', 'ความรอบคอบ'] };
  const JOB_L = { bossHunter: ['Boss hunter', 'นักล่าบอส'], adventurer: ['Adventurer', 'นักผจญภัย'], merchant: ['Merchant', 'พ่อค้า'], explorer: ['Explorer', 'นักสำรวจ'] };
  const GOAL_L = { level: ['level up', 'เก็บเลเวล'], earn: ['earn gold', 'หาเงิน'], gear: ['upgrade gear', 'หาอุปกรณ์'], boss: ['hunt a boss', 'ล่าบอส'], explore: ['explore', 'สำรวจ'], trade: ['trade', 'ค้าขาย'] };
  const lbl = (tbl, k) => (tbl[k] ? tx(tbl[k][0], tbl[k][1]) : k);
  const clsName = id => { const c = D().CLASS_DEFS?.[id]; return c ? nm(c.name) : id; };
  const advName = id => { const a = g.sim?.adventurers?.find(x => x.id === id); return a ? a.name : id; };
  const memText = e => { const i = String(e).search(/[:@]/); if (i < 0) return e; const k = e.slice(0, i), v = e.slice(i + 1);
    switch (k) { case 'travel': return tx('Travelled to ', 'เดินทางไป ') + mapName(v); case 'visit': return tx('Visited town', 'แวะเข้าเมือง'); case 'respawn': return tx('Revived in town', 'ฟื้นคืนชีพในเมือง'); case 'died': return tx('Fell at ', 'ล้มที่ ') + mapName(v); case 'fled': return tx('Fled from ', 'หนีจาก ') + mapName(v); case 'explored': return tx('Explored ', 'สำรวจ ') + mapName(v); case 'goal': return tx('Goal done: ', 'สำเร็จเป้าหมาย: ') + lbl(GOAL_L, v); case 'killed-boss': return tx('Defeated ', 'ปราบ ') + bossName(v); case 'raid-mvp': return tx('Raid MVP vs ', 'MVP เรดต่อ ') + bossName(v); case 'rival': return tx('New rival: ', 'คู่แข่งใหม่: ') + advName(v); default: return e; } };
  const gname = id => g.guilds?.guilds?.[id]?.name || id;
  const fmtSim = c => {
    switch (c.kind) {
      case 'event': return '⚑ ' + nm(EVENT_GAMEPLAY[c.type]?.name) + (c.map ? ' @ ' + mapName(c.map) : tx(' (worldwide)', ' (ทั้งโลก)'));
      case 'event-end': return '… ' + nm(EVENT_GAMEPLAY[c.type]?.name) + tx(' ended', ' สิ้นสุดลง');
      case 'boss': return ':skull: ' + c.name + tx(' defeated ', ' ปราบ ') + bossName(c.boss) + ' @ ' + mapName(c.map);
      case 'legend': return '★ ' + c.name + tx(' became a Legend', ' กลายเป็นตำนาน');
      case 'retired': return '⌂ ' + c.name + tx(' retired at Lv ', ' เกษียณที่เลเวล ') + c.lvl;
      case 'milestone': return '▲ ' + c.name + tx(' reached Lv ', ' ถึงเลเวล ') + c.lvl;
      case 'raid-start': return ':swords: ' + tx('World boss raid: ', 'เรดบอสโลก: ') + bossName(c.boss) + ' @ ' + mapName(c.map);
      case 'raid-win': return ':trophy: ' + tx('Raid won vs ', 'เรดชนะ ') + bossName(c.boss) + ' (' + c.grade + ')';
      case 'raid-fail': return ':cross: ' + tx('Raid failed vs ', 'เรดล้มเหลว ') + bossName(c.boss);
      default: return c.kind;
    }
  };
  const fmtGuild = e => {
    const A = gname(e.a), B = gname(e.b);
    switch (e.e) {
      case 'war-result': return ':swords: ' + gname(e.winner) + tx(' beat ', ' ชนะ ') + gname(e.loser) + ' (' + e.mode + ')';
      case 'alliance': return ':link: ' + A + tx(' allied with ', ' เป็นพันธมิตรกับ ') + B;
      case 'betrayal': return ':dagger: ' + A + tx(' betrayed ', ' ทรยศ ') + B + (e.t ? tx(' and seized ', ' และยึด ') + nm(TERRITORY_INFO[e.t]) : '');
      case 'leader-change': return '♛ ' + gname(e.g) + ': ' + e.from + ' → ' + e.to;
      case 'rebellion': return ':flame: ' + gname(e.g) + tx(' rebellion! ', ' เกิดกบฏ! ') + e.from + ' → ' + e.to;
      case 'territory-captured': return '⚑ ' + gname(e.g) + tx(' captured ', ' ยึด ') + nm(TERRITORY_INFO[e.t]);
      case 'war-declared': return ':swords: ' + A + tx(' declared war on ', ' ประกาศสงครามกับ ') + B;
      default: return null;
    }
  };
  const bar = (v, max, col = '#d4a84a') => h('div', { style: { background: '#1c1c1c', border: '1px solid #3d3d3d', height: '9px', width: '100%' } }, h('div', { style: { background: col, height: '100%', width: Math.max(0, Math.min(100, v / Math.max(1, max) * 100)) + '%' } }));
  const sec = t => h('h4', { style: { margin: '10px 0 4px', color: '#e8c050' }, text: t });
  const line = (txt, o = {}) => h('div', { class: 'tip-line', style: { padding: '2px 0', ...(o.style || {}) }, text: txt });
  const btn = (txt, fn, o = {}) => h('button', { class: 'ds-btn sm' + (o.danger ? ' danger' : ''), text: txt, disabled: o.disabled, id: o.id, onclick: fn });

  // ---------------- world window ----------------
  ui.register('world', { title: 'win.world', w: 760, build(body, _, arg) {
    let tab = arg?.tab || 'monitor';
    const tabs = [['monitor', 'Monitor', 'จำลองโลก'], ['news', 'News', 'ข่าวโลก'], ['adv', 'Adventurers', 'นักผจญภัย'], ['guild', 'Guild', 'กิลด์'], ['raid', 'Raid', 'เรดบอส'], ['market', 'Market', 'ตลาด'], ['patch', 'Patch notes', 'บันทึกอัปเดต']];
    const render = () => {
      body.innerHTML = ''; body.append(h('div', { class: 'ds-tabs' }, ...tabs.map(([k, en, t]) => h('button', { class: 'ds-tab' + (tab === k ? ' on' : ''), id: 'wt-' + k, text: tx(en, t), onclick: () => { tab = k; render(); } })))); const box = h('div', { style: { maxHeight: 'calc(60 * var(--uvh))', overflowY: 'auto', paddingRight: '6px' } }); body.append(box); const sim = g.sim, gw = g.guilds;
      if (tab === 'monitor') ui.c2?.monitorPanel?.(box);
      else if (tab === 'news') {
        box.append(sec(tx('Active world events', 'เหตุการณ์โลกที่กำลังเกิด'))); if (!sim.events.length) box.append(line(tx('The world is quiet.', 'โลกสงบอยู่'))); for (const e of sim.events) { const gp = EVENT_GAMEPLAY[e.type]; box.append(h('div', { class: 'ds-panel', style: { padding: '6px', margin: '3px 0' } }, h('b', { text: nm(gp.name) + (e.map ? ' @ ' + mapName(e.map) : tx(' (worldwide)', ' (ทั้งโลก)')) }), line(nm(gp.desc)), line(tx('Ends in ', 'จบใน ') + Math.max(0, Math.round((e.until - sim.time) / 60)) + tx(' game-min', ' นาทีในเกม')))); }
        box.append(sec(tx('World history', 'ประวัติศาสตร์โลก'))); const rows = sim.history(60).map(c => ({ t: c.t, s: fmtSim(c) })).concat((gw.log || []).slice(-40).map(e => ({ t: e.t, s: fmtGuild(e) })).filter(r => r.s)); rows.sort((a, b) => b.t - a.t); for (const r of rows.slice(0, 60)) box.append(line(when(r.t) + '  ' + r.s)); if (!rows.length) box.append(line(tx('Nothing has happened yet. Time passes while you play.', 'ยังไม่มีเหตุการณ์ เวลาผ่านไปขณะที่คุณเล่น')));
      } else if (tab === 'adv') {
        { const here = (g.npcs || []).filter(n => n.adv && n.mode !== 'dead' && n.mode !== 'leave'); box.append(sec(tx('Players nearby', 'ผู้เล่นใกล้เคียง') + ' (' + here.length + ')')); if (!here.length) box.append(line(tx('Nobody else is here.', 'ไม่มีใครอยู่แถวนี้')));
          for (const n of here.slice().sort((a, b) => b.adv.lvl - a.adv.lvl).slice(0, 14)) box.append(h('div', { class: 'shop-row' }, h('div', { class: 'grow' }, h('b', { style: { color: n.pp ? '#7dff7d' : '#e8f4ff' }, text: (n.adv.party ? '\u2691 ' : '') + n.adv.name }), line('Lv ' + n.adv.lvl + ' ' + clsName(n.adv.cls) + (n.pp ? ' · ' + tx('in your party', 'ในปาร์ตี้คุณ') : n.adv.guild ? ' · ' + tx('guild', 'กิลด์') : ''))), btn(tx('Profile', 'โปรไฟล์'), () => ui.show('adventurer', n.adv.id)))); }
        box.append(sec(tx('Top adventurers', 'นักผจญภัยอันดับต้น'))); for (const a of sim.topAdventurers(12)) box.append(h('div', { class: 'shop-row' }, h('div', { class: 'grow' }, h('b', { style: { color: a.legendary ? '#ffd84a' : '#9fd8ff' }, text: a.name }), line('Lv ' + a.lvl + ' ' + clsName(a.cls) + ' · ' + tx('boss kills ', 'ฆ่าบอส ') + a.bossKills)), btn(tx('Profile', 'โปรไฟล์'), () => ui.show('adventurer', a.id))));
        box.append(sec(tx('Legends', 'ตำนาน'))); const lg = sim.legends.map(id => sim.profile(id)).filter(Boolean); if (!lg.length) box.append(line(tx('No legends yet.', 'ยังไม่มีตำนาน'))); for (const p of lg) box.append(line('★ ' + p.name + ' Lv ' + p.lvl));
      } else if (tab === 'guild') {
        const pid = gw.playerGuildId, pg = pid && gw.guilds[pid];
        if (!pg) box.append(line(tx('You have no guild. Create one at the Guild Hall (G) to unlock weekly goals and territory.', 'คุณยังไม่มีกิลด์ สร้างได้ที่ห้องโถงกิลด์ (G) เพื่อรับเป้าหมายประจำสัปดาห์และดินแดน')));
        else {
          box.append(sec(pg.name + ' · Lv ' + pg.level + ' · ◈ ' + Math.floor(pg.funds))); box.append(sec(tx('Weekly goals', 'เป้าหมายประจำสัปดาห์')));
          for (const gl of gw.goals()) box.append(h('div', { class: 'ds-panel', style: { padding: '6px', margin: '3px 0' } }, h('b', { text: nm(GOAL_KINDS[gl.kind].name) + ' ' + Math.floor(gl.progress) + '/' + gl.target }), bar(gl.progress, gl.target, gl.done ? '#5fd35f' : '#d4a84a'), line(tx('Reward: ', 'รางวัล: ') + '◈ ' + gl.reward.funds + tx(' guild funds, +', ' เข้ากองทุน, +') + gl.reward.rep + ' rep'), btn(gl.claimed ? tx('Claimed', 'รับแล้ว') : tx('Claim', 'รับ'), () => { const r = gw.claimGoal(gl.id); if (r.ok) ui.toast(tx('Goal reward paid to guild funds', 'จ่ายรางวัลเข้ากองทุนกิลด์แล้ว'), 'good'); render(); }, { disabled: !gl.done || gl.claimed })));
          box.append(line(tx('Goals progress from kills, bosses, deposits and wars. Deposit gold at the Guild Hall (G).', 'เป้าหมายคืบหน้าจากการฆ่า บอส การฝากเงิน และสงคราม ฝากเงินที่ห้องโถงกิลด์ (G)')));
        }
        box.append(sec(tx('Territory', 'ดินแดน'))); for (const t of gw.territories()) { const mine = pid && t.owner === pid; box.append(h('div', { class: 'shop-row' }, h('div', { class: 'grow' }, h('b', { text: nm(t.info) }), line((t.ownerName ? tx('Held by ', 'ครอบครองโดย ') + t.ownerName : tx('Unclaimed', 'ว่าง')) + ' · ◈ ' + t.income + tx('/game-hour', '/ชม.ในเกม'))), pg && !t.owner ? btn(tx('Claim ◈3000', 'ยึด ◈3000'), () => { const r = gw.claimTerritory(pid, t.id, 3000); ui.toast(r.ok ? tx('Territory claimed', 'ยึดดินแดนแล้ว') : tx('Not enough guild funds', 'กองทุนกิลด์ไม่พอ'), r.ok ? 'good' : 'bad'); render(); }) : mine ? h('span', { class: 'good', text: ':check:' }) : null)); }
        box.append(sec(tx('Rival guilds', 'กิลด์คู่แข่ง'))); for (const o of Object.values(gw.guilds)) if (o.ai) box.append(line(o.name + ' · ' + tx('leader ', 'ผู้นำ ') + (o.leaderName || '?') + ' · Lv ' + o.level + ' · ' + o.memberCount + tx(' members', ' สมาชิก') + (pid ? ' · ' + tx('relation ', 'ความสัมพันธ์ ') + gw.relation(pid, o.id) : '')));
      } else if (tab === 'raid') {
        const r = sim.raid; box.append(sec(tx('World boss raid', 'เรดบอสโลก')));
        if (!r) box.append(line(tx('No raid is active. A "Boss Awakening" world event starts one.', 'ยังไม่มีเรด เหตุการณ์ "บอสตื่น" จะเริ่มเรด')));
        else { const hp = sim.raidHp(); box.append(h('b', { text: bossName(r.boss) + ' @ ' + mapName(r.map) }), bar(hp, r.maxHp, '#ff5a4a'), line('HP ' + Math.round(hp / r.maxHp * 100) + '% · ' + tx('your damage share ', 'ส่วนแบ่งดาเมจคุณ ') + Math.round(r.playerDmg / r.maxHp * 100) + '% · ' + tx('time left ', 'เหลือเวลา ') + Math.max(0, Math.round((r.until - sim.time) / 60)) + tx(' game-min', ' นาทีในเกม')), sec(tx('Top AI adventurers', 'นักผจญภัย AI ที่ทำดาเมจสูงสุด'))); for (const t of sim.raidTop(5)) box.append(line(t.name + ' — ' + Math.round(t.share * 100) + '%')); if (D().MAP_BY_ID[r.map] && g.char.visited[r.map]) box.append(btn(tx('Travel there', 'เดินทางไปที่นั่น'), () => { ui.close('world'); g.warpTo(r.map); })); }
        if (r) box.append(btn(tx('Enter raid arena', 'เข้าสนามเรด'), () => { ui.closeAll(); g.startArena('raid'); }));
        box.append(sec(tx('Past raids', 'เรดที่ผ่านมา'))); for (const x of sim.raidHistory.slice().reverse()) box.append(line((x.win ? ':trophy: ' : ':cross: ') + bossName(x.boss) + ' · ' + tx('grade ', 'เกรด ') + x.grade + ' · ' + Math.round(x.playerShare * 100) + '%')); if (!sim.raidHistory.length) box.append(line('—'));
      } else if (tab === 'market') {
        box.append(sec(tx('Traveling merchants in town', 'พ่อค้าเร่ในเมือง'))); for (const m of sim.travelingMerchants(4)) box.append(h('div', { class: 'shop-row' }, h('div', { class: 'grow' }, h('b', { text: m.name }), line(nm(m.info.name) + ' · markup x' + m.info.markup + ' · scarce x' + m.info.scarceBonus)), btn(tx('Trade', 'ค้าขาย'), () => ui.show('travelmerchant', { merchantId: m.id }))));
        box.append(sec(tx('Scarcity news', 'ข่าวสินค้าขาดตลาด'))); const sc = sim.scarcity(8, id => D().ITEM_BY_ID[id]); if (!sc.length) box.append(line(tx('Supplies are stable.', 'สินค้าปกติ'))); for (const s of sc) box.append(line('▲ ' + itemName(s.id) + ' · ' + tx('price index ', 'ดัชนีราคา ') + s.index.toFixed(2) + ' · ' + tx('supply ', 'ในตลาด ') + s.supply));
      } else {
        box.append(sec(tx('Version ', 'เวอร์ชัน ') + versionString())); for (const n of PATCH_NOTES) { box.append(h('b', { text: 'v' + n.v + ' · ' + n.date })); for (const s of (th() ? n.th : n.en)) box.append(line('• ' + s)); }
        box.append(sec(tx('Roadmap', 'แผนงาน'))); for (const r of ROADMAP) box.append(line('→ ' + tx(r.en, r.th))); box.append(sec(tx('Save compatibility', 'ความเข้ากันของเซฟ'))); box.append(line(SAVE_SCHEMA_NOTE));
      }
    };
    render(); return render; } });

  // ---------------- adventurer profile ----------------
  ui.register('adventurer', { title: 'win.adventurer', w: 520, build(body, _, id) {
    const render = () => { body.innerHTML = ''; const p = g.sim.profile(id); if (!p) { body.append(line(tx('This adventurer has left the world.', 'นักผจญภัยคนนี้ออกจากโลกแล้ว'))); return; }
      body.append(h('b', { style: { fontSize: '1.2em', color: p.legendary ? '#ffd84a' : '#9fd8ff' }, text: p.name + (p.title ? ' · ' + nm(ADV_TITLES[p.title]) : '') }), line(`${clsName(p.cls)} Lv ${p.lvl} · ${tx('power', 'พลัง')} ${p.power} · ${lbl(JOB_L, p.job)} · ◈ ${p.gold} · ${tx('boss kills', 'ฆ่าบอส')} ${p.bossKills} · rep ${p.rep}`), line(tx('Now at: ', 'ตอนนี้อยู่ที่: ') + mapName(p.map) + (p.goal ? ' · ' + tx('goal: ', 'เป้าหมาย: ') + lbl(GOAL_L, p.goal.type) : '')));
      body.append(sec(tx('Personality', 'นิสัย'))); for (const k in p.pers) body.append(h('div', { style: { display: 'flex', gap: '8px', alignItems: 'center' } }, h('span', { style: { width: '130px' }, text: lbl(PERS_L, k) }), h('div', { style: { flex: 1 } }, bar(p.pers[k], 1, '#7a9cff'))));
      if (p.party.length) body.append(line(tx('Party: ', 'ปาร์ตี้: ') + p.party.join(', '))); if (p.friends.length) body.append(line(tx('Friends: ', 'เพื่อน: ') + p.friends.join(', '))); if (p.rivals.length) body.append(line(tx('Rivals: ', 'คู่แข่ง: ') + p.rivals.join(', ')));
      body.append(sec(tx('Memories', 'ความทรงจำ'))); for (const m of p.mem.slice().reverse()) body.append(line(when(m.t) + '  ' + memText(m.e))); if (!p.mem.length) body.append(line('—'));
      body.append(sec(tx('Barter', 'แลกเปลี่ยน')), btn(tx('Trade items', 'แลกเปลี่ยนไอเทม'), () => { ui.close('adventurer'); ui.show('trade', p.id); })); if (p.merchant) { const mt = MERCHANT_TYPES[p.merchant]; body.append(sec(tx('Merchant', 'พ่อค้า') + ': ' + nm(mt.name)), btn(tx('Trade', 'ค้าขาย'), () => { ui.close('adventurer'); ui.show('travelmerchant', { merchantId: p.id }); })); } };
    render(); return render; } });

  // ---------------- player <-> bot barter (offer items from the bag, bot pays market gold; Confirm / Cancel) ----------------
  ui.register('trade', { title: 'win.trade', w: 560, build(body, _, id) {
    const offer = new Set(); const adv = () => g.sim?.adventurers?.find(x => x.id === id);
    const unit = (a, inst) => { const b = D().ITEM_BY_ID[inst.id] || {}; const q = g.market?.quote ? g.market.quote(inst.id) : (b.price || 1); return Math.max(1, Math.round(q * (0.55 + 0.25 * (1 - (a.pers?.greed ?? 0.5))) * (1 + (inst.enh || 0) * 0.12))); };
    const render = () => { body.innerHTML = ''; const a = adv(); const inv = g.char.inv; if (!a) { body.append(line(tx('This adventurer has left.', 'นักผจญภัยคนนี้จากไปแล้ว'))); return; }
      let total = 0; for (const i of offer) { const it = inv.slots[i]; if (it) total += unit(a, it) * (it.qty || 1); }
      const afford = total <= (a.gold || 0);
      body.append(h('b', { text: tx('Trading with ', 'แลกเปลี่ยนกับ ') + a.name + ' Lv ' + a.lvl }), line(tx('Their gold: ', 'เงินของเขา: ') + '◈ ' + a.gold + ' · ' + tx('Your gold: ', 'เงินของคุณ: ') + '◈ ' + g.char.gold), line(tx('Click bag items to offer or take back. The buyer pays market price.', 'คลิกไอเทมในกระเป๋าเพื่อเสนอหรือเอาคืน ผู้ซื้อจ่ายตามราคาตลาด')));
      const list = h('div', { class: 'shop-list sm', id: 'trade-list' }); inv.slots.forEach((it, i) => { if (!it || inv.isLocked?.(i)) return; const b = D().ITEM_BY_ID[it.id] || {}; if (b.type === 'key' || b.type === 'quest') return; const on = offer.has(i);
        list.append(h('div', { class: 'shop-row', 'data-slot': i }, h('div', { class: 'grow' }, h('b', { style: { color: RCOL[it.rarity | 0] }, text: nm(b.name) + (it.enh ? ' +' + it.enh : '') + (it.qty > 1 ? ' x' + it.qty : '') }), line('◈ ' + unit(a, it) * (it.qty || 1))), btn(on ? tx('Withdraw', 'เอาคืน') : tx('Offer', 'เสนอ'), () => { if (on) offer.delete(i); else offer.add(i); render(); }))); });
      if (!list.children.length) list.append(line(tx('Nothing to offer.', 'ไม่มีของให้เสนอ'))); body.append(list);
      body.append(h('div', { class: 'ds-meter gold', id: 'trade-total', text: tx('Offer value: ', 'มูลค่าที่เสนอ: ') + '◈ ' + total + (afford ? '' : ' (' + tx('they cannot afford it', 'เขาจ่ายไม่ไหว') + ')') }),
        h('div', { class: 'ds-row' }, btn(tx('Confirm', 'ยืนยัน'), () => { if (!offer.size || !afford) return; const idx = [...offer]; for (const i of idx) { const it = inv.slots[i]; if (!it) continue; inv.slots[i] = null; } a.gold -= total; g.char.gold += total; ui.toast(':check: ' + tx('Trade complete: +◈', 'แลกเปลี่ยนสำเร็จ +◈') + total, 'good'); g.botReact?.('congrats', 0.4, 200); g.recalc(); ui.refreshAll(); ui.close('trade'); }, { disabled: !offer.size || !afford, id: 'trade-confirm' }), btn(tx('Cancel', 'ยกเลิก'), () => ui.close('trade'), { id: 'trade-cancel' }))); };
    render(); return render; } });

  // ---------------- traveling merchant / caravan ----------------
  ui.register('travelmerchant', { title: 'win.travelmerchant', w: 700, build(body, _, arg) {
    const sim = g.sim; const slot = Math.floor(g.time / 600); const caravan = !!arg?.caravan; const mm = arg?.merchantId ? sim.adventurers.find(a => a.id === arg.merchantId) : null; const type = mm ? sim.merchantType(mm) : 'honest'; const info = MERCHANT_TYPES[type]; const em = g.emods;
    const key = (mm ? mm.id : 'caravan') + ':' + slot; if (ui._tmKey !== key) { ui._tmKey = key; const R = rng(hashStr(key + g.char.seed)); const sc = sim.scarcity(5, id => D().ITEM_BY_ID[id]).map(s => ({ id: s.id, scarce: true })); const L0 = g.char.lvl; const pool = D().ITEMS.filter(i => i.price > 0 && i.lvl <= L0 + 6 && i.lvl >= Math.max(1, L0 - 12)); const rest = R.shuffle(pool.slice()).slice(0, 8 - sc.length).map(b => ({ id: b.id, scarce: false })); ui._tmStock = sc.concat(rest).map(s => ({ ...s, sold: false })); }
    const priceOf = s => Math.max(1, Math.round(sim.market.quote(s.id) * (info.markup) * (s.scarce ? info.scarceBonus : 1) * (caravan && em ? em.priceMul || 1 : 1) * (caravan ? 0.85 : 1)));
    const render = () => { body.innerHTML = ''; body.append(h('div', { class: 'ds-meter gold', text: '◈ ' + g.char.gold }), line((mm ? mm.name + ' — ' : tx('Caravan Merchant — ', 'พ่อค้าขบวนเกวียน — ')) + nm(info.name) + ' · ' + tx('prices x', 'ราคา x') + info.markup + (caravan ? tx(' (caravan discount)', ' (ส่วนลดขบวน)') : '')));
      const list = h('div', { class: 'shop-list' }); ui._tmStock.forEach(s => { const b = D().ITEM_BY_ID[s.id]; if (!b) return; const price = priceOf(s); list.append(h('div', { class: 'shop-row' }, h('div', { class: 'grow' }, h('b', { style: { color: RCOL[b.rarity | 0] }, text: nm(b.name) }), line((s.scarce ? '▲ ' + tx('scarce item', 'ของขาดตลาด') + ' · ' : '') + 'Lv ' + (b.lvl || 1))), btn(s.sold ? tx('Sold', 'ขายแล้ว') : '◈ ' + price, () => { if (g.char.gold < price || s.sold) return; const inst = (b.stack > 1 || !b.slot) ? makeInstance(b.id, 1) : rollItem(b.id, g.rnd, { lvl: b.lvl || 1, forceRarity: b.rarity }); const r = g.char.inv.add(inst); if (r.left > 0) { ui.toast(tx('Bag full', 'กระเป๋าเต็ม'), 'bad'); return; } g.char.gold -= price; s.sold = true; sim.market.recordDemand(s.id, 2); g.ledger?.sink(Math.floor(price * 0.5), 'merchant'); ui.toast(':check: ' + nm(b.name)); render(); }, { disabled: s.sold || g.char.gold < price }))); }); body.append(list); };
    render(); return render; } });

  // ---------------- mercenary orders + gear ----------------
  ui.register('merccmd', { title: 'win.merccmd', w: 700, build(body) {
    const render = () => { body.innerHTML = ''; const c = g.char, m = c.mercenary;
      if (!m) body.append(line(tx('No mercenary hired. Hire one at the Mercenary Hall (H) in town, or recruit a reward mercenary below.', 'ยังไม่ได้จ้างทหารรับจ้าง จ้างที่ห้องทหารรับจ้าง (H) ในเมือง หรือรับทหารรางวัลด้านล่าง')));
      else {
        const sk = MERC_SKILLS[m.skill]; body.append(h('b', { style: { fontSize: '1.15em' }, text: nm(m.name) + ' Lv ' + m.lvl + ' · ' + m.role }), line(tx('Loyalty ', 'ความภักดี ') + Math.round(m.loyalty) + ' · ' + tx('contract days left ', 'สัญญาเหลือ ') + Math.max(0, m.contractLeft / 86400).toFixed(1)));
        if (sk) body.append(line('✦ ' + nm(sk.name) + ' · ' + tx('cooldown ', 'คูลดาวน์ ') + sk.cd + 's' + (m.skillCdT > 0 ? ' (' + Math.ceil(m.skillCdT) + 's)' : ' :check:')));
        body.append(sec(tx('Orders', 'คำสั่ง'))); body.append(h('div', { class: 'ds-row', style: { flexWrap: 'wrap', gap: '6px' } }, ...MERC_ORDERS.map(o => h('button', { class: 'ds-btn' + ((m.order || 'follow') === o ? ' on' : ''), id: 'mo-' + o, text: nm(MERC_ORDER_INFO[o]), onclick: () => { g.setMercOrder(o); render(); } }))));
        body.append(sec(tx('Equipment', 'อุปกรณ์')));
        for (const slot of MERC_SLOTS) { const it = m.equipment?.[slot]; body.append(h('div', { class: 'shop-row' }, h('div', { class: 'grow' }, h('b', { text: slot + ': ' + (it ? nm(it.name) : tx('empty', 'ว่าง')), style: { color: it ? RCOL[it.rarity | 0] : '#888' } }), it ? line(Object.entries(it.stats).map(([k, v]) => k + '+' + v).join(' ')) : null), it ? btn(tx('Unequip', 'ถอด'), () => { g.unequipMercSlot(slot); render(); }) : null)); }
        body.append(sec(tx('From your bag', 'จากกระเป๋า'))); let n = 0; c.inv.slots.forEach((inst, i) => { if (!inst || n >= 14) return; const b = D().ITEM_BY_ID[inst.id]; const sl = mercSlotFor(b); if (!sl) return; n++; body.append(h('div', { class: 'shop-row' }, h('div', { class: 'grow' }, h('b', { style: { color: RCOL[inst.rarity | 0] }, text: nm(b.name) }), line(sl)), btn(tx('Equip on mercenary', 'สวมให้ทหาร'), () => { const r = g.equipMercItem(i); if (!r.ok) ui.toast(tx('Cannot equip', 'สวมไม่ได้'), 'bad'); render(); }))); }); if (!n) body.append(line(tx('No suitable gear in your bag.', 'ไม่มีอุปกรณ์ที่เหมาะในกระเป๋า')));
      }
      body.append(sec(tx('Reward-only mercenaries', 'ทหารรางวัลพิเศษ (ไม่มีขาย)'))); for (const r of REWARD_MERCS) { const t = MERC_CATALOG.find(x => x.id === r.id); const have = (c.rewardMercs || []).includes(r.id); body.append(h('div', { class: 'shop-row' }, h('div', { class: 'grow' }, h('b', { text: nm(t.name) + ' · ' + t.role, style: { color: have ? '#6cf' : '#777' } }), line(have ? nm(MERC_SKILLS[t.skill].name) : tx('Locked — ', 'ล็อก — ') + nm(r.hint))), have ? btn(tx('Recruit (free)', 'จ้าง (ฟรี)'), () => { const act = () => { const res = g.recruitRewardMerc(r.id); ui.toast(res.ok ? ':check: ' + nm(t.name) : String(res.reason), res.ok ? 'good' : 'bad'); render(); }; if (c.mercenary) ui.confirm(tx('Replace your current mercenary?', 'เปลี่ยนทหารรับจ้างปัจจุบัน?'), act); else act(); }) : null)); } };
    render(); return render; } });

  // ---------------- death window ----------------
  ui.register('death', { title: 'win.death', w: 420, pause: true, build(body) {
    const d = g.deathInfo || { exp: 0, gold: g.deathLoss || 0, durability: 0 }; body.append(h('p', { text: ui.t('death.msg') }), line(tx('EXP lost: ', 'EXP ที่เสีย: ') + d.exp + tx(' (you never lose a level)', ' (ไม่เสียเลเวล)')), line(tx('Gold lost: ', 'ทองที่เสีย: ') + d.gold), line(tx('Equipment durability: -', 'ความทนทานอุปกรณ์: -') + Math.round((d.durability || 0) * 100) + '%  ' + tx('(repair at the smith)', '(ซ่อมที่ช่างตีเหล็ก)')), line(tx('No items are lost.', 'ไม่สูญเสียไอเทม')), (() => { let cost = 0; for (const sl of ['weapon', 'helmet', 'armor', 'gloves', 'boots', 'belt', 'ring1', 'ring2', 'amulet']) { const it = g.char.equip.get(sl); if (it) { try { cost += repairQuote(it, D()); } catch (e) { } } } return line(tx('Estimated repair cost at the smith: ◈', 'ค่าซ่อมโดยประมาณที่ช่างตีเหล็ก: ◈') + cost, { style: { color: '#ffd84a' } }); })(), line(tx('Respawn at: ', 'เกิดใหม่ที่: ') + (g.checkpointValid?.() ? tx('last checkpoint or the town monument', 'เช็คพอยต์ล่าสุด หรืออนุสาวรีย์เมือง') : tx('Haven of Sins monument (town)', 'อนุสาวรีย์เมืองปลอดภัย (เมือง)'))));
    const cp = g.checkpointValid?.(); if (cp) body.append(h('button', { class: 'ds-btn big', id: 'respawn-cp', text: tx('Respawn at checkpoint', 'เกิดใหม่ที่เช็คพอยต์'), onclick: () => { g.respawn('checkpoint'); ui.close('death'); } }));
    body.append(h('button', { class: 'ds-btn big', id: 'respawn', text: cp ? tx('Return to town', 'กลับเมือง') : ui.t('death.respawn'), onclick: () => { g.respawn('town'); ui.close('death'); } })); return () => { }; }, onClose() { if (g.player?.dead && g.state === 'play') g.respawn('town'); } });

  // ---------------- menu entry + world chip ----------------
  const mw = ui.windows.menu; if (mw && !mw._wn) { mw._wn = true; const ob = mw.build; mw.build = function (body, u, a) { const r = ob.call(this, body, u, a); const box = body.querySelector('.menu-btns'); if (box) { const first = box.children[2]; const mk = (en, t, id) => h('button', { class: 'ds-btn big', text: tx(en, t), onclick: () => { ui.close('menu'); ui.show(id); } }); box.insertBefore(mk('World news & history (O)', 'ข่าวโลกและประวัติ (O)', 'world'), first || null); box.insertBefore(mk('Mercenary orders (V)', 'คำสั่งทหารรับจ้าง (V)', 'merccmd'), first || null); } return r; }; }
  const chip = h('div', { id: 'world-chip', style: { position: 'fixed', left: '50%', top: '38px', transform: 'translateX(-50%)', zIndex: 15, pointerEvents: 'none', fontSize: '11px', textAlign: 'center', textShadow: '0 1px 2px #000', color: '#cfe6ff', display: 'none', maxWidth: 'calc(70 * var(--uvw))' } }); ui.layer.append(chip);
  setInterval(() => {
    if (g.state !== 'play' || !g.char || !g.mapDef || !g.sim) { chip.style.display = 'none'; return; } const parts = []; const w = g.wmods; if (w && g.mapDef.kind !== 'city' && w.kind !== 'clear' && w.kind !== 'none') parts.push(':cloud: ' + nm(w.name) + ' (' + weatherSummary(w, g.lang) + ')');
    for (const e of g.eventsHere()) parts.push('⚑ ' + nm(EVENT_GAMEPLAY[e.type].name) + ' ' + Math.max(0, Math.round((e.until - g.sim.time) / 60)) + 'm'); const r = g.sim.raid; if (r && r.map === g.mapDef.id) parts.push(':swords: RAID ' + Math.round(g.sim.raidHp() / r.maxHp * 100) + '%'); if (g.checkpointValid?.()) parts.push(':gate: ' + tx('checkpoint', 'เช็คพอยต์'));
    chip.textContent = parts.join('   '); chip.style.display = parts.length ? 'block' : 'none'; }, 500);
}
