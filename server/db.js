import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { DATA } from './config.js';

// A backup he asked to bring back is put in place here, before anything opens. What was here is kept beside it.
export function swap(data = DATA) { const next = path.join(data, 'restore'); if (!fs.existsSync(path.join(next, 'ready'))) return false; const old = path.join(data, `before-restore-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}`); fs.mkdirSync(old, { mode: 0o700 }); for (const x of ['os.db', 'os.db-wal', 'os.db-shm', 'rooms', 'snaps']) if (fs.existsSync(path.join(data, x))) fs.renameSync(path.join(data, x), path.join(old, x)); for (const x of ['os.db', 'rooms']) if (fs.existsSync(path.join(next, x))) fs.renameSync(path.join(next, x), path.join(data, x)); fs.rmSync(next, { recursive: true, force: true }); return old; }
swap();
const file = path.join(DATA, 'os.db');
export const db = new DatabaseSync(file);
fs.chmodSync(file, 0o600);
db.exec(`
PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL; PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS kv(k TEXT PRIMARY KEY, v TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS rooms(id TEXT PRIMARY KEY, title TEXT NOT NULL, repo TEXT DEFAULT '', branch TEXT DEFAULT '', base TEXT DEFAULT '{}', preview TEXT NOT NULL, created INTEGER, updated INTEGER, archived INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS messages(id INTEGER PRIMARY KEY AUTOINCREMENT, room TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE, who TEXT NOT NULL, kind TEXT NOT NULL DEFAULT 'chat', text TEXT NOT NULL DEFAULT '', meta TEXT NOT NULL DEFAULT '{}', ts INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS messages_room ON messages(room, id);
CREATE TABLE IF NOT EXISTS runs(id TEXT PRIMARY KEY, room TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE, engine TEXT NOT NULL, model TEXT DEFAULT '', task TEXT NOT NULL, title TEXT DEFAULT '', status TEXT NOT NULL, depth INTEGER DEFAULT 0, auto INTEGER DEFAULT 0, voice INTEGER DEFAULT 0, flowrun TEXT DEFAULT '', step INTEGER DEFAULT 0, files TEXT DEFAULT '[]', tries INTEGER DEFAULT 0, error TEXT DEFAULT '', snap TEXT DEFAULT '', created INTEGER, started INTEGER, ended INTEGER);
CREATE INDEX IF NOT EXISTS runs_status ON runs(status);
CREATE TABLE IF NOT EXISTS sessions(room TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE, engine TEXT NOT NULL, sid TEXT NOT NULL, seen INTEGER DEFAULT 0, PRIMARY KEY(room, engine));
CREATE TABLE IF NOT EXISTS memories(id INTEGER PRIMARY KEY AUTOINCREMENT, room TEXT DEFAULT '', text TEXT NOT NULL, who TEXT NOT NULL, ts INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS library(id INTEGER PRIMARY KEY AUTOINCREMENT, source TEXT NOT NULL, ext TEXT NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL, ts INTEGER NOT NULL, UNIQUE(source, ext));
CREATE TABLE IF NOT EXISTS decisions(id INTEGER PRIMARY KEY AUTOINCREMENT, room TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE, who TEXT NOT NULL, title TEXT NOT NULL, sub TEXT DEFAULT '', yes TEXT DEFAULT 'Yes', no TEXT DEFAULT 'No', action TEXT NOT NULL DEFAULT '{}', status TEXT NOT NULL DEFAULT 'open', ts INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS flows(id TEXT PRIMARY KEY, title TEXT NOT NULL, room TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE, at TEXT DEFAULT '', days TEXT DEFAULT '0123456', steps TEXT NOT NULL, rope INTEGER DEFAULT 1, enabled INTEGER DEFAULT 1, last TEXT DEFAULT '', created INTEGER);
CREATE TABLE IF NOT EXISTS flowruns(id TEXT PRIMARY KEY, flow TEXT NOT NULL REFERENCES flows(id) ON DELETE CASCADE, step INTEGER DEFAULT 0, status TEXT NOT NULL, started INTEGER, ended INTEGER);
CREATE TABLE IF NOT EXISTS reactions(message INTEGER NOT NULL REFERENCES messages(id) ON DELETE CASCADE, who TEXT NOT NULL, emoji TEXT NOT NULL, ts INTEGER NOT NULL, PRIMARY KEY(message, who));
CREATE TABLE IF NOT EXISTS log(id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER NOT NULL, who TEXT NOT NULL, room TEXT DEFAULT '', what TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS subs(endpoint TEXT PRIMARY KEY, data TEXT NOT NULL);
CREATE VIRTUAL TABLE IF NOT EXISTS find USING fts5(title, body, kind UNINDEXED, ref UNINDEXED, source UNINDEXED, tokenize='porter unicode61');
`);

