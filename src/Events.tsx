// Événements : anniversaires (aussi dans l'agenda), organisation d'une fête, Noël
import { useEffect, useState, type ReactNode } from 'react';
import { get, list, newId, put, remove } from './store';
import { iso, members, parse, fmt } from './days';
import { Hero, Title } from './deco';

type Bday = { name: string; date: string; gift: string };
type Todo = { list: 'party' | 'xmas'; what: string; done: boolean; n: number };
type Guest = { name: string; ok: boolean; n: number };
type Gift = { who: string; idea: string; amount: string; step: number; n: number };
type Party = { name: string; date: string; place: string; theme: string };

const num = (v: unknown) => Number(String(v).replace(',', '.')) || 0;
const euro = (n: number) => n.toLocaleString('fr-FR', { maximumFractionDigits: 2 }) + ' €';
const daysUntil = (d: string) => Math.round((parse(d).getTime() - parse(iso(new Date())).getTime()) / 864e5);
const nextOf = (date: string) => { const d = parse(date), t = new Date(); let y = t.getFullYear(); d.setFullYear(y); if (iso(d) < iso(t)) d.setFullYear(++y); return iso(d); };
const wait = (n: number) => n === 0 ? 'aujourd’hui' : `dans ${n} j`;

/** family birthdays come from the family data : only the gift idea is typed here */
function birthdays() {
  const added = list<Bday>('birthdays');
  const family = members().filter(m => m.birth).map(m => ({ id: 'm-' + m.id, name: m.name, date: m.birth!, gift: added.find(a => a.id === 'm-' + m.id)?.gift ?? '', family: true }));
  return [...family, ...added.filter(a => !a.id.startsWith('m-')).map(a => ({ ...a, family: false }))]
    .map(b => ({ ...b, n: daysUntil(nextOf(b.date)) })).sort((a, b) => a.n - b.n);
}
const inAgenda = (id: string, name: string, date: string) => put('events', 'bday-' + id, { title: `Anniversaire ${name}`, date, time: '', who: '', repeat: 'year' });

const Del = ({ what, onYes }: { what: string; onYes: () => void }) =>
  <button className="ghost" aria-label={`Supprimer ${what}`} onClick={() => { if (confirm(`Supprimer « ${what} » ?`)) onYes(); }}>×</button>;
const Add = ({ onSubmit, children }: { onSubmit: () => void; children: ReactNode }) =>
  <form style={{ marginTop: 10 }} onSubmit={e => { e.preventDefault(); onSubmit(); }}>{children}<button className="go wide">Ajouter</button></form>;

function Birthdays() {
  const [b, setB] = useState({ name: '', date: '', gift: '' });
  const all = birthdays();
  return (
    <section className="card"><Title icon="gift" a="Les" b="anniversaires" side="le plus proche en premier" />
      {all.map(x => <div className="item" key={x.id}>
        <div className="row"><span className="grow">{x.name}<br /><span className="muted">{fmt(parse(x.date), { day: 'numeric', month: 'long' })} · {wait(x.n)}</span></span>
          {!x.family && <Del what={x.name} onYes={() => { remove('birthdays', x.id); remove('events', 'bday-' + x.id); }} />}</div>
        <input aria-label={`Idée cadeau pour ${x.name}`} placeholder="Idée cadeau" value={x.gift} onChange={e => put('birthdays', x.id, { name: x.name, date: x.date, gift: e.target.value })} />
      </div>)}
      <Add onSubmit={() => { if (!b.name.trim() || !b.date) return; const id = newId(); put('birthdays', id, { name: b.name.trim(), date: b.date, gift: b.gift.trim() }); inAgenda(id, b.name.trim(), b.date); setB({ name: '', date: '', gift: '' }); }}>
        <input aria-label="Prénom" placeholder="Prénom" value={b.name} onChange={e => setB({ ...b, name: e.target.value })} />
        <label className="muted">Date de naissance<input type="date" value={b.date} onChange={e => setB({ ...b, date: e.target.value })} /></label>
        <input aria-label="Idée cadeau" placeholder="Idée cadeau" value={b.gift} onChange={e => setB({ ...b, gift: e.target.value })} />
      </Add>
    </section>
  );
}

