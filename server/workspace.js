import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { dirs, IS_ROOT, ROOM_GID } from './config.js';
const exec = promisify(execFile);

const own = (p, mode) => { if (IS_ROOT) fs.chownSync(p, 0, ROOM_GID); fs.chmodSync(p, mode); };
export function ensure(room) {
  const w = dirs.work(room);
  if (!fs.existsSync(w)) { fs.mkdirSync(w, { recursive: true }); own(w, 0o2775); }
  return w;
}
// Bots share these folders, so never follow a link that leads outside the room.
export function safe(room, rel, { write = false } = {}) {
  const base = fs.realpathSync(ensure(room)), want = path.resolve(base, String(rel || '').replace(/^\/+/, ''));
  if (want !== base && !want.startsWith(base + path.sep)) throw new Error('That path is outside this room.');
  if (path.relative(base, want).split(path.sep).includes('.git')) throw new Error('That folder is off limits.');
  let probe = want; while (!fs.existsSync(probe)) { try { if (fs.lstatSync(probe).isSymbolicLink()) throw new Error('link'); } catch (e) { if (e.message === 'link') throw new Error('That path is outside this room.'); } probe = path.dirname(probe); }
  const real = fs.realpathSync(probe);
  if (real !== base && !real.startsWith(base + path.sep)) throw new Error('That path is outside this room.');
  if (write) { let d = path.dirname(want); const make = []; while (!fs.existsSync(d)) { make.unshift(d); d = path.dirname(d); } for (const m of make) { fs.mkdirSync(m); own(m, 0o2775); } }
  return want;
}
export function put(room, rel, data) { const f = safe(room, rel, { write: true }); if (fs.existsSync(f)) fs.unlinkSync(f); fs.writeFileSync(f, data, { flag: 'wx' }); own(f, 0o664); return path.relative(fs.realpathSync(dirs.work(room)), f); }
// Puts a file that is already on this disk into a room, without reading it into memory.
export function take(room, rel, from) { const f = safe(room, rel, { write: true }); if (fs.existsSync(f)) throw new Error('Something else has that name now.'); try { fs.renameSync(from, f); } catch (e) { if (e.code !== 'EXDEV') throw e; fs.copyFileSync(from, f); fs.rmSync(from, { force: true }); } own(f, 0o664); return path.relative(fs.realpathSync(dirs.work(room)), f); }
export function unique(room, rel) {
  const d = path.dirname(rel), x = path.extname(rel), b = path.basename(rel, x); let n = rel;
  for (let i = 2; fs.existsSync(safe(room, n)); i++) n = path.join(d, `${b}-${i}${x}`);
  return n;
}
const SKIP = new Set(['node_modules', '.git', '.next', '.cache', '__pycache__', '.venv']);
export function list(room, max = 2000) {
  const base = ensure(room), out = [];
  const walk = (d) => { let es; try { es = fs.readdirSync(d, { withFileTypes: true }); } catch { return; } for (const e of es) { if (out.length >= max) return; if (SKIP.has(e.name)) continue; const f = path.join(d, e.name); if (e.isDirectory()) walk(f); else if (e.isFile()) { try { const s = fs.statSync(f); out.push({ path: path.relative(base, f), size: s.size, ts: Math.round(s.mtimeMs) }); } catch { /* gone already */ } } } };
  walk(base); return out.sort((a, b) => b.ts - a.ts);
}

