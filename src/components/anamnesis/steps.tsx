import { AlertTriangle, History, User, Stethoscope, ClipboardCheck, Plus, Trash2, Check, Bandage } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, Field, Choice, PhotoPicker } from "./form";
import { ACTES, uid, type Patient, type Visit } from "@/lib/anamnesis/model";
import { ChevronDown } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { DoctorSearch } from "./doctor-search";
import { VISIT_REASONS } from "@/lib/anamnesis/visit-details";
import { referralOptions } from "@/lib/booking-rules";
import { AddressSuggest } from "@/components/address-suggest";
import { citiesForPostalCode } from "@/lib/postal-codes";
import { CARE_PHOTO_LIMIT } from "@/lib/anamnesis/podology";
import { AFTER_PHOTO_TITLES, BEFORE_PHOTO_TITLES } from "@/lib/anamnesis/photo-policy";
import { extractUrlsFromText } from "@/lib/timetree-import";
import type { ReactNode } from 'react';
type SetP = <K extends keyof Patient>(k: K, v: Patient[K]) => void;
type SetV = <K extends keyof Visit>(k: K, v: Visit[K]) => void;

export function IdentityStep({ p, set, showAddress = true, afterReference, afterIdentityFields }: { p: Patient; set: SetP; showAddress?: boolean; afterReference?: ReactNode; afterIdentityFields?: ReactNode }) {
  return (
    <>
      <Card title="Identité & coordonnées" icon={<User size={18} />}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nom"><input className="input" value={p.nom} onChange={(e) => set("nom", e.target.value)} /></Field>
          <Field label="Prénom"><input className="input" value={p.prenom} onChange={(e) => set("prenom", e.target.value)} /></Field>
          <Field label="Date de naissance"><input type="date" className="input" value={p.naissance} onChange={(e) => set("naissance", e.target.value)} /></Field>
          {afterIdentityFields && <div className="grid gap-2 sm:col-span-2">{afterIdentityFields}</div>}
          <Field label="Téléphone / GSM"><input type="tel" className="input" value={p.tel} onChange={(e) => set("tel", e.target.value)} /></Field>
          <Field label="Adresse e-mail"><input type="email" className="input" value={p.email} onChange={(e) => set("email", e.target.value)} /></Field>
          {showAddress && <><Field label="Adresse (rue et numéro)"><AddressSuggest className="input" value={p.adresse} onChange={(v) => set("adresse", v)} onPick={(a) => { set("adresse", a.street); set("cp", a.postalCode); set("commune", a.city); }} /></Field>
          <div className="grid grid-cols-[7rem_1fr] gap-3"><Field label="Code postal"><input className="input" inputMode="numeric" maxLength={4} value={p.cp ?? ""} onChange={(e) => { const cp = e.target.value.replace(/\D/g, ""); set("cp", cp); const cities = citiesForPostalCode(cp); if (cities.length && !cities.includes(p.commune ?? "")) set("commune", cities[0] ?? ""); }} /></Field><Field label="Commune"><input className="input" list="anamnesis-communes" value={p.commune ?? ""} onChange={(e) => set("commune", e.target.value)} /><datalist id="anamnesis-communes">{citiesForPostalCode(p.cp ?? "").map((c) => <option key={c} value={c} />)}</datalist></Field></div>
          <Field label="Info complémentaire (parking, étage, code…)"><textarea className="input min-h-20" maxLength={500} value={p.adresseInfo ?? ""} onChange={(e) => set("adresseInfo", e.target.value)} /></Field></>}
          <Field label="Mutuelle (facultatif)"><input className="input" value={p.mutuelle ?? ""} onChange={(e) => set("mutuelle", e.target.value)} /></Field>
          <Field label="Référence : comment nous a-t-il connus ? (facultatif)"><select className="input" value={p.referral ?? ""} onChange={(e) => set("referral", e.target.value)}><option value="">Non précisé</option>{referralOptions.map((o) => <option key={o} value={o}>{o === "Autre" ? "Autre (précisez)" : o}</option>)}</select></Field>
          {p.referral === "Autre" && <Field label="Précisez"><input className="input" maxLength={200} value={p.referralOther ?? ""} onChange={(e) => set("referralOther", e.target.value)} /></Field>}
          {afterReference && <div className="grid gap-3 sm:col-span-2">{afterReference}</div>}
        </div>
      </Card>
      <details className="anamnesis-fold anamnesis-responsible" open={!!p.responsable?.nom}><summary>Personne responsable / Tiers payant</summary><div className="grid gap-4 py-3">
        <div className="grid gap-4 sm:grid-cols-2">{([['nom','Nom'],['prenom','Prénom'],['lien','Lien avec le patient'],['tel','Téléphone / GSM pour WhatsApp'],['email','Adresse e-mail']] as const).map(([key,label])=><Field key={key} label={label}><input className="input" type={key==='email'?'email':key==='tel'?'tel':'text'} value={p.responsable?.[key] ?? ''} onChange={e=>set('responsable',{nom:'',prenom:'',lien:'',tel:'',email:'',destinatairePrincipal:false,...p.responsable,[key]:e.target.value})} /></Field>)}</div>
        <label className="flex items-center gap-3"><input type="checkbox" checked={p.responsable?.destinatairePrincipal ?? false} onChange={e=>set('responsable',{nom:'',prenom:'',lien:'',tel:'',email:'',...p.responsable,destinatairePrincipal:e.target.checked})} />Destinataire principal des documents</label>
      </div></details>
    </>
  );
}

