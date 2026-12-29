// Budget du foyer : accueil, mois par mois, crédits, remboursements, épargne
import { useState, type ReactNode } from 'react';
import { get, list, newId, put, remove } from './store';
import { iso, members } from './days';
import { Title } from './deco';
import { Sheet } from './ui';
import * as B from './budget';

const { euro, num, sum, r2 } = B;
const fr = (d: string) => d.split('-').reverse().slice(0, 2).join('/');

// ---------- petit formulaire en volet, commun à toutes les saisies ----------
type Field = { k: string; label: string; type?: 'money' | 'text' | 'month' | 'date' | 'check' | 'choice' | 'many'; options?: [string, string][]; show?: (v: Vals) => boolean };
type Vals = Record<string, any>;
type FormSpec = { title: string; note?: ReactNode; fields: Field[]; init: Vals; ok?: string; save: (v: Vals) => string | void; del?: () => void; delLabel?: string };
function Form({ f, close }: { f: FormSpec; close: () => void }) {
  const [v, setV] = useState<Vals>(f.init), [error, setError] = useState('');
  const set = (k: string, x: unknown) => { setV(o => ({ ...o, [k]: x })); setError(''); };
  return (
    <Sheet title={f.title} close={close}>
      {f.note && <p className="muted">{f.note}</p>}
      <form onSubmit={e => { e.preventDefault(); const err = f.save(v); if (err) setError(err); else close(); }}>
        {f.fields.filter(x => !x.show || x.show(v)).map(x => x.type === 'check'
          ? <label className="check" key={x.k}><input type="checkbox" checked={!!v[x.k]} onChange={e => set(x.k, e.target.checked)} />{x.label}</label>
          : x.type === 'choice' || x.type === 'many'
            ? <div key={x.k}><div className="muted">{x.label}</div><div className="row">{x.options!.map(([id, name]) => {
                const many = x.type === 'many', on = many ? (v[x.k] as string[]).includes(id) : v[x.k] === id;
                return <button type="button" key={id} className={on ? 'on' : ''} aria-pressed={on} onClick={() => set(x.k, many ? (on ? v[x.k].filter((i: string) => i !== id) : [...v[x.k], id]) : id)}>{name}</button>;
              })}</div></div>
            : <label className="muted" key={x.k}>{x.label}<input type={x.type === 'month' || x.type === 'date' ? x.type : 'text'} inputMode={x.type === 'money' ? 'decimal' : undefined} value={v[x.k] ?? ''} onChange={e => set(x.k, e.target.value)} /></label>)}
        {error && <p className="alert">{error}</p>}
        <button className="go wide">{f.ok ?? 'Enregistrer'}</button>
        {f.del && <button type="button" className="wide" onClick={() => { if (confirm((f.delLabel ?? 'Supprimer') + ' ?')) { f.del!(); close(); } }}>{f.delLabel ?? 'Supprimer'}</button>}
      </form>
    </Sheet>
  );
}
type Open = (f: FormSpec) => void;

const Tick = ({ on, label, onClick }: { on: boolean; label: string; onClick: () => void }) =>
  <button className={'tick' + (on ? ' on' : '')} aria-pressed={on} aria-label={label} onClick={onClick}>{on ? '✓' : ''}</button>;
const Gauge = ({ part, whole }: { part: number; whole: number }) => <div className="progress"><i style={{ width: (whole > 0 ? Math.max(0, Math.min(100, part / whole * 100)) : 0) + '%' }} /></div>;
const Money = ({ label, value, set }: { label: string; value: string; set: (v: string) => void }) =>
  <label className="line money"><span className="grow">{label}</span><input inputMode="decimal" placeholder="0 €" value={value} onChange={e => set(e.target.value)} /></label>;

// ---------- saisie d'une dépense ----------
function spendForm(env: string): FormSpec {
  const family = members().map(m => [m.name, m.name] as [string, string]);
  return {
    title: 'Nouvelle dépense', ok: 'Débiter le compte',
    init: { amount: '', env, label: '', health: false, who: family[0]?.[0] ?? 'Moi', payers: ['secu', 'mut'] },
    fields: [
      { k: 'amount', label: 'Montant €', type: 'money' },
      { k: 'env', label: 'Enveloppe', type: 'choice', options: B.envs().map(e => [e.id, e.name]) },
      { k: 'label', label: 'Libellé (facultatif)' },
      { k: 'health', label: 'Santé : à me faire rembourser', type: 'check' },
      { k: 'who', label: 'Pour qui', type: 'choice', options: family.length ? family : [['Moi', 'Moi']], show: v => v.health },
      { k: 'payers', label: 'Remboursé par', type: 'many', options: [['secu', 'CPAM'], ['mut', 'Mutuelle']], show: v => v.health },
    ],
    save: v => {
      const a = num(v.amount), e = B.envs().find(x => x.id === v.env);
      if (!(a > 0)) return 'Indiquez un montant.';
      if (!e) return 'Choisissez une enveloppe.';
      if (v.health && !v.payers.length) return 'Choisissez CPAM ou mutuelle.';
      const label = v.label.trim() || e.name, ref = v.health ? newId() : undefined;
      // la même ligne apparaît dans Santé › Remboursements
      if (ref) put('refunds', ref, { label, who: v.who, date: iso(new Date()), paid: r2(a), secu: '', mut: '', budget: true, payers: v.payers });
      B.move({ amount: -r2(a), label, kind: 'spend', env: e.id, ...(ref ? { ref } : {}) });
    },
  };
}

