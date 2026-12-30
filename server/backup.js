// Everything he has here in one file, and the way back. Sign-ins and keys stay out of it. The vault goes in still locked: it only opens with the passcode it was made with.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';
import { DATA, dirs, IS_ROOT, ROOM_GID } from './config.js';
import { db, uid, log, kv } from './db.js';

// Settings that travel. Anything not named here (cookies, keys, tokens, the PIN) never goes into the file, and stays as it is on this server when one comes back.
const GOES = /^(tz|vault|mail|crew|crewOpen|style|styleFree|solo|morning|review|voices2|news\.seen|shop|shop\.(repo|known|verdict))$/;
const sh = (cmd, a, o = {}) => new Promise((ok, no) => { const c = spawn(cmd, a, { stdio: ['ignore', 'ignore', 'pipe'], ...o }); let e = ''; c.stderr.on('data', (d) => { e = (e + d).slice(-400); }); c.on('error', no); c.on('close', (n) => n === 0 || (cmd === 'tar' && n === 1 && a[0].includes('c')) ? ok() : no(new Error(e.trim().split('\n').pop() || `${cmd} stopped`))); });
export async function make({ auto = false } = {}) {
  const t = path.join(dirs.tmp, 'backup-' + uid(6)); fs.mkdirSync(t, { recursive: true, mode: 0o700 }); const f = path.join(dirs.tmp, `backup-${uid(6)}.tgz`);
  try { db.prepare('VACUUM INTO ?').run(path.join(t, 'os.db')); const c = new DatabaseSync(path.join(t, 'os.db')); for (const { k } of c.prepare('SELECT k FROM kv').all()) if (!GOES.test(k)) c.prepare('DELETE FROM kv WHERE k=?').run(k); c.exec('DELETE FROM subs; VACUUM;'); c.close(); fs.writeFileSync(path.join(t, 'oddman.json'), JSON.stringify({ kind: 'oddman-os-backup', v: 1, at: Date.now() }));
    await sh('tar', ['-czf', f, '--exclude=node_modules', '--exclude=.cache', '--exclude=.venv', '--exclude=.git', '-C', t, 'oddman.json', 'os.db', '-C', DATA, 'rooms']); if (!auto) log('you', '', 'Made a backup'); return f; } finally { fs.rmSync(t, { recursive: true, force: true }); }
}
/* ---------- one every night, checked, on the same volume ---------- */
// A night is the database and a list. The files themselves are kept once in a pool, however many nights they appear in, so a video costs its size one time and not seven.
const HOME = path.join(DATA, 'backups'), POOL = path.join(HOME, 'pool'), KEEP = 7, WEEKS = 3, NIGHT = /^oddman-\d{4}-\d\d-\d\d$/, OLD = /^oddman-\d{4}-\d\d-\d\d\.tgz$/, SKIP = new Set(['node_modules', '.cache', '.venv', '.git']), HUGE = 400e6;
let working = false; export const running = () => working;
const inPool = (h) => path.join(POOL, h.slice(0, 2), h), J = (f) => JSON.parse(fs.readFileSync(f, 'utf8')), nights = () => { try { return fs.readdirSync(HOME).filter((f) => NIGHT.test(f) && fs.existsSync(path.join(HOME, f, 'done.json'))).sort().reverse(); } catch { return []; } };
export const kept = () => { let old = []; try { old = fs.readdirSync(HOME).filter((f) => OLD.test(f)).map((f) => { const s = fs.statSync(path.join(HOME, f)); return { name: f, size: s.size, ts: Math.round(s.mtimeMs) }; }); } catch { /* none yet */ } return [...nights().map((n) => { const d = J(path.join(HOME, n, 'done.json')); return { name: n, size: d.size, ts: d.at, left: d.left || 0 }; }), ...old].sort((a, b) => b.ts - a.ts); };
export const has = (n) => (NIGHT.test(n) && fs.existsSync(path.join(HOME, n, 'done.json'))) || (OLD.test(n) && fs.existsSync(path.join(HOME, n)));
const digest = (f) => new Promise((ok, no) => { const h = crypto.createHash('sha256'); fs.createReadStream(f).on('data', (d) => h.update(d)).on('error', no).on('end', () => ok(h.digest('hex'))); });
// What a file was called by its contents last night, if it has not changed since.
export function hashes() { const n = nights()[0], m = new Map(); if (n) for (const f of J(path.join(HOME, n, 'files.json'))) m.set(f.p, f); return (room, p, size, ts) => { const f = m.get(`${room}/${p}`); return f && f.s === size && f.m === ts ? f.h : ''; }; }
function* every() { const base = path.join(DATA, 'rooms'); const go = function* (d) { let l; try { l = fs.readdirSync(d, { withFileTypes: true }); } catch { return; } for (const e of l) { const p = path.join(d, e.name); if (e.isDirectory()) { if (!SKIP.has(e.name)) yield* go(p); } else if (e.isFile()) { const s = fs.statSync(p, { throwIfNoEntry: false }); if (s) yield { f: p, p: path.relative(base, p), s: s.size, m: Math.round(s.mtimeMs), x: s.mode & 0o777 }; } } }; yield* go(base); }
const bare = (to) => { db.prepare('VACUUM INTO ?').run(to); const c = new DatabaseSync(to); try { for (const { k } of c.prepare('SELECT k FROM kv').all()) if (!GOES.test(k)) c.prepare('DELETE FROM kv WHERE k=?').run(k); c.exec('DELETE FROM subs; VACUUM;'); } finally { c.close(); } };
const count = (f) => { const c = new DatabaseSync(f); try { if (Object.values(c.prepare('PRAGMA integrity_check').get())[0] !== 'ok') throw new Error('The copy is damaged.'); return { rooms: c.prepare('SELECT count(*) AS n FROM rooms').get().n, messages: c.prepare('SELECT count(*) AS n FROM messages').get().n }; } finally { c.close(); } };
const tight = () => { const s = fs.statfsSync(DATA); return s.bavail / s.blocks < .12; };
export async function nightly(day = new Date().toLocaleDateString('en-CA', { timeZone: kv.get('tz', 'America/New_York') })) {
  if (working) throw new Error('A backup is being made already.'); working = true; const name = `oddman-${day}`, tmp = path.join(HOME, `.new-${uid(6)}`), fresh = [];
  try {
    for (const f of fs.existsSync(HOME) ? fs.readdirSync(HOME) : []) if (f.startsWith('.new-')) fs.rmSync(path.join(HOME, f), { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true, mode: 0o700 }); fs.mkdirSync(POOL, { recursive: true, mode: 0o700 });
    const known = hashes(), list = [], left = []; let need = 0; const all_ = [...every()]; for (const f of all_) { if (f.s > HUGE) { left.push(f.p); continue; } const i = f.p.indexOf(path.sep), h = known(f.p.slice(0, i), f.p.slice(i + 1), f.s, f.m); list.push({ ...f, h: h && fs.existsSync(inPool(h)) ? h : '' }); if (!list.at(-1).h) need += f.s; }
    const st = fs.statfsSync(DATA), room = st.bavail * st.bsize; if (room < need * 1.05 + 150e6 + (fs.statSync(path.join(DATA, 'os.db')).size) * 2.2) throw new Error('There is not enough room on the server for a backup.');
    for (const f of list) { if (f.h) continue; const t = path.join(tmp, 'part'); try { await fs.promises.copyFile(f.f, t); } catch (e) { if (e.code === 'ENOENT') { f.gone = true; continue; } throw e; } f.h = await digest(t); f.s = fs.statSync(t).size; const to = inPool(f.h); if (fs.existsSync(to)) fs.rmSync(t); else { fs.mkdirSync(path.dirname(to), { recursive: true, mode: 0o700 }); fs.chmodSync(t, 0o600); fs.renameSync(t, to); fresh.push(f.h); } }
    const files = list.filter((f) => !f.gone).map(({ p, s, m, x, h }) => ({ p, s, m, x, h })); bare(path.join(tmp, 'os.db')); const r = count(path.join(tmp, 'os.db')); if (r.messages < db.prepare('SELECT count(*) AS n FROM messages').get().n * .98) throw new Error('Messages are missing from the copy.');
    // Everything on the list has to be there at its full size, and a few older files are read again from end to end, so quiet damage is found while there is still a good copy.
    for (const f of files) if (fs.statSync(inPool(f.h), { throwIfNoEntry: false })?.size !== f.s) throw new Error('A file in the backup is damaged.'); const oldies = [...new Set(files.map((f) => f.h).filter((h) => !fresh.includes(h)))].sort(() => Math.random() - .5).slice(0, 12); for (const h of oldies) if (await digest(inPool(h)) !== h) { fs.rmSync(inPool(h), { force: true }); throw new Error('A file in the backup was damaged and is copied again next time.'); }
    const size = files.reduce((a, f) => a + f.s, 0) + fs.statSync(path.join(tmp, 'os.db')).size; fs.writeFileSync(path.join(tmp, 'files.json'), JSON.stringify(files)); fs.writeFileSync(path.join(tmp, 'done.json'), JSON.stringify({ kind: 'oddman-os-backup', v: 2, at: Date.now(), size, ...r, files: files.length, left: left.length })); const to = path.join(HOME, name); fs.rmSync(to, { recursive: true, force: true }); fs.renameSync(tmp, to);
    thin(); return { name, size, ...r, files: files.length, added: fresh.length, left: left.length };
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); working = false; }
}
// Seven nights, then one a week for three more weeks. A file leaves the pool only when no night lists it any more.
function thin() {
  const l = nights(), few = tight(), stay = new Set(l.slice(0, few ? 3 : KEEP)), weeks = new Set(); for (const n of l.slice(KEEP)) { const w = Math.floor(Date.parse(n.slice(7)) / (7 * 864e5)); if (!few && weeks.size < WEEKS && !weeks.has(w)) { weeks.add(w); stay.add(n); } } for (const n of l) if (!stay.has(n)) fs.rmSync(path.join(HOME, n), { recursive: true, force: true });
  if (l.length >= 2) for (const f of fs.readdirSync(HOME).filter((f) => OLD.test(f))) fs.rmSync(path.join(HOME, f), { force: true }); // the first kind of backup, once two of the new kind are safe
  const used = new Set(nights().flatMap((n) => J(path.join(HOME, n, 'files.json')).map((f) => f.h))); for (const d of fs.readdirSync(POOL)) for (const h of fs.readdirSync(path.join(POOL, d))) if (!used.has(h)) fs.rmSync(path.join(POOL, d, h), { force: true });
}
// One night as a folder that looks just like an unpacked backup.
function lay(n, to) { const N = path.join(HOME, n); fs.mkdirSync(path.join(to, 'rooms'), { recursive: true, mode: 0o700 }); fs.copyFileSync(path.join(N, 'os.db'), path.join(to, 'os.db')); fs.writeFileSync(path.join(to, 'oddman.json'), JSON.stringify({ kind: 'oddman-os-backup', v: 1, at: J(path.join(N, 'done.json')).at })); for (const f of J(path.join(N, 'files.json'))) { const p = path.join(to, 'rooms', f.p); if (!p.startsWith(path.join(to, 'rooms') + path.sep)) continue; fs.mkdirSync(path.dirname(p), { recursive: true }); fs.copyFileSync(inPool(f.h), p); fs.utimesSync(p, f.m / 1000, f.m / 1000); } }
// The same night as one file to save on his phone.
export async function pack(n) { if (OLD.test(n)) return { file: path.join(HOME, n), keep: true }; const t = path.join(dirs.tmp, 'pack-' + uid(6)), f = path.join(dirs.tmp, `pack-${uid(6)}.tgz`); try { const s = fs.statfsSync(DATA); if (s.bavail * s.bsize < J(path.join(HOME, n, 'done.json')).size * 2.1) throw new Error('There is not enough room on the server to pack that one.'); lay(n, t); await sh('tar', ['-czf', f, '-C', t, 'oddman.json', 'os.db', 'rooms']); return { file: f }; } finally { fs.rmSync(t, { recursive: true, force: true }); } }
export async function bring(n) { if (OLD.test(n)) return take(path.join(HOME, n)); const N = path.join(DATA, 'restore'), s = fs.statfsSync(DATA); if (s.bavail * s.bsize < J(path.join(HOME, n, 'done.json')).size * 1.05) throw new Error('There is not enough room on the server to bring that one back.'); fs.rmSync(N, { recursive: true, force: true }); try { lay(n, N); return ready(N); } catch (e) { fs.rmSync(N, { recursive: true, force: true }); throw e; } }
// Unpacks beside the real thing and checks it. It only takes over at the next start, and what was here is kept.
export async function take(f) {
  const n = path.join(DATA, 'restore'); fs.rmSync(n, { recursive: true, force: true }); fs.mkdirSync(n, { mode: 0o700 });
  try {
    await sh('tar', ['-xzf', f, '--no-same-owner', '--no-same-permissions', '-C', n]).catch(() => { throw new Error('That is not a backup from this OS.'); }); return ready(n);
  } catch (e) { fs.rmSync(n, { recursive: true, force: true }); throw e; }
}
function ready(n) {
    let j; try { j = JSON.parse(fs.readFileSync(path.join(n, 'oddman.json'), 'utf8')); } catch { /* not ours */ } if (j?.kind !== 'oddman-os-backup') throw new Error('That is not a backup from this OS.');
    const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isSymbolicLink() || (!e.isDirectory() && !e.isFile())) { fs.rmSync(p, { force: true }); continue; } if (IS_ROOT) fs.chownSync(p, 0, ROOM_GID); fs.chmodSync(p, e.isDirectory() ? 0o2775 : 0o664); if (e.isDirectory()) walk(p); } }; const R = path.join(n, 'rooms'); if (fs.existsSync(R)) walk(R); else fs.mkdirSync(R); fs.chmodSync(R, 0o711);
    const c = new DatabaseSync(path.join(n, 'os.db')); try { if (Object.values(c.prepare('PRAGMA integrity_check').get())[0] !== 'ok') throw 0; const r = c.prepare('SELECT count(*) AS n FROM rooms').get().n, m = c.prepare('SELECT count(*) AS n FROM messages').get().n; const put = c.prepare('INSERT INTO kv(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v'); for (const x of db.prepare('SELECT k,v FROM kv').all()) if (!GOES.test(x.k)) put.run(x.k, x.v); c.close(); fs.chmodSync(path.join(n, 'os.db'), 0o600); if (IS_ROOT) fs.chownSync(path.join(n, 'os.db'), 0, 0); fs.writeFileSync(path.join(n, 'ready'), ''); return { rooms: r, messages: m, at: j.at }; } catch (e) { throw e instanceof Error && /no such table/.test(e.message) === false && e.message ? e : new Error('That backup is damaged.'); }
}
