import { afterEach, describe, expect, it, vi } from 'vitest';
import { copyMovedEvent, patchEvent } from './google-calendar.server';
import { practitioners } from './booking-rules';

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
const original = { id: 'original', description: 'Note terrain à conserver\n[Coordonnées ÔCDP]\nAncienne adresse\n[Fin coordonnées ÔCDP]', attachments: [{ fileId: 'photo-test', fileUrl: 'https://example.com/photo' }] };
const updated = { id: 'newtest', summary: 'ZZZ Aaa - 01.01.80', description: 'Identité : ZZZ Aaa\nLieu : À domicile\nAdresse : Rue de la Station 6, 1860 Meise', start: { dateTime: '2026-11-30T19:30:00Z' }, end: { dateTime: '2026-11-30T20:45:00Z' } };
describe('Modifications Google des réservations ZZZ Aaa', () => {
  for (const [target, expectedColor] of [['sophie', '7'], ['lucie', '3'], ['peggy', '5']] as const) {
    it(`conserve notes/photos et applique la couleur ${expectedColor} pour ${target}`, async () => {
      vi.stubEnv('LOVABLE_API_KEY', 'test'); vi.stubEnv('GOOGLE_CALENDAR_API_KEY', 'test');
      const colorId = practitioners.find(p => p.id === target)?.bookingColorId;
      const fetcher = vi.fn().mockResolvedValueOnce(Response.json(original)).mockResolvedValueOnce(Response.json({ id: updated.id })).mockResolvedValueOnce(Response.json({ ...updated, colorId })).mockResolvedValueOnce(Response.json({}));
      vi.stubGlobal('fetch', fetcher);
      expect(await copyMovedEvent('peggy', original.id, target, { ...updated, colorId })).toBe('newtest');
      const call = fetcher.mock.calls[1]; if (!call) throw new Error('Écriture absente');
      const body = JSON.parse(call[1].body);
      expect(body.colorId).toBe(expectedColor);
      expect(body.transparency).toBe('opaque');
      expect(body.start.dateTime).toBe('2026-11-30T19:30:00Z');
      expect(body.attachments).toEqual(original.attachments);
      expect(body.description.split('[Coordonnées ÔCDP]')[0]).toContain('Note terrain à conserver');
      expect(body.description).not.toContain('Ancienne adresse');
      expect(String(call[0])).toContain('supportsAttachments=true');
      if (target === 'sophie') {
        const mirror = fetcher.mock.calls[3]; if (!mirror) throw new Error('Copie centrale absente');
        expect(String(mirror[0])).toContain('agenda.ocdp%40gmail.com');
        expect(JSON.parse(mirror[1].body).colorId).toBe('7');
      }
    });
  }
  it('préserve les notes à la modification suivante, sans réécrire les pièces jointes', async () => {
    vi.stubEnv('LOVABLE_API_KEY', 'test'); vi.stubEnv('GOOGLE_CALENDAR_API_KEY', 'test');
    const fetcher = vi.fn().mockResolvedValueOnce(Response.json(original)).mockResolvedValueOnce(Response.json({})); vi.stubGlobal('fetch', fetcher);
    await patchEvent('lucie', original.id, { description: updated.description, start: updated.start });
    const call = fetcher.mock.calls[1]; if (!call) throw new Error('Modification absente'); const body = JSON.parse(call[1].body);
    expect(body.description.split('[Coordonnées ÔCDP]')[0]).toContain('Note terrain à conserver');
    expect(body.description).not.toContain('Ancienne adresse');
    expect(body).not.toHaveProperty('attachments');
  });
});
