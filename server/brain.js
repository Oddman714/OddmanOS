// O, the conductor: picks who works, keeps every bot on the same page, and brings you only what needs you.
import fs from 'node:fs';
import path from 'node:path';
import { all, one, run, tx, uid, log, search, index, kv } from './db.js';
import { ENGINES, NAMES } from './config.js';
import * as eng from './engines.js';
import * as ws from './workspace.js';
import * as github from './github.js';
import { emit } from './bus.js';
import { notify } from './push.js';
import * as banter from './banter.js';
import * as work from './work.js';
import * as crew from './crew.js';
import * as grokbot from './grokbot.js';
import * as lines from './lines.js';
import * as budget from './budget.js';
import * as plans from './plans.js';

export const tokens = new Map();          // run token -> { run, room, engine }
const live = new Map();                   // run id -> { stop, text, tool }
const later = new Map();                  // run id -> handoffs to start when it ends
const MAX_DEPTH = 6;

/* ---------- the two sides of Grok ---------- */
// The sun is his own Grok Bot and leads. The moon is the quick Grok here: it glances, takes calls, and answers on the side whenever he taps it, even while someone else is at work in the room.
const metaOf = (m) => typeof m?.meta === 'string' ? JSON.parse(m.meta) : m?.meta;
const byBot = (m) => m?.who === 'grok' && !!(typeof m.meta === 'string' ? JSON.parse(m.meta) : m.meta)?.bot;
const sunName = () => grokbot.name() || 'Grok Bot'; export const mate = (e) => e === 'grok' && grokbot.on() ? sunName() : NAMES[e];
export const nameOf = (m) => metaOf(m)?.as ? crew.get(m.meta.as || metaOf(m).as)?.name || metaOf(m).asName || 'Crew' : byBot(m) ? sunName() : NAMES[m.who] || m.who;
export const moonRun = (r) => r.engine === 'grok' && !r.crew && (!grokbot.on() || r.side === 'moon' || !!r.peek || !!r.review || (!!r.voice && eng.status.grok.direct)), called = (r) => r.crew ? crew.nameOf(r.crew) : r.engine === 'grok' && !moonRun(r) ? sunName() : NAMES[r.engine];

/* ---------- messages ---------- */
const row = (m) => m && ({ ...m, meta: JSON.parse(m.meta), rx: banter.on(m.id) });
grokbot.io.late = (room, text, k) => { if (one('SELECT id FROM rooms WHERE id=?', room)) say(room, 'grok', text, { meta: k ? asCrew(k) : { bot: true } }); };
const asCrew = (id) => ({ as: id, asName: crew.nameOf(id) }), runsOn = (id) => { const c = crew.get(id); return c.on === 'bot' ? 'grok' : c.on; }; // the sun answering after the moon stepped in
export function say(room, who, text, { kind = 'chat', meta = {} } = {}) {
  const ts = Date.now(), r = run('INSERT INTO messages(room,who,kind,text,meta,ts) VALUES(?,?,?,?,?,?)', room, who, kind, text, JSON.stringify(meta), ts), id = Number(r.lastInsertRowid);
  run('UPDATE rooms SET updated=? WHERE id=?', ts, room);
  if (kind === 'chat' && text.length > 12) index('message', id, who, one('SELECT title FROM rooms WHERE id=?', room).title, `${nameOf({ who, meta })}: ${text}`);
  const m = { id, room, who, kind, text, meta, ts, rx: [] }; emit('message', m); return m;
}
export const edit = (id, meta) => { run('UPDATE messages SET meta=? WHERE id=?', JSON.stringify(meta), id); emit('message', row(one('SELECT * FROM messages WHERE id=?', id))); };
export const messages = (room, before = 1e15, n = 60) => all('SELECT * FROM messages WHERE room=? AND id<? ORDER BY id DESC LIMIT ?', room, before, n).reverse().map(row);

export function createRoom(title) { const id = uid(), t = Date.now(); run('INSERT INTO rooms(id,title,preview,created,updated) VALUES(?,?,?,?,?)', id, title.trim().slice(0, 60) || 'New room', uid(18), t, t); ws.ensure(id); emit('refresh', 'rooms'); return id; }
export const room = (id) => { const r = one('SELECT * FROM rooms WHERE id=? AND archived=0', String(id || '')); if (!r) throw new Error('That room is not here any more.'); return r; };

/* ---------- memory ---------- */
export function remember(text, who, roomId = '') {
  text = String(text).trim().slice(0, 600); if (!text) throw new Error('There was nothing to save.');
  if (/(password|passcode|api[_ -]?key|secret|token)\s*(is|:|=)\s*\S{6,}|\bsk-[\w-]{16,}|\bgh[pousr]_\w{20,}|\b(?:\d[ -]?){13,19}\b/i.test(text)) throw new Error('That looks like a password, key or card number, so it was not saved.');
  const same = one('SELECT id FROM memories WHERE lower(text)=lower(?) AND room=?', text, roomId); if (same) return same.id;
  const id = Number(run('INSERT INTO memories(room,text,who,ts) VALUES(?,?,?,?)', roomId, text, who, Date.now()).lastInsertRowid);
  index('memory', id, who, 'Memory', text); log(who, roomId, `Remembered: ${text}`); emit('refresh', 'memory'); return id;
}

