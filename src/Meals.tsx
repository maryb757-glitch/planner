import { useEffect, useState } from 'react';
import { get, list, newId, put, remove } from './store';
import { addDays, fmt, iso, parse } from './days';
import { cookidooLink, mealOn, type Meal, type Slot } from './meals';
import { Sheet } from './ui';
import { Hero } from './deco';

type Pick = { date: string; slot: Slot };
const when = (p: Pick) => `${fmt(parse(p.date), { weekday: 'long', day: 'numeric' })} · ${p.slot === 'l' ? 'midi' : 'soir'}`;

function MealForm({ pick, close }: { pick: Pick; close: () => void }) {
  const current = mealOn(pick.date, pick.slot);
  const [name, setName] = useState(current?.name ?? ''), [url, setUrl] = useState(current?.url ?? '');
  const [keep, setKeep] = useState(false), [error, setError] = useState('');
  const favs = list<Meal>('favs').sort((a, b) => a.name.localeCompare(b.name));
  const set = (meal: Meal) => { put('meals', pick.date + '-' + pick.slot, meal); close(); };
  return (
    <Sheet title={when(pick)} close={close}>
      {favs.length > 0 && <div className="row">{favs.map(f => <button key={f.id} onClick={() => set({ name: f.name, url: f.url })}>{f.name}</button>)}</div>}
      <form onSubmit={e => {
        e.preventDefault();
        const link = cookidooLink(url), title = name.trim();
        if (link === null) return setError('Ce lien ne vient pas de Cookidoo.');
        if (!title) return setError('Donnez un nom au repas.');
        if (keep && !favs.some(f => f.name === title)) put('favs', newId(), { name: title, url: link });
        set({ name: title, url: link });
      }}>
        <input aria-label="Nom du repas" placeholder="Nom du repas" value={name} onChange={e => { setName(e.target.value); setError(''); }} />
        <input aria-label="Lien Cookidoo" placeholder="Lien Cookidoo (facultatif)" value={url} onChange={e => { setUrl(e.target.value); setError(''); }} />
        <label className="line"><input type="checkbox" checked={keep} onChange={e => setKeep(e.target.checked)} />Garder dans mes favoris</label>
        {error && <p className="alert">{error}</p>}
        <button className="go wide">Enregistrer</button>
      </form>
      {current && <button className="wide" onClick={() => { remove('meals', pick.date + '-' + pick.slot); close(); }}>Vider la case</button>}
    </Sheet>
  );
}

/** the end time is stored, so the timer stays right when the phone sleeps */
function Timer() {
  const read = () => { try { return JSON.parse(localStorage.getItem('minuteur')!) ?? { left: 600, end: 0 }; } catch { return { left: 600, end: 0 }; } };
  const [t, setT] = useState<{ left: number; end: number }>(read);
  const [, tick] = useState(0);
  useEffect(() => { if (!t.end) return; const i = setInterval(() => tick(x => x + 1), 500); return () => clearInterval(i); }, [t.end]);
  const left = t.end ? Math.max(0, Math.round((t.end - Date.now()) / 1000)) : t.left;
  const save = (next: { left: number; end: number }) => { setT(next); localStorage.setItem('minuteur', JSON.stringify(next)); };
  const adjust = (d: number) => save({ left: Math.max(60, Math.min(5940, left + d)), end: 0 });
  const running = t.end > 0 && left > 0;
  return (
    <div style={{ textAlign: 'center', marginTop: 10 }}>
      <div className="muted">Minuteur</div>
      <div className="serif" aria-live="polite" style={{ fontSize: 40 }}>{left ? `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}` : 'C’est prêt'}</div>
      <div className="row" style={{ justifyContent: 'center' }}>
        <button aria-label="Retirer une minute" onClick={() => adjust(-60)}>−1 min</button>
        <button className="go" onClick={() => save(running ? { left, end: 0 } : { left: left || 600, end: Date.now() + (left || 600) * 1000 })}>{running ? 'Pause' : 'Démarrer'}</button>
        <button aria-label="Ajouter une minute" onClick={() => adjust(60)}>+1 min</button>
      </div>
      <p className="muted">Gardez l’application ouverte : elle ne sonne pas.</p>
    </div>
  );
}

