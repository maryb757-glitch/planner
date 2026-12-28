// Culture : bibliothèque avec couvertures, films et séries, marathons
import { useState } from 'react';
import { get, list, newId, put, remove } from './store';
import { iso, parse } from './days';
import { Hero, Title } from './deco';
import { PhotoButton } from './ui';
import FILMS from './marathons.json';

type Book = { title: string; author: string; color: string; st: string; page: number; pages: number; stars: number; note: string; img: string; n: number };
type Show = { title: string; kind: string; st: string; love: boolean; ep: number; total: number; img: string; art: number; n: number };
type Mara = { name: string; color: string; films: string[]; n: number };
type Item<T> = T & { id: string };

const COLORS = ['#6d3b2e', '#3f5141', '#2f3f55', '#8a6a45', '#594538', '#7a3b45', '#56663c'];
const pct = (a: number, b: number) => b ? Math.min(100, Math.round(a / b * 100)) : 0;
const books = () => list<Book>('books').sort((a, b) => a.n - b.n);
const shows = () => list<Show>('shows').sort((a, b) => a.n - b.n);
const saveBook = ({ id, ...data }: Item<Book>, p: Partial<Book>) => put('books', id, { ...get<Book>('books', id, data), ...p });
const saveShow = ({ id, ...data }: Item<Show>, p: Partial<Show>) => put('shows', id, { ...data, ...p });
const statusOf = (page: number, pages: number) => pages && page >= pages ? 'Lu' : page > 0 ? 'En cours' : 'À lire';

/** looks for the cover on Open Library (free catalogue) ; a photo can always replace it */
async function findCover(title: string, author: string) {
  const q = new URLSearchParams({ title, limit: '5', fields: 'cover_i' }); if (author) q.set('author', author);
  const r = await fetch('https://openlibrary.org/search.json?' + q);
  const id = (await r.json()).docs?.find((d: { cover_i?: number }) => d.cover_i)?.cover_i;
  return id ? `https://covers.openlibrary.org/b/id/${id}-M.jpg` : '';
}

const Cover = ({ b }: { b: Book }) => b.img ? <img src={b.img} alt="" /> : <span className="cloth" style={{ background: b.color }}><b>{b.title}</b><i />{b.author}</span>;

