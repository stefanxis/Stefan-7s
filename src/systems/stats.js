/* systems/stats.js — character stats & damage.
 * API:
 *   LEVEL_CAP=100, expToLevel(lvl), paragonExpToLevel(p), paragonBonus(points), addExp(char, amount)->{levelsGained}
 *   enhMultiplier(enh)                      stat multiplier of an enhanced item
 *   computeStats(char, data?) -> {atk,matk,def,mdef,hp,mp,crit,critDmg,aspd,cspd,eva,block,res,cdr,mspd,lifesteal,str,dex,int,vit, _sources}
 *     char = {cls,lvl,sin?,alloc:{str,dex,int,vit},points?,equipment:{slot:inst},buffs:[{stat,pct?,flat?,until?}],paragon:{lvl,alloc:{stat:n}}, now?}
 *   defenseReduction(def, lvl)  def/(def+K*lvl) capped
 *   damage(attacker, defender, skill, ctx) -> {amount,crit,element,breakdown}
 *     attacker/defender = {lvl, stats:{...}, resist?:{element:frac}, element?}; skill={kind,params:{dmg,element,magic?},magic?}
 *     ctx={rng (fn), mode:'pve'|'pvp', forceCrit?, noVariance?}
 *   DAMAGE_K, PVP_MODIFIER, PVE_MODIFIER, RESIST_CAP
 */
import { getGameData, itemBase, clamp } from './data.js';

export const LEVEL_CAP = 100;
export const STAT_KEYS = ['atk','matk','def','mdef','hp','mp','crit','critDmg','aspd','cspd','eva','block','res','cdr','mspd','lifesteal','mleech','str','dex','int','vit'];
export const DAMAGE_K = 12;        // defense curve constant: red = def/(def+K*lvl)
export const DEF_REDUCTION_CAP = 0.85;
export const RESIST_CAP = 0.75;    // max resist
export const RESIST_FLOOR = -1.0;  // max weakness (+100% damage)
export const PVE_MODIFIER = { dmgOut: 1.0, dmgIn: 1.0 };
export const PVP_MODIFIER = { dmgOut: 0.7, dmgIn: 1.0, critCap: 0.5 }; // PvP: lower output, crit chance capped
export const POINTS_PER_LEVEL = 5;

// percent-point units like data/skills.js (crit 5 = 5%, critDmg 50 = +50%, aspd/cspd/mspd 100 = 1.0x)
const DEFAULT_CLASS = { baseStats: { hp: 100, mp: 50, atk: 10, matk: 10, def: 5, mdef: 5, crit: 5, critDmg: 50, aspd: 100, cspd: 100, eva: 3, block: 0, res: 0, cdr: 0, mspd: 100, lifesteal: 0, mleech: 0, str: 5, dex: 5, int: 5, vit: 5 },
  growth: { hp: 12, mp: 4, atk: 1.2, matk: 1.2, def: 0.8, mdef: 0.7 } };

