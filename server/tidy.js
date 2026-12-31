// Keeps the server light without ever guessing. Three rules: what can be made again is cleared by itself, what is his is only ever suggested, and what he removes waits two weeks in Recently deleted.
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { all, one, run, db, kv, uid, log, unindex } from './db.js';
import { DATA, dirs, NAMES } from './config.js';
import { emit } from './bus.js';
import * as ws from './workspace.js';
import * as backup from './backup.js';

db.exec("CREATE TABLE IF NOT EXISTS trash(id TEXT PRIMARY KEY, kind TEXT NOT NULL, room TEXT DEFAULT '', path TEXT NOT NULL, size INTEGER DEFAULT 0, data TEXT DEFAULT '', ts INTEGER NOT NULL)");
const DAY = 864e5, BIN = path.join(DATA, 'trash'), HOLD = 14, MB = 1e6; export const io = { now: () => Date.now(), space: () => { const s = fs.statfsSync(DATA); return { free: s.bavail * s.bsize, total: s.blocks * s.bsize }; } };
const du = (p) => new Promise((ok) => { if (!fs.existsSync(p)) return ok(0); execFile('du', ['-sk', p], { timeout: 60e3 }, (e, o) => ok((parseInt(o, 10) || 0) * 1024)); }), roomOf = (id) => one('SELECT id, title, archived, shop, private FROM rooms WHERE id=?', id);
const walk = (d, f, depth = 9) => { let l; try { l = fs.readdirSync(d, { withFileTypes: true }); } catch { return; } for (const e of l) { const p = path.join(d, e.name); if (e.isDirectory()) { if (depth > 0) walk(p, f, depth - 1); } else if (e.isFile()) { try { f(p, fs.statSync(p)); } catch { /* gone already */ } } } };

/* ---------- what takes the space ---------- */
let sizing = null; export function measure() {
  return sizing ||= (async () => { const old = (fs.existsSync(DATA) ? fs.readdirSync(DATA) : []).filter((x) => x.startsWith('before-restore-')), [files, undo, copies, bin, apps, ...rest] = await Promise.all([du(path.join(DATA, 'rooms')), du(path.join(DATA, 'snaps')), du(path.join(DATA, 'backups')), du(BIN), du(path.join(DATA, 'home')), ...['thumbs', 'peek', 'eyes', 'shots', 'tmp'].map((x) => du(path.join(DATA, x))), ...old.map((x) => du(path.join(DATA, x)))]); const chats = ['os.db', 'os.db-wal'].reduce((a, x) => a + (fs.statSync(path.join(DATA, x), { throwIfNoEntry: false })?.size || 0), 0), quick = rest.slice(0, 5).reduce((a, b) => a + b, 0), was = rest.slice(5).reduce((a, b) => a + b, 0), s = io.space();
    const v = { at: io.now(), ...s, parts: { files, undo, copies, chats, bin, apps, quick, was } }, d = new Date(v.at).toISOString().slice(0, 10), days = kv.get('space.days', []).filter((x) => x.d !== d); kv.set('space', v); kv.set('space.days', [...days, { d, used: s.total - s.free }].slice(-60)); return v; })().finally(() => { sizing = null; });
}
// How long the room lasts at the pace of the last weeks. Said only when there is enough to go on.
export function lasts() { const l = kv.get('space.days', []), s = kv.get('space', null); if (!s || l.length < 5) return 0; const a = l.slice(-21), n = (Date.parse(a.at(-1).d) - Date.parse(a[0].d)) / DAY, pace = n ? (a.at(-1).used - a[0].used) / n : 0; return pace > 2 * MB ? Math.min(999, Math.round(s.free / pace)) : 0; }

