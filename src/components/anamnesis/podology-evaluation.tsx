import { ChevronDown, Info, Footprints } from "lucide-react";
import { useState } from 'react';
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Card, Field, PhotoPicker } from "@/components/anamnesis/form";
import { DEFINITIONS, emptyFinding, GROUPS, LOCATIONS, TOE_LOCATIONS, needsClawLocalisation, needsFindingLocalisation, type Finding, type FootEvaluation } from "@/lib/anamnesis/podology";
import type { Visit } from "@/lib/anamnesis/model";

function Definition({ term, region }: { term: string; region: string }) {
  const text = DEFINITIONS[term];
  if (!text) return null;
  const y = region === "cheville" ? 138 : region === "arrière-pied" ? 122 : region === "médio-pied" ? 92 : 48;
  return <Popover><PopoverTrigger asChild><Button type="button" variant="ghost" size="icon" aria-label={`Définition : ${term}`} title={`Définition : ${term}`} className="shrink-0"><Info /></Button></PopoverTrigger>
    <PopoverContent className="max-w-[calc(100vw-2rem)] space-y-3" side="top">
      <p className="font-semibold text-primary">{term}</p>
      <svg viewBox="0 0 120 165" role="img" aria-label={`Schéma de localisation : ${region}`} className="mx-auto h-36 w-28 text-primary">
        <path d="M39 145 C20 136 23 116 32 91 C40 73 22 66 24 49 C26 35 32 25 39 23 L47 26 L51 15 C55 6 65 6 68 18 L73 23 C82 15 89 24 87 32 C101 29 107 42 99 49 C109 59 97 70 88 76 C72 90 85 113 77 132 C72 147 51 153 39 145Z" fill="currentColor" fillOpacity=".12" stroke="currentColor" strokeWidth="2" />
        <ellipse cx="60" cy={y} rx="27" ry="15" className="fill-accent stroke-primary" strokeWidth="2" />
        <path d="M45 74 Q61 88 49 116" fill="none" stroke="currentColor" strokeDasharray="3 3" />
      </svg>
      <p className="text-center text-xs text-muted-foreground">Zone concernée — schéma de localisation</p>
      <p className="text-sm">{text}</p>
    </PopoverContent></Popover>;
}

function MultiChoice({ label, options, value, onChange, region, definitions = false, open, onOpenChange }: { label: string; options: readonly string[]; value: string[]; onChange: (value: string[]) => void; region: string; definitions?: boolean; open?: boolean; onOpenChange?: (open: boolean) => void }) {
  return <div className="space-y-1.5">
    <span className="text-sm font-semibold">{label}</span>
    <Popover {...(open === undefined ? {} : { open })} {...(onOpenChange ? { onOpenChange } : {})}><PopoverTrigger asChild><Button type="button" variant="outline" className="h-auto min-h-12 w-full justify-between whitespace-normal text-left">
      <span className="min-w-0 break-words">{value.length ? value.join(", ") : "Non renseigné"}</span><ChevronDown className="shrink-0" />
    </Button></PopoverTrigger><PopoverContent align="start" className="max-h-80 w-80 max-w-[calc(100vw-2rem)] overflow-y-auto p-2">
      {options.map((item) => <div key={item} className="flex items-center gap-1">
        <label className="flex min-h-11 flex-1 cursor-pointer items-center gap-2 p-2 text-sm"><input type="checkbox" checked={value.includes(item)} onChange={() => onChange(value.includes(item) ? value.filter((x) => x !== item) : [...value, item])} className="size-4 accent-primary" />{item}</label>
        {definitions && <Definition term={item} region={region} />}
      </div>)}
    </PopoverContent></Popover>
    {definitions && value.length > 0 && <div className="flex flex-wrap gap-x-3">{value.filter((x) => DEFINITIONS[x]).map((x) => <div key={x} className="flex items-center text-xs text-muted-foreground">{x}<Definition term={x} region={region} /></div>)}</div>}
  </div>;
}

function SingleChoice({ label, value, options, onChange, definitions = false }: { label: string; value: string; options: string[]; onChange: (value: string) => void; definitions?: boolean }) {
  return <div className="space-y-1.5"><Field label={label}><select className="input" value={value} onChange={(e) => onChange(e.target.value)}><option value="">Non renseigné</option>{options.map((x) => <option key={x}>{x}</option>)}</select></Field>{definitions && value && <Definition term={value} region="plante" />}</div>;
}