// ---------- accueil ----------
function HomeView({ open, pay, split: openSplit, config }: { open: Open; pay: () => void; split: () => void; config: () => void }) {
  const s = B.summary(), m = s.month, envs = B.envs(), all = B.moves();
  const spends = all.filter(x => x.kind === 'spend' && x.month === m).sort((a, b) => b.t - a.t);
  const correct = () => open({
    title: 'Mon solde bancaire', note: 'Recopiez le solde affiché par votre banque. Cochez d’abord les prélèvements et revenus déjà passés.',
    init: { amount: String(s.balance).replace('.', ','), month: m },
    fields: [{ k: 'amount', label: 'Solde actuel €' }, ...(all.some(x => x.kind === 'inc') ? [] : [{ k: 'month', label: 'Mois en cours (celui que finance le dernier salaire)', type: 'month' } as Field])],
    save: v => { const a = num(v.amount); if (!Number.isFinite(a)) return 'Indiquez le solde.';
      if (/^\d{4}-\d{2}$/.test(v.month) && v.month !== m) put('budget', 'main', { month: v.month }); if (r2(a - s.balance)) B.move({ amount: r2(a - s.balance), label: 'Correction du solde', kind: 'adjust', month: v.month || m }); },
  });
  return (
    <>
      <section className="money-hero">
        <div>Reste du mois</div><b>{euro(s.rest)}</b>
        <p>Solde bancaire <strong>{euro(s.balance)}</strong> · à prélever <strong>{euro(s.due)}</strong></p>
        <button className="wide" onClick={correct}>Corriger le solde</button>
      </section>
      {!all.length && <p className="alert">Pour commencer : « Corriger le solde », puis vos revenus et dépenses automatiques dans « Mois ».</p>}
      {list<B.Todo>('btodo').map(t => <div className="next" key={t.id} style={{ marginBottom: 8 }}><span className="grow">Virement à faire<br /><b>{euro(t.amount)} vers {t.to}</b></span><button className="go" onClick={() => remove('btodo', t.id)}>Fait</button></div>)}
      <button className="wide" style={{ marginBottom: 12 }} onClick={pay}>Salaire reçu : ouvrir le nouveau mois</button>
      <Title icon="wallet" a="Mes" b="enveloppes" side={B.monthName(m)} />
      <div className="row"><button className="grow" onClick={openSplit}>Répartir : {euro(B.money(m).free)}</button><button className="grow" onClick={config}>Configurer</button></div>
      <div className="envs">{envs.map(e => { const c = B.cap(e, m), left = r2(c - B.spent(e.id, m)); return (
        <button key={e.id} onClick={() => open(spendForm(e.id))} aria-label={`${e.name}, il reste ${euro(left)}, ajouter une dépense`}>
          <span>{e.name}</span><b className={left < 0 || (c > 0 && left < c * .15) ? 'low' : ''}>{euro(left)}</b><Gauge part={left} whole={c} /><small>sur {euro(c)}</small>
        </button>); })}</div>
      {spends.length > 0 && <section className="card" style={{ marginTop: 12 }}><Title icon="calendar" a="Mes" b="dépenses" />
        {spends.map(x => <div className="line" key={x.id}><span className="grow">{x.label}<br /><span className="muted">{fr(x.date)} · {envs.find(e => e.id === x.env)?.name}</span></span><span>{euro(-x.amount)}</span>
          <button className="ghost" aria-label={`Supprimer ${x.label}`} onClick={() => {
            if (!confirm(`Supprimer « ${x.label} » ?`)) return;
            remove('bmove', x.id);
            if (x.ref && !B.moved(`ref-${x.ref}-secu`) && !B.moved(`ref-${x.ref}-mut`)) remove('refunds', x.ref);
          }}>×</button></div>)}
      </section>}
    </>
  );
}

