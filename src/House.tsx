// Maison : ménage (avec le bouquet), roulement du linge, entretien, garanties, décoration
import { useState, type ReactNode } from 'react';
import { get, list, newId, put, remove } from './store';
import { addDays, fmt, iso, members, parse } from './days';
import { Hero, Title } from './deco';
import { PhotoButton } from './ui';

type Chore = { day: number; what: string; room: string };
type Upkeep = { what: string; every: number; last: string };
type Warranty = { name: string; bought: string; years: string };
type Art = { name: string; price: number; url: string; done: boolean };
type Deco = { steps: boolean[]; arts: Art[] };

const DAYS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
const num = (v: unknown) => Number(String(v).replace(',', '.')) || 0;
const fr = (d: string) => d.split('-').reverse().join('/');
const euro = (n: number) => n.toLocaleString('fr-FR', { maximumFractionDigits: 2 }) + ' €';
const todayIndex = () => (new Date().getDay() + 6) % 7;
const dateOfDay = (i: number) => iso(addDays(new Date(), i - todayIndex()));
const addMonths = (d: string, n: number) => { const x = parse(d), dom = x.getDate(); x.setDate(1); x.setMonth(x.getMonth() + n); x.setDate(Math.min(dom, new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate())); return iso(x); };
const daysUntil = (d: string) => Math.round((parse(d).getTime() - parse(iso(new Date())).getTime()) / 864e5);
const dueLabel = (n: number) => n < 0 ? 'en retard' : n === 0 ? 'à faire' : `dans ${n} j`;

const Del = ({ what, col, id }: { what: string; col: string; id: string }) =>
  <button className="ghost" aria-label={`Supprimer ${what}`} onClick={() => { if (confirm(`Supprimer « ${what} » ?`)) remove(col, id); }}>×</button>;
const Add = ({ onSubmit, children }: { onSubmit: () => void; children: ReactNode }) =>
  <form style={{ marginTop: 10 }} onSubmit={e => { e.preventDefault(); onSubmit(); }}>{children}<button className="go wide">Ajouter</button></form>;

const chores = () => list<Chore>('chores');
const doneOn = (date: string) => get<{ ids: string[] }>('choredone', date, { ids: [] }).ids;

// ---------- cleaning, with the bouquet of the day ----------
/** things to do or buy, filled here or from Notes */
function Errands() {
  const [what, setWhat] = useState('');
  const l = list<{ list: string; what: string; done: boolean; n: number }>('todos').filter(t => t.list === 'house').sort((a, b) => a.n - b.n);
  return (
    <section className="card"><h2>À faire <em>et à acheter</em></h2>
      {l.map(({ id, ...t }) => <div className="line" key={id}><label className="grow check"><input type="checkbox" checked={t.done} onChange={() => put('todos', id, { ...t, done: !t.done })} /><span className={t.done ? 'struck' : ''}>{t.what}</span></label><Del what={t.what} col="todos" id={id} /></div>)}
      <form className="inline" onSubmit={e => { e.preventDefault(); if (!what.trim()) return; put('todos', newId(), { list: 'house', what: what.trim(), done: false, n: Date.now() }); setWhat(''); }}>
        <input aria-label="À faire ou à acheter" placeholder="À faire ou à acheter" value={what} onChange={e => setWhat(e.target.value)} /><button>Ajouter</button></form>
    </section>
  );
}

