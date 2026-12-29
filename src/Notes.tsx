// Notes : capture rapide, puis chaque idée rejoint sa rubrique sans être recopiée
import { useState } from 'react';
import { list, newId, put, remove } from './store';
import { fmt, iso, parse } from './days';
import { Hero } from './deco';

type Note = { text: string; to: string; date: string; ref?: { col: string; id: string }; n: number };
const DEST = ['Note', 'Agenda', 'Événements', 'Ma vie', 'Maison'];
const WHERE: Record<string, string> = { Agenda: 'dans l’Agenda', 'Événements': 'dans Événements, idées cadeaux', 'Ma vie': 'dans Ma vie, wishlist', Maison: 'dans Maison, à faire et à acheter' };
const guess = (t: string) => /cadeau|anniversaire|no[eë]l/i.test(t) ? 'Événements' : /rendez|rdv|appeler|rappeler|dentiste|\b\d{1,2} ?h\b|demain|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche/i.test(t) ? 'Agenda'
  : /envie|j[’']aimerais|je voudrais|r[eê]ve/i.test(t) ? 'Ma vie' : /acheter|rideau|peinture|m[eé]nage|lessive|d[eé]co/i.test(t) ? 'Maison' : '';

/** creates the item in its section and remembers where, so it can be taken back */
function file(id: string, note: Note, to: string, date: string) {
  const ref = to === 'Agenda' ? { col: 'events', id: 'note-' + id } : to === 'Événements' ? { col: 'gifts', id: 'note-' + id }
    : to === 'Ma vie' ? { col: 'wishes', id: 'note-' + id } : to === 'Maison' ? { col: 'todos', id: 'note-' + id } : undefined;
  const t = note.text;
  if (to === 'Agenda') put('events', ref!.id, { title: t, date: date || iso(new Date()), time: '', who: '', repeat: '' });
  if (to === 'Événements') put('gifts', ref!.id, { who: 'À préciser', idea: t, amount: '', step: 0, n: Date.now() });
  if (to === 'Ma vie') put('wishes', ref!.id, { name: t, kind: 'À vivre', step: 0, img: '', n: Date.now() });
  if (to === 'Maison') put('todos', ref!.id, { list: 'house', what: t, done: false, n: Date.now() });
  put('notes', id, { ...note, to, ref });
}

export default function Notes() {
  const [draft, setDraft] = useState(''), [dest, setDest] = useState(''), [date, setDate] = useState(''), [q, setQ] = useState(''), [view, setView] = useState('Mon tableau'), [said, setSaid] = useState('');
  const all = list<Note>('notes').sort((a, b) => b.n - a.n);
  const board = all.filter(x => x.to === 'Note' && x.text.toLowerCase().includes(q.trim().toLowerCase()));
  const inbox = all.filter(x => !x.to), filed = all.filter(x => x.to && x.to !== 'Note');
  const sugg = guess(draft), chosen = dest || sugg || 'Note';
  const capture = () => {
    const text = draft.trim(); if (!text) return;
    const id = newId(), note: Note = { text, to: '', date: iso(new Date()), n: Date.now() };
    if (chosen === 'À trier') put('notes', id, note); else file(id, note, chosen, date);
    setSaid(chosen === 'Note' ? 'Épinglée ✓' : chosen === 'À trier' ? 'Sur le plateau ✓' : 'Rangée ✓'); setDraft(''); setDest(''); setDate('');
  };
  const name = (d: string) => d === 'Note' ? 'Mon tableau' : d;
  return (
    <>
      <Hero img="/bureau.jpg" />
      <div className="script">ne rien oublier</div>
      <h1>Notes</h1>
      <section className="card">
        <div className="kicker">Capture rapide</div>
        <textarea aria-label="Qu’avez-vous en tête ?" placeholder="Qu’avez-vous en tête ?" rows={3} value={draft} onChange={e => { setDraft(e.target.value); setSaid(''); }} />
        <p className="muted">{!draft.trim() ? 'Écrivez, choisissez où la ranger, déposez.' : dest ? 'Sera rangée là où vous l’avez choisi.' : sugg ? `Suggestion : ${sugg}. Vous pouvez changer.` : 'Gardée sur votre tableau, sauf autre choix.'}</p>
        <div className="row">{[...DEST, 'À trier'].map(d => <button key={d} className={(draft.trim() || dest) && chosen === d ? 'on' : ''} onClick={() => setDest(d)}>{name(d)}</button>)}</div>
        {chosen === 'Agenda' && draft.trim() && <label className="muted">Date dans l’agenda<input type="date" value={date || iso(new Date())} onChange={e => setDate(e.target.value)} /></label>}
        <button className="go wide" onClick={capture}>Déposer</button>
        {said && <p role="status" className="muted">{said}</p>}
      </section>
      <div className="row">{['Mon tableau', 'À trier', 'Rangées'].map(v => <button key={v} className={view === v ? 'on' : ''} onClick={() => setView(v)}>{v}{v === 'À trier' && inbox.length ? ' · ' + inbox.length : ''}</button>)}</div>
      {view === 'Mon tableau' && <>
        <input type="search" aria-label="Rechercher une note" placeholder="Rechercher dans mes notes…" value={q} onChange={e => setQ(e.target.value)} />
        <div className="cork">{board.length === 0 && <p>Rien d’épinglé ici.</p>}
          {board.map(({ id, ...n }) => <div className="pin" key={id}><textarea aria-label="Texte de la note" value={n.text} onChange={e => put('notes', id, { ...n, text: e.target.value })} />
            <div><span className="muted">{fmt(parse(n.date), { day: 'numeric', month: 'short' })}</span><button className="ghost" aria-label="Supprimer la note" onClick={() => confirm('Supprimer cette note ?') && remove('notes', id)}>×</button></div></div>)}</div></>}
      {view === 'À trier' && <>{inbox.length === 0 && <p className="muted">Le plateau est vide. Tout est à sa place.</p>}
        {inbox.map(({ id, ...n }) => <section className="card" key={id}><div className="row" style={{ margin: 0 }}><span className="grow">{n.text}</span><button className="ghost" aria-label="Supprimer" onClick={() => remove('notes', id)}>×</button></div>
          <p className="muted">Ranger dans…</p><div className="row">{DEST.map(d => <button key={d} className={guess(n.text) === d ? 'on' : ''} onClick={() => file(id, n, d, '')}>{name(d)}</button>)}</div></section>)}</>}
      {view === 'Rangées' && <section className="card">{filed.length === 0 && <p className="muted">Aucune idée rangée pour le moment.</p>}
        {filed.map(({ id, ...n }) => <div className="line" key={id}><span className="grow">{n.text}<br /><span className="muted">Rangée {WHERE[n.to]}</span></span>
          <button onClick={() => { if (n.ref) remove(n.ref.col, n.ref.id); put('notes', id, { ...n, to: '', ref: undefined }); }}>Reprendre</button></div>)}</section>}
    </>
  );
}
