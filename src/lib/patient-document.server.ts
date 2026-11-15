import { jsPDF } from 'jspdf';
import type { PatientDocument } from './patient-document';
import { DOCUMENT_LOGO_PNG, DOCUMENT_LOGO_RATIO } from './document-logo.server';
import { DOCUMENT_PAYMENT_TERMS } from './document-policy';
export async function documentLogo(){return Uint8Array.from(atob(DOCUMENT_LOGO_PNG),c=>c.charCodeAt(0));}
export function renderPatientDocument(d:PatientDocument,logoBytes?:Uint8Array):Uint8Array {
  const p=d.snapshot;const pdf=new jsPDF();let y=20;
  const line=(text:string,size=11)=>{pdf.setFontSize(size);const lines=pdf.splitTextToSize(text.replaceAll('œ','oe').replaceAll('Œ','OE'),180);if(y+lines.length*6>275){pdf.addPage();y=20;}pdf.text(lines,15,y);y+=lines.length*6+3;};
  if(logoBytes)pdf.addImage(logoBytes,'PNG',195-32*DOCUMENT_LOGO_RATIO,10,32*DOCUMENT_LOGO_RATIO,32,'ocdp-logo','SLOW');pdf.setFillColor(238,245,238);pdf.rect(0,0,210,6,'F');pdf.setTextColor(46,90,62);pdf.setFont('helvetica','bold');line('Ô Cœur du Pied',22);pdf.setFont('helvetica','normal');pdf.setFontSize(10);pdf.text('Pédicure médicale · cabinet et domicile',15,y-4);y+=4;pdf.setFont('helvetica','bold');line(`${d.kind==='invoice'?'Facture':'Reçu'} ${d.number}`,15);pdf.setFont('helvetica','normal');pdf.setTextColor(40,40,40);
  line(`Émis le ${new Date(d.created_at).toLocaleDateString('fr-BE',{timeZone:'Europe/Brussels'})}`);
  line(`Praticienne indépendante : ${p.issuer.name}`);if(p.issuer.address)line(p.issuer.address);if(p.issuer.bce)line(`BCE : ${p.issuer.bce}`);if(p.issuer.iban)line(`Compte bancaire : ${p.issuer.iban}`);
  line('Cabinet : Eeuwfeestlaan 6, 1860 Meise — 0476 79 43 09');line('info.ocdp@gmail.com');
  y+=5;pdf.setDrawColor(120,165,130);pdf.setLineWidth(0.4);pdf.line(15,y,195,y);y+=9;pdf.setFont('helvetica','bold');line(`Patient : ${p.patient.nom} ${p.patient.prenom}`,13);pdf.setFont('helvetica','normal');line(p.patient.adresse);
  line(`Prestation : ${p.service}`);line(`Date du soin : ${new Date(p.date).toLocaleDateString('fr-BE',{timeZone:'Europe/Brussels'})} — ${p.location==='domicile'?'Domicile':'Cabinet'}`);
  const euros=(n:number)=>(n/100).toFixed(2).replace('.',',')+' EUR';
  y+=4;line(`Soin : ${euros(p.amount_cents)}`);line(`Stationnement : ${euros(p.parking_cents)}`);pdf.setFillColor(238,245,238);pdf.roundedRect(13,y-7,184,13,2,2,'F');pdf.setTextColor(46,90,62);pdf.setFont('helvetica','bold');line(`${p.payment_method==='invoice'?'Total à payer':'Total encaissé'} : ${euros(p.amount_cents+p.parking_cents)}`,16);pdf.setFont('helvetica','normal');pdf.setTextColor(40,40,40);
  line(`Paiement : ${p.payment_method==='cash'?'Espèces / Cash':p.payment_method==='payconiq'?'Payconiq':p.payment_method==='invoice'?'Sur facture — paiement non confirmé':'Virement'}`);
  if(p.issuer.tax)line(`Régime TVA : ${p.issuer.tax}`);else if(d.kind==='receipt')line('Reçu de paiement. Ne vaut pas facture TVA.');
  if(d.kind==='invoice')line(`Échéance : ${DOCUMENT_PAYMENT_TERMS}. Communication : ${d.number}`);
  y+=6;pdf.setTextColor(46,90,62);pdf.setFont('helvetica','italic');line('Merci de votre confiance, au plaisir de prendre soin de vous',12);pdf.setFont('helvetica','normal');pdf.setTextColor(40,40,40);
  if(d.kind==='invoice'){
    pdf.addPage();y=24;pdf.setTextColor(46,90,62);pdf.setFont('helvetica','bold');line('Paiement de votre facture — en bref',18);pdf.setFont('helvetica','normal');pdf.setTextColor(40,40,40);
    line('1. Quand payer ? Dès réception de la facture.');
    line(`2. Comment payer ? Par virement${p.issuer.iban?' sur le compte '+p.issuer.iban:''}, avec la communication ${d.number}.`);
    line('3. Un oubli ? Vous recevez d’abord un rappel gratuit. Vous avez ensuite au moins 14 jours pour payer, sans aucun frais.');
    line('4. Après ce délai, des frais limités par la loi belge peuvent être demandés, uniquement s’ils ont été convenus avec vous au préalable.');
    line('5. Une question ou une difficulté ? Contactez-nous au 0476 79 43 09 ou à info.ocdp@gmail.com : nous trouverons une solution ensemble.');
    y+=4;line('Pour en savoir plus (règles officielles) : economie.fgov.be — rubrique « Retard de paiement »',9);
    pdf.setTextColor(46,90,62);pdf.textWithLink('https://economie.fgov.be/fr/themes/protection-des-consommateurs/recouvrement-amiable-de-dettes',15,y,{url:'https://economie.fgov.be/fr/themes/protection-des-consommateurs/recouvrement-amiable-de-dettes'});pdf.setTextColor(40,40,40);
  }
  const pages=pdf.getNumberOfPages();for(let i=1;i<=pages;i++){pdf.setPage(i);pdf.setDrawColor(120,165,130);pdf.setLineWidth(0.3);pdf.line(15,277,195,277);pdf.setTextColor(90,110,95);pdf.setFontSize(8);pdf.text('Ô Coeur du Pied · Eeuwfeestlaan 6, 1860 Meise',15,282);pdf.text('info.ocdp@gmail.com · 0476 79 43 09 · ocoeurdupied.be',15,288);pdf.text(`${i}/${pages}`,185,288);}
  return new Uint8Array(pdf.output('arraybuffer'));
}