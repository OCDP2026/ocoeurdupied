import { describe, expect, it, vi } from 'vitest';
import { migratePatient, newPatient, newVisit, type Patient } from './anamnesis/model';
const mocks = vi.hoisted(() => ({ download: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { storage: { from: () => ({ download: mocks.download }) } } }));
import { loadClinicalPhotos } from './clinical-photos';
describe('photos sans lien transférable', () => {
  it('charge une image par lecture authentifiée sans URL signée', async () => {
    mocks.download.mockResolvedValue({ data: new Blob(['photo'], { type: 'image/jpeg' }), error: null });
    const patient = newPatient(); const visit = newVisit(); visit.photosAvant = [{ id: 'photo', data: '', storagePath: 'dossier/photo.jpg' }]; patient.visits = [visit];
    const result = await loadClinicalPhotos(patient);
    expect(mocks.download).toHaveBeenCalledWith('dossier/photo.jpg'); expect(result.visits[0]?.photosAvant[0]?.data).toMatch(/^data:image\/jpeg;base64,/);
  });
  it('refuse la lecture lorsque les droits sont retirés', async () => {
    mocks.download.mockResolvedValue({ data: null, error: { message: 'denied' } });
    const patient = newPatient(); const visit = newVisit(); visit.photosAvant = [{ id: 'photo', data: '', storagePath: 'dossier/photo.jpg' }]; patient.visits = [visit];
    await expect(loadClinicalPhotos(patient)).rejects.toThrow('Une photo ne peut pas être chargée.');
  });
  it('n’empêche pas l’ouverture du dossier lorsqu’un fichier photo est introuvable (404)', async () => {
    mocks.download.mockResolvedValue({ data: null, error: { message: 'Object not found', statusCode: '404' } });
    const patient = newPatient(); const visit = newVisit(); visit.photosAvant = [{ id: 'photo', data: '', storagePath: 'dossier/manquante.jpg' }]; patient.visits = [visit];
    const result = await loadClinicalPhotos(patient);
    expect(result.visits[0]?.photosAvant[0]).toEqual({ id: 'photo', data: '', storagePath: 'dossier/manquante.jpg' });
  });
  it('normalise une fiche incomplète sans tableaux photos pour ouvrir l’espace photo sans erreur', () => {
    const raw = { ...newPatient(), visits: [{ id: 'v1', date: '2026-12-05' }] } as unknown as Patient;
    const migrated = migratePatient(raw);
    expect(migrated.visits[0]?.photosAvant).toEqual([]);
    expect(migrated.visits[0]?.photosApres).toEqual([]);
    expect(migrated.visits[0]?.photosPansement).toEqual([]);
    expect(migrated.visits[0]?.actes).toEqual([]);
  });
});