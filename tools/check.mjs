// The last gate before an update goes live. Every test runs inside the very image that would be deployed. If one fails twice, the build fails, and the version that is live now simply stays.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
const env = { PATH: process.env.PATH, HOME: '/tmp', LANG: 'C.UTF-8' }, bad = [];
for (const f of fs.readdirSync('test').filter((f) => f.endsWith('.test.js')).sort()) {
  let ok = false; for (let i = 1; i <= 2 && !ok; i++) { const t = Date.now(), r = spawnSync(process.execPath, ['--disable-warning=ExperimentalWarning', '--test', '--test-force-exit', '--test-reporter=tap', `test/${f}`], { env, encoding: 'utf8', timeout: 6 * 60e3, maxBuffer: 5e7 }), out = `${r.stdout || ''}${r.stderr || ''}`; ok = r.status === 0; console.log(`${ok ? 'passed' : 'FAILED'} ${f}, try ${i}, ${Math.round((Date.now() - t) / 1000)} s`); if (!ok) console.log(out.split('\n').filter((l) => /not ok|error:|✖|\.test\.js:\d/.test(l)).slice(0, 25).join('\n')); }
  if (!ok) bad.push(f);
}
if (bad.length) { console.error(`This update is not going live: ${bad.join(', ')}.`); process.exit(1); } console.log('Every test passed. Good to go.');