const todos = (which: Todo['list']) => list<Todo>('todos').filter(t => t.list === which).sort((a, b) => a.n - b.n);
function Todos({ which, a, b }: { which: Todo['list']; a: string; b: string }) {
  const [what, setWhat] = useState('');
  const all = todos(which);
  return (
    <section className="card"><Title icon="calendar" a={a} b={b} side={all.length ? `${all.filter(t => t.done).length} sur ${all.length}` : ''} />
      {all.map(t => <div className="line" key={t.id}><label className="grow check"><input type="checkbox" checked={t.done} onChange={() => put('todos', t.id, { list: which, what: t.what, done: !t.done, n: t.n })} /><span className={t.done ? 'struck' : ''}>{t.what}</span></label><Del what={t.what} onYes={() => remove('todos', t.id)} /></div>)}
      <Add onSubmit={() => { if (!what.trim()) return; put('todos', newId(), { list: which, what: what.trim(), done: false, n: Date.now() }); setWhat(''); }}>
        <input aria-label="Nouvelle tâche" placeholder="Nouvelle tâche" value={what} onChange={e => setWhat(e.target.value)} />
      </Add>
    </section>
  );
}

const party = () => get<Party>('settings', 'party', { name: '', date: '', place: '', theme: '' });
const guests = () => list<Guest>('guests').sort((a, b) => a.n - b.n);
function savePartyField(p: Partial<Party>) {
  const next = { ...party(), ...p };
  put('settings', 'party', next);
  if (next.date > '2000') put('events', 'party', { title: next.name || 'Fête', date: next.date, time: '', who: '', repeat: '' });
  else if (!next.date) remove('events', 'party');
}

function PartyPlan() {
  const [name, setName] = useState('');
  const p = party(), all = guests(), ok = all.filter(g => g.ok).length;
  return (
    <>
      <section className="card"><Title icon="gift" a="La" b="fête" side="la date va dans l’agenda" />
        {([['name', 'Nom de la fête'], ['date', 'Date'], ['place', 'Lieu'], ['theme', 'Thème']] as const).map(([k, label]) =>
          <label key={k} className="muted">{label}<input type={k === 'date' ? 'date' : 'text'} value={p[k]} onChange={e => savePartyField({ [k]: e.target.value })} /></label>)}
        {(p.name || p.date) && <button className="wide" onClick={() => { if (!confirm('Effacer cette fête, ses invités et ses préparatifs ?')) return; put('settings', 'party', { name: '', date: '', place: '', theme: '' }); remove('events', 'party'); guests().forEach(g => remove('guests', g.id)); todos('party').forEach(t => remove('todos', t.id)); }}>Préparer une nouvelle fête</button>}
      </section>
      <div className="cols">
        <Todos which="party" a="À" b="préparer" />
        <section className="card"><Title icon="heart" a="Les" b="invités" side={`${ok} sur ${all.length} confirmé${ok > 1 ? 's' : ''}`} />
          {all.map(g => <div className="line" key={g.id}><span className="grow">{g.name}</span><button className={g.ok ? 'done' : ''} onClick={() => put('guests', g.id, { name: g.name, ok: !g.ok, n: g.n })}>{g.ok ? 'Vient' : 'En attente'}</button><Del what={g.name} onYes={() => remove('guests', g.id)} /></div>)}
          <Add onSubmit={() => { if (!name.trim()) return; put('guests', newId(), { name: name.trim(), ok: false, n: Date.now() }); setName(''); }}>
            <input aria-label="Prénom de l’invité" placeholder="Prénom" value={name} onChange={e => setName(e.target.value)} />
          </Add>
        </section>
      </div>
    </>
  );
}

const STEPS = ['Idée', 'Acheté', 'Emballé'];
const gifts = () => list<Gift>('gifts').sort((a, b) => a.n - b.n);
const christmas = () => nextOf('2000-12-25');