function Cleaning() {
  const [day, setDay] = useState(todayIndex);
  const [t, setT] = useState({ what: '', room: '' });
  const date = dateOfDay(day), done = doneOn(date);
  const tasks = chores().filter(c => c.day === day).sort((a, b) => a.what.localeCompare(b.what));
  const n = tasks.filter(c => done.includes(c.id)).length;
  const shown = tasks.length ? Math.round(n / tasks.length * 8) : 0;
  const order = [6, 7, 2, 3, 4, 5, 8, 9];
  const full = DAYS.filter((_, i) => { const l = chores().filter(c => c.day === i), d = doneOn(dateOfDay(i)); return l.length > 0 && l.every(c => d.includes(c.id)); }).length;
  const cheer = !tasks.length ? 'Journée libre.' : n === tasks.length ? 'La maison est en ordre.' : n === 0 ? 'Le vase attend ses premières fleurs.' : 'Une fleur de plus.';
  return (
    <>
      <div className="row">{DAYS.map((d, i) => <button key={d} className={day === i ? 'on' : ''} onClick={() => setDay(i)}>{d.slice(0, 3)}</button>)}</div>
      <div className="cols">
        <section className="card"><Title icon="house" a={DAYS[day]} b={fmt(parse(date), { day: 'numeric', month: 'long' })} side={`${n} sur ${tasks.length}`} />
          {tasks.length === 0 && <p className="muted">Rien de prévu : journée libre.</p>}
          {tasks.map(c => <div className="line" key={c.id}><label className="grow check">
            <input type="checkbox" checked={done.includes(c.id)} onChange={() => put('choredone', date, { ids: done.includes(c.id) ? done.filter(x => x !== c.id) : [...done, c.id] })} />
            <span className={done.includes(c.id) ? 'struck' : ''}>{c.what}<br /><span className="muted">{c.room}</span></span></label><Del what={c.what} col="chores" id={c.id} /></div>)}
          <Add onSubmit={() => { if (!t.what.trim()) return; put('chores', newId(), { day, what: t.what.trim(), room: t.room.trim() }); setT({ what: '', room: '' }); }}>
            <input aria-label="Nouvelle tâche" placeholder={`Nouvelle tâche du ${DAYS[day].toLowerCase()}`} value={t.what} onChange={e => setT({ ...t, what: e.target.value })} />
            <input aria-label="Pièce" placeholder="Pièce" value={t.room} onChange={e => setT({ ...t, room: e.target.value })} />
          </Add>
        </section>
        <section className="card bouquet"><div className="kicker">Le bouquet du jour</div>
          <div className="vase" aria-hidden="true">{Array.from({ length: 10 }, (_, i) => <img key={i} src={`/bouquet/${i}.webp`} alt="" className={i < 2 || order.indexOf(i) < shown ? '' : 'wait'} />)}</div>
          <p className="serif cheer" aria-live="polite">{cheer}</p>
          <p className="muted">{full} {full > 1 ? 'journées accomplies' : 'journée accomplie'} cette semaine</p>
        </section>
      </div>
    </>
  );
}

// ---------- laundry rotation : wash and dry Mon/Wed/Fri/Sun, fold the other days ----------
const washes = (i: number) => i % 2 === 0;
const stepsOf = (i: number) => washes(i) ? ['Lavé', 'Séché'] : ['Plié'];
const baskets = () => get<string[]>('settings', 'baskets', ['Les filles', 'Nous', 'Cuisine et maison']);
const laundry = (date: string) => get<{ done: string[] }>('laundry', date, { done: [] }).done;
const basketFull = (i: number, name: string) => { const d = laundry(dateOfDay(i)); return stepsOf(i).every(s => d.includes(name + '|' + s)); };

function Laundry() {
  const [day, setDay] = useState(todayIndex);
  const [name, setName] = useState('');
  const date = dateOfDay(day), done = laundry(date), all = baskets();
  const ready = all.filter(b => basketFull(day, b)).length;
  return (
    <section className="card"><Title icon="hanger" a="Mon roulement du" b="linge" side={`${ready} sur ${all.length} paniers`} />
      <div className="rota">{DAYS.map((d, i) => { const ok = all.length > 0 && all.every(b => basketFull(i, b)); return (
        <button key={d} className={(day === i ? 'on ' : washes(i) ? 'wash ' : 'fold ') + (i === todayIndex() ? 'now' : '')} aria-pressed={day === i} onClick={() => setDay(i)}>
          <b>{d.slice(0, 3)}</b><span>{ok ? '✓ fait' : washes(i) ? 'Laver' : 'Plier'}</span></button>); })}</div>
      <p className="serif" style={{ fontSize: 22 }}>{DAYS[day]} : {washes(day) ? 'laver et sécher' : 'plier'}</p>
      {all.map((b, i) => { const got = stepsOf(day).filter(s => done.includes(b + '|' + s)).length; return (
        <div className="line basket-line" key={b}>
          <span className="basket" aria-hidden="true"><i style={{ height: washes(day) ? 16 - got * 6 : 4 + got * 9, background: ['#c98f86', '#8fa0b5', '#a5ad99', '#d8b25e'][i % 4] }} /></span>
          <span className="grow">{b}</span>
          {stepsOf(day).map(s => { const k = b + '|' + s, on = done.includes(k); return (
            <button key={s} className={on ? 'on' : ''} aria-pressed={on} onClick={() => put('laundry', date, { done: on ? done.filter(x => x !== k) : [...done, k] })}>{on ? s + ' ✓' : s}</button>); })}
          <button className="ghost" aria-label={`Supprimer le panier ${b}`} onClick={() => confirm(`Supprimer le panier « ${b} » ?`) && put('settings', 'baskets', all.filter(x => x !== b))}>×</button>
        </div>); })}
      {all.length > 0 && ready === all.length && <p className="serif cheer">{washes(day) ? 'Tout est propre et sec.' : 'Tout est plié, les armoires vous remercient.'}</p>}
      <Add onSubmit={() => { const n = name.trim(); if (!n || all.includes(n)) return; put('settings', 'baskets', [...all, n]); setName(''); }}>
        <input aria-label="Nouveau panier" placeholder="Nouveau panier" value={name} onChange={e => setName(e.target.value)} />
      </Add>
    </section>
  );
}