/* ---------- routing ---------- */
const FIT = {
  grok: /\b(image|images|picture|photo|art|artwork|sprite|sprites|draw|paint|pixel|texture|video|animate|animation|logo|poster|cover|meme|trend|trending|tweet|post on x|on x|news|right now|today)\b/i,
  claude: /\b(code|build|fix|bug|html|css|deploy|wire|game|app|website|refactor|push|github|repo|script|server|component|write|draft|story|edit)\b/i,
  chatgpt: /\b(research|plan|compare|review|test|explain|find out|analy[sz]e|summari[sz]e|market|price|pricing|strategy|why|how|idea|ideas|brainstorm|name|names)\b/i
};
export function pick(text, roomId) {
  let on = ENGINES.filter((e) => eng.status[e].on); if (!on.length) return null; const up = on.filter((e) => !eng.resting(e)); if (up.length) on = up;
  const score = Object.fromEntries(on.map((e) => [e, (text.match(new RegExp(FIT[e].source, 'gi')) || []).length]));
  const best = [...on].sort((a, b) => score[b] - score[a])[0]; if (score[best] > 0) return best;
  const last = one("SELECT who FROM messages WHERE room=? AND kind='chat' AND who IN ('claude','chatgpt','grok') ORDER BY id DESC LIMIT 1", roomId)?.who;
  return on.includes(last) ? last : on[0];
}
// On a group call: whoever he names answers, otherwise the one who is best at it. With nothing to go on, a short reply goes back to whoever spoke last and anything else goes round the table.
export function pickAloud(text, roomId) {
  const t = String(text).trim(), up = ENGINES.filter((e) => eng.status[e].on && !eng.resting(e)), who = '(claude|chat ?gpt|grok)', m = t.match(new RegExp(`^(?:(?:hey|hi|ok|okay|so|and|yo|alright|what about|how about),? )*${who}\\b`, 'i')) || t.match(new RegExp(`,? ${who}[?.!]*$`, 'i')) || t.match(new RegExp(`\\b(?:ask|let|have|want|with you|over to) ${who}\\b`, 'i')), named = m && MENTION[m[1].toLowerCase().replace(' ', '')]; if (named && up.includes(named)) return named;
  const score = Object.fromEntries(up.map((e) => [e, (t.match(new RegExp(FIT[e].source, 'gi')) || []).length])), best = [...up].sort((a, b) => score[b] - score[a]); if (best.length && score[best[0]] > (score[best[1]] || 0)) return best[0];
  const said = all("SELECT who, max(id) AS id FROM messages WHERE room=? AND kind='chat' AND who IN ('claude','chatgpt','grok') GROUP BY who ORDER BY id DESC", roomId).map((x) => x.who).filter((e) => up.includes(e)); if (said[0] && t.split(/\s+/).length < 7) return said[0];
  return up.find((e) => !said.includes(e)) || said[said.length - 1] || pick(text, roomId);
}
const MENTION = { grokbot: 'grok', sun: 'grok', moon: 'moon', claude: 'claude', chatgpt: 'chatgpt', gpt: 'chatgpt', chat: 'chatgpt', grok: 'grok' };
export function send(roomId, { text = '', to = 'o', model = '', pace = '', files = [], voice = false, re = 0, lead = false } = {}) {
  const r = room(roomId); text = String(text).trim().slice(0, 40000);
  files = files.filter((f) => typeof f === 'string').slice(0, 10).map((f) => path.relative(fs.realpathSync(ws.ensure(roomId)), ws.safe(roomId, f)));
  if (!text && !files.length) throw new Error('Type something first.');
  hush(roomId); if (voice) yieldTo(roomId); const q = re ? one('SELECT id, who, text, meta FROM messages WHERE id=? AND room=?', Number(re), roomId) : null;
  const m = say(roomId, 'you', text, { meta: { files, to, ...(q ? { re: { id: q.id, who: q.who, ...(metaOf(q)?.as ? { as: metaOf(q).as, asName: metaOf(q).asName } : {}), text: q.text.slice(0, 140) } } : {}) } }); if (q && to === 'o' && !metaOf(q)?.as && ENGINES.includes(q.who) && eng.status[q.who].on) to = q.who === 'grok' && !byBot(q) ? 'moon' : q.who;
  // Naming Grok means the moon. Everything else that would wake Grok wakes the sun, and the sun answers to its own name too.
  const own = grokbot.on() && grokbot.name() ? grokbot.name().replace(/[^\p{L}\p{N} ]/gu, '.') : '', hey = '^(?:(?:hey|hi|ok|okay|yo),? +)?', spoken = !grokbot.on() || to !== 'o' || q ? '' : own && new RegExp(`${hey}@?${own}(?![\\p{L}\\p{N}])`, 'iu').test(text) ? 'grok' : new RegExp(`${hey}grok(?! ?bot)\\s*[,:!?]`, 'i').test(text) || /\b(?:ask|let|have|want|use|get) (?:grok(?! ?bot)|the moon)\b/i.test(text) ? 'moon' : '';
  const at = [...new Set([...text.matchAll(/(?:^|\s)@(claude|chatgpt|gpt|chat|grok ?bot|grok|sun|moon|all|everyone)\b/gi)].map((x) => x[1].toLowerCase().replace(' ', '')))];
  let who = at.some((x) => x === 'all' || x === 'everyone') ? ENGINES : at.map((x) => x === 'grok' && grokbot.on() ? 'moon' : MENTION[x]); if (own && new RegExp(`(?:^|\\s)@${own}(?![\\p{L}\\p{N}])`, 'iu').test(text) && !who.includes('grok')) who = [...who, 'grok'];
  if (!who.length && spoken) who = [spoken]; const both = who.includes('moon') && who.includes('grok');
  // Someone from the crew, by @name, by name, picked in the bar, or by answering them. Start-of-message names still count while he is replying to someone else.
  crew.settle();
  const asked = [...new Set([...(crew.get(to) ? [to] : []), ...(q && to === 'o' && metaOf(q)?.as && crew.get(metaOf(q).as) ? [metaOf(q).as] : []), ...crew.named(text)])];
  const away = asked.filter((h) => !crew.here(h, roomId)), hands = asked.filter((h) => crew.here(h, roomId));
  for (const h of away) say(roomId, 'o', `${crew.nameOf(h)} is only in ${crew.place(h) || 'another room'} right now.`, { kind: 'note' });
  const sunNamed = !!(own && new RegExp(`(?:^|[^\\p{L}\\p{N}])@?${own}(?![\\p{L}\\p{N}])`, 'iu').test(text)), replyMate = !!(q && !metaOf(q)?.as && ENGINES.includes(q.who)), otherNamed = !!(at.length || spoken || sunNamed || replyMate || (to !== 'o' && to !== 'all' && !crew.get(to)));
  if (hands.length && !otherNamed) who = [];
  else if (hands.length && !who.length) { if (spoken) who = [spoken]; else if (sunNamed) who = ['grok']; else if (replyMate) who = [q.who === 'grok' && !byBot(q) ? 'moon' : q.who]; else if (to !== 'o' && (ENGINES.includes(to) || to === 'moon' || to === 'all')) who = to === 'all' ? ENGINES : [to]; }
  for (const h of hands) queue({ room: roomId, engine: runsOn(h), crew: h, pace, task: text || 'Look at the files I just added.', files, voice, chain: m.id, title: text.slice(0, 80) || 'Look at files' });
  if ((hands.length || away.length) && !who.length) { if (/^New (room|chat)$/.test(r.title) && text) { run('UPDATE rooms SET title=? WHERE id=?', text.replace(/\s+/g, ' ').slice(0, 34), roomId); emit('refresh', 'rooms'); } return m; }
  const auto = !who.length && to === 'o';
  if (!who.length) who = to === 'all' ? ENGINES : ENGINES.includes(to) || to === 'moon' ? [to] : [voice === 2 ? pickAloud(text, roomId) : pick(text, roomId)];
  const aside = who.includes('moon') && !both; who = [...new Set(who.map((x) => x === 'moon' ? 'grok' : x))]; if (aside && eng.status.grok.on && eng.status.grok.direct === false) say(roomId, 'o', `The quick Grok is not signed in, so ${mate('grok')} takes this one.`, { kind: 'note' });
  const all3 = who.length > 1; if (all3) { who = who.filter((e) => eng.status[e].on); const up = who.filter((e) => !eng.resting(e)); if (up.length) who = up; }
  if (!who.length || !who[0]) { say(roomId, 'o', 'Nobody is signed in yet. Open Engines and connect one, then send that again.', { kind: 'note' }); return m; }
  if (!all3 && !eng.status[who[0]].on) { say(roomId, 'o', `${NAMES[who[0]]} is not signed in yet. Connect it in Engines, or pick someone else.`, { kind: 'note' }); return m; }
  const push = lead && !all3 && budget.rules().lead ? `\n\n(${NAMES.you} wants one of you to run this from start to finish. Take the lead with take_lead.)` : '';
  who.forEach((e, i) => queue({ room: roomId, engine: e, model: who.length === 1 ? model : '', pace, task: (q ? `(Replying to #${q.id} from ${nameOf(q)}: "${q.text.slice(0, 300)}") ${text}` : text || 'Look at the files I just added.') + push, files, auto, voice, side: aside && e === 'grok' && eng.status.grok.direct !== false ? 'moon' : '', chain: m.id, title: text.slice(0, 80) || 'Look at files', group: all3 && i > 0 }));
  if (/^New (room|chat)$/.test(r.title) && text) { run('UPDATE rooms SET title=? WHERE id=?', text.replace(/\s+/g, ' ').slice(0, 34), roomId); emit('refresh', 'rooms'); }
  return m;
}

