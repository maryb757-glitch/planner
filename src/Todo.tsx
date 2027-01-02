// To-do : ce qui n'est pas coché reste là les jours suivants
import { useState } from 'react';
import { list, put, newId, remove } from './store';
import { fmt, iso } from './days';
import { Title } from './deco';

type Task = { id: string; title: string; due?: string; done?: string; made: string };
const day = (d: string) => fmt(new Date(d + 'T12:00'), { day: 'numeric', month: 'short' });

export default function Todo({ today }: { today: string }) {
  const [title, setTitle] = useState(''), [due, setDue] = useState('');
  // les tâches cochées disparaissent le lendemain
  const all = list<Task>('todos').filter(t => !t.done || t.done === today)
    .sort((a, b) => Number(!!a.done) - Number(!!b.done) || (a.due || '9999').localeCompare(b.due || '9999') || a.made.localeCompare(b.made));
  const left = all.filter(t => !t.done).length;
  const save = ({ id, ...t }: Task) => put('todos', id, t);
  const note = (t: Task) => [
    t.due && (t.due < today ? 'en retard · ' + day(t.due) : t.due === today ? 'pour aujourd’hui' : 'avant le ' + day(t.due)),
    !t.done && t.made < today && 'reportée',
  ].filter(Boolean).join(' · ');
  return (
    <section className="card">
      <Title icon="check" a="Ma" b="to-do" side={all.length ? (left ? `${left} à faire` : 'tout est fait') : undefined} />
      {all.map(t => (
        <div className={t.done ? 'todo done' : 'todo'} key={t.id}>
          <button className={t.done ? 'tick on' : 'tick'} aria-pressed={!!t.done} aria-label={t.title} onClick={() => save({ ...t, done: t.done ? undefined : today })}>{t.done ? '✓' : ''}</button>
          <span className="grow">{t.title}{note(t) && <><br /><span className={!t.done && t.due && t.due <= today ? 'late' : 'muted'}>{note(t)}</span></>}</span>
          <button className="ghost" aria-label={`Supprimer ${t.title}`} onClick={() => remove('todos', t.id)}>×</button>
        </div>
      ))}
      {!all.length && <p className="muted">Rien à faire pour le moment.</p>}
      <form style={{ marginTop: 10 }} onSubmit={e => { e.preventDefault(); if (!title.trim()) return; save({ id: newId(), title: title.trim(), due: due || undefined, made: iso(new Date()) }); setTitle(''); setDue(''); }}>
        <div style={{ display: 'flex', gap: 8 }}>
          <input aria-label="Nouvelle tâche" placeholder="Nouvelle tâche" style={{ margin: 0 }} value={title} onChange={e => setTitle(e.target.value)} />
          <button className="round" aria-label="Ajouter la tâche">+</button>
        </div>
        <label className="due"><span>Date limite (facultatif)</span><input type="date" value={due} onChange={e => setDue(e.target.value)} /></label>
      </form>
    </section>
  );
}
