// Spirituel : lune, tirages d'oracle, pendule, collection, astrologie
import { useState, type ReactNode } from 'react';
import { list, newId, put, remove } from './store';
import { fmt, members, parse } from './days';
import { moon, phases, sign } from './moon';
import { Hero, Title } from './deco';
import { PhotoButton } from './ui';
import Horoscope from './Horoscope';

type Note = { list: 'intent' | 'astro'; t: string; n: number };
type Draw = { title: string; note: string; n: number };
type Asked = { q: string; a: string; n: number };
type Deck = { name: string; author: string; cards: number; own: boolean; color: string; img?: string };

const GLYPHS: Record<string, string> = { Bélier: '♈', Taureau: '♉', Gémeaux: '♊', Cancer: '♋', Lion: '♌', Vierge: '♍', Balance: '♎', Scorpion: '♏', Sagittaire: '♐', Capricorne: '♑', Verseau: '♒', Poissons: '♓' };
const COLORS = ['#2f3f55', '#6b3f52', '#3f5141', '#8a6a45'];
const day = (n: number) => fmt(new Date(n), { day: 'numeric', month: 'short' });
const decks = () => list<Deck>('decks').sort((a, b) => a.name.localeCompare(b.name));
const Del = ({ what, col, id }: { what: string; col: string; id: string }) =>
  <button className="ghost" aria-label={`Supprimer ${what}`} onClick={() => { if (confirm(`Supprimer « ${what} » ?`)) remove(col, id); }}>×</button>;
const Add = ({ onSubmit, children }: { onSubmit: () => void; children: ReactNode }) =>
  <form style={{ marginTop: 10 }} onSubmit={e => { e.preventDefault(); onSubmit(); }}>{children}<button className="go wide">Ajouter</button></form>;

function Notes({ which, a, b, placeholder }: { which: Note['list']; a: string; b: string; placeholder: string }) {
  const [t, setT] = useState('');
  return (
    <section className="card"><Title icon="moon" a={a} b={b} />
      {list<Note>('spirit').filter(x => x.list === which).sort((x, y) => y.n - x.n).map(x => <div className="line" key={x.id}><span className="grow">{x.t}</span><Del what={x.t} col="spirit" id={x.id} /></div>)}
      <Add onSubmit={() => { if (!t.trim()) return; put('spirit', newId(), { list: which, t: t.trim(), n: Date.now() }); setT(''); }}>
        <input aria-label={placeholder} placeholder={placeholder} value={t} onChange={e => setT(e.target.value)} />
      </Add>
    </section>
  );
}

function Moon() {
  const m = moon();
  return (
    <>
      <section className="moonbig">
        <svg viewBox="0 0 100 100" width="150" height="150" role="img" aria-label={m.name}><circle cx="50" cy="50" r="46" fill="#3a4058" /><path d={m.d} fill="#F4EAD0" /></svg>
        <div className="serif">{m.name}</div>
        <p>éclairée à {m.pct} % · {m.d.includes('0 0 1 50 96') ? 'un temps pour lancer' : 'un temps pour trier et laisser partir'}</p>
      </section>
      <div className="cols">
        <section className="card"><Title icon="calendar" a="Prochaines" b="phases" />
          {phases(6).map(p => <div className="line" key={p.date.getTime()}><span className="grow">{p.name}</span><span className="muted">vers le {day(p.date.getTime())}</span></div>)}
        </section>
        <Notes which="intent" a="Mes" b="intentions" placeholder="Nouvelle intention" />
      </div>
    </>
  );
}

