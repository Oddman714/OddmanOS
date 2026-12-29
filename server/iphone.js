// His iPhone, without an app of our own. One private link lets widgets, Siri, the Action button, the share sheet and the Calendar app talk to this OS.
// The link can look, ask and send. It cannot open rooms, read files, change settings or see anything from a private room.
import crypto from 'node:crypto';
import { all, one, kv, log } from './db.js';
import { ENGINES, NAMES, OWNER } from './config.js';
import * as brain from './brain.js';
import * as crew from './crew.js';
import * as eng from './engines.js';
import * as grokbot from './grokbot.js';
import * as posts from './posts.js';
import * as flows from './flows.js';
import * as ws from './workspace.js';
import { emit } from './bus.js';

export const key = () => { let k = kv.get('iphone.key', ''); if (!k) kv.set('iphone.key', k = crypto.randomBytes(24).toString('hex')); return k; };
export const reset = () => { kv.set('iphone.key', crypto.randomBytes(24).toString('hex')); kv.set('iphone.seen', {}); emit('refresh', 'iphone'); return {}; };
const conf = () => ({ yes: true, ...kv.get('iphone', {}) }); export const set = (b) => { const c = conf(); if (b.yes !== undefined) c.yes = !!b.yes; kv.set('iphone', c); emit('refresh', 'iphone'); return {}; };
const seen = (k) => { const s = kv.get('iphone.seen', {}); if (Date.now() - (s[k] || 0) < 60e3) return; s[k] = Date.now(); kv.set('iphone.seen', s); emit('refresh', 'iphone'); };
export const view = () => ({ ...conf(), seen: kv.get('iphone.seen', {}) });
const cut = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s; }, shut = () => new Set(all('SELECT id FROM rooms WHERE private=1 OR shop=1').map((r) => r.id));
// How many things are waiting for his yes. The number on the icon.
export const waiting = () => one("SELECT count(*) AS n FROM decisions WHERE status='open'").n + one("SELECT count(*) AS n FROM posts p JOIN rooms r ON r.id=p.room WHERE r.archived=0 AND p.state='waiting'").n;
// Everything a widget shows, in one small answer.
export function now() {
  const hide = shut(), R = brain.running().filter((r) => r.status === 'running'), at = (id) => R.find((r) => r.crew ? r.crew === id : id === 'moon' ? r.moon : id === 'grok' ? r.engine === 'grok' && !r.moon : r.engine === id && !r.crew), sun = grokbot.on();
  const bot = (id, name, on, rest) => { const r = on && at(id); return { id, name: cut(name, 14), mood: r ? 'work' : !on || rest ? 'sleep' : 'idle', line: r ? hide.has(r.room) ? 'Working in private' : cut(r.title || 'Working', 46) : rest ? `Back ${brain.when(rest)}` : on ? 'Ready' : 'Signed out', since: r ? r.started : 0 }; };
  const list = [bot('claude', NAMES.claude, eng.status.claude.on, eng.resting('claude')), bot('chatgpt', NAMES.chatgpt, eng.status.chatgpt.on, eng.resting('chatgpt')), ...(sun ? [bot('grok', grokbot.name() || 'Grok Bot', true, 0)] : []), bot('moon', 'Grok', eng.status.grok.on && eng.status.grok.direct !== false, eng.resting('grok', 'moon')), ...crew.list().filter((c) => c.on === 'bot').map((c) => bot(c.id, c.name, true, 0))];
  const P = posts.list().filter((p) => !hide.has(p.room)), next = P.filter((p) => ['waiting', 'approved', 'booked'].includes(p.state)).map((p) => ({ id: p.id, title: cut(p.title, 48), place: cut(p.place, 34), at: p.at, state: p.state, ...(p.state === 'waiting' && conf().yes ? { ask: print(p) } : {}) }));
  const D = brain.openDecisions(), first = D.find((d) => !hide.has(d.room));
  return { v: 1, at: Date.now(), owner: OWNER || NAMES.you, bots: list, plans: ENGINES.map((id) => ({ id: id === 'grok' ? 'moon' : id, name: id === 'grok' ? 'Grok' : NAMES[id], left: eng.status[id].limit?.used == null ? null : Math.max(0, Math.round(100 - eng.status[id].limit.used)), fresh: eng.status[id].limit?.resets ? brain.when(eng.status[id].limit.resets) : '' })), posts: next.slice(0, 8), week: [...Array(7)].map((_, i) => { const d = flows.clock(Date.now() + i * 864e5); return { day: 'SMTWTFS'[d.day], n: P.filter((p) => p.at && p.state !== 'failed' && flows.clock(p.at).date === d.date).length }; }), waits: waiting(), first: first ? cut(first.title, 60) : D.length ? 'Something in a private room' : '' };
}
// What exactly he is saying yes to. If the post changes after the widget was drawn, the yes no longer fits and nothing happens.
const print = (p) => crypto.createHash('sha256').update([p.id, p.title, p.place, p.words, p.file, p.at].join('\n')).digest('hex').slice(0, 16);
export function yes({ id, ask }) {
  if (!conf().yes) throw new Error('Approving from the widget is off.'); const p = one('SELECT * FROM posts WHERE id=?', String(id || '')); if (!p || shut().has(p.room)) throw new Error('That card is gone.'); if (p.state !== 'waiting') return { say: 'Already settled.' }; if (String(ask || '') !== print(p)) throw new Error('That post changed. Look at it again first.');
  posts.answer(p.id, true); log('you', p.room, `Approved ${p.title} from your iPhone`); return { say: `Approved ${cut(p.title, 48)}.` };
}
// Spoken words read badly with markdown in them.
export const spoken = (t) => { t = String(t || '').replace(/```[\s\S]*?```/g, ' ').replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/https?:\/\/\S+/g, 'a link').replace(/^[#>\s]*#+\s*/gm, '').replace(/^\s*[-*•]\s+/gm, '').replace(/[*_`~|]/g, '').replace(/\s*\n+\s*/g, '. ').replace(/([.!?,:;])\.(\s|$)/g, '$1$2').replace(/\s+/g, ' ').trim(); if (t.length <= 600) return t; const c = t.slice(0, 600), e = Math.max(c.lastIndexOf('. '), c.lastIndexOf('? '), c.lastIndexOf('! ')); return `${c.slice(0, e > 200 ? e + 1 : 600)} The rest is in the app.`; };
const place = () => one("SELECT id FROM rooms WHERE title='From your iPhone' AND archived=0")?.id || brain.createRoom('From your iPhone');
let ears = 0; export const listening = () => ears > 0; const DAY = 150; // questions a day, so a stuck shortcut cannot burn a plan
function count() { const d = flows.clock().date, c = kv.get('iphone.day', {}), n = c.d === d ? c.n : 0; if (n >= DAY) throw new Error('That is a lot for one day. Ask in the app instead.'); kv.set('iphone.day', { d, n: n + 1 }); }
const who = (to) => { const t = String(to || '').trim().toLowerCase(); if (!t) return 'o'; if (['o', 'all', 'moon', ...ENGINES].includes(t)) return t; const c = crew.list().find((x) => x.name.toLowerCase() === t); if (c) return c.id; if (grokbot.on() && t === (grokbot.name() || '').toLowerCase()) return 'grok'; return Object.entries(NAMES).find(([k, n]) => ENGINES.includes(k) && String(n).toLowerCase() === t)?.[0] || 'o'; };
export async function ask({ text, to, wait = 24 }) {
  text = String(text || '').trim().slice(0, 4000); if (!text) throw new Error('I did not catch that.'); count(); seen('siri'); const room = place(), m = brain.send(room, { text: `${text}`, to: who(to), voice: false, pace: 'quick' }), until = Date.now() + Math.max(3, Math.min(100, Number(wait) || 24)) * 1000; ears++;
  try { for (;;) { const r = one("SELECT * FROM messages WHERE room=? AND id>? AND kind='chat' AND who NOT IN ('you','o') ORDER BY id LIMIT 1", room, m.id); if (r) { const said = brain.nameOf ? brain.nameOf({ ...r, meta: JSON.parse(r.meta) }) : NAMES[r.who]; return { ok: true, who: said, say: spoken(r.text) || 'Done.' }; } const o = one("SELECT text FROM messages WHERE room=? AND id>? AND kind='note' AND who='o' ORDER BY id LIMIT 1", room, m.id), busy = one("SELECT 1 AS x FROM runs WHERE room=? AND status IN ('queued','running')", room); if (!busy && o) return { ok: false, say: spoken(o.text) }; if (Date.now() > until) return { ok: true, later: true, say: 'Still on it. The answer will be in the app, and you get an alert.' }; await new Promise((q) => setTimeout(q, 250)); } } finally { ears--; }
}
// Something shared from any app: words, links, pictures or files, into the room he picked.
export function share({ text, files, room, to }) {
  count(); seen('share'); const hide = shut(), r = room && one('SELECT id, title FROM rooms WHERE archived=0 AND id=?', String(room)); if (room && (!r || hide.has(r.id))) throw new Error('That room is gone.'); const id = r?.id || place(), put = files.map((f) => ws.put(id, ws.unique(id, 'uploads/' + f.name), f.data)); if (!text && !put.length) throw new Error('There was nothing in that.');
  brain.send(id, { text: text || 'Take a look at this.', to: who(to), files: put }); return { ok: true, room: id, say: `Sent to ${one('SELECT title FROM rooms WHERE id=?', id).title}.` };
}
export const rooms = () => { const hide = shut(); return all('SELECT id, title FROM rooms WHERE archived=0 ORDER BY updated DESC LIMIT 40').filter((r) => !hide.has(r.id)).slice(0, 14); };
// His posts as a calendar the iPhone Calendar app can follow.
const esc = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1'), stamp = (t) => new Date(t).toISOString().replace(/[-:]|\.\d{3}/g, '');
const fold = (l) => { const o = []; let b = '', n = 0; for (const c of l) { const w = Buffer.byteLength(c); if (n + w > 73) { o.push(b); b = ' '; n = 1; } b += c; n += w; } o.push(b); return o.join('\r\n'); };
export function calendar(base) {
  seen('calendar'); const hide = shut(), S = { draft: 'Draft', waiting: 'Needs your yes', approved: 'Approved', booked: 'Booked', live: 'Live', failed: 'Did not go out' }, L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Oddman OS//Posts//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:Oddman posts', 'X-APPLE-CALENDAR-COLOR:#7C74FF', 'REFRESH-INTERVAL;VALUE=DURATION:PT1H', 'X-PUBLISHED-TTL:PT1H'];
  for (const p of posts.list()) if (p.at && !hide.has(p.room)) L.push('BEGIN:VEVENT', `UID:${p.id}@oddman-os`, `DTSTAMP:${stamp(p.ts || Date.now())}`, `DTSTART:${stamp(p.at)}`, `DTEND:${stamp(p.at + 15 * 6e4)}`, `SUMMARY:${esc(`${p.state === 'waiting' ? '❗️ ' : p.state === 'live' ? '✅ ' : ''}${p.title}`)}`, `LOCATION:${esc(p.place)}`, `DESCRIPTION:${esc([S[p.state], p.words && cut(p.words, 400), p.ref && `Entry ${p.ref}`].filter(Boolean).join('\n'))}`, `URL:${p.url || `${base}/#room-${p.room}`}`, `STATUS:${['draft', 'waiting'].includes(p.state) ? 'TENTATIVE' : p.state === 'failed' ? 'CANCELLED' : 'CONFIRMED'}`, 'TRANSP:TRANSPARENT', ...(['approved', 'booked'].includes(p.state) ? ['BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:-PT15M', `DESCRIPTION:${esc(p.title)}`, 'END:VALARM'] : []), 'END:VEVENT');
  return [...L, 'END:VCALENDAR', ''].map(fold).join('\r\n');
}
// What he pastes into Scriptable once. It fetches the real script from here, keeps a copy for when there is no signal, and stays up to date by itself.
export const loader = (base) => `// Oddman OS. Paste this whole thing into a new script named Oddman.
// It holds your private link, so do not share it.
const BASE = ${JSON.stringify(`${base}/w/${key()}`)};
const fm = FileManager.local(), at = fm.joinPath(fm.documentsDirectory(), "oddman-widget.js");
let code = fm.fileExists(at) ? fm.readString(at) : "";
if (!code || Date.now() - fm.modificationDate(at).getTime() > 3 * 36e5) {
  try { const r = new Request(${JSON.stringify(`${base}/widget.js`)}); r.timeoutInterval = 8; const t = await r.loadString();
    if (r.response.statusCode === 200 && t.includes("ODDMAN-WIDGET")) { code = t; fm.writeString(at, t); } } catch (e) {}
}
if (!code) throw new Error("Could not reach Oddman OS. Open Scriptable and run this once with a signal.");
const G = { ListWidget, Color, Font, LinearGradient, Point, Size, Rect, Image, SFSymbol, Request, FileManager, Keychain, Script, Safari, Alert, Speech, Dictation, Pasteboard, Notification, Data, Device, args, config };
return await new (Object.getPrototypeOf(async function () {}).constructor)("BASE", "G", code + "\\nreturn await OddmanWidget(BASE, G);")(BASE, G);
`;
export { seen };
