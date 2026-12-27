import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { pipeline } from 'node:stream/promises';
import { Transform } from 'node:stream';
import { Worker } from 'node:worker_threads';
import * as cfg from './config.js';
cfg.prepare();
const { all, one, run, kv, secret, uid, search, unindex, log } = await import('./db.js');
const inspire = await import('./inspire.js'), shop = await import('./shop.js'), hub = await import('./hub.js'), lock = await import('./lock.js'), eng = await import('./engines.js'), conn = await import('./connections.js'), voice = await import('./voice.js'), { kit } = await import('./kit.js'), grokbot = await import('./grokbot.js'), brain = await import('./brain.js'), flows = await import('./flows.js'), mcp = await import('./mcp.js'), ws = await import('./workspace.js'), github = await import('./github.js'), growth = await import('./growth.js'), pulse = await import('./pulse.js'), { checkup, firstLight } = await import('./checkup.js'), push = await import('./push.js'), lines = await import('./lines.js'), plans = await import('./plans.js'), budget = await import('./budget.js'), lead = await import('./lead.js'), morning = await import('./morning.js'), claudeapp = await import('./claudeapp.js'), { bus, emit } = await import('./bus.js');

const PUB = path.join(cfg.ROOT, 'public'), KEY = secret('cookie'), OK_PASS = cfg.PASSCODE.length >= 8;
const TYPES = { html: 'text/html; charset=utf-8', htm: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', mjs: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json', webmanifest: 'application/manifest+json', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', ico: 'image/x-icon', woff2: 'font/woff2', mp4: 'video/mp4', webm: 'video/webm', mp3: 'audio/mpeg', wav: 'audio/wav', pdf: 'application/pdf', txt: 'text/plain; charset=utf-8', md: 'text/plain; charset=utf-8', csv: 'text/plain; charset=utf-8', wasm: 'application/wasm', glb: 'model/gltf-binary' };
const type = (f) => TYPES[path.extname(f).slice(1).toLowerCase()] || 'application/octet-stream';
const eq = (a, b) => crypto.timingSafeEqual(crypto.createHash('sha256').update(String(a)).digest(), crypto.createHash('sha256').update(String(b)).digest());
const sign = (s) => crypto.createHmac('sha256', KEY + cfg.PASSCODE).update(s).digest('base64url');
// Wrong passcodes are counted per visitor, so a stranger guessing cannot lock the owner out. Railway sets X-Real-IP itself.
const gates = new Map(), flood = { n: 0, at: 0, lock: 0 };
const tries = (req) => { const key = String(req.headers['x-real-ip'] || req.socket.remoteAddress || ''); if (gates.size > 5000) gates.clear(); let g = gates.get(key); if (!g || Date.now() - g.at > 864e5) gates.set(key, g = { key, n: 0, lock: 0 }); g.at = Date.now(); return g; };
const HTTPS = (req) => (req.headers['x-forwarded-proto'] || '').split(',')[0] === 'https';
const trusted = (req) => { if (!OK_PASS) return false; const c = /(?:^|;\s*)os=([\w-]+)\.([\w-]+)/.exec(req.headers.cookie || ''); return !!c && eq(c[2], sign(c[1])) && Number(c[1]) > Date.now(); };
const keyOf = (req) => /(?:^|;\s*)osk=([0-9a-f]{48})/.exec(req.headers.cookie || '')?.[1] || '', crumb = (req, name, v, age) => `${name}=${v}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${HTTPS(req) ? '; Secure' : ''}`;
const need = (req) => !OK_PASS ? 'setup' : !trusted(req) || (lock.spent() && !lock.isOpen(keyOf(req))) ? 'login' : lock.isOpen(keyOf(req)) ? '' : 'pin', authed = (req) => !need(req);
class Bad extends Error { constructor(m, s = 400) { super(m); this.status = s; } }
const json = (res, body, status = 200, h = {}) => { const b = Buffer.from(JSON.stringify(body)); res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Content-Length': b.length, ...h }); res.end(b); };
async function body(req, max = 1.5e6) { const a = []; let n = 0; for await (const c of req) { n += c.length; if (n > max) throw new Bad('That is too long.', 413); a.push(c); } if (!n) return {}; try { return JSON.parse(Buffer.concat(a).toString('utf8')); } catch { throw new Bad('That request was not readable.'); } }
async function toDisk(req, max) { const f = path.join(cfg.dirs.tmp, uid(12)); let n = 0; try { await pipeline(req, new Transform({ transform(c, _, cb) { n += c.length; cb(n > max ? new Bad('That file is too large.', 413) : null, c); } }), fs.createWriteStream(f, { mode: 0o600 })); } catch (e) { fs.rmSync(f, { force: true }); throw e; } if (!n) { fs.rmSync(f, { force: true }); throw new Bad('That file was empty.'); } return f; }

const clients = new Map(); brain.hooks.watching = () => [...clients.values()].some((c) => c.visible);
bus.on('event', (e) => { const s = `data: ${JSON.stringify(e)}\n\n`; for (const c of clients.values()) c.res.write(s); });
setInterval(() => { for (const c of clients.values()) { if (c.visible) lock.touch(c.key); if (!lock.isOpen(c.key)) { c.res.end('data: {"type":"lock"}\n\n'); continue; } c.res.write(': hi\n\n'); } }, 20000).unref();
eng.events.on('login', (l) => emit('login', l)); eng.events.on('status', () => emit('refresh', 'engines'));
eng.events.on('spent', () => plans.later()); eng.events.on('ready', (id) => { log(id, '', `${cfg.NAMES[id]} signed in`); emit('refresh', 'engines'); brain.pump(); plans.read(id, 0); });

const midnight = () => { const c = flows.clock(); return Date.now() - c.mins * 60e3; };
const engines = () => cfg.ENGINES.map((id) => ({ id, label: cfg.NAMES[id], ...eng.status[id], rest: eng.resting(id, 'moon'), back: eng.resting(id, 'moon') ? brain.when(eng.resting(id, 'moon')) : '', fresh: eng.status[id].limit?.resets ? brain.when(eng.status[id].limit.resets) : '', bot: id === 'grok' && grokbot.on(), login: eng.loginView(id), today: one('SELECT count(*) AS n FROM runs WHERE engine=? AND started>?', id, midnight()).n }));
const rooms = () => all("SELECT r.id, r.title, r.repo, r.branch, r.site, r.talk, r.autofix, r.claudeapp, r.preview, r.updated, (SELECT who||char(31)||kind||char(31)||substr(text,1,90) FROM messages m WHERE m.room=r.id AND m.kind IN ('chat','file','note') ORDER BY m.id DESC LIMIT 1) AS tail, (SELECT meta FROM messages m WHERE m.room=r.id AND m.who='grok' ORDER BY m.id DESC LIMIT 1) AS lastg, (SELECT group_concat(DISTINCT who) FROM messages m WHERE m.room=r.id AND who IN ('claude','chatgpt','grok')) AS bots FROM rooms r WHERE archived=0 AND shop=0 ORDER BY updated DESC").map((r) => { const [who, kind, text] = (r.tail || '').split('\x1f'); const sun = /"bot":true/.test(r.lastg || ''); return { ...r, lastg: undefined, sun, tail: r.tail ? { who, text: kind === 'file' ? 'Shared a file' : text } : null, bots: r.bots ? r.bots.split(',') : [] }; });
const origin = (req) => `${HTTPS(req) ? 'https' : 'http'}://${req.headers['x-forwarded-host'] || req.headers.host}`;
const state = (req) => ({ owner: cfg.OWNER, lock: lock.view(), hub: hub.brief(), shop: shop.mark(), news: shop.newsBrief(), engines: engines(), rooms: rooms(), runs: brain.running(), decisions: brain.openDecisions(), flows: flows.list(), boards: lead.list(), solo: budget.view(), morning: morning.now(), inapp: claudeapp.view(), skills: growth.skills(), ideas: growth.proposals().length, pulse: pulse.states(), github: github.ready(), vapid: push.publicKey, alerts: all('SELECT endpoint FROM subs').length, library: Object.fromEntries(all('SELECT source, count(*) AS n FROM library GROUP BY source').map((r) => [r.source, r.n])), memories: one('SELECT count(*) AS n FROM memories').n, noVolume: cfg.NO_VOLUME, voice: voice.ready() ? voice.picks() : null, gated: eng.gated.on, bridge: `${origin(req)}/mcp/x/${secret('bridge')}`, drop: `${origin(req)}/in/${secret('bridge')}` });

const api = {
  'GET /state': (q, b, req) => state(req),
  'POST /tz': (q, b) => { try { new Intl.DateTimeFormat('en-US', { timeZone: b.tz }); } catch { throw new Bad('Unknown time zone.'); } kv.set('tz', b.tz); return {}; },
  'POST /rooms': (q, b) => ({ id: brain.createRoom(String(b.title || 'New room')) }),
  'POST /room': (q, b) => { const r = brain.room(b.id); if (b.title) run('UPDATE rooms SET title=? WHERE id=?', String(b.title).trim().slice(0, 60) || r.title, r.id); if (b.archived) { if (one("SELECT 1 AS x FROM runs WHERE room=? AND status IN ('queued','running')", r.id)) throw new Bad('Something is still running in that room. Stop it first.'); run('UPDATE rooms SET archived=1 WHERE id=?', r.id); } emit('refresh', 'rooms'); return {}; },
  'GET /messages': (q) => { const r = brain.room(q.get('room')); return { room: { id: r.id, title: r.title, repo: r.repo, branch: r.branch, site: r.site, preview: r.preview }, messages: brain.messages(r.id, Number(q.get('before')) || 1e15) }; },
  'GET /pulse': (q) => pulse.read(q.get('room'), q.has('fresh')), 'POST /pulse': (q, b) => { pulse.setSite(b.room, b.site); emit('refresh', 'rooms'); return {}; }, 'POST /pulse/fix': async (q, b) => { await pulse.fix(b.room); return {}; },
  'GET /check': (q, b, req) => checkup({ https: HTTPS(req) }), 'POST /check/live': () => ({ room: firstLight() }),
  'POST /send': (q, b) => brain.send(b.room, b),
  'POST /stop': (q, b) => { brain.stop(b.id); return {}; },
  'POST /retry': (q, b) => ({ id: brain.retry(b.id) }),
  'POST /react': (q, b) => brain.react(b.id, 'you', b.emoji), 'POST /weigh': (q, b) => brain.weigh(b.id), 'POST /talk': (q, b) => { brain.setTalk(b.room, b.on); return {}; },
  'POST /grokbot': (q, b) => grokbot.save(b), 'POST /grokbot/test': () => grokbot.test(), 'POST /grokbot/drop': () => { grokbot.drop(); return {}; },
  'POST /github/login': () => github.signIn(), 'POST /github/cancel': () => { github.signStop(); return {}; }, 'POST /github/logout': () => { github.signOut(); return {}; },
  'POST /voice/warm': (q, b) => { if (b.room) { const r = brain.room(b.room); for (const e of cfg.ENGINES) if ((b.who === 'o' || !b.who || b.who === e) && eng.status[e].direct && !eng.resting(e)) lines.dial(e, r.id, one('SELECT sid FROM sessions WHERE room=? AND engine=?', r.id, e)?.sid || '').catch(() => {}); } return voice.warm(); }, 'POST /voice/end': (q, b) => { lines.hang(String(b.room || '')); return {}; },
  'POST /plans': async () => { await plans.readAll(15000); return {}; }, 'POST /solo': (q, b) => { budget.setRules(b); emit('refresh', 'solo'); return {}; }, 'POST /board/stop': (q, b) => { lead.halt(String(b.id)); return {}; },
  'GET /morning': () => morning.make(), 'POST /morning': (q, b) => morning.set(b), 'POST /morning/seen': () => { morning.seen(); return {}; }, 'POST /pulse/auto': (q, b) => { pulse.setFix(b.room, b.on); return {}; },
  'POST /inapp': async (q, b) => { if (b.on) return await claudeapp.start(b.room); claudeapp.stop(brain.room(b.room).id); return {}; },
  'GET /made': () => { const out = [], seen = new Set(); for (const m of all("SELECT m.id, m.room, m.who, m.meta, m.ts, r.title AS place, r.preview FROM messages m JOIN rooms r ON r.id=m.room WHERE m.kind='file' AND r.archived=0 ORDER BY m.id DESC LIMIT 600")) { const f = JSON.parse(m.meta).path, k = m.room + '|' + f; if (!f || seen.has(k)) continue; seen.add(k); try { if (!fs.statSync(ws.safe(m.room, f)).isFile()) continue; } catch { continue; } out.push({ path: f, who: m.who, room: m.room, place: m.place, preview: m.preview, ts: m.ts }); if (out.length >= 90) break; } return { items: out }; }, 'POST /voice/pick': (q, b) => voice.choose(b),
  'GET /apps': async (q, b, req) => ({ ...conn.view(), grokbot: grokbot.view(origin(req)), github: github.how(), kit: await kit() }), 'POST /apps/look': () => conn.look(),
  'POST /decide': async (q, b) => ({ said: await brain.decide(b.id, !!b.ok) }),
  'POST /undo': async (q, b) => { await brain.undo(b.id); return {}; },
  'GET /files': (q) => { const r = brain.room(q.get('room')); return { files: ws.list(r.id, 400), preview: r.preview }; },
  'GET /search': (q) => {
    const s = q.get('q') || '', src = q.get('source') || '';
    if (s.trim()) return { items: search(s, { source: src, limit: 50 }).map((h) => ({ kind: h.kind, ref: h.ref, source: h.source, title: h.kind === 'memory' ? h.snip : h.title, sub: h.snip, room: h.kind === 'message' ? one('SELECT room FROM messages WHERE id=?', Number(h.ref))?.room : '' })) };
    return { items: all("SELECT id, source, title, ts FROM library WHERE (?='' OR source=?) ORDER BY ts DESC LIMIT 60", src, src).map((r) => ({ kind: 'chat', ref: r.id, source: r.source, title: r.title, ts: r.ts })) };
  },
  'GET /chat': (q) => { const r = one('SELECT * FROM library WHERE id=?', Number(q.get('id')) || 0); if (!r) throw new Bad('That chat is gone.', 404); return { id: r.id, source: r.source, title: r.title, ts: r.ts, body: r.body.slice(0, 300000) }; },
  'POST /resume': (q, b) => { const r = one('SELECT * FROM library WHERE id=?', Number(b.id) || 0); if (!r) throw new Bad('That chat is gone.', 404); const id = brain.createRoom(r.title); brain.send(id, { text: `Pick this back up: "${r.title}" (past chat id ${r.id}). Open it from the library, tell me in two or three sentences where we left off, and suggest the next step.`, to: eng.status[r.source]?.on ? r.source : 'o' }); return { id }; },
  'GET /memory': () => ({ items: all("SELECT m.id, m.text, m.who, m.ts, m.room, r.title AS place FROM memories m LEFT JOIN rooms r ON r.id=m.room ORDER BY m.id DESC LIMIT 500") }),
  'POST /memory': (q, b) => { if (b.remove) { run('DELETE FROM memories WHERE id=?', Number(b.remove)); unindex('memory', Number(b.remove)); emit('refresh', 'memory'); return {}; } if (b.id) { const o = one('SELECT * FROM memories WHERE id=?', Number(b.id)); if (!o) throw new Bad('That one is gone.'); const id = brain.remember(b.text, 'you', o.room); if (id !== o.id) { run('DELETE FROM memories WHERE id=?', o.id); unindex('memory', o.id); emit('refresh', 'memory'); } return { id }; } return { id: brain.remember(b.text, 'you') }; },
  'POST /learn': () => { const n = one('SELECT count(*) AS n FROM library').n; if (!n) throw new Bad('Bring in some past chats first.'); const who = ['claude', 'chatgpt', 'grok'].find((e) => eng.status[e].on); if (!who) throw new Bad('Connect at least one AI first.'); const id = one("SELECT id FROM rooms WHERE title='Memory' AND archived=0")?.id || brain.createRoom('Memory'); const top = all('SELECT id, source, title FROM library ORDER BY ts DESC LIMIT 300').map((r) => `${r.id}: ${r.title} (${r.source})`).join('\n'); brain.queue({ room: id, engine: who, title: 'Learning from past chats', task: `Build the team's memory from ${cfg.OWNER}'s past chats. Below are the ${Math.min(300, n)} most recent of ${n}. Open the ones most likely to hold lasting facts (projects, decisions, preferences, people, tools, style), at least 25 if there are that many. Save each durable fact with memory_save, one short sentence each, without duplicates and without anything private like passwords, health or money details. Finish with a two-sentence summary of what you learned.\n\n${top}` }); return { id }; },
  'POST /flows': (q, b) => ({ id: flows.save(b) }), 'POST /flows/remove': (q, b) => { flows.remove(String(b.id)); return {}; }, 'POST /flows/run': (q, b) => ({ id: flows.begin(String(b.id)) }), 'POST /flows/knock': (q, b) => flows.knock(String(b.id), `A test from ${cfg.NAMES.you}, sent at ${new Date().toISOString()}. If this flow needs real material, just say the connection works and stop.`), 'POST /flows/stop': (q, b) => { flows.halt(String(b.id)); return {}; },
  'POST /engine/login': (q, b) => eng.login(engine(b.id)), 'POST /engine/code': (q, b) => { eng.loginCode(engine(b.id), b.code || ''); return {}; }, 'POST /engine/cancel': (q, b) => { eng.cancelLogin(engine(b.id)); return {}; }, 'POST /engine/logout': async (q, b) => { await eng.logout(engine(b.id)); emit('refresh', 'engines'); return {}; }, 'POST /engine/check': async () => { await eng.checkAll(); emit('refresh', 'engines'); return {}; },
  'GET /repos': async () => ({ repos: await github.repos() }), 'POST /pull': async (q, b) => { const r = brain.room(b.room); if (one("SELECT 1 AS x FROM runs WHERE room=? AND status='running'", r.id)) throw new Bad('Wait for the current work to finish first.'); const p = await github.pull(r.id, String(b.repo || r.repo), String(b.branch || '')); brain.say(r.id, 'o', `Brought in ${p.files} files from ${b.repo || r.repo}.`, { kind: 'note' }); emit('refresh', 'rooms'); return p; },
  'POST /subscribe': (q, b) => { push.subscribe(b); return {}; }, 'POST /ping': async () => ({ sent: await push.notify('Oddman OS', 'Alerts are working.') }),
  'POST /visible': (q, b) => { const c = clients.get(b.id); if (c) c.visible = !!b.on; return {}; },
  'POST /bridge/reset': () => { kv.set('bridge', crypto.randomBytes(24).toString('hex')); return {}; },
  'POST /skills': (q, b) => ({ id: growth.saveSkill(b) }), 'POST /skills/remove': (q, b) => { growth.dropSkill(b.id); return {}; }, 'POST /skills/run': (q, b) => ({ room: growth.runSkill(b) }), 'GET /skills/draft': (q) => growth.draftSkill(q.get('run')),
  'GET /review': () => ({ ...growth.settings(), ideas: growth.proposals(), rules: growth.rules() }), 'POST /review': (q, b) => { growth.setReview(b); return {}; }, 'POST /review/run': () => ({ room: growth.review() }), 'POST /review/settle': (q, b) => { growth.settle(b.id, !!b.ok); return {}; }, 'POST /review/forget': (q, b) => { growth.dropRule(b.id); return {}; },
  'GET /shop': () => shop.view(), 'POST /shop/pace': (q, b) => shop.setPace(b.pace), 'POST /shop/start': async (q, b) => { await shop.start({ crew: b.crew, want: b.want }); return {}; }, 'POST /shop/stop': () => { shop.stop(); return {}; }, 'POST /shop/idea': (q, b) => b.text ? shop.add(b.text) : shop.decide(b.id, b.act), 'POST /shop/drop': (q, b) => shop.drop(b.id), 'POST /shop/ship': () => shop.ship(), 'POST /shop/back': () => shop.back(), 'POST /shop/seen': () => shop.seen(), 'POST /shop/repo': (q, b) => { shop.setRepo(String(b.repo || '').trim()); return {}; },
  'GET /inspo': () => inspire.list(), 'GET /inspo/one': (q) => inspire.open(q.get('id')), 'POST /inspo': (q, b) => inspire.add(b), 'POST /inspo/note': (q, b) => inspire.note(b), 'POST /inspo/drop': (q, b) => inspire.drop(b.id),
  'GET /news': () => shop.news(), 'POST /news/seen': () => shop.newsSeen(), 'POST /signals': (q, b) => { shop.signals(b); return {}; },
  'GET /hub': async (q, b, req) => ({ ...await hub.view(), phone: `${origin(req)}/hub/phone/${hub.phone()}` }), 'GET /hub/one': (q) => hub.history(q.get('id')), 'POST /hub/pair': (q, b, req) => { const p = hub.pair(), h = origin(req); return { id: p.id, until: p.until, unix: `curl -fsSL ${h}/hub/get/${p.code} | sh`, windows: `irm ${h}/hub/get/${p.code}?win | iex` }; },
  'POST /hub/add': (q, b) => hub.keepFound(b.key), 'POST /hub/edit': (q, b) => hub.edit(b), 'POST /hub/remove': (q, b) => hub.remove(b.id), 'POST /hub/do': async (q, b) => ({ say: await hub.act(b.id, String(b.act), b.value) }), 'POST /hub/home': (q, b) => hub.setHome(b), 'POST /hub/home/drop': () => { hub.dropHome(); return {}; },
  'GET /log': () => ({ items: all('SELECT l.*, r.title AS place FROM log l LEFT JOIN rooms r ON r.id=l.room ORDER BY l.id DESC LIMIT 120') })
};
const engine = (id) => { if (!cfg.ENGINES.includes(id)) throw new Bad('Unknown AI.'); return id; };

function sendFile(req, res, f, extra = {}) {
  const s = fs.statSync(f), h = { 'Content-Type': type(f), 'Accept-Ranges': 'bytes', 'X-Content-Type-Options': 'nosniff', ...extra }, tag = `"${s.size.toString(36)}-${Math.round(s.mtimeMs).toString(36)}"`; h.ETag = tag;
  if (req.headers['if-none-match'] === tag) { res.writeHead(304, h); return res.end(); }
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
  if (m && (m[1] || m[2])) { const a = m[1] ? +m[1] : Math.max(0, s.size - +m[2]), z = m[1] && m[2] ? Math.min(+m[2], s.size - 1) : s.size - 1; if (a > z) { res.writeHead(416, { 'Content-Range': `bytes */${s.size}` }); return res.end(); } res.writeHead(206, { ...h, 'Content-Range': `bytes ${a}-${z}/${s.size}`, 'Content-Length': z - a + 1 }); return req.method === 'HEAD' ? res.end() : fs.createReadStream(f, { start: a, end: z }).on('error', () => res.destroy()).pipe(res); }
  res.writeHead(200, { ...h, 'Content-Length': s.size }); return req.method === 'HEAD' ? res.end() : fs.createReadStream(f).on('error', () => res.destroy()).pipe(res);
}
async function raw(req, max) { const a = []; let n = 0; for await (const c of req) { n += c.length; if (n > max) throw new Bad('That was too long. Try a shorter bit.', 413); a.push(c); } return Buffer.concat(a); }
// Whatever the iPhone sends: a form, JSON, plain words, a web page, or a photo by itself.
async function arrived(req, u) {
  const kind = (req.headers['content-type'] || '').toLowerCase(), b = await raw(req, 25e6), o = { text: '', files: [], room: u.searchParams.get('room') || '', to: u.searchParams.get('to') || '' }, name = (n, t) => { const x = path.basename(String(n || '').replace(/[\\/]/g, '_')).replace(/[^\p{L}\p{N}._ -]/gu, '_').replace(/^\.+/, '').slice(0, 80); return x && /\.\w{2,5}$/.test(x) ? x : `${x || 'from-iphone'}.${{ 'image/jpeg': 'jpg', 'image/heic': 'heic', 'image/png': 'png', 'application/pdf': 'pdf', 'video/quicktime': 'mov', 'audio/x-m4a': 'm4a', 'audio/mp4': 'm4a' }[t] || 'bin'}`; };
  const words = (t) => /<\w+[^>]*>/.test(t) && /<(html|body|p|div|head)\b/i.test(t) ? t.replace(/<(script|style|head)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim() : t;
  if (/^multipart\/form-data|^application\/x-www-form-urlencoded/.test(kind)) { let f; try { f = await new Response(b, { headers: { 'Content-Type': req.headers['content-type'] } }).formData(); } catch { throw new Bad('That form was not readable.'); } const t = []; for (const [k, v] of f) { if (typeof v !== 'string') { const d = Buffer.from(await v.arrayBuffer()); if (/^text\//.test(v.type) && d.length < 200e3) t.push(words(d.toString('utf8'))); else if (d.length && o.files.length < 10) o.files.push({ name: name(v.name, v.type), data: d }); } else if (k === 'room' || k === 'to') o[k] = v; else if (v.trim()) t.push(['text', 'url', 'link'].includes(k) ? words(v) : `${k}: ${v}`); } o.text = t.join('\n'); }
  else if (/json/.test(kind) || (!/^(image|video|audio|application|text\/html)/.test(kind) && /^\s*\{/.test(b.subarray(0, 40).toString()))) { let j = {}; try { j = b.length ? JSON.parse(b.toString('utf8')) : {}; } catch { throw new Bad('That request was not readable.'); } o.room = j.room || o.room; o.to = j.to || o.to; o.text = Object.entries(typeof j === 'object' && j ? j : { text: j }).filter(([k, v]) => !['room', 'to'].includes(k) && v !== null && v !== '').map(([k, v]) => { const t = typeof v === 'string' ? v : JSON.stringify(v); return ['text', 'url', 'link'].includes(k) ? words(t) : `${k}: ${t}`; }).join('\n'); }
  else if (/^(image|video|audio|application)\//.test(kind)) { if (b.length) o.files.push({ name: name('', kind.split(';')[0]), data: b }); }
  else o.text = words(b.toString('utf8'));
  o.text = o.text.trim().slice(0, 40000); return o;
}
async function mcpHttp(req, res, ctx) {
  if (req.method === 'OPTIONS') { res.writeHead(204, { Allow: 'POST, OPTIONS' }); return res.end(); }
  if (req.method !== 'POST') { res.writeHead(405, { Allow: 'POST' }); return res.end(); }
  const m = await body(req, 5e6); if (process.env.MCP_LOG) console.log('mcp', ctx.engine || 'app', JSON.stringify(m).slice(0, 400)); const out = Array.isArray(m) ? (await Promise.all(m.slice(0, 20).map((x) => mcp.rpc(ctx, x)))).filter(Boolean) : await mcp.rpc(ctx, m);
  if (!out || (Array.isArray(out) && !out.length)) { res.writeHead(202); return res.end(); } json(res, out);
}
const SEC = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Permissions-Policy': 'camera=(), geolocation=(), microphone=(self)', 'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self'; font-src 'self'; frame-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'" };

async function handle(req, res) {
  const u = new URL(req.url, 'http://x'), p = u.pathname;
  if (p === '/health') return json(res, { ok: true });
  if (p === '/mcp/run') { const c = brain.tokens.get((req.headers.authorization || '').replace(/^Bearer /, '')); if (!c || !/^(127\.|::1|::ffff:127\.)/.test(req.socket.remoteAddress || '')) { if (process.env.MCP_LOG) console.log('mcp denied', req.method, req.headers.authorization, req.headers['user-agent'], req.socket.remoteAddress); return json(res, { error: 'unauthorized' }, 401); } return mcpHttp(req, res, c); }
  if (p === '/mirror' && req.method === 'POST') { const c = brain.tokens.get((req.headers.authorization || '').replace(/^Bearer /, '')); if (!c?.app || !/^(127\.|::1|::ffff:127\.)/.test(req.socket.remoteAddress || '')) return json(res, {}, 401); return json(res, claudeapp.hook(c, await body(req, 5e6))); }
  if (p === '/gate' && req.method === 'POST') { // asked by the official tools before every connected-app action
    const c = brain.tokens.get((req.headers.authorization || '').replace(/^Bearer /, '')); if (!c || !/^(127\.|::1|::ffff:127\.)/.test(req.socket.remoteAddress || '')) return json(res, { allow: false, reason: 'This action is not part of a live task, so it did not run.' }, 401);
    const b = await body(req, 5e6), d = conn.describe(b.tool, b.input); if (d.safe) { log(c.engine, c.room, `Looked in ${d.app}: ${d.act}`); return json(res, { allow: true }); }
    if (c.review || c.peek) return json(res, { allow: false, reason: 'This turn only reads. Nothing was changed.' });
    const h = brain.hold(c, { title: d.title, sub: d.sub }); res.on('close', () => { if (!res.writableEnded) brain.letGo(h.id); }); const ok = await h.answer; log(c.engine, c.room, `${ok ? 'Did' : 'Did not'} ${d.act} in ${d.app}`);
    return json(res, ok ? { allow: true } : { allow: false, reason: `${cfg.NAMES.you} said no, so this did not run. Do not try it another way.` });
  }
  let m;
  if ((m = /^\/mcp\/g\/([0-9a-f]{48})$/.exec(p)) && eq(m[1], secret('grokbot-link'))) return mcpHttp(req, res, { ext: true, engine: 'grok' });
  if ((m = /^\/mcp\/x\/([0-9a-f]{48})$/.exec(p)) && eq(m[1], secret('bridge'))) return mcpHttp(req, res, {});
  if ((m = /^\/in\/([0-9a-f]{48})$/.exec(p)) && req.method === 'POST' && eq(m[1], secret('bridge'))) {
    const b = await arrived(req, u); await ready; const id = (b.room && one('SELECT id FROM rooms WHERE archived=0 AND (id=? OR lower(title)=lower(?))', String(b.room), String(b.room))?.id) || one("SELECT id FROM rooms WHERE title='Inbox' AND archived=0")?.id || brain.createRoom('Inbox');
    const files = b.files.map((f) => ws.put(id, ws.unique(id, 'uploads/' + f.name), f.data)); brain.send(id, { text: b.text, to: ['o', 'all', ...cfg.ENGINES].includes(b.to) ? b.to : 'o', files }); return json(res, { ok: true, room: id, say: `In ${one('SELECT title FROM rooms WHERE id=?', id).title}. They are on it.` });
  }
  if ((m = /^\/in\/f\/([\w-]{6,24})\/([0-9a-f]{48})$/.exec(p)) && req.method === 'POST' && eq(m[2], flows.key(m[1]))) {
    const b = await arrived(req, u), f = one('SELECT room FROM flows WHERE id=?', m[1]); await ready; if (!f) throw new Bad('Not found', 404); const names = b.files.map((x) => ws.put(f.room, ws.unique(f.room, 'uploads/' + x.name), x.data));
    return json(res, { ok: true, ...flows.knock(m[1], [b.text, names.length ? `Files that came with it, in this folder: ${names.join(', ')}` : ''].filter(Boolean).join('\n\n')) });
  }
  if ((m = /^\/p\/(\w{12,40})\/(.*)$/.exec(p)) && ['GET', 'HEAD'].includes(req.method)) {
    const r = one('SELECT id FROM rooms WHERE preview=?', m[1]); if (!r) throw new Bad('Not found', 404); let f; try { f = ws.safe(r.id, decodeURIComponent(m[2])); if (fs.statSync(f).isDirectory()) f = ws.safe(r.id, path.join(decodeURIComponent(m[2]), 'index.html')); if (!fs.statSync(f).isFile()) throw 0; } catch { throw new Bad('Not found', 404); }
    // Anything a bot builds runs in its own locked box, away from this OS and its login.
    return sendFile(req, res, f, { 'Cache-Control': 'no-cache', 'Access-Control-Allow-Origin': '*', 'Content-Security-Policy': 'sandbox allow-scripts allow-pointer-lock allow-popups allow-forms allow-modals allow-downloads', 'Referrer-Policy': 'no-referrer', ...(u.searchParams.has('dl') ? { 'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(path.basename(f))}` } : {}) });
  }
  if ((m = /^\/hub\/get\/([A-Z0-9]{10})$/i.exec(p)) && req.method === 'GET') { const s = hub.script(m[1], origin(req), u.searchParams.has('win')); res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }); return res.end(s || (u.searchParams.has('win') ? "Write-Host 'That code has run out. Make a new one in your Hub.'" : "echo 'That code has run out. Make a new one in your Hub.'\n")); }
  if (p === '/hub/link' && req.method === 'POST') { const t = (await raw(req, 64e3)).toString('utf8'), out = await hub.call(req.headers.authorization, t, (f) => res.on('close', f)); if (res.destroyed) return; res.writeHead(out ? 200 : 401, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }); return res.end(out || 'no'); }
  if ((m = /^\/hub\/phone\/([0-9a-f]{48})$/.exec(p)) && req.method === 'POST' && hub.isPhone(m[1])) { const t = (await raw(req, 16e3)).toString('utf8'); let b; try { b = /^\s*\{/.test(t) ? JSON.parse(t) : Object.fromEntries(new URLSearchParams(t)); } catch { throw new Bad('That was not readable.'); } return json(res, hub.heard(b)); }
  if (p === '/api/hello') return json(res, { os: 1, need: need(req), owner: cfg.OWNER, ...(trusted(req) ? lock.view() : {}) });
  if (p.startsWith('/api/')) {
    if (req.method !== 'GET' && req.headers['x-os'] !== '1') throw new Bad('Blocked.', 403);
    if (p === '/api/login' && req.method === 'POST') { const gate = tries(req), until = Math.max(gate.lock, flood.lock); if (Date.now() < until) throw new Bad(`Too many tries. Wait ${Math.ceil((until - Date.now()) / 1000)} seconds.`, 429); const b = await body(req); if (!OK_PASS || !eq(b.passcode || '', cfg.PASSCODE)) { if (++gate.n >= 5) gate.lock = Date.now() + Math.min(3600e3, 15e3 * 2 ** (gate.n - 5)); if (Date.now() - flood.at > 60e3) { flood.at = Date.now(); flood.n = 0; } if (++flood.n >= 60) { flood.lock = Date.now() + 20e3; flood.n = 0; } throw new Bad('That passcode did not match.', 401); } gates.delete(gate.key); const x = String(Date.now() + 90 * 864e5); return json(res, lock.view(), 200, { 'Set-Cookie': [crumb(req, 'os', `${x}.${sign(x)}`, 90 * 86400), crumb(req, 'osk', lock.grant(), 90 * 86400)] }); }
    if (p === '/api/pin/open' && req.method === 'POST') { if (need(req) === 'login' || !trusted(req)) return json(res, { error: 'Use your passcode this time.', need: 'login' }, 401); const b = await body(req), ok = lock.check(String(b.pin || '')); if (!ok) return json(res, { error: lock.left() ? `Not that one. ${lock.left()} ${lock.left() === 1 ? 'try' : 'tries'} left.` : 'Too many tries. Use your passcode.', need: lock.left() ? 'pin' : 'login' }, 401); return json(res, {}, 200, { 'Set-Cookie': crumb(req, 'osk', lock.grant(), 90 * 86400) }); }
    const why = need(req); if (why) return json(res, { error: why === 'pin' ? 'Locked.' : 'Sign in again.', need: why }, 401); if (req.headers['x-away'] !== '1') lock.touch(keyOf(req));
    if (p === '/api/pin' && req.method === 'POST') { const b = await body(req); return json(res, {}, 200, { 'Set-Cookie': crumb(req, 'osk', lock.set(b.pin, keyOf(req)), 90 * 86400) }); }
    if (p === '/api/pin/off' && req.method === 'POST') { lock.off(keyOf(req)); return json(res, {}); }
    if (p === '/api/pin/skip' && req.method === 'POST') { lock.skip(); return json(res, {}); }
    if (p === '/api/pin/after' && req.method === 'POST') { lock.after((await body(req)).after); return json(res, lock.view()); }
    if (p === '/api/pin/lock' && req.method === 'POST') { lock.shut(keyOf(req)); return json(res, {}); }
    if (p === '/api/logout') return json(res, {}, 200, { 'Set-Cookie': ['os=; Path=/; HttpOnly; Max-Age=0', 'osk=; Path=/; HttpOnly; Max-Age=0'] });
    if (p === '/api/voice/hear' && req.method === 'POST') return json(res, await voice.hear(await raw(req, 4e6)));
    if (p === '/api/voice/say' && req.method === 'POST') { const b = await body(req), w = await voice.say(b.who, b.text, b.voice); res.writeHead(200, { 'Content-Type': 'audio/wav', 'Content-Length': w.length, 'Cache-Control': 'no-store' }); return res.end(w); }
    if (p === '/api/events') { const id = uid(); res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' }); res.write(`retry: 2000\ndata: ${JSON.stringify({ type: 'hello', data: id })}\n\n`); clients.set(id, { res, visible: true, key: keyOf(req) }); res.on('close', () => clients.delete(id)); return; }
    if (p === '/api/upload' && req.method === 'PUT') { const r = brain.room(u.searchParams.get('room')), f = await toDisk(req, 300e6); try { const n = path.basename((u.searchParams.get('name') || 'file').replace(/[\\/]/g, '_')).replace(/[^\p{L}\p{N}._ -]/gu, '_').replace(/^\.+/, '') || 'file', rel = ws.unique(r.id, 'uploads/' + n); return json(res, { path: ws.put(r.id, rel, fs.readFileSync(f)) }); } finally { fs.rmSync(f, { force: true }); } }
    if (p === '/api/import' && req.method === 'PUT') { const f = await toDisk(req, 4e9); try { const r = await new Promise((ok, no) => { const w = new Worker(new URL('./import-worker.js', import.meta.url), { workerData: { file: f }, resourceLimits: { maxOldGenerationSizeMb: 3000 } }); w.once('message', (x) => x.error ? no(new Bad(x.error)) : ok(x.ok)); w.once('error', (e) => no(new Bad(/memory|heap/i.test(e.message) ? 'That export is too big for this server size. Give the Railway service more memory and try again.' : e.message))); w.once('exit', () => no(new Bad('The import stopped early.'))); }); log('you', '', `Brought in ${r.added} past chats`); emit('refresh', 'library'); return json(res, r); } finally { fs.rmSync(f, { force: true }); } }
    const h = api[`${req.method} ${p.slice(4)}`]; if (!h) throw new Bad('Not found', 404); if (/^\/api\/(send|retry|resume|decide|pulse\/fix|check\/live|flows\/run|flows\/knock|shop\/start|skills\/run|review\/run|inapp|voice\/warm)/.test(p) && req.method === 'POST') await ready;
    return json(res, (await h(u.searchParams, req.method === 'GET' ? {} : await body(req), req)) ?? {});
  }
  if (!['GET', 'HEAD'].includes(req.method)) throw new Bad('Not found', 404);
  const f = path.normalize(path.join(PUB, p === '/' ? 'index.html' : decodeURIComponent(p))); if (!f.startsWith(PUB + path.sep) || !fs.statSync(f, { throwIfNoEntry: false })?.isFile()) throw new Bad('Not found', 404);
  sendFile(req, res, f, { ...SEC, 'Cache-Control': /\.(woff2|png)$/.test(f) ? 'public, max-age=604800' : 'no-cache' });
}
let signedIn; const ready = new Promise((ok) => { signedIn = ok; }); // just after a restart, work waits for the sign-in check instead of bouncing
const server = http.createServer((req, res) => { handle(req, res).catch((e) => { if (!(e instanceof Bad) && !(e instanceof URIError)) console.error(req.method, req.url.replace(/[0-9a-f]{48}/, '…'), e.message); if (res.headersSent) return res.destroy(); json(res, { error: e.code === 'ENOSPC' ? 'The server is out of storage.' : e.message || 'Something went wrong.' }, e.status || 400); }); });
server.requestTimeout = 0; server.headersTimeout = 60000; server.keepAliveTimeout = 65000;

conn.guard(); eng.configure();
server.listen(cfg.PORT, async () => {
  console.log(`Oddman OS is up on ${cfg.PORT}. Data in ${cfg.DATA}.${OK_PASS ? '' : ' Set PASSCODE (8+ characters) to unlock it.'}`);
  await eng.checkAll().catch((e) => console.error('Sign-in check:', e.message)); signedIn(); console.log(`Signed in: ${cfg.ENGINES.filter((e) => eng.status[e].on).join(', ') || 'nobody yet'}.`); emit('refresh', 'engines');
  brain.recover(); lead.recover(); shop.recover(); brain.pump(); claudeapp.resume(); plans.readAll(); setInterval(() => { if (clients.size) plans.readAll(9 * 60e3); }, 10 * 60e3).unref(); const tick = () => { flows.tick(); growth.tick(); morning.tick(); shop.tick(); }; tick(); setInterval(tick, 20000); const look = () => pulse.watch().catch((e) => console.error('pulse', e.message)); setTimeout(look, 15000); setInterval(look, 5 * 60e3);
});
setInterval(() => eng.checkAll().catch(() => {}), 30 * 60e3);
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => { brain.shutdown(); server.close(); for (const c of clients.values()) c.res.end(); setTimeout(() => process.exit(0), 2500); });
process.on('unhandledRejection', (e) => console.error('unhandled', e));
