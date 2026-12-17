// GREED: coins, gold chains, padlocks, the vault. Gold + dark-bronze palette, spinning coin sprites.
import { RP, PAL, Anim, Swarm, bmp, coin, chain, padlock, star, body, rc, bez, TAU, clamp, ease, pline, pdisc, pring, px, link } from './lib.js';
export const cast = {}, ground = {}, proj = {};
const PURSE = ['.xxx.', '..d..', '.xxx.', 'xxxxx', 'xhjxx', '.xxx.'];
const PURSE_PAL = { o: '#2a1608', d: '#5a3414', x: '#8a5a2a', h: '#c08a4a', j: '#ffc83c' };

cast.sin_greed_01 = c => { // Gold Rush: speed streaks + coins pop off the heels for the whole 20s
  const { m, K, p, ox, oy, a, P } = c, dur = P.dur;
  m.add(new K.Ring(m, { x: ox, y: oy + 6, el: 'gold', r: 26, flat: 0.5, n: 2, dur: 0.5 }));
  m.add(new Anim({ x: ox, y: oy, dur: 0.5, render: (ctx, x, y, s) => { ctx.globalAlpha = 1 - s.k; for (let i = 0; i < 6; i++) { const yy = y - 10 + i * 4, L = 10 + (i % 3) * 6, d = 10 + s.k * 14; pline(ctx, x - Math.cos(a) * d - L * Math.cos(a), yy - Math.sin(a) * d * 0.3, x - Math.cos(a) * d, yy - Math.sin(a) * d * 0.3, 1, rc(RP.greed, i % 2 ? 0.7 : 0.99)); } } }));
  for (let i = 0; i < 6; i++) m.later(i * 0.04, () => m.add(new Anim({ x: ox + (i - 2.5) * 4, y: oy + 4, vx: (i - 2.5) * 14, vy: -90 - (i % 3) * 20, g: 380, dur: 0.55, render: (ctx, x, y, s) => { ctx.globalAlpha = 1 - ease.in(s.k); coin(ctx, x, y, 2, s.t * 22 + i); } })));
  m.add(new Swarm({ x: ox, y: oy, follow: p, dy: 0, dur, rate: 2.4, max: 6, spawn: s => ({ x: s.options.x + (s.R() - 0.5) * 8, y: s.options.y + 4, vx: (s.R() - 0.5) * 30, vy: -55, g: 220, life: 0.7, ph: s.R() * 6 }), drawItem: (ctx, x, y, i) => { ctx.globalAlpha = 1 - ease.in(i.age / i.life); coin(ctx, x, y, 2, i.age * 20 + i.ph); } }));
  m.add(new Swarm({ x: ox, y: oy, follow: p, dy: 0, dur, rate: 5, max: 10, spawn: s => ({ x: s.options.x + (s.R() - 0.5) * 14, y: s.options.y - 6 + (s.R() - 0.5) * 16, life: 0.28 }), drawItem: (ctx, x, y, i) => { ctx.globalAlpha = 1 - i.age / i.life; pline(ctx, x, y, x - 7, y, 1, rc(RP.greed, 0.85)); } }));
};

