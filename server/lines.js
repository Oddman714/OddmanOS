// Open lines for calls. Starting a tool fresh for every sentence costs seconds, so during a call each bot stays on the line.
// These are the same official tools and sign-ins, spoken to through the live interfaces their makers ship for apps.
import * as eng from './engines.js';
import * as ws from './workspace.js';
import { uid } from './db.js';

const open = new Map(), REST = 4 * 60e3; const key = (id, room, chat) => `${id}|${room}${chat ? '|chat' : ''}`;
export const token = (id, room, chat) => open.get(key(id, room, chat))?.token || '';
// A line opened while he was typing. It only counts if it picked up the same conversation the next turn would.
export const fits = (id, room, sid) => { const l = open.get(key(id, room, true)); return !!l && !l.dead && !l.busy && (sid ? l.sid === sid : !l.used); };
// Anything said in that conversation outside the line makes the line out of date.
export const stale = (id, room) => { const l = open.get(key(id, room, true)); if (l && !l.turn) drop(l); };
// While it waits, a line may see which tools there are. It can only use them during a turn.
export const waiting = (t) => { if (t) for (const l of open.values()) if (l.token === t) return { run: 'line', room: l.room, engine: l.id, side: l.id === 'grok' ? 'moon' : '', crew: '', depth: 0, voice: +!l.chat, idle: true }; };
export const ready = (id, room, chat) => { const l = open.get(key(id, room, chat)); return !!l && !l.dead && !l.busy; };
export const count = () => open.size;

function wire(l, args, extra = {}) {
  const c = l.child = eng.launch(l.id, args, { cwd: l.cwd, extra: { ODDMAN_RUN: l.token, ...extra } }); let buf = ''; l.n = 0; l.ask = new Map(); l.noise = '';
  c.stdout.setEncoding('utf8'); c.stdout.on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const s = buf.slice(0, i); buf = buf.slice(i + 1); if (!s.trim()) continue; let m; try { m = JSON.parse(s); } catch { continue; } try { l.on(m); } catch (e) { console.error('line', l.id, e.message); } } });
  c.stderr.on('data', (d) => { l.noise = (l.noise + d).slice(-2000); });
  const end = (why) => { if (l.dead) return; l.dead = true; if (open.get(key(l.id, l.room, l.chat)) === l) open.delete(key(l.id, l.room, l.chat)); clearTimeout(l.idle); for (const a of l.ask.values()) a.no(new Error(why)); l.turn?.end({ error: why }); }; l.end = end;
  c.on('error', (e) => end(e.message)); c.on('close', (code) => end(`The line dropped (${code}). ${l.noise.trim().split('\n').pop() || ''}`.trim()));
}
const put = (l, o) => l.child.stdin.write(JSON.stringify(o) + '\n');
const call = (l, method, params, ms = 30000) => new Promise((ok, no) => { const id = ++l.n, t = setTimeout(() => { l.ask.delete(id); no(new Error('The line did not answer.')); }, ms); l.ask.set(id, { ok: (x) => { clearTimeout(t); ok(x); }, no: (e) => { clearTimeout(t); no(e); } }); put(l, { jsonrpc: '2.0', id, method, params }); });
const answered = (l, m) => { if (m.id === undefined || m.method) return false; const a = l.ask.get(m.id); l.ask.delete(m.id); if (a) m.error ? a.no(new Error(m.error.data && typeof m.error.data === 'string' ? `${m.error.message}. ${m.error.data}` : m.error.message)) : a.ok(m.result); return true; };

