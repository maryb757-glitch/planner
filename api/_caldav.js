// Liaison avec le Calendrier iCloud (protocole CalDAV). Exécuté sur le serveur uniquement.
import ICAL from 'ical.js';
import { DOMParser } from '@xmldom/xmldom';

export class CalError extends Error { constructor(code, status = 502) { super(code); this.code = code; this.status = status; } }
export const TZ = 'Europe/Paris';

export function client({ user, password, base = 'https://caldav.icloud.com/' }) {
  const auth = 'Basic ' + Buffer.from(user + ':' + password).toString('base64');
  const baseHost = new URL(base).host;
  // the Apple password is only ever sent to Apple
  const allowed = u => u.host === baseHost || (u.protocol === 'https:' && (u.hostname === 'icloud.com' || u.hostname.endsWith('.icloud.com')));

  async function request(method, url, { body, headers = {} } = {}) {
    let u = new URL(url, base);
    for (let hop = 0; hop < 4; hop++) {
      if (!allowed(u)) throw new CalError('adresse', 400);
      const r = await fetch(u, { method, body, redirect: 'manual', headers: { Authorization: auth, ...headers } });
      if (r.status >= 300 && r.status < 400 && r.headers.get('location')) { u = new URL(r.headers.get('location'), u); continue; }
      if (r.status === 401 || r.status === 403 && method === 'PROPFIND') throw new CalError('apple', 502);
      if (r.status === 412) throw new CalError('modifie', 409);
      if (!r.ok) throw new CalError('icloud-' + r.status);
      return { url: u.href, text: await r.text(), etag: r.headers.get('etag') };
    }
    throw new CalError('redirection');
  }

  const all = (node, name) => Array.from(node.getElementsByTagNameNS('*', name));
  const one = (node, name) => all(node, name)[0];
  async function dav(method, url, depth, body) {
    const r = await request(method, url, { body, headers: { Depth: String(depth), 'Content-Type': 'application/xml; charset=utf-8' } });
    const doc = new DOMParser().parseFromString(r.text, 'text/xml');
    return { url: r.url, responses: all(doc, 'response') };
  }
  const propfind = (url, depth, props) => dav('PROPFIND', url, depth,
    `<d:propfind xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav" xmlns:cs="http://calendarserver.org/ns/" xmlns:a="http://apple.com/ns/ical/"><d:prop>${props}</d:prop></d:propfind>`);
  const hrefIn = (res, name, from) => { for (const r of res) { const n = one(r, name), h = n && one(n, 'href'); if (h) return new URL(h.textContent.trim(), from).href; } return null; };

  async function calendars() {
    const a = await propfind(base, 0, '<d:current-user-principal/>');
    const principal = hrefIn(a.responses, 'current-user-principal', a.url);
    if (!principal) throw new CalError('decouverte');
    const b = await propfind(principal, 0, '<c:calendar-home-set/>');
    const home = hrefIn(b.responses, 'calendar-home-set', b.url);
    if (!home) throw new CalError('decouverte');
    const c = await propfind(home, 1, '<d:displayname/><d:resourcetype/><a:calendar-color/><c:supported-calendar-component-set/><d:current-user-privilege-set/><cs:source/>');
    const out = [];
    for (const r of c.responses) {
      const type = one(r, 'resourcetype'); if (!type) continue;
      const subscribed = !!one(type, 'subscribed');
      if (!subscribed && !one(type, 'calendar')) continue;
      const comps = all(r, 'comp').map(x => x.getAttribute('name'));
      if (comps.length && !comps.includes('VEVENT')) continue;       // lists of reminders
      const privileges = one(r, 'current-user-privilege-set');
      const source = one(r, 'source'), src = source && one(source, 'href');
      out.push({
        url: new URL(one(r, 'href').textContent.trim(), c.url).href,
        name: one(r, 'displayname')?.textContent || 'Calendrier',
        color: (one(r, 'calendar-color')?.textContent || '#B18B68').slice(0, 7),
        writable: !subscribed && !!privileges && ['write', 'write-content', 'bind', 'all'].some(p => one(privileges, p)),
        source: subscribed ? src?.textContent.trim() : undefined,
      });
    }
    return out;
  }

  async function events(cal, from, to) {
    const out = [];
    if (cal.source) {                                              // subscribed calendar
      const r = await fetch(cal.source.replace(/^webcal/i, 'https'), { signal: AbortSignal.timeout(15000) });
      if (!r.ok) throw new CalError('abonnement');
      return expand(await r.text(), from, to, { cal: cal.url, href: '', etag: '', writable: false });
    }
    const stamp = d => d.replace(/-/g, '') + 'T000000Z';
    const q = await dav('REPORT', cal.url, 1, `<c:calendar-query xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav"><d:prop><d:getetag/><c:calendar-data/></d:prop><c:filter><c:comp-filter name="VCALENDAR"><c:comp-filter name="VEVENT"><c:time-range start="${stamp(from)}" end="${stamp(to)}"/></c:comp-filter></c:comp-filter></c:filter></c:calendar-query>`);
    for (const r of q.responses) {
      const data = one(r, 'calendar-data')?.textContent; if (!data) continue;
      const href = new URL(one(r, 'href').textContent.trim(), q.url).href;
      try { out.push(...expand(data, from, to, { cal: cal.url, href, etag: one(r, 'getetag')?.textContent || '', writable: cal.writable })); }
      catch { /* one unreadable event must not hide the others */ }
    }
    return out;
  }

  return {
    calendars, events,
    async create(calUrl, input) {
      const uid = crypto.randomUUID().toUpperCase();
      const comp = new ICAL.Component(['vcalendar', [], []]);
      comp.addPropertyWithValue('version', '2.0');
      comp.addPropertyWithValue('prodid', '-//My Digital Life Planner//FR');
      const ev = new ICAL.Component('vevent');
      comp.addSubcomponent(ev);
      ev.addPropertyWithValue('uid', uid);
      apply(comp, ev, input);
      if (input.repeat) ev.addPropertyWithValue('rrule', ICAL.Recur.fromString('FREQ=' + { week: 'WEEKLY', month: 'MONTHLY', year: 'YEARLY' }[input.repeat]));
      await request('PUT', new URL(uid + '.ics', calUrl.replace(/\/?$/, '/')).href, { body: comp.toString(), headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'If-None-Match': '*' } });
    },
    async update(href, etag, input) {
      const old = await request('GET', href);
      const comp = new ICAL.Component(ICAL.parse(old.text));
      const list = comp.getAllSubcomponents('vevent');
      if (list.length !== 1 || locked(list[0])) throw new CalError('lecture-seule', 400);
      apply(comp, list[0], input);                                  // alarms, place and notes are kept
      await request('PUT', href, { body: comp.toString(), headers: { 'Content-Type': 'text/calendar; charset=utf-8', ...(etag && { 'If-Match': etag }) } });
    },
    async remove(href, etag) { await request('DELETE', href, { headers: etag ? { 'If-Match': etag } : {} }); },
  };
}

