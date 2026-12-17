#!/usr/bin/env node
// Skill balance + description audit.   node tools/skill-audit.mjs [--json] [--top N] [--strict]
//   * per-skill effective damage per cast, dps (dmg/cd), dps-per-mana, cooldown
//   * damage outliers by tier (robust z-score of log(dps) and log(dpm) vs the skill's peer group)
//   * descriptions (EN/TH) whose numbers do not match params, or that are generic/placeholder
//   * missing / odd params (units: range/radius/len/dist/width in tiles, arc in degrees)
// Exit code 1 with --strict when any error-level finding exists.
import { ALL_SKILLS } from '../src/data/skills.js';
import { STATUSES } from '../src/data/gen-util.js';

const args = process.argv.slice(2), JSON_OUT = args.includes('--json'), STRICT = args.includes('--strict');
const TOP = +(args[args.indexOf('--top') + 1]) || 12;

const ELEMENTS = ['physical', 'fire', 'ice', 'lightning', 'poison', 'holy', 'dark', 'arcane', 'earth', 'wind'];
const STATS = ['atk', 'matk', 'def', 'mdef', 'hp', 'mp', 'crit', 'critDmg', 'aspd', 'cspd', 'eva', 'block', 'res', 'cdr', 'mspd', 'lifesteal', 'str', 'dex', 'int', 'vit'];
const BEAM_TICK_MULT = 2.2;           // engine: each beam tick deals mul * tick/dur * 2.2  => total = dmg * 2.2
const DAMAGING = new Set(['slash', 'thrust', 'projectile', 'nova', 'ground', 'beam', 'drain', 'dash']);
// required params per kind, and the unit/range sanity bounds [min,max]
const SCHEMA = {
  slash: { range: [1, 8], arc: [30, 360], dmg: [0.2, 8], hits: [1, 12] },
  thrust: { range: [1, 10], width: [0.3, 3], dmg: [0.2, 8], pierce: [0, 8] },
  projectile: { speed: [100, 600], dmg: [0.2, 8], count: [1, 16], spread: [0, 90] },
  nova: { radius: [1, 12], dmg: [0.2, 8] },
  ground: { radius: [1, 12], dmg: [0.2, 10], delay: [0.1, 2] },
  dash: { dist: [2, 14], iframes: [0, 1.5] },
  buff: { pct: [1, 200], dur: [3, 60] },
  heal: { amount: [1, 5000], pct: [1, 60] },
  summon: { count: [1, 10], dur: [5, 90] },
  beam: { len: [3, 16], dmg: [0.1, 4], dur: [0.5, 5] },
  shield: { amount: [1, 5000], dur: [3, 40] },
  taunt: { radius: [2, 12], dur: [2, 15] },
  drain: { radius: [1, 12], dmg: [0.2, 8], leech: [0.05, 1] },
};

const median = a => { const s = [...a].sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : 0; };
const fmt = (n, d = 2) => (Math.round(n * 10 ** d) / 10 ** d).toString();
const pct = n => Math.round(n * 100);

/** engine-equivalent total damage multiple of one cast against one target (see src/game/combat.js castSkill) */
export function castDamage(sk) {
  const P = sk.params || {}; const d = P.dmg ?? 0;
  switch (sk.kind) {
    case 'slash': return d * Math.pow(Math.max(1, P.hits || 1), 0.65);        // each hit: mul / hits^0.35
    case 'projectile': return d * Math.max(1, P.count || 1);
    case 'beam': return d * BEAM_TICK_MULT;
    default: return DAMAGING.has(sk.kind) ? d : 0;
  }
}
export const metrics = sk => {
  const dpc = castDamage(sk), cd = sk.cd || 0, mp = sk.mp || 0;
  return { dpc, cd, mp, dps: cd > 0 ? dpc / cd : 0, dpm: mp > 0 ? dpc / mp : 0 };
};
const tierKey = sk => `${sk.kind}|${sk.type}|T${sk.tree?.tier ?? '?'}`;

