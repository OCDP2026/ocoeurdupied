import { Button } from "@/components/ui/button";
import type { ReactNode } from "react";
import { Camera, X } from "lucide-react";
import { compressImage, uid, type Photo } from "@/lib/anamnesis/model";

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-semibold text-foreground">{label}</span>
      {children}
      {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
    </label>
  );
}
export function Card({ title, icon, children }: { title: string; icon?: ReactNode; children: ReactNode }) {
  return (
    <section className="card-soft space-y-4 p-4 sm:p-6">
      <h3 className="flex items-center gap-2 font-display text-lg text-primary">{icon}{title}</h3>
      {children}
    </section>
  );
}
export function Choice<T extends string>({ value, options, onChange }: { value: T; options: readonly T[]; onChange: (v: T) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <Button variant="medicalOutline" type="button" key={o} onClick={() => onChange(o)} className={value === o ? "chip chip-on" : "chip"}>{o}</Button>
      ))}
    </div>
  );
}
export function PhotoPicker({ label, photos, onChange, max = 4, titles }: { label: string; photos: Photo[]; onChange: (p: Photo[]) => void; max?: number; titles?: readonly string[] }) {
  // Titled pickers keep every view in a fixed slot so removing one photo never shifts the others.
  const normalize = (list: Photo[]) => list.map((p, i) => ({ ...p, slot: p.slot ?? i }));
  const add = async (files: FileList | null, slot?: number) => {
    if (!files || photos.length >= max) return;
    const list = Array.from(files).slice(0, max - photos.length);
    const out = await Promise.all(list.map(async (f, i) => ({
      id: uid(),
      data: await compressImage(f),
      recordedAt: new Date().toISOString(),
      ...(titles ? { title: titles[(slot ?? photos.length) + i] ?? '', slot: (slot ?? photos.length) + i } : {}),
    })));
    onChange(titles ? normalize([...photos, ...out]) : [...photos, ...out]);
  };
  const patch = (id: string, value: Partial<Photo>) => onChange(photos.map((x) => (x.id === id ? { ...x, ...value } : x)));
  const remove = (id: string) => onChange(photos.filter((x) => x.id !== id));
  const replace = async (id: string, files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    const data = await compressImage(file);
    // Dropping the old storage path makes the new picture upload as a fresh private file.
    onChange(photos.map((x) => {
      if (x.id !== id) return x;
      const { storagePath: _dropped, ...rest } = x;
      return { ...rest, data, recordedAt: new Date().toISOString() };
    }));
  };

  const photoCard = (p: Photo, i: number, view: string) => (
    <div key={p.id} className="relative space-y-2 rounded-md border p-1">
      {view
        ? <span className="block text-xs font-bold uppercase tracking-wide text-foreground">{view}</span>
        : <label className="block text-xs font-semibold">Titre libre<input aria-label={`Titre de la photo ${i + 1}`} className="input" value={p.title ?? ''} onChange={(e) => patch(p.id, { title: e.target.value })} /></label>}
      <img src={p.data} alt={`Photo ${view || 'libre'}`} className="aspect-square w-full object-cover" />
      <label className="block text-xs">Date et heure de prise<input aria-label="Date et heure de prise" className="input" type="datetime-local" value={p.takenAt ?? ''} onChange={(e) => patch(p.id, { takenAt: e.target.value })} /></label>
      {!p.takenAt && <p className="text-xs">Prise non renseignée</p>}
      {p.recordedAt && <p className="text-xs">Ajout : {new Date(p.recordedAt).toLocaleString('fr-BE')}</p>}
      <label className="no-print flex min-h-9 cursor-pointer items-center justify-center rounded-md border border-primary/40 px-2 text-xs font-semibold text-primary">
        Remplacer cette photo
        <input type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { void replace(p.id, e.target.files); e.target.value = ''; }} />
      </label>
      <Button variant="medicalOutline" type="button" aria-label="Supprimer" onClick={() => remove(p.id)}
        className="no-print absolute right-1 top-1 rounded-full bg-background/90 p-1 text-destructive"><X size={16} /></Button>
    </div>
  );

  if (titles) {
    const at = (i: number) => photos.find((p, idx) => (p.slot ?? idx) === i);
    return (
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold">{label}</span>
          <span className="text-xs text-muted-foreground">{photos.length}/{max}</span>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {titles.map((t, i) => {
            const p = at(i);
            if (p) return photoCard(p, i, t);
            return (
              <label key={`vide-${i}`} className="no-print flex min-h-28 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-primary/30 bg-secondary/50 p-2 text-center text-primary">
                <Camera size={18} />
                <span className="text-xs font-semibold">{t || 'Photo libre'}</span>
                <span className="text-[11px] text-muted-foreground">{t ? 'Cliquer pour ajouter' : 'Titre au choix'}</span>
                <input type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { void add(e.target.files, i); e.target.value = ''; }} />
              </label>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold">{label}</span>
        <span className="text-xs text-muted-foreground">{photos.length}/{max}</span>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {photos.map((p, i) => photoCard(p, i, ''))}
        {photos.length < max && (
          <label className="no-print flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-primary/30 bg-secondary/50 text-primary">
            <Camera />
            <span className="text-xs font-medium">Ajouter</span>
            <input type="file" accept="image/*" capture="environment" multiple className="hidden" onChange={(e) => { void add(e.target.files); e.target.value = ""; }} />
          </label>
        )}
      </div>
    </div>
  );
}
