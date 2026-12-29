import webpush from 'web-push';
import { kv, all, run } from './db.js';
let keys = kv.get('vapid'); if (!keys) kv.set('vapid', keys = webpush.generateVAPIDKeys());
webpush.setVapidDetails(process.env.PUSH_CONTACT || 'https://github.com/Oddman714', keys.publicKey, keys.privateKey);
export const publicKey = keys.publicKey;
export const subscribe = (s) => { const u = new URL(s?.endpoint || ''); if (u.protocol !== 'https:' || !s.keys?.p256dh || !s.keys?.auth) throw new Error('That alert subscription is not valid.'); run('INSERT INTO subs(endpoint,data) VALUES(?,?) ON CONFLICT(endpoint) DO UPDATE SET data=excluded.data', s.endpoint, JSON.stringify(s)); };
export const badge = { count: () => 0 }; // how many things wait for his yes, for the number on the icon
export async function notify(title, body, url = '/') {
  const p = JSON.stringify({ title, body: String(body).slice(0, 180), url, n: badge.count() });
  const res = await Promise.all(all('SELECT * FROM subs').map((s) => webpush.sendNotification(JSON.parse(s.data), p, { TTL: 86400, urgency: 'high' }).then(() => 1, (e) => { if ([404, 410].includes(e.statusCode)) run('DELETE FROM subs WHERE endpoint=?', s.endpoint); return 0; })));
  return res.reduce((a, b) => a + b, 0);
}