const KIND = {
  claude: {
    async start(l, sid) {
      l.on = (m) => { const t = l.turn; if (m.session_id && !m.parent_tool_use_id) l.sid = m.session_id; if (!t || m.parent_tool_use_id) return;
        if (m.type === 'stream_event') { const x = m.event; if (x.type === 'message_start') t.text = ''; if (x.type === 'content_block_delta' && x.delta?.type === 'text_delta') { t.text += x.delta.text; t.on.text(t.text); } }
        else if (m.type === 'assistant') { for (const b of m.message?.content || []) { if (b.type === 'text' && b.text.trim()) { t.text = b.text; t.on.text(b.text); } if (b.type === 'tool_use') t.on.tool(eng.label(b.name, b.input)); } if (m.error) t.err = String(m.error); }
        else if (m.type === 'rate_limit_event') t.on.limit(m.rate_limit_info); else if (m.type === 'result') { const bad = m.is_error || (m.subtype && m.subtype !== 'success'); t.end(bad ? { error: m.result || (m.errors || []).join(' ') || t.err || m.subtype } : { text: m.result || t.text }); } };
      wire(l, eng.liveArgs(sid, l.chat)); if (sid) l.sid = sid;
    },
    say(l, text) { put(l, { type: 'user', message: { role: 'user', content: [{ type: 'text', text }] }, parent_tool_use_id: null, session_id: l.sid || '' }); },
    cut(l) { put(l, { type: 'control_request', request_id: uid(6), request: { subtype: 'interrupt' } }); }
  },
  chatgpt: {
    async start(l, sid) {
      l.on = (m) => { if (answered(l, m)) return; if (m.id !== undefined) return put(l, { jsonrpc: '2.0', id: m.id, error: { code: -32601, message: 'Not available here' } }); // nothing is ever approved this way
        const t = l.turn, p = m.params || {}, it = p.item; if (m.method === 'account/rateLimits/updated') return eng.events.emit('spent', 'chatgpt'); if (!t) return;
        if (m.method === 'turn/started') t.turnId = p.turn?.id; else if (m.method === 'item/agentMessage/delta') { if (t.item !== p.itemId) { t.item = p.itemId; t.text = ''; } t.text += p.delta || ''; t.on.text(t.text); }
        else if (m.method === 'item/completed' && it?.type === 'agentMessage' && it.text) { t.text = it.text; t.on.text(it.text); }
        else if (m.method === 'item/started' && it) { const w = { commandExecution: 'Running a command', webSearch: 'Searching the web', fileChange: 'Editing files', imageGeneration: 'Making an image' }[it.type] || (it.type === 'mcpToolCall' ? eng.label(it.server === 'oddman' ? 'oddman_' + it.tool : `${it.server || 'apps'}__${it.tool}`) : ''); if (w) t.on.tool(w); }
        else if (m.method === 'error' && !p.willRetry) t.err = p.error?.message || 'The turn failed.'; else if (m.method === 'turn/completed') t.end(p.turn?.status === 'failed' ? { error: p.turn.error?.message || t.err || 'The turn failed.' } : { text: t.text }); };
      wire(l, ['app-server']); await call(l, 'initialize', { clientInfo: { name: 'oddman_os', title: 'Oddman OS', version: '1.10.0' } }); put(l, { jsonrpc: '2.0', method: 'initialized' });
      const o = { cwd: l.cwd, approvalPolicy: 'never', sandbox: 'danger-full-access' }; let r; if (sid) r = await call(l, 'thread/resume', { ...o, threadId: sid, excludeTurns: true }).catch(() => null); l.fresh = !r; r ||= await call(l, 'thread/start', o); l.sid = r.thread.id;
    },
    say(l, text) { call(l, 'turn/start', { threadId: l.sid, input: [{ type: 'text', text, text_elements: [] }], ...(l.chat ? {} : { effort: 'low' }) }).then((r) => { if (l.turn) l.turn.turnId ||= r.turn?.id; }, (e) => l.turn?.end({ error: e.message })); },
    cut(l) { if (l.turn?.turnId) call(l, 'turn/interrupt', { threadId: l.sid, turnId: l.turn.turnId }).catch(() => {}); }
  },
  grok: {
    async start(l, sid) {
      l.on = (m) => { if (answered(l, m)) return; if (m.id !== undefined) return put(l, m.method === 'session/request_permission' ? { jsonrpc: '2.0', id: m.id, result: { outcome: { outcome: 'cancelled' } } } : { jsonrpc: '2.0', id: m.id, error: { code: -32601, message: 'Not available here' } });
        const t = l.turn, u = m.params?.update; if (!t || m.method !== 'session/update' || !u) return; if (u.sessionUpdate === 'agent_message_chunk' && u.content?.text) { t.text += u.content.text; t.on.text(t.text); } else if (u.sessionUpdate === 'tool_call') { t.text = ''; const i = u.rawInput || {}; t.on.tool(eng.label(i.tool_name || u.title || '', i)); } };
      wire(l, ['agent', '--no-leader', '--always-approve', ...(l.chat ? [] : ['--reasoning-effort', 'low']), 'stdio']); await call(l, 'initialize', { protocolVersion: 1, clientCapabilities: { fs: { readTextFile: false, writeTextFile: false }, terminal: false } });
      let ok = false; if (sid) ok = await call(l, 'session/load', { sessionId: sid, cwd: l.cwd, mcpServers: [] }).then(() => true, () => false); l.sid = sid; if (!ok) { l.fresh = true; l.sid = (await call(l, 'session/new', { cwd: l.cwd, mcpServers: [] })).sessionId; }
    },
    say(l, text) { const t = l.turn; call(l, 'session/prompt', { sessionId: l.sid, prompt: [{ type: 'text', text: l.fresh && !l.told ? `${eng.RULES('grok')}\n\n${text}` : text }] }, 2 * 3600e3).then(() => t.end({ text: t.text }), (e) => t.end({ error: e.message })); l.told = true; },
    cut(l) { put(l, { jsonrpc: '2.0', method: 'session/cancel', params: { sessionId: l.sid } }); }
  }
};
const settle = (l) => { clearTimeout(l.idle); l.idle = setTimeout(() => drop(l), REST); l.idle.unref(); };
export function drop(l) { l.end?.('The call ended.'); eng.kill(l.child); }
// Gets a bot on the line. Safe to call often; a line that fails to open is simply not used.
export async function dial(id, room, sid = '', chat = false) {
  const k = key(id, room, chat); if (chat && !open.has(k)) { const l = [...open.values()].filter((x) => x.chat && !x.turn); while (l.length > 1) drop(l.shift()); } const old = open.get(k); if (old) { settle(old); return old.up; }
  const l = { id, room, chat, token: uid(24), cwd: ws.ensure(room), sid: '', busy: true, dead: false }; open.set(k, l);
  l.up = KIND[id].start(l, sid).then(() => { l.busy = false; settle(l); return !l.dead; }, (e) => { console.error('line', id, e.message); drop(l); return false; }); return l.up;
}
export const wait = async (id, room, ms = 6000, chat = false) => { const l = open.get(key(id, room, chat)); if (l && l.busy && !l.turn) await Promise.race([l.up, new Promise((ok) => setTimeout(ok, ms))]); };
export function hang(room) { for (const l of open.values()) if (!l.chat && (!room || l.room === room)) l.turn ? (l.closing = true) : drop(l); }
export function turn(id, r, on) {
  const l = open.get(key(id, r.room, r.chat)); l.busy = l.used = true; clearTimeout(l.idle); let stopped = false; const out = { text: '', sid: l.sid, error: '', limit: false, auth: false, usage: null }; let ok; const done = new Promise((x) => { ok = x; });
  const t = l.turn = { text: '', err: '', on, end(x) { if (l.turn !== t) return; l.turn = null; l.busy = false; clearTimeout(cap); out.text = x.error ? t.text : x.text || t.text; out.error = stopped ? '' : x.error || ''; out.sid = l.sid; out.stopped = stopped; if (out.error) { out.limit = eng.isLimit(out.error); out.auth = !out.limit && eng.isAuth(out.error); if (!out.text && !out.limit && !out.auth) out.dropped = true; } if (l.closing || out.error) drop(l); else settle(l); ok(out); } };
  const cap = setTimeout(() => { t.end({ error: 'It took too long.' }); }, 30 * 60e3); KIND[id].say(l, r.prompt);
  return { done, stop: () => { if (stopped) return; stopped = true; try { KIND[id].cut(l); } catch { /* gone */ } setTimeout(() => { if (l.turn === t) { t.end({}); drop(l); } }, 2500).unref(); } };
}
