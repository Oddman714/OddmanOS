// Runs before every connected-app action, inside each official tool. Reading goes straight through.
// Anything that sends, creates, changes or deletes waits here until the owner says yes on his phone.
// It says no whenever it cannot get an answer, so a fault can never let an action slip past.
const http = require('node:http'), who = process.argv[2], PORT = process.argv[3] || 8080, WAIT = (Number(process.argv[4]) || 900) * 1000;
const deny = (t) => { process.stderr.write(t + '\n'); process.exitCode = 2; setTimeout(() => process.exit(2), 50); };
const allow = () => { if (who === 'claude') process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'allow', permissionDecisionReason: 'Allowed by Oddman OS' } })); process.exitCode = 0; setTimeout(() => process.exit(0), 50); };
process.on('uncaughtException', () => deny('The approval check failed, so this did not run.'));
let s = ''; process.stdin.setEncoding('utf8'); process.stdin.on('data', (d) => { s += d; }); process.stdin.on('end', () => {
  let j; try { j = JSON.parse(s); } catch { return deny('The approval check could not read that action, so it did not run.'); }
  let tool = String(j.tool_name || j.toolName || ''), input = j.tool_input ?? j.toolInput ?? {}; const inner = input && (input.tool_name || input.toolName); if (inner && (input.tool_input || input.toolInput)) { tool = String(inner); input = input.tool_input || input.toolInput; }
  if (/^(mcp__)?oddman__/.test(tool)) return allow();
  const b = Buffer.from(JSON.stringify({ tool, input })), t = setTimeout(() => { r.destroy(); deny(`${process.env.ODDMAN_OWNER || 'The owner'} has not answered yet, so this did not run. Tell him what is waiting and end your turn.`); }, WAIT);
  const r = http.request({ host: '127.0.0.1', port: PORT, path: '/gate', method: 'POST', headers: { 'Content-Type': 'application/json', 'Content-Length': b.length, Authorization: `Bearer ${process.env.ODDMAN_RUN || ''}` } }, (q) => {
    let o = ''; q.setEncoding('utf8'); q.on('data', (d) => { o += d; }); q.on('end', () => { clearTimeout(t); let a; try { a = JSON.parse(o); } catch { /* handled below */ } if (q.statusCode === 200 && a?.allow === true) allow(); else deny(a?.reason || 'The approval check did not answer, so this did not run.'); });
  });
  r.on('error', () => { clearTimeout(t); deny('The approval check could not be reached, so this did not run.'); }); r.end(b);
});
