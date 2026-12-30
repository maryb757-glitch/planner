// Budget : les calculs. Le solde et les épargnes sont la somme des mouvements enregistrés,
// ainsi rien ne se perd entre deux appareils et chaque coche peut être annulée.
import { get, list, newId, put, remove } from './store';
import { iso, members } from './days';

export type Env = { id: string; name: string; cap: number };
export type Goal = { id: string; name: string; aim: number; date: string; account: string; info?: string };
export type Income = { id: string; name: string; usual: number; day?: number };
export type Fixed = { id: string; name: string; amount: number; day: number; total?: number; before?: number; variable?: boolean; back?: { name: string; day: number; amount: number } };
export type Plan = { id: string; month: string; label: string; amount: number; day?: number };
export type Move = { id: string; amount: number; label: string; month: string; date: string; kind: string; env?: string; ref?: string; t: number };
export type Save = { id: string; goal: string; amount: number; month: string; kind: string };
export type Nanny = { id: string; month: string; date: string; paid: number; expected: number };
export type Todo = { id: string; amount: number; to: string };
export type Refund = { id: string; label: string; who: string; date: string; paid: number; secu: string; mut: string; budget?: boolean; payers?: ('secu' | 'mut')[] };

export const MAIN = 'Compte commun';
export const r2 = (n: number) => Math.round(n * 100) / 100;
export const sum = <T,>(a: T[], f: (x: T) => number) => r2(a.reduce((s, x) => s + f(x), 0));
export const num = (v: unknown) => { const t = String(v ?? '').replace(/\s/g, '').replace(',', '.').replace('−', '-'); return t === '' ? NaN : Number(t); };
export const euro = (n: number) => r2(n).toLocaleString('fr-FR', { minimumFractionDigits: Number.isInteger(r2(n)) ? 0 : 2, maximumFractionDigits: 2 }) + ' €';

const split = (m: string) => { const [y, mo] = m.split('-').map(Number); return y * 12 + mo - 1; };
export const diff = (a: string, b: string) => split(a) - split(b);
export const addMonth = (m: string, k: number) => { const n = split(m) + k; return `${Math.floor(n / 12)}-${String(n % 12 + 1).padStart(2, '0')}`; };
export const monthName = (m: string) => new Date(m + '-15T12:00:00').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
// le budget commence en janvier 2027 (le salaire de fin décembre le finance)
const START = '2027-01';
const main = () => get<{ month?: string; opened?: boolean }>('budget', 'main', {});
export const curMonth = () => { const m = main().month ?? iso(new Date()).slice(0, 7); return m < START ? START : m; };
/** vrai dès qu'un mois a été ouvert avec « Salaire reçu » */
export const opened = () => !!main().opened;
/** premier mois pour lequel il reste à mettre de l'argent de côté */
export const nextSaving = () => opened() ? addMonth(curMonth(), 1) : curMonth();

// ---------- réglages (valeurs de départ tant que rien n'est modifié) ----------
export const envs = () => get<{ list: Env[] } | null>('budget', 'envs', null)?.list
  ?? [['transport', 'Essence et transport'], ['food', 'Alimentation'], ['pets', 'Animaux'], ['pharma', 'Pharmacie'], ['kids', 'Enfants'], ['parents', 'Parents'], ['home', 'Maison'], ['events', 'Événements']].map(([id, name]) => ({ id, name, cap: 0 }));
export const goals = () => get<{ list: Goal[] } | null>('budget', 'goals', null)?.list ?? [
  { id: 'disney', name: 'Disneyland', aim: 0, date: '2028-11', account: 'Livret A', info: 'Lié au prochain voyage' },
  { id: 'noel', name: 'Noël', aim: 0, date: '2027-12', account: 'HelloBank', info: 'Lié aux idées cadeaux' },
  { id: 'birthdays', name: 'Anniversaires', aim: 0, date: '2027-12', account: 'Livret A', info: 'Lié aux Événements' },
  { id: 'rainy', name: 'Imprévus', aim: 0, date: '2027-12', account: 'Livret A' },
];
export const incomes = (): Income[] => get<{ list: Income[] } | null>('budget', 'incomes', null)?.list ?? [
  ...members().filter(m => m.id === 'marie' || m.id === 'paul').map(m => ({ id: m.id, name: 'Salaire ' + m.name, usual: 0 })),
  { id: 'caf', name: 'Allocations CAF', usual: 0 },
];
export const saveList = (id: 'envs' | 'goals' | 'incomes', l: unknown[]) => put('budget', id, { list: l });

// ---------- mouvements ----------
export const moves = () => list<Move>('bmove');
export const balance = () => sum(moves(), x => x.amount);
export function move(data: Omit<Move, 'id' | 'date' | 't' | 'month'> & { month?: string; date?: string }, id: string = newId()) {
  put('bmove', id, { month: curMonth(), date: iso(new Date()), t: Date.now(), ...data });
}
export const moved = (id: string) => get<Omit<Move, 'id'> | null>('bmove', id, null);

