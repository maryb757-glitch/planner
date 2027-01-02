import { useState } from 'react';
import { get, list, newId, put, useStore } from './store';

type Item = { id: string; t: string; done: boolean };
type Shop = { id: string; name: string; kind: string; places: string[]; items: Item[]; usual: string[]; gone?: boolean };

const OUTINGS = [['mtp', 'Polygone Montpellier'], ['bez', 'Polygone Béziers'], ['ody', 'Odysseum']];
const PLACES = [['q', 'Quotidien'], ...OUTINGS];
const KINDS = [['flacons', 'Flacons'], ['courses', 'Courses'], ['bazar', 'Bazar'], ['pharma', 'Pharmacie'], ['livres', 'Livres'], ['viande', 'Boucherie'], ['mode', 'Mode'], ['meubles', 'Ameublement'], ['puericulture', 'Puériculture'], ['jouets', 'Jouets'], ['beaute', 'Beauté']];
const img = (kind: string) => `/shop-${kind}.webp`;

// les magasins de départ : rien n'est écrit tant qu'on ne les modifie pas, pour ne jamais écraser un autre appareil
const shop = (id: string, name: string, kind: string, places: string[]): Shop => ({ id, name, kind, places, items: [], usual: [] });
const BASE = [
  shop('aromazone', 'Aroma-Zone', 'flacons', ['mtp', 'bez']), shop('leclerc', 'Leclerc', 'courses', ['q']), shop('intermarche', 'Intermarché', 'courses', ['q']),
  shop('action', 'Action', 'bazar', ['q']), shop('pharmacie', 'Pharmacie', 'pharma', ['q']), shop('boucherie', 'Boucherie', 'viande', ['q']), shop('cultura', 'Cultura', 'livres', ['ody']),
];
const all = (): Shop[] => [
  ...BASE.map(b => ({ ...get<Shop>('shops', b.id, b), id: b.id })),
  ...list<Shop>('shops').filter(s => !BASE.some(b => b.id === s.id)).sort((a, b) => a.name.localeCompare(b.name)),
].filter(s => !s.gone);
const change = (id: string, f: (s: Shop) => Partial<Shop>) => { const s = all().find(x => x.id === id); if (s) put('shops', id, { ...s, ...f(s) }); };

const left = (s: Shop) => s.items.filter(i => !i.done).length;
const things = (n: number) => `${n} chose${n > 1 ? 's' : ''} à prendre`;
const count = (n: number) => `${n} magasin${n > 1 ? 's' : ''}`;
const flip = (l: string[], id: string) => l.includes(id) ? l.filter(x => x !== id) : [...l, id];

function add(id: string, text: string) {
  const t = text.trim(); if (!t) return;
  change(id, s => {
    const same = s.items.find(i => i.t.toLowerCase() === t.toLowerCase());
    return {
      items: same ? s.items.map(i => i === same ? { ...i, done: false } : i) : [...s.items, { id: newId(), t, done: false }],
      usual: [t, ...s.usual.filter(u => u.toLowerCase() !== t.toLowerCase())].slice(0, 16),
    };
  });
}
const tidy = (id: string) => change(id, s => ({ items: s.items.filter(i => !i.done) }));

function Line({ shopId, item, removable }: { shopId: string; item: Item; removable?: boolean }) {
  return (
    <div className="a-line">
      <button className="a-tick" aria-pressed={item.done} onClick={() => change(shopId, s => ({ items: s.items.map(i => i.id === item.id ? { ...i, done: !i.done } : i) }))}>
        <span aria-hidden="true">{item.done ? '✓' : ''}</span><em>{item.t}</em>
      </button>
      {removable && <button className="ghost" aria-label={`Supprimer ${item.t}`} onClick={() => change(shopId, s => ({ items: s.items.filter(i => i.id !== item.id) }))}>×</button>}
    </div>
  );
}

function Places({ value, toggle }: { value: string[]; toggle: (id: string) => void }) {
  return <div className="row">{PLACES.map(([id, name]) => <button key={id} className="a-chip" aria-pressed={value.includes(id)} onClick={() => toggle(id)}>{name}</button>)}</div>;
}

