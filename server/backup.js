// Everything he has here in one file, and the way back. Sign-ins and keys stay out of it. The vault goes in still locked: it only opens with the passcode it was made with.
import fs from 'node:fs';
import path from 'node:path';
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
const HOME = path.join(DATA, 'backups'), KEEP = 7, NAME = /^oddman-\d{4}-\d\d-\d\d\.tgz$/;
export const kept = () => { try { return fs.readdirSync(HOME).filter((f) => NAME.test(f)).sort().reverse().map((f) => { const s = fs.statSync(path.join(HOME, f)); return { name: f, size: s.size, ts: Math.round(s.mtimeMs) }; }); } catch { return []; } };
export const keptFile = (n) => NAME.test(n) && fs.existsSync(path.join(HOME, n)) ? path.join(HOME, n) : '';
// A backup nobody has opened is only a hope, so each one is unpacked and read before it counts.
export async function test(f) {
  const t = path.join(dirs.tmp, 'try-' + uid(6)); fs.mkdirSync(t, { recursive: true, mode: 0o700 });
  try { await sh('tar', ['-tzf', f]); await sh('tar', ['-xzf', f, '-C', t, 'oddman.json', 'os.db']); if (JSON.parse(fs.readFileSync(path.join(t, 'oddman.json'), 'utf8')).kind !== 'oddman-os-backup') throw new Error('It is not readable.'); const c = new DatabaseSync(path.join(t, 'os.db')); try { if (Object.values(c.prepare('PRAGMA integrity_check').get())[0] !== 'ok') throw new Error('The copy is damaged.'); return { rooms: c.prepare('SELECT count(*) AS n FROM rooms').get().n, messages: c.prepare('SELECT count(*) AS n FROM messages').get().n }; } finally { c.close(); } } finally { fs.rmSync(t, { recursive: true, force: true }); }
}
export async function nightly(day = new Date().toLocaleDateString('en-CA', { timeZone: kv.get('tz', 'America/New_York') })) {
  fs.mkdirSync(HOME, { recursive: true, mode: 0o700 }); const old = kept(), s = fs.statfsSync(DATA), free = s.bavail * s.bsize, need = Math.max(50e6, (old[0]?.size || 0) * 2.5); if (free < need) { for (const f of old.slice(2)) fs.rmSync(path.join(HOME, f.name), { force: true }); const q = fs.statfsSync(DATA); if (q.bavail * q.bsize < need) throw new Error('There is not enough room on the server for a backup.'); }
  const f = await make({ auto: true }), to = path.join(HOME, `oddman-${day}.tgz`); try { const r = await test(f); if (r.messages < db.prepare('SELECT count(*) AS n FROM messages').get().n * .98) throw new Error('Messages are missing from the copy.'); fs.chmodSync(f, 0o600); fs.renameSync(f, to); for (const x of kept().slice(KEEP)) fs.rmSync(path.join(HOME, x.name), { force: true }); return { name: path.basename(to), size: fs.statSync(to).size, ...r }; } finally { fs.rmSync(f, { force: true }); }
}
// Unpacks beside the real thing and checks it. It only takes over at the next start, and what was here is kept.
export async function take(f) {
  const n = path.join(DATA, 'restore'); fs.rmSync(n, { recursive: true, force: true }); fs.mkdirSync(n, { mode: 0o700 });
  try {
    await sh('tar', ['-xzf', f, '--no-same-owner', '--no-same-permissions', '-C', n]).catch(() => { throw new Error('That is not a backup from this OS.'); }); let j; try { j = JSON.parse(fs.readFileSync(path.join(n, 'oddman.json'), 'utf8')); } catch { /* not ours */ } if (j?.kind !== 'oddman-os-backup') throw new Error('That is not a backup from this OS.');
    const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isSymbolicLink() || (!e.isDirectory() && !e.isFile())) { fs.rmSync(p, { force: true }); continue; } if (IS_ROOT) fs.chownSync(p, 0, ROOM_GID); fs.chmodSync(p, e.isDirectory() ? 0o2775 : 0o664); if (e.isDirectory()) walk(p); } }; const R = path.join(n, 'rooms'); if (fs.existsSync(R)) walk(R); else fs.mkdirSync(R); fs.chmodSync(R, 0o711);
    const c = new DatabaseSync(path.join(n, 'os.db')); try { if (Object.values(c.prepare('PRAGMA integrity_check').get())[0] !== 'ok') throw 0; const r = c.prepare('SELECT count(*) AS n FROM rooms').get().n, m = c.prepare('SELECT count(*) AS n FROM messages').get().n; const put = c.prepare('INSERT INTO kv(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v'); for (const x of db.prepare('SELECT k,v FROM kv').all()) if (!GOES.test(x.k)) put.run(x.k, x.v); c.close(); fs.chmodSync(path.join(n, 'os.db'), 0o600); if (IS_ROOT) fs.chownSync(path.join(n, 'os.db'), 0, 0); fs.writeFileSync(path.join(n, 'ready'), ''); return { rooms: r, messages: m, at: j.at }; } catch (e) { throw e instanceof Error && /no such table/.test(e.message) === false && e.message ? e : new Error('That backup is damaged.'); }
  } catch (e) { fs.rmSync(n, { recursive: true, force: true }); throw e; }
}