export function audit(skills = ALL_SKILLS) {
  const rows = skills.filter(s => s.kind !== 'passive' && s.type !== 'movement' && DAMAGING.has(s.kind) && (s.params?.dmg ?? 0) > 0).map(sk => ({ sk, ...metrics(sk), tier: tierKey(sk) }));
  // peer groups: same kind + skill type + tree tier (sin and class skills pooled). Groups under 6 members fall back to kind+type.
  const groups = {}; rows.forEach(r => (groups[r.tier] = groups[r.tier] || []).push(r));
  const byType = {}; rows.forEach(r => (byType[r.sk.kind + '|' + r.sk.type] = byType[r.sk.kind + '|' + r.sk.type] || []).push(r));
  const out = [];
  for (const r of rows) {
    const peers = groups[r.tier].length >= 6 ? groups[r.tier] : byType[r.sk.kind + '|' + r.sk.type];
    const md = median(peers.map(p => p.dpc)), mdps = median(peers.map(p => p.dps)), mdpm = median(peers.map(p => p.dpm));
    r.relDpc = md ? r.dpc / md : 1; r.relDps = mdps ? r.dps / mdps : 1; r.relDpm = mdpm ? r.dpm / mdpm : 1;
    r.peers = peers.length;
    if (r.sk.type === 'ultimate') { const u = rows.filter(x => x.sk.type === 'ultimate'); const adj = x => x.dpc / (1 + (x.sk.lvlReq || 1) / 45); r.relUlt = adj(r) / median(u.map(adj)); }   // level-adjusted (dmg scales 1+lvl/45)   // ultimates compared across kinds
  }
  return rows;
}

const nums = s => (s.match(/\d+(?:\.\d+)?/g) || []).map(Number);
const has = (s, n) => nums(s).some(x => Math.abs(x - n) < 1e-6);
const hasPct = (s, f) => has(s, pct(f));

/** list of numbers that a description must contain for the skill's params (EN and TH use the same digits) */
export function expectedNumbers(sk) {
  const P = sk.params || {}, e = [];
  switch (sk.kind) {
    case 'slash': e.push(['arc', P.arc], ['dmg%', P.dmg]); if (P.hits > 1) e.push(['hits', P.hits]); e.push(['range', P.range]); break;
    case 'thrust': e.push(['range', P.range], ['dmg%', P.dmg], ['pierce', P.pierce]); break;
    case 'projectile': e.push(['dmg%', P.dmg]); if (P.count > 1) e.push(['count', P.count]); if (P.pierce) e.push(['pierce', P.pierce]); break;
    case 'nova': e.push(['radius', P.radius], ['dmg%', P.dmg]); break;
    case 'ground': e.push(['radius', P.radius], ['delay', P.delay], ['dmg%', P.dmg]); break;
    case 'dash': e.push(['dist', P.dist], ['iframes', P.iframes]); if (P.dmg) e.push(['dmg%', P.dmg]); break;
    case 'buff': e.push(['pct', P.pct], ['dur', P.dur]); break;
    case 'heal': e.push(['amount', P.amount], ['pct', P.pct]); break;
    case 'summon': e.push(['count', P.count], ['dur', P.dur]); break;
    case 'beam': e.push(['len', P.len], ['dur', P.dur], ['dmg%', P.dmg * BEAM_TICK_MULT]); break;
    case 'shield': e.push(['amount', P.amount], ['dur', P.dur]); break;
    case 'taunt': e.push(['radius', P.radius], ['dur', P.dur]); break;
    case 'drain': e.push(['radius', P.radius], ['dmg%', P.dmg], ['leech%', P.leech]); break;
    case 'passive': for (const [k, v] of Object.entries(P.bonus || {})) e.push([`bonus.${k}`, v]); break;
  }
  if (P.status) e.push(['status.chance%', P.status.chance], ['status.dur', P.status.dur]);
  return e;
}
const PLACEHOLDER = /lorem|todo|tbd|placeholder|xxx|\?\?\?|^\s*$/i;

