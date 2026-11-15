import { jsPDF } from 'jspdf';
import type { Patient } from './anamnesis/model';
import type { SupabaseClient } from '@supabase/supabase-js';
const labels: Record<string,string> = {nom:'Nom',prenom:'Prénom',naissance:'Date de naissance',adresse:'Adresse',tel:'Téléphone',email:'E-mail',responsable:'Responsable / tiers payant',allergie:'Allergie',allergieDetail:'Détail allergie',mutuelle:'Mutuelle',medecin:'Médecin',chirurgies:'Chirurgies',pathologiesList:'Pathologies',medications:'Traitements',visits:'Consultations',date:'Date',lieu:'Lieu',praticienne:'Praticienne',motif:'Motif',anamnese:'Anamnèse',actes:'Actes',planSoin:'Plan de soin',consignes:'Consignes',suivi:'Suivi',prochainRdv:'Prochain rendez-vous',transmissions:'Transmissions',photosAvant:'Photos avant',photosApres:'Photos après',photosPansement:'Photos pansement',pieds:'Évaluation des pieds',takenAt:'Prise de vue',recordedAt:'Ajout de la photo'};
export function renderClinicalPdf(patient: Patient, recordedAt: string, photos: Record<string,Uint8Array> = {}): Uint8Array {
  const pdf = new jsPDF(); let y = 22;
  const line = (text: string, size = 10) => { pdf.setFontSize(size); const lines = pdf.splitTextToSize(text.replaceAll('œ','oe'), 176); for (const l of lines) { if (y > 272) { pdf.addPage(); y = 20; } pdf.text(l,17,y); y += 5; } y += 2; };
  line('Ô Coeur du Pied — Dossier clinique confidentiel',16);
  line(`${patient.nom} ${patient.prenom}`,14);
  line(`État enregistré le ${new Date(recordedAt).toLocaleString('fr-BE',{timeZone:'Europe/Brussels'})}`);
  const extraLabels:Record<string,string>={createdAt:'Création du dossier',updatedAt:'Dernière modification',destinatairePrincipal:'Destinataire principal',lien:'Lien avec le patient',name:'Nom du traitement',start:'Début du traitement',reason:'Motif',label:'Description',periode:'Période',annee:'Année',chirurgie:'Antécédents chirurgicaux',pathologies:'Antécédents médicaux',pansement:'Pansement',bilan:'Bilan',droit:'Pied droit',gauche:'Pied gauche',constats:'Constats',details:'Détails',notes:'Notes',compteRendu:'Compte rendu',compteRenduValideLe:'Validation du compte rendu',acteAutre:'Autre acte',pansementAutre:'Autre pansement',produits:'Produits',localisation:'Localisation',appareillageType:'Type d’appareillage',appareillageDate:'Date d’appareillage',appareillageRemarques:'Remarques appareillage',typePied:'Type de pied',pointsAppui:'Points d’appui',docs:'Documents',link:'Lien du document'};
  function hasContent(v:unknown):boolean {if(Array.isArray(v))return v.some(hasContent);if(v&&typeof v==='object')return Object.entries(v).some(([k,x])=>!['id','data','agendaEvent','storagePath'].includes(k)&&hasContent(x));return v!==''&&v!==null&&v!==undefined&&v!==false;}
  function walk(value: unknown, key: string, depth = 0) {
    if (['id','data','storagePath','driveFileId','dirty','agendaFingerprint','agendaError','agendaEvent'].includes(key)) return;
    if(value&&typeof value==='object'&&!hasContent(value)&&!(value as Record<string,unknown>)['storagePath'])return;
    const title = labels[key] ?? extraLabels[key] ?? key.replace(/([A-Z])/g,' $1');
    if (Array.isArray(value)) { if (value.length) { line(title,12); value.forEach((item,i) => walk(item, `${title} ${i+1}`,depth+1)); } return; }
    if (value && typeof value === 'object') { const object=value as Record<string,unknown>;line(title,12); if(typeof object['storagePath']==='string'){const image=photos[object['storagePath']];if(image){if(y+65>272){pdf.addPage();y=20;}pdf.addImage(image,object['storagePath'].endsWith('.webp')?'WEBP':'JPEG',17,y,70,55,undefined,'FAST');y+=62;}else line('Photo conservée dans le dossier privé.');if(!object['takenAt'])line('Date de prise non renseignée.');} for (const [k,v] of Object.entries(value)) walk(v,k,depth+1); return; }
    if (value !== '' && value !== null && value !== undefined) {const dateKey=['createdAt','updatedAt','takenAt','recordedAt','compteRenduValideLe'].includes(key);const text=dateKey?new Date(String(value)).toLocaleString('fr-BE',{timeZone:'Europe/Brussels'}):typeof value==='boolean'?value?'Oui':'Non':String(value);line(`${title} : ${text}`);}
  }
  for (const [k,v] of Object.entries(patient)) walk(v,k);
  const n=pdf.getNumberOfPages(); for(let i=1;i<=n;i++){pdf.setPage(i);pdf.setFontSize(8);pdf.text(`Confidentiel — Ô Coeur du Pied · ${i}/${n}`,17,287);}
  return new Uint8Array(pdf.output('arraybuffer'));
}
export async function clinicalPdfWithPhotos(patient: Patient, recordedAt: string, client?: SupabaseClient) {
  const paths=new Set<string>();
  function collect(v:unknown){if(Array.isArray(v)){v.forEach(collect);return;}if(v&&typeof v==='object'){const o=v as Record<string,unknown>;if(typeof o['storagePath']==='string')paths.add(o['storagePath']);Object.values(o).forEach(collect);}}
  collect(patient);
  const photos:Record<string,Uint8Array>={};
  if(paths.size){if(!client)throw new Error('Accès photo à vérifier.');for(const path of paths){const r=await client.storage.from('clinical-photos').download(path);if(r.error||!r.data)throw new Error('Photo indisponible pour le PDF.');photos[path]=new Uint8Array(await r.data.arrayBuffer());}}
  return renderClinicalPdf(patient,recordedAt,photos);
}