function Readings() {
  const own = decks().filter(d => d.own);
  const [sel, setSel] = useState(''), [card, setCard] = useState(0), [note, setNote] = useState('');
  const cur = own.find(d => d.id === sel) ?? own[0];
  const journal = list<Draw>('draws').sort((a, b) => b.n - a.n);
  return (
    <div className="cols">
      <section className="card"><Title icon="moon" a="Tirer une" b="carte" />
        {!cur ? <p className="muted">Ajoutez d’abord un oracle dans « Ma collection ».</p> : <>
          <div className="row">{own.map(d => <button key={d.id} className={cur.id === d.id ? 'on' : ''} onClick={() => { setSel(d.id); setCard(0); }}>{d.name}</button>)}</div>
          {cur.img && <img className="boxart" src={cur.img} alt={`Boîte : ${cur.name}`} />}
          <button className={card ? 'oracle drawn' : 'oracle'} disabled={!cur.cards} onClick={() => setCard(1 + Math.floor(Math.random() * cur.cards))}>
            <b>{card || '☾'}</b><span>{card ? `sur ${cur.cards}` : cur.cards ? 'Toucher pour tirer' : 'Nombre de cartes à indiquer'}</span></button>
          <p className="muted">Prenez la carte à ce numéro dans votre jeu, puis notez son message.</p>
          <textarea aria-label="Message reçu" rows={3} placeholder="Le message reçu, mon ressenti…" value={note} onChange={e => setNote(e.target.value)} />
          <button className="go wide" disabled={!card} onClick={() => { put('draws', newId(), { title: `${cur.name}, carte ${card}`, note: note.trim(), n: Date.now() }); setCard(0); setNote(''); }}>Garder dans mon journal</button>
        </>}
      </section>
      <section className="card"><Title icon="calendar" a="Journal des" b="tirages" />
        {journal.length === 0 && <p className="muted">Aucun tirage pour le moment.</p>}
        {journal.map(x => <div className="line" key={x.id}><span className="grow">{x.title}<br /><span className="muted">{day(x.n)} · {x.note || 'sans note'}</span></span><Del what={x.title} col="draws" id={x.id} /></div>)}
      </section>
    </div>
  );
}

function Pendulum() {
  const [swing, setSwing] = useState(true), [q, setQ] = useState(''), [a, setA] = useState('Oui');
  const asked = list<Asked>('asked').sort((x, y) => y.n - x.n);
  return (
    <div className="cols">
      <section className="card"><Title icon="moon" a="Mon" b="pendule" />
        <button className="pendulum" aria-label={swing ? 'Arrêter le balancement' : 'Lancer le balancement'} onClick={() => setSwing(!swing)}><span className={swing ? 'swing' : ''}><i /></span></button>
        <p className="muted">Posez votre question, interrogez votre vrai pendule, puis notez sa réponse.</p>
        <input aria-label="Ma question" placeholder="Ma question" value={q} onChange={e => setQ(e.target.value)} />
        <div className="row">{['Oui', 'Non', 'Peut-être'].map(x => <button key={x} className={a === x ? 'on' : ''} onClick={() => setA(x)}>{x}</button>)}</div>
        <button className="go wide" onClick={() => { if (!q.trim()) return; put('asked', newId(), { q: q.trim(), a, n: Date.now() }); setQ(''); }}>Noter la réponse</button>
      </section>
      <section className="card"><Title icon="calendar" a="Mes" b="questions" />
        {asked.length === 0 && <p className="muted">Aucune question notée.</p>}
        {asked.map(x => <div className="line" key={x.id}><span className="grow">{x.q}<br /><span className="muted">{x.a} · {day(x.n)}</span></span><Del what={x.q} col="asked" id={x.id} /></div>)}
      </section>
    </div>
  );
}

