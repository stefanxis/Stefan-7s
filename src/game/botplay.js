// Bot play layer: ambient AI adventurers behave like real players in the town and in fields/dungeons.
// Rules live in systems/botlogic.js (pure) and systems/aisim.js (phases, persistence); this file only animates them.
//  * Town: bots follow the sim's visit plan (sell / buy / repair / quest / rest / chat / party): A* to the right NPC or prop,
//    stand in groups, swing hammers, sit, talk in speech bubbles, enter and leave through the gates.
//  * Fields/dungeons: bots appear in maps that fit their level, walk to a pack, fight with class skills (same per-skill VFX as
//    the player, rate-limited), monsters aggro on them and hit back, bots drink potions, rest, flee from bosses, die and respawn.
//    Every kill is credited to the sim (exp, gold, loot), every death / retreat moves the bot back to town in the sim.
// Cheap by design: caps per map (BOT_CAPS), full update only near the player, abstract (timer + teleport) far away, VFX only on screen.
import { getGameData } from '../systems/data.js';
import { dirFromAngle } from '../art/sprite-dirs.js';
import { adventurerLook } from '../systems/worldfx.js';
import { rollDrops } from '../systems/loot.js';
import { hashStr } from '../core/rng.js';
import { blocked, TS, hasLOS, tryMove } from './worldgen.js';
import { findPath } from './nav.js';
import { drawSprite } from './render.js';
import { castVfx, groundVfx, hitVfx, basicVfx } from '../vfx/skillvfx.js';
import * as BL from '../systems/botlogic.js';

const NEAR = 560, MID = 960;                 // px from the player: full update / throttled update / abstract
const SHOW_FX = 380;                         // VFX / bubbles only this close
const CLS_TH = { swordsman: 'นักดาบ', archer: 'นักธนู', mage: 'จอมเวท', assassin: 'นักลอบสังหาร', paladin: 'พาลาดิน', necromancer: 'เนโครแมนเซอร์' };
const CLS_COL = { swordsman: '#ffb27a', archer: '#9be37a', mage: '#8fb4ff', assassin: '#d79cff', paladin: '#ffe27a', necromancer: '#b6ffd9' };
const ATTACK_KINDS = new Set(['slash', 'thrust', 'projectile', 'nova', 'ground', 'beam', 'drain', 'dash']);
const SELF_KINDS = new Set(['heal', 'shield', 'buff']);
const ALWAYS = { has: () => true, add() { } };  // projectile hit-set that never hits: bot projectiles are visual, damage is applied by the bot

