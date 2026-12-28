// Eyes and ears for the team. Any picture, video, sound or document becomes something every bot can look at:
// plain pictures it can open, the words in it, and what is said in it. Worked out once per file and kept.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { DATA, IS_ROOT } from './config.js';
import * as ws from './workspace.js';
import * as peek from './peek.js';
import * as voice from './voice.js';

const PIC = /\.(png|jpe?g|webp|gif|heic|heif|avif|bmp|tiff?)$/i, VID = /\.(mp4|mov|webm|m4v|mkv)$/i, SND = /\.(mp3|wav|m4a|aac|ogg|oga|flac)$/i, DOC = /\.(pdf|docx?|odt|rtf|xlsx?|ods|pptx?|odp)$/i, KEEP = path.join(DATA, 'eyes');
export const can = (p) => PIC.test(p) || VID.test(p) || SND.test(p) || DOC.test(p);
export const io = { run: (...a) => peek.io.run(...a), hear: (b) => voice.ready() ? voice.hear(b).then((x) => x.text) : Promise.resolve('') };
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`, nobody = IS_ROOT ? 65534 : 0;
let line = Promise.resolve(); const busy = new Map();
const tagOf = (room, rel) => { let f, s; try { f = ws.safe(room, rel); s = fs.statSync(f); if (!s.isFile()) throw 0; } catch { throw new Error('That file is not here any more.'); } return { f, s, id: crypto.createHash('sha256').update(`${room}|${f}|${s.size}|${s.mtimeMs}`).digest('hex').slice(0, 24) }; };
const back = (room, id) => { try { const r = JSON.parse(fs.readFileSync(path.join(KEEP, id + '.json'), 'utf8')); return r.pics.every((p) => fs.existsSync(ws.safe(room, p))) ? r : null; } catch { return null; } };
export const known = (room, rel) => { try { return back(room, tagOf(room, rel).id); } catch { return null; } };
export async function see(room, rel) {
  rel = String(rel || ''); const { f, s, id } = tagOf(room, rel), old = back(room, id); if (old) return old; if (!can(rel)) throw new Error('There is nothing to look at in that kind of file. Read it as text.'); if (s.size > 320e6) throw new Error('That file is too big to look at.');
  if (busy.has(id)) return busy.get(id); const job = line.then(() => work(room, rel, f, id)); busy.set(id, job); line = job.catch(() => {}); job.catch(() => {}).then(() => busy.delete(id)); return job;
}
async function work(room, rel, f, id) {
  const t = fs.mkdtempSync(path.join(os.tmpdir(), 'eyes-')), own = (x) => { if (nobody) fs.chownSync(x, nobody, nobody); }, run = (c, a, ms = 60e3) => io.run(c, a, { cwd: t, uid: nobody, ms });
  try {
    own(t); const out = { path: rel, kind: '', about: '', text: '', heard: '', times: [], pics: [] }, made = [];
    if (DOC.test(rel)) { const p = await peek.pages(room, rel); Object.assign(out, { kind: 'document', about: `Document, ${p.total} ${p.total === 1 ? 'page' : 'pages'}`, text: p.text.slice(0, 20000) }); for (let i = 1; i <= Math.min(6, p.n); i++) made.push(peek.pageFile(p.id, String(i))); }
    else {
      const src = path.join(t, 'in' + path.extname(rel).toLowerCase()); fs.copyFileSync(f, src); fs.chmodSync(src, 0o600); own(src);
      if (PIC.test(rel)) { const o = path.join(t, 'p.jpg'), dim = await run('identify', ['-ping', '-format', '%w %h\n', src + '[0]'], 20e3); await run('convert', [src + '[0]', '-auto-orient', '-background', 'white', '-flatten', '-resize', '1400x1400>', '-quality', '86', o]); if (!fs.existsSync(o)) throw new Error('That picture would not open.'); const [w, h] = String(dim || '').trim().split(/\s+/); Object.assign(out, { kind: 'picture', about: `Picture${w && h ? `, ${w} by ${h}` : ''}` }); made.push(o); }
      else {
        let j = {}; try { j = JSON.parse(await run('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', src], 20e3) || '{}'); } catch { /* unreadable */ } const v = j.streams?.find((x) => x.codec_type === 'video' && !x.disposition?.attached_pic), a = j.streams?.some((x) => x.codec_type === 'audio'), dur = Number(j.format?.duration) || Number(v?.duration) || 0; if (!v && !a) throw new Error('That one would not open.');
        if (v) {
          const turned = Math.abs(Number(v.side_data_list?.find((x) => x.rotation !== undefined)?.rotation) || 0) % 180 === 90, w = turned ? v.height : v.width, h = turned ? v.width : v.height, tall = h > w, n = dur < 1 ? 1 : dur > 24 ? 24 : 12, at = Array.from({ length: n }, (_, i) => dur * (i + .5) / n), got = [];
          for (let i = 0; i < n; i += 3) await Promise.all(at.slice(i, i + 3).map((s_, k) => run('ffmpeg', ['-v', 'error', '-ss', s_.toFixed(2), '-i', src, '-frames:v', '1', '-vf', `scale=${tall ? 340 : 460}:-2`, '-q:v', '4', path.join(t, `f${i + k}.jpg`)], 30e3))); for (let i = 0; i < n; i++) if (fs.existsSync(path.join(t, `f${i}.jpg`))) got.push([path.join(t, `f${i}.jpg`), at[i]]); if (!got.length) throw new Error('That video would not open.');
          for (let i = 0; i < got.length; i += 12) { const o = path.join(t, `s${i}.jpg`), part = got.slice(i, i + 12); await run('montage', [...part.map((x) => x[0]), '-tile', tall ? '4x' : '3x', '-geometry', '+4+4', '-background', '#111', '-quality', '84', o]); if (fs.existsSync(o)) { made.push(o); out.times.push(part.map((x) => dur < 24 ? `${clock(x[1])}.${Math.floor(x[1] * 10 % 10)}` : clock(x[1]))); } }
          const fps = String(v.avg_frame_rate || '').split('/').map(Number), rate = fps[1] ? Math.round(fps[0] / fps[1]) : 0; Object.assign(out, { kind: 'video', about: `Video, ${clock(dur)} long, ${w} by ${h}${tall ? ' (upright)' : ''}${rate ? `, ${rate} frames a second` : ''}, ${a ? 'with sound' : 'no sound'}` });
        } else Object.assign(out, { kind: 'sound', about: `Sound, ${clock(dur)} long` });
        if (a) { const pcm = path.join(t, 'a.raw'); await run('ffmpeg', ['-v', 'error', '-i', src, '-t', '300', '-vn', '-ac', '1', '-ar', '16000', '-f', 's16le', pcm], 90e3); if (fs.existsSync(pcm)) { const b = fs.readFileSync(pcm), N = 32000 * 25, bits = []; for (let i = 0; i < b.length; i += N) { try { const s_ = await io.hear(Buffer.from(b.subarray(i, i + N))); if (s_) bits.push(`[${clock(i / 32000)}] ${s_}`); } catch { break; } } out.heard = bits.join('\n').slice(0, 12000); if (dur > 300 && out.heard) out.heard += '\n(only the first five minutes)'; } }
      }
    }
    // Kept inside the room's hidden cache, where every bot can open them and nothing shows up as his file.
    made.forEach((x, i) => { out.pics.push(ws.put(room, `.cache/eyes/${id}-${i + 1}.jpg`, fs.readFileSync(x))); }); fs.mkdirSync(KEEP, { recursive: true }); fs.writeFileSync(path.join(KEEP, id + '.json'), JSON.stringify(out));
    const l = fs.readdirSync(KEEP); if (l.length > 900) for (const [x] of l.map((x) => [x, fs.statSync(path.join(KEEP, x)).mtimeMs]).sort((a, b) => a[1] - b[1]).slice(0, 200)) fs.rmSync(path.join(KEEP, x), { force: true }); return out;
  } finally { fs.rmSync(t, { recursive: true, force: true }); }
}
// The same thing in words, for a bot's instructions.
export const tell = (r, { pics = true, words = 1500 } = {}) => [`${r.path}: ${r.about}.`, pics && r.pics.length && (r.kind === 'video' ? r.pics.map((p, i) => `Moments from it, left to right, top to bottom, at ${r.times[i]?.join(', ')}: ${p}`).join('\n') : `${r.kind === 'document' ? 'Its pages' : 'To look at it, open'}: ${r.pics.join(', ')}`), r.text && `Its words${r.text.length > words ? ' (the start)' : ''}: "${r.text.slice(0, words)}"`, r.heard && `What is said in it, as a small speech reader heard it, so names may be off: "${r.heard.slice(0, words)}"`].filter(Boolean).join('\n');
// Everything worth looking at for one turn. It never holds a turn up for long.
export async function brief(room, files, { ms = 25e3, max = 4 } = {}) {
  const l = [...new Set(files)].filter(can).slice(0, max); if (!l.length) return { text: '', pics: [] }; let slow; const cap = new Promise((ok) => { slow = setTimeout(() => ok(null), ms); }), got = await Promise.all(l.map((p) => Promise.race([see(room, p).catch((e) => ({ path: p, bad: e.message })), cap]))); clearTimeout(slow);
  return { text: got.map((r, i) => !r ? `${l[i]}: still being opened. Use see_file on it if you need it.` : r.bad ? `${r.path}: ${r.bad}` : tell(r)).join('\n\n'), pics: got.flatMap((r) => r?.pics || []).slice(0, 6) };
}
export const ahead = (room, rel) => { if (can(rel)) see(room, rel).catch(() => {}); };
