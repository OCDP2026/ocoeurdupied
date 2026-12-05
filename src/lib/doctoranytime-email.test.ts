import { describe, expect, it } from 'vitest';
import { parseDoctoranytimeEmail, extractAddress, missingContactPatch } from './doctoranytime-email';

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

describe('Doctoranytime HTML entities and formats', () => {
  it('extrait le GSM encodé en &#x2B;32… (cas Plumerel) ainsi que l’e-mail sans adresse', () => {
    const html = `<p>RENDEZ-VOUS CONFIRMÉ AUTOMATIQUEMENT 05/12/2026, 16:30</p><p>Praticien: Lucie Buelens, Meise</p><p>Motif de la visite: Consultation générale</p><h3>Données patient</h3><p>Première visite: Oui</p><p>Nom: Brigitte Plumerel</p><p>Date de naissance: 16/10/1959</p><p>NISS: 59101611832</p><p><span>Numéro de téléphone:</span> <span>&#x2B;32495757693</span></p><p>Email: brigitte.plumerel@gmail.com</p><p>Message du patient</p><p>Soin préventif complet</p><a>Gérer le rendez-vous</a>`;
    const b = parseDoctoranytimeEmail(html)!;
    expect(b.firstName).toBe('Brigitte');
    expect(b.lastName).toBe('Plumerel');
    expect(b.practitioner).toBe('Lucie');
    expect(b.birthDate).toBe('1959-10-16');
    expect(b.phone).toBe('+32495757693');
    expect(b.email).toBe('brigitte.plumerel@gmail.com');
    expect(b.address).toBeNull();
  });
  it('accepte les dates de naissance avec tirets et les numéros formatés', () => {
    const html = `<p>02-12-2026, 11:15</p><p>Praticien: Peggy Odia, Meise</p><p>Motif de la visite: Cabinet</p><h3>Données patient</h3><p>Nom: Meryem Bakalli</p><p>Date de naissance: 19-02-1992</p><p>Numéro de téléphone: &#43;32 (0)484/42.09.80</p><p>Email: meryem@example.be</p><a>Gérer le rendez-vous</a>`;
    const b = parseDoctoranytimeEmail(html)!;
    expect(b.startsLocal).toBe('2026-12-02T11:15');
    expect(b.birthDate).toBe('1992-02-19');
    expect(b.phone).toBe('+32484420980');
    expect(b.email).toBe('meryem@example.be');
  });
  it('complète uniquement le GSM ou l’e-mail manquant sans écraser une valeur déjà encodée', () => {
    expect(missingContactPatch({ tel: '', email: 'brigitte.plumerel@gmail.com' }, { phone: '+32495757693', email: 'autre@example.be' })).toEqual({ tel: '+32495757693' });
    expect(missingContactPatch({ tel: '0495757693', email: 'brigitte.plumerel@gmail.com' }, { phone: '+32495757693', email: 'brigitte.plumerel@gmail.com' })).toBeNull();
  });
});
