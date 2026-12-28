import { useEffect, useState } from 'react';
import { get, put, list, newId, remove } from './store';
import { addDays, eventsOn, fmt, holidayOn, iso, members, slotsFor } from './days';
import { Outfit, type Look } from './wardrobe';
import { calOn, useICloud } from './icloud';
import { mealOn } from './meals';
import { Hero, Svg, Title } from './deco';
import { dayNumber, moon, sign, weekNumber } from './moon';

const SKY: Record<number, string> = { 0: 'Grand soleil', 1: 'Plutôt ensoleillé', 2: 'Partiellement nuageux', 3: 'Nuageux', 45: 'Brouillard', 48: 'Brouillard givrant', 51: 'Bruine', 53: 'Bruine', 55: 'Bruine', 61: 'Pluie faible', 63: 'Pluie', 65: 'Forte pluie', 71: 'Neige faible', 73: 'Neige', 75: 'Forte neige', 80: 'Averses', 81: 'Averses', 82: 'Fortes averses', 95: 'Orage', 96: 'Orage', 99: 'Orage' };
const icon = (code: number) => code <= 1 ? 'sun' : code === 2 ? 'meteo' : code < 51 ? 'cloud' : 'rain';
type Meteo = { now: number; code: number; min: number; rain: number; wind: number; days: { d: string; code: number; max: number; min: number }[]; at: number };

function Weather() {
  const [w, setW] = useState<Meteo | null>(() => { try { const m = JSON.parse(localStorage.getItem('meteo2')!); return m; } catch { return null; } });
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    // Saint-Félix-de-Lodez ; service open-meteo.com, sans clé
    fetch('https://api.open-meteo.com/v1/forecast?latitude=43.6586&longitude=3.4667&current=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_gusts_10m_max&timezone=Europe%2FParis&forecast_days=5')
      .then(r => { if (!r.ok) throw 0; return r.json(); })
      .then(j => {
        const q = j.daily, m: Meteo = { now: Math.round(j.current.temperature_2m), code: j.current.weather_code, min: Math.round(q.temperature_2m_min[0]), rain: q.precipitation_probability_max[0], wind: Math.round(q.wind_gusts_10m_max[0]), at: Date.now(),
          days: q.time.slice(1).map((d: string, i: number) => ({ d, code: q.weather_code[i + 1], max: Math.round(q.temperature_2m_max[i + 1]), min: Math.round(q.temperature_2m_min[i + 1]) })) };
        setW(m); localStorage.setItem('meteo2', JSON.stringify(m));
      }).catch(() => setFailed(true));
  }, []);
  const fresh = w && iso(new Date(w.at)) === iso(new Date());
  return (
    <section className="card">
      <Title icon="meteo" a="Météo" b="du jour" side="Saint-Félix-de-Lodez" />
      {fresh ? <>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{ color: '#8a6444' }}><Svg name={icon(w.code)} size={52} /></span>
          <span className="serif" style={{ fontSize: 52, lineHeight: 1 }}>{w.now}°</span>
          <span style={{ fontSize: 13 }}>{SKY[w.code] ?? 'Variable'}<br /><span className="muted">min. {w.min}° · pluie {w.rain} % · rafales {w.wind} km/h</span></span>
        </div>
        <div className="forecast">{w.days.map(x => <div key={x.d}><span className="muted">{fmt(new Date(x.d + 'T12:00'), { weekday: 'short', day: 'numeric' })}</span><Svg name={icon(x.code)} size={24} /><span>{x.max}° <span className="muted">{x.min}°</span></span></div>)}</div>
      </> : <p className="muted">{failed ? 'Météo indisponible sans connexion.' : 'Météo en cours de chargement…'}</p>}
    </section>
  );
}

function Almanac() {
  const now = new Date(), m = moon(now);
  return (
    <section className="almanac">
      <svg viewBox="0 0 100 100" width="76" height="76" role="img" aria-label={m.name}><circle cx="50" cy="50" r="46" fill="#3a4058" /><path d={m.d} fill="#F4EAD0" /></svg>
      <div style={{ flex: '1 1 160px', minWidth: 0 }}>
        <div className="script" style={{ color: '#e3c47e' }}>éphéméride</div>
        <div className="serif" style={{ fontSize: 22, lineHeight: 1.15 }}>{m.name}</div>
        <div style={{ fontSize: 13, opacity: .9 }}>éclairée à {m.pct} % · {m.next} vers le {fmt(m.date, { day: 'numeric', month: 'short' })}</div>
      </div>
      <div className="foot">{dayNumber(now)}e jour de l’année · semaine {weekNumber(now)}<br />Soleil en {sign(now)}</div>
    </section>
  );
}