function FootColumn({ v, onChange, side, section }: { v: Visit; onChange: (pieds: Visit["pieds"]) => void; side: "droit" | "gauche"; section: string }) {
  const [toeOpen, setToeOpen] = useState(false);
  const [locationOpen, setLocationOpen] = useState(false);
  const [findingLocation, setFindingLocation] = useState<string | null>(null);
  const [openRegions, setOpenRegions] = useState<string[]>([]);
  const foot = v.pieds[side];
  const update = (changes: Partial<FootEvaluation>) => onChange({ ...v.pieds, [side]: { ...foot, ...changes } });
  const setFinding = (id: string, finding: Finding) => update({ constats: { ...foot.constats, [id]: finding } });
  const findingView = (group: typeof GROUPS[number]) => {
    const f = foot.constats[group.id] ?? emptyFinding();
    const regional = group.section === 'Pathologies morphologiques';
    const expanded = openRegions.includes(group.id);
    const setItems = (items: string[]) => {
      setFinding(group.id, { ...f, items });
      if (group.id === 'orteils' && needsClawLocalisation(items)) { setToeOpen(false); setLocationOpen(true); }
      if (needsFindingLocalisation(group.id, items)) setFindingLocation(group.id);
    };
    return <div key={group.id} className={regional ? 'podology-region' : 'space-y-3 border-t pt-4'}>
      {regional && <Button type="button" variant="medicalOutline" className="podology-region-toggle" aria-expanded={expanded} aria-controls={`${side}-${group.id}`} onClick={() => setOpenRegions(expanded ? openRegions.filter(id => id !== group.id) : [...openRegions, group.id])}><Footprints /><span className="flex-1 text-left">{group.label}</span>{f.items.length > 0 && <span className="text-sm">{f.items.length}</span>}<ChevronDown className={expanded ? 'rotate-180' : ''} /></Button>}
      {(!regional || expanded) && <div id={`${side}-${group.id}`} className="space-y-3">
      {v.aiFields?.filter(a=>a.key===`${side}:${group.id}`).map(a=><div key={a.key} className="ai-review-badge">{a.validatedAt?'Constat IA validé':'Pré-rempli par IA - à valider'}</div>)}
      {group.id === 'ongles' ? <div className="space-y-2"><h4 className="font-semibold">Bilan unguéal</h4><div className="grid gap-2">{group.options.map(item => <Button key={item} type="button" variant="medicalOutline" aria-pressed={f.items.includes(item)} className={`check h-auto min-h-11 whitespace-normal text-left ${f.items.includes(item) ? 'check-on' : ''}`} onClick={() => setItems(f.items.includes(item) ? f.items.filter(x => x !== item) : item === 'Sans particularité' ? [item] : [...f.items.filter(x => x !== 'Sans particularité'), item])}>{item}</Button>)}</div></div> : <MultiChoice label={regional ? 'Constats' : group.label} options={group.options} value={f.items} onChange={setItems} region={group.region} definitions {...(group.id === 'orteils' ? { open: toeOpen, onOpenChange: setToeOpen } : {})} />}
      {needsFindingLocalisation(group.id, f.items) && f.localisation.length === 0 && <p role="alert" className="podology-location-prompt">{group.id === 'ongles' ? 'Veuillez préciser l’orteil concerné.' : 'Veuillez compléter la localisation de la plaie ou du traumatisme.'}</p>}
      {group.id === 'ongles' ? <fieldset className="space-y-2"><legend className="text-sm font-semibold">Localisation — Bilan unguéal</legend>{TOE_LOCATIONS.map(item => <label key={item} className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={f.localisation.includes(item)} onChange={() => setFinding(group.id, { ...f, localisation: f.localisation.includes(item) ? f.localisation.filter(x => x !== item) : [...f.localisation, item] })} />{item}</label>)}</fieldset> : <MultiChoice label={`Localisation — ${group.label}${group.id === 'orteils' && needsClawLocalisation(f.items) ? ' · obligatoire' : ''}`} options={group.id === 'orteils' ? TOE_LOCATIONS : LOCATIONS} value={f.localisation} onChange={(localisation) => setFinding(group.id, { ...f, localisation })} region={group.region} {...(group.id === 'orteils' ? { open: locationOpen, onOpenChange: setLocationOpen } : group.id === 'lesions' ? { open: findingLocation === group.id, onOpenChange: (open: boolean) => setFindingLocation(open ? group.id : null) } : {})} />}
      {group.id === 'orteils' && needsClawLocalisation(f.items) && !f.localisation.some(x => TOE_LOCATIONS.includes(x)) && <p role="alert" className="text-sm text-destructive">Choisissez l’orteil concerné pour enregistrer la griffe.</p>}
      <Field label={`Constat — ${group.label}`}><textarea className="input" rows={2} value={f.details} onChange={(e) => setFinding(group.id, { ...f, details: e.target.value })} /></Field>
      <PhotoPicker label={`Photos — ${group.label} · pied ${side}`} photos={f.photos} onChange={(photos) => setFinding(group.id, { ...f, photos })} />
      </div>}
    </div>;
  };
  return <>
    <h3 className="flex items-center gap-2 font-semibold"><Footprints />Pied {side==='gauche'?'Gauche':'Droit'}</h3>
    <div role="tabpanel" aria-label={`Pied ${side}`} className="space-y-4">
      {section === 'Anatomie' && <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <SingleChoice label="Forme du pied" value={foot.forme} options={["Normal", "Grec", "Égyptien", "Carré / romain", "Autre"]} onChange={(forme) => update({ forme })} />
          <SingleChoice label="Empreinte du pied" value={foot.empreinte} options={["Plat", "Creux", "Normal / physiologique"]} onChange={(empreinte) => update({ empreinte })} />
          <SingleChoice label="Type d’appui" value={foot.appuis} options={["Taligrade", "Plantigrade", "Digigrade", "Non défini"]} onChange={(appuis) => update({ appuis })} definitions />
        </div>
        {GROUPS.filter((g) => g.section === "Anatomie").map(findingView)}
      </div>}
      {section === 'Dermatologie' && <div className="space-y-4">
        <h4 className="text-sm font-semibold text-primary">Peau & ongles</h4>
        <div className="grid gap-4 sm:grid-cols-2">
          <SingleChoice label="Type de peau" value={foot.peau} options={["Normale", "Sèche", "Très sèche", "Fine / fragile", "Épaissie", "Macérée", "Autre"]} onChange={(peau) => update({ peau })} />
          <SingleChoice label="Coloration" value={foot.coloration} options={["Habituelle", "Pâle", "Rouge", "Bleutée / violacée", "Pigmentée", "Autre"]} onChange={(coloration) => update({ coloration })} />
        </div>
        {GROUPS.filter((g) => g.section.startsWith("Dermatologie")).map(findingView)}
      </div>}
      {section === 'Pathologies morphologiques' && <div className="space-y-4">{GROUPS.filter((g) => g.section === "Pathologies morphologiques").map(findingView)}</div>}
    </div>
    {(v.typePied || v.pointsAppui || Object.keys(v.bilan).length > 0) && <details className="rounded-lg border p-4"><summary className="cursor-pointer font-semibold">Ancien bilan — côté non précisé</summary><div className="mt-3 space-y-2 text-sm"><p>{v.typePied} {v.pointsAppui}</p>{Object.entries(v.bilan).map(([id, z]) => <p key={id}>{[z.items.join(", "), z.details].filter(Boolean).join(" — ")}</p>)}</div></details>}
  </>;
}

