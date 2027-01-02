import { useState } from 'react';
import { newId, put, remove } from './store';
import { addDays, eventsOn, fmt, holidayOn, iso, leaves, members, parse, slotsFor, type Event, type Member, type Slot } from './days';
import { Sheet } from './ui';
import { Hero } from './deco';
import WeekGrid from './WeekGrid';
import { calOn, message, removeCal, saveCal, span, useICloud, type CalEvent, type ICloud } from './icloud';

const DAYS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];

type Edit = { local: Event; apple?: CalEvent };

function EventForm({ value, apple, ical, close }: { value: Event; apple?: CalEvent; ical: ICloud; close: () => void }) {
  const writable = ical.calendars.filter(c => c.writable);
  const start = apple ? span(apple) : null;
  const [e, setE] = useState(value);
  const [endDate, setEndDate] = useState(start?.last ?? '');
  const [endTime, setEndTime] = useState(start?.endTime ?? '');
  const exists = !!apple || !!value.title;
  const remembered = localStorage.getItem('calendar');
  const [calendar, setCalendar] = useState(() => apple?.cal ?? (exists || !ical.connected ? '' : remembered !== null && (remembered === '' || writable.some(c => c.url === remembered)) ? remembered : writable[0]?.url ?? ''));
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const set = (p: Partial<Event>) => setE({ ...e, ...p });
  const readOnly = !!apple && !apple.editable;
  const run = async (action: () => Promise<void>) => { setBusy(true); setError(''); try { await action(); close(); } catch (x) { setError(message(x)); setBusy(false); } };
  const submit = () => {
    if (!e.title.trim()) return;
    const event = { title: e.title.trim(), date: e.date, time: e.time, endDate: endDate < e.date ? e.date : endDate, endTime: e.time ? endTime : '', repeat: e.repeat };
    if (apple) return run(() => saveCal({ event, href: apple.href, etag: apple.etag }));
    if (!exists) localStorage.setItem('calendar', calendar);
    if (calendar) return run(async () => { await saveCal({ event, calendar }); if (value.title) remove('events', value.id); });
    const { id, ...data } = e; put('events', id, data); close();
  };
  if (readOnly) return (
    <Sheet title={apple!.title} close={close}>
      <p>{fmt(parse(start!.first), { weekday: 'long', day: 'numeric', month: 'long' })}{start!.time && `, ${start!.time} à ${start!.endTime}`}</p>
      {apple!.place && <p>{apple!.place}</p>}
      <p className="muted">{ical.calendars.find(c => c.url === apple!.cal)?.name}. Répétition, invitation ou calendrier en lecture seule : la modification se fait dans l’app Calendrier.</p>
    </Sheet>
  );
  return (
    <Sheet title={exists ? 'Modifier' : 'Nouveau rendez-vous'} close={close}>
      <form onSubmit={x => { x.preventDefault(); submit(); }}>
        <input aria-label="Titre" placeholder="Titre" value={e.title} onChange={x => set({ title: x.target.value })} />
        <input aria-label="Date" type="date" value={e.date} onChange={x => x.target.value && set({ date: x.target.value })} />
        <input aria-label="Heure" type="time" value={e.time} onChange={x => set({ time: x.target.value })} />
        {writable.length > 0 && !apple && <select aria-label="Calendrier" value={calendar} onChange={x => setCalendar(x.target.value)}><option value="">Planner seulement</option>{writable.map(c => <option key={c.url} value={c.url}>{c.name}</option>)}</select>}
        {calendar ? <>
          {e.time && <label className="muted">Heure de fin<input type="time" value={endTime} onChange={x => setEndTime(x.target.value)} /></label>}
          <label className="muted">Date de fin<input type="date" min={e.date} value={endDate < e.date ? e.date : endDate} onChange={x => setEndDate(x.target.value)} /></label>
        </> : <select aria-label="Pour qui" value={e.who} onChange={x => set({ who: x.target.value })}><option value="">Toute la famille</option>{members().map(m => <option key={m.id}>{m.name}</option>)}</select>}
        {!apple && <select aria-label="Répétition" value={e.repeat} onChange={x => set({ repeat: x.target.value as Event['repeat'] })}><option value="">Une seule fois</option><option value="week">Chaque semaine</option><option value="month">Chaque mois</option><option value="year">Chaque année</option></select>}
        {error && <p className="alert">{error}</p>}
        <button className="go wide" type="submit" disabled={busy}>{busy ? 'Envoi…' : 'Enregistrer'}</button>
      </form>
      {exists && <button className="wide" disabled={busy} onClick={() => {
        if (!confirm(apple ? 'Supprimer ce rendez-vous du Calendrier Apple aussi ?' : value.repeat ? 'Supprimer ce rendez-vous et toutes ses répétitions ?' : 'Supprimer ce rendez-vous ?')) return;
        if (apple) run(() => removeCal(apple)); else { remove('events', value.id); close(); }
      }}>Supprimer</button>}
    </Sheet>
  );
}

