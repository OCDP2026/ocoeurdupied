import { jsPDF } from 'jspdf';
import { DOCUMENT_LOGO_PNG, DOCUMENT_LOGO_RATIO } from './document-logo.server';
import type { Patient } from './anamnesis/model';
import type { SupabaseClient } from '@supabase/supabase-js';
import { FOOT_OUTLINE, visitMarkers } from './anamnesis/photo-analysis';
const labels: Record<string,string> = {nom:'Nom',prenom:'Prénom',naissance:'Date de naissance',adresse:'Adresse',tel:'Téléphone',email:'E-mail',responsable:'Responsable / tiers payant',allergie:'Allergie',allergieDetail:'Détail allergie',mutuelle:'Mutuelle',referral:'Référence',referralOther:'Précision référence',medecin:'Médecin',chirurgies:'Chirurgies',pathologiesList:'Pathologies',medications:'Traitements',visits:'Consultations',date:'Date',lieu:'Lieu',praticienne:'Praticienne',motif:'Motif',anamnese:'Anamnèse',actes:'Actes',planSoin:'Plan de soin',consignes:'Consignes',suivi:'Suivi',prochainRdv:'Prochain rendez-vous',transmissions:'Transmissions',photosAvant:'Photos avant',photosApres:'Photos après',photosPansement:'Photos pansement',pieds:'Évaluation des pieds',takenAt:'Prise de vue',recordedAt:'Ajout de la photo'};
export type BillingRow={date:string;amountCents:number;method:string;performed:boolean;documents:string[]};
export function renderClinicalPdf(patient: Patient, recordedAt: string, photos: Record<string,Uint8Array> = {}, billing: BillingRow[] = []): Uint8Array {
  const pdf = new jsPDF(); let y = 22;
  const line = (text: string, size = 10) => { pdf.setFontSize(size); const lines = pdf.splitTextToSize(text.replaceAll('œ','oe'), 176); for (const l of lines) { if (y > 272) { pdf.addPage(); y = 20; } pdf.text(l,17,y); y += 5; } y += 2; };
  const logo=Uint8Array.from(atob(DOCUMENT_LOGO_PNG),c=>c.charCodeAt(0));
  pdf.setFillColor(238,245,238);pdf.rect(0,0,210,6,'F');pdf.addImage(logo,'PNG',193-28*DOCUMENT_LOGO_RATIO,10,28*DOCUMENT_LOGO_RATIO,28,'ocdp-logo','SLOW');
  pdf.setTextColor(46,90,62);pdf.setFont('helvetica','bold');line('Ô Coeur du Pied',20);pdf.setFont('helvetica','normal');line('Anamnèse — dossier clinique confidentiel',11);
  y+=3;pdf.setFont('helvetica','bold');line(`${patient.nom} ${patient.prenom}`,15);pdf.setFont('helvetica','normal');pdf.setTextColor(40,40,40);
  line(`État enregistré le ${new Date(recordedAt).toLocaleString('fr-BE',{timeZone:'Europe/Brussels'})}`);
  y=Math.max(y,44);pdf.setDrawColor(120,165,130);pdf.setLineWidth(0.4);pdf.line(17,y,193,y);y+=8;
  const heading=(t:string,depth:number)=>{if(y>262){pdf.addPage();y=20;}if(depth===0){y+=2;pdf.setFillColor(238,245,238);pdf.roundedRect(15,y-5,180,8,1.5,1.5,'F');}pdf.setTextColor(46,90,62);pdf.setFont('helvetica','bold');line(t,depth===0?12:10.5);pdf.setFont('helvetica','normal');pdf.setTextColor(40,40,40);};
  const extraLabels:Record<string,string>={createdAt:'Création du dossier',updatedAt:'Dernière modification',destinatairePrincipal:'Destinataire principal',lien:'Lien avec le patient',name:'Nom du traitement',start:'Début du traitement',reason:'Motif',label:'Description',periode:'Période',annee:'Année',chirurgie:'Antécédents chirurgicaux',pathologies:'Antécédents médicaux',pansement:'Pansement',bilan:'Bilan',droit:'Pied droit',gauche:'Pied gauche',constats:'Constats',details:'Détails',notes:'Notes',compteRendu:'Compte rendu',compteRenduValideLe:'Validation du compte rendu',acteAutre:'Autre acte',pansementAutre:'Autre pansement',produits:'Produits',localisation:'Localisation',appareillageType:'Type d’appareillage',appareillageDate:'Date d’appareillage',appareillageRemarques:'Remarques appareillage',typePied:'Type de pied',pointsAppui:'Points d’appui',docs:'Documents',link:'Lien du document'};
  function hasContent(v:unknown):boolean {if(Array.isArray(v))return v.some(hasContent);if(v&&typeof v==='object')return Object.entries(v).some(([k,x])=>!['id','data','agendaEvent','storagePath'].includes(k)&&hasContent(x));return v!==''&&v!==null&&v!==undefined&&v!==false;}
  function walk(value: unknown, key: string, depth = 0) {
    if (['id','data','storagePath','driveFileId','dirty','agendaFingerprint','agendaError','agendaEvent','schemaPodologique','slot'].includes(key)) return;
    if(value&&typeof value==='object'&&!hasContent(value)&&!(value as Record<string,unknown>)['storagePath'])return;
    const photoLabels: Record<string,string> = {photoConsent:'Autorisation de prise de photos',granted:'Accord du patient',method:'Méthode de l’accord',at:'Date et heure de l’accord',practitioner:'Praticienne',recordedBy:'Auteur de l’enregistrement',title:'Vue de la photo',aiFields:'Constats de l’analyse IA',aiReport:'Comparaison IA avant / après',validatedAt:'Validation',text:'Proposition',aiWarnings:'Précautions IA'};
    const title = photoLabels[key] ?? labels[key] ?? extraLabels[key] ?? key.replace(/([A-Z])/g,' $1');
    if (Array.isArray(value)) { if (value.length) { heading(title,depth); value.forEach((item,i) => walk(item, `${title} ${i+1}`,depth+1)); } return; }
    if (value && typeof value === 'object') { const object=value as Record<string,unknown>;heading(title,depth); if(typeof object['storagePath']==='string'){const image=photos[object['storagePath']];if(image){if(y+65>272){pdf.addPage();y=20;}const props=pdf.getImageProperties(image);const ratio=props.width/props.height;let w=90,h=w/ratio;if(h>80){h=80;w=h*ratio;}if(y+h+7>272){pdf.addPage();y=20;}pdf.addImage(image,object['storagePath'].endsWith('.webp')?'WEBP':'JPEG',17,y,w,h,undefined,'SLOW');y+=h+7;}else line('Photo conservée dans le dossier privé.');if(!object['takenAt'])line('Date de prise non renseignée.');} for (const [k,v] of Object.entries(value)) walk(v,k,depth+1); return; }
    if (value !== '' && value !== null && value !== undefined) {const dateKey=['createdAt','updatedAt','takenAt','recordedAt','compteRenduValideLe'].includes(key);const text=dateKey?new Date(String(value)).toLocaleString('fr-BE',{timeZone:'Europe/Brussels'}):typeof value==='boolean'?value?'Oui':'Non':String(value);line(`${title} : ${text}`);}
  }
  for (const [k,v] of Object.entries(patient)) walk(v,k);
  for (const visit of patient.visits) {
    const markers=visitMarkers(visit); if(!markers.length)continue;
    pdf.addPage();y=22;heading(`Schéma podologique — ${visit.date}`,0);
    // Render the same vector outline as the interactive diagram using SVG path commands.
    for(const [i,view] of ['plantaire','dorsale'].entries()) for(const [j,side] of ['gauche','droit'].entries()) {
      const ox=24+j*90,oy=38+i*112,scale=.36;
      pdf.setFontSize(9);pdf.text(`${side} — ${view}`,ox,oy-3);
      const tokens=FOOT_OUTLINE.match(/[MC LZ]|-?\d+(?:\.\d+)?/g)?.filter(t=>t.trim())??[];
      const ops:{op:'m'|'l'|'c'|'h';c:number[]}[]=[];let pos=0;
      while(pos<tokens.length){const command=tokens[pos++];const count=command==='C'?6:command==='Z'?0:2;const coords=tokens.slice(pos,pos+count).map(Number);pos+=count;const transformed=coords.map((n,k)=>k%2===0?ox+(side==='gauche'?120-n:n)*scale:oy+n*scale);ops.push({op:command==='M'?'m':command==='C'?'c':command==='Z'?'h':'l',c:transformed});}
      pdf.setDrawColor(46,90,62);pdf.path(ops);pdf.stroke();
      markers.forEach((m,n)=>{if(m.side!==side||m.view!==view)return;pdf.setFillColor(46,90,62);pdf.circle(ox+m.x*scale,oy+m.y*scale,3,'F');pdf.setTextColor(255,255,255);pdf.text(String(n+1),ox+m.x*scale,oy+m.y*scale+1,{align:'center'});pdf.setTextColor(40,40,40);});
    }
    y=263;
    markers.forEach((m,i)=>line(`${i+1}. Pied ${m.side}, vue ${m.view} : ${m.label}`));
  }
  const n=pdf.getNumberOfPages(); for(let i=1;i<=n;i++){pdf.setPage(i);pdf.setDrawColor(120,165,130);pdf.setLineWidth(0.3);pdf.line(17,279,193,279);pdf.setTextColor(90,110,95);pdf.setFontSize(8);pdf.text('Confidentiel — Ô Coeur du Pied · Eeuwfeestlaan 6, 1860 Meise · 0476 79 43 09 · ocoeurdupied.be',17,285);pdf.text(`${i}/${n}`,186,285);}
  if(billing.length){pdf.addPage();y=22;heading('Facturation',0);for(const b of billing)line(`${new Date(b.date).toLocaleDateString('fr-BE',{timeZone:'Europe/Brussels'})} · ${(b.amountCents/100).toFixed(2).replace('.',',')} € · ${b.method||'paiement non renseigné'} · ${b.performed?'prestation réalisée':'non réalisée'}${b.documents.length?` · ${b.documents.join(', ')}`:''}`);}
  return new Uint8Array(pdf.output('arraybuffer'));
}
export async function clinicalPdfWithPhotos(patient: Patient, recordedAt: string, client?: SupabaseClient, billing: BillingRow[] = []) {
  const paths=new Set<string>();
  function collect(v:unknown){if(Array.isArray(v)){v.forEach(collect);return;}if(v&&typeof v==='object'){const o=v as Record<string,unknown>;if(typeof o['storagePath']==='string')paths.add(o['storagePath']);Object.values(o).forEach(collect);}}
  collect(patient);
  const photos:Record<string,Uint8Array>={};
  if(paths.size){if(!client)throw new Error('Accès photo à vérifier.');for(const path of paths){const r=await client.storage.from('clinical-photos').download(path);if(r.error||!r.data)throw new Error('Photo indisponible pour le PDF.');photos[path]=new Uint8Array(await r.data.arrayBuffer());}}
  return renderClinicalPdf(patient,recordedAt,photos,billing);
}