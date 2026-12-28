import { createRoot } from 'react-dom/client';
import App from './App';
import { init } from './store';
import './style.css';

const root = createRoot(document.getElementById('root')!);
init().then(() => root.render(<App />)).catch(() => root.render(<p className="page">Impossible d’ouvrir le stockage de cet appareil. Vérifiez que la navigation privée est désactivée.</p>));
if ('serviceWorker' in navigator && import.meta.env.PROD) navigator.serviceWorker.register('/sw.js');
