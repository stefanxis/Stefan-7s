// WP3 windows: Dungeon Entry (difficulty, modifiers, rules, warnings), Boss Challenge, Boss/Dungeon results, Leaderboards.
import { BOSS_TIERS } from '../data/monsters.js';
import { h } from './core.js';
import { getGameData } from '../systems/data.js';
import * as DG from '../systems/dungeon.js';
import * as BR from '../systems/bossrank.js';
import * as BC from '../systems/bosschallenge.js';
import * as LD from '../systems/ladder.js';
import { HAZARDS } from '../data/maps.js';
import { wrapI18n } from './dungeon_strings.js';

const pct = x => Math.round((x - 1) * 100);
export function installDungeonUI(ui) {
  const g = ui.g; wrapI18n(g); const T = (k, v) => ui.t(k, v), N = o => ui.name(o);
  const fmt = s => g.fmtTime ? g.fmtTime(s) : Math.round(s) + 's';

  // ---------------- Dungeon Entry ----------------
  let sel = { mode: 'normal', diff: 'normal', mods: [] };
  ui.register('dungeonEntry', { title: 'win.dungeonEntry', w: 640, pause: true, build(body, _, arg) {
    body.style.cssText += ';max-height:calc(76 * var(--uvh));overflow-y:auto'; if (!arg || !arg.map) { body.append(h('p', { class: 'dim', text: T('entry.none') })); return () => { }; } const def = getGameData().MAP_BY_ID[arg.map]; const f = g.char.flags || {}; sel = { ...sel, mods: [] };
    const render = () => {
      body.innerHTML = ''; const lvl = g.char.lvl; const run = DG.buildRun({ mapId: def.id, mode: sel.mode, diff: sel.diff, mods: sel.mods, season: g.ladderSeason?.() || 0 }, def), v = DG.validateRun(run, def, lvl);
      const boss = def.boss && getGameData().BOSS_BY_ID[def.boss]; const hz = HAZARDS[def.hazard];
      body.append(h('div', { class: 'ds-meter', text: `${N(def.name)} — ${T('entry.rec')} ${def.lvl[0]}-${def.lvl[1]} · ${T('entry.you')} Lv ${lvl}` }));
      if (boss) body.append(h('p', { class: 'dim', text: `${T('entry.boss')}: ${N(boss.name)} (Lv ${boss.lvl})` }));
      if (hz) body.append(h('p', { style: { color: hz.color }, text: `${T('entry.hazard')}: ${N(hz.name)} — ${N(hz.desc)}` }));
      const rules = DG.rulesFor(def.id); body.append(h('h4', { text: T('entry.rules') })); if (!rules.length) body.append(h('p', { class: 'dim', text: T('entry.none') })); for (const r of rules) body.append(h('p', { style: { color: '#c8a0ff' }, text: `${N(r.name)}: ${N(r.desc)}` }));
      body.append(h('h4', { text: T('entry.mode') })); const mrow = h('div', { class: 'ds-row', style: { flexWrap: 'wrap' } });
      for (const id of DG.MODE_IDS) { const m = DG.DUNGEON_MODES[id]; mrow.append(h('button', { class: 'ds-btn sm' + (sel.mode === id ? ' on' : ''), id: 'dm-' + id, title: N(m.desc), text: N(m.name), onclick: () => { sel.mode = id; render(); } })); }
      body.append(mrow, h('p', { class: 'dim', text: N(DG.DUNGEON_MODES[sel.mode].desc) }));
      body.append(h('h4', { text: T('entry.diff') })); const drow = h('div', { class: 'ds-row' });
      for (const d of DG.DIFFICULTIES) { const r2 = DG.validateRun(DG.buildRun({ mapId: def.id, mode: sel.mode, diff: d.id, mods: [] }, def), def, lvl); drow.append(h('button', { class: 'ds-btn sm' + (sel.diff === d.id ? ' on' : ''), id: 'dd-' + d.id, style: { borderColor: d.color, color: d.color }, disabled: !r2.ok, text: N(d.name) + (r2.ok ? '' : ' (' + T('entry.reqLvl', { n: (r2.reasons[0] || '').split(':')[1] }) + ')'), onclick: () => { sel.diff = d.id; sel.mods = sel.mods.slice(0, d.maxMods); render(); } })); }
      body.append(drow); const dd = DG.DIFF_BY_ID[sel.diff]; if (dd.tier) body.append(h('p', { class: 'dim', text: `${T('entry.affixes')}: ${run.affixes.map(a => N(DG.BOSS_AFFIXES[a].name)).join(', ') || T('entry.none')}` }));
      body.append(h('h4', { text: `${T('entry.mods')} (${T('entry.maxMods', { n: dd.maxMods })})` })); const forced = DG.DUNGEON_MODES[sel.mode].forceMods || [], seas = DG.DUNGEON_MODES[sel.mode].seasonal ? DG.seasonalMods(g.ladderSeason?.() || 0) : [];
      const grid = h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '4px' } });
      for (const id of DG.MODIFIER_IDS) { const m = DG.MODIFIERS[id], fx = forced.includes(id) || seas.includes(id), on = fx || sel.mods.includes(id); grid.append(h('button', { class: 'ds-btn sm' + (on ? ' on' : ''), disabled: fx, title: N(m.desc), id: 'mod-' + id, text: `${N(m.name)} +${Math.round(m.reward * 100)}%${fx ? ' (' + T('entry.forced') + ')' : ''}`, onclick: () => { if (on) sel.mods = sel.mods.filter(x => x !== id); else if (sel.mods.length < dd.maxMods) sel.mods.push(id); render(); } })); }
      body.append(grid); for (const id of run.mods) body.append(h('div', { class: 'dim', text: `• ${N(DG.MODIFIERS[id].name)}: ${N(DG.MODIFIERS[id].desc)}` }));
      body.append(h('h4', { text: T('entry.monsterBuff') }), h('p', { text: `${T('entry.hp')} x${run.mul.hp.toFixed(2)} · ${T('entry.atk')} x${run.mul.atk.toFixed(2)} · ${T('entry.reward')} x${run.mul.reward.toFixed(2)}${run.timeLimit ? ' · ' + T('entry.timeLimit') + ' ' + fmt(run.timeLimit) : ''}` }));
      const best = (f.dgBest || {})[def.id + ':' + sel.mode + ':' + sel.diff]; if (best) body.append(h('p', { class: 'dim', text: `${T('entry.best')}: ${fmt(best)}` })); const eb = (f.endlessBest || {})[def.id]; if (eb) body.append(h('p', { class: 'dim', text: `${T('entry.endlessBest')}: ${eb}` }));
      for (const w of v.warnings) body.append(h('p', { style: { color: '#ff9a4a' }, text: T(w.startsWith('under') ? 'entry.warnUnder' : 'entry.warnNoPotion') }));
      ui.c2?.entryGraph?.(body, def);
      body.append(h('div', { class: 'ds-row', style: { position: 'sticky', bottom: '0', background: '#191919', padding: '6px 0' } }, h('button', { class: 'ds-btn big', id: 'dg-enter', disabled: !v.ok, text: T('entry.enter'), onclick: () => { ui.close('dungeonEntry'); g.enterDungeon(def.id, { mode: sel.mode, diff: sel.diff, mods: sel.mods.filter(m => !forced.includes(m) && !seas.includes(m)) }); } }), h('button', { class: 'ds-btn', text: T('entry.cancel'), onclick: () => ui.close('dungeonEntry') })));
    }; render(); return render; } });

  // ---------------- results ----------------
  ui.register('bossResult', { title: 'win.bossResult', w: 540, build(body, _, r) {
    body.style.cssText += ';max-height:calc(76 * var(--uvh));overflow-y:auto'; if (!r) { body.append(h('p', { class: 'dim', text: T('board.noRecord') })); return () => { }; } const gc = BR.GRADE_COLOR[r.grade];
    body.append(h('h3', { text: N(r.bossName) }), h('div', { class: 'ds-meter', style: { color: gc, fontSize: '22px' }, text: `${T('res.grade')} ${r.grade} · ${T('res.score')} ${r.score}` }),
      h('p', { text: `${T('res.time')} ${fmt(r.time)} (${T('res.par')} ${fmt(r.par)}) · ${T('res.speed')} ${r.parts.speed} · ${T('res.surv')} ${r.parts.surv} · ${T('res.mech')} ${r.parts.mech}` }),
      h('p', { class: 'dim', text: `${T('res.taken')} ${r.taken} · ${T('res.perfect')} ${r.perfect} · ${T('res.parts')} ${r.partsBroken}${r.noHit ? ' · ' + T('res.noHit') : ''}` }));
    if (r.first) body.append(h('p', { style: { color: '#ffd84a' }, text: `${T('res.firstKill')}: ◈ ${r.firstGold || 0}` })); if (r.imp?.newTime && !r.first) body.append(h('p', { style: { color: '#9f9' }, text: T('res.newBest') }));
    body.append(h('h4', { text: T('res.contrib') }));
    for (const p of r.participants) body.append(h('div', { class: 'attr-row' }, h('b', { text: (p.id === r.mvp ? '★ ' : '') + p.name }), h('span', { text: `${T('res.dmg')} ${Math.round(p.dmg)} · ${T('res.heal')} ${Math.round(p.heal)} · ${T('res.mech')} ${p.mech}` }), h('b', { text: p.contrib + '%' })));
    body.append(h('p', { class: 'dim', text: `${T('res.mvp')}: ${(r.participants[0] || {}).name || '-'}` }));
    const book = (g.char.flags.bossRecords || {})[r.bossId]; const board = BR.speedBoard(r.bossId, g.ladderSeason?.() || 0, r.par, book?.bestTime || 0, g.char.name);
    body.append(h('h4', { text: T('res.board') })); for (const row of board.slice(0, 6).concat(board.find(x => x.me && x.rank > 6) ? [board.find(x => x.me)] : [])) body.append(h('div', { class: 'attr-row', style: row.me ? { color: '#ffd84a' } : {} }, h('span', { text: '#' + row.rank }), h('span', { text: row.me ? T('board.you') + ' (' + row.name + ')' : row.name }), h('b', { text: fmt(row.time) })));
    body.append(h('button', { class: 'ds-btn', text: T('res.close'), onclick: () => ui.close('bossResult') })); return () => { }; } });
  ui.register('dungeonResult', { title: 'win.dungeonResult', w: 420, build(body, _, r) {
    if (!r) { body.append(h('p', { class: 'dim', text: T('board.noRecord') })); return () => { }; }
    const def = getGameData().MAP_BY_ID[r.mapId];
    body.append(...[h('h3', { text: N(def.name) }), h('p', { style: { color: r.color }, text: `${N(DG.DUNGEON_MODES[r.mode].name)} · ${N(DG.DIFF_BY_ID[r.diff].name)}` }), h('p', { text: `${T('res.time')} ${fmt(r.time)}${r.newBest ? ' — ' + T('res.newBest') : ''}` }),
      h('p', { text: `${T('res.gold')} +${r.gold} · ${T('res.chests')} ${r.chests} · ${T('entry.reward')} x${r.rewardMul.toFixed(2)}` }), r.deaths ? h('p', { class: 'dim', text: `${T('res.deaths')} ${r.deaths}` }) : null, r.secret ? h('p', { style: { color: '#c8a0ff' }, text: T('res.secret') }) : null,
      h('button', { class: 'ds-btn', text: T('res.close'), onclick: () => ui.close('dungeonResult') })].filter(Boolean)); return () => { }; } });

  // ---------------- Boss challenge ----------------
  let cs = { tier: 0, boss: null, mode: 'replay', random: false, noPotion: false, noSin: false };
  ui.register('bossChallenge', { title: 'win.bossChallenge', w: 700, build(body) {
    body.style.cssText += ';max-height:calc(76 * var(--uvh));overflow-y:auto'; const D = getGameData(), book = g.char.flags.bossRecords || {}, cb = g.char.flags.challengeRecords || {};
    const render = () => {
      body.innerHTML = ''; const list = (D.BOSSES || []).filter(b => !b.unique || book[b.id]).sort((a, b) => a.lvl - b.lvl); if (!list.length) { body.append(h('p', { class: 'dim', text: T('board.noRecord') })); return; } if (!cs.boss || !list.find(b => b.id === cs.boss)) cs.boss = (list.find(b => book[b.id]) || list[0]).id;
      const bd = D.BOSS_BY_ID[cs.boss], rec = book[cs.boss]; body.append(h('p', { class: 'dim', text: T('bc.anti') + ' ' + T('bc.replayLeft', { n: Math.max(0, 5 - g.dailyReplays()) }) }));
      const wrap = h('div', { style: { display: 'flex', gap: '12px', alignItems: 'flex-start' } }), left = h('div', { style: { flex: '1', maxHeight: '340px', overflowY: 'auto' } }), right = h('div', { style: { flex: '1' } });
      left.append(h('h4', { text: T('bc.pick') })); for (const b of list) { const k = book[b.id]; left.append(h('button', { class: 'ds-btn sm' + (cs.boss === b.id ? ' on' : ''), style: { display: 'block', width: '100%', textAlign: 'left', opacity: k ? 1 : 0.55 }, id: 'bc-' + b.id, text: `${N(b.name)} (Lv ${b.lvl}) ${k ? '· ' + k.bestGrade + ' · ' + fmt(k.bestTime) : '· ' + T('bc.locked')}`, onclick: () => { cs.boss = b.id; render(); } })); }
      right.append(h('h4', { text: `${N(bd.name)} · Lv ${bd.lvl}` }), h('p', { class: 'dim', text: rec ? `${T('bc.kills')} ${rec.kills} · ${T('bc.bestTime')} ${fmt(rec.bestTime)} · ${T('res.grade')} ${rec.bestGrade}${rec.noHit ? ' · ' + T('res.noHit') : ''}` : T('bc.locked') }));
      right.append(h('h4', { text: T('bc.mode') })); const modes = ['replay', ...BC.CHALLENGE_IDS];
      for (const m of modes) right.append(h('button', { class: 'ds-btn sm' + (cs.mode === m ? ' on' : ''), id: 'bcm-' + m, text: m === 'replay' ? T('bc.replay') : N(BC.CHALLENGE_MODES[m].name), title: m === 'replay' ? T('bc.anti') : N(BC.CHALLENGE_MODES[m].desc), onclick: () => { cs.mode = m; render(); } }));
      right.append(h('p', { class: 'dim', text: cs.mode === 'replay' ? T('bc.anti') : N(BC.CHALLENGE_MODES[cs.mode].desc) }));
      if (cs.mode !== 'replay') { for (const [k, key] of [['random', 'bc.random'], ['noPotion', 'bc.noPotion'], ['noSin', 'bc.noSin']]) right.append(h('label', { style: { display: 'block' } }, h('input', { type: 'checkbox', checked: cs[k], onchange: e => { cs[k] = e.target.checked; } }), ' ' + T(key)));
        const r = cb[(cs.mode) + ':' + cs.boss]; if (r) right.append(h('p', { class: 'dim', text: `${T('bc.records')}: ${r.wins}/${r.runs}${r.bestTime ? ' · ' + T('bc.bestTime') + ' ' + fmt(r.bestTime) : ''}${r.bestKills ? ' · ' + T('bc.bestKills') + ' ' + r.bestKills : ''}` })); }
      { const need = [0, 1, 3, 6], kills = rec?.kills || 0, TI = BOSS_TIERS; if (TI.length) { right.append(h('h4', { text: T('bc.tier') })); const row = h('div', { class: 'ds-row' });
        TI.forEach((tr, i) => { const lock = kills < need[i]; row.append(h('button', { class: 'ds-btn sm' + (cs.tier === i ? ' on' : ''), id: 'bct-' + i, disabled: lock, style: tr.tint ? { color: tr.tint } : {}, text: N(tr.name), title: lock ? T('bc.tierLocked', { n: need[i] }) : '', onclick: () => { cs.tier = i; render(); } })); });
        if (kills < need[cs.tier]) cs.tier = 0; const tr = TI[cs.tier]; right.append(row, h('p', { class: 'dim', id: 'bc-tier-info', text: T('bc.tierInfo', { hp: tr.hp, atk: tr.atk, af: tr.affixes, dm: tr.dropMult }) })); } }
      right.append(h('button', { class: 'ds-btn big', id: 'bc-start', disabled: !rec, text: T('bc.start'), onclick: () => { ui.close('bossChallenge'); const restrict = [cs.noPotion && 'noPotion', cs.noSin && 'noSin'].filter(Boolean); g.startBossArena(cs.boss, cs.mode, { random: cs.random, restrict, tier: cs.tier }); } }));
      wrap.append(left, right); body.append(wrap);
    }; render(); return render; } });

  // ---------------- Leaderboards ----------------
  let bt = { kind: 'arena', val: null };
  ui.register('boards', { title: 'win.boards', w: 640, build(body) {
    body.style.cssText += ';max-height:calc(76 * var(--uvh));overflow-y:auto'; const render = () => {
      body.innerHTML = ''; const c = g.char, f = c.flags || {}, day = g.ladderDay(), season = LD.seasonOf(day), dis = LD.dayInSeason(day), D = getGameData();
      const kinds = ['arena', 'class', 'sin', 'power', 'damage', 'boss', 'endless']; body.append(h('div', { class: 'ds-row', style: { flexWrap: 'wrap' } }, ...kinds.map(k => h('button', { class: 'ds-btn sm' + (bt.kind === k ? ' on' : ''), id: 'bd-' + k, text: T('board.' + k), onclick: () => { bt = { kind: k, val: null }; render(); } }))));
      let rows = [], unit = '', sub = null; const p = g.player; const me = (v, extra) => ({ name: c.name, value: v, ...extra });
      if (bt.kind === 'arena') rows = LD.withPlayer(LD.leaderboard(season, dis, 20), c.name, g.arenaRating()).rows.map(r => ({ ...r, value: r.rating }));
      else if (bt.kind === 'class' || bt.kind === 'sin') { const opts = bt.kind === 'class' ? LD.BOARD_CLASSES : LD.BOARD_SINS; bt.val = bt.val || (bt.kind === 'class' ? c.cls : c.sin); sub = h('div', { class: 'ds-row', style: { flexWrap: 'wrap' } }, ...opts.map(o => h('button', { class: 'ds-btn sm' + (bt.val === o ? ' on' : ''), text: bt.kind === 'class' ? N(D.CLASS_DEFS[o].name) : N(D.SIN_DEFS[o].name), onclick: () => { bt.val = o; render(); } })));
        rows = LD.groupBoard(bt.kind, bt.val, season, dis, (bt.kind === 'class' ? c.cls : c.sin) === bt.val ? me(g.arenaRating()) : null); unit = ' ' + T('arena.rating'); }
      else if (bt.kind === 'power') rows = LD.powerBoard(season, dis, me(LD.combatPower(p.stats || {}, c.lvl)));
      else if (bt.kind === 'damage') rows = LD.damageBoard(season, dis, me(f.bestHit || 0));
      else if (bt.kind === 'boss') { const list = (D.BOSSES || []).filter(b => (f.bossRecords || {})[b.id]); if (!list.length) rows = []; else { bt.val = bt.val && list.find(b => b.id === bt.val) ? bt.val : list[0].id; sub = h('div', { class: 'ds-row', style: { flexWrap: 'wrap' } }, ...list.map(b => h('button', { class: 'ds-btn sm' + (bt.val === b.id ? ' on' : ''), text: N(b.name), onclick: () => { bt.val = b.id; render(); } }))); const b = D.BOSS_BY_ID[bt.val]; rows = LD.bossSpeedBoard(bt.val, season, BR.parTime(b), f.bossRecords[bt.val].bestTime, c.name).map(r => ({ ...r, value: r.time, time: true })); } }
      else if (bt.kind === 'endless') { const eb = f.endlessBest || {}, ids = D.MAPS.filter(m => m.kind === 'dungeon').map(m => m.id); rows = ids.map(id => ({ id, name: N(D.MAP_BY_ID[id].name), value: eb[id] || 0 })).sort((a, b) => b.value - a.value).map((r, i) => ({ ...r, rank: i + 1, me: true })); }
      if (sub) body.append(sub); if (!rows.length) body.append(h('p', { class: 'dim', text: T('board.noRecord') }));
      for (const r of rows.slice(0, 20)) body.append(h('div', { class: 'attr-row', style: r.me && bt.kind !== 'endless' ? { color: '#ffd84a', fontWeight: 'bold' } : {} }, h('span', { text: '#' + r.rank }), h('span', { text: r.me && bt.kind !== 'endless' ? T('board.you') + ' (' + r.name + ')' : r.name + (r.cls ? ' · ' + r.cls : '') }), h('b', { text: (r.time ? fmt(r.value) : Math.round(r.value)) + unit })));
    }; render(); return render; } });
}
