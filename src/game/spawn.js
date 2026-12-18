// Monster director (WP2): packs + alpha leaders, patrols, rare/unique spawn timers, mini boss timers, elite zones & nests,
// faction invasions with territory flips, boss tier/hidden-form/hit hooks. Installed on Game.prototype by installSpawn(Game)
// (one import + one install line in main.js). Every random decision uses g.rnd (the seeded game rng) - never Math.random.
import { FACTIONS, MONSTERS, MONSTER_BY_ID, UNIQUE_MONSTERS } from '../data/monsters.js';
import { TS } from './worldgen.js';
import { navBeginFrame } from './nav.js';
import { maiBeginFrame } from './mai.js';
import { assignPatrol, onMonsterHit, noteHitElement, tryHiddenForm, makeBoss } from './monsters.js';

const FAC = Object.fromEntries(FACTIONS.map(f => [f.id, f]));
const T = (g, o) => (g.lang === 'th' ? o.th : o.en);
const say = (g, en, th, col) => g.announce(g.lang === 'th' ? th : en, col);

export const UNIQUE_RESPAWN = 360, MINI_RESPAWN = 300, INVASION_FIRST = 100, INVASION_EVERY = 190;

function dirOf(g) { return g.dir2 || (g.dir2 = null); }
const fieldLike = g => g.mapDef && g.mapDef.kind === 'field' && !g.arena && !g.safe;

/** group monsters that were placed together (placeGroup scatters a pack within ~34px of its centre) */
export function clusterPacks(list) {
  const packs = []; let id = 0;
  for (const m of list) {
    if (m.boss || m.ally || m.doppel || m.pack != null) continue;
    let hit = null; for (const p of packs) if (Math.hypot(p.cx - m.x, p.cy - m.y) < 46) { hit = p; break; }
    if (!hit) { hit = { id: id++, cx: m.x, cy: m.y, mem: [] }; packs.push(hit); }
    hit.mem.push(m); m.pack = hit.id; hit.cx = hit.mem.reduce((a, q) => a + q.x, 0) / hit.mem.length; hit.cy = hit.mem.reduce((a, q) => a + q.y, 0) / hit.mem.length;
  }
  return packs;
}
function promote(m, rank, label) {
  if (m.boss || m.rank === 'miniboss') return; const k = rank === 'elite' ? 2.2 : 3.2;
  if (m.rank === 'normal') { m.rank = rank; m.maxHp = m.hp = Math.round(m.maxHp * k); m.stats.hp = m.maxHp; m.stats.def *= 1.2; m.stats.atk *= 1.25; }
  if (label && !m.mutation) m.mutation = { id: label.id, type: 'rank', name: label.name, tint: label.tint, stats: {}, dropMult: label.dropMult || 1.3, expMult: label.expMult || 1.4, rarityBoost: label.rb || 0.2 };
}
function makeAlpha(g, pack) {
  const mem = pack.mem.filter(m => m.rank !== 'miniboss' && !m.doppel); if (mem.length < 3) return null;
  const fam = FAC[mem[0].def.faction]?.alpha;
  const cand = mem.filter(m => !m.mutation), pool = cand.length ? cand : mem;
  const a = pool.find(m => m.def.family === fam) || pool.reduce((b, m) => (m.maxHp > b.maxHp ? m : b), pool[0]);
  a.maxHp = a.hp = Math.round(a.maxHp * 2); a.stats.hp = a.maxHp; a.stats.def *= 1.2; a.stats.atk *= 1.25; a.h *= 1.15; a.r *= 1.15; if (a.rank === 'normal') a.rank = 'elite';
  a.alpha = true; if (!a.mutation) a.mutation = { id: 'alpha', type: 'rank', name: { en: `Alpha ${a.def.name.en}`, th: `จ่าฝูง${a.def.name.th}` }, tint: '#ffd84a', stats: {}, dropMult: 1.5, expMult: 1.6, rarityBoost: 0.3 };
  for (const m of mem) { if (m !== a) m.alphaOf = a; m.baseAtk = m.stats.atk; }
  pack.alpha = a; return a;
}
function pickSpawnPoint(g, minD = 200, maxD = 520) {
  const pts = g.map.spawnPoints || [], p = g.player; if (!pts.length) return null;
  for (let i = 0; i < 24; i++) { const q = pts[Math.floor(g.rnd() * pts.length)], d = Math.hypot(q.x - p.x, q.y - p.y); if (d > minD && d < maxD) return q; }
  const far = pts.filter(q => Math.hypot(q.x - p.x, q.y - p.y) > minD); return far.length ? far[Math.floor(g.rnd() * far.length)] : null;
}
const nativeFaction = g => { const c = {}; for (const id of g.mapDef.monsters || []) { const f = MONSTER_BY_ID[id]?.faction; if (f) c[f] = (c[f] || 0) + 1; } return Object.keys(c).sort((a, b) => c[b] - c[a] || (a < b ? -1 : 1))[0] || null; };