export function checkDescription(sk) {
  const issues = []; const d = sk.desc || {};
  for (const lang of ['en', 'th']) {
    const t = d[lang];
    if (!t || PLACEHOLDER.test(t)) { issues.push({ lvl: 'error', msg: `desc.${lang} missing/placeholder` }); continue; }
    for (const [name, v] of expectedNumbers(sk)) {
      if (v == null) continue;
      const ok = name.endsWith('%') ? hasPct(t, v) : has(t, v);
      if (!ok) issues.push({ lvl: 'warn', msg: `desc.${lang} lacks ${name}=${name.endsWith('%') ? pct(v) + '%' : v}` });
    }
    if (sk.kind !== 'passive' && !nums(t).length) issues.push({ lvl: 'warn', msg: `desc.${lang} has no numbers` });
  }
  if (d.en && d.th && !/[฀-๿]/.test(d.th)) issues.push({ lvl: 'warn', msg: 'desc.th contains no Thai text' });
  if (d.en && /[฀-๿]/.test(d.en)) issues.push({ lvl: 'warn', msg: 'desc.en contains Thai text' });
  // wording vs param semantics (beam dmg is a total in the engine: ticks share it)
  if (sk.kind === 'beam' && d.en && /per tick/i.test(d.en)) issues.push({ lvl: 'warn', msg: 'desc.en says "per tick" but engine spreads dmg*2.2 over the beam duration' });
  return issues;
}

export function checkParams(sk) {
  const issues = []; const P = sk.params; const add = (lvl, msg) => issues.push({ lvl, msg });
  if (!P) { add('error', 'no params'); return issues; }
  if (sk.kind === 'passive') { if (!P.bonus || !Object.keys(P.bonus).length) add('error', 'passive without bonus'); for (const k of Object.keys(P.bonus || {})) if (!STATS.includes(k)) add('error', `unknown bonus stat ${k}`); return issues; }
  if (P.element && !ELEMENTS.includes(P.element)) add('error', `unknown element ${P.element}`); if (!P.element) add('warn', 'no element');
  const sc = SCHEMA[sk.kind]; if (!sc) { add('warn', `no schema for kind ${sk.kind}`); return issues; }
  for (const [k, [lo, hi]] of Object.entries(sc)) {
    if (P[k] == null) { if (!(sk.kind === 'dash' && k === 'dmg')) add('error', `missing param ${k}`); continue; }
    if (typeof P[k] !== 'number' || !Number.isFinite(P[k])) add('error', `param ${k} not a finite number`);
    else if (P[k] < lo || P[k] > hi * (sk.type === 'ultimate' && k === 'dmg' ? 3.5 : 1)) add('warn', `param ${k}=${P[k]} outside [${lo},${hi}]${/range|radius|len|dist|width/.test(k) && P[k] > 20 ? ' (looks like px, not tiles)' : ''}`);
  }
  if (sk.kind === 'buff' && !STATS.includes(P.stat)) add('error', `buff stat ${P.stat} unknown`);
  if (sk.kind === 'summon' && !P.minion) add('error', 'summon without minion');
  if (P.status) { if (!STATUSES.includes(P.status.id)) add('error', `unknown status ${P.status.id}`); if (!(P.status.chance > 0 && P.status.chance <= 1)) add('error', 'status.chance not in (0,1]'); if (!(P.status.dur > 0)) add('error', 'status.dur <= 0'); }
  if (sk.kind === 'dash' && !P.dmg) add('info', 'dash deals no damage (pure mobility)');
  if (sk.type !== 'passive' && !(sk.cd > 0)) add('error', 'cooldown <= 0'); if (sk.type !== 'passive' && !(sk.mp >= 0)) add('error', 'mp invalid');
  return issues;
}

