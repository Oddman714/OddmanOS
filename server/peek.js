// Looking inside a file without leaving the app: its text, a first glimpse for the card, and real page pictures of documents.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import { DATA, IS_ROOT } from './config.js';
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
// How wide and tall a picture is, straight from its first bytes, so the chat can hold its place before it arrives.
const PIC = /\.(png|jpe?g|webp|gif)$/i, VID = /\.(mp4|mov|webm|m4v)$/i;
export function shape(b) {
  try {
    if (b.readUInt32BE(0) === 0x89504e47) return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
    if (b.toString('latin1', 0, 3) === 'GIF') return { w: b.readUInt16LE(6), h: b.readUInt16LE(8) };
    if (b.toString('latin1', 8, 12) === 'WEBP') { const k = b.toString('latin1', 12, 16); return k === 'VP8X' ? { w: 1 + b.readUIntLE(24, 3), h: 1 + b.readUIntLE(27, 3) } : k === 'VP8L' ? { w: 1 + (b.readUInt32LE(21) & 0x3fff), h: 1 + ((b.readUInt32LE(21) >>> 14) & 0x3fff) } : { w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff }; }
    if (b.readUInt16BE(0) === 0xffd8) { let i = 2, turn = 1; while (i < b.length - 9) { if (b[i] !== 0xff) { i++; continue; } const m = b[i + 1], n = b.readUInt16BE(i + 2); if (m === 0xe1 && b.toString('latin1', i + 4, i + 8) === 'Exif') { const t = i + 10, le = b.toString('latin1', t, t + 2) === 'II', u16 = (o) => le ? b.readUInt16LE(o) : b.readUInt16BE(o), d = t + (le ? b.readUInt32LE(t + 4) : b.readUInt32BE(t + 4)); for (let k = 0, c = u16(d); k < c && k < 60; k++) if (u16(d + 2 + k * 12) === 0x112) turn = u16(d + 10 + k * 12); } if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) { const h = b.readUInt16BE(i + 5), w = b.readUInt16BE(i + 7); return turn > 4 ? { w: h, h: w } : { w, h }; } i += 2 + n; } }
  } catch { /* not a whole picture yet */ } return {};
}
// The same, for every picture a message carries: [width, height] by path. Read once, then from memory until the file changes.
const seenS = new Map(); export function shapes(m) {
  const l = (m.meta?.files || (m.kind === 'file' && m.meta?.path ? [m.meta.path] : [])).filter((p) => PIC.test(p)).slice(0, 12); if (!l.length) return m; const o = {};
  for (const p of l) try { const f = ws.safe(m.room, p), s = fs.statSync(f), k = `${f}|${s.size}|${s.mtimeMs}`; let r = seenS.get(k); if (!r) { const d = fs.openSync(f, 'r'), b = Buffer.alloc(Math.min(s.size, 400e3)); try { fs.readSync(d, b, 0, b.length, 0); } finally { fs.closeSync(d); } r = shape(b); if (seenS.size > 2000) seenS.clear(); seenS.set(k, r); } if (r.w && r.h) o[p] = [r.w, r.h]; } catch { /* gone, the card says so */ }
  return Object.keys(o).length ? { ...m, dim: o } : m;
}
const clips = new Map(); async function clip(f, g) { if (clips.has(g.tag)) return clips.get(g.tag); const o = await io.run('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height:stream_side_data=rotation', '-of', 'json', f], { cwd: os.tmpdir(), ms: 8000 }); let r = {}; try { const s = JSON.parse(o).streams[0], q = Math.abs(s.side_data_list?.find((x) => x.rotation != null)?.rotation || 0) % 180; r = q ? { w: s.height, h: s.width } : { w: s.width, h: s.height }; } catch { /* unknown */ } if (clips.size > 400) clips.clear(); clips.set(g.tag, r); return r; }
// A light copy of a picture, or the first frame of a video. Made once, kept until the file changes, two at a time.
const THUMB = path.join(DATA, 'thumbs'), making = new Map(); let slots = 2; const queue = [];
const turnFor = () => slots > 0 ? (slots--, Promise.resolve()) : new Promise((ok) => queue.push(ok)), free = () => { const n = queue.shift(); if (n) n(); else slots++; };
export async function small(f, w) {
  const v = VID.test(f), W = w <= 240 ? 240 : 900; if (!v && !/\.(png|jpe?g|webp)$/i.test(f)) return ''; let s; try { s = fs.statSync(f); } catch { return ''; } if (!v && s.size < (W === 240 ? 24e3 : 160e3)) return ''; if (s.size > (v ? 600e6 : 60e6)) return '';
  let kind = ''; if (!v) { const b = Buffer.alloc(16), d = fs.openSync(f, 'r'); fs.readSync(d, b, 0, 16, 0); fs.closeSync(d); kind = b.readUInt32BE(0) === 0x89504e47 ? 'png' : b.readUInt16BE(0) === 0xffd8 ? 'jpeg' : b.toString('latin1', 8, 12) === 'WEBP' ? 'webp' : ''; if (!kind) return ''; }
  const id = crypto.createHash('sha256').update(`${f}|${s.size}|${s.mtimeMs}|${W}`).digest('hex').slice(0, 32), out = path.join(THUMB, id + (v ? '.jpg' : '.webp')); if (fs.existsSync(out)) return out; if (making.has(id)) return making.get(id);
  const job = (async () => { await turnFor(); const t = fs.mkdtempSync(path.join(os.tmpdir(), 'os-t-')), raw = path.join(t, v ? 'o.jpg' : 'o.webp'); try {
    fs.mkdirSync(THUMB, { recursive: true }); if (v) await io.run('ffmpeg', ['-v', 'error', '-ss', '0.3', '-i', f, '-frames:v', '1', '-vf', `scale='min(${W},iw)':-2`, '-q:v', '4', raw], { cwd: t, ms: 20000 }); else await io.run('convert', ['-limit', 'memory', '512MiB', '-limit', 'time', '20', `${kind}:${f}[0]`, '-auto-orient', '-strip', '-resize', `${W}x1600>`, '-quality', '82', raw], { cwd: t, ms: 25000 });
    if (!fs.existsSync(raw) || !fs.statSync(raw).size || (!v && fs.statSync(raw).size > s.size)) return ''; fs.copyFileSync(raw, out + '.part'); fs.renameSync(out + '.part', out); tidyT(); return out; } catch { return ''; } finally { fs.rmSync(t, { recursive: true, force: true }); free(); } })();
  making.set(id, job); try { return await job; } finally { making.delete(id); }
}
let tidied = 0; function tidyT() { if (++tidied % 40) return; try { const l = fs.readdirSync(THUMB).map((n) => { const s = fs.statSync(path.join(THUMB, n)); return [n, s.mtimeMs, s.size]; }).sort((a, b) => b[1] - a[1]); let n = 0; for (const [k, , z] of l) if ((n += z) > 400e6) fs.rmSync(path.join(THUMB, k), { force: true }); } catch { /* next time */ } }
export async function glimpse(room, paths) {
  const out = {}; for (const p of (Array.isArray(paths) ? paths : []).slice(0, 60)) { try { const g = await grab(room, String(p), ''), b = g.read(2800); out[p] = { size: g.size, ts: g.ts, ...(PIC.test(g.name) ? shape(g.read(400e3)) : VID.test(g.name) ? await clip(ws.safe(room, String(p)), g) : {}), text: !DOC.test(g.name) && g.size && wordy(b) ? b.toString('utf8').replace(/\uFFFD+$/, '').slice(0, 1800) : '' }; } catch { out[p] = { gone: true }; } } return out;
}
export const io = { run: (cmd, args, { cwd, uid, ms }) => new Promise((ok) => { const c = execFile(cmd, args, { cwd, timeout: ms, killSignal: 'SIGKILL', maxBuffer: 8e6, ...(uid ? { uid, gid: uid } : {}), env: { PATH: process.env.PATH, HOME: cwd, LANG: 'C.UTF-8' } }, (e, o) => ok(e ? null : String(o))); c.on('error', () => ok(null)); }) };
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
  const t = fs.mkdtempSync(path.join(os.tmpdir(), 'peek-')), uid = IS_ROOT ? 65534 : 0, own = (f) => { if (uid) fs.chownSync(f, uid, uid); };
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
