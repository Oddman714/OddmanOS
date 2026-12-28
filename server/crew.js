// The crew: extra teammates he or a bot brings in. Each is a character of its own, running on Claude, ChatGPT or Grok, or on another of his Grok Bots.
// Also how each bot likes to be: a personality in its own words and something to wear.
import { kv, log, one } from './db.js';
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
const roomsOf = (rooms) => rooms == null ? undefined : [...new Set((Array.isArray(rooms) ? rooms : [rooms]).map((x) => String(x || '').trim()).filter(Boolean))].slice(0, 20);
export function edit({ id, name, about, on, keep, rooms }) { const c = get(id); if (!c) throw new Error('That one has left the crew.'); if (on !== undefined && on !== c.on && ([on, c.on].includes('bot') || !ENGINES.includes(on))) throw new Error('Pick Claude, ChatGPT or Grok.'); const n = { ...c, ...(name !== undefined ? { name: good(name, id) } : {}), ...(about !== undefined ? { about: tidy(about, 400) } : {}), ...(on !== undefined ? { on } : {}), ...(keep ? { guest: false } : {}), ...(rooms !== undefined ? { rooms: roomsOf(rooms) } : {}) }; if (n.rooms && !n.rooms.length) delete n.rooms; save(list().map((x) => x.id === id ? n : x)); return n; }
export function leave(id) { const c = get(id); if (!c) return; if (c.on === 'bot') grokbot.of(id).drop(); save(list().filter((x) => x.id !== id)); const s = styles(); delete s[id]; kv.set('style', s); log('you', '', `${c.name} left the crew`); }
export const used = (id) => { const c = get(id); if (c && Date.now() - c.used > 6e4) kv.set('crew', list().map((x) => x.id === id ? { ...x, used: Date.now() } : x)); };
// A helper somebody brought in for one job goes home after a week unless he keeps it.
export const sweep = () => { settle(); for (const c of list()) if (c.guest && Date.now() - c.used > 7 * 864e5) leave(c.id); };
// Finds a crew member someone named: by id, by name, or written @Name in a message.
const esc = (s) => s.replace(/[^\p{L}\p{N}]/gu, '.');
export const find = (x) => { const q = String(x || '').trim().replace(/^@/, '').toLowerCase(); return list().find((c) => c.id === q || c.name.toLowerCase() === q) || null; };
const CALL = 'can|could|would|will|do|did|are|is|please|what|why|how|when|where|who|you', GREET = 'hey|hi|hello|ok|okay|yo|welcome|thanks|thank you|ask|tell|please', SKIP = 'the|a|an|of|in|church|sacred|protestant|reformation|christian|religious|fine|early|medieval|this|that|our|history';
const bound = (name) => `(?<![\\p{L}\\p{N}])${esc(name)}(?![\\p{L}\\p{N}])`;
export function calls(text, name) {
  const t = String(text || ''), n = bound(name), art = String(name).toLowerCase() === 'art';
  if (new RegExp(`(?:^|[^\\p{L}\\p{N}])@${esc(name)}(?![\\p{L}\\p{N}])`, 'iu').test(t)) return true;
  if (new RegExp(`^\\s*${n}(?:\\s*[,:!?]|\\s*$)`, 'iu').test(t) || new RegExp(`^\\s*${n}\\s+(?:${CALL})\\b`, 'iu').test(t)) return true;
  if (new RegExp(`(?:^|[^\\p{L}\\p{N}])(?:${GREET})\\s*,?\\s+${n}`, 'iu').test(t)) return true;
  if (new RegExp(`,\\s*${n}\\s*[?!.]*\\s*$`, 'iu').test(t)) return true;
  const re = new RegExp(n, 'gu'); let m; while ((m = re.exec(t))) {
    if (!m.index) continue; const raw = m[0], prev = (t.slice(0, m.index).match(/[\p{L}\p{N}]+$/u) || [''])[0], cap = raw[0] !== raw[0].toLowerCase();
    if (art) { if (cap && !new RegExp(`^(?:${SKIP})$`, 'i').test(prev)) return true; }
    else if (cap) return true;
  }
  return false;
}
export const named = (text) => list().filter((c) => calls(text, c.name)).map((c) => c.id);
export const here = (id, roomId) => { const c = get(id); if (!c) return false; const rooms = (c.rooms || []).filter((r) => one('SELECT id FROM rooms WHERE id=? AND archived=0', r)); return !rooms.length || rooms.includes(String(roomId || '')); };
export const place = (id) => { const rooms = get(id)?.rooms; if (!rooms?.length) return ''; const titles = rooms.map((r) => one('SELECT title FROM rooms WHERE id=?', r)?.title).filter(Boolean); return titles.length === 1 ? titles[0] : titles.join(', '); };
// Everyone on the crew works in every room unless he picks rooms for them. An early version kept Art in one room by itself; that is undone here, once.
export function settle() {
  if (kv.get('crewOpen', 0)) return; kv.set('crewOpen', 1); const fl = one("SELECT id FROM rooms WHERE title='First light' AND archived=0")?.id, pinned = (c) => c.on === 'bot' && c.name.toLowerCase() === 'art' && c.rooms?.length === 1 && (c.rooms[0] === fl || !one('SELECT id FROM rooms WHERE id=? AND archived=0', c.rooms[0]));
  if (list().some(pinned)) save(list().map((c) => { if (!pinned(c)) return c; const { rooms, ...x } = c; return x; }));
}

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
