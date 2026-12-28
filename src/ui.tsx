import type { ReactNode } from 'react';
export function Sheet({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  return (
    <div className="sheet" onClick={e => e.target === e.currentTarget && close()}>
      <div className="card" role="dialog" aria-label={title}>
        <div className="row"><h2 className="grow" style={{ margin: 0 }}>{title}</h2><button onClick={close}>Fermer</button></div>
        {children}
      </div>
    </div>
  );
}

/** reduces a chosen photo before storing it */
export function shrink(file: File): Promise<string> {
  return new Promise((ok, ko) => {
    const url = URL.createObjectURL(file), im = new Image();
    im.onload = () => {
      const k = Math.min(1, 480 / Math.max(im.width, im.height)), c = document.createElement('canvas');
      c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
      c.getContext('2d')!.drawImage(im, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      ok(file.type === 'image/png' ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', .82));
    };
    im.onerror = () => { URL.revokeObjectURL(url); ko(new Error('image')); };
    im.src = url;
  });
}
export function PhotoButton({ label, onPick, className = 'go wide' }: { label: string; onPick: (url: string) => void; className?: string }) {
  return (
    <label className={'btn ' + className}>{label}
      <input type="file" accept="image/*" onChange={async e => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; try { onPick(await shrink(f)); } catch { alert('Cette image n’a pas pu être lue.'); } }} />
    </label>
  );
}
