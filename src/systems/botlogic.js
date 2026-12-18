/* systems/botlogic.js — pure rules for "AI adventurers behave like real players" (no DOM, no Math.random, JSON-safe).
 * Used by systems/aisim.js (phase cycle town <-> hunt, farm map choice, kill credit) and game/botplay.js (visible bots).
 *   farmMaps / pickFarmMap  level -> maps to farm        hopTo       next map on the way (BFS over the map graph)
 *   townPlan                sim intent list for a visit    townPois    map + npcs -> points of interest   intentDest  intent -> POI
 *   botStats / fightDamage  bot combat model (HP, DPS, damage taken)   fieldDecision  flee / drink / rest / fight / seek
 *   pickBubble              chat line (th+en, personality)  BOT_CAPS    visible bot caps per map kind
 * Every random choice takes an rng function (core/rng.js) supplied by the caller. */
import { hashStr } from '../core/rng.js';

export const BOT_CAPS = { city: 10, field: 6, dungeon: 3 };
export const KILLS_PER_STEP = 6;           // a sim step (60 game-s) of hunting is worth this many kills (kill exp = step exp / this)
export const FIELD_SPREAD = 3;             // a bot farms maps whose range is within this many levels of its own level
export const HUNT_STEPS = [40, 110];        // hunt phase length in sim steps
export const TOWN_STEPS = [10, 22];         // town visit length in sim steps
export const TOWN_INTENTS = ['sell', 'buy', 'repair', 'quest', 'rest', 'chat', 'party'];

export const farmable = m => !!m && m.kind !== 'city' && m.kind !== 'arena' && m.kind !== 'secret';
/** distance (in levels) between a bot level and a map's level range; 0 when inside it */
export const levelGap = (m, lvl) => lvl < m.lvl[0] ? m.lvl[0] - lvl : lvl > m.lvl[1] ? lvl - m.lvl[1] : 0;
/** maps a bot of this level farms: those within FIELD_SPREAD levels (always at least the closest one) */
export function farmMaps(maps, lvl, spread = FIELD_SPREAD) {
  const ok = maps.filter(farmable); if (!ok.length) return [];
  const near = ok.filter(m => levelGap(m, lvl) <= spread);
  if (near.length) return near;
  const best = Math.min(...ok.map(m => levelGap(m, lvl)));
  return ok.filter(m => levelGap(m, lvl) === best);
}
/** pick one farm map (maps whose range contains the level are 3x as likely); returns map def or null */
export function pickFarmMap(maps, lvl, rnd, spread = FIELD_SPREAD, occ = null) {
  const c = farmMaps(maps, lvl, spread); if (!c.length) return null;
  // players herd: maps where others already hunt are more attractive (keeps fields lively and parties likely)
  const w = m => (levelGap(m, lvl) === 0 ? 3 : 1) * (1 + 1.5 * Math.min(4, (occ && occ[m.id]) || 0));
  return rnd.weighted ? rnd.weighted(c, w) : c[Math.floor(rnd() * c.length)];
}
/** next map to enter when travelling `from` -> `to` (BFS over map.connections: array of ids or {to}); null if unreachable */
export function hopTo(maps, from, to) {
  if (from === to) return null;
  const by = new Map(maps.map(m => [m.id, m])); const conn = m => (m.connections || []).map(c => typeof c === 'string' ? c : c.to);
  const prev = new Map([[from, null]]); const q = [from];
  while (q.length) { const id = q.shift(); if (id === to) break; const m = by.get(id); if (!m) continue; for (const n of conn(m)) if (!prev.has(n)) { prev.set(n, id); q.push(n); } }
  if (!prev.has(to)) return null; let cur = to; while (prev.get(cur) !== from) { cur = prev.get(cur); if (cur == null) return null; } return cur;
}

