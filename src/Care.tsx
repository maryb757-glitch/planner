// Self care : rituels du matin et du soir, habitudes, beauté, sport, journal et huiles essentielles
import { useState, type ReactNode } from 'react';
import { get, list, newId, put, remove } from './store';
import { addDays, fmt, iso, parse } from './days';
import { Hero, Title } from './deco';
import Oils from './Oils';

type Ritual = { part: 'am' | 'pm'; what: string; n: number };
type Habit = { name: string; n: number };
type Care = { what: string; every: number; last: string; n: number };
type Product = { name: string; s: number; n: number };
type Session = { what: string; day: string; min: string; done: string; n: number };
type Entry = { date: string; mood: number; text: string; n: number };

const DAYS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
const STOCK = ['En stock', 'Bientôt fini', 'À racheter'];
const MOODS = [['Radieuse', '#52624F'], ['Sereine', '#A5AD99'], ['Ordinaire', '#B5A795'], ['Fatiguée', '#B18B68'], ['Difficile', '#594538']];
const sorted = <T extends { n: number }>(col: string) => list<T>(col).sort((a, b) => a.n - b.n);
const monday = () => { const d = parse(iso(new Date())); return addDays(d, -((d.getDay() + 6) % 7)); };
const week = () => DAYS.map((_, i) => iso(addDays(monday(), i)));
const ticked = (col: string, date: string) => get<{ ids: string[] }>(col, date, { ids: [] }).ids;
const toggle = (col: string, date: string, id: string) => { const ids = ticked(col, date); put(col, date, { ids: ids.includes(id) ? ids.filter(x => x !== id) : [...ids, id] }); };

const Del = ({ what, col, id }: { what: string; col: string; id: string }) =>
  <button className="ghost" aria-label={`Supprimer ${what}`} onClick={() => { if (confirm(`Supprimer « ${what} » ?`)) remove(col, id); }}>×</button>;
/** one line form, with optional ideas to add in one touch */
function Quick({ label, add, ideas, children }: { label: string; add: (t: string) => void; ideas?: string[]; children?: ReactNode }) {
  const [t, setT] = useState('');
  return (
    <>
      {ideas && ideas.length > 0 && <div className="row">{ideas.map(x => <button key={x} onClick={() => add(x)}>+ {x}</button>)}</div>}
      <form className="inline" onSubmit={e => { e.preventDefault(); if (!t.trim()) return; add(t.trim()); setT(''); }}>
        <input aria-label={label} placeholder={label} value={t} onChange={e => setT(e.target.value)} />{children}<button>Ajouter</button>
      </form>
    </>
  );
}

function Rituals() {
  const today = iso(new Date()), done = ticked('ritualdone', today), all = sorted<Ritual>('rituals');
  const part = (p: 'am' | 'pm', ideas: string[]) => {
    const l = all.filter(r => r.part === p), n = l.filter(r => done.includes(r.id)).length, share = l.length ? n / l.length : 0;
    const candles = Math.min(l.length || 3, 6);
    return (
      <section className="card">
        <Title icon={p === 'am' ? 'sun' : 'moon'} a="Rituel du" b={p === 'am' ? 'matin' : 'soir'} side={`${n} sur ${l.length}`} />
        {p === 'am' ? <div className="dawn" role="img" aria-label="Lever de soleil sur l’étang">
          <div style={{ opacity: share }} /><i style={{ top: 138 - 112 * share }} /><img src="/soin/aube.webp" alt="" style={{ filter: `brightness(${.55 + .45 * share}) saturate(${.7 + .3 * share})` }} />
        </div> : <div className="evening"><div style={{ opacity: share }} /><div>
          {Array.from({ length: candles }, (_, i) => { const lit = l.length > 0 && i < Math.floor(n * candles / l.length); return (
            <span key={i} className={lit ? 'candle lit' : 'candle'}><img src="/soin/bougie.webp" alt="" /><img className="flame" src="/soin/flamme.webp" alt="" style={{ animationDelay: -i * .55 + 's' }} /></span>); })}
        </div></div>}
        <p className="serif center">{p === 'am' ? (share === 1 ? 'Belle journée.' : share ? 'Le jour se lève.' : 'L’aube vous attend.') : (share === 1 ? 'Douce nuit.' : share ? 'La soirée s’adoucit.' : 'Allumez la première bougie.')}</p>
        {l.map(r => <div className="line" key={r.id}><label className="grow check"><input type="checkbox" checked={done.includes(r.id)} onChange={() => toggle('ritualdone', today, r.id)} /><span className={done.includes(r.id) ? 'struck' : ''}>{r.what}</span></label><Del what={r.what} col="rituals" id={r.id} /></div>)}
        <Quick label="Nouveau geste" ideas={ideas.filter(x => !l.some(r => r.what === x))} add={what => put('rituals', newId(), { part: p, what, n: Date.now() })} />
      </section>
    );
  };
  return <div className="cols">{part('am', ['Soin du visage', 'Cinq minutes d’étirements', 'Écrire mon intention'])}{part('pm', ['Démaquillage et soin', 'Préparer demain', 'Lire quelques pages'])}</div>;
}