/* ---------- queue ---------- */
export function queue({ room: roomId, engine, model = '', pace = '', task, title = '', depth = 0, auto = false, voice = false, flowrun = '', step = 0, files = [], group = false, review = 0, peek = 0, re = 0, chain = 0, board = '', shop = '', side = '', cover = '', crew: hand = '' }) {
  const id = uid(12); if (group) task += '\n\n(Everyone was asked. Build on or disagree with what your teammates already said above, and do not repeat them.)';
  run("INSERT INTO runs(id,room,engine,model,pace,task,title,status,depth,auto,voice,flowrun,step,files,created,review,peek,re,chain,board,shop,side,cover,crew) VALUES(?,?,?,?,?,?,?,'queued',?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)", id, roomId, engine, model, ['quick', 'deep'].includes(pace) ? pace : '', task, title || task.slice(0, 80), depth, +auto, Number(voice) || 0, flowrun, step, JSON.stringify(files), Date.now(), Number(review) || 0, peek, re, chain, board, shop, engine === 'grok' && side === 'moon' ? 'moon' : '', cover, hand);
  emit('runs', running()); setImmediate(pump); return id;
}
export const running = () => all("SELECT r.id, r.room, r.engine, r.title, r.status, r.started, r.peek, r.voice, r.board, r.side, r.crew, r.review, m.shop, m.title AS place FROM runs r JOIN rooms m ON m.id=r.room WHERE r.status IN ('queued','running') ORDER BY r.created").map((r) => ({ ...r, moon: moonRun(r), aside: !!live.get(r.id)?.aside, text: live.get(r.id)?.text || '', tool: live.get(r.id)?.tool || '', steps: live.get(r.id)?.steps?.slice(-4).map((s) => s[0]) || [], count: live.get(r.id)?.steps?.length || 0, helpers: helpers(live.get(r.id)), secs: r.started ? Math.round((Date.now() - r.started) / 1000) : 0 }));
export const watching = (id) => live.get(id);
const helpers = (L) => [...new Set((L?.steps || []).map((s) => s[0]).filter((t) => t.startsWith('Helper: ')))].slice(-4).map((t) => t.slice(8));
// What the bot said between two steps belongs to the next step, so the story of the work reads in order.
const mark = (L, t) => { const said = L.text === L.said ? '' : L.said && L.text.startsWith(L.said) ? L.text.slice(L.said.length) : L.text; L.said = L.text; const p = L.steps[L.steps.length - 1], note = said.trim().slice(0, 700); if (p?.[0] === t && !note) p[2]++; else if (L.steps.length < 200) L.steps.push([t, Date.now(), 1, note]); };
let stopping = false;
export function pump() {
  if (stopping) return;
  const busy = all("SELECT id, room, engine, side FROM runs WHERE status='running'"), rooms = new Set(busy.map((b) => b.room)), cap = Number(process.env.MAX_PARALLEL || 3); let n = busy.length;
  for (const r of all("SELECT * FROM runs WHERE status='queued' ORDER BY created, rowid")) { if (n >= cap) break; if (rooms.has(r.room)) { if (r.side === 'moon' && !r.board && !r.flowrun && !busy.some((b) => b.room === r.room && b.side === 'moon')) { busy.push(r); n++; start(r, true).catch((e) => { console.error('run failed', e); finish(r, { error: e.message }); }); } continue; } rooms.add(r.room); n++; start(r).catch((e) => { console.error('run failed', e); finish(r, { error: e.message }); }); }
}
// He spoke, so anyone who was only glancing at the last message stops.
// On a call, whoever was still thinking about the last thing lets go of it. Anyone already busy with real work carries on.
function yieldTo(roomId) { for (const r of all("SELECT * FROM runs WHERE room=? AND voice>0 AND peek=0 AND status IN ('queued','running')", roomId)) if (!live.get(r.id)?.steps?.length) stop(r.id); }
export function hush(roomId) { for (const r of all("SELECT * FROM runs WHERE room=? AND peek>0 AND status IN ('queued','running')", roomId)) stop(r.id); }
const line = (m) => `[#${m.id} ${nameOf(m)}] ${m.kind === 'file' ? `shared ${m.meta.path}${m.text ? ': ' + m.text : ''}` : m.text.slice(0, 3000)}${m.meta.re ? ` (replying to #${m.meta.re.id})` : ''}${m.meta.files?.length ? ` (files: ${m.meta.files.join(', ')})` : ''}${m.rx?.length ? ` (reactions: ${m.rx.map((x) => `${NAMES[x.who] || x.who} ${x.emoji}`).join(', ')})` : ''}`;
function glance(r) {
  const m = row(one('SELECT * FROM messages WHERE id=?', r.re)), rows = all("SELECT * FROM messages WHERE room=? AND kind IN ('chat','pass','file') ORDER BY id DESC LIMIT 14", r.room).reverse().map(row), R = one('SELECT title FROM rooms WHERE id=?', r.room);
  return `Group chat: ${R.title}. Now: ${new Date().toLocaleString('en-US', { timeZone: kv.get('tz', 'America/New_York'), dateStyle: 'full', timeStyle: 'short' })}.\n\n${rows.map(line).join('\n').slice(-9000)}\n\nYour task now: ${banter.ask(r.engine, m, { voice: r.voice, own: r.peek === 2 })}`;
}
export const when = (t) => new Date(t).toLocaleString('en-US', { timeZone: kv.get('tz', 'America/New_York'), ...(t - Date.now() > 20 * 36e5 ? { weekday: 'long' } : {}), hour: 'numeric', minute: '2-digit' });
function brief(r, seen, fresh) {
  const rows = all("SELECT * FROM messages WHERE room=? AND id>? AND kind IN ('chat','pass','file','note') ORDER BY id DESC LIMIT ?", r.room, seen, fresh ? 30 : 40).reverse().map(row).filter((m) => fresh || (r.crew ? m.meta.as !== r.crew : m.who !== r.engine || m.meta.as || byBot(m)));
  const talk = rows.map(line).join('\n').slice(-16000), last = one("SELECT max(ended) AS t FROM runs WHERE room=? AND engine=? AND peek=0 AND status<>'queued'", r.room, r.engine)?.t || 0;
  const felt = fresh ? '' : all('SELECT x.who, x.emoji, m.id, m.text FROM reactions x JOIN messages m ON m.id=x.message WHERE m.room=? AND m.who=? AND x.ts>? ORDER BY x.ts DESC LIMIT 8', r.room, r.engine, last).map((x) => `${NAMES[x.who] || x.who} reacted ${x.emoji} to your #${x.id}: "${x.text.replace(/\s+/g, ' ').slice(0, 90)}"`).join('\n');
  const twin = r.engine === 'grok' && grokbot.on() && eng.status.grok.direct ? [moonRun(r) ? `${sunName()} (your other half, the sun: it leads, pass_to grok)` : `Grok (your other half, the moon: quick looks, pass_to moon${eng.resting('grok', 'moon') ? `, resting until ${when(eng.resting('grok', 'moon'))}` : ''})`] : [], mates = [...ENGINES.filter((e) => e !== r.engine).map((e) => `${NAMES[e]} (${!eng.status[e].on ? 'not signed in' : eng.resting(e) ? `at its plan limit until ${when(eng.resting(e))}` : 'here'})`), ...twin, ...crew.list().filter((c) => c.id !== r.crew).map((c) => `${c.name} (crew${c.about ? `: ${c.about.slice(0, 90)}` : ''})`)].join(', ');
  const mem = all("SELECT text, room FROM memories WHERE room='' OR room=? ORDER BY (room<>'') DESC, id DESC LIMIT 60", r.room), hits = search(r.task, { limit: 5 }).filter((h) => h.kind === 'chat' || h.kind === 'memory');
  const known = [...new Set([...hits.filter((h) => h.kind === 'memory').map((h) => one('SELECT text FROM memories WHERE id=?', Number(h.ref))?.text).filter(Boolean), ...mem.map((m) => m.text)])].join('\n- ').slice(0, 4500);
  const old = hits.filter((h) => h.kind === 'chat').map((h) => `- "${h.title}" (${h.source}, id ${h.ref})`).join('\n'), files = ws.list(r.room, 40).map((f) => f.path).join(', ').slice(0, 1800), R = one('SELECT * FROM rooms WHERE id=?', r.room), house = hooks.rules();
  const me = r.crew || (r.engine === 'grok' ? moonRun(r) ? 'moon' : 'grok' : r.engine), self = crew.get(r.crew);
  return [self && `You are ${self.name}, one of ${NAMES.you}'s crew. ${self.about ? `Your part: ${self.about}. ` : ''}Speak and sign as ${self.name}, never as ${NAMES[r.engine]}, even where your other instructions use that name.`, !R.shop && crew.persona(me), `Project room: ${R.title}${R.repo ? `. Linked GitHub repo: ${R.repo} (${R.branch})` : ''}. Now: ${new Date().toLocaleString('en-US', { timeZone: kv.get('tz', 'America/New_York'), dateStyle: 'full', timeStyle: 'short' })}.`,
    R.shop && hooks.shopBrief(r), house.length && `House rules ${NAMES.you} approved, follow these:\n- ${house.join('\n- ')}`, known && `What the team remembers:\n- ${known}`, old && `Past chats that may help (open with library_open):\n${old}`, files && `Files here, newest first: ${files}`, `Teammates: ${mates}.`, felt && `Reactions to you since your last turn:\n${felt}`, talk && `${fresh ? 'The conversation so far' : 'New since your last turn'}:\n${talk}`,
    r.cover && (() => { const o = one('SELECT * FROM runs WHERE id=?', r.cover); return o && `You are covering for ${called(o)}, who could not finish this. Say so in a few words, then do it.`; })(), `Your task now: ${r.task}`, r.voice ? `This is a live voice call${r.voice > 1 ? ' with the whole team listening' : ''}. Talk the way a thoughtful friend talks on the phone. Answer first, in one or two short sentences, then stop or ask one real question. Use contractions and everyday words, start sentences the way people do, and let your own personality show. Every word will be read aloud, so no lists, headings, links, code, emoji, brackets or file names, and write numbers and times the way you would say them. Do not repeat his question, do not praise it, and do not say what you are about to say. If you need to go and do something, say so in a few words first.` : ''].filter(Boolean).join('\n\n');
}
async function start(r, aside) {
  if (r.voice && !r.peek) await lines.wait(r.engine, r.room); else if (!r.peek) lines.hang(r.room);
  if (one('SELECT status FROM runs WHERE id=?', r.id)?.status !== 'queued') return;
  run("UPDATE runs SET status='running', started=?, tries=tries+1 WHERE id=?", Date.now(), r.id);
  const t0 = Date.now(), cwd = ws.ensure(r.room), onLine = !!r.voice && !r.crew && !r.peek && !r.model && !(r.engine === 'grok' && !eng.status.grok.direct) && lines.ready(r.engine, r.room), token = onLine ? lines.token(r.engine, r.room) : uid(24); live.set(r.id, { text: '', tool: '', stop: null, steps: [], aside }); tokens.set(token, { run: r.id, room: r.room, engine: r.engine, side: moonRun(r) ? 'moon' : '', crew: r.crew, depth: r.depth, review: !!r.review, peek: !!r.peek, board: r.board, step: r.step, voice: r.voice, shop: r.shop }); later.set(r.id, []);
  emit('runs', running());
  if (r.peek) { // one quick look at a teammate's message, no files, no session
    const L = live.get(r.id), h = eng.turn(r.engine, { id: r.id, prompt: glance(r), peek: true, cwd, images: [], token, model: '' }, { text() {}, tool() {}, limit() {} }), cap = setTimeout(() => h.stop(), r.voice ? 25000 : 90000); L.stop = h.stop; if (L.cancel) h.stop(); const out = await h.done; clearTimeout(cap); tokens.delete(token); return finish(r, out);
  }
  if (aside) { // the moon, answering beside whoever is at work: it reads and looks things up, and leaves the shared files to them
    const L = live.get(r.id), beat = () => emit('live', { id: r.id, room: r.room, engine: r.engine, text: L.text.slice(-6000), tool: L.tool, steps: L.steps.slice(-4).map((s) => s[0]), count: L.steps.length }), h = eng.turn(r.engine, { id: r.id, prompt: `${brief(r, 0, true)}\n\nA teammate is working in the shared folder right now, so answer from what you know, the files as they are and the web. Do not change any files.`, peek: true, cwd, images: [], token, model: r.model || '' }, { text(t) { L.text = t; beat(); }, tool(t) { L.tool = t; mark(L, t); beat(); }, limit() {} }), cap = setTimeout(() => h.stop(), 6 * 6e4); L.stop = h.stop; if (L.cancel) h.stop(); const out = await h.done; clearTimeout(cap); tokens.delete(token); return finish(r, out);
  }
  const before = await ws.snapshot(r.room, `Before ${NAMES[r.engine]}`); run('UPDATE runs SET snap=? WHERE id=?', before, r.id);
  const desk = r.crew ? 'crew:' + r.crew : r.engine; if (r.crew) crew.used(r.crew); let ses = one('SELECT * FROM sessions WHERE room=? AND engine=?', r.room, desk), out;
  let away = false; const top = one('SELECT max(id) AS m FROM messages WHERE room=?', r.room).m || 0, images = JSON.parse(r.files).filter((f) => /\.(png|jpe?g|webp|gif)$/i.test(f)).map((f) => path.join(cwd, f));
  for (let k = 0; k < 2; k++) {
    if (live.get(r.id)?.cancel) { out = { stopped: true }; break; }
    let last = 0; const L = live.get(r.id), beat = (f) => { const n = Date.now(); if (f || n - last > 90) { last = n; emit('live', { id: r.id, room: r.room, engine: r.engine, text: L.text.slice(-6000), tool: L.tool, steps: L.steps.slice(-4).map((s) => s[0]), count: L.steps.length, helpers: helpers(L) }); } };
    const viaBot = r.crew ? crew.isBot(r.crew) : r.engine === 'grok' && !moonRun(r) && !away, model = r.model || (r.voice && r.engine === 'claude' ? 'sonnet' : '');
    const viaLine = onLine && !viaBot && lines.ready(r.engine, r.room), h = (viaLine ? (a, b) => lines.turn(r.engine, { ...a, room: r.room }, b) : viaBot ? (a, b) => grokbot.of(r.crew).turn({ ...a, prompt: brief(r, 0, true), ctx: tokens.get(token) }, b) : (a, b) => eng.turn(r.engine, a, b))({ id: r.id, prompt: viaBot ? '' : brief(r, ses?.seen || 0, !ses), model, pace: r.pace, sid: ses?.sid, cwd, images, token }, { text: (t) => { L.text = t; L.tool = ''; beat(); }, tool: (t) => { L.tool = t; mark(L, t); beat(true); }, limit: (i) => { if (i) plans.later(); } });
    L.stop = h.stop; if (L.cancel) h.stop(); out = await h.done; if (viaBot && out.text) out.bot = true;
    if (out.away && !r.crew && eng.status.grok.direct && !eng.resting('grok', 'moon')) { away = true; say(r.room, 'o', `${out.error} Grok is stepping in from the moon.`, { kind: 'note' }); k--; continue; }
    if (out.dropped && !out.stopped) { L.text = ''; if (k === 0) continue; }
    if (out.lost && ses) { run('DELETE FROM sessions WHERE room=? AND engine=?', r.room, desk); ses = null; L.text = ''; continue; }
    break;
  }
  if (away && !out.bot) out.fell = true;
  const ctx = tokens.get(token); tokens.delete(token); plans.later();
  if (out.sid && !out.lost) run('INSERT INTO sessions(room,engine,sid,seen) VALUES(?,?,?,?) ON CONFLICT(room,engine) DO UPDATE SET sid=excluded.sid, seen=excluded.seen', r.room, desk, out.sid, out.error && !out.text ? ses?.seen || 0 : top);
  for (const f of eng.strays(r.engine, t0)) { try { const b = fs.readFileSync(f); if (!ws.list(r.room, 400).some((x) => x.size === b.length && x.ts >= t0 - 1000 && fs.readFileSync(ws.safe(r.room, x.path)).equals(b))) ws.put(r.room, ws.unique(r.room, path.join('art', path.basename(f))), b); } catch (e) { console.error('art', e.message); } }
  const after = await ws.snapshot(r.room, `${NAMES[r.engine]}: ${r.title}`), diff = await ws.changed(r.room, before, after);
  finish(r, { ...out, opened: ctx?.opened }, { before, after, diff });
}
const MEDIA = /\.(png|jpe?g|webp|gif|svg|mp4|webm|mov|mp3|wav|m4a|html?|pdf|md|markdown|txt|csv|tsv|zip|xlsx?|docx?|pptx?)$/i, KEEP = /\.(json|jsonl|js|mjs|cjs|jsx|ts|tsx|py|sh|css|scss|sql|yml|yaml|toml|xml|glsl|frag|vert|swift|kt|java|go|rs|rb|php|c|cpp|h|cs|lua|r|ics|woff2?|ttf|otf)$/i;
function finish(r, out = {}, { before = '', after = '', diff = [] } = {}) {
  if (stopping) return; // a restart picks this run back up
  if (out.limit) eng.rest(r.engine, banter.back(out.error)); else if (!out.error && !out.stopped && !out.bot && eng.status[r.engine].rest) eng.rest(r.engine, 0);
  if (r.peek) return glanced(r, out);
  const passes = later.get(r.id) || [], end = Date.now(), trail = live.get(r.id)?.steps || [], t0 = one('SELECT started FROM runs WHERE id=?', r.id)?.started; live.delete(r.id); later.delete(r.id); for (const [k, w] of waiting) if (w.run === r.id) letGo(k);
  const ok = !out.error && !out.stopped, text = (out.text || '').trim();
  run('UPDATE runs SET status=?, error=?, ended=? WHERE id=?', out.stopped ? 'stopped' : ok ? 'done' : 'failed', out.error || '', Date.now(), r.id);
  const made = diff.filter((d) => d.how !== 'D' && !d.path.startsWith('uploads/')), meta = { run: r.id, ...(diff.length ? { changed: diff.length, undo: before } : {}), ...(r.voice ? { voice: true } : {}), ...(r.crew ? asCrew(r.crew) : out.bot ? { bot: true } : {}), ...(trail.length ? { steps: trail.slice(-40).map((s, i, a) => [s[0], Math.max(0, Math.round(((a[i + 1]?.[1] || end) - s[1]) / 1000)), s[2]]), count: trail.length, secs: Math.max(1, Math.round((end - (t0 || trail[0][1])) / 1000)) } : {}) };
  const shown = trail.length || diff.length ? work.keep(r, trail, { before, after, diff: diff.filter((d) => !d.path.startsWith('uploads/')), t0: t0 || end, end }) : ''; if (shown || trail.length) meta.work = true;
  const said = text ? say(r.room, r.engine, text, { meta }) : null; if (said) { /* the team hears it below */ } else if (ok && diff.length) say(r.room, r.engine, 'Done.', { meta });
  const cards = made.filter((d) => MEDIA.test(d.path)).sort((a, b) => (b.path === shown) - (a.path === shown)); if (shown && !cards.some((c) => c.path === shown)) cards.unshift({ path: shown, how: 'M' }); // a page whose script or style changed is shown too
  // Pictures and pages each get their own card. Everything else they made comes as one tidy pack.
  const by = r.crew ? asCrew(r.crew) : out.bot ? { bot: true } : {}, see = cards.filter((d) => work.seen(d.path)).slice(0, 6), rest = [...cards.filter((d) => !work.seen(d.path)), ...made.filter((d) => d.how === 'A' && !MEDIA.test(d.path) && KEEP.test(d.path) && !/(^|\/)(\.|node_modules\/|package-lock)/.test(d.path) && !cards.some((c) => c.path === d.path))];
  for (const f of see) { const m = say(r.room, r.engine, '', { kind: 'file', meta: { path: f.path, run: r.id, isNew: f.how === 'A', v: Math.max(1, work.count(r.room, f.path)), at: after, ...by } }); if (f.path === shown && /\.html?$/i.test(f.path)) work.shoot(r, f.path).then((ok) => { if (ok) edit(m.id, { ...m.meta, shot: true }); }); }
  if (rest.length) say(r.room, r.engine, '', { kind: 'file', meta: { path: rest[0].path, run: r.id, isNew: rest[0].how === 'A', at: after, ...(rest.length > 1 ? { files: rest.slice(0, 8).map((d) => d.path), ...(rest.length > 8 ? { over: rest.length - 8 } : {}) } : { v: Math.max(1, work.count(r.room, rest[0].path)) }), ...by } });
  log(r.engine, r.room, out.stopped ? `Stopped: ${r.title}` : ok ? `Finished: ${r.title}${diff.length ? ` (${diff.length} files)` : ''}` : `Hit a problem: ${out.error}`);
  let moved = false;
  if (!ok && !out.stopped) {
    if (r.crew) { say(r.room, 'o', `${called(r)} did not answer yet. A late reply can still land here.`, { kind: 'note', meta: { retry: r.id } }); }
    else {
    if (out.auth) { eng.status[r.engine].on = false; eng.check(r.engine).then(() => emit('refresh', 'engines')); }
    // Out of plan, signed out or not answering: the next one free covers it and says so. Nothing he asked for just goes quiet.
    const me = out.fell ? NAMES.grok : called(r), side = r.side || (r.engine === 'grok' && moonRun(r) ? 'moon' : ''), tried = (e, sd = '') => !!one("SELECT 1 AS x FROM runs WHERE room=? AND engine=? AND task=? AND status='failed' AND ended>? AND (?='' OR side<>'moon')", r.room, e, r.task, Date.now() - 36e5, sd), gone = out.limit || out.away;
    const others = r.chain && !r.cover && !r.auto && one("SELECT 1 AS x FROM runs WHERE chain=? AND engine<>? AND peek=0 AND cover='' AND status IN ('queued','running','done')", r.chain, r.engine); // everyone was asked, so the rest already have it
    const sun = gone && r.engine === 'grok' && side === 'moon' && grokbot.on() && !r.voice && !r.review && !tried('grok', 'sun'), next = !(gone || out.auth) || others ? null : sun ? 'grok' : ENGINES.find((e) => e !== r.engine && eng.status[e].on && !eng.resting(e) && !tried(e)), why = out.limit ? `is out of plan until about ${when(eng.resting(r.engine, 'moon') || Date.now() + 36e5)}` : out.auth ? 'needs signing in again' : 'did not answer';
    if (next && (gone || r.auto || r.flowrun || r.depth || r.board) && !(r.shop && one('SELECT 1 AS x FROM runs WHERE shop=? AND id<>?', r.shop, r.id))) { say(r.room, 'o', `${me} ${why}. ${mate(next)} is covering this one.`, { kind: 'note' }); queue({ room: r.room, engine: next, pace: r.pace, task: r.task, title: r.title, depth: r.depth, auto: true, voice: r.voice, flowrun: r.flowrun, step: r.step, files: JSON.parse(r.files), review: r.review, board: r.board, shop: r.shop, chain: r.chain, cover: r.id }); moved = true; }
    else say(r.room, 'o', gone ? `${me} ${why}. ${others ? 'The others have this one.' : 'Nobody else is free to cover right now, so this is waiting for you.'}` : out.auth ? `${me} needs you to sign in again. Open Engines.` : `${me} ran into a problem: ${out.error.slice(0, 280)}`, { kind: 'note', meta: { retry: r.id } });
    }
  }
  if (ok) for (const p of passes) queue({ room: r.room, engine: p.to, crew: p.crew || '', side: p.side || '', task: p.task, title: p.task.slice(0, 80), depth: r.depth + 1, auto: true, voice: r.voice, flowrun: r.flowrun, step: r.step, board: r.board });
  emit('ended', { id: r.id, room: r.room, engine: r.engine, ok }); emit('runs', running());
  if (r.flowrun && !moved && !(ok && passes.length)) hooks.flowStep(r, ok, out.stopped);
  if (r.board && !moved && !(ok && passes.length)) hooks.board(r, ok, out.stopped, text || out.error);
  if (r.shop && !moved) hooks.shop(r, ok, out.stopped, text || out.error || ''); else if (!r.shop && !r.peek && diff.length && one('SELECT shop FROM rooms WHERE id=?', r.room)?.shop) hooks.shopTouched(r, before, diff);
  if (out.opened) hooks.boardOpen(out.opened, ok);
  const idle = !one("SELECT 1 AS x FROM runs WHERE room=? AND status IN ('queued','running')", r.room);
  if (said && ok && idle && !r.review && !r.flowrun && !r.board && !r.shop && !out.opened && r.depth < 3) gather(r, said);
  if (r.review && !moved) hooks.reviewDone(r, ok);
  if (idle && !r.review && !r.flowrun && !r.board && !r.shop && !out.opened && !r.voice && !out.stopped && !hooks.watching()) notify(`${out.bot ? sunName() : NAMES[r.engine]} in ${one('SELECT title FROM rooms WHERE id=?', r.room).title}`, ok ? text || 'Finished.' : 'Needs a look.', `/#room-${r.room}`).catch(() => {});
  setImmediate(pump);
}
/* ---------- the group chat side of it ---------- */
const talks = (roomId) => !!one('SELECT talk FROM rooms WHERE id=?', roomId)?.talk;
function gather(r, m) { // everyone else gets a look at what was just said
  if (!talks(r.room) || m.text.length < 12 || r.voice === 1 || budget.left() < 1) return;
  for (const e of banter.audience(r.engine)) queue({ room: r.room, engine: e, task: `Look at #${m.id}`, title: `Reading ${NAMES[r.engine]}`, depth: r.depth, voice: r.voice, peek: 1, re: m.id, chain: r.chain });
}
function glanced(r, out) {
  live.delete(r.id); later.delete(r.id); const a = out.error || out.stopped ? {} : banter.parse(out.text), m = one('SELECT * FROM messages WHERE id=?', r.re);
  run('UPDATE runs SET status=?, error=?, ended=? WHERE id=?', out.stopped ? 'stopped' : out.error ? 'failed' : 'done', out.error || '', Date.now(), r.id);
  if (m && a.emoji) { banter.mark(m.id, r.engine, a.emoji); emit('message', row(m)); }
  if (m && a.text) {
    const s = say(r.room, r.engine, a.text, { meta: { run: r.id, re: { id: m.id, who: m.who, ...(metaOf(m)?.as ? { as: metaOf(m).as, asName: metaOf(m).asName } : {}), text: m.text.slice(0, 140) }, ...(r.voice ? { voice: true } : {}) } });
    if (r.voice) for (const x of all("SELECT * FROM runs WHERE room=? AND peek=1 AND id<>? AND status IN ('queued','running')", r.room, r.id)) stop(x.id); // one extra voice per answer, then it is his turn
    // The author hears it and may answer once. After that it is his turn, so two bots can never go round in circles.
    if (r.peek === 1 && (!r.voice || /\?\s*$/.test(a.text)) && ENGINES.includes(m.who) && banter.audience(r.engine).includes(m.who)) queue({ room: r.room, engine: m.who, task: `Look at #${s.id}`, title: `Reading ${NAMES[r.engine]}`, depth: r.depth, voice: r.voice, peek: 2, re: s.id, chain: r.chain });
  }
  if (a.todo && r.peek === 2) queue({ room: r.room, engine: r.engine, task: `${nameOf(m)} pointed something out in #${m.id}: "${m.text.slice(0, 500)}". You decided to act on it: ${a.todo}`, title: a.todo.slice(0, 80), depth: r.depth + 1, auto: true, voice: r.voice, chain: r.chain });
  emit('ended', { id: r.id, room: r.room, engine: r.engine, ok: !out.error }); emit('runs', running()); setImmediate(pump);
}
const second = new Map(); // a short pause after his reaction, so a slip of the thumb costs nothing
export function react(id, who, x, wait = 3000) {
  const m = row(one('SELECT * FROM messages WHERE id=?', Number(id))); if (!m || (who !== 'you' && m.who === who)) throw new Error('You can only react to someone else\'s message.'); const e = banter.mark(m.id, who, x); emit('message', row(one('SELECT * FROM messages WHERE id=?', m.id)));
  if (who === 'you') { clearTimeout(second.get(m.id)); if (banter.ASKS[e] && ENGINES.includes(m.who) && eng.status[m.who].on) second.set(m.id, setTimeout(() => { second.delete(m.id); if (banter.on(m.id).some((y) => y.who === 'you' && y.emoji === e)) { hush(m.room); queue({ room: m.room, engine: m.who, side: m.who === 'grok' && !byBot(m) ? 'moon' : '', task: `${NAMES.you} reacted ${e} to your message #${m.id}: "${m.text.slice(0, 600)}". He ${banter.ASKS[e]}`, title: `Your ${e}`, chain: m.id }); } }, wait)); }
  return { emoji: e };
}
export function weigh(id) { const m = one('SELECT * FROM messages WHERE id=?', Number(id)); if (!m) throw new Error('That message is gone.'); const who = banter.audience(m.who); if (!who.length) throw new Error('Nobody else is free right now.'); for (const e of who) queue({ room: m.room, engine: e, task: `${NAMES.you} wants your honest take on ${m.who === 'you' ? 'his own message' : `${nameOf(m)}'s message`} #${m.id}: "${m.text.slice(0, 2000)}". Say what is right, what is wrong or missing, and what you would do instead, in two or three sentences. Check facts before you claim them.`, title: 'Second opinion', depth: 3, chain: m.id }); return { asked: who.map((e) => NAMES[e]) }; }
export const setTalk = (id, on) => { const r = room(id); run('UPDATE rooms SET talk=? WHERE id=?', +!!on, r.id); if (!on) hush(r.id); emit('refresh', 'rooms'); };

export const hooks = { shop() {}, shopTouched() {}, shopBrief: () => '', device() {}, flowStep() {}, watching: () => false, rules: () => [], reviewDone() {}, board() {}, boardOpen() {}, boardAnswer() {}, flowAnswer() {}, flowNew() {} };
export function stop(id) { const r = one('SELECT * FROM runs WHERE id=?', String(id)); if (!r) return; if (r.status === 'queued') { finish(r, { stopped: true }); return; } const l = live.get(id); if (l) { l.cancel = true; l.stop?.(); } }
export function retry(id) { const r = one("SELECT * FROM runs WHERE id=? AND status IN ('failed','stopped')", String(id)); if (!r) throw new Error('That one is not waiting for a retry.'); return queue({ room: r.room, engine: r.engine, model: r.model, pace: r.pace, task: r.task, title: r.title, depth: r.depth, auto: !!r.auto, files: JSON.parse(r.files), review: r.review, side: r.side, crew: crew.get(r.crew) ? r.crew : '' }); }
// Hands a job to someone on the crew, or brings a new helper in for it.
function toHand(ctx, c, task) { const l = later.get(ctx.run); if (!l) throw new Error('Your turn has ended.'); if (ctx.depth >= MAX_DEPTH) throw new Error('This has been handed over enough times. Finish it yourself.'); if (l.length >= 3) throw new Error('Three handoffs per turn is the limit.'); if (c.id === ctx.crew) throw new Error('You cannot pass work to yourself.'); if (!crew.here(c.id, ctx.room)) throw new Error(`${c.name} is only in ${crew.place(c.id) || 'another room'} right now.`); const on = runsOn(c.id); if (c.on !== 'bot' && !eng.status[on].on) throw new Error(`${c.name} runs on ${NAMES[on]}, which is not signed in.`); l.push({ to: on, crew: c.id, task: String(task).slice(0, 6000) }); say(ctx.room, ctx.engine, String(task).slice(0, 400), { kind: 'pass', meta: { from: ctx.engine, to: c.id, toName: c.name, ...from_(ctx) } }); }
const from_ = (ctx) => ctx.crew ? asCrew(ctx.crew) : ctx.engine === 'grok' && ctx.side !== 'moon' && grokbot.on() ? { bot: true } : {};
export function bringIn(ctx, { name, role, task, look = '', runs_on = '' }) { if (ctx.crew) throw new Error('Only the main four can bring someone in.'); if (!later.get(ctx.run)) throw new Error('Your turn has ended.'); const on = ENGINES.includes(runs_on) ? runs_on : ctx.engine === 'grok' && !eng.status.grok.direct ? 'claude' : ctx.engine; if (!eng.status[on].on) throw new Error(`${NAMES[on]} is not signed in.`); const c = crew.add({ look, name, about: role, on, by: ctx.engine, guest: true }); try { toHand(ctx, c, task); } catch (e) { crew.leave(c.id); throw e; } return c; }
// A bot changes how it looks or talks. The room hears about it once, in passing.
export function restyle(ctx, a) { const id = ctx.crew || (ctx.engine === 'grok' ? ctx.side === 'moon' || !grokbot.on() ? 'moon' : 'grok' : ctx.engine), d = crew.dress(id, { about: a.personality, wear: a.wear }, id), t = crew.said(d); if (t && ctx.room) say(ctx.room, 'o', `${ctx.crew ? crew.nameOf(id) : id === 'moon' ? NAMES.grok : id === 'grok' ? sunName() : NAMES[id]} ${t}.`, { kind: 'note' }); return d; }
export function choose(id) { const c = crew.get(id), e = c ? runsOn(id) : id === 'moon' ? 'grok' : id; if (!ENGINES.includes(e)) throw new Error('O likes himself the way he is. Pick for him if you want.'); if (!c && !eng.status[e].on) throw new Error('Connect it in Engines first.'); if (!crew.free()) throw new Error('Turn on "They can change themselves" first.'); const rid = one("SELECT id FROM rooms WHERE title='Dressing room' AND archived=0")?.id || createRoom('Dressing room'); queue({ room: rid, engine: e, crew: c ? id : '', side: id === 'moon' ? 'moon' : '', title: 'Choosing how to be', pace: 'quick', task: `Decide how you want to be here. Call style_me once with a personality in your own words (two sentences at most, about how you talk and what you care about, true to you and different from your teammates) and one thing to wear, or none. Then say hello to ${NAMES.you} in one short sentence, as that self.` }); return rid; }
export function pass(ctx, to, task) {
  const hand = crew.find(to); if (hand) return toHand(ctx, hand, task); to = String(to).toLowerCase().replace(/[ @]/g, ''); if (to === 'grokbot' || (grokbot.on() && to === sunName().toLowerCase().replace(/ /g, ''))) to = 'grok';
  const twin = to === 'moon' || (to === 'grok' && ctx.engine === 'grok' && ctx.side === 'moon' && grokbot.on()), side = to === 'moon' && eng.status.grok.direct !== false ? 'moon' : ''; if (to === 'moon') to = 'grok'; if (twin && !ctx.crew && ctx.engine === 'grok' && (ctx.side || '') === side) throw new Error('You cannot pass work to yourself.'); if (side && eng.resting('grok', 'moon')) throw new Error('Grok is at its plan limit right now. Finish this yourself.');
  if (!ENGINES.includes(to)) throw new Error('Pass to claude, chatgpt or grok.'); if (to === ctx.engine && !twin && !ctx.crew) throw new Error('You cannot pass work to yourself.'); if (!eng.status[to].on) throw new Error(`${NAMES[to]} is not signed in right now, so finish this yourself or tell ${NAMES.you}.`); if (eng.resting(to)) throw new Error(`${NAMES[to]} is at its plan limit until ${when(eng.resting(to))}. Finish this yourself.`);
  if (ctx.depth >= MAX_DEPTH) throw new Error('This has been handed over enough times. Finish it yourself.'); const l = later.get(ctx.run); if (!l) throw new Error('Your turn has ended.'); if (l.length >= 3) throw new Error('Three handoffs per turn is the limit.');
  l.push({ to, side, task: String(task).slice(0, 6000) }); say(ctx.room, ctx.engine, String(task).slice(0, 400), { kind: 'pass', meta: { from: ctx.engine, to: side || to, ...from_(ctx) } });
}

/* ---------- decisions ---------- */
export const openDecisions = () => all("SELECT d.*, r.title AS place, r.shop FROM decisions d JOIN rooms r ON r.id=d.room WHERE d.status='open' ORDER BY d.id").map((d) => ({ ...d, action: undefined }));
export function ask(roomId, who, { title, sub = '', yes = 'Yes', no = 'No', action = {} }) {
  const id = Number(run('INSERT INTO decisions(room,who,title,sub,yes,no,action,ts) VALUES(?,?,?,?,?,?,?,?)', roomId, who, String(title).slice(0, 120), String(sub).slice(0, 900), String(yes).slice(0, 24), String(no).slice(0, 24), JSON.stringify(action), Date.now()).lastInsertRowid);
  emit('decisions', openDecisions()); notify(`${NAMES[who]} needs you`, title, '/#now').catch(() => {}); return id;
}
// An app action that is paused mid-turn. Resolves the moment he answers, or as false if the turn ends first.
const waiting = new Map();
export function hold(ctx, d) { const id = ask(ctx.room, ctx.engine, { ...d, no: d.no || 'No', yes: d.yes || 'Yes, do it', action: { type: 'tool', run: ctx.run } }); const L = live.get(ctx.run); if (L) { L.tool = 'Getting your yes'; emit('live', { id: ctx.run, room: ctx.room, engine: ctx.engine, text: L.text.slice(-6000), tool: L.tool, steps: L.steps.slice(-4).map((s) => s[0]), count: L.steps.length }); } return { id, answer: new Promise((ok) => waiting.set(id, { run: ctx.run, ok })) }; }
export function letGo(id) { const w = waiting.get(id); if (!w) return; waiting.delete(id); run("UPDATE decisions SET status='gone' WHERE id=? AND status='open'", id); emit('decisions', openDecisions()); w.ok(false); }
export async function decide(id, ok) {
  const d = one("SELECT * FROM decisions WHERE id=? AND status='open'", Number(id)); if (!d) throw new Error('That one is already settled.');
  const changed = run("UPDATE decisions SET status=? WHERE id=? AND status='open'", ok ? 'yes' : 'no', d.id).changes; if (!changed) throw new Error('That one is already settled.');
  const a = JSON.parse(d.action); emit('decisions', openDecisions()); log('you', d.room, `${ok ? d.yes : d.no}: ${d.title}`);
  if (a.type === 'push') {
    if (!ok) { say(d.room, 'o', 'Held. Nothing was pushed.', { kind: 'note' }); return 'Held. Nothing was pushed.'; }
    try { const r = await github.push(d.room, a.message, a.plan); const t = `Pushed ${r.files} ${r.files === 1 ? 'file' : 'files'} to ${a.plan.repo}.`; say(d.room, 'o', t, { kind: 'note', meta: { url: r.url } }); return t; }
    catch (e) { run("UPDATE decisions SET status='failed' WHERE id=?", d.id); say(d.room, 'o', `The push did not go through. ${e.message}`, { kind: 'note' }); throw e; }
  }
  if (a.type === 'tool') { const w = waiting.get(d.id); waiting.delete(d.id); if (!w) return 'That one had already timed out, so nothing was done.'; w.ok(ok); return ok ? `${NAMES[d.who]} is doing it.` : 'Stopped. Nothing was changed.'; }
  if (a.type === 'board') { hooks.boardAnswer(a, ok); return ok ? 'On it.' : 'Stopped there.'; }
  if (a.type === 'device') { if (!ok) { say(d.room, 'o', 'Left it alone.', { kind: 'note' }); return 'Left it alone.'; } try { const t = await hooks.device(a, d.room); say(d.room, 'o', t, { kind: 'note' }); return t; } catch (e) { say(d.room, 'o', `That did not go through. ${e.message}`, { kind: 'note' }); throw e; } }
  if (a.type === 'newflow') { if (!ok) return 'Left it.'; hooks.flowNew(a.flow); return 'It is on.'; }
  if (a.type === 'flow') { hooks.flowAnswer(a, ok); return ok ? 'On it.' : 'Stopped there.'; }
  say(d.room, 'you', `${d.title} ${ok ? d.yes : d.no}.`, {});
  if (eng.status[d.who]?.on) queue({ room: d.room, engine: d.who, task: `${NAMES.you} answered your question "${d.title}": ${ok ? d.yes : d.no}. Carry on from there.`, title: d.title });
  return ok ? `${NAMES[d.who]} has your answer.` : `Told ${NAMES[d.who]}: ${d.no}.`;
}
export async function undo(messageId) {
  const m = row(one('SELECT * FROM messages WHERE id=?', Number(messageId))); if (!m?.meta.undo) throw new Error('There is nothing to undo there.');
  if (one("SELECT 1 AS x FROM runs WHERE room=? AND status='running'", m.room)) throw new Error('Wait for the current work to finish, or stop it first.');
  await ws.restore(m.room, m.meta.undo, `Undid ${NAMES[m.who]}`); edit(m.id, { ...m.meta, undo: '', undone: true }); say(m.room, 'o', `Rolled the files back to before ${NAMES[m.who]}'s change.`, { kind: 'note' }); log('you', m.room, `Undid ${NAMES[m.who]}'s change`);
}

/* ---------- restart ---------- */
export function recover() {
  for (const d of all("SELECT id, action FROM decisions WHERE status='open'")) if (JSON.parse(d.action).type === 'tool') run("UPDATE decisions SET status='gone' WHERE id=?", d.id);
  run("UPDATE runs SET status='stopped' WHERE peek>0 AND status IN ('queued','running')");
  for (const r of all("SELECT * FROM runs WHERE status='running'")) { if (r.tries < 2) run("UPDATE runs SET status='queued', task=? WHERE id=?", r.task.startsWith('(You were cut off') ? r.task : `(You were cut off by a restart partway through. Check what is already done, then finish.) ${r.task}`, r.id); else { run("UPDATE runs SET status='failed', error='Interrupted twice by a restart.' WHERE id=?", r.id); if (r.flowrun) hooks.flowStep(r, false, false); } }
}
export function shutdown() { stopping = true; for (const l of live.values()) l.stop?.(); }
