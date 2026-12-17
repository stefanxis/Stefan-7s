/* systems/rewards.js — WP4 pure logic (no DOM, no Math.random): login rewards with clock guard, hunter contracts/rank, monster research,
 * boss records (first-kill / milestone / rare-drop protection), target farming, treasure hunts, conditional + sin-material drops,
 * daily/weekly/repeatable/dynamic quest pools, titles, world news.
 * All persistent state lives in one plain object `meta` (QuestState.meta) so saves stay backward compatible: ensureMeta() fills defaults.
 * Time is always passed in (`now` ms epoch / `gtime` game seconds) so every function is testable.
 */
import { rng, hashStr } from '../core/rng.js';
import { getGameData } from './data.js';
import { masteryLevel } from './crafting.js';

export const DAY_MS = 86400000;
export const dayIndex = now => Math.floor(now / DAY_MS);
export const weekIndex = now => Math.floor((dayIndex(now) + 3) / 7); // weeks start Monday (epoch day 0 = Thursday)
export const SINS = ['pride', 'greed', 'lust', 'envy', 'gluttony', 'wrath', 'sloth'];

export function ensureMeta(m) {
  m.login = m.login || {}; const L = m.login; L.lastDay = L.lastDay != null ? L.lastDay : -1; L.streak = L.streak | 0; L.total = L.total | 0; L.lastSeen = L.lastSeen || 0; L.claimedMilestones = L.claimedMilestones || {};
  m.craft = m.craft || {}; m.craft.xp = m.craft.xp | 0; m.craft.known = m.craft.known || {}; m.craft.count = m.craft.count | 0;
  m.wallet = m.wallet || {}; m.wallet.arena = m.wallet.arena | 0; m.wallet.hunter = m.wallet.hunter | 0;
  m.hunt = m.hunt || {}; const H = m.hunt; H.day = H.day != null ? H.day : -1; H.list = H.list || []; H.rankXp = H.rankXp | 0; H.completed = H.completed | 0; H.tracked = H.tracked || null;
  m.boss = m.boss || {}; m.rot = m.rot || { day: -1, week: -1 }; m.rep = m.rep || {}; m.repCount = m.repCount || {};
  m.titles = m.titles || {}; m.titles.owned = m.titles.owned || {}; m.titles.equipped = m.titles.equipped || null;
  m.target = m.target || {}; m.target.id = m.target.id || null; m.target.tries = m.target.tries || {};
  m.treasure = m.treasure || null; m.stats = m.stats || {};
  return m;
}

/* ------------------------------------------------------------- login rewards + clock-tamper guard */
export const LOGIN_TOL = 5 * 60 * 1000;
/** Compare `now` with the highest timestamp ever seen. A clock set back by more than 5 minutes is tamper: effective time stays at lastSeen. */
export function clockGuard(meta, now) {
  const L = ensureMeta(meta).login; const tampered = L.lastSeen > 0 && now < L.lastSeen - LOGIN_TOL;
  if (!tampered) L.lastSeen = Math.max(L.lastSeen, now);
  L.tampered = tampered; return { now: Math.max(now, L.lastSeen), tampered, lastSeen: L.lastSeen };
}
export const LOGIN_MILESTONES = [
  { total: 7, gold: 1500, items: [{ id: 'misc_enh_stone_2', qty: 3 }], title: null }, { total: 30, gold: 6000, items: [{ id: 'misc_protect_charm', qty: 2 }, { id: 'misc_skill_book', qty: 1 }], title: 'login_30' },
  { total: 60, gold: 15000, items: [{ id: 'misc_chaos_orb', qty: 2 }], title: null }, { total: 100, gold: 40000, items: [{ id: 'misc_enh_stone_5', qty: 1 }, { id: 'misc_lucky_clover', qty: 3 }], title: 'login_100' },
];
const DAILY_ITEMS = [[{ id: 'pot_hp_2', qty: 5 }], [{ id: 'misc_enh_stone_1', qty: 3 }], [{ id: 'misc_repair_kit', qty: 2 }], [{ id: 'misc_treasure_map_1', qty: 1 }], [{ id: 'pot_mp_2', qty: 5 }], [{ id: 'misc_lucky_clover', qty: 1 }], [{ id: 'misc_enh_stone_2', qty: 2 }]];
/** reward for streak cycle day 1..28 (+ milestones for lifetime total). Weekly bonus every 7th day, monthly on day 28. */
export function loginReward(cycleDay, total, lvl = 1) {
  const d = ((cycleDay - 1) % 28) + 1; const r = { gold: Math.round(lvl * 25 * (1 + ((d - 1) % 7) * 0.4)), items: [...DAILY_ITEMS[(d - 1) % 7].map(x => ({ ...x }))], arena: 0, hunter: 0, titles: [], kinds: ['daily'] };
  if (d % 7 === 0) { r.kinds.push('weekly'); r.gold += lvl * 120; r.hunter += 10; r.items.push({ id: 'misc_enh_stone_2', qty: 2 }, { id: 'misc_treasure_map_2', qty: 1 }); }
  if (d === 28) { r.kinds.push('monthly'); r.gold += lvl * 400; r.arena += 50; r.items.push({ id: 'misc_chaos_orb', qty: 1 }, { id: 'misc_enh_stone_3', qty: 2 }); r.titles.push('login_month'); }
  return r;
}
export function loginStatus(meta, now, lvl = 1) {
  const L = ensureMeta(meta).login; const g = clockGuard(meta, now); const day = dayIndex(g.now);
  const canClaim = !g.tampered && L.lastDay !== day; const streak = L.lastDay === day - 1 ? L.streak + 1 : L.lastDay === day ? L.streak : 1;
  return { canClaim, tampered: g.tampered, day, streak: Math.max(1, streak), total: L.total, nextCycle: ((streak - 1) % 28) + 1, preview: loginReward(((Math.max(1, streak) - 1) % 28) + 1, L.total + 1, lvl), lastSeen: L.lastSeen };
}
export function claimLogin(meta, now, lvl = 1) {
  const L = ensureMeta(meta).login; const g = clockGuard(meta, now); if (g.tampered) return { ok: false, reason: 'tamper' };
  const day = dayIndex(g.now); if (L.lastDay === day) return { ok: false, reason: 'already' };
  L.streak = L.lastDay === day - 1 ? L.streak + 1 : 1; L.lastDay = day; L.total++;
  const r = loginReward(((L.streak - 1) % 28) + 1, L.total, lvl);
  for (const ms of LOGIN_MILESTONES) if (L.total >= ms.total && !L.claimedMilestones[ms.total]) { L.claimedMilestones[ms.total] = 1; r.kinds.push('milestone'); r.gold += ms.gold; r.items.push(...ms.items.map(x => ({ ...x }))); if (ms.title) r.titles.push(ms.title); }
  applyRewardMeta(meta, r); return { ok: true, reward: r, streak: L.streak, total: L.total };
}
/** grant the meta-side parts of a reward (currencies, titles). Gold/items are applied by the caller (they need the inventory). */
export function applyRewardMeta(meta, r) {
  ensureMeta(meta); if (r.arena) meta.wallet.arena = Math.min(999999, meta.wallet.arena + r.arena); if (r.hunter) meta.wallet.hunter = Math.min(999999, meta.wallet.hunter + r.hunter);
  for (const t of r.titles || []) meta.titles.owned[t] = 1;
}