// ---------- upkeep and warranties ----------
const upkeeps = () => list<Upkeep>('upkeeps').map(u => ({ ...u, n: u.last ? daysUntil(addMonths(u.last, u.every)) : 0 })).sort((a, b) => a.n - b.n);
const warrantyEnd = (g: Warranty) => g.bought > '1990' && num(g.years) > 0 ? addMonths(g.bought, num(g.years) * 12) : '';

function Care() {
  const [u, setU] = useState({ what: '', every: '' });
  return (
    <section className="card"><Title icon="gear" a="Mon" b="entretien" side="le plus urgent en premier" />
      {upkeeps().length === 0 && <p className="muted">Ajoutez par exemple le détartrage de la bouilloire ou le filtre du lave-linge.</p>}
      {upkeeps().map(x => <div className="item" key={x.id}>
        <div className="row"><span className="grow">{x.what}<br /><span className="muted">tous les {x.every} mois · {x.last ? 'fait le ' + fr(x.last) : 'jamais noté'}</span></span>
          <span className={x.n <= 7 ? 'tag urgent' : 'tag done'}>{dueLabel(x.n)}</span></div>
        <div className="row"><button onClick={() => put('upkeeps', x.id, { what: x.what, every: x.every, last: iso(new Date()) })}>Fait aujourd’hui</button>
          <label className="muted grow">Dernière fois<input type="date" value={x.last} onChange={e => put('upkeeps', x.id, { what: x.what, every: x.every, last: e.target.value })} /></label><Del what={x.what} col="upkeeps" id={x.id} /></div>
      </div>)}
      <Add onSubmit={() => { const every = Math.round(num(u.every)); if (!u.what.trim() || every <= 0) return; put('upkeeps', newId(), { what: u.what.trim(), every, last: '' }); setU({ what: '', every: '' }); }}>
        <input aria-label="Appareil ou tâche" placeholder="Appareil ou tâche" value={u.what} onChange={e => setU({ ...u, what: e.target.value })} />
        <input aria-label="Tous les combien de mois" inputMode="numeric" placeholder="Tous les … mois" value={u.every} onChange={e => setU({ ...u, every: e.target.value })} />
      </Add>
    </section>
  );
}

function Warranties() {
  const [name, setName] = useState('');
  const today = iso(new Date());
  return (
    <section className="card"><Title icon="wallet" a="Mes" b="garanties" side="gardez vos factures" />
      {list<Warranty>('warranties').sort((a, b) => a.name.localeCompare(b.name)).map(g => {
        const end = warrantyEnd(g), set = (p: Partial<Warranty>) => put('warranties', g.id, { name: g.name, bought: g.bought, years: g.years, ...p });
        return <div className="item" key={g.id}>
          <div className="row"><span className="grow">{g.name}<br /><span className="muted">{end ? 'jusqu’au ' + fr(end) : 'date d’achat et durée à noter'}</span></span>
            <span className={!end ? 'tag' : end < today ? 'tag urgent' : 'tag done'}>{!end ? 'À compléter' : end < today ? 'Expirée' : 'En cours'}</span><Del what={g.name} col="warranties" id={g.id} /></div>
          <div className="row"><label className="muted grow">Acheté le<input type="date" value={g.bought} onChange={e => set({ bought: e.target.value })} /></label>
            <label className="muted" style={{ width: 90 }}>Années<input inputMode="numeric" value={g.years} onChange={e => set({ years: e.target.value })} /></label></div>
        </div>; })}
      <Add onSubmit={() => { if (!name.trim()) return; put('warranties', newId(), { name: name.trim(), bought: '', years: '' }); setName(''); }}>
        <input aria-label="Objet ou appareil" placeholder="Objet ou appareil" value={name} onChange={e => setName(e.target.value)} />
      </Add>
    </section>
  );
}

