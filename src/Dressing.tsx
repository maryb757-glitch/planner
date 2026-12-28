import { useState } from 'react';
import { get, list, newId, put, remove } from './store';
import { iso } from './days';
import { PhotoButton, Sheet } from './ui';
import { CATS, Outfit, Photo, Thumb, allLooks, pieces, type Look, type Piece } from './wardrobe';
import { META, WEATHER, generate } from './generator';

const MOMENTS = { T: 'Travail', M: 'Avec les filles', W: 'Week-end', S: 'Sortie' } as const;
type Temp = keyof typeof WEATHER;
type Buy = { id: string; name: string; brand: string; price: number; link: string; cat: string; photo: string };
const euro = (n: number) => n.toLocaleString('fr-FR', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }) + ' €';

export default function Dressing() {
  const [view, setView] = useState('day');
  const [moment, setMoment] = useState<string>('W');
  const [temp, setTemp] = useState<Temp>('frais');
  const [rain, setRain] = useState(false);
  const [idx, setIdx] = useState(0);
  const [shown, setShown] = useState<Look | null>(null);
  const [fail, setFail] = useState(false);
  const [cat, setCat] = useState(CATS[0]);
  const [sel, setSel] = useState<string[]>([]);
  const [open, setOpen] = useState<Piece | null>(null);

  const all = pieces(), keys = new Set(all.map(p => p.key));
  const season = temp === 'chaud' || temp === 'doux' ? 'e' : 'h';
  const looks = allLooks().filter(l => l.p.every(k => keys.has(k)));
  const pool = looks.filter(l => (!l.s || l.s === season) && l.m.includes(moment));
  const current = shown ?? pool[idx % Math.max(1, pool.length)];
  const today = iso(new Date()), worn = get<Look | null>('worn', today, null);
  const reset = () => { setIdx(0); setShown(null); setFail(false); };

  const auto = () => {
    // the generator works with the built-in piece numbers
    const gone = Object.keys(META).map(Number).filter(i => !all.some(p => p.index === i));
    const num = (k: string) => all.find(p => p.key === k)?.index ?? -1;
    const g = generate(temp, rain, moment, gone, current ? current.p.map(num) : []);
    setFail(!g);
    if (g) setShown({ id: 'gen', name: String(g.name), m: moment, s: season, p: g.p.map((i: number) => all.find(p => p.index === i)!.key), ph: -1 });
  };

  return (
    <>
      <h1>Mon <em>dressing</em></h1>
      <div className="row">{[['day', 'Tenue du jour'], ['book', 'Lookbook'], ['items', 'Mes pièces'], ['buy', 'À acheter']].map(([v, n]) => <button key={v} className={view === v ? 'on' : ''} onClick={() => setView(v)}>{n}</button>)}</div>

      {view === 'day' && <>
        <div className="row">{Object.entries(MOMENTS).map(([k, n]) => <button key={k} className={moment === k ? 'on' : ''} onClick={() => { setMoment(k); reset(); }}>{n}</button>)}</div>
        <div className="row">{(Object.keys(WEATHER) as Temp[]).map(k => <button key={k} className={temp === k ? 'on' : ''} onClick={() => { setTemp(k); reset(); }}>{WEATHER[k].label} {WEATHER[k].t}</button>)}
          <button className={rain ? 'on' : ''} onClick={() => { setRain(!rain); reset(); }}>Pluie</button></div>
        <button className="go wide" style={{ marginBottom: 10 }} onClick={auto}>Générer une tenue selon la météo</button>
        {fail && <p className="alert">Pas assez de pièces pour ces critères.</p>}
        {current ? <section className="card" style={{ textAlign: 'center' }}>
          <h2>{current.name}</h2>
          <Outfit look={current} w={240} />
          <div className="row" style={{ justifyContent: 'center', marginTop: 8 }}>
            <button onClick={() => { setShown(null); setIdx(idx + 1); }}>Autre idée</button>
            <button className="go" onClick={() => put('worn', today, current)}>{worn && worn.p.join() === current.p.join() ? 'Portée aujourd’hui ✓' : 'Je la porte'}</button>
          </div>
          {current.id === 'gen' && <button onClick={() => { const id = newId(); put('looks', id, { ...current, id }); setShown({ ...current, id }); }}>Garder cette tenue</button>}
        </section> : <p className="muted">Aucune tenue enregistrée pour ces critères : essayez « Générer ».</p>}
      </>}

      {view === 'book' && <div className="grid2">{looks.map(l => (
        <div key={l.id} className="card" style={{ padding: 8, textAlign: 'center' }}>
          <button className="ghost" style={{ display: 'block', width: '100%', padding: 0 }} aria-label={'Voir ' + l.name} onClick={() => { setShown(l); setView('day'); }}>
            {l.ph >= 0 ? <Photo n={l.ph} w={140} /> : <Outfit look={l} thumb={40} />}
          </button>
          <div className="serif" style={{ fontSize: 17 }}>{l.name}</div>
          {!l.id.startsWith('base') && <button className="ghost" onClick={() => confirm('Supprimer cette tenue ?') && remove('looks', l.id)}>Supprimer</button>}
        </div>))}</div>}

      {view === 'items' && <Items all={all} cat={cat} setCat={setCat} sel={sel} setOpen={setOpen} />}
      {view === 'buy' && <Buys />}

      {sel.length > 0 && view === 'items' && <button className="go wide" onClick={() => {
        const id = newId(), look = { id, name: 'Ma tenue ' + (list('looks').length + 1), m: moment, s: '', p: sel, ph: -1 };
        put('looks', id, look); setSel([]); setShown(look); setView('day');
      }}>Créer la tenue ({sel.length})</button>}

      {open && <Sheet title={open.name} close={() => setOpen(null)}>
        <div style={{ textAlign: 'center' }}><Thumb piece={open} w={180} /></div>
        <PhotoButton label={get('photos', open.key, '') ? 'Changer la photo' : 'Remplacer par une photo'} onPick={url => put('photos', open.key, url)} />
        {get('photos', open.key, '') && <button className="wide" onClick={() => remove('photos', open.key)}>Revenir au dessin</button>}
        <button className="wide" onClick={() => { setSel(sel.includes(open.key) ? sel.filter(k => k !== open.key) : [...sel, open.key]); setOpen(null); }}>{sel.includes(open.key) ? 'Enlever de ma tenue' : 'Choisir pour une tenue'}</button>
        <button className="wide" onClick={() => { if (!confirm('Retirer cette pièce du dressing ?')) return; put('gone', open.key, true); setSel(sel.filter(k => k !== open.key)); setOpen(null); }}>Retirer du dressing</button>
      </Sheet>}
    </>
  );
}

