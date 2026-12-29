import { have } from './budget';
// Disneyland : un voyage tous les deux ans, une saison à chaque fois
import { useState } from 'react';
import { get, put } from './store';
import { iso, members, parse, fmt } from './days';

type Check = { text: string; done: boolean };
type Trip = { date: string; memo: string; plan: (Check & { m: number })[]; books: { name: string; hint: string; info: string; done: boolean }[];
  money: { name: string; value: string }[]; saved: string; days: string[][]; musts: Check[]; bag: Record<string, Check[]> };

export const TRIPS: Record<string, { label: string; season: string; date: string; month: string; sky: string; past?: boolean }> = {
  h26: { label: 'Halloween 2026', season: 'Halloween', date: '2026-10-01', month: 'octobre 2026', past: true, sky: 'linear-gradient(160deg,#2b1d1a,#7a4324)' },
  n28: { label: 'Noël 2028', season: 'Noël', date: '2028-11-01', month: 'novembre 2028', sky: 'linear-gradient(160deg,#17271f,#3f5a48 60%,#6d2f33)' },
  e30: { label: 'Été 2030', season: 'Été', date: '2030-08-01', month: 'août 2030', sky: 'linear-gradient(160deg,#25406a,#5d86a6 60%,#c9955f)' },
  p32: { label: 'Printemps 2032', season: 'Printemps', date: '2032-04-01', month: 'avril 2032', sky: 'linear-gradient(160deg,#46584a,#8d9c7c 55%,#c99a9a)' },
};
const OUTFIT: Record<string, string> = { 'Noël': 'Pulls de Noël, bonnets, gants', 'Été': 'Chapeaux, crème solaire, gourdes', 'Printemps': 'Vestes légères, k-way', 'Halloween': 'Déguisements' };
const checks = (l: string[]) => l.map(text => ({ text, done: false }));
const fresh = (season: string): Trip => ({
  date: '', memo: '', saved: '',
  plan: ([['Vérifier les dates avec les vacances scolaires', 12], ['Comparer les offres et réserver hôtel et billets', 10], ['Réserver le transport', 6], ['Réserver les restaurants dès l’ouverture', 2], ['Préparer les tenues : ' + OUTFIT[season].toLowerCase(), 1], ['Vérifier les pièces d’identité', 1], ['Faire les valises', 0]] as const).map(([text, m]) => ({ text, m, done: false })),
  books: [['Hôtel', 'Nom de l’hôtel, n° de réservation'], ['Billets', 'Type de billets, référence'], ['Transport', 'Train ou avion, horaires']].map(([name, hint]) => ({ name, hint, info: '', done: false })),
  money: ['Hôtel et billets', 'Transport', 'Repas', 'Souvenirs', 'Extras'].map(name => ({ name, value: '' })),
  days: [['Arrivée et installation'], ['Journée au parc'], ['Dernières attractions et retour']],
  musts: checks(['La parade', 'Le spectacle du soir', 'Une photo de famille', 'La saison : ' + season]),
  bag: {},
});
const startBag = (birth: string | undefined, date: string, season: string) => {
  const baby = birth && (parse(date).getTime() - parse(birth).getTime()) / 864e5 / 365.25 < 3;
  return checks([...(baby ? ['Poussette', 'Tenues de rechange', 'Doudou'] : ['Chaussures confortables', 'Vêtements de pluie', 'Pièce d’identité']), OUTFIT[season]]);
};
const num = (v: string) => parseFloat(String(v).replace(/[^0-9,.]/g, '').replace(',', '.')) || 0;
const euro = (n: number) => Math.round(n).toLocaleString('fr-FR') + ' €';
export const tripDate = (key: string) => get<Partial<Trip>>('disney', key, {}).date || TRIPS[key].date;
export const daysTo = (d: string) => Math.round((parse(d).getTime() - parse(iso(new Date())).getTime()) / 864e5);
export const nextTrip = () => Object.keys(TRIPS).find(k => !TRIPS[k].past && daysTo(tripDate(k)) >= 0) ?? 'p32';

