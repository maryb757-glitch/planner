// Santé : les traitements sont les mêmes que les vitamines de l'accueil (aucune double saisie)
import { useState, type ReactNode } from 'react';
import { get, list, newId, put, remove } from './store';
import { addDays, fmt, iso, members, parse } from './days';
import { Hero, Title } from './deco';

type Treat = { name: string; who?: string; kind?: string; when?: string };
type Measure = { kid: string; date: string; size: number | ''; weight: number | '' };
type Vaccine = { kid: string; name: string; date: string; ok: boolean };
type Refund = { label: string; who: string; date: string; paid: number; secu: string; mut: string; budget?: boolean; payers?: string[] };
type Appt = { what: string; who: string; last: string; next: string };
type Pit = { ml: number; d: string; t: number };
type Bag = { d: string; ml: number; lim: string };

// first names come from the family data, never from the code
const nameOf = (id: string, other: string) => members().find(m => m.id === id)?.name ?? other;
const kids = () => [['salome', nameOf('salome', 'La grande')], ['rachel', nameOf('rachel', 'La petite')]];
const people = () => [...kids().map(k => k[1]), 'Moi', nameOf('paul', 'Papa')];
const num = (v: unknown) => Number(String(v).replace(',', '.')) || 0;
const fr = (d: string) => d ? d.split('-').reverse().join('/') : 'à noter';
const euros = (n: number) => n.toLocaleString('fr-FR', { maximumFractionDigits: 2 }) + ' €';
const rest = (r: Refund) => Math.max(0, r.paid - num(r.secu) - num(r.mut));
const age = (birth: string) => {
  const b = parse(birth), n = new Date();
  const months = (n.getFullYear() - b.getFullYear()) * 12 + n.getMonth() - b.getMonth() - (n.getDate() < b.getDate() ? 1 : 0);
  return months < 24 ? `${months} mois` : `${Math.floor(months / 12)} ans`;
};
const Del = ({ what, col, id, also }: { what: string; col: string; id: string; also?: () => void }) =>
  <button className="ghost" aria-label={`Supprimer ${what}`} onClick={() => { if (confirm(`Supprimer « ${what} » ?`)) { remove(col, id); also?.(); } }}>×</button>;
const WhoSelect = ({ value, set }: { value: string; set: (v: string) => void }) =>
  <select aria-label="Pour qui" value={value} onChange={e => set(e.target.value)}>{people().map(w => <option key={w}>{w}</option>)}</select>;
const Add = ({ onSubmit, children }: { onSubmit: () => void; children: ReactNode }) =>
  <form style={{ marginTop: 10 }} onSubmit={e => { e.preventDefault(); onSubmit(); }}>{children}<button className="go wide">Ajouter</button></form>;

function Curve({ values, label }: { values: number[]; label: string }) {
  if (values.length < 2) return null;
  const lo = Math.min(...values), hi = Math.max(...values);
  const pts = values.map((v, i) => `${10 + i * 180 / (values.length - 1)},${hi === lo ? 40 : 68 - (v - lo) * 56 / (hi - lo)}`).join(' ');
  return <svg viewBox="0 0 200 80" role="img" aria-label={`Courbe ${label}`} style={{ width: '100%', height: 70 }}><polyline points={pts} fill="none" stroke="#52624F" strokeWidth="2" strokeLinejoin="round" /></svg>;
}

