// World-facing windows: map (network + waypoints), quest log/board, codex/achievements, bounty.
import { h, RCOL } from './core.js';
import { getGameData } from '../systems/data.js';
import * as RW from '../systems/rewards.js';
import { nowMs } from '../game/wp4.js';

export function installWorldWindows(ui) {
  const g = ui.g, D = () => getGameData();

  // ---- world map: node graph, only visited maps are labelled; waypoint travel limited to unlocked waypoints ------
  ui.register('map', { title: 'win.map', w: 900, build(body) {
    const cv = h('canvas', { width: 860, height: 520, class: 'map-cv', tabindex: 0 }); const side = h('div', { class: 'map-side' }); let hover = null, pos = null;
    body.append(h('div', { class: 'map-layout' }, cv, side));
    const maps = D().MAPS; const byId = D().MAP_BY_ID;
    const layout = () => { if (pos) return pos; pos = {}; // BFS layered radial layout from town
      const seen = { town: 0 }, q = ['town'], layers = [['town']]; while (q.length) { const id = q.shift(); for (const cn of byId[id].connections || []) if (!(cn.to in seen)) { seen[cn.to] = seen[id] + 1; q.push(cn.to); (layers[seen[cn.to]] = layers[seen[cn.to]] || []).push(cn.to); } }
      layers.forEach((L, li) => L.forEach((id, i) => { const ang = (i / L.length) * Math.PI * 2 + li * 0.5; const r = li * 62; pos[id] = { x: 430 + Math.cos(ang) * r * 1.35, y: 260 + Math.sin(ang) * r * 0.85 }; }));
      for (const m of maps) if (!pos[m.id]) pos[m.id] = { x: 40 + Math.random() * 0, y: 40 }; return pos; };
    const draw = () => {
      const x = cv.getContext('2d'); const P = layout(); x.fillStyle = '#0c0812'; x.fillRect(0, 0, 860, 520); const vis = g.char.visited;
      x.strokeStyle = '#3a3050'; x.lineWidth = 1.5; for (const m of maps) for (const cn of m.connections || []) { if (m.id < cn.to) { const a = P[m.id], b = P[cn.to]; if (!a || !b) continue; x.strokeStyle = vis[m.id] && vis[cn.to] ? '#8a7a50' : '#2a2238'; x.beginPath(); x.moveTo(a.x, a.y); x.lineTo(b.x, b.y); x.stroke(); } }
      for (const m of maps) { const p = P[m.id]; const known = vis[m.id]; const adj = (m.connections || []).some(c => vis[c.to]); if (!known && !adj) continue; const cur = g.mapDef.id === m.id; const col = { city: '#ffd84a', dungeon: '#c46cff', arena: '#ff5a5a', secret: '#6cf', field: '#7bc86c' }[m.kind] || '#7bc86c'; x.fillStyle = known ? col : '#40384e'; x.beginPath(); x.arc(p.x, p.y, m.kind === 'city' ? 9 : 6, 0, 6.3); x.fill(); if (cur) { x.strokeStyle = '#fff'; x.lineWidth = 2; x.beginPath(); x.arc(p.x, p.y, 11 + Math.sin(performance.now() / 200) * 1.5, 0, 6.3); x.stroke(); } if (g.char.waypoints.includes(m.id)) { x.fillStyle = '#6cf'; x.fillRect(p.x - 2, p.y - 14, 4, 4); } if (m.boss && known) { x.fillStyle = '#f33'; x.fillText('☠', p.x + 7, p.y - 6); } x.font = '10px sans-serif'; x.fillStyle = known ? '#e8e0d0' : '#6a6078'; x.textAlign = 'center'; x.fillText(known ? ui.name(m.name) : '???', p.x, p.y + 20); }
      { const mt = g.wpMeta?.(); const marks = new Set(); if (mt) for (const ct of mt.hunt.list) if (ct.state === 'accepted' && ct.map) marks.add(ct.map); if (mt && mt.treasure) marks.add(mt.treasure.map);
        for (const id of marks) { const p = P[id]; if (!p) continue; const tr = mt.treasure && mt.treasure.map === id; x.strokeStyle = tr ? '#ffd84a' : '#7fe0ff'; x.lineWidth = 2; x.beginPath(); x.arc(p.x, p.y, 16 + Math.sin(performance.now() / 180) * 2, 0, 6.3); x.stroke(); x.fillStyle = tr ? '#ffd84a' : '#7fe0ff'; x.font = '12px sans-serif'; x.textAlign = 'center'; x.fillText(tr ? '✦' : '⚑', p.x, p.y - 20); } }
      x.textAlign = 'left';
    }; let raf = 0; const loop = () => { if (!ui.isOpen('map')) return; draw(); raf = requestAnimationFrame(loop); }; loop();
    cv.addEventListener('mousemove', e => { const r = cv.getBoundingClientRect(), mx = (e.clientX - r.left) * 860 / r.width, my = (e.clientY - r.top) * 520 / r.height; hover = null; for (const m of maps) { const p = layout()[m.id]; if (Math.hypot(p.x - mx, p.y - my) < 12 && (g.char.visited[m.id] || (m.connections || []).some(c => g.char.visited[c.to]))) hover = m; } showSide(hover); });
    cv.addEventListener('click', () => { if (hover) showSide(hover, true); });
    const showSide = (m, pin) => { if (pin) side._pin = m; m = pin ? m : (side._pin || m); side.innerHTML = ''; if (!m) { side.append(h('p', { class: 'hint', text: ui.t('ui.mapHint') })); return; } const known = g.char.visited[m.id]; side.append(h('h4', { text: known ? ui.name(m.name) : '???' }), h('div', { class: 'tip-line', text: `${ui.t('ui.biome')}: ${m.biome} · Lv ${m.lvl?.[0]}-${m.lvl?.[1]}` }));
      if (known) { const mons = (m.monsters || []).slice(0, 6).map(id => ui.name(D().MONSTER_BY_ID[id]?.name)).filter(Boolean); side.append(h('div', { class: 'tip-desc', text: mons.join(', ') })); if (m.boss) side.append(h('div', { class: 'tip-line bad', text: '☠ ' + ui.name((D().BOSSES.find(b => b.id === m.boss) || {}).name) })); }
      const canWarp = g.char.waypoints.includes(m.id) && g.nearInteract?.type && /waypoint|portal/.test(g.nearInteract.type) || g.nearWaypoint?.(); if (g.char.waypoints.includes(m.id)) side.append(h('button', { class: 'ds-btn', text: ui.t('ui.warp'), disabled: !g.atWaypoint() || m.id === g.mapDef.id, title: g.atWaypoint() ? '' : ui.t('ui.warpHint'), onclick: () => { ui.close('map'); g.warpTo(m.id); } })); };
    showSide(null); return () => { }; }, onClose() { } });

  // ---- quests ----------------------------------------------------------------------------------------------------------
  ui.register('quests', { title: 'win.quests', w: 720, build(body, _, arg) {
    let tab = arg?.board ? 'board' : 'active'; const qs = () => g.qs;
    const render = () => {
      body.innerHTML = ''; const tabs = h('div', { class: 'ds-tabs' }); ['active', 'board', 'periodic', 'hunter', 'done', 'bounty', 'ach', 'titles', 'news'].forEach(k => tabs.append(h('button', { class: 'ds-tab' + (tab === k ? ' on' : ''), text: ui.t('qtab.' + k), onclick: () => { tab = k; render(); } }))); body.append(tabs);
      const list = h('div', { class: 'q-list' }); body.append(list); const q = qs();
      if (tab === 'active') { const ids = Object.keys(q.active); if (!ids.length) list.append(h('p', { class: 'hint', text: ui.t('ui.noQuests') })); ids.forEach(id => list.append(questRow(q.def(id), 'active'))); }
      else if (tab === 'board') { const av = q.available(g.char.lvl).filter(d => !['daily', 'weekly', 'repeatable', 'dynamic'].includes(d.category)).slice(0, 14); if (!av.length) list.append(h('p', { class: 'hint', text: ui.t('ui.noQuests') })); av.forEach(d => list.append(questRow(d, 'avail'))); }
      else if (tab === 'periodic') ui.wp.periodicPanel(list, render, questRow);
      else if (tab === 'hunter') ui.wp.hunterPanel(list, render);
      else if (tab === 'titles') ui.wp.titlesPanel(list, render);
      else if (tab === 'news') ui.wp.newsPanel(list);
      else if (tab === 'done') { Object.keys(q.done).filter(id => !q.claimed[id]).forEach(id => list.append(questRow(q.def(id), 'done'))); Object.keys(q.claimed).slice(-10).forEach(id => list.append(questRow(q.def(id), 'claimed'))); if (!list.children.length) list.append(h('p', { class: 'hint', text: ui.t('ui.noQuests') })); }
      else if (tab === 'bounty') { const bl = g.bounties(); if (!bl.length) list.append(h('p', { class: 'hint', text: ui.t('ui.noBounty') })); bl.forEach(b => { const prog = g.char.kills[b.target] || 0; const done = (g.char.bountyBase?.[b.id] ?? 0); const need = b.count; const cur = Math.max(0, prog - (b.base ?? 0)); const row = h('div', { class: 'q-row' }, h('b', { text: ui.t('ui.bounty') + ': ' + ui.name(D().MONSTER_BY_ID[b.target]?.name) }), h('span', { text: `${Math.min(cur, need)}/${need} · ◈${b.reward?.gold || 0}` })); if (cur >= need && !b.claimed) row.append(h('button', { class: 'ds-btn sm', text: ui.t('ui.claim'), onclick: () => { g.claimBounty(b); render(); } })); list.append(row); }); }
      else { const A = D().ACHIEVEMENTS; const un = q.achievements; list.append(h('div', { class: 'ds-meter', text: `${Object.keys(un).length}/${A.length}` })); A.slice(0, 80).forEach(a => list.append(h('div', { class: 'q-row' + (un[a.id] ? ' done' : '') }, h('b', { text: (un[a.id] ? '★ ' : '☆ ') + ui.name(a.name) }), h('span', { class: 'hint', text: ui.name(a.desc) })))); }
    };
    const questRow = (d, st) => { if (!d) return h('div'); const q = qs(); const pr = st === 'active' || st === 'done' ? q.progressOf(d.id) : 0; const cnt = typeof pr === 'object' ? (pr.count ?? pr.have ?? 0) : pr;
      const row = h('div', { class: 'q-row ' + st }, h('div', null, h('b', { text: ui.name(d.name) }), h('div', { class: 'hint', text: ui.name(d.desc) }), h('div', { class: 'tip-line', text: `${ui.t('ui.reward')}: ${d.reward?.exp || 0} EXP · ◈${d.reward?.gold || 0}${d.reward?.items?.length ? ' · +' + d.reward.items.length + ' items' : ''}${d.reward?.hunter ? ' · ' + ui.t('wp.marks') + ' +' + d.reward.hunter : ''}` })));
      const right = h('div', { class: 'q-right' }); if (st === 'active') right.append(h('span', { class: 'ds-meter', text: `${Math.min(cnt, d.count || 1)}/${d.count || 1}` }), h('button', { class: 'ds-btn sm', text: ui.t('ui.abandon'), onclick: () => { q.abandon(d.id); render(); } })); if (st === 'avail') right.append(h('button', { class: 'ds-btn sm', text: ui.t('ui.accept'), onclick: () => { const r = q.accept(d.id, { lvl: g.char.lvl }); if (!r.ok) ui.toast(r.reason || 'cannot', 'bad'); else ui.toast(ui.t('ui.accepted') + ': ' + ui.name(d.name)); render(); } })); if (st === 'done') right.append(h('button', { class: 'ds-btn sm gold', text: ui.t('ui.claim'), onclick: () => { g.claimQuest(d.id); render(); } })); row.append(right); return row; };
    render(); return render; } });

  // ---- codex (monsters with research levels, boss detail, item target farming) ----------------------------------------------
  ui.register('codex', { title: 'win.codex', w: 820, build(body) {
    let tab = 'monsters', sel = null; const W = (k, v) => ui.t('wp.' + k, v); const me = () => g.wpMeta();
    const resLv = id => RW.researchLevel(g.char.kills[id] || 0);
    const detail = host => { host.innerHTML = ''; if (!sel) { host.append(h('p', { class: 'hint', text: W('codexPick') })); return; }
      const e = sel, d = e.d; const kills = g.char.kills[d.id] || 0;
      if (e.kind === 'mon' || e.kind === 'boss') {
        const rl = resLv(d.id), rec = RW.bossRecord(me(), d.id); const next = RW.RESEARCH_AT[rl]; const prev = rl ? RW.RESEARCH_AT[rl - 1] : 0;
        host.append(h('h4', { text: ui.name(d.name) }), h('div', { class: 'tip-line', text: `Lv ${d.lvl} · ${d.family} · ${ui.t('ui.element')}: ${d.element || 'physical'}` }), h('div', { class: 'tip-line', id: 'cx-research', text: `${W('research')} ${rl}/5 · ${W('kills')}: ${kills}` + (next ? ` → ${next}` : '') }), ui.wp.bar(next ? (kills - prev) / (next - prev) : 1, '#c98cff'));
        if (e.kind === 'boss') host.append(h('div', { class: 'tip-line', id: 'cx-boss-rec', text: `${W('bestTime')}: ${rec.best != null ? rec.best + 's' : '—'} · ${W('firstKill')}: ${rec.first ? '✔' : '—'} · ${W('dryStreak')}: ${rec.dry}/${RW.PROTECT_AFTER}` }));
        if (rl >= 1 || kills > 0) host.append(h('div', { class: 'tip-line', text: `HP ${d.hp} · ATK ${d.atk} · DEF ${d.def}` })); else host.append(h('div', { class: 'hint', text: W('researchLocked1') }));
        if (rl >= 3 || (e.kind === 'boss' && kills >= 3)) host.append(h('div', { class: 'tip-line', text: W('resist') + ': ' + (Object.entries(d.resist || {}).map(([k, v]) => `${k} ${v > 0 ? '+' : ''}${Math.round(v * 100)}%`).join(', ') || '—') })); else host.append(h('div', { class: 'hint', text: W('researchLocked3') }));
        if (e.kind === 'boss') { const phases = d.phases || []; const showAll = rl >= 4; host.append(h('div', { class: 'tip-line', text: W('patterns') + ':' }));
          phases.forEach((ph, i) => { const open = showAll || (kills > 0 && i === 0) || kills > i * 2; host.append(h('div', { class: 'tip-desc', text: open ? `${i + 1}. ${ui.name(ph.name)} (${ph.hpPct}%): ` + (ph.attacks || []).map(a => ui.name(a.name) + ' [' + a.tele + ']').join(', ') : `${i + 1}. ???` })); });
          const u = d.unique; if (u) host.append(h('div', { class: 'tip-line', text: W('exclusive') + ': ' + [u.weapon && ui.name(u.weapon.name), u.trinket && ui.name(u.trinket.name), u.food && ui.name(u.food)].filter(Boolean).join(' · ') })); }
        if (rl >= 2 || kills > 0) host.append(h('div', { class: 'tip-desc', text: W('drops') + ': ' + (d.drops || d.rewards || []).slice(0, 8).map(x => ui.name(D().ITEM_BY_ID[x.id]?.name) || x.tag || x.id).join(', ') })); else host.append(h('div', { class: 'hint', text: W('researchLocked2') }));
        if (rl >= 5) host.append(h('div', { class: 'tip-line good', text: W('researchBonus', { d: Math.round(RW.researchBonus(5).drop * 100), g: Math.round(RW.researchBonus(5).gold * 100) }) }));
        const mp = RW.mapsOf(d.id, D()); if (mp.length) host.append(h('div', { class: 'hint', text: W('foundIn') + ': ' + mp.map(m => ui.name(m.name)).join(', ') }));
      } else if (e.kind === 'item') {
        const src = RW.targetSources(d.id, D()); const cur = me().target.id === d.id;
        host.append(h('h4', { text: ui.name(d.name) }), h('div', { class: 'tip-desc', text: ui.name(d.desc) }), h('div', { class: 'tip-line', text: W('sources') + ': ' + (src.length ? src.slice(0, 8).map(s => `${ui.name(s.name)} (${(s.chance * 100).toFixed(1)}%)`).join(', ') : W('noSources')) }));
        host.append(h('button', { class: 'ds-btn' + (cur ? ' gold' : ''), id: 'cx-target', text: cur ? W('clearTarget') : W('setTarget'), disabled: !src.length && !cur, onclick: () => { if (cur) RW.setTarget(me(), null); else { const r = RW.setTarget(me(), d.id, D()); if (!r.ok) ui.toast(W('noSources'), 'bad'); else ui.toast(W('targetSet') + ': ' + ui.name(d.name), 'good'); } g.ui.wpTracker?.update?.(); detail(host); } }), h('div', { class: 'hint', text: W('targetHint') }));
      }
    };
    const render = () => {
      body.innerHTML = ''; const tabs = h('div', { class: 'ds-tabs' }); ['monsters', 'bosses', 'items', 'maps'].forEach(k => tabs.append(h('button', { class: 'ds-tab' + (tab === k ? ' on' : ''), text: ui.t('codex.' + k), onclick: () => { tab = k; sel = null; render(); } }))); body.append(tabs);
      const grid = h('div', { class: 'cx-grid' }); const cx = g.char.codex; const seen = k => !!cx[k]; const pane = h('div', { class: 'ds-panel', id: 'cx-detail', style: { padding: '8px', marginTop: '6px', minHeight: '90px' } });
      let list = []; if (tab === 'monsters') list = D().MONSTERS.map(m => ({ k: 'm:' + m.id, name: m.name, sub: `Lv ${m.lvl} · ${m.family}`, d: m, kind: 'mon' })); else if (tab === 'bosses') list = D().BOSSES.map(m => ({ k: 'm:' + m.id, name: m.name, sub: `Lv ${m.lvl}`, d: m, kind: 'boss' })); else if (tab === 'items') list = D().ITEMS.filter(i => i.rarity >= 2).slice(0, 400).map(i => ({ k: 'i:' + i.id, name: i.name, sub: ui.name({ en: 'Rarity ' + i.rarity, th: 'ระดับ ' + i.rarity }), d: i, kind: 'item' })); else list = D().MAPS.map(m => ({ k: 'p:' + m.id, name: m.name, sub: m.biome, d: m, kind: 'map', known: g.char.visited[m.id] }));
      const total = list.length, got = list.filter(e => seen(e.k) || e.known).length; body.append(h('div', { class: 'ds-meter', text: `${ui.t('codex.found')}: ${got}/${total}` }));
      list.slice(0, 300).forEach(e => { const known = seen(e.k) || e.known; const cell = h('div', { class: 'cx-cell' + (known ? '' : ' unk') + (sel && sel.k === e.k ? ' on' : ''), 'data-k': e.k, style: known && e.kind !== 'map' ? { cursor: 'pointer' } : {}, onclick: () => { if (known && e.kind !== 'map') { sel = e; detail(pane); } } }); if (known && e.kind !== 'map') { const cv = h('canvas', { width: 32, height: 32 }); try { const ic = e.kind === 'item' ? g.art.icon(e.d, { rarity: e.d.rarity }, 32) : g.art.monsterPortrait(e.d, 32); if (ic) cv.getContext('2d').drawImage(ic, 0, 0, 32, 32); } catch (er) { } cell.append(cv); } else cell.append(h('div', { class: 'cx-q', text: '?' })); cell.append(h('small', { text: known ? ui.name(e.name) : '???' })); if (known && (e.kind === 'mon' || e.kind === 'boss')) cell.append(h('small', { style: { color: '#c98cff' }, text: 'R' + resLv(e.d.id) })); if (known) ui.tipOn(cell, () => { const w = h('div', null, h('b', { text: ui.name(e.name) }), h('div', { class: 'tip-line', text: e.sub })); if (e.kind === 'mon' || e.kind === 'boss') { w.append(h('div', { class: 'tip-line', text: `HP ${e.d.hp} · ATK ${e.d.atk} · DEF ${e.d.def}` }), h('div', { class: 'tip-line', text: ui.t('ui.element') + ': ' + (e.d.element || 'physical') }), h('div', { class: 'tip-desc', text: (e.d.drops || []).slice(0, 5).map(d => ui.name(D().ITEM_BY_ID[d.id]?.name) || d.tag || d.id).join(', ') })); } return w; }); grid.append(cell); });
      body.append(grid, pane); detail(pane);
    }; render(); return render; } });
}
