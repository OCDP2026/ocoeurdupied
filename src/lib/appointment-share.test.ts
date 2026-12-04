import { describe, expect, it } from 'vitest';
import {
  appointmentMapsAddress,
  appointmentPlaceLabel,
  buildCopyCalendarDots,
  formatBirthAndAge,
  formatP3DateLine,
  toggleCopyDate,
  whatsappAppointmentUrl,
} from './appointment-share';

describe('Vue P3 — partage, adresse du jour et copie sur plusieurs dates', () => {
  it('sélectionne une date au premier clic et la désélectionne au second', () => {
    const one = toggleCopyDate([], '2026-12-17');
    expect(one).toEqual(['2026-12-17']);
    const two = toggleCopyDate(one, '2026-12-06');
    expect(two).toEqual(['2026-12-06', '2026-12-17']);
    const removed = toggleCopyDate(two, '2026-12-17');
    expect(removed).toEqual(['2026-12-06']);
  });

  it('affiche l’adresse du cabinet ou du domicile selon le lieu du RDV', () => {
    expect(appointmentPlaceLabel('cabinet', 'Rue du Test 1, 1000 Bruxelles')).toContain('Eeuwfeestlaan 6');
    expect(appointmentMapsAddress('cabinet', '')).toBe('Eeuwfeestlaan 6, 1860 Meise');
    expect(appointmentPlaceLabel('domicile', 'Nieuwelaan 21, 1853 Strombeek-Bever')).toBe('Nieuwelaan 21, 1853 Strombeek-Bever');
    expect(appointmentMapsAddress('domicile', 'Nieuwelaan 21, 1853 Strombeek-Bever')).toBe('Nieuwelaan 21, 1853 Strombeek-Bever');
  });

  it('formate la date et la plage horaire en heure de Bruxelles', () => {
    const line = formatP3DateLine('2026-11-28T11:00:00.000Z', '2026-11-28T12:00:00.000Z');
    expect(line.dayLabel).toBe('Sam. 28/11/26');
    expect(line.timeRange).toBe('12:00 → 13:00');
  });

  it('prépare le lien WhatsApp direct vers le patient avec date, heure, praticienne et lieu', () => {
    const url = whatsappAppointmentUrl('0470 59 09 59', {
      firstName: 'Janina',
      startsAt: '2026-11-28T11:00:00.000Z',
      endsAt: '2026-11-28T12:00:00.000Z',
      practitioner: 'Peggy',
      location: 'domicile',
      address: 'Rue de Meise 10, 1860 Meise',
    });
    expect(url).toContain('https://wa.me/32470590959?text=');
    expect(decodeURIComponent(url ?? '')).toContain('Sam. 28/11/26');
    expect(decodeURIComponent(url ?? '')).toContain('12:00 → 13:00');
    expect(decodeURIComponent(url ?? '')).toContain('Peggy');
    expect(decodeURIComponent(url ?? '')).toContain('Rue de Meise 10, 1860 Meise');
  });

  it('regroupe les points colorés Peggy, Lucie, Sophie et gris sur le calendrier de copie', () => {
    const dots = buildCopyCalendarDots(
      [
        { id: '1', starts_at: '2026-11-27T09:00:00Z', ends_at: '2026-11-27T09:45:00Z', practitioner: 'Peggy', first_name: 'A', last_name: 'B', location: 'cabinet', status: 'confirmed' },
        { id: '2', starts_at: '2026-11-27T11:00:00Z', ends_at: '2026-11-27T11:45:00Z', practitioner: 'Lucie', first_name: 'C', last_name: 'D', location: 'domicile', status: 'confirmed' },
        { id: '3', starts_at: '2026-11-27T14:00:00Z', ends_at: '2026-11-27T14:45:00Z', practitioner: 'Peggy', first_name: 'E', last_name: 'F', location: 'cabinet', status: 'cancelled' },
      ],
      [{ id: 'h1', booking_id: '4', old_start: '2026-11-28T10:00:00Z', first_name: 'G', last_name: 'H', practitioner: 'Sophie' }],
      [],
    );
    expect(dots['2026-11-27']).toEqual(['peggy', 'lucie', 'grey']);
    expect(dots['2026-11-28']).toEqual(['grey']);
  });

  it('n’affiche jamais 01/01/1900, 126 ans ou Invalid Date pour une date de naissance inconnue ou invalide', () => {
    expect(formatBirthAndAge('1900-01-01')).toBe('');
    expect(formatBirthAndAge('Invalid Date')).toBe('');
    expect(formatBirthAndAge('')).toBe('');
    expect(formatBirthAndAge(null)).toBe('');
    expect(formatBirthAndAge('1980-05-10')).toContain('1980');
  });
});