function Library() {
  const [filter, setFilter] = useState('Tous'), [sel, setSel] = useState(''), [n, setN] = useState({ title: '', author: '' }), [msg, setMsg] = useState('');
  const want: Record<string, string> = { 'En cours': 'En cours', 'À lire': 'À lire', 'Lus': 'Lu' };
  const shown = books().filter(b => !want[filter] || b.st === want[filter]);
  const b = shown.find(x => x.id === sel) ?? shown[0];
  const shelves = Array.from({ length: Math.ceil(shown.length / 3) }, (_, i) => shown.slice(i * 3, i * 3 + 3));
  const search = async (id: string, title: string, author: string) => {
    setMsg('Je cherche la couverture…');
    try {
      const img = await findCover(title, author), now = get<Book | null>('books', id, null);
      if (img && now) put('books', id, { ...now, img });
      setMsg(img ? '' : 'Couverture introuvable : vous pouvez ajouter une photo.');
    } catch { setMsg('Pas de connexion : la couverture pourra être cherchée plus tard.'); }
  };
  return (
    <>
      <div className="row">{['Tous', 'En cours', 'À lire', 'Lus'].map(f => <button key={f} className={filter === f ? 'on' : ''} onClick={() => setFilter(f)}>{f}</button>)}</div>
      {b && <section className="card" key={b.id}>
        <div className="bookhead"><div className="bigcover"><Cover b={b} /></div>
          <div className="grow"><h2>{b.title}</h2><p className="muted">{b.author}</p>
            <div className="stars">{[1, 2, 3, 4, 5].map(k => <button key={k} className="ghost" aria-label={`${k} étoiles sur 5`} onClick={() => saveBook(b, { stars: k === b.stars ? 0 : k })}>{k <= b.stars ? '★' : '☆'}</button>)}</div></div></div>
        <div className="row">{['À lire', 'En cours', 'Lu'].map(s => <button key={s} className={b.st === s ? 'on' : ''} onClick={() => saveBook(b, { st: s, page: s === 'Lu' ? b.pages : s === 'À lire' ? 0 : b.page })}>{s}</button>)}</div>
        <div style={{ display: 'flex', gap: 8 }}>
          <label className="muted grow">Page<input inputMode="numeric" value={b.page || ''} onChange={e => { const page = parseInt(e.target.value, 10) || 0; saveBook(b, { page, st: statusOf(page, b.pages) }); }} /></label>
          <label className="muted grow">sur<input inputMode="numeric" placeholder="Nombre de pages" value={b.pages || ''} onChange={e => saveBook(b, { pages: parseInt(e.target.value, 10) || 0 })} /></label>
        </div>
        {b.pages > 0 && <div className="progress"><i style={{ width: pct(b.page, b.pages) + '%' }} /></div>}
        <textarea aria-label="Impression" rows={2} placeholder="Une phrase aimée, une impression…" value={b.note} onChange={e => saveBook(b, { note: e.target.value })} />
        <div className="row"><button onClick={() => search(b.id, b.title, b.author)}>Chercher la couverture</button><PhotoButton label="Photo" className="" onPick={img => saveBook(b, { img })} />
          <button className="ghost" onClick={() => confirm(`Retirer « ${b.title} » ?`) && remove('books', b.id)}>Retirer</button></div>
      </section>}
      {msg && <p className="muted" aria-live="polite">{msg}</p>}
      <div className="shelves">{shelves.map((s, i) => <div className="shelf" key={i}>{s.map(x => <button key={x.id} className={x.id === b?.id ? 'book on' : 'book'} aria-label={`${x.title}, ${x.author}`} aria-pressed={x.id === b?.id} onClick={() => setSel(x.id)}><Cover b={x} /></button>)}</div>)}</div>
      {shown.length === 0 && <p className="muted">Aucun livre sur cette étagère.</p>}
      <form className="card" onSubmit={e => { e.preventDefault(); const title = n.title.trim(), author = n.author.trim(); if (!title) return; const id = newId(); put('books', id, { title, author, color: COLORS[books().length % 7], st: 'À lire', page: 0, pages: 0, stars: 0, note: '', img: '', n: Date.now() }); setSel(id); setFilter('Tous'); setN({ title: '', author: '' }); search(id, title, author); }}>
        <input aria-label="Titre du livre" placeholder="Titre du livre" value={n.title} onChange={e => setN({ ...n, title: e.target.value })} />
        <input aria-label="Auteur" placeholder="Auteur" value={n.author} onChange={e => setN({ ...n, author: e.target.value })} />
        <button className="go wide">Ajouter à ma bibliothèque</button>
      </form>
    </>
  );
}