/** called right after Game.populate: shapes the freshly placed monsters and arms the director */
export function postPopulate(g, def) {
  g.dir2 = null; if (def.kind === 'city' || g.arena) return;
  const D = g.dir2 = { t: 0, tick: 0, native: nativeFaction(g), inv: null, invT: INVASION_FIRST, uniqueAt: null, unique: null, mini: null, zones: [], announced: new Set() };
  const packs = clusterPacks(g.monsters); let alphas = 0, patrols = 0;
  for (const pk of packs) {
    if (pk.mem.length >= 3 && g.rnd() < ((g.char?.lvl || 1) < (def.lvl?.[1] || 1) && (def.lvl?.[0] || 99) <= 5 ? 0.15 : 0.7) && makeAlpha(g, pk)) alphas++;   // entry fields: few alpha packs for fresh characters
    if (pk.mem.length && g.rnd() < 0.4 && def.kind !== 'dungeon') {            // whole pack walks one loop together
      const lead = pk.mem[0]; if (assignPatrol(g, lead, 90)) { patrols++; for (const m of pk.mem) if (m !== lead) { m.patrol = { pts: lead.patrol.pts.map((q, i) => ({ x: q.x + ((m.pack + i) % 3 - 1) * 9, y: q.y + (i % 2 ? 7 : -7) })), i: 0, wait: 0.5 }; } }
    }
  }
  D.alphas = alphas; D.patrols = patrols;
  if (def.kind !== 'field') return;
  // mini boss: at most one per field, on a respawn timer
  const minis = g.monsters.filter(m => !m.boss && m.def.rank === 'miniboss' && !m.doppel);
  if (minis.length) { const keep = minis.reduce((b, m) => (Math.hypot(m.x - g.map.start.x, m.y - g.map.start.y) > Math.hypot(b.x - g.map.start.x, b.y - g.map.start.y) ? m : b), minis[0]); for (const m of minis) if (m !== keep) { const i = g.monsters.indexOf(m); if (i >= 0) g.monsters.splice(i, 1); } keep.miniTimer = true; D.mini = { def: keep.def, at: null, lvl: keep.lvl }; }
  // unique wanderer
  const u = MONSTER_BY_ID['uniq_' + (def.biome || '')]; if (u && g.char && (g.char.lvl || 1) >= Math.max(1, (def.lvl?.[0] || 1) - 6)) { D.unique = u; const cd = g._uniqueCd?.[def.id] || 0; D.uniqueAt = Math.max(g.time + 45 + Math.floor(g.rnd() * 60), cd); }
  // elite zone + monster nest
  const pts = g.map.spawnPoints || [];
  if (pts.length > 12) {
    const far = pts.filter(q => Math.hypot(q.x - g.map.start.x, q.y - g.map.start.y) > 200); const pool = far.length ? far : pts;
    const ez = pool[Math.floor(g.rnd() * pool.length)], z = { kind: 'elite', x: ez.x, y: ez.y, r: 110 };
    let n = 0; for (const m of g.monsters) if (!m.boss && Math.hypot(m.x - ez.x, m.y - ez.y) < z.r && n < 6) { promote(m, 'elite', { id: 'elite_zone', name: { en: `Elite ${m.def.name.en}`, th: `ชั้นยอด ${m.def.name.th}` }, tint: '#ff9a3a' }); n++; }
    if (n >= 2) D.zones.push(z);
    const nz = pool[Math.floor(g.rnd() * pool.length)], npool = (def.monsters || []).map(id => MONSTER_BY_ID[id]).filter(q => q && q.rank === 'normal');
    if (npool.length && Math.hypot(nz.x - ez.x, nz.y - ez.y) > 150) { for (let i = 0; i < 8; i++) { const a = i * 0.785, r = 14 + (i % 3) * 9; g.spawnMonster(npool[i % npool.length], nz.x + Math.cos(a) * r, nz.y + Math.sin(a) * r, { noMutation: true, rank: 'normal' }); } D.zones.push({ kind: 'nest', x: nz.x, y: nz.y, r: 90 }); clusterPacksAssign(g.monsters.slice(-8), 900); }
  }
  // persisted occupation (territory flipped earlier and never restored)
  const own = g.char?.flags?.['terr_' + def.id]; if (own && own !== D.native && FAC[own]) occupy(g, own, true);
}
function clusterPacksAssign(list, id) { for (const m of list) m.pack = id; }

