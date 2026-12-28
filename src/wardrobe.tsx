import data from './wardrobe.json';
import { get, list } from './store';

export type Piece = { key: string; cat: string; name: string; index: number };
export type Look = { id: string; name: string; m: string; s: string; p: string[]; ph: number };
export const CATS = ['Hauts', 'Bas', 'Robes', 'Chaussures', 'Manteaux & vestes', 'Sacs & accessoires'];
const items = data.items as [string, string, string][];
const HANGER = items.length, COLS = 10, ROWS = 9;

/** built-in pieces are keyed by name, added ones by their own id */
export function pieces(): Piece[] {
  const own = list<{ cat: string; name: string }>('pieces').map(p => ({ key: p.id, cat: p.cat, name: p.name, index: HANGER }));
  return [...items.map(([cat, name], index) => ({ key: name, cat, name, index })), ...own].filter(p => !get('gone', p.key, false));
}
export const builtInLooks: Look[] = (data.outfits as unknown as [string, string, string, number[], number][])
  .map(([name, m, s, p, ph], k) => ({ id: 'base' + k, name, m, s, p: p.map(i => items[i][1]), ph }));
export const allLooks = () => [...builtInLooks, ...list<Look>('looks')];

export function Thumb({ piece, w }: { piece: Piece; w: number }) {
  const photo = get<string>('photos', piece.key, ''), i = piece.index;
  return <span role="img" aria-label={piece.name} style={{ display: 'inline-block', width: w, height: w * 1.25, backgroundRepeat: 'no-repeat',
    backgroundImage: `url("${photo || '/dressing.webp'}")`,
    backgroundSize: photo ? 'contain' : `${COLS * w}px ${ROWS * w * 1.25}px`,
    backgroundPosition: photo ? 'center' : `${-(i % COLS) * w}px ${-Math.floor(i / COLS) * w * 1.25}px` }} />;
}
export function Photo({ n, w }: { n: number; w: number }) {
  const h = w * 440 / 240;
  return <div role="img" aria-label="Photo de la tenue" style={{ width: w, height: h, margin: '0 auto', borderRadius: 18,
    backgroundImage: 'url(/looks.webp)', backgroundSize: `${7 * w}px ${4 * h}px`, backgroundPosition: `${-(n % 7) * w}px ${-Math.floor(n / 7) * h}px` }} />;
}
export function Outfit({ look, w = 180, thumb = 76 }: { look: Look; w?: number; thumb?: number }) {
  const all = pieces();
  return (
    <div>
      {look.ph >= 0 && <Photo n={look.ph} w={w} />}
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center' }}>
        {look.p.map(k => all.find(p => p.key === k)).filter(Boolean).map(p => <Thumb key={p!.key} piece={p!} w={look.ph >= 0 ? thumb * .75 : thumb * 1.3} />)}
      </div>
    </div>
  );
}