/* ------------------------------------------------------------- arena tokens */
export function arenaTokens(mode, win, wave = 0, rounds = 1, lvl = 1) {
  const base = mode === 'survival' ? Math.max(0, wave - 1) * 2 : mode === 'tournament' ? 14 : mode === 'team' ? 9 : 6;
  return Math.max(1, Math.round((win || mode === 'survival' ? base : base * 0.25) * (1 + Math.min(lvl, 100) / 100)));
}

/* ------------------------------------------------------------- hunter rank + contracts */
export const RANKS = [['F', 0], ['E', 100], ['D', 300], ['C', 700], ['B', 1500], ['A', 3000], ['S', 6000], ['SS', 12000]].map(([id, xp]) => ({ id, xp }));
export function hunterRank(xp) { let i = 0; for (let k = 0; k < RANKS.length; k++) if (xp >= RANKS[k].xp) i = k; const nx = RANKS[i + 1]; return { idx: i, id: RANKS[i].id, next: nx ? nx.id : null, have: xp - RANKS[i].xp, need: nx ? nx.xp - RANKS[i].xp : 1 }; }
export const RESEARCH_AT = [5, 25, 75, 200, 500];
export function researchLevel(kills) { let l = 0; for (const t of RESEARCH_AT) if (kills >= t) l++; return l; }
/** level 1 stats · 2 drops · 3 resistances · 4 attack patterns · 5 mastery (+drop chance, +gold) */
export function researchBonus(l) { return { drop: l * 0.05, gold: l * 0.04 }; }
export function mapsOf(targetId, data) { const d = data || getGameData(); return (d.MAPS || []).filter(m => (m.monsters || []).includes(targetId) || m.boss === targetId); }
function pickMonsters(data, lvl, ranks, span = 8) { return (data.MONSTERS || []).filter(m => ranks.includes(m.rank) && Math.abs((m.lvl || 1) - lvl) <= span && mapsOf(m.id, data).length); }
/** deterministic daily contract board. kinds: hunt (normal/elite), rare (champion/miniboss), legend (boss, rank C+), gather. */
export function genContracts(seed, day, lvl, rankIdx, data, gtime = 0) {
  const d = data || getGameData(); const r = rng(hashStr('hc' + seed + ':' + day)); const out = [];
  const add = (kind, tgt, count, tierMul, type) => {
    const tl = tgt.lvl || lvl; const tier = RANKS[Math.min(RANKS.length - 1, Math.max(0, Math.floor(tl / 14)))].id;
    out.push({ id: `hc${day}_${out.length}`, kind, type, target: tgt.id, count, prog: 0, state: 'open', tier, lvl: tl, name: tgt.name, map: (mapsOf(tgt.id, d)[0] || {}).id || null,
      reward: { gold: Math.round(tl * 22 * tierMul * (1 + count * 0.05)), exp: Math.round(tl * 40 * tierMul), hunter: Math.round(2 * tierMul + count * 0.2), rankXp: Math.round(10 * tierMul + count) }, rivalAt: gtime + 600 + r.int(0, 900) + count * 40 });
  };
  const norm = pickMonsters(d, lvl, ['normal', 'elite']); const rare = pickMonsters(d, lvl, ['champion', 'miniboss'], 14); const bosses = (d.BOSSES || []).filter(b => b.lvl <= lvl + 14 && b.lvl >= lvl - 25 && mapsOf(b.id, d).length);
  if (norm.length) add('hunt', r.pick(norm), r.int(8, 20), 1, 'kill'); if (norm.length) add('hunt', r.pick(norm), r.int(10, 25), 1, 'kill');
  if (rare.length) add('rare', r.pick(rare), r.int(1, 3), 2.5, 'kill');
  if (bosses.length && rankIdx >= 3) add('legend', r.pick(bosses), 1, 6, 'boss');
  const mats = (d.ITEMS || []).filter(i => i.type === 'material' && !(i.tags || []).includes('sin-material') && Math.abs((i.lvl || 1) - lvl) <= 8 && !(i.tags || []).includes('boss-material'));
  if (mats.length) { const m = r.pick(mats); add('gather', { id: m.id, name: m.name, lvl: m.lvl }, r.int(6, 14), 0.8, 'collect'); out[out.length - 1].map = null; }
  return out;
}
export function refreshContracts(meta, seed, day, lvl, data, gtime = 0) {
  const H = ensureMeta(meta).hunt; if (H.day === day) return H.list;
  const keep = H.list.filter(c => c.state === 'accepted' || c.state === 'done'); H.day = day;
  H.list = keep.concat(genContracts(seed, day, lvl, hunterRank(H.rankXp).idx, data, gtime)); if (H.tracked && !H.list.some(c => c.id === H.tracked)) H.tracked = null; return H.list;
}
export function acceptContract(meta, id) { const c = ensureMeta(meta).hunt.list.find(x => x.id === id); if (!c || c.state !== 'open') return { ok: false, reason: c ? c.state : 'unknown' }; if (meta.hunt.list.filter(x => x.state === 'accepted').length >= 4) return { ok: false, reason: 'limit' }; c.state = 'accepted'; meta.hunt.tracked = id; return { ok: true }; }
export function abandonContract(meta, id) { const c = ensureMeta(meta).hunt.list.find(x => x.id === id); if (!c || c.state !== 'accepted') return false; c.state = 'open'; c.prog = 0; if (meta.hunt.tracked === id) meta.hunt.tracked = null; return true; }
/** advance accepted contracts; ev {type:'kill'|'boss'|'collect', target, count}. returns ids completed. */
export function contractEvent(meta, ev) {
  const done = []; for (const c of ensureMeta(meta).hunt.list) { if (c.state !== 'accepted' || c.type !== ev.type || c.target !== ev.target) continue; c.prog = Math.min(c.count, c.prog + (ev.count || 1)); if (c.prog >= c.count) { c.state = 'done'; done.push(c.id); } }
  return done;
}
/** rival hunters take open (unaccepted) contracts once game time passes rivalAt. */
export function tickRivals(meta, gtime, rivalName) { const H = ensureMeta(meta).hunt; const taken = []; for (const c of H.list) if (c.state === 'open' && gtime >= c.rivalAt) { c.state = 'taken'; c.rival = rivalName ? rivalName(c) : 'Rival'; taken.push(c.id); } return taken; }
export function claimContract(meta, id) {
  const H = ensureMeta(meta).hunt; const c = H.list.find(x => x.id === id); if (!c || c.state !== 'done') return { ok: false, reason: 'notdone' };
  const before = hunterRank(H.rankXp).idx; c.state = 'claimed'; H.rankXp += c.reward.rankXp; H.completed++; meta.wallet.hunter += c.reward.hunter; if (H.tracked === id) H.tracked = null;
  const after = hunterRank(H.rankXp).idx; if (after >= 3) meta.titles.owned['rank_C'] = 1; if (after >= 5) meta.titles.owned['rank_A'] = 1; if (after >= 7) meta.titles.owned['rank_SS'] = 1;
  H.list = H.list.filter(x => x.state !== 'claimed' || x.id === id); return { ok: true, reward: c.reward, rankUp: after > before ? RANKS[after].id : null, contract: c };
}