function Items({ all, cat, setCat, sel, setOpen }: { all: Piece[]; cat: string; setCat: (c: string) => void; sel: string[]; setOpen: (p: Piece) => void }) {
  const [name, setName] = useState('');
  return <>
    <div className="row">{CATS.map(c => <button key={c} className={cat === c ? 'on' : ''} onClick={() => setCat(c)}>{c}</button>)}</div>
    <div className="grid3">{all.filter(p => p.cat === cat).map(p => (
      <button key={p.key} style={{ height: 'auto', flexDirection: 'column', padding: '6px 2px', borderRadius: 20, borderColor: sel.includes(p.key) ? 'var(--green)' : 'transparent', borderWidth: 2 }} onClick={() => setOpen(p)}>
        <Thumb piece={p} w={92} /><span style={{ fontSize: 11 }}>{p.name}</span></button>))}</div>
    <form className="card" style={{ marginTop: 14 }} onSubmit={e => { e.preventDefault(); if (!name.trim()) return; put('pieces', newId(), { cat, name: name.trim() }); setName(''); }}>
      <h3>Ajouter une pièce dans « {cat} »</h3>
      <input aria-label="Nom de la pièce" placeholder="Ex. Pull col rond gris" value={name} onChange={e => setName(e.target.value)} />
      <button className="go wide">Ajouter</button>
    </form>
  </>;
}

function Buys() {
  const empty = { name: '', brand: '', price: '', link: '', cat: CATS[0], photo: '' };
  const [f, setF] = useState(empty);
  const buys = list<Buy>('buys');
  return <>
    <p className="muted">{buys.length ? `${buys.length} envie${buys.length > 1 ? 's' : ''} · ${euro(buys.reduce((t, b) => t + b.price, 0))} au total` : 'Rien à acheter pour le moment.'}</p>
    {buys.map(b => <div key={b.id} className="card" style={{ display: 'flex', gap: 12 }}>
      <div role="img" aria-label={b.name} style={{ width: 96, height: 120, flex: 'none', borderRadius: 16, background: `#F1EADD ${b.photo ? `url("${b.photo}")` : ''} center/contain no-repeat` }} />
      <div className="grow"><div className="serif" style={{ fontSize: 20 }}>{b.name}</div><div className="muted">{b.brand}</div><div className="serif" style={{ fontSize: 22 }}>{b.price ? euro(b.price) : 'Prix à noter'}</div>
        {/^https?:\/\//.test(b.link) && <a href={b.link} target="_blank" rel="noopener noreferrer">Voir en boutique</a>}
        <div className="row"><button className="go" onClick={() => { const id = newId(); put('pieces', id, { cat: b.cat, name: b.name }); if (b.photo) put('photos', id, b.photo); remove('buys', b.id); }}>Achetée</button>
          <button onClick={() => confirm('Retirer de la liste ?') && remove('buys', b.id)}>Retirer</button></div></div></div>)}
    <form className="card" onSubmit={e => { e.preventDefault(); if (!f.name.trim()) return; put('buys', newId(), { ...f, name: f.name.trim(), price: parseFloat(f.price.replace(/[^0-9,.]/g, '').replace(',', '.')) || 0 }); setF(empty); }}>
      <h3>Ajouter une envie</h3>
      <input aria-label="Nom de la pièce" placeholder="Nom de la pièce" value={f.name} onChange={e => setF({ ...f, name: e.target.value })} />
      <input aria-label="Marque" placeholder="Marque" value={f.brand} onChange={e => setF({ ...f, brand: e.target.value })} />
      <input aria-label="Prix en euros" placeholder="Prix en euros" inputMode="decimal" value={f.price} onChange={e => setF({ ...f, price: e.target.value })} />
      <input aria-label="Lien de la boutique" placeholder="Lien de la boutique (facultatif)" value={f.link} onChange={e => setF({ ...f, link: e.target.value })} />
      <select aria-label="Catégorie" value={f.cat} onChange={e => setF({ ...f, cat: e.target.value })}>{CATS.map(c => <option key={c}>{c}</option>)}</select>
      <PhotoButton className="wide" label={f.photo ? 'Photo ajoutée ✓ (changer)' : 'Ajouter une photo'} onPick={photo => setF(x => ({ ...x, photo }))} />
      <button className="go wide">Ajouter à la liste</button>
    </form>
  </>;
}
