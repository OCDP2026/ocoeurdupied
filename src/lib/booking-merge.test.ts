import { describe, expect, it } from 'vitest';
import { TEAM_CHANGE_REASONS } from './change-reasons';
import { mergeBookingFields, mergeDossierFields } from './booking-merge';
import { newPatient, newVisit } from './anamnesis/model';

describe('raison Doublon et transfert d’informations entre fiches', () => {
  it('inclut l’option Doublon dans les raisons de changement et d’annulation', () => {
    expect(TEAM_CHANGE_REASONS).toContain('Doublon');
  });

  it('transfère uniquement les champs manquants, notes et lien Google sans écraser la fiche retenue', () => {
    const target = {
      phone: '',
      email: null,
      address: 'rue chaumontel 14 , 1030 schaerbeek',
      birth_date: '1992-02-19',
      access_notes: '1030- BAKALLI meryem né 19/02/1992 | Ongles incarnés',
      notes: '1030- BAKALLI meryem',
      calendar_event_id: null,
    };
    const source = {
      phone: '+32484420980',
      email: 'meryem@example.be',
      address: 'Eeuwfeestlaan 6, 1860 Meise',
      birth_date: '1900-01-01',
      access_notes: 'Meryem Bakalli · Cabinet',
      notes: '1030- BAKALLI meryem\nNote Google',
      calendar_event_id: 'google-ev-bakalli',
    };
    const { patch, transferredFields } = mergeBookingFields(target, source);
    expect(patch.phone).toBe('+32484420980');
    expect(patch.email).toBe('meryem@example.be');
    expect(patch.address).toBeUndefined();
    expect(patch.birth_date).toBeUndefined();
    expect(patch.calendar_event_id).toBe('google-ev-bakalli');
    expect(patch.access_notes).toContain('Ongles incarnés');
    expect(patch.access_notes).toContain('Meryem Bakalli · Cabinet');
    expect(transferredFields).toEqual(expect.arrayContaining(['téléphone', 'e-mail', 'commentaires', 'lien Google Agenda']));
  });

  it('fusionne les informations médicales et visites manquantes du dossier clinique sans rien perdre', () => {
    const target = { ...newPatient(), nom: 'BAKALLI', prenom: 'Meryem', naissance: '1992-02-19', tel: '', visits: [{ ...newVisit(), id: 'v1', date: '2026-12-02', motif: 'Ongle incarné' }] };
    const source = { ...newPatient(), nom: 'BAKALLI', prenom: 'Meryem', tel: '0484420980', medecin: 'Dr Martin', medications: [{ name: 'Aspirine', start: '2024', reason: 'Prévention' }], visits: [{ ...newVisit(), id: 'v2', date: '2026-12-02', notes: 'Note complémentaire' }] };
    const merged = mergeDossierFields(target, source);
    expect(merged.changed).toBe(true);
    expect(merged.dossier.tel).toBe('0484420980');
    expect(merged.dossier.medecin).toBe('Dr Martin');
    expect(merged.dossier.medications).toHaveLength(1);
    expect(merged.dossier.medications[0]?.name).toBe('Aspirine');
    expect(merged.dossier.visits).toHaveLength(2);
  });
});