const pct = (t: string, from: number, to: number) => { const [h, m] = t.split(':').map(Number); return Math.max(0, Math.min(100, ((h + m / 60 - from) / (to - from)) * 100)); };

function MyDay({ today, events, go }: { today: string; events: { id: string; time: string; title: string }[]; go: (t: string) => void }) {
  const [sel, setSel] = useState(''), [time, setTime] = useState(''), [title, setTitle] = useState('');
  const now = new Date(), clock = `${now.getHours()}:${now.getMinutes()}`;
  const x = (t: string) => `${8 + pct(t, 7, 22) * .84}%`;
  const next = events.find(e => e.id === sel) ?? events.find(e => e.time >= now.toTimeString().slice(0, 5)) ?? events[0];
  return (
    <section className="card">
      <Title icon="calendar" a="Ma" b="journée" side="touchez pour voir" />
      <div className="sky">
        <span className="hill" style={{ left: '-10%', right: '40%', bottom: -40, height: 100, background: '#8b9775' }} />
        <span className="hill" style={{ left: '35%', right: '-15%', bottom: -52, height: 110, background: '#6f7d5c' }} />
        <span className="sun" style={{ left: x(clock), top: `${20 + Math.abs(pct(clock, 7, 22) - 50) * 1.1}%` }} />
        {events.filter(e => e.time).map((e, i) => <button key={e.id} className={next?.id === e.id ? 'mark sel' : 'mark'} style={{ left: x(e.time) }} aria-label={`${e.time} ${e.title}`} onClick={() => setSel(e.id)}>{i + 1}</button>)}
        {[8, 12, 16, 20].map(h => <span key={h} className="hour" style={{ left: x(h + ':00') }}>{h} h</span>)}
      </div>
      {next ? <div className="next"><span className="serif" style={{ fontSize: 26 }}>{next.time || 'Jour'}</span><span className="serif grow" style={{ fontSize: 20 }}>{next.title}</span><button onClick={() => go('agenda')}>Voir</button></div>
        : <p className="muted">Aucun rendez-vous aujourd’hui.</p>}
      <form style={{ display: 'flex', gap: 8, marginTop: 10 }} onSubmit={e => { e.preventDefault(); if (!title.trim()) return; put('events', newId(), { title: title.trim(), date: today, time, who: '', repeat: '' }); setTitle(''); setTime(''); }}>
        <input aria-label="Heure" type="time" style={{ width: 104, flex: 'none', margin: 0 }} value={time} onChange={e => setTime(e.target.value)} />
        <input aria-label="Nouveau rendez-vous" placeholder="Nouveau rendez-vous" style={{ margin: 0 }} value={title} onChange={e => setTitle(e.target.value)} />
        <button className="round" aria-label="Ajouter le rendez-vous">+</button>
      </form>
    </section>
  );
}

function Family({ today }: { today: string }) {
  const people = members(), hol = holidayOn(today);
  if (!people.length) return null;
  return (
    <section className="card">
      <Title icon="calendar" a="La famille" b="aujourd’hui" side={hol ? 'vacances' : undefined} />
      <div className="scale" aria-hidden="true"><span>7 h</span><span>10 h 30</span><span>14 h</span><span>17 h 30</span><span>21 h</span></div>
      {people.map(m => { const slots = slotsFor(m, today); return (
        <div className="who" key={m.id}>
          <span className="serif" style={{ color: m.color }}>{m.name}</span>
          <div className="grow">
            <div className="track">{slots.filter(s => s.s).map((s, i) => <span key={i} style={{ left: pct(s.s, 7, 21) + '%', width: pct(s.e || '21:00', 7, 21) - pct(s.s, 7, 21) + '%', background: m.color }} />)}</div>
            <div className="chips">{slots.length ? slots.map((s, i) => <span key={i} style={{ borderLeftColor: m.color }}>{s.l}{s.s && <span className="muted"> · {s.s} – {s.e}</span>}</span>) : <span className="muted">Rien de prévu</span>}</div>
          </div>
        </div>); })}
    </section>
  );
}

