// Party window + compact party strip under the player panel (touch and desktop). Rules: systems/party.js, runtime: game/partyplay.js.
import { h } from './core.js';
import { getGameData } from '../systems/data.js';
import { PARTY_MAX, PARTY_RANGE, BONUS_PER_MEMBER, SHARE_FRAC } from '../systems/party.js';
import { classIcon } from './gm_icons.js';

export function installPartyUI(ui) {
  const g = ui.g, th = () => g.lang === 'th', TT = (en, t) => (th() ? t : en); const clsName = id => ui.name(getGameData().CLASS_DEFS?.[id]?.name) || id;
  const hpCol = f => (f > 0.5 ? '#6fd36f' : f > 0.25 ? '#e8c050' : '#e05555');
  const bar = frac => h('div', { class: 'pt-bar' }, h('i', { style: { width: Math.round(Math.max(0, Math.min(1, frac)) * 100) + '%', background: hpCol(frac) } }));
  const icon = (cls, size = 32) => { let c = null; try { c = classIcon(g, cls, size); } catch (e) { } if (!c) c = h('canvas', { width: size, height: size }); c.classList.add('pt-ic'); c.style.width = c.style.height = size + 'px'; return c; };
  const REASON = { full: ['Party is full', 'ปาร์ตี้เต็มแล้ว'], already: ['Already in your party', 'อยู่ในปาร์ตี้แล้ว'], unavailable: ['Not available', 'ไม่ว่างตอนนี้'], declined: ['Declined the invite', 'ปฏิเสธคำเชิญ'], invalid: ['Cannot invite', 'เชิญไม่ได้'] };

  ui.register('party', { title: 'win.party', w: 620, build(body) {
    let sig = '', rows = {}; const mount = h('div', { class: 'pt-win' }); body.append(mount);
    const memberRow = v => { const hp = h('span', { class: 'pt-hp' }), bf = bar(v.frac), st = h('small', { class: 'pt-st' }); const row = h('div', { class: 'shop-row pt-row', 'data-id': v.id }, icon(v.cls), h('div', { class: 'grow' }, h('b', { text: v.name }), h('div', { class: 'tip-line', text: `Lv ${v.lvl} · ${clsName(v.cls)}` }), bf, hp), st,
      h('button', { class: 'ds-btn sm danger', text: TT('Kick', 'เตะ'), onclick: () => { const n = g.partyMembers().find(x => x.adv.id === v.id); if (n) g.partyKick(n); render(true); } })); rows[v.id] = { row, bf, hp, st }; return row; };
    const nearRow = n => { const d = h('small', { class: 'pt-st' }); const row = h('div', { class: 'shop-row pt-row', 'data-id': n.adv.id }, icon(n.adv.cls), h('div', { class: 'grow' }, h('b', { text: n.adv.name }), h('div', { class: 'tip-line', text: `Lv ${n.lvl || n.adv.lvl} · ${clsName(n.adv.cls)}` })), d,
      h('button', { class: 'ds-btn sm', 'data-act': 'invite', text: TT('Invite', 'เชิญ'), onclick: () => { const r = g.partyInvite(n); ui.toast(r.ok ? TT('Joined: ', 'เข้าร่วม: ') + n.adv.name : n.adv.name + ' — ' + TT(...(REASON[r.reason] || REASON.invalid)), r.ok ? 'good' : 'bad'); render(true); } })); rows['n' + n.adv.id] = { d, n }; return row; };
    const render = force => {
      const ms = g.partyViews(), near = g.partyNearby(); const s = ms.map(m => m.id).join() + '|' + near.map(n => n.adv.id).sort().join() + '|' + g.lang; if (!force && s === sig) return; sig = s; rows = {}; mount.innerHTML = '';
      mount.append(h('h4', { text: TT('Party', 'ปาร์ตี้') + ` ${ms.length + 1}/${PARTY_MAX + 1}` }), h('p', { class: 'hint', text: TT(`Members within range share kill EXP (+${Math.round(BONUS_PER_MEMBER * 100)}% per member, ${Math.round(SHARE_FRAC * 100)}% of their kills). Invited members stay a few minutes.`, `สมาชิกในระยะแบ่ง EXP การฆ่า (+${Math.round(BONUS_PER_MEMBER * 100)}% ต่อสมาชิก, ได้ ${Math.round(SHARE_FRAC * 100)}% จากที่สมาชิกฆ่า) สมาชิกที่เชิญอยู่ได้ไม่กี่นาที`) }));
      const me = h('div', { class: 'shop-row pt-row pt-me' }, icon(g.char.cls), h('div', { class: 'grow' }, h('b', { text: g.char.name + ' ★' }), h('div', { class: 'tip-line', text: `Lv ${g.char.lvl} · ${clsName(g.char.cls)}` }), bar(g.player.hp / g.player.maxHp)), h('small', { class: 'pt-st', text: TT('You', 'คุณ') })); mount.append(me);
      for (const v of ms) mount.append(memberRow(v));
      mount.append(h('div', { class: 'ds-row' }, h('button', { class: 'ds-btn danger', id: 'pt-leave', disabled: !ms.length, text: TT('Leave party', 'ออกจากปาร์ตี้'), onclick: () => { g.partyLeave(); render(true); } })));
      mount.append(h('h4', { text: TT('Players nearby', 'ผู้เล่นใกล้ตัว') }));
      if (!near.length) mount.append(h('p', { class: 'hint', text: TT('Nobody to invite nearby. Visit the town square or a hunting field.', 'ไม่มีใครให้เชิญใกล้ ๆ ลองไปที่จัตุรัสเมืองหรือสนามล่า') }));
      for (const n of near) mount.append(nearRow(n)); live();
      const full = ms.length >= PARTY_MAX; mount.querySelectorAll('[data-act=invite]').forEach(b => { b.disabled = full; });
    };
    const live = () => { const P = g.player; for (const v of g.partyViews()) { const r = rows[v.id]; if (!r) continue; r.bf.firstChild.style.width = Math.round(v.frac * 100) + '%'; r.bf.firstChild.style.background = hpCol(v.frac); r.hp.textContent = `${v.hp}/${v.maxHp}`; r.st.textContent = v.dead ? TT('Down', 'ล้ม') : !v.inRange ? TT('Far', 'ไกล') : TT('In range', 'ในระยะ'); r.st.classList.toggle('bad', v.dead || !v.inRange); }
      for (const k in rows) { const r = rows[k]; if (r.n) r.d.textContent = Math.round(Math.hypot(r.n.x - P.x, r.n.y - P.y) / 16) + ' m'; } };
    const timer = setInterval(() => { if (!ui.isOpen('party')) { clearInterval(timer); return; } render(false); live(); }, 400);
    render(true); return () => render(true);
  } });

  // ---- party strip under the player panel (also visible in touch mode; the HUD layout reads its height through --m-party-h) ----
  const strip = h('div', { class: 'hud-party', 'aria-hidden': 'true' }); let ssig = '';
  const mountStrip = () => { const root = g.hud?.root; if (!root) return false; if (!strip.isConnected) root.append(strip); return true; };
  const tick = () => {
    if (!mountStrip()) return; const ms = g.state === 'play' ? g.partyViews() : [];
    const s = ms.map(m => m.id).join(); if (s !== ssig) { ssig = s; strip.innerHTML = ''; for (const v of ms) { const row = h('div', { class: 'pp-row', 'data-id': v.id }, h('span', { class: 'pp-n', text: String(v.name).split(' ')[0] }), h('span', { class: 'pp-l', text: 'Lv' + v.lvl }), h('div', { class: 'pt-bar' }, h('i'))); strip.append(row); } }
    ms.forEach((v, i) => { const r = strip.children[i]; if (!r) return; const f = r.querySelector('i'); f.style.width = Math.round(v.frac * 100) + '%'; f.style.background = hpCol(v.frac); r.classList.toggle('far', !v.inRange); r.classList.toggle('down', v.dead); });
    strip.style.display = ms.length ? 'block' : 'none';
    const lb = g.hud.left.getBoundingClientRect(), rr = g.hud.root.getBoundingClientRect(), z = ui.zoom || 1; strip.style.left = Math.round((lb.left - rr.left) / z) + 'px'; strip.style.top = Math.round((lb.bottom - rr.top) / z + 4) + 'px'; strip.style.width = Math.round(lb.width / z) + 'px';
    document.documentElement.style.setProperty('--m-party-h', ms.length ? Math.round(strip.getBoundingClientRect().height + 4) + 'px' : '0px');
  };
  setInterval(tick, 250);
}
