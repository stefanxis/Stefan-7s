/* systems/autoskill.js — pure "Auto Build" model: score skills, spend skill points, arrange the 10-slot hotbar and the Farm / Boss / PvP presets.
 * No DOM, no Math.random, JSON-safe, deterministic (same context -> same plan). The game glue (game/autofarm.js) applies a plan.
 *   roleOf(sk)                       mobility | single | aoe | ultimate | buff | shield | heal | summon | utility | passive
 *   scoreSkill(sk, lv, ctx)          comparable only inside one role (damage per time+mana, utility value, weapon / element / mastery fit)
 *   planBuild(ctx, opts)             -> { learn[], upgrade[], hotbar[10], presets{farming,boss,pvp}, reserve, cost, before/after ... }
 *   planDiff(plan)                   -> rows for the before/after preview
 *   skillSignature(learned)          cheap string to detect "new skills were learned" (keep-auto-arranged)
 * ctx: { cls, sin, lvl, skillPoints, gold, weaponType, weaponElement, skills[], sinSkills[], learned{}, sinLearned{}, hotbar[10], mastery{skill:{id:{xp}}, element:{}},
 *        startSkills[], unlocked(sk)->bool, upgradeCost(lv)->gold, maxMp, ranged(bool), respecCost? } */

export const FOCUSES = ['balanced', 'single', 'aoe', 'survival'];
export const PRESET_KINDS = ['farming', 'boss', 'pvp'];
export const MAX_SKILL_LV = 10;
/** hotbar slot roles per focus (slot 1 = mobility, slot 2 = right-mouse main attack, ... slot 10 = ultimate) */
export const TEMPLATES = {
  balanced: ['mobility', 'single', 'aoe', 'single', 'aoe', 'buff', 'shield', 'heal', 'summon', 'ultimate'],
  single: ['mobility', 'single', 'single', 'single', 'aoe', 'buff', 'buff', 'heal', 'shield', 'ultimate'],
  aoe: ['mobility', 'aoe', 'aoe', 'single', 'aoe', 'buff', 'shield', 'heal', 'summon', 'ultimate'],
  survival: ['mobility', 'single', 'heal', 'shield', 'aoe', 'buff', 'buff', 'single', 'aoe', 'ultimate'],
};
/** which focus each generated preset uses */
export const PRESET_FOCUS = { farming: 'aoe', boss: 'single', pvp: 'survival' };
const AOE_TARGETS = { balanced: 2.4, single: 1.4, aoe: 4, survival: 2 };
const RANGED_KINDS = new Set(['projectile', 'ground', 'beam']), MELEE_KINDS = new Set(['slash', 'thrust', 'nova']);
const MAGIC_CLASSES = new Set(['mage', 'necromancer']);
const BUFF_W = { atk: 1, matk: 1, aspd: 0.9, cspd: 0.9, crit: 0.8, critDmg: 0.7, cdr: 0.7, def: 0.55, mdef: 0.45, hp: 0.5, mp: 0.4, eva: 0.45, lifesteal: 0.6, mspd: 0.3, res: 0.4, block: 0.4, str: 0.8, dex: 0.8, int: 0.8, vit: 0.5 };