function Checks({ list, set, when, placeholder, add }: { list: (Check & { m?: number })[]; set: (l: any[]) => void; when?: boolean; placeholder: string; add: (t: string) => void }) {
  const [t, setT] = useState('');
  return (
    <>
      {list.map((x, i) => <div className="line" key={i}><label className="grow check"><input type="checkbox" checked={x.done} onChange={() => set(list.map((y, k) => k === i ? { ...y, done: !y.done } : y))} /><span className={x.done ? 'struck' : ''}>{x.text}</span></label>
        {when && <span className="muted">{x.m ? x.m + ' mois avant' : 'la veille'}</span>}<button className="ghost" aria-label={`Supprimer ${x.text}`} onClick={() => confirm(`Supprimer « ${x.text} » ?`) && set(list.filter((_, k) => k !== i))}>×</button></div>)}
      <form className="inline" onSubmit={e => { e.preventDefault(); if (!t.trim()) return; add(t.trim()); setT(''); }}>
        <input aria-label={placeholder} placeholder={placeholder} value={t} onChange={e => setT(e.target.value)} /><button>Ajouter</button>
      </form>
    </>
  );
}

export default function Disney({ back }: { back: () => void }) {
  const [key, setKey] = useState(nextTrip), [day, setDay] = useState(0), [person, setPerson] = useState(''), [prog, setProg] = useState('');
  const T = TRIPS[key], base = fresh(T.season), d: Trip = { ...base, ...get<Partial<Trip>>('disney', key, {}) };
  const save = (p: Partial<Trip>) => put('disney', key, { ...d, ...p });
  const date = d.date || T.date, left = daysTo(date), dep = parse(date), now = new Date();
  const months = Math.max(0, (dep.getFullYear() - now.getFullYear()) * 12 + dep.getMonth() - now.getMonth());
  const family = members(), who = family.find(m => m.id === person) ?? family[0];
  const bag = who ? d.bag[who.id] ?? startBag(who.birth, date, T.season) : [];
  const saved = have('disney') || num(d.saved);
  const done = d.plan.filter(x => x.done).length, total = d.money.reduce((s, m) => s + num(m.value), 0), idx = Math.min(day, d.days.length - 1);
  const ageAt = (birth: string) => { const b = parse(birth); let a = dep.getFullYear() - b.getFullYear(); if (dep.getMonth() < b.getMonth() || (dep.getMonth() === b.getMonth() && dep.getDate() < b.getDate())) a--; return a; };
  return (
    <>
      <button onClick={back}>‹ Ma vie</button>
      <div className="script">Ma vie · Voyages</div>
      <h1>Notre <em>Disneyland</em></h1>
      <div className="row">{Object.entries(TRIPS).map(([k, t]) => <button key={k} className={k === key ? 'on' : ''} onClick={() => { setKey(k); setDay(0); }}>{t.label}{t.past ? ' ✓' : ''}</button>)}</div>
      <section className="sky-card" style={{ background: T.sky }}>
        <div className="kicker">{T.past ? 'Souvenirs' : 'Saison ' + T.season}</div>
        <b>{T.past ? '✓' : Math.max(0, left)}</b>
        <div>{T.past ? 'Nous y étions' : left > 1 ? 'jours avant le départ' : left === 1 ? 'jour avant le départ' : 'C’est le grand jour'}</div>
        <p>{T.past ? 'Octobre 2026' : d.date ? 'Départ le ' + fmt(dep, { day: 'numeric', month: 'long', year: 'numeric' }) : 'Prévu en ' + T.month}</p>
      </section>
      {T.past ? <section className="card"><h2>Nos <em>souvenirs</em></h2><textarea aria-label="Nos souvenirs" rows={7} placeholder="Nos moments préférés, ce qu’on refera, ce qu’on évitera…" value={d.memo} onChange={e => save({ memo: e.target.value })} /></section> : <div className="cols">
        <section className="card"><label className="muted">Date de départ<input type="date" value={date} onChange={e => { if (e.target.value > '2000') save({ date: e.target.value }); }} /></label>
          <p className="muted">{d.date ? 'Date enregistrée.' : 'Date exacte à choisir : je compte pour l’instant jusqu’au 1er du mois.'}</p></section>
        <section className="card"><h2>La <em>famille</em></h2>{family.filter(m => m.birth).map(m => { const a = ageAt(m.birth!); return <div className="line" key={m.id}><span className="grow">{m.name}, {a} ans</span><span className="muted">{a < 3 ? 'entrée gratuite' : a < 12 ? 'tarif enfant' : 'tarif adulte'}</span></div>; })}</section>
        <section className="card"><h2>Le <em>rétroplanning</em></h2><div className="progress"><i style={{ width: (d.plan.length ? done / d.plan.length * 100 : 0) + '%' }} /></div><p className="muted">{done} étape{done > 1 ? 's' : ''} sur {d.plan.length}</p>
          <Checks list={d.plan} set={plan => save({ plan })} when placeholder="Ajouter une étape" add={text => save({ plan: [...d.plan, { text, m: 1, done: false }] })} /></section>
        <section className="card"><h2>Nos <em>réservations</em></h2>{d.books.map((b, i) => { const set = (p: object) => save({ books: d.books.map((x, k) => k === i ? { ...x, ...p } : x) }); return <div className="item" key={b.name}>
          <label className="check"><input type="checkbox" checked={b.done} onChange={() => set({ done: !b.done })} />{b.name}</label><input aria-label={b.name} placeholder={b.hint} value={b.info} onChange={e => set({ info: e.target.value })} /></div>; })}</section>
        <section className="card"><h2>Le <em>budget</em></h2>
          {d.money.map((m, i) => <label className="muted" key={m.name}>{m.name}<input inputMode="decimal" placeholder="€" value={m.value} onChange={e => save({ money: d.money.map((x, k) => k === i ? { ...x, value: e.target.value } : x) })} /></label>)}
          {have('disney') > 0 ? <p className="muted">Déjà mis de côté (Budget › Épargne) : <b>{euro(have('disney'))}</b></p>
            : <label className="muted">Déjà mis de côté<input inputMode="decimal" placeholder="€" value={d.saved} onChange={e => save({ saved: e.target.value })} /></label>}
          <p className="serif" style={{ fontSize: 22 }}>Total prévu : {euro(total)}</p>
          <p className="muted">{total > saved && months > 0 ? `Il reste ${euro(total - saved)}, soit environ ${euro((total - saved) / months)} par mois.` : total ? 'Budget atteint.' : 'Notez vos montants : je calcule la somme à mettre de côté.'}</p></section>
        <section className="card"><h2>Jour <em>par jour</em></h2>
          <div className="row">{d.days.map((_, i) => <button key={i} className={idx === i ? 'on' : ''} onClick={() => setDay(i)}>Jour {i + 1}</button>)}<button onClick={() => { save({ days: [...d.days, []] }); setDay(d.days.length); }}>+ Jour</button></div>
          {d.days[idx].map((text, i) => <div className="line" key={i}><span className="grow">{text}</span><button className="ghost" aria-label={`Supprimer ${text}`} onClick={() => save({ days: d.days.map((l, k) => k === idx ? l.filter((_, j) => j !== i) : l) })}>×</button></div>)}
          <form className="inline" onSubmit={e => { e.preventDefault(); if (!prog.trim()) return; save({ days: d.days.map((l, k) => k === idx ? [...l, prog.trim()] : l) }); setProg(''); }}>
            <input aria-label="Au programme" placeholder="Parade, restaurant, spectacle…" value={prog} onChange={e => setProg(e.target.value)} /><button>Ajouter</button></form></section>
        <section className="card"><h2>Nos <em>incontournables</em></h2><Checks list={d.musts} set={musts => save({ musts })} placeholder="Une attraction, un souvenir…" add={text => save({ musts: [...d.musts, { text, done: false }] })} /></section>
        {who && <section className="card"><h2>La <em>valise</em></h2><div className="row">{family.map(m => <button key={m.id} className={m.id === who.id ? 'on' : ''} onClick={() => setPerson(m.id)}>{m.name}</button>)}</div>
          <Checks key={who.id + key} list={bag} set={l => save({ bag: { ...d.bag, [who.id]: l } })} placeholder="Ajouter à la valise" add={text => save({ bag: { ...d.bag, [who.id]: [...bag, { text, done: false }] } })} /></section>}
      </div>}
    </>
  );
}