function Book() {
  const [kid, setKid] = useState('salome');
  const [m, setM] = useState({ date: '', size: '', weight: '' }), [v, setV] = useState({ name: '', date: '' });
  const birth = members().find(x => x.id === kid)?.birth;
  const measures = list<Measure>('measures').filter(x => x.kid === kid).sort((a, b) => a.date.localeCompare(b.date));
  const vaccines = list<Vaccine>('vaccines').filter(x => x.kid === kid).sort((a, b) => a.date.localeCompare(b.date));
  const card = get<Record<string, string>>('health', kid, {});
  const last = (k: 'size' | 'weight', u: string) => { const x = measures.filter(o => num(o[k]) > 0).pop(); return x ? String(x[k]).replace('.', ',') + ' ' + u : '—'; };
  return (
    <>
      <div className="row">{kids().map(([id, n]) => <button key={id} className={kid === id ? 'on' : ''} onClick={() => setKid(id)}>{n}</button>)}</div>
      {birth && <p className="muted">née le {fr(birth)} · {age(birth)}</p>}
      <div className="cols">
        <section className="card"><Title icon="growth" a="La" b="croissance" side="taille et poids" />
          <div className="figures"><div><b>{last('size', 'cm')}</b>Taille</div><div><b>{last('weight', 'kg')}</b>Poids</div></div>
          <Curve values={measures.map(x => num(x.size)).filter(Boolean)} label="de la taille" />
          <Curve values={measures.map(x => num(x.weight)).filter(Boolean)} label="du poids" />
          {measures.length === 0 && <p className="muted">Aucune mesure pour le moment.</p>}
          {[...measures].reverse().map(x => <div className="line" key={x.id}><span className="grow">{fr(x.date)}</span><span>{x.size ? x.size + ' cm' : '—'}</span><span>{x.weight ? String(x.weight).replace('.', ',') + ' kg' : '—'}</span><Del what={'mesure du ' + fr(x.date)} col="measures" id={x.id} /></div>)}
          <Add onSubmit={() => { if (!m.date || !(num(m.size) || num(m.weight))) return; put('measures', newId(), { kid, date: m.date, size: num(m.size) || '', weight: num(m.weight) || '' }); setM({ date: '', size: '', weight: '' }); }}>
            <label className="muted">Date<input type="date" value={m.date} onChange={e => setM({ ...m, date: e.target.value })} /></label>
            <input aria-label="Taille (cm)" inputMode="decimal" placeholder="Taille (cm)" value={m.size} onChange={e => setM({ ...m, size: e.target.value })} />
            <input aria-label="Poids (kg)" inputMode="decimal" placeholder="Poids (kg)" value={m.weight} onChange={e => setM({ ...m, weight: e.target.value })} />
          </Add>
        </section>
        <section className="card"><Title icon="pill" a="Les" b="vaccins" side="et rappels" />
          {vaccines.length === 0 && <p className="muted">Reportez ici les vaccins du carnet.</p>}
          {vaccines.map(x => <div className="line" key={x.id}><span className="grow">{x.name}<br /><span className="muted">{x.date ? (x.ok ? 'fait le ' : 'prévu le ') + fr(x.date) : 'date à noter'}</span></span>
            <button className={x.ok ? 'done' : ''} onClick={() => { const { id, ...data } = x; put('vaccines', id, { ...data, ok: !x.ok }); }}>{x.ok ? 'Fait' : 'À faire'}</button><Del what={x.name} col="vaccines" id={x.id} /></div>)}
          <Add onSubmit={() => { if (!v.name.trim()) return; put('vaccines', newId(), { kid, name: v.name.trim(), date: v.date, ok: false }); setV({ name: '', date: '' }); }}>
            <input aria-label="Vaccin" placeholder="Vaccin" value={v.name} onChange={e => setV({ ...v, name: e.target.value })} />
            <label className="muted">Date ou rappel<input type="date" value={v.date} onChange={e => setV({ ...v, date: e.target.value })} /></label>
          </Add>
        </section>
        <section className="card"><Title icon="heart" a="Fiche" b="santé" />
          {[['doctor', 'Médecin ou pédiatre'], ['allergy', 'Allergies'], ['blood', 'Groupe sanguin'], ['note', 'Notes']].map(([k, n]) =>
            <label key={k} className="muted">{n}<input value={card[k] ?? ''} onChange={e => put('health', kid, { ...card, [k]: e.target.value })} /></label>)}
        </section>
      </div>
    </>
  );
}

