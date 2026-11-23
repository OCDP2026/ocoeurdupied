import { describe, expect, it } from 'vitest';
import { parseDoctoranytimeEmail, extractAddress } from './doctoranytime-email';

const mail = (msg: string) => `<p>RENDEZ-VOUS CONFIRMÉ AUTOMATIQUEMENT 24/11/2026, 09:00</p><p>Praticien: Peggy Odia Tshiamala, Bruxelles &amp; Brabant Flamand</p><p>Motif de la visite: Soin à domicile</p><h3>Données patient</h3><p>Première visite: Oui</p><p>Nom: Agenda Ô Coeur du Pied</p><p>Date de naissance: 13/10/1976</p><p>Numéro de téléphone: +32476794309</p><p>Email: agenda.ocdp@gmail.com</p><p>Message du patient</p><p>${msg}</p><a>Gérer le rendez-vous</a>`;

describe('Doctoranytime e-mail', () => {
  it('reads identity, birth date, practitioner and time', () => {
    const b = parseDoctoranytimeEmail(mail('jdjdjdjdjd'))!;
    expect(b.startsLocal).toBe('2026-11-24T09:00');
    expect(b.practitioner).toBe('Peggy');
    expect(b.birthDate).toBe('1976-10-13');
    expect(b.phone).toBe('+32476794309');
    expect(b.email).toBe('agenda.ocdp@gmail.com');
    expect(b.address).toBeNull();
  });
  it('extracts an address from the patient message', () => {
    expect(extractAddress('Bonjour, Rue de la Station 12, 1860 Meise merci')).toEqual({ street: 'Rue de la Station 12', cp: '1860', commune: 'Meise merci' });
  });
});
describe('address with « à »', () => {
  it('reads « Rue du Port 10 à 1000 Bruxelles »', () => {
    expect(extractAddress('Rue du Port 10 à 1000 Bruxelles')).toEqual({ street: 'Rue du Port 10', cp: '1000', commune: 'Bruxelles' });
  });
});