const FILTERS = ['Tous', 'Ma collection', 'Mes envies'];
function Collection() {
  const [filter, setFilter] = useState('Tous'), [n, setN] = useState({ name: '', author: '', cards: '' });
  const all = decks(), mine = all.filter(d => d.own).length;
  const save = (d: Deck & { id: string }, p: Partial<Deck>) => { const { id, ...data } = d; put('decks', id, { ...data, ...p }); };
  return (
    <section className="card"><Title icon="moon" a="Ma collection" b="d’oracles" side={`${mine} à moi · ${all.length - mine} en envie`} />
      <div className="row">{FILTERS.map(f => <button key={f} className={filter === f ? 'on' : ''} onClick={() => setFilter(f)}>{f}</button>)}</div>
      {all.length === 0 && <p className="muted">Importez le fichier « mes-oracles.json » dans Réglages, ou ajoutez vos oracles ci-dessous.</p>}
      <div className="decks">{all.filter(d => filter === 'Tous' || (filter === 'Mes envies') !== d.own).map(d => (
        <div className="deck" key={d.id} style={{ opacity: d.own ? 1 : .6 }}>
          {d.img ? <img src={d.img} alt={d.name} /> : <div className="nobox" style={{ background: d.color }}><span>☾</span>{d.name}</div>}
          <b>{d.name}</b><span className="muted">{[d.author, d.cards ? d.cards + ' cartes' : ''].filter(Boolean).join(' · ')}</span>
          {!d.cards && <input aria-label={`Nombre de cartes de ${d.name}`} inputMode="numeric" placeholder="Nombre de cartes" defaultValue="" onBlur={e => { const c = parseInt(e.target.value, 10); if (c > 0) save(d, { cards: c }); }} />}
          {!d.img && <PhotoButton label="Photo" className="wide" onPick={img => save(d, { img })} />}
          <div className="row" style={{ margin: 0 }}><button className="grow" onClick={() => save(d, { own: !d.own })}>{d.own ? 'Je l’ai' : 'Envie'}</button><Del what={d.name} col="decks" id={d.id} /></div>
        </div>))}</div>
      <Add onSubmit={() => { if (!n.name.trim()) return; put('decks', newId(), { name: n.name.trim(), author: n.author.trim(), cards: parseInt(n.cards, 10) || 0, own: filter !== 'Mes envies', color: COLORS[all.length % 4] }); setN({ name: '', author: '', cards: '' }); }}>
        <input aria-label="Nom de l’oracle" placeholder="Nom de l’oracle" value={n.name} onChange={e => setN({ ...n, name: e.target.value })} />
        <input aria-label="Auteur" placeholder="Auteur" value={n.author} onChange={e => setN({ ...n, author: e.target.value })} />
        <input aria-label="Nombre de cartes" inputMode="numeric" placeholder="Nombre de cartes" value={n.cards} onChange={e => setN({ ...n, cards: e.target.value })} />
      </Add>
    </section>
  );
}

function Astrology() {
  return (
    <div className="cols">
      <Horoscope />
      <section className="card"><Title icon="moon" a="Les signes de la" b="famille" />
        {members().filter(m => m.birth).map(m => { const s = sign(parse(m.birth!)); return (
          <div className="line" key={m.id}><span className="glyph" aria-hidden="true">{GLYPHS[s]}{'\uFE0E'}</span><span className="grow">{m.name}<br /><span className="muted">{s}</span></span></div>); })}
      </section>
      <section className="card"><Title icon="calendar" a="Ciel 2027 : Mercure" b="rétrograde" />
        {['Du 9 février au 3 mars', 'Du 10 juin au 4 juillet', 'Du 7 au 28 octobre'].map(x => <div className="line" key={x}>{x}</div>)}
      </section>
      <Notes which="astro" a="Mes notes" b="d’astrologie" placeholder="Transit, lecture, ressenti…" />
    </div>
  );
}

const VIEWS = ['Lune', 'Tirages', 'Pendule', 'Ma collection', 'Astrologie'];
export default function Spirit() {
  const [view, setView] = useState(VIEWS[0]);
  return (
    <>
      <Hero img="/nuit.jpg" />
      <div className="script">sous la lune</div>
      <h1>Spirituel</h1>
      <div className="row">{VIEWS.map(v => <button key={v} className={view === v ? 'on' : ''} onClick={() => setView(v)}>{v}</button>)}</div>
      {view === 'Lune' && <Moon />}
      {view === 'Tirages' && <Readings />}
      {view === 'Pendule' && <Pendulum />}
      {view === 'Ma collection' && <Collection />}
      {view === 'Astrologie' && <Astrology />}
    </>
  );
}
