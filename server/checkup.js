// System check: tests every part of the setup for real and says in plain words what to do about anything that is off.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFile } from 'node:child_process';
import * as cfg from './config.js';
import { one, uid } from './db.js';
import * as eng from './engines.js';
import * as brain from './brain.js';
import * as github from './github.js';
import * as voice from './voice.js';
import { kit } from './kit.js';
const read = (f) => { try { return fs.readFileSync(f, 'utf8').trim(); } catch { return ''; } }, gb = (n) => (n / 2 ** 30).toFixed(n < 10 * 2 ** 30 ? 1 : 0) + ' GB', out = (c, a) => new Promise((ok) => execFile(c, a, { timeout: 15000 }, (e, s) => ok(e ? '' : String(s).trim())));
const item = (id, name, ok, note, fix = '') => ({ id, name, ok, note, fix });
export async function checkup({ https = false } = {}) {
  await eng.checkAll().catch(() => {});
  const list = await Promise.all([
    (async () => { if (cfg.NO_VOLUME) return item('storage', 'Storage', false, 'There is no storage volume, so everything is lost on a restart.', 'In Railway, add a volume to this service, mounted at /data.'); const f = path.join(cfg.dirs.tmp, uid()); try { fs.writeFileSync(f, 'x'); fs.rmSync(f); const s = fs.statfsSync(cfg.DATA), free = s.bavail * s.bsize; return item('storage', 'Storage', free > 3e8 ? true : false, `${gb(free)} free`, free > 3e8 ? '' : 'Make the Railway volume bigger.'); } catch (e) { return item('storage', 'Storage', false, `It cannot be written to (${e.code || 'error'}).`, 'Check that the volume is mounted at /data.'); } })(),
    (async () => { const m = read('/sys/fs/cgroup/memory.max'), n = /^\d+$/.test(m) ? Math.min(+m, os.totalmem()) : os.totalmem(); return item('memory', 'Server memory', n >= 1.8 * 2 ** 30 ? true : null, `${gb(n)} available`, n >= 1.8 * 2 ** 30 ? '' : 'Three bots at once want about 2 GB. Raise the limit in Railway, or set MAX_PARALLEL to 1.'); })(),
    (async () => { const v = await out('git', ['--version']); return item('undo', 'Undo history', !!v, v ? 'Every change can be rolled back' : 'Git is missing.', v ? '' : 'Redeploy from the included Dockerfile.'); })(),
    (async () => item('walls', 'Bots kept apart', cfg.IS_ROOT ? true : null, cfg.IS_ROOT ? 'Each bot has its own locked account' : 'They share one account on this server.', cfg.IS_ROOT ? '' : 'Deploy with the included Dockerfile so each one gets its own.'))(),
    (async () => { const t = uid(24); brain.tokens.set(t, { run: 'check', room: '', engine: 'claude', depth: 0 }); try { const r = await fetch(`http://127.0.0.1:${cfg.PORT}/mcp/run`, { method: 'POST', headers: { Authorization: `Bearer ${t}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }), signal: AbortSignal.timeout(8000) }), n = (await r.json()).result.tools.length; return item('bridge', 'Shared tools', n > 5, `${n} tools ready for every bot`); } catch { return item('bridge', 'Shared tools', false, 'The bots cannot reach shared memory.', 'Restart the service in Railway.'); } finally { brain.tokens.delete(t); } })(),
    (async () => { if (!github.ready()) return item('github', 'GitHub', null, 'Not connected', 'Sign in under Connections so they can work on your repos.'); try { const n = (await github.repos()).length; return item('github', 'GitHub', n > 0, n ? `${n} ${n === 1 ? 'repo' : 'repos'} they can push to, with your yes` : 'The token cannot write to any repo.', n ? '' : 'Give the token read and write access to Contents.'); } catch (e) { return item('github', 'GitHub', false, e.message); } })(),
    (async () => { if (!voice.ready()) return item('voice', 'Voice', null, 'Not installed on this server', 'Redeploy from the included Dockerfile.'); try { const w = await voice.say('o', 'Voice check, one two three.'), n = (w.length - 44) >> 1, r = w.readUInt32LE(24), m = Math.floor(n * 16000 / r), p = Buffer.alloc(m * 2); for (let i = 0; i < m; i++) p.writeInt16LE(w.readInt16LE(44 + 2 * Math.floor(i * r / 16000)), i * 2); const t = (await voice.hear(p)).text; return item('voice', 'Voice', /check/i.test(t), /check/i.test(t) ? 'They can hear and speak' : 'They can speak, but hearing is off'); } catch (e) { return item('voice', 'Voice', false, e.message); } })(),
    (async () => { const k = await kit(), off = k.filter((x) => !x.on); return item('kit', 'Documents, media and browser', off.length ? null : true, off.length ? `Missing: ${off.map((x) => x.name.toLowerCase()).join(', ')}` : 'All the tools are installed', off.length ? 'Redeploy from the included Dockerfile.' : ''); })(),
    (async () => item('gate', 'Asks before it acts', eng.gated.on ? true : null, eng.gated.on ? 'Sending or changing anything in your apps waits for your yes' : 'Connected apps stay off on this server', eng.gated.on ? '' : 'Deploy with the included Dockerfile to use them.'))(),
    (async () => { const n = one('SELECT count(*) AS n FROM subs').n; return item('alerts', 'Alerts', n ? true : null, n ? `On for ${n} ${n === 1 ? 'device' : 'devices'}` : 'Off', n ? '' : 'Open this from your Home Screen, then turn on alerts.'); })(),
    (async () => item('lock', 'Private connection', https ? true : null, https ? 'Encrypted, behind your passcode' : 'This page is not on a secure address.', https ? '' : 'Use the https address Railway gives you.'))()
  ]);
  for (const e of cfg.ENGINES) { const s = eng.status[e]; list.push(item(e, cfg.NAMES[e], s.on ? true : s.installed === false ? false : null, s.on ? `Signed in${s.account ? ` as ${s.account}` : ''}` : s.installed === false ? 'Not installed on the server' : 'Not signed in yet', s.on ? '' : s.installed === false ? 'Redeploy from the included Dockerfile.' : 'Connect it in Engines.')); }
  return { items: list, bad: list.filter((x) => x.ok === false).length, todo: list.filter((x) => x.ok === null).length, at: Date.now() };
}
export function firstLight() { const on = cfg.ENGINES.filter((e) => eng.status[e].on); if (!on.length) throw new Error('Connect at least one AI first.'); const id = one("SELECT id FROM rooms WHERE title='First light' AND archived=0")?.id || brain.createRoom('First light'); brain.send(id, { to: on.length > 1 ? 'all' : on[0], text: 'This is a live test. Say hello in one short sentence, and name one thing you want to help me with first.' }); return id; }
