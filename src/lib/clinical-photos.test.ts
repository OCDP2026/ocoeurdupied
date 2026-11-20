import { describe, expect, it, vi } from 'vitest';
import { newPatient, newVisit } from './anamnesis/model';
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
});