// ---- town visit -------------------------------------------------------------------------------------------------
/** where each intent is carried out: NPC id (see data/quests.js) or prop kind */
export const INTENT_POI = { sell: { npc: 'market', prop: 'stall' }, buy: { npc: 'potion', prop: 'stall' }, repair: { npc: 'blacksmith', prop: 'anvil' }, quest: { npc: 'quest_board', prop: 'altar' }, rest: { npc: 'healer', prop: 'well' }, chat: { prop: 'fountain' }, party: { npc: 'guild', prop: 'fountain' }, gate: { gate: true } };
/** ordered list of things a bot does during one town visit, from its own state (gold, bag, personality, whether it just died) */
export function townPlan(a, rnd, o = {}) {
  const inv = Object.values(a.inv || {}).reduce((s, v) => s + v, 0), p = a.pers || {}, plan = [];
  const died = !!o.died || (a.restUntil || 0) > (o.time || 0) + 1;
  if (died) plan.push('rest');
  const want = [], opt = [];   // errands first (sell the bag, restock potions, repair), then optional social stops
  if (inv > 0) want.push('sell');
  if (a.gold > 40 + a.lvl * 4) want.push('buy');
  if (a.gold > (a.power || a.lvl * 10) * 1.2 && rnd() < 0.7) want.push('repair');
  if (rnd.shuffle) rnd.shuffle(want);
  const addO = x => opt.push(x);
  if (!a.goal || a.goal.type !== 'boss' || rnd() < 0.4) addO(rnd() < 0.7 ? 'quest' : 'chat');
  if ((p.social || 0.5) > 0.45 || rnd() < 0.3) addO('chat');
  if (!a.party && (p.social || 0.5) > 0.5) addO('party');
  if (!died && rnd() < 0.3 + (1 - (p.prudence || 0.5)) * 0.2) addO('rest');
  if (rnd.shuffle) rnd.shuffle(opt);
  for (const w of want.concat(opt)) if (!plan.includes(w) && plan.length < 4) plan.push(w);
  if (!plan.length) plan.push('chat');
  return plan;
}
/** points of interest of a town. map: runtime map (props with x,y px + kind, portals in tiles), npcs: runtime npc list ({id,x,y}). */
export function townPois(map, npcs, TS = 16) {
  const pois = [];
  for (const n of npcs || []) if (!n.adv && n.def) pois.push({ id: 'npc:' + (n.def.id || n.id), kind: 'npc', npc: n.def.id || n.id, x: n.x, y: n.y + 10 });
  const ALIAS = { 'bld-fountain': 'fountain', 'bld-stall': 'stall' }; // town buildings (townplan.js) keep the old prop names for bot routines
  for (const p of map.props || []) { const k = ALIAS[p.kind] || p.kind; if (['fountain', 'anvil', 'stall', 'altar', 'well'].includes(k)) pois.push({ id: 'prop:' + k + ':' + (p.tx ?? 0) + ',' + (p.ty ?? 0), kind: 'prop', prop: k, x: p.x, y: p.y + (p.kind === 'bld-fountain' ? 40 : 10) }); }
  for (const q of map.portals || []) pois.push({ id: 'gate:' + q.to, kind: 'gate', to: q.to, x: q.x * TS + TS / 2, y: q.y * TS + TS / 2 });
  return pois;
}
/** destination for an intent: prefer the NPC, else a prop of the right kind (deterministic pick via `salt`), else the fountain/centre */
export function intentDest(intent, pois, salt = 0) {
  const r = INTENT_POI[intent]; if (!r) return null; const gates = pois.filter(p => p.kind === 'gate');
  if (r.gate) return gates.length ? gates[Math.abs(salt) % gates.length] : null;
  const npc = r.npc && pois.find(p => p.kind === 'npc' && p.npc === r.npc); if (npc) return npc;
  const props = r.prop ? pois.filter(p => p.kind === 'prop' && p.prop === r.prop) : []; if (props.length) return props[Math.abs(salt) % props.length];
  return pois.find(p => p.kind === 'prop' && p.prop === 'fountain') || pois.find(p => p.kind === 'npc') || null;
}
/** gate (poi) leading toward map `to` (first hop), else any gate */
export function gateToward(pois, maps, here, to, salt = 0) {
  const gates = pois.filter(p => p.kind === 'gate'); if (!gates.length) return null;
  const hop = hopTo(maps, here, to); return gates.find(g => g.to === hop) || gates.find(g => g.to === to) || gates[Math.abs(salt) % gates.length];
}