const num = (v, d = 0) => (typeof v === 'number' && isFinite(v) ? v : d);
const pOf = sk => sk.params || {};
export const isPassive = sk => sk.type === 'passive' || sk.kind === 'passive';
/** hotbar category of a skill */
export function roleOf(sk) {
  if (!sk) return 'utility';
  if (isPassive(sk)) return 'passive';
  const k = sk.kind, P = pOf(sk);
  if (k === 'dash' || (sk.type === 'movement' && k !== 'buff')) return 'mobility';
  if (k === 'heal') return 'heal';
  if (k === 'shield') return 'shield';
  if (k === 'buff') return sk.type === 'ultimate' ? 'ultimate' : 'buff';
  if (k === 'summon') return 'summon';
  if (k === 'taunt') return 'utility';
  if (sk.type === 'ultimate') return 'ultimate';
  if (k === 'nova' || k === 'ground' || (k === 'drain' && num(P.radius) >= 3) || (k === 'slash' && num(P.arc) >= 175)) return 'aoe';
  return 'single';
}
/** total damage multiplier of one cast (multi hit / projectile counts follow the engine rule n^0.65, mech add-ons count a bit) */
export function castDamage(sk, lv = 1) {
  const P = pOf(sk), M = sk.mech || {}; const n = Math.max(1, num(P.hits, 1), num(P.count, 1));
  let d = num(P.dmg) * Math.pow(n, 0.65) * (1 + 0.08 * Math.min(2, num(P.pierce)));
  if (M.n) d *= 1 + (M.n - 1) * num(M.mul, 0.5) * 0.9; else if (M.mul) d *= 1 + num(M.mul) * 0.5;
  if (P.status && P.status.chance) d *= 1 + 0.08 * P.status.chance;
  return d * (1 + (Math.max(1, lv) - 1) * 0.08);
}
const costTime = (sk, mpRegen = 7) => Math.max(0.6, num(sk.cd, 1)) + num(sk.mp) / mpRegen;
function masteryMul(sk, ctx) {
  const st = ctx.mastery?.skill?.[sk.id]; const xp = num(st?.xp);
  const rk = xp >= 800 ? 5 : xp >= 400 ? 4 : xp >= 180 ? 3 : xp >= 70 ? 2 : xp >= 20 ? 1 : 0; let m = 1 + 0.03 * rk;
  const el = pOf(sk).element; if (el && el !== 'physical') { const exp = num(ctx.mastery?.element?.[el]); m += exp >= 1000 ? 0.06 : exp >= 200 ? 0.03 : exp >= 60 ? 0.01 : 0; }
  return m;
}
const fitMul = (sk, ctx) => {
  let m = 1; const k = sk.kind, el = pOf(sk).element;
  if (ctx.ranged) { if (MELEE_KINDS.has(k) && k !== 'nova') m *= 0.8; if (RANGED_KINDS.has(k)) m *= 1.06; } else { if (RANGED_KINDS.has(k) && k !== 'ground') m *= 0.92; if (MELEE_KINDS.has(k)) m *= 1.04; }
  if (ctx.weaponElement && el === ctx.weaponElement) m *= 1.1;
  return m;
};
/** value of one skill inside its own role at skill level lv (higher = better) */
export function scoreSkill(sk, lv, ctx, focus = 'balanced') {
  const role = roleOf(sk), P = pOf(sk), ct = costTime(sk), main = MAGIC_CLASSES.has(ctx.cls) ? 'matk' : 'atk';
  let s = 0;
  switch (role) {
    case 'single': s = castDamage(sk, lv) / ct * (P.range && P.range > 6 ? 1.04 : 1); break;
    case 'aoe': { const rad = num(P.radius, num(P.range, 2.5)); s = castDamage(sk, lv) / ct * (1 + 0.55 * (AOE_TARGETS[focus] - 1)) * (0.85 + 0.06 * Math.min(6, rad)); break; }
    case 'ultimate': s = (castDamage(sk, lv) || 3) * (1 + 0.1 * Math.min(4, num(P.radius))) + num(sk.lvlReq) * 0.02; break;
    case 'buff': { const w = BUFF_W[P.stat] ?? 0.4, wm = (P.stat === main ? 1.25 : 1); s = w * wm * num(P.pct, 10) * Math.min(1, num(P.dur, 10) / Math.max(1, num(sk.cd, 10))) / (1 + num(sk.mp) / 80); break; }
    case 'heal': s = (num(P.amount) + num(P.pct) * 6) * (1 + (Math.max(1, lv) - 1) * 0.08) / ct; break;
    case 'shield': s = num(P.amount) * (1 + (Math.max(1, lv) - 1) * 0.08) * Math.min(1, num(P.dur, 8) / Math.max(1, num(sk.cd, 8))) / ct; break;
    case 'mobility': s = (num(P.dist, 5) * (1 + num(P.iframes)) + num(P.dmg) * 6) / (Math.max(1, num(sk.cd, 5)) + 2) + (sk.type === 'movement' ? 1 : 0); break;
    case 'summon': s = num(P.count, 1) * num(P.dur, 20) / Math.max(1, num(sk.cd, 20)) / (1 + num(sk.mp) / 60); break;
    case 'passive': { const b = P.bonus || {}; s = Object.keys(b).reduce((a, k) => a + num(b[k]) * (BUFF_W[k] ?? 0.4), 0); break; }
    default: s = 0.1;
  }
  return s * masteryMul(sk, ctx) * fitMul(sk, ctx);
}
export const skillSignature = (learned = {}, sinLearned = {}) => Object.keys({ ...learned, ...sinLearned }).filter(k => (learned[k] || sinLearned[k]) > 0).sort().map(k => k + ':' + (learned[k] || sinLearned[k])).join('|');
/** key that changes only when the SET of learned skills changes (not their levels) */
export const skillSetKey = (learned = {}, sinLearned = {}) => Object.keys({ ...learned, ...sinLearned }).filter(k => (learned[k] || sinLearned[k]) > 0).sort().join('|');

