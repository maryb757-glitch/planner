// lune calculée à partir de la durée moyenne d'une lunaison : précision d'environ un demi-jour
const MONTH = 29.530588853, NEW = Date.UTC(2000, 0, 6, 18, 14);
export function moon(now = new Date()) {
  const age = (((now.getTime() - NEW) / 864e5) % MONTH + MONTH) % MONTH;
  const e = (age / MONTH) * 360, k = (1 - Math.cos((e * Math.PI) / 180)) / 2, wax = e < 180, gib = k > .5;
  const rx = (46 * Math.abs(Math.cos((e * Math.PI) / 180))).toFixed(1);
  const d = `M50 4 A46 46 0 0 ${wax ? 1 : 0} 50 96 A${rx} 46 0 0 ${wax ? (gib ? 1 : 0) : (gib ? 0 : 1)} 50 4Z`;
  const name = k > .98 ? 'Pleine lune' : k < .02 ? 'Nouvelle lune' : wax ? (gib ? 'Lune gibbeuse croissante' : 'Premier croissant') : (gib ? 'Lune gibbeuse décroissante' : 'Dernier croissant');
  const q = Math.floor(age / (MONTH / 4)) + 1;
  const next = ['nouvelle lune', 'premier quartier', 'pleine lune', 'dernier quartier'][q % 4];
  const date = new Date(now.getTime() + (q * MONTH / 4 - age) * 864e5);
  return { d, name, pct: Math.round(k * 100), next, date };
}
export function sign(d: Date) {
  const md = (d.getMonth() + 1) * 100 + d.getDate();
  const t: [number, string][] = [[120, 'Capricorne'], [219, 'Verseau'], [321, 'Poissons'], [420, 'Bélier'], [521, 'Taureau'], [621, 'Gémeaux'], [723, 'Cancer'], [823, 'Lion'], [923, 'Vierge'], [1023, 'Balance'], [1122, 'Scorpion'], [1222, 'Sagittaire'], [1232, 'Capricorne']];
  return t.find(x => md < x[0])![1];
}
export function weekNumber(d: Date) {
  const x = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  x.setUTCDate(x.getUTCDate() + 4 - (x.getUTCDay() || 7));
  return Math.ceil(((x.getTime() - Date.UTC(x.getUTCFullYear(), 0, 1)) / 864e5 + 1) / 7);
}
export const dayNumber = (d: Date) => Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(d.getFullYear(), 0, 0)) / 864e5);

/** the coming quarters, to within about half a day */
export function phases(count: number, now = new Date()) {
  const names = ['Nouvelle lune', 'Premier quartier', 'Pleine lune', 'Dernier quartier'];
  const age = (((now.getTime() - NEW) / 864e5) % MONTH + MONTH) % MONTH;
  const q = Math.floor(age / (MONTH / 4)) + 1;
  return Array.from({ length: count }, (_, i) => ({ name: names[(q + i) % 4], date: new Date(now.getTime() + ((q + i) * MONTH / 4 - age) * 864e5) }));
}
