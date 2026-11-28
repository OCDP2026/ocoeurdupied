import { describe,it,expect } from 'vitest';
import { defaultAccount } from './accounting';
import { DEFAULT_DOCUMENT_KIND,documentSchema,documentTotal,documentRecipient,issuerDefaults } from './patient-document';
import { renderPatientDocument } from './patient-document.server';
describe('Encaissement et documents',()=>{
  it('ne crée aucun reçu ou facture par défaut',()=>expect(DEFAULT_DOCUMENT_KIND).toBe('none'));
  it('préremplit 50 euros au cabinet',()=>expect(defaultAccount('cabinet').amount_cents).toBe(5000));
  it('préremplit 60 euros à domicile',()=>expect(defaultAccount('domicile').amount_cents).toBe(6000));
  it('ajoute le parking au montant libre',()=>expect(documentTotal(6750,350)).toBe(7100));
  it('utilise le tiers choisi comme destinataire principal',()=>expect(documentRecipient({tel:'010',email:'patient@example.com',responsable:{tel:'020',email:'tiers@example.com',destinatairePrincipal:true}}).email).toBe('tiers@example.com'));
  it.each(['Peggy','Lucie','Sophie'])('génère une facture pour %s avec les informations déjà fournies sans exiger de détails supplémentaires',(name)=>expect(documentSchema.safeParse({bookingId:'00000000-0000-4000-8000-000000000001',kind:'invoice',amount:5000,parking:0,method:'cash',issuer:issuerDefaults[name]}).success).toBe(true));
  it('ne confond pas le compte bancaire de Peggy avec un numéro BCE',()=>{expect(issuerDefaults['Peggy']?.iban).toBe('BE13 0689 5579 0739');expect(issuerDefaults['Peggy']?.bce).toBe('');});
  it('accepte un montant modifié sur un reçu',()=>expect(documentSchema.parse({bookingId:'00000000-0000-4000-8000-000000000001',kind:'receipt',amount:7250,parking:0,method:'payconiq',issuer:issuerDefaults['Peggy']}).amount).toBe(7250));
  it('produit un PDF à partir du montant encaissé et du numéro conservé',()=>{const bytes=renderPatientDocument({id:'test',booking_id:'test',number:'R-2026-000001',kind:'receipt',storage_path:null,created_at:'2026-11-15T10:00:00Z',snapshot:{issuer:issuerDefaults['Peggy']??{name:'Peggy',address:'',bce:'',iban:'',tax:''},patient:{nom:'Exemple',prenom:'Test',adresse:'Adresse de test'},recipient:{nom:'Exemple',prenom:'Test',tel:'',email:''},practitioner:'Peggy',date:'2026-11-15T10:00:00Z',location:'cabinet',amount_cents:7250,parking_cents:350,payment_method:'cash',service:'Soin de pédicure médicale'}});expect(new TextDecoder().decode(bytes)).toContain('%PDF-');expect(bytes.length).toBeGreaterThan(1000);});
});