const art = (s: Show) => s.img || `/affiches/${s.art % 8}.jpg`;
function Cinema() {
  const [kind, setKind] = useState('Tout'), [sel, setSel] = useState(''), [n, setN] = useState({ title: '', kind: 'Film' });
  const all = shows().filter(s => kind === 'Tout' || s.kind === (kind === 'Films' ? 'Film' : 'Série'));
  const hero = all.find(s => s.id === sel) ?? all[0];
  const rows: [string, (s: Show) => boolean][] = [['Reprendre', s => s.st === 'En cours'], ['À voir', s => s.st === 'À voir'], ['Mes coups de cœur', s => s.love], ['Déjà vus', s => s.st === 'Vu']];
  return (
    <>
      <div className="row">{['Tout', 'Films', 'Séries'].map(k => <button key={k} className={kind === k ? 'on' : ''} onClick={() => setKind(k)}>{k}</button>)}</div>
      {hero && <div className="screen">
        <div className="backdrop" style={{ backgroundImage: `url(${art(hero)})` }} />
        <div className="kicker">{hero.kind} · {hero.st}{hero.kind === 'Série' && hero.st === 'En cours' ? ` · épisode ${hero.ep}${hero.total ? ' sur ' + hero.total : ''}` : ''}</div>
        <div className="serif name">{hero.title}</div>
        <div className="row">{['À voir', 'En cours', 'Vu'].map(s => <button key={s} className={hero.st === s ? 'lit' : ''} onClick={() => saveShow(hero, { st: s })}>{s}</button>)}
          <button onClick={() => saveShow(hero, { love: !hero.love })}>{hero.love ? '♥' : '♡'} Coup de cœur</button>
          {hero.kind === 'Série' && <button onClick={() => { const ep = hero.ep + 1; saveShow(hero, { ep, st: hero.total && ep >= hero.total ? 'Vu' : 'En cours' }); }}>Épisode suivant ›</button>}</div>
        <div className="row">
          {hero.kind === 'Série' && <label>Épisodes<input inputMode="numeric" value={hero.total || ''} onChange={e => saveShow(hero, { total: parseInt(e.target.value, 10) || 0 })} /></label>}
          <PhotoButton label="Ajouter l’affiche" className="" onPick={img => saveShow(hero, { img })} />
          <button onClick={() => confirm(`Retirer « ${hero.title} » ?`) && remove('shows', hero.id)}>Retirer</button></div>
      </div>}
      {all.length === 0 && <p className="muted">Ajoutez votre premier film ou votre première série.</p>}
      {rows.map(([name, f]) => { const l = all.filter(f); return l.length === 0 ? null : (
        <div key={name}><h3>{name}</h3><div className="posters">{l.map(s => <button key={s.id} className={s.id === hero?.id ? 'on' : ''} aria-pressed={s.id === hero?.id} onClick={() => setSel(s.id)}>
          <img src={art(s)} alt="" /><b>{s.title}</b><span>{s.kind}{s.love ? ' ♥' : ''}</span></button>)}</div></div>); })}
      <form className="card" onSubmit={e => { e.preventDefault(); if (!n.title.trim()) return; const id = newId(); put('shows', id, { title: n.title.trim(), kind: n.kind, st: 'À voir', love: false, ep: 0, total: 0, img: '', art: shows().length % 8, n: Date.now() }); setSel(id); setN({ ...n, title: '' }); }}>
        <input aria-label="Titre à ajouter" placeholder="Titre à ajouter" value={n.title} onChange={e => setN({ ...n, title: e.target.value })} />
        <select aria-label="Film ou série" value={n.kind} onChange={e => setN({ ...n, kind: e.target.value })}><option>Film</option><option>Série</option></select>
        <button className="go wide">Ajouter</button>
      </form>
    </>
  );
}

// ---------- marathons : the two lists asked for, plus any other ----------
const PREMIERE = '2027-12-15';
function marathons(): Item<Mara>[] {
  const base = [['marvel', 'Marvel', '#6b2f2c'], ['hp', 'Harry Potter', '#2f3f55']].map(([id, name, color], n) => ({ id, ...get<Mara>('maras', id, { name, color, n, films: (FILMS as Record<string, string[]>)[name] }) }));
  return [...base, ...list<Mara>('maras').filter(m => m.id !== 'marvel' && m.id !== 'hp').sort((a, b) => a.n - b.n)];
}
/** a film seen counts in every marathon that holds it */
const seen = () => get<{ titles: string[] }>('settings', 'seen', { titles: [] }).titles;
const toggle = (t: string) => { const s = seen(); put('settings', 'seen', { titles: s.includes(t) ? s.filter(x => x !== t) : [...s, t] }); };