const byId = list => { const m = {}; for (const s of list) m[s.id] = s; return m; };
/** skills the character can learn right now (level, status, boss-unlock); prerequisites are resolved by the plan */
function learnable(sk, ctx) { return sk.status !== 'planned' && num(sk.lvlReq, 1) <= ctx.lvl && (ctx.unlocked ? ctx.unlocked(sk) : !sk.unlock); }
/** fill the 10 slots from `pool` (array of {sk, lv}) following the focus template; returns skill ids (null = empty) */
export function arrangeSlots(pool, ctx, focus) {
  const tpl = TEMPLATES[focus] || TEMPLATES.balanced, used = new Set(), out = new Array(10).fill(null);
  const ranked = {}; for (const e of pool) { const r = roleOf(e.sk); if (r === 'passive') continue; (ranked[r] || (ranked[r] = [])).push({ ...e, score: scoreSkill(e.sk, e.lv, ctx, focus) }); }
  for (const r in ranked) ranked[r].sort((a, b) => b.score - a.score || (a.sk.id < b.sk.id ? -1 : 1));
  const take = role => { const l = ranked[role]; if (!l) return null; const e = l.find(x => !used.has(x.sk.id)); if (!e) return null; used.add(e.sk.id); return e.sk.id; };
  // pass 1: strict roles (utility slots 'summon' fall back to taunt/utility)
  const FALL = { summon: ['summon', 'utility'], shield: ['shield', 'heal'], heal: ['heal', 'shield'], buff: ['buff'], mobility: ['mobility'], ultimate: ['ultimate'], single: ['single'], aoe: ['aoe'] };
  tpl.forEach((role, i) => { for (const r of FALL[role] || [role]) { const id = take(r); if (id) { out[i] = id; break; } } });
  // pass 2: empty slots get the best unused damage skill, then anything unused (best score first)
  const rest = [].concat(...['single', 'aoe', 'buff', 'mobility', 'utility', 'shield', 'heal', 'summon', 'ultimate'].map(r => ranked[r] || [])).filter(e => !used.has(e.sk.id));
  rest.sort((a, b) => (roleRank(a.sk) - roleRank(b.sk)) || b.score - a.score || (a.sk.id < b.sk.id ? -1 : 1));
  for (let i = 0; i < 10 && rest.length; i++) if (!out[i]) { const e = rest.shift(); used.add(e.sk.id); out[i] = e.sk.id; }
  return out;
}
const roleRank = sk => ({ single: 0, aoe: 1, mobility: 2, buff: 3, heal: 4, shield: 5, summon: 6, ultimate: 7, utility: 8 }[roleOf(sk)] ?? 9);

/** merge skill ids into a hotbar: skills in template order; existing item entries (potions...) stay on free slots */
export function composeHotbar(ids, oldHotbar = []) {
  const out = ids.map(id => id ? { t: 'skill', id } : null); while (out.length < 10) out.push(null);
  const items = oldHotbar.map((e, i) => (e && e.t === 'item' ? { e, i } : null)).filter(Boolean), taken = new Set(), LOW = [8, 7, 6, 5, 4, 3, 2];
  for (const { e, i } of items) { let j = i < 10 && ![0, 1, 9].includes(i) && !taken.has(i) ? i : LOW.find(k => !taken.has(k)); if (j == null) continue; taken.add(j); out[j] = { ...e }; }
  return out.slice(0, 10);
}