// ---- invasions -------------------------------------------------------------------------------------------------------
function invaderDefs(g, fac) {
  const [lo, hi] = g.mapDef.lvl || [1, 10], mid = (lo + hi) / 2;
  return MONSTERS.filter(m => m.faction === fac && m.rank === 'normal').sort((a, b) => Math.abs(a.lvl - mid) - Math.abs(b.lvl - mid) || (a.id < b.id ? -1 : 1)).slice(0, 3);
}
function invaderFaction(g, D) {
  const nat = FAC[D.native]; if (!nat) return null;
  for (const r of nat.rivals) if (r !== D.native && invaderDefs(g, r).length && Math.abs(invaderDefs(g, r)[0].lvl - ((g.mapDef.lvl?.[0] + g.mapDef.lvl?.[1]) / 2)) < 18) return r;
  return null;
}
function occupy(g, fac, silent) {
  const D = g.dir2, defs = invaderDefs(g, fac), q = pickSpawnPoint(g, 150, 700) || g.map.start; if (!defs.length) return null;
  const mem = [], lvl = Math.round(((g.mapDef.lvl?.[0] || 1) + (g.mapDef.lvl?.[1] || 1)) / 2), n = 5;
  for (let i = 0; i < n; i++) { const a = i * 1.26, m = g.spawnMonster(defs[i % defs.length], q.x + Math.cos(a) * 20, q.y + Math.sin(a) * 20, { lvl, noMutation: true, rank: 'normal' }); if (m) { m.invader = fac; m.pack = 800 + (D.waves || 0); mem.push(m); } }
  if (mem.length >= 3) makeAlpha(g, { mem, id: 800 });
  const alpha = mem.find(m => m.alpha); if (alpha) alpha.alphaOf = null; for (const m of mem) { m.patrol = { pts: [{ x: q.x, y: q.y }], i: 0, wait: 0 }; }
  D.waves = (D.waves || 0) + 1; D.inv = { fac, t0: g.time, mem, natives0: g.monsters.filter(m => !m.dead && !m.invader && !m.boss && !m.ally).length, flipped: !!silent, reinf: 0, lastReinf: g.time };
  if (!silent) say(g, `Invasion! ${FAC[fac].name.en} raid ${FAC[D.native]?.name.en || 'the locals'}`, `บุกรุก! ${FAC[fac].name.th} โจมตี${FAC[D.native]?.name.th || 'ถิ่นนี้'}`, '#ff6a6a');
  return D.inv;
}
function invasionTick(g, D, dt) {
  const I = D.inv;
  if (!I) { D.invT -= dt; if (D.invT <= 0) { D.invT = INVASION_EVERY; const f = invaderFaction(g, D); if (f && g.monsters.filter(m => !m.dead && !m.boss).length > 6) occupy(g, f); } return; }
  const alive = I.mem.filter(m => !m.dead); I.mem = I.mem.filter(m => !m.dead || m.deathT < 5);
  for (const m of alive) if (!m.aggro && g.time % 4 < dt * 1.5) { let b = null, bd = 260; for (const o of g.monsters) { if (o.dead || o.invader || o.boss || o.ally || o.arena) continue; const d = Math.hypot(o.x - m.x, o.y - m.y); if (d < bd) { bd = d; b = o; } } if (b) m.patrol = { pts: [{ x: b.x, y: b.y }], i: 0, wait: 0 }; }
  if (!alive.length) {
    const was = I.flipped; D.inv = null; D.invT = INVASION_EVERY;
    if (was && g.char.flags) { delete g.char.flags['terr_' + g.mapDef.id]; say(g, `Territory restored: ${FAC[D.native]?.name.en || ''} hold the land again`, `ยึดคืนสำเร็จ: ${FAC[D.native]?.name.th || ''} กลับมาครองถิ่น`, '#6fe08f'); }
    else say(g, 'Invasion repelled', 'ขับไล่ผู้บุกรุกสำเร็จ', '#6fe08f');
    const gold = Math.round((g.mapDef.lvl?.[1] || 5) * (was ? 40 : 25)); g.char.gold += gold; g.floatText(g.player.x, g.player.y - 30, '+' + gold + 'g', '#ffd84a', 1); g.gainExp?.(Math.round(gold * 1.5));
    g.territory = g.territory || {}; g.territory[g.mapDef.id] = { owner: D.native, since: g.time }; return;
  }
  // rivals brawl: invader vs native in melee reach
  if (D.skT === undefined || (D.skT -= dt) <= 0) {
    D.skT = 0.5; const natives = g.monsters.filter(m => !m.dead && !m.invader && !m.boss && !m.ally && !m.arena);
    for (const a of alive) { let b = null, bd = 34; for (const o of natives) { const d = Math.hypot(o.x - a.x, o.y - a.y); if (d < bd) { bd = d; b = o; } } if (!b) continue;
      for (const [x, y] of [[a, b], [b, a]]) { x.hp -= x.maxHp * 0.05; g.fx('impacts/hit-flash', x.x, x.y - 6); if (x.hp <= 0 && !x.dead) { x.dead = true; x.anim = 'death'; x.animT = 0; x.deathT = 0; x.tele = null; g.fx('spawn/poof', x.x, x.y - 4); x.slainByRivals = true; } else if (x.hp > 0) x.hitT = 0.1; } }
  }
  const nat = g.monsters.filter(m => !m.dead && !m.invader && !m.boss && !m.ally && !m.arena).length;
  if (!I.flipped && g.time - I.t0 > 20 && nat < I.natives0 * 0.3 && alive.length >= 2) {
    I.flipped = true; g.char.flags = g.char.flags || {}; g.char.flags['terr_' + g.mapDef.id] = I.fac; g.territory = g.territory || {}; g.territory[g.mapDef.id] = { owner: I.fac, since: g.time };
    say(g, `${FAC[I.fac].name.en} seized this territory! Drive them out`, `${FAC[I.fac].name.th} ยึดถิ่นนี้! ขับไล่พวกมัน`, '#ff4d4d');
  }
  if (I.flipped && g.time - I.lastReinf > 40 && I.reinf < 3 && alive.length < 9) { I.lastReinf = g.time; I.reinf++; const defs = invaderDefs(g, I.fac), q = pickSpawnPoint(g, 220, 700); if (q && defs.length) { const m = g.spawnMonster(defs[I.reinf % defs.length], q.x, q.y, { lvl: Math.round(g.mapDef.lvl?.[1] || 1), noMutation: true, rank: 'normal' }); if (m) { m.invader = I.fac; I.mem.push(m); } } }
}