/* ------------------------------------------------------------- boss records, first kill, milestones, rare-drop protection */
export const BOSS_MILESTONES = [1, 5, 10, 25, 50, 100];
export const PROTECT_AFTER = 12;
export function uniqueIdsOf(bossId, data) { const d = data || getGameData(); return (d.ITEMS || []).filter(i => i.id.startsWith('uniq_' + bossId + '_')).map(i => i.id); }
/** record a boss kill. dur seconds (null if unknown). obtainedUnique: a unique dropped naturally this kill. */
export function recordBossKill(meta, bossId, o = {}) {
  const R = ensureMeta(meta).boss[bossId] = ensureMeta(meta).boss[bossId] || { kills: 0, best: null, first: null, dry: 0 };
  const first = R.kills === 0; R.kills++; if (first) R.first = o.at || 1; if (o.dur != null && (R.best == null || o.dur < R.best)) R.best = Math.round(o.dur * 10) / 10;
  if (o.obtainedUnique) R.dry = 0; else R.dry++;
  const protectedDrop = !o.obtainedUnique && R.dry >= PROTECT_AFTER; if (protectedDrop) R.dry = 0;
  const milestone = BOSS_MILESTONES.includes(R.kills) ? R.kills : null;
  const lvl = o.lvl || 1; const reward = { gold: 0, hunter: 0, arena: 0, items: [], uniqueGuaranteed: first || protectedDrop || (milestone && milestone >= 25), first, milestone, protectedDrop };
  if (first) { reward.gold += lvl * 300; reward.hunter += 8; reward.items.push({ id: 'misc_boss_token', qty: 2 }); }
  if (milestone && !first) { reward.gold += lvl * 100 * Math.min(10, milestone / 5); reward.hunter += Math.min(20, milestone / 2); reward.items.push({ id: milestone >= 25 ? 'misc_enh_stone_3' : 'misc_enh_stone_2', qty: 2 }); }
  if (R.kills === 10) meta.titles.owned['boss_10_' + bossId] = 1; if (R.kills === 1) meta.titles.owned['boss_1_' + bossId] = 1;
  meta.wallet.hunter += reward.hunter; meta.wallet.arena += reward.arena; return { ...reward, kills: R.kills, best: R.best, dry: R.dry };
}
export function bossRecord(meta, id) { return ensureMeta(meta).boss[id] || { kills: 0, best: null, first: null, dry: 0 }; }