// ---------- mois par mois ----------
export function fixedForm(f?: B.Fixed, credit = false): FormSpec {
  return {
    title: f ? f.name : credit ? 'Nouveau crédit' : 'Dépense automatique', ok: f ? 'Enregistrer' : 'Ajouter',
    init: { name: f?.name ?? '', amount: f ? String(f.amount).replace('.', ',') : '', day: f ? String(f.day) : '', credit: f ? !!f.total : credit, total: f?.total ? String(f.total) : '', done: f?.total ? String(B.paidCount(f)) : '0' },
    fields: [
      { k: 'name', label: 'Libellé' }, { k: 'amount', label: 'Montant par mois €', type: 'money' }, { k: 'day', label: 'Jour du prélèvement (1 à 31)', type: 'money' },
      { k: 'credit', label: 'Crédit ou paiement en plusieurs fois', type: 'check' },
      { k: 'total', label: 'Nombre de paiements (ex. 4, 24, 36)', type: 'money', show: v => v.credit },
      { k: 'done', label: 'Paiements déjà faits', type: 'money', show: v => v.credit },
    ],
    save: v => {
      const a = num(v.amount), d = num(v.day), t = num(v.total), p = num(v.done || 0);
      if (!v.name.trim() || !(a > 0) || !(Number.isInteger(d) && d >= 1 && d <= 31)) return 'Indiquez un libellé, un montant et un jour.';
      if (v.credit && !(Number.isInteger(t) && t >= 1 && Number.isInteger(p) && p >= 0 && p <= t)) return 'Vérifiez le nombre de paiements.';
      const ticked = f ? B.moves().filter(x => x.kind === 'fix' && x.ref === f.id).length : 0;
      put('bfixed', f?.id ?? newId(), { name: v.name.trim(), amount: r2(a), day: d, ...(v.credit ? { total: t, before: p - ticked } : {}) });
    },
    del: f ? () => remove('bfixed', f.id) : undefined,
  };
}

function incomeForm(i?: B.Income): FormSpec {
  return {
    title: i ? i.name : 'Nouveau revenu', init: { name: i?.name ?? '', usual: i ? String(i.usual).replace('.', ',') : '' },
    fields: [{ k: 'name', label: 'Libellé' }, { k: 'usual', label: 'Montant habituel par mois €', type: 'money' }],
    save: v => {
      const a = num(v.usual);
      if (!v.name.trim() || !(a >= 0)) return 'Indiquez un libellé et un montant.';
      const next = { id: i?.id ?? newId(), name: v.name.trim(), usual: r2(a) }, all = B.incomes();
      B.saveList('incomes', i ? all.map(x => x.id === i.id ? next : x) : [...all, next]);
    },
    del: i ? () => B.saveList('incomes', B.incomes().filter(x => x.id !== i.id)) : undefined,
  };
}

function Months({ open }: { open: Open }) {
  const [k, setK] = useState(0);
  const cur = B.curMonth(), m = B.addMonth(cur, k), now = k === 0, d = B.money(m), envs = B.envs(), caps = sum(envs, e => B.cap(e, m));
  const planned = B.plans().filter(p => p.month === m || (now && p.month < m && p.amount < 0 && !B.moved('plan-' + p.id)));
  const planForm: FormSpec = {
    title: 'Prévoir pour ' + B.monthName(m), ok: 'Ajouter', init: { kind: 'in', label: '', amount: '' },
    fields: [{ k: 'kind', label: 'Type', type: 'choice', options: [['in', 'Rentrée d’argent'], ['out', 'Facture']] }, { k: 'label', label: 'Libellé' }, { k: 'amount', label: 'Montant €', type: 'money' }],
    save: v => { const a = num(v.amount); if (!v.label.trim() || !(a > 0)) return 'Indiquez un libellé et un montant.'; put('bplan', newId(), { month: m, label: v.label.trim(), amount: v.kind === 'in' ? r2(a) : -r2(a) }); },
  };
  const Plan = ({ p }: { p: B.Plan }) => {
    const id = 'plan-' + p.id, done = !!B.moved(id);
    return <div className="line">{now && <Tick on={done} label={p.label} onClick={() => done ? remove('bmove', id) : B.move({ amount: p.amount, label: p.label, kind: 'plan', ref: p.id }, id)} />}
      <span className="grow">{p.label}<br /><span className="muted">prévu une fois</span></span><span>{euro(Math.abs(p.amount))}</span>
      <button className="ghost" aria-label={`Supprimer ${p.label}`} onClick={() => confirm(`Supprimer « ${p.label} » ?`) && remove('bplan', p.id)}>×</button></div>;
  };
  return (
    <>
      <div className="row scroll">{Array.from({ length: 12 }, (_, i) => <button key={i} className={k === i ? 'on' : ''} onClick={() => setK(i)}>{new Date(B.addMonth(cur, i) + '-15T12:00').toLocaleDateString('fr-FR', { month: 'short' })}</button>)}</div>
      <section className="money-hero"><div>Marge prévue · {B.monthName(m)}</div><b>{euro(r2(d.free - caps))}</b><p>revenus moins prélèvements, factures, nounou, épargne et enveloppes</p></section>
      <div className="cols">
        <section className="card"><Title icon="wallet" a="Mes" b="revenus" side="touchez pour modifier" />
          {B.incomes().map(i => { const id = `inc-${m}-${i.id}`, got = B.moved(id); return (
            <div className="line" key={i.id}>{now && <Tick on={!!got} label={i.name} onClick={() => got ? remove('bmove', id) : open({
              title: i.name, note: 'Montant exact reçu', init: { amount: i.usual ? String(i.usual).replace('.', ',') : '' }, ok: 'Ajouter au solde',
              fields: [{ k: 'amount', label: 'Montant €', type: 'money' }],
              save: v => { const a = num(v.amount); if (!(a > 0)) return 'Indiquez un montant.'; B.move({ amount: r2(a), label: i.name, kind: 'inc', ref: i.id }, id); },
            })} />}
              <button className="plain grow" onClick={() => open(incomeForm(i))}>{i.name}</button><span>{euro(got?.amount ?? i.usual)}</span></div>); })}
          {planned.filter(p => p.amount > 0).map(p => <Plan key={p.id} p={p} />)}
          <button className="wide" onClick={() => open(incomeForm())}>Ajouter un revenu</button>
        </section>
        <section className="card"><Title icon="calendar" a="Dépenses" b="prévues" />
          {B.fixed().filter(f => B.active(f, m)).map(f => <div className="line" key={f.id}>
            {now && <Tick on={!!B.moved(B.fixedId(f))} label={f.name} onClick={() => B.toggleFixed(f)} />}
            <button className="plain grow" onClick={() => open(fixedForm(f))}>{f.name}<br /><span className="muted">le {f.day}{f.total ? ` · paiement ${B.paidCount(f) + (B.moved(B.fixedId(f)) ? 0 : 1) + k} sur ${f.total}` : ''}</span></button><span>{euro(f.amount)}</span></div>)}
          {d.nanny !== 0 && <div className="line"><span className="grow">Nounou<br /><span className="muted">après remboursement PAJE</span></span><span>{euro(d.nanny)}</span></div>}
          {planned.filter(p => p.amount < 0).map(p => <Plan key={p.id} p={p} />)}
          <p className="muted">+ épargne : {euro(d.saved)} · + enveloppes : {euro(caps)}</p>
          <button className="wide" onClick={() => open(fixedForm())}>Ajouter une dépense automatique</button>
          <button className="wide" onClick={() => open(planForm)}>Prévoir une rentrée ou une facture</button>
        </section>
      </div>
    </>
  );
}