// ---------- decoration, one room every two months ----------
const who = (id: string) => members().find(m => m.id === id)?.name;
const colors = (s: string) => s.split(',').map(c => c.split('|'));
const rooms = () => [
  ['bain', 'Salle de bain', 'Raiponce', '● en cours', 'Écru|#efe6d2,Beige|#d8c6a6,Lavande|#b9a8d0,Glycine|#8c72ae,Feuillage|#6f8455', 'Féerique, végétale, lumineuse', 'Glycines, fleurs, lanternes, paniers naturels, accessoires dorés', 'Un jardin suspendu et lumineux'],
  ['parents', 'Chambre parentale', 'La Belle et la Bête', 'mars–avr. 2027', 'Ivoire|#f3ecdc,Beige lin|#d5c4a8,Bleu poudré|#a9bfd0,Bordeaux|#6e1f2c,Or patiné|#a98a4e', 'Romantique, royale, élégante', 'Rose enchantée, château, tête de lit sculptée, dorures, coussins en velours', 'Un château romantique'],
  ['salon', 'Salon et salle à manger', 'Mickey et Minnie', 'mai–juin 2027', 'Beige|#d8c6a6,Écru|#efe6d2,Blanc|#fbfaf6,Noir|#2b2624', 'Chaleureuse, familiale, élégante', 'Silhouettes discrètes, oreilles de Mickey, illustrations élégantes, références vintage', 'Disney subtil, cottage anglais · à Noël : rouge, vert et blanc'],
  ['entree', 'Entrée et couloir', 'Main Street U.S.A.', 'juil.–août 2027', 'Crème|#f2e8d0,Beige|#d8c6a6,Bordeaux|#6e1f2c,Vert profond|#2f4636,Doré|#b89352', 'Rue américaine vintage, élégante et accueillante', 'Enseignes vintage, cadres, affiches rétro, détails architecturaux, éclairages chaleureux', 'Les petites rues américaines du début du XXe siècle'],
  ['salome', who('salome') ? `Chambre de ${who('salome')}` : 'Chambre de la grande', 'La Reine des Neiges', 'sept.–oct. 2027', 'Blanc|#fbfaf6,Bleu glacier|#c9dfe8,Bleu clair|#a9c8e4,Argenté|#c3c6cc', 'Hivernale, féerique, lumineuse', 'Flocons, cristaux, neige, références à Elsa et Anna', 'Palais de glace, mais chambre douce au quotidien'],
  ['rachel', who('rachel') ? `Chambre de ${who('rachel')}` : 'Chambre de la petite', 'Bambi et Panpan', 'nov.–déc. 2027', 'Beige|#d8c6a6,Écru|#efe6d2,Vert sauge|#9caa8c,Brun doux|#8a6a52,Rose poudré|#d9aca4', 'Forêt enchantée, douce et naturelle', 'Petits animaux de la forêt, feuillages, champignons et fleurs', 'Une forêt poétique, tendre et intemporelle'],
  ['cuisine', 'Cuisine', 'Ratatouille', 'janv.–févr. 2028', 'Crème|#f2e8d0,Blanc cassé|#f6f2e8,Bleu|#3d5a80,Rouge|#a63d32,Bois|#a57c52', 'Bistrot parisien, cuisine française traditionnelle', 'Rémy, affiches culinaires, herbes aromatiques, bocaux, accessoires', 'Un petit restaurant parisien chaleureux'],
  ['bureau', who('paul') ? `Bureau de ${who('paul')}` : 'Bureau', 'Star Wars', 'mars–avr. 2028', 'Noir|#222022,Gris|#6f7176,Bois foncé|#4e3a2a,Métal|#9ea3a8', 'Galactique, sobre et masculine', 'Affiches, objets de collection, planètes', 'Un bureau adulte et fonctionnel'],
  ['wc', 'Toilettes', 'Alice au pays des merveilles', 'mai–juin 2028', 'Crème|#f2e8d0,Vert sauge|#8b9471,Doré|#b89352,Rouge|#a63d32', 'Cabinet de curiosités, doux et précieux', 'Lapin blanc, cartes à jouer, tasses fleuries, cadres dorés', 'Une parenthèse malicieuse'],
  ['cellier', 'Cellier et buanderie', 'Blanche-Neige', 'juil.–août 2028', 'Crème|#f2e8d0,Vert olive|#67744c,Osier|#b08a55,Rouge pomme|#a63d32', 'Chaumière dans la forêt', 'Pommes, champignons, paniers en osier, bocaux étiquetés', 'Ordonné et chaleureux'],
].map(([key, room, theme, when, c, mood, items, spirit]) => ({ key, room, theme, when, colors: colors(c), mood, items, spirit }));

