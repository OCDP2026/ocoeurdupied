import { ChevronDown, Info, Footprints } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Card, Field, PhotoPicker } from "@/components/anamnesis/form";
import { DEFINITIONS, emptyFinding, GROUPS, LOCATIONS, type Finding, type FootEvaluation } from "@/lib/anamnesis/podology";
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

function MultiChoice({ label, options, value, onChange, region, definitions = false }: { label: string; options: readonly string[]; value: string[]; onChange: (value: string[]) => void; region: string; definitions?: boolean }) {
  return <div className="space-y-1.5">
    <span className="text-sm font-semibold">{label}</span>
    <Popover><PopoverTrigger asChild><Button type="button" variant="outline" className="h-auto min-h-12 w-full justify-between whitespace-normal text-left">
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

function FootColumn({ v, onChange, side }: { v: Visit; onChange: (pieds: Visit["pieds"]) => void; side: "droit" | "gauche" }) {
  const foot = v.pieds[side];
  const update = (changes: Partial<FootEvaluation>) => onChange({ ...v.pieds, [side]: { ...foot, ...changes } });
  const setFinding = (id: string, finding: Finding) => update({ constats: { ...foot.constats, [id]: finding } });
  const findingView = (group: typeof GROUPS[number]) => {
    const f = foot.constats[group.id] ?? emptyFinding();
    return <div key={group.id} className="space-y-3 border-t pt-4">
      <MultiChoice label={group.label} options={group.options} value={f.items} onChange={(items) => setFinding(group.id, { ...f, items })} region={group.region} definitions />
      <MultiChoice label={`Localisation — ${group.label}`} options={LOCATIONS} value={f.localisation} onChange={(localisation) => setFinding(group.id, { ...f, localisation })} region={group.region} />
      <Field label={`Constat — ${group.label}`}><textarea className="input" rows={2} value={f.details} onChange={(e) => setFinding(group.id, { ...f, details: e.target.value })} /></Field>
      <PhotoPicker label={`Photos — ${group.label} · pied ${side}`} photos={f.photos} onChange={(photos) => setFinding(group.id, { ...f, photos })} />
    </div>;
  };
  return <>
    <h3 className="flex items-center gap-2 font-semibold"><Footprints />Pied {side==='gauche'?'Gauche':'Droit'}</h3>
    <div role="tabpanel" aria-label={`Pied ${side}`} className="space-y-4">
      <Card title={`Anatomie — Pied ${side}`}>
        <div className="grid gap-4 sm:grid-cols-2">
          <SingleChoice label="Forme du pied" value={foot.forme} options={["Normal", "Grec", "Égyptien", "Carré / romain", "Autre"]} onChange={(forme) => update({ forme })} />
          <SingleChoice label="Empreinte du pied" value={foot.empreinte} options={["Plat", "Creux", "Normal / physiologique"]} onChange={(empreinte) => update({ empreinte })} />
          <SingleChoice label="Type d’appui" value={foot.appuis} options={["Taligrade", "Plantigrade", "Digigrade", "Non défini"]} onChange={(appuis) => update({ appuis })} definitions />
        </div>
        {GROUPS.filter((g) => g.section === "Anatomie").map(findingView)}
      </Card>
      <Card title={`Dermatologie — Pied ${side}`}>
        <h4 className="text-sm font-semibold text-primary">Peau & ongles</h4>
        <div className="grid gap-4 sm:grid-cols-2">
          <SingleChoice label="Type de peau" value={foot.peau} options={["Normale", "Sèche", "Très sèche", "Fine / fragile", "Épaissie", "Macérée", "Autre"]} onChange={(peau) => update({ peau })} />
          <SingleChoice label="Coloration" value={foot.coloration} options={["Habituelle", "Pâle", "Rouge", "Bleutée / violacée", "Pigmentée", "Autre"]} onChange={(coloration) => update({ coloration })} />
        </div>
        {GROUPS.filter((g) => g.section.startsWith("Dermatologie")).map(findingView)}
      </Card>
      <Card title={`Pathologies morphologiques — Pied ${side}`}>{GROUPS.filter((g) => g.section === "Pathologies morphologiques").map(findingView)}</Card>
    </div>
    {(v.typePied || v.pointsAppui || Object.keys(v.bilan).length > 0) && <details className="rounded-lg border p-4"><summary className="cursor-pointer font-semibold">Ancien bilan — côté non précisé</summary><div className="mt-3 space-y-2 text-sm"><p>{v.typePied} {v.pointsAppui}</p>{Object.entries(v.bilan).map(([id, z]) => <p key={id}>{[z.items.join(", "), z.details].filter(Boolean).join(" — ")}</p>)}</div></details>}
  </>;
}

export function PodologyEvaluation(props: { v: Visit; onChange: (pieds: Visit["pieds"]) => void }) {
  return <div className="grid grid-cols-2 gap-3">{(['gauche','droit'] as const).map(side=><div key={side} className="min-w-0"><FootColumn {...props} side={side} /></div>)}</div>;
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