// What Grok Bot really receives. The real server, a Grok that cuts every delivery at 4,000 characters, and a bot that runs the very commands it was sent.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';

const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'gb-')), PORT = 20000 + Math.floor(Math.random() * 2000), CUT = 4000, AIM = 3000;
process.env.DATA_DIR = path.join(DIR, 'data'); process.env.NO_ISOLATION = '1'; process.env.PORT = String(PORT); process.env.PASSCODE = 'only-a-test';
for (const b of ['codex', 'grok', 'claude']) { fs.writeFileSync(path.join(DIR, b), '#!/bin/sh\nexit 1\n', { mode: 0o755 }); process.env[`${b.toUpperCase()}_BIN`] = path.join(DIR, b); }
await import('../server/index.js');
const g = await import('../server/grokbot.js'), brain = await import('../server/brain.js'), eng = await import('../server/engines.js'), ws = await import('../server/workspace.js'), crew = await import('../server/crew.js'), db = await import('../server/db.js');
after(() => fs.rmSync(DIR, { recursive: true, force: true }));
const nap = (ms) => new Promise((r) => setTimeout(r, ms)), until = async (f, why) => { for (let i = 0; i < 400; i++) { const x = await f(); if (x) return x; await nap(20); } throw new Error('waited too long: ' + why); };
const sh = (c) => new Promise((ok) => execFile('bash', ['-c', c], { cwd: DIR, maxBuffer: 5e7, env: { PATH: process.env.PATH } }, (e, out) => ok(out))), code = async (u, o) => (await fetch(u, o)).status;
const HOST = `http://127.0.0.1:${PORT}`, sent = [], open_ = (m) => m.how.match(/^curl -sS '[^']+\/task\/[^']+'$/m)[0];
g.io.safe = async () => {}; g.io.fetch = async (u, o) => { const raw = Buffer.from(o.body).toString('utf8').slice(0, CUT); sent.push({ url: String(u), size: o.body.length, raw, ...JSON.parse(raw) }); return new Response('{}', { status: 200 }); };
const ready = async () => { for (const e of ['claude', 'chatgpt']) Object.assign(eng.status[e], { on: true, rest: 0 }); Object.assign(eng.status.grok, { on: true, direct: false, rest: 0 }); };
await until(async () => { try { return await code(HOST + '/health'); } catch { return 0; } }, 'server'); await nap(1500);
g.view(HOST); await g.save({ url: 'https://api2.cursor.sh/automations/webhook/zz', key: 'k'.repeat(12), name: 'Reuben' }); await until(() => sent.length, 'check');
const hello = sent[0]; assert.equal(hello.whole_request_included, true); assert.doesNotMatch(hello.how, /\/task\//); assert.match(await sh(hello.how.match(/curl -sS --data-binary[\s\S]*?\nEND/)[0]), /Connection check passed/); await until(() => g.on(), 'on');
const words = (n, tag) => { let s = `${tag}: say "it's done" \\ then `; for (let i = 0; s.length < n; i++) s += `word${i} `; return s.slice(0, n - 1) + '#'; };
const art = crew.add({ look: 'shroom', name: 'Art', about: 'Pictures', on: 'bot' }), L = g.of(art.id); await L.save({ url: 'https://api2.cursor.sh/automations/webhook/art', key: 'k'.repeat(12), name: 'Art' }); await until(() => sent[1], 'check'); await fetch(sent[1].reply_to, { method: 'POST', body: 'hi' }); await until(() => L.on(), 'art on');
const tool = async (d, name, args) => (await fetch(d.full_request_at.replace(/\/task\/.*/, `/tools/${d.ticket}`), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tool: name, arguments: args }) })).text();
const LENGTHS = [399, 400, 401, 1200, 1299, 1301, 1900, 3500, 6001, 12000];