function List({ s, back }: { s: Shop; back: () => void }) {
  const [draft, setDraft] = useState(''), [edit, setEdit] = useState(false);
  const usual = s.usual.filter(t => !s.items.some(i => i.t.toLowerCase() === t.toLowerCase()));
  return (
    <>
      <button onClick={back}>‹ La rue</button>
      <div className="a-head"><img src={img(s.kind)} alt="" /><h1 className={s.name.length > 14 ? 'long' : ''}>{s.name}</h1></div>
      <section className="card a-sheet">
        <p className="muted">{!s.items.length ? 'Liste vide pour le moment.' : left(s) ? things(left(s)) : 'Tout est dans le panier.'}</p>
        {s.items.map(i => <Line key={i.id} shopId={s.id} item={i} removable />)}
        <form className="a-add" onSubmit={e => { e.preventDefault(); add(s.id, draft); setDraft(''); }}>
          <input aria-label="À acheter" placeholder="Ajouter à la liste" value={draft} onChange={e => setDraft(e.target.value)} />
          <button className="go">Ajouter</button>
        </form>
        {s.items.some(i => i.done) && <button className="wide" onClick={() => tidy(s.id)}>Ranger les articles pris</button>}
      </section>
      {usual.length > 0 && <>
        <div className="script">mes habituels, en un toucher</div>
        <div className="row">{usual.map(t => edit
          ? <button key={t} className="a-chip" aria-label={`Oublier ${t}`} onClick={() => change(s.id, x => ({ usual: x.usual.filter(u => u !== t) }))}>{t} ×</button>
          : <button key={t} className="a-chip dashed" onClick={() => add(s.id, t)}>+ {t}</button>)}
          <button className="ghost" onClick={() => setEdit(!edit)}>{edit ? 'Terminé' : 'Modifier'}</button></div>
      </>}
      <div className="script">où se trouve ce magasin</div>
      <Places value={s.places} toggle={id => { if (s.places.length > 1 || !s.places.includes(id)) change(s.id, x => ({ places: flip(x.places, id) })); }} />
      <button className="ghost a-remove" onClick={() => { if (confirm(`Retirer « ${s.name} » et sa liste ?`)) { put('shops', s.id, { ...s, items: [], usual: [], gone: true }); back(); } }}>Retirer cette devanture</button>
    </>
  );
}

function Trip({ name, shops, back }: { name: string; shops: Shop[]; back: () => void }) {
  const total = shops.reduce((n, s) => n + s.items.length, 0), rest = shops.reduce((n, s) => n + left(s), 0);
  return (
    <>
      <button onClick={back}>‹ La rue</button>
      <div className="script" style={{ marginTop: 12 }}>en sortie</div>
      <h1 style={{ marginBottom: 4 }}>{name}</h1>
      <p>{count(shops.length)} · {things(rest)}</p>
      <div className="a-bar"><span style={{ width: (total ? (total - rest) / total * 100 : 0) + '%' }} /></div>
      {shops.map(s => (
        <section className="card" key={s.id}>
          <div className="a-stop"><img src={img(s.kind)} alt="" /><h3>{s.name}</h3></div>
          {s.items.map(i => <Line key={i.id} shopId={s.id} item={i} />)}
          {!s.items.length && <p className="muted">Rien sur la liste.</p>}
        </section>
      ))}
      {total > 0 && !rest && <>
        <p className="serif a-end">Rien d’oublié, bon retour !</p>
        <button className="wide" onClick={() => { shops.forEach(s => tidy(s.id)); back(); }}>Ranger les articles pris</button>
      </>}
    </>
  );
}