function Treatments() {
  const [t, setT] = useState({ name: '', who: 'Moi', kind: 'Complément', when: '' });
  const today = iso(new Date());
  const all = list<Treat>('vitamins').sort((a, b) => a.name.localeCompare(b.name));
  const day = (d: string) => get<{ water: number; taken?: string[] }>('days', d, { water: 0 });
  const taken = day(today).taken ?? [];
  const week = Array.from({ length: 7 }, (_, i) => addDays(new Date(), i - 6));
  return (
    <div className="cols">
      <section className="card"><Title icon="pill" a="Pris" b="aujourd’hui" side="cochez ce qui est pris" />
        {all.length === 0 && <p className="muted">Ajoutez un traitement ou un complément : il apparaîtra aussi sur l’accueil.</p>}
        {all.map(x => <div className="line" key={x.id}><label className="grow" style={{ display: 'flex', gap: 10, alignItems: 'center', minHeight: 44 }}>
          <input type="checkbox" checked={taken.includes(x.id)} onChange={() => put('days', today, { ...day(today), taken: taken.includes(x.id) ? taken.filter(i => i !== x.id) : [...taken, x.id] })} />
          <span>{x.name}<br /><span className="muted">{[x.who, x.kind, x.when].filter(Boolean).join(' · ')}</span></span></label><Del what={x.name} col="vitamins" id={x.id} /></div>)}
        {all.length > 0 && all.every(x => taken.includes(x.id)) && <p className="serif" style={{ textAlign: 'center', fontSize: 20 }}>Tout est en ordre</p>}
        <Add onSubmit={() => { if (!t.name.trim()) return; put('vitamins', newId(), { ...t, name: t.name.trim() }); setT({ ...t, name: '', when: '' }); }}>
          <input aria-label="Nom" placeholder="Nom" value={t.name} onChange={e => setT({ ...t, name: e.target.value })} />
          <WhoSelect value={t.who} set={who => setT({ ...t, who })} />
          <select aria-label="Type" value={t.kind} onChange={e => setT({ ...t, kind: e.target.value })}><option>Complément</option><option>Traitement</option></select>
          <input aria-label="Moment et posologie" placeholder="Moment et posologie" value={t.when} onChange={e => setT({ ...t, when: e.target.value })} />
        </Add>
      </section>
      {all.length > 0 && <section className="card"><Title icon="calendar" a="La" b="semaine" />
        {all.map(x => { const done = week.map(d => (day(iso(d)).taken ?? []).includes(x.id)); return (
          <div key={x.id} style={{ marginBottom: 12 }}><div>{x.name}{x.who && ` · ${x.who}`} <span className="muted">{done.filter(Boolean).length} sur 7</span></div>
            <div className="week-dots">{week.map((d, i) => <span key={i}><i className={done[i] ? 'full' : ''} />{fmt(d, { weekday: 'narrow' })}</span>)}</div></div>); })}
      </section>}
    </div>
  );
}

function Refunds() {
  const [r, setR] = useState({ label: '', who: kids()[0][1], date: '', paid: '' });
  const all = list<Refund>('refunds').sort((a, b) => b.date.localeCompare(a.date));
  const sum = (f: (x: Refund) => number) => euros(all.reduce((s, x) => s + f(x), 0));
  return (
    <>
      <div className="totals">{[['Payé', sum(x => x.paid)], ['Remboursé', sum(x => num(x.secu) + num(x.mut))], ['Reste à charge', sum(rest)]].map(([n, v]) => <div key={n} className="card"><div className="muted">{n}</div><div className="serif">{v}</div></div>)}</div>
      <section className="card"><Title icon="wallet" a="Mes" b="remboursements" />
        {all.map(x => { const set = (p: Partial<Refund>) => { const { id, ...data } = x; put('refunds', id, { ...data, ...p }); }; return (
          <div key={x.id} style={{ borderBottom: '1px solid #eee4d2', padding: '8px 0' }}>
            <div className="row" style={{ marginBottom: 4 }}><span className="grow">{x.label}<br /><span className="muted">{x.who} · {fr(x.date)} · payé {euros(x.paid)}</span></span><Del what={x.label} col="refunds" id={x.id} /></div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <label className="muted grow">CPAM €<input inputMode="decimal" disabled={!!get('bmove', `ref-${x.id}-secu`, null)} value={x.secu} onChange={e => set({ secu: e.target.value })} /></label>
              <label className="muted grow">Mutuelle €<input inputMode="decimal" disabled={!!get('bmove', `ref-${x.id}-mut`, null)} value={x.mut} onChange={e => set({ mut: e.target.value })} /></label>
              <span className="muted" style={{ textAlign: 'right' }}>Reste<br /><b className="serif" style={{ fontSize: 20 }}>{euros(rest(x))}</b></span>
            </div>
          </div>); })}
        <Add onSubmit={() => { if (!r.label.trim() || !num(r.paid)) return; put('refunds', newId(), { label: r.label.trim(), who: r.who, date: r.date || iso(new Date()), paid: num(r.paid), secu: '', mut: '' }); setR({ ...r, label: '', date: '', paid: '' }); }}>
          <input aria-label="Soin" placeholder="Soin" value={r.label} onChange={e => setR({ ...r, label: e.target.value })} />
          <WhoSelect value={r.who} set={who => setR({ ...r, who })} />
          <label className="muted">Date<input type="date" value={r.date} onChange={e => setR({ ...r, date: e.target.value })} /></label>
          <input aria-label="Payé en euros" inputMode="decimal" placeholder="Payé €" value={r.paid} onChange={e => setR({ ...r, paid: e.target.value })} />
        </Add>
      </section>
    </>
  );
}

