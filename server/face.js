// Face ID, as a passkey. It opens what the PIN opens and nothing more: a new phone still needs the passcode first.
import crypto from 'node:crypto';
import { kv, log } from './db.js';
import * as lock from './lock.js';

const b64 = (b) => Buffer.from(b).toString('base64url'), un = (s) => Buffer.from(String(s || ''), 'base64url'), asked = new Map(), list = () => kv.get('faces', []);
export const view = () => list().map(({ id, name, at, used }) => ({ id, name, at, used }));
const ask = (kind, who) => { const c = b64(crypto.randomBytes(32)); for (const [k, v] of asked) if (Date.now() - v.at > 3e5) asked.delete(k); if (asked.size > 200) asked.clear(); asked.set(c, { kind, who, at: Date.now() }); return c; };
export const host = (origin) => new URL(origin).hostname;
export function begin(key, origin) { if (!lock.view().pin) throw new Error('Make a PIN first. Face ID sits on top of it.'); let u = kv.get('faceUser', ''); if (!u) kv.set('faceUser', u = b64(crypto.randomBytes(16))); return { challenge: ask('make', key), rp: { id: host(origin), name: 'Oddman OS' }, user: u, have: list().map((f) => f.id) }; }
export function offer(who, origin) { return { challenge: ask('open', who), rpId: host(origin), ids: list().map((f) => f.id) }; }
// Everything the phone signed has to fit: this question, this site, and a real face or passcode check just now.
function client(j, type, kind, who, origin) { const raw = un(j), c = JSON.parse(raw.toString('utf8')), q = asked.get(c.challenge); asked.delete(c.challenge); if (!q || q.kind !== kind || q.who !== who || Date.now() - q.at > 3e5) throw new Error('That took too long. Try again.'); if (c.type !== type || c.origin !== origin || c.crossOrigin) throw new Error('That did not come from here.'); return raw; }
function auth(b, origin) { const a = un(b); if (a.length < 37 || !crypto.timingSafeEqual(a.subarray(0, 32), crypto.createHash('sha256').update(host(origin)).digest())) throw new Error('That is for another site.'); if ((a[32] & 5) !== 5) throw new Error('Face ID did not confirm it was you.'); return { a, n: a.readUInt32BE(33) }; }
export function add(key, b, origin) {
  if (!lock.view().pin) throw new Error('Make a PIN first. Face ID sits on top of it.'); client(b.client, 'webauthn.create', 'make', key, origin); const { a, n } = auth(b.auth, origin); if (!(a[32] & 64)) throw new Error('That did not hold a key.'); const len = a.readUInt16BE(53), id = b64(a.subarray(55, 55 + len)); if (id !== b.id) throw new Error('That key does not match.');
  let k; try { k = crypto.createPublicKey({ key: un(b.pub), format: 'der', type: 'spki' }); } catch { throw new Error('That key was not readable.'); } if (k.asymmetricKeyType !== 'ec' || k.asymmetricKeyDetails.namedCurve !== 'prime256v1') throw new Error('That kind of key is not supported.');
  // The key he hands over has to be the one inside what the phone made.
  const j = k.export({ format: 'jwk' }), cose = a.subarray(55 + len); if (!cose.includes(Buffer.from(j.x, 'base64url')) || !cose.includes(Buffer.from(j.y, 'base64url'))) throw new Error('That key does not match.');
  kv.set('faces', [...list().filter((f) => f.id !== id), { id, pub: b.pub, n, name: String(b.name || 'iPhone').slice(0, 30), at: Date.now(), used: 0 }].slice(-5)); log('you', '', 'Turned on Face ID'); return {};
}
export function open(who, b, origin) {
  if (lock.spent()) return false; const l = list(), f = l.find((x) => x.id === b.id); if (!f) return false; let raw, A; try { raw = client(b.client, 'webauthn.get', 'open', who, origin); A = auth(b.auth, origin); } catch { return false; }
  const ok = crypto.verify('sha256', Buffer.concat([A.a, crypto.createHash('sha256').update(raw).digest()]), { key: un(f.pub), format: 'der', type: 'spki' }, un(b.sig)); if (!ok || (f.n && A.n && A.n <= f.n)) return false; f.n = A.n; f.used = Date.now(); kv.set('faces', l); return true;
}
export const drop = () => { kv.set('faces', []); log('you', '', 'Turned off Face ID'); return {}; };
export const some = () => list().length > 0;