cast.sin_greed_02 = c => { // Plunder: vacuum ring; coins are ripped out of each foe and fly into the player's hands
  const { m, K, g, p, ox, oy, P, T } = c, r = T(P.radius);
  let tg = g.monstersIn ? g.monstersIn(p.x, p.y, r).slice(0, 6).map(t => [t.x, t.y - 6]) : []; if (!tg.length) for (let i = 0; i < 4; i++) tg.push([ox + Math.cos(i * 1.6 + 0.4) * r * 0.7, oy + Math.sin(i * 1.6 + 0.4) * r * 0.7]);
  m.add(new Anim({ x: ox, y: oy + 6, follow: p, dy: 6, dur: 0.95, render: (ctx, x, y, s) => { const k = s.k; ctx.globalAlpha = 1 - k * 0.8; pring(ctx, x, y, r * (1 - ease.in(k) * 0.55), rc(RP.greed, 0.8), 1.6, 1, r * (1 - ease.in(k) * 0.55), 0, TAU, 3);
    tg.forEach((t, ti) => { for (let j = 0; j < 3; j++) { const u = clamp((s.t - 0.05 - ti * 0.04 - j * 0.1) / 0.5); if (u <= 0 || u >= 1) continue; const e = ease.in(u), mid = [(t[0] + ox) / 2 + (t[1] - oy) * 0.3, (t[1] + oy) / 2 - (t[0] - ox) * 0.3 - 10], q = bez(t, mid, [p.x, p.y - 8], e); ctx.globalAlpha = 1; coin(ctx, x + q[0] - s.options.x, y + q[1] - s.options.y, 3, s.t * 20 + j + ti); }
      const f = clamp(1 - Math.abs(s.t - 0.08 - ti * 0.04) / 0.12); if (f > 0) { ctx.globalAlpha = f; star(ctx, x + t[0] - s.options.x, y + t[1] - s.options.y, 3 + Math.round(f * 3), '#fff'); } }); } }));
  m.later(0.5, () => { m.burst({ x: p.x, y: p.y - 10, n: 6, speed: 40, up: 40, el: 'nature', shape: 'plus', life: 0.6 }); m.add(new K.Flash(m, { x: p.x, y: p.y - 6, el: 'gold', r: 7, dur: 0.18 })); });
};
const flipCoin = (ctx, pr, x, y, t, r = 4) => coin(ctx, x, y, r, t * 24 + pr.a * 9, RP.greed);
proj.sin_greed_03 = { // Coin Barrage: a spinning gold coin with a glint, trailing sparkles; pops into coins on hit
  draw(ctx, pr, x, y, t) { const a = pr.a || 0; ctx.globalAlpha = 0.35; pline(ctx, x - Math.cos(a) * 10, y - Math.sin(a) * 10, x, y, 3, rc(RP.greed, 0.3)); ctx.globalAlpha = 1; flipCoin(ctx, pr, x, y, t); if (Math.sin(t * 30 + pr.a) > 0.6) star(ctx, x + 2, y - 3, 1, '#fff'); },
  trail(g, pr, dt) { pr._tr = (pr._tr || 0) + dt; if (pr._tr < 0.03) return; pr._tr = 0; g.fxm.burst({ x: pr.x, y: pr.y, n: 1, a: (pr.a || 0) + Math.PI, spread: 0.8, speed: 20, el: 'gold', shape: 'plus', size: 1, life: 0.3, glow: 0.3 }); },
  impact(g, pr, x, y) { const m = g.fxm, a = pr.a || 0; m.add(new Anim({ x, y, dur: 0.5, render: (ctx, sx, sy, s) => { for (let i = 0; i < 3; i++) { const an = a + Math.PI + (i - 1) * 0.9, d = s.t * 46, cx = sx + Math.cos(an) * d * 0.7, cy = sy + Math.sin(an) * d * 0.7 - 30 * s.t + 70 * s.t * s.t; ctx.globalAlpha = 1 - ease.in(s.k); coin(ctx, cx, cy, 2, s.t * 18 + i); } if (s.k < 0.4) { ctx.globalAlpha = 1 - s.k * 2.5; star(ctx, sx, sy, 4, '#fff'); } } })); m.burst({ x, y, n: 6, speed: 60, el: 'gold', shape: 'plus', size: 1, life: 0.3 }); },
};
cast.sin_greed_03 = c => { // muzzle: three coins flicked off the thumb
  const { m, K, ox, oy, a, P } = c, n = P.count, sp = (P.spread || 8) * Math.PI / 180;
  m.add(new Anim({ x: ox, y: oy, dur: 0.22, render: (ctx, x, y, s) => { ctx.globalAlpha = 1 - s.k; for (let i = 0; i < n; i++) { const an = a + (i - (n - 1) / 2) * sp * 1.8, d = 8 + s.k * 14; coin(ctx, x + Math.cos(an) * d, y + Math.sin(an) * d - 2, 3, s.t * 30 + i, RP.greed); } if (s.k < 0.5) star(ctx, x + Math.cos(a) * 6, y + Math.sin(a) * 6, 3, '#fff'); } }));
  m.burst({ x: ox + Math.cos(a) * 6, y: oy + Math.sin(a) * 6, n: 6, a, spread: 0.9, speed: 90, el: 'gold', shape: 'plus', size: 1, life: 0.25 });
};