export function installBotPlay(G) {
  const P = G.prototype;
  const stat = (g, k) => { const s = g.botStats || (g.botStats = { kills: 0, deaths: 0, retreats: 0, potions: 0, skills: 0, bubbles: 0, spawned: 0, left: 0 }); s[k] = (s[k] || 0) + 1; };
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const h01 = (s, salt = '') => (hashStr(s + salt) % 10000) / 10000;

  // ---------------------------------------------------------------------------------------------------------------
  // population: sim.ambient() decides who is here; bots enter / leave through the gates
  // ---------------------------------------------------------------------------------------------------------------
  P.botPois = function () { if (this._poiMap !== this.map) { this._poiMap = this.map; this._pois = BL.townPois(this.map, this.npcs.filter(n => !n.adv)); } return this._pois; };
  P.botFree = function (x, y, tries = 12) { if (!blocked(this.map, x, y, 6)) return { x, y }; for (let i = 1; i <= tries; i++) { const a = i * 2.4, r = 6 + i * 4, px = x + Math.cos(a) * r, py = y + Math.sin(a) * r; if (!blocked(this.map, px, py, 6)) return { x: px, y: py }; } return null; };
  /** portal (tile coords) of the current map leading toward `to` (first hop), as pixel position stepped a little inside the map */
  P.botGatePos = function (to, salt = 0) {
    const m = this.map, sim = this.sim; const hop = BL.hopTo(sim.maps, this.mapDef.id, to) || to; const q = m.portals.find(p => p.to === hop) || m.portals.find(p => p.to === to) || m.portals[Math.abs(salt) % Math.max(1, m.portals.length)]; if (!q) return null;
    const px = q.x * TS + TS / 2, py = q.y * TS + TS / 2, a = Math.atan2(m.h * TS / 2 - py, m.w * TS / 2 - px); return { x: px, y: py, ix: px + Math.cos(a) * 26, iy: py + Math.sin(a) * 26 };
  };
  P.makeBot = function (a, how) {
    const sim = this.sim, kind = this.mapDef.kind, p = this.player, town = kind === 'city', ref = sim.adventurers.find(x => x.id === a.id); if (!ref) return null;
    let pos = null, mode = town ? 'plan' : 'seek';
    if (how === 'arrive') { const gate = this.botGatePos('town', hashStr(a.id)); if (gate) { pos = this.botFree(gate.ix, gate.iy); mode = 'enter'; } }
    if (!pos && town) { const pois = this.botPois(), it = (a.plan || [])[0], d = it && BL.intentDest(it, pois, hashStr(a.id)); const c = d || { x: this.map.start.x, y: this.map.start.y }; const an = h01(a.id) * 6.28; pos = this.botFree(c.x + Math.cos(an) * 20, c.y + Math.sin(an) * 20); if (a.restFor > 0) { const he = BL.intentDest('rest', pois, 0); if (he) pos = this.botFree(he.x + 10, he.y + 6); } }
    if (!pos && !town) { const pts = this.map.spawnPoints || []; const ring = pts.filter(q => { const d = Math.hypot(q.x - p.x, q.y - p.y); return d > 150 && d < 640; }); const pool = ring.length ? ring : pts.filter(q => Math.hypot(q.x - p.x, q.y - p.y) > 120); const q = pool.length ? pool[(this.rnd() * pool.length) | 0] : null; if (q) pos = this.botFree(q.x, q.y); }
    if (!pos) return null;
    const st = BL.botStats(ref), look = adventurerLook(ref);
    const n = { adv: a, ref, id: 'adv:' + a.id, def: { id: 'adv_' + a.cls, name: { en: a.name, th: a.name }, role: { en: a.cls, th: CLS_TH[a.cls] || a.cls } }, x: pos.x, y: pos.y, r: 6, animT: this.rnd() * 3, dir: 'down', flip: false, anim: 'idle', look, mode,
      st, maxHp: st.maxHp, hp: st.maxHp * (0.75 + this.rnd() * 0.25), lvl: a.lvl, pots: Math.min(6, 1 + Math.floor((ref.gold || 0) / 60)), pi: 0, stage: 'go', doT: 0, think: this.rnd() * 0.3, atkT: 0.4, skCd: 2 + this.rnd() * 3, potCd: 0, sayCd: 2 + this.rnd() * 6,
      say: null, spd: (0.85 + h01(a.id, 'spd') * 0.3), hurry: h01(a.id, 'hurry') < 0.35, lang: BL.botLang(a, this.lang), farT: 0, acc: 0, stuck: 0, pathT: 0, life: 0, anim0: 0, tr: BL.humanTraits(a), skCds: {}, reactT: 0, pauseT: 0, afkT: 0, dodgeCd: 0, iframe: 0, strafeT: 0, strafeS: 1, mp: 0, maxMp: Math.round(60 + a.lvl * 4) };
    n.mp = n.maxMp; n.pots = Math.min(6, 1 + Math.floor((ref.gold || 0) / 60));
    n.wander = { x: n.x, y: n.y, t: 0 }; n.home = { x: n.x, y: n.y };
    stat(this, 'spawned'); if (how === 'arrive' && this.fxm && dist(n, p) < 360) this.fx('spawn/spawn-portal', n.x, n.y, { light: 0.2 });
    if (town && how === 'arrive') this.botSay(n, 'arrive', 0.5);
    if (how === 'arrive') this.botServerMsg(n, 'join');
    return n;
  };
  P.refreshAmbient = function (soft) {
    const sim = this.sim; if (!sim || !this.map) return; const kind = this.mapDef.kind, keep = this.npcs.filter(n => !n.adv);
    const ok = (kind === 'city' || kind === 'field' || kind === 'dungeon') && !this.arena;
    for (const a of sim.adventurers) if (a.vis) a.vis = false; // re-flagged below for bots that are really on screen
    if (!ok) { this.npcs = keep; return; }
    const cap = BL.BOT_CAPS[kind === 'city' ? 'city' : kind], mapId = kind === 'city' ? 'town' : this.mapDef.id;
    const list = sim.ambient(mapId, cap).slice(); const pu = this.partyUntil || {}; for (const id in pu) { if (pu[id] <= this.time) { delete pu[id]; continue; } if (!list.some(a => a.id === id)) { const a = sim.adventurers.find(x => x.id === id); if (a && a.alive !== false && !a.retired) list.push(a); } } const old = new Map(this.npcs.filter(n => n.adv).map(n => [n.adv.id, n])), want = new Set(list.map(a => a.id)), out = keep.slice();
    for (const a of list) {
      let n = old.get(a.id);
      if (!n) { n = this.makeBot(a, pu[a.id] && kind !== 'city' ? 'init' : soft ? 'arrive' : 'init'); if (!n) continue; if (pu[a.id]) { n.pp = { until: pu[a.id] }; n.mode = kind === 'city' ? 'plan' : 'seek'; } if (soft && n.mode !== 'enter') n.mode = kind === 'city' ? 'plan' : 'seek'; }
      else { if (n.lvl < a.lvl && dist(n, this.player) < SHOW_FX) { this.fx('ui/level-up', n.x, n.y + 2, { light: 0.3 }); this.floatText(n.x, n.y - 36, 'LEVEL UP', '#ffe45a', 0.8); this.botSay(n, 'levelup', 1); } if (n.lvl !== a.lvl) { n.lvl = a.lvl; n.st = BL.botStats(a); n.maxHp = n.st.maxHp; n.hp = Math.min(n.maxHp, n.hp + n.maxHp * 0.3); } n.adv = a; n.ref = sim.adventurers.find(x => x.id === a.id) || n.ref; if (n.planKey !== (a.plan || []).join()) { n.planKey = (a.plan || []).join(); if (n.mode !== 'leave') { n.pi = 0; n.stage = 'go'; } } }
      n.planKey = (a.plan || []).join(); out.push(n);
    }
    for (const [id, n] of old) if (!want.has(id)) { if (n.pp) { out.push(n); continue; } if (n.mode === 'dead' || n.mode === 'leave') { out.push(n); continue; } if (dist(n, this.player) > MID) continue; this.botLeave(n); out.push(n); }
    this.npcs = out;
  };
  P.botLeave = function (n) {
    if (n.mode === 'leave' || n.mode === 'dead') return; n.mode = 'leave'; stat(this, 'left'); this.botServerMsg(n, 'leave'); n.leaveT = 45; n.path = null; n.tgt = null; this.botSay(n, 'leave', 0.7);
    const target = this.mapDef.kind === 'city' ? (n.ref && n.ref.map) || 'emerald_edge' : (n.ref && n.ref.map) || 'town'; n.gate = this.botGatePos(target, hashStr(n.adv.id));
  };

  // ---------------------------------------------------------------------------------------------------------------
  // movement (A* with straight-line fallback, stuck recovery)
  // ---------------------------------------------------------------------------------------------------------------
  /** walk toward (tx,ty); returns true when within `arrive` px. */
  P.botGo = function (n, tx, ty, speed, dt, arrive = 6) {
    const m = this.map, dx = tx - n.x, dy = ty - n.y, d = Math.hypot(dx, dy); if (d <= arrive) { n.moving = false; return true; }
    let wx = tx, wy = ty;
    if (!hasLOS(m, n.x, n.y, tx, ty)) {
      const key = ((tx / TS) | 0) + ',' + ((ty / TS) | 0); n.pathT -= dt;
      if ((!n.path || n.pathGoal !== key || n.pathT <= 0) && this._botPathFrame !== this.time) { this._botPathFrame = this.time; const p = findPath(m, n.x, n.y, tx, ty, this.time, { maxNodes: 2600 }); n.pathT = 1.4 + this.rnd() * 0.6; if (p !== undefined) { n.path = p; n.pathGoal = key; } }
      if (n.path && n.path.length) { while (n.path.length && Math.hypot(n.path[0].x - n.x, n.path[0].y - n.y) < 5) n.path.shift(); if (n.path.length) { wx = n.path[0].x; wy = n.path[0].y; } }
    } else n.path = null;
    const a = Math.atan2(wy - n.y, wx - n.x), step = speed * dt, ox = n.x, oy = n.y;
    tryMove(m, n, Math.cos(a) * step, Math.sin(a) * step, 5);
    if (Math.hypot(n.x - ox, n.y - oy) < step * 0.25) { n.stuck += dt; if (n.stuck > 0.5) { const s = n.stuck % 1 < 0.5 ? 1 : -1; tryMove(m, n, Math.cos(a + 1.57 * s) * step, Math.sin(a + 1.57 * s) * step, 5); } if (n.stuck > 3) { n.stuck = 0; n.path = null; const f = this.botFree(tx, ty, 6); if (f && (n.stuckJumps = (n.stuckJumps || 0) + 1) > 1) { n.x = f.x; n.y = f.y; n.stuckJumps = 0; } } } else n.stuck = Math.max(0, n.stuck - dt);
    n.dir = dirFromAngle(a); n.flip = false; n.moving = true; n.anim = 'walk'; return false;
  };
  const face = (n, tx, ty) => { n.dir = dirFromAngle(Math.atan2(ty - n.y, tx - n.x)); n.flip = false; };

  // ---------------------------------------------------------------------------------------------------------------
  // speech bubbles
  // ---------------------------------------------------------------------------------------------------------------
  P.botSay = function (n, kind, chance = 1) {
    if (n.sayCd > 0 || (chance < 1 && this.rnd() > chance) || dist(n, this.player) > SHOW_FX) return; if ((this._bubbles || 0) >= 5) return;
    const b = BL.pickBubble(kind, n.adv, this.rnd, n.lang); if (!b) return; n.say = { text: b.text, emote: b.emote, t: 0, dur: 2.4 + b.text.length * 0.06 }; n.sayCd = 7 + this.rnd() * 9; stat(this, 'bubbles'); this._bubbles = (this._bubbles || 0) + 1; this.botLogChat(n, b.text, kind);
  };
  // ---------------------------------------------------------------------------------------------------------------
  // social layer: chat log, server messages, reactions, replies to typed chat, party / trade with the player
  // ---------------------------------------------------------------------------------------------------------------
  const NOISY = new Set(['kill', 'drink', 'lowhp', 'flee', 'rest', 'sell', 'buy', 'repair', 'quest', 'emote', 'dodge', 'miss', 'loot', 'afk']);
  /** a bubble line also appears in the chat log as local chat (rate limited, skips noisy self-talk) */
  P.botLogChat = function (n, text, kind) {
    if (NOISY.has(kind) && kind !== 'loot' || !this.msgLog || this.time < (this._chatLogT || 0)) return; this._chatLogT = this.time + 2.5;
    this.msgLog.push('chat', '[' + n.adv.name + '] ' + text, CLS_COL[n.adv.cls] || '#fff', this.time);
  };
  /** "[Name] entered / left the realm" system lines for arrivals and departures (rare, rate limited) */
  P.botServerMsg = function (n, kind) {
    if (!this.msgLog || this.time < (this._srvMsgT || 0) || this.rnd() > 0.3) return; this._srvMsgT = this.time + 25; const th = this.lang === 'th', a = n.adv;
    this.msgLog.push('sys', (th ? '[ระบบ] ' : '[System] ') + a.name + ' Lv' + a.lvl + (kind === 'join' ? (th ? ' เข้าสู่โลก' : ' entered the realm') : (th ? ' ออกจากเมือง' : ' left the area')), '#8fd8ff', this.time);
  };
  /** forced bubble + log line (replies, reactions) */
  P.botSpeak = function (n, text, emote = '') {
    if (!n || !n.adv || n.mode === 'dead' || n.gone) return; n.say = { text, emote, t: 0, dur: 2.6 + text.length * 0.06 }; n.sayCd = 5 + this.rnd() * 5; stat(this, 'bubbles');
    if (this.msgLog) this.msgLog.push('chat', '[' + n.adv.name + '] ' + text, CLS_COL[n.adv.cls] || '#fff', this.time);
  };
  /** nearby bots react to what happens to the player / the world */
  P.botReact = function (kind, chance = 0.5, radius = 420) {
    if (!this.npcs) return; let k = 0; for (const o of this.npcs) { if (!o.adv || o.mode === 'dead' || o.mode === 'leave' || dist(o, this.player) > radius || this.rnd() > chance * (o.tr ? o.tr.chatty + 0.3 : 1) || k >= 2) continue; k++; const b = BL.pickBubble(kind, o.adv, this.rnd, o.lang); if (b) this.later(0.8 + this.rnd() * 2.2, () => this.botSpeak(o, b.text, b.emote)); }
  };
  P.botInitEvents = function () {
    if (this._botEv) return; this._botEv = true;
    this.on('boss', () => this.botReact('bossdown', 0.7)); this.on('levelup', () => this.botReact('congrats', 0.6)); this.on('death', () => this.botReact('ondeath', 0.5));
  };
  /** the player typed `text`: pending invitations get answered first, otherwise up to 3 near bots may answer (after a typing delay) */
  P.botHearChat = function (text) {
    if (!this.npcs) return false; const p = this.player, pend = this._pending && this._pending.until > this.time && !this._pending.bot.gone ? this._pending : null;
    const near = this.npcs.filter(n => n.adv && n.mode !== 'dead' && n.mode !== 'leave' && dist(n, p) < 260 && !n.typing).sort((a, b) => dist(a, p) - dist(b, p) + (this.rnd() - 0.5) * 60);
    if (pend && near.includes(pend.bot)) { near.splice(near.indexOf(pend.bot), 1); near.unshift(pend.bot); }
    let answered = 0;
    for (const n of near.slice(0, 3)) {
      const ctx = pend && pend.bot === n ? { pending: pend.kind } : {}; const r = BL.chatReply(text, n.adv, this.rnd, this.lang, ctx); if (!r) continue;
      if (ctx.pending && (r.intent === 'yes' || r.intent === 'no')) this._pending = null;
      n.typing = true; face(n, p.x, p.y); n.say = { text: '...', emote: '', t: 0, dur: r.delay + 0.2 };
      this.later(r.delay + answered * 1.1, () => { n.typing = false; if (n.gone || n.mode === 'dead') return; this.botSpeak(n, r.text); if (r.action === 'joinParty') this.botJoinPlayer(n); else if (r.action === 'openTrade') this.ui.show('trade', n.adv.id); });
      stat(this, 'replies'); answered++; if (answered >= 2) break;
    }
    return answered > 0;
  };
  /** a bot becomes the player's temporary party member: follows, tanks / heals, leaves after a while */
  P.botJoinPlayer = function (n, secs = 150) {
    n.pp = { until: this.time + secs }; n.sit = false; stat(this, 'joined'); const th = this.lang === 'th'; (this.partyUntil || (this.partyUntil = {}))[n.adv.id] = n.pp.until;
    this.msgLog?.push('sys', th ? '[ปาร์ตี้] ' + n.adv.name + ' เข้าร่วมปาร์ตี้ของคุณ (ชั่วคราว)' : '[Party] ' + n.adv.name + ' joined your party (temporary)', '#9be37a', this.time);
  };
  P.botLeavePlayer = function (n, kicked) { n.pp = null; if (this.partyUntil) delete this.partyUntil[n.adv.id]; this.msgLog?.push('sys', this.lang === 'th' ? '[ปาร์ตี้] ' + n.adv.name + (kicked ? ' ถูกเตะออกจากปาร์ตี้' : ' ออกจากปาร์ตี้') : '[Party] ' + n.adv.name + (kicked ? ' was kicked from your party' : ' left your party'), '#9be37a', this.time); if (!kicked) this.botSay(n, 'leave', 1); };
  /** a bot asks the player something (party / trade); the player answers in chat */
  P.botInvite = function (n, kind) {
    n.invited = true; this._pending = { bot: n, kind, until: this.time + 20 }; const b = BL.pickBubble(kind === 'party' ? 'inviteParty' : 'inviteTrade', n.adv, this.rnd, this.lang === 'th' ? 'th' : 'en'); n.sayCd = 0; this.botSpeak(n, b.text, '?'); stat(this, 'invites');
    this.msgLog?.push('sys', this.lang === 'th' ? '[แชท] พิมพ์ "ได้" หรือ "ไม่" เพื่อตอบ ' + n.adv.name : '[Chat] type "yes" or "no" to answer ' + n.adv.name, '#ffe27a', this.time);
  };
  /** background world / guild channel chatter in the log (people you cannot see) */
  P.botChannel = function () {
    const sim = this.sim; if (!sim || !this.msgLog) return; const pool = sim.adventurers.filter(a => a.alive && !a.retired); if (!pool.length) return; const a = pool[(this.rnd() * pool.length) | 0];
    const guild = a.guild && this.rnd() < 0.4, lang = BL.botLang(a, this.lang), tag = guild ? (this.lang === 'th' ? '[กิลด์]' : '[Guild]') : (this.lang === 'th' ? '[โลก]' : '[World]');
    this.msgLog.push('chat', tag + ' ' + a.name + ': ' + BL.channelLine(a, this.rnd, lang), guild ? '#7fe08a' : '#ffd890', this.time); stat(this, 'channel');
  };
  /** a ground drop a bot wants (fair play: the player gets first pick; legendary / boss drops are left alone) */
  P.botLootTarget = function (n) {
    const p = this.player, tr = n.tr; let best = null, bs = 1e9; const reach = 90 + tr.loot * 120;
    for (const d of this.drops) {
      if (d.t < 1.2 + tr.react || (d.inst?.rarity || 0) >= 4 || d.base?.type === 'gold' && false) continue; if (d.claimed && d.claimed !== n && !d.claimed.gone && d.claimed.mode !== 'dead' && dist(d.claimed, d) < dist(n, d)) continue;
      const db = dist(n, d), dp = dist(p, d); if (db > reach || (dp < db * 0.9 && d.t < 6)) continue; if (db < bs) { bs = db; best = d; }
    }
    return best;
  };
  P.botTakeDrop = function (n, d) {
    const i = this.drops.indexOf(d); if (i < 0) return; this.drops.splice(i, 1); stat(this, 'looted'); const sim = this.sim;
    if (n.ref && sim.materials?.length) sim._addInv(n.ref, sim.materials[(this.rnd() * sim.materials.length) | 0], 1);
    if (dist(n, this.player) < SHOW_FX) { this.floatText(d.x, d.y - 10, '+', '#ffe9a8', 0.6); this.fx('pickups/collect-burst', d.x, d.y - 4, { light: 0.2 }); if (dist(n, this.player) < 90 && this.rnd() < 0.5) this.botSay(n, 'sorry', 1); else if ((d.inst?.rarity || 0) >= 2) this.botSay(n, 'loot', 0.6); }
  };
  P.botDodge = function (n, m) {
    const a = Math.atan2(n.y - m.y, n.x - m.x), s = this.rnd() < 0.5 ? 1 : -1; let ang = a + 1.45 * s; if (blocked(this.map, n.x + Math.cos(ang) * 24, n.y + Math.sin(ang) * 24, 5)) ang = a - 1.45 * s;
    n.dash = { vx: Math.cos(ang) * 190, vy: Math.sin(ang) * 190, t: 0.22 }; n.iframe = 0.42; n.dodgeCd = 2.4 + this.rnd() * 1.5; n.anim = 'walk'; n.dir = dirFromAngle(ang); stat(this, 'dodges');
    if (dist(n, this.player) < SHOW_FX) this.fx('spawn/poof', n.x, n.y - 2, { light: 0.1 });
  };

  // ---------------------------------------------------------------------------------------------------------------
  // per-frame driver
  // ---------------------------------------------------------------------------------------------------------------
  P.updateAmbient = function (dt) {
    if (!this.sim || !this.map) return; const bt = this._bt || (this._bt = { t: 1, sim: 0, ch: 14 }); bt.t -= dt; this.botInitEvents(); if ((bt.ch -= dt) <= 0) { bt.ch = 22 + this.rnd() * 30; this.botChannel(); }
    if (bt.t <= 0) { bt.t = 2.2; this.refreshAmbient(true); }
    const p = this.player; this._bubbles = 0; let any = false;
    for (const n of this.npcs) {
      if (!n.adv) continue; any = true; const d = dist(n, p); n.life += dt; if (n.sayCd > 0) n.sayCd -= dt; if (n.pp && this.time > n.pp.until) this.botLeavePlayer(n); if (n.say) { n.say.t += dt; if (n.say.t > n.say.dur) n.say = null; else this._bubbles++; }
      const lod = d < NEAR ? 0 : d < MID ? 1 : 2; n.acc += dt;
      if (lod === 1 && n.acc < 0.15) { n.animT += dt; continue; } const step = n.acc; n.acc = 0; n.animT += step;
      if (n.hitT > 0) n.hitT -= step;
      try { if (this.mapDef.kind === 'city') this.botTown(n, step, lod, d); else this.botField(n, step, lod, d); } catch (e) { console.warn('bot', e); n.mode = 'leave'; }
      if (n.ref) n.ref.vis = !n.noVis && this.mapDef.kind !== 'city' && lod < 2 && n.mode !== 'dead' && n.mode !== 'leave';
    }
    if (any && this.mapDef.kind !== 'city') this.botMonsterPass(dt);
    if (this.npcs.some(n => n.gone)) this.npcs = this.npcs.filter(n => !n.gone);
  };

  // ---------------------------------------------------------------------------------------------------------------
  // TOWN
  // ---------------------------------------------------------------------------------------------------------------
  const INTENT_FACE_T = { repair: [5.5, 9], rest: [7, 12], chat: [6, 12], party: [6, 10], quest: [4, 7], sell: [3.5, 6], buy: [3.5, 6] };
  P.botSpot = function (n, d, intent) {
    let q = 0; if (!(intent === 'chat' || intent === 'party' || intent.startsWith('loiter')) && d.id) for (const o of this.npcs) if (o.adv && o !== n && o.poi && o.poi.id === d.id && (o.stage === 'do' || o.stage === 'go') && o.adv.id < n.adv.id) q++;
    const key = intent + '|' + n.pi + '|' + q + '|' + (n.loiterK || 0); if (n.spot && n.spot.key === key) return n.spot.v; n.spot = { key, v: this.botSpotRaw(n, d, intent, q) }; return n.spot.v;
  };
  P.botSpotRaw = function (n, d, intent, q) {
    const h = hashStr(n.adv.id + intent), ring = intent === 'chat' || intent === 'party' || intent.startsWith('loiter');
    const ang = ring ? (h % 360) / 360 * 6.283 : 0.9 + (h % 100) / 100 * 1.3, r = (ring ? 26 + (h >> 4) % 14 : 14 + (h >> 4) % 12) + (ring ? 0 : q * 11); const c = this.botFree(d.x + Math.cos(ang) * r, d.y + Math.sin(ang) * r * (ring ? 0.8 : 1)); return c || { x: d.x, y: d.y };
  };
  P.botTown = function (n, dt, lod, d) {
    const pois = this.botPois(), sim = this.sim;
    if (n.mode === 'dead') { n.deadT -= dt; if (n.deadT <= 0) n.gone = true; return; }
    if (n.mode === 'leave') {
      n.leaveT -= dt; const g = n.gate || (n.gate = this.botGatePos((n.ref && n.ref.map) || 'emerald_edge')); if (!g) { n.gone = true; return; }
      if (lod === 2) n.farT += dt; const far = lod === 2 && n.farT > dist(n, g) / 50;
      if (far || this.botGo(n, g.x, g.y, 44 * n.spd + (n.hurry ? 10 : 0), dt, 12) || n.leaveT <= 0) { if (lod < 2 && dist(n, this.player) < SHOW_FX) this.fx('spawn/poof', n.x, n.y - 4); n.gone = true; }
      return;
    }
    if (n.mode === 'enter') { const it = (n.adv.plan || [])[0], dst = (it && BL.intentDest(it, pois, hashStr(n.adv.id))) || { x: this.map.start.x, y: this.map.start.y }; if (lod === 2 || this.botGo(n, dst.x, dst.y + 14, 34 * n.spd, dt, 30)) n.mode = 'plan'; if (lod === 2) { n.x = dst.x; n.y = dst.y + 14; } return; }
    const plan = n.adv.plan || [], idle = n.pi >= plan.length; let intent = idle ? 'loiter' : plan[n.pi];
    if (n.stage === 'go') {
      let dst;
      if (intent === 'loiter') { const f = pois.find(q => q.kind === 'prop' && q.prop === 'fountain') || { x: this.map.start.x, y: this.map.start.y }; dst = this.botSpot(n, f, 'loiter' + (n.loiterK || 0)); }
      else { const p0 = BL.intentDest(intent, pois, hashStr(n.adv.id) + n.pi); if (!p0) { n.pi++; return; } n.poi = p0; dst = this.botSpot(n, p0, intent); }
      const spd = (n.hurry || intent === 'sell' && plan.length > 3 ? 46 : 26) * n.spd;
      if (lod === 2) { n.farT += dt; if (n.farT > dist(n, dst) / spd) { n.x = dst.x; n.y = dst.y; n.farT = 0; n.stage = 'do'; n.doT = 4; } return; }
      n.farT = 0; if (this.botGo(n, dst.x, dst.y, spd, dt, 5)) { n.stage = 'do'; const r = INTENT_FACE_T[intent] || [5, 9]; n.doT = r[0] + this.rnd() * (r[1] - r[0]); n.moving = false; n.anim = 'idle'; if (n.poi && intent !== 'chat') face(n, n.poi.x, n.poi.y - 8); this.botSay(n, intent === 'loiter' ? 'chat' : intent, 0.85); n.swing = 0; }
      return;
    }
    // stage 'do': animations at the point of interest
    n.doT -= dt; n.moving = false; n.anim = 'idle'; n.sit = intent === 'rest';
    if (intent === 'repair') { n.swing = (n.swing || 0) - dt; if (n.swing <= 0) { n.swing = 1.1; n.anim = 'attack'; n.animT = 0; n.animAt = n.life; if (lod === 0 && d < SHOW_FX && n.poi) this.fx('impacts/hit-flash', n.poi.x, n.poi.y - 6, { light: 0.2 }); } if (n.life - (n.animAt || -9) < 0.5) n.anim = 'attack'; }
    else if (intent === 'chat' || intent === 'party' || intent === 'loiter') {
      n.look2 = (n.look2 || 0) - dt; if (n.look2 <= 0) { n.look2 = 1.5 + this.rnd() * 3; let best = null, bd = 90; for (const o of this.npcs) { if (!o.adv || o === n) continue; const dd = dist(o, n); if (dd < bd) { bd = dd; best = o; } } if (best) face(n, best.x, best.y); else n.dir = ['down', 'left', 'right', 'up', 'down_left', 'down_right'][(this.rnd() * 6) | 0]; if (best && this.rnd() < 0.5) this.botSay(n, intent === 'party' ? 'party' : 'chat', 0.6); else if (this.rnd() < 0.12) this.botSay(n, 'emote', 1); }
    } else if (intent === 'rest') { if (lod === 0 && d < SHOW_FX && ((n.life * 2) | 0) % 5 === 0 && (n.healFx || 0) < n.life - 2) { n.healFx = n.life; this.fx('holy/heal', n.x, n.y, { light: 0.3 }); } }
    else if (n.poi) { n.look2 = (n.look2 || 0) - dt; if (n.look2 <= 0) { n.look2 = 2 + this.rnd() * 2; if (this.rnd() < 0.4) n.dir = ['down', 'left', 'right'][(this.rnd() * 3) | 0]; else face(n, n.poi.x, n.poi.y - 8); } }
    if (n.doT <= 0) { n.sit = false; n.stage = 'go'; if (intent === 'loiter') { n.pi = plan.length; n.loiterK = ((n.loiterK || 0) + 1) % 5; } else n.pi++; }
    // greet the player when they stand close
    if (d < 90 && !n.invited && n.life > 6 && !(this._pending && this._pending.until > this.time) && n.mode === 'plan' && n.stage === 'do' && (n.adv.pers?.social ?? 0.5) > 0.6 && h01(n.adv.id, 'inv' + ((this.time / 200) | 0)) < 0.45) this.botInvite(n, h01(n.adv.id, 'k') < 0.7 ? 'party' : 'trade');
    if (d < 60 && !n.greeted && n.life > 3) { n.greeted = true; this.botSay(n, 'hello', 0.5); face(n, this.player.x, this.player.y); } else if (d > 160) n.greeted = false;
  };

  // ---------------------------------------------------------------------------------------------------------------
  // FIELD / DUNGEON
  // ---------------------------------------------------------------------------------------------------------------
  P.botSkills = function (cls, lvl) { const k = cls + (lvl >> 3), c = this._botSk || (this._botSk = {}); if (!c[k]) c[k] = (getGameData().ALL_SKILLS || []).filter(s => s.cls === cls && s.type === 'active' && s.status === 'implemented' && (s.lvlReq || 1) <= lvl && (ATTACK_KINDS.has(s.kind) || SELF_KINDS.has(s.kind))); return c[k]; };
  P.botProxy = function (n, aim, tx, ty) { const g = Object.create(this); g.player = { x: n.x, y: n.y, r: 5, h: 22, dir: n.dir, flip: false, hp: n.hp, maxHp: n.maxHp, status: {}, stats: {}, dead: false }; g.aimWorld = { x: tx ?? n.x + Math.cos(aim) * 60, y: ty ?? n.y + Math.sin(aim) * 60 }; g._groundT = { x: g.aimWorld.x, y: g.aimWorld.y }; return g; };
  P.botHurtMon = function (n, m, dmg, fx = true) {
    if (m.dead || m.invuln) return false; m.hp -= dmg; m.hitT = 0.12; m.aggro = true; m.wasAggro = true;
    if (dist(m, this.player) > 40 || !m.teamTarget) { m._bt = n; m.teamTarget = n; }
    if (fx && dist(n, this.player) < SHOW_FX) { hitVfx(this, m.x, m.y - 6, 'physical', false, Math.atan2(m.y - n.y, m.x - n.x)); this.floatText(m.x, m.y - m.h - 2, String(dmg), '#ffe9a8', 0.6); }
    if (m.hp <= 0) { this.botKill(n, m); return true; } return false;
  };
  P.botKill = function (n, m) {
    m.hp = 0; m.dead = true; m.anim = 'death'; m.animT = 0; m.deathT = 0; m.tele = null; m._bt = null; m.teamTarget = null;
    this.fx(m.def.look?.body === 'undead' || m.def.look?.body === 'skull' ? 'spawn/soul-rise' : 'spawn/poof', m.x, m.y - 4);
    const em = this.emods || {}; if (!m.boss && !m.doppel && this.mapDef.kind !== 'dungeon' && this.mapDef.kind !== 'arena') this.respawnQ.push({ t: (30 + this.rnd() * 30) / (em.spawnMul || 1), def: m.def, x: m.home.x, y: m.home.y });
    const sim = this.sim; stat(this, 'kills'); sim.creditKill(n.adv.id, { lvl: m.lvl, rank: m.rank }); n.kills = (n.kills || 0) + 1; n.streak = (n.streak || 0) + 1; if (n.pp) this.partyKillExp?.(n, m);
    if (n.streak % 4 === 0) this.botSay(n, 'kill', 0.8);
    // loot: a bot takes some drops (into its bag) and leaves others on the ground for the player
    if (this.drops.length < 40 && this.rnd() < 0.3 && !m.mutation) {
      let items = []; try { items = rollDrops({ ...m.def, rank: m.rank, lvl: m.lvl }, { mf: 0, lvl: m.lvl, data: getGameData(), partySize: 1 }, this.rnd, this._botPity || (this._botPity = {})); } catch (e) { items = []; }
      for (const it of items.slice(0, 2)) { if (this.rnd() < 0.5 && it.id !== '__gold') this.dropItem(it, m.x + (this.rnd() - 0.5) * 18, m.y + (this.rnd() - 0.5) * 8); else if (n.ref) sim._addInv(n.ref, sim.materials[(this.rnd() * sim.materials.length) | 0], 1); }
    }
    n.tgt = null;
  };
  P.botHurt = function (n, m) {
    if (n.mode === 'dead') return; const dmg = BL.fightDamage(n.ref || n.adv, m, this.rnd); n.hp -= dmg; n.hitT = 0.15;
    if (dist(n, this.player) < SHOW_FX) { this.fx('impacts/hit-flash', n.x, n.y - 10); this.floatText(n.x, n.y - 30, String(dmg), '#ff8a7a', 0.6); }
    if (n.hp <= 0) this.botDie(n); else if (n.hp < n.maxHp * 0.3) this.botSay(n, 'lowhp', 0.7);
  };
  P.botDie = function (n) {
    n.hp = 0; n.mode = 'dead'; n.dead = true; n.deadT = 3.2; n.anim = 'death'; n.animT = 0; n.moving = false; n.tgt = null; n.sit = false;
    if (dist(n, this.player) < SHOW_FX) { this.fx('spawn/soul-rise', n.x, n.y); this.botSay(n, 'die', 1); }
    for (const o of this.npcs) if (o.adv && o !== n && !o.dead && dist(o, n) < 170 && this.rnd() < 0.35) this.later(0.8 + this.rnd(), () => this.botSay(o, 'ondeath', 1));
    stat(this, 'deaths'); this.sim.creditDeath(n.adv.id); if (n.ref) n.ref.vis = false; n.noVis = true;
  };
  /** monsters near bots: pick the nearest of player / bot as victim, resolve their strikes against bots */
  P.botMonsterPass = function (dt) {
    const p = this.player; const bots = this.npcs.filter(n => n.adv && !n.dead && (n.mode === 'fight' || n.mode === 'flee' || n.mode === 'drink' || n.mode === 'seek' || n.mode === 'rest'));
    for (const m of this.monsters) {
      if (m.dead || m.ally || m.boss) { if (m._bt) { m._bt = null; if (m.teamTarget && m.teamTarget.adv) m.teamTarget = null; } continue; }
      let bt = m._bt; if (bt && (bt.dead || bt.gone || bt.mode === 'leave')) { bt = m._bt = null; if (m.teamTarget && m.teamTarget.adv) m.teamTarget = null; }
      if (!bt && !m.aggro && m.spawnT <= 0) { // an idle monster wakes up when a bot walks into its aggro range
        for (const b of bots) { const dd = dist(b, m); if (dd < Math.min(110, (m.def.aggro || 100) * 0.8) && dist(m, p) > (m.def.aggro || 100)) { bt = m._bt = b; break; } }
        if (!bt) continue; m.aggro = true; m.wasAggro = true;
      }
      if (!bt) continue;
      const dp = dist(m, p), db = dist(m, bt);
      if (dp < db * 0.9 && dp < (m.def.aggro || 120) * 1.3) { if (m.teamTarget === bt) m.teamTarget = null; } else if (m.teamTarget !== bt) m.teamTarget = bt;
      if (db > 420) { m._bt = null; m.teamTarget = null; m.aggro = false; continue; }
      if (m.teamTarget === bt) {
        const wind = m.state === 'windup'; if (wind && !m._wasWind) bt._dodgePlan = bt.dodgeCd <= 0 && bt.tr && this.rnd() < bt.tr.dodge ? { at: this.time + bt.tr.react * 0.7, m } : null;
        if (bt._dodgePlan && bt._dodgePlan.m === m) { if (wind && this.time >= bt._dodgePlan.at) { this.botDodge(bt, m); bt._dodgePlan = null; } else if (!wind) bt._dodgePlan = null; }
        if (m._wasWind && m.state === 'recover') { const reach = m.def.ai === 'ranged' || m.def.ai === 'caster' ? 175 : 30 + m.r + 8; if (db <= reach) { if (bt.iframe > 0 || bt.dash) { stat(this, 'dodged'); if (dist(bt, p) < SHOW_FX && this.rnd() < 0.3) this.botSay(bt, 'dodge', 1); } else this.botHurt(bt, m); } }
      }
      m._wasWind = m.state === 'windup';
    }
  };
  /** nearest valid hunting target for a bot (prefers monsters near the party leader) */
  P.botPickTarget = function (n, near) {
    const bravery = (n.adv.pers && n.adv.pers.bravery) || 0.5, lead = n.leader && n.leader !== n ? n.leader : null; let best = null, bs = 1e9;
    for (const m of this.monsters) {
      if (m.dead || m.ally || m.boss || m.spawnT > 0 || BL.tooStrong(n.lvl, m, bravery) || m.mutation) continue;
      let dd = dist(m, n); if (dd > near) continue; if (lead) dd = dd * 0.5 + dist(m, lead) * 0.8; if (m.aggro && m._bt && m._bt !== n) dd += 40; if (dist(m, this.player) < 50) dd += 120;
      if (dd < bs) { bs = dd; best = m; }
    }
    return best;
  };
  P.botField = function (n, dt, lod, d) {
    const map = this.map, sim = this.sim, p = this.player, st = n.st, adv = n.adv;
    if (n.mode === 'dead') { n.deadT -= dt; if (n.deadT <= 0) n.gone = true; return; }
    if (n.hp < n.maxHp && n.mode !== 'rest') n.hp = Math.min(n.maxHp, n.hp + n.maxHp * 0.004 * dt); // out-of-combat trickle
    if (n.mode === 'leave') {
      n.leaveT -= dt; const g = n.gate || (n.gate = this.botGatePos((n.ref && n.ref.map) || 'town')); if (!g) { n.gone = true; return; } if (lod === 2) n.farT += dt;
      if ((lod === 2 && n.farT > dist(n, g) / 55) || this.botGo(n, g.x, g.y, st.speed * 0.95, dt, 14) || n.leaveT <= 0) { if (lod < 2 && d < SHOW_FX) this.fx('spawn/poof', n.x, n.y - 4); n.gone = true; } return;
    }
    // far away: abstract (the sim handles the exp); now and then hop to a new hunting ground so bots are spread over the whole map
    if (lod === 2) { n.farT += dt; n.anim = 'idle'; n.moving = false; if (n.farT > 14 + h01(adv.id, 'far') * 10) { n.farT = 0; const pts = map.spawnPoints || []; if (pts.length) { let pool = pts; if (this.rnd() < 0.5) { const ring = pts.filter(q => { const dd = Math.hypot(q.x - p.x, q.y - p.y); return dd > 260 && dd < 820; }); if (ring.length) pool = ring; } const q = pool[(this.rnd() * pool.length) | 0]; const f = this.botFree(q.x, q.y); if (f && dist(f, p) > 240) { n.x = f.x; n.y = f.y; n.path = null; } } n.mode = 'seek'; n.tgt = null; } return; }
    // party: lowest id on this map leads
    if (adv.party) { n.leader = this.npcs.filter(o => o.adv && o.adv.party === adv.party && !o.dead && o.mode !== 'leave').sort((a, b) => a.adv.id < b.adv.id ? -1 : 1)[0] || null; } else n.leader = null;
    if (n.potCd > 0) n.potCd -= dt; if (n.skCd > 0) n.skCd -= dt; if (n.atkT > 0) n.atkT -= dt; if (n.animLock > 0) n.animLock -= dt;
    for (const k of ['reactT', 'pauseT', 'afkT', 'dodgeCd', 'iframe', 'tauntCd', 'healCd']) if (n[k] > 0) n[k] -= dt; n.mp = Math.min(n.maxMp, n.mp + n.maxMp * 0.018 * dt);
    if (n.dash) { const ds = n.dash; tryMove(map, n, ds.vx * dt, ds.vy * dt, 5); n.moving = true; n.anim = 'walk'; if ((ds.t -= dt) <= 0) n.dash = null; return; }
    if (n.pp) n.leader = p; else if (adv.party) { /* leader set above */ }
    n.think -= dt;
    if (n.think <= 0) {
      n.think = 0.25 + this.rnd() * 0.1; const tr = n.tr;
      let enemies = 0, strongNear = false;
      for (const m of this.monsters) { if (m.dead || m.ally) continue; const dd = dist(m, n); if (dd > 190) continue; if (m.aggro && (m._bt === n || m.teamTarget === n)) enemies++; if (m.aggro && !m.boss && BL.tooStrong(n.lvl, m, 0.4) && dd < 150) strongNear = true; }
      const boss = this.monsters.find(m => m.boss && !m.dead && !m.ally); const bossNear = !!boss && (dist(boss, n) < 230 || (boss.aggro && dist(boss, n) < 340)) && !this.arena;
      if (n.tgt && (n.tgt.dead || dist(n.tgt, n) > 460)) n.tgt = null;
      if (!n.tgt) n.tgt = this.botPickTarget(n, 520);
      n.enemiesNear = enemies; if (n.tgt !== n.lastTgt) { n.lastTgt = n.tgt; if (n.tgt) n.reactT = tr.react * (0.5 + this.rnd()); }
      if ((n.mode === 'fight') && !n.pauseT && this.rnd() < tr.hesitate) n.pauseT = 0.3 + this.rnd() * 0.6;
      if (!enemies && !n.tgt && !n.afkT && (n.mode === 'seek') && !n.leader && this.rnd() < tr.afkP) { n.afkT = 3 + this.rnd() * 6; n.look2 = 0; this.botSay(n, this.rnd() < 0.5 ? 'afk' : this.rnd() < 0.5 ? 'complain' : 'emote', 0.8); }
      this.botSupport(n);
      const dec = BL.fieldDecision({ potAt: tr.potAt, hpf: n.hp / n.maxHp, pots: n.pots > 0, potCd: n.potCd > 0, bossNear, strongNear, enemies, target: !!n.tgt, resting: n.mode === 'rest' });
      if (dec !== n.mode && !(n.mode === 'enter' && dec === 'seek')) { if (dec === 'flee' && n.mode !== 'flee') { n.fleeT = 4.5; this.botSay(n, 'flee', 1); n.threat = boss && bossNear ? boss : null; } if (dec === 'rest' && n.mode !== 'rest') this.botSay(n, 'rest', 0.5); n.mode = dec; n.path = null; }
      if (dec === 'seek' && n.mode !== 'enter') n.mode = 'seek';
    }
    n.moving = false; if (n.animLock <= 0 && n.anim !== 'death') n.anim = 'idle';
    const mode = n.mode;
    if (mode === 'enter') { const ea = Math.atan2(map.h * TS / 2 - n.home.y, map.w * TS / 2 - n.home.x); if (this.botGo(n, n.home.x + Math.cos(ea) * 70, n.home.y + Math.sin(ea) * 70, st.speed * 0.7, dt, 14) || n.life > 8) n.mode = 'seek'; return; }
    if (mode === 'drink') { if (n.pots > 0 && n.potCd <= 0) { n.pots--; n.potCd = 6; stat(this, 'potions'); n.hp = Math.min(n.maxHp, n.hp + n.maxHp * 0.45); if (d < SHOW_FX) { this.fx('holy/heal', n.x, n.y, { light: 0.4 }); this.floatText(n.x, n.y - 30, '+' + Math.round(n.maxHp * 0.45), '#6f6', 0.6); this.botSay(n, 'drink', 0.6); } n.anim = 'cast'; n.animT = 0; n.animLock = 0.4; } n.mode = n.tgt ? 'fight' : 'seek'; return; }
    if (mode === 'rest') { n.sit = true; n.hp = Math.min(n.maxHp, n.hp + n.maxHp * 0.05 * dt); if (d < SHOW_FX && n.life - (n.healFx || -9) > 2.5) { n.healFx = n.life; this.fx('holy/heal', n.x, n.y, { light: 0.25 }); } if (n.hp >= n.maxHp * 0.9) { n.sit = false; n.mode = 'seek'; } return; }
    n.sit = false;
    if (mode === 'flee') {
      n.fleeT -= dt; const th = n.threat && !n.threat.dead ? n.threat : null; let ax = n.x - this.map.w * TS / 2, ay = n.y - this.map.h * TS / 2;
      if (th) { ax = n.x - th.x; ay = n.y - th.y; } else for (const m of this.monsters) { if (!m.dead && m.aggro && (m._bt === n) && dist(m, n) < 200) { ax = n.x - m.x; ay = n.y - m.y; break; } }
      const g = this.botGatePos('town'); const gd = g ? dist(n, g) : 9e9; let tx = n.x + ax, ty = n.y + ay; if (g && gd < 700) { tx = g.x; ty = g.y; }
      this.botGo(n, tx, ty, st.speed * 1.12, dt, 10); if (n.fleeT <= 0) { if (n.hp < n.maxHp * 0.4 || n.threat) { stat(this, 'retreats'); sim.creditRetreat(adv.id); n.noVis = true; this.botLeave(n); } else n.mode = 'seek'; }
      return;
    }
    // fight / seek
    let tgt = n.tgt; if (tgt && tgt.dead) tgt = n.tgt = null;
    if (tgt) {
      const dd = dist(tgt, n), reach = st.ranged ? st.range : st.range + tgt.r * 0.6, want = st.ranged ? reach * 0.85 : reach * 0.8;
      if (dd > want || (st.ranged && !hasLOS(map, n.x, n.y, tgt.x, tgt.y))) { this.botGo(n, tgt.x, tgt.y, st.speed * (dd > 140 ? 1 : 0.9), dt, want * 0.6); n.mode = 'fight'; }
      else { face(n, tgt.x, tgt.y); n.mode = 'fight'; if (n.pauseT > 0) { n.anim = 'idle'; return; }
        if (st.ranged && n.tr.kite && n.animLock <= 0) { // kite: back off from anything that closes in, strafe while the shot is on cooldown
          let thr = null, td = 78; for (const m of this.monsters) if (!m.dead && !m.ally && m.aggro && (m === tgt || m._bt === n || m.teamTarget === n)) { const q = dist(m, n); if (q < td) { td = q; thr = m; } }
          if (thr && n.atkT > 0.1) { const a = Math.atan2(n.y - thr.y, n.x - thr.x); tryMove(map, n, Math.cos(a) * st.speed * 0.85 * dt, Math.sin(a) * st.speed * 0.85 * dt, 5); n.moving = true; n.anim = 'walk'; n.dir = dirFromAngle(a + Math.PI); }
          else if (!thr && n.atkT > 0.2) { if ((n.strafeT -= dt) <= 0) { n.strafeT = 1.2 + this.rnd() * 1.5; n.strafeS = -n.strafeS; } const a = Math.atan2(tgt.y - n.y, tgt.x - n.x) + 1.57 * n.strafeS; tryMove(map, n, Math.cos(a) * st.speed * 0.32 * dt, Math.sin(a) * st.speed * 0.32 * dt, 5); n.moving = true; n.anim = 'walk'; }
        } else if (st.ranged && dd < st.range * 0.4) { const a = Math.atan2(n.y - tgt.y, n.x - tgt.x); tryMove(map, n, Math.cos(a) * st.speed * 0.5 * dt, Math.sin(a) * st.speed * 0.5 * dt, 5); n.moving = true; n.anim = 'walk'; }
        if (n.atkT <= 0 && n.reactT <= 0) this.botAttack(n, tgt, d);
        if (!tgt.aggro && dist(tgt, p) > 80) { tgt.aggro = true; tgt._bt = n; tgt.teamTarget = n; } }
      return;
    }
    // no target: pick up a drop, stand around (AFK), follow the party leader or walk the farming route
    if (n.afkT > 0) { n.anim = 'idle'; n.look2 = (n.look2 || 0) - dt; if (n.look2 <= 0) { n.look2 = 0.8 + this.rnd() * 1.6; n.dir = ['down', 'left', 'right', 'up', 'down_left', 'down_right', 'up_left', 'up_right'][(this.rnd() * 8) | 0]; } return; }
    if (!n.lootD || !this.drops.includes(n.lootD)) { n.lootD = n.tr.loot > 0.45 && this.drops.length && this.rnd() < 0.5 ? this.botLootTarget(n) : null; if (n.lootD) n.lootD.claimed = n; }
    if (n.lootD) { if (this.botGo(n, n.lootD.x, n.lootD.y, st.speed * 0.95, dt, 12)) { this.botTakeDrop(n, n.lootD); n.lootD = null; } return; }
    const lead = n.leader && n.leader !== n ? n.leader : null;
    if (lead && dist(lead, n) > 54) { this.botGo(n, lead.x + (h01(adv.id) - 0.5) * 36, lead.y + 24, st.speed * 0.9, dt, 20); return; }
    if (lead) { n.anim = 'idle'; return; }
    n.roamT = (n.roamT || 0) - dt; const pts = map.spawnPoints || [];
    if (!n.goal || n.roamT <= 0 || dist(n, n.goal) < 24) {
      if (pts.length) {
        const brave = adv.pers?.bravery ?? 0.5; if (!n.route || n.ri >= n.route.length || n.routeMap !== this.mapDef.id) { n.routeMap = this.mapDef.id; n.route = BL.buildRoute(pts.filter(q => dist(q, n) < 700 && dist(q, n) > 40), n, 6, q => BL.routeBad(this.monsters, n.lvl, q, brave)); n.ri = 0; }
        if (n.route.length) { n.goal = n.route[n.ri++]; if (BL.routeBad(this.monsters, n.lvl, n.goal, brave)) { n.route = null; n.goal = { x: n.x + (this.rnd() - 0.5) * 80, y: n.y + (this.rnd() - 0.5) * 80 }; } }
        else { let best = null, bd = 1e9; for (let i = 0; i < 6; i++) { const q = pts[(this.rnd() * pts.length) | 0]; const dd = dist(q, n); if (dd > 120 && dd < bd) { bd = dd; best = q; } } n.goal = best ? { x: best.x, y: best.y } : { x: n.x + 60, y: n.y }; }
      } n.roamT = 14 + this.rnd() * 8; n.path = null;
    }
    this.botGo(n, n.goal.x, n.goal.y, st.speed * 0.85, dt, 20); n.mode = 'seek';
  };
  /** party play: tanks pull aggro off weaker party members, healers (and any bot with a heal) top up allies and the player */
  P.botSupport = function (n) {
    const adv = n.adv, p = this.player, allies = this.npcs.filter(o => o.adv && o !== n && !o.dead && o.mode !== 'leave' && ((adv.party && o.adv.party === adv.party) || n.pp));
    if (!allies.length && !n.pp) return;
    if ((adv.cls === 'swordsman' || adv.cls === 'paladin') && !(n.tauntCd > 0)) for (const m of this.monsters) { if (m.dead || m.ally || m.boss || !m._bt || m._bt === n || !m._bt.adv || dist(m, n) > 130 || !allies.includes(m._bt) && m._bt !== n) continue; m._bt = n; m.teamTarget = n; n.tauntCd = 8; this.botSay(n, 'taunt', 0.8); if (dist(n, p) < SHOW_FX) this.fx('impacts/hit-flash', m.x, m.y - 8, { light: 0.2 }); break; }
    const heal = this.botSkills(adv.cls, n.lvl).find(s => s.kind === 'heal'); if (!heal || n.healCd > 0 || n.mp < (heal.mp || 0)) return;
    let w = null, wf = 0.55; for (const o of allies) { const f = o.hp / o.maxHp; if (f < wf && dist(o, n) < 170) { wf = f; w = o; } } const pf = p.hp / p.maxHp; let toPlayer = false; if (n.pp && pf < Math.min(0.5, wf) && dist(p, n) < 170 && !p.dead) toPlayer = true;
    if (!w && !toPlayer) return; n.healCd = Math.max(5, (heal.cd || 6)); n.mp -= heal.mp || 0; n.anim = 'cast'; n.animT = 0; n.animLock = 0.4; stat(this, 'heals');
    const tx = toPlayer ? p : w; if (toPlayer) { p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.2); } else w.hp = Math.min(w.maxHp, w.hp + w.maxHp * 0.3); face(n, tx.x, tx.y);
    if (dist(n, p) < SHOW_FX) { this.fx('holy/heal', tx.x, tx.y, { light: 0.35 }); this.botSay(n, 'healing', 0.7); }
  };
  P.botAttack = function (n, tgt, d) {
    const st = n.st, sim = this.sim, adv = n.ref || n.adv; const aim = Math.atan2(tgt.y - n.y, tgt.x - n.x); face(n, tgt.x, tgt.y);
    const show = d < SHOW_FX && this.fxm.list.length < this.fxm.maxFx * 0.75; const sks = this.botSkills(n.adv.cls, n.lvl);
    let sk = null; if (n.skCd <= 0 && sks.length) sk = BL.pickSkill(sks, n.skCds, { now: this.time, mp: n.mp, maxMp: n.maxMp, hpf: n.hp / n.maxHp, enemies: n.enemiesNear || 1, buffed: (n.buffT || 0) > this.time }, this.rnd);
    if (sk) { n.skCds[sk.id] = this.time + (sk.cd || 3); n.mp = Math.max(0, n.mp - (sk.mp || 0)); n.skCd = 0.9 + this.rnd() * 0.8; if (sk.kind === 'buff' || sk.kind === 'shield') n.buffT = this.time + ((sk.params && sk.params.dur) || 8); }
    n.atkT = st.atkCd * (0.9 + this.rnd() * 0.3) + 0.25;
    if (sk && SELF_KINDS.has(sk.kind)) { if (sk.kind === 'heal') n.hp = Math.min(n.maxHp, n.hp + n.maxHp * 0.25); if (show && this.time > (this._botVfxT || 0)) { castVfx(this.botProxy(n, aim), sk, aim); this._botVfxT = this.time + 0.35; } n.anim = 'cast'; n.animT = 0; n.animLock = 0.4; return; }
    const melee = !st.ranged; n.anim = sk ? (sk.kind === 'slash' || sk.kind === 'thrust' ? 'attack' : 'cast') : melee ? 'attack' : 'cast'; n.animT = 0; n.animLock = 0.38;
    if (sk) {
      stat(this, 'skills'); const P0 = sk.params || {}, rad = Math.max(30, Math.min(96, (P0.radius || P0.range || 3) * (((P0.radius || P0.range || 3) <= 20) ? TS : 1)));
      const hitList = []; const k = sk.kind;
      if (k === 'projectile') hitList.push(tgt); else if (k === 'ground') { for (const m of this.monsters) if (!m.dead && !m.ally && !m.boss && dist(m, tgt) < rad) hitList.push(m); } else { for (const m of this.monsters) if (!m.dead && !m.ally && !m.boss && dist(m, n) < rad + m.r + (k === 'thrust' || k === 'beam' ? 30 : 6) && Math.abs(Math.atan2(Math.sin(Math.atan2(m.y - n.y, m.x - n.x) - aim), Math.cos(Math.atan2(m.y - n.y, m.x - n.x) - aim))) < (k === 'nova' || k === 'drain' ? 4 : 1.2)) hitList.push(m); }
      if (!hitList.includes(tgt) && k !== 'ground' && dist(tgt, n) < rad + 20) hitList.push(tgt);
      if (show && this.time > (this._botVfxT || 0)) { this._botVfxT = this.time + 0.4; const px = this.botProxy(n, aim, tgt.x, tgt.y); try { if (k === 'ground') { castVfx(px, sk, aim); this.later(P0.delay ?? 0.4, () => groundVfx(this.botProxy(n, aim, tgt.x, tgt.y), sk, tgt.x, tgt.y)); } else castVfx(px, sk, aim); } catch (e) { /* vfx must never break the sim */ } }
      if (k === 'projectile' && show) { const cnt = Math.min(3, P0.count || 1); for (let i = 0; i < cnt; i++) this.spawnProjectile({ x: n.x + Math.cos(aim) * 8, y: n.y - 6 + Math.sin(aim) * 8, a: aim + (cnt > 1 ? (i - (cnt - 1) / 2) * 0.18 : 0), speed: P0.speed ?? 260, dmg: 0, sk, el: P0.element || 'physical', life: Math.min(0.9, dist(tgt, n) / (P0.speed ?? 260) + 0.05), hit: ALWAYS, size: 3, attackerOverride: null }); }
      for (const m of hitList.slice(0, 5)) { const dmg = BL.botHitDamage(adv, m, this.rnd, true); const delay = k === 'projectile' ? Math.min(0.6, dist(m, n) / 300) : k === 'ground' ? (P0.delay ?? 0.4) : 0.12; this.later(delay, () => { if (!m.dead && n.mode !== 'dead') this.botHurtMon(n, m, dmg, show); }); }
      return;
    }
    const dmg = BL.botHitDamage(adv, tgt, this.rnd, false), miss = this.rnd() < n.tr.missP * (1 + (st.ranged ? dist(tgt, n) / 160 : 0));
    if (miss) { stat(this, 'misses'); if (d < SHOW_FX) this.floatText(tgt.x, tgt.y - tgt.h - 2, 'MISS', '#cfcfcf', 0.5); if (this.rnd() < 0.08) this.botSay(n, 'miss', 1); }
    if (melee) { if (show && this.time > (this._botVfxT || 0)) { this._botVfxT = this.time + 0.3; const wt = n.look.weaponType; try { basicVfx(this.botProxy(n, aim), wt, aim, 34, false, 'physical', (n.combo = ((n.combo || 0) + 1) % 3)); } catch (e) { } } if (!miss) this.later(0.12, () => { if (!tgt.dead && n.mode !== 'dead') this.botHurtMon(n, tgt, dmg, show); }); }
    else { if (show) this.spawnProjectile({ x: n.x + Math.cos(aim) * 8, y: n.y - 6 + Math.sin(aim) * 8, a: aim + (this.rnd() - 0.5) * 2 * n.tr.aimErr * (miss ? 2 : 0.4), speed: 280, dmg: 0, sk: { kind: 'projectile', params: { element: 'physical' } }, el: n.adv.cls === 'archer' ? 'physical' : 'arcane', life: Math.min(0.8, dist(tgt, n) / 280 + 0.05), hit: ALWAYS, size: 2, arrow: n.adv.cls === 'archer' }); if (!miss) this.later(Math.min(0.5, dist(tgt, n) / 280), () => { if (!tgt.dead && n.mode !== 'dead') this.botHurtMon(n, tgt, dmg, show); }); }
  };

  // ---------------------------------------------------------------------------------------------------------------
  // rendering: sprite, nameplate (level + class), hp bar, chat bubble
  // ---------------------------------------------------------------------------------------------------------------
  P.adventurerInteract = function (n) { this.ui.show('adventurer', n.adv.id); };
  const dn = P.drawNpc;
  P.drawNpc = function (ctx, n, cx, cy) {
    if (!n.adv) return dn.call(this, ctx, n, cx, cy);
    const x = n.x - cx, y = n.y - cy; if (x < -70 || x > this.W + 70 || y < -40 || y > this.H + 90) return;
    const lk = n.look, sit = n.sit ? 3 : 0; this.shadow(ctx, x, y, n.sit ? 7 : 6);
    const s = this.sheet('char', lk.cls + '|' + lk.sin + '|' + lk.weaponType + '|' + lk.gender, { sin: lk.sin, weaponType: lk.weaponType, seed: lk.seed, gender: lk.gender });
    const anim = n.mode === 'dead' ? 'death' : n.anim === 'walk' && !n.moving ? 'idle' : n.anim;
    if (s) { if (n.hitT > 0) ctx.globalAlpha = 0.65; drawSprite(ctx, s, n.dir || 'down', anim, n.animT, x, y + sit, false); ctx.globalAlpha = 1; } else { ctx.fillStyle = '#9cf'; ctx.fillRect(x - 4, y - 14, 8, 14); }
    if (n.mode === 'dead') return;
    const a = n.adv, lblOn = n._lblF === this._lblFrame, hideL = lblOn && n._lblHide, py = Math.round(y - 33) + (lblOn && !hideL ? n._lblDy : 0), col = a.legendary ? '#ffe9a0' : '#fff', hy = Math.round(y - 33);
    ctx.font = '5px sans-serif'; ctx.textAlign = 'center';
    const nm = (a.party ? '\u2691 ' : '') + a.name; if (!hideL) { ctx.fillStyle = '#000'; ctx.fillText(nm, Math.round(x) + 0.5, py - 6.5); ctx.fillStyle = col; ctx.fillText(nm, Math.round(x), py - 7); }
    const sub = 'Lv' + a.lvl + ' ' + (this.lang === 'th' ? (CLS_TH[a.cls] || a.cls) : a.cls[0].toUpperCase() + a.cls.slice(1)); if (!hideL) { ctx.fillStyle = '#000'; ctx.fillText(sub, Math.round(x) + 0.5, py + 1.5); ctx.fillStyle = '#e6e6e6'; ctx.fillText(sub, Math.round(x), py + 1); }
    if (this.mapDef.kind !== 'city' && n.hp < n.maxHp * 0.999) { const w = 22, f = Math.max(0, n.hp / n.maxHp); ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(Math.round(x - w / 2) - 1, hy + 4, w + 2, 4); ctx.fillStyle = f > 0.5 ? '#5fd35f' : f > 0.25 ? '#e8c84a' : '#e0503a'; ctx.fillRect(Math.round(x - w / 2), hy + 5, Math.round(w * f), 2); }
    if (n.say) {
      const sy = py - 14 - (hideL ? 0 : 0), t = n.say.t, al = Math.min(1, t * 6, (n.say.dur - t) * 4), txt = (n.say.emote ? n.say.emote + ' ' : '') + n.say.text; ctx.font = '7px sans-serif'; const w = Math.min(150, ctx.measureText(txt).width + 8);
      ctx.globalAlpha = al * 0.95; ctx.fillStyle = '#fffbe8'; ctx.fillRect(Math.round(x - w / 2), sy - 10, w, 11); ctx.fillRect(Math.round(x - 2), sy + 1, 4, 2); ctx.fillStyle = '#2a2030'; ctx.fillText(txt, Math.round(x), sy - 2); ctx.globalAlpha = 1;
    }
    ctx.textAlign = 'left'; if (this.nearInteract?.npc === n) this.drawPrompt(ctx, x, y - 52);
  };
}