// recurring events and invitations are changed in the Calendar app, not here
const locked = ev => ev.hasProperty('rrule') || ev.hasProperty('rdate') || ev.hasProperty('recurrence-id') || ev.hasProperty('attendee');

const PARIS = ['BEGIN:VTIMEZONE', 'TZID:Europe/Paris', 'BEGIN:DAYLIGHT', 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0200', 'TZNAME:CEST', 'DTSTART:19700329T020000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU', 'END:DAYLIGHT', 'BEGIN:STANDARD', 'TZOFFSETFROM:+0200', 'TZOFFSETTO:+0100', 'TZNAME:CET', 'DTSTART:19701025T030000', 'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU', 'END:STANDARD', 'END:VTIMEZONE'].join('\r\n');

/** input : { title, date, time, endDate, endTime } ; an empty time means "all day" */
function apply(comp, ev, { title, date, time, endDate, endTime }) {
  ev.updatePropertyWithValue('summary', title);
  for (const p of ['dtstart', 'dtend', 'duration']) ev.removeAllProperties(p);
  const set = (name, d, t) => {
    const [y, mo, da] = d.split('-').map(Number), [h, mi] = (t || '0:0').split(':').map(Number);
    const value = new ICAL.Time({ year: y, month: mo, day: da, hour: h, minute: mi, isDate: !t });
    const prop = new ICAL.Property(name);
    if (t) prop.setParameter('tzid', TZ);
    prop.setValue(value);
    ev.addProperty(prop);
  };
  if (!time) {
    const last = endDate && endDate > date ? endDate : date;
    set('dtstart', date); set('dtend', shift(last, 1));
  } else {
    let [ed, et] = [endDate || date, endTime];
    if (!et) { const [h, m] = time.split(':').map(Number); et = `${(h + 1) % 24}:${m}`; if (h === 23) ed = shift(date, 1); }
    if (ed + ' ' + et.padStart(5, '0') < date + ' ' + time.padStart(5, '0')) ed = shift(date, 1);
    set('dtstart', date, time); set('dtend', ed, et);
    if (!comp.getAllSubcomponents('vtimezone').some(z => z.getFirstPropertyValue('tzid') === TZ)) comp.addSubcomponent(new ICAL.Component(ICAL.parse(PARIS)));
  }
  ev.updatePropertyWithValue('dtstamp', ICAL.Time.fromJSDate(new Date(), true));
  ev.updatePropertyWithValue('last-modified', ICAL.Time.fromJSDate(new Date(), true));
  ev.updatePropertyWithValue('sequence', Number(ev.getFirstPropertyValue('sequence') || 0) + 1);
}
const shift = (d, n) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };

