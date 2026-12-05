import { useState, useEffect, useRef, type ReactNode } from "react";
import { Camera, Mic, Square, Trash2 } from "lucide-react";
import { normalizeClinicalDictation } from "@/lib/anamnesis/dictation";
import type { Photo } from "@/lib/anamnesis/model";
import { compressImage } from "@/lib/anamnesis/model";
import { uid } from "@/lib/anamnesis/model";
import { useServerFn } from "@tanstack/react-start";
import { validatePodologyPhoto } from "@/lib/podology-photo.functions";
import { basePhotoViewTitle } from "@/lib/anamnesis/photo-policy";
import { CARE_PHOTO_SLOTS_PER_FOOT } from "@/lib/anamnesis/podology";
import { photoViewLabel } from "./photo-view-guide";
import { formatUserErrorMessage } from "@/lib/user-error-message";

export function Card({ title, icon, children }: { title: string; icon?: ReactNode; children: ReactNode }) {
  return <div className="card-soft"><h4>{icon}{title}</h4>{children}</div>;
}
export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return <label className="field">{label}{hint && <small>{hint}</small>}{children}</label>;
}
export function Choice<T extends string>({ options, value, onChange }: { options: readonly T[]; value: T; onChange: (v: T) => void }) {
  return <div className="chips">{options.map(o => <button type="button" key={o} className={"chip" + (value === o ? " on" : "")} onClick={() => onChange(o)}>{o}</button>)}</div>;
}
type DictationResult = { results: { [index:number]: { [index:number]: { transcript:string } } }; resultIndex:number };
type DictationRecognition = { lang:string; continuous:boolean; interimResults:boolean; onresult:((event:DictationResult)=>void)|null; onend:(()=>void)|null; onerror:(()=>void)|null; start:()=>void; stop:()=>void };
type DictationConstructor = new () => DictationRecognition;

export function Dictate({ onText }: { onText: (text: string) => void }) {
  const [listening, setListening] = useState(false);
  const [supported, setSupported] = useState(false);
  const recognition = useRef<DictationRecognition | null>(null);
  const textCallback = useRef(onText);
  textCallback.current = onText;
  useEffect(() => {
    const browser = window as unknown as { SpeechRecognition?:DictationConstructor; webkitSpeechRecognition?:DictationConstructor };
    const Ctor = browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
    if (!Ctor) return;
    setSupported(true);
    const instance = new Ctor();
    instance.lang = 'fr-BE'; instance.continuous = true; instance.interimResults = false;
    instance.onresult = event => {
      let addition = '';
      for (let index = event.resultIndex; index < Object.keys(event.results).length; index++) addition += event.results[index]?.[0]?.transcript ?? '';
      const text = normalizeClinicalDictation(addition);
      if (text) textCallback.current(text);
    };
    instance.onend = () => setListening(false);
    instance.onerror = () => setListening(false);
    recognition.current = instance;
    return () => { instance.stop(); recognition.current = null; };
  }, []);
  if (!supported) return null;
  return <button type="button" className={"chip photo-dictation-button" + (listening ? " on" : "")} aria-pressed={listening} onClick={() => {
    if (listening) { recognition.current?.stop(); setListening(false); }
    else { recognition.current?.start(); setListening(true); }
  }}>{listening ? <Square aria-hidden="true" /> : <Mic aria-hidden="true" />}<span>{listening ? 'Arrêter la dictée' : 'Dicter le compte-rendu'}</span></button>;
}

