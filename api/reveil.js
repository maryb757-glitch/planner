// La notification du matin. Elle ne transporte aucune donnée : le texte est écrit par l'application sur l'appareil.
import { createPrivateKey, sign, timingSafeEqual } from 'node:crypto';
import { due } from './_days.js';
import { DEFAULT } from './_vacances.js';

const b64 = x => Buffer.from(x).toString('base64url');
// only the notification services of Apple, Google, Mozilla and Microsoft
const PUSH = /^https:\/\/([a-z0-9-]+\.)*(push\.apple\.com|googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)\//i;

async function push(endpoint, jwk, contact) {
  if (typeof endpoint !== 'string' || !PUSH.test(endpoint)) return 0;
  const head = b64(JSON.stringify({ typ: 'JWT', alg: 'ES256' }));
  const body = b64(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 3600, sub: 'mailto:' + contact }));
  const signature = sign('sha256', Buffer.from(head + '.' + body), { key: createPrivateKey({ key: jwk, format: 'jwk' }), dsaEncoding: 'ieee-p1363' });
  const pub = b64(Buffer.concat([Buffer.from([4]), Buffer.from(jwk.x, 'base64url'), Buffer.from(jwk.y, 'base64url')]));
  const r = await fetch(endpoint, { method: 'POST', headers: { Authorization: `vapid t=${head}.${body}.${b64(signature)}, k=${pub}`, TTL: '3600', Urgency: 'high' } });
  return r.status;
}
const same = (a, b) => { const x = Buffer.from(String(a ?? '')), y = Buffer.from(String(b ?? '')); return x.length === y.length && x.length > 0 && timingSafeEqual(x, y); };
async function owner(req) {
  const url = process.env.VITE_SUPABASE_URL, key = process.env.VITE_SUPABASE_ANON_KEY, me = process.env.PLANNER_EMAIL;
  const token = req.headers.authorization;
  if (!url || !key || !me || !token) return false;
  const r = await fetch(url + '/auth/v1/user', { headers: { apikey: key, Authorization: token } });
  return r.ok && (await r.json()).email?.toLowerCase() === me.trim().toLowerCase();
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method !== 'POST') return res.status(405).json({ error: 'methode' });
    if (!process.env.VAPID_KEY || !process.env.REVEIL_SECRET || !process.env.PLANNER_EMAIL) return res.status(503).json({ error: 'configuration' });
    const b = req.body || {}, clock = same(req.headers['x-reveil-secret'], process.env.REVEIL_SECRET.trim());
    if (!clock && !(await owner(req))) return res.status(401).json({ error: 'session' });
    if (clock && !due(new Date(), b.holidays ?? DEFAULT)) return res.status(200).json({ sent: 0, reason: 'pas l’heure' });
    let jwk;
    try { jwk = JSON.parse(process.env.VAPID_KEY); } catch { return res.status(503).json({ error: 'cle' }); }
    const results = await Promise.allSettled([...new Set(b.endpoints ?? [])].slice(0, 10).map(e => push(e, jwk, process.env.PLANNER_EMAIL.trim())));
    const statuses = results.map(r => r.status === 'fulfilled' ? r.value : 0);
    res.status(200).json({ sent: statuses.filter(s => s >= 200 && s < 300).length, statuses });
  } catch (e) {
    console.error('reveil:', e.code || e.name);
    res.status(502).json({ error: 'envoi' });
  }
}