// ---------- crédits ----------
function Credits({ open }: { open: Open }) {
  const cur = B.curMonth(), all = B.fixed().filter(f => f.total);
  const info = all.map(f => { const paid = B.paidCount(f), left = Math.max(0, f.total! - paid), done = !!B.moved(B.fixedId(f)); return { f, paid, left, months: left + (done ? 1 : 0) }; });
  const length = Math.max(0, ...info.map(x => x.months));
  return (
    <>
      <section className="money-hero brown"><div>Crédits ce mois-ci</div><b>{euro(sum(all.filter(f => B.active(f, cur)), f => f.amount))}</b><p>Reste à rembourser : {euro(sum(info, x => x.left * x.f.amount))}</p></section>
      <div className="cols">
        <div>
          {info.map(({ f, paid, left, months }) => <section className="card" key={f.id}>
            <div className="row" style={{ marginBottom: 4 }}><span className="grow"><b>{f.name}</b></span><span>{euro(f.amount)} / mois</span></div>
            <Gauge part={paid} whole={f.total!} />
            <p className="muted">{paid} paiement{paid > 1 ? 's' : ''} sur {f.total} · {left ? 'fin en ' + B.monthName(B.addMonth(cur, Math.max(0, months - 1))) : 'terminé'}</p>
            <div className="row" style={{ margin: 0 }}><span className="grow">Reste {euro(left * f.amount)}</span><button onClick={() => open(fixedForm(f))}>Modifier</button></div>
          </section>)}
          {!all.length && <p className="muted">Aucun crédit enregistré.</p>}
          <button className="wide go" onClick={() => open(fixedForm(undefined, true))}>Ajouter un crédit</button>
        </div>
        {length > 0 && <section className="card"><Title icon="calendar" a="Total" b="mois par mois" />
          {Array.from({ length }, (_, k) => B.addMonth(cur, k)).map(m => <div className="line" key={m}><span className="grow">{B.monthName(m)}</span><b>{euro(sum(all.filter(f => B.active(f, m)), f => f.amount))}</b></div>)}
        </section>}
      </div>
    </>
  );
}

