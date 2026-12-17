/* systems/save.js — versioned local save with backup/recovery.
 * API:
 *   SAVE_VERSION, SLOTS=3
 *   new MemoryStorage()  (async kv: get/set/remove/keys; option {quotaBytes} to simulate QuotaExceededError)
 *   new IndexedDBStorage({dbName}) browser adapter, same async interface    new LocalStorageAdapter(win.localStorage) sync-ish adapter (async wrapper) for settings
 *   new SaveManager({storage, settingsStorage?, now?:()=>ms, maxBytes?})
 *     await save(slot, data)->{ok,error?,quota?}  (atomic: tmp -> verify -> rotate old to backup -> commit)
 *     await load(slot)->{ok,data,recovered:'backup'|'tmp'|null,migratedFrom?,errors?}
 *     await list()->[{slot,meta}|null]  await remove(slot)  await rename(slot,name)  await restoreBackup(slot)  await validateSlot(slot)
 *     onStatus(fn) status events: {type:'saving'|'saved'|'error'|'quota'|'recovered'|'migrated', slot, ...}
 *     await saveSettings(obj) / loadSettings()  (separate adapter; never contains secrets)
 *   migrate(env) ; validateSave(data)->string[] errors ; checksum(obj) ; stripSecrets(obj)
 *   Save data shape (v3): {char:{name,cls,lvl,exp,sin,alloc,points,equipment,buffs,paragon}, inventory, gold, quests, achievements, codex, skills:{learned,loadouts}, world, records, flags}
 */
import { hashStr } from '../core/rng.js';

export const SAVE_VERSION = 3;
export const SLOTS = 4;
const SECRET_RE = /(secret|password|passwd|token|apikey|api_key|privatekey|authsession|adminsession)/i;

export function stableStringify(o) {
  if (o === null || typeof o !== 'object') return JSON.stringify(o);
  if (Array.isArray(o)) return '[' + o.map(stableStringify).join(',') + ']';
  return '{' + Object.keys(o).sort().filter(k => o[k] !== undefined).map(k => JSON.stringify(k) + ':' + stableStringify(o[k])).join(',') + '}';
}
export function checksum(o) { const s = typeof o === 'string' ? o : stableStringify(o); return hashStr(s).toString(16) + '-' + s.length.toString(16); }
export function stripSecrets(o) {
  if (Array.isArray(o)) return o.map(stripSecrets);
  if (o && typeof o === 'object') { const r = {}; for (const k of Object.keys(o)) if (!SECRET_RE.test(k)) r[k] = stripSecrets(o[k]); return r; }
  return o;
}

// ---- migrations: version N -> N+1 operate on the data payload ----
export const MIGRATIONS = {
  1: d => { d.skills = d.skills || { learned: [], loadouts: [] }; if (d.char && d.char.level != null && d.char.lvl == null) { d.char.lvl = d.char.level; delete d.char.level; } if (d.money != null) { d.gold = d.money; delete d.money; } return d; },
  2: d => { d.codex = d.codex || {}; d.achievements = d.achievements || {}; d.records = d.records || { bosses: {}, dungeons: {} }; d.flags = d.flags || {}; if (d.char && !d.char.paragon) d.char.paragon = { lvl: 0, points: 0, alloc: {} }; return d; },
};
export function migrate(env) {
  let v = env.v | 0; let data = env.data; const from = v;
  if (v > SAVE_VERSION) return { ok: false, error: 'future-version', from };
  if (v < 1) return { ok: false, error: 'bad-version', from };
  while (v < SAVE_VERSION) { const fn = MIGRATIONS[v]; if (!fn) return { ok: false, error: 'no-migration', from }; data = fn(JSON.parse(JSON.stringify(data))); v++; }
  return { ok: true, data, from, to: v };
}
const CLASSES = ['swordsman', 'archer', 'mage', 'assassin', 'paladin', 'necromancer'];
export function validateSave(d) {
  const e = []; const isNum = x => typeof x === 'number' && isFinite(x);
  if (!d || typeof d !== 'object') return ['not-object'];
  const c = d.char; if (!c || typeof c !== 'object') e.push('char-missing');
  else {
    if (typeof c.name !== 'string' || !c.name || c.name.length > 32) e.push('char-name');
    if (!CLASSES.includes(c.cls)) e.push('char-class');
    if (!isNum(c.lvl) || c.lvl < 1 || c.lvl > 100 || c.lvl !== Math.floor(c.lvl)) e.push('char-level');
    if (c.exp != null && (!isNum(c.exp) || c.exp < 0)) e.push('char-exp');
    if (c.alloc) for (const k of Object.keys(c.alloc)) if (!isNum(c.alloc[k]) || c.alloc[k] < 0 || c.alloc[k] > 10000) e.push('alloc-' + k);
  }
  if (!isNum(d.gold) || d.gold < 0 || d.gold > 1e12) e.push('gold');
  if (d.inventory) { const s = d.inventory.slots; if (!Array.isArray(s) || s.length > 500) e.push('inventory-slots'); else for (const it of s) if (it && (typeof it.id !== 'string' || !isNum(it.qty) || it.qty < 1 || it.qty > 99999 || (it.enh | 0) > 15 || (it.enh | 0) < 0)) { e.push('inventory-item'); break; } }
  for (const k of ['quests', 'codex', 'achievements']) if (d[k] != null && typeof d[k] !== 'object') e.push(k);
  return e;
}

