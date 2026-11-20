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
  const add = async (files: FileList | null) => {
    if (!files) return;
    const list = Array.from(files).slice(0, max - photos.length);
    const out = await Promise.all(list.map(async (f, i) => ({ id: uid(), data: await compressImage(f), recordedAt: new Date().toISOString(), ...(titles ? { title: titles[photos.length + i] ?? '' } : {}) })));
    onChange([...photos, ...out]);
  };
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold">{label}</span>
        <span className="text-xs text-muted-foreground">{photos.length}/{max}</span>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {photos.map((p, i) => (
          <div key={p.id} className="relative space-y-2 rounded-md border p-1">
            {titles && <label className="block text-xs font-semibold">Vue<input aria-label={`Vue de la photo ${i + 1}`} className="input" value={p.title ?? titles[i] ?? ''} onChange={e=>onChange(photos.map(x=>x.id===p.id?{...x,title:e.target.value}:x))}/></label>}
            <img src={p.data} alt="Photo de suivi" className="aspect-square w-full object-cover" />
            <label className="block text-xs">Date et heure de prise<input aria-label="Date et heure de prise" className="input" type="datetime-local" value={p.takenAt ?? ''} onChange={e=>onChange(photos.map(x=>x.id===p.id?{...x,takenAt:e.target.value}:x))}/></label>
            {!p.takenAt&&<p className="text-xs">Prise non renseignée</p>}
            {p.recordedAt&&<p className="text-xs">Ajout : {new Date(p.recordedAt).toLocaleString('fr-BE')}</p>}
            <Button variant="medicalOutline" type="button" aria-label="Supprimer" onClick={() => onChange(photos.filter((x) => x.id !== p.id))}
              className="no-print absolute right-1 top-1 rounded-full bg-background/90 p-1 text-destructive"><X size={16} /></Button>
          </div>
        ))}
        {photos.length < max && (
          <label className="no-print flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-primary/30 bg-secondary/50 text-primary">
            <Camera />
            <span className="text-xs font-medium">{titles?.[photos.length] || 'Ajouter'}</span>
            <input type="file" accept="image/*" capture="environment" multiple className="hidden" onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
          </label>
        )}
      </div>
    </div>
  );
}
