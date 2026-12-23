import { all, one, run, uid, kv, log } from './db.js';
import { ENGINES, NAMES } from './config.js';
import * as brain from './brain.js';
import * as eng from './engines.js';
import { emit } from './bus.js';
import { notify } from './push.js';

const shape = (f) => ({ ...f, steps: JSON.parse(f.steps), enabled: !!f.enabled, live: one("SELECT id, step, status, started FROM flowruns WHERE flow=? ORDER BY started DESC LIMIT 1", f.id) || null });
export const list = () => all('SELECT * FROM flows ORDER BY created').map(shape);
export function clock(ms = Date.now()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: kv.get('tz', 'America/New_York'), hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', weekday: 'short' }).formatToParts(ms).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, mins: +p.hour * 60 + +p.minute, day: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday) };
}
const mins = (at) => +at.slice(0, 2) * 60 + +at.slice(3);
export function save({ id, title, room, at = '', days = '0123456', steps, rope = 1, enabled = true }) {
  title = String(title || '').trim().slice(0, 60); if (!title) throw new Error('Give the flow a name.');
  if (at && !/^([01]\d|2[0-3]):[0-5]\d$/.test(at)) throw new Error('That time is not valid.'); days = [...new Set(String(days).replace(/[^0-6]/g, ''))].join('') || '0123456';
  steps = (steps || []).map((s) => ({ who: ['o', ...ENGINES].includes(s.who) ? s.who : 'o', task: String(s.task || '').trim().slice(0, 4000) })).filter((s) => s.task).slice(0, 10); if (!steps.length) throw new Error('Add at least one step.');
  rope = [0, 1, 2].includes(+rope) ? +rope : 1; const c = clock(), last = at && mins(at) <= c.mins ? c.date : '';
  if (id && one('SELECT 1 AS x FROM flows WHERE id=?', id)) { const o = one('SELECT at, last FROM flows WHERE id=?', id); run('UPDATE flows SET title=?, at=?, days=?, steps=?, rope=?, enabled=?, last=? WHERE id=?', title, at, days, JSON.stringify(steps), rope, +!!enabled, o.at === at ? o.last : last, id); }
  else { id = uid(); if (!room) room = brain.createRoom(title); brain.room(room); run('INSERT INTO flows(id,title,room,at,days,steps,rope,enabled,last,created) VALUES(?,?,?,?,?,?,?,?,?,?)', id, title, room, at, days, JSON.stringify(steps), rope, +!!enabled, last, Date.now()); }
  emit('refresh', 'flows'); return id;
}
export const remove = (id) => { const l = one("SELECT id FROM flowruns WHERE flow=? AND status IN ('running','waiting')", id); if (l) end(l.id, 'stopped'); run('DELETE FROM flows WHERE id=?', id); emit('refresh', 'flows'); };
export function begin(id) {
  const f = one('SELECT * FROM flows WHERE id=?', id); if (!f) throw new Error('That flow is gone.');
  if (one("SELECT 1 AS x FROM flowruns WHERE flow=? AND status IN ('running','waiting')", id)) throw new Error('That flow is already running.');
  if (!ENGINES.some((e) => eng.status[e].on)) throw new Error('Connect at least one AI in Engines first.');
  const fr = uid(12); run("INSERT INTO flowruns(id,flow,step,status,started) VALUES(?,?,0,'running',?)", fr, id, Date.now()); brain.say(f.room, 'o', `Starting ${f.title}.`, { kind: 'note' }); log('o', f.room, `Flow started: ${f.title}`); step(fr, 0); return fr;
}
export const halt = (id) => { const l = one("SELECT * FROM flowruns WHERE flow=? AND status IN ('running','waiting')", id); if (l) end(l.id, 'stopped'); };
function end(fr, status) { run('UPDATE flowruns SET status=?, ended=? WHERE id=?', status, Date.now(), fr); if (status === 'stopped') { for (const r of all("SELECT id FROM runs WHERE flowrun=? AND status IN ('queued','running')", fr)) brain.stop(r.id); for (const d of all("SELECT id, action FROM decisions WHERE status='open'")) if (JSON.parse(d.action).flowrun === fr) run("UPDATE decisions SET status='gone' WHERE id=?", d.id); emit('decisions', brain.openDecisions()); } emit('refresh', 'flows'); }
function step(frId, n) {
  const fr = one('SELECT fr.*, f.steps, f.title, f.room FROM flowruns fr JOIN flows f ON f.id=fr.flow WHERE fr.id=?', frId), s = JSON.parse(fr.steps)[n];
  run("UPDATE flowruns SET step=?, status='running' WHERE id=?", n, frId);
  const who = s.who !== 'o' && eng.status[s.who].on ? s.who : brain.pick(s.task, fr.room); if (!who) { end(frId, 'failed'); return; }
  if (s.who !== 'o' && who !== s.who) brain.say(fr.room, 'o', `${NAMES[s.who]} is not available, so ${NAMES[who]} is covering this step.`, { kind: 'note' });
  brain.queue({ room: fr.room, engine: who, task: `Step ${n + 1} of ${JSON.parse(fr.steps).length} in the flow "${fr.title}": ${s.task}`, title: `${fr.title}: ${s.task}`.slice(0, 80), auto: true, flowrun: frId, step: n }); emit('refresh', 'flows');
}
brain.hooks.flowStep = (r, ok, stopped) => {
  const fr = one('SELECT fr.*, f.steps, f.title, f.room, f.rope FROM flowruns fr JOIN flows f ON f.id=fr.flow WHERE fr.id=?', r.flowrun); if (!fr || fr.status !== 'running' || fr.step !== r.step) return;
  if (stopped) return end(fr.id, 'stopped');
  if (!ok) { end(fr.id, 'failed'); notify(`${fr.title} got stuck`, `Step ${r.step + 1} did not finish.`, `/#room-${fr.room}`).catch(() => {}); return; }
  if (one("SELECT 1 AS x FROM runs WHERE flowrun=? AND step=? AND status IN ('queued','running')", fr.id, r.step)) return;
  const steps = JSON.parse(fr.steps), n = r.step + 1;
  if (n < steps.length) { if (fr.rope === 0) { run("UPDATE flowruns SET status='waiting' WHERE id=?", fr.id); brain.ask(fr.room, 'o', { title: `Continue ${fr.title}?`, sub: `Next: ${steps[n].task}`.slice(0, 140), yes: 'Continue', no: 'Stop', action: { type: 'flow', flowrun: fr.id, step: n } }); emit('refresh', 'flows'); } else step(fr.id, n); return; }
  if (fr.rope < 2) { run("UPDATE flowruns SET status='waiting' WHERE id=?", fr.id); brain.ask(fr.room, 'o', { title: `${fr.title} is ready`, sub: 'Open the room to look it over.', yes: 'Approve', no: 'Redo last step', action: { type: 'flow', flowrun: fr.id, end: true } }); emit('refresh', 'flows'); }
  else { end(fr.id, 'done'); brain.say(fr.room, 'o', `${fr.title} is finished.`, { kind: 'note' }); notify(`${fr.title} is finished`, 'Everything ran without you.', `/#room-${fr.room}`).catch(() => {}); }
};
brain.hooks.flowAnswer = (a, ok) => { const fr = one("SELECT * FROM flowruns WHERE id=? AND status='waiting'", a.flowrun); if (!fr) return; if (a.end) ok ? end(fr.id, 'done') : step(fr.id, fr.step); else ok ? step(fr.id, a.step) : end(fr.id, 'stopped'); };
export function tick() {
  const c = clock();
  for (const f of all("SELECT * FROM flows WHERE enabled=1 AND at<>''")) { const late = c.mins - mins(f.at); if (f.last === c.date || late < 0 || late > 180 || !f.days.includes(String(c.day))) continue; run('UPDATE flows SET last=? WHERE id=?', c.date, f.id); try { begin(f.id); } catch (e) { log('o', f.room, `${f.title} did not start: ${e.message}`); notify(`${f.title} did not start`, e.message).catch(() => {}); } }
}
