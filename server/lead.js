// One bot takes charge of a whole goal: it lays out the steps, gives each to whoever is best at it, checks the result, and only comes to him for a yes or a real choice.
import { all, one, run, uid, log } from './db.js';
import { ENGINES, NAMES } from './config.js';
import * as brain from './brain.js';
import * as eng from './engines.js';
import * as budget from './budget.js';
import { emit } from './bus.js';
import { notify } from './push.js';

const MAX = 8, EXTRA = 3, CHECK = 99, free = (e) => eng.status[e]?.on && !eng.resting(e);
const shape = (b) => b && ({ ...b, steps: JSON.parse(b.steps) });
export const get = (id) => shape(one('SELECT * FROM boards WHERE id=?', id));
export const list = () => all("SELECT b.*, r.title AS place FROM boards b JOIN rooms r ON r.id=b.room WHERE r.archived=0 AND (b.status IN ('running','waiting') OR b.created>?) ORDER BY b.created DESC LIMIT 14", Date.now() - 7 * 864e5).map(shape);
const save = (b, x = {}) => { Object.assign(b, x); run('UPDATE boards SET status=?, at=?, steps=?, adds=?, note=?, ended=? WHERE id=?', b.status, b.at, JSON.stringify(b.steps), b.adds, b.note || '', b.ended || 0, b.id); emit('refresh', 'boards'); return b; };
const clean = (steps, lead) => (Array.isArray(steps) ? steps : []).map((s) => ({ who: ENGINES.includes(s?.who) && eng.status[s.who].on ? s.who : lead, title: String(s?.title || '').trim().slice(0, 70), task: String(s?.task || '').trim().slice(0, 4000), why: String(s?.why || '').trim().slice(0, 60), state: 'todo', note: '' })).filter((s) => s.title && s.task);
export function open(ctx, { goal, steps }) {
  if (!budget.rules().lead) throw new Error(`${NAMES.you} has turned off taking the lead. Just do the work.`); if (ctx.depth || ctx.board || ctx.voice === 1) throw new Error('You are already working inside a bigger job. Finish your part.');
  if (one("SELECT 1 AS x FROM boards WHERE room=? AND status IN ('planned','running','waiting')", ctx.room)) throw new Error('There is already a plan under way in this room. Add to it by finishing it first.');
  const list = clean(steps, ctx.engine); if (list.length < 2) throw new Error('A plan needs at least two steps. If it is one piece of work, just do it.'); if (list.length > MAX) throw new Error(`Keep it to ${MAX} steps.`);
  const id = uid(12); run("INSERT INTO boards(id,room,lead,goal,status,steps,at,created) VALUES(?,?,?,?,'planned',?,0,?)", id, ctx.room, ctx.engine, String(goal).trim().slice(0, 200), JSON.stringify(list), Date.now()); ctx.opened = id;
  brain.say(ctx.room, ctx.engine, String(goal).trim().slice(0, 200), { kind: 'board', meta: { board: id } }); log(ctx.engine, ctx.room, `Took the lead: ${goal}`); emit('refresh', 'boards'); return list;
}
// The first step starts once the lead has finished laying it out.
brain.hooks.boardOpen = (id, ok) => { const b = get(id); if (!b || b.status !== 'planned') return; ok ? (save(b, { status: 'running' }), step(b, 0)) : end(b, 'stopped'); };
function pause(b, title, sub) { save(b, { status: 'waiting', note: sub }); brain.ask(b.room, b.lead, { title, sub, yes: 'Keep going', no: 'Stop here', action: { type: 'board', board: b.id } }); }
function step(b, n) {
  if (budget.left() < 1) return pause(b, 'Keep going on this one?', `They have used today's limit of ${budget.view().room} turns on their own. "${b.goal}" is ${n} of ${b.steps.length} steps in.`);
  const s = b.steps[n], who = free(s.who) ? s.who : ENGINES.filter(free).sort((x, y) => (y === b.lead) - (x === b.lead))[0]; if (!who) return pause(b, `Everyone is resting. Try "${b.goal.slice(0, 60)}" again?`, 'Nobody has plan left right now.');
  if (who !== s.who) { brain.say(b.room, 'o', `${brain.mate(s.who)} is resting, so ${brain.mate(who)} takes "${s.title}".`, { kind: 'note' }); s.who = who; }
  s.state = 'doing'; save(b, { at: n });
  brain.queue({ room: b.room, engine: who, title: s.title, auto: true, depth: 1, board: b.id, step: n, task: `You are on step ${n + 1} of ${b.steps.length} for the goal "${b.goal}". ${b.lead === who ? 'You are leading this one.' : `${brain.mate(b.lead)} is leading.`}\nThe whole plan: ${b.steps.map((x, i) => `${i + 1}. ${brain.mate(x.who)}: ${x.title}${x.state === 'done' ? ' (done)' : ''}`).join('; ')}.\nYour step: ${s.task}\nDo only this step, using what is already in the folder. When it is finished, say in one or two sentences what you made and where. If you truly cannot finish it, start your answer with BLOCKED: and say what is missing.` });
}
function check(b) {
  if (budget.left() < 1) return pause(b, 'Let them check it over?', `Every step of "${b.goal}" is done, but today's limit is used up.`); const who = free(b.lead) ? b.lead : ENGINES.find(free); if (!who) return end(b, 'done'); save(b, { at: CHECK });
  brain.queue({ room: b.room, engine: who, title: `Checking: ${b.goal}`.slice(0, 80), auto: true, depth: 1, board: b.id, step: CHECK, task: `Every step for the goal "${b.goal}" is finished. Check the result as the person responsible for it: open the files, run or look at what was made, and compare it with the goal.${b.adds < EXTRA ? ` If something real is missing or broken, use add_step to give it to the right teammate (${EXTRA - b.adds} more allowed).` : ''} Otherwise tell ${NAMES.you} in two or three plain sentences what is ready, where it is, and anything he should know. Never say something works unless you checked it.` });
}
export function add(ctx, s) { const b = get(ctx.board || ''); if (!b || ctx.step !== CHECK) throw new Error('Steps can only be added while you are checking the finished plan.'); if (b.adds >= EXTRA) throw new Error('No more steps can be added. Say what is left instead.'); const [x] = clean([s], b.lead); if (!x) throw new Error('A step needs a title and a task.'); b.steps.push(x); save(b, { adds: b.adds + 1 }); return x; }
function end(b, status) { for (const s of b.steps) if (s.state === 'doing') s.state = status === 'done' ? 'done' : 'stopped'; save(b, { status, ended: Date.now() }); log(b.lead, b.room, `${status === 'done' ? 'Finished' : 'Stopped'}: ${b.goal}`); if (status === 'done') notify(`${b.goal.slice(0, 60)} is ready`, `${brain.mate(b.lead)} checked it over.`, `/#room-${b.room}`).catch(() => {}); }
brain.hooks.board = (r, ok, stopped, text) => {
  const b = get(r.board); if (!b || b.status !== 'running' || b.at !== r.step) return; if (stopped) return end(b, 'stopped');
  if (one("SELECT 1 AS x FROM runs WHERE board=? AND step=? AND status IN ('queued','running')", b.id, r.step)) return;
  if (r.step === CHECK) { const n = b.steps.findIndex((s) => s.state === 'todo'); return ok && n >= 0 ? step(b, n) : end(b, ok ? 'done' : 'stopped'); }
  const s = b.steps[r.step], stuck = !ok || /^\W*blocked\b/i.test(text || ''); s.note = String(text || '').replace(/^\W*blocked\W*/i, '').replace(/\s+/g, ' ').slice(0, 160); s.state = stuck ? 'stuck' : 'done'; save(b);
  if (stuck) return pause(b, `"${s.title}" got stuck`, s.note || 'It did not finish.'); const n = b.steps.findIndex((x) => x.state === 'todo'); n >= 0 ? step(b, n) : check(b);
};
brain.hooks.boardAnswer = (a, ok) => { const b = get(a.board); if (!b || b.status !== 'waiting') return; if (!ok) return end(b, 'stopped'); if (budget.left() < 1) budget.more(); save(b, { status: 'running', note: '' }); const n = b.steps.findIndex((s) => ['stuck', 'todo', 'doing'].includes(s.state)); n >= 0 ? step(b, n) : check(b); };
export function halt(id) { const b = get(id); if (!b || !['running', 'waiting', 'planned'].includes(b.status)) return; const live = all("SELECT id FROM runs WHERE board=? AND status IN ('queued','running')", b.id); end(b, 'stopped'); for (const r of live) brain.stop(r.id); for (const d of all("SELECT id, action FROM decisions WHERE status='open'")) if (JSON.parse(d.action).board === b.id) run("UPDATE decisions SET status='gone' WHERE id=?", d.id); emit('decisions', brain.openDecisions()); }
export function recover() { for (const b of all("SELECT * FROM boards WHERE status IN ('running','planned')").map(shape)) if (!one("SELECT 1 AS x FROM runs WHERE board=? AND status IN ('queued','running')", b.id) && !one("SELECT 1 AS x FROM runs WHERE room=? AND engine=? AND status IN ('queued','running')", b.room, b.lead)) { save(b, { status: 'waiting', note: 'A restart got in the way.' }); if (!one("SELECT 1 AS x FROM decisions WHERE status='open' AND json_extract(action,'$.board')=?", b.id)) pause(b, `Pick "${b.goal.slice(0, 60)}" back up?`, 'A restart got in the way.'); } }
