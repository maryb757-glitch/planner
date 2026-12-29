// Réglages du réveil : créer ses clés une fois, puis activer la notification sur l'iPhone
import { useState } from 'react';
import { cloud, get, put, sync } from './store';
import { holidays } from './days';

const b64 = (b: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const bytes = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const script = (origin: string, secret: string) => `-- Réveil du planner : à coller dans Supabase > SQL Editor, puis "Run"
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.schedule('reveil', '0,30 4-6 * * *', $reveil$
  select net.http_post(
    url := '${origin}/api/reveil',
    headers := jsonb_build_object('content-type', 'application/json', 'x-reveil-secret', '${secret}'),
    body := jsonb_build_object(
      'endpoints', (select coalesce(jsonb_agg(data->>'endpoint'), '[]'::jsonb) from public.items where col = 'push' and not del and id <> 'cle'),
      'holidays', (select data from public.items where col = 'settings' and id = 'holidays' and not del limit 1)),
    timeout_milliseconds := 10000);
$reveil$);
`;
function device() {
  let id = localStorage.getItem('device');
  if (!id) localStorage.setItem('device', id = crypto.randomUUID());
  return id;
}

export default function Reveil({ preview }: { preview: () => void }) {
  const [keys, setKeys] = useState<{ vapid: string; secret: string; sql: string } | null>(null), [msg, setMsg] = useState('');
  const pub = get<{ key: string } | null>('push', 'cle', null)?.key;
  const create = async () => {
    if (pub && !confirm('Des clés existent déjà. En créer de nouvelles oblige à refaire les réglages Vercel et Supabase. Continuer ?')) return;
    const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    const { kty, crv, x, y, d } = await crypto.subtle.exportKey('jwk', pair.privateKey);
    const secret = [...crypto.getRandomValues(new Uint8Array(24))].map(n => n.toString(16).padStart(2, '0')).join('');
    put('push', 'cle', { key: b64(await crypto.subtle.exportKey('raw', pair.publicKey)) });
    setKeys({ vapid: JSON.stringify({ kty, crv, x, y, d }), secret, sql: script(location.origin, secret) });
  };
  const copy = async (label: string, text: string) => { try { await navigator.clipboard.writeText(text); setMsg(label + ' : copié.'); } catch { setMsg('Copie impossible : sélectionnez le texte à la main.'); } };
  const subscription = async () => (await (await navigator.serviceWorker.ready).pushManager.getSubscription());
  const enable = async () => {
    try {
      if (!cloud || !(await cloud.auth.getSession()).data.session) return setMsg('Connectez d’abord la synchro entre appareils (plus haut).');
      if (!('serviceWorker' in navigator) || !('PushManager' in window)) return setMsg('Sur iPhone, ouvrez l’application depuis son icône sur l’écran d’accueil.');
      if (!pub) return setMsg('Créez d’abord vos clés.');
      if (await Notification.requestPermission() !== 'granted') return setMsg('Notifications refusées : autorisez-les dans les Réglages de l’iPhone.');
      const reg = await navigator.serviceWorker.ready;
      await (await reg.pushManager.getSubscription())?.unsubscribe();
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(pub) });
      put('push', device(), { endpoint: sub.endpoint });
      put('settings', 'holidays', holidays());
      await sync();
      setMsg('Réveil activé sur cet appareil.');
    } catch { setMsg('Activation impossible sur cet appareil.'); }
  };
  const test = async () => {
    try {
      const sub = await subscription(), session = (await cloud?.auth.getSession())?.data.session;
      if (!sub || !session) return setMsg('Activez d’abord le réveil sur cet appareil.');
      const r = await fetch('/api/reveil', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + session.access_token }, body: JSON.stringify({ endpoints: [sub.endpoint] }) });
      const j = await r.json();
      setMsg(j.sent ? 'Essai envoyé : la notification arrive dans quelques secondes.' : j.error === 'configuration' ? 'Il manque une variable dans Vercel (VAPID_KEY ou REVEIL_SECRET), ou il faut redéployer.' : j.error === 'cle' ? 'VAPID_KEY est mal collée dans Vercel.' : 'L’envoi a échoué (' + (j.statuses?.join(', ') || j.error) + ').');
    } catch { setMsg('L’envoi a échoué.'); }
  };
  const off = async () => { await (await subscription())?.unsubscribe(); put('push', device(), null, true); setMsg('Réveil désactivé sur cet appareil.'); };
  return (
    <section className="card">
      <h2>Mon <em>réveil</em></h2>
      <p className="muted">6 h les jours d’école, 7 h 30 le mercredi, le week-end, les jours fériés et en vacances.</p>
      <button className="wide" onClick={preview}>Voir mon réveil</button>
      <button className="wide" onClick={create}>1. Créer mes clés</button>
      {keys && <>
        <p className="muted">Elles ne s’affichent qu’une fois. Ne les envoyez à personne.</p>
        <button className="wide" onClick={() => copy('VAPID_KEY', keys.vapid)}>Copier la valeur VAPID_KEY (Vercel)</button>
        <button className="wide" onClick={() => copy('REVEIL_SECRET', keys.secret)}>Copier la valeur REVEIL_SECRET (Vercel)</button>
        <button className="wide" onClick={() => copy('Script', keys.sql)}>Copier le script (Supabase)</button>
        <textarea aria-label="Script Supabase" readOnly rows={5} value={keys.sql} />
      </>}
      <button className="wide go" onClick={enable}>2. Activer sur cet appareil</button>
      <button className="wide" onClick={test}>3. Envoyer un essai</button>
      <button className="wide ghost" onClick={off}>Désactiver sur cet appareil</button>
      {msg && <p role="status">{msg}</p>}
    </section>
  );
}