db.exec(`
CREATE TABLE IF NOT EXISTS skills(id TEXT PRIMARY KEY, title TEXT NOT NULL, who TEXT NOT NULL, task TEXT NOT NULL, uses INTEGER DEFAULT 0, created INTEGER);
CREATE TABLE IF NOT EXISTS rules(id INTEGER PRIMARY KEY AUTOINCREMENT, text TEXT NOT NULL, why TEXT DEFAULT '', ts INTEGER);
CREATE TABLE IF NOT EXISTS proposals(id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, text TEXT NOT NULL, why TEXT DEFAULT '', data TEXT DEFAULT '{}', status TEXT DEFAULT 'open', ts INTEGER);
`);
if (!db.prepare('PRAGMA table_info(runs)').all().some((c) => c.name === 'review')) db.exec('ALTER TABLE runs ADD COLUMN review INTEGER DEFAULT 0');
if (!db.prepare('PRAGMA table_info(rooms)').all().some((c) => c.name === 'site')) db.exec("ALTER TABLE rooms ADD COLUMN site TEXT DEFAULT ''");
db.exec('CREATE TABLE IF NOT EXISTS post_steps(post TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE, state TEXT NOT NULL, ts INTEGER NOT NULL, who TEXT DEFAULT \'\', proof TEXT DEFAULT \'\', PRIMARY KEY(post, state));');
for (const [t, c, d] of [['rooms', 'talk', 'INTEGER DEFAULT 1'], ['runs', 'peek', 'INTEGER DEFAULT 0'], ['runs', 're', 'INTEGER DEFAULT 0'], ['runs', 'chain', 'INTEGER DEFAULT 0']]) if (!db.prepare(`PRAGMA table_info(${t})`).all().some((x) => x.name === c)) db.exec(`ALTER TABLE ${t} ADD COLUMN ${c} ${d}`);

db.exec(`CREATE TABLE IF NOT EXISTS boards(id TEXT PRIMARY KEY, room TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE, lead TEXT NOT NULL, goal TEXT NOT NULL, status TEXT NOT NULL, steps TEXT NOT NULL, at INTEGER DEFAULT 0, adds INTEGER DEFAULT 0, note TEXT DEFAULT '', created INTEGER, ended INTEGER DEFAULT 0);`);
for (const [t, c, d] of [['runs', 'board', "TEXT DEFAULT ''"], ['rooms', 'autofix', 'INTEGER DEFAULT 0'], ['rooms', 'claudeapp', 'INTEGER DEFAULT 0']]) if (!db.prepare(`PRAGMA table_info(${t})`).all().some((x) => x.name === c)) db.exec(`ALTER TABLE ${t} ADD COLUMN ${c} ${d}`);

for (const [t, c, d] of [['runs', 'pace', "TEXT DEFAULT ''"], ['flows', 'door', "TEXT DEFAULT ''"], ['flows', 'heard', 'INTEGER DEFAULT 0'], ['flows', 'line', "TEXT DEFAULT '[]'"], ['flowruns', 'input', "TEXT DEFAULT ''"]]) if (!db.prepare(`PRAGMA table_info(${t})`).all().some((x) => x.name === c)) db.exec(`ALTER TABLE ${t} ADD COLUMN ${c} ${d}`);

db.exec(`CREATE TABLE IF NOT EXISTS ideas(id TEXT PRIMARY KEY, shift TEXT DEFAULT '', crew TEXT NOT NULL, who TEXT NOT NULL, title TEXT NOT NULL, why TEXT DEFAULT '', plan TEXT DEFAULT '', kind TEXT DEFAULT 'feature', pic TEXT DEFAULT '', votes TEXT DEFAULT '{}', status TEXT DEFAULT 'new', ts INTEGER);
CREATE TABLE IF NOT EXISTS updates(id TEXT PRIMARY KEY, idea TEXT DEFAULT '', crew TEXT NOT NULL, builder TEXT NOT NULL, checker TEXT DEFAULT '', title TEXT DEFAULT '', notes TEXT DEFAULT '[]', pics TEXT DEFAULT '[]', files TEXT DEFAULT '[]', core TEXT DEFAULT '[]', said TEXT DEFAULT '', status TEXT NOT NULL, before TEXT DEFAULT '', after TEXT DEFAULT '', version TEXT DEFAULT '', ts INTEGER, live INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS signals(day TEXT NOT NULL, k TEXT NOT NULL, n REAL NOT NULL, c INTEGER NOT NULL, PRIMARY KEY(day, k));`);
for (const [t, c, d] of [['rooms', 'shop', 'INTEGER DEFAULT 0'], ['runs', 'shop', "TEXT DEFAULT ''"], ['runs', 'side', "TEXT DEFAULT ''"], ['runs', 'cover', "TEXT DEFAULT ''"], ['runs', 'crew', "TEXT DEFAULT ''"]]) if (!db.prepare(`PRAGMA table_info(${t})`).all().some((x) => x.name === c)) db.exec(`ALTER TABLE ${t} ADD COLUMN ${c} ${d}`);