type Day = { water: number; vitamins?: boolean; taken?: string[]; mood?: number };
const readDay = (d: string) => get<Day>('days', d, { water: 0 });
const patch = (d: string, p: Partial<Day>) => put('days', d, { ...readDay(d), ...p });

function Water({ today }: { today: string }) {
  const n = readDay(today).water, goal = get('settings', 'water', 8);
  const set = (v: number) => patch(today, { water: Math.max(0, v) });
  return (
    <section className="card">
      <Title icon="drop" a="Mon" b="eau" side={`objectif ${(goal / 4).toFixed(2).replace('.', ',')} L`} />
      <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
        <div className="carafe" aria-hidden="true"><i /><div><span style={{ height: Math.min(100, (n / goal) * 100) + '%' }} /></div></div>
        <div className="grow">
          <div className="serif" style={{ fontSize: 40, lineHeight: 1 }}>{(n / 4).toFixed(2).replace('.', ',')} L</div>
          <p className="muted">{n >= goal ? 'Objectif atteint, bravo.' : `Encore ${goal - n} verre${goal - n > 1 ? 's' : ''} aujourd’hui`}</p>
          <div className="row" style={{ margin: 0 }}><button aria-label="Enlever un verre" onClick={() => set(n - 1)}>−</button><button className="go" onClick={() => set(n + 1)}>+ un verre</button></div>
        </div>
      </div>
      <div className="glasses">{Array.from({ length: Math.max(goal, n) }, (_, i) => <button key={i} aria-label={`Verre ${i + 1}`} aria-pressed={i < n} onClick={() => set(n === i + 1 ? i : i + 1)}><span><i style={{ height: i < n ? '78%' : 0 }} /></span></button>)}</div>
      <div className="row" style={{ margin: 0 }}><span className="muted grow">Objectif (verres de 25 cl)</span><button aria-label="Baisser l’objectif" onClick={() => put('settings', 'water', Math.max(4, goal - 1))}>−</button><button aria-label="Augmenter l’objectif" onClick={() => put('settings', 'water', Math.min(12, goal + 1))}>+</button></div>
    </section>
  );
}

const TINTS = ['#B18B68', '#d8b25e', '#8fa68a', '#c98f86'];
function Vitamins({ today }: { today: string }) {
  const all = list<{ name: string; who?: string; when?: string }>('vitamins').sort((a, b) => a.name.localeCompare(b.name));
  const taken = readDay(today).taken ?? [];
  const [name, setName] = useState(''), [edit, setEdit] = useState(false);
  const count = all.filter(v => taken.includes(v.id)).length;
  return (
    <section className="card">
      <Title icon="pill" a="Mes" b="vitamines" side={all.length ? `${count} sur ${all.length}` : undefined} />
      {all.map((v, i) => { const on = taken.includes(v.id); return (
        <div key={v.id} style={{ display: 'flex', gap: 4 }}>
          <button className={on ? 'pill on-pill' : 'pill'} aria-pressed={on} onClick={() => patch(today, { taken: on ? taken.filter(x => x !== v.id) : [...taken, v.id] })}>
            <span className="capsule"><i style={{ width: on ? '100%' : '45%', background: TINTS[i % 4] }} /></span><span className="grow">{v.name}{(v.who || v.when) && <><br /><span className="muted">{[v.who, v.when].filter(Boolean).join(' · ')}</span></>}</span><em>{on ? 'prise' : 'à prendre'}</em></button>
          {edit && <button className="ghost" aria-label={`Retirer ${v.name}`} onClick={() => remove('vitamins', v.id)}>×</button>}
        </div>); })}
      <div className="week-dots">{Array.from({ length: 7 }, (_, i) => { const d = addDays(new Date(), i - 6), t = readDay(iso(d)).taken ?? []; return <span key={i}><i className={all.length && all.every(v => t.includes(v.id)) ? 'full' : ''} />{fmt(d, { weekday: 'narrow' })}</span>; })}</div>
      {(edit || !all.length) ? <form style={{ display: 'flex', gap: 8, marginTop: 10 }} onSubmit={e => { e.preventDefault(); if (!name.trim()) return; put('vitamins', newId(), { name: name.trim() }); setName(''); }}>
        <input aria-label="Nom de la vitamine" placeholder="Ex. : Vitamine D, le matin" style={{ margin: 0 }} value={name} onChange={e => setName(e.target.value)} /><button className="round" aria-label="Ajouter la vitamine">+</button></form> : null}
      {all.length > 0 && <button className="ghost" onClick={() => setEdit(!edit)}>{edit ? 'Terminé' : 'Modifier la liste'}</button>}
    </section>
  );
}

