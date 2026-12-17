// Character gender contract. Every class has a 'male' and a 'female' look. The value travels as `gender` in the char save,
// in the bot/adventurer look, and as option `gender` of makeCharacterSheet(cls, {gender}) / the sheet cache key.
import { hashStr } from '../core/rng.js';

export const GENDERS = ['male', 'female'];
export const isGender = (g) => g === 'male' || g === 'female';
/** Gender of a player char, bot, adventurer or look record. An explicit `gender` wins; a record with an `id` (bot/adventurer) gets a seeded
 * pick from that id; anything else (old saves, plain player chars without the field) is 'male'. Never uses Math.random. */
export function genderOf(x) {
  if (x && isGender(x.gender)) return x.gender;
  const id = x && (x.id != null ? x.id : x.adv && x.adv.id);
  if (id != null) return (hashStr('g:' + id) & 1) ? 'female' : 'male';
  return 'male';
}