// ---- storage adapters (async kv) ----
export class MemoryStorage {
  constructor(o = {}) { this.m = new Map(); this.quotaBytes = o.quotaBytes || Infinity; }
  _size() { let n = 0; for (const [k, v] of this.m) n += k.length + v.length; return n; }
  async get(k) { return this.m.has(k) ? this.m.get(k) : null; }
  async set(k, v) { const old = this.m.has(k) ? this.m.get(k).length + k.length : 0; if (this._size() - old + k.length + v.length > this.quotaBytes) { const e = new Error('Quota exceeded'); e.name = 'QuotaExceededError'; throw e; } this.m.set(k, v); }
  async remove(k) { this.m.delete(k); }
  async keys() { return [...this.m.keys()]; }
}
export class LocalStorageAdapter {
  constructor(ls) { this.ls = ls; }
  async get(k) { return this.ls.getItem(k); } async set(k, v) { this.ls.setItem(k, v); } async remove(k) { this.ls.removeItem(k); }
  async keys() { const r = []; for (let i = 0; i < this.ls.length; i++) r.push(this.ls.key(i)); return r; }
}
export class IndexedDBStorage {
  constructor(o = {}) { this.dbName = o.dbName || 'divine-sins'; this.store = 'kv'; this._db = null; this.idb = o.indexedDB || (typeof indexedDB !== 'undefined' ? indexedDB : null); }
  _open() { if (this._db) return this._db; this._db = new Promise((res, rej) => { if (!this.idb) return rej(new Error('IndexedDB unavailable')); const rq = this.idb.open(this.dbName, 1); rq.onupgradeneeded = () => rq.result.createObjectStore(this.store); rq.onsuccess = () => res(rq.result); rq.onerror = () => rej(rq.error); }); return this._db; }
  async _tx(mode, fn) { const db = await this._open(); return new Promise((res, rej) => { const tx = db.transaction(this.store, mode); const st = tx.objectStore(this.store); const rq = fn(st); tx.oncomplete = () => res(rq && rq.result); tx.onerror = () => rej(tx.error || (rq && rq.error)); tx.onabort = () => rej(tx.error); }); }
  async get(k) { const v = await this._tx('readonly', s => s.get(k)); return v === undefined ? null : v; }
  async set(k, v) { await this._tx('readwrite', s => s.put(v, k)); }
  async remove(k) { await this._tx('readwrite', s => s.delete(k)); }
  async keys() { return this._tx('readonly', s => s.getAllKeys()); }
}

