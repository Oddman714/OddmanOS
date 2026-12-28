// Who picked up each request, what is in the way, and who took over. Built from the runs themselves, so nothing can be missing from it.
// Requests are never quoted here: a row says which room it belongs to, never what was asked.
import { all } from './db.js';
import * as brain from './brain.js';
import * as eng from './engines.js';

const WHY = (r) => eng.isLimit(r.error) || /hourly run limit/.test(r.error) ? 'Out of plan' : eng.isAuth(r.error) ? 'Needs signing in' : /waking up|could not be reached|out of time|not answer/i.test(r.error) ? 'Did not answer' : 'Hit a problem';
export function list({ hours = 24, max = 40 } = {}) {
  const rows = all("SELECT u.id, u.room, u.engine, u.side, u.crew, u.status, u.error, u.cover, u.auto, u.created, u.started, u.ended, r.title AS place FROM runs u JOIN rooms r ON r.id=u.room WHERE r.archived=0 AND r.shop=0 AND u.peek=0 AND u.review=0 AND (u.created>? OR u.status IN ('queued','running')) ORDER BY u.created DESC, u.rowid DESC LIMIT 300", Date.now() - hours * 36e5);
  const next = new Map(rows.filter((r) => r.cover).map((r) => [r.cover, r])), asks = new Map(brain.openDecisions().map((d) => [d.room + d.who, d])), have = new Set(rows.map((r) => r.id)), who = (r) => ({ id: r.crew || (r.engine === 'grok' && brain.moonRun(r) ? 'moon' : r.engine), name: brain.called(r) }), out = [];
  for (const r of rows) {
    if (r.cover && have.has(r.cover)) continue; const took = []; let last = r; while (next.has(last.id) && took.length < 4) { last = next.get(last.id); took.push(who(last)); }
    const ask = !last.crew && asks.get(last.room + last.engine), moved = last.status === 'failed' && rows.some((x) => x.room === last.room && x.created > last.created && x.status === 'done' && x.id !== last.id); // someone has worked in that room since, so it is behind him
    const state = ask && last.status !== 'failed' ? 'you' : last.status === 'running' ? 'on' : last.status === 'queued' ? 'next' : last.status === 'failed' ? moved ? 'past' : 'stuck' : last.status === 'stopped' ? 'stopped' : 'done', back = last.status === 'failed' && WHY(last) === 'Out of plan' && eng.resting(last.engine, last.side || (last.engine === 'grok' ? 'moon' : ''));
    out.push({ id: r.id, room: r.room, place: r.place, owner: who(r), took, state, block: state === 'you' ? 'Needs your yes' : state === 'stuck' ? WHY(last) + (back ? `, back ${brain.when(back)}` : '') : took.length ? WHY(r) : '', ts: last.ended || last.started || last.created, auto: !!r.auto });
  }
  const rank = { stuck: 0, you: 1, on: 2, next: 3, done: 4, past: 4, stopped: 4 }; return out.sort((a, b) => rank[a.state] - rank[b.state] || b.ts - a.ts).slice(0, max);
}
const SAY = { stuck: 'blocked', you: 'waiting for his yes', on: 'working', next: 'waiting its turn', done: 'done', past: 'did not finish', stopped: 'stopped' };
export const tell = () => { const shut = new Set(all('SELECT id FROM rooms WHERE private=1').map((r) => r.id)); return list({ max: 25 }).filter((j) => !shut.has(j.room)).map((j) => `- ${j.place}: ${j.owner.name}, ${SAY[j.state]}${j.block ? `. Blocker: ${j.block}` : ''}${j.took.length ? `. Took over: ${j.took.map((t) => t.name).join(', then ')}` : ''}`).join('\n') || 'Nothing in the last day.'; };
