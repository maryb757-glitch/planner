import { useEffect, useState } from 'react';
import Wake from './Wake';
import Home from './Home';
import Agenda from './Agenda';
import Meals from './Meals';
import Health from './Health';
import House from './House';
import Events from './Events';
import Spirit from './Spirit';
import Culture from './Culture';
import Life from './Life';
import SelfCare from './Care';
import Notes from './Notes';
import Dressing from './Dressing';
import Settings from './Settings';
import { useStore, storageError } from './store';
import { Svg } from './deco';

const ICONS: Record<string, string> = {
  home: 'M3 11l9-8 9 8M5 10v10h14V10',
  agenda: 'M4 6h16v15H4zM4 10h16M8 3v5M16 3v5',
  meals: 'M7 3v18M4.500 3v5a2.500 2.500 0 0 0 5 0V3M17 21V3c-2.200 1.400-3.300 4-3.300 9H17',
  events: 'M4 10h16v10H4zM3 7h18v3H3zM12 7v13M12 7C9 7 7 6 7.500 4.500S11 3.500 12 7c1-3.500 4-4 4.500-2.500S15 7 12 7',
  spirit: 'M19 14.500A8 8 0 0 1 9.500 5 8 8 0 1 0 19 14.500z',
  culture: 'M4 5c3-1 6-1 8 1 2-2 5-2 8-1v13c-3-1-6-1-8 1-2-2-5-2-8-1zM12 6v13',
  care: 'M12 19c-4 0-7.500-2.500-9-6 3-1 6 0 9 6zM12 19c4 0 7.500-2.500 9-6-3-1-6 0-9 6zM12 19c-3-3-3.500-8 0-13 3.500 5 3 10 0 13z',
  notes: 'M5 4h11l3 3v13H5zM8 10h8M8 14h8M8 17h5',
  life: 'M12 21v-6M12 15c-4 0-6-2.500-6-5.500S8.500 4 12 3c3.500 1 6 3.500 6 6.500S16 15 12 15z',
  house: 'M3 11 12 4l9 7M6 10v10h12V10M10 20v-5h4v5',
  health: 'M12 20s-8-4.700-8-10.500A4.500 4.500 0 0 1 12 7a4.500 4.500 0 0 1 8 2.500C20 15.300 12 20 12 20zM6 12.500h3l1.500-2.500 3 5 1.500-2.500h3',
  dressing: 'M12 8V7a2 2 0 1 1 2-2M12 8l9 7H3z',
  settings: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2',
  day: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2.500v3M12 18.500v3M2.500 12h3M18.500 12h3M5.300 5.300l2.100 2.100M16.600 16.600l2.100 2.100M18.700 5.300l-2.100 2.100M7.400 16.600l-2.100 2.100',
  me: 'M12 20s-8-4.700-8-10.500A4.500 4.500 0 0 1 12 7a4.500 4.500 0 0 1 8 2.500C20 15.300 12 20 12 20z',
};
// three families, as in the mock-up ; the next sections are added here
const GROUPS = [
  { name: 'quotidien', icon: 'day', tabs: [['home', 'Accueil'], ['agenda', 'Agenda'], ['notes', 'Notes']] },
  { name: 'foyer', icon: 'home', tabs: [['house', 'Maison'], ['meals', 'Repas'], ['health', 'Santé'], ['events', 'Événements']] },
  { name: 'pour moi', icon: 'me', tabs: [['dressing', 'Dressing'], ['care', 'Self care'], ['spirit', 'Spirituel'], ['culture', 'Culture'], ['life', 'Ma vie'], ['settings', 'Réglages']] },
];
const Budget = () => <a className="ibudget" href="https://app.arjbstudio.fr" target="_blank" rel="noopener noreferrer"><img src="/ibudget.png" alt="" />iBudgetAll</a>;
const Icon = ({ id }: { id: string }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[id]} /></svg>;

export default function App() {
  useStore();
  const [tab, setTab] = useState<string>('home');
  const [open, setOpen] = useState('');
  const [wake, setWake] = useState(() => new URLSearchParams(location.search).has('reveil'));
  useEffect(() => {
    if (location.search.includes('reveil')) history.replaceState(null, '', '/');
    const hear = (e: MessageEvent) => { if (e.data === 'reveil') setWake(true); };
    navigator.serviceWorker?.addEventListener('message', hear); navigator.serviceWorker?.startMessages();
    return () => navigator.serviceWorker?.removeEventListener('message', hear);
  }, []);
  const go = (id: string) => { setTab(id); setOpen(''); scrollTo(0, 0); };
  const group = GROUPS.find(g => g.name === open);
  return (
    <>
      {wake && <Wake close={() => { setWake(false); go('home'); }} />}
      <nav className="side" aria-label="Menu">
        <div className="brand">Ma Maison <em>Intérieure</em></div>
        {GROUPS.map(g => <div key={g.name}><h4>{g.name}</h4>{g.tabs.map(([id, name]) => <button key={id} aria-current={tab === id} onClick={() => go(id)}><Icon id={id} />{name}</button>)}</div>)}
      </nav>
      <header className="top"><span>Ma Maison Intérieure</span><button aria-label="Réglages" onClick={() => go('settings')}><Svg name="gear" size={22} /></button></header>
      <main className={'page page-' + tab}>
        {storageError && <p className="alert">{storageError}</p>}
        {tab === 'home' && <Home go={go} wake={() => setWake(true)} />}
        {tab === 'agenda' && <Agenda />}
        {tab === 'meals' && <Meals />}
        {tab === 'house' && <House />}
        {tab === 'events' && <Events />}
        {tab === 'spirit' && <Spirit />}
        {tab === 'culture' && <Culture />}
        {tab === 'care' && <SelfCare />}
        {tab === 'notes' && <Notes />}
        {tab === 'life' && <Life />}
        {tab === 'health' && <Health />}
        {tab === 'dressing' && <Dressing />}
        {tab === 'settings' && <Settings wake={() => setWake(true)} />}
      </main>
      {group && <div className="shade" onClick={() => setOpen('')} />}
      <nav className="bar" aria-label="Rubriques">
        {group && <div className="pop">{group.tabs.filter(t => t[0] !== 'settings').map(([id, name]) => <button key={id} aria-current={tab === id} onClick={() => go(id)}><Icon id={id} />{name}</button>)}{group.name === 'foyer' && <Budget />}</div>}
        {GROUPS.map(g => (
          <button key={g.name} className="family" aria-expanded={open === g.name} aria-current={g.tabs.some(t => t[0] === tab)} onClick={() => setOpen(open === g.name ? '' : g.name)}>
            <Icon id={g.icon} />{g.name}
          </button>
        ))}
      </nav>
    </>
  );
}
