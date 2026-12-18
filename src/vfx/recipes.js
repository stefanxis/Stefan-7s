// Resolves the engine's string ids ("category/name") to original recipes. No external effect assets are used:
// every id maps onto element-aware builders in kit.js. Unknown ids fall back to an element-flavoured impact.
import * as K from './kit.js';
import { Fx } from './engine.js';
import { transformFx } from './transform.js';

const CAT_EL = { fire: 'fire', ice: 'ice', lightning: 'lightning', holy: 'holy', shadow: 'dark', arcane: 'arcane', nature: 'nature', explosions: 'fire', melee: 'physical', impacts: 'physical', moves: null, status: null, projectiles: 'physical', scifi: 'arcane', spawn: 'dark', pickups: 'gold', ui: 'gold', transitions: 'arcane' };
const NAME_EL = [[/fire|flame|meteor|magma|inferno|blaze|burn/, 'fire'], [/ice|frost|snow|blizzard|icicle|freeze/, 'ice'], [/lightning|thunder|zap|spark|storm|chain|ball-lightning/, 'lightning'], [/poison|toxic|acid|spore|venom/, 'poison'], [/holy|smite|divine|bless|heal|resurrect|feather|sun/, 'holy'], [/shadow|dark|void|curse|hex|soul|necro|skull|eclipse|black-hole|hands|tendril|life-steal/, 'dark'], [/arcane|mana|rune|magic|spell|star|time|blink|orb/, 'arcane'], [/earth|boulder|stomp|stone|rock|ground-pound|quake/, 'earth'], [/tornado|leaf|wind|gust|vine/, 'wind'], [/rage|blood/, 'blood'], [/haste/, 'wind']];
const pick = (id, o) => { if (o.el) return o.el; const [cat, name] = id.split('/'); for (const [re, el] of NAME_EL) if (re.test(name)) return el; return CAT_EL[cat] ?? 'physical'; };
const radiusOf = (o, d) => o.radius || o.r || d;

const RULES = [
  [/^transform-/, (m, o) => transformFx(m, { ...o, sin: o.__id.split('transform-')[1] })],
  [/hit-spark|hit-flash|crit-hit|blunt-hit|impact-frame|zap-hit|acid-splash|ice-shatter/, (m, o, el) => K.hit(m, { ...o, el: /crit/.test(o.__id) ? 'physical' : (el === 'physical' ? 'physical' : el), crit: /crit/.test(o.__id), power: 1 })],
  [/shield-block|parry/, (m, o) => K.guard(m, o)],
  [/sword-slash|double-slash|spin-slash|heavy-cleave|scythe|claw|dagger|uppercut|hammer|spear-sweep|dash-strike/, (m, o, el) => K.slash(m, { ...o, el, r: radiusOf(o, /cleave|hammer|scythe/.test(o.__id) ? 54 : 42), arc: /spin/.test(o.__id) ? 6.2 : /double|claw|dagger/.test(o.__id) ? 1.4 : /cleave|scythe/.test(o.__id) ? 2.4 : 1.9, hits: /double|dagger/.test(o.__id) ? 2 : 1, variant: o.seed })],
  [/thrust|lance/, (m, o, el) => K.thrust(m, { ...o, el, len: radiusOf(o, 64) })],
  [/arrow-shot|arrow|bullet|magic-missile|plasma|energy-disc|fireball|arcane-orb|ball-lightning|void-orb|ice-lance-throw|fireball-throw|arcane-missiles/, (m, o, el) => K.muzzle(m, { ...o, el })],
  [/spell-charge|magic-circle-cast|rune-circle|hex-sigil|time-stop/, (m, o, el) => /time/.test(o.__id) ? K.timeStop(m, o) : K.orbFx(m, { ...o, el })],
  [/blink|dash|spawn-portal/, (m, o, el) => /portal/.test(o.__id) ? K.portal(m, o) : K.blink(m, { ...o, el })],
  [/small-explosion|big-explosion|explosion/, (m, o) => K.explosion(m, { ...o, el: o.el || 'fire', r: /big/.test(o.__id) ? 70 : 36 })],
  [/ground-slam|heavy-landing|ground-pound|earth-stomp|hammer-smash/, (m, o) => K.strike(m, { ...o, el: 'physical', r: radiusOf(o, 44) })],
  [/lightning-strike|thunderclap|lightning-call|storm-cloud|meteor|meteor-call|star-fall|icicle-fall|holy-smite|smite|holy-pillar|flame-pillar|ice-spikes|earth-spike|boulder|eclipse|black-hole|grasping-hands|shadow-tendrils|toxic-puddle|poison-cloud|root-snare|tornado|blizzard-vortex|leaf-storm|laser-grid/, (m, o, el) => K.strike(m, { ...o, el, r: radiusOf(o, 40), variant: o.seed })],
  [/fire-ring|frost-nova|sunburst|mana-burst|snowflake-burst|spore-burst|feather-burst|spark-arc|chain-lightning|fire-breath|force-field|divine-shield/, (m, o, el) => /shield|field/.test(o.__id) ? K.shield(m, { ...o, el, follow: o.follow }) : K.nova(m, { ...o, el, r: radiusOf(o, 52), variant: o.seed })],
  [/heal|bloom|resurrection|blessing|healing/, (m, o) => K.heal(m, o)],
  [/rage|haste|status/, (m, o, el) => K.buff(m, { ...o, stat: /rage/.test(o.__id) ? 'atk' : 'aspd', dur: 3 })],
  [/soul-drain|life-steal/, (m, o, el) => K.drain(m, { ...o, el, targets: o.targets })],
  [/summon-rise|necro-skulls/, (m, o) => K.summon(m, o)],
  [/soul-rise/, (m, o) => K.soulRise(m, o)],
  [/poof|vine-whip/, (m, o) => K.poof(m, o)],
  [/level-up/, (m, o) => K.levelUp(m, o)],
  [/confetti|quest-complete|achievement|exclamation/, (m, o) => K.confetti(m, o)],
  [/chest-open/, (m, o) => K.chestOpen(m, o)],
  [/loot-beam/, (m, o) => K.lootBeam(m, o)],
  [/collect-burst|coin|xp|gem|potion/, (m, o) => { m.burst({ x: o.x, y: o.y, n: 12, speed: 50, up: 40, el: 'gold', shape: 'star', life: .6 }); }],
  [/iris/, (m, o) => K.iris(m, o)],
  [/arcane-beam|laser/, (m, o, el) => K.beam(m, { ...o, el, len: o.len || 120 })],
];
const rcache = new Map();
export function resolve(id) {
  if (rcache.has(id)) return rcache.get(id);
  const name = id.includes('/') ? id : 'x/' + id; let fn = null;
  for (const [re, f] of RULES) if (re.test(name.split('/')[1])) { fn = f; break; }
  if (!fn) fn = (m, o, el) => K.hit(m, { ...o, el, power: 1.2 });
  const rec = fn ? (m, o) => { o = { ...o, __id: name }; const el = pick(name, o); fn(m, o, el); return new Fx({ x: o.x, y: o.y }, 0); } : null;
  rcache.set(id, rec); return rec;
}
