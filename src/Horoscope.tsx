// L'horoscope du jour des signes de la famille
import { useEffect, useState } from 'react';
import { fmt, members, parse } from './days';
import { sign } from './moon';
import { Title } from './deco';

type Daily = { text: string; at: number; link: string | null } | 'loading' | 'error';
const slug = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export default function Horoscope() {
  const family = members().filter(m => m.birth).map(m => ({ id: m.id, name: m.name, s: sign(parse(m.birth!)) }));
  const signs = [...new Set(family.map(m => m.s))];
  const [found, setFound] = useState<Record<string, Daily>>({});
  const [again, setAgain] = useState(0);
  useEffect(() => {
    let live = true;
    const load = () => signs.forEach(s => {
      fetch('/api/horoscope?signe=' + slug(s))
        .then(r => r.ok ? r.json() : Promise.reject(new Error()))
        .then((d: Daily) => { if (live) setFound(f => ({ ...f, [s]: d })); })
        .catch(() => { if (live) setFound(f => ({ ...f, [s]: f[s] && f[s] !== 'loading' ? f[s] : 'error' })); });
    });
    load();
    // l'application reste souvent ouverte : on relit au retour
    const back = () => { if (document.visibilityState === 'visible') load(); };
    document.addEventListener('visibilitychange', back);
    return () => { live = false; document.removeEventListener('visibilitychange', back); };
  }, [signs.join(), again]);

  return (
    <section className="card"><Title icon="moon" a="L’horoscope" b="du jour" />
      {family.length === 0 && <p className="muted">Les signes apparaîtront avec les dates de naissance de la famille.</p>}
      {signs.map(s => {
        const d = found[s] ?? 'loading';
        return (
          <div className="horo" key={s}>
            <b>{s}</b> <span className="muted">{family.filter(m => m.s === s).map(m => m.name).join(', ')}{typeof d === 'object' ? ' · ' + fmt(new Date(d.at), { day: 'numeric', month: 'long' }) : ''}</span>
            {d === 'loading' && <p className="muted">Lecture des astres…</p>}
            {d === 'error' && <p className="muted">Horoscope indisponible pour le moment. <button className="ghost" onClick={() => { setFound({}); setAgain(n => n + 1); }}>Réessayer</button></p>}
            {typeof d === 'object' && <><p>{d.text}</p>{d.link && <a href={d.link} target="_blank" rel="noreferrer">Lire la suite</a>}</>}
          </div>);
      })}
      <p className="muted">Source : mon-horoscope-du-jour.com</p>
    </section>
  );
}
