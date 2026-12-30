// Notices when something is wrong, so he does not have to. Where each message is, what went wrong on his phone, a real daily check of every bot, and backups that make themselves.
// Nothing here keeps what anyone wrote: only times, names, states and cleaned-up error lines.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { all, one, run, db, kv, uid, log } from './db.js';
import { DATA, dirs, ENGINES, NAMES } from './config.js';
import { emit } from './bus.js';
import * as eng from './engines.js';
import * as brain from './brain.js';
import * as crew from './crew.js';
import * as grokbot from './grokbot.js';
import * as backup from './backup.js';
import * as shop from './shop.js';
import * as push from './push.js';
import { clock } from './flows.js';
import * as tidy from './tidy.js';

db.exec(`CREATE TABLE IF NOT EXISTS hops(run TEXT NOT NULL, step TEXT NOT NULL, ts INTEGER NOT NULL, note TEXT DEFAULT '', PRIMARY KEY(run, step));
CREATE TABLE IF NOT EXISTS issues(k TEXT PRIMARY KEY, title TEXT NOT NULL, note TEXT DEFAULT '', room TEXT DEFAULT '', level TEXT NOT NULL, state TEXT NOT NULL, n INTEGER DEFAULT 1, first INTEGER, last INTEGER, told INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS phone(id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER NOT NULL, kind TEXT NOT NULL, what TEXT NOT NULL, view TEXT DEFAULT '', v TEXT DEFAULT '', n INTEGER DEFAULT 1);`);
const MIN = 6e4, HR = 36e5, DAY = 864e5, me = NAMES.you, cut = (s, n) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t; };
// Error lines can carry a piece of a message, a link or a key. Those parts never get in.
export const clean = (s, n = 200) => cut(String(s ?? '').replace(/\b(?:https?|wss?):\/\/[^\s"')]+/gi, 'a link').replace(/"[^"]*"|“[^”]*”|`[^`]*`|(?<![\p{L}])'[^']*'(?![\p{L}])/gu, '…').replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, 'an address').replace(/\b[\w-]{20,}\b/g, '…').replace(/\d{5,}/g, '…'), n);
export const io = { bot: (k, ...a) => grokbot.of(k).turn(...a), turn: (...a) => eng.turn(...a), notify: (...a) => push.notify(...a), again: 5 * MIN, calm: 90, wait: 240e3, fetch: (...a) => fetch(...a) };

/* ---------- where a message is ---------- */
const hop = (id, step, note = '') => run('INSERT INTO hops(run,step,ts,note) VALUES(?,?,?,?) ON CONFLICT(run,step) DO NOTHING', String(id), step, Date.now(), note), hops = (id) => Object.fromEntries(all('SELECT step, ts, note FROM hops WHERE run=?', String(id)).map((h) => [h.step, h]));
grokbot.io.hop = (ctx, step) => { if (!ctx.run) return; hop(ctx.run, step); const r = one('SELECT chain, room FROM runs WHERE id=?', ctx.run); if (r?.chain) emit('trail', { room: r.room, msg: r.chain }); };
// The phone says when he pressed send and how many tries it took.
export function sent(m, at, tries) { const t = Number(at) || 0; if (!m?.id || !t || t > Date.now() + 5 * MIN || t < Date.now() - 7 * DAY || hops('m' + m.id).sent) return; run('INSERT INTO hops(run,step,ts,note) VALUES(?,?,?,?) ON CONFLICT(run,step) DO NOTHING', 'm' + m.id, 'sent', Math.min(t, m.ts), String(Math.max(0, Math.min(99, +tries || 0)))); }
const faceOf = (r) => r.crew || (brain.moonRun(r) ? 'moon' : r.engine), whoIs = (r) => r.crew ? crew.nameOf(r.crew) : r.engine === 'grok' && !brain.moonRun(r) ? grokbot.name() || 'Grok Bot' : NAMES[r.engine], byBot = (r) => r.crew ? crew.isBot(r.crew) : r.engine === 'grok' && !brain.moonRun(r);
const QUEUE = 2 * MIN, OPEN = 90e3, SILENT = 15 * MIN, BOT_SILENT = 20 * MIN;
// One run's place on the road, and whether it has been standing still for too long.
function leg(r, now = Date.now()) {
  const h = hops(r.id), bot = byBot(r) || !!(h.woken || h.line), L = brain.watching(r.id), out = { id: r.id, face: faceOf(r), name: whoIs(r), queued: r.created, started: r.started || 0, reached: h.line?.ts || h.woken?.ts || 0, opened: h.opened?.ts || 0, ended: r.ended || 0, bot, state: '', stuck: false };
  if (r.status === 'done') out.state = 'answered'; else if (r.status === 'failed') { out.state = 'failed'; out.why = clean(r.error, 140); } else if (r.status === 'stopped') out.state = 'stopped';
  else if (r.status === 'queued') { out.state = 'waiting'; out.stuck = now - r.created > QUEUE && !one("SELECT 1 AS x FROM runs WHERE room=? AND status='running'", r.room) && !eng.resting(r.engine, brain.moonRun(r) ? 'moon' : ''); }
  else { const quiet = now - (L?.at || r.started || now); if (bot && !out.opened) { out.state = out.reached ? 'delivered' : 'calling'; out.stuck = !!out.reached && now - out.reached > OPEN; } else { out.state = bot ? 'opened' : 'working'; out.stuck = quiet > (bot ? BOT_SILENT : SILENT); } }
  return out;
}
export function receipt(id) {
  const m = one("SELECT id, room, who, ts, meta FROM messages WHERE id=? AND who='you'", Number(id) || 0); if (!m) return null; const h = hops('m' + m.id), legs = all('SELECT * FROM runs WHERE chain=? AND peek=0 AND depth=0 ORDER BY created', m.id).map((r) => leg(r));
  const said = !legs.length && !!one("SELECT 1 AS x FROM messages WHERE room=? AND id>? AND who='o' AND ts<?", m.room, m.id, m.ts + MIN), lost = !legs.length && !said && Date.now() - m.ts > MIN;
  return { msg: m.id, room: m.room, sent: h.sent?.ts || 0, tries: +(h.sent?.note || 0), got: m.ts, legs, told: said, lost, stuck: lost || legs.some((l) => l.stuck) };
}

/* ---------- things that need a look ---------- */
// hard: he hears about it. soft: it waits on the Health page. todo: something for him to do when it suits.
export function trouble(k, { title, note = '', room = '', level = 'soft' }) {
  const o = one('SELECT * FROM issues WHERE k=?', k), t = Date.now(), again = o?.state === 'open'; run("INSERT INTO issues(k,title,note,room,level,state,n,first,last) VALUES(?,?,?,?,?,'open',1,?,?) ON CONFLICT(k) DO UPDATE SET title=excluded.title, note=excluded.note, room=excluded.room, level=excluded.level, state='open', n=CASE WHEN issues.state='open' THEN issues.n ELSE issues.n+1 END, first=CASE WHEN issues.state='open' THEN issues.first ELSE excluded.first END, last=excluded.last", k, title, note, room, level, t, t);
  if (again) return false; log('o', room, `Noticed: ${title}`); emit('refresh', 'watch'); if (level === 'hard' && t - (o?.told || 0) > 6 * HR) { run('UPDATE issues SET told=? WHERE k=?', t, k); Promise.resolve(io.notify(title, note, '/#health')).catch(() => {}); } return true;
}
export function fixed(k) { const o = one("SELECT * FROM issues WHERE k=? AND state='open'", k); if (!o) return false; run("UPDATE issues SET state='fixed', last=? WHERE k=?", Date.now(), k); if (o.level !== 'todo') log('o', o.room, `Working again: ${o.title}`); emit('refresh', 'watch'); return true; }
export const open = () => all("SELECT k, title, note, room, level, n, first, last FROM issues WHERE state='open' ORDER BY CASE level WHEN 'hard' THEN 0 WHEN 'soft' THEN 1 ELSE 2 END, last DESC LIMIT 30");
export const hide = (k) => { run("UPDATE issues SET state='seen', last=? WHERE k=?", Date.now(), String(k)); emit('refresh', 'watch'); return {}; };
// Goes over everything that is on its way. What it can put right by itself, it does.
export function look() {
  const now = Date.now(), roomName = (id) => cut(one('SELECT title FROM rooms WHERE id=?', id)?.title || 'a room', 40), here = new Set();
  const flag = (k, x) => { here.add(k); trouble(k, x); };
  if (all("SELECT * FROM runs WHERE status='queued' AND created<?", now - MIN).some((r) => leg(r, now + MIN).stuck)) brain.pump(); // a queue that forgot itself
  for (const r of all("SELECT r.* FROM runs r JOIN rooms m ON m.id=r.room WHERE r.status IN ('queued','running') AND r.peek=0 AND m.shop=0")) { const l = leg(r, now); if (!l.stuck) continue; flag('run:' + r.id, { title: l.state === 'waiting' ? `A message is waiting for ${l.name}` : l.state === 'delivered' ? `${l.name} has not opened a message` : `${l.name} went quiet`, note: `In ${roomName(r.room)}. ${l.state === 'waiting' ? 'It has not started.' : l.state === 'delivered' ? 'It was delivered, but nobody opened it. Look in the Grok Bot app for a card to approve.' : 'It started and then stopped showing signs of life.'}`, room: r.room, level: r.chain ? 'hard' : 'soft' }); }
  for (const m of all("SELECT m.id, m.room FROM messages m JOIN rooms r ON r.id=m.room WHERE m.who='you' AND m.kind='chat' AND m.ts>? AND m.ts<? AND r.shop=0 AND r.archived=0 AND NOT EXISTS(SELECT 1 FROM runs u WHERE u.chain=m.id) AND NOT EXISTS(SELECT 1 FROM messages o WHERE o.room=m.room AND o.id>m.id AND o.ts<m.ts+60000 AND o.who='o')", Math.max(now - DAY, kv.get('watch.since', now)), now - 90e3)) flag('msg:' + m.id, { title: 'A message went nowhere', note: `In ${roomName(m.room)}. It arrived, but nobody was asked to answer it. Send it again.`, room: m.room, level: 'hard' });
  // Two real failures in a row on the same bot means the connection, not the question.
  for (const e of ENGINES) { const l = all("SELECT status, error, ended FROM runs WHERE engine=? AND crew='' AND peek=0 AND status IN ('done','failed') AND ended>? ORDER BY ended DESC LIMIT 2", e, now - 3 * HR); if (l.length === 2 && l.every((x) => x.status === 'failed') && !eng.resting(e, 'moon')) flag('engine:' + e, { title: `${NAMES[e]} keeps failing`, note: `Twice in a row: ${clean(l[0].error, 120) || 'no reason given'}`, level: 'hard' }); }
  { const { free, total } = tidy.io.space(), d = tidy.lasts(); if (free < 500e6 || free < total * .07) flag('disk', { title: 'The server is almost full', note: `${tidy.say(free)} left. Open Storage to see what can go, or make the volume bigger in Railway.`, level: 'hard' }); else if (d && d < 21) flag('disk', { title: `The server is full in about ${d} days`, note: `At the pace of the last weeks. ${tidy.say(free)} left now. Storage shows what can go.`, level: 'soft' }); }
  // Something went out or got booked and no yes of his is on record. Grok Bots post with their own tools, so this app cannot stop them, but it can tell him at once.
  for (const p of all("SELECT p.id, p.title, p.room, p.place, p.state, s.ts FROM posts p JOIN post_steps s ON s.post=p.id AND s.state=p.state WHERE p.state IN ('booked','live') AND s.ts>? AND NOT EXISTS(SELECT 1 FROM post_steps y WHERE y.post=p.id AND y.state='approved')", Math.max(now - 3 * DAY, kv.get('posts.since', now)))) if (one('SELECT state FROM issues WHERE k=?', 'post:' + p.id)?.state !== 'seen') trouble('post:' + p.id, { title: `${p.state === 'live' ? 'Posted' : 'Booked'} without your yes`, note: `${cut(p.title, 60)}${p.place ? `, ${cut(p.place, 40)}` : ''}. There is no approval from you on the card. If you said yes in the chat, hide this.`, room: p.room, level: 'hard' });
  for (const i of all("SELECT k FROM issues WHERE state='open' AND k LIKE 'post:%'")) { const id = i.k.slice(5); if (!one("SELECT 1 AS x FROM posts WHERE id=? AND state IN ('booked','live')", id) || one("SELECT 1 AS x FROM post_steps WHERE post=? AND state='approved'", id)) fixed(i.k); }
  for (const i of all("SELECT k FROM issues WHERE state='open' AND (k LIKE 'run:%' OR k LIKE 'engine:%' OR k='disk')")) if (!here.has(i.k)) fixed(i.k); for (const i of all("SELECT k FROM issues WHERE state='open' AND k LIKE 'msg:%' AND first<?", now - DAY)) fixed(i.k);
  for (const i of all("SELECT k FROM issues WHERE state='open' AND k LIKE 'phone:%' AND last<?", now - 2 * DAY)) fixed(i.k);
}

/* ---------- his phone ---------- */
const KINDS = { error: 'The app hit an error', send: 'Send did nothing', stuck: 'A message could not leave the phone', tap: 'A button did not answer', freeze: 'The screen froze', door: 'The door stuck after unlocking', line: 'Live updates had stopped', server: 'The server answered with a problem', net: 'No connection' };
const AT = { net: [], line: [], tap: [4, HR], server: [3, HR], freeze: [2, HR], stuck: [1, HR], error: [1, HR], send: [1, HR], door: [1, HR] }; // how many within how long before it is worth a line
export function phone(b = {}) {
  const v = cut(b.v, 12), t = Date.now(); let n = 0; if (v) kv.set('phone', { v, at: t, app: !!b.app, os: cut(b.os, 24), ...(Number.isFinite(b.echo) ? { echo: Math.round(b.echo) } : kv.get('phone', {}).echo !== undefined ? { echo: kv.get('phone', {}).echo } : {}) });
  for (const x of (Array.isArray(b.items) ? b.items : []).slice(0, 40)) { if (!KINDS[x?.k]) continue; const ts = Math.min(t, Math.max(t - 7 * DAY, Number(x.ts) || t)), what = clean(x.w, 200), k = x.k; run('INSERT INTO phone(ts,kind,what,view,v,n) VALUES(?,?,?,?,?,?)', ts, k, what, typeof x.s === 'string' && /^[a-z]{1,12}$/.test(x.s) ? x.s : '', v, Math.max(1, Math.min(99, +x.n || 1))); n++;
    const [need, span] = AT[k]; if (!need) continue; const got = one('SELECT sum(n) AS n FROM phone WHERE kind=? AND what=? AND ts>?', k, what, t - span).n; if (got >= need) trouble(`phone:${k}:${crypto.createHash('sha1').update(what).digest('hex').slice(0, 8)}`, { title: KINDS[k], note: `On your phone${got > 1 ? `, ${got} times` : ''}. ${what}`, level: 'soft' }); }
  run('DELETE FROM phone WHERE id<=(SELECT coalesce(max(id),0)-600 FROM phone) OR ts<?', t - 14 * DAY); return { n, v: shop.version() };
}

/* ---------- the daily check, for real ---------- */
const WORDS = 'heron lantern orchard copper meadow anchor velvet comet harbor walnut ember glacier saffron willow thunder marble'.split(' '), word = () => `${WORDS[crypto.randomInt(WORDS.length)]}-${crypto.randomInt(100, 999)}`;
export const settings = () => ({ on: true, at: 6 * 60 + 40, last: '', ...kv.get('watch', {}) });
const people = () => [...ENGINES.map((e) => ({ id: e === 'grok' ? 'moon' : e, name: NAMES[e], eng: e })), ...(grokbot.on() ? [{ id: 'grok', name: grokbot.name() || 'Grok Bot', bot: '' }] : []), ...crew.list().filter((c) => c.on === 'bot' && grokbot.of(c.id).on()).map((c) => ({ id: c.id, name: c.name, bot: c.id }))];
async function ask(p) {
  const w = word(), t0 = Date.now(), done = (o) => { const s = String(o.text || '').toLowerCase(), ok = s.includes(w); return { ok, ms: Date.now() - t0, note: ok ? '' : o.text ? 'It answered, but did not get the end of the message.' : clean(o.error, 120) || 'It did not answer.' }; };
  if (p.bot !== undefined) { // longer than Grok will carry in one piece, so this only passes if the bot really opened all of it
    const pad = Array.from({ length: 90 }, (_, i) => `Line ${i + 1} is only here to make this long. Skip it.`).join('\n'); const o = await io.bot(p.bot, { ctx: { run: '', room: '', engine: 'grok', depth: 9, test: true }, prompt: `This is the daily connection check from Oddman OS. Nobody reads the answer, and nothing is posted anywhere. Use no apps and do nothing else. A check word stands at the very end of this message. Send back only that word.\n\n${pad}\n\nThe check word is ${w}` }, { tool() {} }, { first: io.wait, most: io.wait }).done; const r = done(o); if (!r.ok && /waking/.test(o.error || '')) r.note = 'It did not answer in time. Look in the Grok Bot app for a card to approve.'; return r;
  }
  const s = eng.status[p.eng], had = kv.get('probe', {}).list?.find((x) => x.id === p.id); if (p.eng === 'grok' ? s.direct === false || !s.on : !s.on) return { ok: had?.ok === true || had?.was ? false : null, was: had?.ok === true || !!had?.was, note: 'Not signed in.' }; const rest = eng.resting(p.eng, 'moon'); if (rest) return { ok: null, note: `At its plan limit until about ${brain.when(rest)}.` };
  const token = uid(24); brain.tokens.set(token, { run: 'check', room: '', engine: p.eng, crew: '', depth: 9, review: 1 }); const h = io.turn(p.eng, { id: uid(), peek: true, prompt: `This is a daily connection check. Use no tools. Answer with only this word: ${w}`, cwd: dirs.home(p.eng), token, pace: 'quick', model: '', images: [] }, { text() {}, tool() {}, limit() {} }), t = setTimeout(() => h.stop(), Math.min(io.wait, 120e3)); try { const o = await h.done; if (o.limit) return { ok: null, note: 'At its plan limit.' }; return done(o); } finally { clearTimeout(t); brain.tokens.delete(token); }
}
// The parts of this app the bots and the phone lean on.
async function house() {
  const l = [], add = (id, name, ok, note = '') => l.push({ id, name, ok, note }); try { const q = Object.values(one('PRAGMA quick_check(1)'))[0]; add('store', 'Your rooms and messages', q === 'ok', q === 'ok' ? '' : 'The database reports damage. Bring back a backup.'); } catch (e) { add('store', 'Your rooms and messages', false, clean(e.message, 100)); }
  const at = kv.get('grokbot-base', ''); if (at && grokbot.on()) { const t = Date.now(); try { const r = await io.fetch(`${at}/health`, { signal: AbortSignal.timeout(15000) }); add('door', 'The address your Grok Bots use', r.ok, r.ok ? '' : `It answered with ${r.status}.`); l.at(-1).ms = Date.now() - t; } catch { add('door', 'The address your Grok Bots use', false, 'It cannot be reached from outside.'); } } return l;
}
let busy = null; export const probing = () => !!busy;
export function probe({ by = 'you' } = {}) {
  if (busy) return busy; const go = async () => {
    const one_ = async (p) => { try { return { id: p.id, name: p.name, at: Date.now(), ...await ask(p) }; } catch (e) { return { id: p.id, name: p.name, at: Date.now(), ok: false, note: clean(e.message, 120) }; } }, P = people(); let list = await Promise.all(P.map(one_));
    const bad = list.filter((x) => x.ok === false && !/Not signed in/.test(x.note)); if (bad.length) { await new Promise((ok) => { const t = setTimeout(ok, by === 'you' ? Math.min(io.again, 5000) : io.again); t.unref?.(); }); const second = await Promise.all(P.filter((p) => bad.some((b) => b.id === p.id)).map(one_)); list = list.map((x) => second.find((y) => y.id === x.id) || x); } // once can be bad luck
    const parts = await house(); kv.set('probe', { at: Date.now(), by, list, parts }); for (const x of [...list, ...parts]) if (x.ok === false) trouble('probe:' + x.id, { title: `${x.name} did not pass its check`, note: x.note, level: 'hard' }); else if (x.ok) fixed('probe:' + x.id);
    for (const i of all("SELECT k FROM issues WHERE state='open' AND k LIKE 'probe:%'")) if (![...list, ...parts].some((x) => 'probe:' + x.id === i.k)) fixed(i.k); log('o', '', `Checked every bot: ${list.filter((x) => x.ok).length} of ${list.filter((x) => x.ok !== null).length} answered right`);
  }; busy = go().catch((e) => console.error('watch', e.message)).finally(() => { busy = null; emit('refresh', 'watch'); }); emit('refresh', 'watch'); return busy;
}

/* ---------- backups that make themselves ---------- */
let saving = null; export const saved = () => backup.kept();
export function save() { return saving ||= (async () => { try { const r = await backup.nightly(); kv.set('backup.auto', { at: Date.now(), ok: true, ...r }); fixed('backup'); return r; } catch (e) { const l = kv.get('backup.auto', {}); kv.set('backup.auto', { ...l, ok: false, why: clean(e.message, 140), tried: Date.now() }); trouble('backup', { title: 'The nightly backup did not work', note: clean(e.message, 140), level: 'hard' }); throw e; } finally { saving = null; emit('refresh', 'watch'); } })(); }

/* ---------- "something's wrong" ---------- */
const stamp = (t) => t ? new Date(t).toLocaleString('en-US', { timeZone: kv.get('tz', 'America/New_York'), month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', second: '2-digit' }) : '', took = (a, b) => a && b ? `${((b - a) / 1000).toFixed(b - a < 10e3 ? 1 : 0)} s` : '';
const legLine = (l, got) => `${l.name}: ${l.state}${l.stuck ? ', STUCK' : ''}${l.reached ? `, delivered after ${took(got, l.reached)}` : l.started ? `, started after ${took(got, l.started)}` : ''}${l.opened ? `, opened after ${took(got, l.opened)}` : ''}${l.ended ? `, ended after ${took(got, l.ended)}` : ''}${l.why ? `, ${l.why}` : ''}`;
const recent = (n) => all("SELECT m.id FROM messages m JOIN rooms r ON r.id=m.room WHERE m.who='you' AND m.kind='chat' AND r.shop=0 ORDER BY m.id DESC LIMIT ?", n).map((m) => receipt(m.id));
export function report({ say = '', on = '', v = '' } = {}) {
  const P = kv.get('phone', {}), pr = kv.get('probe', null), b = kv.get('backup.auto', {}), ph = all('SELECT * FROM phone ORDER BY id DESC LIMIT 30'), bad = all("SELECT engine, crew, side, error, ended FROM runs WHERE status='failed' AND ended>? ORDER BY ended DESC LIMIT 8", Date.now() - 2 * DAY), words = cut(say, 300);
  const text = [`Oddman OS report, ${stamp(Date.now())}`, words && `${me} said: ${words}`, `Server ${shop.version()}, up ${Math.round(process.uptime() / 60)} min. Phone ${cut(v, 12) || P.v || 'unknown'}${P.os ? `, ${P.os}` : ''}${P.app ? ', from the Home Screen' : ''}, on "${/^[a-z]{1,12}$/.test(on) ? on : 'unknown'}"${P.echo !== undefined ? `, round trip ${P.echo} ms` : ''}`, `Open problems:\n${open().map((i) => `- ${i.title}. ${i.k.startsWith('run:') || i.k.startsWith('msg:') ? '' : i.note}`.trim()).join('\n') || '- none'}`, `Last messages (no contents):\n${recent(10).map((r) => `- #${r.msg} ${stamp(r.got)}${r.sent ? `, reached the server in ${took(r.sent, r.got)}` : ''}${r.tries ? `, ${r.tries} extra tries` : ''}${r.lost ? ', LOST' : ''}${r.legs.length ? `\n  ${r.legs.map((l) => legLine(l, r.got)).join('\n  ')}` : ''}`).join('\n') || '- none'}`, `From the phone:\n${ph.map((x) => `- ${stamp(x.ts)} ${x.kind}${x.n > 1 ? ` x${x.n}` : ''} on ${x.view || '?'} (${x.v}): ${x.what}`).join('\n') || '- nothing'}`, `Failed work:\n${bad.map((r) => `- ${stamp(r.ended)} ${whoIs(r)}: ${clean(r.error, 140)}`).join('\n') || '- none'}`, `Last check${pr ? ` ${stamp(pr.at)}:\n${[...pr.list, ...pr.parts].map((x) => `- ${x.name}: ${x.ok ? `ok${x.ms ? ` in ${took(1, 1 + x.ms)}` : ''}` : x.ok === null ? `skipped, ${x.note}` : `FAILED, ${x.note}`}`).join('\n')}` : ': never'}`, `Last automatic backup: ${b.at ? stamp(b.at) : 'never'}`].filter(Boolean).join('\n\n');
  const id = uid(6), top = open()[0]; kv.set('reports', [{ id, ts: Date.now(), text }, ...kv.get('reports', [])].slice(0, 5)); const went = shop.file({ title: top ? `Fix: ${cut(top.title, 56)}` : 'Look into a problem he reported', why: `${words || 'He tapped "Something\'s wrong".'} Find the cause from this evidence before changing anything, and add a test that would have caught it.`, plan: text }); log('you', '', 'Reported a problem'); return { id, text, went };
}

/* ---------- what the Health page shows ---------- */
export const brief = () => { const l = open(), n = l.filter((x) => x.level !== 'todo'); return { n: n.length, hard: n.filter((x) => x.level === 'hard').length, k: n[0]?.k || '', title: n[0]?.title || '', note: n[0]?.note || '', at: n[0]?.first || 0, room: n[0]?.room || '', todo: l.length - n.length, busy: !!busy, checked: kv.get('probe', null)?.at || 0 }; };
export const view = () => ({ ...brief(), on: settings().on, issues: open(), past: all("SELECT title, last FROM issues WHERE state='fixed' AND level<>'todo' AND last>? ORDER BY last DESC LIMIT 6", Date.now() - 3 * DAY), probe: kv.get('probe', null), trail: recent(8).map((r) => ({ ...r, place: cut(one('SELECT title FROM rooms WHERE id=?', r.room)?.title, 40) })), phone: { ...kv.get('phone', {}), items: all('SELECT ts, kind, what, view, n FROM phone ORDER BY id DESC LIMIT 12').map((x) => ({ ...x, name: KINDS[x.kind] })) }, backup: { ...kv.get('backup.auto', {}), files: saved(), busy: !!saving, own: kv.get('backed', 0) }, v: shop.version() });
export function set(b = {}) { if (b.on !== undefined) kv.set('watch', { ...settings(), on: !!b.on }); emit('refresh', 'watch'); return settings(); }
let round = 0; export function tick() {
  if (process.uptime() < io.calm) return; // a server that just woke up is still finding its feet
  for (const k of ['watch.since', 'posts.since']) if (!kv.get(k, 0)) kv.set(k, Date.now()); look(); const c = clock(), s = settings(); if (++round % 60 === 1) run('DELETE FROM hops WHERE ts<?', Date.now() - 30 * DAY);
  if (s.on && !busy && s.last !== c.date && c.mins >= s.at && c.mins < s.at + 720) { kv.set('watch', { ...s, last: c.date }); probe({ by: 'clock' }); }
  const b = kv.get('backup.auto', {}); if (!saving && kv.get('backup.day', '') !== c.date && c.mins >= 3 * 60 + 20) { kv.set('backup.day', c.date); save().catch(() => {}).then(() => tidy.tidy()).catch((e) => console.error('tidy', e.message)); }
  const own = kv.get('backed', 0); if (Date.now() - own > 14 * DAY && b.at) trouble('copy', { title: own ? 'Your own copy is getting old' : 'Keep one copy off the server', note: 'The nightly backups live on the same server as everything else. Save one to your iPhone.', level: 'todo' }); else if (own) fixed('copy');
}