function Marathons() {
  const [sel, setSel] = useState('marvel'), [film, setFilm] = useState(''), [name, setName] = useState('');
  const all = marathons(), cur = all.find(m => m.id === sel) ?? all[0], done = seen();
  const next = cur.films.findIndex(f => !done.includes(f)), left = cur.films.filter(f => !done.includes(f)).length;
  const days = Math.round((parse(PREMIERE).getTime() - parse(iso(new Date())).getTime()) / 864e5);
  return (
    <>
      <div className="maras">{all.map(m => { const k = m.films.filter(f => done.includes(f)).length; return (
        <button key={m.id} className={m.id === cur.id ? 'on' : ''} style={{ background: m.color }} aria-pressed={m.id === cur.id} onClick={() => setSel(m.id)}>
          <b>{m.name}</b><span>{k} sur {m.films.length} vus</span><i><em style={{ width: pct(k, m.films.length) + '%' }} /></i></button>); })}</div>
      {cur.id === 'marvel' && days > 0 && <section className="card goal"><div className="figures"><div><b>{days}</b>jours</div></div><div className="grow"><div className="serif" style={{ fontSize: 22 }}>Avengers : Secret Wars</div>
        <p className="muted">Au cinéma le 15 décembre 2027. {left ? `Encore ${left} films : environ un tous les ${Math.max(1, Math.floor(days / left))} jours.` : 'Vous êtes prêts.'}</p></div></section>}
      {next >= 0 && <section className="card goal"><div className="grow"><div className="kicker">prochaine séance · n° {next + 1}</div><div className="serif" style={{ fontSize: 22 }}>{cur.films[next]}</div></div>
        <button className="go" onClick={() => toggle(cur.films[next])}>Vu, au suivant</button></section>}
      {cur.films.length > 0 && next < 0 && <p className="serif cheer">Marathon terminé. Générique de fin.</p>}
      <section className="card"><Title icon="film" a="Dans" b="l’ordre" side="touchez un film vu" />
        <div className="films">{cur.films.map((t, k) => <button key={t + k} className={done.includes(t) ? 'on' : k === next ? 'next' : ''} aria-pressed={done.includes(t)} onClick={() => toggle(t)}><span>{done.includes(t) ? '✓' : k + 1}</span>{t}</button>)}</div>
        <form style={{ marginTop: 10 }} onSubmit={e => { e.preventDefault(); if (!film.trim()) return; const { id, ...data } = cur; put('maras', id, { ...data, films: [...cur.films, film.trim()] }); setFilm(''); }}>
          <input aria-label="Ajouter un film à la suite" placeholder="Ajouter un film à la suite" value={film} onChange={e => setFilm(e.target.value)} />
          <button className="go wide">Ajouter</button>
        </form>
      </section>
      <form className="card" onSubmit={e => { e.preventDefault(); if (!name.trim()) return; const id = newId(); put('maras', id, { name: name.trim(), color: '#56663c', films: [], n: Date.now() }); setSel(id); setName(''); }}>
        <input aria-label="Nom du nouveau marathon" placeholder="Nouveau marathon (nom)" value={name} onChange={e => setName(e.target.value)} />
        <button className="wide">Créer</button>
      </form>
    </>
  );
}

const VIEWS = ['Bibliothèque', 'Films et séries', 'Marathons'];
export default function Culture() {
  const [view, setView] = useState(VIEWS[0]);
  const b = books(), s = shows();
  const reading = b.filter(x => x.st === 'En cours').slice(0, 3), watching = s.filter(x => x.kind === 'Série' && x.st === 'En cours').slice(0, 3);
  return (
    <>
      <Hero img="/bibliotheque.jpg" />
      <div className="glance">
        <section className="card"><div className="kicker">En un coup d’œil</div><div className="figures"><div><b>{b.filter(x => x.st === 'Lu').length}</b>livres lus</div><div><b>{s.filter(x => x.st === 'Vu').length}</b>films et séries vus</div></div></section>
        <section className="card"><div className="kicker">En cours de lecture</div>{reading.length === 0 && <p className="muted">Aucun livre ouvert.</p>}{reading.map(x => <div className="gauge" key={x.id}><div><span>{x.title}</span><span className="muted">{x.pages ? pct(x.page, x.pages) + ' %' : 'p. ' + x.page}</span></div><i style={{ width: pct(x.page, x.pages) + '%' }} /></div>)}</section>
        <section className="card"><div className="kicker">Mes séries</div>{watching.length === 0 && <p className="muted">Aucune série en cours.</p>}{watching.map(x => <div className="gauge" key={x.id}><div><span>{x.title}</span><span className="muted">ép. {x.ep}{x.total ? '/' + x.total : ''}</span></div><i style={{ width: pct(x.ep, x.total) + '%' }} /></div>)}</section>
      </div>
      <div className="script">au coin du feu</div>
      <h1>Culture</h1>
      <div className="row">{VIEWS.map(v => <button key={v} className={view === v ? 'on' : ''} onClick={() => setView(v)}>{v}</button>)}</div>
      {view === VIEWS[0] && <Library />}
      {view === VIEWS[1] && <Cinema />}
      {view === VIEWS[2] && <Marathons />}
    </>
  );
}
