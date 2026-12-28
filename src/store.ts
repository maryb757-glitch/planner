import { useSyncExternalStore } from 'react';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export type Rec = { col: string; id: string; data: any; t: number; del?: boolean; dirty?: boolean };
const recs = new Map<string, Rec>();
const key = (col: string, id: string) => col + '/' + id;
let version = 0;
const listeners = new Set<() => void>();
const emit = () => { version++; listeners.forEach(f => f()); };

// ---------- local database (works offline) ----------
let db: IDBDatabase;
const open = () => new Promise<IDBDatabase>((ok, ko) => {
  const r = indexedDB.open('planner', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('recs');
  r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error);
});
export let storageError = '';
function persist(r: Rec) {
  const tx = db.transaction('recs', 'readwrite');
  tx.objectStore('recs').put(r, key(r.col, r.id));
  tx.onerror = tx.onabort = () => { storageError = 'Enregistrement impossible : le stockage de l’appareil est peut-être plein.'; emit(); };
}
export async function init() {
  db = await open();
  await new Promise<void>((ok, ko) => {
    const q = db.transaction('recs').objectStore('recs').getAll();
    q.onsuccess = () => { (q.result as Rec[]).forEach(r => recs.set(key(r.col, r.id), r)); ok(); };
    q.onerror = () => ko(q.error);
  });
  navigator.storage?.persist?.();
  emit(); sync();
  addEventListener('online', () => sync());
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && sync());
}

export const get = <T,>(col: string, id: string, fallback: T): T => { const r = recs.get(key(col, id)); return r && !r.del ? r.data : fallback; };
export const list = <T,>(col: string): (T & { id: string })[] => [...recs.values()].filter(r => r.col === col && !r.del).map(r => ({ ...r.data, id: r.id }));
export function put(col: string, id: string, data: any, del = false) {
  const r: Rec = { col, id, data, t: Date.now(), del, dirty: true };
  recs.set(key(col, id), r); persist(r); emit(); later();
}
export const remove = (col: string, id: string) => put(col, id, null, true);
export const newId = () => crypto.randomUUID();
export function useStore() { useSyncExternalStore(f => { listeners.add(f); return () => listeners.delete(f); }, () => version); }

// ---------- backup file ----------
export const exportData = () => JSON.stringify({ app: 'planner', records: [...recs.values()].map(({ dirty, ...r }) => r) });
export function importData(text: string) {
  const file = JSON.parse(text);
  if (file.app !== 'planner' || !Array.isArray(file.records)) throw new Error('Ce fichier n’est pas une sauvegarde du planner.');
  let n = 0;
  for (const r of file.records) {
    const old = recs.get(key(r.col, r.id));
    if (old && old.t >= r.t) continue;            // never overwrite something newer
    const next = { ...r, dirty: true }; recs.set(key(r.col, r.id), next); persist(next); n++;
  }
  emit(); later(); return n;
}

// ---------- online copy (Supabase), optional ----------
const url = import.meta.env.VITE_SUPABASE_URL, anon = import.meta.env.VITE_SUPABASE_ANON_KEY;
export const cloud: SupabaseClient | null = url && anon ? createClient(url, anon) : null;
export let syncState = cloud ? 'Pas encore connectée' : 'Enregistré sur cet appareil';
let timer: number | undefined, running = false;
const later = () => { clearTimeout(timer); timer = window.setTimeout(sync, 1500); };
export async function sync() {
  if (!cloud || running) return;
  running = true;
  try {
    const { data: s } = await cloud.auth.getSession();
    if (!s.session) { syncState = 'Pas encore connectée'; return; }
    // pull first, so an older local change never replaces a newer one made on another device
    for (let from = 0; ; from += 500) {
      const { data, error } = await cloud.from('items').select('col,id,data,t,del').order('col').order('id').range(from, from + 499);
      if (error) throw error;
      for (const r of data) {
        const old = recs.get(key(r.col, r.id));
        if (!old || r.t > old.t) { const next = { ...r, dirty: false }; recs.set(key(r.col, r.id), next); persist(next); }
      }
      if (data.length < 500) break;
    }
    const dirty = [...recs.values()].filter(r => r.dirty);
    for (let i = 0; i < dirty.length; i += 50) {
      const part = dirty.slice(i, i + 50);
      const { error } = await cloud.from('items').upsert(part.map(({ dirty: _, ...r }) => ({ ...r, del: !!r.del, user_id: s.session!.user.id })));
      if (error) throw error;
      for (const r of part) if (recs.get(key(r.col, r.id)) === r) { r.dirty = false; persist(r); }
    }
    syncState = 'Synchronisé à ' + new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  } catch { syncState = 'En attente de connexion'; }
  finally { running = false; emit(); }
}
