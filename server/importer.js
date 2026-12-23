// Reads the official data exports from ChatGPT, Claude and Grok into the shared Library.
import fs from 'node:fs';
import { openZip } from './zip.js';
import { one, run, tx, index, unindex } from './db.js';

export function when(v) {
  if (v == null) return 0;
  if (typeof v === 'object') return when(v.$date?.$numberLong ?? v.$date ?? v.$numberLong ?? v.seconds);
  if (typeof v === 'number' || /^\d+(\.\d+)?$/.test(v)) { const n = Number(v); return Math.round(n > 1e14 ? n / 1000 : n > 1e11 ? n : n * 1000); }
  const t = Date.parse(v); return Number.isNaN(t) ? 0 : t;
}
const clean = (s) => String(s ?? '').replace(/\u0000/g, '').trim();
const partText = (p) => typeof p === 'string' ? p : p?.text ? clean(p.text) : p?.content_type?.includes('image') || p?.asset_pointer ? '[image]' : '';

function chatgpt(c) {
  const map = c.mapping || {}, turns = [];
  let id = c.current_node;
  if (!id || !map[id]) id = Object.keys(map).filter((k) => !(map[k].children || []).length).sort((a, b) => (map[b].message?.create_time || 0) - (map[a].message?.create_time || 0))[0];
  for (let guard = new Set(); id && map[id] && !guard.has(id); id = map[id].parent) { guard.add(id); turns.push(map[id].message); }
  return turns.reverse().filter((m) => m && ['user', 'assistant'].includes(m.author?.role) && !m.metadata?.is_visually_hidden_from_conversation && ['text', 'multimodal_text', 'code', undefined].includes(m.content?.content_type))
    .map((m) => [m.author.role === 'user' ? 'You' : 'ChatGPT', clean((m.content?.parts || [m.content?.text]).map(partText).filter(Boolean).join('\n'))]);
}
const claude = (c) => c.chat_messages.map((m) => [m.sender === 'human' ? 'You' : 'Claude', clean((Array.isArray(m.content) ? m.content.filter((b) => b.type === 'text').map((b) => b.text).join('\n') : '') || m.text)]);
const grok = (c) => c.responses.map((r) => r.response || r).map((r) => [/^(human|user)$/i.test(r.sender || r.role || '') ? 'You' : 'Grok', clean(r.message ?? r.text ?? r.content)]);

export function parse(json) {
  const out = [], push = (source, ext, title, ts, turns) => {
    const t = turns.filter((x) => x[1]); if (!t.length) return;
    out.push({ source, ext: String(ext || title + ts), title: clean(title) || t[0][1].slice(0, 60), ts, body: t.map(([w, x]) => `${w}: ${x}`).join('\n\n') });
  };
  const list = Array.isArray(json) ? json : json?.conversations || (json?.mapping || json?.chat_messages ? [json] : []);
  for (const c of list) {
    if (!c || typeof c !== 'object') continue;
    if (c.mapping) push('chatgpt', c.conversation_id || c.id, c.title, when(c.update_time ?? c.create_time), chatgpt(c));
    else if (Array.isArray(c.chat_messages)) push('claude', c.uuid, c.name, when(c.updated_at ?? c.created_at), claude(c));
    else if (Array.isArray(c.responses)) { const k = c.conversation || c; push('grok', k.id || k.conversation_id, k.title, when(k.modify_time ?? k.create_time), grok(c)); }
  }
  return out;
}
export function store(items) {
  let added = 0, updated = 0; const by = {};
  for (let i = 0; i < items.length; i += 200) tx(() => {
    for (const c of items.slice(i, i + 200)) {
      const old = one('SELECT id, body FROM library WHERE source=? AND ext=?', c.source, c.ext);
      if (old) { if (old.body === c.body) continue; run('UPDATE library SET title=?, body=?, ts=? WHERE id=?', c.title, c.body, c.ts || Date.now(), old.id); unindex('chat', old.id); index('chat', old.id, c.source, c.title, c.body); updated++; }
      else { const r = run('INSERT INTO library(source,ext,title,body,ts) VALUES(?,?,?,?,?)', c.source, c.ext, c.title, c.body, c.ts || Date.now()); index('chat', r.lastInsertRowid, c.source, c.title, c.body); added++; }
      by[c.source] = (by[c.source] || 0) + 1;
    }
  });
  return { added, updated, by };
}
export function importFile(file, name = '') {
  const items = [], read = (buf) => { let j; try { j = JSON.parse(buf.toString('utf8').replace(/^\uFEFF/, '')); } catch { return; } items.push(...parse(j)); };
  const head = Buffer.alloc(4), fd = fs.openSync(file, 'r'); fs.readSync(fd, head, 0, 4, 0); fs.closeSync(fd);
  if (head.readUInt32LE(0) === 0x04034b50) {
    const z = openZip(file);
    try { for (const e of z.entries) if (!e.dir && !e.link && /\.json$/i.test(e.name) && !/(^|\/)(user|message_feedback|shared_conversations|projects|model_comparisons)\.json$/i.test(e.name)) read(e.data()); } finally { z.close(); }
  } else read(fs.readFileSync(file));
  if (!items.length) throw new Error('I could not find any chats in that file. Upload the ZIP exactly as ChatGPT, Claude or Grok sent it.');
  return store(items);
}