function clawsAnim(m, x, y, r, dur, seedA) {
  const N = 7;
  m.add(new Anim({ x, y, dur, render: (ctx, sx, sy, s) => {
    const t = s.t, grow = ease.out4(clamp(t / 0.22)), clench = ease.io(clamp((t - 0.2) / 0.3)), fade = 1 - ease.in(clamp((t - dur * 0.65) / (dur * 0.35)));
    ctx.globalAlpha = fade; for (let f = 0; f < N; f++) { const an = f / N * TAU + seedA, ca = Math.cos(an), sa = Math.sin(an); let prev = null;
      for (let i = 0; i <= 10; i++) { const u = i / 10, d = r * (0.95 - (0.7 * clench + 0.1) * u * u * (0.4 + u)), h = Math.sin(Math.min(1, u * 1.05) * Math.PI * 0.85) * (22 + 8 * clench) * grow * (1 - 0.35 * clench * u),
        qx = sx + ca * d * grow + ca * (1 - grow) * r, qy = sy + sa * d * grow + sa * (1 - grow) * r - h; if (prev) { const w = 4 - Math.round(u * 2); pline(ctx, prev[0], prev[1] + 1, qx, qy + 1, w, rc(RP.earth, 0.1)); pline(ctx, prev[0], prev[1], qx, qy, w, rc(RP.earth, 0.5)); pline(ctx, prev[0], prev[1] - 1, qx, qy - 1, 1, rc(RP.greed, 0.85)); } prev = [qx, qy]; }
      pdisc(ctx, prev[0], prev[1], 2, rc(RP.greed, 0.9)); }
    if (clench > 0.3) { ctx.globalAlpha = fade * clench; coin(ctx, sx, sy - 6, 4, t * 6, RP.greed); star(ctx, sx + 3, sy - 9, 1, '#fff'); } } }));
}
cast.sin_greed_04 = c => { // Hoarder's Grasp telegraph: coin-glittering earth sigil
  const { m, K, tx, ty, P, T } = c, r = T(P.radius), d = P.delay;
  m.add(new K.Glyph(m, { x: tx, y: ty, el: 'earth', r, sides: 4, dur: d + 0.1, spin: 2, flat: 1 }));
  m.add(new Anim({ x: tx, y: ty, dur: d, render: (ctx, x, y, s) => { const k = s.k; ctx.globalAlpha = 0.5 + 0.5 * k; pring(ctx, x, y, r * (1.25 - 0.25 * k), rc(RP.greed, 0.9), 1.4, 1, r * (1.25 - 0.25 * k), 0, TAU, 3); for (let i = 0; i < 5; i++) { const an = i * 1.3 + s.t * 2, rr = r * 0.8 * (0.3 + 0.7 * ((i * 0.37 + s.t) % 1)); ctx.globalAlpha = 0.9; px(ctx, x + Math.cos(an) * rr, y + Math.sin(an) * rr, 1, rc(RP.greed, 0.99)); } } }));
};
ground.sin_greed_04 = c => { // clutching gold-bronze fingers erupt and close, shackling the spot (root)
  const { m, K, tx, ty, P, T } = c, r = T(P.radius);
  m.add(new K.Ring(m, { x: tx, y: ty, el: 'earth', r: r * 1.1, n: 2, thick: 3, dur: 0.4 }));
  clawsAnim(m, tx, ty, r, 1.3, c.seed % 7 * 0.1);
  m.burst({ x: tx, y: ty, n: 14, speed: r * 2, el: 'earth', shape: 'chunk', up: 70, size: 2 }); m.burst({ x: tx, y: ty, n: 8, speed: r * 1.4, el: 'gold', shape: 'plus', up: 60 });
};