export const have = (goal: string) => sum(list<Save>('bsave').filter(x => x.goal === goal), x => x.amount);
export const addSave = (goal: string, amount: number, kind: string, month = curMonth()) => put('bsave', newId(), { goal, amount: r2(amount), kind, month });

export const spent = (env: string, month: string) => r2(-sum(moves().filter(x => x.kind === 'spend' && x.env === env && x.month === month), x => x.amount));
export const cap = (e: Env, month: string) => get<{ alloc?: Record<string, number> }>('budget', 'alloc-' + month, {}).alloc?.[e.id] ?? e.cap;

// ---------- dépenses automatiques et crédits ----------
export const fixed = () => list<Fixed>('bfixed').sort((a, b) => a.day - b.day || a.name.localeCompare(b.name));
export const fixedId = (f: Fixed, month = curMonth()) => `fix-${month}-${f.id}`;
export const paidCount = (f: Fixed) => (f.before ?? 0) + moves().filter(x => x.kind === 'fix' && x.ref === f.id).length;
export function active(f: Fixed, month: string) {
  const k = diff(month, curMonth());
  if (k < 0) return false;
  if (!f.total) return true;
  const done = !!moved(fixedId(f));
  return (k === 0 && done) || k < (done ? 1 : 0) + f.total - paidCount(f);
}

// ---------- montants variables et remboursements liés ----------
type Real = { amount?: number; back?: number };
export type Back = { id: string; fid: string; month: string; label: string; name: string; expected: number };
export type Late = { fid: string; month: string };
const real = (f: Fixed, m: string) => get<Real>('bvar', `${m}-${f.id}`, {});
export const amountOf = (f: Fixed, m = curMonth()) => { const x = moved(fixedId(f, m)); return x ? -x.amount : real(f, m).amount ?? f.amount; };
export const backOf = (f: Fixed, m = curMonth()) => moved(`back-${m}-${f.id}`)?.amount ?? real(f, m).back ?? f.back?.amount ?? 0;
export const isEstimate = (f: Fixed, m = curMonth()) => !!f.variable && !moved(fixedId(f, m)) && real(f, m).amount === undefined;
const noteBack = (f: Fixed, m: string) => { if (f.back) put('bback', `${m}-${f.id}`, { fid: f.id, month: m, label: f.name, name: f.back.name, expected: backOf(f, m) }); };
/** enregistre le vrai montant ; il sert aussi d'estimation pour les mois suivants */
export function setReal(f: Fixed, m: string, amount: number, back: number) {
  put('bvar', `${m}-${f.id}`, { amount: r2(amount), back: r2(back) });
  const { id, ...data } = f;
  put('bfixed', id, { ...data, amount: r2(amount), ...(f.back ? { back: { ...f.back, amount: r2(back) } } : {}) });
}
export function debit(f: Fixed, m = curMonth()) {
  move({ amount: -amountOf(f, m), label: f.name, kind: 'fix', ref: f.id }, fixedId(f, m));
  noteBack(f, m);
}
export function toggleFixed(f: Fixed, m = curMonth()) {
  if (!moved(fixedId(f, m))) return debit(f, m);
  remove('bmove', fixedId(f, m));
  if (!moved(`back-${m}-${f.id}`)) remove('bback', `${m}-${f.id}`);
}
/** dépenses d'un mois précédent pas encore passées quand le mois a changé */
export const lates = () => get<{ list: Late[] }>('budget', 'late', { list: [] }).list
  .flatMap(x => { const f = fixed().find(y => y.id === x.fid); return f && !moved(fixedId(f, x.month)) ? [{ f, month: x.month }] : []; });
export function carryOver() {
  if (!opened()) return;
  const m = curMonth();
  const now = fixed().filter(f => active(f, m) && !moved(fixedId(f, m))).map(f => ({ fid: f.id, month: m }));
  put('budget', 'late', { list: [...lates().map(x => ({ fid: x.f.id, month: x.month })), ...now] });
}
export const backs = () => list<Back>('bback').sort((a, b) => b.month.localeCompare(a.month));
export const backId = (b: Back) => `back-${b.month}-${b.fid}`;

// ---------- épargne conseillée ----------
/** montant à mettre de côté au mois « month » pour arriver à l'objectif avant le mois visé */
export const need = (g: Goal, month: string) => g.aim > 0 ? Math.ceil(Math.max(0, g.aim - have(g.id)) / Math.max(1, diff(g.date, month))) : 0;
export function saving(month: string) {
  const done = list<Save>('bsave').filter(x => x.kind === 'monthly' && x.month === month);
  if (done.length) return sum(done, x => x.amount);
  const from = month === curMonth() ? nextSaving() : month;
  return sum(goals(), g => need(g, from));
}