// ---- combat model -----------------------------------------------------------------------------------------------
const RANGED = new Set(['archer', 'mage', 'necromancer']);
export const isRanged = cls => RANGED.has(cls);
export const CLASS_STYLE = { swordsman: { range: 22, atk: 0.62, hp: 1.15 }, paladin: { range: 22, atk: 0.8, hp: 1.3 }, assassin: { range: 20, atk: 0.5, hp: 0.9 }, archer: { range: 110, atk: 0.75, hp: 0.9 }, mage: { range: 100, atk: 1.0, hp: 0.8 }, necromancer: { range: 95, atk: 0.95, hp: 0.85 } };
export function botStats(a) {
  const st = CLASS_STYLE[a.cls] || CLASS_STYLE.swordsman, power = a.power || a.lvl * 10;
  return { maxHp: Math.round((90 + a.lvl * 30 + power * 0.6) * st.hp), power, range: st.range, atkCd: st.atk, ranged: isRanged(a.cls), speed: 44 + Math.min(14, a.lvl * 0.15) };
}
const RANK_DMG = { normal: 1, elite: 1.6, champion: 2, miniboss: 3, boss: 5 }, RANK_HP = { normal: 1, elite: 2.2, champion: 3.5, miniboss: 8, boss: 30 };
/** seconds a level-matched bot needs for a normal monster */
export const TTK = 3.4;
/** damage one bot hit does to a monster (monster maxHp known): bot power vs monster level decide the time to kill */
export function botHitDamage(a, mon, rnd, skill = false) {
  const st = botStats(a), ratio = Math.max(0.3, Math.min(3, st.power / Math.max(10, (mon.lvl || 1) * 10)));
  const dps = (mon.maxHp / (TTK * (RANK_HP[mon.rank] || 1) ** 0.5)) * ratio; // elites take longer but not proportionally
  return Math.max(1, Math.round(dps * st.atkCd * (skill ? 1.9 : 1) * (0.85 + rnd() * 0.3)));
}
/** HP a monster hit takes off a bot (fraction of bot max HP) */
export function fightDamage(a, mon, rnd) {
  const st = botStats(a), ratio = Math.max(0.3, Math.min(3, st.power / Math.max(10, (mon.lvl || 1) * 10)));
  const frac = 0.034 * (RANK_DMG[mon.rank] || 1) * Math.pow(Math.max(0.3, (mon.lvl || 1) / Math.max(1, a.lvl)), 1.2) / Math.pow(ratio, 0.7) * (0.85 + rnd() * 0.3);
  return Math.max(1, Math.round(st.maxHp * frac));
}
/** exp for one bot kill so that on-screen bots level at the same pace as the sim (step exp / KILLS_PER_STEP) */
export function killExp(mapLvl, botLvl, rank = 'normal') {
  const lvlF = Math.max(1, mapLvl), base = lvlF * 3 / KILLS_PER_STEP * ({ normal: 1, elite: 3, champion: 5, miniboss: 12, boss: 40 }[rank] || 1);
  return Math.round(base * (botLvl > lvlF + 10 ? 0.2 : 1));
}
/** decision for a bot in a field. s: {hpf, pots, bossNear, strongNear, enemies, target, resting} */
export function fieldDecision(s) {
  if (s.bossNear) return 'flee';
  if (s.hpf < 0.28 && !s.pots) return s.enemies ? 'flee' : 'rest';
  const pa = s.potAt ?? 0.5;
  if (s.hpf < pa && s.pots && s.enemies && !s.potCd) return 'drink';
  if (s.hpf < pa + 0.05 && !s.enemies) return s.pots && !s.potCd ? 'drink' : 'rest';
  if (s.resting && s.hpf < 0.9 && !s.enemies) return 'rest';
  if (s.strongNear && s.hpf < 0.7) return 'flee';
  if (s.target) return 'fight';
  return 'seek';
}
/** can a bot of this level take on this monster? (avoids "too strong" ones; bravery raises the limit) */
export const tooStrong = (botLvl, mon, bravery = 0.5) => (mon.lvl || 1) > botLvl + 3 + Math.round(bravery * 5) || mon.boss || mon.rank === 'miniboss' || !!mon.doppel;

