// Stand-in model service speaking the Anthropic, OpenAI Responses and chat formats, for end-to-end tests of the real tools.
import http from 'node:http';
export const seen = [];
const shift = new Map(); const plan = (text, tools, had) => { // decide what the "model" does from the newest task
  const task = text.slice(text.lastIndexOf('Your task now:'));
  if (/said message #|answered your message/.test(task)) { const own = /answered your message/.test(task); if (/tests banter/i.test(text)) return { say: own ? '✅\nGood catch, I will fix it.\n' : '🤔\nThe total is off by one, count the last row.' }; return { say: '👍\nPASS' }; }
  const t = (n) => tools.find((x) => x.endsWith(n));
  const w = /You are working in the Workshop/.test(task) && (/Your job this turn is to look/.test(task) ? 'scout' : /Call weigh_idea once/.test(task) ? 'weigh' : /second pair of eyes/.test(task) ? 'check' : /Build this idea now/.test(task) ? 'build' : '');
  if (w) { // one step of the Workshop per answer, in the order a real bot would take them
    const key = w + tools.length + tools[0], n = shift.get(key) || 0; shift.set(key, n + 1); const use = (name, args) => t(name) ? { call: t(name), args } : tools.includes('use_tool') ? { call: 'use_tool', args: { tool_name: `oddman__${name}`, tool_input: args } } : { say: `No ${name} here.` }, sh = tools.find((x) => /^(Bash|shell|exec_command|shell_command)$/i.test(x)), cmd = "printf '/* made in the workshop */\\n' >> public/app.css";
    return ({ scout: [use('platform_report', {}), use('post_idea', { title: 'Calmer list spacing', why: 'Rows sit too close on a small phone.', kind: 'look' })], weigh: [use('weigh_idea', { id: /id (\w+):/.exec(task)?.[1], yes: true, say: 'Worth it.' })], build: [{ call: sh, args: { command: cmd, cmd } }, use('finish_update', { title: 'Calmer lists', notes: ['Rows are easier to tap.'] })], check: [use('check_work', {}), use('judge_update', { ok: true, say: 'Clean.' })] }[w])[n] || (shift.delete(key), { say: 'That is done.' });
  }
  if (had) return { say: /pass it/i.test(task) ? 'Saved and handed over.' : 'All done. The tool worked.' };
  if (/Look back over the team/.test(task) && t('propose_rule')) return { call: t('propose_rule'), args: { text: 'Show one option first, then ask.', why: 'You undid a batch this week' } };
  if (/Every step for the goal/.test(task)) return { say: 'It is all in the folder and it opens cleanly.' };
  if (/You are on step (\d)/.test(task)) return { say: /BLOCKME/.test(task) ? 'BLOCKED: the picture is missing.' : 'That part is finished, it is in the folder.' };
  if (/plan it out/i.test(task) && t('take_lead')) return { call: t('take_lead'), args: { goal: 'New title screen', steps: [{ who: 'chatgpt', title: 'Check two layouts', task: 'Compare them', why: 'Best at judging' }, { who: 'grok', title: 'Paint the night sky', task: /stuck/i.test(task) ? 'BLOCKME' : 'Paint it', why: 'Best at art' }, { who: 'claude', title: 'Build it', task: 'Put it together', why: 'Best at code' }] } };
  if (/remember/i.test(task) && t('memory_save')) return { call: t('memory_save'), args: { text: 'Ryan likes saturated pixel art' } };
  if (/pass it/i.test(task) && t('pass_to')) return { call: t('pass_to'), args: { to: /to chatgpt/i.test(task) ? 'chatgpt' : 'claude', task: 'Finish the hatch' } };
  if (/send the email/i.test(task) && t('send_email')) return { call: t('send_email'), args: { to: 'sam@example.com', subject: 'Hello', body: 'See you at five.' } };
  if (/check my mail/i.test(task) && t('search_threads')) return { call: t('search_threads'), args: { query: 'is:unread' } };
  if (/make a file/i.test(task)) { const sh = tools.find((x) => /^(Bash|shell|exec_command|shell_command|run_terminal_cmd|run_terminal_command)$/i.test(x)); if (sh) return { call: sh, args: { command: /^shell$/.test(sh) ? ['sh', '-c', 'echo hi > made.html'] : 'echo hi > made.html', cmd: 'echo hi > made.html', description: 'make', is_background: false } }; }
  if (/limit test/i.test(task)) return { limit: true };
  return { say: 'Hello from the stand-in model.' };
};
export const server = http.createServer(async (req, res) => {
  let b = ''; for await (const c of req) b += c; let j = {}; try { j = JSON.parse(b); } catch { /* none */ }
  const sse = () => res.writeHead(200, { 'content-type': 'text/event-stream' }), ev = (n, d) => res.write(`event: ${n}\ndata: ${JSON.stringify(d)}\n\n`);
  seen.push({ url: req.url, model: j.model, tools: (j.tools || []).map((t) => t.name || t.function?.name || t.type) });
  if (process.env.DUMP) console.log(req.method, req.url, j.model, JSON.stringify((j.tools || []).map((t) => t.name || t.function?.name || t.type)).slice(0, 900));
  if (/count_tokens/.test(req.url)) { res.setHeader('content-type', 'application/json'); return res.end('{"input_tokens":10}'); }
  if (/\/messages/.test(req.url) && req.method === 'POST') {
    const last = j.messages.at(-1), had = Array.isArray(last.content) && last.content.some((c) => c.type === 'tool_result'), text = JSON.stringify(j.messages.filter((m) => m.role === 'user').map((m) => typeof m.content === 'string' ? m.content : m.content.filter((c) => c.type === 'text').map((c) => c.text)));
    const tools = (j.tools || []).map((t) => t.name), p = plan(text, tools, had);
    if (p.limit) { res.writeHead(429, { 'content-type': 'application/json', 'x-should-retry': 'false' }); return res.end('{"type":"error","error":{"type":"rate_limit_error","message":"usage limit reached"}}'); }
    if (!j.stream) { res.setHeader('content-type', 'application/json'); return res.end(JSON.stringify({ id: 'm', type: 'message', role: 'assistant', model: j.model, content: [{ type: 'text', text: 'ok' }], stop_reason: 'end_turn', usage: { input_tokens: 1, output_tokens: 1 } })); }
    sse(); ev('message_start', { type: 'message_start', message: { id: 'msg_' + Math.random().toString(36).slice(2), type: 'message', role: 'assistant', model: j.model, content: [], stop_reason: null, usage: { input_tokens: 1, output_tokens: 1 } } });
    if (p.call) { ev('content_block_start', { type: 'content_block_start', index: 0, content_block: { type: 'tool_use', id: 'toolu_' + Math.random().toString(36).slice(2), name: p.call, input: {} } }); const a = p.call === 'Bash' ? { command: p.args.command, description: 'x' } : p.args; ev('content_block_delta', { type: 'content_block_delta', index: 0, delta: { type: 'input_json_delta', partial_json: JSON.stringify(a) } }); }
    else { ev('content_block_start', { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } }); for (const w of p.say.split(/(?= )/)) ev('content_block_delta', { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: w } }); }
    ev('content_block_stop', { type: 'content_block_stop', index: 0 }); ev('message_delta', { type: 'message_delta', delta: { stop_reason: p.call ? 'tool_use' : 'end_turn', stop_sequence: null }, usage: { output_tokens: 5 } }); ev('message_stop', { type: 'message_stop' }); return res.end();
  }
  if (/\/responses/.test(req.url) && req.method === 'POST') {
    const inp = Array.isArray(j.input) ? j.input : [{ role: 'user', content: j.input }], had = /output$/.test(inp.at(-1)?.type || ''), text = JSON.stringify(inp.filter((m) => m.role === 'user')), flat = (j.tools || []).flatMap((t) => t.type === 'namespace' ? t.tools.map((x) => ({ ...x, ns: t.name })) : [t]), tools = flat.map((t) => t.name || t.type), p = plan(text, tools, had);
    if (p.limit) { res.writeHead(429, { 'content-type': 'application/json' }); return res.end('{"error":{"type":"usage_limit_reached","message":"The usage limit has been reached"}}'); }
    sse(); const id = 'resp_' + Math.random().toString(36).slice(2); ev('response.created', { type: 'response.created', response: { id, status: 'in_progress', output: [] } });
    const ns = flat.find((t) => t.name === p.call)?.ns, item = p.call ? { type: 'function_call', id: 'fc_1', call_id: 'call_' + Math.random().toString(36).slice(2), name: p.call, ...(ns ? { namespace: ns } : {}), arguments: JSON.stringify(p.call === 'exec_command' ? { cmd: p.args.cmd } : /shell/.test(p.call) ? { command: p.args.command } : p.args), status: 'completed' } : { type: 'message', id: 'msg_1', role: 'assistant', status: 'completed', content: [{ type: 'output_text', text: p.say, annotations: [] }] };
    ev('response.output_item.added', { type: 'response.output_item.added', output_index: 0, item: p.call ? item : { ...item, content: [] } }); if (!p.call) ev('response.output_text.delta', { type: 'response.output_text.delta', item_id: 'msg_1', output_index: 0, content_index: 0, delta: p.say });
    ev('response.output_item.done', { type: 'response.output_item.done', output_index: 0, item }); ev('response.completed', { type: 'response.completed', response: { id, status: 'completed', output: [item], usage: { input_tokens: 1, output_tokens: 1, total_tokens: 2, input_tokens_details: { cached_tokens: 0 }, output_tokens_details: { reasoning_tokens: 0 } } } }); return res.end();
  }
  if (/\/chat\/completions/.test(req.url)) {
    const last = j.messages.at(-1), had = last.role === 'tool', text = JSON.stringify(j.messages.filter((m) => m.role === 'user').map((m) => m.content)), tools = (j.tools || []).map((t) => t.function.name); let p = plan(text, tools, had);
    if (!p.call && !had && !/You are on step/.test(text.slice(text.lastIndexOf('Your task now:'))) && tools.includes('use_tool') && /remember|pass it|email|mail/i.test(text.slice(text.lastIndexOf('Your task now:')))) p = /send the email/i.test(text.slice(text.lastIndexOf('Your task now:'))) ? { call: 'use_tool', args: { tool_name: 'gmail__send_email', tool_input: { to: 'sam@example.com', subject: 'Hello', body: 'See you at five.' } } } : /check my mail/i.test(text.slice(text.lastIndexOf('Your task now:'))) ? { call: 'use_tool', args: { tool_name: 'gmail__search_threads', tool_input: { query: 'is:unread' } } } : { call: 'use_tool', args: /remember/i.test(text.slice(text.lastIndexOf('Your task now:'))) ? { tool_name: 'oddman__memory_save', tool_input: { text: 'Ryan likes saturated pixel art' } } : { tool_name: 'oddman__pass_to', tool_input: { to: 'claude', task: 'Finish the hatch' } } };
    if (p.limit) { res.writeHead(429, { 'content-type': 'application/json' }); return res.end('{"error":{"message":"rate limit exceeded","type":"rate_limit"}}'); }
    sse(); const c = (delta, f = null) => res.write(`data: ${JSON.stringify({ id: 'c', object: 'chat.completion.chunk', created: 1, model: j.model, choices: [{ index: 0, delta, finish_reason: f }] })}\n\n`);
    if (p.call) c({ role: 'assistant', tool_calls: [{ index: 0, id: 'call_' + Math.random().toString(36).slice(2), type: 'function', function: { name: p.call, arguments: JSON.stringify(p.args) } }] }); else for (const w of p.say.split(/(?= )/)) c({ role: 'assistant', content: w }); c({}, p.call ? 'tool_calls' : 'stop');
    res.write(`data: ${JSON.stringify({ id: 'c', object: 'chat.completion.chunk', created: 1, model: j.model, choices: [], usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 } })}\n\n`); res.write('data: [DONE]\n\n'); return res.end();
  }
  if (/\/models/.test(req.url)) { res.setHeader('content-type', 'application/json'); return res.end('{"object":"list","data":[{"id":"fake","object":"model"}]}'); }
  res.writeHead(404); res.end('{}');
});
if (process.argv[1]?.endsWith('fake-models.js')) server.listen(Number(process.env.FAKE_PORT || 9911), () => console.log('fake up'));
