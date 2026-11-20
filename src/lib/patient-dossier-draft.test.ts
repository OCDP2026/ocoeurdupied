import { describe, expect, it } from 'vitest';
import { newPatient, newVisit } from './anamnesis/model';
import { mergePatientDraft, latestBilan } from './patient-dossier-draft';

describe('Fiche créée avec un premier rendez-vous', () => {
  it('conserve identité, dossier médical, bilan et visites précédentes', () => {
    const existing = { ...newPatient(), id: 'booking', visits: [{ ...newVisit(), id: 'old', motif: 'Ancien soin' }] };
    const draft = { ...newPatient(), cp: '1860', commune: 'Meise', medecin: 'Médecin confirmé', allergie: true, allergieDetail: 'Latex', visits: [{ ...newVisit(), id: 'new', motif: 'Douleur', planSoin: 'Suivi' }] };
    const result = mergePatientDraft(existing, draft, { firstName: 'Patient', lastName: 'Essai', birthDate: '1960-01-01', phone: '0470000000', email: 'test@example.com', address: '', practitioner: 'Peggy', location: 'cabinet' });
    expect(result.id).toBe('booking');
    expect(result.cp).toBe('1860');
    expect(result.medecin).toBe('Médecin confirmé');
    expect(result.allergieDetail).toBe('Latex');
    expect(result.visits.map(v => v.id)).toEqual(['new', 'old']);
    expect(result.visits[0]?.praticienne).toBe('Peggy');
    expect(result.visits[0]?.planSoin).toBe('Suivi');
  });
  it('affiche le dernier bilan renseigné sans prendre un rendez-vous futur ni une fiche vide', () => {
    expect(latestBilan([{ ...newVisit(), date: '2026-11-21', motif: 'Futur' }, { ...newVisit(), date: '2026-11-20' }, { ...newVisit(), date: '2026-11-19', motif: 'Soin' }], '2026-11-20')?.motif).toBe('Soin');
  });
});