// ---------- remboursements : santé (partagés avec la rubrique Santé) et nounou ----------
function HealthRefunds() {
  const all = list<B.Refund>('refunds').filter(x => x.budget).sort((a, b) => b.date.localeCompare(a.date));
  const [error, setError] = useState('');
  const got = (x: B.Refund) => sum(x.payers ?? [], p => B.moved(`ref-${x.id}-${p}`)?.amount ?? 0);
  const waiting = sum(all, x => (x.payers ?? []).every(p => B.moved(`ref-${x.id}-${p}`)) ? 0 : Math.max(0, x.paid - got(x)));
  return (
    <>
      <div className="next" style={{ marginBottom: 12 }}><span className="grow">Avancé, pas encore remboursé</span><b className="serif" style={{ fontSize: 26 }}>{euro(waiting)}</b></div>
      {error && <p className="alert">{error}</p>}
      <div className="cols">{all.map(x => <section className="card" key={x.id}>
        <div className="row" style={{ marginBottom: 4 }}><span className="grow"><b>{x.label}</b><br /><span className="muted">{x.who} · {fr(x.date)}</span></span><span>payé {euro(x.paid)}</span></div>
        {(x.payers ?? []).map(p => { const id = `ref-${x.id}-${p}`, done = !!B.moved(id), name = p === 'secu' ? 'CPAM' : 'Mutuelle'; return (
          <div className="line money" key={p}><span className="grow">{name}</span>
            <input aria-label={`Montant ${name} pour ${x.label}`} inputMode="decimal" placeholder="Montant €" disabled={done} value={x[p]} onChange={e => { const { id: key, ...data } = x; put('refunds', key, { ...data, [p]: e.target.value }); setError(''); }} />
            <button className={done ? 'on' : ''} aria-pressed={done} onClick={() => {
              if (done) return remove('bmove', id);
              const a = num(x[p]); if (!(a > 0)) return setError('Notez d’abord le montant reçu.');
              B.move({ amount: r2(a), label: `${name} · ${x.label}`, kind: 'refund', ref: x.id }, id);
            }}>{done ? 'Reçu ✓' : 'Reçu ?'}</button></div>); })}
        <p className="muted">Reste à charge : {euro(Math.max(0, x.paid - got(x)))}</p>
      </section>)}</div>
      {!all.length && <p className="muted">Pour suivre un soin : « + Dépense », puis cochez « Santé : à me faire rembourser ». La ligne apparaît aussi dans Santé › Remboursements.</p>}
    </>
  );
}

function NannyRefunds({ open }: { open: Open }) {
  const all = B.nannies();
  const form: FormSpec = {
    title: 'Paiement de la nounou', ok: 'Débiter le compte', init: { paid: '', expected: '' },
    fields: [{ k: 'paid', label: 'Montant payé €', type: 'money' }, { k: 'expected', label: 'Remboursement PAJE attendu €', type: 'money' }],
    save: v => {
      const p = num(v.paid), e = num(v.expected);
      if (!(p > 0) || !(e >= 0)) return 'Indiquez les deux montants.';
      const id = newId();
      put('bnanny', id, { month: B.curMonth(), date: iso(new Date()), paid: r2(p), expected: r2(e) });
      B.move({ amount: -r2(p), label: 'Nounou', kind: 'nanny', ref: id });
    },
  };
  return (
    <>
      <div className="next" style={{ marginBottom: 12 }}><span className="grow">PAJE attendue</span><b className="serif" style={{ fontSize: 26 }}>{euro(sum(all.filter(x => !B.moved('nan-' + x.id)), x => x.expected))}</b></div>
      <button className="wide go" style={{ marginBottom: 12 }} onClick={() => open(form)}>J’ai payé la nounou</button>
      {all.length > 0 && <section className="card">{all.map(x => { const id = 'nan-' + x.id, done = !!B.moved(id); return (
        <div className="line" key={x.id}><span className="grow">{B.monthName(x.month)}<br /><span className="muted">payé {euro(x.paid)}</span></span><span>{euro(x.expected)}</span>
          <button className={done ? 'on' : ''} aria-pressed={done} onClick={() => done ? remove('bmove', id) : open({
            title: 'PAJE reçue', init: { amount: String(x.expected).replace('.', ',') }, ok: 'Ajouter au solde', fields: [{ k: 'amount', label: 'Montant reçu €', type: 'money' }],
            save: v => { const a = num(v.amount); if (!(a > 0)) return 'Indiquez un montant.'; put('bnanny', x.id, { month: x.month, date: x.date, paid: x.paid, expected: r2(a) }); B.move({ amount: r2(a), label: 'PAJE', kind: 'nannyIn', ref: x.id }, id); },
          })}>{done ? 'Reçu ✓' : 'Reçu ?'}</button>
          <button className="ghost" aria-label="Supprimer ce paiement" onClick={() => {
            if (!confirm('Supprimer ce paiement et le remettre sur le solde ?')) return;
            B.moves().filter(y => y.ref === x.id).forEach(y => remove('bmove', y.id)); remove('bnanny', x.id);
          }}>×</button></div>); })}</section>}
    </>
  );
}
function Refunds({ open }: { open: Open }) {
  const [kind, setKind] = useState('health');
  return (
    <>
      <div className="row">{[['health', 'Santé'], ['nanny', 'Nounou']].map(([id, n]) => <button key={id} className={kind === id ? 'on' : ''} onClick={() => setKind(id)}>{n}</button>)}</div>
      {kind === 'health' ? <HealthRefunds /> : <NannyRefunds open={open} />}
    </>
  );
}

