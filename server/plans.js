// How much of each plan is left, read from the official tools themselves. If a service does not say, nothing is made up.
import { ENGINES } from './config.js';
import * as eng from './engines.js';
import { emit } from './bus.js';

const num = (x0) => { const x = x0 && typeof x0 === 'object' ? x0.val ?? x0.value : typeof x0 === 'string' && x0.trim() ? Number(x0) : x0; return typeof x === 'number' && Number.isFinite(x) ? Math.max(0, Math.min(100, x)) : null; }, coin = (x) => { const v = x && typeof x === 'object' ? x.val ?? x.value ?? 0 : x; return Number.isFinite(Number(v)) && v !== null && v !== undefined ? Number(v) : null; }, at = (x) => { if (x == null || x === '') return 0; const t = typeof x === 'number' ? (x < 1e12 ? x * 1000 : x) : Date.parse(x); return Number.isFinite(t) ? t : 0; };
const span = (m) => m == null ? 'Plan' : m <= 360 ? `${Math.round(m / 60)} hours` : m <= 1500 ? 'Day' : m <= 10500 ? 'Week' : 'Month';
export const READ = {
  claude(r) { const l = r?.rate_limits; if (!r?.rate_limits_available || !l) return []; return [['five_hour', '5 hours'], ['seven_day', 'Week']].map(([k, name]) => ({ name, used: num(l[k]?.utilization_precise ?? l[k]?.utilization), resets: at(l[k]?.resets_at) })); },
  chatgpt(r) { const l = r?.rateLimits; return [l?.primary, l?.secondary].filter(Boolean).map((w) => ({ name: span(w.windowDurationMins), used: num(w.usedPercent), resets: at(w.resetsAt) })); },
  grok(r) { const c = r?.config || r?.billingConfig || r; if (!c) return []; const p = c.currentPeriod || {}, a = at(p.start || c.billingPeriodStart), z = at(p.end || c.billingPeriodEnd); const h = Array.isArray(c.history) ? c.history[c.history.length - 1] : null, cap = coin(c.monthlyLimit ?? c.monthly_limit), spent = coin(h?.includedUsed ?? h?.totalUsed), used = num(c.creditUsagePercent ?? c.credit_usage_percent ?? p.creditUsagePercent) ?? (cap > 0 && spent != null ? Math.min(100, spent / cap * 100) : null); return [{ name: a && z ? span((z - a) / 6e4) : 'Plan', used, resets: z }]; }
};
// The window that runs out first is the one that matters.
export function sum(list, now = Date.now()) { const w = list.filter((x) => x.used != null).map((x) => x.resets && x.resets <= now ? { ...x, used: 0, resets: 0 } : x); if (!w.length) return null; const top = [...w].sort((a, b) => b.used - a.used)[0]; return { used: top.used, resets: top.resets, name: top.name, windows: w, at: now }; }
const ASK = {
  claude: { args: ['-p', '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose', '--strict-mcp-config', '--no-session-persistence'], go: (s) => { s({ type: 'control_request', request_id: 'i', request: { subtype: 'initialize' } }); s({ type: 'control_request', request_id: 'u', request: { subtype: 'get_usage', skip_behaviors: true } }); }, got: (m) => m.type === 'control_response' && m.response?.request_id === 'u' ? (m.response.subtype === 'success' ? { ok: m.response.response } : { no: m.response.error }) : null },
  chatgpt: { args: ['app-server'], go: (s) => s({ id: 1, method: 'initialize', params: { clientInfo: { name: 'oddman_os', title: 'Oddman OS', version: '1.10.0' } } }), next: (m, s) => { if (m.id === 1) { s({ method: 'initialized' }); s({ id: 2, method: 'account/rateLimits/read' }); } }, got: (m) => m.id === 2 ? (m.error ? { no: m.error.message } : { ok: m.result }) : null },
  grok: { args: ['agent', '--no-leader', 'stdio'], go: (s) => s({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: 1, clientCapabilities: { fs: { readTextFile: false, writeTextFile: false }, terminal: false } } }), next: (m, s) => { if (m.id === 1) s({ jsonrpc: '2.0', id: 2, method: '_x.ai/billing', params: {} }); }, got: (m) => m.id === 2 && !m.method ? (m.error ? { no: `${m.error.message} ${m.error.data || ''}` } : { ok: m.result }) : null }
};
export const probe = (id) => new Promise((ok) => {
  const a = ASK[id]; let c, buf = '', over = false; try { c = eng.launch(id, a.args); } catch (e) { return ok({ no: e.message }); }
  const end = (x) => { if (over) return; over = true; clearTimeout(t); eng.kill(c); ok(x); }, t = setTimeout(() => end({ no: 'No answer.' }), 40000), s = (o) => c.stdin.write(JSON.stringify(o) + '\n');
  c.stdout.setEncoding('utf8'); c.stdout.on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { let m; try { m = JSON.parse(buf.slice(0, i)); } catch { m = null; } buf = buf.slice(i + 1); if (!m) continue; a.next?.(m, s); const g = a.got(m); if (g) end(g); } }); c.stderr.resume(); c.on('error', (e) => end({ no: e.message })); c.on('close', () => end({ no: 'It closed early.' })); a.go(s);
});
const last = {}, busy = {};
export async function read(id, gap = 45000) {
  const s = eng.status[id]; if (!s.direct) { if (s.quiet !== 'signin') { s.quiet = 'signin'; emit('refresh', 'engines'); } return s.limit; } if (busy[id]) return s.limit; if (Date.now() - (last[id] || 0) < gap) return s.limit; last[id] = Date.now(); busy[id] = true;
  try { const r = await probe(id), x = r.ok ? sum(READ[id](r.ok)) : null; if (x) { s.limit = { ...x, at: Date.now() }; s.quiet = ''; if (s.rest && x.used < 99) eng.rest(id, 0); emit('refresh', 'engines'); } else { s.quiet = r.ok ? 'no number' : /auth|sign|log ?in|unauthor/i.test(r.no || '') ? 'signin' : 'no answer'; emit('refresh', 'engines'); if (process.env.ENGINE_DEBUG) console.log('plan', id, s.quiet); } } finally { busy[id] = false; } return s.limit;
}
export const readAll = (gap) => Promise.all(ENGINES.map((e) => read(e, gap).catch(() => null)));
let soon; export const later = () => { clearTimeout(soon); soon = setTimeout(() => readAll(), 8000); soon.unref(); };
