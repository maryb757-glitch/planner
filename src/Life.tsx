// Ma vie : le verger des objectifs, les projets, les voyages (dont Disneyland) et la wishlist
import { useState, type ReactNode } from 'react';
import { get, list, newId, put, remove } from './store';
import { iso, parse, fmt } from './days';
import { Hero } from './deco';
import { PhotoButton } from './ui';
import Disney, { TRIPS, daysTo, nextTrip, tripDate } from './Disney';

type Goal = { name: string; done: number; target: number; unit: string; books: boolean; n: number };
type Check = { what: string; done: boolean };
type Project = { name: string; date: string; st: string; tasks: Check[]; n: number };
type Journey = { name: string; date: string; bag: Check[]; img: string; n: number };
type Wish = { name: string; kind: string; step: number; img: string; n: number };
type Item<T> = T & { id: string };

const STAGES = ['Jeune pousse', 'Il prend racine', 'Il s’étoffe', 'Presque mûr', 'Récolte !'];
const WISH = ['Une idée en esquisse', 'J’y pense', 'Je prépare', 'Presque à moi', 'Réalisée'];
const KINDS = ['À vivre', 'À m’offrir', 'À découvrir'];
const pct = (a: number, b: number) => b ? Math.min(100, Math.round(a / b * 100)) : 0;
const fr = (d: string) => d ? d.split('-').reverse().join('/') : '';
const sorted = <T extends { n: number }>(col: string) => list<T>(col).sort((a, b) => a.n - b.n);
const patch = <T,>(col: string, { id, ...data }: Item<T>, p: Partial<T>) => put(col, id, { ...data, ...p });
/** a goal tied to the library counts the books marked as read */
const goals = () => sorted<Goal>('goals').map(g => g.books ? { ...g, done: list<{ st: string }>('books').filter(b => b.st === 'Lu').length } : g);
const stage = (g: Goal) => { const r = g.target ? g.done / g.target : 0; return r >= 1 ? 4 : r >= .7 ? 3 : r >= .4 ? 2 : r >= .15 ? 1 : 0; };
const Del = ({ what, col, id }: { what: string; col: string; id: string }) =>
  <button className="ghost" aria-label={`Supprimer ${what}`} onClick={() => { if (confirm(`Supprimer « ${what} » ?`)) remove(col, id); }}>×</button>;
const Add = ({ onSubmit, label = 'Ajouter', children }: { onSubmit: () => void; label?: string; children: ReactNode }) =>
  <form className="card" onSubmit={e => { e.preventDefault(); onSubmit(); }}>{children}<button className="go wide">{label}</button></form>;