async function check(d, task, { files = 0 } = {}) {
  assert.ok(d.size <= AIM, `${task.length}: ${d.size} on the wire`); assert.deepEqual(Object.keys(d).slice(3, 9), ['ticket', 'reply_to', 'full_request_at', 'whole_request_included', 'message', 'how']);
  assert.equal(d.whole_request_included, false, 'a room message always has more behind it'); assert.ok(d.message.startsWith(`Open the full request before you do anything:\n${open_(d)}`)); assert.match(d.how, /First open the full request, always/);
  if (!d.message.endsWith('\n' + task)) assert.match(d.message, /This is NOT the whole task[\s\S]*stops here on purpose, [\d,]+ more characters/); else assert.doesNotMatch(d.message, /NOT the whole/);
  const j = await (await fetch(d.full_request_at + '&format=json')).json(); assert.equal(j.task, task); assert.equal(j.task_length, task.length); assert.equal(j.attachments.length, files); assert.match(j.how, /You are Reuben/); assert.match(j.how, /send the picture itself first/); assert.ok(j.message.includes(`Your task now: ${task}`), 'the stored message is whole'); assert.equal(j.message_length, j.message.length);
  const page = await sh(open_(d)); assert.ok(page.includes(`nothing left out)\n\n${task}\n\nEND OF THE TASK`), 'the page has the exact task'); assert.ok(page.indexOf(task) < 80, 'and it comes first'); assert.ok(page.includes(j.how) && page.includes(j.message), 'the page has the complete how and message'); return { j, page };
}
const answer = async (d, t) => assert.match(await sh(`curl -sS --data-binary '${t}' '${d.reply_to}'`), /^Delivered/);