function Habits() {
  const l = sorted<Habit>('habits'), days = week(), today = iso(new Date());
  return (
    <section className="card">
      <Title icon="calendar" a="Mes" b="habitudes" side="du lundi au dimanche" />
      {l.map(h => { const n = days.filter(d => ticked('habitdone', d).includes(h.id)).length; return (
        <div className="item" key={h.id}><div className="row" style={{ margin: 0 }}><span className="grow">{h.name}<br /><span className="muted">{n} jour{n > 1 ? 's' : ''} cette semaine</span></span><Del what={h.name} col="habits" id={h.id} /></div>
          <div className="dots">{days.map((d, i) => { const on = ticked('habitdone', d).includes(h.id); return <button key={d} className={(on ? 'on' : '') + (d === today ? ' now' : '')} aria-pressed={on} aria-label={`${h.name}, ${DAYS[i]}`} onClick={() => toggle('habitdone', d, h.id)}>{DAYS[i][0]}</button>; })}</div></div>); })}
      <Quick label="Nouvelle habitude" ideas={['Lire 20 minutes', 'Méditer', 'Marcher'].filter(x => !l.some(h => h.name === x))} add={name => put('habits', newId(), { name, n: Date.now() })} />
    </section>
  );
}

function Beauty() {
  const cares = sorted<Care>('cares'), products = sorted<Product>('products');
  const [every, setEvery] = useState('30');
  return (
    <div className="cols">
      <section className="card">
        <Title icon="drop" a="Mes" b="soins" side="à votre rythme" />
        {cares.map(({ id, ...c }) => <div className="item" key={id}><div className="row" style={{ margin: 0 }}><span className="grow">{c.what}<br /><span className="muted">{c.last ? 'prochain le ' + fmt(addDays(parse(c.last), c.every), { day: 'numeric', month: 'long' }) : `tous les ${c.every} jours · pas encore noté`}</span></span>
          <button onClick={() => put('cares', id, { ...c, last: iso(new Date()) })}>Fait aujourd’hui</button><Del what={c.what} col="cares" id={id} /></div></div>)}
        <Quick label="Nouveau soin" add={what => put('cares', newId(), { what, every: Math.max(1, parseInt(every, 10) || 30), last: '', n: Date.now() })}>
          <input aria-label="Tous les combien de jours" title="Tous les combien de jours" inputMode="numeric" style={{ flex: '0 0 62px' }} value={every} onChange={e => setEvery(e.target.value)} />
        </Quick>
        <p className="muted">Le nombre indique tous les combien de jours.</p>
      </section>
      <section className="card">
        <Title icon="heart" a="Ma" b="coiffeuse" side="touchez pour changer" />
        {products.map(({ id, ...p }) => <div className="line" key={id}><span className="grow">{p.name}</span><button className={'stock s' + p.s} onClick={() => put('products', id, { ...p, s: (p.s + 1) % 3 })}>{STOCK[p.s]}</button><Del what={p.name} col="products" id={id} /></div>)}
        <Quick label="Nouveau produit" add={name => put('products', newId(), { name, s: 0, n: Date.now() })} />
      </section>
    </div>
  );
}

function Sport() {
  const l = sorted<Session>('sport'), w = week()[0], done = l.filter(s => s.done === w).length;
  const [day, setDay] = useState(DAYS[(new Date().getDay() + 6) % 7]), [min, setMin] = useState('');
  return (
    <section className="card">
      <Title icon="growth" a="Ma semaine" b="sportive" side={`${done} sur ${l.length}`} />
      <div className="progress"><i style={{ width: (l.length ? done / l.length * 100 : 0) + '%' }} /></div>
      {l.map(({ id, ...s }) => <div className="line" key={id}><label className="grow check"><input type="checkbox" checked={s.done === w} onChange={() => put('sport', id, { ...s, done: s.done === w ? '' : w })} /><span className={s.done === w ? 'struck' : ''}>{s.what}<br /><span className="muted">{s.day}{s.min ? ` · ${s.min} min` : ''}</span></span></label><Del what={s.what} col="sport" id={id} /></div>)}
      <Quick label="Activité" add={what => put('sport', newId(), { what, day, min, done: '', n: Date.now() })}>
        <select aria-label="Jour" value={day} onChange={e => setDay(e.target.value)}>{DAYS.map(d => <option key={d}>{d}</option>)}</select>
        <input aria-label="Durée (min)" placeholder="min" inputMode="numeric" style={{ flex: '0 0 62px' }} value={min} onChange={e => setMin(e.target.value)} />
      </Quick>
    </section>
  );
}

