// Semaine en emploi du temps : les jours en colonnes, les heures de haut en bas
import { useState } from 'react';
import { addDays, eventsOn, fmt, holidayOn, iso, members, parse, slotsFor, type Event } from './days';
import { calOn, span, type CalEvent, type ICloud } from './icloud';

type Block = { key: string; from: number; to: number; label: string; who?: string; color: string; open?: () => void; lane: number; lanes: number };
const HOUR = 32;
const hours = (t: string) => { const [h, m] = t.split(':').map(Number); return h + m / 60; };

/** place côte à côte les blocs qui se chevauchent */
function arrange(blocks: Block[]) {
  blocks.sort((a, b) => a.from - b.from || a.to - b.to);
  let group: Block[] = [], ends: number[] = [], until = 0;
  const close = () => { group.forEach(b => (b.lanes = ends.length)); group = []; ends = []; };
  for (const b of blocks) {
    if (b.from >= until) close();
    const free = ends.findIndex(e => e <= b.from);
    b.lane = free < 0 ? ends.length : free;
    ends[b.lane] = b.to;
    until = Math.max(until, b.to);
    group.push(b);
  }
  close();
  return blocks;
}

export default function WeekGrid({ monday, ical, open, openApple, openDay }: { monday: Date; ical: ICloud; open: (e: Event) => void; openApple: (a: CalEvent) => void; openDay: (d: string) => void }) {
  const family = members();
  // les membres dont l'emploi du temps est masqué ; les rendez-vous restent toujours visibles
  const [off, setOff] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem('week-off') ?? '[]'); } catch { return []; } });
  const hide = (ids: string[]) => { localStorage.setItem('week-off', JSON.stringify(ids)); setOff(ids); };
  const shown = family.filter(m => !off.includes(m.id)), one = shown.length === 1;
  const days = Array.from({ length: 7 }, (_, i) => iso(addDays(monday, i))).map(day => {
    const blocks: Block[] = [], whole: Block[] = [];
    const add = (key: string, start: string, end: string, label: string, color: string, extra: Partial<Block> = {}) => {
      const from = start ? hours(start) : 0, to = end && hours(end) > from ? hours(end) : Math.min(24, from + 1);
      (start ? blocks : whole).push({ key, from, to, label, color, lane: 0, lanes: 1, ...extra });
    };
    for (const e of eventsOn(day)) add(e.id, e.time, '', e.title, family.find(m => m.name === e.who)?.color ?? '#594538', { who: e.who, open: () => open(e) });
    for (const { e, time } of calOn(ical.events, day)) add(e.id, time, time ? span(e).endTime : '', e.title, ical.calendars.find(c => c.url === e.cal)?.color ?? '#B18B68', { open: () => openApple(e) });
    for (const m of shown) slotsFor(m, day).forEach((s, i) => add(m.id + i, s.s, s.e, s.l, m.color, { who: one ? undefined : m.name }));
    return { day, blocks: arrange(blocks), whole };
  });
  const all = days.flatMap(d => d.blocks);
  const first = Math.floor(Math.min(8, ...all.map(b => b.from))), last = Math.ceil(Math.max(19, ...all.map(b => b.to)));
  const list = Array.from({ length: last - first }, (_, i) => first + i);
  const width = (blocks: Block[]) => Math.max(92, Math.max(1, ...blocks.map(b => b.lanes)) * 58);
  const cols = '34px ' + days.map(d => `minmax(${width(d.blocks)}px,1fr)`).join(' ');
  const today = iso(new Date());
  return (
    <>
      {family.length > 0 && <>
        <div className="row" style={{ marginBottom: 4 }}><span className="muted grow">Emplois du temps affichés</span><button className="ghost" onClick={() => hide(shown.length ? family.map(m => m.id) : [])}>{shown.length ? 'Tout masquer' : 'Tout afficher'}</button></div>
        <div className="row">{family.map(m => { const on = !off.includes(m.id); return <button key={m.id} className={on ? 'on' : ''} aria-pressed={on} onClick={() => hide(on ? [...off, m.id] : off.filter(x => x !== m.id))}><span className="dot" style={{ background: m.color }} />{m.name}</button>; })}</div>
      </>}
      <section className="card tt">
        <div className="tt-scroll" ref={el => { // s'ouvre sur aujourd'hui
          const col = el?.querySelector<HTMLElement>('.tt-head.now');
          if (el && col && el.dataset.week !== days[0].day + off) { el.dataset.week = days[0].day + off; el.scrollLeft = col.offsetLeft - 37; }
        }}>
          <div className="tt-grid" style={{ gridTemplateColumns: cols }}>
            <span className="tt-corner" />
            {days.map(d => <button key={d.day} className={d.day === today ? 'tt-head now' : 'tt-head'} onClick={() => openDay(d.day)}>{fmt(parse(d.day), { weekday: 'short' })} <b>{parse(d.day).getDate()}</b>{holidayOn(d.day) && <small>vacances</small>}</button>)}
            <span className="tt-corner" />
            {days.map(d => <div key={d.day} className="tt-all">{d.whole.map(b => <button key={b.key} style={{ background: b.color + '33', borderLeftColor: b.color }} onClick={b.open ?? (() => openDay(d.day))}>{b.who && <b>{b.who} </b>}{b.label}</button>)}</div>)}
            <div className="tt-hours" style={{ height: list.length * HOUR }}>{list.map((h, i) => <span key={h} style={{ top: i * HOUR }}>{h} h</span>)}</div>
            {days.map(d => (
              <div key={d.day} className={d.day === today ? 'tt-col now' : 'tt-col'} style={{ height: list.length * HOUR }}>
                {d.blocks.map(b => <button key={b.key} className="tt-block" aria-label={`${fmt(parse(d.day), { weekday: 'long' })} ${b.who ?? ''} ${b.label}`} style={{ top: (b.from - first) * HOUR, height: Math.max(22, (b.to - b.from) * HOUR - 2), left: `${(b.lane / b.lanes) * 100}%`, width: `calc(${100 / b.lanes}% - 2px)`, background: b.color + '33', borderLeftColor: b.color }} onClick={b.open ?? (() => openDay(d.day))}>{b.who && <b>{b.who}</b>}<span>{b.label}</span></button>)}
              </div>
            ))}
          </div>
        </div>
      </section>
      <p className="muted">Faites glisser pour voir toute la semaine. Touchez un jour pour l’ouvrir.</p>
    </>
  );
}
