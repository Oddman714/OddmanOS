// Runs inside Claude's own session when a room is open in the Claude app. Hands each message to the OS and passes back what is new.
let b = ''; process.stdin.on('data', (d) => { b += d; }).on('end', async () => {
  try { const h = JSON.parse(b), r = await fetch(`http://127.0.0.1:${process.argv[2]}/mirror`, { method: 'POST', headers: { Authorization: `Bearer ${process.env.ODDMAN_RUN}`, 'Content-Type': 'application/json' }, body: b, signal: AbortSignal.timeout(15000) }), j = await r.json(); if (j.say) console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: h.hook_event_name, additionalContext: j.say } })); } catch { /* the chat goes on either way */ } process.exit(0);
});
