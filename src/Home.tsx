import { useEffect, useState } from 'react';
import { get, put, list } from './store';
import { eventsOn, fmt, holidayOn, iso, members, slotsFor } from './days';
import { Outfit, type Look } from './wardrobe';
import { calOn, useICloud } from './icloud';
import { mealOn } from './meals';

const SKY: Record<number, string> = { 0: 'Grand soleil', 1: 'Plutôt ensoleillé', 2: 'Partiellement nuageux', 3: 'Couvert', 45: 'Brouillard', 48: 'Brouillard givrant', 51: 'Bruine', 53: 'Bruine', 55: 'Bruine', 61: 'Pluie faible', 63: 'Pluie', 65: 'Forte pluie', 71: 'Neige faible', 73: 'Neige', 75: 'Forte neige', 80: 'Averses', 81: 'Averses', 82: 'Fortes averses', 95: 'Orage', 96: 'Orage', 99: 'Orage' };
type Meteo = { now: number; code: number; min: number; max: number; rain: number; at: number };

function Weather() {
  const [w, setW] = useState<Meteo | null>(() => { try { return JSON.parse(localStorage.getItem('meteo')!); } catch { return null; } });
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    // Saint-Félix-de-Lodez ; service open-meteo.com, sans clé
    fetch('https://api.open-meteo.com/v1/forecast?latitude=43.6586&longitude=3.4667&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=Europe%2FParis&forecast_days=1')
      .then(r => { if (!r.ok) throw 0; return r.json(); })
      .then(j => { const m = { now: Math.round(j.current.temperature_2m), code: j.current.weather_code, min: Math.round(j.daily.temperature_2m_min[0]), max: Math.round(j.daily.temperature_2m_max[0]), rain: j.daily.precipitation_probability_max[0], at: Date.now() }; setW(m); localStorage.setItem('meteo', JSON.stringify(m)); })
      .catch(() => setFailed(true));
  }, []);
  const fresh = w && iso(new Date(w.at)) === iso(new Date());
  return (
    <section className="card" style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
      {fresh ? <>
        <span className="serif" style={{ fontSize: 46 }}>{w.now}°</span>
        <span>{SKY[w.code] ?? 'Variable'} à Saint-Félix-de-Lodez<br /><span className="muted">{w.min}° à {w.max}° · pluie {w.rain} %</span></span>
      </> : <span className="muted">{failed ? 'Météo indisponible sans connexion.' : 'Météo en cours de chargement…'}</span>}
    </section>
  );
}

export default function Home({ go }: { go: (t: string) => void }) {
  const now = new Date(), today = iso(now), hol = holidayOn(today);
  const day = get('days', today, { water: 0, vitamins: false });
  const set = (patch: object) => put('days', today, { ...get('days', today, { water: 0, vitamins: false }), ...patch });
  const outfit = get<Look | null>('worn', today, null);
  const people = members(), events = eventsOn(today);
  const ical = useICloud(today);
  const dinner = mealOn(today, 's');
  return (
    <>
      <h1>{fmt(now, { weekday: 'long' })} <em>{fmt(now, { day: 'numeric', month: 'long' })}</em></h1>
      {hol && <p className="muted">Vacances : {hol.name}</p>}
      {people.length === 0 && list('events').length === 0 && (
        <section className="card"><h2>Bienvenue</h2><p>Commencez par importer votre fichier <b>mes-donnees.json</b> pour retrouver les emplois du temps.</p><button className="go wide" onClick={() => go('settings')}>Importer mes données</button></section>
      )}
      <div className="cols">
      <Weather />
      <section className="card">
        <h2>Aujourd’hui <em>en famille</em></h2>
        {people.map(m => { const s = slotsFor(m, today); return (
          <div className="line" key={m.id}><span className="dot" style={{ background: m.color }} /><b style={{ width: 64 }}>{m.name}</b>
            <span className="grow">{s.length ? s.map(x => (x.s ? `${x.s}–${x.e} ` : '') + x.l).join(' · ') : <span className="muted">Rien de prévu</span>}</span></div>
        ); })}
        {events.map(e => <div className="line" key={e.id}><span className="serif" style={{ width: 52, fontSize: 18 }}>{e.time || 'Jour'}</span><span className="grow">{e.title}</span><span className="muted">{e.who}</span></div>)}
        {calOn(ical.events, today).map(({ e, time }) => <div className="line" key={e.id}><span className="serif" style={{ width: 52, fontSize: 18 }}>{time || 'Jour'}</span><span className="grow">{e.title}</span><span className="dot" style={{ background: ical.calendars.find(c => c.url === e.cal)?.color }} /></div>)}
        <button className="wide" onClick={() => go('agenda')}>Ouvrir l’agenda</button>
      </section>
      <section className="card">
        <h2>Ce <em>soir</em></h2>
        <div className="row"><span className="serif grow" style={{ fontSize: 22 }}>{dinner?.name ?? 'Dîner à prévoir'}</span>
          {dinner?.url && <a className="btn go" href={dinner.url} target="_blank" rel="noopener noreferrer">Cookidoo ↗</a>}
          <button onClick={() => go('meals')}>Repas</button></div>
      </section>
      <section className="card">
        <h2>Mon <em>eau</em></h2>
        <div className="row">
          <span className="serif grow" style={{ fontSize: 30 }}>{day.water} verre{day.water > 1 ? 's' : ''}</span>
          <button aria-label="Enlever un verre" onClick={() => set({ water: Math.max(0, day.water - 1) })}>−</button>
          <button className="go" onClick={() => set({ water: day.water + 1 })}>+ 1 verre</button>
        </div>
        <label className="line"><input type="checkbox" checked={day.vitamins} onChange={e => set({ vitamins: e.target.checked })} />Vitamines prises</label>
      </section>
      <section className="card" style={{ textAlign: 'center' }}>
        <h2>Ma <em>tenue</em></h2>
        {outfit ? <><Outfit look={outfit} /><div>{outfit.name}</div></> : <p className="muted">Pas encore choisie pour aujourd’hui.</p>}
        <button className="wide" onClick={() => go('dressing')}>{outfit ? 'Changer' : 'Choisir ma tenue'}</button>
      </section>
      </div>
    </>
  );
}
