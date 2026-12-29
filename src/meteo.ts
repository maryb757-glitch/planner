// Météo de Saint-Félix-de-Lodez (open-meteo.com, sans clé), gardée pour le hors connexion
import { useEffect, useState } from 'react';

export const SKY: Record<number, string> = { 0: 'Grand soleil', 1: 'Plutôt ensoleillé', 2: 'Partiellement nuageux', 3: 'Nuageux', 45: 'Brouillard', 48: 'Brouillard givrant', 51: 'Bruine', 53: 'Bruine', 55: 'Bruine', 61: 'Pluie faible', 63: 'Pluie', 65: 'Forte pluie', 71: 'Neige faible', 73: 'Neige', 75: 'Forte neige', 80: 'Averses', 81: 'Averses', 82: 'Fortes averses', 95: 'Orage', 96: 'Orage', 99: 'Orage' };
export type Meteo = { now: number; code: number; min: number; rain: number; wind: number; days: { d: string; code: number; max: number; min: number }[]; at: number };

export function useMeteo() {
  const [w, setW] = useState<Meteo | null>(() => { try { return JSON.parse(localStorage.getItem('meteo2')!); } catch { return null; } });
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    fetch('https://api.open-meteo.com/v1/forecast?latitude=43.6586&longitude=3.4667&current=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_gusts_10m_max&timezone=Europe%2FParis&forecast_days=5')
      .then(r => { if (!r.ok) throw 0; return r.json(); })
      .then(j => {
        const q = j.daily, m: Meteo = { now: Math.round(j.current.temperature_2m), code: j.current.weather_code, min: Math.round(q.temperature_2m_min[0]), rain: q.precipitation_probability_max[0], wind: Math.round(q.wind_gusts_10m_max[0]), at: Date.now(),
          days: q.time.slice(1).map((d: string, i: number) => ({ d, code: q.weather_code[i + 1], max: Math.round(q.temperature_2m_max[i + 1]), min: Math.round(q.temperature_2m_min[i + 1]) })) };
        setW(m); localStorage.setItem('meteo2', JSON.stringify(m));
      }).catch(() => setFailed(true));
  }, []);
  return { w, failed };
}