// ---- rare / mini boss timers --------------------------------------------------------------------------------------------
function timersTick(g, D) {
  if (D.unique && !D.uniqueMon && g.time >= D.uniqueAt) {
    const q = pickSpawnPoint(g, 220, 600); if (q) {
      const m = g.spawnMonster(D.unique, q.x, q.y, { rank: 'champion', noMutation: true, lvl: Math.max(D.unique.lvl, g.mapDef.lvl?.[0] || 1) }); if (m) {
        m.unique = true; m.mutation = { id: 'unique', type: 'unique', name: D.unique.name, tint: '#ffd84a', stats: {}, dropMult: 1.6, expMult: 1.5, rarityBoost: 1 }; D.uniqueMon = m; assignPatrol(g, m, 170);
        say(g, `A rare presence stirs: ${D.unique.name.en}`, `สิ่งหายากปรากฏตัว: ${D.unique.name.th}`, '#ffd84a'); g.fx('spawn/spawn-portal', q.x, q.y); } }
    D.uniqueAt = g.time + 30;
  }
  if (D.mini && D.mini.at != null && g.time >= D.mini.at) {
    const q = pickSpawnPoint(g, 220, 700); if (q) { const m = g.spawnMonster(D.mini.def, q.x, q.y, { rank: 'miniboss', noMutation: true, lvl: D.mini.lvl }); if (m) { m.miniTimer = true; D.mini.at = null; say(g, `Mini boss returns: ${D.mini.def.name.en}`, `มินิบอสกลับมา: ${D.mini.def.name.th}`, '#ff9a3a'); g.fx('spawn/spawn-portal', q.x, q.y); } } else D.mini.at = g.time + 20;
  }
}
function zonesTick(g, D) {
  const p = g.player; for (const z of D.zones) if (!z.seen && Math.hypot(p.x - z.x, p.y - z.y) < z.r + 60) { z.seen = true; z.kind === 'elite' ? say(g, 'Elite zone: stronger foes ahead', 'เขตชั้นยอด: ศัตรูแกร่งกว่าปกติ', '#ff9a3a') : say(g, 'Monster nest: high density, careful', 'รังมอนสเตอร์: หนาแน่น ระวังตัว', '#d08aff'); }
}