function Orchard() {
  const [sel, setSel] = useState(''), [n, setN] = useState({ name: '', target: '', unit: '', books: false });
  const all = goals(), g = all.find(x => x.id === sel) ?? all[0];
  const step = (k: number) => { const { done: _, ...raw } = g; put('goals', g.id, { name: raw.name, target: raw.target, unit: raw.unit, books: raw.books, n: raw.n, done: Math.max(0, Math.min(g.target, g.done + k)) }); };
  return (
    <>
      <div className="orchard">{all.length === 0 && <p>Votre verger attend son premier arbre.</p>}
        {all.map(x => <button key={x.id} className={x.id === g?.id ? 'on' : ''} aria-pressed={x.id === g?.id} aria-label={`${x.name}, ${STAGES[stage(x)]}`} onClick={() => setSel(x.id)}><img src={`/verger/${stage(x)}.webp`} alt="" /><span>{x.name}</span></button>)}</div>
      {g && <section className="card"><h2>{g.name}</h2><p className="muted">{STAGES[stage(g)]} · {g.books ? 'relié à la Bibliothèque · ' : ''}{pct(g.done, g.target)} % du chemin</p>
        <div className="goal">{!g.books && <button aria-label="Un de moins" onClick={() => step(-1)}>−</button>}<div className="grow" style={{ textAlign: 'center' }}><div className="serif" style={{ fontSize: 26 }}>{g.done} / {g.target} {g.unit}</div><div className="progress"><i style={{ width: pct(g.done, g.target) + '%' }} /></div></div>{!g.books && <button className="go" aria-label="Un de plus" onClick={() => step(1)}>+</button>}</div>
        <button className="ghost" onClick={() => confirm(`Retirer l’objectif « ${g.name} » ?`) && remove('goals', g.id)}>Retirer cet objectif</button></section>}
      <Add label="Planter" onSubmit={() => { if (!n.name.trim()) return; const id = newId(); put('goals', id, { name: n.name.trim(), done: 0, target: Math.max(1, parseInt(n.target, 10) || 10), unit: n.books ? 'livres' : n.unit.trim(), books: n.books, n: Date.now() }); setSel(id); setN({ name: '', target: '', unit: '', books: false }); }}>
        <input aria-label="Nouvel objectif" placeholder="Nouvel objectif" value={n.name} onChange={e => setN({ ...n, name: e.target.value })} />
        <input aria-label="Cible" inputMode="numeric" placeholder="Cible" value={n.target} onChange={e => setN({ ...n, target: e.target.value })} />
        {!n.books && <input aria-label="Unité" placeholder="Unité (séances, sorties…)" value={n.unit} onChange={e => setN({ ...n, unit: e.target.value })} />}
        <label className="check"><input type="checkbox" checked={n.books} onChange={e => setN({ ...n, books: e.target.checked })} />Compter mes livres lus</label>
      </Add>
    </>
  );
}

function CheckList({ items, save, placeholder }: { items: Check[]; save: (l: Check[]) => void; placeholder: string }) {
  const [t, setT] = useState('');
  return (
    <>
      {items.map((x, i) => <div className="line" key={i}><label className="grow check"><input type="checkbox" checked={x.done} onChange={() => save(items.map((y, k) => k === i ? { ...y, done: !y.done } : y))} /><span className={x.done ? 'struck' : ''}>{x.what}</span></label>
        <button className="ghost" aria-label={`Supprimer ${x.what}`} onClick={() => save(items.filter((_, k) => k !== i))}>×</button></div>)}
      <form className="inline" onSubmit={e => { e.preventDefault(); if (!t.trim()) return; save([...items, { what: t.trim(), done: false }]); setT(''); }}>
        <input aria-label={placeholder} placeholder={placeholder} value={t} onChange={e => setT(e.target.value)} /><button>Ajouter</button>
      </form>
    </>
  );
}

function Projects() {
  const [filter, setFilter] = useState('Tous'), [n, setN] = useState({ name: '', date: '' });
  const all = sorted<Project>('projects').filter(p => filter === 'Tous' || p.st === filter);
  return (
    <>
      <div className="row">{['Tous', 'Idée', 'En cours', 'Terminé'].map(f => <button key={f} className={filter === f ? 'on' : ''} onClick={() => setFilter(f)}>{f}</button>)}</div>
      {all.length === 0 && <p className="muted">Aucun projet ici pour le moment.</p>}
      <div className="cols">{all.map(p => { const done = p.tasks.filter(t => t.done).length; return (
        <section className="card" key={p.id}><div className="row" style={{ margin: 0 }}><h2 className="grow">{p.name}</h2><Del what={p.name} col="projects" id={p.id} /></div>
          <p className="muted">{p.date ? 'pour le ' + fr(p.date) : 'sans échéance'} · {done} étape{done > 1 ? 's' : ''} sur {p.tasks.length}</p>
          <div className="progress"><i style={{ width: (p.st === 'Terminé' ? 100 : pct(done, p.tasks.length)) + '%' }} /></div>
          <div className="row">{['Idée', 'En cours', 'Terminé'].map(s => <button key={s} className={p.st === s ? 'on' : ''} onClick={() => patch<Project>('projects', p, { st: s })}>{s}</button>)}</div>
          <CheckList items={p.tasks} placeholder="Nouvelle étape" save={tasks => { const ticked = tasks.filter(t => t.done).length; patch<Project>('projects', p, { tasks, st: tasks.length && ticked === tasks.length ? 'Terminé' : ticked || p.st === 'Terminé' ? 'En cours' : p.st }); }} />
        </section>); })}</div>
      <Add onSubmit={() => { if (!n.name.trim()) return; put('projects', newId(), { name: n.name.trim(), date: n.date, st: 'Idée', tasks: [], n: Date.now() }); setN({ name: '', date: '' }); setFilter('Tous'); }}>
        <input aria-label="Nouveau projet" placeholder="Nouveau projet" value={n.name} onChange={e => setN({ ...n, name: e.target.value })} />
        <label className="muted">Échéance<input type="date" value={n.date} onChange={e => setN({ ...n, date: e.target.value })} /></label>
      </Add>
    </>
  );
}

