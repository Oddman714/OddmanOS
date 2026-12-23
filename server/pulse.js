// The project pulse: is the app behind each room deployed, answering, and healthy? Watches quietly and only speaks up when that changes.
import dns from 'node:dns/promises';
import net from 'node:net';
import { all, one, run, kv, log } from './db.js';
import * as brain from './brain.js';
import * as github from './github.js';
import { emit } from './bus.js';
import { notify } from './push.js';

const cache = new Map(), inside = (ip) => { const v = ip.replace(/^::ffff:/i, ''); if (net.isIPv4(v)) { const [a, b] = v.split('.').map(Number); return a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b < 128) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b < 32) || (a === 192 && b === 168) || a >= 224; } return /^(::1?$|f[cd]|fe[89ab]|ff)/i.test(v); };
export const okSite = (s) => { s = String(s || '').trim(); if (!s) return ''; let u; try { u = new URL(/^https?:\/\//i.test(s) ? s : 'https://' + s); } catch { throw new Error('That web address does not look right.'); } if (!/^https?:$/.test(u.protocol) || !u.hostname.includes('.') || u.username || u.password) throw new Error('That web address does not look right.'); return u.href; };
// One plain request to a public address, never to anything inside the server's own network.
export async function knock(site) {
  const t = Date.now(); try {
    const u = new URL(site), ips = await dns.lookup(u.hostname, { all: true }); if (ips.some((x) => inside(x.address))) return { ok: false, blocked: true, ms: 0, status: 0, note: 'That address is not public.' };
    const r = await fetch(u, { redirect: 'manual', headers: { 'User-Agent': 'oddman-os' }, signal: AbortSignal.timeout(15000) }); r.body?.cancel().catch(() => {}); return { ok: r.status < 400, ms: Date.now() - t, status: r.status, note: r.status < 400 ? '' : `It answered with error ${r.status}.` };
  } catch (e) { return { ok: false, ms: Date.now() - t, status: 0, note: e.name === 'TimeoutError' ? 'It took too long to answer.' : 'It did not answer.' }; }
}
export const tools = { knock, project: github.project };
const verdict = (p) => (p.deploy?.state === 'failed' || (p.up && !p.up.ok)) ? 'bad' : p.deploy?.state === 'building' ? 'busy' : p.deploy?.state === 'live' || p.up?.ok ? 'good' : 'quiet';
export async function read(id, fresh = false) {
  const r = brain.room(id), old = cache.get(r.id); if (!r.repo && !r.site) return { state: 'none' }; if (!fresh && old && Date.now() - old.at < 60e3 && old.key === r.repo + r.branch + r.site) return old;
  const p = { room: r.id, key: r.repo + r.branch + r.site, repo: r.repo, branch: r.branch, site: r.site || '', commits: [], deploy: null, up: null, notes: [], at: Date.now() };
  if (r.repo && github.ready()) { try { const g = await tools.project(r.repo, r.branch); Object.assign(p, { commits: g.commits, deploy: g.deploy }); p.notes.push(...g.notes); if (!p.site) p.site = g.site; } catch (e) { p.notes.push(e.message); } }
  if (p.site) { try { p.site = okSite(p.site); p.up = await tools.knock(p.site); } catch (e) { p.notes.push(e.message); } }
  p.state = verdict(p); cache.set(r.id, p); return p;
}
export function setSite(id, site) { const r = brain.room(id); run('UPDATE rooms SET site=? WHERE id=?', okSite(site), r.id); cache.delete(r.id); }
export async function fix(id) {
  const r = brain.room(id), p = await read(r.id, true); if (p.state !== 'bad') throw new Error('Nothing looks broken right now.');
  brain.send(r.id, { to: 'claude', text: `${p.deploy?.state === 'failed' ? `The latest deploy of ${p.repo} failed.` : `${p.site} is not working. ${p.up?.note || ''}`} Find out why and fix it, then ask me before you push.${p.commits[0] ? ` The last commit was ${p.commits[0].sha.slice(0, 7)}.` : ''}` });
}
const why = (p) => p.deploy?.state === 'failed' ? 'The latest deploy failed.' : p.up?.note || 'It is not answering.';
let busy = false; export const pause = { ms: 20000 };
export async function watch() {
  if (busy) return; busy = true; try {
    const was = kv.get('pulse', {}), now = {};
    for (const r of all("SELECT id, title FROM rooms WHERE archived=0 AND (repo<>'' OR site<>'') ORDER BY updated DESC LIMIT 12")) {
      let p; try { p = await read(r.id, true); if (p.state === 'bad' && was[r.id] !== 'bad' && p.deploy?.state !== 'failed') { await new Promise((x) => setTimeout(x, pause.ms)); p = await read(r.id, true); } } catch { now[r.id] = was[r.id]; continue; } // a single missed answer is not an outage
      now[r.id] = p.state === 'quiet' && was[r.id] ? was[r.id] : p.state; if (was[r.id] === now[r.id]) continue; emit('pulse', p);
      if (p.state === 'bad' && was[r.id]) { brain.say(r.id, 'o', `${r.title} needs a look. ${why(p)}`, { kind: 'note', meta: { fix: true } }); log('o', r.id, `Went down: ${why(p)}`); notify(`${r.title} needs a look`, why(p), `/#room-${r.id}`).catch(() => {}); }
      else if (was[r.id] === 'bad' && p.state === 'good') { brain.say(r.id, 'o', `${r.title} is back up.`, { kind: 'note' }); log('o', r.id, 'Back up'); notify(`${r.title} is back up`, 'Everything is answering again.', `/#room-${r.id}`).catch(() => {}); }
    }
    kv.set('pulse', now);
  } finally { busy = false; }
}
export const states = () => Object.fromEntries([...cache].map(([k, v]) => [k, v.state]));