export function PhotoPicker({ label, photos, onChange, max = 4, titles }: { label: string; photos: Photo[]; onChange: (p: Photo[]) => void; max?: number; titles?: readonly string[] }) {
  const validate = useServerFn(validatePodologyPhoto);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const slotNames = (slot: number) => {
    const title = titles?.[slot] || (titles ? basePhotoViewTitle(slot) : '');
    return titles ? photoViewLabel(slot) : title;
  };
  const add = async (slot: number, file?: File, replaceId?: string) => {
    if (!file || !file.type.startsWith('image/')) return;
    setBusy(true); setError('');
    const previous = photos;
    try {
      const data = await compressImage(file);
      // No imposed angle: the server still checks that the image is a usable human foot.
      const result = await validate({ data: { image: data, title: '' } });
      if (!result.accepted) throw new Error(result.message || 'Photo non acceptée.');
      const nowIso = new Date().toISOString();
      const capturedAt =
        typeof file.lastModified === 'number' && Number.isFinite(file.lastModified) && file.lastModified > Date.UTC(2010, 0, 1) && file.lastModified <= Date.now() + 86400000
          ? new Date(file.lastModified).toISOString()
          : nowIso;
      const { data: _oldData, storagePath: _oldStoragePath, ...rest } = (replaceId ? previous.find(p => p.id === replaceId) : undefined) ?? { id: uid() };
      const nextPhoto = { ...rest, data, takenAt: capturedAt, recordedAt: nowIso, ...(titles ? { slot } : {}) };
      onChange(replaceId ? previous.map(p => p.id === replaceId ? nextPhoto : p) : [...previous, nextPhoto]);
    } catch (cause) {
      onChange(previous);
      setError(formatUserErrorMessage(cause, 'Cette photo n’a pas pu être contrôlée.'));
    } finally { setBusy(false); }
  };
  const patch = (id: string, values: Partial<Photo>) => onChange(photos.map(p => p.id === id ? { ...p, ...values } : p));
  const remove = (id: string) => onChange(photos.filter(p => p.id !== id));
  const hiddenLegacySlots = new Set([6, 7, 14, 15]);
  const isFreeImport = (p: Photo, index: number) => p.source === 'timetree' || p.slot === undefined || p.slot < 0 || (titles?.length === 16 ? hiddenLegacySlots.has(p.slot) : p.slot >= (titles?.length ?? 0));
  const photoCard = (p: Photo, index: number) => {
    const slot = p.slot ?? index;
    const title = p.title?.trim() || titles?.[slot] || 'Photo du soin';
    const compact = Boolean(titles);
    const takenLabel = p.takenAt && Number.isFinite(Date.parse(p.takenAt))
      ? new Date(p.takenAt).toLocaleString('fr-BE', { timeZone: 'Europe/Brussels', dateStyle: 'short', timeStyle: 'short' })
      : '';
    return <div className={`photo-filled-card${compact ? ' is-care' : ''}`} key={p.id} title={takenLabel ? `${title} · ${takenLabel}` : title}>
      {p.data ? <img src={p.data} alt={title} className="photo-filled-image" /> : <span className="text-[11px] text-muted-foreground">Photo indisponible</span>}
      {!compact && isFreeImport(p, index) && <input className="input" aria-label="Titre libre de la photo" placeholder="Titre libre" value={p.title ?? ''} onChange={e => patch(p.id, { title: e.target.value })} />}
      <div className="photo-filled-actions">
        <label className="photo-icon-action" aria-label={`Remplacer ${title}`}><Camera aria-hidden="true" /><input type="file" accept="image/*" capture="environment" disabled={busy} onChange={e => { void add(slot, e.target.files?.[0], p.id); e.target.value = ''; }} /></label>
        <button type="button" className="photo-icon-action is-remove" aria-label={`Supprimer ${title}`} disabled={busy} onClick={() => remove(p.id)}><Trash2 aria-hidden="true" /></button>
      </div>
      {busy && <span className="sr-only" role="status">Contrôle de la photo en cours</span>}
    </div>;
  };
  const slotTile = (slot: number) => <label key={slot} className="photo-slot-tile" aria-label={`Ajouter une photo · ${slotNames(slot)}`} title={slotNames(slot)}>
    <Camera aria-hidden="true" />
    <input type="file" accept="image/*" capture="environment" disabled={busy || photos.length >= max} onChange={e => { void add(slot, e.target.files?.[0]); e.target.value = ''; }} />
  </label>;
  const perFoot = CARE_PHOTO_SLOTS_PER_FOOT;
  const legacyLayout = titles?.length === 16;
  const leftSlots = Array.from({ length: perFoot }, (_, index) => index);
  const rightSlots = Array.from({ length: perFoot }, (_, index) => index + (legacyLayout ? 8 : perFoot));
  const foot = (side: 'gauche' | 'droit', slots: number[]) => <section className="photo-foot-column" aria-label={`${label} · Pied ${side}`}>
    <h4 className="photo-foot-heading">Pied {side}</h4>
    <div className="photo-foot-grid">
      {slots.map(slot => photos.filter(p => p.slot === slot).map((photo) => photoCard(photo, slot)))}
      {slots.filter(slot => !photos.some(p => p.slot === slot)).map(slotTile)}
    </div>
  </section>;
  return <div className="photo-picker">
    <div className="photo-stage-section">
      <div className="flex flex-wrap items-center justify-between gap-2"><strong>{label}</strong><span className="text-[11px] text-muted-foreground">{photos.length}/{max}</span></div>
      {titles ? <div className="photo-feet-split">{foot('gauche', leftSlots)}{foot('droit', rightSlots)}</div> : <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{photos.map(photoCard)}{photos.length < max && slotTile(0)}</div>}
    </div>
    {!!titles && photos.some(isFreeImport) && <section className="grid gap-2"><h4 className="text-xs font-semibold">Autres photos conservées</h4><div className="grid grid-cols-3 gap-2 sm:grid-cols-6">{photos.filter(isFreeImport).map(photoCard)}</div></section>}
    {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
  </div>;
}
