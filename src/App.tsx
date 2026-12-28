import { useState } from 'react';
import Home from './Home';
import Agenda from './Agenda';
import Dressing from './Dressing';
import Settings from './Settings';
import { useStore, storageError } from './store';

const TABS = [
  ['home', 'Accueil', 'M3 11l9-8 9 8M5 10v10h14V10'],
  ['agenda', 'Agenda', 'M4 6h16v15H4zM4 10h16M8 3v5M16 3v5'],
  ['dressing', 'Dressing', 'M12 8V7a2 2 0 1 1 2-2M12 8l9 7H3z'],
  ['settings', 'Réglages', 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2'],
] as const;

export default function App() {
  useStore();
  const [tab, setTab] = useState<string>('home');
  return (
    <>
      <main className="page">
        {storageError && <p className="alert">{storageError}</p>}
        {tab === 'home' && <Home go={setTab} />}
        {tab === 'agenda' && <Agenda />}
        {tab === 'dressing' && <Dressing />}
        {tab === 'settings' && <Settings />}
      </main>
      <nav className="bar">
        {TABS.map(([id, name, d]) => (
          <button key={id} aria-current={tab === id} onClick={() => { setTab(id); scrollTo(0, 0); }}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>{name}
          </button>
        ))}
      </nav>
    </>
  );
}