/** early-game pace: levels 1-19 need EARLY_EXP_FLOOR..1.0 of the base curve (smoothstep blend, exactly 1.0 from Lv19 on, so Lv20+ is unchanged) */
export const EARLY_EXP_FLOOR = 0.42, EARLY_EXP_END = 19;
export function earlyExpFactor(lvl) { if (lvl >= EARLY_EXP_END) return 1; const t = Math.max(0, (lvl - 1) / (EARLY_EXP_END - 1)); return EARLY_EXP_FLOOR + (1 - EARLY_EXP_FLOOR) * t * t * (3 - 2 * t); }
/** extra exp per kill while levelling through Lv1-14 (x1.9 at Lv1, linear to x1.0 at Lv15; nothing from Lv15 on) */
export function earlyKillExpMul(lvl) { return 1 + 0.9 * Math.max(0, Math.min(1, (15 - lvl) / 14)); }
export function expToLevel(lvl) { lvl = Math.max(1, Math.floor(lvl)); return Math.round((80 * Math.pow(lvl, 2.15) + 40 * lvl) * earlyExpFactor(lvl)); }
export function paragonExpToLevel(p) { p = Math.max(1, Math.floor(p)); return Math.round(expToLevel(LEVEL_CAP) * 0.15 * (1 + 0.05 * p)); }
export const PARAGON_CAP = 500;
/** paragon allocated points -> flat bonuses (diminishing on %-stats). */
export function paragonBonus(alloc = {}) {
  const out = {};
  for (const [k, n] of Object.entries(alloc)) {
    const v = Math.max(0, n | 0);
    const soft = (cap, k) => cap * (1 - Math.exp(-Math.min(v, 400) / k)); // diminishing returns, asymptote = cap
    if (k === 'crit') out.crit = soft(0.4, 55);
    else if (k === 'critDmg') out.critDmg = soft(1.0, 55);
    else if (k === 'cdr') out.cdr = soft(0.15, 45);
    else if (k === 'hp') out.hp = 15 * v; else if (k === 'atk' || k === 'matk') out[k] = 1.5 * v;
    else if (k === 'def' || k === 'mdef') out[k] = 1 * v; else out[k] = 0.5 * v;
  }
  return out;
}
/** Add exp; handles level-ups up to cap then paragon. Mutates char. */
export function addExp(char, amount) {
  amount = Math.max(0, Math.floor(amount)); let gained = 0, pgained = 0;
  char.exp = (char.exp || 0) + amount;
  char.lvl = char.lvl || 1;
  while (char.lvl < LEVEL_CAP && char.exp >= expToLevel(char.lvl)) { char.exp -= expToLevel(char.lvl); char.lvl++; gained++; char.points = (char.points || 0) + POINTS_PER_LEVEL; }
  if (char.lvl >= LEVEL_CAP) {
    char.paragon = char.paragon || { lvl: 0, points: 0, alloc: {} };
    while (char.paragon.lvl < PARAGON_CAP && char.exp >= paragonExpToLevel(char.paragon.lvl + 1)) { char.exp -= paragonExpToLevel(char.paragon.lvl + 1); char.paragon.lvl++; char.paragon.points = (char.paragon.points || 0) + 1; pgained++; }
    if (char.paragon.lvl >= PARAGON_CAP) char.exp = 0;
  }
  return { levelsGained: gained, paragonGained: pgained };
}
export function enhMultiplier(enh = 0) { return 1 + 0.08 * enh + (enh > 10 ? 0.04 * (enh - 10) : 0); }

export const PCT_STATS = new Set(['crit','critDmg','aspd','cspd','eva','block','res','cdr','mspd','lifesteal','mleech']);
/** DATA files express PCT_STATS in percent points (crit 3.8 = +3.8%). Engine uses fractions. */
export const dataStat = (k, v) => (PCT_STATS.has(k) ? v / 100 : v);
function add(t, k, v, src, label) { if (!v || !(k in t)) return; t[k] += v; if (src) (src[label] = src[label] || {})[k] = ((src[label][k]) || 0) + v; }