export default function Meals() {
  const today = iso(new Date());
  const [view, setView] = useState<'week' | 'favs' | 'batch'>('week');
  const [date, setDate] = useState(today);
  const [botDay, setBotDay] = useState(today);
  const [pick, setPick] = useState<Pick | null>(null);
  const [prep, setPrep] = useState('');
  const d = parse(date), monday = addDays(d, -((d.getDay() + 6) % 7)), week = iso(monday);
  const days = Array.from({ length: 7 }, (_, i) => iso(addDays(monday, i)));
  const dish = mealOn(botDay, 's');
  const planned = days.filter(x => mealOn(x, 's')).length;
  const favs = list<Meal>('favs').sort((a, b) => a.name.localeCompare(b.name));
  const preps = get<{ id: string; name: string; done: boolean }[]>('preps', week, []);
  const setPreps = (next: typeof preps) => put('preps', week, next);
  return (
    <>
      <Hero img="/repas.jpg" />
      <div className="glance">
        <section className="card"><div className="kicker">En un coup d’œil</div><div className="figures"><div><b>{planned}<small> / 7</small></b>dîners prévus</div><div><b>{favs.length}</b>recettes favorites</div></div></section>
        <section className="card"><div className="kicker">Prochaines tables</div>{(() => { const next = Array.from({ length: 7 }, (_, i) => iso(addDays(parse(today), i))).filter(x => mealOn(x, 's')).slice(0, 4); return next.length ? next.map(x => <div className="soon" key={x}><span>{mealOn(x, 's')!.name}</span><span className="muted">{x === today ? 'ce soir' : fmt(parse(x), { weekday: 'long' })}</span></div>) : <p className="muted">Rien de prévu pour l’instant.</p>; })()}</section>
      </div>
      <div className="script">à table</div>
      <h1>Semaine du {fmt(monday, { day: 'numeric', month: 'long' })}</h1>
      <div className="row">{([['week', 'Semaine'], ['favs', 'Mes favoris'], ['batch', 'Batch cooking']] as const).map(([v, n]) => <button key={v} className={view === v ? 'on' : ''} onClick={() => setView(v)}>{n}</button>)}</div>

      {view !== 'favs' && <div className="row"><button aria-label="Semaine précédente" onClick={() => setDate(iso(addDays(d, -7)))}>‹</button>
        <span className="grow" />
        <button aria-label="Semaine suivante" onClick={() => setDate(iso(addDays(d, 7)))}>›</button></div>}

      {view === 'week' && <div className="cols">
        <section className="robot" aria-label="Mon Thermomix">
          <img src="/tm7.webp" alt="Mon Thermomix TM7" style={{ display: 'block', width: 150, margin: '0 auto 8px' }} />
          <div className="card">
          <div className="row"><button aria-label="Jour précédent" onClick={() => setBotDay(iso(addDays(parse(botDay), -1)))}>‹</button>
            <div className="grow" style={{ textAlign: 'center' }}><div className="muted">{botDay === today ? 'Ce soir' : fmt(parse(botDay), { weekday: 'long', day: 'numeric' }) + ' · soir'}</div><div className="serif" style={{ fontSize: 22 }}>{dish?.name ?? 'Rien de prévu'}</div></div>
            <button aria-label="Jour suivant" onClick={() => setBotDay(iso(addDays(parse(botDay), 1)))}>›</button></div>
          {dish?.url ? <a className="btn go wide" href={dish.url} target="_blank" rel="noopener noreferrer">Cuisiner avec Cookidoo ↗</a> : <button className="wide" onClick={() => setPick({ date: botDay, slot: 's' })}>Choisir ou modifier</button>}
          </div>
          <div className="card"><Timer /></div>
        </section>
        <div>
          {days.map(day => <section className={day === today ? 'card mday now' : 'card mday'} key={day}><h3>{fmt(parse(day), { weekday: 'short', day: 'numeric' })}</h3>
            {(['l', 's'] as const).map(slot => { const m = mealOn(day, slot); return <div key={slot} className={m ? 'slot full' : 'slot'}><button className="cell" aria-label={`${when({ date: day, slot })} : ${m?.name ?? 'libre'}`} onClick={() => setPick({ date: day, slot })}><small>{slot === 'l' ? 'Midi' : 'Soir'}</small>{m?.name ?? '+'}</button>{m?.url && <a href={m.url} target="_blank" rel="noopener noreferrer">Cookidoo ↗</a>}</div>; })}
          </section>)}
        </div>
      </div>}

      {view === 'favs' && <section className="card"><h2>Mes <em>favoris</em></h2>
        {favs.length === 0 && <p className="muted">Cochez « Garder dans mes favoris » en ajoutant un repas.</p>}
        {favs.map(f => <div className="line" key={f.id}><span className="grow">{f.name}</span>{f.url && <a href={f.url} target="_blank" rel="noopener noreferrer">Cookidoo ↗</a>}
          <button className="ghost" aria-label={`Retirer ${f.name}`} onClick={() => confirm(`Retirer « ${f.name} » des favoris ?`) && remove('favs', f.id)}>×</button></div>)}
      </section>}

      {view === 'batch' && <section className="card"><h2>À <em>préparer</em></h2>
        {preps.map(p => <div className="line" key={p.id}><label className="grow" style={{ display: 'flex', gap: 10, alignItems: 'center', minHeight: 44 }}><input type="checkbox" checked={p.done} onChange={() => setPreps(preps.map(x => x.id === p.id ? { ...x, done: !x.done } : x))} /><span style={{ textDecoration: p.done ? 'line-through' : 'none' }}>{p.name}</span></label>
          <button className="ghost" aria-label={`Retirer ${p.name}`} onClick={() => setPreps(preps.filter(x => x.id !== p.id))}>×</button></div>)}
        {preps.length > 0 && preps.every(p => p.done) && <p className="serif" style={{ textAlign: 'center', fontSize: 20 }}>Tout est en ordre</p>}
        <form onSubmit={e => { e.preventDefault(); if (!prep.trim()) return; setPreps([...preps, { id: newId(), name: prep.trim(), done: false }]); setPrep(''); }}>
          <input aria-label="Nouvelle préparation" placeholder="Ex. : laver les herbes" value={prep} onChange={e => setPrep(e.target.value)} />
          <button className="go wide">Ajouter</button>
        </form>
      </section>}
      {pick && <MealForm pick={pick} close={() => setPick(null)} />}
    </>
  );
}