function Journeys({ openDisney }: { openDisney: () => void }) {
  const [n, setN] = useState({ name: '', date: '' });
  const k = nextTrip();
  return (
    <>
      <button className="sky-card disneybtn" style={{ background: TRIPS[k].sky }} onClick={openDisney}>
        <span className="kicker">Notre Disneyland · {TRIPS[k].label}</span><b>{Math.max(0, daysTo(tripDate(k)))}</b><span>jours avant le départ</span><span className="go-hint">Ouvrir l’organisation ›</span></button>
      <div className="cols">{sorted<Journey>('journeys').map(t => (
        <section className="card" key={t.id}>
          <div className="trippic" style={{ backgroundImage: `url(${t.img || '/affiches/1.jpg'})` }}><span><b>{t.date ? Math.max(0, daysTo(t.date)) : '·'}</b>jours</span></div>
          <div className="row" style={{ margin: 0 }}><h2 className="grow">{t.name}</h2><Del what={t.name} col="journeys" id={t.id} /></div>
          <p className="muted">{t.date ? 'départ le ' + fr(t.date) : 'date à choisir'} · valise {t.bag.filter(b => b.done).length} sur {t.bag.length}</p>
          <CheckList items={t.bag} placeholder="À emporter" save={bag => patch<Journey>('journeys', t, { bag })} />
          <PhotoButton label="Changer l’image" className="wide" onPick={img => patch<Journey>('journeys', t, { img })} />
        </section>))}</div>
      <Add onSubmit={() => { if (!n.name.trim()) return; const id = newId(); put('journeys', id, { name: n.name.trim(), date: n.date, bag: [], img: '', n: Date.now() }); if (n.date > '2000') put('events', 'trip-' + id, { title: 'Départ : ' + n.name.trim(), date: n.date, time: '', who: '', repeat: '' }); setN({ name: '', date: '' }); }}>
        <input aria-label="Destination" placeholder="Destination" value={n.name} onChange={e => setN({ ...n, name: e.target.value })} />
        <label className="muted">Départ<input type="date" value={n.date} onChange={e => setN({ ...n, date: e.target.value })} /></label>
      </Add>
    </>
  );
}

