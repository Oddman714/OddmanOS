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

export const tokens = new Map();          // run token -> { run, room, engine }
const live = new Map();                   // run id -> { stop, text, tool }
const later = new Map();                  // run id -> handoffs to start when it ends
const MAX_DEPTH = 6;

/* ---------- messages ---------- */
const row = (m) => m && ({ ...m, meta: JSON.parse(m.meta) });
export function say(room, who, text, { kind = 'chat', meta = {} } = {}) {
  const ts = Date.now(), r = run('INSERT INTO messages(room,who,kind,text,meta,ts) VALUES(?,?,?,?,?,?)', room, who, kind, text, JSON.stringify(meta), ts), id = Number(r.lastInsertRowid);
  run('UPDATE rooms SET updated=? WHERE id=?', ts, room);
  if (kind === 'chat' && text.length > 12) index('message', id, who, one('SELECT title FROM rooms WHERE id=?', room).title, `${NAMES[who] || who}: ${text}`);
  const m = { id, room, who, kind, text, meta, ts }; emit('message', m); return m;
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
  const on = ENGINES.filter((e) => eng.status[e].on); if (!on.length) return null;
  const score = Object.fromEntries(on.map((e) => [e, (text.match(new RegExp(FIT[e].source, 'gi')) || []).length]));
  const best = [...on].sort((a, b) => score[b] - score[a])[0]; if (score[best] > 0) return best;
  const last = one("SELECT who FROM messages WHERE room=? AND kind='chat' AND who IN ('claude','chatgpt','grok') ORDER BY id DESC LIMIT 1", roomId)?.who;
  return on.includes(last) ? last : on[0];
}
const MENTION = { claude: 'claude', chatgpt: 'chatgpt', gpt: 'chatgpt', chat: 'chatgpt', grok: 'grok' };
export function send(roomId, { text = '', to = 'o', model = '', files = [], voice = false } = {}) {
  const r = room(roomId); text = String(text).trim().slice(0, 40000);
  files = files.filter((f) => typeof f === 'string').slice(0, 10).map((f) => path.relative(fs.realpathSync(ws.ensure(roomId)), ws.safe(roomId, f)));
  if (!text && !files.length) throw new Error('Type something first.');
  const m = say(roomId, 'you', text, { meta: { files, to } });
  const at = [...new Set([...text.matchAll(/(?:^|\s)@(claude|chatgpt|gpt|chat|grok|all|everyone)\b/gi)].map((x) => x[1].toLowerCase()))];
  let who = at.some((x) => x === 'all' || x === 'everyone') ? ENGINES : at.map((x) => MENTION[x]);
  const auto = !who.length && to === 'o';
  if (!who.length) who = to === 'all' ? ENGINES : ENGINES.includes(to) ? [to] : [pick(text, roomId)];
  const all3 = who.length > 1; if (all3) who = who.filter((e) => eng.status[e].on);
  if (!who.length || !who[0]) { say(roomId, 'o', 'Nobody is signed in yet. Open Engines and connect one, then send that again.', { kind: 'note' }); return m; }
  if (!all3 && !eng.status[who[0]].on) { say(roomId, 'o', `${NAMES[who[0]]} is not signed in yet. Connect it in Engines, or pick someone else.`, { kind: 'note' }); return m; }
  who.forEach((e, i) => queue({ room: roomId, engine: e, model: who.length === 1 ? model : '', task: text || 'Look at the files I just added.', files, auto, voice, title: text.slice(0, 80) || 'Look at files', group: all3 && i > 0 }));
  if (/^New (room|chat)$/.test(r.title) && text) { run('UPDATE rooms SET title=? WHERE id=?', text.replace(/\s+/g, ' ').slice(0, 34), roomId); emit('refresh', 'rooms'); }
  return m;
}

