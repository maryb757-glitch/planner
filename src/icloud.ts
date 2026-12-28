// Calendrier Apple : lu et écrit directement dans iCloud ; une copie reste sur l'appareil pour le hors connexion.
import { useEffect, useState } from 'react';
import { cloud } from './store';
import { addDays, iso, parse } from './days';

export type Cal = { url: string; name: string; color: string; writable: boolean };
export type CalEvent = { id: string; cal: string; href: string; etag: string; title: string; place: string; allDay: boolean; start: string; end: string; recurring: boolean; editable: boolean };
type Data = { calendars: Cal[]; events: CalEvent[]; missing: string[] };
export type ICloud = Data & { status: string; connected: boolean };

const MESSAGES: Record<string, string> = {
  session: 'Calendrier Apple : connectez-vous dans Réglages (avec l’adresse indiquée dans PLANNER_EMAIL).',
  configuration: 'Calendrier Apple : pas encore configuré.',
  apple: 'Apple a refusé la connexion : vérifiez l’adresse iCloud et le mot de passe pour application.',
  modifie: 'Ce rendez-vous a changé entre-temps. Rouvrez-le après actualisation.',
  'lecture-seule': 'Ce rendez-vous se modifie dans l’app Calendrier.',
};
let changes = 0;
const listeners = new Set<() => void>();
const changed = () => { changes++; listeners.forEach(f => f()); };

async function call(body: object) {
  const { data } = await cloud!.auth.getSession();
  if (!data.session) throw new Error('session');
  const r = await fetch('/api/calendar', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + data.session.access_token }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({ error: 'reseau' }));
  if (!r.ok) throw new Error(j.error);
  return j;
}
export const message = (e: unknown) => MESSAGES[(e as Error).message] ?? 'Calendrier Apple injoignable pour le moment.';

export async function saveCal(body: { event: object; calendar?: string; href?: string; etag?: string }) { await call({ action: 'save', ...body }); changed(); }
export async function removeCal(e: CalEvent) { await call({ action: 'delete', href: e.href, etag: e.etag }); changed(); }

/** events of the month of `date`, with a margin for the weeks that overlap */
export function useICloud(date: string): ICloud {
  const d = parse(date);
  const from = iso(addDays(new Date(d.getFullYear(), d.getMonth(), 1, 12), -8));
  const to = iso(addDays(new Date(d.getFullYear(), d.getMonth() + 1, 1, 12), 9));
  const read = (): Data => { try { return JSON.parse(localStorage.getItem('ical:' + from)!) ?? { calendars: [], events: [], missing: [] }; } catch { return { calendars: [], events: [], missing: [] }; } };
  const [state, setState] = useState<ICloud & { from: string }>(() => ({ ...read(), from, status: '', connected: false }));
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const again = () => setTick(x => x + 1);
    const visible = () => { if (document.visibilityState === 'visible') again(); };
    listeners.add(again); document.addEventListener('visibilitychange', visible); addEventListener('online', again);
    const auth = cloud?.auth.onAuthStateChange(event => { if (event === 'SIGNED_IN') setTimeout(again, 0); });
    return () => { listeners.delete(again); document.removeEventListener('visibilitychange', visible); removeEventListener('online', again); auth?.data.subscription.unsubscribe(); };
  }, []);
  useEffect(() => {
    if (!cloud) return;
    let live = true;
    setState(s => ({ ...(s.from === from ? s : { ...read(), connected: s.connected }), from, status: 'Actualisation…' }));
    call({ action: 'list', from, to }).then((data: Data) => {
      try { localStorage.setItem('ical:' + from, JSON.stringify(data)); } catch { /* copy not kept */ }
      if (live) setState({ ...data, from, connected: true, status: data.missing.length ? 'Non chargé : ' + data.missing.join(', ') : '' });
    }).catch(e => { if (live) setState(s => ({ ...s, status: message(e) })); });
    return () => { live = false; };
  }, [from, to, tick, changes]);
  return state.from === from ? state : { ...read(), status: '', connected: state.connected };
}

const clock = (s: string) => new Date(s).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
/** first and last day covered, in local dates */
export function span(e: CalEvent) {
  if (e.allDay) { const last = iso(addDays(parse(e.end), -1)); return { first: e.start, last: last < e.start ? e.start : last, time: '', endTime: '' }; }
  const a = new Date(e.start), b = new Date(e.end);
  const last = iso(b > a ? new Date(b.getTime() - 1) : a);
  return { first: iso(a), last, time: clock(e.start), endTime: clock(e.end) };
}
export const calOn = (events: CalEvent[], day: string) => events.map(e => ({ e, ...span(e) })).filter(x => day >= x.first && day <= x.last)
  .map(x => ({ e: x.e, time: x.e.allDay || x.first < day ? '' : x.time }))
  .sort((a, b) => a.time.localeCompare(b.time));
