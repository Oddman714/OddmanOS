// The work behind an answer: every step with what the bot said along the way, the files it touched, how they looked before, and a picture of the result.
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { db, all, one, run } from './db.js';
import { DATA, IS_ROOT, UIDS, ROOM_GID, dirs } from './config.js';
import * as ws from './workspace.js';
import * as brain from './brain.js';

db.exec("CREATE TABLE IF NOT EXISTS work(run TEXT PRIMARY KEY, room TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE, who TEXT NOT NULL, name TEXT NOT NULL, title TEXT DEFAULT '', data TEXT NOT NULL, ts INTEGER NOT NULL, ended INTEGER NOT NULL); CREATE INDEX IF NOT EXISTS work_room ON work(room, ended)");
const SHOTS = path.join(DATA, 'shots'), SEEN = /\.(png|jpe?g|webp|gif|svg|html?)$/i, PAGE = /\.html?$/i, PART = /\.(css|m?js|json|png|jpe?g|webp|svg)$/i, hash = /^[0-9a-f]{40}$/;
export const seen = (p) => SEEN.test(p);
const face = (r) => ({ who: r.crew || (r.engine === 'grok' && brain.moonRun(r) ? 'moon' : r.engine), name: brain.called(r) });
const steps = (l, t0, end) => l.map((s, i) => ({ t: s[0], at: Math.max(0, Math.round((s[1] - t0) / 1000)), secs: Math.max(0, Math.round(((l[i + 1]?.[1] || end) - s[1]) / 1000)), n: s[2] || 1, note: s[3] || '' }));
// The page or picture worth looking at first. When only a stylesheet or script changed, that is the page they belong to.
export function star(files, room) {
  const live = files.filter((f) => f.how !== 'D'), page = live.find((f) => /(^|\/)index\.html?$/i.test(f.path)) || live.find((f) => PAGE.test(f.path)); if (page) return page.path;
  const part = live.find((f) => /\.(css|m?js)$/i.test(f.path)); if (part) { const near = ws.list(room, 600).filter((f) => PAGE.test(f.path)), d = path.dirname(part.path); const p = near.find((f) => path.dirname(f.path) === d && /index\.html?$/i.test(f.path)) || near.find((f) => /^index\.html?$/i.test(f.path)); if (p) return p.path; }
  return live.find((f) => SEEN.test(f.path))?.path || '';
}
export function keep(r, trail, { before, after, diff, t0, end }) {
  const f = diff.slice(0, 200).map((d) => ({ path: d.path, how: d.how })), w = face(r); run('INSERT OR REPLACE INTO work(run,room,who,name,title,data,ts,ended) VALUES(?,?,?,?,?,?,?,?)', r.id, r.room, w.who, w.name, r.title, JSON.stringify({ steps: steps(trail.slice(-160), t0, end), files: f, before, after, star: star(f, r.room) }), t0, end);
  run("DELETE FROM work WHERE run IN (SELECT run FROM work WHERE room=? ORDER BY ended DESC LIMIT -1 OFFSET 400)", r.room); return star(f, r.room);
}
export const count = (room, p, before = Date.now()) => one("SELECT count(*) AS n FROM work w, json_each(w.data,'$.files') f WHERE w.room=? AND w.ended<=? AND json_extract(f.value,'$.path')=? AND json_extract(f.value,'$.how')<>'D'", room, before, p).n;
export function open(id) {
  const r = one('SELECT u.*, m.title AS place, m.preview FROM runs u JOIN rooms m ON m.id=u.room WHERE u.id=?', String(id || '')), L = brain.watching(r?.id); if (!r) throw new Error('That work is no longer on file.');
  if (r.status === 'running' && L) { const t0 = r.started || r.created, files = L.aside ? [] : ws.list(r.room, 3000).filter((f) => f.ts >= t0 - 500 && !f.path.startsWith('uploads/')).slice(0, 60).map((f) => ({ path: f.path, how: 'live', ts: f.ts })); return { id: r.id, room: r.room, place: r.place, preview: r.preview, ...face(r), title: r.title, on: true, t0, steps: steps(L.steps, t0, Date.now()), tool: L.tool, text: L.text.slice(-6000), files, before: r.snap, after: '', star: star(files, r.room) }; }
  const w = one('SELECT * FROM work WHERE run=?', r.id), shot = fs.existsSync(path.join(SHOTS, r.id + '.png')); if (!w) return { id: r.id, room: r.room, place: r.place, preview: r.preview, ...face(r), title: r.title, on: false, wait: r.status === 'queued' || r.status === 'running', steps: [], files: [], star: '', shot };
  const said = all("SELECT text, meta FROM messages WHERE room=? AND kind='chat' AND ts>=? ORDER BY id LIMIT 12", r.room, w.ended - 2000).find((m) => JSON.parse(m.meta).run === r.id)?.text || ''; return { id: r.id, room: r.room, place: r.place, preview: r.preview, who: w.who, name: w.name, title: w.title, on: false, t0: w.ts, secs: Math.round((w.ended - w.ts) / 1000), text: said, ...JSON.parse(w.data), shot };
}
// What changed in one file, line by line.
export async function diff(id, p) { const w = open(id), f = w.files.find((x) => x.path === p); if (!f) throw new Error('That file was not part of this work.'); return { path: p, ...await ws.diff(w.room, w.before, w.after, p) }; }
// Every version of one file that someone made here, newest first. Pinned to its place in the room's private history, so an old one always opens as it was.
export function versions(room, p) {
  const l = all("SELECT w.run, w.who, w.name, w.ended AS ts, json_extract(w.data,'$.before') AS b, json_extract(w.data,'$.after') AS a, json_extract(f.value,'$.how') AS how FROM work w, json_each(w.data,'$.files') f WHERE w.room=? AND json_extract(f.value,'$.path')=? ORDER BY w.ended DESC LIMIT 24", room, String(p)), out = l.filter((v) => v.how !== 'D').map((v) => ({ run: v.run, who: v.who, name: v.name, ts: v.ts, at: v.a, shot: PAGE.test(p) && fs.existsSync(path.join(SHOTS, v.run + '.png')) })), old = l.at(-1); if (old && old.how === 'M') out.push({ run: '', who: '', name: 'Before', ts: 0, at: old.b, shot: false }); return { path: p, items: out.filter((v) => hash.test(v.at || '')) };
}
// Everything they made that is still here, newest first and each file once. Files that came together as one pack count one by one.
export function made(max = 90) {
  const out = [], seen = new Set(); for (const m of all("SELECT m.room, m.who, m.meta, m.ts, r.title AS place, r.preview FROM messages m JOIN rooms r ON r.id=m.room WHERE m.kind='file' AND r.archived=0 ORDER BY m.id DESC LIMIT 600")) {
    const x = JSON.parse(m.meta); for (const f of [x.path, ...(x.files || [])]) { const k = m.room + '|' + f; if (!f || seen.has(k)) continue; seen.add(k); try { if (!fs.statSync(ws.safe(m.room, f)).isFile()) continue; } catch { continue; } out.push({ path: f, who: m.who, room: m.room, place: m.place, preview: m.preview, ts: m.ts }); if (out.length >= max) return out; }
  } return out;
}
export const shotFile = (id) => /^[\w-]{6,24}$/.test(id) ? path.join(SHOTS, id + '.png') : '';
// A real picture of the finished page, taken the way his phone would show it. Quiet if this server has no browser.
export const io = { look: (file, out, uid) => new Promise((ok) => { const c = execFile('look', [file, out, '--wait', '2'], { timeout: 45000, ...(uid ? { uid, gid: ROOM_GID } : {}), env: { PATH: process.env.PATH, HOME: path.dirname(out), NODE_PATH: process.env.NODE_PATH || '', CHROME: process.env.CHROME || '' } }, (e) => ok(!e)); c.on('error', () => ok(false)); }) };
let line = Promise.resolve();
export const shoot = (r, page) => line = line.then(async () => {
  if (!PAGE.test(page)) return false; let d; try { const f = ws.safe(r.room, page); if (!fs.statSync(f).isFile()) return false; d = fs.mkdtempSync(path.join((await import('node:os')).tmpdir(), 'shot-')); const u = IS_ROOT ? UIDS[r.engine] : 0; if (u) { fs.chownSync(d, u, ROOM_GID); } const o = path.join(d, 'shot.png'); if (!await io.look(f, o, u) || !fs.lstatSync(o).isFile() || fs.statSync(o).size > 12e6) return false; fs.mkdirSync(SHOTS, { recursive: true }); fs.copyFileSync(o, path.join(SHOTS, r.id + '.png'));
    const l = fs.readdirSync(SHOTS).map((n) => [n, fs.statSync(path.join(SHOTS, n)).mtimeMs]).sort((a, b) => b[1] - a[1]); for (const [n] of l.slice(300)) fs.rmSync(path.join(SHOTS, n), { force: true }); return true; } catch { return false; } finally { if (d) fs.rmSync(d, { recursive: true, force: true }); }
}).catch(() => false);