// ---- chat bubbles ------------------------------------------------------------------------------------------------
const B = (en, th) => ({ en, th });
export const BUBBLES = {
  sell: [B('Selling loot!', 'ขายของหน่อย'), B('What a haul.', 'ได้ของเยอะเลย'), B('Bag is heavy...', 'กระเป๋าหนักจัง')], 'sell.greed': [B('Best price, please!', 'ขอราคาดีๆนะ'), B('Gold, gold, gold!', 'ทอง ทอง ทอง!')],
  buy: [B('Need potions.', 'ซื้อยาก่อน'), B('Stocking up.', 'เติมสต็อกยา'), B('Heal potions!', 'ยาฟื้นเลือด!')], 'buy.prudence': [B('Better safe than sorry.', 'ระวังไว้ก่อนดีกว่า'), B('Extra potions, always.', 'พกยาเผื่อเสมอ')],
  repair: [B('Gear needs fixing.', 'อาวุธเริ่มพัง'), B('Hammer time.', 'ได้เวลาตีเหล็ก'), B('Fix my armor!', 'ซ่อมเกราะที!')],
  quest: [B('Any new quests?', 'มีเควสต์ใหม่ไหม'), B('Hmm, this one pays well.', 'งานนี้ค่าจ้างดี'), B('Quest accepted.', 'รับเควสต์แล้ว')], 'quest.bravery': [B('The bigger the better!', 'ยิ่งใหญ่ยิ่งดี!'), B('Boss bounty, eh?', 'ค่าหัวบอสเหรอ')],
  rest: [B('Zzz...', 'ซู่...'), B('Resting a bit.', 'พักก่อนนะ'), B('Ahh, much better.', 'ดีขึ้นเยอะเลย')],
  chat: [B('Nice weather.', 'อากาศดีจัง'), B('Heard of the big boss?', 'ได้ยินเรื่องบอสไหม'), B('Anyone up for a hunt?', 'ใครไปล่าบ้าง'), B('Haha, true!', 'ฮ่าๆ จริงด้วย'), B('How is the road?', 'ทางข้างนอกเป็นไง')], 'chat.social': [B('Let us team up!', 'มาตั้งปาร์ตี้กัน!'), B('Good to see you!', 'ดีใจที่เจอนะ')],
  party: [B('Looking for party!', 'หาปาร์ตี้อยู่!'), B('LFM Lv%L!', 'หาเพื่อนเลเวล %L!'), B('Party up?', 'ตั้งปาร์ตี้ไหม')],
  hello: [B('Hello, traveler!', 'สวัสดีนักเดินทาง'), B('Good hunting!', 'ล่าให้สนุกนะ'), B('Hi there!', 'หวัดดี!')],
  leave: [B('Off to hunt!', 'ไปล่าก่อนนะ'), B('Heading out.', 'ออกไปแล้วนะ'), B('See you later!', 'เจอกันใหม่!')],
  arrive: [B('Back in town.', 'กลับมาเมืองแล้ว'), B('Home at last.', 'ถึงบ้านสักที')],
  kill: [B('Got it!', 'จัดไป!'), B('Next!', 'ตัวต่อไป!'), B('Easy.', 'ง่ายๆ')], 'kill.bravery': [B('Bring more!', 'เอามาอีก!'), B('Too easy!', 'ง่ายเกิน!')],
  levelup: [B('Level up!', 'เลเวลอัพ!'), B('Stronger now!', 'แข็งแกร่งขึ้นแล้ว!')],
  lowhp: [B('Ow, low HP!', 'โอ๊ย เลือดน้อย!'), B('Need a heal!', 'ขอฮีลที!')], drink: [B('Potion!', 'กินยา!'), B('Glug glug.', 'ดื่ม ดื่ม')],
  flee: [B('Too strong! Run!', 'แรงไป! วิ่ง!'), B('Retreat!', 'ถอย!')], 'flee.bravery': [B('Not today...', 'วันนี้ไม่ไหว...')],
  die: [B('Ugh...', 'ตายแล้ว...'), B('Not again!', 'อีกแล้วเหรอ!')],
  ondeath: [B('F', 'F'), B('RIP...', 'ไปดีนะ...'), B('Oof, that hurt.', 'โอ๊ย เจ็บแทน'), B('Careful there!', 'ระวังหน่อยสิ!')],
  bossdown: [B('GG! Boss down!', 'GG! บอสล้มแล้ว!'), B('Wow, the boss fell!', 'ว้าว บอสล้มแล้ว!'), B('Nice kill!', 'เก่งมาก!')],
  congrats: [B('Grats!', 'ยินดีด้วย!'), B('GZ!', 'GZ!'), B('Level up, nice!', 'เลเวลอัพ เยี่ยม!')],
  afk: [B('brb', 'แป๊บนะ'), B('One sec...', 'ขอแป๊บ...'), B('Stretching.', 'ยืดเส้นก่อน')],
  loot: [B('Ooh, shiny!', 'โอ้ ของดี!'), B('Mine!', 'ของข้า!'), B('Nice drop!', 'ดรอปดีจัง!')],
  sorry: [B('Oops, sorry!', 'ขอโทษทีนะ!'), B('Did you want that?', 'ของคุณหรือเปล่า?'), B('My bad!', 'พลาดไปหน่อย!')],
  dodge: [B('Whoa!', 'โอ้ว!'), B('Missed me!', 'ไม่โดนหรอก!')], miss: [B('Argh, missed!', 'อ๊ะ พลาด!'), B('Slippery one.', 'ตัวลื่นจัง')],
  complain: [B('Drops are so bad...', 'ดรอปห่วยจัง...'), B('So much lag.', 'แล็กจัง'), B('Too many monsters!', 'มอนเยอะไปแล้ว!'), B('My feet hurt.', 'เมื่อยขาจัง')],
  taunt: [B('Eyes on me!', 'มองมาที่ฉัน!'), B('I got aggro!', 'ฉันรับเอง!')], healing: [B('Healing you!', 'ฮีลให้นะ!'), B('Hold on!', 'อดทนไว้!')],
  emote: [B('o/', 'o/'), B('\\o/', '\\o/'), B('555', '555'), B('<3', '<3'), B(':D', ':D'), B('XD', 'XD')],
  inviteParty: [B('Wanna party up?', 'ตั้งปาร์ตี้ด้วยกันไหม?'), B('Hey, join my party?', 'เฮ้ เข้าปาร์ตี้ไหม?')], inviteTrade: [B('Wanna trade? I have spare loot.', 'สนใจแลกของไหม? มีของเหลือ')],
  partyjoin: [B('Thanks for the party!', 'ขอบคุณที่ชวนนะ'), B('Cover me!', 'คุ้มกันที!')],
};
export const EMOTES = { sell: '$', buy: '+', repair: '*', quest: '!', rest: 'zZ', chat: '...', party: '?', kill: '!', levelup: '^', lowhp: '!!', drink: '+', flee: '!!', die: 'x_x', hello: '~', emote: '', afk: '...', ondeath: '', loot: '!' };
const PERS_KEY = { greed: 'greed', prudence: 'prudence', bravery: 'bravery', social: 'social' };
/** pick a chat line for `kind` honouring personality (dominant trait > 0.7). Returns {text, emote}. lang: 'th'|'en' (bots mix: see botLang). */
export function pickBubble(kind, a, rnd, lang) {
  const p = a.pers || {}; let key = kind;
  for (const t of Object.keys(PERS_KEY)) if ((p[t] || 0) > 0.7 && BUBBLES[kind + '.' + t] && rnd() < 0.6) { key = kind + '.' + t; break; }
  const list = BUBBLES[key] || BUBBLES[kind]; if (!list) return null; const b = list[Math.floor(rnd() * list.length)];
  return { text: (b[lang] || b.en).replace('%L', a.lvl), emote: EMOTES[kind] || '', key };
}
/** each bot talks mostly in one language (stable per id) so Thai and English both show up in a crowd */
export const botLang = (a, gameLang) => (gameLang === 'en' ? 'en' : 'th'); // bots always speak the UI language (no random language mixing)