cast.sin_greed_05 = c => { // Midas Touch: liquid gold climbs the body, then glints sparkle over the gilded wearer for 20s
  const { m, K, p, ox, oy, P } = c, dur = P.dur;
  m.add(new K.Ring(m, { x: ox, y: oy + 6, el: 'gold', r: 20, flat: 0.5, n: 1, dur: 0.5 }));
  m.add(new Anim({ x: ox, y: oy, follow: p, dy: -6, dur: 1.0, render: (ctx, x, y, s) => { const k = s.k, sweep = ease.out(clamp(k / 0.55)), fade = 1 - ease.in(clamp((k - 0.55) / 0.45)); ctx.globalAlpha = 0.55 * fade;
    ctx.save(); ctx.beginPath(); ctx.rect(x - 12, y + 9 - sweep * 24, 24, 24 * sweep); ctx.clip(); body(ctx, x, y + 3, rc(RP.greed, 0.55), 1, rc(RP.greed, 0.95)); ctx.restore();
    ctx.globalAlpha = fade; for (let i = 0; i < 3; i++) { const yy = y + 9 - clamp(sweep - i * 0.12) * 24; pring(ctx, x, yy, 9 - i * 1.5, rc(RP.greed, 0.95 - i * 0.2), 1.2, 1, 3); } } }));
  m.add(new Swarm({ x: ox, y: oy, follow: p, dy: -6, dur, rate: 5, max: 8, spawn: s => ({ x: s.options.x + (s.R() - 0.5) * 12, y: s.options.y + (s.R() - 0.6) * 22, life: 0.45, r: 1 + (s.R() > 0.7 ? 1 : 0) }), drawItem: (ctx, x, y, i) => { const f = Math.sin(i.age / i.life * Math.PI); ctx.globalAlpha = f; star(ctx, x, y, i.r, rc(RP.greed, 0.99)); } }));
  m.burst({ x: ox, y: oy, n: 14, speed: 40, up: 60, el: 'gold', shape: 'plus', rx: 12 });
};

