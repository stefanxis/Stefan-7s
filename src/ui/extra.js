// Ascension window: Paragon point allocation + Sin Awakening.
import { h } from './core.js';
import { getGameData } from '../systems/data.js';
import { AWAKEN_REQ } from '../game/sinplus.js';
import { paragonBonus } from '../systems/stats.js';
import { TIERS } from '../systems/ladder.js';

const PSTATS = ['hp', 'atk', 'matk', 'def', 'mdef', 'crit', 'critDmg', 'cdr'];
export function installExtra(ui) {
  const g = ui.g; let tab = 'paragon';
  ui.register('ascension', { title: 'win.ascension', w: 560, build(body) {
    const render = () => {
      body.innerHTML = ''; const c = g.char; if (!c) return; ui.c2?.ascSummary?.(body);
      if (c.flags?.ending) body.append(h('button', { class: 'ds-btn sm', id: 'asc-ending', text: '★ ' + (g.lang === 'th' ? 'ดูตอนจบอีกครั้ง' : 'Replay ending'), onclick: () => ui.show('ending', { sin: c.sin, hidden: !!c.flags.endings?.[c.sin]?.hidden }) }));
      body.append(h('div', { class: 'ds-tabs' }, ...['paragon', 'awaken', 'prestige'].map(k => h('button', { class: 'ds-tab' + (tab === k ? ' on' : ''), text: ui.t('asc.' + k), onclick: () => { tab = k; render(); } }))));
      if (tab === 'paragon') {
        const pg = c.paragon || { lvl: 0, points: 0, alloc: {} };
        body.append(h('div', { class: 'ds-meter', text: `${ui.t('asc.paragonLvl')} ${pg.lvl} · ${ui.t('asc.points')}: ${pg.points}` }));
        if (c.lvl < 100) body.append(h('p', { class: 'dim', text: ui.t('asc.needCap') }));
        const grid = h('div', { class: 'attr-grid' });
        for (const k of PSTATS) { const v = pg.alloc[k] || 0, b = paragonBonus({ [k]: v })[k] || 0; const shown = (k === 'crit' || k === 'critDmg' || k === 'cdr') ? (b * 100).toFixed(1) + '%' : '+' + b;
          grid.append(h('div', { class: 'attr-row' }, h('span', { class: 'attr-name', text: ui.t('stat.' + k) }), h('b', { text: `${v} (${shown})` }),
            h('button', { class: 'ds-btn sm', text: '+1', disabled: pg.points < 1, onclick: () => { g.allocParagon(k, 1); render(); } }), h('button', { class: 'ds-btn sm', text: '+10', disabled: pg.points < 1, onclick: () => { g.allocParagon(k, 10); render(); } }))); }
        body.append(grid, h('button', { class: 'ds-btn', text: `${ui.t('asc.reset')} (◈ ${500 * Math.max(1, pg.lvl)})`, onclick: () => { if (!g.resetParagon()) ui.toast(ui.t('ui.noGold') || 'Not enough gold', 'bad'); render(); } }));
      } else if (tab === 'prestige') {
        const pi = g.prestigeInfo();
        body.append(h('div', { class: 'ds-meter', text: `${ui.t('prestige.tier')} ${pi.n} · ${ui.t('prestige.bonus')} +${(pi.bonus * 100).toFixed(1)}% · ${ui.t('prestige.next')} +${(pi.next * 100).toFixed(1)}%` }), h('p', { text: ui.t('prestige.desc') }),
          h('p', { class: 'dim', text: ui.t('prestige.need', { lvl: 100, n: pi.need, p: pi.paragon }) }),
          h('button', { class: 'ds-btn big', id: 'prestige-do', text: ui.t('prestige.do'), disabled: !pi.can, onclick: () => ui.confirm(ui.t('prestige.confirm'), () => { g.doPrestige(); render(); }, { danger: true }) }));
      } else {
        const sd = getGameData().SIN_DEFS[c.sin];
        body.append(h('div', { class: 'sin-head', style: { borderColor: sd?.color } }, h('b', { text: ui.name(sd?.name) }), h('span', { text: ' — ' + ui.t(c.awakened ? 'asc.awakenedOn' : 'asc.awakenedOff') })),
          h('p', { text: ui.t('asc.awakenDesc') }), h('p', { class: 'dim', text: `${ui.t('asc.req')}: ${ui.t('ui.sinLevel')} ${AWAKEN_REQ.sinLvl} (${c.sinLvl}) · ◈ ${AWAKEN_REQ.gold} (${c.gold})` }),
          h('p', { text: ui.t('asc.resDesc') }),
          h('button', { class: 'ds-btn', text: ui.t('asc.doAwaken'), disabled: !g.canAwaken(), onclick: () => { g.awaken(); render(); } }));
      }
    }; render(); return render; } });
  ui.register('arena', { title: 'win.arena', w: 520, build(body) {
    const c = g.char, f = c.flags || {};
    body.append(h('div', { class: 'ds-meter', text: `${ui.t('arena.rating')}: ${g.arenaRating()} · ${ui.t('arena.bestWave')}: ${f.arenaBestWave || 0}` }), h('p', { class: 'dim', text: ui.t('arena.note') }));
    for (const m of ['duel', 'tournament', 'team', 'survival']) body.append(h('div', { class: 'ds-row' }, h('button', { class: 'ds-btn big', text: ui.t('arena.' + m), onclick: () => g.startArena(m) }), h('span', { class: 'dim', text: ui.t('arena.' + m + 'Desc') })));
    const ao = g.arenaOpts();
    body.append(h('h4', { text: ui.t('arena.diff') }), h('div', { class: 'ds-row' }, ...['easy', 'normal', 'hard'].map(d => h('button', { class: 'ds-btn sm' + (ao.diff === d ? ' on' : ''), id: 'ad-' + d, text: ui.t('arena.diff.' + d), onclick: () => { ao.diff = d; ui.close('arena'); ui.show('arena'); } }))),
      h('h4', { text: ui.t('arena.rules') }), ...[['noPotions', 'arena.rule.noPotions'], ['noSin', 'arena.rule.noSin'], ['lowHp', 'arena.rule.lowHp']].map(([k, key]) => h('label', { style: { display: 'block' } }, h('input', { type: 'checkbox', id: 'ar-' + k, checked: ao[k], onchange: e => { ao[k] = e.target.checked; } }), ' ' + ui.t(key))), h('p', { class: 'dim', text: ui.t('arena.ratingNote') }));
    { const live = !!(g.sim && g.sim.raid); body.append(h('div', { class: 'ds-row' }, h('button', { class: 'ds-btn big', id: 'am-raid', disabled: !live, text: ui.t('arena.raid') + (live ? ' :swords:' : ''), onclick: () => g.startArena('raid') }), h('span', { class: 'dim', text: ui.t('arena.raidDesc') }))); }
    for (const m of ['dummy', 'guildwar']) body.append(h('div', { class: 'ds-row' }, h('button', { class: 'ds-btn big', id: 'am-' + m, text: ui.t('arena.' + m), onclick: () => g.startArena(m) }), h('span', { class: 'dim', text: ui.t('arena.' + m + 'Desc') })));
    body.append(h('div', { class: 'ds-row' }, h('button', { class: 'ds-btn big', id: 'am-boss', text: ui.t('win.bossChallenge'), onclick: () => { ui.close('arena'); ui.show('bossChallenge'); } }), h('button', { class: 'ds-btn big', id: 'am-boards', text: ui.t('arena.boards'), onclick: () => ui.show('boards') })));
    body.append(h('div', { class: 'ds-row' }, h('button', { class: 'ds-btn big', text: ui.t('arena.ladder'), onclick: () => ui.show('ladder') }), h('span', { class: 'dim', text: ui.t('ladder.hotkey') })));
    return () => { }; } });
  ui.register('ladder', { title: 'win.ladder', w: 600, build(body) {
    const render = () => {
      body.innerHTML = ''; if (!g.char) return; const st = g.ladderState(), T = st.tier, tn = k => ui.t('tier.' + k);
      body.append(h('div', { class: 'ds-meter', style: { color: T.color }, text: `${tn(T.id)} · ${ui.t('arena.rating')} ${st.rating} · ${ui.t('ladder.rank')} #${st.board.rank} · ${ui.t('ladder.season')} ${st.season + 1} (${ui.t('ladder.day')} ${st.day + 1}/30) · ${st.rec.w}${ui.t('ladder.win')} ${st.rec.l}${ui.t('ladder.loss')}` }));
      const fill = h('div', { class: 'ds-bar-fill', style: { width: Math.round(T.progress * 100) + '%', background: T.color } });
      body.append(h('div', { class: 'ds-bar big' }, fill, h('div', { class: 'ds-bar-text', text: T.next ? `${st.rating} / ${T.nextMin} — ${T.toNext} ${ui.t('ladder.toNext')} ${tn(T.next)}` : ui.t('ladder.maxTier') })));
      const cols = h('div', { style: { display: 'flex', gap: '12px', alignItems: 'flex-start' } }), left = h('div', { style: { flex: '1' } }), right = h('div', { style: { flex: '1' } });
      left.append(h('h4', { text: ui.t('ladder.history') })); if (!st.history.length) left.append(h('p', { class: 'dim', text: ui.t('ladder.noHistory') }));
      for (const e of st.history) left.append(h('div', { class: 'attr-row' }, h('b', { style: { color: e.win ? '#7fd05a' : '#ff6a6a' }, text: ui.t(e.win ? 'ladder.win' : 'ladder.loss') }), h('span', { text: ui.t('mode.' + e.mode) }), h('span', { text: `${e.delta >= 0 ? '+' : ''}${e.delta} → ${e.rating}` })));
      left.append(h('h4', { text: ui.t('ladder.rewards') }));
      for (const c of st.claims) left.append(h('div', { class: 'attr-row' }, h('span', { style: { color: TIERS[c.idx].color }, text: tn(c.id) }), h('span', { class: 'dim', text: '◈ ' + c.reward.gold + (c.reward.items.length ? ' +' + c.reward.items.length : '') }), h('button', { class: 'ds-btn sm', text: ui.t(c.claimed ? 'ladder.claimedBtn' : 'ladder.claim'), disabled: c.claimed, onclick: () => { g.claimLadderReward(c.idx); render(); } })));
      right.append(h('h4', { text: ui.t('ladder.leaderboard') }));
      for (const r of st.board.rows.slice(0, 12).concat(st.board.rank > 12 ? [st.board.rows[st.board.rank - 1]] : [])) right.append(h('div', { class: 'attr-row', style: r.me ? { color: '#ffd84a', fontWeight: 'bold' } : {} }, h('span', { text: '#' + r.rank }), h('span', { text: r.me ? ui.t('ladder.you') + ' (' + r.name + ')' : r.name }), h('b', { text: r.rating })));
      cols.append(left, right); body.append(cols);
    }; render(); return render; } });
  ui.register('arenaResult', { title: 'win.arenaResult', w: 420, pause: true, build(body, _, a) {
    body.append(...[h('h3', { text: ui.t(a.win ? 'arena.victory' : 'arena.defeat') }), h('p', { text: `${ui.t('arena.' + a.mode)} — ${ui.t('arena.cleared')}: ${a.mode === 'survival' ? Math.max(0, a.wave - 1) : a.won}` }),
      a.ratingDelta != null ? h('p', { text: `${ui.t('arena.rating')}: ${g.arenaRating()} (${a.ratingDelta >= 0 ? '+' : ''}${a.ratingDelta})` }) : null, h('p', { text: '◈ +' + a.reward }), (a.tokens != null && a.mode !== 'boss') || a.tokens ? h('p', { class: 'arena-tokens', text: `${ui.t('bc.tokens')}: +${a.tokens || 0}${' (' + (g.wpMeta?.()?.wallet?.arena ?? 0) + ')'}` }) : null, a.summary ? h('p', { class: 'dim', text: a.summary }) : null,
      h('div', { class: 'ds-row' }, h('button', { class: 'ds-btn', text: ui.t('arena.again'), onclick: () => { ui.close('arenaResult'); g.startArena(a.mode); } }), h('button', { class: 'ds-btn', text: ui.t('arena.leave'), onclick: () => { ui.close('arenaResult'); g.loadMap('town', ARENA_ID); } }))].filter(Boolean));
    return () => { }; }, onClose() { if (g.player?.dead && g.state === 'play') g.respawn('town'); } });
}
const ARENA_ID = 'colosseum_of_sins';