// ---- human-like imperfections --------------------------------------------------------------------------------------
/** stable per-bot human traits (hash of the id): reaction time, miss chance, hesitation, AFK, potion threshold, dodge skill, typing speed */
export function humanTraits(a) {
  const h = k => (hashStr(a.id + '|' + k) % 1000) / 1000, p = a.pers || {};
  return {
    react: 0.15 + h('react') * 0.45,                 // s before a new target / telegraph is noticed
    missP: 0.04 + h('miss') * 0.1,                   // chance a basic hit misses
    aimErr: 0.05 + h('aim') * 0.2,                   // rad of aim jitter on projectiles
    hesitate: 0.04 + h('hes') * 0.09,                // chance per think tick to stall mid-fight
    afkP: 0.002 + h('afk') * 0.004,                  // chance per think tick (idle) to stand around
    potAt: Math.min(0.62, 0.28 + (p.prudence ?? h('pru')) * 0.3 + (h('pot') - 0.5) * 0.1),
    dodge: 0.2 + h('dodge') * 0.65,                  // chance to sidestep a telegraphed hit
    typing: 0.18 + h('type') * 0.25,                 // seconds per character when answering chat
    chatty: 0.25 + (p.social ?? h('soc')) * 0.65,    // chance to answer when addressed
    loot: 0.3 + h('loot') * 0.7,                     // eagerness to pick up drops
    kite: h('kite') < 0.75 };                        // ranged bots that back away from melee range
}
/** pick the skill a player-like rotation would use now. cds: {skillId: readyAt}; returns skill or null (-> basic attack).
 *  heal when hurt, buffs when the fight starts, AoE when 3+ enemies, else the strongest ready (high lvlReq) with mana to spare. */
