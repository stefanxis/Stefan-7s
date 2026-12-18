// WP4 UI: login rewards, hunter board, token shops, world news, titles, tracker overlay. Registered from installTown(ui).
import { h, RCOL } from './core.js';
import { getGameData } from '../systems/data.js';
import { TOKEN_SHOPS, buyFromTokenShop, walletOf } from '../systems/economy.js';
import { makeInstance } from '../systems/loot.js';
import * as R from '../systems/rewards.js';
import { masteryProgress } from '../systems/crafting.js';
import { EVENT_GAMEPLAY } from '../systems/aisim.js';
import { nowMs } from '../game/wp4.js';

export function installRewardsUI(ui) {
  const g = ui.g, D = () => getGameData(); const T = (k, v) => ui.t('wp.' + k, v); const me = () => g.wpMeta();
  const bar = (frac, color = '#c9a24a', w = '100%') => h('div', { style: { width: w, height: '8px', background: '#1b1b1b', border: '1px solid #3e3e3e', borderRadius: '2px', overflow: 'hidden' } }, h('div', { style: { width: Math.round(Math.max(0, Math.min(1, frac)) * 100) + '%', height: '100%', background: color } }));
  const itemName = id => ui.name((D().ITEM_BY_ID[id] || {}).name) || id;
  const rewardText = r => [r.gold ? '◈' + r.gold : '', ...(r.items || []).map(i => itemName(i.id) + ' x' + (i.qty || 1)), r.arena ? T('arena') + ' +' + r.arena : '', r.hunter ? T('marks') + ' +' + r.hunter : ''].filter(Boolean).join(' · ');
  const wallet = () => { const w = walletOf(me()); return h('span', { class: 'ds-meter', text: `${T('arena')} ${w.arena} · ${T('marks')} ${w.hunter}` }); };

  // ---- login rewards ----
  ui.register('login', { title: 'wp.login', w: 620, build(body) {
    const render = () => { body.innerHTML = ''; const st = R.loginStatus(me(), nowMs(g), g.char.lvl);
      body.append(h('div', { class: 'ds-row wrap' }, h('b', { text: `${T('streak')}: ${st.streak}` }), h('span', { class: 'hint', text: `${T('totalDays')}: ${st.total}` })));
      if (st.tampered) body.append(h('p', { class: 'tip-line bad', id: 'login-tamper', text: T('clockTamper') }));
      // compact layout: reward line + claim button come first so the button is visible without scrolling on short screens
      body.append(h('div', { class: 'tip-line', text: T('today') + ': ' + rewardText(st.preview) }));
      body.append(h('button', { class: 'ds-btn gold big', id: 'login-claim', text: st.canClaim ? T('claimToday') : st.tampered ? T('locked') : T('claimedToday'), disabled: !st.canClaim, onclick: () => { const r = R.claimLogin(me(), nowMs(g), g.char.lvl); if (r.ok) { g.wpGrant(r.reward, T('loginClaimed') + ': ' + rewardText(r.reward)); g.fx('ui/confetti', g.player.x, g.player.y - 10); } else ui.toast(T('locked'), 'bad'); render(); } }));
      const cyc = st.nextCycle; const grid = h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(7,1fr)', gap: '4px', margin: '8px 0' } });
      for (let d = 1; d <= 28; d++) { const done = d < cyc || (!st.canClaim && d === cyc); const cur = d === cyc; const bonus = d % 7 === 0; grid.append(h('div', { style: { padding: '6px 2px', textAlign: 'center', border: '1px solid ' + (cur ? '#ffd84a' : '#3e3e3e'), background: done ? '#2a3a1c' : cur ? '#3a2a10' : '#151515', borderRadius: '3px', fontSize: '11px' } }, h('div', { text: (d === 28 ? '★ ' : bonus ? '◆ ' : '') + d }), h('div', { text: done ? ':check:' : '' }))); }
      body.append(grid, h('div', { class: 'hint', text: T('loginLegend') }));
      const ms = h('div', { class: 'tip-line' }); R.LOGIN_MILESTONES.forEach(m => ms.append(h('div', { text: `${m.total} ${T('days')}: ◈${m.gold} + ${m.items.map(i => itemName(i.id) + ' x' + i.qty).join(', ')} ${st.total >= m.total ? ':check:' : ''}` }))); body.append(ms);
    }; render(); return render; } });

  // Auto popup: only when idle in town/field with nothing else open; at most once per claimable state per session (never re-opens after being closed).
  let loginPoll = 0, loginSeen = '', lastPos = null, idleSince = 0;
  ui.autoLogin = () => {
    if (loginPoll) return;
    loginPoll = setInterval(() => { try {
      if (g.state !== 'play' || !g.char || !g.player) return;
      const now = performance.now(), p = g.player; if (!lastPos || Math.abs(lastPos.x - p.x) > 1 || Math.abs(lastPos.y - p.y) > 1) { lastPos = { x: p.x, y: p.y }; idleSince = now; }
      if (now - idleSince < 1500) return;
      if (g.char.flags?.tutorial === 'pending' || ui.blocking || g.mapDef?.kind === 'dungeon' || g.mapDef?.kind === 'arena' || g.arena || g.run || (g.boss && !g.boss.dead) || g.inCombat?.() || g.travelling || g.paused) return;
      const st = R.loginStatus(me(), nowMs(g), g.char.lvl); if (!st.canClaim && !st.tampered) return;
      const key = (g.char.name || '') + '|' + st.nextCycle + '|' + st.total + '|' + (st.tampered ? 1 : 0); if (key === loginSeen) return;
      loginSeen = key; ui.show('login');
    } catch (e) { } }, 700);
  };

  // ---- token shops ----
  ui.register('tokens', { title: 'wp.tokenShop', w: 640, build(body, _, arg) {
    const shop = (arg && arg.shop) || 'arena';
    const render = () => { body.innerHTML = ''; const sh = TOKEN_SHOPS[shop]; const w = walletOf(me());
      body.append(h('h4', { text: ui.name(sh.name) }), h('div', { class: 'ds-meter', text: `${T(shop === 'arena' ? 'arena' : 'marks')}: ${w[shop]}` }), h('div', { class: 'hint', text: T(shop === 'arena' ? 'arenaHint' : 'hunterHint') }));
      const list = h('div', { class: 'shop-list' });
      sh.stock.forEach((e, i) => { const b = D().ITEM_BY_ID[e.id]; if (!b) return; const row = h('div', { class: 'shop-row' }, h('div', { class: 'grow' }, h('b', { style: { color: RCOL[b.rarity | 0] }, text: ui.name(b.name) + ' x' + e.qty }), h('small', { text: ui.name(b.desc) })), h('button', { class: 'ds-btn sm', text: e.cost + ' ' + T(shop === 'arena' ? 'arenaShort' : 'marksShort'), disabled: w[shop] < e.cost, onclick: () => { const r = buyFromTokenShop(me(), shop, i, en => { const inst = makeInstance(en.id, en.qty); inst.rarity = b.rarity | 0; inst.lvl = b.lvl || 1; inst.uid = 't' + g.rnd.int(0, 2 ** 30).toString(36); return g.char.inv.add(inst); }); if (r.ok) { ui.toast(T('bought') + ': ' + ui.name(b.name), 'good'); } else ui.toast(T('cant_' + r.reason), 'bad'); render(); ui.refreshAll(); } })); ui.tipOn(row, () => ui.itemTip({ id: e.id, rarity: b.rarity | 0, lvl: b.lvl, qty: e.qty, affixes: [], sockets: [] })); list.append(row); });
      body.append(list); }; render(); return render; } });

  // ---- hunter board (contracts, rank, rivals) ----
  const contractRow = (c, render) => { const st = c.state; const tracked = me().hunt.tracked === c.id; const mapName = c.map ? ui.name(D().MAP_BY_ID[c.map]?.name) : '';
    const row = h('div', { class: 'q-row ' + st, 'data-cid': c.id }, h('div', null, h('b', { text: `[${c.tier}] ${T('kind_' + c.kind)}: ${ui.name(c.name)}` + (c.type === 'kill' || c.type === 'collect' ? ' x' + c.count : '') }), h('div', { class: 'tip-line', text: `${T('reward')}: ◈${c.reward.gold} · ${c.reward.exp} EXP · ${T('marks')} +${c.reward.hunter} · ${T('rankXp')} +${c.reward.rankXp}` }), mapName ? h('div', { class: 'hint', text: T('where') + ': ' + mapName }) : null, st === 'taken' ? h('div', { class: 'tip-line bad', text: T('takenBy') + ' ' + (c.rival || '?') }) : null));
    const right = h('div', { class: 'q-right' }); if (st === 'accepted' || st === 'done') right.append(h('span', { class: 'ds-meter', text: `${c.prog}/${c.count}` }));
    if (st === 'open') right.append(h('button', { class: 'ds-btn sm', text: T('accept'), onclick: () => { const r = R.acceptContract(me(), c.id); if (!r.ok) ui.toast(T('cant_' + r.reason), 'bad'); render(); g.ui.wpTracker?.update?.(); } }));
    if (st === 'accepted') right.append(h('button', { class: 'ds-btn sm', text: tracked ? T('tracked') : T('track'), onclick: () => { me().hunt.tracked = c.id; render(); g.ui.wpTracker?.update?.(); } }), h('button', { class: 'ds-btn sm', text: T('abandon'), onclick: () => { R.abandonContract(me(), c.id); render(); g.ui.wpTracker?.update?.(); } }));
    if (st === 'done') right.append(h('button', { class: 'ds-btn sm gold', text: T('claim'), onclick: () => { const r = R.claimContract(me(), c.id); if (r.ok) { g.char.gold += r.reward.gold; g.gainExp(r.reward.exp); ui.toast(T('contractClaimed'), 'good'); if (r.rankUp) { ui.toast(T('rankUp') + ': ' + r.rankUp, 'good'); g.announce(T('rankUp') + ': ' + r.rankUp, '#7fe0ff'); } g.wpFeed({ type: 'contract', target: c.target }); R.syncTitles(me(), g.qs, D()); } render(); ui.refreshAll(); g.ui.wpTracker?.update?.(); } }));
    row.append(right); return row; };
  const hunterPanel = (host, render) => { const m = me(), H = m.hunt; const rk = R.hunterRank(H.rankXp);
    host.append(h('div', { class: 'ds-row wrap' }, h('b', { text: `${T('hunterRank')}: ${rk.id}` }), h('span', { class: 'hint', text: rk.next ? `${rk.have}/${rk.need} → ${rk.next}` : T('maxRank') }), wallet(), h('span', { class: 'hint', text: `${T('completed')}: ${H.completed}` })), bar(rk.next ? rk.have / rk.need : 1, '#7fe0ff'));
    host.append(h('div', { class: 'ds-row wrap' }, h('button', { class: 'ds-btn sm', text: T('hunterExchange'), onclick: () => ui.show('tokens', { shop: 'hunter' }) }), h('span', { class: 'hint', text: T('rivalHint') })));
    const list = h('div', { class: 'q-list' }); if (!H.list.length) list.append(h('p', { class: 'hint', text: T('noContracts') })); H.list.forEach(c => list.append(contractRow(c, render))); host.append(list); };
  ui.register('hunter', { title: 'wp.hunterBoard', w: 700, build(body) { const render = () => { body.innerHTML = ''; hunterPanel(body, render); }; render(); return render; } });

  // ---- news ----
  const newsPanel = host => { const sim = g.sim; const evs = (sim && sim.events) || []; const items = R.buildNews(sim, D(), 40, t => EVENT_GAMEPLAY[t]?.name);
    const active = h('div', { class: 'ds-panel', style: { padding: '6px', marginBottom: '6px' } }, h('b', { text: T('activeEvents') })); if (!evs.length) active.append(h('div', { class: 'hint', text: T('noEvents') }));
    for (const e of evs) { const gp = EVENT_GAMEPLAY[e.type]; active.append(h('div', { class: 'tip-line', text: `! ${ui.name(gp && gp.name) || e.type}${e.map ? ' @ ' + ui.name(D().MAP_BY_ID[e.map]?.name) : ''}` }), gp && gp.desc ? h('div', { class: 'hint', text: ui.name(gp.desc) }) : null); }
    host.append(active); const legends = (sim && sim.legends || []).map(id => (sim.adventurers || []).find(a => a.id === id)).filter(Boolean);
    if (legends.length) host.append(h('div', { class: 'tip-line', text: T('legends') + ': ' + legends.map(a => (typeof a.name === 'string' ? a.name : a.name?.en) + ' Lv' + a.lvl).join(', ') }));
    const list = h('div', { class: 'q-list' }); if (!items.length) list.append(h('p', { class: 'hint', text: T('noNews') })); items.forEach(n => list.append(h('div', { class: 'q-row' }, h('span', { class: 'hint', text: fmtT(n.t) }), h('span', { text: ' ' + n.icon + ' ' + ui.name(n) })))); host.append(list); };
  const fmtT = t => { const d = Math.floor(t / 86400), hh = Math.floor((t % 86400) / 3600); return `D${d + 1} ${String(hh).padStart(2, '0')}h`; };
  ui.register('news', { title: 'wp.newsBoard', w: 700, build(body) { const render = () => { body.innerHTML = ''; newsPanel(body); }; render(); return render; } });

  // ---- titles ----
  const titlesPanel = (host, render) => { const m = me(); R.syncTitles(m, g.qs, D()); const defs = R.titleDefs(D()); const owned = defs.filter(t => m.titles.owned[t.id]);
    host.append(h('div', { class: 'ds-row wrap' }, h('b', { text: T('title') + ': ' + (m.titles.equipped ? ui.name((defs.find(t => t.id === m.titles.equipped) || {}).name) : T('none')) }), h('button', { class: 'ds-btn sm', text: T('unequip'), disabled: !m.titles.equipped, onclick: () => { R.equipTitle(m, null); g.recalc(); render(); } }), h('span', { class: 'hint', text: `${owned.length}/${defs.length}` })));
    const list = h('div', { class: 'q-list' }); if (!owned.length) list.append(h('p', { class: 'hint', text: T('noTitles') }));
    owned.forEach(t => list.append(h('div', { class: 'q-row' + (m.titles.equipped === t.id ? ' done' : '') }, h('div', null, h('b', { text: ui.name(t.name) }), h('div', { class: 'hint', text: `+${(t.pct * 100).toFixed(1)}% ${t.stat}` })), h('button', { class: 'ds-btn sm', text: m.titles.equipped === t.id ? T('equipped') : T('equip'), disabled: m.titles.equipped === t.id, onclick: () => { R.equipTitle(m, t.id); g.recalc(); render(); ui.refreshAll(); } })))); host.append(list); };
  ui.register('titles', { title: 'wp.titles', w: 560, build(body) { const render = () => { body.innerHTML = ''; titlesPanel(body, render); }; render(); return render; } });

  // ---- periodic quests (daily / weekly / repeatable / world events) ----
  const periodicPanel = (host, render, questRow) => { const q = g.qs; g.wpRotate(false); const cats = [['daily', 'dailyQ'], ['weekly', 'weeklyQ'], ['repeatable', 'repeatQ'], ['dynamic', 'dynamicQ']];
    for (const [cat, key] of cats) { const list = q.quests.filter(d => (d.category === cat) && !q.claimed[d.id] && (cat === 'daily' || cat === 'weekly' ? true : true)); const sec = h('div', null, h('b', { text: T(key) + ' (' + list.length + ')' })); if (!list.length) sec.append(h('div', { class: 'hint', text: T('none') }));
      for (const d of list) sec.append(questRow(d, q.active[d.id] ? (q.isComplete(d.id) ? 'done' : 'active') : 'avail')); host.append(sec); }
    const m = me(); host.append(h('div', { class: 'hint', text: T('resets') + ': ' + untilReset() })); };
  const untilReset = () => { const n = nowMs(g); const left = (R.dayIndex(n) + 1) * R.DAY_MS - n; const hh = Math.floor(left / 3600000), mm = Math.floor((left % 3600000) / 60000); return `${hh}h ${mm}m`; };
  ui.wp = { periodicPanel, hunterPanel, titlesPanel, newsPanel, contractRow, bar };

  // ---- tracker overlay (contract / treasure / target item) ----
  const tr = h('div', { id: 'wp-tracker', style: { position: 'absolute', left: '12px', top: '262px', width: '210px', pointerEvents: 'none', font: '11px sans-serif', color: '#e8e0d0', textShadow: '0 1px 2px #000', display: 'none', zIndex: 5 } }); ui.layer.append(tr);
  const dirOf = (dx, dy) => { const a = Math.atan2(dy, dx); const names = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE']; return names[(Math.round(a / (Math.PI / 4)) + 8) % 8]; };
  ui.wpTracker = { el: tr, update() {
    if (!g.char || !g.qs || g.state !== 'play') { tr.style.display = 'none'; return; } const m = me(); const lines = [];
    const c = m.hunt.list.find(x => x.id === m.hunt.tracked && (x.state === 'accepted' || x.state === 'done')); if (c) lines.push([c.state === 'done' ? '#7fe08f' : '#7fe0ff', `⚑ ${ui.name(c.name)} ${c.prog}/${c.count}` + (c.map && c.state === 'accepted' ? ' · ' + ui.name(D().MAP_BY_ID[c.map]?.name) : '')]);
    const t = m.treasure; if (t) { if (g.mapDef.id !== t.map) lines.push(['#ffd84a', `✦ ${T('treasure')}: ${ui.name(D().MAP_BY_ID[t.map]?.name)}`]); else { const dx = t.x - g.player.x, dy = t.y - g.player.y; lines.push(['#ffd84a', `✦ ${T('treasure')}: ${Math.round(Math.hypot(dx, dy) / 16)}m ${dirOf(dx, dy)}` + (t.dig > 0 ? ` (${Math.round(Math.min(1, t.dig / 2) * 100)}%)` : '')]); } }
    if (m.target.id) lines.push(['#ffb86a', `◎ ${T('target')}: ${itemName(m.target.id)}`]);
    if (m.titles.equipped) { const td = R.titleDefs(D()).find(x => x.id === m.titles.equipped); if (td) lines.push(['#c9a2ff', '« ' + ui.name(td.name) + ' »']); }
    tr.innerHTML = ''; for (const [col, txt] of lines) tr.append(h('div', { style: { color: col, marginBottom: '2px' }, text: txt })); tr.style.display = lines.length ? 'block' : 'none'; } };
}