/* ------------------------------------------------------------- target farming */
/** monsters whose drop table can yield itemId: [{id, name, lvl, chance, boss}] (explicit entries and tag entries). */
export function targetSources(itemId, data) {
  const d = data || getGameData(); const it = (d.ITEM_BY_ID || {})[itemId]; if (!it) return []; const out = [];
  for (const m of [...(d.MONSTERS || []), ...(d.BOSSES || [])]) {
    for (const dr of m.drops || []) {
      if (dr.id === itemId) { out.push({ id: m.id, name: m.name, lvl: m.lvl, chance: dr.chance || 0, boss: !!m.boss }); break; }
      if (dr.tag && (it.tags || []).includes(dr.tag) && !(it.tags || []).includes('unique') && Math.abs((it.lvl || 1) - (m.lvl || 1)) <= 14) { out.push({ id: m.id, name: m.name, lvl: m.lvl, chance: (dr.chance || 0) / 25, boss: !!m.boss, tag: true }); break; }
    }
  }
  return out;
}
export function setTarget(meta, itemId, data) { ensureMeta(meta); if (!itemId) { meta.target.id = null; return { ok: true }; } const src = targetSources(itemId, data); if (!src.length) return { ok: false, reason: 'nosource' }; meta.target.id = itemId; return { ok: true, sources: src.length }; }
/** extra drop chance for the targeted item when killing monster monId: +75% of its base chance plus 1% per unlucky kill (max +25%). null when not a source. */
export function targetChance(meta, monId, data) {
  ensureMeta(meta); const id = meta.target.id; if (!id) return null; const s = targetSources(id, data).find(x => x.id === monId); if (!s) return null;
  const tries = meta.target.tries[id] || 0; return { itemId: id, chance: Math.min(0.9, s.chance * 0.75 + Math.min(0.25, tries * 0.01)) };
}
export function targetTried(meta, ok) { const id = meta.target.id; if (!id) return; meta.target.tries[id] = ok ? 0 : (meta.target.tries[id] || 0) + 1; }

/* ------------------------------------------------------------- conditional + sin-material drops (extra layer on top of monster tables) */
export function sinOf(mon) { const id = String(mon.id || ''); for (const s of SINS) if (id.includes(s)) return s; return SINS[hashStr(id) % SINS.length]; }
export const sinTierFor = (lvl, boss) => Math.max(boss ? 2 : 1, Math.min(5, 1 + Math.floor((lvl || 1) / 20)));
export const COND_DROPS = [
  { cond: { rank: 'elite' }, id: 'misc_treasure_map_1', chance: 0.05 }, { cond: { rank: 'champion' }, id: 'misc_treasure_map_2', chance: 0.06 }, { cond: { rank: 'miniboss' }, id: 'misc_treasure_map_2', chance: 0.15 }, { cond: { boss: true }, id: 'misc_treasure_map_3', chance: 0.3 },
  { cond: { mutation: true }, id: 'misc_chaos_orb', chance: 0.04 }, { cond: { mutation: true }, id: 'misc_ancient_coin', chance: 0.1 },
  { cond: { event: 'blood-moon' }, id: 'misc_sin_shard', chance: 0.05 }, { cond: { event: 'treasure-rain' }, id: 'misc_coin_pouch_2', chance: 0.12 }, { cond: { event: 'monster-invasion', rank: ['elite', 'champion', 'miniboss'] }, id: 'misc_enh_stone_2', chance: 0.2 },
  { cond: { kind: 'dungeon', rank: ['elite', 'champion', 'miniboss'] }, sinMat: true, chance: 0.18 }, { cond: { kind: 'dungeon' }, sinMat: true, chance: 0.03 }, { cond: { boss: true }, sinMat: true, chance: 1, min: 2, max: 4 },
  { cond: { biome: 'swamp', rank: ['elite', 'champion'] }, id: 'misc_holy_water', chance: 0.08 }, { cond: { minLvl: 30, rank: 'champion' }, id: 'misc_lucky_clover', chance: 0.03 },
];
/** evaluate COND_DROPS for one kill. condOkFn(cond) decides each cond. returns [{id,qty}] */
export function condDrops(mon, rngFn, condOkFn, data, rows = COND_DROPS) {
  const out = []; for (const row of rows) {
    if (!condOkFn(row.cond)) continue; if (!rngFn.chance(Math.min(1, row.chance))) continue;
    const qty = row.min != null ? rngFn.int(row.min, row.max != null ? row.max : row.min) : 1;
    const id = row.sinMat ? `mat_sin_${sinOf(mon)}_${sinTierFor(mon.lvl, mon.boss)}` : row.id; if (data && data.ITEM_BY_ID && !data.ITEM_BY_ID[id]) continue; out.push({ id, qty });
  } return out;
}

