import {expect,it} from 'vitest';
import {agendaChangeSubject,agendaNotice,formatBirthDateFr,initialAgendaView,needsPatientAddress,practitionerViewRows,validChangeReason} from './agenda-policy';
it('ouvre le mois par défaut façon TimeTree',()=>expect(initialAgendaView).toBe('mois'));
it('demande l’adresse avant les créneaux uniquement au domicile',()=>{expect(needsPatientAddress('cabinet')).toBe(false);expect(needsPatientAddress('domicile')).toBe(true);});
it('filtre Peggy et Lucie sans changer les droits',()=>{const rows=[{practitioner:'Sophie'},{practitioner:'Peggy'},{practitioner:'Lucie'}];expect(practitionerViewRows(rows,'Peggy')).toEqual([rows[1]]);expect(practitionerViewRows(rows,'Lucie')).toEqual([rows[2]]);});
it('ne met pas de données patient ni de raison sensible dans les alertes',()=>{expect(agendaNotice('annulation')).toContain('annulation');expect(agendaNotice('annulation')).not.toContain('1976');});
it('exige une raison non vide limitée à 500 caractères',()=>{expect(validChangeReason('   ')).toBe(false);expect(validChangeReason('Indisponibilité de la praticienne')).toBe(true);expect(validChangeReason('a'.repeat(501))).toBe(false);});import {isLastMinute} from './agenda-policy';
it('signale un rendez-vous pris pour le lendemain comme dernière minute',()=>{const now=new Date('2026-11-17T14:44:00Z');expect(isLastMinute('2026-11-18T15:00:00Z',now)).toBe(true);expect(agendaNotice('création',true)).toContain('DERNIÈRE MINUTE');});
it('ne signale pas un rendez-vous dans deux jours',()=>{expect(isLastMinute('2026-11-19T09:00:00Z',new Date('2026-11-17T14:44:00Z'))).toBe(false);});
it('formate l’objet des notifications vers agenda.ocdp@gmail.com',()=>{
  expect(formatBirthDateFr('1982-03-15')).toBe('15/03/1982');
  expect(agendaChangeSubject('modification',{lastName:'Dupont',firstName:'Marie',birthDate:'1982-03-15'})).toBe('DUPONT Marie - 15/03/1982 - RDV Reporté');
  expect(agendaChangeSubject('annulation',{lastName:'Dupont',firstName:'Marie',birthDate:'1982-03-15'})).toBe('DUPONT Marie - 15/03/1982 - RDV Annulé');
});

it('limite aussi la vue Sophie à ses propres rendez-vous',()=>{expect(practitionerViewRows([{practitioner:'Sophie'},{practitioner:'Peggy'},{practitioner:'Lucie'}],'Sophie')).toEqual([{practitioner:'Sophie'}]);});
