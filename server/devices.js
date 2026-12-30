// Every phone and computer that is signed in, each with a sign-in of its own, so one that is lost can be let go without touching the others.
import { kv, uid, log } from './db.js';
import { emit } from './bus.js';
const AGE = 90 * 864e5; let list = kv.get('devices', []), saved = 0;
const save = (hard) => { const n = Date.now(); if (!hard && n - saved < 6e4) return; saved = n; kv.set('devices', list); };
export function nameOf(ua = '') { const b = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /(CriOS|Chrome)\//.test(ua) ? 'Chrome' : /(FxiOS|Firefox)\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : '', d = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android phone' : /Macintosh/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows computer' : /Linux/.test(ua) ? 'Linux computer' : 'A device'; return b && d !== 'iPhone' ? `${d}, ${b}` : d; }
// A new sign-in. What it hands back goes into the signed cookie.
export function add(ua, how = 'passcode') { const n = Date.now(), d = { id: uid(12), name: nameOf(ua), at: n, seen: n, how }; list = [...list.filter((x) => n - x.seen < AGE), d].slice(-40); save(true); emit('refresh', 'devices'); return `${n + AGE}-${d.id}`; }
export const read = (v) => { const m = /^(\d{13})(?:-(\w{6,24}))?$/.exec(v || ''); return m ? { until: +m[1], id: m[2] || '' } : null; };
// Sign-ins from before there was a list have no name in them. They count until he signs the others out, and get one of their own at the next visit.
export const ok = (v) => { const c = read(v); if (!c || c.until < Date.now()) return false; if (!c.id) return c.until - AGE > kv.get('devices.cut', 0); const d = list.find((x) => x.id === c.id); if (!d) return false; if (Date.now() - d.seen > 6e4) { d.seen = Date.now(); save(); } return true; };
export const view = (me = '') => list.map((d) => ({ id: d.id, name: d.name, at: d.at, seen: d.seen, me: d.id === me })).sort((a, b) => b.me - a.me || b.seen - a.seen);
export function out(id, me = '') { const was = list; if (id === 'others') { list = list.filter((d) => d.id === me); kv.set('devices.cut', Date.now()); } else list = list.filter((d) => d.id !== id); const n = was.length - list.length; if (id !== 'others' && !n) throw new Error('That one is signed out already.'); save(true); log('you', '', id === 'others' ? 'Signed out every other device' : `Signed out ${was.find((d) => d.id === id).name}`); emit('refresh', 'devices'); return { n }; }
