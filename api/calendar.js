// Point d'entrée appelé par l'application. Seule votre session du planner y a accès.
import { client, CalError } from './_caldav.js';

async function owner(req) {
  const url = process.env.VITE_SUPABASE_URL, key = process.env.VITE_SUPABASE_ANON_KEY, me = process.env.PLANNER_EMAIL;
  const token = req.headers.authorization;
  if (!url || !key || !me || !token) return false;
  const r = await fetch(url + '/auth/v1/user', { headers: { apikey: key, Authorization: token } });
  return r.ok && (await r.json()).email?.toLowerCase() === me.trim().toLowerCase();
}
const DATE = /^\d{4}-\d{2}-\d{2}$/, TIME = /^(\d{1,2}:\d{2})?$/;
function check(e) {
  if (!e || typeof e.title !== 'string' || !e.title.trim() || !DATE.test(e.date) || !TIME.test(e.time || '') || !TIME.test(e.endTime || '') || (e.endDate && !DATE.test(e.endDate)) || !['', 'week', 'month', 'year', undefined].includes(e.repeat)) throw new CalError('saisie', 400);
  return e;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method !== 'POST') return res.status(405).json({ error: 'methode' });
    const user = process.env.ICLOUD_EMAIL, password = process.env.ICLOUD_APP_PASSWORD;
    if (!user || !password || !process.env.PLANNER_EMAIL) return res.status(503).json({ error: 'configuration' });
    if (!(await owner(req))) return res.status(401).json({ error: 'session' });
    const cal = client({ user, password, base: process.env.CALDAV_URL || undefined });
    const b = req.body || {};
    if (b.action === 'list') {
      if (!DATE.test(b.from) || !DATE.test(b.to)) throw new CalError('saisie', 400);
      const calendars = await cal.calendars();
      const results = await Promise.allSettled(calendars.map(c => cal.events(c, b.from, b.to)));
      return res.status(200).json({
        calendars: calendars.map(({ url, name, color, writable }) => ({ url, name, color, writable })),
        events: results.flatMap(r => r.status === 'fulfilled' ? r.value : []),
        missing: calendars.filter((_, i) => results[i].status === 'rejected').map(c => c.name),
      });
    }
    if (b.action === 'save') {
      if (b.href) await cal.update(b.href, b.etag, check(b.event)); else {
        const target = (await cal.calendars()).find(c => c.url === b.calendar && c.writable);
        if (!target) throw new CalError('lecture-seule', 400);
        await cal.create(target.url, check(b.event));
      }
      return res.status(200).json({ ok: true });
    }
    if (b.action === 'delete') { await cal.remove(b.href, b.etag); return res.status(200).json({ ok: true }); }
    res.status(400).json({ error: 'action' });
  } catch (e) {
    console.error('calendar:', e.code || e.message);          // never log the content of the calendar
    res.status(e.status || 502).json({ error: e.code || 'icloud' });
  }
}
