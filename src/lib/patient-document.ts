import { z } from 'zod';
export const issuerDefaults: Record<string,{name:string;address:string;bce:string;iban:string;tax:string}> = {
  Peggy: {name:'Peggy Tshiamala',address:'Rue du Papillon, 21, Rhode-Saint-Genèse',bce:'',iban:'BE13 0689 5579 0739',tax:''},
  Lucie: {name:'La-Morte, Liusia',address:'',bce:'1031822157',iban:'BE02 9735 3998 9940',tax:''},
  Sophie: {name:'S. Lincz',address:'Eeuwfeestlaan 6, 1860 Meise',bce:'BE0761576494',iban:'',tax:''},
};
export const documentSchema=z.object({bookingId:z.string().uuid(),kind:z.enum(['invoice','receipt']),amount:z.number().int().min(0).max(10000000),parking:z.number().int().min(0).max(10000000),method:z.enum(['cash','payconiq','transfer']),issuer:z.object({name:z.string().trim().min(1).max(200),address:z.string().trim().max(400),bce:z.string().max(30),iban:z.string().max(50),tax:z.string().max(400)})}).superRefine((d,ctx)=>{
  if(d.kind==='invoice'&&(!d.issuer.address||!/^(BE)?\d{10}$/.test(d.issuer.bce.replace(/[.\s]/g,''))||!d.issuer.tax))ctx.addIssue({code:'custom',message:'Complétez l’adresse, le numéro BCE et le régime TVA de l’émettrice.'});
});
export type DocumentSnapshot={issuer:typeof issuerDefaults[string];patient:{nom:string;prenom:string;adresse:string};recipient:{nom:string;prenom:string;tel:string;email:string};practitioner:string;date:string;location:string;amount_cents:number;parking_cents:number;payment_method:string;service:string};
export type PatientDocument={id:string;booking_id:string;number:string;kind:string;snapshot:DocumentSnapshot;storage_path:string|null;created_at:string};
export const documentTotal=(amount:number,parking:number)=>amount+parking;
export function documentRecipient(p:{tel:string;email:string;responsable?:{tel:string;email:string;destinatairePrincipal:boolean}}){return p.responsable?.destinatairePrincipal?p.responsable:p;}