cast.sin_greed_06 = c => { // Greedy Chain telegraph: eight gold chains rain down around the circle
  const { m, K, tx, ty, P, T } = c, r = T(P.radius), d = P.delay;
  m.add(new K.Glyph(m, { x: tx, y: ty, el: 'dark', r, sides: 8, dur: d + 0.1, spin: -1.4, flat: 1 }));
  m.add(new Anim({ x: tx, y: ty, dur: d + 0.05, render: (ctx, x, y, s) => { for (let i = 0; i < 8; i++) { const an = i / 8 * TAU + 0.2, bx = x + Math.cos(an) * r, by = y + Math.sin(an) * r, u = ease.in(clamp((s.t - i * 0.025) / (d * 0.55))); if (u <= 0) continue; ctx.globalAlpha = 1; chain(ctx, bx, by - 120, bx, by - 120 + 120 * u, 1, RP.greed, 5); if (u >= 1) { ctx.globalAlpha = 0.7; pring(ctx, bx, by, 3 + (s.t % 0.2) * 20, rc(RP.greed, 0.6), 1.4, 1); } } } }));
};
ground.sin_greed_06 = c => { // the chains lash inward, tie off at a slamming padlock; dark smoke = slow
  const { m, K, tx, ty, P, T } = c, r = T(P.radius), dur = 1.7;
  m.add(new K.Ring(m, { x: tx, y: ty, el: 'dark', r, n: 2, thick: 3, dur: 0.5 }));
  m.add(new Anim({ x: tx, y: ty, dur, render: (ctx, x, y, s) => { const t = s.t, pull = ease.out4(clamp(t / 0.22)), fade = 1 - ease.in(clamp((t - 1.1) / 0.6));
    ctx.globalAlpha = fade; for (let i = 0; i < 8; i++) { const an = i / 8 * TAU + 0.2, bx = x + Math.cos(an) * r, by = y + Math.sin(an) * r; chain(ctx, bx, by, bx + (x - bx) * pull, by + (y - by) * pull, 1, RP.greed, 5); if (pull < 1) pdisc(ctx, bx + (x - bx) * pull, by + (y - by) * pull, 2, rc(RP.greed, 0.9)); else { pdisc(ctx, bx, by, 2, rc(RP.dark, 0.6)); } }
    const lk = ease.out(clamp((t - 0.15) / 0.12)); if (lk > 0) { ctx.globalAlpha = fade; padlock(ctx, x, y - 14 * (1 - lk) - 3, 1, RP.greed); if (t < 0.4) star(ctx, x, y - 4, Math.round(8 * (1 - (t - 0.15) / 0.25)), '#fff'); } } }));
  m.add(new Swarm({ x: tx, y: ty, dur: 1.4, rate: 14, max: 22, spawn: s => { const an = s.R() * TAU, d = Math.sqrt(s.R()) * r; return { x: tx + Math.cos(an) * d, y: ty + Math.sin(an) * d, vy: -10, life: 0.9 }; }, drawItem: (ctx, x, y, i) => { ctx.globalAlpha = 0.7 * (1 - i.age / i.life); pdisc(ctx, x, y, 2, rc(RP.dark, 0.3 + 0.4 * (i.age / i.life))); } }));
  m.burst({ x: tx, y: ty, n: 12, speed: r * 1.5, el: 'dark', shape: 'wisp', up: 20, life: 0.8 });
};

cast.sin_greed_07 = c => { // Avarice Pact: a pact circle, a contract with a red seal, black-gold tendrils bleed foes into the caster
  const { m, K, g, p, ox, oy, P, T } = c, r = T(P.radius);
  let tg = g.monstersIn ? g.monstersIn(p.x, p.y, r).slice(0, 6).map(t => [t.x, t.y - 6]) : []; if (!tg.length) for (let i = 0; i < 4; i++) tg.push([ox + Math.cos(i * 1.6 + 0.4) * r * 0.7, oy + Math.sin(i * 1.6 + 0.4) * r * 0.7]);
  m.add(new K.Glyph(m, { x: ox, y: oy + 6, el: 'dark', r: r * 0.95, sides: 6, dur: 1.0, spin: 1.5, flat: 1 }));
  m.add(new Anim({ x: ox, y: oy, dur: 1.1, render: (ctx, x, y, s) => { const t = s.t, ay = y + 6;
    ctx.globalAlpha = 0.9; for (let i = 0; i < 8; i++) { const an = t * 2.2 + i / 8 * TAU; coin(ctx, x + Math.cos(an) * r * 0.95, ay + Math.sin(an) * r * 0.95, 2, t * 12 + i, RP.greed); }
    tg.forEach((q, ti) => { const mid = [(q[0] + ox) / 2 + (q[1] - oy) * 0.25, (q[1] + oy) / 2 - (q[0] - ox) * 0.25]; ctx.globalAlpha = 0.8 * (1 - clamp((t - 0.7) / 0.4)); for (let i = 0; i <= 18; i++) { const u = i / 18, b = bez(q, mid, [p.x, p.y - 8], u); px(ctx, b[0] - ox + x - 1, b[1] - oy + y - 1, 2, rc(RP.dark, 0.35 + 0.15 * (i % 2))); }
      for (let j = 0; j < 3; j++) { const u = ((t * 1.4 + j / 3 + ti * 0.13) % 1), b = bez(q, mid, [p.x, p.y - 8], ease.in(u)); ctx.globalAlpha = 1 - clamp((t - 0.8) / 0.3); pdisc(ctx, b[0] - ox + x, b[1] - oy + y, 2, rc(RP.dark, 0.85)); px(ctx, b[0] - ox + x - 1, b[1] - oy + y - 1, 1, '#fff'); } });
    const cr = ease.out(clamp(t / 0.35)), cf = 1 - ease.in(clamp((t - 0.7) / 0.4)); ctx.globalAlpha = cf; const cy = y - 26 - 4 * cr + Math.sin(t * 5) * 1; ctx.fillStyle = '#2a1608'; ctx.fillRect(Math.round(x - 8), Math.round(cy - 6), 16, 13); ctx.fillStyle = '#e8d8a0'; ctx.fillRect(Math.round(x - 7), Math.round(cy - 5), 14, 11); ctx.fillStyle = '#8a6a30'; for (let i = 0; i < 4; i++) ctx.fillRect(Math.round(x - 5), Math.round(cy - 3 + i * 2), 8 - (i % 2) * 2, 1); pdisc(ctx, x + 4, cy + 3, 2, '#b01818'); } }));
};

