// Budget : les calculs. Le solde et les épargnes sont la somme des mouvements enregistrés,
// ainsi rien ne se perd entre deux appareils et chaque coche peut être annulée.
import { get, list, newId, put, remove } from './store';
import { iso, members } from './days';

export type Env = { id: string; name: string; cap: number };
export type Goal = { id: string; name: string; aim: number; date: string; account: string; info?: string };
export type Income = { id: string; name: string; usual: number };
export type Fixed = { id: string; name: string; amount: number; day: number; total?: number; before?: number };
export type Plan = { id: string; month: string; label: string; amount: number };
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
export function move(data: Omit<Move, 'id' | 'date' | 't' | 'month'> & { month?: string }, id: string = newId()) {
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
export function toggleFixed(f: Fixed) {
  const id = fixedId(f);
  if (moved(id)) remove('bmove', id);
  else move({ amount: -f.amount, label: f.name, kind: 'fix', ref: f.id }, id);
}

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
export function nannyNet(month: string) {
  const all = nannies(), here = all.filter(x => x.month === month);
  return here.length ? sum(here, x => x.paid - x.expected) : all[0] ? r2(all[0].paid - all[0].expected) : 0;
}

export const plans = () => list<Plan>('bplan').sort((a, b) => a.month.localeCompare(b.month));
export function money(month: string) {
  const here = plans().filter(p => p.month === month);
  const inc = r2(sum(incomes(), i => moved(`inc-${month}-${i.id}`)?.amount ?? i.usual) + sum(here.filter(p => p.amount > 0), p => p.amount));
  const auto = sum(fixed().filter(f => active(f, month)), f => f.amount);
  const bills = sum(here.filter(p => p.amount < 0), p => -p.amount);
  const nanny = nannyNet(month), saved = saving(month);
  return { inc, auto, bills, nanny, saved, free: r2(inc - auto - bills - nanny - saved) };
}
export function summary() {
  const m = curMonth();
  const due = r2(sum(fixed().filter(f => active(f, m) && !moved(fixedId(f))), f => f.amount)
    + sum(plans().filter(p => p.month <= m && p.amount < 0 && !moved('plan-' + p.id)), p => -p.amount));
  const bal = balance();
  return { month: m, balance: bal, due, rest: r2(bal - due) };
}