export const nannies = () => list<Nanny>('bnanny').sort((a, b) => b.date.localeCompare(a.date));
// anciens paiements de nounou saisis à part : comptés pour leur mois seulement
export const nannyNet = (month: string) => sum(nannies().filter(x => x.month === month), x => x.paid - x.expected);

export const plans = () => list<Plan>('bplan').sort((a, b) => a.month.localeCompare(b.month));
export function money(month: string) {
  const here = plans().filter(p => p.month === month), auto_ = fixed().filter(f => active(f, month));
  const inc = r2(sum(incomes(), i => moved(`inc-${month}-${i.id}`)?.amount ?? i.usual) + sum(here.filter(p => p.amount > 0), p => p.amount)
    + sum(auto_.filter(f => f.back), f => backOf(f, month)));
  const auto = sum(auto_, f => amountOf(f, month));
  const bills = sum(here.filter(p => p.amount < 0), p => -p.amount);
  const nanny = nannyNet(month), saved = saving(month);
  return { inc, auto, bills, nanny, saved, free: r2(inc - auto - bills - nanny - saved) };
}
export function summary() {
  const m = curMonth();
  const due = r2(sum(fixed().filter(f => active(f, m) && !moved(fixedId(f))), f => amountOf(f, m))
    + sum(lates(), x => amountOf(x.f, x.month))
    + sum(plans().filter(p => p.month <= m && p.amount < 0 && !moved('plan-' + p.id)), p => -p.amount));
  const bal = balance();
  return { month: m, balance: bal, due, rest: r2(bal - due) };
}

// ---------- calendrier : solde prévu chaque soir ----------
export type Event = { key: string; day: number; label: string; amount: number; done: boolean; estimate?: boolean; note?: string };
const dayIn = (m: string, date: string) => date.slice(0, 7) === m ? Number(date.slice(8)) : date < m ? 1 : 31;
export function calendar() {
  const m = curMonth(), [y, mo] = m.split('-').map(Number), length = new Date(y, mo, 0).getDate();
  const today = iso(new Date()), thisMonth = today.slice(0, 7);
  const T = thisMonth === m ? Number(today.slice(8)) : thisMonth < m ? 0 : length;
  const clamp = (d: number) => Math.min(length, Math.max(1, d));
  const events: Event[] = [];
  // prévu : pas encore passé sur le compte ; un retard est reporté à aujourd'hui
  const wait = (key: string, day: number, label: string, amount: number, estimate = false, note = 'prévu') =>
    events.push({ key, day: clamp(Math.max(day, T)), label, amount, done: false, estimate, note: day < T ? 'en retard, pas encore coché' : note });
  for (const i of incomes()) if (!moved(`inc-${m}-${i.id}`) && i.usual) wait(i.id, i.day ?? 1, i.name, i.usual);
  for (const p of plans()) if ((p.month === m || (p.month < m && p.amount < 0)) && !moved('plan-' + p.id)) wait(p.id, p.month === m ? p.day ?? 1 : 1, p.label, p.amount);
  for (const f of fixed()) if (active(f, m)) {
    if (!moved(fixedId(f, m))) wait(f.id, f.day, f.name, -amountOf(f, m), isEstimate(f, m), isEstimate(f, m) ? 'estimation' : 'prévu');
    if (f.back && !moved(`back-${m}-${f.id}`)) wait('back-' + f.id, f.back.day, f.back.name, backOf(f, m), !!f.variable && real(f, m).back === undefined);
  }
  for (const x of lates()) wait('late-' + x.f.id, 1, x.f.name, -amountOf(x.f, x.month), isEstimate(x.f, x.month), 'du mois précédent');
  for (const b of backs()) if (b.month < m && !moved(backId(b))) wait(backId(b), 1, b.name, b.expected, false, 'du mois précédent');
  if (!opened() && saving(m)) wait('saving', 1, 'Virement épargne', -saving(m));
  for (const x of moves()) if (dayIn(m, x.date) <= length && (x.date.slice(0, 7) === m || x.month === m))
    events.push({ key: x.id, day: clamp(dayIn(m, x.date)), label: x.label, amount: x.amount, done: true, note: x.date.slice(0, 7) === m ? 'passé' : 'passé le ' + x.date.slice(8) + '/' + x.date.slice(5, 7) });
  const bal = balance(), all = moves();
  const days = Array.from({ length }, (_, k) => {
    const d = k + 1, end = `${m}-${String(d).padStart(2, '0')}`;
    return d >= T ? r2(bal + sum(events.filter(e => !e.done && e.day <= d), e => e.amount)) : r2(bal - sum(all.filter(x => x.date > end && x.kind !== 'adjust'), x => x.amount));
  });
  return { month: m, today: T, first: (new Date(y, mo - 1, 1).getDay() + 6) % 7, days, events };
}
