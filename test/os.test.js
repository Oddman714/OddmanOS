import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import { spawn, execFileSync } from 'node:child_process';

const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'os-')), PORT = 18000 + Math.floor(Math.random() * 1000), GH = PORT + 1000;
process.env.DATA_DIR = path.join(DIR, 'unit'); process.env.NO_ISOLATION = '1'; process.env.GITHUB_TOKEN = 'x'; process.env.GITHUB_API = `http://127.0.0.1:${GH}`;
fs.writeFileSync(path.join(DIR, 'codex'), `#!/bin/sh\nif [ "$2" = status ]; then echo 'Not logged in'; exit 1; fi\nprintf 'Welcome to Codex\\n1. Open this link in your browser\\n   \\033[94mhttps://auth.openai.com/codex/device\\033[0m\\n2. Enter this one-time code (expires in 15 minutes)\\n   \\033[94mABCD-12EF9\\033[0m\\n'; sleep 1; echo 'Error logging in: device code was denied (https://auth.openai.com/x)'; exit 1\n`, { mode: 0o755 }); process.env.CODEX_BIN = path.join(DIR, 'codex');
const cfg = await import('../server/config.js'); cfg.prepare();
const db = await import('../server/db.js'), ws = await import('../server/workspace.js'), imp = await import('../server/importer.js'), brain = await import('../server/brain.js'), flows = await import('../server/flows.js'), mcp = await import('../server/mcp.js'), gh = await import('../server/github.js'), eng = await import('../server/engines.js');
const sha = (b) => crypto.createHash('sha1').update(`blob ${b.length}\0`).update(b).digest('hex');
after(() => fs.rmSync(DIR, { recursive: true, force: true }));

