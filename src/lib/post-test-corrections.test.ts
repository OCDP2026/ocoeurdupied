import { describe, expect, it, vi } from 'vitest';
import { Blob as RuntimeBlob } from 'node:buffer';
import { calendarPatientFields } from './calendar-patient';
import { firstAvailable } from './next-availability';
import { homeSectors, sectorFromAddress } from './home-sectors';
import { practitionerOptions } from './practitioner-options';
import { documentSchema, issuerDefaults } from './patient-document';
import { archiveNewBooking } from './clinical-drive.server';

describe('correctifs après tests', () => {
  it('propose le premier créneau strictement suivant, sans réserver', async () => {
    expect(await firstAvailable(['a','b'], 20, async d => d==='a'?[{start:10},{start:20}]:[{start:40},{start:30}])).toEqual({date:'b',choice:{start:30}});
  });
  it('détecte Jette et Z1 depuis une adresse complète', () => {
    expect(sectorFromAddress('Rue Exemple 12, 1090 Jette')?.slug).toBe('bruxelles-nord-ouest');
    expect(homeSectors.map(s=>s.name.slice(0,2))).toEqual(['Z1','Z2','Z3','Z4','Z5','Z6','Z7','Z8']);
  });
  it('exporte chaque coordonnée dans le lieu ET la description', () => {
    const fields=calendarPatientFields({firstName:'PrénomTest',lastName:'NomTest',birthDate:'1970-01-02',phone:'0470000000',email:'test@example.be',address:'Rue Exemple 12, 1090 Jette',sector:'bruxelles-nord-ouest'});
    for(const value of ['PrénomTest','NomTest','1970-01-02','0470000000','test@example.be','Rue Exemple 12, 1090 Jette','Z1']) {
      expect(fields.location).toContain(value); expect(fields.description).toContain(value);
    }
  });
  it('ajoute le lien Drive privé et le lien anamnèse au rendez-vous Google',()=>{
    const fields=calendarPatientFields({firstName:'Test',lastName:'Exemple',birthDate:'1970-01-02',phone:'0470000000',email:'test@example.be',address:'Rue Exemple 12',bookingId:'booking-test',dossierUrl:'https://drive.google.com/drive/folders/private-test'});
    expect(fields.description).toContain('https://drive.google.com/drive/folders/private-test');
    expect(fields.description).toContain('https://ocoeurdupied.be/anamnese/booking-test');
  });
  it('affiche Sophie Peggy Lucie sans fusionner les droits ni inventer de compte', () => {
    const options=practitionerOptions([{display_name:'Sophie',user_id:'s1'},{display_name:'Sophie',user_id:'s2'},{display_name:'Peggy',user_id:null},{display_name:'Lucie',user_id:null}]);
    expect(options.map(o=>o.name)).toEqual(['Sophie','Peggy','Lucie']);
    expect(options[0]?.member?.user_id).toBe('s1');expect(options[1]?.member?.user_id).toBeNull();
  });
  it('accepte Facture mais refuse de la déclarer comme reçu de paiement', () => {
    const data={bookingId:'00000000-0000-4000-8000-000000000001',amount:5000,parking:0,method:'invoice',issuer:issuerDefaults['Sophie']};
    expect(documentSchema.safeParse({...data,kind:'invoice'}).success).toBe(true);
    expect(documentSchema.safeParse({...data,kind:'receipt'}).success).toBe(false);
  });
  it('crée un sous-dossier privé et une archive initiale dès la réservation', async () => {
    vi.stubGlobal('Blob',RuntimeBlob);
    vi.stubEnv('GOOGLE_DRIVE_API_KEY','test');vi.stubEnv('LOVABLE_API_KEY','test');
    const calls:{url:string;body:string}[]=[];
    vi.stubGlobal('fetch',vi.fn(async(url:string,init?:RequestInit)=>{
      calls.push({url,body:init?.body instanceof Blob?await init.body.text():String(init?.body??'')});
      const data=url.includes('permissions(')?{permissions:[{type:'user',role:'writer'}]}:url.includes('/files?q=')?{files:[]}:init?.method==='POST'?{id:'patient-folder'}:{permissions:[{type:'user',role:'writer'}]};
      return new Response(JSON.stringify(data),{status:200});
    }));
    try {
      expect(await archiveNewBooking('00000000-0000-4000-8000-000000000001',{firstName:'Test',lastName:'Exemple',birthDate:'1970-01-02',address:'Rue 12',phone:'0470000000',email:'test@example.be',starts:'2030-01-01T09:00:00Z',practitioner:'Peggy',location:'cabinet'})).toBe(true);
      expect(calls.some(c=>c.body.includes('application/vnd.google-apps.folder'))).toBe(true);
      expect(calls.find(c=>c.url.includes('/upload/'))?.body).toContain('"parents":["patient-folder"]');
      expect(calls.find(c=>c.url.includes('/upload/'))?.body).toContain('application/pdf');
      expect(calls.find(c=>c.url.includes('/upload/'))?.body).toContain('Exemple Test');
    } finally {vi.unstubAllGlobals();vi.unstubAllEnvs();}
  });
});