// ---------- épargne ----------
function goalForm(g?: B.Goal): FormSpec {
  const had = g ? B.have(g.id) : 0;
  return {
    title: g ? g.name : 'Nouveau projet',
    init: { name: g?.name ?? '', account: g?.account ?? 'Livret A', have: String(had).replace('.', ','), aim: g?.aim ? String(g.aim).replace('.', ',') : '', date: g?.date ?? B.addMonth(B.curMonth(), 12) },
    fields: [{ k: 'name', label: 'Nom du projet' }, { k: 'account', label: 'Compte où l’argent est placé' }, { k: 'have', label: 'Déjà de côté €', type: 'money' }, { k: 'aim', label: 'Objectif €', type: 'money' }, { k: 'date', label: 'Pour quel mois', type: 'month' }],
    save: v => {
      const h = num(v.have), a = num(v.aim || 0), name = v.name.trim(), all = B.goals();
      if (!name || all.some(x => x.id !== g?.id && x.name === name)) return 'Choisissez un nom différent des autres projets.';
      if (!(h >= 0) || !(a >= 0) || !/^\d{4}-\d{2}$/.test(v.date)) return 'Vérifiez les montants et le mois.';
      const next: B.Goal = { ...g, id: g?.id ?? newId(), name, account: v.account.trim() || 'Livret A', aim: r2(a), date: v.date };
      B.saveList('goals', g ? all.map(x => x.id === g.id ? next : x) : [...all, next]);
      if (r2(h - had)) B.addSave(next.id, h - had, 'adjust');
    },
    delLabel: 'Supprimer ce projet',
    del: g && had === 0 ? () => B.saveList('goals', B.goals().filter(x => x.id !== g.id)) : undefined,
    note: g && had > 0 ? 'Pour supprimer ce projet, débitez d’abord ce qu’il contient.' : undefined,
  };
}
function debitForm(g: B.Goal): FormSpec {
  const has = B.have(g.id);
  return {
    title: 'Débiter ' + g.name, note: 'Disponible : ' + euro(has), ok: 'Débiter', init: { amount: '', dest: 'back' },
    fields: [{ k: 'amount', label: 'Montant €', type: 'money' }, { k: 'dest', label: 'Destination', type: 'choice', options: [['back', 'Reverser sur le compte commun'], ['paid', 'Payé directement']] }],
    save: v => {
      const a = num(v.amount);
      if (!(a > 0)) return 'Indiquez un montant.';
      if (a > has) return `Ce projet n’a que ${euro(has)}.`;
      B.addSave(g.id, -a, 'debit');
      if (v.dest === 'back') {
        B.move({ amount: r2(a), label: 'Depuis ' + g.name, kind: 'back' });
        put('btodo', newId(), { amount: r2(a), to: `le compte commun, depuis ${g.account}` });
      }
    },
  };
}
function Savings({ open }: { open: Open }) {
  const goals = B.goals(), next = B.addMonth(B.curMonth(), 1);
  const accounts = [...new Set(goals.map(g => g.account))];
  const gifts = sum(list<{ amount: string }>('gifts'), x => num(x.amount) || 0);
  return (
    <>
      <div className="totals">{accounts.map(a => <div className="card" key={a}><div className="muted">{a}</div><div className="serif">{euro(sum(goals.filter(g => g.account === a), g => B.have(g.id)))}</div></div>)}</div>
      <div className="next" style={{ marginBottom: 12 }}><span className="grow">À mettre de côté chaque mois</span><b className="serif" style={{ fontSize: 26 }}>{euro(sum(goals, g => B.need(g, next)))}</b></div>
      <div className="cols">{goals.map(g => { const h = B.have(g.id), n = B.need(g, next); return (
        <section className="card" key={g.id}>
          <div className="row" style={{ marginBottom: 4 }}><span className="grow"><b>{g.name}</b><br /><span className="muted">{g.account}</span></span><span>{euro(h)}{g.aim > 0 && ` / ${euro(g.aim)}`}</span></div>
          <Gauge part={h} whole={g.aim} />
          <p className="muted">{g.aim === 0 ? 'Touchez « Modifier » pour fixer un objectif.' : n ? `${euro(n)} par mois jusqu’à ${B.monthName(g.date)}` : 'Objectif atteint.'}
            {g.id === 'noel' && gifts > 0 && ` · idées cadeaux notées : ${euro(gifts)}`}</p>
          <div className="row" style={{ margin: 0 }}><button className="grow" onClick={() => open(goalForm(g))}>Modifier</button><button className="grow" disabled={h <= 0} onClick={() => open(debitForm(g))}>Débiter</button></div>
        </section>); })}</div>
      <button className="wide" onClick={() => open(goalForm())}>Ajouter un projet</button>
    </>
  );
}