export function HistoryStep({ p, set }: { p: Patient; set: SetP }) {
  return (
    <>
      <Card title="Alerte allergies" icon={<AlertTriangle size={18} />}>
        <div className="flex gap-2">
          <Button variant="medicalOutline" className={p.allergie === false ? "chip chip-on" : "chip"} onClick={() => set("allergie", false)}>Non</Button>
          <Button variant="medicalOutline" className={p.allergie === true ? "chip chip-danger" : "chip"} onClick={() => set("allergie", true)}>Oui</Button>
        </div>
        {p.allergie && (
          <Field label="Précisez les allergies *">
            <textarea required className={`input ${!p.allergieDetail ? "border-destructive" : ""}`} value={p.allergieDetail} onChange={(e) => set("allergieDetail", e.target.value)} />
            {!p.allergieDetail && <span className="text-xs text-destructive">Champ obligatoire</span>}
          </Field>
        )}
      </Card>
      <Card title="Médecin référant" icon={<User size={18} />}>
        <DoctorSearch value={p.medecin} onChange={value => set("medecin", value)} onSelect={d => { set("medecin", d.name); set("medecinAdresse", d.address); set("medecinTel", d.phone); }} />
        <Button variant="medicalOutline" asChild><a href="https://apps.health.belgium.be/healthpro/home" target="_blank" rel="noopener noreferrer">Rechercher dans l’annuaire INAMI · Health PRO</a></Button>
        <div className="grid gap-3 sm:grid-cols-2"><Field label="Adresse du médecin"><input className="input" value={p.medecinAdresse ?? ''} onChange={e => set('medecinAdresse', e.target.value)} /></Field><Field label="Téléphone du médecin"><input type="tel" className="input" value={p.medecinTel ?? ''} onChange={e => set('medecinTel', e.target.value)} /></Field></div>
      </Card>
      <Card title="Pathologies antérieures et actuelles">
        {p.pathologiesList.map((pa, i) => {
          const up = (k: keyof typeof pa, v: string) => set("pathologiesList", p.pathologiesList.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
          return (
            <div key={pa.id} className="space-y-2 rounded-xl bg-secondary/50 p-3">
              <div className="flex gap-2">
                <input className="input" placeholder="Pathologie" value={pa.label} onChange={(e) => up("label", e.target.value)} />
                <Button variant="medicalOutline" className="btn-ghost justify-center px-3 text-destructive" aria-label="Retirer" onClick={() => set("pathologiesList", p.pathologiesList.filter((_, j) => j !== i))}><Trash2 size={18} /></Button>
              </div>
              <div className="flex gap-2">
                {(["Antérieure", "Actuelle"] as const).map((per) => (
                  <Button variant="medicalOutline" key={per} className={pa.periode === per ? "chip chip-on" : "chip"} onClick={() => up("periode", per)}>{per}</Button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2"><Field label="Date"><input type="date" className="input" value={pa.date ?? ''} onChange={e=>up('date',e.target.value)} /></Field><Field label="Année (si date inconnue)"><input className="input" inputMode="numeric" pattern="[0-9]{4}" maxLength={4} value={pa.annee ?? ''} onChange={e=>up('annee',e.target.value)} /></Field></div>
            </div>
          );
        })}
        <Button variant="medicalOutline" className="chip" onClick={() => set("pathologiesList", [...p.pathologiesList, { id: uid(), label: "", periode: "Actuelle" }])}><Plus size={14} /> Ajouter une pathologie</Button>
      </Card>
      <Card title="Médications en cours">
        <Button variant="medicalOutline" asChild><a href="https://www.cbip.be/fr/keywords?q=A&type=substance" target="_blank" rel="noopener noreferrer">CBIP · Répertoire des médicaments ↗</a></Button>
        {p.medications.map((m, i) => {
          const up = (k: keyof typeof m, v: string) => set("medications", p.medications.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
          return (
            <div key={i} className="grid gap-2 rounded-xl bg-secondary/50 p-3 sm:grid-cols-[1fr_auto_1fr_auto]">
              <input className="input" placeholder="Nom" value={m.name} onChange={(e) => up("name", e.target.value)} />
              <input type="date" className="input" value={m.start} onChange={(e) => up("start", e.target.value)} />
              <input className="input" placeholder="Raison" value={m.reason} onChange={(e) => up("reason", e.target.value)} />
              <Button variant="medicalOutline" className="btn-ghost justify-center text-destructive" aria-label="Retirer" onClick={() => set("medications", p.medications.filter((_, j) => j !== i))}><Trash2 size={18} /></Button>
            </div>
          );
        })}
        <Button variant="medicalOutline" className="chip" onClick={() => set("medications", [...p.medications, { name: "", start: "", reason: "" }])}><Plus size={14} /> Ajouter un médicament</Button>
      </Card>
      <Card title="Antécédents chirurgicaux" icon={<History size={18} />}>
        {p.chirurgies.map((c, i) => {
          const up = (k: keyof typeof c, v: string) => set("chirurgies", p.chirurgies.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
          return (
            <div key={c.id} className="grid grid-cols-[1fr_7rem_auto] gap-2 rounded-xl bg-secondary/50 p-3">
              <input className="input" placeholder="Intervention" value={c.label} onChange={(e) => up("label", e.target.value)} />
              <input className="input" placeholder="Année" inputMode="numeric" maxLength={4} value={c.annee} onChange={(e) => up("annee", e.target.value)} />
              <Button variant="medicalOutline" className="btn-ghost justify-center px-3 text-destructive" aria-label="Retirer" onClick={() => set("chirurgies", p.chirurgies.filter((_, j) => j !== i))}><Trash2 size={18} /></Button>
            </div>
          );
        })}
        <Button variant="medicalOutline" className="chip" onClick={() => set("chirurgies", [...p.chirurgies, { id: uid(), label: "", annee: "" }])}><Plus size={14} /> Ajouter un antécédent chirurgical</Button>
      </Card>
    </>
  );
}

export function ConsultStep({ v, setV }: { v: Visit; setV: SetV }) {
  const reasons = v.motifs ?? [];
  return <Card title="Bilan podologique" icon={<Stethoscope size={18} />}>
    <Field label="Date de la visite"><input type="date" className="input" value={v.date} onChange={(e) => setV("date", e.target.value)} /></Field>
    <div className="grid gap-2"><span className="text-sm font-semibold">Raison de la visite / plainte du patient</span>
      <Popover><PopoverTrigger asChild><Button variant="medicalOutline" className="h-auto min-h-12 w-full justify-between whitespace-normal text-left"><span>{reasons.length ? reasons.join(', ') : 'Choisir les raisons'}</span><ChevronDown className="shrink-0" /></Button></PopoverTrigger><PopoverContent className="max-h-80 overflow-auto max-w-[calc(100vw-2rem)]">{VISIT_REASONS.map(reason => <label key={reason} className="flex min-h-12 items-center gap-2"><input type="checkbox" checked={reasons.includes(reason)} onChange={() => setV('motifs', reasons.includes(reason) ? reasons.filter(r => r !== reason) : [...reasons, reason])} />{reason}</label>)}</PopoverContent></Popover>
    </div>
    <Field label="Ce que le patient exprime"><textarea className="input min-h-28" value={v.motif} onChange={e => setV('motif', e.target.value)} /></Field>
  </Card>;
}

export function ActsStep({ v, setV, part = 'all' }: { v: Visit; setV: SetV; part?: 'all' | 'acts' | 'photos' | 'plan' }) {
  const toggle = (a: string) => setV("actes", v.actes.includes(a) ? v.actes.filter((x) => x !== a) : [...v.actes, a]);
  return (
    <>
      {part !== 'photos' && part !== 'plan' && <Card title="Actes techniques pratiqués" icon={<ClipboardCheck size={18} />}>
        <div className="grid grid-cols-2 gap-3">{(['gauche','droit'] as const).map(side=><div key={side} className="min-w-0 space-y-2"><h4 className="font-semibold">Pied {side==='gauche'?'Gauche':'Droit'}</h4>{ACTES.map(a=><label key={a} className="flex items-start gap-2 text-sm"><input type="checkbox" checked={v.actesPieds?.[side]?.includes(a) ?? false} onChange={e=>{const current=v.actesPieds ?? {gauche:[],droit:[]};setV('actesPieds',{...current,[side]:e.target.checked?[...current[side],a]:current[side].filter(x=>x!==a)});}} />{a}</label>)}</div>)}</div>
        <div className="grid grid-cols-2 gap-2">
          {ACTES.map((a) => (
            <Button variant="medicalOutline" key={a} onClick={() => toggle(a)} className={v.actes.includes(a) ? "check check-on" : "check"}>
              <span className="check-box">{v.actes.includes(a) && <Check size={14} />}</span>{a}
            </Button>
          ))}
        </div>
        {v.actes.includes("Autre") && <input className="input" placeholder="Précisez…" value={v.acteAutre} onChange={(e) => setV("acteAutre", e.target.value)} />}
      </Card>}
      {(part === 'all' || part === 'photos') && <Card title="Photos soins — Avant-Après">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-xl bg-secondary/40 p-3"><PhotoPicker label="AVANT le soin" titles={BEFORE_PHOTO_TITLES} max={CARE_PHOTO_LIMIT} photos={v.photosAvant} onChange={(x) => setV("photosAvant", x)} /></div>
          <div className="rounded-xl bg-accent/40 p-3"><PhotoPicker label="APRÈS le soin" titles={AFTER_PHOTO_TITLES} max={CARE_PHOTO_LIMIT} photos={v.photosApres} onChange={(x) => setV("photosApres", x)} /></div>
        </div>
        {v.photosAvant.length > 0 && v.photosApres.length > 0 && <Compare v={v} />}
      </Card>}
      {(part === 'all' || part === 'plan') && <Card title="Plan & suivi">
        <Field label="Plan de soin proposé"><textarea className="input" value={v.planSoin} onChange={(e) => setV("planSoin", e.target.value)} /></Field>
        <Field label="Protocole / consignes entre les séances"><textarea className="input" value={v.consignes} onChange={(e) => setV("consignes", e.target.value)} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Suivi proposé"><input className="input" placeholder="ex. toutes les 6 semaines" value={v.suivi} onChange={(e) => setV("suivi", e.target.value)} /></Field>
        </div>
        {(() => {
          const links = [...new Set([...(v.externalPhotoLinks ?? []), ...extractUrlsFromText(`${v.suivi ?? ""} ${v.notes ?? ""}`)])];
          if (!links.length) return null;
          return (
            <div className="grid gap-1.5 rounded-lg border border-border bg-secondary/40 p-3">
              <p className="text-xs font-semibold text-foreground">Liens photos TimeTree (suivi du soin)</p>
              <ul className="grid gap-1 text-sm">
                {links.map((url, idx) => (
                  <li key={url} className="truncate">
                    <a href={url} target="_blank" rel="noopener noreferrer" className="text-primary underline break-all">
                      Photo TimeTree {links.length > 1 ? idx + 1 : ""} ↗ ({url})
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          );
        })()}
      </Card>}
    </>
  );
}

function Compare({ v }: { v: Visit }) {
  const n = Math.max(v.photosAvant.length, v.photosApres.length);
  return (
    <div className="space-y-2">
      <p className="text-sm font-semibold">Comparaison côte à côte</p>
      {Array.from({ length: n }).map((_, i) => (
        <div key={i} className="grid grid-cols-2 gap-2">
          {[v.photosAvant[i], v.photosApres[i]].map((ph, j) => (
            <div key={j} className="relative aspect-[4/3] overflow-hidden rounded-xl border bg-muted">
              {ph && <img src={ph.data} alt="" className="h-full w-full object-cover" />}
              <span className="absolute left-2 top-2 rounded-full bg-background/90 px-2 text-xs font-bold text-primary">{j ? "Après" : "Avant"}</span>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

export function DressingStep({ v, setV }: { v: Visit; setV: SetV }) {
  return (
    <>
      <Card title="Pansement" icon={<Bandage size={18} />}>
        <Field label="Type de pansement"><Choice value={v.pansement} options={["Aucun", "Décharge", "Compresse humide", "Autre"] as const} onChange={(x) => setV("pansement", x)} /></Field>
        {v.pansement === "Autre" && <input className="input" placeholder="Précisez…" value={v.pansementAutre} onChange={(e) => setV("pansementAutre", e.target.value)} />}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Produits utilisés"><input className="input" value={v.produits} onChange={(e) => setV("produits", e.target.value)} /></Field>
          <Field label="Localisation précise"><input className="input" list="zones" placeholder="ex. Hallux droit, face médiale" value={v.localisation} onChange={(e) => setV("localisation", e.target.value)} /></Field>
        </div>
        <datalist id="zones">
          {["Hallux droit", "Hallux gauche", "2e orteil", "3e orteil", "4e orteil", "5e orteil", "Plante – avant-pied", "Talon", "Face dorsale", "Malléole"].map((z) => <option key={z} value={z} />)}
        </datalist>
        <PhotoPicker label="Photos du pansement / lésion" photos={v.photosPansement} onChange={(x) => setV("photosPansement", x)} />
        <Field label="Transmissions & protocole de suivi" hint="Consignes infirmière/patient, fréquence de changement…">
          <textarea className="input min-h-28" value={v.transmissions} onChange={(e) => setV("transmissions", e.target.value)} />
        </Field>
      </Card>
      <Card title="Appareillages">
        <Field label="Type"><Choice value={v.appareillageType || ("Aucun" as const)} options={["Aucun", "Orthoplastie", "Orthonixie"] as const} onChange={(x) => setV("appareillageType", x === "Aucun" ? "" : x)} /></Field>
        {v.appareillageType && (
          <>
            <Field label="Date de pose"><input type="date" className="input" value={v.appareillageDate} onChange={(e) => setV("appareillageDate", e.target.value)} /></Field>
            <Field label="Remarques et suivi"><textarea className="input" value={v.appareillageRemarques} onChange={(e) => setV("appareillageRemarques", e.target.value)} /></Field>
          </>
        )}
      </Card>
    </>
  );
}

