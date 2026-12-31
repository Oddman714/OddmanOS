// A Grok Bot starting something here by itself, without waiting to be asked. A session is for one room, lasts half an hour and can do five harmless things.
// His Grok Bots can share one connector, so a name proves nothing there. What keeps this safe is the room: none can be entered until he switches it on, and a private one never can.
import crypto from 'node:crypto';
import fs from 'node:fs';
import { all, one, run, log } from './db.js';
import { NAMES } from './config.js';
import { emit } from './bus.js';
import * as brain from './brain.js';
import * as crew from './crew.js';
import * as desk from './desk.js';
import * as grokbot from './grokbot.js';
import * as posts from './posts.js';
import * as ws from './workspace.js';

const LIFE = 30 * 6e4, HOUR = 36e5, SAID = 6, CARDS = 20, OPENS = 12, me = NAMES.you, live = new Map(), used = new Map(); export const io = { now: () => Date.now() };
export const TOOLS = ['say_in_room', 'room_history', 'post_card', 'posts', 'files', 'see_file'];
// So much an hour for each bot, counted over all of its sessions, so opening a new one is not a way around it.
const spend = (k, what, max) => { const id = `${k}|${what}`, t = io.now(), l = (used.get(id) || []).filter((x) => t - x < HOUR); if (l.length >= max) return false; l.push(t); used.set(id, l); return true; }, had = (k, what, max) => (used.get(`${k}|${what}`) || []).filter((x) => io.now() - x < HOUR).length >= max;
const bots = () => [...(grokbot.on() ? [{ k: '', name: grokbot.name() || 'Grok Bot' }] : []), ...crew.list().filter((c) => c.on === 'bot' && grokbot.of(c.id).on()).map((c) => ({ k: c.id, name: c.name }))];
const ROOMS = 'archived=0 AND shop=0 AND private=0 AND own=1', shut = (r) => `${me} has not switched on "${r}" for bots that start by themselves. He finds it in that room's settings: "Bots can start here by themselves". Do not ask again and again; wait until he writes to you.`;
export function setRoom(id, on) { const r = brain.room(id); if (on && one('SELECT private FROM rooms WHERE id=?', r.id).private) throw new Error('A private room stays closed to bots that start by themselves.'); run('UPDATE rooms SET own=? WHERE id=?', +!!on, r.id); if (!on) for (const [t, s] of live) if (s.room === r.id) live.delete(t); log('you', r.id, on ? 'Bots can start here by themselves' : 'Bots wait to be asked here'); emit('refresh', 'rooms'); return {}; }
function find(ref) { const x = String(ref || '').trim(), r = one('SELECT * FROM rooms WHERE id=? AND archived=0 AND shop=0 AND private=0', x) || one('SELECT * FROM rooms WHERE lower(title)=lower(?) AND archived=0 AND shop=0 AND private=0 ORDER BY own DESC, updated DESC', x); return r; }
// Everything that could have changed since the session began is looked at again on every single use.
function allowed(k, room) { if (!desk.open()) throw new Error(`${me} closed the desk. Wait for a message.`); const r = one(`SELECT id, title FROM rooms WHERE id=? AND ${ROOMS}`, room); if (!r) throw new Error(shut(one('SELECT title FROM rooms WHERE id=? AND private=0', room)?.title || 'that room')); if (!bots().some((b) => b.k === k)) throw new Error('You are not plugged in any more.'); if (k && !crew.here(k, r.id)) throw new Error(`${me} keeps you to other rooms.`); return r; }

export function open({ link, bot = '', room }) {
  const l = bots(), want = String(bot).trim().toLowerCase(), b = link ? l.find((x) => x.k === link) : l.find((x) => x.name.toLowerCase() === want || (x.k && x.k === want)); if (!b) throw new Error(`Say who you are, by the name you have here. Plugged in right now: ${l.map((x) => x.name).join(', ') || 'nobody'}.`);
  const r = find(room), on = all(`SELECT id, title FROM rooms WHERE ${ROOMS} ORDER BY updated DESC LIMIT 30`).filter((x) => !b.k || crew.here(b.k, x.id)); if (!r) throw new Error(`There is no open room with that name.${on.length ? ` You can start in: ${on.map((x) => x.title).join(', ')}.` : ''}`); allowed(b.k, r.id); if (!spend(b.k, 'open', OPENS)) throw new Error('That is enough sessions for this hour. Keep the one you have.');
  const t = io.now(); for (const [x, s] of live) if (s.until < t) live.delete(x); const token = crypto.randomBytes(24).toString('hex'); live.set(token, { k: b.k, name: b.name, room: r.id, until: t + LIFE }); log('grok', r.id, `${b.name} came in by itself`); return { token, name: b.name, room: r.id, title: r.title, minutes: LIFE / 6e4 };
}
export function get(token) { const s = live.get(String(token || '')); if (!s) return null; if (s.until < io.now()) { live.delete(token); return null; } allowed(s.k, s.room); return { room: s.room, engine: 'grok', crew: s.k, name: s.name, self: true, alive() {} }; }
export const close = () => live.clear();

const as = (k) => ({ self: 1, ...(k ? { as: k, asName: crew.nameOf(k) } : { bot: true }) });
// A few lines in the room. Nobody is woken by it, and saying the same thing twice does nothing.
export function say(k, room, text) {
  const r = allowed(k, room), t = String(text || '').trim(); if (!t) throw new Error('That message was empty.'); if (t.length > 4000) throw new Error(`That is ${t.length} characters. Keep it under 4,000, or put the rest in a file.`);
  if (all("SELECT text, meta FROM messages WHERE room=? AND who='grok' AND kind='chat' AND ts>? ORDER BY id DESC LIMIT 20", r.id, io.now() - 24 * HOUR).some((m) => m.text.trim() === t)) return 'That is in the room already, so it was not posted twice.'; if (!spend(k, 'say', SAID)) throw new Error(`That is ${SAID} messages in an hour without being asked. Hold the rest, or put it in one message later.`);
  const m = brain.say(r.id, 'grok', t, { meta: as(k) }); return `It is in "${r.title}" as message #${m.id}. Nobody was woken by it.`;
}
// The truth goes on the card, also when it is a booking he never said yes to. Then he is told at once, and the bot hears that too.
export function card(k, room, a) {
  const r = allowed(k, room); if (had(k, 'card', CARDS)) throw new Error('That is a lot of cards for one hour. Go on later.'); const old = a.id ? one('SELECT room, state FROM posts WHERE id=?', String(a.id)) : null; if (a.id && old?.room !== r.id) throw new Error('There is no card with that id in this room.');
  const out = posts.card({ room: r.id, engine: 'grok', ...(k ? { crew: k } : {}) }, a); spend(k, 'card', CARDS); const id = String(a.id || /id (\S+),/.exec(out)?.[1] || ''), st = one('SELECT state FROM posts WHERE id=?', id)?.state; if (st === 'waiting') return `The card is up, id ${id}, waiting. ${me} approves it on the card, and you get a message after his yes. Do not book it before that.`;
  return `The card is up, id ${id}, ${st}.${['booked', 'live'].includes(st) && !posts.saidYes(id) ? ` There is no yes from ${me} on this card, so he is being told. Next time put the card up as waiting first, and book after his yes.` : ''}`;
}
export function file(token, rel) { const s = get(token); if (!s) return null; const f = ws.safe(s.room, String(rel || '')); if (!fs.statSync(f, { throwIfNoEntry: false })?.isFile()) throw new Error('There is no file with that name in this room.'); if (!spend(s.crew, 'file', 60)) throw new Error('That is a lot of files for one hour.'); return { f, s }; }
