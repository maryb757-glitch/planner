import { get, list } from './store';
export type Slot = { s: string; e: string; l: string };
export type Member = { id: string; name: string; color: string; birth?: string; holidayRule: 'off' | 'same' | 'nounou'; school: Record<string, Slot[]>; holiday: Record<string, Slot[]> };
export type Holiday = { name: string; from: string; to: string };
export type Event = { id: string; title: string; date: string; time: string; who: string; repeat: '' | 'week' | 'month' | 'year' };

// zone C, 2026-2027 (education.gouv.fr) ; modifiables dans Réglages
export const DEFAULT_HOLIDAYS: Holiday[] = [
  { name: 'Toussaint', from: '2026-10-17', to: '2026-11-01' },
  { name: 'Noël', from: '2026-12-19', to: '2027-01-03' },
  { name: 'Hiver', from: '2027-02-06', to: '2027-02-21' },
  { name: 'Printemps', from: '2027-04-03', to: '2027-04-18' },
  { name: 'Été', from: '2027-07-03', to: '2027-08-31' },
];
export const holidays = () => get<Holiday[]>('settings', 'holidays', DEFAULT_HOLIDAYS);
export const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const parse = (s: string) => new Date(s + 'T12:00:00');
export const addDays = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
export const fmt = (d: Date, o: Intl.DateTimeFormatOptions) => d.toLocaleDateString('fr-FR', o);
export const holidayOn = (date: string) => holidays().find(h => date >= h.from && date <= h.to);

/** first school week of a holiday : the Monday-Friday that follows its start */
function firstWeek(h: Holiday, date: string) {
  const d = parse(h.from);
  while (d.getDay() !== 1) d.setDate(d.getDate() + 1);
  return date >= iso(d) && date <= iso(addDays(d, 4));
}
export function slotsFor(m: Member, date: string): Slot[] {
  const day = String(parse(date).getDay());
  const h = holidayOn(date);
  if (!h || m.holidayRule === 'same') return m.school[day] ?? [];
  if (m.holidayRule === 'nounou') {
    const care = h.name === 'Été' ? parse(date).getMonth() === 6 : firstWeek(h, date);
    return care ? m.holiday[day] ?? [] : [];
  }
  return m.holiday[day] ?? [];
}
export const members = () => {
  const order = ['marie', 'paul', 'salome', 'rachel'];
  return list<Member>('members').sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
};
export function eventsOn(date: string) {
  const d = parse(date);
  return list<Event>('events').filter(e => {
    if (e.date === date) return true;
    if (!e.repeat || date < e.date) return false;
    const s = parse(e.date);
    if (e.repeat === 'week') return s.getDay() === d.getDay();
    if (e.repeat === 'month') return s.getDate() === d.getDate();
    return s.getDate() === d.getDate() && s.getMonth() === d.getMonth();
  }).sort((a, b) => a.time.localeCompare(b.time));
}
