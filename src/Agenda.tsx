import { useState } from 'react';
import { newId, put, remove } from './store';
import { addDays, eventsOn, fmt, holidayOn, iso, members, parse, slotsFor, type Event, type Member, type Slot } from './days';
import { Sheet } from './ui';

const DAYS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];

function EventForm({ value, close }: { value: Event; close: () => void }) {
  const [e, setE] = useState(value);
  const set = (p: Partial<Event>) => setE({ ...e, ...p });
  return (
    <Sheet title={value.title ? 'Modifier' : 'Nouveau rendez-vous'} close={close}>
      <form onSubmit={x => { x.preventDefault(); if (!e.title.trim()) return; const { id, ...data } = e; put('events', id, data); close(); }}>
        <input aria-label="Titre" placeholder="Titre" value={e.title} onChange={x => set({ title: x.target.value })} />
        <input aria-label="Date" type="date" value={e.date} onChange={x => x.target.value && set({ date: x.target.value })} />
        <input aria-label="Heure" type="time" value={e.time} onChange={x => set({ time: x.target.value })} />
        <select aria-label="Pour qui" value={e.who} onChange={x => set({ who: x.target.value })}><option value="">Toute la famille</option>{members().map(m => <option key={m.id}>{m.name}</option>)}</select>
        <select aria-label="Répétition" value={e.repeat} onChange={x => set({ repeat: x.target.value as Event['repeat'] })}><option value="">Une seule fois</option><option value="week">Chaque semaine</option><option value="month">Chaque mois</option><option value="year">Chaque année</option></select>
        <button className="go wide" type="submit">Enregistrer</button>
      </form>
      {value.title && <button className="wide" onClick={() => { if (confirm(value.repeat ? 'Supprimer ce rendez-vous et toutes ses répétitions ?' : 'Supprimer ce rendez-vous ?')) { remove('events', value.id); close(); } }}>Supprimer</button>}
    </Sheet>
  );
}

function ScheduleForm({ member, close }: { member: Member; close: () => void }) {
  const [mode, setMode] = useState<'school' | 'holiday'>('school');
  const [m, setM] = useState(member);
  const setSlots = (day: string, slots: Slot[]) => { const next = { ...m, [mode]: { ...m[mode], [day]: slots } }; setM(next); const { id, ...data } = next; put('members', id, data); };
  return (
    <Sheet title={'Emploi du temps : ' + m.name} close={close}>
      <div className="row"><button className={mode === 'school' ? 'on' : ''} onClick={() => setMode('school')}>Période scolaire</button>
        {m.holidayRule !== 'same' && <button className={mode === 'holiday' ? 'on' : ''} onClick={() => setMode('holiday')}>Vacances</button>}</div>
      {m.holidayRule === 'nounou' && mode === 'holiday' && <p className="muted">Appliqué la première semaine de chaque vacances, et en juillet.</p>}
      {DAYS.map((name, i) => { const key = String((i + 1) % 7), slots = m[mode][key] ?? []; return (
        <div key={name}>
          <div className="row" style={{ marginBottom: 4 }}><h3 className="grow" style={{ margin: 0 }}>{name}</h3><button className="ghost" onClick={() => setSlots(key, [...slots, { s: '', e: '', l: '' }])}>+ Ajouter</button></div>
          {slots.map((s, j) => { const set = (p: Partial<Slot>) => setSlots(key, slots.map((x, k) => k === j ? { ...x, ...p } : x)); return (
            <div key={j} style={{ display: 'flex', gap: 4 }}>
              <input aria-label="Début" type="time" style={{ width: 100 }} value={s.s} onChange={x => set({ s: x.target.value })} />
              <input aria-label="Fin" type="time" style={{ width: 100 }} value={s.e} onChange={x => set({ e: x.target.value })} />
              <input aria-label="Activité" className="grow" placeholder="Activité" value={s.l} onChange={x => set({ l: x.target.value })} />
              <button className="ghost" aria-label="Retirer" onClick={() => setSlots(key, slots.filter((_, k) => k !== j))}>×</button>
            </div>); })}
        </div>); })}
    </Sheet>
  );
}

