import fs from 'node:fs';
import path from 'node:path';
import { fork } from 'node:child_process';
import { ROOT, IS_ROOT, ROOM_GID } from './config.js';
import { kv } from './db.js';

const DIR = process.env.VOICE_DIR || '/opt/voice'; let kid = null, n = 0, rest; const jobs = new Map();
export const ready = () => fs.existsSync(path.join(DIR, 'hear', 'base.en-tokens.txt')) && fs.existsSync(path.join(DIR, 'say', 'voice.bin')) && fs.existsSync(path.join(ROOT, 'node_modules', 'sherpa-onnx-node'));
// Four voices each, chosen for being clear and easy to tell apart.
export const VOICES = { o: [5, 1, 6, 3], claude: [8, 6, 1, 3], chatgpt: [0, 3, 1, 6], grok: [7, 9, 5, 6] };
export const picks = () => ({ o: 0, claude: 0, chatgpt: 0, grok: 0, speed: 1, ...kv.get('voices2', {}) });
export function choose({ who, voice, speed }) { const p = picks(); if (who !== undefined) { if (!VOICES[who] || !VOICES[who][+voice]) throw new Error('Pick one of the voices.'); p[who] = +voice; } if (speed !== undefined) p.speed = Math.min(1.4, Math.max(.8, +speed || 1)); kv.set('voices2', p); return p; }
function worker() {
  clearTimeout(rest); rest = setTimeout(() => { kid?.kill(); }, 10 * 60e3); rest.unref(); if (kid) return kid;
  const env = { PATH: process.env.PATH, LANG: 'C.UTF-8' }, k = kid = fork(path.join(ROOT, 'server', 'voice-worker.cjs'), [DIR], { serialization: 'advanced', env, execArgv: [], stdio: ['ignore', 'ignore', 'pipe', 'ipc'], ...(IS_ROOT ? { uid: 65534, gid: 65534 } : {}) }); let err = '';
  k.stderr.on('data', (d) => { err = (err + d).slice(-600); }); k.on('message', (m) => { const j = jobs.get(m.id); if (!j) return; jobs.delete(m.id); clearTimeout(j.t); m.error ? j.no(new Error('Voice had a problem. Try that again.')) : j.ok(m); if (m.error) console.error('voice', m.error); });
  k.on('error', (e) => console.error('voice', e.message)); k.on('exit', (c) => { if (kid === k) kid = null; if (c) console.error('voice stopped', c, err); for (const [i, j] of jobs) if (j.k === k) { jobs.delete(i); clearTimeout(j.t); j.no(new Error('Voice had a problem. Try that again.')); } }); return k;
}
const job = (m) => new Promise((ok, no) => { if (!ready()) return no(new Error('Voice is not set up on this server.')); if (jobs.size > 12) return no(new Error('One moment, still talking.')); const k = worker(), id = ++n, t = setTimeout(() => { jobs.delete(id); no(new Error('Voice took too long. Try that again.')); k.kill(); }, 60000); jobs.set(id, { ok, no, t, k }); k.send({ id, ...m }); });
export const warm = () => job({ warm: true }).then(() => ({}));
// The names it mishears most, put right. Everyday words are only changed where a name would go, at the very start.
export const names = (t) => String(t).replace(/^((?:hey|hi|ok|okay|yo|so),? )?(?:god|cloud|clod|claud|claw|clawed|clot|quad|fraud|plod)\b(?=,| (?:please|can|could|would|will|do|make|build|check|send|what|show|write|fix|tell|open|look|find|push))/i, '$1Claude').replace(/^((?:hey|hi|ok|okay|yo|so),? )?(?:grock|crock|croc|rock|grog|brock|growth)\b(?=,| (?:please|can|could|would|will|do|make|build|check|send|what|show|write|fix|tell|open|look|find|push))/i, '$1Grok').replace(/\b(?:claud|cloude)\b/gi, 'Claude').replace(/\bchat ?g\.?p\.?t\b/gi, 'ChatGPT').replace(/\bgrock\b/gi, 'Grok').replace(/\bg[ie]t hub\b/gi, 'GitHub').replace(/\bodd ?man\b/gi, 'Oddman');
export const hear = async (pcm) => { if (pcm.length < 6400) return { text: '' }; return { text: names((await job({ pcm })).text) }; };
const spell = (t) => String(t).replace(/```[\s\S]*?```/g, ' some code. ').replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/https?:\S+/g, 'a link').replace(/[*_`#>|~]/g, '').replace(/\p{Extended_Pictographic}/gu, '').replace(/(\w)\/(\w)/g, '$1 slash $2').replace(/(\w)\.(html|js|css|md|json|py|png|svg|pdf|txt|docx|xlsx|pptx)\b/gi, '$1 dot $2').replace(/\bO\b(?=[,.!?]|$)/g, 'Oh').replace(/\bUI\b/g, 'U I').replace(/\s+/g, ' ').trim().slice(0, 1200).replace(/([\p{L}\p{N}])$/u, '$1.');
export const say = async (who, text, voice) => { const t = spell(text); if (!/[\p{L}\p{N}]/u.test(t)) throw new Error('Nothing to say.'); const p = picks(), v = VOICES[who] || VOICES.o; return Buffer.from((await job({ text: t, sid: v[voice ?? p[who] ?? 0] ?? v[0], speed: p.speed })).wav); };
