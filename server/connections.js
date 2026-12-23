// Connected apps: which ones each AI can reach through its own official account, and the gate that asks before anything is changed.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { ROOT, PORT, IS_ROOT, NAMES, ENGINES } from './config.js';
import { kv } from './db.js';
import { tidy } from './tools.js';
export { read, describe } from './tools.js';
import { emit } from './bus.js';
import * as eng from './engines.js';

const ETC = process.env.GATE_ETC || '/etc', script = path.join(ROOT, 'server', 'gate.cjs'), cmd = (id) => `'${process.execPath}' '${script}' ${id} ${PORT}`;
const MIRROR = `[ -z "$ODDMAN_APP" ] || exec '${process.execPath}' '${path.join(ROOT, 'server', 'mirror.cjs')}' ${PORT}`; // only does anything while a room is open in the Claude app
export const files = () => ({
  'claude-code/managed-settings.json': JSON.stringify({ allowManagedHooksOnly: true, hooks: { PreToolUse: [{ matcher: 'mcp__.*', hooks: [{ type: 'command', command: cmd('claude'), timeout: 1800 }] }], ...Object.fromEntries(['SessionStart', 'UserPromptSubmit', 'Stop'].map((k) => [k, [{ hooks: [{ type: 'command', command: MIRROR, timeout: 20 }] }]])) } }, null, 1),
  'codex/requirements.toml': `# Written by Oddman OS at every start.\nallow_managed_hooks_only = true\n\n[features]\nhooks = true\n\n[hooks]\nmanaged_dir = ${JSON.stringify(path.dirname(script))}\n\n[[hooks.PreToolUse]]\nmatcher = "^mcp__.*"\n\n[[hooks.PreToolUse.hooks]]\ntype = "command"\ncommand = ${JSON.stringify(cmd('chatgpt'))}\ntimeout = 1800\nstatusMessage = "Checking with the owner"\n`,
  'grok/requirements.toml': `# Written by Oddman OS at every start.\nallow_managed_hooks_only = true\n\n[[hooks.PreToolUse]]\nmatcher = ".*__.*"\nhooks = [ { type = "command", command = ${JSON.stringify(cmd('grok'))}, timeout = 1800 } ]\n`
});
// The rules live in root-owned system files that the bots can read but never change. Without them, connected apps stay off.
export function guard() {
  if (!IS_ROOT) return false;
  try { for (const [f, t] of Object.entries(files())) { const p = path.join(ETC, f); fs.mkdirSync(path.dirname(p), { recursive: true, mode: 0o755 }); fs.writeFileSync(p, t, { mode: 0o644 }); fs.chmodSync(p, 0o644); } eng.gated.on = true; return true; } catch (e) { console.error('Approval gate:', e.message); eng.gated.on = false; return false; }
}

/* ---------- who can reach what ---------- */
const save = () => { kv.set('apps', apps); emit('refresh', 'apps'); };
export const apps = { claude: [], chatgpt: [], grok: [], at: {}, ...kv.get('apps', {}) };
const put = (id, list) => { const seen = new Map(); for (const a of list) if (a.name && !/^oddman$/i.test(a.name)) seen.set(a.name.toLowerCase(), { ...a, name: String(a.name).slice(0, 60) }); const next = [...seen.values()].sort((a, b) => (b.on - a.on) || a.name.localeCompare(b.name)).slice(0, 80), same = JSON.stringify(next) === JSON.stringify(apps[id]); apps[id] = next; apps.at[id] = Date.now(); if (!same) save(); };
export const parseClaude = (t) => [...String(t).matchAll(/^\W*claude\.ai (.+?): .*? - (.+)$/gm)].map((m) => ({ name: m[1].trim(), on: /connected/i.test(m[2]) && !/not connected|fail/i.test(m[2]), note: /auth/i.test(m[2]) ? 'Needs signing in' : '' }));
export const parseInit = (servers) => (servers || []).filter((s) => /^claude\.ai /.test(s.name)).map((s) => ({ name: s.name.slice(10), on: ['connected', 'pending', 'cached'].includes(s.status), note: s.status === 'needs-auth' ? 'Needs signing in' : s.status === 'failed' ? 'Not answering' : '' }));
eng.events.on('servers', (s) => { const l = parseInit(s); if (l.length) put('claude', l); });
function chatgptApps() {
  return new Promise((ok) => {
    const c = eng.launch('chatgpt', ['app-server']), got = []; let buf = '', end = false; const done = (v) => { if (end) return; end = true; clearTimeout(t); eng.kill(c); ok(v); }, t = setTimeout(() => done(null), 40000), tx = (m) => c.stdin.write(JSON.stringify(m) + '\n');
    c.on('error', () => done(null)); c.on('close', () => done(null)); c.stderr.resume(); c.stdout.setEncoding('utf8');
    c.stdout.on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i); buf = buf.slice(i + 1); let m; try { m = JSON.parse(l); } catch { continue; } if (m.id === 1) { tx({ method: 'initialized' }); tx({ id: 2, method: 'app/list', params: { limit: 100 } }); } else if (m.id >= 2) { if (m.error) return done(null); got.push(...(m.result?.data || [])); if (m.result?.nextCursor && m.id < 8) tx({ id: m.id + 1, method: 'app/list', params: { limit: 100, cursor: m.result.nextCursor } }); else done(got.filter((a) => a.isAccessible).map((a) => ({ name: a.name, on: a.isEnabled !== false, note: '' }))); } } });
    tx({ id: 1, method: 'initialize', params: { clientInfo: { name: 'oddman_os', title: 'Oddman OS', version: '1.7.0' } } });
  });
}
let busy = null;
export const look = () => busy ||= (async () => {
  const on = (e) => eng.status[e].on && !eng.fake(e);
  await Promise.all([
    on('claude') && eng.quick('claude', ['mcp', 'list'], 60000).then((r) => { const l = parseClaude(r.out); if (l.length || r.code === 0) put('claude', l); }),
    on('chatgpt') && chatgptApps().then((l) => { if (l) put('chatgpt', l); }).catch(() => {}),
    on('grok') && eng.quick('grok', ['mcp', 'list', '--json'], 45000).then((r) => { try { const j = JSON.parse(r.out.slice(r.out.search(/[[{]/))), l = (Array.isArray(j) ? j : j.servers || []).filter((s) => s.name !== 'oddman').map((s) => ({ name: tidy(s.name), on: s.enabled !== false, note: '' })); put('grok', l); } catch { /* nothing to read */ } })
  ].filter(Boolean)); return view();
})().finally(() => { busy = null; });
export const LINKS = { claude: 'https://claude.ai/customize/connectors', chatgpt: 'https://chatgpt.com/apps', grok: 'https://grok.com/connectors' };
export const view = () => ({ gated: eng.gated.on, bots: ENGINES.map((id) => ({ id, name: NAMES[id], on: eng.status[id].on, link: LINKS[id], apps: apps[id], at: apps.at[id] || 0 })) });
