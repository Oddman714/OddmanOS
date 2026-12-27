// The direct line to his own Grok Bot: the same conversation he has in the Grok Bot app, reached with a key from his own account.
// There is no published API for this. It speaks to the service the app itself uses, so it can change without notice: anything unexpected ends in a plain sentence, and a message is never sent twice.
import { randomUUID } from 'node:crypto';

const HOST = 'https://api2.cursor.sh', READS = /^(List|Get)/, nap = (ms) => new Promise((r) => setTimeout(r, ms));
export const io = { fetch: (u, o) => fetch(u, o), nap, now: () => Date.now() };
export class LineError extends Error { constructor(m, x = {}) { super(m); Object.assign(this, x); } }
const MOVED = 'Grok changed how its bots are reached, so the direct line needs an update.', big = (x) => { try { return BigInt(x ?? 0); } catch { return 0n; } };

let pass = null; // the short-lived pass a key buys, kept in memory only
export const forget = () => { pass = null; };
async function token(key, force) {
  if (!force && pass?.key === key && pass.until > io.now() + 3e5) return pass.token; let r;
  try { r = await io.fetch(`${HOST}/auth/exchange_user_api_key`, { method: 'POST', redirect: 'error', headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' }, body: '{}', signal: AbortSignal.timeout(30000) }); } catch { throw new LineError('Grok could not be reached just now.'); }
  if ([400, 401, 403].includes(r.status)) { await r.body?.cancel(); throw new LineError('Grok did not accept that key. It may have expired, or it is missing the sign-in permission.', { auth: true }); }
  if (!r.ok) { await r.body?.cancel(); throw new LineError(r.status === 404 ? MOVED : `Grok could not sign you in just now (${r.status}).`); }
  const t = (await r.json().catch(() => ({}))).accessToken; if (typeof t !== 'string' || !t) throw new LineError(MOVED); let until = io.now() + 30 * 6e4; try { const x = JSON.parse(Buffer.from(t.split('.')[1], 'base64url')).exp * 1000; if (x > 0) until = x; } catch { /* half an hour is safe */ }
  pass = { key, token: t, until }; return t;
}
async function rpc(key, method, payload) {
  const read = READS.test(method);
  for (let n = 0; ; n++) {
    let r; const t = await token(key, n > 0 && pass?.stale); try { r = await io.fetch(`${HOST}/aiserver.v1.GrokBotService/${method}`, { method: 'POST', redirect: 'error', headers: { authorization: `Bearer ${t}`, 'content-type': 'application/json', 'connect-protocol-version': '1', 'x-request-id': randomUUID() }, body: JSON.stringify(payload), signal: AbortSignal.timeout(30000) }); }
    catch { if (read && n < 2) { await io.nap(600 * (n + 1)); continue; } throw new LineError('Grok could not be reached just now.', { unsure: !read }); }
    if (r.ok) { const j = await r.json().catch(() => null); if (!j || typeof j !== 'object') throw new LineError(MOVED, { unsure: !read }); return j; }
    await r.body?.cancel(); const s = r.status; if (s === 401 && read && n === 0) { pass.stale = true; continue; } if ((s === 429 || s >= 500) && read && n < 2) { await io.nap(900 * (n + 1)); continue; }
    if (s === 401 || s === 403) throw new LineError('Grok did not let that key reach your bots.', { auth: true }); if (s === 404 || s === 400 || s === 501) throw new LineError(MOVED); throw new LineError(s === 429 ? 'Grok is asking us to slow down.' : `Grok had a problem (${s}).`, { unsure: !read });
  }
}
export async function bots(key) { const l = (await rpc(key, 'ListGrokBotAgents', {})).agents; if (l !== undefined && !Array.isArray(l)) throw new LineError(MOVED); return (l || []).filter((a) => a?.agentId && a.name && a.viewerIsOwner !== false).map((a) => ({ id: String(a.agentId), name: String(a.name).slice(0, 80) })); }
async function main(key, agentId) { const l = (await rpc(key, 'ListGrokBotAgentSessions', { agentId })).sessions || [], m = l.filter((s) => s.kind === 1 || /_MAIN$/.test(s.kind || '')); if (l.length && m.length !== 1) throw new LineError(MOVED); return m[0]?.sessionId || ''; }
const page = async (key, agentId, sessionId, limit) => (await rpc(key, 'ListGrokBotTranscriptEntries', { agentId, sessionId, limit })).entries || [];
async function mood(key, agentId, sessionId) { const s = ((await rpc(key, 'ListGrokBotAgentStatuses', { agentIds: [agentId] })).statuses || []).find((x) => x.agentId === agentId), v = s?.live && (s.live.sessionId || '') === sessionId ? s.live : null; return { busy: !!(v ? v.isRunning || v.isComposingMessage || v.isRetrying || v.hasRunningSubagents : s?.isRunning), end: v?.lastTurnSettlement?.turnId || '', how: v?.lastTurnSettlement?.outcome || '' }; }
// One thing the bot said, as words. Cards and files stay in its own app.
export function words(e) {
  if (!/^send-message(\/text)?$/.test(e?.entryKind || '')) return null; if (!e.body) return 'I put this one in the Grok Bot app, because it was too long to send here.'; let t = Buffer.from(e.body, 'base64').toString('utf8'); if (!/^[[{]/.test(t)) return t;
  try { const v = JSON.parse(t), m = v.message; if (typeof v.text === 'string') return v.text; if (typeof m === 'string') return m; if (m?.type === 'text' && typeof m.content === 'string') return m.content; if (m?.type) return 'There is something for you to open in the Grok Bot app.'; } catch { /* plain words that begin with a bracket */ } return t;
}
const lanes = new Map(); // one message at a time per bot, because it has one conversation
export function ask({ key, id, name }, text, say, { patience = 3 * 6e4, wake = 9e4, most = 45 * 6e4 } = {}) {
  let off = false, sid = null, sent = false; const prev = lanes.get(id) || Promise.resolve();
  const go = async () => {
    say.tool(`Reaching ${name}`); await prev; if (off) return { stopped: true };
    try {
      sid = await main(key, id); let m = await mood(key, id, sid), t0 = io.now(); while (m.busy) { if (off) return { stopped: true }; if (io.now() - t0 > patience) return { error: `${name} is still busy with something else.`, away: true }; say.tool(`Waiting for ${name} to finish something`); await io.nap(3000); m = await mood(key, id, sid); }
      const mark = (await page(key, id, sid, 1)).reduce((a, e) => big(e.seq) > a ? big(e.seq) : a, 0n), base = m.end, messageId = randomUUID(); if (off) return { stopped: true };
      try { const r = await rpc(key, 'SendGrokBotUserMessage', { agentId: id, sessionId: sid, messageId, text, sentAtMs: String(io.now()) }); if (r.refusal || !(([1, 2, 3].includes(r.delivery)) || /ACCEPTED|DUPLICATE/.test(r.delivery || ''))) return { error: `${name} did not take the message.`, away: true }; }
      catch (e) { if (!e.unsure) throw e; await io.nap(1500); const s = (await rpc(key, 'GetGrokBotSendStatus', { agentId: id, sessionId: sid, messageId })).status; if (s !== 2 && !/ACCEPTED/.test(s || '')) return { error: `It is not clear whether ${name} got the message, so I did not send it twice.`, away: true }; }
      sent = true; say.tool(`${name} has it`); t0 = io.now(); let quiet = t0, seen = false, last = '', slips = 0; const got = new Map(), join = () => [...got].sort((a, b) => a[0] < b[0] ? -1 : 1).map((x) => x[1]).join('\n\n').trim();
      for (;;) {
        const gone = io.now() - t0; await io.nap(gone < 6e4 ? 900 : gone < 3e5 ? 2000 : 4000); if (off) return { stopped: true, text: join() }; let l; try { [m, l] = await Promise.all([mood(key, id, sid), page(key, id, sid, 50)]); slips = 0; } catch (e) { if (e.auth || ++slips > 5) throw e; continue; }
        const n = io.now(); if (m.busy) { seen = true; quiet = n; } for (const e of l) { if (big(e.seq) <= mark) continue; const w = words(e); if (w !== null) got.set(big(e.seq), w); } const now = join(); if (now !== last) { last = now; quiet = n; say.text(now); } else if (m.busy && !now) say.tool(n - t0 > 12e4 ? `${name} is still on it. If it needs your yes, it asks in the Grok Bot app` : `${name} is working`);
        const over = m.end && m.end !== base, still = n - quiet; if (!m.busy) { if (last && ((over && still > 1500) || (seen && still > 4000) || still > 20000)) return { text: last }; if (!last && over && still > 5000) return { error: /fail|error/i.test(m.how) ? `${name} ran into a problem.` : `${name} finished without writing anything here. Look in the Grok Bot app.` }; if (!last && !seen && n - t0 > wake) return { error: `${name} has the message but has not started.`, away: true }; if (!last && seen && still > 3e4) return { error: `${name} stopped without an answer. It may be waiting for you in the Grok Bot app.` }; }
        if (n - t0 > most) return { error: `${name} ran out of time.`, text: last };
      }
    } catch (e) { return { error: e.message, auth: !!e.auth, away: !sent, line: true }; }
  };
  const done = go(), lane = done.then(() => {}, () => {}); lanes.set(id, lane); lane.then(() => { if (lanes.get(id) === lane) lanes.delete(id); });
  return { done, stop: () => { off = true; if (sent) rpc(key, 'InterruptGrokBotAgentRun', { agentId: id, sessionId: sid, reason: 'Stopped from Oddman OS.' }).catch(() => {}); } };
}