export function computeStats(char, data) {
  const d = data || getGameData();
  const cdef = (d.CLASS_DEFS && d.CLASS_DEFS[char.cls]) || DEFAULT_CLASS;
  const lvl = Math.max(1, Math.min(LEVEL_CAP, char.lvl || 1));
  const t = {}; for (const k of STAT_KEYS) t[k] = 0;
  const src = {};
  const base = { ...DEFAULT_CLASS.baseStats, ...(cdef.baseStats || {}) };
  for (const k of STAT_KEYS) add(t, k, dataStat(k, base[k] || 0), src, 'base');
  const g = cdef.growth || DEFAULT_CLASS.growth;
  for (const k of Object.keys(g)) add(t, k, g[k] * (lvl - 1), src, 'growth');
  // allocated attributes
  const a = char.alloc || {};
  for (const k of ['str', 'dex', 'int', 'vit']) add(t, k, a[k] | 0, src, 'alloc');
  // paragon
  if (char.paragon && char.paragon.alloc) { const pb = paragonBonus(char.paragon.alloc); for (const k in pb) add(t, k, pb[k], src, 'paragon'); }
  // learned passive skills: [{bonus:{stat:dataValue}, mul}]
  for (const ps of char.passives || []) for (const k in ps.bonus || {}) add(t, k, dataStat(k, ps.bonus[k]) * (ps.mul || 1), src, 'passive');
  // equipment
  const setCount = {};
  const eq = char.equipment || {};
  for (const slot of Object.keys(eq)) {
    const inst = eq[slot]; if (!inst) continue;
    const b = itemBase(inst.id, d);
    const m = enhMultiplier(inst.enh || 0);
    if (b && b.base) for (const k in b.base) add(t, k, PCT_STATS.has(k) ? dataStat(k, b.base[k]) : b.base[k] * m, src, 'equip');
    for (const af of inst.affixes || []) add(t, af.stat, dataStat(af.stat, af.value), src, 'affix');
    for (const s of inst.sockets || []) if (s && s.stat) add(t, s.stat, dataStat(s.stat, s.value), src, 'socket');
    if (b && b.set) setCount[b.set] = (setCount[b.set] || 0) + 1;
  }
  // set bonuses
  const sets = d.ITEM_SETS || [];
  for (const sid in setCount) {
    const set = Array.isArray(sets) ? sets.find(s => s.id === sid) : sets[sid];
    if (!set || !set.bonus) continue;
    for (const th of Object.keys(set.bonus)) if (setCount[sid] >= +th) for (const k in set.bonus[th]) add(t, k, dataStat(k, set.bonus[th][k]), src, 'set:' + sid);
  }
  // sin blessing
  if (char.sin && d.SIN_DEFS && d.SIN_DEFS[char.sin] && d.SIN_DEFS[char.sin].blessing) {
    const bl = d.SIN_DEFS[char.sin].blessing; for (const k in bl) if (typeof bl[k] === 'number') add(t, k, dataStat(k, bl[k]), src, 'sin');
  }
  // attribute derivation (after all additive attributes known)
  const A = { str: t.str, dex: t.dex, int: t.int, vit: t.vit };
  add(t, 'atk', A.str * 1.5 + A.dex * 0.8, src, 'attr'); add(t, 'matk', A.int * 1.5, src, 'attr');
  add(t, 'hp', A.vit * 8, src, 'attr'); add(t, 'mp', A.int * 1.2, src, 'attr');
  add(t, 'def', A.vit * 0.5 + A.str * 0.2, src, 'attr'); add(t, 'mdef', A.int * 0.3 + A.vit * 0.2, src, 'attr');
  add(t, 'crit', Math.min(0.2, A.dex * 0.0005), src, 'attr'); add(t, 'eva', Math.min(0.2, A.dex * 0.0004), src, 'attr');
  // class power tuning (data/skills.js CLASS_DEFS.powerMul): multiplies the derived atk/matk, fading in over Lv1-30 so the early game is untouched
  const pm = cdef.powerMul, ramp = Math.min(1, (lvl - 1) / 29);
  if (pm) for (const k of ['atk', 'matk']) if (pm[k] != null && pm[k] !== 1) { const dv = t[k] * (pm[k] - 1) * ramp; t[k] += dv; (src.class = src.class || {})[k] = dv; }
  // buffs
  const now = char.now || 0;
  const flats = {}, pcts = {};
  for (const b of char.buffs || []) {
    if (b.until != null && b.until < now) continue;
    if (b.pct) pcts[b.stat] = (pcts[b.stat] || 0) + (Math.abs(b.pct) > 1 ? b.pct / 100 : b.pct); // data buffs are whole percents (20 = +20%); fractions (0.2) also accepted
    if (b.flat) flats[b.stat] = (flats[b.stat] || 0) + b.flat;
  }
  for (const k in flats) add(t, k, flats[k], src, 'buff');
  for (const k in pcts) { if (k in t) { const dv = PCT_STATS.has(k) ? pcts[k] : t[k] * pcts[k]; t[k] += dv; (src.buff = src.buff || {})[k] = (src.buff[k] || 0) + dv; } }
  t.critDmg = 1 + t.critDmg; // accumulated as bonus fraction; final value is a multiplier
  // clamps
  t.crit = clamp(t.crit, 0, 0.8); t.critDmg = clamp(t.critDmg, 1.2, 5); t.aspd = clamp(t.aspd, 0.3, 3); t.cspd = clamp(t.cspd, 0.3, 3);
  t.eva = clamp(t.eva, 0, 0.6); t.block = clamp(t.block, 0, 0.6); t.res = clamp(t.res, 0, RESIST_CAP); t.cdr = clamp(t.cdr, 0, 0.5);
  t.mspd = clamp(t.mspd, 0.5, 2); t.lifesteal = clamp(t.lifesteal, 0, 0.3); t.mleech = clamp(t.mleech, 0, 0.25);
  for (const k of ['atk','matk','def','mdef','hp','mp']) t[k] = Math.max(k === 'hp' ? 1 : 0, Math.round(t[k] * 100) / 100);
  Object.defineProperty(t, '_sources', { value: src, enumerable: false });
  return t;
}

