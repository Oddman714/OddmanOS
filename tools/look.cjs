#!/usr/bin/env node
// look <file or address> <picture.png> [--wide] [--wait seconds] : opens a page the way a phone would, saves a picture and prints any errors.
const { chromium } = require('playwright-core'), path = require('node:path'), fs = require('node:fs'), a = process.argv.slice(2);
if (a[0] === '--test') process.exit(fs.existsSync(process.env.CHROME || '/usr/bin/chromium') ? 0 : 1);
const wide = a.includes('--wide'), w = a.indexOf('--wait'), secs = w >= 0 ? Math.min(30, +a[w + 1] || 2) : 2, [what, out = 'look.png'] = a.filter((x, i) => !x.startsWith('--') && (w < 0 || i !== w + 1));
if (!what) { console.error('Usage: look <file or address> <picture.png> [--wide] [--wait seconds]'); process.exit(1); }
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/chromium', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio', '--disable-dev-shm-usage'] });
  try {
    const p = await (await b.newContext(wide ? { viewport: { width: 1280, height: 800 } } : { viewport: { width: 393, height: 852 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })).newPage(), bad = [];
    p.on('pageerror', (e) => bad.push('Error: ' + e.message)); p.on('console', (m) => { if (m.type() === 'error') bad.push('Console: ' + m.text()); }); p.on('requestfailed', (r) => bad.push('Did not load: ' + r.url().slice(0, 160)));
    await p.goto(/^https?:/.test(what) ? what : 'file://' + path.resolve(what), { waitUntil: 'load', timeout: 30000 }); await p.waitForTimeout(secs * 1000); await p.screenshot({ path: out });
    console.log(`Saved ${out}. Title: ${await p.title() || 'none'}.`); console.log(bad.length ? [...new Set(bad)].slice(0, 20).join('\n') : 'No errors.');
  } finally { await b.close(); }
})().catch((e) => { console.error(String(e.message).split('\n')[0]); process.exit(1); });
