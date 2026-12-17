// Pure derivation of achievement counters from a character (no DOM): used by game/achfeed.js and unit-tested.
const slotsOf = c => { const out = []; for (const s of Object.values(c.equip?.slots || {})) if (s) out.push(s); for (const s of c.inv?.slots || []) if (s) out.push(s); for (const s of c.stash?.slots || c.stash || []) if (s && s.id) out.push(s); return out; };
export function deriveMetrics(c, flags = {}, D = {}, o = {}) {
  const out = {}; const items = slotsOf(c); const by = D.ITEM_BY_ID || {};
  out.crit = flags.critCount || 0; out.gold_earned = flags.goldEarned || 0; out.sin_level = c.sinLvl || 0; out.death = o.deaths || 0; out.cook = flags.cookCount || 0;
  const cx = Object.keys(c.codex || {}); out.codex_monsters = cx.filter(k => k.startsWith('m:')).length;
  out.cards = cx.filter(k => k.startsWith('i:card_')).length;
  let enh = 0, sock = 0, divine = 0; for (const it of items) { enh = Math.max(enh, it.enh || 0); for (const s of it.sockets || []) if (s) sock++; if ((it.rarity ?? by[it.id]?.rarity) >= 6) divine = 1; }
  out.enhance_max = enh; out.socket = Math.max(flags.socketMax || 0, sock); if (sock > (flags.socketMax || 0)) flags.socketMax = sock; if (divine) out.divine_item = 1;
  // sets: a set counts once all pieces were worn together at some point; remembered in flags.setsDone
  const done = { ...(flags.setsDone || {}) }; const worn = {}; for (const it of Object.values(c.equip?.slots || {})) { if (!it) continue; const s = by[it.id]?.set; if (s) (worn[s] || (worn[s] = new Set())).add(it.id); }
  for (const set of D.ITEM_SETS || []) if (worn[set.id] && set.pieces.every(p => worn[set.id].has(p))) done[set.id] = 1;
  out.sets_completed = Object.keys(done).length; out._setsDone = done; return out;
}