export function defenseReduction(def, lvl) { def = Math.max(0, def || 0); return Math.min(DEF_REDUCTION_CAP, def / (def + DAMAGE_K * Math.max(1, lvl || 1))); }

/** Pure damage calc. Randomness only via ctx.rng (fn() in [0,1)); without rng it is deterministic (no crit unless forceCrit, no variance). */
export function damage(attacker, defender, skill = {}, ctx = {}) {
  const A = attacker.stats || attacker, D = defender.stats || defender;
  const p = skill.params || {};
  const element = p.element || skill.element || attacker.element || 'physical';
  const magic = skill.magic != null ? skill.magic : (p.magic != null ? p.magic : element !== 'physical');
  const mult = p.dmg != null ? p.dmg : (skill.dmg != null ? skill.dmg : 1);
  const hits = p.hits || 1;
  const mode = ctx.mode === 'pvp' ? 'pvp' : 'pve';
  const rngFn = ctx.rng;
  const bd = { mode, magic, mult, hits };
  const rawBase = (magic ? A.matk : A.atk) || 0;
  bd.base = rawBase;
  let v = rawBase * mult;
  bd.skillScaled = v;
  // defense
  const dlvl = defender.lvl || 1;
  const pen = ctx.defPen || 0; // fraction ignored
  const defV = (magic ? D.mdef : D.def) * (1 - clamp(pen, 0, 0.8));
  const red = defenseReduction(defV, dlvl);
  bd.defense = defV; bd.defReduction = red; v *= (1 - red);
  // element
  const res = clamp(((defender.resist && defender.resist[element]) || 0) + (element !== 'physical' ? (D.res || 0) * 0.5 : 0), RESIST_FLOOR, RESIST_CAP);
  bd.elementResist = res; v *= (1 - res);
  // elemental penetration
  if (ctx.elemPen) { v *= 1 + ctx.elemPen; bd.elemPen = ctx.elemPen; }
  // crit
  let critChance = A.crit || 0; if (mode === 'pvp') critChance = Math.min(critChance, PVP_MODIFIER.critCap);
  let crit = false;
  if (ctx.forceCrit) crit = true; else if (rngFn && critChance > 0) crit = rngFn() < critChance;
  bd.critChance = critChance;
  if (crit) { v *= (A.critDmg || 1.5); bd.critMult = A.critDmg || 1.5; }
  // variance
  if (rngFn && !ctx.noVariance) { const f = 0.95 + rngFn() * 0.1; bd.variance = f; v *= f; }
  // mode modifiers (separate PvE / PvP)
  const mod = mode === 'pvp' ? PVP_MODIFIER : PVE_MODIFIER;
  const modOut = mod.dmgOut * (ctx.modOut != null ? ctx.modOut : 1) * mod.dmgIn;
  bd.modeMod = modOut; v *= modOut;
  if (ctx.extraMult) { bd.extraMult = ctx.extraMult; v *= ctx.extraMult; }
  const amount = Math.max(1, Math.round(v * hits));
  bd.final = amount;
  return { amount, crit, element, breakdown: bd };
}

/** Mana regen per second (shared by game.js and tools/build-sim.mjs). Scales with level so every class can keep a skill rotation going; int adds a little. */
export const MP_REGEN = { base: 2, perLvl: 0.14, perInt: 0.02 };
export function mpRegen(stats, lvl = 1) { return MP_REGEN.base + MP_REGEN.perLvl * Math.max(1, lvl) + (stats?.int || 0) * MP_REGEN.perInt; }

/** Effective cooldown in seconds given base cd and cdr (capped 50%). */
export function effectiveCooldown(cd, cdr = 0) { return Math.max(0.1, cd * (1 - clamp(cdr, 0, 0.5))); }