/** an appointment with a date is also an event of the agenda, under the same identifier */
function saveAppt(id: string, a: Appt) {
  put('appts', id, a);
  if (a.next) put('events', 'appt-' + id, { title: `${a.what} · ${a.who}`, date: a.next, time: '', who: a.who === 'Moi' ? nameOf('marie', 'Moi') : a.who, repeat: '' });
}
function Appointments() {
  const [a, setA] = useState({ what: '', who: kids()[0][1] });
  const today = iso(new Date());
  const all = list<Appt>('appts').sort((x, y) => (x.next || '9').localeCompare(y.next || '9'));
  return (
    <section className="card"><Title icon="calendar" a="Rendez-vous" b="annuels" side="la date va dans l’agenda" />
      {all.map(x => { const { id, ...data } = x, coming = x.next >= today && !!x.next; return (
        <div key={id} style={{ borderBottom: '1px solid #eee4d2', padding: '8px 0' }}>
          <div className="row" style={{ marginBottom: 4 }}><span className="grow">{x.what}<br /><span className="muted">{x.who} · dernier : {fr(x.last || (x.next && x.next < today ? x.next : ''))}</span></span>
            <span className={coming ? 'tag done' : 'tag'}>{coming ? 'Prévu' : 'À prendre'}</span><Del what={x.what} col="appts" id={id} also={() => remove('events', 'appt-' + id)} /></div>
          <label className="muted">Prochain<input type="date" value={x.next} onChange={e => { const next = e.target.value; if (!next) remove('events', 'appt-' + id); saveAppt(id, { ...data, last: x.next > '2000' && x.next < today ? x.next : x.last, next }); }} /></label>
        </div>); })}
      {all.length === 0 && <div className="row">{[['Dentiste', kids()[0][1]], ['Pédiatre', kids()[1][1]], ['Médecin traitant', 'Moi']].map(([what, who]) =>
        <button key={what} onClick={() => put('appts', newId(), { what, who, last: '', next: '' })}>+ {what} · {who}</button>)}</div>}
      <Add onSubmit={() => { if (!a.what.trim()) return; put('appts', newId(), { what: a.what.trim(), who: a.who, last: '', next: '' }); setA({ ...a, what: '' }); }}>
        <input aria-label="Rendez-vous" placeholder="Ex. : Dentiste, Pédiatre" value={a.what} onChange={e => setA({ ...a, what: e.target.value })} />
        <WhoSelect value={a.who} set={who => setA({ ...a, who })} />
      </Add>
    </section>
  );
}