const MOODS = [['Radieuse', '#52624F'], ['Sereine', '#A5AD99'], ['Ordinaire', '#B5A795'], ['Fatiguée', '#B18B68'], ['Difficile', '#594538']];
function Mood({ today }: { today: string }) {
  const mood = readDay(today).mood;
  return (
    <section className="card">
      <Title icon="mood" a="Mon" b="humeur" />
      <div className="moods">{MOODS.map(([n, c], i) => <button key={n} aria-pressed={mood === i} onClick={() => patch(today, { mood: i })}><i style={{ background: `radial-gradient(circle at 35% 30%, #fff8, transparent 45%), ${c}` }} />{n}</button>)}</div>
      <p className="serif" style={{ textAlign: 'center', fontSize: 19, margin: '10px 0 0' }}>{mood === undefined ? 'Comment allez-vous aujourd’hui ?' : `Humeur du jour : ${MOODS[mood][0].toLowerCase()}`}</p>
    </section>
  );
}

export default function Home({ go }: { go: (t: string) => void }) {
  const now = new Date(), today = iso(now), h = now.getHours();
  const outfit = get<Look | null>('worn', today, null);
  const ical = useICloud(today);
  const dinner = mealOn(today, 's');
  const events = [...eventsOn(today).map(e => ({ id: e.id, time: e.time, title: e.title })), ...calOn(ical.events, today).map(({ e, time }) => ({ id: e.id, time, title: e.title }))].sort((a, b) => a.time.localeCompare(b.time));
  return (
    <>
      <Hero img="/manoir.jpg" position="72% 65%" kicker={`${h < 12 ? 'bonjour' : h < 18 ? 'bon après-midi' : 'bonsoir'}, Marie`} title={fmt(now, { weekday: 'long', day: 'numeric', month: 'long' }).replace(/^./, c => c.toUpperCase())} />
      {members().length === 0 && list('events').length === 0 && (
        <section className="card"><h2>Bienvenue</h2><p>Commencez par importer votre fichier <b>mes-donnees.json</b> pour retrouver les emplois du temps.</p><button className="go wide" onClick={() => go('settings')}>Importer mes données</button></section>
      )}
      <div className="cols">
        <Weather />
        <Almanac />
        <MyDay today={today} events={events} go={go} />
        <Family today={today} />
        <section className="card">
          <Title icon="plate" a="Ce" b="soir" />
          <div className="row" style={{ margin: 0 }}><span className="serif grow" style={{ fontSize: 22 }}>{dinner?.name ?? 'Dîner à prévoir'}</span>
            {dinner?.url && <a className="btn go" href={dinner.url} target="_blank" rel="noopener noreferrer">Cookidoo ↗</a>}
            <button onClick={() => go('meals')}>Repas</button></div>
        </section>
        <section className="card">
          <Title icon="wallet" a="Mon" b="budget" />
          <a className="app-link" href="https://app.arjbstudio.fr" target="_blank" rel="noopener noreferrer"><img src="/ibudget.png" alt="" />iBudgetAll</a>
        </section>
        <Water today={today} />
        <Vitamins today={today} />
        <Mood today={today} />
        <section className="card" style={{ textAlign: 'center' }}>
          <Title icon="hanger" a="Ma" b="tenue" />
          {outfit ? <><Outfit look={outfit} /><div>{outfit.name}</div></> : <p className="muted">Pas encore choisie pour aujourd’hui.</p>}
          <button className="wide" onClick={() => go('dressing')}>{outfit ? 'Changer' : 'Choisir ma tenue'}</button>
        </section>
      </div>
    </>
  );
}