/** epoch of a Paris wall-clock time, for times written without a time zone */
function parisEpoch(t) {
  const guess = Date.UTC(t.year, t.month - 1, t.day, t.hour, t.minute);
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(guess).map(p => [p.type, p.value]));
  return guess - (Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute) - guess);
}
const epoch = t => (t.zone === ICAL.Timezone.localTimezone ? parisEpoch(t) : t.toJSDate().getTime());
const day = t => `${t.year}-${String(t.month).padStart(2, '0')}-${String(t.day).padStart(2, '0')}`;

export function expand(text, from, to, meta) {
  const comp = new ICAL.Component(ICAL.parse(text));
  const items = comp.getAllSubcomponents('vevent');
  const exceptions = items.filter(c => c.hasProperty('recurrence-id'));
  const out = [];
  const lo = Date.parse(from + 'T00:00:00Z') - 2 * 864e5, hi = Date.parse(to + 'T00:00:00Z') + 864e5;
  const push = (item, start, end, recurring, ev) => {
    if (ev.getFirstPropertyValue('status') === 'CANCELLED') return;
    const allDay = start.isDate;
    const a = allDay ? Date.parse(day(start)) : epoch(start), b = allDay ? Date.parse(day(end)) : epoch(end);
    if (a >= hi || Math.max(b, a) < lo) return;
    out.push({
      id: meta.cal + '|' + item.uid + '|' + a, cal: meta.cal, href: meta.href, etag: meta.etag,
      title: item.summary || '(sans titre)', place: ev.getFirstPropertyValue('location') || '',
      allDay, start: allDay ? day(start) : new Date(a).toISOString(), end: allDay ? day(end) : new Date(b).toISOString(),
      recurring, editable: meta.writable && !recurring && !locked(ev) && items.length === 1,
    });
  };
  const uids = new Set();
  for (const c of items) {
    if (c.hasProperty('recurrence-id')) continue;
    const item = new ICAL.Event(c, { exceptions: exceptions.filter(x => x.getFirstPropertyValue('uid') === c.getFirstPropertyValue('uid')) });
    uids.add(item.uid);
    if (!item.isRecurring()) { push(item, item.startDate, item.endDate, false, c); continue; }
    const it = item.iterator();
    for (let i = 0, next; i < 20000 && (next = it.next()); i++) {
      if (next.toJSDate().getTime() > hi + 40 * 864e5) break;
      const o = item.getOccurrenceDetails(next);
      push(o.item, o.startDate, o.endDate, true, o.item.component);
    }
  }
  // a single moved occurrence can be returned without its series
  for (const c of exceptions) if (!uids.has(c.getFirstPropertyValue('uid'))) { const item = new ICAL.Event(c); push(item, item.startDate, item.endDate, true, c); }
  return out;
}