function Milk() {
  const today = iso(new Date());
  const [amount, setAmount] = useState(''), [sep, setSep] = useState(false);
  const [bag, setBag] = useState({ d: '', ml: '', lim: '' });
  const pit = list<Pit>('pit').sort((a, b) => a.t - b.t);
  const total = pit.reduce((s, x) => s + x.ml, 0);
  const bags = list<Bag>('milk').sort((a, b) => a.lim.localeCompare(b.lim));
  const plus = (d: string, months: number, days: number) => { const x = parse(d), dom = x.getDate(); x.setDate(1); x.setMonth(x.getMonth() + months); x.setDate(Math.min(dom, new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate()) + days); return iso(x); };
  const months = sep ? 6 : 4;
  const add = (ml: number) => { if (ml > 0) { put('pit', newId(), { ml, d: today, t: Date.now() }); setAmount(''); } };
  /** takes the oldest milk first ; an empty amount means the whole jug */
  const take = () => {
    const wanted = Math.min(total, num(amount) || total);
    let n = wanted;
    for (const x of pit) { if (n <= 0) break; const k = Math.min(n, x.ml); n -= k; if (x.ml === k) remove('pit', x.id); else put('pit', x.id, { ml: x.ml - k, d: x.d, t: x.t }); }
    setAmount('');
    return { ml: wanted, d: pit[0]?.d ?? today };
  };
  return (
    <div className="cols">
      <section className="card"><Title icon="drop" a="Au" b="frigo" />
        <div style={{ display: 'flex', alignItems: 'center', gap: 18, marginBottom: 10 }}>
          <div className="carafe milk" aria-hidden="true"><i /><div><span style={{ height: Math.min(100, total / 6) + '%' }} /></div></div>
          <div className="grow"><div className="serif" style={{ fontSize: 40 }}>{total} ml</div><p className="muted">{pit[0] ? 'À consommer avant le ' + fr(plus(pit[0].d, 0, 3)) : 'Le pichet est vide.'}</p></div>
        </div>
        <div className="muted">Ajouter un tirage</div>
        <div className="row">{[30, 60, 90, 120].map(n => <button key={n} onClick={() => add(n)}>+ {n} ml</button>)}</div>
        <label className="muted">Quantité précise en ml (vide = tout le pichet)<input inputMode="numeric" value={amount} onChange={e => setAmount(e.target.value)} /></label>
        <div className="row"><button className="go" onClick={() => add(num(amount))}>Ajouter</button>
          <button disabled={!total} onClick={() => { const r = take(); put('milk', newId(), { d: r.d, ml: r.ml, lim: plus(r.d, months, 0) }); }}>Mettre en sachet</button>
          <button disabled={!total} onClick={() => take()}>Donné</button>
          <button disabled={!total} onClick={() => remove('pit', pit[pit.length - 1].id)}>Annuler le dernier</button></div>
      </section>
      <section className="card"><Title icon="snow" a="Au" b="congélateur" side={`${bags.length} sachet${bags.length > 1 ? 's' : ''} · ${bags.reduce((s, b) => s + b.ml, 0)} ml`} />
        <div className="row"><button className={sep ? '' : 'on'} onClick={() => setSep(false)}>Compartiment du frigo · 4 mois</button><button className={sep ? 'on' : ''} onClick={() => setSep(true)}>Congélateur séparé · 6 mois</button></div>
        {bags.length === 0 && <p className="muted">Aucun sachet.</p>}
        {bags.map((b, i) => { const late = b.lim < today, soon = !late && b.lim <= plus(today, 0, 14); return (
          <div key={b.id} className={late ? 'bag late' : soon ? 'bag soonish' : 'bag'}><span className="grow">{b.ml} ml · tiré le {fr(b.d)}<br /><span className="muted">{late ? 'Date dépassée : à jeter' : 'Avant le ' + fr(b.lim) + (i === 0 ? ' · à utiliser en premier' : '')}</span></span>
            <button onClick={() => confirm('Retirer ce sachet du stock ?') && remove('milk', b.id)}>Utilisé</button></div>); })}
        <Add onSubmit={() => { const ml = num(bag.ml); if (ml <= 0) return; const d = bag.d || today; put('milk', newId(), { d, ml, lim: bag.lim || plus(d, months, 0) }); setBag({ d: '', ml: '', lim: '' }); }}>
          <label className="muted">Tiré le<input type="date" value={bag.d} onChange={e => setBag({ ...bag, d: e.target.value })} /></label>
          <label className="muted">Quantité (ml)<input inputMode="numeric" value={bag.ml} onChange={e => setBag({ ...bag, ml: e.target.value })} /></label>
          <label className="muted">À consommer avant<input type="date" value={bag.lim} onChange={e => setBag({ ...bag, lim: e.target.value })} /></label>
        </Add>
        <p className="muted">Repères La Leche League France (bébé né à terme et en bonne santé) : frigo à 4 °C, 72 h idéalement, 8 jours acceptable ; congélateur à -18 °C, 3 à 4 mois dans le compartiment du frigo, 6 à 12 mois dans un congélateur séparé. Lait décongelé : 24 h au frigo, sans recongeler. Refroidissez un tirage avant de le verser dans le pichet.</p>
      </section>
    </div>
  );
}

const VIEWS = ['Carnets', 'Traitements', 'Remboursements', 'Rendez-vous', 'Lait'];
export default function Health() {
  const [view, setView] = useState('Carnets');
  const today = iso(new Date());
  const toBook = list<Appt>('appts').filter(a => !a.next || a.next < today).slice(0, 4);
  const owed = list<Refund>('refunds').reduce((s, r) => s + rest(r), 0);
  return (
    <>
      <Hero img="/lavande.jpg" />
      <div className="glance">
        <section className="card"><div className="kicker">En un coup d’œil</div><div className="figures">{kids().map(([id, n]) => { const b = members().find(x => x.id === id)?.birth; return <div key={id}><b>{b ? age(b) : '—'}</b>{n}</div>; })}</div></section>
        <section className="card"><div className="kicker">Rendez-vous à fixer</div>{toBook.length ? toBook.map(a => <div className="soon" key={a.id}><span>{a.what}</span><span className="muted">{a.who}</span></div>) : <p className="muted">Rien à fixer.</p>}</section>
        <section className="card"><div className="kicker">Reste à charge</div><div className="figures"><div><b>{euros(owed)}</b>à ce jour</div></div></section>
      </div>
      <div className="script">prendre soin</div>
      <h1>Santé</h1>
      <div className="row">{VIEWS.map(v => <button key={v} className={view === v ? 'on' : ''} onClick={() => setView(v)}>{v}</button>)}</div>
      {view === 'Carnets' && <Book />}
      {view === 'Traitements' && <Treatments />}
      {view === 'Remboursements' && <Refunds />}
      {view === 'Rendez-vous' && <Appointments />}
      {view === 'Lait' && <Milk />}
    </>
  );
}