export default function Agenda() {
  const [view, setView] = useState<'day' | 'week' | 'month'>('week');
  const [date, setDate] = useState(iso(new Date()));
  const [edit, setEdit] = useState<Event | null>(null);
  const [who, setWho] = useState<Member | null>(null);
  const d = parse(date);
  const monday = addDays(d, -((d.getDay() + 6) % 7));
  const step = (n: number) => setDate(iso(view === 'month' ? new Date(d.getFullYear(), d.getMonth() + n, 1, 12) : addDays(d, n * (view === 'week' ? 7 : 1))));
  const title = view === 'month' ? fmt(d, { month: 'long', year: 'numeric' }) : view === 'week' ? 'Semaine du ' + fmt(monday, { day: 'numeric', month: 'long' }) : fmt(d, { weekday: 'long', day: 'numeric', month: 'long' });
  const first = new Date(d.getFullYear(), d.getMonth(), 1, 12);
  const blank = (first.getDay() + 6) % 7, count = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();

  const DayBlock = ({ day }: { day: string }) => {
    const ev = eventsOn(day), hol = holidayOn(day);
    return (
      <section className="card">
        <div className="row"><h3 className="grow" style={{ margin: 0 }}>{fmt(parse(day), { weekday: 'long', day: 'numeric' })}</h3>{hol && <span className="muted">Vacances</span>}
          <button className="ghost" aria-label="Ajouter un rendez-vous ce jour" onClick={() => setEdit({ id: newId(), title: '', date: day, time: '', who: '', repeat: '' })}>+</button></div>
        {ev.map(e => <button key={e.id} className="wide" style={{ justifyContent: 'flex-start', marginTop: 0, marginBottom: 6 }} onClick={() => setEdit(e)}><b>{e.time || 'Jour'}</b> {e.title} <span className="muted">{e.who}</span></button>)}
        {members().map(m => slotsFor(m, day).map((s, i) => <div key={m.id + i} className="muted" style={{ display: 'flex', gap: 6, alignItems: 'center' }}><span className="dot" style={{ background: m.color }} />{m.name} · {s.s && `${s.s}–${s.e} `}{s.l}</div>))}
      </section>
    );
  };

  return (
    <>
      <h1>Mon <em>agenda</em></h1>
      <div className="row">{(['day', 'week', 'month'] as const).map((v, i) => <button key={v} className={view === v ? 'on' : ''} onClick={() => setView(v)}>{['Jour', 'Semaine', 'Mois'][i]}</button>)}
        <button onClick={() => setDate(iso(new Date()))}>Aujourd’hui</button></div>
      <div className="row"><button aria-label="Précédent" onClick={() => step(-1)}>‹</button><h2 className="grow" style={{ textAlign: 'center', margin: 0 }}>{title}</h2><button aria-label="Suivant" onClick={() => step(1)}>›</button></div>
      {view === 'month' && <section className="card" style={{ padding: 10 }}><div className="month">
        {DAYS.map(x => <span key={x} className="muted">{x[0]}</span>)}
        {Array.from({ length: blank }, (_, i) => <span key={'b' + i} />)}
        {Array.from({ length: count }, (_, i) => { const day = iso(addDays(first, i)); return (
          <button key={day} className={day === iso(new Date()) ? 'on' : holidayOn(day) ? 'hol' : ''} onClick={() => { setDate(day); setView('day'); }}>{i + 1}<span style={{ fontSize: 9, lineHeight: '8px' }}>{eventsOn(day).length ? '●' : ' '}</span></button>); })}
      </div></section>}
      {view === 'week' && Array.from({ length: 7 }, (_, i) => <DayBlock key={i} day={iso(addDays(monday, i))} />)}
      {view === 'day' && <DayBlock day={date} />}
      <button className="go wide" onClick={() => setEdit({ id: newId(), title: '', date, time: '', who: '', repeat: '' })}>Ajouter un rendez-vous</button>
      <section className="card" style={{ marginTop: 14 }}><h2>Emplois <em>du temps</em></h2>
        {members().length === 0 && <p className="muted">Importez vos données dans Réglages.</p>}
        <div className="row">{members().map(m => <button key={m.id} onClick={() => setWho(m)}><span className="dot" style={{ background: m.color }} />{m.name}</button>)}</div>
      </section>
      {edit && <EventForm value={edit} close={() => setEdit(null)} />}
      {who && <ScheduleForm member={who} close={() => setWho(null)} />}
    </>
  );
}
