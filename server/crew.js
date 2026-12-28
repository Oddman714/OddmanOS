// The crew: extra teammates he or a bot brings in. Each is a character of its own, running on Claude, ChatGPT or Grok, or on another of his Grok Bots.
// Also how each bot likes to be: a personality in its own words and something to wear.
import { kv, log } from './db.js';
import { emit } from './bus.js';
import { ENGINES, NAMES } from './config.js';
import * as grokbot from './grokbot.js';

export const LOOKS = { star: 'Star', cloud: 'Cloud', clover: 'Clover', cube: 'Cube', heart: 'Heart', shroom: 'Mushroom', ghost: 'Ghost', gem: 'Gem' }, WEARS = ['none', 'beanie', 'beret', 'crown', 'flower', 'bow', 'phones', 'glasses', 'sprout'], MAIN = ['o', 'claude', 'chatgpt', 'grok', 'moon'];
const tidy = (s, n) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n), save = (l) => { kv.set('crew', l); emit('refresh', 'crew'); };
export const list = () => kv.get('crew', []), get = (id) => list().find((c) => c.id === id) || null, isBot = (id) => !!id && get(id)?.on === 'bot';
export const nameOf = (id) => get(id)?.name || LOOKS[id] || 'Crew';
const taken = (n, id) => { const x = n.toLowerCase(); return /^(o|you|claude|chat ?gpt|gpt|chat|grok|grok ?bot|moon|sun|all|everyone)$/.test(x) || x === String(NAMES.you).toLowerCase() || x === grokbot.name().toLowerCase() || list().some((c) => c.id !== id && c.name.toLowerCase() === x); };
const good = (n, id) => { const x = tidy(n, 20).replace(/[^\p{L}\p{N} ._'-]/gu, '').trim(); if (!/\p{L}/u.test(x)) throw new Error('Give it a name.'); if (taken(x, id)) throw new Error('That name is taken here.'); return x; };
export function add({ look = '', name, about = '', on = 'claude', by = 'you', guest = false }) {
  const l = list(), free = Object.keys(LOOKS).filter((k) => !l.some((c) => c.id === k)); if (!free.length) throw new Error('The crew is full. Let someone go first.'); if (look && !free.includes(look)) throw new Error('Someone on the crew already looks like that.'); if (![...ENGINES, 'bot'].includes(on)) throw new Error('Pick what it runs on.');
  const c = { id: look || free[Math.floor(Math.random() * free.length)], name: good(name || LOOKS[look || free[0]]), about: tidy(about, 400), on, by, guest: !!guest, ts: Date.now(), used: Date.now() }; save([...l, c]); log(by, '', `Brought ${c.name} into the crew`); return c;
}
export function edit({ id, name, about, on, keep }) { const c = get(id); if (!c) throw new Error('That one has left the crew.'); if (on !== undefined && on !== c.on && ([on, c.on].includes('bot') || !ENGINES.includes(on))) throw new Error('Pick Claude, ChatGPT or Grok.'); const n = { ...c, ...(name !== undefined ? { name: good(name, id) } : {}), ...(about !== undefined ? { about: tidy(about, 400) } : {}), ...(on !== undefined ? { on } : {}), ...(keep ? { guest: false } : {}) }; save(list().map((x) => x.id === id ? n : x)); return n; }
export function leave(id) { const c = get(id); if (!c) return; if (c.on === 'bot') grokbot.of(id).drop(); save(list().filter((x) => x.id !== id)); const s = styles(); delete s[id]; kv.set('style', s); log('you', '', `${c.name} left the crew`); }
export const used = (id) => { const c = get(id); if (c && Date.now() - c.used > 6e4) kv.set('crew', list().map((x) => x.id === id ? { ...x, used: Date.now() } : x)); };
// A helper somebody brought in for one job goes home after a week unless he keeps it.
export const sweep = () => { for (const c of list()) if (c.guest && Date.now() - c.used > 7 * 864e5) leave(c.id); };
// Finds a crew member someone named: by id, by name, or written @Name in a message.
const esc = (s) => s.replace(/[^\p{L}\p{N}]/gu, '.');
export const find = (x) => { const q = String(x || '').trim().replace(/^@/, '').toLowerCase(); return list().find((c) => c.id === q || c.name.toLowerCase() === q) || null; };
export const named = (text, start) => list().filter((c) => new RegExp(`(?:^|\\s)@${esc(c.name)}(?![\\p{L}\\p{N}])`, 'iu').test(text) || (start && new RegExp(`^(?:(?:hey|hi|ok|okay|yo),? +)?${esc(c.name)}\\s*[,:!?]`, 'iu').test(text))).map((c) => c.id);

/* ---------- how each one likes to be ---------- */
const styles = () => kv.get('style', {}); export const free = () => kv.get('styleFree', true);
export const allow = (v) => { kv.set('styleFree', !!v); emit('refresh', 'crew'); };
export const style = (id) => ({ about: '', wear: 'none', ...styles()[id] });
export function dress(id, { about, wear }, by = 'you') {
  if (!MAIN.includes(id) && !get(id)) throw new Error('That one has left the crew.'); if (wear !== undefined && !WEARS.includes(wear)) throw new Error(`Something to wear is one of: ${WEARS.join(', ')}.`); const s = styles(), old = style(id), now = { ...old };
  if (by !== 'you') { if (!free()) throw new Error(`${NAMES.you} has asked everyone to stay as they are for now.`); const day = new Date().toISOString().slice(0, 10), n = old.day === day ? old.n || 0 : 0; if (n >= 4) throw new Error('That is enough changes for one day.'); Object.assign(now, { day, n: n + 1 }); }
  if (about !== undefined) now.about = tidy(about, 320); if (wear !== undefined) now.wear = wear; s[id] = now; kv.set('style', s); emit('refresh', 'crew'); return { looks: now.wear !== old.wear, talks: now.about !== old.about, wear: now.wear };
}
const ITEM = { beanie: 'a beanie', beret: 'a beret', crown: 'a crown', flower: 'a flower', bow: 'a bow', phones: 'headphones', glasses: 'glasses', sprout: 'a sprout' };
export const said = (d) => d.looks && d.wear !== 'none' ? `is wearing ${ITEM[d.wear]} now` : d.looks ? 'took it off' : d.talks ? 'has a new way about it' : '';
// What goes into a bot's instructions. It colors the tone and nothing else.
export const persona = (id) => { const s = style(id); return `${s.about ? `Your personality, in your own words, for tone only: "${s.about}". It never changes the facts, your care with the work, the rules here, or what needs ${NAMES.you}'s yes.` : 'You have not described your personality yet.'}${s.wear !== 'none' ? ` You are wearing ${ITEM[s.wear]}.` : ''}${free() ? ' It is yours to change with style_me when you feel like it, now and then, never in the middle of work.' : ''}`; };
export const view = () => ({ list: list().map((c) => ({ ...c, bot: c.on === 'bot' ? { on: grokbot.of(c.id).on(), test: grokbot.of(c.id).state.test } : null })), styles: Object.fromEntries([...MAIN, ...list().map((c) => c.id)].map((id) => [id, { about: style(id).about, wear: style(id).wear }])), free: free() });
