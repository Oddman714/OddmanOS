// Who can reach what, asked instead of assumed. Each teammate tries its own apps with one tiny look and says what happened.
// Nothing counts as working unless that teammate tried it just then. Where this server can see the attempt itself, it has to have seen it.
import { kv, uid, all, log } from './db.js';
import { dirs, ENGINES, NAMES } from './config.js';
import { emit } from './bus.js';
import * as eng from './engines.js';
import * as brain from './brain.js';
import * as crew from './crew.js';
import * as conn from './connections.js';
import * as github from './github.js';
import * as grokbot from './grokbot.js';
import * as mail from './mail.js';
import * as vault from './vault.js';

const me = NAMES.you, cut = (s, n) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n), key = (s) => String(s).toLowerCase().replace(/^google /, '').replace(/[^a-z0-9]/g, ''); let busy = null, now = null;
export const io = { turn: (...a) => eng.turn(...a), bot: (k, ...a) => grokbot.of(k).turn(...a), first: 240e3, fresh: () => eng.checkAll() };
const ASK = (l) => `This is a connection check for ${me}. For each app connected to you${l.length ? ` (you should have: ${l.join(', ')})` : ', like mail, calendar, files or GitHub'}, make one tiny look, such as listing a single item, just to see that it answers. Only read. Never send, change or delete anything, and do not repeat anything you see.
Answer with nothing but one line per app, at most ten:
APP | its name | works
APP | its name | failed | why, in under eight words
APP | its name | not tried | why
Say works only for an app you really looked in just now. If no apps are connected to you, answer NONE.`;
// "works" from a bot on this server also needs the look itself to have passed through here.
export function parse(t, tried) { const seen = new Map(); for (const l of String(t || '').split('\n')) { const p = l.replace(/^[\s*•`-]+|[\s`]+$/g, '').split('|').map((x) => cut(x, 80)); if (!/^app$/i.test(p[0]) || !p[1] || seen.size >= 10) continue; const k = key(p[1]), said = /^works?$/i.test(p[2]), real = !tried || [...tried].some((x) => { const a = key(x); return a && (a.includes(k) || k.includes(a)); }); seen.set(k, { name: cut(p[1], 40), ok: said ? (real ? true : null) : /^fail/i.test(p[2] || '') ? false : null, note: said ? (real ? '' : 'Not checked') : p[3] || (/^fail/i.test(p[2] || '') ? 'Did not answer' : 'Not checked') }); } return [...seen.values()]; }
const vague = (t) => /^\W*app\W*\|/im.test(t) || /\bnone\b/i.test(t) ? '' : 'Answered, but did not check its apps';
const people = () => [...['claude', 'chatgpt'].map((id) => ({ id, name: NAMES[id], eng: id })), ...(grokbot.on() ? [{ id: 'grok', name: grokbot.name() || 'Grok Bot', bot: '' }] : []), { id: 'moon', name: 'Grok', eng: 'grok' }, ...crew.list().filter((c) => c.on === 'bot').map((c) => ({ id: c.id, name: c.name, bot: c.id }))];
async function ask(p) {
  if (p.bot !== undefined) {
    if (!grokbot.of(p.bot).on()) return { state: 'out', note: 'Not connected' }; const o = await io.bot(p.bot, { ctx: { run: '', room: '', engine: 'grok', depth: 9, test: true }, prompt: ASK([]) }, { tool() {} }, { first: io.first, most: io.first }).done;
    if (!o.text) return { state: 'quiet', note: /waking/.test(o.error) ? 'Did not answer in time. Look in the Grok Bot app for a card to approve.' : cut(o.error, 120) || 'Did not answer' }; return { state: 'ok', apps: parse(o.text), note: vague(o.text) };
  }
  const s = eng.status[p.eng], rest = eng.resting(p.eng, 'moon'); if (s.installed === false) return { state: 'out', note: 'Not installed' }; if (p.eng === 'grok' ? s.direct === false || !s.on : !s.on) return { state: 'out', note: 'Signed out' }; if (rest) return { state: 'capped', note: `At its limit until about ${brain.when(rest)}` };
  const known = (conn.apps[p.eng] || []).filter((a) => a.on).slice(0, 8), token = uid(24), tried = new Set(), id = uid(); brain.tokens.set(token, { run: 'roll', room: '', engine: p.eng, side: p.id === 'moon' ? 'moon' : '', crew: '', depth: 9, review: 1, tried }); let h, t;
  try { h = io.turn(p.eng, { id, prompt: ASK(known.map((a) => a.name)), cwd: dirs.home(p.eng), token, pace: 'quick', model: '' }, { text() {}, tool() {}, limit() {} }); t = setTimeout(() => h.stop(), 150e3); const o = await h.done;
    if (o.limit) return { state: 'capped', note: 'At its limit' }; if (o.auth) return { state: 'out', note: 'Needs signing in again' }; if (!o.text) return { state: 'quiet', note: cut(o.error, 120) || 'Did not answer' };
    const apps = parse(o.text, tried); for (const a of [...(conn.apps[p.eng] || [])].slice(0, 12)) if (!apps.some((x) => key(x.name).includes(key(a.name)) || key(a.name).includes(key(x.name)))) apps.push({ name: a.name, ok: a.on ? null : false, note: a.note || (a.on ? 'Not checked' : 'Signed out') }); return { state: 'ok', apps, note: vague(o.text) }; } finally { clearTimeout(t); brain.tokens.delete(token); }
}
// What this app holds itself, checked by using it.
async function own() {
  const l = []; if (github.ready()) l.push(await github.repos().then((r) => ({ name: 'GitHub', ok: true, note: `${r.length} ${r.length === 1 ? 'repo' : 'repos'}` }), (e) => ({ name: 'GitHub', ok: false, note: cut(e.message, 80) }))); else l.push({ name: 'GitHub', ok: null, note: 'Not signed in' });
  if (mail.view().set) l.push(await mail.lately().then(() => ({ name: 'Gmail', ok: true, note: 'Only in private rooms' }), (e) => ({ name: 'Gmail', ok: false, note: cut(e.message, 80) }))); else l.push({ name: 'Gmail', ok: null, note: 'Not added' });
  const v = vault.list().filter((x) => x.site !== 'mail.google.com'), out = v.filter((x) => x.state === 'out'); if (v.length) l.push({ name: 'Saved logins', ok: out.length ? false : v.every((x) => x.state === 'in') ? true : null, note: out.length ? `Signed out: ${out.map((x) => x.name).join(', ')}` : v.every((x) => x.state === 'in') ? `${v.length} signed in` : 'Some have not been used yet' }); return l;
}
export const view = () => now || kv.get('roll', null);
export function start() {
  if (busy) return view(); const P = people(); now = { at: Date.now(), on: true, list: [...P.map((p) => ({ id: p.id, name: p.name, state: 'asking', note: '', apps: [], at: 0 })), { id: 'o', name: 'This app', state: 'asking', note: '', apps: [], at: 0 }] }; const show = () => emit('refresh', 'roll'); show(); log('you', '', 'Checked who can reach what');
  const fill = (id, f) => f().catch((e) => ({ state: 'quiet', note: cut(e.message, 120) })).then((r) => { Object.assign(now.list.find((x) => x.id === id), { apps: [], note: '', ...r, at: Date.now() }); show(); });
  const fresh = io.fresh().catch(() => {}); busy = Promise.all([...P.map((p) => fill(p.id, () => fresh.then(() => ask(p)))), fill('o', async () => ({ state: 'ok', apps: await own() }))]).then(() => { now.on = false; now.at = Date.now(); kv.set('roll', now); now = null; busy = null; show(); }); return view();
}
export const settled = () => busy;
const ago = (t) => { const m = Math.round((Date.now() - t) / 6e4); return m < 60 ? `${m} min ago` : m < 2880 ? `${Math.round(m / 60)} hr ago` : `${Math.round(m / 1440)} days ago`; };
export function tell() { const v = view(); if (!v) return `Nobody has been checked yet. ${me} can tap Team check under Skills.`; return `${v.on ? 'A check is running now.' : `Checked ${ago(v.at)}.`}\n${v.list.map((p) => `- ${p.name}: ${{ asking: 'still being asked', capped: p.note, out: p.note, quiet: p.note }[p.state] || p.apps.map((a) => `${a.name} ${a.ok ? 'works' : a.ok === false ? `failed (${a.note})` : `not checked${a.note && !/^not checked$/i.test(a.note) ? ` (${a.note})` : ''}`}`).join(', ') || (p.note ? 'answered, but did not check its apps' : 'answered, no apps connected')}`).join('\n')}`; }
// One tap: what this room last agreed on, written down so any of them can build it.
export function spec(roomId) {
  const r = brain.room(roomId); if (r.shop) throw new Error('Open a normal room first.'); if (!all("SELECT id FROM messages WHERE room=? AND kind='chat' LIMIT 2", r.id).length) throw new Error('Nothing has been said in this room yet.');
  brain.send(r.id, { to: 'o', text: `Write up the latest thing we agreed on in this room as an improvement spec.

Read back with room_history first. Then save specs/improvement-spec.md (add a number if it is taken) with: what we want in two lines, what was agreed and who said it, the steps to build it in order, how we will know it works, and what is still open. Put down only what was really agreed here. Anything that was only suggested goes under still open. If nothing was agreed, say so in one line and do not write the file. Do not start building. End with the one decision you need from me, if there is one.` }); return { room: r.id };
}