db.exec(`CREATE TABLE IF NOT EXISTS posts(id TEXT PRIMARY KEY, room TEXT NOT NULL, who TEXT NOT NULL, crew TEXT DEFAULT '', msg INTEGER DEFAULT 0, title TEXT NOT NULL, place TEXT DEFAULT '', words TEXT DEFAULT '', file TEXT DEFAULT '', at INTEGER DEFAULT 0, state TEXT NOT NULL, ref TEXT DEFAULT '', url TEXT DEFAULT '', seen TEXT DEFAULT '', note TEXT DEFAULT '', asked INTEGER DEFAULT 0, ts INTEGER);`);
for (const [t, c, d] of [['rooms', 'private', 'INTEGER DEFAULT 0'], ['updates', 'big', "TEXT DEFAULT '[]'"], ['updates', 'auto', 'INTEGER DEFAULT 0'], ['ideas', 'big', 'INTEGER DEFAULT 0'], ['rooms', 'stand', "TEXT DEFAULT ''"], ['rooms', 'own', 'INTEGER DEFAULT 0'], ['memories', 'gone', 'INTEGER DEFAULT 0'], ['posts', 'nudged', 'INTEGER DEFAULT 0']]) if (!db.prepare(`PRAGMA table_info(${t})`).all().some((x) => x.name === c)) db.exec(`ALTER TABLE ${t} ADD COLUMN ${c} ${d}`);

// The questions the home page and Health ask all day, so they stay quick after years of chats.
db.exec(`CREATE INDEX IF NOT EXISTS messages_who ON messages(room, who); CREATE INDEX IF NOT EXISTS messages_ts ON messages(ts); CREATE INDEX IF NOT EXISTS runs_chain ON runs(chain); CREATE INDEX IF NOT EXISTS runs_room ON runs(room, created); CREATE INDEX IF NOT EXISTS runs_ended ON runs(ended);`);

const cache = new Map();
const st = (sql) => { let s = cache.get(sql); if (!s) cache.set(sql, s = db.prepare(sql)); return s; };
export const all = (sql, ...a) => st(sql).all(...a);
export const one = (sql, ...a) => st(sql).get(...a);
export const run = (sql, ...a) => st(sql).run(...a);
export const tx = (f) => { db.exec('BEGIN IMMEDIATE'); try { const r = f(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } };
export const kv = { get: (k, d = null) => { const r = one('SELECT v FROM kv WHERE k=?', k); return r ? JSON.parse(r.v) : d; }, set: (k, v) => run('INSERT INTO kv(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v', k, JSON.stringify(v)) };
export const uid = (n = 9) => crypto.randomBytes(n).toString('base64url').replace(/[-_]/g, 'x');
export const secret = (k) => { let s = kv.get(k); if (!s) kv.set(k, s = crypto.randomBytes(24).toString('hex')); return s; };
export const log = (who, room, what) => { run('INSERT INTO log(ts,who,room,what) VALUES(?,?,?,?)', Date.now(), who, room || '', String(what).slice(0, 500)); };

const STOP = new Set('the and for are was were with that this from have has you your his her our can could would should what when where which who how why into about they them then than there their will just some any all get got make let not but its out use need want like one two i a an to of in on it is be do me my we at as or so if by'.split(' '));
export function ftsQuery(q) {
  const w = [...new Set((String(q).toLowerCase().match(/[\p{L}\p{N}]{2,}/gu) || []).filter((x) => !STOP.has(x)))].slice(0, 14);
  return w.map((x) => `"${x}"`).join(' OR ');
}
export function search(q, { limit = 20, source = '', kind = '' } = {}) {
  const m = ftsQuery(q); if (!m) return [];
  return all(`SELECT kind, ref, source, title, snippet(find, 1, '', '', ' … ', 24) AS snip FROM find WHERE find MATCH ? AND (?='' OR source=?) AND (?='' OR kind=?) ORDER BY bm25(find, 4.0, 1.0) LIMIT ?`, m, source, source, kind, kind, limit);
}
export const index = (kind, ref, source, title, body) => { run('INSERT INTO find(title, body, kind, ref, source) VALUES(?,?,?,?,?)', title, body, kind, String(ref), source); };
export const unindex = (kind, ref) => { run('DELETE FROM find WHERE kind=? AND ref=?', kind, String(ref)); };
