import {expect,it} from 'vitest';
import {agendaNotice,initialAgendaView,needsPatientAddress,practitionerViewRows,validChangeReason} from './agenda-policy';
it('ouvre la semaine',()=>expect(initialAgendaView).toBe('semaine'));
it('demande l’adresse avant les créneaux uniquement au domicile',()=>{expect(needsPatientAddress('cabinet')).toBe(false);expect(needsPatientAddress('domicile')).toBe(true);});
it('filtre Peggy et Lucie sans changer les droits',()=>{const rows=[{practitioner:'Sophie'},{practitioner:'Peggy'},{practitioner:'Lucie'}];expect(practitionerViewRows(rows,'Peggy')).toEqual([rows[1]]);expect(practitionerViewRows(rows,'Lucie')).toEqual([rows[2]]);});
it('ne met pas de données patient ni de raison sensible dans les alertes',()=>{expect(agendaNotice('annulation')).toContain('annulation');expect(agendaNotice('annulation')).not.toContain('1976');});
it('exige une raison non vide limitée à 500 caractères',()=>{expect(validChangeReason('   ')).toBe(false);expect(validChangeReason('Indisponibilité de la praticienne')).toBe(true);expect(validChangeReason('a'.repeat(501))).toBe(false);});