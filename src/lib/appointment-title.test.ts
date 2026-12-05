import {describe,it,expect} from 'vitest';
import {agendaTitle,extractBelgianPostalCode,googleEventTitle} from './appointment-title';
describe('titres de rendez-vous',()=>{
 it('agenda: zone - code postal - NOM Prénom - date',()=>expect(agendaTitle({lastName:'Dupont',firstName:'Jacques',birthDate:'1976-10-10',address:'Rue X 1, 1090 Jette',sector:'meise-grimbergen',location:'domicile'})).toBe('Z2 - 1090 - DUPONT Jacques - 10.10.76'));
 it('Google: NOM Prénom - date',()=>expect(googleEventTitle({lastName:'Dupont',firstName:'Jacques',birthDate:'1976-10-10'})).toBe('DUPONT Jacques - 10.10.76'));
 it('affiche toujours la zone et le code postal depuis les notes ou le CP résolu (Govaers, Hibchi, Van Audenaerde, Weber)',()=>{
  expect(agendaTitle({lastName:'GOVAERS',firstName:'Nora',birthDate:'1947-04-19',address:'Maurits Duchéhof 56',notes:'Nora 1800 - GOVAERS / Phone:+32472950201 / Email:',location:'domicile'})).toBe('Z3 - 1800 - GOVAERS Nora - 19.04.47');
  expect(agendaTitle({lastName:'Hibchi',firstName:'Khadija',birthDate:'1986-10-29',address:'Rue des Coteaux 192',notes:'1030 - Hibchi Khadija - 29/10/1986 | ref doc',location:'domicile'})).toBe('Z3 - 1030 - HIBCHI Khadija - 29.10.86');
  expect(agendaTitle({lastName:'Van',firstName:'Audenaerde Katlijn',birthDate:'1980-03-18',address:'Ô Coeur du Pied',notes:'1860 - Van Audenaerde Katlijn - 18/03/1980',location:'domicile'})).toBe('Cabinet - 1860 - VAN Audenaerde Katlijn - 18.03.80');
  expect(agendaTitle({lastName:'Weber',firstName:'fridolin',address:'Avenue de Waha 48',postalCode:'1160',location:'domicile'})).toBe('Z5 - 1160 - WEBER fridolin');
 });
 it('ne confond jamais une année de naissance avec un code postal et reconnaît les communes',()=>{
  expect(extractBelgianPostalCode('DUPONT Marie - 18/03/1980')).toBe('');
  expect(extractBelgianPostalCode('middelweg 111 haeren',{allowCityMatch:true})).toBe('1130');
 });
});