/** the skills whose first learn would put them into the hotbar once the level rises by `ahead` levels (used to reserve SP) */
function upcoming(ctx, focus, ahead = 4) {
  const now = new Set(), c2 = { ...ctx, lvl: ctx.lvl + ahead };
  const all = ctx.skills.filter(sk => !isPassive(sk) && (ctx.learned[sk.id] > 0 || learnable(sk, ctx))).map(sk => ({ sk, lv: Math.max(1, ctx.learned[sk.id] || 1) }));
  const fut = ctx.skills.filter(sk => !isPassive(sk) && (ctx.learned[sk.id] > 0 || learnable(sk, c2))).map(sk => ({ sk, lv: Math.max(1, ctx.learned[sk.id] || 1) }));
  for (const id of arrangeSlots(all, ctx, focus)) if (id) now.add(id);
  return arrangeSlots(fut, c2, focus).filter(id => id && !now.has(id) && !(ctx.learned[id] > 0));
}

/**
 * Build the complete plan. opts: { focus, respec (bool), keepReserve (bool, default true) }.
 * Never resets anything unless opts.respec; learning costs 1 SP, upgrades 1 SP + gold (ctx.upgradeCost).
 */
export function planBuild(ctx, opts = {}) {
  const focus = FOCUSES.includes(opts.focus) ? opts.focus : 'balanced';
  const start = new Set(ctx.startSkills || []); const all = byId(ctx.skills);
  let learned = { ...ctx.learned }, sp = num(ctx.skillPoints), gold = num(ctx.gold), respecCost = 0, refunded = 0;
  if (opts.respec) {
    respecCost = num(ctx.respecCost, 50 * ctx.lvl); const base = {}; for (const id of Object.keys(learned)) { const lv = learned[id]; if (!all[id]) { base[id] = lv; continue; } if (start.has(id)) { refunded += Math.max(0, lv - 1); base[id] = 1; } else refunded += lv; }
    if (gold >= respecCost) { learned = base; sp += refunded; gold -= respecCost; } else { respecCost = 0; refunded = 0; opts = { ...opts, respec: false }; }
  }
  const sinL = { ...ctx.sinLearned }; const before = (ctx.hotbar || []).map(e => (e && e.t === 'skill' ? e.id : e ? 'item:' + e.id : null));
  const c = { ...ctx, learned };
  const cand = ctx.skills.filter(sk => !isPassive(sk) && (learned[sk.id] > 0 || learnable(sk, c))).map(sk => ({ sk, lv: Math.max(1, learned[sk.id] || 1) }));
  for (const sk of ctx.sinSkills || []) if (sinL[sk.id] > 0 && !isPassive(sk)) cand.push({ sk, lv: sinL[sk.id] });
  const wanted = arrangeSlots(cand, c, focus);                       // what the ideal hotbar looks like
  // ----- learn order: slot priority (main attack first, then mobility, AoE, heal, buffs, ultimate), prerequisites before the skill
  const PRIO = [1, 0, 2, 7, 3, 4, 5, 6, 9, 8]; const order = PRIO.map(i => wanted[i]).filter(Boolean).concat(wanted.filter((id, i) => id && !PRIO.includes(i)));
  const learn = [], plannedSet = new Set(Object.keys(learned).filter(id => learned[id] > 0)); let spLeft = sp;
  const chain = (id, seen, depth = 0) => { // ordered ids that must be learned (prerequisites first), or null when impossible
    if (plannedSet.has(id) || seen.includes(id)) return []; const sk = all[id]; if (!sk || depth > 12 || !learnable(sk, c)) return null; let out = [];
    for (const r of sk.tree?.requires || []) { const part = chain(r, seen.concat(out), depth + 1); if (!part) return null; out = out.concat(part.filter(x => !out.includes(x))); }
    return out.concat(id);
  };
  const addLearn = (id, why) => { const ch = chain(id, []); if (!ch || ch.length > spLeft) return false; for (const x of ch) { spLeft--; plannedSet.add(x); learn.push({ id: x, why: x === id ? why : 'prerequisite' }); } return true; };
  for (const id of order) if (!plannedSet.has(id) && all[id]) addLearn(id, 'plan');
  // ----- keep SP for skills that become hotbar-worthy within the next few levels (never waste points irreversibly)
  const soon = opts.keepReserve === false ? [] : upcoming({ ...c, learned: Object.fromEntries([...plannedSet].map(id => [id, learned[id] || 1])) }, focus);
  const reserve = Math.min(soon.length, 2, spLeft);
  // ----- passives, then upgrades (core skills first, level cap grows with character level)
  const lvAt = {}; for (const id of plannedSet) lvAt[id] = learned[id] || 1;
  const upgrade = []; let spend = spLeft - reserve, goldLeft = gold - Math.round(gold * 0.2), goldUsed = 0;
  const passives = ctx.skills.filter(s => isPassive(s) && (lvAt[s.id] > 0 || learnable(s, c))).map(s => ({ s, v: scoreSkill(s, lvAt[s.id] || 1, c, focus) })).sort((a, b) => b.v - a.v || (a.s.id < b.s.id ? -1 : 1));
  const cap = Math.min(MAX_SKILL_LV, 2 + Math.floor(ctx.lvl / 7));
  const core = wanted.filter(Boolean).filter(id => all[id]); const coreOrder = [wanted[1], wanted[2], wanted[9], wanted[0], ...core].filter((id, i, a) => id && all[id] && a.indexOf(id) === i);
  for (const p of passives.slice(0, 2)) { if (spend < 1) break; if (!(lvAt[p.s.id] > 0) && p.v > 0 && (p.s.tree?.requires || []).every(r => plannedSet.has(r))) { learn.push({ id: p.s.id, why: 'passive' }); lvAt[p.s.id] = 1; spend--; spLeft--; plannedSet.add(p.s.id); } }
  const upOrder = coreOrder.concat(passives.slice(0, 2).map(p => p.s.id).filter(id => lvAt[id] > 0));
  let progress = true;
  while (spend > 0 && progress) { progress = false; for (const id of upOrder) { if (spend < 1) break; const lv = lvAt[id] || 0; if (!lv || lv >= cap) continue; const cost = num(ctx.upgradeCost ? ctx.upgradeCost(lv) : 25 * Math.pow(lv, 1.8)); if (cost > goldLeft) continue; goldLeft -= cost; goldUsed += cost; spend--; lvAt[id] = lv + 1; upgrade.push({ id, to: lv + 1, cost }); progress = true; } }
  const spent = sp - (spend + reserve) - 0; const spLeftFinal = spend + reserve;
  // ----- final arrangement from what is really learned after the plan
  const known = ctx.skills.filter(sk => !isPassive(sk) && lvAt[sk.id] > 0).map(sk => ({ sk, lv: lvAt[sk.id] }));
  for (const sk of ctx.sinSkills || []) if (sinL[sk.id] > 0 && !isPassive(sk)) known.push({ sk, lv: sinL[sk.id] });
  const kc = { ...c, learned: lvAt };
  const hotbar = composeHotbar(arrangeSlots(known, kc, focus), ctx.hotbar);
  const presets = {}; for (const k of PRESET_KINDS) presets[k] = composeHotbar(arrangeSlots(known, kc, PRESET_FOCUS[k]), ctx.hotbar);
  const after = hotbar.map(e => (e && e.t === 'skill' ? e.id : e ? 'item:' + e.id : null));
  return { focus, respec: !!opts.respec, respecCost, refunded, learn, upgrade, hotbar, presets, before, after, reserve, reserveFor: soon.slice(0, 2), spBefore: sp, spAfter: spLeftFinal, spSpent: Math.max(0, sp - spLeftFinal), goldCost: respecCost + goldUsed, upgradeGold: goldUsed, levels: lvAt };
}
/** rows for a before/after table: [{slot, before, after, changed}] */
export function planDiff(plan) { const rows = []; for (let i = 0; i < 10; i++) rows.push({ slot: i, before: plan.before[i] || null, after: plan.after[i] || null, changed: (plan.before[i] || null) !== (plan.after[i] || null) }); return rows; }
export const planIsNoop = plan => !plan.learn.length && !plan.upgrade.length && !plan.respec && planDiff(plan).every(r => !r.changed) && PRESET_KINDS.every(k => !plan.presets[k] || true);
/** is the character's current hotbar still the plan's arrangement (used by 'keep auto-arranged') */
export const hotbarIds = hb => (hb || []).map(e => (e && e.t === 'skill' ? e.id : e ? 'item:' + e.id : null));