/* ---------- every night, by itself: only what can be made again ---------- */
const older = (d, days) => { const t = io.now() - days * DAY; let n = 0; walk(d, (p, s) => { if (s.mtimeMs < t) { fs.rmSync(p, { force: true }); n += s.size; } }); return n; };
export const keepDays = (bytes) => bytes > 1e9 ? 7 : bytes > 300 * MB ? 21 : 60;
let on = null; export const busy = () => !!on;
export function tidy() {
  return on ||= (async () => {
    const before = (await measure()).parts, did = {}, add = (k, n) => { if (n > 0) did[k] = (did[k] || 0) + n; }, step = async (n, f) => { try { await f(); } catch (e) { console.error('tidy', n, e.message); } };
    await step('cache', () => { add('quick', older(dirs.tmp, 1) + older(path.join(DATA, 'peek'), 30) + older(path.join(DATA, 'thumbs'), 45)); for (const r of all('SELECT id FROM rooms')) add('quick', older(path.join(dirs.work(r.id), '.cache'), 60)); add('quick', older(path.join(DATA, 'eyes'), 60)); });
    await step('bin', () => { for (const t of all('SELECT * FROM trash WHERE ts<?', io.now() - HOLD * DAY)) { add('bin', t.size); gone(t.id); } if (fs.existsSync(BIN)) for (const f of fs.readdirSync(BIN)) if (!one('SELECT 1 AS x FROM trash WHERE id=?', f)) { const p = path.join(BIN, f); if (io.now() - fs.statSync(p).ctimeMs > DAY) fs.rmSync(p, { recursive: true, force: true }); } });
    // Older points to undo to. The Workshop keeps its own, and a room somebody is working in is left for tomorrow.
    await step('undo', async () => { for (const r of all('SELECT id FROM rooms WHERE shop=0')) { if (one("SELECT 1 AS x FROM runs WHERE room=? AND status IN ('queued','running')", r.id)) continue; const n = await du(dirs.snap(r.id)); if (n * 1.2 < io.space().free) await ws.press(r.id).catch((e) => console.error('undo', e.message)); if (n < 20 * MB || io.space().free < n * .6) continue; const q = io.space(); await ws.forget(r.id, io.now() - (q.free / q.total < .12 ? 3 : keepDays(n)) * DAY).catch((e) => console.error('undo', e.message)); add('undo', n - await du(dirs.snap(r.id))); } });
    await step('notes', () => { const t = io.now(); run('DELETE FROM log WHERE ts<?', t - 180 * DAY); run('DELETE FROM signals WHERE day<?', new Date(t - 120 * DAY).toISOString().slice(0, 10)); db.exec('PRAGMA optimize'); const g = (q) => Object.values(one(q))[0], free = g('PRAGMA freelist_count') * g('PRAGMA page_size'), whole = g('PRAGMA page_count') * g('PRAGMA page_size'); if (free > 50 * MB && free > whole * .25) db.exec('VACUUM'); db.exec('PRAGMA wal_checkpoint(TRUNCATE)'); });
    const v = await measure(), sum = Object.values(did).reduce((a, b) => a + b, 0); kv.set('tidied', { at: io.now(), freed: sum, did }); if (sum > 5 * MB) log('o', '', `Tidied up ${Math.round(sum / MB)} MB of things that can be made again`); emit('refresh', 'space'); return { freed: sum, did, before, after: v.parts };
  })().finally(() => { on = null; });
}