export function PodologyEvaluation(props: { v: Visit; onChange: (pieds: Visit["pieds"]) => void; section?: string }) {
  return <div className="grid gap-5 sm:grid-cols-2">{(['gauche','droit'] as const).map(side=><div key={side} className="min-w-0"><FootColumn {...props} section={props.section ?? 'Anatomie'} side={side} /></div>)}</div>;
}

export function PodologyPrint({ v }: { v: Visit }) {
  return <>{(["droit", "gauche"] as const).map((side) => {
    const foot = v.pieds[side];
    if (![foot.peau, foot.coloration, foot.forme, foot.empreinte, foot.appuis].some(Boolean) && !Object.values(foot.constats).some((f) => f.items.length || f.details || f.photos.length || f.localisation.length)) return null;
    return <div key={side} className="space-y-2"><h4 className="font-bold">Pied {side}</h4><p>{[foot.peau, foot.coloration, foot.forme, foot.empreinte, foot.appuis].filter(Boolean).join(" — ")}</p>{GROUPS.map((g) => {
      const f = foot.constats[g.id];
      if (!f || !(f.items.length || f.details || f.photos.length || f.localisation.length)) return null;
      return <div key={g.id}><p><strong>{g.label} :</strong> {[f.items.join(", "), f.localisation.join(", "), f.details].filter(Boolean).join(" — ")}</p><div className="grid grid-cols-4 gap-2">{f.photos.map((p) => <img key={p.id} src={p.data} alt={`${g.label} — pied ${side}`} className="aspect-square w-full object-cover" />)}</div></div>;
    })}</div>;
  })}</>;
}