/* ------------------------------------------------------------- treasure hunts */
export const TREASURE_TIERS = [null, { gold: 40, mats: 2, rar: 1 }, { gold: 90, mats: 4, rar: 2 }, { gold: 220, mats: 6, rar: 4 }];
/** site in tile coords inside the map, away from the border and the player; deterministic from seed. */
export function treasureSite(seed, mapW, mapH, from, minDist = 14) {
  const r = rng(hashStr('tr' + seed)); for (let i = 0; i < 30; i++) { const x = r.int(6, mapW - 7), y = r.int(6, mapH - 7); if (!from || Math.hypot(x - from.x, y - from.y) >= minDist) return { x, y }; }
  return { x: Math.max(6, Math.min(mapW - 7, mapW - Math.round(from ? from.x : 6))), y: Math.max(6, Math.min(mapH - 7, mapH - Math.round(from ? from.y : 6))) };
}
export function treasureLoot(seed, tier, lvl, data) {
  const d = data || getGameData(); const r = rng(hashStr('tl' + seed)); const T = TREASURE_TIERS[tier] || TREASURE_TIERS[1]; const items = [];
  const mats = (d.ITEMS || []).filter(i => i.type === 'material' && !(i.tags || []).includes('boss-material') && Math.abs((i.lvl || 1) - lvl) <= 10);
  for (let i = 0; i < T.mats && mats.length; i++) items.push({ id: r.pick(mats).id, qty: r.int(1, 3) });
  items.push({ id: ['misc_enh_stone_1', 'misc_enh_stone_2', 'misc_enh_stone_3'][tier - 1] || 'misc_enh_stone_1', qty: r.int(1, 2) });
  if (tier >= 2) items.push({ id: 'misc_repair_kit', qty: 1 });
  const eq = (d.ITEMS || []).filter(i => ['weapon', 'armor', 'helmet', 'gloves', 'boots', 'belt', 'ring', 'amulet'].includes(i.type) && !i.set && !(i.tags || []).includes('unique') && i.rarity <= 2 && Math.abs((i.lvl || 1) - lvl) <= 8);
  const equip = eq.length ? { id: r.pick(eq).id, rarity: T.rar } : null;
  return { gold: Math.round(lvl * T.gold * (0.8 + r() * 0.5)), items, equip };
}

