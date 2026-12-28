// His logins. Locked with a key that only opens with his passcode, never shown again once saved, and never handed to a bot.
// A bot can only ask for a login to be used: the server types it into the real site itself.
import crypto from 'node:crypto';
import { all, one, run, db, kv, uid, log } from './db.js';
import { PASSCODE } from './config.js';
import { emit } from './bus.js';

db.exec(`CREATE TABLE IF NOT EXISTS vault(id TEXT PRIMARY KEY, name TEXT NOT NULL, site TEXT NOT NULL, user TEXT NOT NULL DEFAULT '', box BLOB NOT NULL, who TEXT NOT NULL DEFAULT 'all', yes TEXT NOT NULL DEFAULT '{}', state TEXT NOT NULL DEFAULT 'new', ts INTEGER, used INTEGER DEFAULT 0, checked INTEGER DEFAULT 0);`);
const stretch = (pass, salt) => crypto.scryptSync(String(pass), salt, 32, { N: 32768, r: 8, p: 1, maxmem: 128e6 });
const seal = (key, text, tag) => { const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', key, iv); c.setAAD(Buffer.from(tag)); const b = Buffer.concat([c.update(text), c.final()]); return Buffer.concat([iv, c.getAuthTag(), b]); };
const unseal = (key, box, tag) => { const b = Buffer.from(box), d = crypto.createDecipheriv('aes-256-gcm', key, b.subarray(0, 12)); d.setAAD(Buffer.from(tag)); d.setAuthTag(b.subarray(12, 28)); return Buffer.concat([d.update(b.subarray(28)), d.final()]); };
let key = null; export const io = { pass: PASSCODE };
const wrap = (pass) => { const salt = crypto.randomBytes(16); kv.set('vault', { salt: salt.toString('base64'), key: seal(stretch(pass, salt), key, 'vault').toString('base64') }); };
const tryOpen = (pass) => { const v = kv.get('vault', null); if (!v) return false; try { key = unseal(stretch(pass, Buffer.from(v.salt, 'base64')), Buffer.from(v.key, 'base64'), 'vault'); return true; } catch { return false; } };
function open() { if (key) return key; if (!io.pass) throw new Error('Set a passcode for the OS first.'); if (!kv.get('vault', null)) { key = crypto.randomBytes(32); wrap(io.pass); return key; } if (!tryOpen(io.pass)) throw new Error('The vault is locked because your passcode changed. Open Vault and enter the old one once.'); return key; }
export const locked = () => { try { open(); return false; } catch { return !!kv.get('vault', null); } };
export function reopen(old) { if (!locked()) return {}; if (!tryOpen(old)) throw new Error('That is not the old passcode.'); wrap(io.pass); emit('refresh', 'vault'); return {}; }
export const shut = () => { key = null; }; // for tests and a restore

const host = (s) => { let u; try { u = new URL(/^https?:\/\//i.test(s) ? s : 'https://' + s); } catch { throw new Error('That web address does not look right.'); } const h = u.hostname.toLowerCase().replace(/^www\./, ''); if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(h)) throw new Error('That web address does not look right.'); return h; };
const line = (r) => ({ id: r.id, name: r.name, site: r.site, user: r.user, who: r.who === 'all' ? 'all' : JSON.parse(r.who), state: r.state, used: r.used, checked: r.checked, yes: JSON.parse(r.yes) });
export const list = () => all('SELECT * FROM vault ORDER BY name COLLATE NOCASE').map(line);
export const view = () => ({ locked: locked(), items: list() });
const cleanCode = (c) => { let t = String(c || '').trim(); if (/^otpauth:/i.test(t)) t = new URL(t).searchParams.get('secret') || ''; t = t.replace(/[\s-]/g, '').toUpperCase(); if (t && !/^[A-Z2-7]{16,}=*$/.test(t)) throw new Error('That setup key does not look right. It is a long line of letters and numbers.'); return t; };
export function save({ id, name, site, user, pass, code, who }) {
  const k = open(), old = id ? one('SELECT * FROM vault WHERE id=?', id) : null; if (id && !old) throw new Error('That login is gone.'); const h = site ? host(site) : old?.site; if (!h) throw new Error('Type the web address.'); if (!old && !pass) throw new Error('Type the password.');
  const had = old ? JSON.parse(unseal(k, old.box, old.id)) : {}, x = old?.id || uid(9), box = seal(k, JSON.stringify({ pass: pass || had.pass, code: code === undefined || code === '' ? had.code || '' : code === '-' ? '' : cleanCode(code) }), x), names = (name || old?.name || h).trim().slice(0, 40), w = who === undefined ? old?.who || 'all' : who === 'all' ? 'all' : JSON.stringify([...new Set((Array.isArray(who) ? who : []).map(String))].slice(0, 12)), moved = old && old.site !== h;
  if (one('SELECT 1 AS x FROM vault WHERE lower(name)=lower(?) AND id<>?', names, x)) throw new Error('Another login already has that name.');
  run('INSERT INTO vault(id,name,site,user,box,who,ts) VALUES(?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name, site=excluded.site, user=excluded.user, box=excluded.box, who=excluded.who', x, names, h, String(user ?? old?.user ?? '').trim().slice(0, 200), box, w, Date.now()); if (pass || moved) run("UPDATE vault SET state='new', yes='{}' WHERE id=?", x);
  log('you', '', `${old ? 'Changed' : 'Added'} the ${names} login`); emit('refresh', 'vault'); return { id: x };
}
export function drop(id) { const r = one('SELECT name FROM vault WHERE id=?', String(id)); if (!r) return {}; run('DELETE FROM vault WHERE id=?', String(id)); log('you', '', `Removed the ${r.name} login`); emit('refresh', 'vault'); return {}; }
export const find = (q) => { const raw = String(q || '').trim(); q = raw.toLowerCase(); const r = one('SELECT * FROM vault WHERE id=? OR lower(name)=? OR site=?', raw, q, q.replace(/^https?:\/\/(www\.)?/, '').replace(/\/.*$/, '')) ; return r ? line(r) : null; };
export const may = (v, bot) => v.who === 'all' || v.who.includes(bot);
export const fits = (v, url) => { try { const u = new URL(url), h = u.hostname.toLowerCase().replace(/^www\./, ''); return u.protocol === 'https:' && (h === v.site || h.endsWith('.' + v.site)); } catch { return false; } };
export const agree = (id, bot) => { const r = one('SELECT yes FROM vault WHERE id=?', id); if (r) run('UPDATE vault SET yes=? WHERE id=?', JSON.stringify({ ...JSON.parse(r.yes), [bot]: Date.now() }), id); };
export const mark = (id, state) => { const r = one('SELECT state FROM vault WHERE id=?', id); if (!r) return; run('UPDATE vault SET state=?, checked=? WHERE id=?', state, Date.now(), id); if (r.state !== state) emit('refresh', 'vault'); };
// The six digits a site asks for, worked out from the setup key the way every authenticator app does.
export function six(secret, now = Date.now()) { const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'; let bits = ''; for (const c of secret.replace(/=+$/, '')) bits += A.indexOf(c).toString(2).padStart(5, '0'); const k = Buffer.from((bits.match(/.{8}/g) || []).map((x) => parseInt(x, 2))), n = Buffer.alloc(8); n.writeBigUInt64BE(BigInt(Math.floor(now / 30000))); const h = crypto.createHmac('sha1', k).update(n).digest(), o = h[19] & 15; return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, '0'); }
// Only the server's own browser and mail reader call this. Nothing that talks to a bot does.
export function use(id) { const r = one('SELECT * FROM vault WHERE id=?', id); if (!r) throw new Error('That login is gone.'); const x = JSON.parse(unseal(open(), r.box, r.id)); run('UPDATE vault SET used=? WHERE id=?', Date.now(), id); return { user: r.user, pass: x.pass, code: x.code ? six(x.code) : '' }; }
