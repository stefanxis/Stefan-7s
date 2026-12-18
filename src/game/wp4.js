// WP4 runtime glue: durability, conditional/sin/target/first-kill drops, treasure hunts, hunter contracts, daily rotation, arena tokens, login rewards.
// Installed with ONE line in main.js. Everything extends Game.prototype / uses events; no other module is edited.
import { getGameData } from '../systems/data.js';
import { rollItem, makeInstance, loseDur, isBroken, durOf, maxDur, restoreDur, isEquipType, rollDrops, dropEnv, condOk } from '../systems/loot.js';
import { SLOTS } from '../systems/inventory.js';
import { blocked, TS } from './worldgen.js';
import * as R from '../systems/rewards.js';
import { EVENT_GAMEPLAY } from '../systems/aisim.js';

export const nowMs = g => (g && g.testNow != null ? g.testNow : Date.now());
export function installWP4(Game) {
  const P = Game.prototype;
  const meta = g => (g.qs ? R.ensureMeta(g.qs.meta) : null);
  P.wpMeta = function () { return meta(this); };
  const D = () => getGameData();
  const nm = (g, o) => (o && (o[g.lang] || o.en)) || '';
  const env = g => { const def = g.mapDef || {}; let events = []; try { events = (g.sim?.activeEvents?.(def.id) || []).map(e => e.type); } catch (e) { } return { biome: def.biome, map: def.id, kind: def.kind, events }; };
  dropEnv.get = () => { const g = window.__g; return g && g.mapDef ? env(g) : {}; };
  const feed = (g, ev) => { if (!g.qs) return; const r = g.qs.event(ev); for (const id of r.completed || []) { g.announce(g.t('ui.questDone') + ': ' + nm(g, g.qs.def(id)?.name), '#9f9'); g.fx('ui/quest-complete', g.player.x, g.player.y - 20); } for (const id of r.achievements || []) { const a = D().ACHIEVEMENTS.find(x => x.id === id); g.ui.toast(':trophy: ' + nm(g, a?.name)); } if (r.completed?.length) g.ui.refreshAll(); return r; };
  P.wpFeed = function (ev) { return feed(this, ev); };
  const give = (g, id, qty, x, y) => { const b = D().ITEM_BY_ID[id]; if (!b) return; const inst = isEquipType(b.type) ? rollItem(id, g.rnd, { lvl: g.char.lvl, data: D() }) : makeInstance(id, qty); if (!isEquipType(b.type)) { inst.uid = 'w' + g.rnd.int(0, 2 ** 30).toString(36); inst.lvl = b.lvl || 1; inst.rarity = b.rarity | 0; } g.dropItem(inst, x + (g.rnd() - 0.5) * 24, y + (g.rnd() - 0.5) * 12); return inst; };
  /** grant a reward descriptor {gold, items:[{id,qty}], arena, hunter, titles}: gold/items go straight into the bag (overflow drops at feet). */
  P.wpGrant = function (r, label) {
    const g = this, c = g.char, m = meta(g); if (r.gold) c.gold += r.gold; R.applyRewardMeta(m, { arena: r.arena, hunter: r.hunter, titles: r.titles });
    for (const it of r.items || []) { const b = D().ITEM_BY_ID[it.id]; if (!b) continue; const inst = makeInstance(it.id, it.qty || 1); inst.rarity = b.rarity | 0; inst.lvl = b.lvl || 1; inst.uid = 'g' + g.rnd.int(0, 2 ** 30).toString(36); const a = c.inv.add(inst); if (a.left) g.dropItem({ ...inst, qty: a.left }, g.player.x, g.player.y); }
    g.ui.refreshAll(); if (label) g.ui.toast(label, 'good');
  };

  // ---------------- init: rotation, contracts, listeners ----------------
  const origInit = P.initWorld;
  P.initWorld = function (saved) {
    origInit.call(this, saved); const g = this; R.ensureMeta(g.qs.meta); g._wp4Login = false; g._wpHp = null; g._wpAcc = 0; g._wpSlow = 0;
    if (!g._wp4Hooked) { g._wp4Hooked = true; hook(g); }
    g.wpRotate(true);
  };
  P.wpRotate = function (force) {
    const g = this; if (!g.qs || !g.char) return; const m = meta(g); const cg = R.clockGuard(m, nowMs(g)); const day = R.dayIndex(cg.now);
    if (!force && m.rot.day === day && m.rot.week === R.weekIndex(cg.now)) return;
    if (cg.tampered && m.rot.day >= 0) return; // clock moved backwards: freeze rotation
    let events = []; try { events = g.sim?.events || []; } catch (e) { }
    const evName = t => (EVENT_GAMEPLAY[t] && EVENT_GAMEPLAY[t].name) || null;
    R.rotateQuests(g.qs, { now: cg.now, lvl: g.char.lvl, seed: g.char.seed || 1, data: D(), events, evName: t => evName(t) || { en: String(t), th: String(t) } });
    R.refreshContracts(m, g.char.seed || 1, day, g.char.lvl, D(), g.time); R.syncTitles(m, g.qs, D());
  };

  // ---------------- durability ----------------
  const GEAR = ['helmet', 'armor', 'gloves', 'boots', 'belt'];
  const wear = (g, slots, n) => { const c = g.char; let broke = 0; for (const s of slots) { const it = c.equip.get(s); if (!it) continue; const r = loseDur(it, n, D()); if (r.brokeNow) broke++; } if (broke) { g.recalc(); g.ui.toast(g.t('wp.gearBroke'), 'bad'); g.ui.refreshAll(); } return broke; };
  P.wpWear = function (slots, n) { return wear(this, slots, n); };
  const origRecalc = P.recalc;
  P.recalc = function () {
    const c = this.char; if (!c || !c.equip) return origRecalc.call(this);
    const eq = c.equip, orig = eq.slots; let sw = null;
    for (const k of SLOTS) { const it = orig[k]; if (it && isBroken(it, D())) { sw = sw || { ...orig }; sw[k] = { ...it, affixes: [], sockets: [], enh: 0 }; } }
    c.buffs = (c.buffs || []).filter(b => b.id !== 'title'); if (this.qs) { const tb = R.titleBuff(meta(this), D()); if (tb) c.buffs.push(tb); }
    if (sw) eq.slots = sw;
    try { return origRecalc.call(this); } finally { eq.slots = orig; c.equipment = orig; }
  };
  const origDie = P.playerDie;
  P.playerDie = function () { const was = this.player.dead; origDie.call(this); if (was || this.arena) return; const c = this.char; let any = false; for (const s of SLOTS) { const it = c.equip.get(s); if (!it) continue; loseDur(it, Math.max(5, Math.round(maxDur(it) * 0.12)), D()); any = true; } if (any) { this.deathDur = true; this.recalc(); } };

  // ---------------- item use: treasure maps, repair kits, recipe scrolls ----------------
  const origUse = P.useItem;
  P.useItem = function (slot) {
    const g = this, c = g.char, inst = c && c.inv.get(slot); const b = inst && D().ITEM_BY_ID[inst.id]; const u = b && b.use;
    if (!u || !(u.treasure || u.repair || u.learn)) return origUse.call(this, slot);
    const m = meta(g); let ok = false;
    if (u.treasure) ok = g.wpStartTreasure(u.treasure, inst);
    else if (u.repair) { let worst = null; for (const s of SLOTS) { const it = c.equip.get(s); if (it && durOf(it) < maxDur(it) && (!worst || durOf(it) / maxDur(it) < durOf(worst) / maxDur(worst))) worst = it; } if (!worst) { for (const it of c.inv.slots) if (it && isEquipType((D().ITEM_BY_ID[it.id] || {}).type) && durOf(it) < maxDur(it)) { worst = it; break; } } if (worst) { restoreDur(worst, Math.round(maxDur(worst) * u.repair)); g.recalc(); g.ui.toast(g.t('wp.kitUsed'), 'good'); ok = true; feed(g, { type: 'repair', target: worst.id }); } else g.ui.toast(g.t('wp.nothingRepair'), 'bad'); }
    else if (u.learn) { if (m.craft.known[u.learn]) g.ui.toast(g.t('wp.alreadyKnown'), 'bad'); else { m.craft.known[u.learn] = 1; g.ui.toast(g.t('wp.learned') + ': ' + nm(g, (D().ITEM_BY_ID[u.learn] || {}).name), 'good'); ok = true; } }
    if (ok) { c.inv.remove(slot, 1); g.emit('use', { id: b.id }); g.ui.refreshAll(); }
    return ok;
  };

  // ---------------- treasure hunt ----------------
  P.wpStartTreasure = function (tier, inst) {
    const g = this, m = meta(g); if (g.safe || g.arena) { g.ui.toast(g.t('wp.mapNotHere'), 'bad'); return false; } if (m.treasure) { g.ui.toast(g.t('wp.huntActive'), 'bad'); return false; }
    const p = g.player; let site = null; for (let k = 0; k < 12 && !site; k++) { const s = R.treasureSite((inst.uid || 'x') + ':' + g.mapDef.id + ':' + k, g.map.w, g.map.h, { x: p.x / TS, y: p.y / TS }, 12); if (!blocked(g.map, s.x * TS + 8, s.y * TS + 8, 6)) site = s; }
    if (!site) { g.ui.toast(g.t('wp.mapNotHere'), 'bad'); return false; }
    m.treasure = { map: g.mapDef.id, x: site.x * TS + 8, y: site.y * TS + 8, tier, seed: (inst.uid || 'x') + ':' + g.mapDef.id, dig: 0 }; g.ui.toast(g.t('wp.huntStart'), 'good'); g.announce(g.t('wp.huntStart'), '#ffd84a'); return true;
  };
  const tickTreasure = (g, dt) => {
    const m = meta(g), t = m.treasure; if (!t || g.mapDef.id !== t.map || g.player.dead) return; const p = g.player; const d = Math.hypot(p.x - t.x, p.y - t.y);
    if (d < 20) { t.dig += dt; if (t.dig > 0.3 && Math.floor(t.dig * 4) !== Math.floor((t.dig - dt) * 4)) g.fx('spawn/poof', t.x, t.y); if (t.dig >= 2.0) { g.wpFinishTreasure(); } } else t.dig = 0;
  };
  P.wpFinishTreasure = function () {
    const g = this, m = meta(g), t = m.treasure; if (!t) return; m.treasure = null; const L = R.treasureLoot(t.seed, t.tier, g.char.lvl, D());
    g.fx('pickups/chest-open', t.x, t.y); g.char.gold += L.gold; g.floatText(t.x, t.y - 20, '+' + L.gold + 'g', '#ffd84a'); for (const it of L.items) give(g, it.id, it.qty, t.x, t.y);
    if (L.equip) { const inst = rollItem(L.equip.id, g.rnd, { lvl: g.char.lvl, forceRarity: L.equip.rarity, data: D() }); g.dropItem(inst, t.x, t.y + 8); }
    g.announce(g.t('wp.treasureFound'), '#ffd84a'); feed(g, { type: 'treasure', target: t.map }); g.ui.refreshAll();
  };

  // ---------------- kill hook: durability, research, contracts, boss records, conditional / sin / target drops ----------------
  const origKill = P.kill;
  P.kill = function (m, src) {
    const was = m.dead, before = this.drops ? this.drops.length : 0; const ret = origKill.call(this, m, src);
    if (!was && m.dead && !m.ally && !m._wp4) { m._wp4 = 1; try { onKill(this, m, before); } catch (e) { console.warn('wp4 kill', e); } }
    return ret;
  };
  const onKill = (g, m, before) => {
    const me = meta(g); if (!me) return; const c = g.char, def = m.def || {}; const id = m.id || def.id; const mon = { ...def, id, rank: m.rank, lvl: m.lvl, boss: !!m.boss, mutation: m.mutation, family: def.family };
    if (!g.arena && g.rnd() < (m.boss ? 1 : 0.3)) wear(g, ['weapon'], m.boss ? 3 : 1);
    const newItems = (g.drops || []).slice(before);
    // derived quest events
    if (['elite', 'champion', 'miniboss', 'boss'].includes(m.rank) || m.boss) feed(g, { type: 'elite_kill', target: id });
    // hunter contracts
    const done = R.contractEvent(me, { type: 'kill', target: id }); if (m.boss) done.push(...R.contractEvent(me, { type: 'boss', target: id }));
    for (const cid of done) { const ct = me.hunt.list.find(x => x.id === cid); g.announce(g.t('wp.contractDone'), '#7fe0ff', ct ? nm(g, ct.name) : ''); }
    // research bonus (gold + extra drop roll)
    const rl = R.researchLevel(c.kills[id] || 0); if (rl > 0 && !m.doppel) { const rb = R.researchBonus(rl); const eg = Math.round((def.gold || m.lvl * 2) * rb.gold); if (eg) c.gold += eg; if (g.rnd() < rb.drop) { try { rollDrops({ ...def, rank: m.rank, lvl: m.lvl }, { mf: 0.2, lvl: m.lvl, data: D() }, g.rnd, null).slice(0, 2).forEach(it => g.dropItem(it, m.x + (g.rnd() - 0.5) * 20, m.y)); } catch (e) { } } }
    // conditional + sin-material drops
    const e = env(g); for (const d of R.condDrops(mon, g.rnd, cond => condOk(cond, mon, e), D())) give(g, d.id, d.qty, m.x, m.y);
    // target farming
    const tc = R.targetChance(me, id, D()); if (tc) { if (g.rnd() < tc.chance) { give(g, tc.itemId, 1, m.x, m.y); R.targetTried(me, true); g.floatText(m.x, m.y - m.h - 14, '★ ' + nm(g, D().ITEM_BY_ID[tc.itemId].name), '#ffd84a', 1.2); } else R.targetTried(me, false); }
    // boss record: first kill, milestones, rare-drop protection
    if (m.boss) {
      const uids = R.uniqueIdsOf(id, D()); const gotUnique = newItems.some(d => uids.includes(d.inst.id)); const t0 = m._wt0 != null ? m._wt0 : g.time; const dur = Math.max(1, g.time - t0);
      const rw = R.recordBossKill(me, id, { dur, lvl: m.lvl, at: Math.floor(nowMs(g) / 1000), obtainedUnique: gotUnique });
      if (rw.uniqueGuaranteed && !gotUnique && uids.length) { give(g, g.rnd.pick ? g.rnd.pick(uids) : uids[0], 1, m.x, m.y); }
      if (rw.gold || rw.items.length || rw.hunter) { g.wpGrant({ gold: rw.gold, items: rw.items }, null); g.announce(rw.first ? g.t('wp.firstKill') : g.t('wp.milestone') + ' x' + rw.milestone, '#ffd84a', nm(g, def.name)); }
      else if (rw.protectedDrop) g.announce(g.t('wp.protect'), '#ffd84a', nm(g, def.name));
      if (rw.first || rw.milestone) g.ui.toast('◈ ' + rw.gold + ' · ' + g.t('wp.hunterMarks') + ' +' + rw.hunter, 'good');
      R.syncTitles(me, g.qs, D());
    }
  };

  // ---------------- listeners ----------------
  const hook = g => {
    g.on('map', ev => { g.qs.curMap = ev.id; if (!g._wp4Login) { g._wp4Login = true; let tries = 0; const poll = () => { try { if (g.state !== 'play' || !g.char) return; if (g.char.flags?.tutorial === 'pending' || (g.ui.open.length && tries++ < 90) || g.mapDef?.kind === 'dungeon' || g.arena || g.run || (g.boss && !g.boss.dead) || g.inCombat?.()) { setTimeout(poll, 2000); return; } const st = R.loginStatus(meta(g), nowMs(g), g.char.lvl); if (st.canClaim || st.tampered) g.ui.show('login'); } catch (e) { } }; setTimeout(poll, 1600); } });
    g.on('arenaEnd', ev => { const me = meta(g); const n = R.arenaTokens(ev.mode, ev.win, ev.wave, 1, g.char.lvl); R.applyRewardMeta(me, { arena: n }); g.ui.toast('◈ ' + g.t('wp.arenaTokens') + ' +' + n, 'good'); if (ev.win) feed(g, { type: 'arena_win', target: ev.mode }); });
    g.on('enhance', () => feed(g, { type: 'enhance', target: '*' }));
    g.on('use', ev => feed(g, { type: 'use', target: ev.id }));
    g.on('pickup', ev => { const me = meta(g); if (me.target.id && ev.inst && ev.inst.id === me.target.id) { me.target.tries[me.target.id] = 0; } if (ev.inst && ev.inst.id) { const un = g.qs.achievements; void un; } });
    g.on('respawn', () => g.ui.refreshAll());
  };
  const origClaim = P.claimQuest;
  P.claimQuest = function (id) {
    const q = this.qs && this.qs.def(id); const was = this.qs && this.qs.isComplete(id); origClaim.call(this, id);
    if (q && was && this.qs.claimed[id] && q.reward && q.reward.hunter) { R.applyRewardMeta(meta(this), { hunter: q.reward.hunter }); this.ui.toast('◈ ' + this.t('wp.hunterMarks') + ' +' + q.reward.hunter, 'good'); }
    if (q && was && this.qs.claimed[id]) R.syncTitles(meta(this), this.qs, D());
  };

  // ---------------- per-frame (cheap) ----------------
  const origTick = P.worldTick;
  P.worldTick = function (dt) {
    origTick.call(this, dt); const g = this; if (!g.char || !g.qs || g.state !== 'play') return; const p = g.player;
    // hit-based armour wear
    if (g._wpHp != null && p.hp < g._wpHp - 0.5 && !p.dead && !g.arena && g.rnd() < 0.5) wear(g, [g.rnd.pick ? g.rnd.pick(GEAR) : GEAR[0]], (g._wpHp - p.hp) > p.maxHp * 0.15 ? 2 : 1);
    g._wpHp = p.hp; tickTreasure(g, dt);
    g._wpAcc += dt; if (g._wpAcc < 1) return; g._wpAcc = 0;
    for (const m of g.monsters) if (m.boss && m.aggro && m._wt0 == null) m._wt0 = g.time;
    const me = meta(g); const cg = R.clockGuard(me, nowMs(g)); if (cg.tampered && !g._wpTamperWarned) { g._wpTamperWarned = true; g.ui.toast(g.t('wp.clockTamper'), 'bad'); }
    g._wpSlow++; if (g._wpSlow % 5 === 0) { g.wpRotate(false); const taken = R.tickRivals(me, g.time, c => { const a = (g.sim?.adventurers || [])[Math.abs(c.id.length * 7 + c.target.length) % Math.max(1, (g.sim?.adventurers || []).length)]; return a ? (typeof a.name === 'string' ? a.name : a.name?.en || a.id) : 'Rival'; }); if (taken.length) g.ui.refreshAll(); }
    g.ui.wpTracker?.update?.();
  };
  void SLOTS;
}