function Add({ first, done, back }: { first: string[]; done: (places: string[]) => void; back: () => void }) {
  const [name, setName] = useState(''), [places, setPlaces] = useState(first), [kind, setKind] = useState('mode'), [error, setError] = useState('');
  return (
    <form onSubmit={e => {
      e.preventDefault();
      if (!name.trim()) return setError('Donnez un nom au magasin.');
      if (!places.length) return setError('Choisissez où il se trouve.');
      const id = newId(); put('shops', id, shop(id, name.trim(), kind, places)); done(places);
    }}>
      <button type="button" onClick={back}>‹ La rue</button>
      <h1 style={{ marginTop: 12 }}>Nouveau <em>magasin</em></h1>
      <input aria-label="Nom du magasin" placeholder="Nom du magasin" maxLength={24} value={name} onChange={e => { setName(e.target.value); setError(''); }} />
      <h3>Où se trouve-t-il ?</h3>
      <p className="muted">Plusieurs choix possibles</p>
      <div className="row">{PLACES.map(([id, n]) => <button type="button" key={id} className="a-chip" aria-pressed={places.includes(id)} onClick={() => { setPlaces(flip(places, id)); setError(''); }}>{n}</button>)}</div>
      <h3>Sa vitrine</h3>
      <div className="row">{KINDS.map(([id, n]) => <button type="button" key={id} className="a-chip" aria-pressed={kind === id} onClick={() => setKind(id)}>{n}</button>)}</div>
      <p className="a-error" role="alert">{error}</p>
      <button className="go wide">Ajouter la devanture</button>
    </form>
  );
}

export default function Achats() {
  useStore();
  const [view, setView] = useState('street'), [tab, setTab] = useState('all'), [place, setPlace] = useState('mtp');
  const shops = all(), at = (id: string) => shops.filter(s => s.places.includes(id));
  const show = (v: string) => { setView(v); scrollTo(0, 0); };
  const back = () => show('street');
  const current = shops.find(s => s.id === view);

  if (view === 'add') return <Add first={tab === 'q' ? ['q'] : tab === 'out' ? [place] : []} back={back}
    done={p => { if (p.includes('q')) setTab('q'); else { setTab('out'); setPlace(p[0]); } back(); }} />;
  if (view === 'trip') return <Trip name={OUTINGS.find(o => o[0] === place)![1]} shops={at(place)} back={back} />;
  if (current) return <List key={current.id} s={current} back={back} />;

  const here = at(place), shown = tab === 'q' ? at('q') : tab === 'out' ? here : shops;
  return (
    <>
      <div className="script" style={{ marginTop: 16 }}>à ne pas oublier</div>
      <h1>Mes <em>achats</em></h1>
      <div className="a-tabs">{[['all', 'Tous les magasins'], ['q', 'Quotidien'], ['out', 'Sortie']].map(([id, n]) => <button key={id} aria-pressed={tab === id} onClick={() => setTab(id)}>{n}</button>)}</div>
      {tab === 'out' && <>
        <div className="a-places">{OUTINGS.map(([id, n]) => { const l = at(id), r = l.reduce((t, s) => t + left(s), 0); return (
          <button key={id} aria-pressed={place === id} onClick={() => setPlace(id)}><span className="serif">{n}</span><small>{count(l.length)}{r ? ' · ' + r : ''}</small></button>); })}</div>
        <div className="a-go"><span>{here.length ? `${count(here.length)} · ${things(here.reduce((t, s) => t + left(s), 0))}` : 'Aucun magasin ici pour le moment.'}</span>
          {here.length > 0 && <button className="go" onClick={() => show('trip')}>On y va</button>}</div>
      </>}
      <div className="a-street">
        {shown.map(s => (
          <button key={s.id} className="a-shop" aria-label={`${s.name}, ${things(left(s))}`} onClick={() => show(s.id)}>
            <img src={img(s.kind)} alt="" />
            <span className={s.name.length > 11 ? 'sign long' : 'sign'}>{s.name}</span>
            {s.items.length > 0 && <span className={left(s) ? 'badge' : 'badge ok'}>{left(s) || '✓'}</span>}
          </button>
        ))}
        <button className="a-new" onClick={() => show('add')}>+ Un magasin</button>
      </div>
    </>
  );
}
