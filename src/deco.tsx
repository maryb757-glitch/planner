// éléments repris des maquettes : en-têtes peints, titres à médaillon, pictogrammes
import type { ReactNode } from 'react';

const P: Record<string, ReactNode> = {
  meteo: <><circle cx="9" cy="8" r="3" /><path d="M9 2.500v1M3.500 8h1M5 4l.700.700M13 4l-.700.700M9 20h8.500a3.500 3.500 0 0 0 .300-6.990A5 5 0 0 0 8.300 13 3.500 3.500 0 0 0 9 20z" /></>,
  calendar: <><rect x="4" y="5.500" width="16" height="15" rx="2" /><path d="M4 10h16M8.500 3v4M15.500 3v4" /></>,
  check: <path d="M4 6.5l1.5 1.5L8 5M4 12.5l1.5 1.5L8 11M4 18.5l1.5 1.5L8 17M11 6.5h9M11 12.5h9M11 18.5h9" />,
  drop: <path d="M12 3.500c3 4 6 7.200 6 10.800a6 6 0 0 1-12 0c0-3.600 3-6.800 6-10.800z" />,
  pill: <><path d="M9.500 19.500a4 4 0 0 1-5-6l8-9a4 4 0 0 1 6 5z" /><path d="M8.500 9l6 5" /></>,
  mood: <><circle cx="12" cy="12" r="8.500" /><path d="M8.500 14.500c2 2 5 2 7 0M9 9.500v.500M15 9.500v.500" /></>,
  wallet: <><path d="M4 7.500h14a2 2 0 0 1 2 2V19H4z" /><path d="M4 7.500 16 4v3.500M16 13.500h1" /></>,
  house: <path d="M3 11 12 4l9 7M6 10v10h12V10M10 20v-5h4v5" />,
  gift: <path d="M4 10h16v10H4zM3 7h18v3H3zM12 7v13M12 7C9 7 7 6 7.500 4.500S11 3.500 12 7c1-3.500 4-4 4.500-2.500S15 7 12 7" />,
  moon: <path d="M19 14.500A8 8 0 0 1 9.500 5 8 8 0 1 0 19 14.500z" />,
  film: <path d="M4 5h16v14H4zM8 5v14M16 5v14M4 9h4M4 15h4M16 9h4M16 15h4" />,
  heart: <path d="M12 20s-8-4.700-8-10.500A4.500 4.500 0 0 1 12 7a4.500 4.500 0 0 1 8 2.500C20 15.300 12 20 12 20z" />,
  growth: <path d="M5 20v-6M12 20V5M19 20V10" />,
  snow: <path d="M12 3v18M4.200 7.500l15.600 9M4.200 16.500l15.600-9M9.500 4.500 12 7l2.500-2.500M9.500 19.500 12 17l2.500 2.500" />,
  plate: <path d="M7 3v18M4.500 3v5a2.500 2.500 0 0 0 5 0V3M17 21V3c-2.200 1.400-3.300 4-3.300 9H17" />,
  hanger: <path d="M12 8V7a2 2 0 1 1 2-2M12 8l9 7H3z" />,
  gear: <><circle cx="12" cy="12" r="3" /><path d="M10.300 3h3.400l.500 2.400 1.700 1 2.300-.800 1.700 2.900-1.800 1.600v2l1.800 1.600-1.700 2.900-2.300-.800-1.700 1-.500 2.400h-3.400l-.500-2.400-1.700-1-2.300.800-1.700-2.900 1.800-1.600v-2L4.100 8.500l1.700-2.900 2.300.800 1.700-1z" /></>,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2.500v3M12 18.500v3M2.500 12h3M18.500 12h3M5.300 5.300l2.100 2.100M16.600 16.600l2.100 2.100M18.700 5.300l-2.100 2.100M7.400 16.600l-2.100 2.100" /></>,
  cloud: <path d="M7 18h10a4 4 0 0 0 .500-7.970A6 6 0 0 0 6 9.500 4.300 4.300 0 0 0 7 18z" />,
  rain: <><path d="M7 15h10a4 4 0 0 0 .500-7.970A6 6 0 0 0 6 9.500 4.300 4.300 0 0 0 7 15z" /><path d="M9 18l-1 2.500M13 18l-1 2.500M17 18l-1 2.500" /></>,
};
export const Svg = ({ name, size = 19 }: { name: string; size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: 'none' }}>{P[name]}</svg>;

export function Title({ icon, a, b, side }: { icon: string; a: string; b: string; side?: ReactNode }) {
  return <div className="title"><h2><span className="med"><Svg name={icon} /></span><span>{a} <em>{b}</em></span></h2>{side && <span className="muted">{side}</span>}</div>;
}
export function Hero({ img, position, kicker, title }: { img: string; position?: string; kicker?: string; title?: string }) {
  return <div className="hero"><img src={img} alt="" style={{ objectPosition: position }} />{title && <div className="plaque"><div className="script">{kicker}</div><h1>{title}</h1></div>}</div>;
}
