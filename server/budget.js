// A daily ceiling on what the bots do by themselves: boards, handoffs, glances and automatic fixes. What he asks for himself is never blocked.
import { one, kv } from './db.js';
const day = () => new Date().toLocaleDateString('en-CA', { timeZone: kv.get('tz', 'America/New_York') });
export const rules = () => ({ lead: true, cap: 60, ...kv.get('solo', {}) });
export function setRules({ lead, cap }) { const s = rules(); if (lead !== undefined) s.lead = !!lead; if (cap !== undefined) { if (![0, 30, 60, 120].includes(+cap)) throw new Error('Pick one of the limits.'); s.cap = +cap; } kv.set('solo', s); return s; }
const midnight = () => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: kv.get('tz', 'America/New_York'), hourCycle: 'h23', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(new Date()).map((x) => [x.type, +x.value])); return Date.now() - (p.hour * 3600 + p.minute * 60 + p.second) * 1000; };
export const used = () => one("SELECT count(*) AS n FROM runs WHERE created>=? AND (depth>0 OR peek>0 OR board<>'')", midnight()).n;
const extra = () => { const x = kv.get('more', {}); return x.day === day() ? x.n : 0; };
export const left = () => { const c = rules().cap; return c ? Math.max(0, c + extra() - used()) : Infinity; };
export const more = () => kv.set('more', { day: day(), n: extra() + 30 });
export const view = () => { const r = rules(); return { ...r, used: used(), room: r.cap ? r.cap + extra() : 0 }; };
