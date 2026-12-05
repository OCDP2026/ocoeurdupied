/** Browser-safe matching between a read-only agenda event and a saved patient fiche. */
import type { CalendarBooking, ExternalCalendarEvent } from './patient-calendar';
import { careOriginLabel, isRawDoctoranytimeText } from './care-duplicates';
import { decodeHtmlEntities } from './doctoranytime-email';

export type SavedFicheRecord = {
  naissance?: string;
  tel?: string;
  email?: string;
  adresse?: string;
  cp?: string;
  commune?: string;
  adresseInfo?: string;
  ficheACompleter?: boolean;
  referral?: string;
  source?: { kind?: 'doctoranytime'; messageId?: string; rdv?: string; motif?: string };
};

export type SavedFicheRef = {
  id: string;
  last_name: string;
  first_name: string;
  practitioner: string | null;
  rdv?: string | null;
  record?: SavedFicheRecord | null;
};

export function brusselsLocalMinute(iso: string) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Brussels', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(iso)).map(p => [p.type, p.value]));
  return `${parts['year']}-${parts['month']}-${parts['day']}T${parts['hour']}:${parts['minute']}`;
}

const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Prefer the fiche created from the same Doctoranytime appointment, then a fiche whose full name appears in the event title. */
export function savedFicheForEvent(event: { start: string; title: string; practitioner: string | null }, fiches: SavedFicheRef[], allowReassigned = false) {
  const samePractitioner = (f: SavedFicheRef) => !event.practitioner || !f.practitioner || f.practitioner.toLowerCase() === event.practitioner.toLowerCase();
  const local = brusselsLocalMinute(event.start);
  const byRdv = fiches.find(f => (f.rdv ?? f.record?.source?.rdv ?? null) === local && samePractitioner(f));
  if (byRdv) return byRdv;
  const title = norm(event.title);
  const matching = fiches.filter(f => f.last_name.trim() && f.first_name.trim() && title.includes(norm(f.last_name.trim())) && title.includes(norm(f.first_name.trim())));
  const ownMatch = matching.find(samePractitioner);
  if (ownMatch) return ownMatch;
  // Only callers holding authorized fiche rows may opt into a unique reassigned identity.
  return allowReassigned && matching.length === 1 ? matching[0] ?? null : null;
}

export function cleanExternalEventTitle(title: string): string {
  const cleaned = title.split(/\s*\/\s*(?:Phone|Email|E-mail|Tél|Tel|GSM)\s*:/i)[0]?.trim();
  return cleaned || title.trim() || 'Rendez-vous';
}

export function parseExternalEventDetails(event: Pick<ExternalCalendarEvent, 'title' | 'description' | 'location'>) {
  const combined = decodeHtmlEntities(`${event.title}\n${event.description}`);
  const phoneMatch = combined.match(/(?:Phone|Numéro de\s+téléphone|Téléphone(?:\s+mobile)?|Tél\.?|Tel|GSM|Mobile)\s*[:\-]\s*([+\d][\d\s./()-]{6,24})/i);
  const emailMatch =
    combined.match(/(?:Email|E-mail|Mail)\s*[:\-]\s*([^\s/;,<>]+@[^\s/;,<>]+)/i) ??
    combined.match(/([a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,})/i);
  const text = `${event.title} ${event.description} ${event.location}`.toLowerCase();
  const loc = event.location.toLowerCase();
  const isHome =
    text.includes('domicile') ||
    /\bz[1-8]\b/i.test(event.title) ||
    Boolean(loc && !loc.includes('eeuwfeestlaan') && !loc.includes('cabinet') && /\b[1-9]\d{3}\b/.test(loc));
  return {
    displayName: cleanExternalEventTitle(event.title),
    phone: phoneMatch?.[1]?.replace(/[\s/;,.-]+$/, '').trim() || null,
    email: emailMatch?.[1]?.replace(/[.,;]+$/, '').trim() || null,
    location: (isHome ? 'domicile' : 'cabinet') as 'cabinet' | 'domicile',
    address: isHome ? event.location.trim() || null : null,
  };
}

export function splitExternalPatientName(raw: string): { lastName: string; firstName: string } {
  const cleaned = cleanExternalEventTitle(raw).replace(/^(?:(?:Z[1-8]|Cabinet)\s*[-–·]\s*)?\d{4}\s*[-–·]\s*/i, '').trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return { lastName: cleaned || 'Patient', firstName: 'À compléter' };
  return { lastName: parts[0] ?? 'Patient', firstName: parts.slice(1).join(' ') };
}

export function buildExternalP3Card(
  event: ExternalCalendarEvent,
  fiche: SavedFicheRef | null,
  linkedBooking?: CalendarBooking | null,
) {
  const parsed = parseExternalEventDetails(event);
  if (event.bookingId) {
    const fallbackName = splitExternalPatientName(parsed.displayName);
    return {
      kind: 'booking' as const,
      bookingId: event.bookingId,
      firstName: linkedBooking?.first_name ?? fallbackName.firstName,
      lastName: linkedBooking?.last_name ?? fallbackName.lastName,
      birthDate: linkedBooking?.birth_date ?? null,
      practitioner: event.practitioner ?? linkedBooking?.practitioner ?? '',
      startsAt: event.allDay ? null : event.start,
      endsAt: event.allDay ? null : event.end,
      location: (linkedBooking ? (linkedBooking.location === 'domicile' ? 'domicile' : 'cabinet') : parsed.location) as 'cabinet' | 'domicile',
      address: linkedBooking?.address ?? parsed.address,
      phone: linkedBooking?.phone ?? parsed.phone,
      email: linkedBooking?.email ?? parsed.email,
      comment: linkedBooking?.access_notes ?? (event.description.trim() || null),
      archived: linkedBooking?.status === 'cancelled',
      originLabel: linkedBooking ? careOriginLabel(linkedBooking) : 'I',
    };
  }
  const rec = fiche?.record ?? null;
  const ficheAddress = rec ? [rec.adresse, [rec.cp, rec.commune].filter(Boolean).join(' ')].filter(Boolean).join(', ') : '';
  const fallbackName = splitExternalPatientName(parsed.displayName);
  const location = parsed.location;
  return {
    kind: 'external' as const,
    patientId: fiche?.id,
    firstName: fiche?.first_name?.trim() || fallbackName.firstName,
    lastName: fiche?.last_name?.trim() || fallbackName.lastName,
    ...(fiche ? {} : { displayName: parsed.displayName }),
    birthDate: rec?.naissance || null,
    practitioner: event.practitioner ?? fiche?.practitioner ?? '',
    fichePractitioner: fiche?.practitioner ?? null,
    startsAt: event.allDay ? null : event.start,
    endsAt: event.allDay ? null : event.end,
    location,
    address: location === 'domicile' ? (parsed.address || ficheAddress || null) : null,
    phone: rec?.tel?.trim() || parsed.phone,
    email: rec?.email?.trim() || parsed.email,
    comment: rec?.adresseInfo?.trim() || event.description.trim() || null,
    ficheACompleter: Boolean(rec?.ficheACompleter),
    archived: Boolean(event.cancelled),
    originLabel: event.originLabel ?? (rec?.source?.kind === 'doctoranytime' || rec?.referral?.trim().toLowerCase() === 'doctoranytime' || isRawDoctoranytimeText(`${event.title} ${event.description}`) || /doctoranytime/i.test(`${event.title} ${event.description}`) ? 'D' as const : 'I' as const),
    externalEvent: event,
  };
}