cast.sin_greed_08 = c => { // Pickpocket Dash: grey blur with shadow echoes; at the end a swipe-X and a purse pops loose with coins
  const { m, K, ox, oy, a, P, T } = c, L = T(P.dist), ca = Math.cos(a), sa = Math.sin(a), ex = ox + ca * L, ey = oy + sa * L;
  m.add(new K.Streak(m, { x: ox, y: oy + 4, angle: a, len: L, ramp: RP.steel, dur: 0.3 }));
  for (let i = 0; i < 2; i++) { const d = L * (0.25 + i * 0.4); m.later(i * 0.05, () => m.add(new Anim({ x: ox + ca * d, y: oy + sa * d, dur: 0.3, render: (ctx, x, y, s) => { ctx.globalAlpha = 0.6 * (1 - s.k); body(ctx, x, y, '#2c2a38', ca >= 0 ? 1 : -1, '#7a7890'); } }))); }
  m.later(0.1, () => m.add(new Anim({ x: ex, y: ey, dur: 0.7, render: (ctx, x, y, s) => { const t = s.t; if (t < 0.2) { const u = 1 - t / 0.2; ctx.globalAlpha = u; pline(ctx, x - 7 * u, y - 7 * u, x + 7 * u, y + 7 * u, 2, '#fff'); pline(ctx, x + 7 * u, y - 7 * u, x - 7 * u, y + 7 * u, 1, rc(RP.greed, 0.9)); }
    for (let i = 0; i < 3; i++) { const vx = (i - 1) * 22, cy = y - 8 + (-70 * t + 220 * t * t) , cx = x + vx * t * 1.6; ctx.globalAlpha = 1 - ease.in(s.k); coin(ctx, cx, cy, 2, t * 20 + i, RP.greed); }
    ctx.globalAlpha = 1 - ease.in(clamp((t - 0.35) / 0.35)); bmp(ctx, x + 2, y - 14 - 18 * ease.out(clamp(t / 0.3)), PURSE, PURSE_PAL, 1); } })));
  m.burst({ x: ex, y: ey, n: 6, speed: 50, el: 'gold', shape: 'plus', size: 1 });
};

