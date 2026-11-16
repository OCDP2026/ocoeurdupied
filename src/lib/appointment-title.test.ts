import {describe,it,expect} from 'vitest';
import {agendaTitle,googleEventTitle} from './appointment-title';
describe('titres de rendez-vous',()=>{
 it('agenda: zone - code postal - NOM Prénom - date',()=>expect(agendaTitle({lastName:'Dupont',firstName:'Jacques',birthDate:'1976-10-10',address:'Rue X 1, 1090 Jette',sector:'meise-grimbergen',location:'domicile'})).toBe('Z2 - 1090 - DUPONT Jacques - 10.10.76'));
 it('Google: NOM Prénom - date',()=>expect(googleEventTitle({lastName:'Dupont',firstName:'Jacques',birthDate:'1976-10-10'})).toBe('DUPONT Jacques - 10.10.76'));
});