function Wishlist() {
  const [n, setN] = useState({ name: '', kind: KINDS[0] });
  const all = sorted<Wish>('wishes'), done = all.filter(w => w.step === 4).length;
  return (
    <>
      <div className="wall"><p className="serif">{all.length ? `${done} tableau${done > 1 ? 'x' : ''} en couleurs sur ${all.length}` : 'Le mur attend votre première envie'}</p>
        <div className="frames">{all.map(w => { const r = w.step / 4; return (
          <figure key={w.id}><div className={w.step === 4 ? 'frame gold' : 'frame'}><img src={w.img || `/envies/${KINDS.indexOf(w.kind) % 4}.jpg`} alt="" style={{ filter: `grayscale(${1 - r}) sepia(${.45 * (1 - r)}) brightness(${.92 + .08 * r})` }} /></div>
            <figcaption><div className="row" style={{ margin: 0 }}><span className="grow"><span className="muted">{w.kind}</span><br />{w.name}</span><Del what={w.name} col="wishes" id={w.id} /></div>
              <div className="steps">{[0, 1, 2, 3].map(k => <i key={k} className={k < w.step ? 'full' : ''} />)}</div>
              <div className="muted">{WISH[w.step]}</div>
              <button className={w.step === 4 ? 'on wide' : 'wide'} disabled={w.step === 4} onClick={() => patch<Wish>('wishes', w, { step: w.step + 1 })}>{w.step === 4 ? '✓ Réalisée' : 'Un pas de plus'}</button>
              <div className="row" style={{ margin: 0 }}>{w.step > 0 && <button className="ghost" onClick={() => patch<Wish>('wishes', w, { step: w.step - 1 })}>Revenir d’un pas</button>}<PhotoButton label="Image" className="" onPick={img => patch<Wish>('wishes', w, { img })} /></div>
            </figcaption></figure>); })}</div></div>
      <Add label="Accrocher" onSubmit={() => { if (!n.name.trim()) return; put('wishes', newId(), { name: n.name.trim(), kind: n.kind, step: 0, img: '', n: Date.now() }); setN({ ...n, name: '' }); }}>
        <input aria-label="Nouvelle envie" placeholder="Nouvelle envie" value={n.name} onChange={e => setN({ ...n, name: e.target.value })} />
        <select aria-label="Type d’envie" value={n.kind} onChange={e => setN({ ...n, kind: e.target.value })}>{KINDS.map(k => <option key={k}>{k}</option>)}</select>
      </Add>
    </>
  );
}

const VIEWS = ['Mon verger', 'Mes projets', 'Voyages', 'Ma wishlist'];
export default function Life() {
  const [view, setView] = useState(VIEWS[0]), [disney, setDisney] = useState(false);
  if (disney) return <Disney back={() => setDisney(false)} />;
  const g = goals(), p = sorted<Project>('projects'), today = iso(new Date()), k = nextTrip();
  const dues = [
    ...p.filter(x => x.date >= today && x.st !== 'Terminé').map(x => ({ id: x.id, t: x.name, d: x.date })),
    ...sorted<Journey>('journeys').filter(x => x.date >= today).map(x => ({ id: x.id, t: x.name, d: x.date })),
    { id: 'disney', t: 'Disneyland', d: get<{ date?: string }>('disney', k, {}).date || TRIPS[k].date },
  ].sort((a, b) => a.d.localeCompare(b.d)).slice(0, 3);
  return (
    <>
      <Hero img="/jardin.jpg" />
      <div className="glance">
        <section className="card"><div className="kicker">En un coup d’œil</div><div className="figures"><div><b>{g.filter(x => x.done >= x.target).length}</b>récoltes</div><div><b>{p.filter(x => x.st === 'En cours').length}</b>projets en cours</div></div></section>
        <section className="card"><div className="kicker">Prochaines échéances</div>{dues.map(x => <div className="soon" key={x.id}><span>{x.t}</span><span className="muted">{fmt(parse(x.d), { month: 'short', year: 'numeric' })}</span></div>)}</section>
        <section className="card"><div className="kicker">Mes objectifs</div>{g.length === 0 && <p className="muted">Aucun objectif pour le moment.</p>}{g.slice(0, 4).map(x => <div className="gauge" key={x.id}><div><span>{x.name}</span><span className="muted">{x.done}/{x.target}</span></div><i style={{ width: pct(x.done, x.target) + '%' }} /></div>)}</section>
      </div>
      <div className="script">faire grandir et rêver</div>
      <h1>Ma vie</h1>
      <div className="row">{VIEWS.map(v => <button key={v} className={view === v ? 'on' : ''} onClick={() => setView(v)}>{v}</button>)}</div>
      {view === VIEWS[0] && <Orchard />}
      {view === VIEWS[1] && <Projects />}
      {view === VIEWS[2] && <Journeys openDisney={() => setDisney(true)} />}
      {view === VIEWS[3] && <Wishlist />}
    </>
  );
}
