// The four digit PIN. It never replaces the passcode: a new device still needs that. The PIN guards a device that is already trusted.
import crypto from 'node:crypto';
import { kv } from './db.js';

const sha = (s) => crypto.createHash('sha256').update(String(s)).digest('hex'), stretch = (pin, salt) => crypto.scryptSync(String(pin), salt, 32, { N: 16384, r: 8, p: 1 }).toString('hex');
const TRIES = 5, open = new Map(Object.entries(kv.get('unlocks', {}))); let saved = 0;
const save = (hard) => { const n = Date.now(); if (!hard && n - saved < 30e3) return; saved = n; for (const [k, v] of open) if (n - v.at > 864e5 * 2) open.delete(k); kv.set('unlocks', Object.fromEntries(open)); };
const conf = () => kv.get('pin', null);
export const AFTER = [1, 15, 1440];
export const view = () => { const c = conf(); return { pin: !!c, after: c?.after || 15, offer: !c && !kv.get('pinSkip', false) }; };
export const spent = () => !!conf() && kv.get('pinFails', 0) >= TRIES; // too many wrong PINs: only the passcode helps now
export const isOpen = (key) => { const c = conf(); if (!c) return true; const s = key && open.get(sha(key)); return !!s && Date.now() - s.at < c.after * 60e3; };
export const touch = (key) => { const s = key && open.get(sha(key)); if (s) { s.at = Date.now(); save(); } };
export function grant() { const key = crypto.randomBytes(24).toString('hex'), n = Date.now(); open.set(sha(key), { at: n, fresh: n }); kv.set('pinFails', 0); save(true); return key; }
export const shut = (key) => { if (key) { open.delete(sha(key)); save(true); } };
export function check(pin) {
  const c = conf(); if (!c) return true; if (spent()) return false; kv.set('pinFails', kv.get('pinFails', 0) + 1); // counted first, so tries sent at the same moment cannot slip through
  return crypto.timingSafeEqual(Buffer.from(stretch(pin, c.salt), 'hex'), Buffer.from(c.hash, 'hex'));
}
export const left = () => Math.max(0, TRIES - kv.get('pinFails', 0));
const fresh = (key) => { const s = key && open.get(sha(key)); return !!s && Date.now() - s.fresh < 5 * 60e3; };
export function set(pin, key) { if (!/^\d{4}$/.test(String(pin))) throw new Error('Use four digits.'); const c = conf(); if (c && !fresh(key)) throw new Error('Enter your current PIN first.'); const salt = crypto.randomBytes(16).toString('hex'); kv.set('pin', { salt, hash: stretch(pin, salt), after: c?.after || 15 }); kv.set('pinSkip', false); open.clear(); return grant(); }
export function off(key) { if (!conf()) return; if (!fresh(key)) throw new Error('Enter your current PIN first.'); kv.set('pin', null); kv.set('pinSkip', true); open.clear(); save(true); }
export const skip = () => { if (!conf()) kv.set('pinSkip', true); };
export function after(m) { m = Number(m); const c = conf(); if (!c) throw new Error('Make a PIN first.'); if (!AFTER.includes(m)) throw new Error('Pick one of the choices.'); kv.set('pin', { ...c, after: m }); }
