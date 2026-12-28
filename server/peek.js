// Looking inside a file without leaving the app: its text, a first glimpse for the card, and real page pictures of documents.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import { DATA, UIDS, ROOM_GID, IS_ROOT } from './config.js';
import * as ws from './workspace.js';

const DIR = path.join(DATA, 'peek'), DOC = /\.(pdf|docx?|odt|rtf|xlsx?|ods|pptx?|odp)$/i, TEXT_MAX = 600e3, PAGES = 24;
const bad = (t) => new Error(t);
// Anything that reads like words counts as text, whatever it is called.
const wordy = (b) => { const h = b.subarray(0, 8192); if (h.includes(0)) return false; const s = h.toString('utf8'); let odd = 0; for (const c of s) if (c === '\uFFFD' || (c < ' ' && !'\n\r\t\f'.includes(c))) odd++; return odd <= 1 + s.length * .01; };
async function grab(room, rel, at) {
  if (at) { if (!/^[0-9a-f]{40}$/.test(at)) throw bad('That version is not on file.'); const r = path.relative(fs.realpathSync(ws.ensure(room)), ws.safe(room, rel)), b = await ws.was(room, at, r); if (!b) throw bad('That version is not on file.'); return { size: b.length, ts: 0, read: () => b, name: path.basename(r), tag: at + r }; }
  let f, s; try { f = ws.safe(room, rel); s = fs.statSync(f); if (!s.isFile()) throw 0; } catch { throw bad('That file is not here any more.'); }
  return { size: s.size, ts: Math.round(s.mtimeMs), name: path.basename(f), tag: `${f}|${s.size}|${s.mtimeMs}`, read: (n) => { if (!n || s.size <= n) return fs.readFileSync(f); const b = Buffer.alloc(n), d = fs.openSync(f, 'r'); try { return b.subarray(0, fs.readSync(d, b, 0, n, 0)); } finally { fs.closeSync(d); } } };
}
export async function open(room, rel, at = '') {
  const g = await grab(room, String(rel || ''), at), b = g.read(TEXT_MAX + 4), doc = DOC.test(g.name), text = !doc && wordy(b); return { path: rel, at, size: g.size, ts: g.ts, doc, text: text ? b.subarray(0, TEXT_MAX).toString('utf8').replace(/\uFFFD$/, '') : null, more: text && g.size > TEXT_MAX };
}
export async function glimpse(room, paths) {
  const out = {}; for (const p of (Array.isArray(paths) ? paths : []).slice(0, 60)) { try { const g = await grab(room, String(p), ''), b = g.read(2800); out[p] = { size: g.size, ts: g.ts, text: !DOC.test(g.name) && g.size && wordy(b) ? b.toString('utf8').replace(/\uFFFD+$/, '').slice(0, 1800) : '' }; } catch { out[p] = { gone: true }; } } return out;
}
export const io = { run: (cmd, args, { cwd, uid, ms }) => new Promise((ok) => { const c = execFile(cmd, args, { cwd, timeout: ms, killSignal: 'SIGKILL', maxBuffer: 8e6, ...(uid ? { uid, gid: ROOM_GID } : {}), env: { PATH: process.env.PATH, HOME: cwd, LANG: 'C.UTF-8' } }, (e, o) => ok(e ? null : String(o))); c.on('error', () => ok(null)); }) };
let line = Promise.resolve(); const busy = new Map();
// Pages are drawn once and kept until the file changes. The work happens in a throwaway folder, as an account that owns nothing.
export function pages(room, rel, at = '') {
  return grab(room, String(rel || ''), at).then((g) => {
    if (!DOC.test(g.name)) throw bad('That kind of file has no pages.'); if (g.size > 40e6) throw bad('That one is too big to preview. Save it to open it.'); const id = crypto.createHash('sha256').update(room + '|' + g.tag).digest('hex').slice(0, 32), d = path.join(DIR, id), done = path.join(d, 'done.json');
    try { const r = JSON.parse(fs.readFileSync(done, 'utf8')); fs.utimesSync(d, new Date(), new Date()); return { id, ...r }; } catch { /* not drawn yet */ }
    if (busy.has(id)) return busy.get(id); const job = line.then(() => draw(g, d, done)).then((r) => ({ id, ...r })); busy.set(id, job); line = job.catch(() => {}); job.catch(() => {}).then(() => busy.delete(id)); return job;
  });
}
async function draw(g, d, done) {
  const t = fs.mkdtempSync(path.join(os.tmpdir(), 'peek-')), uid = IS_ROOT ? UIDS.claude : 0, own = (f) => { if (uid) fs.chownSync(f, uid, ROOM_GID); };
  try {
    own(t); const ext = path.extname(g.name).toLowerCase(), src = path.join(t, 'in' + ext); fs.writeFileSync(src, g.read(), { mode: 0o600 }); own(src); let pdf = src;
    if (ext !== '.pdf') { await io.run('soffice', [`-env:UserInstallation=file://${t}/profile`, '--headless', '--norestore', '--convert-to', 'pdf', '--outdir', t, src], { cwd: t, uid, ms: 90e3 }); pdf = path.join(t, 'in.pdf'); if (!fs.existsSync(pdf)) throw bad('This one would not open for a preview. Save it to open it.'); }
    await io.run('pdftoppm', ['-r', '110', '-l', String(PAGES), '-scale-to-x', '1100', '-scale-to-y', '-1', '-jpeg', '-jpegopt', 'quality=84', pdf, path.join(t, 'p')], { cwd: t, uid, ms: 60e3 });
    const l = fs.readdirSync(t).filter((f) => /^p-\d+\.jpg$/.test(f) && fs.lstatSync(path.join(t, f)).isFile()).sort((a, b) => parseInt(a.slice(2)) - parseInt(b.slice(2))); if (!l.length) throw bad('This one would not open for a preview. Save it to open it.');
    const words = (await io.run('pdftotext', ['-layout', '-l', '200', pdf, '-'], { cwd: t, uid, ms: 30e3 })) || '', info = (await io.run('pdfinfo', [pdf], { cwd: t, uid, ms: 15e3 })) || '', total = +(/^Pages:\s+(\d+)/m.exec(info)?.[1] || l.length);
    fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(d, { recursive: true }); l.forEach((f, i) => fs.copyFileSync(path.join(t, f), path.join(d, `${i + 1}.jpg`))); const r = { n: l.length, total, text: words.slice(0, TEXT_MAX).replace(/[\uf0b7\uf0a7]/g, '•').replace(/\f/g, '\n\n').replace(/\n{4,}/g, '\n\n\n').trim() }; fs.writeFileSync(done, JSON.stringify(r));
    const old = fs.readdirSync(DIR).map((x) => [x, fs.statSync(path.join(DIR, x)).mtimeMs]).sort((a, b) => b[1] - a[1]); for (const [x] of old.slice(60)) fs.rmSync(path.join(DIR, x), { recursive: true, force: true }); return r;
  } finally { fs.rmSync(t, { recursive: true, force: true }); }
}
export const pageFile = (id, n) => /^[0-9a-f]{32}$/.test(id) && /^\d{1,2}$/.test(n) ? path.join(DIR, id, n + '.jpg') : '';