/* ---------- what is his: only suggested ---------- */
const KIND = /\.(mp4|mov|webm|m4v|mp3|wav|m4a|zip|psd|png|jpe?g|webp|gif|pdf|tar|gz|blend|glb|fbx)$/i;
// Nothing a card, a flow or a running job still needs is ever on the list.
const needed = (room) => { const s = new Set(all("SELECT file FROM posts WHERE room=? AND file<>'' AND state IN ('draft','waiting','approved','booked')", room).map((x) => x.file)), t = all('SELECT steps FROM flows WHERE room=?', room).map((x) => x.steps).join('\n'); return (p) => s.has(p) || (t && t.includes(path.basename(p))); };
const waved = () => new Set(kv.get('space.keep', []));
export function ideas() {
  const out = [], now = io.now(), kept = waved(), hash = backup.hashes(), rooms = all('SELECT id, title, archived FROM rooms WHERE shop=0');
  for (const r of rooms) {
    const w = path.join(DATA, 'rooms', r.id); if (!fs.existsSync(w) || one("SELECT 1 AS x FROM runs WHERE room=? AND status IN ('queued','running')", r.id)) continue; const l = ws.list(r.id, 4000), must = needed(r.id), can = l.filter((f) => !must(f.path) && !f.path.split('/').some((x) => x.startsWith('.')));
    if (r.archived) { const n = can.reduce((a, f) => a + f.size, 0); if (n > 20 * MB && !kept.has('room|' + r.id)) out.push({ k: 'room|' + r.id, why: 'The room is archived', name: `Files from ${r.title}`, place: r.title, room: r.id, size: n, n: can.length }); continue; }
    const seen = new Map(); for (const f of can) { if (f.size < MB) continue; const h = hash(r.id, f.path, f.size, f.ts); if (!h) continue; if (!seen.has(h)) { seen.set(h, f); continue; } const k = `file|${r.id}|${f.path}`; f.twin = 1; if (!kept.has(k)) out.push({ k, why: `The same as ${path.basename(seen.get(h).path)}`, name: path.basename(f.path), path: f.path, place: r.title, room: r.id, size: f.size, ts: f.ts }); }
    for (const f of can) { const k = `file|${r.id}|${f.path}`; if (!f.twin && f.size > 25 * MB && now - f.ts > 45 * DAY && KIND.test(f.path) && !kept.has(k)) out.push({ k, why: `Not changed for ${Math.round((now - f.ts) / DAY)} days`, name: path.basename(f.path), path: f.path, place: r.title, room: r.id, size: f.size, ts: f.ts }); }
  }
  for (const x of fs.readdirSync(DATA).filter((x) => x.startsWith('before-restore-'))) { const s = fs.statSync(path.join(DATA, x)); if (now - s.ctimeMs > 7 * DAY && !kept.has('was|' + x)) { let n = 0; walk(path.join(DATA, x), (p, q) => { n += q.size; }); out.push({ k: 'was|' + x, why: 'From before you brought a backup back', name: 'The old copy of everything', place: '', size: n }); } }
  return out.sort((a, b) => b.size - a.size).slice(0, 40);
}
// Notes the team keeps that say the same thing twice. The newer one stays.
const words = (t) => new Set(String(t).toLowerCase().match(/[\p{L}\p{N}]+/gu) || []);
export function twins() {
  const l = all('SELECT id, text, room, ts FROM memories WHERE gone=0 ORDER BY id DESC LIMIT 600').map((m) => ({ ...m, w: words(m.text) })), kept = waved(), used = new Set(), out = [];
  for (let i = 0; i < l.length && out.length < 12; i++) { if (used.has(l[i].id)) continue; for (let j = i + 1; j < l.length; j++) { const a = l[i], b = l[j]; if (a.room !== b.room || used.has(b.id) || a.w.size < 4 || Math.min(a.w.size, b.w.size) / Math.max(a.w.size, b.w.size) < .85) continue; let n = 0; for (const x of a.w) n += b.w.has(x); if (n / (a.w.size + b.w.size - n) < .86) continue; const nums = (m) => [...m.w].filter((x) => /\d/.test(x) || /^(not|no|never|dont|don|without|stop)$/.test(x)).sort().join(); if (nums(a) !== nums(b)) continue; /* a different number, or a "not", is a different fact */ const k = `note|${b.id}`; if (kept.has(k)) continue; used.add(b.id); out.push({ k, old: b.text, stays: a.text }); break; } }
  return out;
}

