// Turns a tool name like mcp__claude_ai_Gmail__send_email into plain words, and tells looking apart from changing.
const READ = /^(search|list|get|read|fetch|find|view|query|look|lookup|describe|show|browse|check|count|who|whoami|suggest|resolve|recent|download|export|retrieve|preview|summarize|availability|free)$/, WRITE = /^(send|create|add|update|delete|remove|modify|edit|write|post|reply|forward|move|copy|share|invite|book|pay|cancel|respond|rsvp|label|unlabel|archive|trash|upload|publish|merge|close|open|set|make|apply|run|execute|approve|assign|comment|submit|schedule|rename|upsert|insert|append|replace|batch|star|mark|install|import|sync|transfer|buy|order|draft|duplicate|restore|save|push|accept|decline|complete|start|stop)$/;
const words = (s) => String(s).replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
export const tidy = (s) => String(s).replace(/^claude[_ .]?ai[_ ]?/i, '').replace(/[_-]+/g, ' ').trim().replace(/\b[a-z]/g, (c) => c.toUpperCase());
export function read(tool) {
  const p = String(tool).replace(/^mcp__/, '').split('__'); let app = p.length > 1 ? p[0] : '', act = p.slice(p.length > 1 ? 1 : 0).join('_');
  if (/^(codex_apps|managed_mcps?|gateway|connectors?)$/i.test(app) || /^use_tool$/i.test(app)) { const w = words(act), i = w.findIndex((x) => READ.test(x) || WRITE.test(x)); app = i > 0 ? w.slice(0, i).join(' ') : app; act = i > 0 ? w.slice(i).join('_') : act; }
  const w = words(act).filter((x) => !words(app).includes(x)); return { app: tidy(app) || 'an app', act: w.join(' '), safe: !!w.length && READ.test(w[0]) && !w.some((x) => WRITE.test(x) && !/^(draft|label|comment|schedule|order|open|share|star|copy|start|run|post|batch|archive|import)$/.test(x)) };
}
const line = (k, v) => { const t = (Array.isArray(v) ? v.map((x) => typeof x === 'object' ? x?.email || x?.name || JSON.stringify(x) : x).join(', ') : typeof v === 'object' ? JSON.stringify(v) : String(v)).replace(/\s+/g, ' ').trim(); return t ? `${tidy(k)}: ${t.length > 150 ? t.slice(0, 147) + '…' : t}` : ''; };
const ORDER = ['to', 'recipients', 'recipient', 'cc', 'bcc', 'attendees', 'subject', 'title', 'summary', 'name', 'start', 'starttime', 'date', 'end', 'endtime', 'body', 'content', 'text', 'message', 'description', 'id'];
export function describe(tool, input) {
  const r = read(tool), k = Object.keys(input || {}).filter((x) => input[x] != null && input[x] !== ''), at = (x) => { const i = ORDER.indexOf(x.toLowerCase().replace(/[^a-z]/g, '')); return i < 0 ? 99 : i; };
  const act = r.act ? r.act[0].toUpperCase() + r.act.slice(1) : 'Use'; return { ...r, title: `${act} in ${r.app}?`, sub: k.sort((a, b) => at(a) - at(b)).slice(0, 7).map((x) => line(x, input[x])).filter(Boolean).join('\n') };
}