test('direct messages arrive exactly, short or long, with and without files and history', async () => {
  for (const history of [0, 60]) for (const files of [0, 2]) {
    await ready(); const room = brain.createRoom(`Direct ${history} ${files}`); brain.setTalk(room, false); for (let i = 0; i < history; i++) brain.say(room, i % 2 ? 'claude' : 'you', `old line ${i} ` + 'lorem ipsum '.repeat(60)); for (let i = 0; i < 40; i++) db.run("INSERT INTO memories(text,room,who,ts) VALUES(?,?,?,?)", `Remember ${room} ${i} ` + 'fact '.repeat(20), room, 'you', Date.now());
    const l = files ? [ws.put(room, "it's a plan.txt", 'The secret word is heron.'), ws.put(room, 'b.txt', 'two')] : [];
    for (const n of LENGTHS) { const task = words(n, `D${history}${files}`), k = sent.length; brain.send(room, { text: task, to: 'grok', files: l }); const d = await until(() => sent[k], 'delivery'), { j, page } = await check(d, task, { files }); if (files) { assert.deepEqual(j.attachments.map((x) => x.path), l); assert.match(await sh(j.attachments[0].see), /heron/); assert.match(page, /look inside: curl/); } if (history && n < 402) assert.match(j.message, /old line 5\d/); await answer(d, `ok ${n}`); await until(() => !brain.running().some((r) => r.room === room), 'finished'); assert.equal(brain.messages(room).at(-1).text, `ok ${n}`); }
  }
});
test('a task bigger than Grok will carry: the first few hundred characters are enough to get all of it back', async () => {
  await ready(); const room = brain.createRoom('Too big'); brain.setTalk(room, false); for (const n of [CUT + 1, 9000, 25000, 39900]) {
    const task = words(n, 'BIG'), k = sent.length; brain.send(room, { text: task, to: 'grok' }); const d = await until(() => sent[k], 'big'); assert.ok(d.size <= AIM); await check(d, task);
    // even if Grok cut the delivery far harder than it does, the ticket and both addresses are whole
    const stub = d.raw.slice(0, 500), at = stub.match(/^\{"ticket":"(\w+)","reply_to":"([^"]+)","full_request_at":"([^"]+)","whole_request_included":false,/); assert.ok(at, stub); assert.ok(stub.indexOf('"how"') < 0 && stub.indexOf('full_request_at') < stub.indexOf('"message"'));
    const got = await sh(`curl -sS '${at[3]}&format=json'`), j = JSON.parse(got); assert.equal(j.task, task); assert.ok(j.message.includes(task)); assert.ok(j.how.length > 2000); await sh(`curl -sS --data-binary 'got it all' '${at[2]}'`); await until(() => !brain.running().length, 'finished'); assert.equal(brain.messages(room).at(-1).text, 'got it all');
  }
});
test('handoffs arrive exactly, and the short line in the chat says it is short', async () => {
  await ready(); const room = brain.createRoom('Handoffs'), far = brain.createRoom('Other room'); brain.setTalk(room, false); brain.setTalk(far, false); ws.put(room, 'cover.txt', 'heron');
  for (const n of [...LENGTHS, 30000]) for (const away of [false, true]) {
    const task = words(n, 'H'); let k = sent.length; brain.send(room, { text: '@Art pass it on' }); const a = await until(() => sent[k], 'art'); assert.match(a.url, /art$/); k = sent.length; assert.doesNotMatch(await tool(a, 'pass_to', { to: 'grok', task, ...(away ? { room: 'Other room', files: ['cover.txt'] } : {}) }), /too long|cannot|not /i); await answer(a, 'passed on');
    const d = await until(() => sent[k], 'handoff'), j = await (await fetch(d.full_request_at + '&format=json')).json(); assert.match(d.url, /zz$/);
    if (away) { assert.ok(j.task.endsWith(task)); assert.match(j.task, /^\(From "Handoffs"/); assert.equal(j.attachments.length, 1); assert.ok(d.size <= AIM); } else await check(d, task);
    const line = brain.messages(away ? far : room).filter((m) => m.kind === 'pass').at(-1).text; if (n <= 400) assert.equal(line, task); else assert.match(line, /… \(the start of [\d,]+ characters\. The teammate has all of it\)$/); await answer(d, 'ok'); await until(() => !brain.running().length, 'finished');
  }
const k = sent.length; brain.send(room, { text: '@Art pass it on' }); const a = await until(() => sent[k], 'art'); assert.match(await tool(a, 'pass_to', { to: 'grok', task: 'x'.repeat(40001) }), /too long to hand over/); await answer(a, 'ok'); await until(() => !brain.running().length, 'finished');
});
test('accents and emoji never tip a delivery over the limit, and are never cut in half', async () => {
  await ready(); const room = brain.createRoom('Signs'); brain.setTalk(room, false);
  for (const task of ['é'.repeat(400), '🌙'.repeat(300), '"\\'.repeat(700), 'line\n'.repeat(500)].map((t) => t.trim())) { const k = sent.length; brain.send(room, { text: task, to: 'grok' }); const d = await until(() => sent[k], 'signs'); assert.ok(d.size <= AIM); assert.ok(d.message.isWellFormed()); assert.equal((await (await fetch(d.full_request_at + '&format=json')).json()).task, task); await answer(d, 'ok'); await until(() => !brain.running().length, 'finished'); }
});
test('follow-ups down the open line carry the same small message and the same full page', async () => {
  await ready(); const room = brain.createRoom('Line'); brain.setTalk(room, false); let k = sent.length; brain.send(room, { text: 'first', to: 'grok' }); let id = (await until(() => sent[k], 'first')).ticket; const link = sent[k].reply_to.split('/reply/')[0]; await answer(sent[k], 'ok'); await until(() => !brain.running().length, 'finished');
  for (const n of LENGTHS) { const task = words(n, 'L'), wait = fetch(`${link}/next/${id}`).then((r) => r.text()); await nap(60); k = sent.length; brain.send(room, { text: task, to: 'grok' }); const got = await wait; assert.equal(sent.length, k, 'nobody had to wake it'); assert.ok(got.length <= AIM); assert.match(got.slice(0, 420), /^TICKET \w+\nREPLY TO \S+\nFULL REQUEST \S+\n/); if (n <= 1200) assert.ok(got.trimEnd().endsWith('\n' + task)); else assert.match(got, /This is NOT the whole task/);
    const page = await sh(got.match(/^curl -sS '[^']+\/task\/[^']+'$/m)[0]); assert.ok(page.includes(`nothing left out)\n\n${task}\n\nEND OF THE TASK`)); id = got.match(/reply\/(\w+)/)[1]; await fetch(`${link}/reply/${id}`, { method: 'POST', body: 'ok' }); await until(() => !brain.running().length, 'finished'); }
});
test('a task is taken by one run only, and a closed ticket gives nothing away', async () => {
  await ready(); const room = brain.createRoom('Once'); brain.setTalk(room, false); const k = sent.length; brain.send(room, { text: words(2000, 'POST IT'), to: 'grok' }); const d = await until(() => sent[k], 'once'), line = d.full_request_at.replace('via=wake', 'via=line');
  assert.equal(await code(d.full_request_at), 200); const r = await fetch(line); assert.equal(r.status, 409); assert.doesNotMatch(await r.text(), /POST IT/); assert.match(await (await fetch(d.full_request_at)).text(), /opened before[\s\S]*do not post, book or send anything a second time/);
  assert.equal(await code(d.full_request_at, { method: 'POST', body: 'x' }) >= 400, true); await answer(d, 'done'); const gone = await fetch(d.full_request_at); assert.equal(gone.status, 410); assert.doesNotMatch(await gone.text(), /POST IT/); await until(() => !brain.running().length, 'finished'); assert.equal(sent.length, k + 1, 'nothing was sent twice');
});
test('only the bot it was meant for can open it, and a private room stays private', async () => {
  await ready(); const room = brain.createRoom('Secret'), other = brain.createRoom('Open room'); brain.setTalk(room, false); db.run('UPDATE rooms SET private=1 WHERE id=?', room); db.run('UPDATE rooms SET private=0 WHERE id=?', other); brain.say(other, 'you', 'unrelated chatter elsewhere');
  const k = sent.length; brain.send(room, { text: words(1500, 'HUSH'), to: 'grok' }); const d = await until(() => sent[k], 'private'), page = await (await fetch(d.full_request_at)).text(); assert.match(page, /This room is private/); assert.doesNotMatch(page, /unrelated chatter/);
  const wrong = d.full_request_at.replace(/\/g\/[0-9a-f]{48}/, `/g/${L.link()}`); assert.notEqual(wrong, d.full_request_at); const r = await fetch(wrong); assert.equal(r.status, 410); assert.doesNotMatch(await r.text(), /HUSH/); assert.ok(await code(d.full_request_at.replace(/\/g\/[0-9a-f]{48}/, '/g/' + 'a'.repeat(48))) >= 400); assert.equal(await code(d.full_request_at.replace(/task\/\w+/, 'task/nobody123456')), 410);
  const out = await tool(d, 'pass_to', { to: 'claude', task: 'tell them', room: 'Open room' }); assert.match(out, /private, so nothing leaves it/); await answer(d, 'ok');
});
test('a late bot can read what it missed and is told not to act on it', async () => {
  const room = brain.createRoom('Late'), k = sent.length, h = g.turn({ ctx: { room, run: 'zz' }, prompt: 'all of it', task: words(1800, 'LATE') }, { tool() {} }, { first: 60 }); assert.equal((await h.done).away, true); const page = await (await fetch(sent[k].full_request_at)).text(); assert.match(page, /LATE/); assert.match(page, /You are late[\s\S]*Do not post, book, send or buy anything/); assert.equal(await code(sent[k].full_request_at.replace(/task\/(\w+).*/, 'tools/$1')), 410); await fetch(sent[k].reply_to, { method: 'POST', body: 'sorry' }); assert.equal(await code(sent[k].full_request_at), 410);
});