// Undo: every bot turn is snapshotted into a history the bots cannot reach.
const git = (room, args) => exec('git', ['-c', 'safe.directory=*', '-c', 'core.hooksPath=/dev/null', '-c', 'core.fsmonitor=false', '-c', 'user.name=Oddman OS', '-c', 'user.email=os@localhost', '-c', 'commit.gpgsign=false', '-c', 'gc.auto=0', `--git-dir=${dirs.snap(room)}`, `--work-tree=${dirs.work(room)}`, ...args], { cwd: dirs.work(room), maxBuffer: 64e6, env: { PATH: process.env.PATH, HOME: dirs.tmp, GIT_CONFIG_NOSYSTEM: '1' } });
const locks = new Map();
const serial = (room, f) => { const p = (locks.get(room) || Promise.resolve()).then(f, f); locks.set(room, p.catch(() => {})); return p; };
export const snapshot = (room, label) => serial(room, async () => {
  ensure(room); const g = dirs.snap(room);
  if (!fs.existsSync(path.join(g, 'HEAD'))) { fs.mkdirSync(g, { recursive: true }); await git(room, ['init', '-q']); fs.mkdirSync(path.join(g, 'info'), { recursive: true }); fs.writeFileSync(path.join(g, 'info', 'exclude'), [...SKIP].map((s) => s + '/').join('\n') + '\n'); }
  await git(room, ['add', '-A']);
  const head = await git(room, ['rev-parse', '-q', '--verify', 'HEAD']).then((r) => r.stdout.trim(), () => '');
  const dirty = !head || (await git(room, ['diff', '--cached', '--name-only', '-z', 'HEAD'])).stdout.length > 0;
  if (dirty) await git(room, ['commit', '-q', '--allow-empty', '--no-verify', '-m', label.slice(0, 200)]);
  return (await git(room, ['rev-parse', 'HEAD'])).stdout.trim();
});
// How a file looked at an earlier point, or null if it was not there.
export const was = (room, commit, rel) => execFileBuffer(room, ['show', `${commit}:${rel}`]);
const execFileBuffer = (room, args) => new Promise((ok) => execFile('git', ['-c', 'safe.directory=*', `--git-dir=${dirs.snap(room)}`, ...args], { maxBuffer: 64e6, encoding: 'buffer', env: { PATH: process.env.PATH, HOME: dirs.tmp, GIT_CONFIG_NOSYSTEM: '1' } }, (e, out) => ok(e ? null : out)));
export async function diff(room, a, b, rel) {
  if (!/^[0-9a-f]{40}$/.test(a || '')) return { lines: '', more: false }; const old = await was(room, a, rel), now = b ? await was(room, b, rel) : (() => { try { const f = safe(room, rel); return fs.statSync(f).size < 4e6 ? fs.readFileSync(f) : null; } catch { return null; } })(), raw = (x) => !!x && x.subarray(0, 8000).includes(0);
  if (raw(old) || raw(now)) return { binary: true, old: !!old }; if (!old) { const t = (now || '').toString('utf8').split('\n'); return { lines: t.slice(0, 600).map((l) => '+' + l.slice(0, 400)).join('\n'), more: t.length > 600, fresh: true }; }
  const o = (await git(room, ['diff', '--no-color', '--no-ext-diff', '--no-textconv', '-U2', a, ...(b ? [b] : []), '--', `:(literal)${rel}`])).stdout.split('\n'), i = o.findIndex((l) => l.startsWith('@@')), l = i < 0 ? [] : o.slice(i).filter((x) => x !== '\\ No newline at end of file'); return { lines: l.slice(0, 700).map((x) => x.slice(0, 400)).join('\n').trimEnd(), more: l.length > 700, old: true };
}
export async function changed(room, a, b) {
  if (!a || !b || a === b) return [];
  const o = (await git(room, ['diff', '--name-status', '--no-renames', '-z', a, b])).stdout.split('\0').filter(Boolean), r = [];
  for (let i = 0; i + 1 < o.length; i += 2) r.push({ how: o[i][0], path: o[i + 1] });
  return r;
}
// Packs the history tightly. Only the nightly tidy does this, one room at a time, so nothing heavy ever runs while somebody is working.
const tight = (room) => git(room, ['-c', 'pack.threads=1', '-c', 'pack.windowMemory=64m', '-c', 'core.bigFileThreshold=4m', 'repack', '-a', '-d', '-q']);
export const press = (room) => serial(room, async () => { if (!fs.existsSync(path.join(dirs.snap(room), 'HEAD'))) return 0; const n = parseInt((await git(room, ['count-objects'])).stdout, 10) || 0; if (n < 300) return 0; await tight(room); await git(room, ['prune-packed', '-q']); return n; });
// Lets go of undo points older than a time. The last thirty always stay, and every point that stays keeps its name, so nothing that can still be undone changes.
export const forget = (room, before, least = 30) => serial(room, async () => {
  const g = dirs.snap(room); if (!fs.existsSync(path.join(g, 'HEAD'))) return 0; const l = (await git(room, ['log', '--first-parent', '--format=%H %ct', 'HEAD'])).stdout.trim().split('\n').filter(Boolean).map((x) => x.split(' ')); let n = l.findIndex(([, t]) => +t * 1000 < before); if (n < 0 || l.length <= least) return 0; n = Math.max(n, least); if (n >= l.length) return 0;
  const edge = l[n - 1][0], f = path.join(g, 'shallow'), was = fs.existsSync(f) ? fs.readFileSync(f) : null; if (was?.toString().trim() === edge) return 0; fs.writeFileSync(f, edge + '\n'); try { await git(room, ['cat-file', '-e', `${edge}^{tree}`]); await git(room, ['reflog', 'expire', '--expire=now', '--all']); await tight(room); await git(room, ['prune', '--expire=now']); await git(room, ['fsck', '--connectivity-only', '--no-dangling', '--no-progress']); } catch (e) { if (await has(room, l.at(-1)[0])) { if (was) fs.writeFileSync(f, was); else fs.rmSync(f, { force: true }); } throw e; } return l.length - n;
});
const has = (room, c) => git(room, ['cat-file', '-e', `${c}^{tree}`]).then(() => true, () => false);
export async function restore(room, commit, label) {
  if (!/^[0-9a-f]{40}$/.test(commit)) throw new Error('Nothing to undo there.'); if (!await has(room, commit)) throw new Error('That was too long ago to undo. Older points are let go to save space.');
  await snapshot(room, 'Before undo');
  await serial(room, async () => { await git(room, ['read-tree', '--reset', '-u', commit]); const base = dirs.work(room); for (const f of list(room, 5000)) { try { own(path.join(base, f.path), 0o664); } catch { /* fine */ } } const fix = (d) => { own(d, 0o2775); for (const e of fs.readdirSync(d, { withFileTypes: true })) if (e.isDirectory() && !SKIP.has(e.name)) fix(path.join(d, e.name)); }; fix(base); });
  return snapshot(room, label);
}