const STEPS = ['Photos et analyse de l’existant', 'Visuel de la pièce', 'Liste des articles et prix', 'Budget validé', 'Achats terminés', 'Installation'];
const photo = (key: string) => get<{ src: string }>('deco-photos', key, { src: '' }).src;
const decoOf = (key: string) => get<Deco>('deco', key, { steps: [false, !!photo(key), false, false, false, false], arts: [] });

function Decoration() {
  const [sel, setSel] = useState('bain');
  const [a, setA] = useState({ name: '', price: '', url: '' });
  const all = rooms(), r = all.find(x => x.key === sel)!, st = decoOf(sel), src = photo(sel);
  const paint = (c: string[][]) => `linear-gradient(135deg,${c.map(x => x[1]).join(',')})`;
  const save = (p: Partial<Deco>) => put('deco', sel, { steps: st.steps, arts: st.arts, ...p });
  const finished = all.filter(x => decoOf(x.key).steps.every(Boolean)).length;
  const total = st.arts.reduce((s, x) => s + x.price, 0), left = st.arts.filter(x => !x.done).reduce((s, x) => s + x.price, 0);
  return (
    <>
      <div className="row"><span className="script grow">une pièce tous les deux mois</span><span className="muted">{finished} pièce{finished > 1 ? 's' : ''} sur {all.length}</span></div>
      <div className="progress"><i style={{ width: finished / all.length * 100 + '%' }} /></div>
      <div className="rooms">{all.map(x => { const fin = decoOf(x.key).steps.every(Boolean), img = photo(x.key); return (
        <button key={x.key} className={(sel === x.key ? 'on ' : '') + (fin ? 'finished' : '')} aria-pressed={sel === x.key} onClick={() => setSel(x.key)}>
          <span className="thumb" style={{ background: paint(x.colors) }}>{img && <img src={img} alt="" />}</span>
          <small>{fin ? '✓ terminée' : x.when}</small><b>{x.room}</b></button>); })}</div>
      <section className="card room">
        <div className="visual" style={{ background: src ? '#2f2721' : paint(r.colors) }}>{src ? <img src={src} alt={`Visuel : ${r.room}`} /> : <span>Visuel à créer</span>}</div>
        <div className="kicker">{r.room}</div>
        <h2>{r.theme}</h2>
        <div className="swatches">{r.colors.map(([n, hex]) => <span key={n}><i style={{ background: hex }} />{n}</span>)}</div>
        {[['Ambiance', r.mood], ['Éléments', r.items], ['Esprit', r.spirit]].map(([k, v]) => <p key={k}><span className="muted">{k}</span><br />{v}</p>)}
        <PhotoButton label={src ? 'Changer le visuel' : 'Ajouter un visuel'} className="wide" onPick={url => put('deco-photos', sel, { src: url })} />
      </section>
      <div className="cols">
        <section className="card"><Title icon="calendar" a="Les" b="étapes" side={`${st.steps.filter(Boolean).length} sur 6`} />
          {STEPS.map((what, k) => <div className="line" key={what}><label className="grow check"><input type="checkbox" checked={st.steps[k]} onChange={() => save({ steps: st.steps.map((v, i) => i === k ? !v : v) })} /><span className={st.steps[k] ? 'struck' : ''}>{what}</span></label></div>)}
        </section>
        <section className="card"><Title icon="wallet" a="Liste" b="d’achats" side={st.arts.length ? `total ${euro(total)} · reste ${euro(left)}` : 'total 0 €'} />
          {st.arts.length === 0 && <p className="muted">Aucun article pour le moment.</p>}
          {st.arts.map((x, k) => <div className="line" key={k}><label className="grow check"><input type="checkbox" checked={x.done} onChange={() => save({ arts: st.arts.map((y, i) => i === k ? { ...y, done: !y.done } : y) })} /><span className={x.done ? 'struck' : ''}>{x.name}</span></label>
            {x.url && <a href={x.url} target="_blank" rel="noopener noreferrer">lien ↗</a>}<span>{x.price ? euro(x.price) : '—'}</span>
            <button className="ghost" aria-label={`Supprimer ${x.name}`} onClick={() => confirm(`Supprimer « ${x.name} » ?`) && save({ arts: st.arts.filter((_, i) => i !== k) })}>×</button></div>)}
          <Add onSubmit={() => { if (!a.name.trim()) return; const url = /^https?:\/\//i.test(a.url.trim()) ? a.url.trim() : ''; save({ arts: [...st.arts, { name: a.name.trim(), price: Math.max(0, num(a.price)), url, done: false }] }); setA({ name: '', price: '', url: '' }); }}>
            <input aria-label="Article" placeholder="Article" value={a.name} onChange={e => setA({ ...a, name: e.target.value })} />
            <input aria-label="Prix en euros" inputMode="decimal" placeholder="Prix €" value={a.price} onChange={e => setA({ ...a, price: e.target.value })} />
            <input aria-label="Lien" placeholder="Lien (SHEIN…)" value={a.url} onChange={e => setA({ ...a, url: e.target.value })} />
          </Add>
        </section>
      </div>
      <section className="card"><div className="kicker">notre fil conducteur</div><p>Des univers différents, mais adultes et harmonieux · matières chaleureuses : bois, velours, fibres naturelles · références élégantes, sans surcharge · adapté aux enfants et aux animaux · solutions réversibles (location) · achats raisonnables.</p></section>
    </>
  );
}

const VIEWS = ['Ménage', 'Lessive', 'Entretien', 'Garanties', 'Décoration'];
export default function House() {
  const [view, setView] = useState('Ménage');
  const late = upkeeps().filter(u => u.n < 0).length;
  const toDo = baskets().filter(b => !basketFull(todayIndex(), b)).length;
  const deadlines = [
    ...upkeeps().map(u => ({ id: u.id, name: u.what, n: u.n })),
    ...list<Warranty>('warranties').filter(g => warrantyEnd(g)).map(g => ({ id: g.id, name: 'Garantie ' + g.name, n: daysUntil(warrantyEnd(g)) })).filter(g => g.n >= 0),
  ].sort((a, b) => a.n - b.n).slice(0, 4);
  const perDay = DAYS.map((_, i) => chores().filter(c => c.day === i).length), max = Math.max(1, ...perDay);
  return (
    <>
      <Hero img="/rosiers.jpg" />
      <div className="glance">
        <section className="card"><div className="kicker">En un coup d’œil</div><div className="figures"><div><b>{late}</b>entretien{late > 1 ? 's' : ''} en retard</div><div><b>{toDo}</b>panier{toDo > 1 ? 's' : ''} de linge à traiter</div></div></section>
        <section className="card"><div className="kicker">Échéances</div>{deadlines.length ? deadlines.map(d => <div className="soon" key={d.id}><span>{d.name}</span><span className="muted">{dueLabel(d.n)}</span></div>) : <p className="muted">Rien à surveiller.</p>}</section>
        <section className="card"><div className="kicker">Tâches de la semaine</div><div className="bars">{perDay.map((n, i) => <div key={i} className={i === todayIndex() ? 'now' : ''}><small>{n || ''}</small><i style={{ height: n / max * 44 }} />{DAYS[i][0]}</div>)}</div></section>
      </div>
      <div className="script">chez nous</div>
      <h1>Maison</h1>
      <div className="row">{VIEWS.map(v => <button key={v} className={view === v ? 'on' : ''} onClick={() => setView(v)}>{v}</button>)}</div>
      {view === 'Ménage' && <><Cleaning /><Errands /></>}
      {view === 'Lessive' && <Laundry />}
      {view === 'Entretien' && <Care />}
      {view === 'Garanties' && <Warranties />}
      {view === 'Décoration' && <Decoration />}
    </>
  );
}