/* ------------------------------------------------------------- quest pools: daily / weekly / repeatable / dynamic */
const L2 = (en, th) => ({ en, th });
export const DAILY_POOL = [
  { k: 'kill_any', type: 'kill', target: '*', n: [30, 60], en: 'Cull the Wilds', th: 'กวาดล้างป่าเถื่อน', d: ['Defeat {n} monsters anywhere.', 'สังหารมอนสเตอร์ {n} ตัวที่ไหนก็ได้'] },
  { k: 'kill_family', type: 'kill', fam: true, n: [15, 25], en: 'Pest Control: {f}', th: 'กำจัดศัตรูพืช: {f}', d: ['Defeat {n} {f} monsters.', 'สังหารมอนสเตอร์ตระกูล {f} {n} ตัว'] },
  { k: 'elite', type: 'elite_kill', target: '*', n: [3, 6], en: 'Elite Culling', th: 'ล่าตัวเก่ง', d: ['Defeat {n} elite or stronger monsters.', 'สังหารตัวเก่งขึ้นไป {n} ตัว'] },
  { k: 'collect', type: 'collect', target: '*', n: [20, 40], en: 'Scavenger', th: 'นักเก็บของ', d: ['Pick up {n} items.', 'เก็บไอเทม {n} ชิ้น'] },
  { k: 'craft', type: 'craft', target: '*', n: [2, 4], en: 'Busy Hands', th: 'มือไม่ว่าง', d: ['Craft {n} items.', 'สร้างไอเทม {n} ชิ้น'] },
  { k: 'enhance', type: 'enhance', target: '*', n: [2, 4], en: 'Anvil Practice', th: 'ฝึกตีบวก', d: ['Attempt {n} enhancements.', 'ตีบวก {n} ครั้ง'] },
  { k: 'dungeon', type: 'dungeon', target: '*', n: [1, 1], en: 'Into the Dark', th: 'สู่ความมืด', d: ['Enter a dungeon.', 'เข้าดันเจี้ยน 1 แห่ง'] },
  { k: 'explore', type: 'explore', target: '*', n: [3, 5], en: 'Wanderer', th: 'นักพเนจร', d: ['Travel to {n} maps.', 'เดินทางไป {n} แผนที่'] },
  { k: 'boss', type: 'boss', target: '*', n: [1, 1], en: 'Giant Slayer', th: 'ผู้ล้มยักษ์', d: ['Defeat any boss.', 'ล้มบอสตัวใดก็ได้'] },
  { k: 'food', type: 'use', target: '*', n: [3, 6], en: 'Well Fed', th: 'อิ่มท้อง', d: ['Use {n} consumables.', 'ใช้ไอเทมสิ้นเปลือง {n} ชิ้น'] },
  { k: 'treasure', type: 'treasure', target: '*', n: [1, 1], en: 'X Marks the Spot', th: 'จุดกากบาท', d: ['Dig up a treasure.', 'ขุดสมบัติ 1 ครั้ง'] },
  { k: 'arena', type: 'arena_win', target: '*', n: [1, 2], en: 'Arena Blood', th: 'เลือดสังเวียน', d: ['Win {n} arena match(es).', 'ชนะสังเวียน {n} นัด'] },
  { k: 'repair', type: 'repair', target: '*', n: [1, 3], en: 'Mend and Make Do', th: 'ซ่อมแล้วสู้ต่อ', d: ['Repair {n} piece(s) of gear.', 'ซ่อมอุปกรณ์ {n} ชิ้น'] },
  { k: 'contract', type: 'contract', target: '*', n: [1, 2], en: 'Guild Work', th: 'งานสมาคม', d: ['Complete {n} hunter contract(s).', 'ทำสัญญานักล่าสำเร็จ {n} ฉบับ'] },
];
export const WEEKLY_POOL = [
  { k: 'kill_any', type: 'kill', target: '*', n: [300, 500], en: 'Weekly Massacre', th: 'สังหารหมู่ประจำสัปดาห์', d: ['Defeat {n} monsters.', 'สังหารมอนสเตอร์ {n} ตัว'] },
  { k: 'kill_family', type: 'kill', fam: true, n: [100, 160], en: 'Exterminator: {f}', th: 'ผู้กำจัด: {f}', d: ['Defeat {n} {f} monsters.', 'สังหารตระกูล {f} {n} ตัว'] },
  { k: 'elite', type: 'elite_kill', target: '*', n: [30, 50], en: 'Elite Purge', th: 'กวาดล้างตัวเก่ง', d: ['Defeat {n} elite+ monsters.', 'สังหารตัวเก่งขึ้นไป {n} ตัว'] },
  { k: 'boss', type: 'boss', target: '*', n: [3, 6], en: 'Boss Rush', th: 'ล่าบอสรัว', d: ['Defeat {n} bosses.', 'ล้มบอส {n} ตัว'] },
  { k: 'dungeon', type: 'dungeon', target: '*', n: [5, 8], en: 'Delver', th: 'นักดำดิ่ง', d: ['Enter {n} dungeons.', 'เข้าดันเจี้ยน {n} ครั้ง'] },
  { k: 'craft', type: 'craft', target: '*', n: [15, 30], en: 'Master Artisan', th: 'ช่างฝีมือเยี่ยม', d: ['Craft {n} items.', 'สร้างไอเทม {n} ชิ้น'] },
  { k: 'enhance', type: 'enhance', target: '*', n: [12, 20], en: 'Forge Fever', th: 'ไข้เตาหลอม', d: ['Attempt {n} enhancements.', 'ตีบวก {n} ครั้ง'] },
  { k: 'arena', type: 'arena_win', target: '*', n: [6, 10], en: 'Champion of the Sands', th: 'แชมป์แห่งผืนทราย', d: ['Win {n} arena matches.', 'ชนะสังเวียน {n} นัด'] },
  { k: 'treasure', type: 'treasure', target: '*', n: [5, 8], en: 'Treasure Baron', th: 'เศรษฐีสมบัติ', d: ['Dig up {n} treasures.', 'ขุดสมบัติ {n} ครั้ง'] },
  { k: 'contract', type: 'contract', target: '*', n: [8, 12], en: 'Guild Veteran', th: 'ทหารผ่านศึกสมาคม', d: ['Complete {n} hunter contracts.', 'ทำสัญญานักล่า {n} ฉบับ'] },
  { k: 'collect', type: 'collect', target: '*', n: [250, 400], en: 'Hoarder', th: 'นักกักตุน', d: ['Pick up {n} items.', 'เก็บไอเทม {n} ชิ้น'] },
];
export const REPEATABLE_POOL = [
  { k: 'kill_any', type: 'kill', target: '*', n: [50, 50], en: 'Pest Control', th: 'กำจัดศัตรูพืช', d: ['Defeat 50 monsters. Can be repeated.', 'สังหาร 50 ตัว ทำซ้ำได้'] },
  { k: 'collect', type: 'collect', target: '*', n: [40, 40], en: 'Gather Run', th: 'ออกเก็บของ', d: ['Pick up 40 items. Can be repeated.', 'เก็บไอเทม 40 ชิ้น ทำซ้ำได้'] },
  { k: 'craft', type: 'craft', target: '*', n: [5, 5], en: 'Smith\'s Errand', th: 'งานช่างตี', d: ['Craft 5 items. Can be repeated.', 'สร้าง 5 ชิ้น ทำซ้ำได้'] },
  { k: 'elite', type: 'elite_kill', target: '*', n: [8, 8], en: 'Elite Bounty', th: 'ค่าหัวตัวเก่ง', d: ['Defeat 8 elite+ monsters. Can be repeated.', 'สังหารตัวเก่งขึ้นไป 8 ตัว ทำซ้ำได้'] },
  { k: 'arena', type: 'arena_win', target: '*', n: [2, 2], en: 'Arena Practice', th: 'ซ้อมสังเวียน', d: ['Win 2 arena matches. Can be repeated.', 'ชนะสังเวียน 2 นัด ทำซ้ำได้'] },
];
function mkQuest(id, cat, tpl, r, lvl, mult, data, repeat) {
  const fams = [...new Set((data.MONSTERS || []).filter(m => Math.abs((m.lvl || 1) - lvl) <= 12).map(m => m.family))]; const fam = tpl.fam ? (fams.length ? r.pick(fams) : 'slime') : null;
  const n = tpl.n[0] === tpl.n[1] ? tpl.n[0] : r.int(tpl.n[0], tpl.n[1]); const f = s => s.replace('{n}', n).replace(/\{f\}/g, fam || '');
  const w = Math.max(1, Math.min(n, 30)) / 10;
  return { id, category: cat, name: L2(f(tpl.en), f(tpl.th)), desc: L2(f(tpl.d[0]), f(tpl.d[1])), giver: 'quest_board', type: tpl.type, target: fam ? fam : tpl.target, count: n, reqLvl: 1, dynamic: true, repeat: repeat || undefined,
    reward: { exp: Math.round(lvl * 30 * mult * (1 + w * 0.3)), gold: Math.round(lvl * 12 * mult * (1 + w * 0.3)), hunter: Math.round(2 * mult), items: mult >= 3 ? [{ id: 'misc_enh_stone_2', qty: 2 }, { id: 'misc_repair_kit', qty: 1 }] : [{ id: 'pot_hp_2', qty: 3 }] } };
}
const eventMap = e => e.map || null;
/** rotate quest pools into QuestState `qs`. ctx {now, lvl, seed, data, events:[{type,map}], evName(type)->{en,th}}. returns {added, removed}. */
export function rotateQuests(qs, ctx) {
  const m = ensureMeta(qs.meta); const d = ctx.data || getGameData(); const day = dayIndex(ctx.now), wk = weekIndex(ctx.now); let added = 0, removed = 0;
  m.curDay = day; m.curWeek = wk; const lvl = Math.max(1, ctx.lvl || 1);
  const stale = (q, cat, key) => q.dynamic && q.category === cat && q.period !== key;
  const drop = pred => { for (const q of [...qs.dyn]) if (pred(q) && !(qs.done[q.id] && !qs.claimed[q.id])) { qs.removeDynamic(q.id); removed++; } };
  if (m.rot.day !== day) {
    drop(q => stale(q, 'daily', day)); const r = rng(hashStr('dq' + ctx.seed + ':' + day)); const picks = r.shuffle(DAILY_POOL.slice()).slice(0, 3);
    picks.forEach((t, i) => { const q = mkQuest(`dq${day}_${i}`, 'daily', t, r, lvl, 1 + i * 0.3, d); q.period = day; q.repeat = 'daily'; if (qs.addDynamic(q)) added++; });
    for (const q of qs.quests) if (q.repeat === 'daily' && !q.dynamic && qs.claimed[q.id] && (m.rep[q.id] == null || m.rep[q.id] !== day)) delete qs.claimed[q.id];
    m.rot.day = day;
  }
  if (m.rot.week !== wk) {
    drop(q => stale(q, 'weekly', wk)); const r = rng(hashStr('wq' + ctx.seed + ':' + wk)); const picks = r.shuffle(WEEKLY_POOL.slice()).slice(0, 3);
    picks.forEach((t, i) => { const q = mkQuest(`wq${wk}_${i}`, 'weekly', t, r, lvl, 5 + i, d); q.period = wk; q.repeat = 'weekly'; if (qs.addDynamic(q)) added++; });
    for (const q of qs.quests) if (q.repeat === 'weekly' && !q.dynamic && qs.claimed[q.id] && (m.rep[q.id] == null || m.rep[q.id] !== wk)) delete qs.claimed[q.id];
    m.rot.week = wk;
  }
  // repeatable pool: always available, re-offered after claim with diminishing rewards (resets to full each day)
  REPEATABLE_POOL.forEach((t, i) => { const id = 'rq_' + t.k; const q = qs.def(id); if (!q) { const r = rng(hashStr('rq' + id)); const nq = mkQuest(id, 'repeatable', t, r, lvl, 1.4, d, 'always'); nq.period = 0; if (qs.addDynamic(nq)) added++; } else if (qs.claimed[id]) { delete qs.claimed[id]; m.repCount[id] = (m.repCount[id] || 0) + 1; const nm = mkQuest(id, 'repeatable', t, rng(1), lvl, Math.max(0.5, 1.4 - 0.15 * Math.min(6, m.repCount[id])), d, 'always'); q.reward = nm.reward; } });
  if (m.repDay !== day) { m.repDay = day; m.repCount = {}; }
  // dynamic: one quest per active world event that is tied to a map
  const live = new Set(); for (const e of ctx.events || []) { const mp = eventMap(e); if (!mp) continue; const id = `dyn_${e.type}_${mp}`; live.add(id); if (!qs.def(id)) {
    const nm = ctx.evName ? ctx.evName(e.type) : L2(e.type, e.type); const mapName = (d.MAP_BY_ID && d.MAP_BY_ID[mp] && d.MAP_BY_ID[mp].name) || L2(mp, mp);
    const q = { id, category: 'dynamic', name: L2(`${nm.en}: ${mapName.en}`, `${nm.th}: ${mapName.th}`), desc: L2(`A world event is raging in ${mapName.en}. Defeat 20 monsters there.`, `เหตุการณ์โลกกำลังเกิดที่ ${mapName.th} สังหารมอนสเตอร์ที่นั่น 20 ตัว`), giver: 'quest_board', type: 'kill', target: '*', map: mp, count: 20, reqLvl: 1, dynamic: true, event: e.type, period: 'ev',
      reward: { exp: Math.round(lvl * 60), gold: Math.round(lvl * 30), hunter: 4, items: [{ id: 'misc_enh_stone_2', qty: 1 }] } }; if (qs.addDynamic(q)) added++; } }
  drop(q => q.category === 'dynamic' && !live.has(q.id) && !qs.active[q.id]); return { added, removed };
}
/** record the period a repeatable static quest was claimed in (called by QuestState.claim wrapper). */
export function noteClaim(qs, id) { const m = ensureMeta(qs.meta); const q = qs.def(id); if (!q || !q.repeat) return; m.rep[id] = q.repeat === 'weekly' ? m.curWeek : m.curDay; }