export function pickSkill(skills, cds, ctx, rnd) {
  const ready = skills.filter(s => (cds[s.id] || 0) <= ctx.now && (s.mp || 0) <= ctx.mp); if (!ready.length) return null;
  const heal = ready.find(s => s.kind === 'heal'); if (heal && ctx.hpf < 0.5) return heal;
  const shield = ready.find(s => s.kind === 'shield'); if (shield && ctx.hpf < 0.7 && ctx.enemies >= 2) return shield;
  const buff = ready.find(s => s.kind === 'buff'); if (buff && !ctx.buffed) return buff;
  const atk = ready.filter(s => s.kind !== 'heal' && s.kind !== 'shield' && s.kind !== 'buff' && !(ctx.enemies < 2 && (s.kind === 'nova' || s.kind === 'ground') && rnd() < 0.5)); if (!atk.length) return null;
  if (ctx.mp < ctx.maxMp * 0.2 && rnd() < 0.7) return null;       // keep a little mana: basics until it regens
  atk.sort((x, y) => (y.lvlReq || 1) - (x.lvlReq || 1)); return atk[Math.min(atk.length - 1, rnd() < 0.7 ? 0 : (rnd() * atk.length) | 0)];
}
/** loop through nearby spawn points like a farming route: greedy nearest-neighbour from `start`, up to k points, skips points in `bad(q)` */
export function buildRoute(pts, start, k = 6, bad) {
  const left = pts.filter(q => !bad || !bad(q)), out = []; let cur = start;
  while (left.length && out.length < k) { let bi = -1, bd = 1e9; for (let i = 0; i < left.length; i++) { const d = Math.hypot(left[i].x - cur.x, left[i].y - cur.y); if (d < bd) { bd = d; bi = i; } } cur = left.splice(bi, 1)[0]; out.push({ x: cur.x, y: cur.y }); }
  return out;
}
/** can a bot at (x,y) with this level safely stand at a route point? (no too-strong monster within 170px) */
export const routeBad = (mons, lvl, q, bravery = 0.5) => mons.some(m => !m.dead && !m.ally && Math.hypot(m.x - q.x, m.y - q.y) < 170 && tooStrong(lvl, m, bravery));

// ---- chat replies to a typed message ----------------------------------------------------------------------------------
const RX = {
  gm: /\bgm\b|admin|แอดมิน|ผู้ดูแล|ผู้ดูเกม/i, thanks: /ขอบคุณ|ขอบใจ|thx|thanks|\bty\b|thank/i, bye: /บาย|ไปก่อน|ลาก่อน|\bbye\b|gtg|see ?ya|เจอกัน/i,
  party: /ปาร์ตี้|ปาร์ตี|\bparty\b|\bpt\b|\blfm\b|ชวน|invite|ไปล่า|ไปฟาร์ม/i, trade: /เทรด|แลก|ขาย|ซื้อ|\btrade\b|\bwts\b|\bwtb\b|\bsell\b|\bbuy\b/i,
  help: /ช่วย|\bhelp\b|ด้วยหน่อย|\bsos\b/i, boss: /บอส|\bboss\b/i, where: /ที่ไหน|ไปไหน|ฟาร์ม|\bwhere\b|\bfarm\b|map|แมพ/i, lvl: /เลเวล|\blv\b|\blevel\b|กี่เลเวล/i,
  laugh: /555|ฮ่า|\blol\b|\blmao\b|haha|xd/i, insult: /โง่|ห่วย|เกรียน|\bnoob\b|trash|\bidiot\b|\bsuck/i, greet: /สวัสดี|หวัดดี|ดีจ้า|ดีครับ|ดีค่ะ|\bhello\b|\bhi\b|\bhey\b|\byo\b|เฮ้|ทักทาย/i,
  yes: /^\s*(ได้|โอเค|โอเคร|ok|okay|yes|y|sure|เอา|ตกลง|ไปเลย|จัดไป|ได้เลย|เอาสิ)\b|^\s*(ได้|โอเค|ตกลง|เอา)/i, no: /^\s*(ไม่|no|nope|n\b|ไม่เอา|ไว้ก่อน|ปฏิเสธ)/i, q: /\?|ไหม|หรือเปล่า|มั้ย|เหรอ|หรอ/ };