function Journal() {
  const today = iso(new Date());
  const [mood, setMood] = useState(-1), [grat, setGrat] = useState(''), [note, setNote] = useState('');
  const l = list<Entry>('journal').sort((a, b) => b.n - a.n);
  return (
    <div className="cols">
      <section className="card">
        <Title icon="moon" a="Aujourd’hui" b="" side={fmt(parse(today), { day: 'numeric', month: 'long' })} />
        <div className="row">{MOODS.map((m, i) => <button key={m[0]} className={mood === i ? 'on' : ''} onClick={() => setMood(mood === i ? -1 : i)}><i className="dot" style={{ background: m[1] }} />{m[0]}</button>)}</div>
        <textarea aria-label="Trois gratitudes" placeholder="Trois gratitudes" rows={3} value={grat} onChange={e => setGrat(e.target.value)} />
        <textarea aria-label="Ce que je veux garder de ce jour" placeholder="Ce que je veux garder de ce jour" rows={5} value={note} onChange={e => setNote(e.target.value)} />
        <button className="go wide" onClick={() => { const text = [note.trim(), grat.trim()].filter(Boolean).join(' · '); if (!text && mood < 0) return; put('journal', newId(), { date: today, mood, text, n: Date.now() }); setMood(-1); setGrat(''); setNote(''); }}>Ajouter</button>
      </section>
      <section className="card">
        <Title icon="book" a="Mes" b="pages" side="les plus récentes" />
        {l.length === 0 && <p className="muted">Votre première page vous attend.</p>}
        {l.slice(0, 30).map(e => <div className="line" key={e.id}><i className="dot" style={{ background: MOODS[e.mood]?.[1] ?? '#DCCFBA' }} /><span className="grow"><span className="muted">{fmt(parse(e.date), { day: 'numeric', month: 'long' })}{MOODS[e.mood] ? ' · ' + MOODS[e.mood][0] : ''}</span><br />{e.text}</span><Del what="cette page" col="journal" id={e.id} /></div>)}
      </section>
    </div>
  );
}

const VIEWS = ['Routines', 'Habitudes', 'Beauté', 'Sport', 'Journal', 'Huiles'];
export default function SelfCare() {
  const [view, setView] = useState(VIEWS[0]);
  const today = iso(new Date()), done = ticked('ritualdone', today), rituals = list<Ritual>('rituals');
  const sport = list<Session>('sport'), w = week()[0], habits = list<Habit>('habits');
  const bar = (label: string, p: 'am' | 'pm') => { const l = rituals.filter(r => r.part === p), n = l.filter(r => done.includes(r.id)).length; return <div className="gauge"><div><span>{label}</span><span className="muted">{n} sur {l.length}</span></div><i style={{ width: (l.length ? n / l.length * 100 : 0) + '%' }} /></div>; };
  return (
    <>
      <Hero img="/etang.jpg" />
      <div className="glance">
        <section className="card"><div className="kicker">En un coup d’œil</div><div className="figures"><div><b>{rituals.filter(r => done.includes(r.id)).length} / {rituals.length}</b>gestes du jour</div><div><b>{sport.filter(s => s.done === w).length} / {sport.length}</b>séances faites</div></div></section>
        <section className="card"><div className="kicker">Mes rituels</div>{bar('Matin', 'am')}{bar('Soir', 'pm')}</section>
        <section className="card"><div className="kicker">Habitudes de la semaine</div><div className="bars">{week().map((d, i) => { const n = ticked('habitdone', d).filter(id => habits.some(h => h.id === id)).length; return <span key={d}><small>{n || ''}</small><i style={{ height: Math.max(2, Math.round(n / Math.max(1, habits.length) * 54)) }} />{DAYS[i][0]}</span>; })}</div></section>
      </div>
      <div className="script">un temps pour soi</div>
      <h1>Self care</h1>
      <div className="row">{VIEWS.map(v => <button key={v} className={view === v ? 'on' : ''} onClick={() => setView(v)}>{v}</button>)}</div>
      {view === 'Routines' && <Rituals />}
      {view === 'Habitudes' && <Habits />}
      {view === 'Beauté' && <Beauty />}
      {view === 'Sport' && <Sport />}
      {view === 'Journal' && <Journal />}
      {view === 'Huiles' && <Oils />}
    </>
  );
}
