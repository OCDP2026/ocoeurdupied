import { jsPDF } from 'jspdf';
import type { PatientDocument } from './patient-document';
import logo from '@/assets/logo.png.asset.json';
import { DOCUMENT_PAYMENT_TERMS } from './document-policy';
export async function documentLogo(){const r=await fetch(`https://ocoeurdupied.be${logo.url}`);if(!r.ok)throw new Error('Logo indisponible.');return new Uint8Array(await r.arrayBuffer());}
export function renderPatientDocument(d:PatientDocument,logoBytes?:Uint8Array):Uint8Array {
  const p=d.snapshot;const pdf=new jsPDF();let y=20;
  const line=(text:string,size=11)=>{pdf.setFontSize(size);const lines=pdf.splitTextToSize(text.replaceAll('œ','oe').replaceAll('Œ','OE'),180);if(y+lines.length*6>275){pdf.addPage();y=20;}pdf.text(lines,15,y);y+=lines.length*6+3;};
  if(logoBytes)pdf.addImage(logoBytes,'PNG',160,12,30,30);pdf.setFont('helvetica','bold');line('Ô Cœur du Pied',20);pdf.setFont('helvetica','normal');line(`${d.kind==='invoice'?'Facture':'Reçu'} ${d.number}`,16);
  line(`Émis le ${new Date(d.created_at).toLocaleDateString('fr-BE',{timeZone:'Europe/Brussels'})}`);
  line(`Praticienne indépendante : ${p.issuer.name}`);if(p.issuer.address)line(p.issuer.address);if(p.issuer.bce)line(`BCE : ${p.issuer.bce}`);if(p.issuer.iban)line(`Compte bancaire : ${p.issuer.iban}`);
  line('Cabinet : Eeuwfeestlaan 6, 1860 Meise — 0476 79 43 09');line('info.ocdp@gmail.com');
  y+=5;pdf.setLineWidth(0.2);pdf.line(15,y,195,y);y+=9;pdf.setFont('helvetica','bold');line(`Patient : ${p.patient.nom} ${p.patient.prenom}`,13);pdf.setFont('helvetica','normal');line(p.patient.adresse);
  line(`Prestation : ${p.service}`);line(`Date du soin : ${new Date(p.date).toLocaleDateString('fr-BE',{timeZone:'Europe/Brussels'})} — ${p.location==='domicile'?'Domicile':'Cabinet'}`);
  const euros=(n:number)=>(n/100).toFixed(2).replace('.',',')+' EUR';
  y+=4;line(`Soin : ${euros(p.amount_cents)}`);line(`Stationnement : ${euros(p.parking_cents)}`);pdf.setFont('helvetica','bold');line(`${p.payment_method==='invoice'?'Total à payer':'Total encaissé'} : ${euros(p.amount_cents+p.parking_cents)}`,16);pdf.setFont('helvetica','normal');
  line(`Paiement : ${p.payment_method==='cash'?'Espèces / Cash':p.payment_method==='payconiq'?'Payconiq':p.payment_method==='invoice'?'Sur facture — paiement non confirmé':'Virement'}`);
  if(p.issuer.tax)line(`Régime TVA : ${p.issuer.tax}`);else if(d.kind==='receipt')line('Reçu de paiement. Ne vaut pas facture TVA.');
  if(d.kind==='invoice')line(`Échéance : ${DOCUMENT_PAYMENT_TERMS}. Communication : ${d.number}`);
  line('Merci de votre confiance, au plaisir de prendre soin de vous',11);
  if(d.kind==='invoice'){
    pdf.addPage();y=24;line('Règlement — Paiement et rappels',18);
    line('Facture payable à réception, sauf accord écrit différent. Cette échéance est celle du cabinet et non un délai légal universel.');
    line('Consommateurs en Belgique — Livre XIX du Code de droit économique',13);
    line('Premier rappel gratuit. Délai minimal de 14 jours calendrier sans frais ni intérêts. Il commence le lendemain de l’envoi électronique ou le troisième jour ouvrable suivant l’envoi postal.');
    line('Une indemnité doit avoir été expressément convenue avant la prestation et ne peut être réclamée qu’après le délai légal. Plafonds : 20 EUR pour un solde jusqu’à 150 EUR ; 30 EUR + 10 % de la tranche entre 150 et 500 EUR pour un solde jusqu’à 500 EUR ; 65 EUR + 5 % de la tranche au-delà de 500 EUR, maximum 2 000 EUR.');
    line('Les intérêts éventuels doivent être convenus et ne peuvent dépasser le taux légal applicable aux transactions commerciales. Aucun supplément automatique n’est appliqué par ce document.');
    line('Le rappel indique le solde, la prestation, l’échéance, les coordonnées et le numéro d’entreprise du créancier, le délai ainsi que les indemnités convenues. Aucun autre coût de recouvrement amiable ne peut être ajouté au-delà des limites légales.');
    line('Difficulté ou contestation : contactez l’émettrice ou le cabinet. Ce règlement ne remplace pas un accord préalable ni une validation juridique des conditions du cabinet.');
    line('Source : SPF Économie — Règles générales en cas de retard de paiement.',9);
  }
  const pages=pdf.getNumberOfPages();for(let i=1;i<=pages;i++){pdf.setPage(i);pdf.setFontSize(8);pdf.text('Ô Coeur du Pied · Eeuwfeestlaan 6, 1860 Meise',15,282);pdf.text('info.ocdp@gmail.com · 0476 79 43 09 · ocoeurdupied.be',15,288);pdf.text(`${i}/${pages}`,185,288);}
  return new Uint8Array(pdf.output('arraybuffer'));
}