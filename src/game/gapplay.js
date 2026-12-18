// Runtime for the living-world gaps: town outskirts (danger/damage zone, restoration) and event-driven routes (closed / opened by world events).
// Pure rules live in systems/gaprules.js. Installed after installWorldPlay (wraps onMapLoaded, onSimTick, updateWorld, travel, drawDungeon, kill).
import { getGameData } from '../systems/data.js';
import { blocked, tryMove, TS, C } from './worldgen.js';
import * as R from '../systems/gaprules.js';

export function installGapPlay(Game) {
  const P = Game.prototype; const L = (g, o) => (g.lang === 'th' ? o.th : o.en) || o.en;
  const flags = g => (g.char.flags || (g.char.flags = {}));
  const defsById = () => getGameData().MAP_BY_ID;
  const evs = g => (g.sim?.events || []).map(e => ({ type: e.type, map: e.map }));

  // ------------------------------------------------------------------ outskirts
  P.outskirtList = function () { return R.outskirtMaps(getGameData().MAPS || Object.values(defsById())); };
  P.outskirtState = function (id) { const f = flags(this); return { ...R.blankState(), ...((f.outskirts || {})[id] || {}) }; };
  P.setOutskirtState = function (id, st) { const f = flags(this); (f.outskirts || (f.outskirts = {}))[id] = st; };
  /** the gate (town portal) of the current outskirt map in world px, or null */
  P.outskirtGate = function () { const q = this.map?.portals?.find(p => p.to === 'town' && !p.ev); return q ? { x: q.x * TS + 8, y: q.y * TS + 8 } : null; };
  P.isOutskirt = function () { return !!this.mapDef && this.outskirtList().includes(this.mapDef.id); };
  P.siegeOutskirts = function (ev, silent) {
    const list = this.outskirtList(), id = R.pickOutskirt(list, ev, this.sim?.time || 0); if (!id) return null; const st = R.applySiege(this.outskirtState(id), ev.type); this.setOutskirtState(id, st);
    const name = L(this, defsById()[id].name); if (!silent) { this.ui.toast(':flame: ' + name + ' ' + (this.t('outskirt.hit') || 'outskirts are under siege') + ' (' + st.lvl + '/' + R.OUTSKIRT.maxLevel + ')', 'bad'); if (this.mapDef.id === id) this.announceOutskirt(); }
    return { id, st };
  };
  P.announceOutskirt = function () { const st = this.outskirtState(this.mapDef.id); if (st.lvl > 0) this.announce((this.t('outskirt.title') || 'Scorched outskirts') + ' ' + st.lvl + '/' + R.OUTSKIRT.maxLevel, '#ff8a4a', this.t('outskirt.sub') || 'Burning ground near the gate. Clear monsters to restore the road.'); };
  P.outskirtZone = function (x, y) { const gt = this.outskirtGate(); if (!gt) return 'wild'; return R.zoneAt(Math.hypot(x - gt.x, y - gt.y), this.outskirtState(this.mapDef.id).lvl); };

  // ------------------------------------------------------------------ routes
  P.routeCheck = function (mapId) { const d = defsById()[mapId]; return R.routeClosed(d, evs(this)); };
  P.refreshRoutes = function (announce) {
    const sig = R.routeSignature(defsById(), evs(this)); const was = this._routeSig; this._routeSig = sig;
    // dynamic shortcut portals live in the city map
    if (this.mapDef?.kind === 'city' && this.map) {
      this.map.portals = this.map.portals.filter(p => { if (p.ev && this.map.cls) this.map.cls[p.x + p.y * this.map.w] = C.FLOOR ?? 0; return !p.ev; });
      const s = this.map.start, spots = [[-46, 30], [46, 30], [0, 52], [-70, 8]]; let k = 0;
      for (const sc of R.openShortcuts(defsById(), evs(this))) {
        let placed = false; for (let t = 0; t < spots.length * 4 && !placed; t++) { const sp = spots[(k + t) % spots.length], x = Math.round((s.x + sp[0] + (t >> 2) * 14) / TS), y = Math.round((s.y + sp[1]) / TS);
          if (!blocked(this.map, x * TS + 8, y * TS + 8, 5) && !this.map.portals.some(p => p.x === x && p.y === y)) { this.map.cls[x + y * this.map.w] = C.DOOR; this.map.portals.push({ to: sc.to, x, y, dir: 's', id: 'ev' + sc.to, ev: sc.route }); placed = true; } } k++;
      }
    }
    if (announce && was !== undefined && was !== sig) {
      const nowClosed = new Set(sig.split('|')[0].split(',').filter(Boolean)), wasClosed = new Set((was || '').split('|')[0].split(',').filter(Boolean)); const nowOpen = new Set((sig.split('|')[1] || '').split(',').filter(Boolean)), wasOpen = new Set(((was || '').split('|')[1] || '').split(',').filter(Boolean));
      const nm = id => L(this, defsById()[id].name);
      for (const c of nowClosed) if (!wasClosed.has(c)) { const [id, r] = c.split(':'); this.ui.toast(':ban: ' + (this.t('route.closed') || 'Route closed') + ': ' + nm(id) + ' · ' + L(this, R.ROUTE_NAMES[r]), 'bad'); }
      for (const c of wasClosed) if (!nowClosed.has(c)) this.ui.toast(':check: ' + (this.t('route.reopened') || 'Route reopened') + ': ' + nm(c.split(':')[0]), 'good');
      for (const c of nowOpen) if (!wasOpen.has(c)) { const [id, r] = c.split(':'); this.ui.toast('➜ ' + (this.t('route.opened') || 'Route opened') + ': ' + L(this, R.ROUTE_NAMES[r]) + ' → ' + nm(id), 'good'); }
    }
  };

  const oTravel = P.travel;
  P.travel = function (to) {
    if (this.travelling) return;
    const cl = this.player && !this._travelOK ? this.routeCheck(to) : null;
    if (cl && this.mapDef?.id !== to) { this.pushFromPortal?.(); this.portalCd = 1.5; const msg = L(this, R.ROUTE_NAMES[cl.route]) + ' · ' + (this.t('event.' + cl.type) || cl.type); this.ui?.toast((this.t('route.closed') || 'Route closed') + ': ' + msg, 'bad'); this.announce(this.t('route.closed') || 'Route closed', '#ff8a6a', msg); return; }
    return oTravel.call(this, to);
  };
  const oMap = P.onMapLoaded;
  P.onMapLoaded = function () { oMap.call(this); this._routeSig = undefined; this.refreshRoutes(false); this.gapT = { burn: 0, kills: 0, smoke: 0 }; if (this.isOutskirt()) this.later(1.8, () => this.announceOutskirt()); };
  const oSim = P.onSimTick;
  P.onSimTick = function () {
    const sim = this.sim; if (sim) { for (const n of sim.notices) if (n.phase === 'start' && R.SIEGE_EVENTS.includes(n.type) && (n.type === 'monster-invasion' || n.type === 'demon-portal' || this.outskirtList().includes(n.map))) this.siegeOutskirts({ type: n.type, map: n.map }); }
    oSim.call(this); this.refreshRoutes(true);
  };
  const oUpd = P.updateWorld;
  P.updateWorld = function (dt) {
    oUpd.call(this, dt); const p = this.player; if (!p || p.dead || !this.mapDef || !this.isOutskirt() || this.arena) return;
    const gt = this.outskirtGate(); if (!gt) return; const st = this.outskirtState(this.mapDef.id);
    // guards at the gate: monsters cannot enter the safe radius
    for (const m of this.monsters) { if (m.dead || m.boss) continue; const d = Math.hypot(m.x - gt.x, m.y - gt.y), push = R.leashPush(d); if (push > 0) { const a = Math.atan2(m.y - gt.y, m.x - gt.x); tryMove(this.map, m, Math.cos(a) * (push + 2), Math.sin(a) * (push + 2), m.r); } }
    const z = this.outskirtZone(p.x, p.y);
    if (z === 'scorched') { this.gapT.burn -= dt; if (this.gapT.burn <= 0) { this.gapT.burn = 0.5; const amt = Math.max(1, Math.round(p.maxHp * R.burnRate(z, st.lvl) * 0.5)); if (p.hp > 1) { p.hp = Math.max(1, p.hp - amt); this.floatText(p.x, p.y - 24, String(amt), '#ff8a3a', 0.7); this.fx('fire/fire-burst', p.x, p.y, { light: 0.2 }); } if (!this._scorchWarn || this.time - this._scorchWarn > 8) { this._scorchWarn = this.time; this.floatText(p.x, p.y - 38, this.t('outskirt.burning') || 'Burning ground!', '#ff8a3a', 1.2); } } }
    if (z === 'safe' && st.lvl > 0 && p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.02 * dt);
  };
  const oKill = P.kill;
  P.kill = function (m, src) {
    const was = m.dead; oKill.call(this, m, src);
    if (!was && m.dead && !m.ally && !m.boss && this.isOutskirt() && !this.arena) { const id = this.mapDef.id, r = R.applyKill(this.outskirtState(id)); this.setOutskirtState(id, r.state);
      if (r.restored) { const gold = R.OUTSKIRT.restoreGold * (r.state.lvl + 1); this.char.gold += gold; this.fx('holy/heal', this.player.x, this.player.y); this.announce((r.state.lvl === 0 ? (this.t('outskirt.restored') || 'Outskirts restored') : (this.t('outskirt.better') || 'Road partly restored') + ' ' + r.state.lvl + '/' + R.OUTSKIRT.maxLevel), '#9fe8b0', '◈ +' + gold); } }
  };
  const oDraw = P.drawDungeon;
  P.drawDungeon = function (ctx, cx, cy) { oDraw.call(this, ctx, cx, cy); this.drawGapWorld(ctx, cx, cy); };
  P.drawGapWorld = function (ctx, cx, cy) {
    const t = this.time;
    for (const q of this.map?.portals || []) if (q.ev) { const x = Math.round(q.x * TS + 8 - cx), y = Math.round(q.y * TS + 8 - cy); if (x < -30 || y < -30 || x > this.W + 30 || y > this.H + 30) continue; ctx.save(); ctx.translate(x, y); const pulse = 0.6 + 0.3 * Math.sin(t * 4);
      ctx.fillStyle = '#ffd84a'; ctx.globalAlpha = 0.25 * pulse; ctx.beginPath(); ctx.ellipse(0, 2, 13, 17, 0, 0, 7); ctx.fill(); ctx.globalAlpha = 0.9; ctx.strokeStyle = '#ffe9a0'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(0, 2, 9, 13, 0, 0, 7); ctx.stroke(); ctx.fillStyle = '#fff'; ctx.globalAlpha = 0.8; ctx.font = '7px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(L(this, R.ROUTE_NAMES[q.ev]), 0, -18); ctx.restore(); }
    if (!this.isOutskirt()) return; const gt = this.outskirtGate(); if (!gt) return; const st = this.outskirtState(this.mapDef.id); const gx = Math.round(gt.x - cx), gy = Math.round(gt.y - cy);
    ctx.save(); ctx.translate(gx, gy); ctx.scale(1, 0.75);
    ctx.globalAlpha = 0.45 + 0.1 * Math.sin(t * 2); ctx.strokeStyle = '#8fe8ff'; ctx.lineWidth = 2; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.arc(0, 0, R.OUTSKIRT.safeR, 0, 7); ctx.stroke(); ctx.setLineDash([]);   // gate guard radius
    if (st.lvl > 0) { const r = R.OUTSKIRT.scorchR; const grad = ctx.createRadialGradient(0, 0, R.OUTSKIRT.safeR, 0, 0, r); grad.addColorStop(0, 'rgba(255,80,10,0.62)'); grad.addColorStop(1, 'rgba(70,20,10,0.22)'); ctx.globalAlpha = 0.65 + 0.1 * st.lvl; ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.arc(0, 0, R.OUTSKIRT.safeR, 0, 7, true); ctx.fill();
      let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;      // fixed layout, no Math.random
      for (let i = 0; i < 6 + st.lvl * 6; i++) { const a = rnd() * 6.283, d = R.OUTSKIRT.safeR + 8 + rnd() * (r - R.OUTSKIRT.safeR - 10), x = Math.cos(a) * d, y = Math.sin(a) * d, s = 3 + (rnd() * 4 | 0);
        ctx.globalAlpha = 0.9; ctx.fillStyle = i % 3 ? '#3a2e2a' : '#5a4a40'; ctx.fillRect(x - s, y - s * 0.6, s * 2, s * 1.2); if (i % 2 === 0) { const f = 0.6 + 0.4 * Math.sin(t * 9 + i); ctx.globalAlpha = 0.9; ctx.fillStyle = '#ff5a10'; ctx.fillRect(x - 2, y - 11 * f - 3, 5, 11 * f); ctx.fillStyle = '#ffd84a'; ctx.fillRect(x - 1, y - 6 * f - 2, 2, 6 * f); } } }
    ctx.restore();
  };
}