/* ------------------------------------------------------------- titles */
export const EXTRA_TITLES = [
  { id: 'login_30', name: L2('The Devoted', 'ผู้ศรัทธา'), tier: 2 }, { id: 'login_100', name: L2('Eternal Pilgrim', 'ผู้แสวงบุญนิรันดร์'), tier: 4 }, { id: 'login_month', name: L2('Month of Faith', 'หนึ่งเดือนแห่งศรัทธา'), tier: 2 },
  { id: 'rank_C', name: L2('Veteran Hunter', 'นักล่าผู้ช่ำชอง'), tier: 2 }, { id: 'rank_A', name: L2('Elite Hunter', 'นักล่าชั้นยอด'), tier: 4 }, { id: 'rank_SS', name: L2('Legendary Hunter', 'นักล่าในตำนาน'), tier: 6 },
  { id: 'craft_10', name: L2('Journeyman Crafter', 'ช่างฝีมือชำนาญ'), tier: 2 }, { id: 'craft_20', name: L2('Grandmaster Artisan', 'ปรมาจารย์ช่างฝีมือ'), tier: 5 },
];
export const TITLE_STATS = ['atk', 'def', 'hp', 'matk', 'mdef'];
/** all title definitions for data (achievement titles + extras + per-boss slayer titles). */
export function titleDefs(data) {
  const d = data || getGameData(); const out = [];
  for (const a of d.ACHIEVEMENTS || []) if (a.title) out.push({ id: 'ach:' + a.id, name: a.title, tier: a.tier || 1, ach: a.id });
  for (const t of EXTRA_TITLES) out.push({ ...t });
  for (const b of d.BOSSES || []) { out.push({ id: 'boss_1_' + b.id, name: L2(`Slayer of ${b.name.en}`, `ผู้สังหาร${b.name.th}`), tier: 3, boss: b.id }); out.push({ id: 'boss_10_' + b.id, name: L2(`Bane of ${b.name.en}`, `ภัยของ${b.name.th}`), tier: 5, boss: b.id }); }
  for (const t of out) { t.stat = TITLE_STATS[hashStr(t.id) % TITLE_STATS.length]; t.pct = Math.min(0.05, 0.005 * t.tier + 0.005); } return out;
}
export function syncTitles(meta, qs, data) {
  const m = ensureMeta(meta); for (const t of titleDefs(data)) if (t.ach && qs.achievements && qs.achievements[t.ach]) m.titles.owned[t.id] = 1;
  const lv = masteryLevel(m.craft.xp); if (lv >= 10) m.titles.owned.craft_10 = 1; if (lv >= 20) m.titles.owned.craft_20 = 1; return m.titles.owned;
}
export function equipTitle(meta, id) { const m = ensureMeta(meta); if (id && !m.titles.owned[id]) return false; m.titles.equipped = id || null; return true; }
export function titleBuff(meta, data) { const m = ensureMeta(meta); const id = m.titles.equipped; if (!id) return null; const t = titleDefs(data).find(x => x.id === id); return t ? { id: 'title', stat: t.stat, pct: t.pct, until: null, title: id } : null; }