function Christmas() {
  const [g, setG] = useState({ who: '', idea: '', amount: '' });
  const all = gifts(), menu = get<{ text: string }>('settings', 'xmasmenu', { text: '' }).text;
  const sum = (l: Gift[]) => euro(l.reduce((s, x) => s + num(x.amount), 0));
  return (
    <>
      <div className="row"><span className="script grow">Noël {christmas().slice(0, 4)}</span><span className="muted">{wait(daysUntil(christmas()))}</span></div>
      <div className="cols">
        <section className="card"><Title icon="gift" a="Les" b="cadeaux" side="touchez pour avancer" />
          {all.map(x => { const set = (p: Partial<Gift>) => put('gifts', x.id, { who: x.who, idea: x.idea, amount: x.amount, step: x.step, n: x.n, ...p }); return (
            <div className="item" key={x.id}>
              <div className="row"><span className="grow">{x.who}<br /><span className="muted">{x.idea}</span></span><button className={x.step === 2 ? 'on' : x.step === 1 ? 'done' : ''} onClick={() => set({ step: (x.step + 1) % 3 })}>{STEPS[x.step]}</button><Del what={`cadeau pour ${x.who}`} onYes={() => remove('gifts', x.id)} /></div>
              <label className="muted">Budget €<input inputMode="decimal" value={x.amount} onChange={e => set({ amount: e.target.value })} /></label>
            </div>); })}
          <Add onSubmit={() => { if (!g.who.trim()) return; put('gifts', newId(), { who: g.who.trim(), idea: g.idea.trim(), amount: g.amount, step: 0, n: Date.now() }); setG({ who: '', idea: '', amount: '' }); }}>
            <input aria-label="Pour qui" placeholder="Pour qui" value={g.who} onChange={e => setG({ ...g, who: e.target.value })} />
            <input aria-label="Idée" placeholder="Idée" value={g.idea} onChange={e => setG({ ...g, idea: e.target.value })} />
            <input aria-label="Budget en euros" inputMode="decimal" placeholder="Budget €" value={g.amount} onChange={e => setG({ ...g, amount: e.target.value })} />
          </Add>
          <div className="row" style={{ marginTop: 12 }}><span className="grow">Budget prévu : <b>{sum(all)}</b></span><span>Déjà acheté : <b>{sum(all.filter(x => x.step > 0))}</b></span></div>
        </section>
        <div>
          <Todos which="xmas" a="Les" b="préparatifs" />
          <section className="card"><Title icon="plate" a="Menu du" b="réveillon" />
            <textarea aria-label="Menu du réveillon" rows={5} value={menu} onChange={e => put('settings', 'xmasmenu', { text: e.target.value })} />
          </section>
        </div>
      </div>
    </>
  );
}

const VIEWS = ['Anniversaires', 'Organiser une fête', 'Noël'];
export default function Events() {
  const [view, setView] = useState(VIEWS[0]);
  // family birthdays are added to the agenda the first time this page is opened
  useEffect(() => { members().forEach(m => { if (m.birth && !list('events').some(e => e.id === 'bday-m-' + m.id)) inAgenda('m-' + m.id, m.name, m.birth); }); }, []);
  const next = birthdays()[0], p = party(), invited = guests(), mine = gifts();
  const priced = mine.filter(x => num(x.amount) > 0), max = Math.max(1, ...priced.map(x => num(x.amount)));
  const open = (l: Todo[]) => l.filter(t => !t.done).length;
  return (
    <>
      <Hero img="/neige.jpg" />
      <div className="glance">
        <section className="card"><div className="kicker">En un coup d’œil</div><div className="figures">
          <div><b>{next ? (next.n === 0 ? '♡' : next.n + ' j') : '—'}</b>anniversaire{next ? ` de ${next.name}` : ''}</div>
          {p.date > '2000' && daysUntil(p.date) >= 0 && <div><b>{daysUntil(p.date)} j</b>{p.name || 'la fête'}</div>}
        </div></section>
        <section className="card"><div className="kicker">La fête</div>
          <div className="soon"><span>Invités confirmés</span><span className="muted">{invited.filter(g => g.ok).length} sur {invited.length}</span></div>
          <div className="soon"><span>Préparatifs</span><span className="muted">{open(todos('party'))} à faire</span></div>
          <div className="soon"><span>Liste de Noël</span><span className="muted">{open(todos('xmas'))} à faire</span></div>
        </section>
        <section className="card"><div className="kicker">Cadeaux de Noël · {euro(mine.reduce((s, x) => s + num(x.amount), 0))}</div>
          {priced.length === 0 && <p className="muted">Aucun budget noté.</p>}
          {priced.slice(0, 4).map(x => <div className="gauge" key={x.id}><div><span>{x.who}</span><span className="muted">{euro(num(x.amount))}</span></div><i style={{ width: num(x.amount) / max * 100 + '%' }} /></div>)}
        </section>
      </div>
      <div className="script">les jours de fête</div>
      <h1>Événements</h1>
      <div className="row">{VIEWS.map(v => <button key={v} className={view === v ? 'on' : ''} onClick={() => setView(v)}>{v}</button>)}</div>
      {view === VIEWS[0] && <Birthdays />}
      {view === VIEWS[1] && <PartyPlan />}
      {view === VIEWS[2] && <Christmas />}
    </>
  );
}