const R = (en, th) => ({ en, th });
const REPLIES = {
  gm: [R('Hi GM! Thanks for keeping the realm running.', 'สวัสดีค่ะ/ครับ GM! ขอบคุณที่ดูแลโลกนะ'), R('Oh, a GM is here? Hello!', 'อ้าว GM มาด้วยเหรอ สวัสดี!'), R('GM, drops are a bit low lol', 'GM ขอดรอปเพิ่มหน่อยนะ 555')],
  thanks: [R('No problem!', 'ไม่เป็นไร!'), R('Anytime :)', 'ยินดีเสมอ :)'), R('np!', 'ไม่เป็นไรจ้า')], bye: [R('See you!', 'เจอกันนะ!'), R('Take care, happy hunting!', 'ดูแลตัวเองนะ ล่าให้สนุก!'), R('bye bye~', 'บ๊ายบาย~')],
  help: [R('What do you need?', 'ต้องการอะไรเหรอ?'), R('I can help, where are you?', 'ช่วยได้นะ อยู่ตรงไหน?')], boss: [R('Bring a full party and lots of potions.', 'พาปาร์ตี้เต็มๆ กับยาเยอะๆ นะ'), R('Bosses hit hard, dodge the red zones!', 'บอสตีแรง หลบวงแดงด้วย!'), R('I will fight a boss when I am stronger.', 'ไว้แกร่งกว่านี้ค่อยไปบอส')],
  where: [R('Farm near your level, the next map is good.', 'ฟาร์มแมพใกล้เลเวลตัวเองดีสุด'), R('I am grinding around here, mobs respawn fast.', 'ฉันฟาร์มแถวนี้ มอนเกิดไว'), R('Try the road east, good drops.', 'ลองไปทางตะวันออก ดรอปดี')], lvl: [R('I am Lv%L, still grinding.', 'ตอนนี้เลเวล %L ยังฟาร์มอยู่'), R('Lv%L now, you?', 'เลเวล %L แล้ว แล้วคุณล่ะ?')],
  laugh: [R('555', '555'), R('lol', 'ฮ่าๆ'), R('XD', 'XD')], insult: [R('Hey, be nice.', 'ใจเย็นๆ นะ'), R('...ok then.', '...เอาเป็นว่าโอเค'), R('Ouch.', 'โอ้ย')], greet: [R('Hello!', 'สวัสดี!'), R('Hi there!', 'หวัดดี!'), R('Hey! Nice to meet you.', 'เฮ้! ยินดีที่ได้รู้จัก'), R('Yo!', 'โย่ว!')],
  partyYes: [R('Sure, let us go! Follow me.', 'ได้เลย ไปกัน! ตามมาเลย'), R('Okay! I will cover you.', 'โอเค ฉันคุ้มกันให้'), R('Party accepted!', 'ตอบรับปาร์ตี้แล้ว!')], partyNo: [R('Sorry, I am about to go back to town.', 'ขอโทษ กำลังจะกลับเมืองพอดี'), R('Maybe later, finishing a quest.', 'ไว้ทีหลังนะ กำลังทำเควสต์'), R('Sorry, I solo.', 'ขอโทษ ชอบเล่นเดี่ยวน่ะ')],
  tradeYes: [R('Deal! Check my profile.', 'ตกลง! ดูโปรไฟล์ฉันได้เลย'), R('Sure, what do you need?', 'ได้ ต้องการอะไรล่ะ')], tradeNo: [R('Not selling today, sorry.', 'วันนี้ไม่ขายนะ ขอโทษ'), R('My bag is empty, sorry.', 'กระเป๋าว่างเปล่า ขอโทษที')],
  other: [R('Haha, true.', 'จริงด้วย'), R('Hmm?', 'หืม?'), R('I see.', 'เข้าใจแล้ว'), R('Nice.', 'เยี่ยม'), R('Anyone seen a good drop lately?', 'ใครได้ของดีบ้าง?')], question: [R('Not sure, sorry.', 'ไม่แน่ใจเลย ขอโทษนะ'), R('Hmm, good question.', 'อืม คำถามดี'), R('Ask the guild, they know more.', 'ลองถามกิลด์ดู') ] };
