// Le réveil : le soleil se lève sur les vignes, puis la météo, les rendez-vous, la tenue et un psaume
import { useState, type CSSProperties } from 'react';
import { get } from './store';
import { eventsOn, fmt, holidays, iso, members } from './days';
import { dayKind } from '../api/_days.js';
import { calOn, useICloud } from './icloud';
import { Outfit, type Look } from './wardrobe';
import { saint } from './saints';
import { SKY, useMeteo } from './meteo';

// Louis Segond 1910 (domaine public)
const PSALMS = {
  Repos: { n: '23, 1-3', why: 'Pour les vacances', verses: ['L’Éternel est mon berger : je ne manquerai de rien.', 'Il me fait reposer dans de verts pâturages, Il me dirige près des eaux paisibles.', 'Il restaure mon âme, Il me conduit dans les sentiers de la justice, À cause de son nom.'] },
  Courage: { n: '121', why: 'Pour le courage', verses: ['Je lève mes yeux vers les montagnes… D’où me viendra le secours ?', 'Le secours me vient de l’Éternel, Qui a fait les cieux et la terre.', 'Il ne permettra point que ton pied chancelle ; Celui qui te garde ne sommeillera point.', 'Voici, il ne sommeille ni ne dort, Celui qui garde Israël.', 'L’Éternel est celui qui te garde, L’Éternel est ton ombre à ta main droite.', 'Pendant le jour le soleil ne te frappera point, Ni la lune pendant la nuit.', 'L’Éternel te gardera de tout mal, Il gardera ton âme ;', 'L’Éternel gardera ton départ et ton arrivée, Dès maintenant et à jamais.'] },
  Joie: { n: '100', why: 'Pour la gratitude', verses: ['Poussez vers l’Éternel des cris de joie, Vous tous, habitants de la terre !', 'Servez l’Éternel, avec joie, Venez avec allégresse en sa présence !', 'Sachez que l’Éternel est Dieu ! C’est lui qui nous a faits, et nous lui appartenons ; Nous sommes son peuple, et le troupeau de son pâturage.', 'Entrez dans ses portes avec des louanges, Dans ses parvis avec des cantiques ! Célébrez-le, bénissez son nom !', 'Car l’Éternel est bon ; sa bonté dure toujours, Et sa fidélité de génération en génération.'] },
};
type Need = keyof typeof PSALMS;
const STARS = Array.from({ length: 46 }, (_, i) => ({ left: (i * 137.5) % 100 + '%', top: (i * 61.8) % 42 + '%', width: 1 + i % 3, height: 1 + i % 3, animationDelay: (i * .13) % .6 + 's' }));
const BIRDS = [[15, 28, 0], [9, 32, .3], [22, 33, .55]];
const delay = (s: number): CSSProperties => ({ animationDelay: s + 's' });
const Layer = ({ n, cls }: { n: string; cls?: string }) => <img className={cls} src={`/reveil/${n}.webp`} alt="" />;

export default function Wake({ close }: { close: () => void }) {
  const now = new Date(), today = iso(now), kind = dayKind(today, holidays());
  const [need, setNeed] = useState<Need>(kind === 'vacances' ? 'Repos' : kind === 'repos' ? 'Joie' : 'Courage');
  const [run, setRun] = useState(0);
  const meteo = useMeteo().w, ical = useICloud(today), outfit = get<Look | null>('worn', today, null);
  const events = [...eventsOn(today).map(e => ({ id: e.id, time: e.time, title: e.title })), ...calOn(ical.events, today).map(({ e, time }) => ({ id: e.id, time, title: e.title }))].sort((a, b) => a.time.localeCompare(b.time));
  const name = members().find(m => m.id === 'marie')?.name, p = PSALMS[need];
  const fresh = meteo && iso(new Date(meteo.at)) === today;
  return (
    <div className="wake" role="dialog" aria-label="Mon réveil" key={run}>
      <div className="dusk" />
      <div className="wake-in">
        <div className="scene" role="img" aria-label="Le soleil se lève sur les vignes et le village">
          <div className="sc jour" /><div className="sc aurore" /><div className="sc nuit" />
          <div className="sc">{STARS.map((s, i) => <i key={i} className="etoile" style={s} />)}<i className="lune" /><i className="rayons" /><Layer n="nuages" cls="nuage" /><i className="astre" /></div>
          <div className="sc terre"><Layer n="collines" /><Layer n="brume" cls="brume" /><Layer n="village" /><Layer n="devant" /></div>
          <div className="sc teinte" />
          <div className="sc"><Layer n="lumieres" cls="lumieres" />{BIRDS.map(([x, y, d]) => <svg key={x} className="oiseau" viewBox="0 0 16 8" style={{ left: x + '%', top: y + '%', ...delay(d) }}><path d="M0 2Q4 0 8 5Q12 0 16 2" fill="none" stroke="#4a3f4d" strokeWidth="1.5" /></svg>)}</div>
        </div>
        <div className="wake-cards">
          <section className="card monte center" style={delay(5)}><div className="script">{fmt(now, { weekday: 'long', day: 'numeric', month: 'long' })}</div><h1>Bonjour{name && <> <em>{name}</em></>}</h1><p className="muted">Fête du jour : {saint(now)}</p></section>
          {fresh && <section className="card monte" style={{ ...delay(5.6), display: 'flex', alignItems: 'center', gap: 14 }}><span className="serif" style={{ fontSize: 48, lineHeight: 1 }}>{meteo.now}°</span>
            <span style={{ fontSize: 13 }}>{SKY[meteo.code] ?? 'Variable'} à Saint-Félix-de-Lodez<br /><span className="muted">min. {meteo.min}° · pluie {meteo.rain} % · rafales {meteo.wind} km/h</span></span></section>}
          <section className="card monte" style={delay(6.2)}><h2>Mes <em>rendez-vous</em></h2>
            {events.length === 0 && <p className="muted">Aucun rendez-vous aujourd’hui.</p>}
            {events.map(e => <div className="line" key={e.id}><span className="serif" style={{ width: 52, fontSize: 18 }}>{e.time || 'Jour'}</span><span className="grow">{e.title}</span></div>)}</section>
          {outfit && <section className="card monte center" style={delay(6.5)}><h2>Ma <em>tenue</em> du jour</h2><Outfit look={outfit} /><p className="muted">{outfit.name}</p></section>}
          <section className="card monte psalm" style={delay(6.8)}><div className="kicker">{p.why}</div><h2>Psaume {p.n}</h2>
            {p.verses.map((v, i) => <p key={i}><sup>{i + 1}</sup>{v}</p>)}
            <p className="muted">Traduction Louis Segond 1910</p><p className="muted">Ce matin, j’ai besoin de…</p>
            <div className="row">{(Object.keys(PSALMS) as Need[]).map(k => <button key={k} className={need === k ? 'on' : ''} onClick={() => setNeed(k)}>{k}</button>)}</div></section>
          <button className="go wide" onClick={close}>Entrer dans mon planner</button>
          <button className="wide ghost" onClick={() => { document.querySelector('.wake')?.scrollTo(0, 0); setRun(run + 1); }}>Revoir le lever du soleil</button>
        </div>
      </div>
    </div>
  );
}