/* ---------- queue ---------- */
export function queue({ room: roomId, engine, model = '', task, title = '', depth = 0, auto = false, voice = false, flowrun = '', step = 0, files = [], group = false, review = 0 }) {
  const id = uid(12); if (group) task += '\n\n(Everyone was asked. Build on or disagree with what your teammates already said above, and do not repeat them.)';
  run("INSERT INTO runs(id,room,engine,model,task,title,status,depth,auto,voice,flowrun,step,files,created,review) VALUES(?,?,?,?,?,?,'queued',?,?,?,?,?,?,?,?)", id, roomId, engine, model, task, title || task.slice(0, 80), depth, +auto, +voice, flowrun, step, JSON.stringify(files), Date.now(), +!!review);
  emit('runs', running()); setImmediate(pump); return id;
}
export const running = () => all("SELECT r.id, r.room, r.engine, r.title, r.status, r.started, m.title AS place FROM runs r JOIN rooms m ON m.id=r.room WHERE r.status IN ('queued','running') ORDER BY r.created").map((r) => ({ ...r, text: live.get(r.id)?.text || '', tool: live.get(r.id)?.tool || '', steps: live.get(r.id)?.steps?.slice(-4).map((s) => s[0]) || [], count: live.get(r.id)?.steps?.length || 0, secs: r.started ? Math.round((Date.now() - r.started) / 1000) : 0 }));
let stopping = false;
export function pump() {
  if (stopping) return;
  const busy = all("SELECT room, engine FROM runs WHERE status='running'"), rooms = new Set(busy.map((b) => b.room)), cap = Number(process.env.MAX_PARALLEL || 3); let n = busy.length;
  for (const r of all("SELECT * FROM runs WHERE status='queued' ORDER BY created, rowid")) { if (n >= cap) break; if (rooms.has(r.room)) continue; rooms.add(r.room); n++; start(r).catch((e) => { console.error('run failed', e); finish(r, { error: e.message }); }); }
}
function brief(r, seen, fresh) {
  const rows = all("SELECT * FROM messages WHERE room=? AND id>? AND kind IN ('chat','pass','file','note') ORDER BY id DESC LIMIT ?", r.room, seen, fresh ? 30 : 40).reverse().map(row).filter((m) => m.who !== r.engine || fresh);
  const talk = rows.map((m) => `[${NAMES[m.who] || m.who}] ${m.kind === 'file' ? `shared ${m.meta.path}${m.text ? ': ' + m.text : ''}` : m.text.slice(0, 3000)}${m.meta.files?.length ? ` (files: ${m.meta.files.join(', ')})` : ''}`).join('\n').slice(-16000);
  const mem = all("SELECT text, room FROM memories WHERE room='' OR room=? ORDER BY (room<>'') DESC, id DESC LIMIT 60", r.room), hits = search(r.task, { limit: 5 }).filter((h) => h.kind === 'chat' || h.kind === 'memory');
  const known = [...new Set([...hits.filter((h) => h.kind === 'memory').map((h) => one('SELECT text FROM memories WHERE id=?', Number(h.ref))?.text).filter(Boolean), ...mem.map((m) => m.text)])].join('\n- ').slice(0, 4500);
  const old = hits.filter((h) => h.kind === 'chat').map((h) => `- "${h.title}" (${h.source}, id ${h.ref})`).join('\n'), files = ws.list(r.room, 40).map((f) => f.path).join(', ').slice(0, 1800), R = one('SELECT * FROM rooms WHERE id=?', r.room), house = hooks.rules();
  return [`Project room: ${R.title}${R.repo ? `. Linked GitHub repo: ${R.repo} (${R.branch})` : ''}. Now: ${new Date().toLocaleString('en-US', { timeZone: kv.get('tz', 'America/New_York'), dateStyle: 'full', timeStyle: 'short' })}.`,
    house.length && `House rules ${NAMES.you} approved, follow these:\n- ${house.join('\n- ')}`, known && `What the team remembers:\n- ${known}`, old && `Past chats that may help (open with library_open):\n${old}`, files && `Files here, newest first: ${files}`, talk && `${fresh ? 'The conversation so far' : 'New since your last turn'}:\n${talk}`,
    `Your task now: ${r.task}`, r.voice ? 'This is a live voice call. Answer in one or two short spoken sentences, with no lists, links or code.' : ''].filter(Boolean).join('\n\n');
}
async function start(r) {
  run("UPDATE runs SET status='running', started=?, tries=tries+1 WHERE id=?", Date.now(), r.id);
  const t0 = Date.now(), cwd = ws.ensure(r.room), token = uid(24); live.set(r.id, { text: '', tool: '', stop: null, steps: [] }); tokens.set(token, { run: r.id, room: r.room, engine: r.engine, depth: r.depth, review: !!r.review }); later.set(r.id, []);
  emit('runs', running());
  const before = await ws.snapshot(r.room, `Before ${NAMES[r.engine]}`); run('UPDATE runs SET snap=? WHERE id=?', before, r.id);
  let ses = one('SELECT * FROM sessions WHERE room=? AND engine=?', r.room, r.engine), out;
  const top = one('SELECT max(id) AS m FROM messages WHERE room=?', r.room).m || 0, images = JSON.parse(r.files).filter((f) => /\.(png|jpe?g|webp|gif)$/i.test(f)).map((f) => path.join(cwd, f));
  for (let k = 0; k < 2; k++) {
    if (live.get(r.id)?.cancel) { out = { stopped: true }; break; }
    let last = 0; const L = live.get(r.id), beat = (f) => { const n = Date.now(); if (f || n - last > 90) { last = n; emit('live', { id: r.id, room: r.room, engine: r.engine, text: L.text.slice(-6000), tool: L.tool, steps: L.steps.slice(-4).map((s) => s[0]), count: L.steps.length }); } };
    const h = eng.turn(r.engine, { id: r.id, prompt: brief(r, ses?.seen || 0, !ses), model: r.model, sid: ses?.sid, cwd, images, token }, { text: (t) => { L.text = t; L.tool = ''; beat(); }, tool: (t) => { L.tool = t; const p = L.steps[L.steps.length - 1]; if (p?.[0] === t) p[2]++; else if (L.steps.length < 200) L.steps.push([t, Date.now(), 1]); beat(true); }, limit: (i) => { if (i) { eng.status[r.engine].limit = { status: i.status, resets: i.resetsAt || 0, type: i.rateLimitType || '', used: i.utilization ?? null }; emit('refresh', 'engines'); } } });
    L.stop = h.stop; if (L.cancel) h.stop(); out = await h.done;
    if (out.lost && ses) { run('DELETE FROM sessions WHERE room=? AND engine=?', r.room, r.engine); ses = null; L.text = ''; continue; }
    break;
  }
  tokens.delete(token);
  if (out.sid && !out.lost) run('INSERT INTO sessions(room,engine,sid,seen) VALUES(?,?,?,?) ON CONFLICT(room,engine) DO UPDATE SET sid=excluded.sid, seen=excluded.seen', r.room, r.engine, out.sid, out.error && !out.text ? ses?.seen || 0 : top);
  for (const f of eng.strays(r.engine, t0)) { try { const b = fs.readFileSync(f); if (!ws.list(r.room, 400).some((x) => x.size === b.length && x.ts >= t0 - 1000 && fs.readFileSync(ws.safe(r.room, x.path)).equals(b))) ws.put(r.room, ws.unique(r.room, path.join('art', path.basename(f))), b); } catch (e) { console.error('art', e.message); } }
  const after = await ws.snapshot(r.room, `${NAMES[r.engine]}: ${r.title}`), diff = await ws.changed(r.room, before, after);
  finish(r, out, { before, after, diff });
}
const MEDIA = /\.(png|jpe?g|webp|gif|svg|mp4|webm|mp3|wav|html?|pdf|md|csv|zip|xlsx|docx|pptx)$/i;
function finish(r, out = {}, { before = '', after = '', diff = [] } = {}) {
  if (stopping) return; // a restart picks this run back up
  const passes = later.get(r.id) || [], end = Date.now(), trail = live.get(r.id)?.steps || [], t0 = one('SELECT started FROM runs WHERE id=?', r.id)?.started; live.delete(r.id); later.delete(r.id); for (const [k, w] of waiting) if (w.run === r.id) letGo(k);
  const ok = !out.error && !out.stopped, text = (out.text || '').trim();
  run('UPDATE runs SET status=?, error=?, ended=? WHERE id=?', out.stopped ? 'stopped' : ok ? 'done' : 'failed', out.error || '', Date.now(), r.id);
  const made = diff.filter((d) => d.how !== 'D' && !d.path.startsWith('uploads/')), meta = { run: r.id, ...(diff.length ? { changed: diff.length, undo: before } : {}), ...(r.voice ? { voice: true } : {}), ...(trail.length ? { steps: trail.slice(-40).map((s, i, a) => [s[0], Math.max(0, Math.round(((a[i + 1]?.[1] || end) - s[1]) / 1000)), s[2]]), count: trail.length, secs: Math.max(1, Math.round((end - (t0 || trail[0][1])) / 1000)) } : {}) };
  if (text) say(r.room, r.engine, text, { meta }); else if (ok && diff.length) say(r.room, r.engine, 'Done.', { meta });
  for (const f of made.filter((d) => MEDIA.test(d.path)).slice(0, 6)) say(r.room, r.engine, '', { kind: 'file', meta: { path: f.path, isNew: f.how === 'A' } });
  log(r.engine, r.room, out.stopped ? `Stopped: ${r.title}` : ok ? `Finished: ${r.title}${diff.length ? ` (${diff.length} files)` : ''}` : `Hit a problem: ${out.error}`);
  let moved = false;
  if (!ok && !out.stopped) {
    if (out.auth) { eng.status[r.engine].on = false; eng.check(r.engine).then(() => emit('refresh', 'engines')); }
    const next = out.limit || out.auth ? ENGINES.find((e) => e !== r.engine && eng.status[e].on && !one("SELECT 1 AS x FROM runs WHERE room=? AND engine=? AND task=? AND status='failed' AND ended>?", r.room, e, r.task, Date.now() - 36e5)) : null;
    if (next && (r.auto || r.flowrun || r.depth)) { say(r.room, 'o', `${NAMES[r.engine]} ${out.limit ? 'hit its plan limit' : 'needs signing in again'}, so ${NAMES[next]} is taking over.`, { kind: 'note' }); queue({ room: r.room, engine: next, task: r.task, title: r.title, depth: r.depth, auto: true, voice: !!r.voice, flowrun: r.flowrun, step: r.step, files: JSON.parse(r.files), review: r.review }); moved = true; }
    else say(r.room, 'o', out.limit ? `${NAMES[r.engine]} hit its plan limit. Try again later, or hand this to someone else.` : out.auth ? `${NAMES[r.engine]} needs you to sign in again. Open Engines.` : `${NAMES[r.engine]} ran into a problem: ${out.error.slice(0, 280)}`, { kind: 'note', meta: { retry: r.id } });
  }
  if (ok) for (const p of passes) queue({ room: r.room, engine: p.to, task: p.task, title: p.task.slice(0, 80), depth: r.depth + 1, auto: true, voice: !!r.voice, flowrun: r.flowrun, step: r.step });
  emit('ended', { id: r.id, room: r.room, engine: r.engine, ok }); emit('runs', running());
  if (r.flowrun && !moved && !(ok && passes.length)) hooks.flowStep(r, ok, out.stopped);
  const idle = !one("SELECT 1 AS x FROM runs WHERE room=? AND status IN ('queued','running')", r.room);
  if (r.review && !moved) hooks.reviewDone(r, ok);
  if (idle && !r.review && !r.flowrun && !r.voice && !out.stopped && !hooks.watching()) notify(`${NAMES[r.engine]} in ${one('SELECT title FROM rooms WHERE id=?', r.room).title}`, ok ? text || 'Finished.' : 'Needs a look.', `/#room-${r.room}`).catch(() => {});
  setImmediate(pump);
}
export const hooks = { flowStep() {}, watching: () => false, rules: () => [], reviewDone() {} };
export function stop(id) { const r = one('SELECT * FROM runs WHERE id=?', String(id)); if (!r) return; if (r.status === 'queued') { finish(r, { stopped: true }); return; } const l = live.get(id); if (l) { l.cancel = true; l.stop?.(); } }
export function retry(id) { const r = one("SELECT * FROM runs WHERE id=? AND status IN ('failed','stopped')", String(id)); if (!r) throw new Error('That one is not waiting for a retry.'); return queue({ room: r.room, engine: r.engine, model: r.model, task: r.task, title: r.title, depth: r.depth, auto: !!r.auto, files: JSON.parse(r.files), review: r.review }); }
export function pass(ctx, to, task) {
  if (!ENGINES.includes(to)) throw new Error('Pass to claude, chatgpt or grok.'); if (to === ctx.engine) throw new Error('You cannot pass work to yourself.'); if (!eng.status[to].on) throw new Error(`${NAMES[to]} is not signed in right now, so finish this yourself or tell ${NAMES.you}.`);
  if (ctx.depth >= MAX_DEPTH) throw new Error('This has been handed over enough times. Finish it yourself.'); const l = later.get(ctx.run); if (!l) throw new Error('Your turn has ended.'); if (l.length >= 3) throw new Error('Three handoffs per turn is the limit.');
  l.push({ to, task: String(task).slice(0, 6000) }); say(ctx.room, ctx.engine, String(task).slice(0, 400), { kind: 'pass', meta: { from: ctx.engine, to } });
}

/* ---------- decisions ---------- */
export const openDecisions = () => all("SELECT d.*, r.title AS place FROM decisions d JOIN rooms r ON r.id=d.room WHERE d.status='open' ORDER BY d.id").map((d) => ({ ...d, action: undefined }));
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
  for (const r of all("SELECT * FROM runs WHERE status='running'")) { if (r.tries < 2) run("UPDATE runs SET status='queued', task=? WHERE id=?", r.task.startsWith('(You were cut off') ? r.task : `(You were cut off by a restart partway through. Check what is already done, then finish.) ${r.task}`, r.id); else { run("UPDATE runs SET status='failed', error='Interrupted twice by a restart.' WHERE id=?", r.id); if (r.flowrun) hooks.flowStep(r, false, false); } }
}
export function shutdown() { stopping = true; for (const l of live.values()) l.stop?.(); }