test('rooms cannot be escaped', () => {
  const r = brain.createRoom('Safe'), w = ws.ensure(r);
  for (const p of ['../x', '../../os.db', 'a/../../x', '.git/config']) assert.throws(() => ws.safe(r, p)); assert.ok(ws.safe(r, '/etc/passwd').startsWith(fs.realpathSync(w)));
  fs.symlinkSync('/etc', path.join(w, 'link')); fs.symlinkSync('/etc/nope', path.join(w, 'dead')); assert.throws(() => ws.safe(r, 'link/passwd')); assert.throws(() => ws.put(r, 'dead', 'x')); assert.throws(() => ws.put(r, 'link/x', 'x'));
  assert.equal(ws.put(r, 'a/b.txt', 'hi'), 'a/b.txt'); assert.equal(ws.unique(r, 'a/b.txt'), 'a/b-2.txt');
});
test('undo restores exactly', async () => {
  const r = brain.createRoom('Undo'); ws.put(r, 'keep.txt', '1'); const a = await ws.snapshot(r, 'a'); ws.put(r, 'keep.txt', '2'); ws.put(r, 'new/x.txt', 'n'); const b = await ws.snapshot(r, 'b');
  assert.deepEqual((await ws.changed(r, a, b)).map((c) => c.how + c.path).sort(), ['Anew/x.txt', 'Mkeep.txt']); await ws.restore(r, a, 'undo'); assert.equal(fs.readFileSync(ws.safe(r, 'keep.txt'), 'utf8'), '1'); assert.ok(!fs.existsSync(path.join(ws.ensure(r), 'new/x.txt')));
});
const CG = [{ title: 'Dragon plan', conversation_id: 'c1', update_time: 1700000000.5, current_node: 'c', mapping: { r: { id: 'r', parent: null, children: ['a'], message: null }, a: { parent: 'r', children: ['b', 'c'], message: { author: { role: 'user' }, content: { content_type: 'text', parts: ['Hatch the egg'] } } }, b: { parent: 'a', children: [], message: { author: { role: 'assistant' }, content: { content_type: 'text', parts: ['WRONG BRANCH'] } } }, c: { parent: 'a', children: [], message: { author: { role: 'assistant' }, content: { content_type: 'text', parts: ['Twelve frames work well'] } } } } }];
const CL = [{ uuid: 'u1', name: 'World notes', updated_at: '2026-01-02T03:04:05Z', chat_messages: [{ sender: 'human', text: 'Name the village', content: [] }, { sender: 'assistant', text: '', content: [{ type: 'text', text: 'Emberfall' }] }] }];
const GK = { conversations: [{ conversation: { id: 'g1', title: 'X trends', modify_time: '2026-03-01T00:00:00Z' }, responses: [{ response: { sender: 'human', message: 'What is hot' } }, { response: { sender: 'ASSISTANT', message: 'Pixel dragons' } }] }] };
test('all three exports import, search, and re-import cleanly', () => {
  const d = path.join(DIR, 'x'); fs.mkdirSync(d); for (const [n, f, j] of [['cg', 'conversations.json', CG], ['cl', 'conversations.json', CL], ['gk', 'ttl/30d/export_data/prod-grok-backend.json', GK]]) { fs.mkdirSync(path.join(d, n, path.dirname(f)), { recursive: true }); fs.writeFileSync(path.join(d, n, f), JSON.stringify(j)); execFileSync('python3', ['-c', `import shutil;shutil.make_archive(${JSON.stringify(path.join(d, n))},'zip',${JSON.stringify(path.join(d, n))})`]); assert.equal(imp.importFile(path.join(d, n + '.zip')).added, 1, n); }
  assert.deepEqual(imp.importFile(path.join(d, 'cg.zip')), { added: 0, updated: 0, by: {} }); const body = db.one("SELECT body FROM library WHERE source='chatgpt'").body; assert.match(body, /You: Hatch the egg\n\nChatGPT: Twelve frames/); assert.doesNotMatch(body, /WRONG/);
  assert.equal(db.search('emberfall')[0].title, 'World notes'); assert.equal(db.search('pixel dragons', { source: 'grok' }).length, 1); assert.deepEqual(db.search('"; DROP TABLE x --'), []); fs.writeFileSync(path.join(d, 'no.zip'), 'nope'); assert.throws(() => imp.importFile(path.join(d, 'no.zip')), /could not find any chats/);
});
test('memory refuses secrets and duplicates', () => { const a = brain.remember('Ryan ships on Railway', 'you'); assert.equal(brain.remember('ryan ships on railway', 'claude'), a); for (const s of ['my password is hunter22', 'key sk-abcdefghijklmnopqrst', 'card 4111 1111 1111 1111']) assert.throws(() => brain.remember(s, 'you')); });
test('bridge tools check their input and stay in their lane', async () => {
  const call = (c, name, args) => mcp.rpc(c, { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }); const out = (await mcp.rpc({}, { jsonrpc: '2.0', id: 1, method: 'tools/list' })).result.tools.map((t) => t.name);
  assert.ok(out.includes('save_chat') && !out.includes('github_push') && !out.includes('pass_to')); assert.match((await call({}, 'save_chat', { app: 'claude', title: 'From the app', transcript: 'You: moss golem' })).result.content[0].text, /Saved/); assert.equal(db.search('moss golem')[0].title, 'From the app');
  assert.equal((await call({}, 'save_chat', { app: 'bad', title: 'x', transcript: 'y' })).result.isError, true); assert.equal((await call({}, 'read_file', { room: 'Safe', path: '../../os.db' })).result.isError, true); assert.ok((await call({}, 'github_push', { message: 'x' })).error);
  assert.equal(await mcp.rpc({}, { jsonrpc: '2.0', method: 'notifications/initialized' }), null);
});
test('flows fire once a day, catch up briefly, and respect the time zone', () => {
  db.kv.set('tz', 'America/New_York'); assert.deepEqual(flows.clock(Date.UTC(2026, 11, 23, 2, 5)), { date: '2026-12-22', mins: 21 * 60 + 5, day: 2 }); assert.throws(() => flows.save({ title: 'x', at: '25:00', steps: [{ who: 'o', task: 'y' }] })); assert.throws(() => flows.save({ title: 'x', steps: [] }));
  const now = flows.clock().mins, hh = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; if (now > 1) { const id = flows.save({ title: 'Past', at: hh(now - 1), steps: [{ who: 'o', task: 'y' }] }); flows.tick(); assert.equal(db.all('SELECT * FROM flowruns WHERE flow=?', id).length, 0, 'a time that already passed waits for tomorrow'); eng.status.claude.on = true; db.run("UPDATE flows SET last='' WHERE id=?", id); const q = brain.queue; flows.tick(); flows.tick(); assert.equal(db.all('SELECT * FROM flowruns WHERE flow=?', id).length, 1); flows.halt(id); eng.status.claude.on = false; assert.ok(q); }
});
test('errors are read correctly', () => { for (const s of ['Claude usage limit reached', 'The usage limit has been reached', '429 Too Many Requests']) assert.ok(eng.isLimit(s), s); for (const s of ['Not logged in · Please run /login', 'Invalid authentication credentials', '401 Unauthorized']) assert.ok(eng.isAuth(s) && !eng.isLimit(s), s); assert.ok(!eng.isLimit('file not found')); });
test('phone sign-in shows the link, the code, and a plain reason if it fails', async () => { eng.login('chatgpt'); await new Promise((r) => setTimeout(r, 600)); const v = eng.loginView('chatgpt'); assert.deepEqual([v.state, v.url, v.code], ['waiting', 'https://auth.openai.com/codex/device', 'ABCD-12EF9']); await new Promise((r) => setTimeout(r, 1200)); assert.equal(eng.loginView('chatgpt').state, 'failed'); assert.match(eng.loginView('chatgpt').note, /device code was denied/); });
test('GitHub: pull, plan, push only what changed, refuse surprises', async () => {
  const files = { 'index.html': Buffer.from('<h1>v1'), 'lib/a.js': Buffer.from('1') }, seen = []; let head = 'h1'; const zip = path.join(DIR, 'repo.zip'); const mk = () => { const d = path.join(DIR, 'rz'); fs.rmSync(d, { recursive: true, force: true }); for (const [k, v] of Object.entries(files)) { fs.mkdirSync(path.join(d, 'me-repo-h1', path.dirname(k)), { recursive: true }); fs.writeFileSync(path.join(d, 'me-repo-h1', k), v); } execFileSync('python3', ['-c', `import shutil;shutil.make_archive(${JSON.stringify(zip.slice(0, -4))},'zip',${JSON.stringify(d)})`]); };
  const s = http.createServer(async (q, r) => { let b = ''; for await (const c of q) b += c; const j = b ? JSON.parse(b) : 0, ok = (x) => r.end(JSON.stringify(x)), u = q.url; if (q.method !== 'GET') seen.push([q.method, u, j]); if (u === '/repos/me/repo') return ok({ default_branch: 'main' }); if (u.includes('/git/ref/')) return ok({ object: { sha: head } }); if (u.includes('/git/commits/') && q.method === 'GET') return ok({ tree: { sha: 't' } }); if (u.includes('/git/trees/')) return ok({ tree: Object.entries(files).map(([p, v]) => ({ path: p, type: 'blob', mode: '100644', sha: sha(v) })) }); if (u.includes('/zipball/')) { mk(); return r.end(fs.readFileSync(zip)); } if (u.endsWith('/git/blobs')) return ok({ sha: sha(Buffer.from(j.content, 'base64')) }); return ok({ sha: 'new' }); }).listen(GH);
  try {
    const r = brain.createRoom('Repo'); assert.equal((await gh.pull(r, 'me/repo', '')).files, 2); assert.deepEqual((await gh.plan(r)).add, []);
    ws.put(r, 'index.html', '<h1>v2'); ws.put(r, '.env', 'SECRET=1'); ws.put(r, 'uploads/x.png', 'x'); const p = await gh.plan(r); assert.deepEqual(p.add.map((f) => f.path), ['index.html']);
    ws.put(r, 'index.html', '<h1>v3'); await assert.rejects(gh.push(r, 'm', p), /changed after you were asked/); ws.put(r, 'index.html', '<h1>v2'); files['index.html'] = Buffer.from('<h1>someone else'); await assert.rejects(gh.push(r, 'm', p), /changed on GitHub/); assert.deepEqual((await gh.plan(r)).clash, ['index.html']); files['index.html'] = Buffer.from('<h1>v1');
    const done = await gh.push(r, 'Ship it', p); assert.equal(done.files, 1); assert.equal(seen.at(-1)[0], 'PATCH'); assert.equal(seen.at(-1)[2].force, false); assert.equal(seen.filter((x) => x[1].endsWith('/git/trees'))[0][2].tree.length, 1);
  } finally { s.close(); }
});
test('the locked door', async () => {
  const c = spawn('node', ['--disable-warning=ExperimentalWarning', new URL('../server/index.js', import.meta.url).pathname], { env: { ...process.env, DATA_DIR: path.join(DIR, 'srv'), PORT, PASSCODE: 'correct-horse', CLAUDE_BIN: 'none', CODEX_BIN: 'none', GROK_BIN: 'none' } }), B = `http://127.0.0.1:${PORT}`;
  try {
    for (let i = 0; i < 60; i++) { try { if ((await fetch(B + '/health')).ok) break; } catch { await new Promise((r) => setTimeout(r, 150)); } }
    const f = (p, o = {}) => fetch(B + p, o), post = (p, b, h = {}) => f(p, { method: 'POST', headers: { 'X-OS': '1', ...h }, body: JSON.stringify(b) });
    assert.equal((await f('/api/state')).status, 401); assert.equal((await f('/api/events')).status, 401); assert.equal((await post('/api/login', { passcode: 'wrong' })).status, 401); const ok = await post('/api/login', { passcode: 'correct-horse' }), Cookie = ok.headers.get('set-cookie').split(';')[0]; assert.match(ok.headers.get('set-cookie'), /HttpOnly; SameSite=Lax/);
    assert.equal((await f('/api/state', { headers: { Cookie } })).status, 200); assert.equal((await f('/api/rooms', { method: 'POST', headers: { Cookie }, body: '{}' })).status, 403, 'cross-site posts blocked'); assert.equal((await f('/api/state', { headers: { Cookie: Cookie.slice(0, -2) + 'xx' } })).status, 401);
    const room = (await (await post('/api/rooms', { title: 'R' }, { Cookie })).json()).id, up = await f(`/api/upload?room=${room}&name=${encodeURIComponent('../../evil.html')}`, { method: 'PUT', headers: { Cookie, 'X-OS': '1' }, body: '<script>1</script>' }), pth = (await up.json()).path; assert.match(pth, /^uploads\/[^/]+$/);
    const st = await (await f('/api/state', { headers: { Cookie } })).json(), pv = st.rooms[0].preview, page = await f(`/p/${pv}/${pth}`); assert.equal(page.status, 200); assert.match(page.headers.get('content-security-policy'), /^sandbox (?!.*allow-same-origin)/); assert.equal((await f(`/p/${pv}/..%2f..%2fos.db`)).status, 404); assert.equal((await f('/../server/index.js')).status, 404); assert.equal((await f('/%2e%2e%2fpackage.json')).status, 404);
    assert.equal((await post('/mcp/run', { jsonrpc: '2.0', id: 1, method: 'tools/list' })).status, 401); assert.equal((await post('/mcp/x/' + '0'.repeat(48), {})).status, 404); const br = new URL(st.bridge).pathname; assert.equal((await (await post(br, { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18' } })).json()).result.serverInfo.name, 'oddman-os'); await post('/api/bridge/reset', {}, { Cookie }); assert.equal((await post(br, {})).status, 404);
    const rg = await f(`/p/${pv}/${pth}`, { headers: { Range: 'bytes=0-6' } }); assert.equal(rg.status, 206); assert.equal(await rg.text(), '<script'); for (let i = 0; i < 6; i++) await post('/api/login', { passcode: 'no' }); assert.equal((await post('/api/login', { passcode: 'correct-horse' })).status, 429);
  } finally { c.kill(); }
});