export class SaveManager {
  constructor(o = {}) { this.storage = o.storage || new MemoryStorage(); this.settingsStorage = o.settingsStorage || this.storage; this.now = o.now || (() => Date.now()); this.listeners = []; this.maxBytes = o.maxBytes || 4e6; this.errorLog = []; this.lastStatus = null; }
  onStatus(fn) { this.listeners.push(fn); return () => { this.listeners = this.listeners.filter(f => f !== fn); }; }
  _emit(ev) { this.lastStatus = ev; for (const f of this.listeners) { try { f(ev); } catch (e) { /* listener errors never break saving */ } } }
  _err(m) { this.errorLog.push({ t: this.now(), m: String(m).slice(0, 200) }); if (this.errorLog.length > 50) this.errorLog.shift(); }
  _k(slot, s = '') { return 'ds:slot' + slot + s; }
  _chk(slot) { if (!(slot >= 0 && slot < SLOTS && Number.isInteger(slot))) throw new RangeError('bad slot'); }
  _env(slot, data) { const clean = stripSecrets(data); const meta = { name: clean.char && clean.char.name, cls: clean.char && clean.char.cls, lvl: clean.char && clean.char.lvl, sin: clean.char && clean.char.sin, map: clean.meta && clean.meta.map, savedAt: this.now(), slot }; return { v: SAVE_VERSION, meta, sum: checksum(clean), data: clean }; }
  _parse(txt) {
    if (txt == null) return { ok: false, error: 'missing' };
    let env; try { env = JSON.parse(txt); } catch (e) { return { ok: false, error: 'parse' }; }
    if (!env || typeof env !== 'object' || !env.data || typeof env.v !== 'number') return { ok: false, error: 'shape' };
    const m = migrate(env); if (!m.ok) return m;
    if (env.v === SAVE_VERSION && env.sum !== checksum(env.data)) return { ok: false, error: 'checksum' };
    const errs = validateSave(m.data); if (errs.length) return { ok: false, error: 'invalid', errors: errs };
    return { ok: true, data: m.data, meta: env.meta, migratedFrom: m.from !== m.to ? m.from : undefined };
  }
  async save(slot, data) {
    this._chk(slot); this._emit({ type: 'saving', slot });
    const errs = validateSave(data); if (errs.length) { this._err('validate:' + errs.join(',')); this._emit({ type: 'error', slot, errors: errs }); return { ok: false, error: 'invalid', errors: errs }; }
    const txt = JSON.stringify(this._env(slot, data));
    if (txt.length > this.maxBytes) { this._emit({ type: 'error', slot, error: 'too-large' }); return { ok: false, error: 'too-large' }; }
    const s = this.storage, main = this._k(slot), bak = this._k(slot, ':bak'), tmp = this._k(slot, ':tmp');
    try {
      await s.set(tmp, txt);                                     // 1. write new to tmp
      if (!this._parse(await s.get(tmp)).ok) throw new Error('verify-failed');  // 2. verify read-back
      const prev = await s.get(main);
      if (prev != null && this._parse(prev).ok) await s.set(bak, prev); // 3. rotate previous good save to backup
      await s.set(main, txt);                                    // 4. commit
      await s.remove(tmp);                                       // 5. cleanup
    } catch (e) {
      try { await s.remove(tmp); } catch (_) { /* ignore */ }
      const quota = e && (e.name === 'QuotaExceededError' || /quota/i.test(e.message || ''));
      this._err(e && e.message); this._emit({ type: quota ? 'quota' : 'error', slot, error: String(e && e.message) });
      return { ok: false, error: quota ? 'quota' : 'io', quota: !!quota };
    }
    this._emit({ type: 'saved', slot, bytes: txt.length, at: this.now() }); return { ok: true, bytes: txt.length };
  }
  async load(slot) {
    this._chk(slot); const s = this.storage; const errors = [];
    for (const [suffix, tag] of [['', null], [':bak', 'backup'], [':tmp', 'tmp']]) {
      let txt = null; try { txt = await s.get(this._k(slot, suffix)); } catch (e) { errors.push('io'); continue; }
      if (txt == null && suffix === '') { continue; }
      const p = this._parse(txt);
      if (p.ok) {
        if (tag) { this._emit({ type: 'recovered', slot, from: tag }); try { await s.set(this._k(slot), txt); } catch (e) { /* keep running */ } }
        if (p.migratedFrom) this._emit({ type: 'migrated', slot, from: p.migratedFrom, to: SAVE_VERSION });
        return { ok: true, data: p.data, meta: p.meta, recovered: tag, migratedFrom: p.migratedFrom };
      }
      errors.push((tag || 'main') + ':' + p.error);
    }
    const any = await s.get(this._k(slot));
    return { ok: false, error: any == null ? 'empty' : 'unrecoverable', errors };
  }
  async validateSlot(slot) { const t = await this.storage.get(this._k(slot)); const p = this._parse(t); return p.ok ? { ok: true } : { ok: false, error: p.error, errors: p.errors }; }
  async list() { const out = []; for (let i = 0; i < SLOTS; i++) { const t = await this.storage.get(this._k(i)); const p = this._parse(t); out.push(p.ok ? { slot: i, meta: p.meta } : (t == null ? null : { slot: i, corrupt: true, error: p.error })); } return out; }
  async remove(slot) { this._chk(slot); for (const sfx of ['', ':bak', ':tmp']) await this.storage.remove(this._k(slot, sfx)); }
  async rename(slot, name) { const r = await this.load(slot); if (!r.ok) return r; if (typeof name !== 'string' || !name.trim() || name.length > 32) return { ok: false, error: 'bad-name' }; r.data.char.name = name.trim(); return this.save(slot, r.data); }
  async restoreBackup(slot) { const t = await this.storage.get(this._k(slot, ':bak')); const p = this._parse(t); if (!p.ok) return { ok: false, error: 'no-backup' }; await this.storage.set(this._k(slot), t); return { ok: true }; }
  async saveSettings(obj) { try { await this.settingsStorage.set('ds:settings', JSON.stringify(stripSecrets(obj))); return { ok: true }; } catch (e) { return { ok: false, error: e && e.name === 'QuotaExceededError' ? 'quota' : 'io' }; } }
  async loadSettings(defaults = {}) { try { const t = await this.settingsStorage.get('ds:settings'); return { ...defaults, ...(t ? JSON.parse(t) : {}) }; } catch (e) { return { ...defaults }; } }
}
export function newSaveData(name, cls) { return { char: { name, cls, lvl: 1, exp: 0, sin: null, alloc: { str: 0, dex: 0, int: 0, vit: 0 }, points: 0, equipment: {}, buffs: [], paragon: { lvl: 0, points: 0, alloc: {} } }, inventory: null, gold: 0, quests: {}, achievements: {}, codex: {}, skills: { learned: [], loadouts: [] }, world: null, records: { bosses: {}, dungeons: {} }, flags: {} }; }