cast.sin_greed_10 = c => { // Bottomless Vault: a bank-vault door materialises under the player, swings open, a geyser + rain of coins fills the radius
  const { m, K, ox, oy, P, T } = c, r = T(P.radius), cy = oy + 6, dr = r * 0.62;
  m.add(new Anim({ x: ox, y: cy, dur: 1.15, render: (ctx, x, y, s) => { const t = s.t, appear = ease.out(clamp(t / 0.25)), open = ease.io(clamp((t - 0.5) / 0.28)), fade = 1 - ease.in(clamp((t - 0.85) / 0.3)), R = dr * appear;
    ctx.globalAlpha = fade; if (open > 0) { ctx.globalAlpha = fade * open; pdisc(ctx, x, y, Math.round(R * 0.95), rc(RP.greed, 0.3 + 0.25 * open)); pdisc(ctx, x, y, Math.round(R * 0.6), rc(RP.greed, 0.6 + 0.3 * open)); }
    const sh = open * R * 0.85; ctx.globalAlpha = fade;
    for (const sd of [-1, 1]) { ctx.save(); ctx.beginPath(); ctx.rect(sd < 0 ? x - R - 4 + (-sh) : x + sh, y - R - 4, R + 4, R * 2 + 8); ctx.clip(); ctx.translate(sd * sh, 0);
      pdisc(ctx, x, y, Math.round(R), rc(RP.steel, 0.32)); pdisc(ctx, x, y, Math.round(R * 0.86), rc(RP.steel, 0.55)); pring(ctx, x, y, R, rc(RP.greed, 0.8), 1, 2, R); pring(ctx, x, y, R * 0.68, rc(RP.steel, 0.15), 1, 2, R * 0.68);
      for (let i = 0; i < 8; i++) { const an = i / 8 * TAU; px(ctx, x + Math.cos(an) * R * 0.78 - 1, y + Math.sin(an) * R * 0.78 - 1, 3, rc(RP.steel, 0.95)); }
      if (open < 0.2) { const spin = t * 5 * (1 - open * 5); for (let i = 0; i < 6; i++) { const an = spin + i / 6 * TAU; pline(ctx, x, y, x + Math.cos(an) * R * 0.55, y + Math.sin(an) * R * 0.55, 2, rc(RP.greed, 0.7)); pdisc(ctx, x + Math.cos(an) * R * 0.55, y + Math.sin(an) * R * 0.55, 2, rc(RP.greed, 0.95)); } pdisc(ctx, x, y, 3, rc(RP.greed, 0.95)); }
      ctx.restore(); } } }));
  m.later(0.72, () => {
    m.add(new K.Pillar(m, { x: ox, y: cy, el: 'gold', h: 150, w: 22, dur: 0.6 })); m.add(new K.Flash(m, { x: ox, y: cy, el: 'gold', r: 22, dur: 0.28 }));
    m.add(new K.Ring(m, { x: ox, y: cy, el: 'gold', r, n: 3, thick: 3, dur: 0.7 })); m.add(new K.Rays(m, { x: ox, y: cy, el: 'gold', n: 18, r, dur: 0.35 }));
    m.add(new Swarm({ x: ox, y: cy, dur: 1.5, rate: 70, max: 42, tail: 0.7, spawn: s => { if (s.t > 0.8) return null; const an = s.R() * TAU, d = Math.sqrt(s.R()) * r * 0.95; return { x: ox + Math.cos(an) * d, y: cy + Math.sin(an) * d - 110 - s.R() * 40, ty: cy + Math.sin(an) * d, vy: 40, g: 340, life: 1.1, ph: s.R() * 6 }; },
      step: i => { if (i.y >= i.ty && i.vy > 0) { i.y = i.ty; i.vy = -i.vy * 0.3; i.g = 500; i.hit = true; } }, drawItem: (ctx, x, y, i) => { ctx.globalAlpha = 1 - ease.in(clamp((i.age / i.life - 0.7) / 0.3)); coin(ctx, x, y, i.hit ? 2 : 3, i.age * 20 + i.ph, RP.greed); if (i.hit && i.age % 0.2 < 0.05) star(ctx, x, y - 3, 1, '#fff'); } }));
    m.burst({ x: ox, y: cy, n: 24, speed: 110, up: 150, el: 'gold', shape: 'plus', size: 2 });
  });
};