// ---------------------------------------------------------------------------------------------------------------------
const THR = { dpsHi: 2.2, dpsLo: 0.4, dpmHi: 3.5, dpmLo: 0.35, ultHi: 1.6, ultLo: 0.6 };
export function run(skills = ALL_SKILLS) {
  const rows = audit(skills);
  const outliers = rows.filter(r => r.relDps > THR.dpsHi || r.relDps < THR.dpsLo || r.relDpm > THR.dpmHi || r.relDpm < THR.dpmLo || (r.relUlt != null && (r.relUlt > THR.ultHi || r.relUlt < THR.ultLo)))
    .map(r => ({ id: r.sk.id, kind: r.sk.kind, type: r.sk.type, tier: r.tier, dpc: r.dpc, cd: r.cd, mp: r.mp, dps: r.dps, dpm: r.dpm, relDps: r.relDps, relDpm: r.relDpm, relUlt: r.relUlt }))
    .sort((a, b) => Math.abs(Math.log(b.relDps)) - Math.abs(Math.log(a.relDps)));
  const descIssues = [], paramIssues = [];
  for (const sk of skills) {
    const di = checkDescription(sk), pi = checkParams(sk);
    if (di.length) descIssues.push({ id: sk.id, issues: di }); if (pi.length) paramIssues.push({ id: sk.id, issues: pi });
  }
  return { rows, outliers, descIssues, paramIssues };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { rows, outliers, descIssues, paramIssues } = run();
  const cdAll = ALL_SKILLS.filter(s => s.type !== 'passive').map(s => s.cd);
  if (JSON_OUT) { console.log(JSON.stringify({ skills: ALL_SKILLS.length, outliers, descIssues, paramIssues }, null, 1)); }
  else {
    console.log(`skills: ${ALL_SKILLS.length}  damaging: ${rows.length}  cooldown median ${fmt(median(cdAll))}s  min ${Math.min(...cdAll)}  max ${Math.max(...cdAll)}`);
    console.log('\n== per kind (median dpc / dps / dps-per-mana / cd / mp) ==');
    const kinds = {}; rows.forEach(r => (kinds[r.sk.kind + '/' + r.sk.type] = kinds[r.sk.kind + '/' + r.sk.type] || []).push(r));
    for (const [k, v] of Object.entries(kinds).sort()) console.log(k.padEnd(24), String(v.length).padStart(3), fmt(median(v.map(r => r.dpc))).padStart(6), fmt(median(v.map(r => r.dps)), 3).padStart(7), fmt(median(v.map(r => r.dpm)), 3).padStart(7), fmt(median(v.map(r => r.cd)), 1).padStart(6), fmt(median(v.map(r => r.mp)), 1).padStart(5));
    console.log(`\n== damage outliers (relDps > ${THR.dpsHi} or < ${THR.dpsLo}, relDpm > ${THR.dpmHi} or < ${THR.dpmLo}, vs same kind|type|tier peers; ultimates also vs all ultimates): ${outliers.length} ==`);
    for (const o of outliers.slice(0, TOP)) console.log(o.id.padEnd(18), o.kind.padEnd(10), o.tier.padEnd(18), `dpc ${fmt(o.dpc)} cd ${o.cd} mp ${o.mp} dps ${fmt(o.dps, 3)} dpm ${fmt(o.dpm, 3)} relDps ${fmt(o.relDps)} relDpm ${fmt(o.relDpm)}`);
    if (outliers.length > TOP) console.log(`... ${outliers.length - TOP} more (use --top N or --json)`);
    const countBy = a => a.reduce((m, x) => (x.issues.forEach(i => (m[i.lvl] = (m[i.lvl] || 0) + 1)), m), {});
    console.log(`\n== description issues: ${descIssues.length} skills`, JSON.stringify(countBy(descIssues)), '==');
    for (const d of descIssues.slice(0, TOP)) console.log(d.id.padEnd(18), d.issues.map(i => i.msg).join('; '));
    console.log(`\n== param issues: ${paramIssues.length} skills`, JSON.stringify(countBy(paramIssues)), '==');
    for (const d of paramIssues.slice(0, TOP)) console.log(d.id.padEnd(18), d.issues.map(i => `${i.lvl}:${i.msg}`).join('; '));
  }
  const errors = [...descIssues, ...paramIssues].some(d => d.issues.some(i => i.lvl === 'error'));
  if (STRICT && errors) process.exit(1);
}