const isThai = t => /[\u0e00-\u0e7f]/.test(t);
/** classify what the player typed. returns an intent key (greeting, party, trade, ...) or 'other' */
export function chatIntent(text) {
  const t = String(text || '').trim(); if (!t) return 'none';
  for (const k of ['gm', 'party', 'trade', 'thanks', 'bye', 'help', 'insult', 'boss', 'lvl', 'where', 'laugh', 'greet']) if (RX[k].test(t)) return k;
  if (RX.yes.test(t)) return 'yes'; if (RX.no.test(t)) return 'no'; return RX.q.test(t) ? 'question' : 'other';
}
/** a bot's answer to a typed chat line. ctx: {pending: 'party'|'trade'|null (the bot asked the player something)}. Returns null when the bot ignores it
 *  (humans do), else {text, intent, action: 'joinParty'|'openTrade'|null, delay}. Reply language follows the player's text (Thai script -> th, latin -> en, else UI language). */
export function chatReply(text, a, rnd, gameLang, ctx = {}) {
  const tr = humanTraits(a), intent = chatIntent(text); if (intent === 'none') return null;
  const direct = ['gm', 'party', 'trade', 'thanks', 'greet', 'help', 'yes', 'no', 'bye'].includes(intent) || !!ctx.pending;
  if (rnd() > (direct ? Math.min(1, tr.chatty + 0.3) : tr.chatty * 0.6)) return null;
  const lang = isThai(text) ? 'th' : /[a-z]/i.test(text) ? 'en' : botLang(a, gameLang); let key = intent, action = null;
  const p = a.pers || {};
  if (ctx.pending && (intent === 'yes' || intent === 'no')) { key = (ctx.pending === 'party' ? 'party' : 'trade') + (intent === 'yes' ? 'Yes' : 'No'); action = intent === 'yes' ? (ctx.pending === 'party' ? 'joinParty' : 'openTrade') : null; }
  else if (intent === 'party') { const ok = rnd() < 0.35 + (p.social ?? 0.5) * 0.55 - (p.prudence ?? 0.5) * 0.1; key = ok ? 'partyYes' : 'partyNo'; action = ok ? 'joinParty' : null; }
  else if (intent === 'trade') { const ok = rnd() < 0.5 + (p.greed ?? 0.5) * 0.3; key = ok ? 'tradeYes' : 'tradeNo'; action = ok ? 'openTrade' : null; }
  else if (intent === 'yes' || intent === 'no') key = 'other';
  const list = REPLIES[key] || REPLIES.other, b = list[Math.floor(rnd() * list.length)];
  return { text: (b[lang] || b.en).replace('%L', a.lvl), intent, action, delay: Math.round((0.7 + tr.react * 1.5 + tr.typing * Math.min(30, (b[lang] || b.en).length) * 0.35) * 100) / 100, lang };
}
/** short ambient line for the world / guild chat channel (appears in the log, not as a bubble) */
export const CHANNEL_LINES = [B('LFM for Lv%L hunting, anyone?', 'หาปาร์ตี้ล่ามอนเลเวล %L มีใครไหม'), B('WTS spare materials, cheap!', 'ขายวัตถุดิบเหลือ ราคาถูก!'), B('Anyone seen the boss?', 'ใครเห็นบอสบ้าง'), B('Drops are so slow today...', 'วันนี้ดรอปช้าจัง...'), B('Just hit Lv%L!', 'เพิ่งได้เลเวล %L!'), B('GG everyone.', 'GG ทุกคน'), B('Need a healer for the dungeon.', 'หาฮีลเลอร์เข้าดันเจี้ยน'), B('Thanks for the help earlier!', 'ขอบคุณที่ช่วยเมื่อกี้นะ'), B('Careful, elites near the east road.', 'ระวัง elite ทางตะวันออกนะ'), B('lol', '555')];
export function channelLine(a, rnd, lang) { const b = CHANNEL_LINES[Math.floor(rnd() * CHANNEL_LINES.length)]; return (b[lang] || b.en).replace('%L', a.lvl); }
