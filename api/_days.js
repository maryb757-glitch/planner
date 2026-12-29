// Jours d'école ou de repos : partagé entre l'application et l'envoi de la notification
const iso = d => d.toISOString().slice(0, 10);
const plus = (d, n) => new Date(d.getTime() + n * 864e5);
function easter(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  return new Date(Date.UTC(y, Math.floor((h + l - 7 * m + 114) / 31) - 1, ((h + l - 7 * m + 114) % 31) + 1, 12));
}
export function publicHoliday(date) {
  const y = +date.slice(0, 4), p = easter(y);
  return ['01-01', '05-01', '05-08', '07-14', '08-15', '11-01', '11-11', '12-25'].includes(date.slice(5)) || [1, 39, 50].some(n => iso(plus(p, n)) === date);
}
/** 'vacances', 'repos' (mercredi, week-end, férié) or 'ecole' */
export function dayKind(date, holidays = []) {
  if (holidays.some(h => h.from && date >= h.from && date <= h.to)) return 'vacances';
  return [0, 3, 6].includes(new Date(date + 'T12:00:00Z').getUTCDay()) || publicHoliday(date) ? 'repos' : 'ecole';
}
export const wakeTime = (date, holidays) => dayKind(date, holidays) === 'ecole' ? '06:00' : '07:30';
/** is `now` within the quarter of an hour that follows the wake-up time in France? */
export function due(now, holidays) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now).map(x => [x.type, x.value]));
  const [h, m] = wakeTime(`${p.year}-${p.month}-${p.day}`, holidays).split(':').map(Number);
  const late = (+p.hour * 60 + +p.minute) - (h * 60 + m);
  return late >= 0 && late < 15;
}
