// Shared tiny helpers for data catalogs (import-light).
export const L = (en, th) => ({ en, th });
export const CLASSES = ['swordsman', 'archer', 'mage', 'assassin', 'paladin', 'necromancer'];
export const SINS = ['pride', 'greed', 'lust', 'envy', 'gluttony', 'wrath', 'sloth'];
export const ELEMENTS = ['physical', 'fire', 'ice', 'lightning', 'poison', 'holy', 'dark', 'arcane', 'earth', 'wind'];
export const STATUSES = ['burn', 'freeze', 'poison', 'stun', 'slow', 'bleed', 'silence', 'fear', 'blind', 'root'];
export const BIOMES = ['city', 'forest', 'desert', 'snow', 'swamp', 'volcano', 'ruins', 'crypt', 'hell', 'heaven', 'cave', 'coast'];
export const SLOTS = ['weapon', 'helmet', 'armor', 'gloves', 'boots', 'belt', 'ring1', 'ring2', 'amulet'];
export const STAT_KEYS = ['atk', 'matk', 'def', 'mdef', 'hp', 'mp', 'crit', 'critDmg', 'aspd', 'cspd', 'eva', 'block', 'res', 'cdr', 'mspd', 'lifesteal', 'str', 'dex', 'int', 'vit'];
export const WEAPON_TYPE_IDS = ['sword', 'greatsword', 'dagger', 'bow', 'crossbow', 'staff', 'wand', 'mace', 'hammer', 'spear', 'scythe', 'tome', 'shield-sword', 'claws'];

// Map-like index: obj[id], obj.get(id), obj.has(id), obj.size
export function mkIndex(arr, key = 'id') {
  const o = Object.create(null);
  for (const x of arr) o[x[key]] = x;
  Object.defineProperty(o, 'get', { value: id => o[id], enumerable: false });
  Object.defineProperty(o, 'has', { value: id => id in o, enumerable: false });
  Object.defineProperty(o, 'size', { value: arr.length, enumerable: false });
  return o;
}
export const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
export const round = (n, d = 0) => { const m = 10 ** d; return Math.round(n * m) / m; };

// hsl(0-359,0-1,0-1) -> '#rrggbb'
export function hsl(h, s, l) {
  h = ((h % 360) + 360) % 360; const a = s * Math.min(l, 1 - l);
  const f = n => { const k = (n + h / 30) % 12; const c = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); return Math.round(255 * c).toString(16).padStart(2, '0'); };
  return '#' + f(0) + f(8) + f(4);
}
export function palette5(hue, sat = 0.45) { return [0.12, 0.24, 0.38, 0.54, 0.72].map(l => hsl(hue, sat, l)); }