/* ------------------------------------------------------------- world news board */
/** newest-first list [{t,icon,en,th}] from a WorldSim (chronicle, log, legends). Tolerant of missing fields. */
export function buildNews(sim, data, limit = 40, evName) {
  const d = data || getGameData(); const out = []; if (!sim) return out;
  const ad = id => (sim.adventurers || []).find(a => a.id === id); const nameOf = a => a ? (typeof a.name === 'string' ? a.name : (a.name && (a.name.en || '')) || a.id) : '???';
  const mapN = id => { const m = d.MAP_BY_ID && d.MAP_BY_ID[id]; return m ? m.name : L2(id || '?', id || '?'); };
  const bossN = id => { const b = (d.BOSSES || []).find(x => x.id === id); return b ? b.name : L2(id || '?', id || '?'); };
  for (const c of sim.chronicle || []) {
    const mp = mapN(c.map); const en = evName && evName(c.type) || { en: c.type, th: c.type };
    if (c.kind === 'event') out.push({ t: c.t, icon: '!', en: `World event "${en.en}" begins in ${mp.en}.`, th: `เหตุการณ์โลก "${en.th}" เริ่มที่ ${mp.th}` });
    else if (c.kind === 'event-end') out.push({ t: c.t, icon: '.', en: `The event "${en.en}" has ended in ${mp.en}.`, th: `เหตุการณ์ "${en.th}" สิ้นสุดที่ ${mp.th}` });
    else out.push({ t: c.t, icon: '*', en: `${c.kind}${c.map ? ' @ ' + mp.en : ''}`, th: `${c.kind}${c.map ? ' @ ' + mp.th : ''}` });
  }
  for (const l of sim.log || []) {
    const a = ad(l.a); const nm = nameOf(a);
    if (l.e === 'boss-defeated') { const b = bossN(l.boss); out.push({ t: l.t, icon: 'B', en: `${nm} defeated ${b.en} in ${mapN(l.map).en}.`, th: `${nm} ล้ม${b.th} ที่ ${mapN(l.map).th}` }); }
    else if (l.e === 'legend') out.push({ t: l.t, icon: 'L', en: `${nm} has become a legend of the realm.`, th: `${nm} กลายเป็นตำนานของแผ่นดิน` });
    else if (l.e === 'retired') out.push({ t: l.t, icon: 'R', en: `${nm} retired at level ${l.lvl}.`, th: `${nm} เกษียณที่เลเวล ${l.lvl}` });
    else if (l.e === 'party-formed') out.push({ t: l.t, icon: 'P', en: `${nm} formed a new party.`, th: `${nm} ตั้งปาร์ตี้ใหม่` });
  }
  out.sort((x, y) => y.t - x.t); return out.slice(0, limit);
}
