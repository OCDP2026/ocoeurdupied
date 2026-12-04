import { Button } from "@/components/ui/button";
import { useRef, useState, type ReactNode } from "react";
import { useServerFn } from '@tanstack/react-start';
import { validatePodologyPhoto } from '@/lib/podology-photo.functions';
import { basePhotoViewTitle } from '@/lib/anamnesis/photo-policy';
import { PhotoViewGuide, photoViewLabel } from './photo-view-guide';
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogAction } from '@/components/ui/alert-dialog';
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
  const validate=useServerFn(validatePodologyPhoto);
  const [checking,setChecking]=useState(false);
  const [error,setError]=useState('');
  const pending=useRef(false);
  const latest=useRef({photos,onChange});latest.current={photos,onChange};
  const checkedImage=async(file:File,slotIndex?:number)=>{
    const data=await compressImage(file);
    const expected=slotIndex !== undefined && titles ? basePhotoViewTitle(slotIndex) : '';
    const result=await validate({data:{image:data,title:expected}});
    if(!result.accepted)throw new Error(result.message || 'Veuillez reprendre la photo du pied.');
    return data;
  };
  // Titled pickers keep every view in a fixed slot so removing one photo never shifts the others.
  const normalize = (list: Photo[]) => list.map((p, i) => ({ ...p, slot: p.slot ?? i }));
  const add = async (files: FileList | null, slot?: number) => {
    if (!files || photos.length >= max || pending.current) return;
    pending.current=true;setChecking(true);setError('');
    try {
    const list = Array.from(files).slice(0, max - photos.length);
    const out:Photo[]=[];
    for(const [i,f] of list.entries())out.push({
      id: uid(),
      data: await checkedImage(f, titles ? (slot ?? photos.length) + i : undefined),
      recordedAt: new Date().toISOString(),
      ...(titles ? { title: titles[(slot ?? photos.length) + i] ?? '', slot: (slot ?? photos.length) + i } : {}),
    });
    const current=latest.current;
    current.onChange(titles ? normalize([...current.photos, ...out]) : [...current.photos, ...out]);
    }catch(e){setError(e instanceof Error?e.message:'Le contrôle photo a échoué.');}
    finally{pending.current=false;setChecking(false);}
  };
  const patch = (id: string, value: Partial<Photo>) => onChange(photos.map((x) => (x.id === id ? { ...x, ...value } : x)));
  const remove = (id: string) => onChange(photos.filter((x) => x.id !== id));
  const replace = async (id: string, files: FileList | null) => {
    const file = files?.[0];
    if (!file || pending.current) return;
    pending.current=true;setChecking(true);setError('');
    try {
    const photo=photos.find(p=>p.id===id);
    const index=photo?.slot ?? photos.findIndex(p=>p.id===id);
    const data = await checkedImage(file, titles ? index : undefined);
    // Dropping the old storage path makes the new picture upload as a fresh private file.
    latest.current.onChange(latest.current.photos.map((x) => {
      if (x.id !== id) return x;
      const { storagePath: _dropped, ...rest } = x;
      return { ...rest, data, takenAt: '', recordedAt: new Date().toISOString() };
    }));
    }catch(e){setError(e instanceof Error?e.message:'Le contrôle photo a échoué.');}
    finally{pending.current=false;setChecking(false);}
  };

  const feedback=<>{checking&&<p role="status" className="text-sm font-semibold text-primary">Vérification IA de la photo…</p>}<AlertDialog open={!!error} onOpenChange={open=>{if(!open)setError('');}}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Photo non ajoutée</AlertDialogTitle><AlertDialogDescription>{error}</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogAction>Reprendre la photo</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog></>;

  const photoCard = (p: Photo, i: number, view: string) => (
    <div key={p.id} className="relative space-y-2 rounded-md border p-1">
      {view
        ? <span className="block text-[11px] font-bold leading-tight text-foreground">{photoViewLabel(i)}</span>
        : <label className="block text-[11px] font-semibold">Titre libre<input aria-label={`Titre de la photo ${i + 1}`} className="input" value={p.title ?? ''} onChange={(e) => patch(p.id, { title: e.target.value })} /></label>}
      {titles && <details className="text-[11px]"><summary className="cursor-pointer py-1">Vue attendue</summary><div className="grid justify-items-center"><PhotoViewGuide slot={i}/></div></details>}
      <img src={p.data} alt={`Photo ${view || 'libre'}`} className="aspect-square w-full max-h-24 object-contain" />
      <label className="block text-[11px]">Prise<input aria-label="Date et heure de prise" required={!p.storagePath} className="input" type="datetime-local" value={p.takenAt ?? ''} onChange={(e) => patch(p.id, { takenAt: e.target.value })} /></label>
      {!p.takenAt && <p className="text-[11px]">Prise non renseignée</p>}
      {p.recordedAt && <p className="text-[11px]">Ajout : {new Date(p.recordedAt).toLocaleString('fr-BE')}</p>}
      <label className="no-print flex min-h-8 cursor-pointer items-center justify-center rounded-md border border-primary/40 px-1.5 text-[11px] font-semibold text-primary">
        Remplacer
        <input type="file" accept="image/*" capture="environment" disabled={checking} className="hidden" onChange={(e) => { void replace(p.id, e.target.files); e.target.value = ''; }} />
      </label>
      <Button variant="medicalOutline" type="button" disabled={checking} aria-label="Supprimer" onClick={() => remove(p.id)}
        className="no-print absolute right-1 top-1 size-7 rounded-full bg-background/90 p-1 text-destructive"><X size={14} /></Button>
    </div>
  );

  if (titles) {
    const isFreeImport = (p: Photo) =>
      p.source === "timetree" || (p.slot !== undefined && (p.slot < 0 || p.slot >= titles.length));
    const slotted = photos.filter((p) => !isFreeImport(p));
    const importedFree = photos.filter(isFreeImport);
    const at = (i: number) => slotted.find((p, idx) => (p.slot ?? idx) === i);
    const renderSlot = (t: string, i: number) => {
      const p = at(i);
      if (p) return photoCard(p, i, t);
      return (
        <label key={`vide-${i}`} className="photo-slot-tile no-print" aria-label={`${label} — ${t}`}>
          <PhotoViewGuide slot={i}/>
          <span className="photo-slot-cta"><Camera size={12}/>Photo</span>
          <input type="file" accept="image/*" capture="environment" disabled={checking} className="hidden" onChange={(e) => { void add(e.target.files, i); e.target.value = ''; }} />
        </label>
      );
    };
    if (titles.length === 16) {
      return (
        <div className="photo-stage-section space-y-2" aria-label={label}>
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold">{label}</span>
            <span className="text-xs text-muted-foreground">{photos.length}/{max}</span>
          </div>
          <div className="photo-feet-split">
            <section className="photo-foot-column" aria-label={`${label} — Pied gauche`}>
              <h4 className="photo-foot-heading">Pied GAUCHE</h4>
              <div className="photo-foot-grid">
                {titles.slice(0, 8).map((t, i) => renderSlot(t, i))}
              </div>
            </section>
            <section className="photo-foot-column" aria-label={`${label} — Pied droit`}>
              <h4 className="photo-foot-heading">Pied DROIT</h4>
              <div className="photo-foot-grid">
                {titles.slice(8, 16).map((t, i) => renderSlot(t, i + 8))}
              </div>
            </section>
          </div>
          {importedFree.length > 0 && (
            <div className="space-y-2 border-t border-border pt-2">
              <p className="text-xs font-semibold text-foreground">Photos importées (TimeTree / vue libre) — {importedFree.length}</p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {importedFree.map((p, i) => photoCard(p, i, ""))}
              </div>
            </div>
          )}
          {feedback}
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
          {titles.map((t, i) => renderSlot(t, i))}
        </div>
        {feedback}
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
            <input type="file" accept="image/*" capture="environment" disabled={checking} multiple className="hidden" onChange={(e) => { void add(e.target.files); e.target.value = ""; }} />
          </label>
        )}
      </div>
      {feedback}
    </div>
  );
}
