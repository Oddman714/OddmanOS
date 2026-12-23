// A room, open inside his own Claude app. Uses Claude's own Remote Control: the session runs here, in the room's folder, and shows up under Code in the app.
// What is said there lands in the room as it happens, and Claude there is told what happened in the room.
import fs from 'node:fs';
import path from 'node:path';
import { all, one, run, uid, log } from './db.js';
import { ROOT, PORT, NAMES, IS_ROOT, UIDS, ROOM_GID, dirs } from './config.js';
import * as brain from './brain.js';
import * as eng from './engines.js';
import * as ws from './workspace.js';
import { emit } from './bus.js';

const open = new Map(), MAX = 3, HOOK = path.join(ROOT, 'server', 'mirror.cjs');
export const view = () => Object.fromEntries([...open].map(([k, x]) => [k, { state: x.state, url: x.url, note: x.note }]));
const tell = () => emit('refresh', 'claudeapp');
const settings = (token) => { const f = path.join(dirs.home('claude'), `room-${uid(6)}.json`), h = [{ hooks: [{ type: 'command', command: `node ${HOOK} ${PORT}`, timeout: 20 }] }]; fs.writeFileSync(f, JSON.stringify({ hooks: { SessionStart: h, UserPromptSubmit: h, Stop: h }, permissions: { allow: ['Read', 'Glob', 'Grep', 'Edit', 'Write', 'WebSearch', 'WebFetch', 'mcp__oddman'] } }), { mode: 0o440, flag: 'wx' }); if (IS_ROOT) fs.chownSync(f, 0, ROOM_GID); return f; };
async function prepare() { // the shared memory tools, added once through Claude's own command
  const r = await eng.quick('claude', ['mcp', 'get', 'oddman'], 20000); if (r.code === 0 && r.out.includes(`:${PORT}/`)) return; await eng.quick('claude', ['mcp', 'remove', '--scope', 'user', 'oddman'], 20000);
  await eng.quick('claude', ['mcp', 'add', '--scope', 'user', '--transport', 'http', 'oddman', `http://127.0.0.1:${PORT}/mcp/run`, '--header', 'Authorization: Bearer ${ODDMAN_RUN}'], 20000);
}
export async function start(roomId, again = false) {
  const r = brain.room(roomId); if (open.get(r.id) && !['failed', 'closed'].includes(open.get(r.id).state)) return view()[r.id]; if (!eng.status.claude.on) throw new Error('Sign in to Claude first.'); if ([...open.values()].filter((x) => x.child).length >= MAX) throw new Error(`${MAX} rooms can be open in the Claude app at once. Turn one off first.`);
  const x = { state: 'starting', url: '', note: '', token: uid(24), seen: one('SELECT max(id) AS m FROM messages WHERE room=?', r.id).m || 0, first: true, tries: again ? 1 : 0 }; open.set(r.id, x); run('UPDATE rooms SET claudeapp=1 WHERE id=?', r.id); tell();
  await prepare().catch(() => {}); if (open.get(r.id) !== x) return;
  const cwd = ws.ensure(r.id); x.file = settings(); brain.tokens.set(x.token, { room: r.id, engine: 'claude', depth: 9, app: true, run: 'app' });
  // The tool only starts in a terminal, so it gets a small one. Its two one-time questions (trust this folder, allow Remote Control) are what turning this switch on agrees to, and the switch says so.
  const c = x.child = eng.wrapped('claude', ['remote-control', '--name', r.title, '--spawn', 'session', '--permission-mode', 'acceptEdits', '--settings', x.file], { cwd, extra: { ODDMAN_RUN: x.token, ODDMAN_APP: '1' } }); let out = '', asked = 0;
  const eat = (d) => { out = (out + eng.strip(d)).slice(-9000); if (/(trust [^\n]*\?|enable remote control\?)[^\n]*(y\/n|\[y\/N\])/i.test(out.slice(asked))) { asked = out.length; c.stdin.write('y\n'); } const u = out.match(/https:\/\/claude\.ai\/code[^\s'"<>)]*/g)?.pop(); if (u && u !== x.url) { x.url = u; if (x.state !== 'on') { x.state = 'on'; brain.say(r.id, 'o', 'This room is open in your Claude app now, under Code.', { kind: 'note' }); log('o', r.id, 'Opened in the Claude app'); } tell(); } };
  c.stdout.on('data', eat); c.stderr.on('data', eat); const t = setTimeout(() => { if (x.state === 'starting') { x.note = 'Claude did not open the link in time.'; eng.kill(c); } }, 60000);
  c.on('error', (e) => { x.note = e.message; }); c.on('close', () => { clearTimeout(t); x.child = null; brain.tokens.delete(x.token); fs.rm(x.file, { force: true }, () => {}); if (open.get(r.id) !== x) return; const was = x.state; x.state = 'failed'; x.url = ''; x.note ||= out.split('\n').map((s) => s.trim()).filter((s) => s && !/^https?:/.test(s)).slice(-2).join(' ').slice(0, 240) || 'It closed by itself.'; tell(); if (was === 'on' && x.tries < 3) setTimeout(() => { if (open.get(r.id) === x) { open.delete(r.id); start(r.id).then(() => { const y = open.get(r.id); if (y) y.tries = x.tries + 1; }, () => {}); } }, 20000).unref(); });
  return view()[r.id];
}
export function stop(roomId) { const x = open.get(roomId); open.delete(roomId); run('UPDATE rooms SET claudeapp=0 WHERE id=?', roomId); if (x?.child) eng.kill(x.child); if (x) brain.tokens.delete(x.token); tell(); }
export const resume = () => { if (eng.status.claude.on) for (const r of all('SELECT id FROM rooms WHERE claudeapp=1 AND archived=0 LIMIT 3')) start(r.id).catch((e) => console.error('claude app', e.message)); };
const news = (room, since, n = 30) => { const rows = brain.messages(room, 1e15, n).filter((m) => m.id > since && !m.meta.via && ['chat', 'file', 'note', 'pass'].includes(m.kind)); return rows.map((m) => `[${NAMES[m.who] || m.who}] ${m.kind === 'file' ? `shared ${m.meta.path}` : m.text.slice(0, 1500)}`).join('\n').slice(-9000); };
// Called by the hook on every message in the app. Returns what Claude should know, and mirrors the words into the room.
export function hook(ctx, h) {
  const x = open.get(ctx.room); if (!x) return {}; const top = () => one('SELECT max(id) AS m FROM messages WHERE room=?', ctx.room).m || 0;
  if (h.hook_event_name === 'SessionStart') { const t = news(ctx.room, 0); x.seen = top(); return { say: `${eng.RULES('claude')}\n\nYou are in the room "${brain.room(ctx.room).title}", opened from ${NAMES.you}'s Claude app. What you both say here is copied into the room, where the others can see it.${t ? `\n\nThe conversation in the room so far:\n${t}` : ''}` }; }
  if (h.hook_event_name === 'UserPromptSubmit') { const t = news(ctx.room, x.seen); if (String(h.prompt || '').trim()) brain.say(ctx.room, 'you', String(h.prompt).slice(0, 40000), { meta: { via: 'app' } }); x.seen = top(); return t ? { say: `New in the room since your last message:\n${t}` } : {}; }
  if (h.hook_event_name === 'Stop') { const t = String(h.last_assistant_message || '').trim(); if (t) { brain.say(ctx.room, 'claude', t.slice(0, 40000), { meta: { via: 'app' } }); x.seen = top(); } }
  return {};
}