export function directorTick(g, dt) {
  const D = g.dir2; if (!D || g.safe || g.arena || !g.player) return; D.t += dt;
  if (g.mapDef.kind === 'field') { timersTick(g, D); invasionTick(g, D, dt); }
  zonesTick(g, D);
}

/** post-kill bookkeeping (timers, alpha morale, hidden-form rewards) */
function afterKill(g, m) {
  const D = g.dir2;
  if (m.alpha && !m.arena) { for (const o of g.monsters) if (!o.dead && o.alphaOf === m) { o.alphaOf = null; if (!o.boss && (o.pack ?? -1) === m.pack && Math.hypot(o.x - m.x, o.y - m.y) < 220 && (o.id.length + (o.pack | 0)) % 2 === 0 && !o.retreated && o.rank === 'normal') { o.panic = true; o.retreated = true; o.retreatT = 2.6; o.tele = null; o.state = 'idle'; } } g.floatText(m.x, m.y - m.h - 12, g.lang === 'th' ? 'จ่าฝูงล้ม!' : 'ALPHA SLAIN', '#ffd84a', 1.3); }
  if (!D) return;
  if (m.unique && D.uniqueMon === m) { D.uniqueMon = null; D.uniqueAt = g.time + UNIQUE_RESPAWN; (g._uniqueCd = g._uniqueCd || {})[g.mapDef.id] = D.uniqueAt; say(g, `${m.def.name.en} has fallen`, `${m.def.name.th} ล้มลงแล้ว`, '#ffd84a'); g.markCodex?.('m:' + m.id); }
  if (m.miniTimer && D.mini) D.mini.at = g.time + MINI_RESPAWN;
  if (m.boss && m.hiddenForm) { g.addChest?.(m.x, m.y + 20, m.lvl); g.char.gold += Math.round(m.lvl * 120); say(g, 'Secret form defeated! A hidden chest appears', 'ชนะร่างลับ! หีบซ่อนปรากฏ', '#b9a0ff'); }
}

export function installSpawn(Game) {
  const P = Game.prototype;
  const pop = P.populate; P.populate = function (def) { const r = pop.call(this, def); try { postPopulate(this, def); } catch (e) { console.error('postPopulate', e); } return r; };
  const um = P.updateMonsters; P.updateMonsters = function (dt) { navBeginFrame(); maiBeginFrame(this); um.call(this, dt); directorTick(this, dt); };
  const kill = P.kill; P.kill = function (m, src) { if (m.boss && !m.dead && !m.hiddenForm && tryHiddenForm(this, m)) return; const was = m.dead; kill.call(this, m, src); if (!was && m.dead) afterKill(this, m); };
  P.addThreat = function (m, amt) { onMonsterHit(this, m, amt); };
  const fxh = P.fxHit; P.fxHit = function (x, y, el, crit, a) { noteHitElement(this, el || 'physical'); return fxh.call(this, x, y, el, crit, a); };
  const pd = P.perfectDodge; P.perfectDodge = function (src) { const b = this.boss; if (b && !b.dead && !this.player.perfectUsed) b.dodges = (b.dodges || 0) + 1; return pd.call(this, src); };
  P.setBossTier = function (n) { this.bossTier = Math.max(0, Math.min(3, n | 0)); return this.bossTier; };
}
export { makeBoss, UNIQUE_MONSTERS };
