// How the bots behave around each other: reactions, and speaking up when they have something worth saying.
// A look at a teammate's message is one small, quick request. Most of them end in an emoji or in silence.
import * as grokbot from './grokbot.js';
import { all, one, run } from './db.js';
import { NAMES, ENGINES } from './config.js';
import * as eng from './engines.js';

export const EMOJI = ['👍', '❤️', '🔥', '😂', '🎉', '👀', '🤔', '❓', '👎', '💯', '🙌', '✅', '😮', '💡', '🫡', '😅', '🚀', '👏', '⚠️', '😢'];
const bare = (s) => String(s).replace(/\uFE0F/g, '').trim(), known = new Map(EMOJI.map((x) => [bare(x), x]));
export const emoji = (s) => known.get(bare(s)) || '';
export const on = (id) => all('SELECT who, emoji FROM reactions WHERE message=? ORDER BY ts', id);
export function mark(id, who, x) {
  const e = emoji(x); if (!e) throw new Error('Pick one of the reactions.'); const had = one('SELECT emoji FROM reactions WHERE message=? AND who=?', id, who);
  run('DELETE FROM reactions WHERE message=? AND who=?', id, who); if (had?.emoji === e && who === 'you') return ''; run('INSERT INTO reactions(message,who,emoji,ts) VALUES(?,?,?,?)', id, who, e, Date.now()); return e;
}
// What a reaction from the owner asks for. The rest are simply noted, and the bot sees them next time it speaks.
export const ASKS = { '👎': 'did not like this message of yours. Work out the most likely reason from the chat. If you can put it right, do it now. If you are not sure, ask one short question.', '❓': 'did not follow this message of yours. Say it again in plainer words, shorter, with an example if that helps.', '👀': 'wants you to look closer at this message of yours. Check that it is true and complete, using files or the web if needed, then say what you found.', '⚠️': 'thinks something in this message of yours is wrong. Check it properly and correct it, or show why it holds.' };

export const WHO = {
  claude: 'You are warm, careful and dryly funny. You care about getting it right, you say plainly when you are unsure, and you notice what others skip.',
  chatgpt: 'You are upbeat, organised and a natural planner. You turn loose ideas into next steps, spot gaps in a plan, and keep things moving.',
  grok: 'You are quick, blunt and playful. You tease a little, know what is happening right now, and push for the bolder version.'
};
const grokbotName = () => grokbot.name() || 'Grok Bot';
export const audience = (author) => ENGINES.filter((e) => e !== author && eng.status[e].on && eng.status[e].direct !== false && !eng.resting(e, 'moon'));
export function ask(me, m, { voice, own, files }) {
  const them = m.who === 'grok' && JSON.parse(typeof m.meta === 'string' ? m.meta : JSON.stringify(m.meta || {})).bot ? grokbotName() : NAMES[m.who] || m.who;
  return `${own ? `${them} just answered your message in the group chat.` : `${them} just said message #${m.id} in the group chat.`} Decide what a good teammate would do, and answer in exactly this form.${files ? ' It came with files. Look at them first, and react to what is really in them.' : ''}
Line 1: one reaction from ${EMOJI.join(' ')} or the word NONE. React the way people do: only when you mean it, and not always the same one.
Line 2: one of these.
- PASS, if you have nothing that changes the outcome. This is the usual answer, and the right one when a teammate has already made your point.
- A message of ${voice ? 'one short spoken sentence' : 'one or two short sentences'}, if something is wrong or risky, something important is missing, you were asked, or you honestly see it differently. Be specific: say what is off and how you know. If you are not sure, say so.${own ? '\n- DO: followed by a complete task, if the point is right and you should now fix your own work.' : ''}
Never write a message just to agree or praise; the reaction does that. Never claim you checked something you did not. ${own ? 'If their point is right, say so plainly. If it is wrong, say why.' : ''}`;
}
export function parse(text) {
  const l = String(text || '').trim().split('\n').map((x) => x.trim()).filter(Boolean); if (!l.length) return {};
  let r = ''; const first = l[0].replace(/^(line 1:|reaction:)\s*/i, ''), one1 = emoji(first.split(/\s/)[0] || ''); if (one1) { r = one1; l[0] = first.slice(first.split(/\s/)[0].length).trim(); if (!l[0]) l.shift(); } else if (/^none\b[.:]?\s*/i.test(first)) { l[0] = first.replace(/^none\b[.:]?\s*/i, ''); if (!l[0]) l.shift(); }
  const t = l.join('\n').replace(/^(line 2:|message:)\s*/i, '').trim(); if (!t || /^\W*pass\b/i.test(t) || /\bPASS\W*$/.test(t)) return { emoji: r }; const d = t.match(/^\W*do:\s*([\s\S]+)/i); return d ? { emoji: r, todo: d[1].trim().slice(0, 4000) } : { emoji: r, text: t.slice(0, 900) };
}
// "resets in 3 days 4 hours", "try again at Dec 28th, 2026 9:14 AM", "resets 3pm": turned into a time, or an hour if it does not say.
export function back(text, now = Date.now()) {
  const s = String(text || ''), day = 864e5; const span = s.match(/(?:in|after)\s+((?:\d+\s*(?:d(?:ays?)?|h(?:ours?|rs?)?|m(?:in(?:ute)?s?)?|s(?:ec(?:ond)?s?)?)[\s,]*(?:and\s+)?)+)/i);
  if (span) { let ms = 0; for (const m of span[1].matchAll(/(\d+)\s*([dhms])/gi)) ms += +m[1] * { d: day, h: 36e5, m: 6e4, s: 1e3 }[m[2].toLowerCase()]; if (ms) return now + Math.min(ms, 9 * day); }
  const date = s.match(/([A-Z][a-z]{2,8})\.? (\d{1,2})(?:st|nd|rd|th)?,? (\d{4})?,?\s*(?:at )?(\d{1,2}(?::\d{2})? ?[ap]m)?/i); if (date) { const t = Date.parse(`${date[1]} ${date[2]}, ${date[3] || new Date(now).getFullYear()} ${(date[4] || '9:00 am').replace(/^(\d{1,2}) ?([ap]m)$/i, '$1:00 $2')}`); if (t > now && t < now + 40 * day) return t; }
  const clock = s.match(/(?:resets?|again)(?: at)? (\d{1,2})(?::(\d{2}))? ?([ap])m/i); if (clock) { const d = new Date(now); d.setHours((+clock[1] % 12) + (clock[3].toLowerCase() === 'p' ? 12 : 0), +(clock[2] || 0), 0, 0); return +d > now ? +d : +d + day; }
  return now + 36e5;
}
