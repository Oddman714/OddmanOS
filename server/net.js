// Addresses the OS may contact: public ones only, never anything inside the server's own network.
import dns from 'node:dns/promises';
import net from 'node:net';

const inside = (ip) => { const v = ip.replace(/^::ffff:/i, ''); if (net.isIPv4(v)) { const [a, b] = v.split('.').map(Number); return a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b < 128) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b < 32) || (a === 192 && b === 168) || a >= 224; } return /^(::1?$|f[cd]|fe[89ab]|ff)/i.test(v); };
export const okSite = (s) => { s = String(s || '').trim(); if (!s) return ''; let u; try { u = new URL(/^https?:\/\//i.test(s) ? s : 'https://' + s); } catch { throw new Error('That web address does not look right.'); } if (!/^https?:$/.test(u.protocol) || !u.hostname.includes('.') || u.username || u.password) throw new Error('That web address does not look right.'); return u.href; };
export async function safe(url) { const ips = await dns.lookup(new URL(url).hostname, { all: true }).catch(() => { throw new Error('That address does not exist.'); }); if (!ips.length || ips.some((x) => inside(x.address))) throw new Error('That address is not public.'); }
export async function grab(url, max = 40e6) { const u = okSite(url); await safe(u); const r = await fetch(u, { redirect: 'error', signal: AbortSignal.timeout(60000) }); if (!r.ok) throw new Error(`It answered with error ${r.status}.`); const a = []; let n = 0; for await (const c of r.body) { n += c.length; if (n > max) throw new Error('That file is too big.'); a.push(c); } return Buffer.concat(a); }