/* ---------- Recently deleted ---------- */
const keepRow = (kind, room, p, size, data = '') => { const id = uid(9); run('INSERT INTO trash(id,kind,room,path,size,data,ts) VALUES(?,?,?,?,?,?,?)', id, kind, room, p, size, data, io.now()); return id; };
const move = (from, to) => { try { fs.renameSync(from, to); } catch (e) { if (e.code !== 'EXDEV') throw e; fs.cpSync(from, to, { recursive: true, preserveTimestamps: true }); fs.rmSync(from, { recursive: true, force: true }); } };
function binFile(room, rel) {
  if (one("SELECT 1 AS x FROM runs WHERE room=? AND status IN ('queued','running')", room)) throw new Error('Somebody is working in that room. Try again when they are done.'); if (needed(room)(rel)) throw new Error('A post or a flow still needs that file.'); const f = ws.safe(room, rel), s = fs.lstatSync(f, { throwIfNoEntry: false }); if (!s?.isFile()) throw new Error('That file is gone already.');
  fs.mkdirSync(BIN, { recursive: true, mode: 0o700 }); const real = path.relative(fs.realpathSync(dirs.work(room)), f), id = keepRow('file', room, real, s.size); try { move(f, path.join(BIN, id)); } catch (e) { run('DELETE FROM trash WHERE id=?', id); throw e; } return s.size;
}
export function remove(keys) {
  let n = 0, size = 0; const bad = []; for (const k of (Array.isArray(keys) ? keys : [keys]).slice(0, 60)) { const [kind, a, ...b] = String(k).split('|'); try {
    if (kind === 'file') { if (!roomOf(a)) throw new Error('That room is gone.'); size += binFile(a, b.join('|')); n++; }
    else if (kind === 'room') { const r = roomOf(a); if (!r?.archived) throw new Error('That room is in use.'); const must = needed(a); for (const f of ws.list(a, 4000)) if (!must(f.path)) { size += binFile(a, f.path); n++; } }
    else if (kind === 'was') { if (!/^before-restore-[\d-]+$/.test(a) || !fs.existsSync(path.join(DATA, a))) throw new Error('That copy is gone already.'); let q = 0; walk(path.join(DATA, a), (p, s) => { q += s.size; }); fs.mkdirSync(BIN, { recursive: true, mode: 0o700 }); const id = keepRow('was', '', a, q); try { move(path.join(DATA, a), path.join(BIN, id)); } catch (e) { run('DELETE FROM trash WHERE id=?', id); throw e; } size += q; n++; }
    else if (kind === 'note') { const m = one('SELECT * FROM memories WHERE id=?', Number(a)); if (!m) throw new Error('That note is gone already.'); keepRow('note', m.room, m.text.slice(0, 80), 0, JSON.stringify(m)); run('DELETE FROM memories WHERE id=?', m.id); unindex('memory', m.id); emit('refresh', 'memory'); n++; }
    else throw new Error('I do not know that one.');
  } catch (e) { bad.push(e.message); } }
  if (!n && bad.length) throw new Error(bad[0]); if (n) log('you', '', `Moved ${n} ${n === 1 ? 'thing' : 'things'} to Recently deleted`); kv.set('space', kv.get('space', null)); emit('refresh', 'space'); return { n, size, left: bad.length, why: bad[0] || '' };
}
export const keep = (k) => { kv.set('space.keep', [...new Set([...kv.get('space.keep', []), String(k)])].slice(-500)); emit('refresh', 'space'); return {}; };
export const bin = () => all('SELECT id, kind, room, path, size, ts FROM trash ORDER BY ts DESC LIMIT 200').map((t) => ({ ...t, name: t.kind === 'was' ? 'The old copy of everything' : t.kind === 'note' ? t.path : path.basename(t.path), place: t.room ? roomOf(t.room)?.title || 'a room that is gone' : '', days: Math.max(0, Math.ceil(HOLD - (io.now() - t.ts) / DAY)) }));
export function back(id) {
  const t = one('SELECT * FROM trash WHERE id=?', String(id)); if (!t) throw new Error('That one is gone for good.'); const from = path.join(BIN, t.id);
  if (t.kind === 'note') { const m = JSON.parse(t.data); io.remember?.(m); run('DELETE FROM trash WHERE id=?', t.id); emit('refresh', 'memory'); emit('refresh', 'space'); return { path: '' }; }
  if (!fs.existsSync(from)) throw new Error('That file could not be found.'); let to = t.path; if (t.kind === 'file') { if (!roomOf(t.room)) throw new Error('Its room is gone, so it has nowhere to go back to.'); to = ws.take(t.room, ws.unique(t.room, t.path), from); } else { if (fs.existsSync(path.join(DATA, t.path))) throw new Error('It is already back.'); move(from, path.join(DATA, t.path)); }
  run('DELETE FROM trash WHERE id=?', t.id); log('you', t.room, `Put back ${path.basename(to)}`); emit('refresh', 'space'); return { path: to };
}
const gone = (id) => { fs.rmSync(path.join(BIN, id), { recursive: true, force: true }); run('DELETE FROM trash WHERE id=?', id); };
export function empty() { const l = all('SELECT id, size FROM trash'); for (const t of l) gone(t.id); if (l.length) log('you', '', 'Emptied Recently deleted'); emit('refresh', 'space'); return { n: l.length, size: l.reduce((a, t) => a + t.size, 0) }; }

/* ---------- what the Storage page shows ---------- */
export async function view({ fresh = false } = {}) { let s = kv.get('space', null); if (fresh || !s || io.now() - s.at > 10 * 6e4) s = await measure(); const l = ideas(); return { ...s, ...io.space(), lasts: lasts(), ideas: l, could: l.reduce((a, x) => a + x.size, 0), notes: twins(), bin: bin(), tidied: kv.get('tidied', null), busy: busy() || backup.running(), messages: one('SELECT count(*) AS n FROM messages').n, rooms: one('SELECT count(*) AS n FROM rooms WHERE archived=0 AND shop=0').n }; }
export const brief = () => { const s = kv.get('space', null); try { const q = io.space(); return { at: s?.at || 0, free: q.free, total: q.total }; } catch { return { at: 0, free: 0, total: 0 }; } };
export const say = (n) => n > 1e9 ? `${(n / 1e9).toFixed(1)} GB` : `${Math.round(n / 1e6)} MB`; void NAMES;
