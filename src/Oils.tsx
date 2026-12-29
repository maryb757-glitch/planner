// Mes huiles essentielles et mes synergies : ce que j'ai, et ce qu'il me reste à prendre en magasin
import { useState } from 'react';
import { list, newId, put, remove } from './store';
import OILS from './oils.json';
import { Title } from './deco';

type Oil = { own: boolean };
type Drop = { n: string; q: string };
type Synergy = { name: string; items: Drop[]; note: string; n: number };
const norm = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const Bottle = () => <svg viewBox="0 0 24 32" aria-hidden="true"><path d="M9 3h6v4H9zM10 7v3c-3 1-4 3-4 5v12a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V15c0-2-1-4-4-5V7" /></svg>;

export default function Oils() {
  const [tab, setTab] = useState('Mes huiles'), [q, setQ] = useState(''), [filter, setFilter] = useState('Toutes'), [other, setOther] = useState('');
  const [form, setForm] = useState({ id: '', name: '', oil: '', qty: '', note: '', items: [] as Drop[] });
  const stored = list<Oil>('oils'), owned = new Set(stored.filter(o => o.own).map(o => o.id));
  const all = [...(OILS as string[]), ...stored.map(o => o.id).filter(x => !(OILS as string[]).includes(x))];
  const find = (t: string) => all.find(x => norm(x) === norm(t)) ?? t;
  const flip = (name: string) => put('oils', name, { own: !owned.has(name) });
  const syns = list<Synergy>('synergies').sort((a, b) => a.n - b.n);
  const shop = [...new Set(syns.flatMap(s => s.items.map(i => i.n)))].filter(n => !owned.has(n));
  const shown = all.filter(n => norm(n).includes(norm(q.trim())) && (filter === 'Toutes' || (filter === 'J’ai') === owned.has(n)));
  const withOil = () => { if (!form.oil.trim()) return form.items; const n = find(form.oil.trim()); return [...form.items.filter(i => i.n !== n), { n, q: form.qty.trim() }]; };
  const empty = { id: '', name: '', oil: '', qty: '', note: '', items: [] as Drop[] };
  const sugg = form.oil.trim() && !all.some(n => norm(n) === norm(form.oil.trim())) ? all.filter(n => norm(n).includes(norm(form.oil.trim()))).slice(0, 5) : [];
  return (
    <>
      <div className="row">{['Mes huiles', 'Synergies'].map(t => <button key={t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>{t}</button>)}</div>
      {tab === 'Mes huiles' ? <section className="card">
        <Title icon="drop" a="Mes huiles" b="essentielles" side={`${owned.size} sur ${all.length} dans mon placard`} />
        <input type="search" aria-label="Chercher une huile" placeholder="Chercher une huile…" value={q} onChange={e => setQ(e.target.value)} />
        <div className="row">{['Toutes', 'J’ai', 'Je n’ai pas'].map(f => <button key={f} className={filter === f ? 'on' : ''} onClick={() => setFilter(f)}>{f}</button>)}</div>
        <div className="oils">{shown.map(n => <button key={n} className={owned.has(n) ? 'own' : ''} aria-pressed={owned.has(n)} onClick={() => flip(n)}><Bottle /><span>{n}</span></button>)}</div>
        {shown.length === 0 && <p className="muted">Aucune huile ici.</p>}
        <form className="inline" onSubmit={e => { e.preventDefault(); if (!other.trim()) return; put('oils', find(other.trim()), { own: true }); setOther(''); }}>
          <input aria-label="Ajouter une huile" placeholder="Une autre huile…" value={other} onChange={e => setOther(e.target.value)} /><button>Ajouter</button></form>
      </section> : <>
        <section className="card"><Title icon="drop" a="À prendre en" b="magasin" />
          {shop.length === 0 ? <p className="muted">{syns.length ? 'Vous avez tout pour vos recettes.' : 'Ajoutez une recette : les huiles qui vous manquent apparaîtront ici.'}</p> : <div className="row">{shop.map(n => <button key={n} aria-label={`J’ai acheté ${n}`} onClick={() => flip(n)}>○ {n}</button>)}</div>}</section>
        <div className="cols">{syns.map(({ id, ...s }) => { const miss = s.items.filter(i => !owned.has(i.n)).length; return (
          <section className="card" key={id}><h2>{s.name}</h2><p className="muted">{miss ? `${miss} manquante${miss > 1 ? 's' : ''}` : 'Tout est là'}</p>
            {s.items.map(i => <div className="line" key={i.n}><label className="grow check"><input type="checkbox" checked={owned.has(i.n)} onChange={() => flip(i.n)} />{i.n}</label><span className="muted">{i.q && i.q + ' gtt'}</span></div>)}
            {s.note && <p className="muted">{s.note}</p>}
            <div className="row"><button onClick={() => setForm({ id, name: s.name, note: s.note, items: s.items, oil: '', qty: '' })}>Modifier</button><button onClick={() => confirm(`Supprimer « ${s.name} » ?`) && remove('synergies', id)}>Supprimer</button></div></section>); })}</div>
        <form className="card" onSubmit={e => { e.preventDefault(); const items = withOil(), name = form.name.trim(); if (!name || !items.length) return;
          items.forEach(i => { if (!all.includes(i.n)) put('oils', i.n, { own: false }); });
          put('synergies', form.id || newId(), { name, items, note: form.note.trim(), n: syns.find(s => s.id === form.id)?.n ?? Date.now() }); setForm(empty); }}>
          <h2>{form.id ? 'Modifier la synergie' : 'Nouvelle synergie'}</h2>
          <input aria-label="Nom de la synergie" placeholder="Nom de la synergie" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
          <div className="inline"><input aria-label="Huile" placeholder="Huile…" value={form.oil} onChange={e => setForm({ ...form, oil: e.target.value })} />
            <input aria-label="Gouttes" placeholder="Gouttes" inputMode="numeric" style={{ flex: '0 0 76px' }} value={form.qty} onChange={e => setForm({ ...form, qty: e.target.value })} />
            <button type="button" aria-label="Ajouter cette huile à la recette" onClick={() => setForm({ ...form, items: withOil(), oil: '', qty: '' })}>+</button></div>
          {sugg.length > 0 && <div className="row">{sugg.map(n => <button type="button" key={n} onClick={() => setForm({ ...form, oil: n })}>{n}</button>)}</div>}
          {form.items.length > 0 && <div className="row">{form.items.map(i => <button type="button" key={i.n} aria-label={`Retirer ${i.n}`} onClick={() => setForm({ ...form, items: form.items.filter(x => x.n !== i.n) })}>{i.n}{i.q && ` · ${i.q} gtt`} ×</button>)}</div>}
          <input aria-label="Usage, précautions, source" placeholder="Usage, précautions, source…" value={form.note} onChange={e => setForm({ ...form, note: e.target.value })} />
          <button className="go wide">Enregistrer la recette</button>
          <p className="muted">Avant tout usage pour les enfants, enceinte ou pendant l’allaitement, demandez l’avis d’un pharmacien ou d’un médecin.</p>
        </form>
      </>}
    </>
  );
}