function LeaveForm({ close }: { close: () => void }) {
  const family = members(), today = iso(new Date());
  const [who, setWho] = useState(family[0]?.id ?? ''), [label, setLabel] = useState('Vacances'), [from, setFrom] = useState(today), [to, setTo] = useState(today), [error, setError] = useState('');
  const past = leaves().filter(l => l.to >= today);
  const day = (x: string) => fmt(parse(x), { day: 'numeric', month: 'short' });
  return (
    <Sheet title="Vacances ou absence" close={close}>
      <p className="muted">L’emploi du temps habituel est remplacé pendant ces jours, puis revient tout seul.</p>
      <div className="row">{family.map(m => <button key={m.id} className={who === m.id ? 'on' : ''} aria-pressed={who === m.id} onClick={() => setWho(m.id)}>{m.name}</button>)}</div>
      <form onSubmit={e => { e.preventDefault(); if (!who || !from || to < from) return setError('La date de fin doit suivre la date de début.'); put('leaves', newId(), { who, label: label.trim() || 'Vacances', from, to }); close(); }}>
        <input aria-label="Motif" placeholder="Vacances, congé, maladie…" value={label} onChange={e => setLabel(e.target.value)} />
        <label className="muted">Du<input type="date" value={from} onChange={e => { setFrom(e.target.value); if (to < e.target.value) setTo(e.target.value); setError(''); }} /></label>
        <label className="muted">Au (inclus)<input type="date" min={from} value={to} onChange={e => { setTo(e.target.value); setError(''); }} /></label>
        {error && <p className="alert">{error}</p>}
        <button className="go wide" type="submit">Enregistrer</button>
      </form>
      {past.map(l => <div className="row" style={{ margin: 0 }} key={l.id}><span className="grow">{family.find(m => m.id === l.who)?.name} · {l.label}<br /><span className="muted">du {day(l.from)} au {day(l.to)}</span></span><button className="ghost" aria-label={`Supprimer ${l.label}`} onClick={() => remove('leaves', l.id)}>×</button></div>)}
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
  const [edit, setEdit] = useState<Edit | null>(null);
  const ical = useICloud(date);
  const open = (local: Event) => setEdit({ local });
  const openApple = (a: CalEvent) => { const s = span(a); setEdit({ apple: a, local: { id: a.id, title: a.title, date: s.first, time: s.time, who: '', repeat: '' } }); };
  const [who, setWho] = useState<Member | null>(null);
  const [away, setAway] = useState(false);
  const d = parse(date);
  const monday = addDays(d, -((d.getDay() + 6) % 7));
  const step = (n: number) => setDate(iso(view === 'month' ? new Date(d.getFullYear(), d.getMonth() + n, 1, 12) : addDays(d, n * (view === 'week' ? 7 : 1))));
  const title = view === 'month' ? fmt(d, { month: 'long', year: 'numeric' }) : view === 'week' ? 'Semaine du ' + fmt(monday, { day: 'numeric', month: 'long' }) : fmt(d, { weekday: 'long', day: 'numeric', month: 'long' });
  const first = new Date(d.getFullYear(), d.getMonth(), 1, 12);
  const blank = (first.getDay() + 6) % 7, count = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();

  const DayBlock = ({ day }: { day: string }) => {
    const ev = eventsOn(day), hol = holidayOn(day);
    return (
      <section className={day === iso(new Date()) ? 'card day now' : 'card day'}>
        <div className="num"><span>{fmt(parse(day), { weekday: 'short' })}</span><b>{parse(day).getDate()}</b></div>
        <div className="grow">
        <div className="row" style={{ marginBottom: 2, justifyContent: 'flex-end' }}>{hol && <span className="muted grow">Vacances</span>}
          <button className="ghost" aria-label="Ajouter un rendez-vous ce jour" onClick={() => open({ id: newId(), title: '', date: day, time: '', who: '', repeat: '' })}>+</button></div>
        {ev.map(e => <button key={e.id} className="event" onClick={() => open(e)}><b>{e.time || 'Jour'}</b> {e.title} <span className="muted">{e.who}</span></button>)}
        {calOn(ical.events, day).map(({ e, time }) => <button key={e.id} className="event" style={{ borderLeftColor: ical.calendars.find(c => c.url === e.cal)?.color }} onClick={() => openApple(e)}><b>{time || 'Jour'}</b> {e.title}</button>)}
        {members().map(m => slotsFor(m, day).map((s, i) => <div key={m.id + i} className="muted" style={{ display: 'flex', gap: 6, alignItems: 'center' }}><span className="dot" style={{ background: m.color }} />{m.name} · {s.s && `${s.s}–${s.e} `}{s.l}</div>))}
        </div>
      </section>
    );
  };

  return (
    <>
      <Hero img="/campagne.jpg" position="50% 60%" />
      <div className="script">mon agenda</div>
      <h1>{title}</h1>
      <div className="row">{(['day', 'week', 'month'] as const).map((v, i) => <button key={v} className={view === v ? 'on' : ''} onClick={() => setView(v)}>{['Jour', 'Semaine', 'Mois'][i]}</button>)}
        <button onClick={() => setDate(iso(new Date()))}>Aujourd’hui</button></div>
      <div className="row"><button aria-label="Précédent" onClick={() => step(-1)}>‹</button><span className="grow" /><button aria-label="Suivant" onClick={() => step(1)}>›</button></div>
      {ical.status && <p className="muted">{ical.status}</p>}
      {view === 'month' && <section className="card" style={{ padding: 10 }}><div className="month">
        {DAYS.map(x => <span key={x} className="muted">{x[0]}</span>)}
        {Array.from({ length: blank }, (_, i) => <span key={'b' + i} />)}
        {Array.from({ length: count }, (_, i) => { const day = iso(addDays(first, i)); return (
          <button key={day} className={day === iso(new Date()) ? 'on' : holidayOn(day) ? 'hol' : ''} onClick={() => { setDate(day); setView('day'); }}>{i + 1}<span style={{ fontSize: 9, lineHeight: '8px' }}>{eventsOn(day).length || calOn(ical.events, day).length ? '●' : ' '}</span></button>); })}
      </div></section>}
      {view === 'week' && members().length > 0 && <button className="wide" style={{ marginBottom: 10 }} onClick={() => setAway(true)}>Vacances ou absence de quelqu’un</button>}
      {view === 'week' && <WeekGrid monday={monday} ical={ical} open={open} openApple={openApple} openDay={day => { setDate(day); setView('day'); }} />}
      {view === 'day' && <DayBlock day={date} />}
      <button className="go wide" onClick={() => open({ id: newId(), title: '', date, time: '', who: '', repeat: '' })}>Ajouter un rendez-vous</button>
      <section className="card" style={{ marginTop: 14 }}><h2>Emplois <em>du temps</em></h2>
        {members().length === 0 && <p className="muted">Importez vos données dans Réglages.</p>}
        <div className="row">{members().map(m => <button key={m.id} onClick={() => setWho(m)}><span className="dot" style={{ background: m.color }} />{m.name}</button>)}</div>
        <p className="muted">Touchez un prénom pour modifier sa semaine habituelle.</p>
        {members().length > 0 && <button className="go wide" onClick={() => setAway(true)}>Vacances ou absence</button>}
      </section>
      {edit && <EventForm value={edit.local} apple={edit.apple} ical={ical} close={() => setEdit(null)} />}
      {away && <LeaveForm close={() => setAway(false)} />}
      {who && <ScheduleForm member={who} close={() => setWho(null)} />}
    </>
  );
}
