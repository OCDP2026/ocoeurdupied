import { useId, useState, type ReactNode } from 'react';
import { Camera, ChevronDown, Footprints, Layers, Stethoscope, ClipboardCheck } from 'lucide-react';
import { Button } from '../ui/button';
import { ActsStep, DressingStep } from './steps';
import { PodologyEvaluation } from './podology-evaluation';
import { PhotoAssistance } from './photo-assistance';
import type { Visit } from '@/lib/anamnesis/model';
import { FootSchema } from './foot-schema';

function Fold({ title, tone, icon, defaultOpen = false, children }: { title: string; tone: string; icon: ReactNode; defaultOpen?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  return <section className={`podology-section podology-${tone}`}><Button type="button" variant="medicalOutline" className="podology-section-toggle" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>{icon}<span className="flex-1 text-left">{title}</span><ChevronDown className={open ? 'rotate-180 shrink-0' : 'shrink-0'} /></Button>{open && <div id={id} className="podology-section-content">{children}</div>}</section>;
}
export function PodologySections({ v, setV, bookingId, defaultPractitioner }: { v: Visit; setV: <K extends keyof Visit>(k: K, value: Visit[K]) => void; bookingId?: string | undefined; defaultPractitioner?: string | undefined }) {
  const photoCount = (v.photosAvant?.length ?? 0) + (v.photosApres?.length ?? 0);
  return <div className="grid gap-3">
    <Fold title={`Photos soins — Avant-Après & anamnèse IA${photoCount ? ` (${photoCount})` : ''}`} tone="photos" icon={<Camera />} defaultOpen={photoCount > 0}><PhotoAssistance v={v} setV={setV} bookingId={bookingId} defaultPractitioner={defaultPractitioner} /></Fold>
    <Fold title="Schéma podologique annoté" tone="anatomy" icon={<Footprints />}><FootSchema v={v} setV={setV} /></Fold>
    <h3 className="pt-2 text-lg font-semibold">Évaluation podologique</h3>
    {v.aiFields?.some(f=>!f.validatedAt)&&<Button variant="medicalOutline" type="button" onClick={()=>setV('aiFields',(v.aiFields??[]).map(f=>({...f,validatedAt:new Date().toISOString()})))}>Valider les constats IA après vérification</Button>}
    <Fold title="Anatomie" tone="anatomy" icon={<Footprints />}><PodologyEvaluation v={v} section="Anatomie" onChange={pieds => setV('pieds', pieds)} /></Fold>
    <Fold title="Dermatologie" tone="dermatology" icon={<Layers />}><PodologyEvaluation v={v} section="Dermatologie" onChange={pieds => setV('pieds', pieds)} /></Fold>
    <Fold title="Pathologies morphologiques" tone="morphology" icon={<Stethoscope />}><PodologyEvaluation v={v} section="Pathologies morphologiques" onChange={pieds => setV('pieds', pieds)} /></Fold>
    <Fold title="Actes techniques pratiqués" tone="acts" icon={<ClipboardCheck />}><ActsStep v={v} setV={setV} part="acts" /></Fold>
    <ActsStep v={v} setV={setV} part="plan" /><details className="anamnesis-fold"><summary>Pansements & appareillages</summary><DressingStep v={v} setV={setV} /></details>
  </div>;
}