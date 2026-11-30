const CABINET_STREET = 'Eeuwfeestlaan 6';
const CABINET_POSTAL = '1860';
const CABINET_CITY = 'Meise';

/** Converts an ISO-like date/time string (with Z, +00:00, +01:00 or space separator) into canonical ISO UTC. */
export function normalizeIsoDatetime(value?: string | null): string | null {
  if (!value || typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const withT = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(trimmed)
    ? trimmed.replace(' ', 'T')
    : trimmed;
  const normalized = /[+-]\d{2}$/.test(withT) ? `${withT}:00` : withT;
  const ms = Date.parse(normalized);
  if (Number.isNaN(ms)) return null;
  return new Date(ms).toISOString();
}

const FIELD_LABELS: Record<string, string> = {
  starts: 'La date et l’heure du rendez-vous sont invalides.',
  start: 'La date et l’heure de début sont invalides.',
  end: 'La date et l’heure de fin sont invalides.',
  birthDate: 'La date de naissance est invalide.',
  email: 'L’adresse e-mail du patient est invalide.',
  extraEmails: 'Une adresse e-mail supplémentaire est invalide.',
  phone: 'Le numéro de téléphone du patient est invalide.',
  firstName: 'Le prénom du patient est requis.',
  lastName: 'Le nom du patient est requis.',
  changeReason: 'Veuillez sélectionner un motif avant de confirmer.',
  bookingId: 'Le rendez-vous sélectionné est introuvable.',
};

/** Turns any thrown error (including raw Zod JSON arrays) into a clean French message for the UI. */
export function formatUserErrorMessage(error: unknown, fallback = 'Action impossible pour le moment. Réessayez.'): string {
  const raw = typeof error === 'string'
    ? error
    : error instanceof Error
      ? error.message
      : '';
  const trimmed = raw.trim();
  if (!trimmed) return fallback;

  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      const items = Array.isArray(parsed) ? parsed : [parsed];
      for (const item of items) {
        if (!item || typeof item !== 'object') continue;
        const rec = item as { path?: unknown; message?: unknown };
        const firstPath = Array.isArray(rec.path) && typeof rec.path[0] === 'string' ? rec.path[0] : '';
        if (firstPath && FIELD_LABELS[firstPath]) return FIELD_LABELS[firstPath];
        if (typeof rec.message === 'string' && rec.message.trim() && !/invalid|expected|required|datetime|uuid/i.test(rec.message)) {
          return rec.message.trim();
        }
      }
      return 'Certaines informations du rendez-vous sont incomplètes ou invalides. Vérifiez les champs puis réessayez.';
    } catch {
      return fallback;
    }
  }

  if (/invalid datetime|invalid_string|zoderror|expected string|invalid uuid/i.test(trimmed)) {
    return 'La date, l’heure ou une coordonnée du rendez-vous est invalide. Réessayez.';
  }
  if (/failed to fetch|networkerror|load failed/i.test(trimmed)) {
    return 'Connexion momentanément interrompue. Vérifiez le réseau puis réessayez.';
  }
  return trimmed;
}

function parseAddressString(raw: string): { street: string; postalCode: string; city: string } {
  const clean = raw
    .replace(/^cabinet\s*[·,:-]\s*/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return { street: '', postalCode: '', city: '' };

  // "Rue Exemple 12, 1070 Anderlecht"
  const withComma = clean.match(/^(.*?),\s*([1-9]\d{3})\s+(.+)$/);
  if (withComma) {
    return {
      street: (withComma[1] ?? '').trim(),
      postalCode: (withComma[2] ?? '').trim(),
      city: (withComma[3] ?? '').trim(),
    };
  }

  // "1860 Meise" (postal code + city only)
  const onlyLocality = clean.match(/^([1-9]\d{3})\s+(.+)$/);
  if (onlyLocality) {
    return {
      street: '',
      postalCode: (onlyLocality[1] ?? '').trim(),
      city: (onlyLocality[2] ?? '').trim(),
    };
  }

  // "Rue Exemple 12 1070 Anderlecht" (no comma)
  const inlineCode = clean.match(/^(.*?)\s+([1-9]\d{3})\s+(.+)$/);
  if (inlineCode) {
    return {
      street: (inlineCode[1] ?? '').replace(/,\s*$/, '').trim(),
      postalCode: (inlineCode[2] ?? '').trim(),
      city: (inlineCode[3] ?? '').trim(),
    };
  }

  // Street only (never discard it)
  return { street: clean, postalCode: '', city: '' };
}

/** Builds editable default address fields from the day's appointment and the patient's habitual address. */
export function parsePrefillAddress(opts: {
  bookingAddress?: string | null | undefined;
  bookingLocation?: 'cabinet' | 'domicile' | null | undefined;
  street?: string | null | undefined;
  postalCode?: string | null | undefined;
  city?: string | null | undefined;
}): { street: string; postalCode: string; city: string; fullAddress: string } {
  const fromBooking = parseAddressString(opts.bookingAddress ?? '');
  const fromStreet = parseAddressString(opts.street ?? '');
  const explicitCp = (opts.postalCode ?? '').trim();
  const explicitCity = (opts.city ?? '').trim();

  const patientStreet = fromStreet.street;
  const patientCp = explicitCp || fromStreet.postalCode;
  const patientCity = explicitCity || fromStreet.city;

  const useBookingFirst = opts.bookingLocation === 'domicile' && Boolean(fromBooking.street || fromBooking.postalCode);

  let street = useBookingFirst
    ? fromBooking.street || patientStreet
    : patientStreet || fromBooking.street;
  let postalCode = useBookingFirst
    ? fromBooking.postalCode || patientCp
    : patientCp || fromBooking.postalCode;
  let city = useBookingFirst
    ? fromBooking.city || patientCity
    : patientCity || fromBooking.city;

  // If the day's appointment is at the cabinet and no street is saved yet, prefill the cabinet address (still editable).
  if (!street && opts.bookingLocation === 'cabinet') {
    street = CABINET_STREET;
    if (!postalCode) postalCode = CABINET_POSTAL;
    if (!city) city = CABINET_CITY;
  }

  const fullAddress = [street, [postalCode, city].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  return { street, postalCode, city, fullAddress };
}