// ---------- nouveau mois ----------
function Pay({ close, done }: { close: () => void; done: () => void }) {
  // le mois et les montants sont figés à l'ouverture du volet
  const [{ month, rest, goals, needs, incomes }] = useState(() => {
    const s = B.summary(), month = B.addMonth(s.month, 1), goals = B.goals();
    return { month, rest: Math.max(0, s.rest), goals, needs: goals.map(g => B.need(g, month)), incomes: B.incomes() };
  });
  const [left, setLeft] = useState<Record<string, string>>({});
  const [got, setGot] = useState<Record<string, string>>(() => incomes[0] ? { [incomes[0].id]: incomes[0].usual ? String(incomes[0].usual).replace('.', ',') : '' } : {});
  const [error, setError] = useState('');
  const extra = goals.map(g => num(left[g.id] || 0));
  const placed = sum(extra, x => x || 0);
  const amounts = goals.map((_, i) => r2(needs[i] + (extra[i] || 0)));
  const accounts = [...new Set(goals.map(g => g.account))].map(a => ({ a, total: sum(goals.map((g, i) => g.account === a ? amounts[i] : 0), x => x), detail: goals.map((g, i) => g.account === a && amounts[i] ? `${g.name} ${euro(amounts[i])}` : '').filter(Boolean).join(' · ') })).filter(x => x.total > 0);
  const confirmMonth = () => {
    if (extra.some(x => !(x >= 0)) || placed > rest) return setError('La répartition dépasse le reste du mois dernier.');
    const received = Object.entries(got).map(([id, v]) => [id, num(v)] as const);
    if (!received.length) return setError('Choisissez le salaire arrivé.');
    if (received.some(([, a]) => !(a > 0))) return setError('Indiquez le montant exact de chaque salaire.');
    put('budget', 'main', { month });
    for (const [id, a] of received) B.move({ amount: r2(a), label: incomes.find(i => i.id === id)!.name, kind: 'inc', ref: id, month }, `inc-${month}-${id}`);
    goals.forEach((g, i) => {
      if (needs[i]) B.addSave(g.id, needs[i], 'monthly', month);
      if (extra[i]) B.addSave(g.id, extra[i], 'left', month);
    });
    for (const x of accounts) {
      B.move({ amount: -x.total, label: 'Épargne · ' + x.a, kind: 'transfer', month });
      put('btodo', newId(), { amount: x.total, to: x.a });
    }
    done();
  };
  return (
    <Sheet title={'Salaire reçu · ' + B.monthName(month)} close={close}>
      <p>Reste du mois dernier : <b>{euro(rest)}</b>. Combien pour chaque projet ?</p>
      {goals.map(g => <Money key={g.id} label={g.name} value={left[g.id] ?? ''} set={v => { setLeft({ ...left, [g.id]: v }); setError(''); }} />)}
      <p className={placed > rest ? 'alert' : 'muted'}>{placed > rest ? 'Il manque ' + euro(placed - rest) : 'Reste à placer : ' + euro(rest - placed) + ' (reste sur le compte)'}</p>
      <div className="next" style={{ display: 'block' }}>Virements à faire à la banque{accounts.map(x => <div key={x.a}><b>{euro(x.total)} vers {x.a}</b><div className="muted">{x.detail}</div></div>)}{!accounts.length && <div className="muted">Aucun pour le moment.</div>}</div>
      <p>Salaire arrivé :</p>
      <p className="muted">Un autre revenu arrive plus tard ? Ne rouvrez pas un mois : cochez-le dans « Mois ».</p>
      <div className="row">{incomes.map(i => { const on = i.id in got; return <button key={i.id} className={on ? 'on' : ''} aria-pressed={on} onClick={() => { const { [i.id]: _, ...others } = got; setGot(on ? others : { ...got, [i.id]: i.usual ? String(i.usual).replace('.', ',') : '' }); setError(''); }}>{i.name}</button>; })}</div>
      {incomes.filter(i => i.id in got).map(i => <Money key={i.id} label={'Montant exact · ' + i.name} value={got[i.id]} set={v => { setGot({ ...got, [i.id]: v }); setError(''); }} />)}
      {error && <p className="alert">{error}</p>}
      <button className="go wide" onClick={confirmMonth}>Ouvrir le mois</button>
    </Sheet>
  );
}

