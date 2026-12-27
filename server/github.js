import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { GITHUB_TOKEN, DATA, dirs } from './config.js';
import { one, run, uid } from './db.js';
import { emit } from './bus.js';
import { openZip } from './zip.js';
import * as ws from './workspace.js';
const API = process.env.GITHUB_API || 'https://api.github.com';
// Signed in with GitHub's own tool, kept in a folder only the OS itself can open. The bots never see it.
const HOME = path.join(DATA, 'home', '.github'), GH = process.env.GH_BIN || 'gh', ghEnv = () => ({ HOME, GH_CONFIG_DIR: HOME, PATH: process.env.PATH, LANG: 'C.UTF-8', NO_COLOR: '1', BROWSER: '/bin/true', GH_PROMPT_DISABLED: '1', ...Object.fromEntries(['HTTPS_PROXY', 'https_proxy', 'NO_PROXY', 'SSL_CERT_FILE'].filter((k) => process.env[k]).map((k) => [k, process.env[k]])) });
const saved = () => { try { return (fs.readFileSync(path.join(HOME, 'hosts.yml'), 'utf8').match(/oauth_token:\s*(\S+)/) || [])[1] || ''; } catch { return ''; } };
let key = GITHUB_TOKEN || saved(); export const ready = () => !!key;
export const login = { state: '', url: '', code: '', note: '' }; let child = null;
export function signIn() {
  if (GITHUB_TOKEN) throw new Error('GitHub is already connected with the token in Railway.'); signStop(); fs.mkdirSync(HOME, { recursive: true, mode: 0o700 }); fs.chmodSync(HOME, 0o700);
  Object.assign(login, { state: 'starting', url: '', code: '', note: '' }); let out = '', bad = ''; const tell = () => emit('refresh', 'github'), c = child = spawn(GH, ['auth', 'login', '--hostname', 'github.com', '--git-protocol', 'https', '--web', '--skip-ssh-key', '--insecure-storage', '--scopes', 'repo'], { env: ghEnv(), stdio: ['ignore', 'pipe', 'pipe'] });
  const eat = (d) => { out = (out + d).slice(-4000); const k = out.match(/\b([A-Z0-9]{4}-[A-Z0-9]{4})\b/), u = out.match(/https:\/\/github\.com\/login\/device\S*/); if (k && login.state === 'starting') { Object.assign(login, { state: 'waiting', code: k[1], url: u?.[0] || 'https://github.com/login/device' }); tell(); } }; c.stdout.on('data', eat); c.stderr.on('data', eat);
  const t = setTimeout(() => { bad = 'That sign-in timed out. Start it again when you are ready.'; c.kill(); }, 15 * 60e3); c.on('error', () => { bad = 'The GitHub tool is missing from this server.'; });
  c.on('close', () => { clearTimeout(t); if (child !== c) return; child = null; key = saved(); Object.assign(login, { state: key ? 'done' : 'failed', url: '', code: '', note: key ? '' : bad || out.split('\n').map((x) => x.trim()).filter(Boolean).pop()?.slice(0, 200) || 'That did not work. Try again.' }); tell(); }); return login;
}
export function signStop() { const c = child; child = null; c?.kill(); Object.assign(login, { state: '', url: '', code: '', note: '' }); }
export function signOut() { signStop(); if (GITHUB_TOKEN) throw new Error('This one is set in Railway. Remove GITHUB_TOKEN there.'); fs.rmSync(HOME, { recursive: true, force: true }); key = ''; emit('refresh', 'github'); }
export const how = () => ({ on: ready(), fixed: !!GITHUB_TOKEN, ...login });
async function gh(p, o = {}) {
  if (!key) throw new Error('GitHub is not connected yet. Open Connections and sign in.');
  const r = await fetch(API + p, { ...o, headers: { Authorization: `Bearer ${key}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'oddman-os', ...(o.body ? { 'Content-Type': 'application/json' } : {}) }, signal: AbortSignal.timeout(120000) });
  if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(r.status === 401 ? GITHUB_TOKEN ? 'GitHub rejected the token. Make a new one and update GITHUB_TOKEN in Railway.' : 'GitHub needs you to sign in again. Open Connections.' : r.status === 404 ? 'GitHub could not find that, or the token cannot see it.' : `GitHub said: ${j.message || r.status}`); }
  return o.raw ? r : r.status === 204 ? null : r.json();
}
export const repos = async () => (await gh('/user/repos?per_page=100&sort=pushed')).filter((r) => r.permissions?.push).map((r) => ({ name: r.full_name, branch: r.default_branch, private: r.private }));
const okRepo = (r) => { if (!/^[\w.-]+\/[\w.-]+$/.test(r || '')) throw new Error('Pick a repo first.'); return r; };
const blobSha = (b) => crypto.createHash('sha1').update(`blob ${b.length}\0`).update(b).digest('hex');
const okBranch = (b) => encodeURIComponent(b).replace(/%2F/g, '/');

// Recent commits plus the newest deploy that Railway (or any host) reported back to GitHub.
export async function project(repo, branch) {
  okRepo(repo); const notes = [], soft = (p, what) => gh(p).catch((e) => { notes.push(`Could not read ${what}. ${/find that|not accessible|permission/i.test(e.message) ? 'Give the GitHub token read access to it.' : e.message}`); return null; });
  const [info, commits, deps] = await Promise.all([soft(`/repos/${repo}`, 'the repo'), soft(`/repos/${repo}/commits?sha=${encodeURIComponent(branch || 'HEAD')}&per_page=5`, 'commits'), soft(`/repos/${repo}/deployments?per_page=1`, 'deployments')]);
  let deploy = null; if (deps?.[0]) { const s = (await soft(`/repos/${repo}/deployments/${deps[0].id}/statuses?per_page=1`, 'the deploy status'))?.[0], st = s?.state || 'queued'; deploy = { state: /^(success|inactive)$/.test(st) ? 'live' : /^(failure|error)$/.test(st) ? 'failed' : 'building', ts: Date.parse(s?.created_at || deps[0].created_at) || 0, sha: deps[0].sha || '', where: deps[0].environment || '', url: https(s?.environment_url), log: https(s?.log_url || s?.target_url) }; }
  return { commits: (commits || []).map((c) => ({ sha: c.sha, text: String(c.commit?.message || '').split('\n')[0].slice(0, 120), who: c.commit?.author?.name || '', ts: Date.parse(c.commit?.author?.date) || 0, url: https(c.html_url) })), deploy, site: deploy?.url || https(info?.homepage), notes };
}
const https = (u) => /^https:\/\//.test(u || '') ? u : '';

async function remote(repo, branch) {
  const ref = await gh(`/repos/${repo}/git/ref/heads/${okBranch(branch)}`), commit = await gh(`/repos/${repo}/git/commits/${ref.object.sha}`), t = await gh(`/repos/${repo}/git/trees/${commit.tree.sha}?recursive=1`);
  if (t.truncated) throw new Error('That repo has too many files to sync safely.');
  return { head: ref.object.sha, tree: commit.tree.sha, files: Object.fromEntries(t.tree.filter((x) => x.type === 'blob').map((x) => [x.path, { sha: x.sha, mode: x.mode }])) };
}
// The whole branch as files in memory, for merging what the workshop made with whatever landed in the meantime.
export async function branchFiles(repo, branch) {
  okRepo(repo); const r = await remote(repo, branch), res = await gh(`/repos/${repo}/zipball/${r.head}`, { raw: true }), tmp = path.join(dirs.tmp, uid() + '.zip'), out = new Map(); fs.writeFileSync(tmp, Buffer.from(await res.arrayBuffer()), { mode: 0o600 });
  try { const z = openZip(tmp); try { for (const e of z.entries) { if (e.dir || e.link) continue; const rel = e.name.split('/').slice(1).join('/'); if (rel && r.files[rel]) out.set(rel, e.data()); } } finally { z.close(); } } finally { fs.rmSync(tmp, { force: true }); }
  return { head: r.head, files: out };
}
export const headOf = async (repo, branch) => (await gh(`/repos/${okRepo(repo)}/git/ref/heads/${okBranch(branch)}`)).object.sha;
export const deployOf = async (repo, sha) => { const d = (await gh(`/repos/${okRepo(repo)}/deployments?sha=${sha}&per_page=1`))?.[0]; if (!d) return ''; return (await gh(`/repos/${repo}/deployments/${d.id}/statuses?per_page=1`))?.[0]?.state || 'queued'; };
// Puts the branch back to how an earlier commit looked, as a new commit on top, so nothing is ever erased.
export async function goBack(repo, branch, from, to, message) {
  if (await headOf(repo, branch) !== from) throw new Error('Something newer is already on GitHub, so I did not go back.'); const c = await gh(`/repos/${repo}/git/commits/${to}`), n = await gh(`/repos/${repo}/git/commits`, { method: 'POST', body: JSON.stringify({ message, tree: c.tree.sha, parents: [from] }) }); await gh(`/repos/${repo}/git/refs/heads/${okBranch(branch)}`, { method: 'PATCH', body: JSON.stringify({ sha: n.sha, force: false }) }); return n.sha;
}
export const shaOf = blobSha;
export async function pull(room, repo, branch) {
  okRepo(repo); const info = await gh(`/repos/${repo}`); branch = branch || info.default_branch;
  const r = await remote(repo, branch), res = await gh(`/repos/${repo}/zipball/${r.head}`, { raw: true });
  const tmp = path.join(dirs.tmp, uid() + '.zip'); fs.writeFileSync(tmp, Buffer.from(await res.arrayBuffer()), { mode: 0o600 });
  let n = 0; const base = {};
  try {
    await ws.snapshot(room, 'Before GitHub pull');
    const z = openZip(tmp);
    try { for (const e of z.entries) { if (e.dir || e.link) continue; const rel = e.name.split('/').slice(1).join('/'); if (!rel || !r.files[rel]) continue; const d = e.data(); ws.put(room, rel, d); base[rel] = blobSha(d); n++; } } finally { z.close(); }
  } finally { fs.rmSync(tmp, { force: true }); }
  run('UPDATE rooms SET repo=?, branch=?, base=? WHERE id=?', repo, branch, JSON.stringify(base), room);
  await ws.snapshot(room, `Pulled ${repo}`); return { files: n, branch };
}
const LOCAL = /^(uploads|node_modules)\/|(^|\/)(\.env(\..*)?|.*\.pem|id_rsa.*)$/;
export async function plan(room, { paths = [], remove = [] } = {}) {
  const R = one('SELECT * FROM rooms WHERE id=?', room); okRepo(R.repo); const base = JSON.parse(R.base || '{}'), r = await remote(R.repo, R.branch), dir = dirs.work(room), add = [], clash = [], big = [];
  for (const f of ws.list(room, 5000)) {
    if (paths.length ? !paths.some((p) => f.path === p || f.path.startsWith(p.replace(/\/$/, '') + '/')) : LOCAL.test(f.path)) continue;
    if (/(^|\/)(\.env(\..*)?|.*\.pem|id_rsa.*)$/.test(f.path) && !/\.example$/.test(f.path)) continue;
    if (f.size > 40e6) { big.push(f.path); continue; }
    const s = blobSha(fs.readFileSync(ws.safe(room, f.path))), there = r.files[f.path]?.sha;
    if (s === there || s === base[f.path]) continue;
    if (there && there !== base[f.path]) clash.push(f.path);
    add.push({ path: f.path, sha: s });
  }
  const del = remove.filter((p) => r.files[p] && !fs.existsSync(path.join(dir, p)));
  return { repo: R.repo, branch: R.branch, add, del, clash, big };
}
export async function push(room, message, p, force = false) {
  const R = one('SELECT * FROM rooms WHERE id=?', room);
  if (R.repo !== p.repo || R.branch !== p.branch) throw new Error('The repo for this room changed, so I did not push.');
  const r = await remote(p.repo, p.branch), base = JSON.parse(R.base || '{}'), tree = [];
  const clash = p.add.filter((f) => r.files[f.path] && r.files[f.path].sha !== base[f.path] && r.files[f.path].sha !== f.sha && !p.clash.includes(f.path)); if (clash.length && !force) throw new Error(`${clash[0].path} changed on GitHub since this was prepared. Pull first.`);
  for (const f of p.add) { const b = fs.readFileSync(ws.safe(room, f.path)); if (blobSha(b) !== f.sha) throw new Error(`${f.path} changed after you were asked. Ask for the push again.`); const x = await gh(`/repos/${p.repo}/git/blobs`, { method: 'POST', body: JSON.stringify({ content: b.toString('base64'), encoding: 'base64' }) }); tree.push({ path: f.path, mode: r.files[f.path]?.mode || '100644', type: 'blob', sha: x.sha }); }
  for (const d of p.del) tree.push({ path: d, mode: '100644', type: 'blob', sha: null });
  if (!tree.length) throw new Error('There was nothing new to push.');
  const t = await gh(`/repos/${p.repo}/git/trees`, { method: 'POST', body: JSON.stringify({ base_tree: r.tree, tree }) }), c = await gh(`/repos/${p.repo}/git/commits`, { method: 'POST', body: JSON.stringify({ message, tree: t.sha, parents: [r.head] }) });
  await gh(`/repos/${p.repo}/git/refs/heads/${okBranch(p.branch)}`, { method: 'PATCH', body: JSON.stringify({ sha: c.sha, force: false }) });
  for (const f of p.add) base[f.path] = f.sha; for (const d of p.del) delete base[d];
  run('UPDATE rooms SET base=? WHERE id=?', JSON.stringify(base), room); return { sha: c.sha, files: tree.length, url: `https://github.com/${p.repo}/commit/${c.sha}` };
}
