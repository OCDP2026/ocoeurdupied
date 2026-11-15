import { jsPDF } from 'jspdf';
import type { PatientDocument } from './patient-document';
export function renderPatientDocument(d:PatientDocument):Uint8Array {
  const p=d.snapshot;const pdf=new jsPDF();let y=20;
  const line=(text:string,size=11)=>{pdf.setFontSize(size);const lines=pdf.splitTextToSize(text.replaceAll('œ','oe').replaceAll('Œ','OE'),180);if(y+lines.length*6>275){pdf.addPage();y=20;}pdf.text(lines,15,y);y+=lines.length*6+3;};
  line('Ô Cœur du Pied',20);line(`${d.kind==='invoice'?'Facture':'Reçu'} ${d.number}`,16);
  line(`Émis le ${new Date(d.created_at).toLocaleDateString('fr-BE',{timeZone:'Europe/Brussels'})}`);
  line(`Praticienne indépendante : ${p.issuer.name}`);if(p.issuer.address)line(p.issuer.address);if(p.issuer.bce)line(`BCE : ${p.issuer.bce}`);if(p.issuer.iban)line(`Compte bancaire : ${p.issuer.iban}`);
  line('Cabinet : Eeuwfeestlaan 6, 1860 Meise — 0476 79 43 09');line('info.ocdp@gmail.com');
  line(`Patient : ${p.patient.nom} ${p.patient.prenom}`,13);line(p.patient.adresse);
  line(`Prestation : ${p.service}`);line(`Date du soin : ${new Date(p.date).toLocaleDateString('fr-BE',{timeZone:'Europe/Brussels'})} — ${p.location==='domicile'?'Domicile':'Cabinet'}`);
  const euros=(n:number)=>(n/100).toFixed(2).replace('.',',')+' EUR';
  line(`Soin : ${euros(p.amount_cents)}`);line(`Stationnement : ${euros(p.parking_cents)}`);line(`${p.payment_method==='invoice'?'Total à payer':'Total encaissé'} : ${euros(p.amount_cents+p.parking_cents)}`,16);
  line(`Paiement : ${p.payment_method==='cash'?'Espèces / Cash':p.payment_method==='payconiq'?'Payconiq':p.payment_method==='invoice'?'Sur facture — paiement non confirmé':'Virement'}`);
  if(p.issuer.tax)line(`Régime TVA : ${p.issuer.tax}`);else if(d.kind==='receipt')line('Reçu de paiement. Ne vaut pas facture TVA.');
  return new Uint8Array(pdf.output('arraybuffer'));
}