// ---------- répartition et configuration des enveloppes ----------
function Split({ close }: { close: () => void }) {
  const m = B.curMonth(), envs = B.envs(), d = B.money(m);
  const [draft, setDraft] = useState(() => envs.map(e => String(B.cap(e, m)).replace('.', ',')));
  const values = draft.map(v => num(v || 0)), free = r2(d.free - sum(values, v => v || 0));
  const usual = () => {
    const base = sum(envs, e => e.cap), target = Math.max(0, Math.floor(d.free));
    const next = envs.map(e => base ? Math.floor(e.cap / base * target) : Math.floor(target / envs.length));
    next[0] += target - sum(next, x => x);
    setDraft(next.map(String));
  };
  return (
    <Sheet title={'Enveloppes · ' + B.monthName(m)} close={close}>
      <div className="next" style={{ display: 'block' }}>
        {([['Revenus', d.inc], ['− Dépenses automatiques', d.auto], ['− Nounou (après PAJE)', d.nanny], ['− Factures prévues', d.bills], ['− Épargne', d.saved]] as const).map(([n, v]) => <div className="row" style={{ margin: 0 }} key={n}><span className="grow">{n}</span><span>{euro(v)}</span></div>)}
        <div className="row" style={{ margin: 0 }}><b className="grow">À répartir</b><b>{euro(d.free)}</b></div>
      </div>
      <button className="wide" onClick={usual} disabled={!envs.length}>Répartir selon mes habitudes</button>
      {envs.map((e, i) => <Money key={e.id} label={e.name} value={draft[i]} set={v => setDraft(draft.map((x, j) => j === i ? v : x))} />)}
      <p className={free < 0 ? 'alert' : 'muted'}>{free < 0 ? 'Vous dépassez de ' + euro(-free) : 'Non réparti : ' + euro(free) + ' (reste sur le compte)'}</p>
      <button className="go wide" disabled={values.some(v => !(v >= 0))} onClick={() => { put('budget', 'alloc-' + m, { alloc: Object.fromEntries(envs.map((e, i) => [e.id, r2(values[i])])) }); close(); }}>Valider</button>
    </Sheet>
  );
}
function Config({ close }: { close: () => void }) {
  const m = B.curMonth();
  const [rows, setRows] = useState(() => B.envs().map(e => ({ id: e.id, name: e.name, cap: String(e.cap).replace('.', ',') })));
  const [error, setError] = useState('');
  const set = (i: number, p: object) => { setRows(rows.map((x, j) => j === i ? { ...x, ...p } : x)); setError(''); };
  const save = () => {
    const names = rows.map(r => r.name.trim());
    if (!rows.length || names.some(n => !n) || new Set(names).size !== names.length) return setError('Chaque enveloppe doit avoir un nom différent.');
    if (rows.some(r => !(num(r.cap || 0) >= 0))) return setError('Vérifiez les montants.');
    const before = B.envs(), alloc = get<{ alloc?: Record<string, number> }>('budget', 'alloc-' + m, {}).alloc;
    const next = rows.map((r, i) => ({ id: r.id, name: names[i], cap: r2(num(r.cap || 0)) }));
    B.saveList('envs', next);
    // un montant habituel changé s'applique aussi au mois en cours
    if (alloc) put('budget', 'alloc-' + m, { alloc: Object.fromEntries(next.map(e => [e.id, before.find(x => x.id === e.id)?.cap === e.cap ? alloc[e.id] ?? e.cap : e.cap])) });
    close();
  };
  return (
    <Sheet title="Mes enveloppes" close={close}>
      <p className="muted">Nom et montant habituel par mois</p>
      {rows.map((r, i) => <div className="row envrow" key={r.id}>
        <input className="grow" aria-label="Nom de l’enveloppe" value={r.name} onChange={e => set(i, { name: e.target.value })} />
        <input aria-label={'Montant habituel ' + r.name} inputMode="decimal" value={r.cap} onChange={e => set(i, { cap: e.target.value })} />
        <button className="ghost" aria-label={'Supprimer ' + r.name} onClick={() => setRows(rows.filter((_, j) => j !== i))}>×</button></div>)}
      <button className="wide" onClick={() => setRows([...rows, { id: newId(), name: '', cap: '' }])}>Ajouter une enveloppe</button>
      {error && <p className="alert">{error}</p>}
      <button className="go wide" onClick={save}>Enregistrer</button>
    </Sheet>
  );
}

const VIEWS = ['Accueil', 'Mois', 'Crédits', 'Remboursements', 'Épargne'];
export default function Budget() {
  const [view, setView] = useState('Accueil');
  const [form, setForm] = useState<FormSpec | null>(null);
  const [sheet, setSheet] = useState('');
  const close = () => setSheet('');
  return (
    <>
      <div className="row"><span className="grow"><span className="script">mes comptes</span><h1 style={{ margin: 0 }}>Mon <em>budget</em></h1></span>
        <button className="go" onClick={() => setForm(spendForm(B.envs()[0]?.id ?? ''))}>+ Dépense</button></div>
      <div className="row scroll">{VIEWS.map(v => <button key={v} className={view === v ? 'on' : ''} aria-label={v} onClick={() => setView(v)}>{v === 'Remboursements' ? 'Rembours.' : v}</button>)}</div>
      {view === 'Accueil' && <HomeView open={setForm} pay={() => setSheet('pay')} split={() => setSheet('split')} config={() => setSheet('config')} />}
      {view === 'Mois' && <Months open={setForm} />}
      {view === 'Crédits' && <Credits open={setForm} />}
      {view === 'Remboursements' && <Refunds open={setForm} />}
      {view === 'Épargne' && <Savings open={setForm} />}
      {form && <Form f={form} close={() => setForm(null)} />}
      {sheet === 'pay' && <Pay close={close} done={() => { setView('Accueil'); setSheet('split'); }} />}
      {sheet === 'split' && <Split close={close} />}
      {sheet === 'config' && <Config close={close} />}
    </>
  );
}
