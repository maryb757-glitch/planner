import { useState } from 'react';
import { cloud, exportData, importData, put, sync, syncState } from './store';
import Reveil from './Reveil';
import { holidays, iso, type Holiday } from './days';

export default function Settings({ wake }: { wake: () => void }) {
  const [msg, setMsg] = useState('');
  const [email, setEmail] = useState(''), [password, setPassword] = useState('');
  const save = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([exportData()], { type: 'application/json' }));
    a.download = `planner-sauvegarde-${iso(new Date())}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  };
  const hol = holidays();
  const setHol = (i: number, p: Partial<Holiday>) => put('settings', 'holidays', hol.map((h, k) => k === i ? { ...h, ...p } : h));
  return (
    <>
      <h1>Mes <em>réglages</em></h1>
      <div className="cols">
      <section className="card"><h2>Mes <em>données</em></h2>
        <p className="muted">{syncState}</p>
        <label className="btn go wide">Importer un fichier
          <input type="file" accept=".json,application/json" onChange={async e => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; try { const n = importData(await f.text()); setMsg(`${n} élément(s) importé(s).`); } catch (x) { setMsg((x as Error).message); } }} />
        </label>
        <button className="wide" onClick={save}>Sauvegarder dans un fichier</button>
        {msg && <p>{msg}</p>}
      </section>
      {cloud && <section className="card"><h2>Synchro <em>entre appareils</em></h2>
        <form onSubmit={async e => { e.preventDefault(); const { error } = await cloud!.auth.signInWithPassword({ email, password }); setMsg(error ? 'Connexion impossible : vérifiez l’adresse et le mot de passe.' : 'Connectée.'); setPassword(''); sync(); }}>
          <input type="email" autoComplete="username" aria-label="Adresse e-mail" placeholder="Adresse e-mail" value={email} onChange={e => setEmail(e.target.value)} />
          <input type="password" autoComplete="current-password" aria-label="Mot de passe" placeholder="Mot de passe" value={password} onChange={e => setPassword(e.target.value)} />
          <button className="go wide">Se connecter</button>
        </form>
        <button className="wide" onClick={() => sync()}>Synchroniser maintenant</button>
      </section>}
      <Reveil preview={wake} />
      <section className="card"><h2>Vacances <em>scolaires</em></h2>
        {hol.map((h, i) => <div key={i}>
          <input aria-label="Nom" value={h.name} onChange={e => setHol(i, { name: e.target.value })} />
          <div style={{ display: 'flex', gap: 6 }}><input aria-label="Début" type="date" value={h.from} onChange={e => setHol(i, { from: e.target.value })} /><input aria-label="Fin" type="date" value={h.to} onChange={e => setHol(i, { to: e.target.value })} />
            <button className="ghost" aria-label="Retirer" onClick={() => put('settings', 'holidays', hol.filter((_, k) => k !== i))}>×</button></div></div>)}
        <button className="wide" onClick={() => put('settings', 'holidays', [...hol, { name: 'Vacances', from: '', to: '' }])}>Ajouter une période</button>
      </section>
      </div>
    </>
  );
}
